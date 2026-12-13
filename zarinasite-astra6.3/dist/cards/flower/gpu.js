import { forest } from './forest.js';
import { simulation } from './water.js';
import { mesh, petals, scene } from './model.js';

export async function webgpu(canvas,onLost) {
  const gpu=navigator.gpu;
  const adapter=await gpu?.requestAdapter();
  if (!adapter) return null;
  const device=await adapter.requestDevice();
  const format=gpu.getPreferredCanvasFormat();
  const parts=await Promise.all(['flower','forest','water'].map(async name=>{
    const response=await fetch(new URL('./'+name+'.wgsl',import.meta.url));
    if(!response.ok) throw Error(name+' shader unavailable');
    return response.text();
  }));
  const module=device.createShaderModule({code:parts.join('\n')});
  const additive={operation:'add',srcFactor:'one',dstFactor:'one'};
  function pipeline(vertex,fragment,output,settings={},blend) {
    const {buffers=[],...other}=settings;
    return device.createRenderPipelineAsync({
      layout:'auto',vertex:{module,entryPoint:vertex,buffers},
      fragment:{module,entryPoint:fragment,targets:[{format:output,blend}]},...other
    });
  }
  const compute=entryPoint=>device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint}});
  const [trees,measure,propagate,flower,reduce,lake,dust]=await Promise.all([
    pipeline('wind','foliage','rgba8unorm',{
      buffers:[{arrayStride:24,attributes:[{shaderLocation:0,format:'float32x3',offset:0},
        {shaderLocation:1,format:'float32x3',offset:12}]}],
      depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}
    }),
    compute('measure'),compute('propagate'),
    pipeline('shape','silkMaterial','rgba8unorm',{
      buffers:[{arrayStride:8,attributes:[{shaderLocation:0,format:'float32x2',offset:0}]}],
      depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}
    }),
    pipeline('screen','reduceLevel','rgba8unorm'),
    pipeline('screen','lake',format),
    pipeline('dust','sparkle',format,{primitive:{topology:'triangle-strip'}},
      {color:additive,alpha:additive})
  ]);
  const context=canvas.getContext('webgpu');
  context.configure({device,format,alphaMode:'opaque'});
  device.lost.then(onLost);
  const buffer=(data,usage)=>{
    const buf=device.createBuffer({size:data.byteLength,usage:usage|GPUBufferUsage.COPY_DST});
    device.queue.writeBuffer(buf,0,data);
    return buf;
  };
  function geometry(columns,rows){
    const {vertices,indices}=mesh(columns,rows);
    const grid=buffer(vertices,GPUBufferUsage.VERTEX);
    const elements=buffer(indices,GPUBufferUsage.INDEX);
    return (pass,count,first)=>{
      pass.setVertexBuffer(0,grid);
      pass.setIndexBuffer(elements,'uint16');
      pass.drawIndexed(indices.length,count,0,0,first);
    };
  }
  const blossom=geometry(26,64);
  const foliage=geometry(14,24);
  const reflected=geometry(12,22);
  const frame=new Float32Array(12);
  const uniform={buffer:buffer(frame,GPUBufferUsage.UNIFORM)};
  const n=Math.min(1024,Math.max(640,Math.ceil(Math.min(canvas.width,canvas.height)/64)*64));
  const usage=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING;
  const texture=device.createTexture({size:[n,n],format:'rgba8unorm',mipLevelCount:7,usage});
  const reflection=device.createTexture({size:[n,n],format:'rgba8unorm',usage}).createView();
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
  const woodland=forest(device,trees,bind(trees,uniform),buffer);
  const water=simulation(device,measure,propagate,uniform,bind);
  let lakeGroups;
  const dustGroup=bind(dust,uniform);
  const levels=Array.from({length:7},(_,baseMipLevel)=>texture.createView({baseMipLevel,mipLevelCount:1}));
  const mipGroups=levels.slice(0,-1).map(view=>bind(reduce,null,view,linear));
  return (time,progress,look)=>{
    const s=scene(canvas.width,canvas.height,time,progress,look);
    frame.set([time,progress,s.turn,s.view,s.unit,s.center,...s.size]);
    const encoder=device.createCommandEncoder();
    if(woodland.resize(canvas.width,canvas.height)){
      lakeGroups=water.surfaces.map(field=>bind(lake,uniform,texture.createView(),linear,
        grain.createView(),repeat,woodland.view(),field,null,null,null,reflection));
    }
    frame[8]=water.advance(encoder,time);
    device.queue.writeBuffer(uniform.buffer,0,frame);
    woodland.draw(encoder);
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
    blossom(surface,15,0);
    foliage(surface,petals-15,15);
    surface.end();
    // A second view looks up at the leaf undersides from below the lake.
    const mirror=start(reflection,flower,petalsGroup,true);
    reflected(mirror,petals,petals);
    mirror.end();
    // Build progressively softer reflections and halos from this frame.
    for(let i=0;i<mipGroups.length;i++){
      const pass=start(levels[i+1],reduce,mipGroups[i]);
      pass.draw(3);
      pass.end();
    }
    const final=start(context.getCurrentTexture().createView(),lake,lakeGroups[water.phase]);
    final.draw(3);
    final.setPipeline(dust);
    final.setBindGroup(0,dustGroup);
    final.draw(4,progress>.38?830:590);
    final.end();
    device.queue.submit([encoder.finish()]);
  };
}
