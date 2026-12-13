// One curved sheet per instance. The outer whorl unfolds first.
// Local coordinates run from the seam to the tip (v) and across the petal (u).
export const petalVertex = `
layout(location=0) in vec2 grid;
out vec3 position;
out vec2 uv;
flat out float layer, seed;
const float pi=3.14159265;
void main(){
  int i=gl_InstanceID;
  int row=i/3;
  float count=3.;
  layer=float(row);
  seed=fract(float(i+1)*.618034);
  float u=grid.x, v=grid.y;
  uv=grid;
  float breath=sin(t*1.1+seed*6.);
  float a=6.283185*float(i)/count+layer*1.04+seed*.08+.83;
  float f=smoothstep(.02+layer*.135+seed*.095,.55+layer*.17+seed*.09,progress);
  float arc=sin(v*pi);
  float w=pow(max(.0002,arc),.70)*(.85+.26*v);
  float height=row==0?.76:1.08+.05*layer;
  float k=height*v/1.215;
  float body=pow(max(.0001,sin(k*pi)),.68)*(1.14-.54*k);
  float shell=.374-.079*layer;
  float radius=shell*body+.065*(1.-v)+.068*(1.-.16*layer)*v;
  float wrap=u*(row==0?.80:1.48)*pow(max(.0001,arc),.41)*(1.06-.22*v);
  radius+=.072*u*arc+.012*breath*v+.005*sin(u*9.+seed*18.)*w;
  float y=height*(v-.039*u*u*w)+.029*seed*v;
  vec3 bud=vec3(radius*cos(wrap),y,radius*sin(wrap));
  float r=(row==0?.65:row==1?.96:.87)*v;
  float lift=.055+.14*layer+.059*seed+.024*breath;
  float fold=u*u*.095*w;
  float width=row==0?.112:row==1?.245:.253;
  vec3 flower=vec3(r-.049*arc-fold*.18,
      lift*v+(.29+.056*layer)*arc-.27*arc*v-.12*v*v*v+fold,
      u*w*width+.063*arc*breath);
  vec3 p=mix(bud,flower,f);
  // Maintain the arc length as each tip lifts and rolls out.
  p.y+=f*(1.-f)*v*(.65-.1*layer);
  p.y+=w*(.007*sin(11.*u+4.*v+seed*8.)+.009*cos(6.*u-v*6.+t*.55));
  p.x+=.028*(1.-v);
  a+=mix(1.04,.09,f)*v+.031*sin(t*.51+seed)*v+turn;
  position=vec3(p.x*cos(a)-p.z*sin(a),p.y,p.x*sin(a)+p.z*cos(a));
  if(i>=9){
    // Nine fine filaments with rounded amber anthers, facing the viewer.
    layer=3.;
    float spread=smoothstep(.34,.91,progress);
    float theta=float(i)*2.39996+turn;
    float reach=(.153+.143*seed)*v*v*spread;
    float head=sin(pi*smoothstep(.79,1.,v));
    float size=(.006+.026*head)*spread;
    position=vec3(reach*cos(theta)+u*size,
      (.45+.14*seed)*v*spread,reach*sin(theta));
  }
  gl_Position=project(position);
}`;

export const petalFragment = `
in vec3 position;
in vec2 uv;
flat in float layer,seed;
out vec4 color;
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
  if(layer>2.5){
    color=vec4(mix(vec3(1.,.88,.41),vec3(1.,.49,.045),smoothstep(.77,.85,uv.y))+
      vec3(.12,.25,.16)*exp(-9.*uv.x*uv.x),1.);
    return;
  }
  vec3 n=normalize(cross(dFdx(position),dFdy(position)));
  vec3 eye=vec3(0.,sin(view),cos(view));
  float fres=pow(max(0.,1.-abs(dot(n,eye))),2.);
  float sun=dot(n,normalize(vec3(-.72,.51,.45)));
  float u=uv.x, v=uv.y;
  float d=length(position.xz);
  float edge=min((1.-abs(u))*max(.08,sin(v*3.14159)),1.-v);
  float rim=1.-smoothstep(.0,.0045+fwidth(edge)*1.2,edge);
  float vein=u*(.82+.18*sin(2.9*v))+.05*sin(5.*v+u*3.+seed*9.)+.012*sin(9.*v+u*7.);
  float grain=noise(vec2(vein*54.,v*3.+seed*27.));
  float silk=noise(vec2(vein*19.,v*2.+seed*12.));
  float line=pow(.5+.5*cos(vein*136.),10.)*(1.-smoothstep(.01,.055,fwidth(vein)));
  float specks=hash(floor(vec2(u*68.,v*208.)));
  float lit=.5+.5*sun;
  float tip=smoothstep(.5,1.,v);
  float translucence=exp(-edge*8.);
  float glimmer=.5+.5*sin(t*1.7+v*5.+u*2.+seed*26.);
  float light=lit*.6+fres*.48+tip*.24+translucence*.42+silk*.22+grain*.14+line*.11;
  float core=(1.-smoothstep(.02,.57,d))*(1.-v*.6);
  float energy=smoothstep(0.,.75,progress);
  float key=light*light;
  vec3 ink=vec3(.006,.018,.11)+vec3(.017,.13,.43)*key;
  ink+=vec3(.105,.025,.19)*(.4+.6*sin(3.*u+v*4.+t*.61))*light;
  ink*=.49+.56*smoothstep(.03,.78,v);
  float blue=smoothstep(.15,.83,v-.46*u*u+.058*silk);
  vec3 ice=mix(vec3(.75,.85,.96),vec3(.014,.34,.94),blue);
  ice=mix(ice,vec3(.01,.84,1.),smoothstep(.8,1.,v));
  ice*=.37+.40*lit+.25*silk+.12*grain;
  ice+=vec3(.015,.13,.19)*exp(-75.*abs(u));
  ice=mix(ice,vec3(.04,.55,.49),core*core);
  if(layer<.5) ice=vec3(.01,.44,.47)*light;
  vec3 col=mix(ink,ice,energy);
  col+=vec3(.07,.23,.47)*(translucence*.51+fres*.52)*(.48+.52*glimmer);
  col+=vec3(.32,.91,1.)*rim*(.59+.46*glimmer+.16*energy);
  col+=vec3(.5,.91,1.)*(line*.17+pow(grain,7.)*.52)*(.14+energy+.55*tip);
  col+=vec3(.64,.89,1.)*smoothstep(.993,1.,specks)*(.3+glimmer)*v;
  col+=vec3(.36,.8,1.)*pow(max(0.,dot(n,normalize(vec3(-.46,.65,.6)))),34.)*(.25+grain);
  col*=.81+.19*smoothstep(.0,1.5,layer);
  color=vec4(col,1.);
}`;
