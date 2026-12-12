// Run with node --test test/scene.cjs (Node 22+). No browser or dependencies.
// Exercise the shipped script against deterministic clocks and browser API doubles.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dist = path.resolve(__dirname, '../dist');
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const support=['inertia.js','gpu.js'].map(name=>fs.readFileSync(path.join(dist,name),'utf8')).join('\n');
const script = new vm.Script(support+'\n'+html.split('<script>')[1].split('</script>')[0] + `
 globalThis.scene = {get state(){return {charge,hold,finalTime,useFrames,render3D}},
                     timing,heart,hint,again,title,strip,volumeCanvas,gravity,liquid,vertical,loadVolume,halfDistance,model,
                     setup3D,prepareFire,refreshFire,get noise(){return noiseMap},get fire(){return pixels.data},
                     sensor:$("#sensor")};`);

function setup({ios=false, sensor=false, reduce=false, vibration=true, activated=true}={}){
 let now=0,id=0;
 const callbacks=new Map(), pads=[], signals=[],sheets=[];
 const noop=()=>{};
 const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(target,k)=>target[k]??(()=>ctx)});
 function element(kind){
  const events=new Map();
  return {
   style:{},hidden:true,disabled:false,textContent:'',lastChild:{textContent:'Удерживай сердце'},
   classList:{add:noop,remove:noop},setAttribute:noop,setPointerCapture:noop,focus:noop,
   getContext:()=>ctx,
   getBoundingClientRect:()=>({left:56,top:200,width:280,height:235}),
   ...(ios&&kind==='input'?{switch:false,checked:false}:{}),
   appendChild(p){pads.push(p)},replaceChildren(c){this.input=c},
   addEventListener(k,f){if(!events.has(k))events.set(k,new Set());events.get(k).add(f)},
   removeEventListener(k,f){events.get(k)?.delete(f)},
   dispatch(type,ev={}){for(const fn of events.get(type)||[])fn({...ev,type})}
  };
 }
 const nodes=new Map([...html.matchAll(/id="(\w+)"/g)].map(([,id])=>['#'+id,element()]));
 nodes.set('h1',element());
 const document=Object.assign(element(),{hidden:false,body:element(),createElement:element,querySelector:k=>nodes.get(k)});
 const navigator={maxTouchPoints:5,userActivation:{hasBeenActive:activated}};
 if(vibration&&!ios)navigator.vibrate=p=>{signals.push(Array.isArray(p)?Array.from(p):p);return true};
 const env=Object.assign(element(),{
  GPUTextureUsage:{TEXTURE_BINDING:1,COPY_DST:2},document,navigator,console,performance:{now:()=>now},innerWidth:390,innerHeight:844,devicePixelRatio:3,
  requestAnimationFrame(fn){callbacks.set(++id,fn);return id},cancelAnimationFrame:k=>callbacks.delete(k),
  matchMedia:()=>({matches:reduce}),setTimeout,clearTimeout,Path2D:class{moveTo(){}lineTo(){}},
  Image:class{set src(key){sheets.push(key);this.naturalWidth=3104;this.complete=true}},
  fetch:async file=>new Response(fs.readFileSync(path.join(dist,file))),Response,DecompressionStream,
 });
 if(sensor){
  navigator.gpu={requestAdapter:()=>new Promise(()=>{})};
  env.DeviceOrientationEvent={requestPermission:async()=>sensor};
 }
 env.window=env;
 script.runInNewContext(vm.createContext(env));
 const scene=env.scene;
 const pointer={pointerId:1,isPrimary:true,button:0,target:scene.heart};
 return {scene,env,document,navigator,pads,signals,sheets,callbacks,

  down(){scene.heart.onpointerdown(pointer)},
  up(){scene.heart.onpointerup(pointer);env.dispatch('pointerup',pointer)},
  tick(ms=16){
   assert.equal(callbacks.size,1);
   const [[key,fn]]=callbacks;callbacks.delete(key);now+=ms;fn(now);
  },
  elapse(ms){now+=ms}
 };
}
test('Android activation, cancel, ignition, repeat and on-demand sprite loading',()=>{
 const b=setup({activated:false}),s=b.scene;
 b.tick();assert(!b.sheets.includes('ruby.webp'));
 assert.match(s.hint.lastChild.textContent,/Коснись/);
 b.down();b.tick(50);assert.equal(b.signals.length,0);
 b.navigator.userActivation.hasBeenActive=true;b.up();assert.equal(b.signals.at(-1),32);
 b.tick(100);b.down();b.tick(480);s.heart.onpointercancel({pointerId:1});
 assert.equal(b.signals.at(-1),0);b.tick(500);assert.equal(s.state.charge,0);
 b.down();for(let i=0;i<96;i++)b.tick(50);
 assert(b.signals.some(p=>p.length===15));assert.deepEqual(b.signals.at(-1),[145,62,88]);
 assert(s.heart.disabled);b.up();b.tick(640);assert.equal(s.title.textContent,"Zarina, je t'aime");
 assert(b.sheets.includes('ruby.webp'));s.again.onclick();b.tick();
 assert.equal(s.state.charge,0);assert(!s.heart.disabled);assert.equal(s.title.textContent,'');
});
test('iOS native switch stays on the touch surface and follows the original finger',()=>{
 const b=setup({ios:true}),s=b.scene;
 assert.equal(b.pads.length,2);
 const p=b.pads[0];
 const touch=(x,id=11)=>({touches:[1],changedTouches:[{identifier:id,clientX:x,clientY:395}]});
 b.tick();p.dispatch('touchstart',touch(150));assert.equal(s.state.hold,p);
 b.tick(310);p.dispatch('touchmove',touch(190));assert(parseFloat(p.input.style.left)<0);
 p.dispatch('touchend',touch(190,12));assert.equal(s.state.hold,p);
 p.dispatch('touchcancel',touch(190));assert.equal(s.state.hold,null);
 b.tick(400);assert.equal(s.state.charge,0);assert.equal(b.signals.length,0);
});
test('page hide cancels motor and prevents background charging',()=>{
 const b=setup(),s=b.scene;
 b.tick();b.down();b.tick(350);
 b.document.hidden=true;b.document.dispatch('visibilitychange');b.env.dispatch('pagehide');
 assert.equal(b.callbacks.size,0);assert.equal(b.signals.at(-1),0);
 b.elapse(50000);b.document.hidden=false;b.document.dispatch('visibilitychange');b.env.dispatch('pageshow');
 b.tick(300);assert.equal(s.state.charge,0);assert.equal(s.state.hold,null);
});
test('slow frames and a release between frames use wall time, even without haptics',()=>{
 const b=setup({vibration:false,reduce:true}),s=b.scene;
 b.tick();b.down();b.tick(4600);assert.equal(s.state.finalTime,-1);
 b.elapse(151);b.up();assert.equal(s.state.finalTime,0);
 b.tick(660);assert.equal(s.title.textContent,"Zarina, je t'aime");
});
test('keyboard, resize, and recovery without WebGPU',()=>{
 const b=setup(),s=b.scene;b.tick();
 b.env.innerWidth=1920;b.env.innerHeight=1080;b.env.dispatch('resize');
 const e={key:'Enter',preventDefault(){}};
 s.heart.onkeydown(e);b.tick(240);s.heart.onkeyup(e);assert.equal(s.state.hold,null);
 assert(s.state.useFrames);assert(!s.strip.hidden);
});
test('screen gravity accounts for rotation and right-edge-down tilt',()=>{
 const {vertical}=setup().scene;
 const close=(a,b)=>assert(Math.abs(a-b)<.00001);
 close(vertical(90,0,0)[1],1);
 close(vertical(0,-90,90)[1],1);
 close(vertical(0,90,270)[1],1);
 close(vertical(0,0,0)[2],1);
 assert(vertical(45,40,0)[0]<0);
});
test('iOS sensor permission, flat pose, turn and opt out',async()=>{
 const b=setup({sensor:'granted',ios:true}),{gravity,sensor}=b.scene;
 gravity.ready();assert.equal(sensor.hidden,false);await sensor.onclick();
 b.env.dispatch('deviceorientation',{beta:0,gamma:-90});
 assert.equal(gravity.roll,Math.PI/2);
 b.env.dispatch('deviceorientation',{beta:0,gamma:0});
 assert.equal(gravity.roll,Math.PI/2);assert.equal(gravity.pitch,Math.PI/2);
 await sensor.onclick();
 b.env.dispatch('deviceorientation',{beta:20,gamma:-50});
 assert.equal(gravity.roll,0);assert.equal(gravity.pitch,null);
});
test('denied orientation permission keeps touch charging available',async()=>{
 const b=setup({sensor:'denied'});
 await b.scene.sensor.onclick();
 b.env.dispatch('deviceorientation',{beta:25,gamma:45});
 assert.equal(b.scene.gravity.pitch,null);
 b.down();b.tick(200);assert(b.scene.state.charge>0);
});
test('ink advances only during mixing, survives a full hold, and clears on restart',async()=>{
 const b=setup({sensor:'granted'}),{scene,env}=b;
 const noop=()=>{},pipeline=()=>({getBindGroupLayout:noop});
 let config,drawn;
 const swaps=[];
 const pass={
  setPipeline:noop,dispatchWorkgroups:noop,end:noop,draw:noop,
  setBindGroup(_,group){
   if(group[10])swaps.push([group[9],group[10]]);
   else if(group[9])drawn=group[9];
  }
 };
 const device={
  lost:new Promise(()=>{}),addEventListener:noop,createShaderModule:noop,
  createComputePipelineAsync:pipeline,createRenderPipelineAsync:pipeline,
  createTexture:()=>({createView:()=>({}),destroy:noop}),
  createSampler:noop,createBuffer:noop,
  createBindGroup:({entries})=>Object.fromEntries(entries.map(e=>[e.binding,e.resource])),
  createCommandEncoder:()=>({beginComputePass:()=>pass,beginRenderPass:()=>pass,finish:noop}),
  queue:{writeTexture:noop,submit:noop,onSubmittedWorkDone:async()=>{},
   writeBuffer(_,offset,data){config=Array.from(data.slice(-3))}}
 };
 env.GPUBufferUsage={UNIFORM:1,STORAGE:2,COPY_DST:4};
 env.navigator.gpu={requestAdapter:async()=>({requestDevice:async()=>device}),getPreferredCanvasFormat:()=>'rgba8unorm'};
 await scene.setup3D();
 async function step(ms){
  b.tick(ms);await Promise.resolve();
  assert.equal(scene.state.useFrames,false);
 }
 await step(16);assert.equal(swaps.length,0);
 b.down();await step(50);assert.deepEqual(config,[1,1,1]);
 assert.notEqual(swaps[0][0],swaps[0][1]);assert.equal(drawn,swaps[0][1]);
 await step(60);assert.deepEqual(config,[0,1,1]);
 assert.equal(swaps[1][0],swaps[0][1]);assert.equal(drawn,swaps[0][0]);
 await step(3500);assert.equal(swaps.length,2);
 b.up();await step(200);assert.deepEqual(config,[0,0,1]);
 assert.equal(swaps[2][0],swaps[1][1]);
 await step(2500);assert.equal(swaps.length,3);
 b.down();await step(50);assert.deepEqual(config,[1,1,1]);
});
test('binary16 lookup preserves every distance in the clamped field',()=>{
 const {model,halfDistance}=setup().scene;
 for(let n=-model.scale/4;n<=model.origin;n++){
  const a=Math.abs(n)/model.scale,e=Math.floor(Math.log2(a));
  const reference=n===0?0:(n<0?32768:0)+((e+14)<<10)+Math.round(a*1024/(2**e));
  assert.equal(halfDistance(n),reference);
 }
});
test('actual vessel stays one third full through a quarter turn',async()=>{
 const b=setup({sensor:'granted'}),{liquid,gravity,sensor}=b.scene;
 const raw=require('node:zlib').inflateSync(fs.readFileSync(path.join(dist,'interior.bin')));
 const {loadVolume,model}=b.scene;
 const uploaded=new Uint16Array(raw.length);
 const device={
  createTexture:()=>({createView(){}}),
  queue:{writeTexture({origin},slab){uploaded.set(slab,origin[2]*model.width*model.height)}}
 };
 loadVolume(device,new Int8Array(raw.buffer,raw.byteOffset,raw.byteLength));
 const pts=[];
 const firstInterior=b.scene.halfDistance(-Math.floor(model.wall*model.scale)-1);
 for(let z=0,k=0;z<96;z++){
  const row=new Int32Array(144);
  for(let y=0;y<288;y++){
   let total=2048;
   for(let x=0;x<144;x++){
    total+=row[x]+=raw.readInt8(k++);
    assert(total>=-model.scale/4&&total<=model.origin);
    assert.equal(uploaded[k-1]>=firstInterior,total/model.scale<-model.wall);
    // Expand each voxel by one sample pitch to cover the interpolation
    // footprint. Include both reflections of each stored quadrant.
    if(total/model.scale<.004){
     const u=(x+1.5)/128,v=(y-143.5)/128,w=(z+1.5)/128;
     const high=Math.abs(v)+1/128;
     assert(u<1.01&&high<.94&&w<.63);
     assert(u+Math.abs(v-.27)+1/128<1.37&&u+w<1.25&&high+w<1.16);
     if(total/model.scale<-model.wall)assert(Math.hypot(u,high,w)*110<126);
    }
    if(!(x%5||y%5||z%5)&&total/16384<-.091){
     for(const i of [-1,1])for(const j of [-1,1])pts.push([i*(x+.5)/128,(y+.5)/128-1.125,j*(z+.5)/128]);
    }
   }
  }
 }
 const pose={yaw:-22,roll:-2,pitch:19,sx:0,sz:0};
 await sensor.onclick();
 for(const [beta,gamma] of [[90,0],[0,-90],[0,0],[0,90],[-90,0]]){
  b.env.dispatch('deviceorientation',{beta,gamma});
  for(let i=0;i<80;i++){
   const {basis,level,view}=liquid.update(0,pose,.025);
   if(i%8===0){
    const [a,c,d]=basis[1];
    const frac=pts.filter(([x,y,z])=>a*x+c*y+d*z<level).length/pts.length;
    assert(Math.abs(frac-.33)<.023,frac);
   }
   if(i===79){
    const vertical=b.scene.vertical(beta,gamma,0);
    const screenUp=view.map(axis=>axis.reduce((sum,n,j)=>sum+n*basis[1][j],0));
    assert(Math.hypot(...vertical.map((n,j)=>n-screenUp[j]))<.025);
   }
  }
 }
 gravity.disable();
});
test('seeded flame matches the original five-layer renderer byte for byte',()=>{
 const {scene}=setup();
 assert.equal(scene.noise,undefined);
 scene.prepareFire();
 let seed=87325;
 const noise=scene.noise;
 for(let i=0;i<noise.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  noise[i]=seed/4294967296-.5;
 }
 const sha=require('node:crypto').createHash('sha256');
 for(let i=0;i<8;i++){
  scene.refreshFire(i*.29,Math.min(1,i*.26));
  sha.update(scene.fire);
 }
 // Baseline from 0ec7fb5, before caching rows and column weights.
 assert.equal(sha.digest('hex'),'7361aecbc275ec3327016147478508457a505afd6e03d73588ebe18901148d06');
});
test('screen-relative shake decays and disabling motion removes both inputs',async()=>{
 const b=setup({sensor:'granted'}),{sensor,gravity}=b.scene;
 b.env.orientation=90;
 b.env.DeviceMotionEvent={requestPermission:async()=>'granted'};
 await sensor.onclick();
 b.env.dispatch('deviceorientation',{beta:90,gamma:0});
 const shake=()=>b.env.dispatch('devicemotion',{acceleration:{x:15,y:0,z:0}});
 shake();
 assert(Math.abs(gravity.force[0])<1e-6);
 assert.equal(gravity.force[1],-1);
 b.elapse(130);assert.equal(gravity.force,null);
 await sensor.onclick();shake();assert.equal(gravity.force,null);
});
test('raw accelerometer ignores constant gravity but picks up an abrupt change',async()=>{
 const b=setup({sensor:'granted'}),{sensor,gravity}=b.scene;
 await sensor.onclick();
 b.env.dispatch('deviceorientation',{beta:90,gamma:0});
 for(const x of [0,0,13]){
  b.elapse(16);b.env.dispatch('devicemotion',{accelerationIncludingGravity:{x,y:9.81,z:0}});
  assert.equal(Math.abs(gravity.force[0])>.5,x!==0);
 }
 await sensor.onclick();
});
