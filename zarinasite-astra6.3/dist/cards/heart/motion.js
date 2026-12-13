'use strict';
const RAD=PI/180, volumeCanvas=$('#volume'), poster=$('#crystal'), strip=$('#frames');
const limit=(v,m)=>max(-m,min(v,m));
let dx=0,dy=0,lastPointer,tilt=0,nod=0,sloshX=0,sloshZ=0,vx=0,vz=0;
let pulseSign=1,dragX=0,dragZ=0;
function lean(e){
 if(!e.isPrimary || reduce || palette.owns(e))return;
 const x=limit((e.clientX-X)*2/S,1);
 const y=limit((e.clientY-Y)*2/S,1);
 if(typeof hold==='object'&&hold!==null&&e.pointerId!==hold)return;
 const down=e.pointerId===hold;
 if(lastPointer && (down||e.type==='pointermove')){
  const gain=down?2.8:1.55;
  dragX=limit(dragX-gain*(x-lastPointer.x),1);
  dragZ=limit(dragZ+gain*(y-lastPointer.y),1);
 }
 if(down && lastPointer){
  kick+=min(.36,Math.hypot(x-lastPointer.x,y-lastPointer.y)*.85);
  vx=limit(vx+(x-lastPointer.x)*1.5,2.4);
  vz=limit(vz+(y-lastPointer.y)*1.1,1.9);
 }
 dx=down?x:x*.48;
 dy=down?y:y*.48;
 lastPointer={x,y};
}
function relax(){dx=dy=0;lastPointer=null;dragX=dragZ=0}
addEventListener('pointermove',lean);
addEventListener('pointerdown',lean);
function pointerEnd(e){
 if(hold===e.pointerId)release(e.pointerId,e.type==='pointerup');
 else if(e.isPrimary&&hold===null)relax();
}
addEventListener('pointerup',pointerEnd);
addEventListener('pointercancel',pointerEnd);
addEventListener('blur',relax);
let kick=0;
function rippleBeat(){
 if(reduce||useFrames)return;
 pulseSign=-pulseSign;
 const strength=hold===null?.105:.58;
 kick+=strength;
 vx+=pulseSign*strength*.91; vz+=strength*.35;
}
function evolve(t,f,dt){
 tilt+=(dx-tilt)*(1-exp(-dt*7));
 nod+=(dy-nod)*(1-exp(-dt*6));
 if(useFrames||!render3D)return null;
 // Coupled damped tilt of the free surface. The glass responds first and
 // the liquid follows, overshooting slightly on abrupt turns or release.
 const steps=max(1,Math.ceil(dt*120)), h=dt/steps;
 const tx=.078*sin(2.57*t)+.18*tilt+.046*sin(5.2*t+f*7);
 const tz=.042*cos(2*t)+.14*nod;
 for(let j=0;j<steps;j++){
  vx+=((tx-sloshX)*58-5.8*vx)*h;
  vz+=((tz-sloshZ)*68-6.2*vz)*h;
  sloshX+=vx*h;sloshZ+=vz*h;
 }

 const flow=motion*(1-smooth((f-.72)/.28));
 const sx=flow*limit(sloshX,.30),sz=flow*limit(sloshZ,.24);
 const yaw=-24+motion*(-11*sin(.92*t+.7)+22*sin(f*PI)**2+tilt*39);
 const pitch=20+motion*(3.6*sin(1.17*t-.53)-nod*12);
 const roll=-3+motion*(3.25*sin(1.45*t-.55)-tilt*9+sx*18);
 return {yaw,pitch,roll,sx,sz,flow};
}
