const horizon=.448;
const cameraHeight=.70;
const farGrass=16.;

fn groundHeight(p:vec2f)->f32 {
  let clear=smoothstep(.15,2.4,length(p-vec2f(0.,2.8)));
  return clear*(.09*sin(p.x*1.35+p.y*.33)+.07*sin(p.y*.78-p.x*.4));
}

fn meadowPosition(p:vec3f)->vec4f {
  let aspect=frame.size.x/frame.size.y;
  let drift=(frame.turn-.18)*.075;
  return vec4f(2.*(p.x+drift)/aspect,2.*(p.y-cameraHeight)+p.z*(1.-2.*horizon),p.z-.14,p.z);
}

fn softCloud(p:vec2f,center:vec2f,scale:f32)->vec2f {
  let d=(p-center)/scale;
  let domain=d+vec2f(.09*noise(d*2.7),.12*noise(d*4.4));
  let base=length((domain-vec2f(.0,-.055))*vec2f(.95,3.8));
  let dome=length((domain-vec2f(-.27,.14))*vec2f(1.7,2.7));
  let crest=length((domain-vec2f(.17,.3))*vec2f(3.0,2.18));
  let tail=length((domain-vec2f(.72,.035))*vec2f(3.2,6.1));
  let edge=min(min(dome,crest),min(base,tail));
  let flecks=.13*noise(d*11.)+.14*noise(d*4.1);
  let alpha=1.-smoothstep(.76,1.04,edge+flecks);
  let light=smoothstep(-.26,.39,d.y+.13*noise(d*8.)-.19*d.x);
  return vec2f(alpha,light);
}

fn hillLine(x:f32,offset:f32)->f32 {
  return .34*sin(x)+.19*sin(2.14*x+offset)+.12*sin(4.67*x-3.*offset)
    +.08*(noise(vec2f(8.7*x,offset))-.5);
}

fn treeShade(p:vec2f,aspect:f32)->f32 {
  // Broad canopy shadows, stretched away from the sun across the field.
  let trunkDistance=3.85+.22;
  let left=vec2f(-aspect*trunkDistance*.349,trunkDistance);
  let right=vec2f(aspect*trunkDistance*.411,trunkDistance);
  let skew=vec2f(1.11,-.54);
  let stretch=vec2f(.8,1.52);
  let a=(p-left-skew)*stretch;
  let b=(p-right-skew)*stretch;
  return max(exp(-dot(a,a)),exp(-dot(b,b)));
}

fn sunlight(p:vec2f,opening:f32)->f32 {
  let windX=.12*frame.t;
  let bank=noise(vec2f(p.x*.22+p.y*.08,p.y*.19)+vec2f(windX*.12,0.));
  let broad=.57+.28*sin(.83*p.x-.72*p.y+1.6)+.34*bank;
  return smoothstep(.20,1.04,broad+.12*opening);
}

fn fieldColor(p:vec2f,opening:f32)->vec3f {
  let sun=sunlight(p,opening);
  let wash=.48*noise(p*1.17)+.29*noise(p*3.86)+.23*noise(p*12.7);
  let shadow=mix(vec3f(.125,.263,.102),vec3f(.215,.366,.113),wash);
  let light=mix(vec3f(.344,.533,.142),vec3f(.62,.705,.231),wash);
  let aspect=frame.size.x/frame.size.y;
  let shade=treeShade(p,aspect);
  return mix(shadow,light,.16+.83*sun)*(1.-.26*shade);
}

