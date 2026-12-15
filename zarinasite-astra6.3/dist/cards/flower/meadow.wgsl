const horizon=.407;
const cameraHeight=.66;
const farGrass=16.;

const flowerRoot=vec2f(0.,2.70);

fn meadowWind(p:vec2f)->f32 {
  return sin(frame.t*1.76+p.x*1.55+p.y*1.04)+.35*sin(frame.t*3.2-p.x*1.3+p.y*.52);
}

fn flowerLight(p:vec3f)->f32 {
  let center=vec3f(flowerRoot.x,.80,flowerRoot.y);
  let ray=p-center;
  let intensity=.11+1.5*smoothstep(.15,.94,frame.progress);
  return intensity*exp(-1.32*dot(ray,ray));
}

fn rootShadow(p:vec2f)->f32 {
  let root=(p-flowerRoot)*vec2f(5.2,3.8);
  let softShadow=(p-flowerRoot-vec2f(-.22,-.11))*vec2f(2.6,4.7);
  return 1.-.56*exp(-dot(root,root))-.19*exp(-dot(softShadow,softShadow));
}

fn groundHeight(p:vec2f)->f32 {
  let edge=pondEdge(p);
  let basin=mix(pondLevel,0.,smoothstep(0.,.20,edge));
  let floor=mix(pondLevel,-.28,smoothstep(0.,.65,-edge));
  let far=smoothstep(11.,25.,p.y);
  let hills=.26*sin(p.x*.66+p.y*.37)+.15*sin(p.y*.78-p.x*.4);
  return select(basin,floor,edge<0.)+far*hills;
}

fn meadowPosition(p:vec3f)->vec4f {
  let aspect=frame.size.x/frame.size.y;
  let drift=frame.cameraTurn;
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
  let skew=vec2f(-.89,-.59);
  let stretch=vec2f(.8,1.52);
  let a=(p-left-skew)*stretch;
  let b=(p-right-skew)*stretch;
  return max(exp(-dot(a,a)),exp(-dot(b,b)));
}

fn moonlight(p:vec2f)->f32 {
  let bank=noise(vec2f(p.x*.22+p.y*.08,p.y*.19)+vec2f(frame.t*.013,0.));
  let broad=.58+.25*sin(p.x*.61-p.y*.52+1.6)+.28*bank;
  return smoothstep(.19,1.08,broad);
}

fn fieldColor(p:vec2f)->vec3f {
  let light=moonlight(p);
  let wash=.48*noise(p*1.17)+.29*noise(p*3.86)+.23*noise(p*12.7);
  let shadow=mix(vec3f(.013,.039,.037),vec3f(.042,.083,.061),wash);
  let lit=mix(vec3f(.041,.114,.10),vec3f(.108,.177,.131),wash);
  let shade=treeShade(p,frame.size.x/frame.size.y);
  let lamp=flowerLight(vec3f(p.x,groundHeight(p),p.y));
  let soil=mix(shadow,lit,.16+.83*light)*(1.-.38*shade)+vec3f(.026,.109,.137)*lamp;
  return soil*rootShadow(p);
}

fn stars(p:vec2f)->f32 {
  let grid=p*76.;
  let cell=floor(grid);
  let jitter=.22+.56*vec2f(hash(cell+21.41),hash(cell+39.71));
  let dist=length(fract(grid)-jitter);
  let seed=hash(cell+124.26);
  let shimmer=.75+.25*sin(frame.t*.84+seed*100.);
  return shimmer*smoothstep(.86,1.,seed)*(1.-smoothstep(.025,.092+.08*seed,dist));
}

fn paintMeadow(uv:vec2f)->vec3f {
  let aspect=frame.size.x/frame.size.y;
  let p=vec2f((uv.x-.5)*aspect,horizon-uv.y);
  if(p.y>=0.){
    return paintSky(p);
  }
  let angle=max(-p.y,.021);
  let flat=cameraHeight/angle;
  let atFlat=vec2f(p.x*flat-frame.cameraTurn,flat);
  let z=(cameraHeight-groundHeight(atFlat))/angle;
  let world=vec2f(p.x*z-frame.cameraTurn,z);
  let fog=smoothstep(8.,30.,z);
  var green=fieldColor(world);
  let rockBank=(1.-smoothstep(.16,1.15,abs(world.x-.45*sin(z*.58)+2.4)))*
    smoothstep(.30,.75,noise(world*2.7));
  green=mix(green,vec3f(.134,.152,.162),rockBank*.27);
  let stroke=noise(world*vec2f(20.,6.)+vec2f(.8*sin(z*9.),0.));
  let clearLength=length((world-vec2f(.14,3.8))*vec2f(.84,.46));
  let soil=.38*(1.-smoothstep(.64,1.74,clearLength))*(.62+.38*stroke);
  green=mix(green,vec3f(.073,.104,.080),soil)*(.91+.14*stroke);
  let pondDepth=(cameraHeight-pondLevel)/angle;
  let waterPoint=vec2f(p.x*pondDepth-frame.cameraTurn,pondDepth);
  let waterEdge=pondEdge(waterPoint);
  let damp=1.-smoothstep(.016,.145,abs(waterEdge));
  green=mix(green,vec3f(.068,.095,.092)*(.67+.34*stroke),damp*.67);
  if(waterEdge<.025){
    let shore=1.-smoothstep(-.014,.016,waterEdge);
    green=mix(green,pondSurface(waterPoint,waterEdge),shore);
  }
  return mix(green,vec3f(.105,.205,.211),fog);
}

fn moonPosition()->vec2f {
  let aspect=frame.size.x/frame.size.y;
  return vec2f(min(.226*aspect,.57),.236);
}

