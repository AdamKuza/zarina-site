struct Pigment {
 tint: vec3f,
 deep: vec3f,
 crest: vec3f,
 trough: vec3f,
 shine: vec3f,
 pool: vec3f,
 absorption: vec3f,
 sun: vec3f,
 shaft: vec3f,
 bubble: vec3f,
 edge: vec3f,
 rim: vec3f,
 dry: vec3f,
 band: vec3f,
}
// Both bases take coordinates into object space. 'water' has its Y axis
// along the inertial up vector, independent of the animated glass.
struct Scene {
 view: mat3x3f,
 water: mat3x3f,
 fluid: vec4f, // mean height, fraction, time, dt
 motion: vec4f, // free surface amplitude, impulse, angular velocity
 source: vec4f, // touch, fill rate, reset
 light: vec4f, // pulse, fire, remaining spray lifetime
 force: vec4f, // lateral, depth, vertical, shock
 ink: vec4f, // advection step, clear, injecting, simulation active
 calm: Pigment,
 charged: Pigment,
 core: vec3f,
 plumeLight: vec3f,
 plumeEdge: vec3f,
 thread: vec3f,
 halo: vec3f,
}
struct Bodies {
 gas: array<vec4f,BUBBLE_COUNT>,
 drops: array<vec4f,DROP_COUNT>, // negative radius marks adhesion
 velocity: array<vec4f,DROP_COUNT>,
 impacts: array<vec4f,DROP_COUNT/4>,
}
@group(0) @binding(0) var<uniform> s:Scene;
@group(0) @binding(1) var field:texture_3d<f32>;
@group(0) @binding(2) var linear:sampler;
@group(0) @binding(3) var waterMap:texture_2d<f32>;
@group(0) @binding(4) var nextMap:texture_storage_2d<rgba16float,write>;
@group(0) @binding(5) var<storage,read_write> particles:Bodies;
@group(0) @binding(6) var<uniform> bodies:Bodies;

const thick=WALL_WIDTH;
fn sat(x:f32)->f32{return clamp(x,0.,1.);}
fn sq(x:f32)->f32{return x*x;}
fn fifth(x:f32)->f32{return x*x*x*x*x;}
fn bell(x:f32,mu:f32,w:f32)->f32{return exp(-sq((x-mu)/w));}
fn body(p:vec3f)->f32{
 let tc=vec3f(abs(p.x)*.888888889,.5+p.y*.444444444,abs(p.z)*1.333333333);
 return textureSampleLevel(field,linear,tc,0.).x;
}
fn normal(p:vec3f)->vec3f{
 let e=vec2f(.013,0.);
 let g=vec3f(body(p+e.xyy)-body(p-e.xyy),
                        body(p+e.yxy)-body(p-e.yxy),
                        body(p+e.yyx)-body(p-e.yyx));
 // Far from the narrow distance band the sampled field is constant.
 // Give those internal reflections a finite radial normal.
 if(dot(g,g)<1.e-12){return normalize(p+vec3f(0.,0.,.00001));}
 return normalize(g);
}
fn levelPos(xz:vec2f,h:f32)->vec3f{return s.water*vec3f(xz.x,h,xz.y);}
const extent=vec2f(2.24,2.24);
fn surface(xz:vec2f)->vec4f{
 return textureSampleLevel(waterMap,linear,xz/extent+.5,0.);
}
fn heightAt(xz:vec2f)->f32{
 if(s.motion.x==0.){return s.fluid.x;}
 let h=surface(xz);
 return s.fluid.x+s.motion.x*h.r/max(.22,h.b);
}
fn water(p:vec3f)->f32{
 let v=p*s.water;
 return v.y-heightAt(v.xz);
}
fn waveNormal(xz:vec2f)->vec3f{
 let e=vec2f(.022,0.);
 return normalize(s.water*vec3f(heightAt(xz-e.xy)-heightAt(xz+e.xy),.044,
                            heightAt(xz-e.yx)-heightAt(xz+e.yx)));
}
fn neighbor(p:vec2i,h:vec2f)->vec2f{
 let n=textureLoad(waterMap,p,0);
 // Reflect rather than absorb the front at dry cells.
 return select(h,n.ga,n.b>0.);
}
@compute @workgroup_size(8,8)
fn propagate(@builtin(global_invocation_id) id:vec3u){
 let i=vec2i(id.xy);
 let dim=vec2f(textureDimensions(waterMap));
 let xz=((vec2f(i)+.5)/dim-.5)*extent;
 let p=levelPos(xz,s.fluid.x);
 let depth=-body(p)-thick;
 if(depth<-.134||s.source.w>.5){
  textureStore(nextMap,i,vec4f(0.));return;
 }
 let cell=textureLoad(waterMap,i,0);
 let h=cell.g;
 let ex=vec2i(1,0);let ez=ex.yx;
 let q=cell.ga;
 let lap=neighbor(i+ex,q)+neighbor(i-ex,q)+neighbor(i+ez,q)+neighbor(i-ez,q)-4.*q;
 // Discrete damped wave equation, c*dt/dx=.49. Zero-mean localized
 // impulse generates an outgoing ring and a depression behind the crest.
 let r=xz-s.source.xy;
 let u=dot(r,r)*58.;
 let impulse=(1.-u)*exp(-u)*s.motion.y;
 let drive=-dot(xz,clamp(s.motion.zw,vec2f(-2.),vec2f(2.)))*.00012;
 let pump=sin(10.*xz.x+4.*s.fluid.z)*cos(8.*xz.y-2.7*s.fluid.z);
 let v=.974*cell.a+.24*lap.x+.084*lap.y-.0024*h+.0031*impulse+drive+.00017*pump;
 var force=0.;
 if(s.force.w>0.){
  let dir=s.force.xy/max(.25,length(s.force.xy));
  let d=xz-dir*.43;
  let ring=dot(d,d)*19.;
  force=s.force.w*(.0038*(1.-ring)*exp(-ring)+.0017*dot(xz,s.force.xy));
 }
 if(s.light.z>0.){
  for(var j=0;j<DROP_COUNT/4;j++){
   let hit=bodies.impacts[j];
   if(hit.z>0.){
    let offset=xz-hit.xy;
    let dist=dot(offset,offset)*135.;
    force-=.005*hit.z*(1.-dist)*exp(-dist)/max(1.,120.*s.fluid.w);
   }
  }
 }
 let y=clamp(h+v+force,-.245,.245);
 let meniscus=.021*exp(-max(0.,depth)*35.);
 textureStore(nextMap,i,vec4f(y+meniscus,y,1.,y-h));
}

