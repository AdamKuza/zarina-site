const horizon=.448;
const cameraHeight=.70;
const farGrass=16.;

fn groundHeight(p:vec2f)->f32 {
  let clear=smoothstep(.15,2.4,length(p-vec2f(0.,2.8)));
  let slope=(p.x+.36*p.y)*.65;
  let bank=.28*exp(-slope*slope);
  let roll=.13*sin(p.x*1.1+p.y*.33)+.09*sin(p.y*.78-p.x*.4);
  return clear*(bank+roll);
}

fn meadowPosition(p:vec3f)->vec4f {
  let aspect=frame.size.x/frame.size.y;
  let drift=(frame.turn-.18)*.075;
  return vec4f(2.*(p.x+drift)/aspect,2.*(p.y-cameraHeight)+p.z*(1.-2.*horizon),p.z-.14,p.z);
}

fn softCloud(p:vec2f,center:vec2f,scale:vec2f)->vec2f {
  let d=(p-center)/scale;
  let field=.55*noise(d*2.7)+.28*noise(d*5.4)+.17*noise(d*11.7);
  let warp=d+vec2f(.19*noise(d*2.4),.24*noise(d*3.1));
  let main=length((warp-vec2f(-.22,.04))*vec2f(1.09,1.63));
  let edge=length((warp-vec2f(.42,-.19))*vec2f(1.23,2.69));
  let crest=length((warp-vec2f(-.43,.44))*vec2f(2.42,2.02));
  let cloud=min(main,min(edge,crest))+.72*(.56-field);
  let alpha=1.-smoothstep(.75,1.05,cloud);
  let light=smoothstep(-.47,.47,d.y+1.24*field-.18*d.x-.23);
  return vec2f(alpha,light);
}

fn ridgeHeight(x:f32,offset:f32)->f32 {
  // Ridged noise leaves sharp breaks in the silhouette of the distant rock.
  let u=x+offset;
  let furrow=abs(noise(vec2f(u*7.7,1.32))-.5);
  let chips=abs(noise(vec2f(u*23.4,6.52))-.5);
  let flank=.057*sin(u*6.4)+.029*sin(u*11.3);
  return flank+.063*(1.-2.*furrow)+.023*(1.-2.*chips);
}

fn hillLine(x:f32,offset:f32)->f32 {
  return .34*sin(x)+.19*sin(2.14*x+offset)+.12*sin(4.67*x-3.*offset)
    +.08*(noise(vec2f(8.7*x,offset))-.5);
}

fn treeShade(p:vec2f,aspect:f32)->f32 {
  // Broad canopy shadows, stretched away from the sun across the field.
  let trunkDistance=3.85+.22;
  let left=vec2f(-aspect*trunkDistance*.38,trunkDistance);
  let right=vec2f(aspect*6.2*.45,6.2);
  let skew=vec2f(.89,-.59);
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
  let shadow=mix(vec3f(.145,.271,.162),vec3f(.27,.397,.23),wash);
  let light=mix(vec3f(.42,.619,.228),vec3f(.64,.756,.342),wash);
  let aspect=frame.size.x/frame.size.y;
  let shade=treeShade(p,aspect);
  return mix(shadow,light,.16+.83*sun)*(1.-.40*shade);
}

fn paintMeadow(uv:vec2f,opening:f32)->vec3f {
  let aspect=frame.size.x/frame.size.y;
  let p=vec2f((uv.x-.5)*aspect,horizon-uv.y);
  let fogColor=vec3f(.648,.744,.531);
  if(p.y<0.){
    let drift=(frame.turn-.18)*.075;
    let flat=cameraHeight/max(-p.y,.021);
    let atFlat=vec2f(p.x*flat-drift,flat);
    let z=(cameraHeight-groundHeight(atFlat))/max(-p.y,.021);
    let world=vec2f(p.x*z-drift,z);
    let fog=smoothstep(8.,30.,z);
    var green=fieldColor(world,opening);
    let rocks=vec2f(.45*sin(z*.58)-2.4,z);
    let shale=noise(world*vec2f(2.4,2.9));
    let bank=(1.-smoothstep(.16,1.15,abs(world.x-rocks.x)))*smoothstep(.3,.75,shale);
    green=mix(green,vec3f(.546,.562,.436),bank*.29);
    let stroke=noise(world*vec2f(20.,6.)+vec2f(.8*sin(z*9.),0.));
    green*=.91+.14*stroke;
    return mix(green,fogColor,fog);
  }
  let altitude=clamp(p.y/horizon,0.,1.);
  let sunx=-min(.39*aspect,.71);
  let sun=distance(p,vec2f(sunx,.415));
  var sky=mix(vec3f(.829,.899,.766),vec3f(.325,.645,.806),pow(altitude,.74));
  sky+=vec3f(.19,.16,.092)*exp(-sun*4.8)*(.48+.48*opening);
  let wind=vec2f(sin(frame.t*.012)*.045,0.);
  let clouds=array(
    softCloud(p-wind,vec2f(-.44,.324),vec2f(.34,.101)),
    softCloud(p-wind,vec2f(.24,.341),vec2f(.36,.091)),
    softCloud(p-wind,vec2f(.68,.207),vec2f(.28,.047)),
    softCloud(p-wind,vec2f(-.085,.211),vec2f(.29,.048)),
    softCloud(p-wind,vec2f(-.56,.127),vec2f(.32,.036)));
  for(var i=0u;i<5u;i++){
    let cloud=clouds[i];
    let ivory=mix(vec3f(.692,.791,.826),vec3f(.993,.98,.887),cloud.y);
    sky=mix(sky,ivory,cloud.x*(.72+.18*opening));
  }
  let ridgeFar=.087+ridgeHeight(p.x,.17)+.068*exp(-14.*(p.x-.64)*(p.x-.64));
  let ridgeMiddle=.044+ridgeHeight(p.x,-.42)*.61+.022*hillLine(4.5*p.x+2.7,4.2);
  let ridgeNear=.017+.06*hillLine(4.5*p.x+4.1,.37);
  let veins=noise(vec2f(p.x*39.+p.y*35.,p.y*92.));
  let debris=noise(vec2f(p.x*18.+p.y*34.,p.y*41.));
  let face=.83+.11*veins+.13*smoothstep(.28,.77,debris);
  let far=mix(vec3f(.676,.802,.805),vec3f(.489,.66,.738)*face,smoothstep(.012,.19,p.y));
  let middle=mix(vec3f(.641,.763,.672),vec3f(.412,.579,.562)*face,smoothstep(.0,.11,p.y));
  let near=mix(fogColor,vec3f(.495,.665,.436)*face,smoothstep(.0,.064,p.y));
  sky=mix(sky,far,1.-smoothstep(ridgeFar-.002,ridgeFar+.001,p.y));
  sky=mix(sky,middle,1.-smoothstep(ridgeMiddle-.0017,ridgeMiddle+.001,p.y));
  sky=mix(sky,near,1.-smoothstep(ridgeNear-.0012,ridgeNear+.001,p.y));
  return sky;
}

