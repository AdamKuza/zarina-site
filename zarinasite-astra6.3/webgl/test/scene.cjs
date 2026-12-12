// Run with node --test test/scene.cjs (Node 22+). No browser or dependencies.
// Exercise the shipped script against deterministic clocks and browser API doubles.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dist = path.resolve(__dirname, '../dist');
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const script = new vm.Script(html.split('<script>')[1].split('</script>')[0] + `
 globalThis.scene = {get state(){return {charge,hold,finalTime,useFrames,render3D,playing:voices.size}},
                     timing,heart,hint,again,title,sound,strip,canvasGL};`);

function setup({ios=false, gpu=false, reduce=false, vibration=true, activated=true}={}){
 let now=0,id=0,uploaded=0;
 const callbacks=new Map(), pads=[], signals=[],draws=[], sheets=[];
 const noop=()=>{};
 const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(target,k)=>target[k]??(()=>ctx)});
 const gl=new Proxy({
  MAX_3D_TEXTURE_SIZE:1,NO_ERROR:0,getParameter:()=>1024,getExtension:()=>null,
  getProgramParameter:()=>true,getError:()=>0,
  texSubImage3D(target,level,x,y,z,w,h,d,format,type,data){
   assert.equal(z,uploaded);
   assert.equal(data.length,w*h*d);
   assert.equal(data[0],.125);
   assert(data.every(Number.isFinite));
   uploaded+=d;
  },
  drawArrays(){draws.push(now)},
  uniform4fv(name,data){assert(data.every(Number.isFinite))}
 },{get:(target,k)=>target[k]??noop});
 function element(kind){
  const events=new Map();
  return {
   style:{},hidden:true,disabled:false,textContent:'',lastChild:{textContent:'Удерживай сердце'},
   classList:{add:noop,remove:noop},setAttribute:noop,setPointerCapture:noop,focus:noop,
   getContext:type=>type==='webgl2'?(gpu?gl:null):ctx,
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
 const param={setValueAtTime:noop,linearRampToValueAtTime:noop,exponentialRampToValueAtTime:noop};
 const env=Object.assign(element(),{
  document,navigator,console,performance:{now:()=>now},innerWidth:390,innerHeight:844,devicePixelRatio:3,
  requestAnimationFrame(fn){callbacks.set(++id,fn);return id},cancelAnimationFrame:k=>callbacks.delete(k),
  matchMedia:()=>({matches:reduce}),setTimeout,Path2D:class{moveTo(){}lineTo(){}},
  Image:class{set src(key){sheets.push(key);this.naturalWidth=3104;this.complete=true}},
  fetch:async file=>new Response(fs.readFileSync(path.join(dist,file))),Response,DecompressionStream,
  AudioContext:class{
   currentTime=0;
   async resume(){} async suspend(){}
   createOscillator(){return {frequency:param,start:noop,stop:noop,connect:noop}}
   createGain(){return {gain:param,connect:noop}}
  }
 });
 env.window=env;
 script.runInNewContext(vm.createContext(env));
 const scene=env.scene;
 const pointer={pointerId:1,isPrimary:true,button:0,target:scene.heart};
 return {scene,env,document,navigator,pads,signals,draws,sheets,callbacks,
  get uploaded(){return uploaded},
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
test('page hide silences audio, cancels motor and prevents background charging',()=>{
 const b=setup(),s=b.scene;
 b.tick();s.sound.onclick();assert(s.state.playing>0);b.down();b.tick(350);
 b.document.hidden=true;b.document.dispatch('visibilitychange');b.env.dispatch('pagehide');
 assert.equal(s.state.playing,0);assert.equal(b.callbacks.size,0);assert.equal(b.signals.at(-1),0);
 b.elapse(50000);b.document.hidden=false;b.document.dispatch('visibilitychange');b.env.dispatch('pageshow');
 b.tick(300);assert.equal(s.state.charge,0);assert.equal(s.state.hold,null);
});
test('slow frames and a release between frames use wall time, even without haptics',()=>{
 const b=setup({vibration:false,reduce:true}),s=b.scene;
 b.tick();b.down();b.tick(4600);assert.equal(s.state.finalTime,-1);
 b.elapse(151);b.up();assert.equal(s.state.finalTime,0);
 b.tick(660);assert.equal(s.title.textContent,"Zarina, je t'aime");
});
test('3D volume upload, keyboard, resize, context loss and sprite recovery',async()=>{
 const b=setup({gpu:true}),s=b.scene;
 for(let i=0;i<100&&!s.state.render3D;i++)await new Promise(r=>setTimeout(r,10));
 assert(s.state.render3D);assert.equal(b.uploaded,96);b.tick();assert.equal(b.draws.length,1);
 assert.equal(b.sheets.length,0);
 b.env.innerWidth=1920;b.env.innerHeight=1080;b.env.dispatch('resize');
 const e={key:'Enter',preventDefault(){}};
 s.heart.onkeydown(e);b.tick(240);s.heart.onkeyup(e);assert.equal(s.state.hold,null);
 s.canvasGL.dispatch('webglcontextlost');b.tick();assert(s.state.useFrames);assert(!s.strip.hidden);
});
