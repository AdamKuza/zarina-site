import { makeDove } from './bird.js';
import { city } from './city.js';
import { framing, seeded, stride } from './paper.js';
import { shot } from './flight.js';

// Sample triangles proportional to area to keep the particle density even
// across both the small facets of the head and the long wing feathers.
function sparkData(word) {
  const rand=seeded(7081);
  const {vertices}=makeDove()(shot(1,2,3.55));
  const weights=[];
  let sum=0;
  for(let i=0;i<vertices.length;i+=stride*3){
    const dx=vertices[i+stride]-vertices[i], dy=vertices[i+stride+1]-vertices[i+1];
    const ex=vertices[i+2*stride]-vertices[i], ey=vertices[i+2*stride+1]-vertices[i+1];
    sum+=Math.abs(dx*ey-dy*ex);
    weights.push(sum);
  }
  const n=word.length/2+820;
  const data=new Float32Array(n*8);
  for(let i=0;i<n;i++){
    const index=i*8;
    if(i>=820) {
      const area=rand()*sum;
      let a=0,b=weights.length-1;
      while(a<b) {
        const mid=(a+b)>>1;
        if(weights[mid]<area) a=mid+1; else b=mid;
      }
      const q=3*stride*a;
      const u=Math.sqrt(rand()),v=rand()*u;
      for(let j=0;j<3;j++)
        data[index+j]=vertices[q+j]*(1-u)+vertices[q+j+stride]*(u-v)+vertices[q+j+2*stride]*v;
      data[index+3]=word[(i-820)*2]/60000;
      data[index+4]=word[(i-820)*2+1]/60000;
    }
    for(let j=5;j<8;j++) data[index+j]=rand();
  }
  return data;
}

export async function makeStage(device,format,source,word,samples=4) {
  const module=device.createShaderModule({code:source,label:'Paper city'});
  const globals=device.createBuffer({size:80,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const layout=device.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{}}]});
  const bind=device.createBindGroup({layout,entries:[{binding:0,resource:{buffer:globals}}]});
  const pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[layout]});
  const add={operation:'add',srcFactor:'one',dstFactor:'one'};
  function makePipeline(vs,fs,locations,lighting=false) {
    const buffers=locations.length?[{
      arrayStride:stride*4,stepMode:lighting?'instance':'vertex',
      attributes:locations.map(([offset,format],shaderLocation)=>({shaderLocation,offset,format}))
    }]:[];
    return device.createRenderPipelineAsync({
      layout:pipelineLayout,
      vertex:{module,entryPoint:vs,buffers},
      fragment:{module,entryPoint:fs,targets:[lighting?{format,blend:{color:add,alpha:add}}:{format}]},
      multisample:{count:samples},
      depthStencil:{depthWriteEnabled:!lighting,depthCompare:lighting?'always':'less-equal',format:'depth24plus'}
    });
  }
  const [back,stock,sparks]=await Promise.all([
    makePipeline('skyVertex','sky',[]),
    makePipeline('cut','stock',[[0,'float32x3'],[12,'float32'],[16,'float32x4']]),
    makePipeline('sparks','shine',[[0,'float32x3'],[12,'float32x2'],[20,'float32x3']],true)
  ]);
  const buffer=size=>device.createBuffer({size,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});
  const particles=sparkData(word);
  const stars=buffer(particles.byteLength);
  device.queue.writeBuffer(stars,0,particles);
  const pose=makeDove();
  let cityMesh,cityCount,dove,depth,msaa,width,height;
  function resize(w,h) {
    if(width===w && height===h) return;
    if(width!==w || Math.abs(width/height-w/h)>.001) {
      const sheet=city(w/h);
      cityMesh?.destroy();
      cityMesh=buffer(sheet.vertices.byteLength);
      cityCount=sheet.count;
      device.queue.writeBuffer(cityMesh,0,sheet.vertices);
    }
    width=w;height=h;
    const texture=format=>device.createTexture({size:[w,h],sampleCount:samples,format,usage:GPUTextureUsage.RENDER_ATTACHMENT});
    depth?.destroy();
    msaa?.destroy();
    depth=texture('depth24plus');
    if(samples>1)msaa=texture(format);
  }
  const uniforms=new Float32Array(20);
  return function render(target,state) {
    resize(target.width,target.height);
    const {time,opening,flight,light,burst,charge,tilt,shiftX,shiftY,zoom,x,y,scale,cover}=state;
    const aspect=width/height;
    const {floor,span}=framing(aspect);
    uniforms.set([aspect,time,opening,height,tilt,shiftX,shiftY,zoom,flight,light,burst,charge,
      x,y,scale,floor,span*.228,.272,Math.min(.087,span*.144),Math.min(.82*aspect,.92)]);
    device.queue.writeBuffer(globals,0,uniforms);
    const encoder=device.createCommandEncoder();
    const pass=encoder.beginRenderPass({
      colorAttachments:[{view:(msaa||target).createView(),resolveTarget:msaa?target.createView():undefined,
        loadOp:'clear',clearValue:[0,0,0,0],storeOp:msaa?'discard':'store'}],
      depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}
    });
    pass.setBindGroup(0,bind);
    if(!cover) {
      pass.setPipeline(back);
      pass.draw(3);
      if(tilt<.96) {
        pass.setPipeline(stock);
        pass.setVertexBuffer(0,cityMesh);
        pass.draw(cityCount);
      }
    }
    if(burst<1){
      const shape=pose(state);
      if(!dove) dove=buffer(shape.vertices.byteLength);
      device.queue.writeBuffer(dove,0,shape.vertices);
      pass.setPipeline(stock);
      pass.setVertexBuffer(0,dove);
      pass.draw(shape.count);
    }
    if(!cover) {
      pass.setPipeline(sparks);
      pass.setVertexBuffer(0,stars);
      const full=flight>=3.42;
      pass.draw(6,full?particles.length/8:820);
    }
    pass.end();
    device.queue.submit([encoder.finish()]);
  };
}

export async function renderer(canvas,onLost) {
  const adapter=await navigator.gpu?.requestAdapter();
  if(!adapter) return null;
  const load=async file=>{
    const response=await fetch(new URL(file,import.meta.url));
    if(!response.ok) throw Error('Cannot load '+file);
    return response;
  };
  const [device,stage,lights,word]=await Promise.all([adapter.requestDevice(),
    load('stage.wgsl').then(r=>r.text()),load('lights.wgsl').then(r=>r.text()),load('name.bin').then(r=>r.arrayBuffer())]);
  const context=canvas.getContext('webgpu');
  const format=navigator.gpu.getPreferredCanvasFormat();
  const draw=await makeStage(device,format,stage+'\n'+lights,new Int16Array(word));
  context.configure({device,format,alphaMode:'opaque'});
  device.lost.then(onLost);
  return state=>draw(context.getCurrentTexture(),state);
}
