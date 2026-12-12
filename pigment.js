'use strict';
// Hue is shared by the glass, suspended dye, lighting and palette. The two
// original materials are calibration points, including their HDR highlights.
const originalHues=[195,0];
function spectrum(h,lo=0,hi=1){
 const channel=k=>lo+(hi-lo)*clamp(Math.abs((h/60+k+12)%6-3)-1);
 return [channel(0),channel(4),channel(2)];
}
function rotateRGB(rgb,angle){
 if(!angle)return rgb;
 const [r,g,b]=rgb,hi=Math.max(...rgb),lo=Math.min(...rgb),c=hi-lo;
 if(!c)return rgb;
 const sector=hi===r?(g-b)/c:hi===g?2+(b-r)/c:4+(r-g)/c;
 return spectrum(sector*60+angle,lo,hi);
}
function pigment(hue){
 const h=hue%360,blue=originalHues[0];
 const cool=smooth(h<=blue?h/blue:(360-h)/(360-blue));
 // Rotate each reference separately before blending, to preserve saturation.
 function ramp(a,b){
  if(h===blue)return a;
  if(!h)return b;
  const u=rotateRGB(a,h-blue),v=rotateRGB(b,h);
  return v.map((c,i)=>mix(c,u[i],cool));
 }
 // Keep the order identical to struct Pigment in heart.wgsl.
 const glass={
  tint:ramp(turquoise,[1,.112,.032]),
  deep:ramp([.002,.026,.172],[.23,.001,.038]),
  crest:ramp([.008,.66,.97],[.99,.058,.099]),
  trough:ramp([0,.052,.31],[.24,.001,.04]),
  shine:ramp([.012,.87,.96],[1,.048,.024]),
  pool:ramp([.005,.051,.43],[.24,.001,.05]),
  // Absorption is strongest in the *complementary* channels.
  absorption:ramp([-5,-2.8,-1.53],[-2.31,-7.5,-5.7]).map(n=>-n),
  sun:ramp(turquoise,[1,.51,.062]),
  shaft:ramp([.003,.67,1],[.82,.011,.077]),
  bubble:ramp(turquoise,[1,.47,.24]),
  edge:ramp([.58,.93,1],[1,.76,.66]),
  rim:ramp([.54,.91,1],[1,.79,.64]),
  dry:ramp([0,.075,.22],[.18,.014,.026]),
  band:ramp([.4,.68,.94],[.4,.68,.94])
 };
 const ink=[[.36,.001,.036],[1.38,.025,.061],[1.48,.10,.21],[1.16,.294,.237],[1.47,.15,.49]]
  .map(rgb=>rotateRGB(rgb,h));
 return {hue,glass,ink,
  glow:ramp([0,137,255],[255,17,44]),spark:ramp([115,224,255],[255,191,68]),
  streak:ramp([90,207,255],[255,139,29]),star:ramp([217,250,255],[255,243,207]),
  pulse:ramp([63,195,255],[255,61,58]),hot:rotateRGB([255,153,58],h),
  fire:rotateRGB([255,98,2],h),title:rotateRGB([255,150,123],h),
  halo:rotateRGB([255,52,24],h),accent:spectrum(h,69,255)
 };
}
const turquoise=[.022,.82,1];
const cssRGB=rgb=>'rgb('+rgb.map(Math.round).join(',')+')';

// The pre-rendered backup stores both pigments in one sRGB image. The
// three dominant channels span the two dyes plus white specular light.
// Use a hue wheel with six independently mapped vertices, retaining neutrals.
function frameColors(rest,held){
 const a=rest.hue%360-originalHues[0],b=held.hue%360;
 if(!a&&!b)return null;
 // The ruby reference has warm highlights and cool shadows. Simply
 // rotating the cyan image makes the deepest part of a red heart orange.
 const warm=smooth(1-Math.min(rest.hue,360-rest.hue)/75);
 const colors=[b,60+b,120+a,180+a+22*warm,240+a-57*warm].map(h=>spectrum(h));
 // Magenta pixels are mostly overlap between the original red and blue.
 colors[5]=colors[0].map((c,i)=>Math.max(c,colors[4][i]));
 return colors;
}
function tintFrame(p,colors){
 for(let j=0;j<p.length;j+=4){
  if(!p[j+3])continue;
  const r=p[j],g=p[j+1],b=p[j+2];
  const lo=Math.min(r,g,b),hi=Math.max(r,g,b);
  if(hi-lo<2)continue;
  const i=hi===r?0:hi===g?2:4,k=lo===r?3:lo===g?5:1;
  const x=colors[i],y=colors[k],mid=r+g+b-hi-lo;
  const u=hi-mid,v=mid-lo;
  p[j]=lo+u*x[0]+v*y[0];
  p[j+1]=lo+u*x[1]+v*y[1];
  p[j+2]=lo+u*x[2]+v*y[2];
 }
}
