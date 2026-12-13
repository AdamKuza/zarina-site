'use strict';
function makeGlow(rgb,c){
 const g=c.getContext('2d');
 g.clearRect(0,0,128,128);
 const grad=g.createRadialGradient(64,64,0,64,64,64);
 for(let [r,a] of [[0,1],[.12,.78],[.32,.42],[.55,.16],[.8,.04],[1,0]])grad.addColorStop(r,'rgba('+rgb+','+a+')');
 g.fillStyle=grad;g.fillRect(0,0,128,128);
}
const glows=Array.from({length:5},()=>surface(128));
let material,colors,backupColors,streaks,points,fireRamp;
function changeColors(pair){
 const [a,b]=pair;
 const idleChanged=colors?.[0]!==a,heldChanged=colors?.[1]!==b;
 colors=pair;
 material=[...Object.values(a.glass),...Object.values(b.glass),...b.ink];
 backupColors=frameColors(a,b);
 prevIndex=-1;
 if(idleChanged){
  if(!poster.hidden)poster.style.filter=a.hue===originalHues[0]?'':'hue-rotate('+(a.hue-originalHues[0])+'deg)';
  makeGlow(a.glow,glows[0]);makeGlow(a.spark,glows[3]);
 }
 if(heldChanged){
  makeGlow(b.glow,glows[1]);makeGlow(b.fire,glows[2]);makeGlow(b.spark,glows[4]);
 }
 streaks=pair.map(p=>cssRGB(p.streak));
 points=pair.map(p=>cssRGB(p.star));
 title.style.textShadow='0 0 12px '+cssRGB(b.title)+',0 0 36px '+cssRGB(b.halo);
 again.style.color=cssRGB(rotateRGB([255,210,201],b.hue));
 fireRamp=b.hue%360?[spectrum(b.hue),spectrum(b.hue+60)]:null;
}
function glow(x,y,w,h,idx,a){
 if(a<=0)return;
 ctx.globalAlpha=clamp(a);ctx.drawImage(glows[idx],x-w/2,y-h/2,w,h);
}
function star(x,y,r,idx,a,cross){
 if(a<.015)return;
 glow(x,y,r*10,r*10,idx,a*.6);
 ctx.globalAlpha=clamp(a);ctx.fillStyle=points[idx-3];
 ctx.beginPath();ctx.arc(x,y,r*.78,0,PI*2);ctx.fill();
 if(cross){
  ctx.beginPath();ctx.moveTo(x-r*5,y);ctx.quadraticCurveTo(x,y,x,y-r*6);
  ctx.quadraticCurveTo(x,y,x+r*5,y);ctx.quadraticCurveTo(x,y,x,y+r*6);
  ctx.quadraticCurveTo(x,y,x-r*5,y);ctx.fill();
 }
}
const dust=Array.from({length:420},(_,i)=>{
 const a=random()*PI*2,d=.36+random()**1.5*1.63,z=random(),s=random()*6.28;
 return {a,d,z,s,shine:i%17===0,r:.4+1.4*z**3,rate:.8+1.5*z};
});
function stars(t,heat){
 const scale=min(1,S/245);
 for(const p of dust){
  const a=p.a+.03*sin(t*.4+p.s),d=p.d+.045*cos(t*.62+p.a);
  const x=S*cos(a)*d,y=S*sin(a)*d*.82+S*.055*sin(t*.68+p.s);
  if(Math.abs(x)>X+20||Math.abs(y)>H*.68)continue;
  const tw=.5+.5*cos(p.s+t*p.rate),v=(.14+.86*tw**2)*clamp(1.28-d*.62);
  star(x,y,p.r*scale,p.z<heat?4:3,v,p.shine);
 }
}
const particles=[],pool=[];
const maxParticles=900;
function emit(count,heat){
 const n=min(maxParticles-particles.length,Math.round(count*(reduce ? .1 : 1)));
 for(let i=0;i<n;i++){
  let a=random()*2*PI,speed=.18+random()*1.85,d=.24+random()*.23;
  const p=pool.pop()||{};
  const ax=cos(a),ay=sin(a);
  p.x=ax*d;p.y=ay*d*.85;p.u=ax*speed;p.v=ay*speed;
  p.life=.45+random()*1.55;p.age=0;p.hot=random()<heat;p.r=.55+random()*1.7;
  particles.push(p);
 }
}
function sparks(dt){
 const drag=exp(-dt*2);
 for(let i=particles.length-1;i>=0;i--){
  const p=particles[i];p.age+=dt;
  if(p.age>=p.life){
   particles[i]=particles[particles.length-1];particles.pop();pool.push(p);continue;
  }
  p.x+=dt*p.u;p.y+=dt*p.v;p.u*=drag;p.v=p.v*drag-dt*(p.hot?.58:.1);
  let a=1-p.age/p.life,x=p.x*S,y=p.y*S;
  if(Math.abs(x)>X+30||Math.abs(y)>H*.6+30)continue;
  ctx.globalAlpha=a*.72;ctx.strokeStyle=streaks[p.hot?1:0];ctx.lineWidth=p.r*.66;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-p.u*14,y-p.v*14);ctx.stroke();
  star(x,y,p.r,p.hot?4:3,a,false);
 }
}
// The trace carries a pulse out from the heart on each beat.
const shape=[[0,0],[.09,0],[.135,-.11],[.16,.06],[.20,0],[.22,-.13],[.245,.34],[.284,-1],[.322,.63],[.356,-.26],[.382,.05],[.405,0],[.47,0],[.51,-.14],[.56,0],[.63,0],[.66,.08],[.68,-.32],[.70,.17],[.72,-.05],[.74,0],[1,0]];
const strokes=[[12,.034],[6,.075],[3,.17],[1.3,.88]];
function trace(heat,fire){
 const narrow=clamp((S/W-.42)*4.2);
 const base=S*(.354+narrow*.114),span=min(X-base,S*1.72), height=min(S*.205,span*(.19+.114*narrow))*(1+beat*.24);
 const [a,b]=colors;
 const color=cssRGB(a.pulse.map((c,i)=>mix(c,mix(b.pulse[i],b.hot[i],fire),heat)));

  let path=new Path2D();path.moveTo(-.18*S,0);let grad=ctx.createLinearGradient(0,0,span,0);
  grad.addColorStop(0,color);grad.addColorStop(.28,color);grad.addColorStop(.89,'transparent');grad.addColorStop(1,'transparent');
  let px=(phase+.145*narrow*sin(phase*PI))*span,py=0;
  shape.forEach(([x,y],i)=>{
   path.lineTo((x+.145*narrow*sin(x*PI))*span,y*height);
   if(i&&x>=phase&&shape[i-1][0]<phase){
    let [u,v]=shape[i-1];py=height*mix(v,y,(phase-u)/(x-u));
   }
  });
 for(let side=-1;side<=1;side+=2){
  ctx.save();ctx.scale(side,1);ctx.translate(base,0);
  ctx.strokeStyle=grad;ctx.lineJoin='round';
  for(const [width,a] of strokes){
   ctx.globalAlpha=a;ctx.lineWidth=width;ctx.stroke(path)
  }
  if(!reduce)star(px,py,2.1,heat>.5?4:3,clamp(1.25-phase*1.6),false);
  ctx.restore();
 }
}
