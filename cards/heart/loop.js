'use strict';
function advanceCharge(now){
 const elapsed=max(0,(now-chargeAt)/1000);
 chargeAt=max(now,chargeAt);
 const prev=charge;
 charge=max(0,min(timing.ignite,charge+elapsed*(hold!==null?1:-timing.drain)));
 if(charge>=timing.ignite){feedback.update(charge,false);ignite()}
 else if(prev<timing.fill&&charge>=timing.fill){
  feedback.full();pop=.85;emit(115,1);
 }
}
function frame(now){
 if(document.hidden){pause();return}
 frameId=requestAnimationFrame(frame);
 const elapsed=last===null?0:max(0,(now-last)/1000);
 if(reduce&&last!==null&&elapsed<.049)return;
 last=now;
 // Clamp the physics step only. Slow frames must never extend the gesture.
 const dt=min(.12,elapsed);
 time+=dt*(reduce?.14:1);
 if(finalTime>=0){
  const old=finalTime;finalTime+=elapsed;
  if(old<timing.reveal&&finalTime>=timing.reveal){
   title.textContent=dedication;document.body.classList.add('show');
   emit(110,1);
  }
 }else advanceCharge(now);
 // A palette preview only changes the render. It cannot charge the
 // gesture, actuate haptics, emit fire or reveal the dedication.
 const preview=palette.frame(now,hold!==null||finalTime>=0,charge);
 const amount=clamp(charge/timing.fill),f=max(preview,amount),heat=smooth(f);
 const fire=smooth((charge-timing.fireStart)/(timing.ignite-timing.fireStart)),end=smooth(finalTime/.95);
 phase+=dt*(.77+f*.42+fire*.44-end*.62);
 if(hold!==null)feedback.update(charge,phase>=1);
 if(phase>=1){phase%=1;rippleBeat();if(charge>0)emit(25+fire*22,heat)}
 beat=exp(-(((phase-.09)*16)**2))+.56*exp(-(((phase-.27)*20)**2));
 pop*=exp(-dt*5);
 const tremor=motion*(amount*amount*(1-end)*2.1+pop*7);
 let x=X+tremor*sin(time*102),y=Y+H*.11*end+motion*(tremor*sin(time*133)+S*.012*sin(time*1.85));
 const zoom=1+motion*(.055*beat+.009*sin(time*3.1)+pop*.11)+.075*f-.053*end;
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
 ctx.save();ctx.translate(x,y);ctx.globalCompositeOperation='lighter';
 const intensity=.58+beat*.16+pop*.5;
 glow(0,0,S*3.45,S*2.95,0,(1-heat)*intensity*.54);
 glow(0,S*.15*(1-heat),S*(3.25+fire),S*(3.2+fire),1,heat*intensity);
 if(fire)glow(0,-S*.24,S*2.4,S*2.5,2,fire*.59);
 if(pop>.01)glow(0,0,W*2,H*2,heat>.5?1:0,pop*.24*motion);
 stars(time,heat);trace(heat,fire);
 if(hold!==null||finalTime>=0){
  const count=dt*(19+f*52+fire*50);
  emit(floor(count+random()),heat);
 }
 sparks(dt);
 ctx.scale(zoom,zoom);
 glow(0,-S*.04*f,S*1.82,S*1.62,0,(1-heat)*.76);
 glow(0,S*.32*(1-f),S*1.85,S*1.68,1,heat*.97);
 if(fire){ctx.save();ctx.scale(.91,.855);fireField(time,fire);ctx.restore()}
 drawHeart(x,y,zoom,f,time,dt);
 ctx.restore();
}
heart.disabled=false;
document.fonts?.load("40px Vibes",dedication).catch(()=>{});
resume();
