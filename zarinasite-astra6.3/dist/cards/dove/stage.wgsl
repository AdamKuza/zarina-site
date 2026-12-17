struct Scene {
  // screen ratio, clock, opening, viewport height
  screen: vec4f,
  // tangent of camera pitch, translation, zoom
  camera: vec4f,
  // time after launch, light, burst, held power
  action: vec4f,
  // bird centre, scale, roof contact
  bird: vec4f,
  // moon, radius, word scale
  features: vec4f,
}
@group(0) @binding(0) var<uniform> scene: Scene;
const TAU=6.28318530718;

fn hash(p:vec2f)->f32 {
  var q=fract(vec3f(p.xyx)*vec3f(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
fn noise(p:vec2f)->f32 {
  let i=floor(p);
  let u=fract(p);
  let f=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2f(1,0)),f.x),mix(hash(i+vec2f(0,1)),hash(i+1.),f.x),f.y);
}
fn rgb(c:f32)->vec3f {
  let bits=u32(c);
  return vec3f(f32(bits>>16u),f32((bits>>8u)&255u),f32(bits&255u))/255.;
}
fn project(p:vec2f,depth:f32)->vec2f {
  let v=scene.camera;
  let a=v.x;
  let uv=p+v.yz/max(1.,depth*.24);
  let denom=max(.1,1.+uv.y*a);
  return vec2f(uv.x*sqrt(1.+a*a),uv.y-a)/denom*v.w;
}
fn screen(p:vec2f,d:f32)->vec4f {
  return vec4f(p*vec2f(2./scene.screen.x,2),d,1.);
}
fn paper(p:vec2f)->f32 {
  let a=hash(floor(p));
  let b=hash(floor(p*.47+19.));
  let c=hash(floor(p*vec2f(.13,.58)+5.));
  return .051*(a-.5)+.033*(b-.5)+.023*(c-.5);
}
fn field(uv:vec2f,scale:f32,salt:f32)->f32 {
  let p=uv*scale+salt;
  let id=floor(p);
  let v=hash(id);
  let q=fract(p)-.14-vec2f(hash(id+32.),hash(id+17.))*.72;
  let d=length(q)/scale;
  let size=max(.64/scene.screen.w,.00042+v*v*v*.00138);
  let pulse=.69+.31*sin(scene.screen.y*(1.+v)+v*55.);
  return step(.67,v)*pulse*(1.-smoothstep(.2*size,1.3*size,d)+.23*exp(-d/(2.2*size)));
}
@vertex fn skyVertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  let u=vec2f(f32((i<<1u)&2u),f32(i&2u));
  return vec4f(u*2.-1.,.999,1.);
}
@fragment fn sky(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let p=vec2f(pos.x/scene.screen.w-.5*scene.screen.x,.5-pos.y/scene.screen.w);
  let v=scene.camera;
  let uv=p/v.w;
  let a=v.x;
  let q=vec2f(uv.x*sqrt(1.+a*a),uv.y+a)/max(.2,1.-a*uv.y)-v.yz*.3;
  let t=scene.screen.y;
  let m=scene.features;
  // Ragged banks of low cloud move at different speeds across the moon.
  let wind=q*vec2f(3.2,9.7)+vec2f(.069*t,0.);
  let cloud=.53*noise(wind)+.274*noise(wind*2.7)+.136*noise(wind*6.4)+.06*noise(wind*16.);
  let mist=noise(q*vec2f(12.,51.)+vec2f(.46*t,1.));
  let upper=smoothstep(.35,.91,q.y);
  let d=length(q-m.xy)/m.z;
  let disc=1.-smoothstep(.984,1.012,d);
  let veil=smoothstep(.3,.67,cloud+.092*(mist-.5));
  let backlight=exp(-length((q-vec2f(0.,.04))*vec2f(2.4,4.7)));
  var col=mix(vec3f(.013,.029,.054),vec3f(.063,.138,.196),cloud);
  col+=vec3f(.24,.35,.406)*backlight;
  col+=vec3f(.081,.161,.219)*exp(-d*.53);
  col+=vec3f(.036,.103,.155)*exp(-abs(1.-d)*2.);
  col+=disc*vec3f(.48,.54,.52)*(.82+.21*mist);
  col*=1.-veil*(.41+.12*disc);
  col+=disc*vec3f(.061,.08,.105)+.08*exp(-abs(1.-d)*39.);
  col+=.045*smoothstep(.6,.74,cloud)*exp(-d*.7);
  let skyUv=atan(q);
  let stars=field(skyUv,20.,0.)+field(skyUv,43.,77.)*.66;
  let heavens=vec3f(.008,.015,.048)+vec3f(.035,.076,.124)*cloud;
  col=mix(col,heavens+stars*vec3f(.55,.74,.92),upper);
  col*=1.-.6*min(1.,dot(p,p));
  col+=paper(pos.xy)*.54;
  return vec4f(col,1.);
}

