import { webgpu } from './gpu.js';

const main=document.querySelector('main');
const canvas=document.querySelector('canvas');
const still=document.querySelector('#still');
const form=document.querySelector('form');
const input=document.querySelector('#words');
const hint=document.querySelector('#hint');
const message=document.querySelector('h1');
const again=document.querySelector('#again');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const viewport=window.visualViewport;
const duration=5.4;
let paint, frame=0, last=0, time=0, progress=0, target=0;
let look=0, aim=0, attempts=0;

function schedule() {
  if (!frame && !document.hidden) frame=requestAnimationFrame(draw);
}

function resize() {
  // The keyboard can shrink the visible viewport without changing 100dvh.
  if (viewport && viewport.scale===1) {
    main.style.height=viewport.height+'px';
    main.style.top=viewport.pageTop+'px';
  }
  const w=main.clientWidth, h=main.clientHeight;
  const scale=Math.min(devicePixelRatio,2.5,Math.sqrt(1500000/(w*h)));
  const width=Math.max(1,Math.round(w*scale)), height=Math.max(1,Math.round(h*scale));
  if (canvas.width!==width || canvas.height!==height) {
    canvas.width=width;
    canvas.height=height;
  }
  schedule();
}

async function initialize() {
  canvas.hidden=true;
  still.hidden=false;
  if (navigator.gpu) {
    try {
      paint=await webgpu(canvas,()=>{
        paint=null;
        canvas.hidden=true;
        still.hidden=false;
      });
    } catch (error) {
      console.warn('WebGPU',error);
    }
  }
  if (!paint) await fallback();
  canvas.hidden=!paint;
  still.hidden=!!paint;
  schedule();
}

async function fallback() {
  try {
    const {renderer}=await import('./renderer.js');
    paint=renderer(canvas);
  } catch (error) {
    console.warn('Лилия — статический режим',error);
    paint=null;
  }
  canvas.hidden=!paint;
  still.hidden=!!paint;
  schedule();
}

function draw(now) {
  frame=0;
  const moving=progress!==target;
  if (!reduced.matches && last && now-last<(moving || Math.abs(aim-look)>.01 ? 15 : 32)) {
    schedule();
    return;
  }
  const dt=last ? Math.min((now-last)/1000,.085) : 0;
  last=now;
  if (reduced.matches) {
    progress=target;
    look=0;
  } else {
    time+=dt;
    look+=(aim-look)*(1-Math.exp(-dt*5));
    progress=target ? Math.min(1,progress+dt/duration) : Math.max(0,progress-dt/2.5);
  }
  paint?.(time,progress,look);
  if (target && progress>=.87 && again.hidden) {
    message.textContent='Я тебя тоже, Зарина';
    again.hidden=false;
  }
  if (!target && progress===0 && form.inert) {
    form.inert=false;
  }
  if (!reduced.matches && (paint || progress!==target)) schedule();
}

function awaken() {
  if (target || form.inert) return false;
  const words=input.value.toLowerCase().trim().replace(/\s+/gu,' ').replace(/[.!…]+$/u,'');
  if (words!=='я люблю тебя') return false;
  input.blur();
  form.inert=true;
  target=1;
  still.classList.add('open');
  schedule();
  return true;
}

input.addEventListener('input',event=>{
  hint.textContent='';
  if (!event.isComposing) awaken();
});
input.addEventListener('compositionend',awaken);
form.addEventListener('submit',event=>{
  event.preventDefault();
  if (target || awaken()) return;
  hint.textContent=++attempts===1 ? 'Начни со слова «Я»' : 'Шепни цветку «Я люблю тебя»';
  input.focus();
});
again.onclick=()=>{
  target=0;
  attempts=0;
  input.value=hint.textContent=message.textContent='';
  again.hidden=true;
  still.classList.remove('open');
  schedule();
};
canvas.onpointermove=e=>{ aim=2*e.clientX/main.clientWidth-1; };
canvas.onpointerleave=canvas.onpointercancel=canvas.onpointerup=()=>{aim=0;};
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  paint=null;
  canvas.hidden=true;
  still.hidden=false;
});
canvas.addEventListener('webglcontextrestored',fallback);
document.addEventListener('visibilitychange',()=>{
  cancelAnimationFrame(frame);
  frame=last=0;
  schedule();
});
window.addEventListener('resize',resize);
viewport?.addEventListener('resize',resize);
viewport?.addEventListener('scroll',resize);
reduced.addEventListener('change',schedule);
resize();
initialize();
