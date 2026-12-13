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
  int row=i/8;
  float count=8.;
  layer=float(row);
  seed=fract(float(i+1)*.618034);
  float u=grid.x, v=grid.y;
  uv=grid;
  float breath=sin(t*1.1+seed*6.);
  float a=6.283185*float(i)/count+layer*2.74+seed*.09+.18;
  float f=smoothstep(.04+layer*.085+seed*.06,.56+layer*.082+seed*.035,progress);
  float arc=sin(v*pi);
  float w=pow(max(.0002,arc),.70)*(.85+.26*v);
  float height=row==0?.81:1.04+.026*layer;
  float k=height*v/1.215;
  float body=pow(max(.0001,sin(k*pi)),.68)*(1.14-.54*k);
  float shell=.425-.051*layer;
  float radius=shell*body+.065*(1.-v)+.068*(1.-.16*layer)*v;
  float wrap=u*(row==0?.51:.63)*pow(max(.0001,arc),.41)*(1.06-.22*v);
  radius+=.042*u*arc+.012*breath*v+.005*sin(u*9.+seed*18.)*w;
  float y=height*(v-.039*u*u*w)+.029*seed*v;
  vec3 bud=vec3(radius*cos(wrap),y,radius*sin(wrap));
  float slope=layer;
  float r=(.96-.107*slope+.045*seed)*v;
  float lift=.055+.065*slope+.06*seed+.018*breath;
  float fold=u*u*.101*w;
  vec3 flower=vec3(r-.009*slope*arc-fold*.24,
      lift*v+(.067+.018*slope)*arc-.158*arc*v + fold,
      u*w*(.215-.018*slope)+.028*arc*breath);
  vec3 p=mix(bud,flower,f);
  // Maintain the arc length as each tip lifts and rolls out.
  p.y+=f*(1.-f)*v*(.65-.1*layer);
  p.y+=w*(.007*sin(11.*u+4.*v+seed*8.)+.009*cos(6.*u-v*6.+t*.55));
  p.x+=.028*(1.-v);
  a+=mix(1.04,.09,f)*v+.031*sin(t*.51+seed)*v+turn;
  position=vec3(p.x*cos(a)-p.z*sin(a),p.y,p.x*sin(a)+p.z*cos(a));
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
  vec3 ice=mix(vec3(.012,.036,.36),vec3(.035,.69,1.),smoothstep(.42,1.51,light));
  ice+=vec3(.29,.25,.12)*pow(max(light-.35,0.),2.);
  ice+=vec3(.09,.19,.41)*core+vec3(.05,.13,.21)*(grain-.45);
  ice*=.46+.54*lit;
  vec3 col=mix(ink,ice,energy);
  col+=vec3(.07,.23,.47)*(translucence*.51+fres*.52)*(.48+.52*glimmer);
  col+=vec3(.32,.91,1.)*rim*(.59+.46*glimmer+.16*energy);
  col+=vec3(.5,.91,1.)*(line*.17+pow(grain,7.)*.52)*(.14+energy+.55*tip);
  col+=vec3(.64,.89,1.)*smoothstep(.993,1.,specks)*(.3+glimmer)*v;
  col+=vec3(.36,.8,1.)*pow(max(0.,dot(n,normalize(vec3(-.46,.65,.6)))),34.)*(.25+grain);
  col*=.81+.19*smoothstep(.0,1.5,layer);
  color=vec4(col,1.);
}`;
