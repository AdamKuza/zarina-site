import { mesh, petals, scene } from './model.js';

export async function webgpu(canvas,onLost) {
  const gpu=navigator.gpu;
  const adapter=await gpu?.requestAdapter();
  if (!adapter) return null;
  const device=await adapter.requestDevice();
  const format=gpu.getPreferredCanvasFormat();
  const [response,landscape]=await Promise.all([
    fetch(new URL('./flower.wgsl',import.meta.url)),
    fetch(new URL('./shore.webp',import.meta.url)).then(r=>r.blob()).then(blob=>createImageBitmap(blob))
  ]);
  if(!response.ok) throw Error('Flower shader unavailable');
  const module=device.createShaderModule({code:await response.text()});
  const additive={operation:'add',srcFactor:'one',dstFactor:'one'};
  function pipeline(vertex,fragment,output,settings={},blend) {
    const {buffers=[],...other}=settings;
    return device.createRenderPipelineAsync({
      layout:'auto',vertex:{module,entryPoint:vertex,buffers},
      fragment:{module,entryPoint:fragment,targets:[{format:output,blend}]},...other
    });
  }
  const [flower,reduce,lake,dust]=await Promise.all([
    pipeline('shape','silkMaterial','rgba8unorm',{
      buffers:[{arrayStride:8,attributes:[{shaderLocation:0,format:'float32x2',offset:0}]}],
      depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}
    }),
    pipeline('screen','reduceLevel','rgba8unorm'),
    pipeline('screen','lake',format),
    pipeline('dust','sparkle',format,{primitive:{topology:'triangle-strip'}},
      {color:additive,alpha:additive})
  ]);
  const size=[landscape.width,landscape.height];
  const shore=device.createTexture({size,format:'rgba8unorm',
    usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
  device.queue.copyExternalImageToTexture({source:landscape},{texture:shore},size);
  landscape.close();
  const context=canvas.getContext('webgpu');
  context.configure({device,format,alphaMode:'opaque'});
  device.lost.then(onLost);
  const buffer=(data,usage)=>{
    const buf=device.createBuffer({size:data.byteLength,usage:usage|GPUBufferUsage.COPY_DST});
    device.queue.writeBuffer(buf,0,data);
    return buf;
  };
  const {vertices,indices}=mesh();
  const grid=buffer(vertices,GPUBufferUsage.VERTEX);
  const elements=buffer(indices,GPUBufferUsage.INDEX);
  const frame=new Float32Array(8);
  const uniform={buffer:buffer(frame,GPUBufferUsage.UNIFORM)};
  const n=Math.min(1024,Math.max(640,Math.ceil(Math.min(canvas.width,canvas.height)/64)*64));
  const usage=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING;
  const texture=device.createTexture({size:[n,n],format:'rgba8unorm',mipLevelCount:7,usage});
  const depth=device.createTexture({size:[n,n],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT}).createView();
  const grain=device.createTexture({size:[256,256],format:'r8unorm',
    usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
  device.queue.writeTexture({texture:grain},crypto.getRandomValues(new Uint8Array(65536)),
    {bytesPerRow:256},[256,256]);
  const filter={magFilter:'linear',minFilter:'linear',mipmapFilter:'linear'};
  const linear=device.createSampler(filter);
  const repeat=device.createSampler({...filter,addressModeU:'repeat',addressModeV:'repeat'});
  const bind=(pipe,...resources)=>device.createBindGroup({
    layout:pipe.getBindGroupLayout(0),
    entries:resources.map((resource,binding)=>({binding,resource})).filter(e=>e.resource)
  });
  const petalsGroup=bind(flower,uniform);
  const lakeGroup=bind(lake,uniform,texture.createView(),linear,grain.createView(),repeat,shore.createView());
  const dustGroup=bind(dust,uniform);
  const levels=Array.from({length:7},(_,baseMipLevel)=>texture.createView({baseMipLevel,mipLevelCount:1}));
  const mipGroups=levels.slice(0,-1).map(view=>bind(reduce,null,view,linear));
  return (time,progress,look)=>{
    const s=scene(canvas.width,canvas.height,time,progress,look);
    frame.set([time,progress,s.turn,s.view,s.unit,s.center,...s.size]);
    device.queue.writeBuffer(uniform.buffer,0,frame);
    const encoder=device.createCommandEncoder();
    function start(view,pipe,group,withDepth=false){
      const pass=encoder.beginRenderPass({
        colorAttachments:[{view,loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}],
        depthStencilAttachment:withDepth?{view:depth,depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}:undefined
      });
      pass.setPipeline(pipe);
      pass.setBindGroup(0,group);
      return pass;
    }
    const surface=start(levels[0],flower,petalsGroup,true);
    surface.setVertexBuffer(0,grid);
    surface.setIndexBuffer(elements,'uint16');
    surface.drawIndexed(indices.length,petals);
    surface.end();
    // Build progressively softer reflections and halos from this frame.
    for(let i=0;i<mipGroups.length;i++){
      const pass=start(levels[i+1],reduce,mipGroups[i]);
      pass.draw(3);
      pass.end();
    }
    const final=start(context.getCurrentTexture().createView(),lake,lakeGroup);
    final.draw(3);
    final.setPipeline(dust);
    final.setBindGroup(0,dustGroup);
    final.draw(4,progress>.38?830:590);
    final.end();
    device.queue.submit([encoder.finish()]);
  };
}
