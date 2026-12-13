'use strict';
const $=s=>document.querySelector(s), heart=$('#heart'), hint=$('#hint'), again=$('#again'), title=$('h1');
const gem=$('#gem');
const canvas=$('#space'), ctx=canvas.getContext('2d',{alpha:false});
const {sin,cos,PI,random,exp,min,max,floor}=Math;
const clamp=x=>max(0,min(1,x)),mix=(a,b,f)=>a+(b-a)*f;
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
// All scene cues are in seconds, measured from the start of an uninterrupted hold.
const timing=Object.freeze({fill:3.45, fireStart:3.95, ignite:4.75, reveal:.62, drain:1.55});
const dedication="Zarina, je t'aime";
const motion=reduce?0:1;
const model={width:144,height:288,depth:96,scale:16384,origin:2048,bubbles:32,drops:32,wall:.091};
let W,H,X,Y,S,dpr,hold=null,charge=0,finalTime=-1,time=0,phase=.7,pop=0,beat=0,last=null;
let chargeAt=0,frameId=null;
function resize(){
 W=max(1,innerWidth);H=max(1,innerHeight);X=W/2;Y=H*.46;S=min(W*.695,H*.476,476);
 dpr=min(devicePixelRatio,2,Math.sqrt(2400000/(W*H)));
 canvas.width=Math.ceil(W*dpr);canvas.height=Math.ceil(H*dpr);
 ctx.setTransform(dpr,0,0,dpr,0,0);
 gem.style.width=gem.style.height=S*1.15+'px';
 heart.style.cssText='width:'+S+'px;height:'+S*.86+'px;top:'+Y+'px';
 hint.style.top=min(H-48,Y+S*.395+min(H*.145,136))+'px';
 title.style.top=(H*.57-S*.784-min(41,H*.062))+'px';
 again.style.top=min(H-38,H*.57+S*.43+H*.106)+'px';
}
resize();addEventListener('resize',resize);
function surface(w,h=w){
 let c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
