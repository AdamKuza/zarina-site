import { gauge, finish, releaseWindow, shot } from './flight.js';
import { renderer } from './gpu.js';

const $=q=>document.querySelector(q);
const canvas=$('canvas'), stage=$('#stage'), pages=$('#pages');
const controls=$('#controls'), button=$('#hold'), again=$('#again');
const label=$('#hold span'), hint=$('#hint'), status=$('#status');
const bead=$('.bead'), zone=$('.zone');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
zone.style.left=releaseWindow[0]*100+'%';
zone.style.width=(releaseWindow[1]-releaseWindow[0])*100+'%';

let draw, stills, frame=0, last=0, clock=0, flight=-1, miss=0, power=0;
let press=null, ready=false, dimsChanged=true, restarting=false;
let aspect=1, mode='', lastPage=-1;

function request() {
  if(!frame && !document.hidden) frame=requestAnimationFrame(tick);
}
function resize() {
  dimsChanged=true;
  request();
}
function measure() {
  const {clientWidth:w,clientHeight:h}=stage;
  if(!w||!h) return;
  dimsChanged=false;
  aspect=w/h;
  const scale=Math.min(devicePixelRatio||1,2.4,Math.sqrt(1850000/(w*h)),4096/Math.max(w,h));
  const width=Math.round(w*scale),height=Math.round(h*scale);
  if(width!==canvas.width||height!==canvas.height){
    canvas.width=width;
    canvas.height=height;
  }
  if(stills){
    const type=aspect<.69?'tall':aspect<1.22?'square':'wide';
    if(mode!==type){
      mode=type;
      lastPage=-1;
      pages.replaceChildren();
      for(let i=0;i<6;i++) {
        const image=new Image();
        image.alt='';
        image.src=type+'-'+i+'.webp';
        pages.append(image);
      }
    }
  }
}

function fallback() {
  draw=null;
  stills=true;
  canvas.hidden=true;
  resize();
}
function showPage(t) {
  const page=t<0?0:t<.6?1:t<2.23?2:t<3.86?3:t<5.9?4:5;
  if(page===lastPage) return;
  for(let i=0;i<pages.children.length;i++) pages.children[i].classList.toggle('visible',i<=page);
  lastPage=page;
}
function indicate(now) {
  const info=gauge(Math.max(0,now-press.started)/1000);
  power=info.value;
  bead.style.left=power*100+'%';
  if(info.ready!==ready){
    ready=info.ready;
    controls.classList.toggle('ready',ready);
    label.textContent=ready?'Отпусти!':'Держи…';
    status.textContent=label.textContent;
    if(ready && !motion.matches) navigator.vibrate?.(18);
  }
}
function begin(key,now) {
  if(press || flight>=0 || restarting) return;
  miss=0;
  press={key,started:now};
  label.textContent='Держи…';
  hint.textContent='Отпусти в золотой зоне';
  controls.classList.add('holding');
  indicate(now);
  request();
}
function launch() {
  flight=motion.matches?finish:0;
  controls.inert=true;
  status.textContent='Голубь взлетает';
  if(!motion.matches) navigator.vibrate?.([42,36,26]);
  request();
}
function end(key,cancel=false) {
  if(!press || key!==press.key) return;
  const release=gauge((performance.now()-press.started)/1000);
  // Accept what the last painted frame showed if the display is a frame behind.
  const success=!cancel && (release.ready || ready);
  press=null;
  ready=false;
  controls.classList.remove('holding','ready');
  label.textContent='Удерживай';
  if(success) launch();
  else if(!cancel) {
    miss=1;
    hint.textContent='Ещё раз — отпусти на золотом';
    status.textContent=hint.textContent;
  }
  request();
}
function complete() {
  again.hidden=false;
  status.textContent='Зарина';
}
function tick(now) {
  frame=0;
  if(document.hidden) return;
  const busy=press || miss>.01 || clock<1.5 || flight>=0 && flight<finish;
  if(!dimsChanged && !busy && last && now-last<31 && !motion.matches) {
    request();
    return;
  }
  const elapsed=last?Math.max(0,Math.min(.08,(now-last)/1000)):0;
  last=now;
  if(dimsChanged) measure();
  if(!draw && !stills) {
    if(press) {indicate(now);request()}
    return;
  }
  clock+=elapsed;
  if(press) indicate(now);
  else power=motion.matches ? 0 : power*Math.exp(-elapsed*9);
  miss*=Math.exp(-elapsed*7);
  if(flight>=0){
    flight=motion.matches?finish:Math.min(finish,flight+elapsed);
    if(flight===finish && again.hidden && !restarting) complete();
  }
  if(draw) {
    try {
      draw(shot(aspect,clock,flight,power,miss,motion.matches));
    } catch (error) {
      console.error(error);
      fallback();
      return;
    }
  } else showPage(flight);
  if(press || (!motion.matches && (draw || (flight>=0 && flight<finish)))) request();
}

function cancel(){if(press)end(press.key,true)}
button.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0 || press) return;
  e.preventDefault();
  button.setPointerCapture(e.pointerId);
  begin(e.pointerId,performance.now());
});
button.addEventListener('pointerup',e=>end(e.pointerId));
for(const type of ['pointercancel','lostpointercapture']) button.addEventListener(type,e=>end(e.pointerId,true));
button.addEventListener('contextmenu',e=>e.preventDefault());
for(const type of ['keydown','keyup']) button.addEventListener(type,e=>{
  if(e.key!==' ' && e.key!=='Enter') return;
  e.preventDefault();
  if(e.repeat) return;
  if(type==='keydown') begin(e.key,performance.now());
  else end(e.key);
});
// Assistive technology may send only an activation, with no press duration.
button.addEventListener('click',e=>{
  if(e.detail===0 && !press && flight<0 && !restarting) launch();
});
button.addEventListener('blur',cancel);
window.addEventListener('blur',cancel);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    cancel();
    cancelAnimationFrame(frame);
    frame=last=0;
  } else resize();
});
again.addEventListener('click',()=>{
  if(restarting) return;
  restarting=true;
  stage.classList.add('turn');
  again.hidden=true;
  setTimeout(()=>{
    flight=-1;
    clock=power=last=miss=0;
    status.textContent='';
    controls.inert=false;
    hint.textContent='Отпусти в золотой зоне';
    stage.classList.remove('turn');
    restarting=false;
    request();
  },motion.matches?0:340);
});
window.addEventListener('resize',resize);
motion.addEventListener('change',resize);
new ResizeObserver(resize).observe(stage);
renderer(canvas,fallback).then(render=>{
  if(!render) return fallback();
  draw=render;
  last=0;
  resize();
}).catch(error=>{console.warn(error);fallback()});
