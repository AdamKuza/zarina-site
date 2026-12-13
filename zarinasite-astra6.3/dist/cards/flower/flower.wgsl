@group(0) @binding(5) var woods:texture_2d<f32>;
@group(0) @binding(10) var reflection:texture_2d<f32>;
struct Frame { t:f32, progress:f32, turn:f32, view:f32, unit:f32, center:f32, size:vec2f, impulse:f32 }
@group(0) @binding(0) var<uniform> frame:Frame;
@group(0) @binding(1) var petals:texture_2d<f32>;
@group(0) @binding(2) var linearSampler:sampler;
@group(0) @binding(3) var grainMap:texture_2d<f32>;
@group(0) @binding(4) var repeatSampler:sampler;

fn hash(p:vec2f)->f32 {
  var h=fract(p.xyx*.1031);
  h+=vec3f(dot(h,h.yzx+33.33));
  return fract((h.x+h.y)*h.z);
}
fn project(p:vec3f)->vec2f {
  let z=p.z*cos(frame.view)+p.y*sin(frame.view);
  return (vec2f(p.x,p.y*cos(frame.view)-p.z*sin(frame.view))/(1.-z*.094)-vec2f(0.,.18))/1.12;
}
struct Petal {
  @builtin(position) clip:vec4f,
  @location(0) point:vec3f,
  @location(1) uv:vec2f,
  @location(2) layer:f32,
  @location(3) seed:f32
}
// Plant coordinates stay upright while the flower nods toward the viewer.
const waterLevel=-.83;
fn stalk(v:f32)->vec3f {
  let bend=.093*sin(v*5.7)+.031*sin(frame.t*1.14)*v+.022*sin(2.42*frame.t+.9*frame.turn)*(1.-v);
  return vec3f(bend,-.85+1.12*v,-.065+.065*v);
}
fn branch(v:f32)->vec3f {
  return stalk(.54)+vec3f(.607*v,.225*v+.092*sin(v*3.14159)+.021*v*sin(frame.t*1.3),-.12*v);
}
fn plant(i:i32,u:f32,v:f32,seed:f32)->vec3f {
  let pi=3.14159265;
  let arc=max(.00001,sin(pi*v));
  let theta=u*pi;
  let wave=sin(frame.t*1.38+seed*6.);
  if(i==15 || i==16){
    let axis=select(stalk(v),branch(v),i==16);
    let radius=select(.029-.009*v,.016-.006*v,i==16);
    let tangent=normalize(branch(min(1.,v+.01))-branch(max(0.,v-.01)));
    let across=select(vec3f(1.,0.,0.),normalize(vec3f(-tangent.y,tangent.x,0.)),i==16);
    return axis+radius*(across*cos(theta)+vec3f(0.,0.,sin(theta)));
  }
  if(i==17){
    let r=.096*pow(arc,.69)*(1.23-.51*v)*(1.+.037*cos(theta*6.));
    let axis=normalize(vec3f(.72,.64+.12*wave,0.));
    return branch(1.)+axis*.226*v+r*vec3f(-axis.y*cos(theta),axis.x*cos(theta),sin(theta));
  }
  let calyx=i>=34;
  let lower=i>=26 && !calyx;
  let base=select(select(stalk(.53),stalk(.065),lower),stalk(.987),calyx);
  let angle=f32(i)*2.39996+.32*frame.turn+.064*wave;
  let along=vec3f(cos(angle),0.,sin(angle));
  let across=vec3f(-along.z,0.,along.x);
  let span=select(.39+.28*seed,.245,calyx);
  let width=select(.062+.035*seed,.049,calyx)*pow(arc,.84);
  var rise=(.26*seed+.034*wave)*v+.126*arc-.08*v*v;
  if(lower){
    rise=(.115*seed+.053*wave)*v+.146*arc-.108*v*v;
  }
  if(calyx){rise=.115*arc-.02*v-.19*smoothstep(.04,.53,frame.progress)*v;}
  let fold=(u*u*.038+.008*cos(u*6.))*arc;
  return base+along*span*v+across*(width*u+.035*arc*wave)+vec3f(0.,rise+fold,0.);
}
@vertex fn shape(@location(0) grid:vec2f,@builtin(instance_index) index:u32)->Petal {
  let pi=3.14159265;
  var position:vec3f;
  var layer:f32;
  var seed:f32;
  var uv:vec2f;

  let mirrored=index>=40u;
  let i=i32(index%40u);
  // Each blade stays inside its own sixty-degree sector throughout the motion.
  var row=i%2;
  layer=f32(row)+1.;
  seed=fract(f32(i+1)*.618034);
  var u=grid.x;
  var v=grid.y;
  uv=grid;
  if(i>=15){
    let pos=plant(i,u,v,seed);
    let nearWater=1.-smoothstep(-.73,-.19,pos.y);
    let slope=select(-.207,.207,mirrored);
    let projY=(pos.y+slope*(pos.z+.065)-waterLevel*.094*pos.z)/(1.-pos.z*.094);
    let xy=(vec2f(pos.x/(1.-pos.z*.094),mix(pos.y/(1.-pos.z*.094),projY,nearWater))-vec2f(0.,.18))/1.12;
    let material=select(select(4.,5.,i==17),6.,i>=18);
    return Petal(vec4f(xy.x,-xy.y,.5-.25*pos.z,1.),pos,uv,material,seed);
  }
  var breath=sin(frame.t*1.1+seed*6.);
  var a=1.04719755*f32(i)+1.85+frame.turn;
  // Tips peel away first. Alternate petals follow as the base relaxes.
  let delay=.115*f32(row)+.084*seed+.14*(1.-v);
  let phase=clamp((frame.progress-delay)/.66,0.,1.);
  let f=phase*phase*(3.-2.*phase);
  let roll=sin(pi*f);
  let rest=1.-smoothstep(.04,.77,frame.progress);
  var arc=max(.00001,sin(v*pi));
  var w=pow(arc,.72)*(.83+.29*v);
  let y=(1.015+.138*f32(row)+.044*seed)*v-.065*u*u*arc;
  let ridge=.033*cos(2.9*u)+.022*u+.011*breath;
  let radius=(.39-.06*f32(row)+ridge)*pow(arc,.74)*(1.25-.68*v)
      +.043+.078*pow(v,5.)*(1.-.85*f32(row));
  var wrap=u*.511*(1.-.95*pow(v,6.));
  var bud=vec3f(radius*cos(wrap),y,radius*sin(wrap));
  var r=(1.05-.096*layer+.023*seed)*v+.043*(1.-v);
  var lift=.055+.14*layer+.048*seed+.024*breath;
  var fold=u*u*.098*w;
  var width=min(.26*w,.559*r);
  var flower=vec3f(r,lift*v+(.29+.056*layer)*arc-.27*arc*v-.12*v*v*v+fold,u*width);
  var p=mix(bud,flower,f);
  p.y+=roll*v*(.215+.08*cos(v*pi));
  p.x+=.145*roll*v*v;
  p.y+=.045*sin(phase*3.*pi)*f*v*v;
  // Rotate every horizontal slice together, preserving angular clearance.
  a+=rest*(1.36*p.y-.62+.055*sin(frame.t*1.3));
  p.y+=w*(.007*sin(11.*u+4.*v+seed*8.)+.009*cos(6.*u-v*6.+frame.t*.55));
  position=vec3f(p.x*cos(a)-p.z*sin(a),p.y,p.x*sin(a)+p.z*cos(a));
  if(i>=6){
    // Nine fine filaments with rounded amber anthers, facing the viewer.
    layer=3.;
    var spread=smoothstep(.49,.94,frame.progress);
    var theta=f32(i)*2.39996+frame.turn;
    var reach=(.153+.143*seed)*v*v*spread;
    var head=sin(pi*smoothstep(.79,1.,v));
    var thickness=(.006+.026*head)*spread;
    position=vec3f(reach*cos(theta)+u*thickness,
      (.45+.14*seed)*v*spread,reach*sin(theta));
  }
  var pos=stalk(1.)+.736*vec3f(position.x,position.y*cos(frame.view)-position.z*sin(frame.view),
    position.z*cos(frame.view)+position.y*sin(frame.view));
  if(mirrored){pos.y+=.21*pos.z;}
  let z=pos.z;
  let xy=(pos.xy/(1.-z*.094)-vec2f(0.,.18))/1.12;
  return Petal(vec4f(xy.x,-xy.y,.5-.25*z,1.),position,uv,layer,seed);

}
fn noise(p:vec2f)->f32 {
  let i=floor(p);
  var f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2f(1,0)),f.x),mix(hash(i+vec2f(0,1)),hash(i+1.),f.x),f.y);
}
@fragment fn silkMaterial(data:Petal)->@location(0) vec4f {
  let position=data.point;
  let uv=data.uv;
  let seed=data.seed;
  let layer=data.layer;

  var n=normalize(cross(dpdx(position),dpdy(position)));
  var eye=vec3f(0.,sin(frame.view),cos(frame.view));
  var fres=pow(max(0.,1.-abs(dot(n,eye))),2.);
  var sun=dot(n,normalize(vec3f(-.72,.51,.45)));
  var u=uv.x; var v=uv.y;
  var d=length(position.xz);
  var edge=min((1.-abs(u))*max(.08,sin(v*3.14159)),1.-v);
  var rim=1.-smoothstep(.0,.0045+fwidth(edge)*1.2,edge);
  var vein=u*(.82+.18*sin(2.9*v))+.05*sin(5.*v+u*3.+seed*9.)+.012*sin(9.*v+u*7.);
  var grain=noise(vec2f(vein*54.,v*3.+seed*27.));
  var silk=noise(vec2f(vein*19.,v*2.+seed*12.));
  var line=pow(.5+.5*cos(vein*136.),10.)*(1.-smoothstep(.01,.055,fwidth(vein)));
  var specks=hash(floor(vec2f(u*68.,v*208.)));
  var lit=.5+.5*sun;
  var tip=smoothstep(.5,1.,v);
  var translucence=exp(-edge*8.);
  var glimmer=.5+.5*sin(frame.t*1.7+v*5.+u*2.+seed*26.);
  var light=lit*.6+fres*.48+tip*.24+translucence*.42+silk*.22+grain*.14+line*.11;
  var core=(1.-smoothstep(.02,.57,d))*(1.-v*.6);
  var energy=smoothstep(0.,.75,frame.progress);
  var key=light*light;
  var ink=vec3f(.006,.018,.11)+vec3f(.017,.13,.43)*key;
  ink+=vec3f(.105,.025,.19)*(.4+.6*sin(3.*u+v*4.+frame.t*.61))*light;
  ink*=.49+.56*smoothstep(.03,.78,v);
  let seam=exp(-edge*16.);
  ink+=vec3f(.04,.32,.61)*(seam+.48*tip)*(.46+.54*glimmer);
  ink+=vec3f(.009,.058,.17)*(.5+.5*cos(u*6.+v*3.))*sin(v*3.14159);
  var blue=smoothstep(.15,.83,v-.46*u*u+.058*silk);
  var ice=mix(vec3f(.75,.85,.96),vec3f(.014,.34,.94),blue);
  ice=mix(ice,vec3f(.01,.84,1.),smoothstep(.8,1.,v));
  ice*=.37+.40*lit+.25*silk+.12*grain;
  ice+=vec3f(.015,.13,.19)*exp(-75.*abs(u));
  ice=mix(ice,vec3f(.04,.55,.49),core*core);

  var col=mix(ink,ice,energy);
  col+=vec3f(.07,.23,.47)*(translucence*.51+fres*.52)*(.48+.52*glimmer);
  col+=vec3f(.32,.91,1.)*rim*(.59+.46*glimmer+.16*energy);
  col+=vec3f(.5,.91,1.)*(line*.17+pow(grain,7.)*.52)*(.14+energy+.55*tip);
  col+=vec3f(.64,.89,1.)*smoothstep(.993,1.,specks)*(.3+glimmer)*v;
  col+=vec3f(.36,.8,1.)*pow(max(0.,dot(n,normalize(vec3f(-.46,.65,.6)))),34.)*(.25+grain);
  col*=.81+.19*smoothstep(.0,1.5,layer);
  var sweep=exp(-85.*pow(abs(v-2.1*frame.progress+.62),2.));
  col+=vec3f(.14,.28,.36)*sweep*(.35+silk);
  if(layer>3.5){
    if(position.y<waterLevel){discard;}
    let veinGlow=exp(-48.*abs(u));
    let sheen=.32+.56*abs(dot(n,normalize(vec3f(-.51,.74,.39))));
    let leaf=mix(vec3f(.012,.205,.185),vec3f(.29,.72,.28),.25+.68*v);
    let veins=pow(.5+.5*cos(84.*v-11.*abs(u)),10.);
    var green=leaf*sheen*(.84+.21*energy+.23*silk+.12*veins);
    green+=vec3f(.25,.73,.68)*(.58*rim+.38*veinGlow+.23*fres);
    green+=vec3f(.03,.24,.37)*energy*max(0.,position.y+.54);
    if(layer<4.5){green=vec3f(.21,.59,.28)*(.36+sheen)+vec3f(.06,.25,.24)*fres;}
    if(abs(layer-5.)<.5){
      let cover=smoothstep(.18,.26,v-.12*cos(u*18.85));
      green=mix(green,mix(vec3f(.30,.72,.91),vec3f(.95,1.,1.),.2+.65*energy+.15*silk)+vec3f(.05,.29,.45)*pow(.5+.5*cos(u*18.85),9.),cover);
    }
    return vec4f(green,1.);
  }
  if(layer>2.5){
    return vec4f(mix(vec3f(1.,.88,.41),vec3f(1.,.49,.045),smoothstep(.77,.85,uv.y))+
      vec3f(.12,.25,.16)*exp(-9.*uv.x*uv.x),1.);

  }
  return vec4f(col,1.);

}
@vertex fn screen(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  return vec4f(select(-1.,3.,i==1u),select(-1.,3.,i==2u),0.,1.);
}
fn fb(p:vec2f)->f32{return textureSampleLevel(grainMap,repeatSampler,p/256.,0.).r;}
fn glow(p:vec2f,m:f32)->vec3f {

  var s=vec2f(.65,0.)*exp2(m)/f32(textureDimensions(petals,0).x);
  return .25*(textureSampleLevel(petals,linearSampler,p+s,m).rgb+textureSampleLevel(petals,linearSampler,p-s,m).rgb+
       textureSampleLevel(petals,linearSampler,p+s.yx,m).rgb+textureSampleLevel(petals,linearSampler,p-s.yx,m).rgb);
}

