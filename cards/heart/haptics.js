'use strict';
// A completed tap can be required for sticky activation on Android Chrome.
// Keep the original hold gesture available even before the first tap.
function makeFeedback(){
 const motor=typeof navigator.vibrate==='function';
 const caption=hint.lastChild;
 const original=motor?caption.textContent:'';
 let prime=motor && navigator.maxTouchPoints>0 &&
           navigator.userActivation?.hasBeenActive===false;
 let active=false,playing=false,roll=false,pressTime=0;
 if(prime)caption.textContent='Коснись, затем удерживай';
 function play(pattern){
  if(!motor||document.hidden||navigator.userActivation?.hasBeenActive===false)return;
  try{playing=navigator.vibrate(pattern)!==false}catch{playing=false}
 }
 function stop(){
  active=false;
  if(playing)try{navigator.vibrate(0)}catch{}
  playing=false;
 }
 function pulse(f){
  // Android drives the motor between pauses even when animation frames drop.
  const length=Math.round(32+f*46);
  const gap=Math.round(125-49*f);
  const pattern=[length,gap,Math.round(length*.72)];
  if(f>.30)pattern.push(150,28);
  if(f>.61)pattern.push(94,35,78,40);
  play(pattern);
 }
 function begin(){
  if(!motor)return;
  active=true;roll=false;pressTime=performance.now();
  if(!prime||navigator.userActivation.hasBeenActive)pulse(clamp(charge/timing.fill));
 }
 function unlock(e){
  if(!prime||!e.isPrimary||!navigator.userActivation.hasBeenActive)return;
  prime=false;caption.textContent=original;removeEventListener('pointerup',unlock);
  if((e.target===heart||e.target===hint||hint.contains(e.target)) &&
      performance.now()-pressTime<400&&!playing)play(32);
 }
 if(prime)addEventListener('pointerup',unlock);
 function full(){
  if(active)play([80,68,65,58,77]);
 }
 function update(progress,beatStart){
  if(!active)return;
  if(progress>=timing.ignite){
   play([145,62,88]);active=false;return;
  }
  if(prime&&!navigator.userActivation.hasBeenActive)return;
  if(progress>=timing.fill+.39){
   if(!roll){
    roll=true;
    play([40,90,45,76,50,62,55,49,60,37,65,29,70,23,75]);
   }
  }else if(progress<timing.fill-.14&&beatStart&&progress>.29){
   pulse(progress/timing.fill);
  }
 }
 return {begin,stop,update,full};
}
const feedback=makeFeedback();
// WebKit requires a direct touch on the native switch. A tap can tick on
// release, while after ~200 ms it tracks horizontal movement of the thumb.
// Use progressively shorter drag steps for the same gesture that tilts the heart.
function attachTouchFeedback(target){
 const pad=document.createElement('div');
 pad.className='touch-pad';
 pad.setAttribute('aria-hidden','true');
 pad.style.cssText='position:fixed;z-index:2;overflow:hidden;touch-action:none;pointer-events:none;border-radius:'+(target===heart?'44%':'0');
 document.body.appendChild(pad);
 let bounds;
 function fit(){
  const r=bounds=target.getBoundingClientRect();
  Object.assign(pad.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
 }
 fit();addEventListener('resize',fit);
 let touchId=null,started=0,previous=0,travel=0,last=0,side=false;
 function newSwitch(){
  const input=document.createElement('input');
  input.type='checkbox';
  input.setAttribute('switch','');
  input.tabIndex=-1;
  input.style.cssText='position:absolute;top:0;left:0;width:100%;height:100%;margin:0;opacity:.01;appearance:auto;pointer-events:auto;touch-action:none';
  pad.replaceChildren(input);
  return input;
 }
 let input=newSwitch();
 function align(x){
  const r=bounds;
  input.style.left=(x-r.left-r.width*(side?.91:.09))+'px';
 }
 pad.addEventListener('touchstart',e=>{
  if(heart.disabled||hold!==null||e.touches.length!==1)return;
  const point=e.changedTouches[0];
  touchId=point.identifier;
  previous=point.clientX;
  side=input.checked;
  started=last=performance.now();
  travel=0;
  align(previous);
  start(pad);
 },{passive:true});
 function changedTouch(e){
  const list=e.changedTouches;
  for(let i=0;i<list.length;i++)if(list[i].identifier===touchId)return list[i];
 }
 pad.addEventListener('touchmove',e=>{
  if(hold!==pad||touchId===null)return;
  const point=changedTouch(e);
  if(!point)return;
  const now=performance.now(),x=point.clientX;
  const progress=clamp(charge/timing.ignite);
  travel+=Math.abs(x-previous);previous=x;
  if(now-started>215&&now-last>=mix(170,46,progress)&&travel>=mix(14,3,progress)){
   side=!side;last=now;travel=0;
  }
  align(x);
  lean({isPrimary:true,pointerId:pad,clientX:x,clientY:point.clientY});
 },{passive:true});
 function end(e){
  if(touchId===null||!changedTouch(e))return;
  touchId=null;release(pad,e.type==='touchend');input.style.left='0';
  // Let the browser finish the real tap before resetting its drag state.
  const old=input;
  setTimeout(()=>{if(input===old&&touchId===null)input=newSwitch()},0);
 }
 pad.addEventListener('touchend',end,{passive:true});
 pad.addEventListener('touchcancel',end,{passive:true});
 pad.oncontextmenu=e=>e.preventDefault();
}
if(navigator.maxTouchPoints>0 && typeof navigator.vibrate!=='function' &&
   'switch' in document.createElement('input')){
 attachTouchFeedback(heart);
 attachTouchFeedback(hint);
}
