// Fixed 60 Hz damped wave equation on a four-unit patch centered on the stem.
// R = elevation, G = change per tick, BA = surface gradient.
@group(0) @binding(6) var surface:texture_2d<f32>;
@group(0) @binding(7) var nextSurface:texture_storage_2d<rgba16float,write>;
struct Contact { current:vec4f, previous:vec4f }
@group(0) @binding(8) var<storage,read_write> contacts:array<Contact,9>;
@group(0) @binding(9) var<storage,read> forces:array<Contact,9>;

@compute @workgroup_size(9)
fn measure(@builtin(local_invocation_index) id:u32){
  let i=i32(id)+25;
  var p=plant(i,0.,1.,fract(f32(i+1)*.618034));
  if(id==0u){p=stalk(.018);}
  let now=vec4f(p.xz,clamp(waterLevel-p.y,0.,.045),1.);
  let last=contacts[id].current;
  contacts[id]=Contact(now,select(last,now,last.w==0.));
}
fn elevation(pos:vec2i)->f32{return textureLoad(surface,pos,0).r;}
@compute @workgroup_size(8,8)
fn propagate(@builtin(global_invocation_id) index:vec3u){
  let pixel=vec2i(index.xy);
  let size=vec2f(textureDimensions(surface));
  let point=((vec2f(pixel)+.5)/size-.5)*4.;
  let state=textureLoad(surface,pixel,0).rg;
  let l=elevation(pixel-vec2i(1,0));
  let r=elevation(pixel+vec2i(1,0));
  let b=elevation(pixel-vec2i(0,1));
  let t=elevation(pixel+vec2i(0,1));
  let laplacian=l+r+b+t-4.*state.x;
  let boundary=smoothstep(1.48,1.98,max(abs(point.x),abs(point.y)));
  let damping=.986-.29*boundary;
  var velocity=(state.y+.31*laplacian)*damping;
  if(dot(point,point)<.72){
    for(var i=0u;i<9u;i++){
      let sample=forces[i];
      let a=sample.current;
      let old=sample.previous;
      if(i!=0u && a.z+old.z==0.){continue;}
      let delta=point-a.xy;
      let d2=dot(delta,delta);
      if(d2>.018){continue;}
      let contact=select(smoothstep(0.,.016,max(old.z,a.z)),1.,i==0u);
      let motion=dot(a.xy-old.xy,delta)*contact;
      let displacement=select(a.z-old.z,0.,i==0u);
      let impact=(motion*22.+displacement*(1.-d2*580.))*exp(-580.*d2);
      velocity+=clamp(impact,-.009,.009)*frame.impulse;
    }
  }
  let level=(state.x+velocity)*(1.-.12*boundary);
  textureStore(nextSurface,pixel,vec4f(level,velocity,(r-l)*.5,(t-b)*.5));
}