fn paintSky(p:vec2f)->vec3f {
  let fogColor=vec3f(.105,.205,.211);
  let aspect=frame.size.x/frame.size.y;
  let altitude=clamp(p.y/horizon,0.,1.);
  let lunar=p-moonPosition();
  let moonDistance=length(lunar);
  var sky=mix(vec3f(.209,.357,.409),vec3f(.015,.028,.084),pow(altitude,.65));
  sky+=vec3f(.10,.19,.32)*exp(-moonDistance*10.);
  sky+=vec3f(.16,.27,.39)*exp(-moonDistance*26.);
  sky+=vec3f(.61,.76,1.)*stars(p)*smoothstep(.05,.24,p.y)*(1.-exp(-moonDistance*16.));
  let radius=clamp(aspect*.049,.024,.036);
  let moon=1.-smoothstep(radius-.0014,radius+.0016,moonDistance);
  let mare=.62*noise(lunar*109.)+.38*noise(lunar*277.);
  sky=mix(sky,mix(vec3f(.685,.779,.861),vec3f(.99,.976,.886),smoothstep(.21,.75,mare)),moon);
  let wind=vec2f(sin(frame.t*.012)*.045,0.);
  let clouds=array(
    softCloud(p-wind,vec2f(-.47,.29),vec2f(.37,.073)),
    softCloud(p-wind,vec2f(.26,.253),vec2f(.42,.058)),
    softCloud(p-wind,vec2f(.69,.136),vec2f(.29,.042)),
    softCloud(p-wind,vec2f(-.08,.136),vec2f(.32,.048)));
  for(var i=0u;i<4u;i++){
    let cloud=clouds[i];
    let edge=cloud.y*exp(-moonDistance*5.2);
    let silver=mix(vec3f(.063,.107,.194),vec3f(.37,.51,.64),edge);
    sky=mix(sky,silver,cloud.x*.68);
  }
  let ridgeFar=.087+ridgeHeight(p.x,.17)+.068*exp(-14.*(p.x-.64)*(p.x-.64));
  let ridgeMiddle=.044+ridgeHeight(p.x,-.42)*.61+.022*hillLine(4.5*p.x+2.7,4.2);
  let ridgeNear=.017+.06*hillLine(4.5*p.x+4.1,.37);
  let veins=noise(vec2f(p.x*39.+p.y*35.,p.y*92.));
  let debris=noise(vec2f(p.x*18.+p.y*34.,p.y*41.));
  let face=.83+.11*veins+.13*smoothstep(.28,.77,debris);
  let far=mix(vec3f(.174,.278,.358),vec3f(.106,.182,.284)*face,smoothstep(.012,.19,p.y));
  let middle=mix(vec3f(.134,.237,.281),vec3f(.068,.135,.211)*face,smoothstep(.0,.11,p.y));
  let near=mix(fogColor,vec3f(.061,.154,.193)*face,smoothstep(.0,.064,p.y));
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
  let gust=meadowWind(root);
  let tuft=noise(root*3.);
  let edge=pondEdge(root);
  if(edge<.027){
    return BranchVertex(vec4f(2.,2.,0.,1.),vec3f(0.));
  }
  let meadow=length((root-vec2f(.35,3.6))*vec2f(.89,.46));
  let closeCrop=mix(.37,1.,smoothstep(.74,1.77,meadow));
  let shortBank=mix(.38,1.,smoothstep(.04,.40,edge));
  let height=(.037+.225*seed*seed)*(.69+.40*tuft)*smoothstep(.0,1.11,root.y)*closeCrop*shortBank;
  let bend=level*level*height*(.36+.38*gust+.69*(h-.52));
  let width=(.0028+.0096*h)*(1.-level*level)*side*min(1.,root.y*.95);
  let p=vec3f(root.x+bend+width,groundHeight(root)+height*level,root.y+.03*level*seed);
  let light=moonlight(root);
  let shade=treeShade(root,frame.size.x/frame.size.y);
  let beam=flowerLight(p);
  let tip=(mix(vec3f(.061,.148,.137),vec3f(.187,.302,.252),light*.84+h*.16)*(1.-.51*shade)
    +vec3f(.042,.208,.31)*beam)*rootShadow(root);
  let base=fieldColor(root)*(.60+.25*seed);
  let plant=mix(base,tip,pow(level,1.2))*(.80+.30*h);
  let color=mix(plant,vec3f(.112,.214,.214),
    .56*smoothstep(7.,farGrass,root.y));
  return BranchVertex(meadowPosition(p),color);
}

@vertex fn wildflower(@builtin(vertex_index) vertex:u32,@builtin(instance_index) id:u32)->BranchVertex {
  let root=plantRoot(id,20u,24u);
  let seed=hash(vec2f(f32(id),31.));
  let pick=hash(vec2f(f32(id),97.));
  let density=noise(root*1.41+vec2f(6.,1.))*.76+seed*.52;
  if(root.y>10.5 || density<.64 || root.y<1.53 || pondEdge(root)<.054){
    return BranchVertex(vec4f(2.,2.,0.,1.),vec3f(0.));
  }
  let height=(.083+.157*seed)*(.88+.14*sin(root.y*1.6));
  let radius=(.026+.024*seed)*select(1.,.72,pick>.84);
  let ground=groundHeight(root);
  let gust=meadowWind(root)*height*.22;
  let head=vec3f(root.x+gust,ground+height,root.y);
  let sun=moonlight(root);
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
  c*=vec3f(.32,.48,.60)*(.77+.23*sun);
  c+=vec3f(.027,.149,.21)*flowerLight(p);
  c=mix(c,vec3f(.118,.214,.215),smoothstep(5.,11.,root.y)*.55);
  return BranchVertex(meadowPosition(p),c);
}
