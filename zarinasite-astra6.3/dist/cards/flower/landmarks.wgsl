const jointsPerSentinel=14u;
const stepPeriod=1.48;
const stancePart=.76;
const tau=6.28318530718;
const worldUp=vec3f(0.,1.,0.);

@group(0) @binding(4) var<storage,read_write> nextSentinelPose:array<mat4x4f>;
@group(0) @binding(5) var<storage,read> sentinelPose:array<mat4x4f>;

struct Patrol {
  position:vec2f,
  forward:vec2f
}

fn patrolRoute(id:u32,t:f32)->Patrol {
  let aspect=frame.size.x/frame.size.y;
  let nearSide=id==0u;
  let z=select(12.5,9.25,nearSide);
  let center=vec2f(aspect*z*select(-.248,.249,nearSide),z);
  let width=clamp(aspect*.89,.48,1.43);
  let depth=select(.94,.81,nearSide);
  let direction=select(-1.,1.,nearSide);
  let phase=select(3.64,.72,nearSide)+direction*t*.32/sqrt(width*depth);
  let orbit=vec2f(cos(phase),sin(phase));
  let velocity=direction*vec2f(-width*orbit.y,depth*orbit.x);
  return Patrol(center+vec2f(width,depth)*orbit,normalize(velocity));
}

fn sideVector(forward:vec2f)->vec2f {
  return vec2f(forward.y,-forward.x);
}

fn upright(origin:vec3f,forward:vec3f,up:vec3f,size:f32)->mat4x4f {
  let right=normalize(cross(up,forward));
  let vertical=cross(forward,right);
  return mat4x4f(vec4f(right*size,0.),vec4f(vertical*size,0.),
    vec4f(forward*size,0.),vec4f(origin,1.));
}

fn limb(a:vec3f,b:vec3f,guide:vec3f,size:f32)->mat4x4f {
  let along=normalize(b-a);
  let side=normalize(guide-dot(guide,along)*along);
  return mat4x4f(vec4f(side*size,0.),vec4f(b-a,0.),
    vec4f(cross(side,along)*size,0.),vec4f(a,1.));
}

fn nominalFoot(route:Patrol,side:f32,front:f32,size:f32)->vec2f {
  return route.position+size*(side*.43*sideVector(route.forward)+front*.40*route.forward);
}

@compute @workgroup_size(2)
fn moveSentinels(@builtin(global_invocation_id) index:vec3u) {
  let id=index.x;
  let first=id*jointsPerSentinel;
  let size=select(.81,.96,id==0u);
  let localTime=frame.t+f32(id)*.6;
  let route=patrolRoute(id,localTime);
  let ahead=route.forward;
  let across=sideVector(ahead);
  let gait=tau*localTime/stepPeriod;
  let h0=groundHeight(route.position);
  let slope=(groundHeight(route.position+ahead*.46)-groundHeight(route.position-ahead*.46))/.92;
  let camber=(groundHeight(route.position+across*.42)-groundHeight(route.position-across*.42))/.84;
  let weightShift=.042*sin(gait)+.015*sin(gait*2.);
  let centerXZ=route.position+across*weightShift;
  let center=vec3f(centerXZ.x,h0+size*(.84+.032*cos(gait*2.)),centerXZ.y);
  let bodyForward=normalize(vec3f(ahead.x,slope*.76+.047*sin(gait*2.),ahead.y));
  let bodyUp=normalize(vec3f(-across.x*(camber*.52+.054*sin(gait)),1.,
    -across.y*(camber*.52+.054*sin(gait))));
  let torso=upright(center,bodyForward,bodyUp,size);
  nextSentinelPose[first]=torso;

  let glance=.29*sin(.86*localTime+f32(id))+.12*sin(2.07*localTime);
  let facing=ahead*cos(glance)+across*sin(glance);
  let neck=(torso*vec4f(0.,.12,.51,1.)).xyz;
  let pitch=.07*sin(gait+.5)+slope*.38;
  nextSentinelPose[first+1u]=upright(neck,normalize(vec3f(facing.x,pitch,facing.y)),bodyUp,size);

  let legOffsets=array(0.,.50,.75,.25);
  for(var leg=0u;leg<4u;leg++){
    let side=select(-1.,1.,leg%2u==1u);
    let front=select(-1.,1.,leg<2u);
    let offset=legOffsets[leg];
    let cycle=localTime/stepPeriod+offset;
    let phase=fract(cycle);

    // Query the route at mid-stance, then keep that foot's world position
    // fixed until lift-off. Only the swing interpolates to the next contact.
    let contact=(floor(cycle)-offset+.5*stancePart)*stepPeriod;
    let current=patrolRoute(id,contact);
    let next=patrolRoute(id,contact+stepPeriod);
    let swing=clamp((phase-stancePart)/(1.-stancePart),0.,1.);
    let glide=swing*swing*swing*(10.+swing*(-15.+6.*swing));
    let bell=16.*swing*swing*(1.-swing)*(1.-swing);
    let xz=mix(nominalFoot(current,side,front,size),nominalFoot(next,side,front,size),glide);
    let foot=vec3f(xz.x,groundHeight(xz)+.015+size*.24*bell,xz.y);
    let footDirection=normalize(mix(current.forward,next.forward,glide)+sideVector(ahead)*side*.075*glide*(1.-glide));
    let toePitch=.27*sin(swing*tau)*bell;
    let footMatrix=upright(foot,normalize(vec3f(footDirection.x,toePitch,footDirection.y)),worldUp,size);
    let hip=(torso*vec4f(side*.32,-.065,front*.325,1.)).xyz;
    let ankle=(footMatrix*vec4f(0.,.125,0.,1.)).xyz;

    // Solve the two rigid links in the plane of the hip, foot and knee bias.
    let axis=normalize(ankle-hip);
    let upper=.525*size;
    let lower=.505*size;
    let span=min(length(ankle-hip),upper+lower-.001);
    let along=(upper*upper-lower*lower+span*span)/(2.*span);
    let extension=sqrt(max(0.,upper*upper-along*along));
    let right3=vec3f(across.x,0.,across.y);
    let bias=side*.53*right3-front*.9*bodyForward;
    let kneeDirection=normalize(bias-axis*dot(bias,axis));
    let knee=hip+axis*along+kneeDirection*extension;
    let part=first+2u+leg*3u;
    nextSentinelPose[part]=limb(hip,knee,right3,size);
    nextSentinelPose[part+1u]=limb(knee,ankle,right3,size);
    nextSentinelPose[part+2u]=footMatrix;
  }
}