@fragment fn lake(@builtin(position) pixel:vec4f)->@location(0) vec4f {
  let coord=vec2f(pixel.x,frame.size.y-pixel.y);

  var q=(coord-frame.size*.5)/frame.unit;
  var p=q-vec2f(0.,frame.center);
  var away=length(p-vec2f(0.,.42));
  var dawn=smoothstep(.03,.85,frame.progress);
  var flash=.57*exp(-48.*(frame.progress-.71)*(frame.progress-.71));
  var wave=.5+.5*sin(frame.t*.71);
  var bright=.11+.06*wave+dawn*.76+flash*.38;
  // The tree pass draws real and mirrored geometry into a depth-tested target.
  let aspect=frame.size.x/frame.size.y;
  let screenUV=pixel.xy/frame.size;
  let horizon=.49;
  let distanceY=screenUV.y-horizon;
  let distanceWater=max(0.,distanceY);
  let lakeUV=vec2f((screenUV.x-.5)*aspect,distanceY);
  let moonX=min(.29*aspect,.52);
  let moonRadius=clamp(.065*aspect,.029,.046);
  let m=log2(f32(textureDimensions(petals,0).x)/512.);
  let depth=frame.center+waterLevel-q.y;
  let z=(depth-.207*.065)/max(.01,.207+.094*depth);
  let contactXZ=vec2f(q.x*(1.-.094*z),z);
  let waterUV=contactXZ*.25+.5;
  var gradient=vec2f(0.);
  if(distanceY>0. && all(abs(contactXZ)<vec2f(2.))){
    gradient=textureSampleLevel(surface,linearSampler,waterUV,0.).ba;
  }
  let offset=.009*tanh(gradient*vec2f(385.,740.));
  let mirror=vec2f(lakeUV.x,abs(distanceY))+offset;
  let altitude=mirror.y;
  let clouds=fb(mirror*vec2f(3.,21.)+vec2f(frame.t*.009,0.))*.65+fb(mirror*vec2f(7.,47.))*.35;
  let haze=exp(-altitude*6.);
  var c=vec3f(.002,.012,.074)+vec3f(.20,.44,.67)*haze+
        vec3f(.042,.059,.145)*clouds*(1.-smoothstep(.05,.52,altitude));
  let ridge=.091+.036*sin(mirror.x*10.)+.047*fb(vec2f(mirror.x*17.,3.));
  c=mix(c,vec3f(.067,.153,.29)+.15*haze,1.-smoothstep(ridge-.012,ridge+.013,altitude));
  c*=.81+.22*dawn;
  let lunar=mirror-vec2f(moonX,.321);
  let d=length(lunar);
  let halo=exp(-d*10.);
  let moon=1.-smoothstep(moonRadius-.009,moonRadius+.009,d);
  c+=vec3f(.18,.4,.68)*halo+vec3f(.19,.28,.36)*exp(-d*26.);
  c+=vec3f(.52,.56,.54)*moon*(.88+.12*fb(lunar*74.));
  let treeUV=screenUV+offset/vec2f(aspect,1.);
  let blur=vec2f(1./aspect,1.)*mix(.0019,.00084,smoothstep(.22,.47,abs(screenUV.x-.5)));
  let canopy=(textureSampleLevel(woods,linearSampler,treeUV,0.)*2.+
    textureSampleLevel(woods,linearSampler,treeUV+blur,0.)+
    textureSampleLevel(woods,linearSampler,treeUV-blur,0.)+
    textureSampleLevel(woods,linearSampler,treeUV+vec2f(blur.x,-blur.y),0.)+
    textureSampleLevel(woods,linearSampler,treeUV+vec2f(-blur.x,blur.y),0.))/6.;
  c=c*(1.-canopy.a)+canopy.rgb*(.94+.23*dawn);
  let mist=fb(vec2f(mirror.x*4.+frame.t*.026,mirror.y*29.));
  c+=vec3f(.093,.215,.37)*exp(-abs(distanceY)*52.)*(.25+mist);
  if(distanceY>0.){
    c*=vec3f(.75,.82,.91)*(1.-.19*smoothstep(.16,.54,distanceWater));
    let r=length(contactXZ);
    c+=vec3f(.04,.25,.49)*(.42+bright)*exp(-1.85*r);
    c+=vec3f(.26,.64,.95)*(1.-exp(-length(gradient)*462.))*(.56+.44*bright);
    if(depth>-.14){
      let reflected=vec2f(q.x,depth+waterLevel-.18)+offset*frame.size.y/frame.unit;
      let reflectedUV=reflected/2.24+.5;
      if(all(abs(reflected)<vec2f(1.12))){
        let image=textureSampleLevel(reflection,linearSampler,reflectedUV,0.);
        c=mix(c,image.rgb*vec3f(.73,.85,.98),.88*image.a);
      }
    }
  }
  c*=1.-.42*smoothstep(.33,.73,length(screenUV-.5));
  c+=vec3f(.035,.18,.38)*(.47+bright)*exp(-3.3*away*away);
  var uv=(p-vec2f(0.,.18))/2.24+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))<.5){
    var flower=textureSampleLevel(petals,linearSampler,uv,0.);
    c=mix(c,flower.rgb,flower.a);
    var shine=glow(uv,3.+m)*.28+glow(uv,5.+m)*.45;
    c+=shine*(.34+.37*bright)*smoothstep(0.,.16,.5-max(abs(uv.x-.5),abs(uv.y-.5)))*
       (1.-.69*flower.a);
  }
  var heart=length(p-stalk(1.).xy+vec2f(0.,.105));
  c+=vec3f(.9,.95,1.)*.21*exp(-7.*heart)*(dawn+.52*flash);
  c+=vec3f(.21,.6,1.)*flash*exp(-2.5*heart);
  c+=vec3f(.23,.61,.86)*exp(-length(p-vec2f(0.,1.15))*10.)*(1.-dawn)*(.28+wave*.36);
  return vec4f(c+vec3f((hash(coord)-.5)*.006),1.);

}
struct Mote { @builtin(position) clip:vec4f, @location(0) tint:vec4f, @location(1) kind:f32, @location(2) local:vec2f }
@vertex fn dust(@builtin(instance_index) id:u32,@builtin(vertex_index) corner:u32)->Mote {
  var kind=0.;

  var i=f32(id);
  var x=hash(vec2f(i,41.)); var y=hash(vec2f(i,13.)); var z=hash(vec2f(i,26.));
  var dawn=smoothstep(.05,.9,frame.progress);
  var pulse=.5+.5*sin(frame.t*(.7+z*1.8)+x*39.);
  var p:vec2f;
  var radius:f32; var opacity:f32;
  kind=0.;
  var blue=vec3f(.45,.82,1.);
  if(i<390.){
    p=(vec2f(x,fract(y+frame.t*(.004+.014*z)))-.5)*frame.size/frame.unit;
    p.x+=.056*sin(frame.t*.39+y*33.);
    radius=.006+.019*z*z*z;
    opacity=(.15+.85*pulse*pulse)*(.42+.33*z)*smoothstep(-.4,.62,p.y);
    opacity*=mix(.12,1.,smoothstep(.31+.45*dawn,.57+.48*dawn,length(p-vec2f(0.,frame.center+.42))));
    if((i%21.)==0.){kind=1.; radius*=2.6;}
    if((i%9.)==1.){kind=2.; radius*=4.5; opacity*=.125+.08*dawn;}
  }else if(i<590.){
    var age=fract(frame.t*(.064+.073*x)+y);
    var a=z*6.283+age*2.85;
    var r=.2+age*(1.4*x+.28);
    p=vec2f(r*cos(a),frame.center+.03+age*1.57+.26*r*sin(a));
    radius=.01+.022*z;
    opacity=sin(age*3.14159)*(.25+.75*pulse)*(.12+dawn);
    if((i%6.)==1.){kind=1.;radius*=1.8;}
    if(x>.8){blue=mix(blue,vec3f(1.,.75,.41),dawn);}
  }else if(i<755.){
    var life=clamp((frame.progress-.38-.19*x)*2.45,0.,1.);
    var a=y*6.283+life*.84;
    p=vec2f(cos(a),sin(a)*.67)*life*(.61+z*1.28);
    p.y+=frame.center+.46+.54*life;
    radius=.018+x*.022;
    opacity=.78*sin(life*3.14159);
    kind=1.;
  }
  if(i>=755.){
    var a=i*2.39996+frame.turn+.04*sin(frame.t*1.6+i);
    var r=.065+.135*x;
    var stamen=vec3f(r*cos(a),.28+.07*z+.018*sin(2.*frame.t+i),r*sin(a));
    p=(project(stamen)*1.12+vec2f(0.,.18))*.736+stalk(1.).xy+vec2f(0.,frame.center);
    blue=vec3f(1.,.79,.41);
    radius=.012+.027*z;
    opacity=(.08+.21*pulse)*smoothstep(.72,.97,frame.progress);
    kind=1.;
  }
  opacity*=smoothstep(-1.26,-.4,p.y)*.86+.14;

  let local=vec2f(f32(corner%2u),f32(corner/2u))*2.-1.;
  let xy=2.*(frame.unit*p+local*max(1.,radius*frame.unit))/frame.size;
  return Mote(vec4f(xy,0.,1.),vec4f(blue,opacity),kind,local);
}
@fragment fn sparkle(mote:Mote)->@location(0) vec4f {
  let p=abs(mote.local);
  let d=length(p);
  var light=.34*exp(-d*4.)+.91*exp(-d*d*50.);
  if(mote.kind==1.){light+=max(0.,1.-d)*exp(-p.x*p.y*52.);}
  if(mote.kind==2.){light=1.-smoothstep(.38,1.,d);}
  return vec4f(mote.tint.rgb*light*mote.tint.a,1.);
}

@fragment fn reduceLevel(@builtin(position) pixel:vec4f)->@location(0) vec4f {
  let uv=pixel.xy*2./vec2f(textureDimensions(petals));
  return textureSampleLevel(petals,linearSampler,uv,0.);
}
