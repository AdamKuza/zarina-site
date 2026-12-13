'use strict';
// The vertical in device coordinates is the last row of the Z-X-Y
// orientation matrix. Rotate it into the current screen orientation.
function vertical(beta,gamma,angle){
 const b=beta*RAD, g=gamma*RAD, a=angle*RAD;
 const x=-cos(b)*sin(g), y=sin(b);
 return [x*cos(a)-y*sin(a), x*sin(a)+y*cos(a), cos(b)*cos(g)];
}
function setupTilt(){
 const button=$('#sensor'),note=$('#note'),Sensor=window.DeviceOrientationEvent;
 let timer,timeout,enabled=false,received=false,roll=0,pitch=0;
 function notify(message){
  clearTimeout(timer);
  note.textContent=message;note.style.opacity=1;
  timer=setTimeout(()=>note.style.opacity=0,3100);
 }
 // Linear acceleration excludes gravity. Fall back to the high-frequency
 // part of the raw accelerometer when a browser only supplies that channel.
 let raw=null,stamp=-Infinity,force=[0,0,0];
 function accelerate(e){
  if(!enabled||reduce||document.hidden)return;
  const valid=a=>a&&[a.x,a.y,a.z].every(Number.isFinite);
  let a=e.acceleration;
  const now=performance.now();
  if(!valid(a)){
   a=e.accelerationIncludingGravity;
   if(!valid(a))return;
   if(!raw||now-stamp>250)raw=[a.x,a.y,a.z];
   const k=1-exp(-min(100,now-stamp)/115);
   const v=[a.x,a.y,a.z].map((x,i)=>x-(raw[i]+=k*(x-raw[i])));
   a={x:v[0],y:v[1],z:v[2]};
  }
  stamp=now;
  const angle=(window.screen?.orientation?.angle??window.orientation??0)*RAD;
  const scale=-clamp((Math.hypot(a.x,a.y,a.z)-.65)/3)/15;
  force=[a.x*cos(angle)-a.y*sin(angle),a.x*sin(angle)+a.y*cos(angle),a.z].map(x=>limit(x*scale,1.4));
 }
 function read(e){
  if(!enabled||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
  const [x,y,z]=vertical(e.beta,e.gamma,window.screen?.orientation?.angle??window.orientation??0);
  // A flat device has no reliable compass direction for the free surface.
  if(Math.hypot(x,y)>.09)roll=Math.atan2(x,y);
  pitch=Math.asin(limit(z,1));
  if(!received){
   clearTimeout(timeout);received=true;
   notify('Наклоняй телефон, чтобы раскачать воду');
  }
 }
 function stop(){
  raw=null;stamp=-Infinity;removeEventListener("devicemotion",accelerate);
  enabled=received=false;roll=pitch=0;
  clearTimeout(timeout);
  removeEventListener('deviceorientation',read);
  button.setAttribute('aria-pressed','false');
 }
 function fail(){
  stop();
  notify('Нет доступа к наклону. Веди пальцем по сердцу');
 }
 button.onclick=async()=>{
  if(enabled){stop();notify('Управление наклоном выключено');return}
  button.disabled=true;
  try{
   // WebKit requires this call directly in the button's activation handler.
   const orientation=Sensor.requestPermission?.();
   // Ask for both while the same user gesture is still active on iOS.
   let motionAccess;
   try{motionAccess=window.DeviceMotionEvent?.requestPermission?.().catch(()=>'denied')}catch{motionAccess='denied'}
   if(orientation&&await orientation!=='granted')return fail();
   const allowed=await motionAccess!=='denied';
   if(useFrames)return;
   enabled=true;
   button.setAttribute('aria-pressed','true');
   addEventListener('deviceorientation',read);
   if(allowed)addEventListener('devicemotion',accelerate);
   timeout=setTimeout(fail,4000);
  }catch{fail()}
  finally{button.disabled=false}
 };
 return {
  ready(){button.hidden=!Sensor||!(navigator.maxTouchPoints||window.orientation!==undefined)},
  disable(){stop();button.hidden=true},
  get force(){return enabled&&performance.now()-stamp<105?force:null},
  get roll(){return roll},
  get pitch(){return received?pitch:null}
 };
}
// Build a volume quadrature from the actual hollow portion of the model.
// Project the samples onto gravity to keep the volume steady even upside down.
function makeLiquid(){
 // Keep a single quadrant. All coordinates are exact multiples of 1/256.
 let points=[],packed;
 const bins=new Float32Array(256);
 let prior=[2,2,2],amount=0;
 let angle=0,omega=0,elevation=.35,speed=0,reset=true;
 function addInterior(x,y,z){
  const px=(x+.5)/128,py=(y+.5)/128-1.125,pz=(z+.5)/128;
  points.push(px,py,pz);
 }
 function add(y){
  // Projected interior points always land inside the positive bin range.
  const b=y*110+128, j=b|0,f=b-j;
  bins[j]+=1-f;bins[j+1]+=f;
 }
 function height(up,f){
  if(!packed){packed=new Float32Array(points);points=null}
  const x=up[0],y=up[1],z=up[2];
  if((x-prior[0])**2+(y-prior[1])**2+(z-prior[2])**2>.005**2){
   prior=up;bins.fill(0);
   // Preserve the summation order of the four reflected samples.
   for(let i=0;i<packed.length;i+=3){
    const a=packed[i]*x,b=packed[i+1]*y,c=packed[i+2]*z;
    const right=a+b,left=-a+b;
    add(right+c);add(left+c);add(right-c);add(left-c);
   }
   for(let i=1;i<bins.length;i++)bins[i]+=bins[i-1];
  }
  const vol=packed.length/3*4;
  // Resting blue water occupies one third of the vessel.
  const goal=vol*(.33+.67*f);
  let i=1;
  while(i<255&&bins[i]<goal)i++;
  const r=(goal-bins[i-1])/max(.001,bins[i]-bins[i-1]);
  return (i+r-128.5)/110+smooth((f-.96)/.04)*.09;
 }
 function update(f,pose,dt){
  const yaw=pose.yaw*RAD, pitch=pose.pitch*RAD, roll=pose.roll*RAD;
  const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll);
  function rotate(x,y,z){
   const u=cr*x-sr*y,v=sr*x+cr*y,w=cp*z-sp*v;
   return [cy*u+sy*w,cp*v+sp*z,cy*w-sy*u];
  }
  const view=[rotate(1,0,0),rotate(0,1,0),rotate(0,0,1)];
  const force=gravity.force;
  const ax=force?.[0]||0,ay=force?.[1]||0,az=force?.[2]||0;
  const side=ax*cos(gravity.roll)-ay*sin(gravity.roll);
  const target=-.52*side-.31*dragX+gravity.roll-pose.sx+.43*roll;
  const aim=(gravity.pitch===null?pitch-pose.sz:gravity.pitch)-.44*az-.28*dragZ;
  const steps=max(1,Math.ceil(dt*120)),h=dt/steps;
  for(let j=0;j<steps;j++){
   const gap=target-angle;
   omega+=(94*Math.atan2(sin(gap),cos(gap))-10*omega)*h;
   speed+=(84*(aim-elevation)-11*speed)*h;
   angle+=omega*h;elevation+=speed*h;
  }
  if(reduce&&gravity.pitch===null){angle=target;elevation=aim;speed=omega=0}
  const sa=sin(angle),ca=cos(angle),se=sin(elevation),ce=cos(elevation);
  const basis=[rotate(ca,-sa,0),rotate(sa*ce,ca*ce,se),rotate(-sa*se,-ca*se,ce)];
  const level=height(basis[1],f);
  const surge=limit((f-amount)/max(.001,dt),.55);
  amount=f;
  // Project inertial forces into the instantaneous free-surface frame.
  const along=ax*sa+ay*ca;
  const fx=limit(ax*ca-ay*sa+dragX-.115*omega,1.5);
  const fz=limit(az*ce-along*se+dragZ-.115*speed,1.5);
  const lift=limit(along*ce+az*se,1.5);
  const shock=motion*clamp((Math.hypot(fx,fz,lift)-.16)*1.45);
  dragX*=exp(-dt*13);dragZ*=exp(-dt*13);
  const state={view,basis,level,surge,reset,omega,speed,fx,fz,lift,shock};
  reset=false;
  return state;
 }
 return {addInterior,update,reset(){reset=true;amount=0;omega=speed=0}};
}
