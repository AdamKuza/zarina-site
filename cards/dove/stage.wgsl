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
  let cloud=noise(q*3.1)+noise(q*8.)*.46+noise(q*31.)*.13;
  let h=q.y+.041*(cloud-.71);
  let tint=vec3f(.19,.27,.54);
  var col=mix(vec3f(1.,.66,.47),vec3f(.76,.49,.65),smoothstep(-.156,.009,h));
  col=mix(col,tint,smoothstep(-.034,.198,h));
  col=mix(col,vec3f(.038,.061,.192),smoothstep(.131,.509,h));
  col+=vec3f(.028,.026,.076)*cloud;
  let high=smoothstep(.42,.82,h);
  let skyCloud=exp(-pow(abs(uv.y+.21+uv.x*.27+.15*cloud),2.)*13.);
  col+=high*skyCloud*(.18+cloud)*vec3f(.055,.107,.194);
  let moon=m.xy+vec2f(.013*(.83-m.y)*sin(1.34*t+5.),.39*pow(1.-scene.screen.z,2.));
  col+=vec3f(.36,.162,.09)*exp(-length(q-moon)*8.5);
  col+=vec3f(.36,.18,.07)*exp(-abs(length(q-moon)-m.z)*42.);
  let starCoords=vec2f(atan(q.x),atan(q.y));
  let stars=field(starCoords,20.,0.)+field(starCoords,43.,77.)*.74;
  col+=vec3f(1.,.89,.71)*stars*smoothstep(-.045,.22,q.y);
  col*=1.-.24*dot(p,p);
  col+=paper(pos.xy)+.013*(noise(pos.xy*.089)-.5);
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
        col*=.78+.21*v*v;
      }
    } else if(kind==2.) {
      p.x+=.014*sin(.32*t+seed*3.);
      p.y-=.14*(1.-scene.screen.z);
    } else if(kind==3. || kind==8.) {
      p.y+=.39*pow(1.-scene.screen.z,2.);
      p.x+=.013*(.83-point.y)*sin(1.34*t+seed);
      if(kind==8.) {col=mix(col,vec3f(.36,.43,.704),smoothstep(.12,.48,scene.camera.x));}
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
  if(p.kind==8. && scene.camera.x>.32 && hash(floor(p.pos.xy))<smoothstep(.32,.68,scene.camera.x)) {discard;}
  var col=p.colour;
  if(p.kind==6. || p.kind==7.) {
    if(p.kind==6.) {
      let normal=select(n,-n,n.z<0.);
      let exposure=dot(normal,normalize(vec3f(.48,.79,.57)));
      let tone=mix(vec3f(.537,.59,.757),vec3f(1.031,1.024,1.014),smoothstep(-.79,.891,exposure));
      col*=tone;
      col+=vec3f(.135,.067,.028)*max(0.,normal.x)*max(0.,normal.y+.35);
      col+=vec3f(.12,.078,.099)*max(0.,-normal.x);
    }
    col=mix(col,vec3f(.731,.825,1.)+col*.28,s.y*s.y*.91);
    if(s.z>0. && hash(floor(p.pos.xy/2.))<s.z) { discard; }
  } else if(p.kind==5.) {
    let v=p.local.xy;
    let foot=(v-vec2f(.096*scene.bird.z,scene.bird.w+.006))/scene.bird.z;
    let shade=exp(-dot(foot*vec2f(1.03,7.),foot*vec2f(1.03,7.)));
    let contact=exp(-dot(foot*vec2f(2.,21.),foot*vec2f(2.,21.)));
    col*=1.-(.56*shade+.32*contact)*(1.-smoothstep(.02,.31,s.x));
    col+=vec3f(.27,.166,.14)*smoothstep(scene.bird.w-.17,scene.bird.w+.07,v.y)*exp(-abs(v.x-.09)*3.2);
  } else if(p.kind==1. || p.kind==4.) {
    let h=p.local.y;
    let mist=exp(-abs(h+.09)*6.)*smoothstep(3.9,9.5,p.local.z)*.74;
    col=mix(col,vec3f(.98,.63,.625),mist);
    if(p.kind==4.){col+=.107;}
    col*=1.-.78*smoothstep(.14,.55,-h);
  }
  col+=grain;
  return vec4f(col,1.);
}
