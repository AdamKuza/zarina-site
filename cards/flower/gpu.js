import { forest } from './forest.js';
import { landmarks, landmarkLayout } from './landmarks.js';
import { mesh, petals, scene } from './model.js';

export async function webgpu(canvas,onLost) {
  const gpu=navigator.gpu;
  const adapter=await gpu?.requestAdapter();
  if (!adapter) return null;
  const device=await adapter.requestDevice();
  const format=gpu.getPreferredCanvasFormat();
  const parts=await Promise.all(['flower','forest','meadow','landmarks'].map(async name=>{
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
  const depthStencil={format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'};
  const [trees,grass,wildflowers,flower,capture,reduce,landscape,dust,landmarkPipeline,moveSentinels]=await Promise.all([
    pipeline('wind','paintedTree','rgba8unorm',{
      buffers:[{arrayStride:24,attributes:[{shaderLocation:0,format:'float32x3',offset:0},
        {shaderLocation:1,format:'float32x3',offset:12}]}],depthStencil
    }),
    pipeline('blade','foliage','rgba8unorm',{depthStencil,primitive:{topology:'triangle-strip'}}),
    pipeline('wildflower','foliage','rgba8unorm',{depthStencil}),
    pipeline('shape','silkMaterial','rgba8unorm',{
      buffers:[{arrayStride:8,attributes:[{shaderLocation:0,format:'float32x2',offset:0}]}],depthStencil
    }),
    pipeline('screen','captureBloom','rgba8unorm'),
    pipeline('screen','reduceLevel','rgba8unorm'),
    pipeline('screen','landscape',format),
    pipeline('dust','sparkle',format,{primitive:{topology:'triangle-strip'}},
      {color:additive,alpha:additive}),
    pipeline('landmarkShape','landmarkMaterial','rgba8unorm',{buffers:[landmarkLayout],depthStencil}),
    device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'moveSentinels'}})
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
  const frame=new Float32Array(8);
  const uniform={buffer:buffer(frame,GPUBufferUsage.UNIFORM)};
  const linear=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear'});
  const bind=(pipe,...resources)=>device.createBindGroup({
    layout:pipe.getBindGroupLayout(0),
    entries:resources.map((resource,binding)=>({binding,resource})).filter(e=>e.resource)
  });
  const petalsGroup=bind(flower,uniform);
  const ruins=landmarks(device,buffer);
  const poseBuffer={buffer:ruins.poses};
  const locomotionGroup=bind(moveSentinels,uniform,null,null,null,poseBuffer);
  const ruinsGroup=bind(landmarkPipeline,uniform,null,null,null,null,poseBuffer);
  const woodland=forest(device,trees,bind(trees,uniform),buffer,[
    {pipeline:grass,group:bind(grass,uniform,null,null,null,null,poseBuffer),vertices:8,instances:20160},
    {pipeline:wildflowers,group:bind(wildflowers,uniform),vertices:69,instances:480}
  ]);
  const dustGroup=bind(dust,uniform);
  let bloomTexture, levels, mipGroups, bloomGroup, landscapeGroup;
  return (time,progress,look)=>{
    const s=scene(canvas.width,canvas.height,time,progress,look);
    frame.set([time,progress,s.turn,s.view,s.unit,s.cameraTurn,...s.size]);
    const encoder=device.createCommandEncoder();
    if(woodland.resize(canvas.width,canvas.height)){
      const world=woodland.view();
      const [width,height]=woodland.size();
      bloomTexture?.destroy();
      bloomTexture=device.createTexture({
        size:[width/2,height/2],format:'rgba8unorm',mipLevelCount:5,
        usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING
      });
      levels=Array.from({length:5},(_,baseMipLevel)=>bloomTexture.createView({baseMipLevel,mipLevelCount:1}));
      bloomGroup=bind(capture,null,null,linear,world);
      mipGroups=levels.slice(0,-1).map(view=>bind(reduce,null,view,linear));
      landscapeGroup=bind(landscape,uniform,bloomTexture.createView(),linear,world,null,poseBuffer);
    }
    device.queue.writeBuffer(uniform.buffer,0,frame);
    const motion=encoder.beginComputePass();
    motion.setPipeline(moveSentinels);
    motion.setBindGroup(0,locomotionGroup);
    motion.dispatchWorkgroups(1);
    motion.end();
    woodland.draw(encoder,pass=>{
      pass.setPipeline(landmarkPipeline);
      pass.setBindGroup(0,ruinsGroup);
      ruins.draw(pass);
      pass.setPipeline(flower);
      pass.setBindGroup(0,petalsGroup);
      blossom(pass,15,0);
      foliage(pass,petals-15,15);
    });
    function start(view,pipe,group){
      const pass=encoder.beginRenderPass({
        colorAttachments:[{view,loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}]
      });
      pass.setPipeline(pipe);
      pass.setBindGroup(0,group);
      return pass;
    }
    const highlights=start(levels[0],capture,bloomGroup);
    highlights.draw(3);
    highlights.end();
    for(let i=0;i<mipGroups.length;i++){
      const pass=start(levels[i+1],reduce,mipGroups[i]);
      pass.draw(3);
      pass.end();
    }
    const final=start(context.getCurrentTexture().createView(),landscape,landscapeGroup);
    final.draw(3);
    final.setPipeline(dust);
    final.setBindGroup(0,dustGroup);
    final.draw(4,progress>.38?830:590);
    final.end();
    device.queue.submit([encoder.finish()]);
  };
}
