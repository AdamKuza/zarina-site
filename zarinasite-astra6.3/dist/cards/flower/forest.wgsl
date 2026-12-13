struct BranchVertex {
  @builtin(position) clip:vec4f,
  @location(0) color:vec3f
}
@vertex fn wind(@location(0) point:vec3f,@location(1) detail:vec3f,
                @builtin(instance_index) index:u32)->BranchVertex {
  let id=f32(index/2u);
  let mirror=select(1.,-1.,index%2u==1u);
  let aspect=frame.size.x/frame.size.y;
  let side=select(-1.,1.,index%4u>=2u);
  let rand=hash(vec2f(id,23.));
  let seed=hash(vec2f(id,13.));
  let lane=floor(id*.5);
  let near=id>=76.;
  var x=side*aspect*(.034+.494*fract(lane*.618+seed*.061));
  var distance=5.1+rand*8.;
  var height=(.068+.15*smoothstep(.04,.44,abs(x/aspect)))*(.66+seed*.82);
  if(near){
    let outer=id>=78.;
    distance=select(3.55,2.38,outer)+rand*.29;
    x=side*aspect*select(.355,.483,outer);
    height=select(.244,.375,outer)*(.91+.14*rand)*clamp(aspect+.23,.75,1.08);
  }
  let angle=seed*6.28;
  let dir=vec2f(cos(angle),sin(angle));
  var p=vec3f(dot(point.xz,dir),point.y,dot(point.xz,vec2f(-dir.y,dir.x)));
  let gust=sin(1.46*frame.t+2.*x+point.y*1.72)+.41*sin(2.82*frame.t+seed*3.);
  let flutter=sin(4.5*frame.t+detail.z+angle);
  p.x+=.044*point.y*point.y*gust+detail.y*.022*flutter;
  p.y+=detail.y*.023*sin(frame.t*3.1+detail.z);
  p.z+=.02*point.y*gust+detail.y*.011*flutter;
  let h=distance*height;
  let z=distance-p.z*h;
  let parallax=(frame.turn-.18)*.063;
  let projected=vec2f(x*distance+p.x*h+parallax,mirror*p.y*h-.154)/z;
  let fog=smoothstep(2.,13.,distance);
  let leaf=detail.x>0.;
  let exposure=max(.05,.46+.32*p.x*side*(-4.)+.18*flutter*detail.y+.28*p.y);
  let edgeLight=pow(max(0.,-side*p.x*3.1),2.)*max(0.,.48+.38*flutter);
  let bark=vec3f(.012,.023,.052)+vec3f(.048,.062,.105)*abs(detail.x);
  let green=vec3f(.005,.026,.067)+vec3f(.083,.225,.264)*detail.x*exposure+
    vec3f(.12,.29,.35)*edgeLight*detail.x;
  var c=mix(select(bark,green,leaf),vec3f(.127,.278,.456),fog*.69);
  c+=vec3f(.024,.075,.132)*exp(-9.*max(0.,point.y))*(.5+fog);
  let ndc=vec2f(2.*projected.x/aspect,.02+2.*projected.y);
  return BranchVertex(vec4f(ndc*z,(z-.1)*.92,z),c);
}
@fragment fn foliage(v:BranchVertex)->@location(0) vec4f {
  return vec4f(v.color,1.);
}