fn plantRoot(id:u32,rows:u32,columns:u32)->vec2f {
  let cell=vec2f(f32(id%columns),f32(id/columns));
  let jitter=vec2f(hash(cell+vec2f(27.,15.)),hash(cell+vec2f(65.,3.)));
  let grid=(cell+jitter)/vec2f(f32(columns),f32(rows));
  let z=.38+pow(grid.y,1.66)*(farGrass-.38);
  let width=min(frame.size.x/frame.size.y,3.2);
  return vec2f((grid.x-.5)*width*z*1.07,z);
}

@vertex fn blade(@builtin(vertex_index) corner:u32,@builtin(instance_index) id:u32)->BranchVertex {
  let root=plantRoot(id,144u,140u);
  let seed=hash(vec2f(f32(id),17.));
  let h=hash(vec2f(f32(id),6.));
  let level=f32(corner/2u)/3.;
  let side=f32(corner%2u)*2.-1.;
  let opening=smoothstep(.08,.92,frame.progress);
  let gust=sin(frame.t*1.76+root.x*1.55+root.y*1.04)+.35*sin(frame.t*3.2-root.x*1.3+root.y*.52);
  let tuft=noise(root*3.);
  let height=(.036+.234*seed*seed)*(.69+.40*tuft)*smoothstep(.0,1.31,root.y);
  let bend=level*level*height*(.36+.38*gust+.69*(h-.52));
  let width=(.0028+.0096*h)*(1.-level*level)*side*min(1.,root.y*.95);
  let p=vec3f(root.x+bend+width,groundHeight(root)+height*level,root.y+.03*level*seed);
  let sun=sunlight(root,opening);
  let shade=treeShade(root,frame.size.x/frame.size.y);
  let tip=mix(vec3f(.328,.569,.245),vec3f(.769,.86,.493),sun*.84+h*.16)*(1.-.52*shade);
  let base=fieldColor(root,opening)*(.60+.25*seed);
  let color=mix(mix(base,tip,pow(level,1.2))*(.80+.30*h),vec3f(.592,.72,.432),
    .56*smoothstep(7.,farGrass,root.y));
  return BranchVertex(meadowPosition(p),color);
}

@vertex fn wildflower(@builtin(vertex_index) vertex:u32,@builtin(instance_index) id:u32)->BranchVertex {
  let root=plantRoot(id,20u,24u);
  let seed=hash(vec2f(f32(id),31.));
  let pick=hash(vec2f(f32(id),97.));
  let density=noise(root*1.41+vec2f(6.,1.))*.76+seed*.52;
  if(root.y>10.5 || density<.64 || root.y<1.53){
    return BranchVertex(vec4f(2.,2.,0.,1.),vec3f(0.));
  }
  let height=(.083+.157*seed)*(.88+.14*sin(root.y*1.6));
  let radius=(.026+.024*seed)*select(1.,.72,pick>.84);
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
      let color=select(select(vec3f(.964,.961,.838),vec3f(.976,.824,.398),pick>.72),
        vec3f(.58,.65,.872),pick>.91);
      c=color*(.75+.17*local.y+.09*sin(a+.7)+.09*sun);
    }
  }
  c=mix(c,vec3f(.63,.72,.37),smoothstep(5.,11.,root.y)*.55);
  return BranchVertex(meadowPosition(p),c);
}
