export const quad = `
void main(){
  gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
}`;

// The same texture feeds the flower, its bloom, and its moving reflection.
export const lake = `
uniform sampler2D petals, grain;
out vec4 color;
float fb(vec2 p){return texture(grain,p/256.).r;}
vec3 glow(vec2 p,float m){
  vec2 s=vec2(.65,0.)*exp2(m)/float(textureSize(petals,0).x);
  return .25*(textureLod(petals,p+s,m).rgb+textureLod(petals,p-s,m).rgb+
       textureLod(petals,p+s.yx,m).rgb+textureLod(petals,p-s.yx,m).rgb);
}
void main(){
  vec2 q=(gl_FragCoord.xy-size*.5)/unit;
  vec2 p=q-vec2(0.,center);
  float away=length(p-vec2(0.,.42));
  float dawn=smoothstep(.03,.85,progress);
  float flash=exp(-72.*(progress-.71)*(progress-.71));
  float wave=.5+.5*sin(t*.71);
  float bright=.11+.06*wave+dawn*.76+flash*.38;
  float water=center-mix(.086,.755,smoothstep(.0,1.,progress));
  float depth=water-q.y;
  vec3 c=vec3(.001,.011,.042);
  float a=atan(q.x,max(2.1,size.y*.5/unit+.44)-q.y);
  float curtain=fb(vec2(a*17.+t*.09,t*.055))*fb(vec2(a*42.-t*.07,1.+t*.042));
  c+=mix(vec3(.015,.097,.30),vec3(.048,.215,.49),dawn)*exp(-.63*away*away)*(.56+curtain*.69);
  c+=vec3(.045,.31,.52)*curtain*(.008+bright*.15)*smoothstep(-.4,.74,q.y);
  c+=vec3(.18,.063,.42)*exp(-1.94*length(q-vec2(.96,.43)))*(.23+dawn);
  c+=vec3(.06,.37,.71)*bright*exp(-3.1*away*away);
  c+=vec3(.06,.22,.35)*bright*exp(-7.*abs(depth)-q.x*q.x);
  float m=log2(float(textureSize(petals,0).x)/512.);
  if(depth>0.){
    float z=depth+.19;
    vec2 l=vec2(q.x*4.,1./z*14.);
    float waterNoise=fb(l+vec2(.2*t,.43*t))-.5;
    float fine=fb(l*3.35+vec2(-.37*t,.86*t))-.5;
    float h=waterNoise+.41*fine;
    float r=length(vec2(q.x,(depth-.056)*4.3))+.044*h;
    float ring=fract(r*1.65-t*.27);
    float crest=exp(-78.*ring)*smoothstep(.0,.18,r);
    float circles=(crest+pow(max(0.,cos(38.*r-t*5.8)),12.)*.085)*exp(-1.61*r);
    c*=.32+.51*exp(-depth*5.);
    c+=vec3(.072,.48,1.)*(.7+bright)*exp(-2.2*r)*(.64+h);
    c+=vec3(.31,.77,1.)*circles*(1.+h)*(.69+bright);
    vec2 mirror=vec2(q.x+h*(.07+.42*depth),depth+water-center-.18+h*.26);
    vec2 uv=mirror/2.24+.5;
    if(abs(mirror.x)<1.12 && abs(mirror.y)<1.12){
      c+=textureLod(petals,uv,m+2.55).rgb*exp(-depth*3.9)*(.68+h*.6);
    }
    c+=vec3(.25,.68,.94)*max(0.,fine+.48*waterNoise-.22)*exp(-q.x*q.x*3.-depth*3.);
    c*=1.-smoothstep(.045,.68,depth)*.91;
  }
  vec2 uv=(p-vec2(0.,.18))/2.24+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))<.5){
    vec4 flower=textureLod(petals,uv,0.);
    c=mix(c,flower.rgb,flower.a);
    vec3 shine=glow(uv,3.+m)*.28+glow(uv,5.+m)*.45;
    c+=shine*(.34+.37*bright)*smoothstep(0.,.16,.5-max(abs(uv.x-.5),abs(uv.y-.5)))*
       (1.-.69*flower.a);
  }
  float heart=length(p-vec2(0.,.148));
  c+=vec3(.9,.95,1.)*.21*exp(-7.*heart)*(dawn+.52*flash);
  c+=vec3(.21,.6,1.)*flash*exp(-2.5*heart);
  c+=vec3(.23,.61,.86)*exp(-length(p-vec2(0.,1.15))*10.)*(1.-dawn)*(.28+wave*.36);
  color=vec4(c+vec3((hash(gl_FragCoord.xy)-.5)*.006),1.);
}`;