struct Paper {
  @builtin(position) pos:vec4f,
  @location(0) colour:vec3f,
  @location(1) @interpolate(flat) kind:f32,
  @location(2) local:vec3f,
  @location(3) page:vec2f,
}
@vertex fn cut(@location(0) point:vec3f,@location(1) ink:f32,@location(2) info:vec4f)->Paper {
  var p=point.xy;
  let kind=info.x;
  let seed=info.y;
  let t=scene.screen.y;
  let flight=scene.action.x;
  let bird=scene.bird;
  var z=point.z;
  var col=rgb(ink);
  if(kind==6. || kind==7.) {
    // Orthographic local rig with a mild perspective on the wingtips.
    p=bird.xy+point.xy*bird.z/(1.-point.z*bird.z*.61);
    p.y-=(1.-scene.screen.z)*.146;
    p=p*scene.camera.w+scene.camera.yz;
    z=.54-point.z*.126;
  } else {
    if(kind==1. || kind==4.) {
      let u=smoothstep(0.,1.,(t-.065*info.z-.245*seed)*1.235);
      let angle=(1.-u)*1.52;
      let hinge=-.43;
      let height=p.y-hinge;
      p.y=hinge+height*cos(angle);
      p.x+=.052*height*sin(angle);
      z+=height*sin(angle);
      col*=.52+.48*u;
      if(kind==4.) {
        let v=sin(t*.72+info.w+seed*231.);
        col*=.67+.27*v*v;
        if(col.r>col.b*3.) {
          col*=1.+.54*pow(.5+.5*cos(t*3.1+seed*15.),8.);
        }
      }
    } else if(kind==5.) {
      p.y-=(1.-scene.screen.z)*.146;
      p.y-=smoothstep(.07,.69,flight)*.78;
    }
    p=project(p,z);
  }
  var out:Paper;
  out.pos=screen(p,z*.064);
  out.colour=col;
  out.kind=kind;
  out.local=point;
  out.page=p;
  return out;
}
@fragment fn stock(p:Paper)->@location(0) vec4f {
  let grain=paper(p.pos.xy);
  let n=normalize(cross(dpdx(p.local),dpdy(p.local)));
  let s=scene.action;

  var col=p.colour;
  if(p.kind==6. || p.kind==7.) {
    if(p.kind==6.) {
      let normal=select(n,-n,n.z<0.);
      let key=dot(normal,normalize(vec3f(.47,.83,-.18)));
      let rim=pow(1.-clamp(normal.z,0.,1.),3.);
      let edge=max(0.,normal.y+.44*normal.x);
      col*=.52+.92*smoothstep(-.44,1.,key);
      col+=vec3f(.28,.399,.47)*rim*edge;
      col+=vec3f(.24,.056,.029)*max(0.,-normal.x)*max(0.,.79-normal.z);
      col+=vec3f(.064,.135,.157)*pow(max(0.,key),6.);
    }
    col=mix(col,vec3f(.88,.947,1.)+col*.25,s.y*s.y);
    if(s.z>0. && hash(floor(p.pos.xy/2.))<s.z) { discard; }
  } else if(p.kind==5.) {
    let v=p.local.xy;
    let foot=(v-vec2f(.096*scene.bird.z,scene.bird.w+.006))/scene.bird.z;
    let shade=exp(-dot(foot*vec2f(1.03,7.),foot*vec2f(1.03,7.)));
    let contact=exp(-dot(foot*vec2f(2.,21.),foot*vec2f(2.,21.)));
    let plane=smoothstep(scene.bird.w-.142,scene.bird.w-.097,v.y);
    let wave=noise(v*vec2f(38.,415.)+vec2f(0.,scene.screen.y*.81));
    let reflection=exp(-abs(v.x-scene.features.x+.086*(wave-.5))*11.);
    col+=plane*vec3f(.137,.211,.263)*reflection*(.33+wave);
    // Expanding rings catch narrow strips of light on the wet ledge.
    let cell=v*vec2f(7.5,35.);
    let seed=hash(floor(cell));
    let age=fract(seed*31.+scene.screen.y*(1.1+seed));
    let center=.28+.44*vec2f(hash(floor(cell)+7.),hash(floor(cell)+17.));
    let rad=length(fract(cell)-center);
    let ring=1.-smoothstep(.007,.053,abs(rad-.29*age));
    col+=plane*ring*vec3f(.11,.155,.19)*(1.-age)*smoothstep(0.,.16,age)*step(.41,seed);
    col*=1.-(.66*shade+.31*contact)*(1.-smoothstep(.02,.31,s.x));

  } else if(p.kind==1. || p.kind==4.) {
    let h=p.local.y;
    let mist=exp(-abs(h+.09)*6.)*smoothstep(3.9,9.5,p.local.z)*.74;
    col=mix(col,vec3f(.173,.295,.391),mist);

    col*=1.-.78*smoothstep(.14,.55,-h);
  }
  col+=grain*select(.38,.84,p.kind==6.);
  return vec4f(col,1.);
}
