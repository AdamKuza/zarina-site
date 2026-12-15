const pondLevel=-.039;
const pondDepthCenter=5.28;
const pondDepthRadius=1.86;

fn pondCenter()->vec2f {
  let aspect=frame.size.x/frame.size.y;
  return vec2f(clamp(aspect*.54,.37,.98),pondDepthCenter);
}

fn pondSize()->vec2f {
  let aspect=frame.size.x/frame.size.y;
  return vec2f(clamp(.84+aspect*.30,.97,1.37),pondDepthRadius);
}

// All consumers share an irregular shore in world space.
fn pondEdge(p:vec2f)->f32 {
  if(abs(p.y-pondDepthCenter)>2.49 || p.x < -1.35 || p.x>2.65){
    return 2.;
  }
  let q=(p-pondCenter())/pondSize();
  let bend=.21*(q.y*q.y-.38)+.079*q.y;
  let bank=vec2f((q.x+bend)*(1.+.20*q.y),q.y+.10*q.x);
  return length(bank)-1.+.19*(noise(bank*3.19+vec2f(3.9,1.7))-.5);
}

fn rippleSlope(p:vec2f,source:vec2f,seed:f32)->vec2f {
  let delta=p-source;
  let radius=max(.006,length(delta));
  let age=fract(frame.t*.43+seed)*2.33;
  let wave=radius-age*.78;
  let envelope=exp(-19.*wave*wave)*smoothstep(0.,.18,age)*(1.-smoothstep(1.48,2.32,age));
  return .017*delta/radius*cos(wave*46.)*envelope*exp(-.82*radius);
}

fn pondSurface(p:vec2f,edge:f32)->vec3f {
  let q=p-pondCenter();
  // Broad wind ripples carry the reflection; small outward rings break it up.
  let t=frame.t;
  let shift=noise(q*1.66+vec2f(t*.032,0.))-.5;
  let windX=sin(dot(q,vec2f(12.,17.))-t*1.52+shift*5.2);
  let windZ=sin(dot(q,vec2f(-8.,27.))+t*1.78+shift*6.1);
  let capillary=sin(dot(q,vec2f(27.,58.))-t*3.38);
  let slope=vec2f(.021*windX-.014*windZ+.006*capillary,
    .038*windX+.028*windZ+.009*capillary)+
    rippleSlope(q,vec2f(-.51,-.42),.2)+rippleSlope(q,vec2f(.34,.32),.69);
  let view=normalize(vec3f(p.x+frame.cameraTurn,pondLevel-cameraHeight,p.y));
  let normal=normalize(vec3f(-slope.x,1.,-slope.y));
  let reflected=reflect(view,normal);
  let ray=vec2f(reflected.x,max(.0,reflected.y))/max(.45,reflected.z);
  let sky=paintSky(ray);
  let depth=smoothstep(.0,.48,-edge);
  let bedGrain=.56*noise(q*13.+slope*2.)+.44*noise(q*31.);
  let bottom=mix(vec3f(.125,.176,.157),vec3f(.02,.057,.086),depth)*(.76+.32*bedGrain);
  let fresnel=mix(.29,.72,pow(1.-clamp(dot(-view,normal),0.,1.),3.8));
  let wash=exp(-9.2*max(0.,-edge))*(.58+.42*noise(q*10.));
  let toMoon=normalize(vec3f(moonPosition(),1.));
  let highlight=max(0.,dot(normal,normalize(toMoon-view)));
  let glint=.56*pow(highlight,560.)+.11*pow(highlight,155.);
  let reflection=mix(bottom,sky*vec3f(.60,.71,.83),fresnel);
  return reflection+vec3f(.042,.088,.103)*wash+vec3f(.17,.24,.31)*glint;
}

fn pondPoint(angle:f32,offset:f32)->vec2f {
  let direction=vec2f(cos(angle),sin(angle))*pondSize();
  let center=pondCenter();
  var radius=1.;
  for(var i=0u;i<3u;i++){
    radius-=pondEdge(center+radius*direction)*.9;
  }
  return center+(radius+offset)*direction;
}