fn hash(a:f32)->f32{
 var v=fract(vec3f(a)*vec3f(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
@compute @workgroup_size(64)
fn advect(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;
 let a=f32(i)+1.;
 let r=vec3f(hash(a*7.),hash(a+59.),hash(a*17.));
 let t=s.fluid.z;
 if(i<BUBBLE_COUNT){
  var ball=particles.gas[i];
  let size=.006+.033*r.z*r.z;
  if(s.source.w>.5||ball.w<=0.){
   let y=select(-.68+.17*r.y,mix(-.68,s.fluid.x,r.y),s.source.w>.5);
   ball=vec4f(levelPos(vec2f(r.x-.5,hash(a+12.)*.56-.28),y),select(.0001,size,s.source.w>.5));
  }
  let buoyancy=.126+size*5.7+.065*abs(s.source.z);
  let stream=vec3f(.073*sin(t*3.1+a)+s.motion.z*.027,buoyancy,.05*cos(2.*t-a));
  var p=ball.xyz+s.water*stream*s.fluid.w;
  let gap=body(p)+thick+size;
  if(gap>0.){p-=normal(p)*gap;}
  let submerged=-water(p);
  let rad=min(ball.w+s.fluid.w*.073,size);
  particles.gas[i]=vec4f(p,select(0.,rad,submerged>0.));
 }else if(i<BUBBLE_COUNT+DROP_COUNT/4){
  // One invocation owns an entire four-node liquid ligament. Neighbours
  // exchange momentum until the neck exceeds its capillary break length.
  let group=i-BUBBLE_COUNT;
  let start=group*4u;
  let drive=s.force.w;
  let dt=s.fluid.w;
  var hit=vec4f(0.);
  var launch=false;
  var origin=vec3f(0.);
  var jet=vec3f(0.);
  var radius=0.;
  var empty=true;
  for(var k=0u;k<4u;k++){
   if(particles.drops[start+k].w!=0.){empty=false;}
  }
  let seed=a+floor(t*8.)*13.;
  let u=vec3f(hash(seed),hash(seed+9.),hash(seed+41.));
  let energy=max(drive,s.motion.y*.52);
  let clear=s.source.w>.5||s.motion.x<.08;
  // Short independent breakup delays prevent a simultaneous curtain of jets.
  let ready=fract(t*12.+a*.618034)<.36+dt*6.;
  if(!clear&&empty&&ready&&energy>.18+.077*f32(group)){
   // Search in the direction of the surge. Prefer rising crests with
   // room overhead, skipping candidates outside the heart.
   let dir=s.force.xy/max(.25,length(s.force.xy));
   // The leading edge climbs the glass while the returning sheet
   // folds inward. Sample different parts of the crest for each jet.
   let lane=fract(f32(group)*.618034);
   let focus=dir*(.47-.78*lane);
   var score=-100.;
   for(var trial=0;trial<8;trial++){
    let b=seed+f32(trial)*1.71;
    let xz=(vec2f(hash(b+3.),hash(b+21.))-.5)*vec2f(.98,.56)
           +mix(s.source.xy*.53,focus,drive);
    let wave=surface(xz);
    let p=levelPos(xz,heightAt(xz));
    let rank=wave.g+wave.a*6.-length(xz-focus)*.36*drive;
    if(wave.b>.8&&body(p)<-thick-.047&&rank>score){
     score=rank;origin=p;
     let slope=waveNormal(xz)*s.water;
     jet=vec3f((u.x-.5)*1.3+dir.x*(.72-1.74*lane)+.36*slope.x,
          .91+energy*(1.04+2.65*u.y)+clamp(wave.a*32.,-.3,.65),
          (u.z-.5)*1.4+dir.y*(.72-1.74*lane)+.36*slope.z);
     radius=(.014+.023*r.y+.015*drive)*s.motion.x;
     launch=true;
    }
   }
  }
  let steps=max(1,i32(ceil(dt*120.)));
  let h=dt/f32(steps);
  let acc=s.water*vec3f(8.*s.force.x,-8.6+7.*s.force.z,8.*s.force.y);
  for(var k=0u;k<4u;k++){
   let j=start+k;
   let d=particles.drops[j];
   let m=particles.velocity[j];
   var p=d.xyz;var v=m.xyz;var age=m.w;
   var stuck=d.w<0.;
   var rad=abs(d.w);
   if(clear){particles.drops[j]=vec4f(0.);continue;}
   if(launch){
    let f=f32(k)/3.;
    let jitter=hash(seed+f*7.);
    rad=radius*mix(1.,.48,f)*(.78+.36*jitter);
    p=origin+s.water[1]*rad*.25;
    v=s.water*(jet*(.34+.66*f)+vec3f((jitter-.5)*.51,.21*jitter,(hash(seed+f*13.)-.5)*.44));
    age=0.;
   }
   if(rad==0.){continue;}
   for(var sub=0;sub<steps;sub++){
    age+=h;
    if(stuck){
     let n=normal(p);
     let tangent=acc-n*dot(n,acc);
     // Small drops pin longer. A sharp outward pull strips the wall.
     if(dot(acc,n)<-10.&&drive>.6){
      stuck=false;v-=n*.57;p-=n*rad*.55;
     }else{
      let glide=smoothstep(.12,.7,age)*(.16+rad*6.);
      v=(v-n*dot(v,n)+tangent*h*glide)*exp(-h*12.);
      p+=v*h;
      p-=normal(p)*(body(p)+thick+rad*.58);
      rad*=exp(-h*(.18+smoothstep(1.65,2.7,age)*4.));
     }
    }else{
     v+=acc*h;
     p+=v*h;
     let gap=body(p)+thick+rad;
     if(gap>0.){
      let n=normal(p);
      p-=n*gap;
      v-=n*max(0.,dot(n,v));
      v*=.32;stuck=true;
     }
    }
    if(age>.035&&water(p)<rad*.32){
     hit=vec4f((p*s.water).xz,min(1.,rad*length(v)*6.),1.);
     rad=0.;break;
    }
    if(age>3.1||rad<.005){rad=0.;break;}
   }
   if(k>0u&&rad>0.&&!stuck){
    let prev=particles.drops[j-1u];
    let delta=p-prev.xyz;
    let dist=length(delta);
    let rest=prev.w+rad;
    if(prev.w>0.&&dist>rest*.72&&dist<rest*1.65){
     let pull=delta*((dist-rest*.72)/dist)*min(3.,dt*85.);
     v-=pull;
     particles.velocity[j-1u]+=vec4f(pull*sq(rad/prev.w),0.);
    }
   }
   particles.drops[j]=vec4f(p,select(rad,-rad,stuck));
   particles.velocity[j]=vec4f(v,age);
  }
  particles.impacts[group]=hit;
 }
}
fn safe(d:vec3f,n:vec3f,f:f32)->vec3f{
 let v=refract(d,n,f);
 return select(reflect(d,n),v,dot(v,v)>.5);
}
fn lightBox(d:vec3f,center:vec3f,across:vec3f,wh:vec2f,softness:f32)->f32{
 let c=normalize(center);
 let a=normalize(cross(across,c));
 let b=cross(c,a);
 let p=vec2f(dot(d,b),dot(d,a))/wh;
 let k=dot(d,c);
 return (1.-smoothstep(1.-softness,1.+softness,sqrt(sqrt(dot(p*p,p*p)))))*smoothstep(0.,.32,k);
}
fn studio(v:vec3f)->vec3f{
 let d=v*s.view;
 let key=lightBox(d,vec3f(-.72,.79,.38),vec3f(.75,.52,.06),vec2f(.53,.194),.16);
 let soft=lightBox(d,vec3f(-.72,.79,.38),vec3f(.75,.52,.06),vec2f(.68,.35),.52);
 let strip=lightBox(d,vec3f(.9,.22,-.1),vec3f(.23,-.88,0),vec2f(.73,.043),.19);
 let side=lightBox(d,vec3f(-.98,-.25,-.54),vec3f(.28,-1.,-.1),vec2f(.66,.043),.19);
 let top=lightBox(d,vec3f(.22,.91,-.6),vec3f(.95,-.22,.25),vec2f(.82,.078),.13);
 let lower=lightBox(d,vec3f(.26,-.96,.28),vec3f(1.,.27,.1),vec2f(.63,.042),.28);
 var hotSpot=0.;
 if(s.light.y>0.){hotSpot=bell(d.y,.56+.09*sin(s.fluid.z*6.+d.x*13.),.18)*s.light.y;}
 return vec3f(1.,.999,1.)*(key*1.35+soft*.21+side*.79+lower*.26+strip*1.1+top*.94)+
    vec3f(.41,.69,.79)*(.33*sat(d.y)+.11*sat(-d.x))+s.charged.sun*hotSpot*.57;
}
// Transport a suspended pigment in gravity coordinates. Red stores opacity,
// green tracks successive pulses of brighter dye inside the darker cloud.
@group(0) @binding(9) var inkMap:texture_3d<f32>;
@group(0) @binding(10) var nextInk:texture_storage_3d<rgba8unorm,write>;
const tank=vec3f(2.08,2.08,1.6);
fn inkAt(q:vec3f)->vec2f{
 return textureSampleLevel(inkMap,linear,q/tank+.5,0.).rg;
}
// A moving vortex ring. The jet runs through the centre, fans out over
// the cap, then curls back underneath it. Flatten it along the shallow axis.
fn plume(p:vec3f,age:f32,radius:f32,travel:f32)->vec4f{
 if(age<-.025||age>=1.45){return vec4f(0.);}
 let a=sat(age);
 let r=radius*(.54+.46*a);
 let off=(p.y-travel*a)/r;
 let u=p.xz/r*vec2f(1.,.53);
 let rr=dot(u,u);
 if(rr>22.){return vec4f(0.);}
 let ring=exp(-.5*(rr+off*off));
 let jet=exp(-2.6*rr)*smoothstep(-.12,0.,p.y)*(1.-smoothstep(-1.6,.1,off));
 let radial=ring*off*u*vec2f(1.15,.18);
 let axial=(1.-1.14*rr)*ring+.53*jet;
 let source=exp(-9.5*rr-sq(p.y/.048))*(1.-smoothstep(.74,1.1,age));
 let strength=smoothstep(-.025,.06,age)*(1.-smoothstep(.72,1.45,age));
 return vec4f(radial.x,axial,radial.y,source)*strength;
}
@compute @workgroup_size(8,8,1)
fn spread(@builtin(global_invocation_id) id:vec3u){
 let i=vec3i(id);
 let q=((vec3f(id)+.5)/vec3f(textureDimensions(inkMap))-.5)*tank;
 let f=s.fluid.y;
 let t=s.fluid.z;
 let dt=s.ink.x;
 if(q.y>s.fluid.x+.18||dot(q,q)>1.10){
  textureStore(nextInk,i,vec4f(0.));return;
 }
 // Two rising pulses and two staggered drops below the meniscus.
 let a=q-vec3f(-.061+.041*sin(t*3.2+q.y*4.),-.556,.086);
 let b=q-vec3f(.34+.058*sin(t*4.+q.y*7.),s.fluid.x-.055,.15);
 let c=q-vec3f(-.31+.076*cos(t*3.+q.y*5.),s.fluid.x-.07,-.04);
 let up=plume(a,f*3.1,.19,.63);
 let downR=plume(b*vec3f(1.,-1.,1.),(f-.066)*3.45,.145,.49);
 let downL=plume(c*vec3f(1.,-1.,1.),(f-.147)*3.25,.16,.51);
 let second=plume(q-vec3f(.15+.04*cos(t*4.),-.44,-.06),(f-.356)*2.6,.194,.84);
 let jets=2.1*(up+second)+vec4f(2.14,-2.14,2.14,2.14)*(downR+downL);
 // Each component of this small-scale stirring field is independent of
 // its own coordinate, so it can fold the dye without compressing it.
 let turn=sin(q.yzx*12.+q.zxy*5.+vec3f(-2.,1.4,.91)*t);
 let curl=sin(q.zxy*26.-q.yzx*19.+vec3f(1.,-2.,1.7)*t);
 let detail=sin(q.yzx*56.+q.zxy*37.+vec3f(2.6,1.3,-1.8)*t);
 let fine=sin(q.zxy*59.-q.yzx*96.+vec3f(2.7,-2.8,1.7)*t);
 let slosh=clamp(s.motion.zw,vec2f(-2.),vec2f(2.))*vec2f(.085,.044);
 let fan=smoothstep(.35,.76,f)*q.x*.54;
 let stir=s.force.w*.51*vec3f(s.force.x,s.force.z,s.force.y);
 let drift=vec3f(slosh.x+fan,.12,slosh.y)+stir;
 // Roll the wake of each plume into counter-rotating eddies.
 let cell=vec2f(17.,21.)*q.xy+vec2f(t*1.1,-t*2.7)+q.z*3.;
 let rolls=vec2f(sin(cell.x)*cos(cell.y),-cos(cell.x)*sin(cell.y));
 let velocity=vec3f(rolls*.39,0.)+jets.xyz+(turn*.193+curl*.23+detail*.14+fine*.087)*vec3f(1.,1.,.37)+drift;
 // Backtrace through last frame's dye, retaining the trails between beats.
 var ink=vec2f(0.);
 if(s.ink.y<.5){ink=inkAt(q-velocity*dt)*(1.-dt*mix(1.55,.30,s.ink.z));}
 let pulse=.5+.5*sin(t*18.+q.x*12.+q.y*8.);
 let add=(1.-exp(-dt*jets.w*19.))*s.ink.z;
 ink=mix(ink,vec2f(1.,pulse),add);
 textureStore(nextInk,i,vec4f(ink,0.,0.));
}
fn dissolved()->f32{
 if(s.ink.w<.5){return smoothstep(0.,1.,s.fluid.y);}
 return smoothstep(.44,.95,s.fluid.y);
}
fn dye(p:vec3f)->f32{
 let base=dissolved();
 if(s.ink.w<.5){return base;}
 let ink=inkAt(p*s.water).x;
 return mix(base,1.,smoothstep(0.,.07,s.fluid.y)*(1.-exp(-ink*6.)));
}
// Composite in ray order so a dense fold can hide a wisp behind it.
fn cloud(base:vec3f,p:vec3f,ray:vec3f,len:f32)->vec3f{
 if(s.ink.w<.5){return base;}
 let origin=p*s.water;
 // Sub-cell filaments curl around one another at the edge of a plume.
 let direction=ray*s.water;
 let mid=origin+.5*len*direction;
 let t=s.fluid.z;
 // On a flat phone the camera looks down the jets. Shift fine detail
 // into the visible XZ plane and filter the longer path across the grid.
 let overhead=smoothstep(.57,.94,abs(dot(s.view[2],s.water[1])));
 let stream=mid.xy+mid.z*vec2f(.21,.09+overhead);
 let a=stream+.038*sin(stream.yx*21.+vec2f(-1.6,1.3)*t);
 let b=stream+.022*sin(a.yx*34.+a*13.+vec2f(-.87,1.76)*t);
 let c=b+.009*sin(b.yx*69.-b*27.+vec2f(1.9,-2.14)*t);
 let twist=.018*sin(b.yx*25.+b*8.+vec2f(-1.,-1.6)*t)+.008*sin(c*53.-c.yx*26.+t)+.0035*cos(c.yx*113.+c*45.-t*2.35);
 let start=origin+vec3f(twist,overhead*twist.y*2.);
 const samples=9;
 let stride=len/f32(samples);
 let stepQ=direction*stride;
 var total=vec3f(0.);
 var trans=1.;
 let amount=smoothstep(0.,.046,s.fluid.y);
 for(var i=0;i<samples;i++){
  let q=start+stepQ*(f32(i)+.5);
  var sample=inkAt(q);
  if(overhead>0.){
   let offset=stepQ*(overhead/3.);
   sample=(sample+inkAt(q-offset)+inkAt(q+offset))/3.;
  }
  let d=sample.x;
  let alpha=1.-exp(-stride*22.*d);
  let heat=sample.y/(d+.008);
  let glow=smoothstep(.25,.78,heat);
  let soft=1.-smoothstep(.0,.047,d);
  let plumeColor=mix(s.core,s.plumeLight,glow);
  let veil=mix(plumeColor,s.plumeEdge,soft*.72);
  let thread=.73*bell(heat,.36,.069)+.73*bell(d,.095,.019);
  total+=trans*alpha*(veil+thread*s.thread);
  trans*=1.-alpha;
 }
 let rim=trans*trans*(1.-trans);
 return mix(base,base*trans*sqrt(trans)+total+s.halo*rim,amount*(1.-smoothstep(.72,1.,s.fluid.y)));
}
fn colorGlass(p:vec3f,d:vec3f,hot:f32)->vec3f{
 let v=d*s.view;
 let h=.62+.46*v.y+.26*p.y;
 let tint=mix(s.calm.tint,s.charged.tint,hot);
 let deep=mix(s.calm.deep,s.charged.deep,hot);
 let blend=.94*smoothstep(.72,1.31,h)+.8*(1.-smoothstep(.19,.62,h));
 return mix(deep,tint,blend);
}
fn exitCavity(start:vec3f,w:vec3f)->f32{
 var t=.014;
 for(var i=0;i<20;i++){
  let dst=-body(start+t*w)-thick;
  if(dst<.0008){break;}
  t+=dst;
 }
 return t;
}
fn through(b:vec3f,w:vec3f,depthAtExit:f32)->vec3f{
 let wet=step(depthAtExit,0.);
 let nb=normal(b);
 let ci=sat(dot(w,nb));
 let wb=safe(w,-nb,mix(.68,.89,wet));
 let wo=safe(wb,-normal(b+wb*(thick/max(.44,dot(wb,nb)))),1.49);
 let reflected=reflect(w,nb);
 let pigment=dye(b);
 let tint=mix(s.calm.tint,s.charged.tint,pigment);
 let rim=1.-smoothstep(.01,.82,ci);
 var back=colorGlass(b,wo,pigment*smoothstep(-.31,-.02,-depthAtExit))*.80+studio(wo)*.14+studio(reflected)*(.18+.43*rim);
 let c=dot(b,normalize(vec3f(.44,-.7,.3)))+.15*wo.x;
 back+=tint*(.08+.46*rim+.12*bell(c,.6,.18)+.05*bell(c,.6,.03));
 let right=reflected*s.view;
 let ribbon=right.y-.3*right.x+.36*b.x;
 let depth=.38+.25*cos(3.77*b.x-2.2*b.y+s.fluid.z*.25);
 let clear=1.-smoothstep(-.17,.23,depthAtExit);
 back+=tint*mix(s.calm.band,s.charged.band,pigment)*(.47*depth+.45*clear+.72*bell(ribbon,-.25,.25)*rim+.17*bell(ribbon,.63,.033));
 back+=tint*(.18*bell(ribbon,.67,.085)+.21*bell(ci,.52,.057));
 return back;
}
fn air(base:vec3f,a:vec3f,w:vec3f,len:f32,hot:f32)->vec3f{
 var near=len;
 var norm=vec3f(0.);
 for(var i=0;i<BUBBLE_COUNT;i++){
  let ball=bodies.gas[i];
  let b=ball.xyz-a;
  let t=dot(b,w);
  let v=b-t*w;
  let h=sq(ball.w)-dot(v,v);
  if(h>0.&&t>0.&&t<near){
   near=t-sqrt(h);
   norm=normalize(w*near-b);
  }
 }
 if(near>=len){return base;}
 let n=norm*s.view;
 let k=abs(dot(norm,w));
 let dark=bell(k,.57,.17);
 let hi=pow(sat(dot(n,vec3f(-.44,.58,.684))),26.);
 let glint=bell(k,.51,.092)*smoothstep(.35,.8,-n.y);
 let tint=mix(s.calm.bubble,s.charged.bubble,hot);
 var color=base*(.96-.61*dark)+tint*(.55*bell(k,.22,.21)+.53*bell(k,.82,.22)*max(-n.y,0.));
 color+=1.36*hi+glint+bell(k,.2,.24)+.28*studio(reflect(w,norm));
 return mix(base,color,.97-.56*sat(near));
}
fn spray(base:vec3f,a:vec3f,w:vec3f,len:f32)->vec3f{
 var near=len;
 var norm=vec3f(0.);
 for(var j=0;j<DROP_COUNT;j++){
  let drop=bodies.drops[j];
  if(drop.w==0.){continue;}
  var r=abs(drop.w);
  var delta=drop.xyz-a;
  // Stretch each neck into a tapering capsule until it pinches off.
  if(drop.w<0.){
   // A sliding bead leaves a thin tail along its tangent to the glass.
   let trail=-bodies.velocity[j].xyz*.125;
   let across=trail-w*dot(trail,w);
   let f=sat(-dot(delta,across)/max(1.e-7,dot(across,across)));
   delta+=trail*f;
   r*=1.-.73*f;
  }else if(j%4!=0){
   let prev=bodies.drops[j-1];
   let axis=prev.xyz-drop.xyz;
   let span=length(axis)/(r+abs(prev.w));
   if(prev.w>0.&&span<1.65){
    let across=axis-w*dot(axis,w);
    let f=sat(-dot(delta,across)/max(1.e-7,dot(across,across)));
    delta+=axis*f;
    r=mix(r,prev.w,f)*(1.-2.95*f*(1.-f)*smoothstep(.38,1.65,span));
   }
  }
  let tau=dot(delta,w);
  let v=delta-w*tau;
  let h=r*r-dot(v,v);
  if(h>0.&&tau>0.&&tau-sqrt(h)<near&&tau<len){
   near=tau-sqrt(h);
   norm=normalize(w*near-delta);
  }
 }
 if(near>=len){return base;}
 let n=norm*s.view;
 let gem=mix(s.calm.tint,s.charged.tint,dye(a+near*w));
 return gem*(.85-.42*n.y)+studio(reflect(w,norm))*.70+.51*sq(1.-abs(n.z))+.61*pow(sat(dot(n,normalize(vec3f(-.4,.53,.73)))),12.);
}
// Project light bands with the local water slope. Under the moving surface,
// adjacent ridges compress and brighten into caustics.
fn caustics(p:vec3f)->f32{
 let q=p*s.water;
 let d=max(0.,s.fluid.x-q.y);
 let uv=q.xz+d*vec2f(-.26,.15);
 let gradient=waveNormal(uv)*s.water;
 let v=uv+gradient.xz*min(.38,d*.5);
 let t=s.fluid.z;
 let line=v.x*7.+v.y*3.+1.47*cos(6.*v.y+t)+.48*sin(t*1.6+5.*q.y);
 let ripple=sin(line)+.43*sin(15.*v.y+3.*v.x-t*.55);
 return (.24*bell(ripple,0.,.18)+.14*bell(ripple,.16,.46))*smoothstep(.03,.54,d);
}
fn filled(a:vec3f,w:vec3f,len:f32,facing:f32)->vec3f{
 let end=a+len*w;
 let z=water(a);
 let b=water(end);
 var t=through(end,w,b);
 let enters=z>=0.&&b<0.;
 let leaves=z<0.&&b>=0.;
 var liquid=select(0.,len,z<0.);
 var l=vec3f(0.);
 var cover=0.;
 if(enters||leaves){
  var lo=0.;var hi=len;
  for(var j=0;j<8;j++){
   let m=(lo+hi)*.5;
   if((water(a+w*m)>0.)==enters){lo=m;}else{hi=m;}
  }
  let k=(lo+hi)*.5;
  let p=a+w*k;
  let n=waveNormal((p*s.water).xz);
  let reflected=reflect(w,n);
  let fres=fifth(1.-abs(dot(n,w)));
  let hot=dye(p);
  let bright=mix(s.calm.crest,s.charged.crest,hot);
  liquid=select(k,len-k,enters);
  if(enters){
   let ray=safe(w,n,.75);
   let base=mix(s.calm.trough,s.charged.trough,hot);
   let r=reflected*s.view;
   let lum=.47+dot(reflected,normalize(vec3f(-.6,.7,-.83)))*.32+.17*r.x;
   let left=dot(p,s.view[2]);
   let ridge=1.-smoothstep(.003,.035,min(k,len-k));
   let sparkle=pow(sat(dot(r,normalize(vec3f(-.38,.71,-.6)))),38.);
   l=mix(base,bright,sat(.66*lum+.77*left+.17))*mix(.69,1.1,sat(lum))+
     studio(reflected)*(.16+.48*fres)+.59*sparkle;
   l+=bright*(.05+.09*sin(8.*r.x+4.*r.z))+.21*bright*bell(r.y,.36,.12);
   l+=.54*bell(r.y+.35*r.x,.55,.027)*bright+.42*bell(r.y+.2*r.x,.53,.018)*fres;
   l+=.18*vec3f(1.,.75,.88)*bell(r.y,.315,.029);
   l=mix(l,cloud(l,p,ray,len-k),.74);
   l=mix(l,air(l,p,ray,len-k,hot),.43);
   l+=.47*ridge*vec3f(1.,.94,.97)+bright*.17;
   cover=.90;
  }else{
   l=bright*.8+studio(reflected)*.34;cover=.39;
  }
 }
 let hot=dissolved();
 let shine=mix(s.calm.shine,s.charged.shine,hot);
 if(liquid>0.&&!enters){
  let ink=mix(s.calm.pool,s.charged.pool,hot);
  let absorb=exp(-liquid*mix(s.calm.absorption,s.charged.absorption,hot));
  let fall=1.-smoothstep(-.75,-.10,a.y);
  let caustic=bell(a.y,-.57,.14)*(.43+.4*sin(6.*a.x+5.*a.z))+bell(a.y,-.68,.041)*1.1;
  let glow=sat(.49*fall+.13+.4*sat(1.-liquid)+.23*sin(4.2*a.x-2.23*a.y));
  let radiance=mix(ink,shine,glow);
  t=t*absorb+radiance*(1.-absorb)*1.16+mix(s.calm.sun,s.charged.sun,hot)*(.54*caustic+caustics(end));
  let local=w*s.view;
  let beam=dot(a,vec3f(1.,-.7,-.3))+.65*local.x;
  let color=mix(s.calm.shaft,s.charged.shaft,hot);
  t+=color*(.18*bell(beam,.28,.25)+.14*bell(beam,-.85,.28));
  let pool=bell(a.y+.29*a.x*a.x,-.415,.27);
  let streak=.54*bell(beam,-.71,.085)+.3*bell(beam+.19*a.y,-.85,.032);
  t+=shine*(.16+.15*sin(beam*12.))*pool+streak*pool;
  t+=shine*.51*bell(a.y,-.26,.072)*fall;
  t+=shine*(.4*bell(liquid,.35,.085)+.46*bell(liquid,.17,.052));
  t=cloud(t,a,w,liquid);
  if(facing>.54){t=mix(t,air(t,a,w,liquid,hot),smoothstep(.54,.87,facing));}
 }else if(!enters){
  t+=s.calm.dry*bell(a.x,-.14,.55);
 }
 let line=min(abs(z),abs(b));
 let edge=1.-smoothstep(.0005,.010,line);
 let close=1.-smoothstep(.003,.048,line);
 t+=vec3f(.85,.96,1.)*edge*.90+shine*close*.24;
 l+=.54*edge+.04*close;
 let base=mix(t,l,cover);
 if(z>0.&&s.light.z>0.){return spray(base,a,w,len-liquid);}
 return base;
}
fn optic(p:vec3f,rd:vec3f,n:vec3f)->vec3f{
 let ci=sat(-dot(rd,n));
 let rw=reflect(rd,n);
 let glass=refract(rd,n,.671);
 let shine=studio(rw);
 let f=fifth(1.-ci);
 var dist=.014;
 for(var k=0;k<14;k++){
  let v=body(p+dist*glass);
  let dst=min(-v,v+thick);
  if(dst<.0004){break;}
  dist+=dst;
 }
 let q=p+glass*dist;
 let inward=body(q)<-.5*thick;
 let i=select(-1.,1.,inward)*normal(q);
 let wet=select(0.,1.-smoothstep(-.032,0.,water(q)),inward);
 let rel=mix(1.49,1.118,wet);
 let w=refract(glass,i,rel);
 let sin2=rel*rel*(1.-sq(dot(i,glass)));
 let transmit=1.-smoothstep(.942,1.005,sin2);
 let innerR=reflect(glass,i);
 let hot=dye(p)*smoothstep(-.31,-.02,-water(p));
 let ice=mix(s.calm.tint,s.charged.tint,hot*.95);
 let reflection=studio(innerR);
 var col=colorGlass(p,innerR,hot)*.42+ice*.09+reflection*.66;
 let bright=mix(s.calm.edge,s.charged.edge,hot*.91);
 if(dot(w,w)>.5&&transmit>0.){
  var bodyColor:vec3f;
  if(inward){
   bodyColor=filled(q,w,exitCavity(q,w),-dot(w,i));
  }else{
   bodyColor=.64*colorGlass(q,w,dye(q)*smoothstep(-.31,-.02,-water(q)))+studio(w)*.5+ice*.16;
  }
  col=mix(col,bodyColor,transmit);
 }
 let glassAngle=(1.-sq(dot(i,glass)))*2.22;
 let lash=bell(glassAngle,.974,.031);
 let n2=i*s.view;
 let dark=bell(glassAngle,1.048,.095);
 let spot=smoothstep(.18,.69,dot(n2,vec3f(-.49,.47,.12)));
 let rimLight=mix(s.calm.rim,s.charged.rim,hot);
 let shell=1.-smoothstep(.18,.72,ci);
 col=mix(col,col*.44+ice*.20,shell);
 col*=1.-.52*dark;
 col+=rimLight*(.42*bell(glassAngle,1.12,.025)+.42*spot*bell(glassAngle,.86,.14));
 col+=ice*.34*bell(glassAngle,.78,.09)+.39*shell*reflection;
 col+=ice*(.09*(1.-ci)+.41*lash+.22*bell(sin2,1.20,.12));
 col+=bright*(.45*lash+.57*bell(ci,.21,.061)+.25*bell(ci,.42,.023));
 col*=1.-.56*bell(ci,.324,.058);
 col=mix(col,mix(ice,vec3f(.89,.99,1.),.63),f);
 let gl=pow(sat(dot(rw*s.view,normalize(vec3f(-.8,.7,.25)))),11.);
 col+=ice*gl*.34;
 let mask=smoothstep(.70,1.10,glassAngle);
 let az=n2.x+.58*n2.y;
 let ribbon=glassAngle+.08*az;
 col*=1.-.55*mask*(.72+.28*sin(8.*az));
 // Slight separation of wavelengths near critical incidence.
 let dispersion=vec3f(.013,0.,-.016);
 let bands=(vec3f(ribbon-.94)+dispersion)/.024;
 col+=.82*rimLight*exp(-bands*bands)+.5*ice*bell(ribbon,.86,.036);
 col+=.44*ice*mask*pow(abs(sin(8.*az+2.*ci)),5.);
 col+=rimLight*(.42*bell(ci,.112,.024)+.41*bell(glassAngle,1.055,.019));
 col+=ice*.072;
 let glancing=bell(ribbon,.732,.095);
 let longLight=bell(ci,.80,.045)*smoothstep(.04,.48,n2.x)*(1.-smoothstep(-.57,.12,n2.y));
 col+=.11*glancing*rimLight+.28*longLight*bright;
 col+=.09*bell(az,.5,.18)*vec3f(.28,.61,.89);
 return col+shine*(.84+.37*f+.15*s.light.x);
}
struct Vertex {
 @builtin(position) pos:vec4f,
 @location(0) uv:vec2f,
}
@vertex fn triangle(@builtin(vertex_index) i:u32)->Vertex{
 let xy=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return Vertex(vec4f(xy*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.),xy);
}
fn clipRay(origin:vec4f,dir:vec4f,span:vec4f)->vec2f{
 let inv=select(vec4f(-1.),vec4f(1.),dir>=vec4f(0.))/max(abs(dir),vec4f(1.e-7));
 let center=-origin*inv;
 let radius=span*abs(inv);
 let lo=center-radius;
 let hi=center+radius;
 return vec2f(max(max(lo.x,lo.y),max(lo.z,lo.w)),min(min(hi.x,hi.y),min(hi.z,hi.w)));
}
@fragment fn heart(v:Vertex)->@location(0) vec4f{
 let uv=v.uv*vec2f(2.,-2.)+vec2f(-1.,1.);
 if(dot(uv,uv)>1.12){return vec4f(0.);}
 let ro=s.view[2]*3.95;
 let rd=s.view*normalize(vec3f(uv*1.17,-3.95));
 // Clip against conservative slabs of the sampled heart, expanded for
 // trilinear filtering. Keep the original step sequence on all visible rays.
 let box=clipRay(vec4f(ro,ro.x+ro.y-.27),vec4f(rd,rd.x+rd.y),vec4f(1.01,.94,.63,1.37));
 let bevel=clipRay(vec4f(ro.x-ro.y+.27,ro.x+ro.z,ro.x-ro.z,ro.y+ro.z),
                   vec4f(rd.x-rd.y,rd.x+rd.z,rd.x-rd.z,rd.y+rd.z),vec4f(1.37,1.25,1.25,1.16));
 let a=max(box.x,bevel.x);
 let b=min(box.y,bevel.y);
 if(a>b||b<2.69){return vec4f(0.);}
 var t=2.69;
 var dst=0.;
 for(var j=0;j<34;j++){
  dst=body(ro+t*rd);
  if(dst<.00048){break;}
  t+=dst;
  if(t>min(5.09,b)){return vec4f(0.);}
 }
 let p=ro+t*rd;
 if(dst>=.00048){dst=body(p);}
 let fade=1.-smoothstep(.0005,.0035,dst);
 if(fade==0.){return vec4f(0.);}
 let radiance=optic(p,rd,normal(p));
 return vec4f(radiance,1.)*fade;
}
@group(0) @binding(7) var hdr:texture_2d<f32>;
@group(0) @binding(8) var bloom:texture_2d<f32>;
@fragment fn glare(v:Vertex)->@location(0) vec4f{
 let d=1./vec2f(textureDimensions(hdr));
 let avg=(textureSampleLevel(hdr,linear,v.uv+d,0.)+textureSampleLevel(hdr,linear,v.uv-d,0.)+
          textureSampleLevel(hdr,linear,v.uv+vec2f(d.x,-d.y),0.)+
          textureSampleLevel(hdr,linear,v.uv-vec2f(d.x,-d.y),0.))*.25;
 return vec4f(avg.rgb*smoothstep(1.02,1.8,max(avg.r,max(avg.g,avg.b))),1.);
}
@fragment fn finish(v:Vertex)->@location(0) vec4f{
 let d=1./vec2f(textureDimensions(hdr));
 let a=textureSampleLevel(hdr,linear,v.uv,0.);
 let l=textureSampleLevel(hdr,linear,v.uv-vec2f(d.x,0.),0.);
 let r=textureSampleLevel(hdr,linear,v.uv+vec2f(d.x,0.),0.);
 let u=textureSampleLevel(hdr,linear,v.uv-vec2f(0.,d.y),0.);
 let b=textureSampleLevel(hdr,linear,v.uv+vec2f(0.,d.y),0.);
 let smoothPixel=mix(a,(l+r+u+b)*.25,.25+.28*abs(l.a+r.a+u.a+b.a-4.*a.a)*.5);
 var light=vec3f(0.);
 for(var j=-1;j<=1;j++){
  for(var i=-1;i<=1;i++){
   let shift=vec2f(f32(i),f32(j))*d*5.7;
   light+=textureSampleLevel(bloom,linear,v.uv+shift,0.).rgb;
  }
 }
 let glow=light*.012;
 let alpha=smoothPixel.a;
 let rgb=smoothPixel.rgb/max(.001,alpha);
 let mid=min(rgb,vec3f(.75));
 let color=mid+.25*(1.-exp(-4.*max(vec3f(0.),rgb-mid)));
 let outAlpha=sat(alpha+max(glow.r,max(glow.g,glow.b)));
 return vec4f(clamp(color*alpha+glow,vec3f(0.),vec3f(outAlpha)),outAlpha);
}
