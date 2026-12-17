struct Spark {
  @builtin(position) pos:vec4f,
  @location(0) uv:vec2f,
  @location(1) tint:vec3f,
  @location(2) kind:f32,
}
fn sprite(i:u32,center:vec2f,size:vec2f,angle:f32,tint:vec3f,kind:f32)->Spark {
  let vertices=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1));
  let uv=vertices[i];
  let d=uv*size;
  let c=cos(angle);
  let s=sin(angle);
  var v:Spark;
  v.pos=screen(center+vec2f(c*d.x-s*d.y,c*d.y+s*d.x),0.);
  v.uv=uv;
  v.tint=tint;
  v.kind=kind;
  return v;
}

@vertex fn sparks(@builtin(vertex_index) i:u32,@builtin(instance_index) index:u32,
                  @location(0) origin:vec3f,@location(1) letter:vec2f,@location(2) random:vec3f)->Spark {
  let k=f32(index);
  let f=scene.action;
  let t=f.x;
  let phase=scene.screen.y;
  let aspect=scene.screen.x;
  let r=random;
  let bird=scene.bird;
  let unit=1./scene.screen.w;
  let dust=vec3f(.78,.89,1.);
  let ice=vec3f(.645,.86,1.);
  let center=bird.xy*scene.camera.w+scene.camera.yz;
  if(index==0u || index==1u) {
    let light=f.y*f.y*(1.-smoothstep(3.92,5.25,t));
    let flash=exp(-pow(abs(t-3.78)*4.7,2.));
    let charge=f.w*.013+.172*exp(-pow(abs(t-.18)*11.,2.));
    let colour=light*ice*.32+flash*ice*.37+charge*dust;
    if(index==0u) {
      return sprite(i,center,bird.z*vec2f(3.7,3.2),0.,colour,1.);
    }
    return sprite(i,center,bird.z*vec2f(5.2,.88),0.,colour*.24,1.);
  }
  if(index<140u) {
    let dur=.59+r.x*.44;
    let u=clamp((t-.082-r.y*.072)/dur,0.,1.);
    let side=select(-1.,1.,r.z>.5);
    let pos=vec2f((.02+r.x*.94)*side*u*(2.-u),scene.bird.w+u*(1.1*r.y+.31)-u*u*.89);
    let point=project(pos,1.1);
    let intensity=sin(u*3.14159);
    return sprite(i,point,vec2f(.021,.005)*(.42+r.x)*intensity,side*(3.3*u+3.*r.y),mix(dust,ice,r.z)*intensity,2.);
  }
  if(index<460u) {
    let age=fract(r.x+.99*t);
    let clock=t-age*.73;
    let side=select(-1.,1.,r.z>.5);
    let tr=sin((clock-.05)*2.6)*min(.114,aspect*.069);
    let offset=side*(.4+1.62*r.y)*bird.z;
    let y=.051+.108*cos(clock*10.6-1.)*abs(offset)*7.-age*(.13+r.z*.31);
    let point=vec2f(tr+offset+age*age*(r.y-.5)*.24,y);
    let fade=smoothstep(.22,1.,clock)*(1.-smoothstep(3.42,4.27,t))*sin(age*3.14159);
    return sprite(i,point,vec2f(.005+r.y*.008),0.,ice*fade*.75,0.);
  }
  if(index<820u) {
    let wind=.36+.071*sin(phase*.93);
    let drop=phase*(.58+r.z*.84);
    let y=.52-1.04*fract(r.y+drop);
    let x=aspect*(fract(r.x+wind*y/aspect-.045*phase)-.5);
    let len=.004+.021*r.z*r.z;
    let size=vec2f(max(unit*.88,.00047),len);
    let strength=(1.-smoothstep(.23,2.64,t))*(.046+.24*r.z*r.z);
    return sprite(i,vec2f(x,y),size,-atan(wind),ice*strength,2.);
  }

  // Points start on the same triangles that form the last upstroke. An
  // outward impulse turns into a spiral, then settles into the handwriting.
  let start=origin.xy*bird.z/(1.-origin.z*bird.z*.61)+vec2f(0.,.041);
  let u=max(0.,t-3.49-.34*r.y);
  let speed=1.-exp(-2.87*u);
  let radius=(.073+.45*r.z)*min(1.,.22+aspect)*speed;
  let angle=TAU*r.x+speed*1.38+u*(.24+.38*r.y);
  let spin=vec2f(cos(angle),sin(angle));
  let nebula=start+spin*vec2f(radius,radius*.85)+vec2f(0.,.075*sin(2.4*u));
  let settle=smoothstep(4.44+.63*r.z,6.63+.64*r.x+.36*r.y,t);
  let flicker=sin(k*.56+phase*(1.64+r.y*2.7));
  let width=scene.features.w;
  let name=letter*width+vec2f(0.,.018)+.0014*vec2f(flicker,cos(k+phase));
  var p=mix(nebula,name,settle);
  p.y+=sin(settle*3.14159)*.16*(r.z-.46);
  let fade=smoothstep(-.05,.24,u)*smoothstep(3.42,3.67,t);
  let glow=smoothstep(5.8,7.3,t);
  let glint=pow(.5+.5*flicker,12.)*step(.96,r.z);
  let sz=mix(.0034+.006*r.z,.0062*width,settle);
  let size=max(sz,1.65*unit)+.006*glint;
  if(index%6u==0u && settle>.0) {
    return sprite(i,p,vec2f(size+settle*.049*width),angle,ice*fade*mix(.5,.023,settle),0.);
  }
  let brightness=mix(.21+.21*r.z,.63,glow)*(.78+.27*flicker)+glint;
  return sprite(i,p,vec2f(size),angle,mix(ice,vec3f(1.,.976,.89),r.y)*fade*brightness,0.);
}

@fragment fn shine(v:Spark)->@location(0) vec4f {
  let d=dot(v.uv,v.uv);
  var falloff=.29*exp(-4.3*d)+exp(-24.*d);
  if(v.kind==1.) {falloff=max(0.,exp(-4.6*d)-.011);}
  if(v.kind==2.) {falloff=max(0.,1.-abs(v.uv.x)-abs(v.uv.y)*.87);}
  return vec4f(v.tint*falloff,0.);
}