// A few low shoreline meshes use the same depth pass as the flower and trees.
@vertex fn pondProp(@builtin(vertex_index) vertex:u32,@builtin(instance_index) index:u32)->BranchVertex {
  let i=f32(index);
  let seed=hash(vec2f(i,24.51));
  let detail=hash(vec2f(i,83.17));
  let tau=6.2831853;
  let hidden=BranchVertex(vec4f(2.,2.,0.,1.),vec3f(0.));
  var p:vec3f;
  var c:vec3f;
  if(index<7u){
    let pads=array(vec2f(-.61,-.58),vec2f(-.76,-.28),vec2f(-.61,-.87),
      vec2f(.61,.51),vec2f(.45,.63),vec2f(.72,.26),vec2f(-.47,-.37));
    let xz=pondCenter()+pads[index]*pondSize();
    let radius=.061+.080*seed;
    let center=vec3f(xz.x,pondLevel+.008+.004*sin(frame.t*1.61+seed*9.),xz.y);
    let slice=f32(vertex/3u);
    let corner=vertex%3u;
    if(vertex<36u){
      let angle=(slice+select(0.,1.,corner==2u))*.474+seed*tau;
      let rim=vec2f(cos(angle),sin(angle))*(.94+.08*cos(angle*8.));
      let q=select(vec2f(0.),rim,corner!=0u);
      p=center+vec3f(q.x*radius,.004*length(q),q.y*radius);
      c=mix(vec3f(.068,.168,.135),vec3f(.12,.225,.188),length(q)*.72+.21*seed);
    }else if(index==0u || index==4u){
      let angle=(slice-12.)*1.5708+seed*7.;
      let petal=select(vec3f(0.,.012,0.),vec3f(cos(angle)*.049,.030,sin(angle)*.049),corner!=0u);
      let side=select(-1.,1.,corner==2u)*.021;
      p=center+petal+select(vec3f(0.),vec3f(-sin(angle)*side,0.,cos(angle)*side),corner!=0u);
      c=mix(vec3f(.22,.38,.37),vec3f(.43,.58,.64),select(.32,.68,corner!=0u));
    }else{
      return hidden;
    }
  }else if(index<44u){
    if(vertex>=45u){return hidden;}
    let angle=(i-7.)*tau/37.+.13*detail;
    let rocks=.6*sin(3.*angle+.7)+.4*sin(6.6*angle-1.);
    if(rocks<-.25 && seed<.81){return hidden;}
    let root=pondPoint(angle,.035+.091*detail*detail-.065*seed*seed);
    let base=vec3f(root.x,groundHeight(root)-.024,root.y);
    let radius=.016+.117*seed*seed*seed;
    let wedge=vertex/9u;
    let local=vertex%9u;
    let k=array(0u,2u,3u,1u,2u,4u,4u,2u,3u)[local];
    let a=(f32(wedge)+select(0.,1.,k==3u || k==4u))*tau/5.+i*.99;
    let r=select(.68,1.,k==1u || k==4u)*radius;
    let y=select(.027+radius*.42,.0,k==1u || k==4u);
    let point=vec3f(cos(a)*r,y,sin(a)*1.21*r);
    p=base+select(point,vec3f(.01,.030+radius*.53,-.007),k==0u);
    let light=.66+.24*sin(a-1.6)+.11*detail;
    c=vec3f(.152,.204,.230)*light*select(1.12,.70,k==1u || k==4u);
  }else{
    // Rushes are clustered behind the pond and at its outer ends.
    let cluster=f32((index-44u)%5u);
    let angle=.22+.72*cluster+.29*(seed-.5);
    let root=pondPoint(angle,.021+.097*detail);
    let blade=f32(vertex/12u);
    let k=vertex%12u;
    let panel=f32(k/6u);
    let triangle=array(vec2f(-1.,0.),vec2f(1.,0.),vec2f(-1.,1.),
      vec2f(-1.,1.),vec2f(1.,0.),vec2f(1.,1.))[k%6u];
    let v=(panel+triangle.y)*.5;
    let y=(.105+.27*seed)*v*(.83+.25*sin(blade*7.));
    let sway=.048*meadowWind(root)+.06*sin(blade*8.3+seed*6.);
    let x=triangle.x*(.009+.013*seed)*(1.-v)+v*v*sway;
    p=vec3f(root.x+x+(blade-1.5)*.045,groundHeight(root)+y,root.y+v*v*.075);
    c=mix(vec3f(.033,.077,.064),vec3f(.158,.247,.202),v*(.49+.51*seed));
  }
  return BranchVertex(meadowPosition(p),c);
}
