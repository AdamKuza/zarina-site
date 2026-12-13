// Fixed seeds keep the sky stable while the keyboard changes the viewport.
export const dustVertex = `
out vec4 tint;
flat out float kind;
void main(){
  float i=float(gl_VertexID);
  float x=hash(vec2(i,41.)),y=hash(vec2(i,13.)),z=hash(vec2(i,26.));
  float dawn=smoothstep(.05,.9,progress);
  float pulse=.5+.5*sin(t*(.7+z*1.8)+x*39.);
  vec2 p;
  float radius, opacity;
  kind=0.;
  vec3 blue=vec3(.45,.82,1.);
  if(i<390.){
    p=(vec2(x,fract(y+t*(.004+.014*z)))-.5)*size/unit;
    p.x+=.056*sin(t*.39+y*33.);
    radius=.006+.019*z*z*z;
    opacity=(.15+.85*pulse*pulse)*(.53+.45*z);
    opacity*=mix(.12,1.,smoothstep(.31+.45*dawn,.57+.48*dawn,length(p-vec2(0.,center+.42))));
    if(mod(i,21.)==0.){kind=1.; radius*=2.6;}
    if(mod(i,9.)==1.){kind=2.; radius*=4.5; opacity*=.125+.08*dawn;}
  }else if(i<590.){
    float age=fract(t*(.064+.073*x)+y);
    float a=z*6.283+age*2.85;
    float r=.2+age*(1.4*x+.28);
    p=vec2(r*cos(a),center+.03+age*1.57+.26*r*sin(a));
    radius=.01+.022*z;
    opacity=sin(age*3.14159)*(.25+.75*pulse)*(.12+dawn);
    if(mod(i,6.)==1.){kind=1.;radius*=1.8;}
    if(x>.8)blue=mix(blue,vec3(1.,.75,.41),dawn);
  }else if(i<755.){
    float life=clamp((progress-.38-.19*x)*2.45,0.,1.);
    float a=y*6.283;
    p=vec2(cos(a),sin(a)*.67)*life*(.61+z*1.28);
    p.y+=center+.27+.54*life;
    radius=.018+x*.022;
    opacity=sin(life*3.14159);
    kind=1.;
  }
  if(i>=755.){
    float a=i*2.39996+turn+.04*sin(t*1.6+i);
    float r=.065+.135*x;
    vec3 stamen=vec3(r*cos(a),.28+.07*z+.018*sin(2.*t+i),r*sin(a));
    p=project(stamen).xy*1.12+vec2(0.,center+.18);
    blue=vec3(1.,.79,.41);
    radius=.012+.027*z;
    opacity=(.08+.21*pulse)*smoothstep(.72,.97,progress);
    kind=1.;
  }
  opacity*=smoothstep(-1.26,-.4,p.y)*.86+.14;
  gl_Position=vec4(2.*unit*p/size,0.,1.);
  gl_PointSize=max(2.,2.*radius*unit);
  tint=vec4(blue,opacity);
}`;
export const dustFragment=`
in vec4 tint;
flat in float kind;
out vec4 color;
void main(){
  vec2 p=abs(gl_PointCoord*2.-1.);
  float d=length(p);
  float l=.39*exp(-d*4.)+.91*exp(-d*d*50.);
  if(kind==1.)l+=max(0.,1.-d)*exp(-p.x*p.y*52.);
  if(kind==2.)l=1.-smoothstep(.38,1.,d);
  color=vec4(tint.rgb*l*tint.a,1.);
}`;
