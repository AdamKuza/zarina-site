// Each dispatch reads the previous field and writes the other one.
export function simulation(device,measure,propagate,uniform,bind) {
  const N=192;
  const surfaces=[0,1].map(()=>device.createTexture({size:[N,N],format:'rgba16float',
    usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING}).createView());
  const contacts={buffer:device.createBuffer({size:9*32,usage:GPUBufferUsage.STORAGE})};
  const source=bind(measure,uniform,null,null,null,null,null,null,null,contacts);
  const fields=surfaces.map((surface,i)=>bind(propagate,uniform,null,null,null,null,null,
    surface,surfaces[1-i],null,contacts));
  let phase=0,tick=-1;
  function advance(encoder,time){
    const now=Math.floor(time*60);
    const steps=Math.min(5,now-tick);
    if(steps<=0)return 0;
    tick=now;
    const pass=encoder.beginComputePass();
    pass.setPipeline(measure);
    pass.setBindGroup(0,source);
    pass.dispatchWorkgroups(1);
    pass.setPipeline(propagate);
    for(let i=0;i<steps;i++){
      pass.setBindGroup(0,fields[phase]);
      pass.dispatchWorkgroups(N/8,N/8);
      phase=1-phase;
    }
    pass.end();
    return 1/steps;
  }
  return {advance,surfaces,get phase(){return phase}};
}
