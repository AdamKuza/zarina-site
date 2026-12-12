'use strict';
// Distances use integer multiples of 2^-14. Encode binary16 directly,
// with the same half-up rounding as the original conversion.
function halfDistance(n){
 if(!n)return 0;
 const a=Math.abs(n),e=31-Math.clz32(a);
 return (n<0?32768:0)+(e<<10)+((a*1024+((1<<e)>>1))>>e);
}
async function readAsset(name){
 const response=await fetch(name);
 if(!response.ok)throw Error('Missing '+name);
 if(name==='heart.wgsl')return response.text();
 const stream=response.body.pipeThrough(new DecompressionStream('deflate'));
 return new Int8Array(await new Response(stream).arrayBuffer());
}
function loadVolume(device,encoded){
 const {width,height,depth}=model;
 if(encoded.length!==width*height*depth)throw Error('Incomplete volume');
 const field=device.createTexture({dimension:'3d',size:[width,height,depth],format:'r16float',
  usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
 const slab=8,row=new Int32Array(width),sdf=new Uint16Array(width*height*slab);
 // This model is clamped to [-.25,.125] (also checked by the asset test).
 const bias=model.scale/4,table=new Uint16Array(bias+model.origin+1);
 for(let i=0;i<table.length;i++)table[i]=halfDistance(i-bias);
 // At this wall thickness the first interior distance fits exactly in f16.
 const interior=halfDistance(-floor(model.wall*model.scale)-1);
 let k=0;
 for(let z=0;z<depth;z+=slab){
  const count=min(slab,depth-z);
  let index=0;
  for(let slice=0;slice<count;slice++){
   row.fill(0);
   for(let y=0;y<height;y++){
    let total=model.origin;
    for(let x=0;x<width;x++){
     row[x]+=encoded[k++];total+=row[x];sdf[index++]=table[total+bias];
    }
    if(((z+slice)&3)===2&&(y&3)===2){
     const start=index-width;
     for(let x=2;x<width;x+=4){
      if(sdf[start+x]>=interior)liquid.addInterior(x,y,z+slice);
     }
    }
   }
  }
  device.queue.writeTexture({texture:field,origin:[0,0,z]},sdf,
   {bytesPerRow:width*2,rowsPerImage:height},[width,height,count]);
 }
 return field.createView();
}
async function setup3D(){
 // Overlap network, adapter selection, decompression and shader compilation.
 const adapter=await navigator.gpu.requestAdapter();
 if(!adapter)return fallback();
 const volume=readAsset('interior.bin');
 // Observe errors immediately, including when device creation fails first.
 volume.catch(()=>{});
 const [device,shader]=await Promise.all([adapter.requestDevice(),readAsset('heart.wgsl')]);
 const ctx=volumeCanvas.getContext('webgpu');
 const format=navigator.gpu.getPreferredCanvasFormat();
 function stop(error){
  if(useFrames)return;
  console.warn(error);
  fallback();device.destroy();
 }
 device.lost.then(stop);
 device.addEventListener('uncapturederror',e=>stop(e.error));
 try{
 if(!ctx)throw Error('Canvas WebGPU unavailable');
 const code=shader.replaceAll('BUBBLE_COUNT',model.bubbles).replaceAll('DROP_COUNT',model.drops).replaceAll('WALL_WIDTH',model.wall);
 const module=device.createShaderModule({code});
 const compute=entryPoint=>device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint}});
 const render=(entryPoint,target)=>device.createRenderPipelineAsync({
  layout:'auto',vertex:{module,entryPoint:'triangle'},fragment:{module,entryPoint,targets:[{format:target}]}
 });
 const hdr='rgba16float';
 const [field,waves,particles,ink,glass,bright,resolve]=await Promise.all([
  volume.then(encoded=>loadVolume(device,encoded)),compute('propagate'),compute('advect'),compute('spread'),
  render('heart',hdr),render('glare',hdr),render('finish',format)
 ]);
 if(useFrames)return;
 ctx.configure({device,format,alphaMode:'premultiplied'});
 const sampler=device.createSampler({minFilter:'linear',magFilter:'linear'});
 const buffer=(size,usage)=>device.createBuffer({size,usage});
 // Six vec4 cues follow the two 3x3 matrices. WGSL aligns each
 // successive vec3 pigment coefficient to a new 16-byte boundary.
 const paintOffset=48;
 const data=new Float32Array(paintOffset+4*material.length);
 let lastMaterial;
 const uniforms=buffer(data.byteLength,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST);
 const balls=buffer((model.bubbles+model.drops*2+model.drops/4)*16,GPUBufferUsage.STORAGE|GPUBufferUsage.UNIFORM);
 function bind(pipeline,resources){
  const entries=Object.entries(resources).map(([key,resource])=>({binding:Number(key),resource}));
  return device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries});
 }
 const grid=[128,128];
 const fields=[0,1].map(()=>device.createTexture({size:grid,format:hdr,
  usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING}).createView());
 // The glass is shallow. Keep the fine grid in the plane of the curls.
 const inkSize=[208,208,8];
 const dye=[0,1].map(()=>device.createTexture({dimension:'3d',size:inkSize,format:'rgba8unorm',
  usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING}).createView());
 const scene={0:{buffer:uniforms},1:field,2:sampler};
 const mixing=dye.map((tex,i)=>bind(ink,{0:scene[0],2:sampler,9:tex,10:dye[i^1]}));
 const passes=fields.map((tex,i)=>({
  simulate:bind(waves,{...scene,3:tex,4:fields[i^1],6:{buffer:balls}}),
  bubbles:bind(particles,{...scene,3:tex,5:{buffer:balls}}),
  render:dye.map(d=>bind(glass,{...scene,3:tex,6:{buffer:balls},9:d}))
 }));
 const cues=data.subarray(24,paintOffset);
 let size=0,sceneTex,bloomTex,sceneView,bloomView,glareGroup,finalGroup;
 function resizeTargets(n){
  size=n;volumeCanvas.width=volumeCanvas.height=n;
  sceneTex?.destroy();bloomTex?.destroy();
  const texture=side=>device.createTexture({size:[side,side],format:hdr,
   usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});
  sceneTex=texture(n);bloomTex=texture(n/4);
  sceneView=sceneTex.createView();bloomView=bloomTex.createView();
  glareGroup=bind(bright,{2:sampler,7:sceneView});
  finalGroup=bind(resolve,{2:sampler,7:sceneView,8:bloomView});
 }
 const minSize=256,maxSize=832;
 let cap=544,slow=0,stable=0,previous=-1,side=0,pending=0,kickPower=0;
 let sprayTime=0,inFlight=0,skipped=0,lastSensor=false;
 let inkSide=0,hasInk=false;
 const step=1/120;
 const complete=()=>{inFlight--};
 function draw(encoder,pipeline,group,view){
  const p=encoder.beginRenderPass({colorAttachments:[{view,loadOp:'clear',storeOp:'store'}]});
  p.setPipeline(pipeline);p.setBindGroup(0,group);p.draw(3);p.end();
 }
 render3D=(f,t,dt,pose)=>{
  try{
   // Keep the display close to the latest touch even on a busy GPU.
   if(inFlight>=2){
    skipped=min(.12,skipped+dt);
    return;
   }
   dt=min(.12,dt+skipped);skipped=0;
   if(!reduce&&dt>.029)slow+=dt;
   else slow=max(0,slow-dt*.42);
   stable=dt>0&&dt<.021?stable+dt:0;
   if(slow>.44){
    cap=max(minSize,floor(min(size||cap,cap)*.82));slow=stable=0;
   }
   if(stable>2.2&&cap<maxSize){
    cap=min(maxSize,Math.round(cap*1.14));stable=0;
   }
   const wanted=4*Math.round(min(cap,max(minSize,S*min(devicePixelRatio*1.35,2.95)*1.15))/4);
   const sensor=gravity.pitch!==null;
   const repaint=lastMaterial!==material;
   if(repaint){
    material.forEach((value,i)=>data.set(value,paintOffset+i*4));
    lastMaterial=material;
   }else if(reduce&&size===wanted&&previous===f&&!sensor&&!lastSensor&&f===0)return;
   lastSensor=sensor;
   previous=f;
   if(size!==wanted)resizeTargets(wanted);
   const state=liquid.update(f,pose,dt);
   const {view,basis,level,surge,reset,omega,speed}=state;
   for(let i=0;i<3;i++){data.set(view[i],4*i);data.set(basis[i],12+4*i)}
   kickPower=min(1.45,kickPower*exp(-dt*20)+kick);
   kick=0;
   cues[0]=level;cues[1]=f;cues[2]=t;cues[3]=dt*motion;
   cues[4]=pose.flow;cues[5]=kickPower;cues[6]=omega;cues[7]=speed;
   cues[8]=limit(dx*.68+pulseSign*.14,.68);cues[9]=limit(dy*.27+.05,.34);
   cues[10]=surge;cues[11]=reset?1:0;cues[12]=beat*motion;
   cues[13]=smooth((charge-timing.fireStart)/(timing.ignite-timing.fireStart));
   // No ray can hit spray before the first launch or after its maximum age.
   if(reset||cues[4]<Math.fround(.08))sprayTime=0;
   else if(state.shock>.05||cues[5]>.34)sprayTime=3.25;
   else sprayTime=max(0,sprayTime-cues[3]);
   cues[14]=sprayTime;
   cues[16]=state.fx;cues[17]=state.fz;cues[18]=state.lift;cues[19]=state.shock;
   // A full vessel can drain again. Freeze the last field until then so
   // releasing the heart reveals the same swirls. Clear on the next fill.
   if(reset||f===0)hasInk=false;
   const mixInk=!reduce&&f>0&&f<1&&(hasInk||hold!==null);
   cues[20]=min(dt,.065);
   cues[21]=hasInk?0:1;
   cues[22]=hold!==null?1:0;
   cues[23]=mixInk?1:0;
   device.queue.writeBuffer(uniforms,0,data,0,repaint?data.length:paintOffset);
   const encoder=device.createCommandEncoder();
   const compute=encoder.beginComputePass();
   pending+=dt;
   // Fixed step CFL bound. Both textures are overwritten on restart.
   if(reset)pending=2*step;
   if(pending>=step&&(reset||pose.flow>0))compute.setPipeline(waves);
   while(pending>=step){
    if(reset||pose.flow>0){
     compute.setBindGroup(0,passes[side].simulate);
     compute.dispatchWorkgroups(grid[0]/8,grid[1]/8);
     side^=1;
    }
    pending-=step;
   }
   compute.setPipeline(particles);compute.setBindGroup(0,passes[side].bubbles);
   compute.dispatchWorkgroups(Math.ceil((model.bubbles+model.drops)/64));
   if(mixInk){
    compute.setPipeline(ink);compute.setBindGroup(0,mixing[inkSide]);
    compute.dispatchWorkgroups(inkSize[0]/8,inkSize[1]/8,inkSize[2]);
    inkSide^=1;hasInk=true;
   }
   compute.end();
   draw(encoder,glass,passes[side].render[inkSide],sceneView);
   draw(encoder,bright,glareGroup,bloomView);
   draw(encoder,resolve,finalGroup,ctx.getCurrentTexture().createView());
   device.queue.submit([encoder.finish()]);
   inFlight++;
   device.queue.onSubmittedWorkDone().then(complete,stop);
   if(showPoster){
    poster.hidden=true;volumeCanvas.hidden=false;showPoster=false;
    gravity.ready();
   }
  }catch(error){stop(error)}
 };
 }catch(error){stop(error)}
}
