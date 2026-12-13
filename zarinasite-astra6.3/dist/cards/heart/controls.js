'use strict';
function pause(){
 if(frameId!==null)cancelAnimationFrame(frameId);
 frameId=null;last=null;
 release(hold);feedback.stop();relax();
}
function resume(){
 if(document.hidden||frameId!==null)return;
 chargeAt=performance.now();
 frameId=requestAnimationFrame(frame);
}
addEventListener('pagehide',pause);
addEventListener('pageshow',resume);
document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());

function start(id){
 if(hold!==null||finalTime>=0||document.hidden)return;
 advanceCharge(performance.now());
 hold=id;kick+=.7*motion;feedback.begin();hint.style.opacity=0;pop=.58;phase=.96;
 emit(36,0);
}
function release(id,completed=false){
 if(id===null||id!==hold)return;
 // A real release can land between the last animation frame and ignition.
 if(completed){
  advanceCharge(performance.now());
  if(finalTime>=0)return;
 }
 kick+=.55*motion;feedback.stop();relax();hold=null;
 chargeAt=performance.now();
 if(finalTime<0)hint.style.opacity=1;
}
for(const target of [heart,hint]){
target.onpointerdown=e=>{
 if(e.button||!e.isPrimary||heart.disabled)return;
 try{target.setPointerCapture(e.pointerId)}catch{ /* Window handlers also track release. */ }
 start(e.pointerId);
};
target.oncontextmenu=e=>e.preventDefault();
target.onpointerup=e=>release(e.pointerId,true);
target.onlostpointercapture=target.onpointercancel=e=>release(e.pointerId);
}
heart.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat) start('key')}};
heart.onkeyup=e=>{if([' ','Enter'].includes(e.key))release('key',true)};
heart.onblur=()=>release('key');
addEventListener('blur',()=>{release(hold);feedback.stop()});
again.onclick=e=>{
 feedback.stop();
 document.body.classList.remove('show');title.textContent='';finalTime=-1;hold=null;charge=0;pop=.45;
 hint.style.pointerEvents='';hint.style.opacity=1;heart.disabled=false;particles.length=0;emit(50,0);
 relax();liquid.reset();kick=vx=vz=sloshX=sloshZ=tilt=nod=0;
 if(e?.detail===0)heart.focus({preventScroll:true});
};
function ignite(){
 relax();
 hint.style.pointerEvents='none';finalTime=0;pop=1;emit(300,1);hold=null;heart.disabled=true;
}