fn paintMeadow(uv:vec2f,opening:f32)->vec3f {
  let aspect=frame.size.x/frame.size.y;
  let p=vec2f((uv.x-.5)*aspect,horizon-uv.y);
  if(p.y<0.){
    let z=cameraHeight/max(-p.y,.024);
    let world=vec2f(p.x*z-(frame.turn-.18)*.075,z);
    let fog=smoothstep(7.,25.,z);
    var green=fieldColor(world,opening);
    let path=world.x+.54*sin(z*.62)-.1;
    let trail=(1.-smoothstep(.12,.76,abs(path)))*smoothstep(1.3,2.5,z);
    green=mix(green,vec3f(.67,.68,.306),trail*.12);
    let stroke=noise(world*vec2f(24.,6.)+vec2f(.8*sin(z*9.),0.));
    green*=.91+.14*stroke;
    return mix(green,vec3f(.568,.711,.336),fog);
  }
  let altitude=clamp(p.y/horizon,0.,1.);
  let sunx=-min(.31*aspect,.52);
  let sun=distance(p,vec2f(sunx,.262));
  let blue=mix(vec3f(.76,.882,.722),vec3f(.207,.559,.714),pow(altitude,.65));
  var sky=mix(blue,mix(vec3f(.96,.91,.65),vec3f(.315,.647,.778),altitude),opening*.53);
  sky+=vec3f(.38,.28,.1)*exp(-sun*4.6)*(.62+.3*opening);
  sky=mix(sky,vec3f(1.,.989,.827),1.-smoothstep(.027,.032,sun));
  let wind=vec2f(sin(frame.t*.012)*.044,0.);
  let clouds=array(
    softCloud(p-wind,vec2f(-.43,.197),.215),
    softCloud(p-wind,vec2f(.24,.23),.245),
    softCloud(p-wind,vec2f(.64,.145),.22),
    softCloud(p-wind,vec2f(-.065,.096),.14));
  for(var i=0u;i<4u;i++){
    let cloud=clouds[i];
    let ivory=mix(vec3f(.633,.752,.734),vec3f(.993,.968,.812),cloud.y);
    sky=mix(sky,ivory,cloud.x*(.72+.1*opening));
  }
  let ridgeFar=.106+.083*hillLine(4.6*p.x+1.65,.7);
  let ridgeMiddle=.072+.069*hillLine(5.2*p.x-.2,4.2);
  let ridgeNear=.034+.049*hillLine(6.7*p.x+3.1,.37);
  let far=mix(vec3f(.565,.735,.659),vec3f(.438,.641,.62),smoothstep(.025,.16,p.y));
  let middle=mix(vec3f(.509,.682,.488),vec3f(.32,.54,.446),smoothstep(.0,.105,p.y));
  let near=mix(vec3f(.568,.711,.336),vec3f(.351,.576,.321),smoothstep(-.006,.082,p.y));
  let face=.9+.14*noise(p*vec2f(27.,75.));
  sky=mix(sky,far,1.-smoothstep(ridgeFar-.002,ridgeFar+.001,p.y));
  sky=mix(sky,middle*face,1.-smoothstep(ridgeMiddle-.0017,ridgeMiddle+.001,p.y));
  sky=mix(sky,near*face,1.-smoothstep(ridgeNear-.0012,ridgeNear+.001,p.y));
  return sky;
}

fn plantRoot(id:u32,rows:u32,columns:u32)->vec2f {
  let cell=vec2f(f32(id%columns),f32(id/columns));
  let jitter=vec2f(hash(cell+vec2f(27.,15.)),hash(cell+vec2f(65.,3.)));
  let grid=(cell+jitter)/vec2f(f32(columns),f32(rows));
  let z=.93+pow(grid.y,1.95)*(farGrass-.93);
  let width=min(frame.size.x/frame.size.y,3.2);
  return vec2f((grid.x-.5)*width*z*1.07,z);
}

@vertex fn blade(@builtin(vertex_index) corner:u32,@builtin(instance_index) id:u32)->BranchVertex {
  let root=plantRoot(id,120u,110u);
  let seed=hash(vec2f(f32(id),17.));
  let h=hash(vec2f(f32(id),6.));
  let level=f32(corner/2u)*.5;
  let side=f32(corner%2u)*2.-1.;
  let opening=smoothstep(.08,.92,frame.progress);
  let gust=sin(frame.t*1.48+root.x*1.9+root.y*.85)+.32*sin(frame.t*2.9+root.y*2.);
  let height=(.028+.167*seed*seed)*(.74+.26*noise(root*.9));
  let bend=level*level*(height*(.26+.26*gust+.48*(h-.52)));
  let width=(.0045+.018*h)*(1.-level)*side;
  let p=vec3f(root.x+bend+width,groundHeight(root)+height*level,root.y+.03*level*seed);
  let sun=sunlight(root,opening);
  let shade=treeShade(root,frame.size.x/frame.size.y);
  let tip=mix(vec3f(.26,.465,.126),vec3f(.741,.785,.272),sun*.83+h*.17)*(1.-.28*shade);
  let base=fieldColor(root,opening)*(.75+.17*seed);
  let color=mix(mix(base,tip,pow(level,.74))*(.84+.24*h),vec3f(.55,.69,.32),
    .56*smoothstep(7.,farGrass,root.y));
  return BranchVertex(meadowPosition(p),color);
}