fn patrolLighting(p:vec3f)->vec4f {
  var light=vec3f(0.);
  var visibility=1.;
  if(p.z>7.5 && p.z<14.4){
    for(var i=0u;i<2u;i++){
      let torso=sentinelPose[i*jointsPerSentinel][3].xyz;
      let bounds=p.xz-torso.xz;
      if(dot(bounds,bounds)<3.15){
        let lamp=(sentinelPose[i*jointsPerSentinel+1u]*vec4f(0.,.015,.32,1.)).xyz;
        let ray=p-lamp;
        light+=vec3f(.145,.071,.019)*exp(-2.2*dot(ray,ray));
        let footprint=bounds+vec2f(.17,.11);
        visibility-=.28*exp(-5.4*dot(footprint,footprint));
      }
    }
  }
  return vec4f(light,visibility);
}

struct LandmarkVertex {
  @builtin(position) clip:vec4f,
  @location(0) normal:vec3f,
  @location(1) world:vec3f,
  @location(2) @interpolate(flat) material:u32
}

@vertex fn landmarkShape(@location(0) point:vec3f,@location(1) normal:vec3f,
  @location(2) ids:vec2f,@builtin(instance_index) index:u32)->LandmarkVertex {
  var world:vec3f;
  var n=normal;
  if(index<2u){
    let joint=sentinelPose[index*jointsPerSentinel+u32(ids.y)];
    world=(joint*vec4f(point,1.)).xyz;
    // The leg axes have independent lengths, so use inverse-scale normals.
    let x=joint[0].xyz;
    let y=joint[1].xyz;
    let z=joint[2].xyz;
    n=normalize(x*normal.x/dot(x,x)+y*normal.y/dot(y,y)+z*normal.z/dot(z,z));
  }else{
    let aspect=frame.size.x/frame.size.y;
    let ground=vec2f((.224*aspect)*26.6,26.6);
    world=vec3f(ground.x,groundHeight(ground)+.98,ground.y)+point;
  }
  return LandmarkVertex(meadowPosition(world),n,world,u32(ids.x));
}

@fragment fn landmarkMaterial(v:LandmarkVertex)->@location(0) vec4f {
  let p=v.world;
  let material=v.material;
  let n=normalize(v.normal);
  let moon=normalize(vec3f(.56,.74,-.39));
  let exposure=max(0.,dot(n,moon));
  let light=.31+.88*smoothstep(.03,.81,exposure);
  let old=material<3u;
  let fog=select(.08+.27*smoothstep(8.,23.,p.z),.33,old);
  let mist=vec3f(.105,.171,.218);
  var surface=vec3f(.151,.178,.211);
  var emission=vec3f(0.);
  switch material {
    case 0u: {surface=vec3f(.105,.145,.179);}
    case 1u: {surface=vec3f(.193,.233,.267);}
    case 2u: {surface=vec3f(.097,.255,.331); emission=vec3f(.041,.233,.295);}
    case 3u: {surface=vec3f(.159,.196,.222);}
    case 4u: {surface=vec3f(.348,.273,.183);}
    case 5u: {surface=vec3f(.382,.233,.113); emission=vec3f(.725,.418,.135);}
    case 6u: {surface=vec3f(.075,.192,.204); emission=vec3f(.04,.18,.21);}
    default: {}
  }
  let chipped=noise(p.xz*9.+vec2f(p.y*8.6,p.y*4.3));
  let texture=.77+.24*chipped+.21*noise(p.zy*20.);
  let halfRay=normalize(moon+normalize(vec3f(0.,.7,0.)-p));
  let edge=pow(max(0.,dot(n,halfRay)),12.);
  let shine=select(.145,.065,old);
  let tint=surface*light*texture+vec3f(.38,.51,.63)*edge*shine;
  return vec4f(mix(tint+emission,mist,fog),1.);
}
