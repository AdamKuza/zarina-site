import { halo, dust, points } from './light.js';

const { sin, cos, min, max, abs, PI } = Math;
const specks = points(430, 125);
const spray = points(180, 51);

// A ribbon is a fan of fine strands. Light accumulates where folds meet.
function ribbon(g, a, b, step, strength, count) {
  for (let j=0; j<=count; j++) {
    const f = j/count;
    const k = .5 - .5*cos(f*PI);
    g.strokeStyle = j===0 ? '#8feaff' : j===count ? '#2187ff' : '#1689ff';
    g.globalAlpha = strength*(j===0 ? .9 : j===count ? .57 : .065+.055*cos(31*f));
    g.lineWidth = j===0 ? 1.15 : .84;
    g.beginPath();
    for(let i=0;i<a.length;i++) g.lineTo(i*step, a[i]+k*(b[i]-a[i]));
    g.stroke();
  }
}

export function createTide(canvas) {
  const g=canvas.getContext('2d',{alpha:false});
  let w,h,front,back,fold,fade;
  function fit() {
    w=innerWidth;h=innerHeight;
    const d=min(devicePixelRatio,1.6,Math.sqrt(2350000/(w*h)));
    canvas.width=Math.ceil(w*d);canvas.height=Math.ceil(h*d);
    g.setTransform(d,0,0,d,0,0);
    const count=Math.ceil(w/5)+1;
    front=new Float32Array(count);
    back=new Float32Array(count);
    fold=new Float32Array(count);
    fade=g.createLinearGradient(0,0,w,0);
    for(const [k,opacity] of [[0,.82],[.14,.18],[.34,0],[.66,0],[.86,.18],[1,.82]]) {
      fade.addColorStop(k,'rgba(0,0,0,'+opacity+')');
    }
  }

  return function paint(time, center, width, tilt, pitch, pulse) {
    if (w!==innerWidth || h!==innerHeight) fit();
    const scale=min(width*1.26,h*.57);
    const compact=min(1,max(0,(2.25*scale-w)/scale));
    const spread=scale*(1-.38*compact);
    const t=time*.7, wide=max(scale*.97,min(w/2,scale*2.35));
    const base=center+scale*(.115+.07*compact);
    g.fillStyle='#010207';g.fillRect(0,0,w,h);
    g.save();
    g.globalCompositeOperation='lighter';
    g.globalAlpha=.46+pulse*.11;
    const glowX=w*.5+tilt*scale*.12;
    g.drawImage(halo,glowX-scale*1.68,center-scale*1.28,scale*3.36,scale*2.56);

    for(const p of specks){
      const x=w*p.x+12*sin(p.phase+t*.58)+tilt*24*p.z;
      const y=h*p.y+9*cos(p.phase+t*.7)+pitch*16*p.z;
      const fadeY=max(0,1-abs(y-center)/(scale*1.24));
      dust(g,p,x,y,time,1.1,.18+fadeY*.78);
    }

    for(let i=0;i<front.length;i++){
      const u=(i*5-w/2)/wide;
      const v=abs(u), s=u+tilt*.047;
      const crest=base+spread*(.11*cos(v*5.2+t*.46) + .065*sin(9*s-1.24*t) - .08*v + .05*pitch);
      front[i]=crest+spread*(.053*sin(14*s+t*.9)+.035*sin(6*s+t*.8));
      back[i]=crest+spread*(.13*cos(7*s+t*1.45)+.06*sin(12*s-t));
      fold[i]=crest+spread*(.07*sin(8*s-1.1*t)-.19*cos(5.2*s-t*.7));
    }
    const intensity=.86+.14*pulse;
    for(let i=0;i<front.length;i+=6){
      g.globalAlpha=.136*intensity;
      g.drawImage(halo,i*5-90,front[i]-.24*scale,180,.48*scale);
    }
    g.lineJoin='round';
    g.beginPath();
    for(let i=0;i<front.length;i++)g.lineTo(i*5,front[i]);
    for(const [width,opacity] of [[22,.038],[10,.085],[4,.20]]){
      g.strokeStyle='#1685ff';g.globalAlpha=intensity*opacity;
      g.lineWidth=width;g.stroke();
    }
    ribbon(g,fold,back,5,intensity*.46,19);
    ribbon(g,front,back,5,intensity,33);
    for(const p of spray){
      const x=((p.x+time*(.008+.014*p.z))%1)*w;
      const y=front[Math.floor(x/5)]+scale*(p.y-.5)*(.05+.32*p.z)+9*sin(p.phase+t*2);
      dust(g,p,x,y,time*1.35,.93,.95);
    }
    g.restore();
    g.fillStyle=fade;g.fillRect(0,0,w,h);
  };
}