@vertex fn wildflower(@builtin(vertex_index) vertex:u32,@builtin(instance_index) id:u32)->BranchVertex {
  let root=plantRoot(id,20u,24u);
  let seed=hash(vec2f(f32(id),31.));
  let pick=hash(vec2f(f32(id),97.));
  let density=noise(root*1.41+vec2f(6.,1.))*.66+seed*.56;
  if(root.y>10.5 || density<.57 || (root.y<1.46 && pick<.55)){
    return BranchVertex(vec4f(2.,2.,0.,1.),vec3f(0.));
  }
  let height=(.083+.157*seed)*(.88+.14*sin(root.y*1.6));
  let radius=(.031+.028*seed)*select(1.,.74,pick>.81);
  let ground=groundHeight(root);
  let gust=sin(frame.t*1.21+root.x*2.3+root.y)*height*.22;
  let head=vec3f(root.x+gust,ground+height,root.y);
  let opening=smoothstep(.10,.94,frame.progress);
  let sun=sunlight(root,opening);
  var p=head;
  var c=vec3f(.645,.49,.078);
  if(vertex<6u){
    let strip=array(0u,1u,2u,2u,1u,3u);
    let corner=strip[vertex];
    let v=f32(corner/2u);
    let w=(f32(corner%2u)*2.-1.)*(.004+.004*seed)*(1.-v*.53);
    p=vec3f(root.x+gust*v*v+w,ground+height*v,root.y+.007);
    c=mix(vec3f(.24,.4,.10),vec3f(.46,.606,.17),sun*v);
  }else if(vertex<12u){
    let corner=(vertex-6u)%3u;
    let side=select(-1.,1.,vertex>=9u);
    let v=f32(corner)*.5;
    p=vec3f(root.x+gust*.22+height*.39*side*v,ground+height*(.33+.31*v),root.y-.029*v);
    p.x+=select(0.,.04*side,corner==1u);
    c=mix(vec3f(.31,.47,.093),vec3f(.58,.68,.16),v*sun);
  }else{
    let side=(vertex-12u)/12u;
    let corner=(vertex-12u)%12u;
    let fan=array(vec2f(0.,.035),vec2f(-.32,.46),vec2f(-.23,.86),vec2f(0.,1.),
                  vec2f(.23,.86),vec2f(.32,.46));
    let segment=corner/3u;
    let local=select(vec2f(0.,.48),fan[segment+max(1u,corner%3u)-1u],corner%3u!=0u);
    let a=f32(side)*1.256637+seed*6.28;
    let along=vec2f(cos(a),sin(a));
    let across=vec2f(-along.y,along.x);
    if(vertex>=60u){
      let rim=vec2f(cos(f32(corner/3u+corner%3u-1u)*2.0944),sin(f32(corner/3u+corner%3u-1u)*2.0944));
      let core=select(vec2f(0.),rim,corner%3u!=0u)*radius*.25;
      p+=vec3f(core.x,.006+core.y*.50,core.y*.69);
      c=vec3f(.928,.642,.119);
    }else{
      let shape=(along*local.y+across*local.x)*radius;
      p+=vec3f(shape.x,shape.y*.67+local.y*.011,shape.y*.68+.012);
      let color=select(select(vec3f(.956,.934,.756),vec3f(1.,.765,.243),pick>.43),
        vec3f(.559,.522,.922),pick>.81);
      c=color*(.75+.17*local.y+.09*sin(a+.7)+.09*sun);
    }
  }
  c=mix(c,vec3f(.63,.72,.37),smoothstep(5.,11.,root.y)*.55);
  return BranchVertex(meadowPosition(p),c);
}
