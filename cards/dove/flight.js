import { framing, sin, cos, smooth, min, max, mix } from './paper.js';

export const finish=7.65;
export const releaseWindow=[.69,.955];
// The gauge travels back and forth. A late release can catch the return pass.
export function gauge(elapsed) {
  const phase=(elapsed/1.82)%2;
  const value=1-Math.abs(1-phase);
  return {value,ready:value>=releaseWindow[0] && value<=releaseWindow[1]};
}

export function shot(aspect,time,flight,charge=0,miss=0,reduced=false,cover=false) {
  const {size}=framing(aspect);
  const t=max(flight,0);
  const opening=reduced || flight>=0 ? 1 : smooth(.14,1.28,time);
  const still=reduced||cover;
  const power=flight<0 ? charge : 1-smooth(.03,.38,t);
  const j=smooth(.08,.33,t);
  const transient=j*Math.exp(-max(t-.33,0)*5.4);
  const tremor=reduced?0:smooth(.074,.141,t)*Math.exp(-max(0,t-.14)*8.3);
  const kick=tremor*.044;
  // Pull back before the first full extension, leaving room for the wingtips.
  const recoil=1-.227*smooth(.068,.203,t)-.119*smooth(.2,.82,t);
  const scale=cover ? .279 : size*recoil*mix(1,.79,smooth(1.09,3.8,t));
  const sway=sin((t-.05)*2.6)*smooth(.12,.72,t)*(1-smooth(2,3.56,t));
  const pitch= .169*smooth(.09,.86,t)+.45*smooth(.47,3.84,t)+.42*smooth(3.2,6.42,t);
  const x=.212*scale*(1-smooth(.05,.81,t))+sway*min(.114,aspect*.069);
  const y=cover?-.036:.003+.1*transient+.038*smooth(.23,1.3,t)
       +.021*sin(11*t)*j*(1-smooth(2.1,3.57,t))-.035*smooth(3.7,5.1,t);
  return {
    aspect,time:still?2:time,opening,miss:still?0:miss,charge:power,flight,x,y,scale,
    light:smooth(.84,3.49,t),burst:smooth(3.53,4.14,t),
    tilt:pitch,
    shiftX:still?0:.005*sin(time*.45)+kick*(sin(t*114)+.44*sin(t*173)),
    shiftY:still?0:.003*cos(time*.7)+kick*cos(145*t)*.78,
    zoom:1+.059*power-.119*transient+.023*miss,
    cover,reduced
  };
}
