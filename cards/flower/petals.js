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
  // Each blade stays inside its own sixty-degree sector throughout the motion.
  int row=i%2;
  layer=float(row)+1.;
  seed=fract(float(i+1)*.618034);
  float u=grid.x;
  float v=grid.y;
  uv=grid;
  float breath=sin(t*1.1+seed*6.);
  float a=1.04719755*float(i)+1.85+turn;
  float f=smoothstep(.04+.15*float(row)+seed*.07,.76+.14*float(row)+seed*.07,progress);
  float arc=max(.00001,sin(v*pi));
  float w=pow(arc,.72)*(.83+.29*v);
  float y=(1.16+.04*seed)*v;
  float radius=.32*pow(arc,.73)*(1.12-.43*v)+.047-.024*v;
  float wrap=u*.521*(1.-.83*pow(v,8.));
  vec3 bud=vec3(radius*cos(wrap),y,radius*sin(wrap));
  float r=(1.05-.096*layer+.023*seed)*v+.043*(1.-v);
  float lift=.055+.14*layer+.048*seed+.024*breath;
  float fold=u*u*.098*w;
  float width=min(.26*w,.559*r);
  vec3 flower=vec3(r,lift*v+(.29+.056*layer)*arc-.27*arc*v-.12*v*v*v+fold,u*width);
  vec3 p=mix(bud,flower,f);
  p.y+=f*(1.-f)*v*.53;
  p.y+=w*(.007*sin(11.*u+4.*v+seed*8.)+.009*cos(6.*u-v*6.+t*.55));
  position=vec3(p.x*cos(a)-p.z*sin(a),p.y,p.x*sin(a)+p.z*cos(a));
  if(i>=6){
    // Nine fine filaments with rounded amber anthers, facing the viewer.
    layer=3.;
    float spread=smoothstep(.49,.94,progress);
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

  vec3 col=mix(ink,ice,energy);
  col+=vec3(.07,.23,.47)*(translucence*.51+fres*.52)*(.48+.52*glimmer);
  col+=vec3(.32,.91,1.)*rim*(.59+.46*glimmer+.16*energy);
  col+=vec3(.5,.91,1.)*(line*.17+pow(grain,7.)*.52)*(.14+energy+.55*tip);
  col+=vec3(.64,.89,1.)*smoothstep(.993,1.,specks)*(.3+glimmer)*v;
  col+=vec3(.36,.8,1.)*pow(max(0.,dot(n,normalize(vec3(-.46,.65,.6)))),34.)*(.25+grain);
  col*=.81+.19*smoothstep(.0,1.5,layer);
  float sweep=exp(-85.*pow(abs(v-2.1*progress+.62),2.));
  col+=vec3(.14,.28,.36)*sweep*(.35+silk);
  color=vec4(col,1.);
}`;
