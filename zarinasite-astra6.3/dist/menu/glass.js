import { halo, bubble, glint, dust, points } from './light.js';

const { sin, cos, min, max, PI }=Math;
// Coordinates in the local 4:5 plane of a postcard.
const W=320,H=400,R=30;
function boundary(g, inset) {
  g.beginPath();
  const r=R-inset, right=W-inset, bottom=H-inset;
  g.moveTo(R,inset);
  g.arcTo(right,inset,right,bottom,r);
  g.arcTo(right,bottom,inset,bottom,r);
  g.arcTo(inset,bottom,inset,inset,r);
  g.arcTo(inset,inset,right,inset,r);
  g.closePath();
}

function lightBand(g,x1,y1,x2,y2,stops) {
  const gradient=g.createLinearGradient(x1,y1,x2,y2);
  for(const [p,c] of stops) gradient.addColorStop(p,c);
  return gradient;
}

// Bake the narrow bands of internal reflection once at the display resolution.
function buildRim(scale) {
  const layer=document.createElement('canvas');
  layer.width=W*scale;layer.height=H*scale;
  const g=layer.getContext('2d');
  g.scale(scale,scale);
  const a=lightBand(g,0,20,W,H-20,[
    [0,'#e1ffff'],[.075,'#76dfff'],[.22,'#067bea'],[.36,'#92dcff'],
    [.47,'#175ab8'],[.69,'#00c1ff'],[.83,'#a9f6ff'],[1,'#3796ff']
  ]);
  const b=lightBand(g,W,0,0,H,[
    [0,'#fafcff'],[.08,'#2abaee'],[.21,'#095cba'],[.34,'#72faff'],
    [.51,'#074cbb'],[.66,'#019af5'],[.89,'#59e5ff'],[1,'#e0ffff']
  ]);
  for(const [offset,width,color] of [
    [5.3,9,'#061b42bb'],[5,7.5,b],[5.3,6.6,'#07255ea8'],[4.4,3.8,'#48bbff5c'],
    [2,3,a],[2.5,1.1,'#f3ffff99'],[5.2,.95,b],[7.2,1.6,'#031e5d94'],
    [8.8,.85,a],[10.5,1,'#80eaff50'],[.9,1.4,'#e9ffffc9']
  ]){
    boundary(g,offset);g.lineWidth=width;g.strokeStyle=color;g.stroke();
  }
  g.save();
  boundary(g,4);g.clip();
  const top=lightBand(g,0,0,0,62,[[0,'#89f3ff88'],[.24,'#4786f62e'],[1,'#225cf500']]);
  g.fillStyle=top;g.fillRect(0,0,W,62);
  for (const [x,y,a,b,angle] of [
    [65,8,66,2.1,-.025],[8,60,2.3,47,.044],[286,6,25,1.5,.04],
    [314,295,1.8,53,.006],[222,393,72,1.6,-.01]
  ]) {
    g.save();g.translate(x,y);g.rotate(angle);g.scale(a,b);
    const grad=g.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'#fff');grad.addColorStop(.5,'#c7ffffcc');grad.addColorStop(1,'#97eeff00');
    g.fillStyle=grad;g.fillRect(-1,-1,2,2);
    g.restore();
  }
  g.restore();
  return layer;
}

const rims=new Map();
export function createGlass(canvas, img, index) {
  const g=canvas.getContext('2d');
  const motes=points(94,71+index);
  const beads=points(33,192+index);
  const pool=lightBand(g,0,0,0,1,[[0,'#1197ee'],[.1,'#0660bf'],[.35,'#06347c'],[.63,'#031840'],[.88,'#032a75'],[1,'#0ebaff']]);
  let rim, slope=0,velocity=0,tip=0,heave=0;
  let previous=0;
  function fit(cssWidth) {
    const scale=min(3,max(1,Math.ceil(cssWidth*devicePixelRatio/W)));
    if (canvas.width===W*scale && rim) return;
    canvas.width=W*scale;canvas.height=H*scale;
    g.setTransform(scale,0,0,scale,0,0);
    if (!rims.has(scale)) rims.set(scale,buildRim(scale));
    rim=rims.get(scale);
  }

  const count=80, lip=new Float32Array(count+1),rear=new Float32Array(count+1);
  function edge(line, offset=0) {
    g.beginPath();
    for(let i=0;i<=count;i++)g.lineTo(i*4,line[i]+offset);
  }

  function water(t, level, energy) {
    for(let i=0;i<=count;i++){
      const u=i/count;
      const crest=level+slope*(u-.5)+5*sin(u*6+t*1.25)+3*sin(u*10-t*1.6);
      const eddy=energy*(6*cos(9*u+t*4)+3.6*sin(19*u-t*5));
      rear[i]=crest+eddy*.5-6+3*sin(7*u+2*t);
      lip[i]=crest+eddy+7+3.5*sin(7*u-t*1.3)+1.2*sin(23*u+t*1.8);
    }

    g.save();
    edge(rear);
    g.lineTo(W,H);g.lineTo(0,H);g.closePath();g.clip();
    g.save();g.translate(0,level-28);g.scale(1,H-level+28);
    g.fillStyle=pool;g.fillRect(0,-1,W,2);g.restore();

    // A soft broken reflection of this particular cover, below the surface.
    if(img.complete && img.naturalWidth){
      g.save();g.translate(W/2,level-16);g.scale(1,-.35);
      for(let j=0;j<32;j++){
        const d=j/32;
        g.globalAlpha=.23*(1-d)**1.55;
        const dx=4*sin(1.37*j+t*3)+8*cos(j*.52-t*2);
        g.drawImage(img,0,(1-d-1/32)*img.naturalHeight,img.naturalWidth,img.naturalHeight/32,
                    dx-115,-230*(d+1/32),230,7.4);
      }
      g.restore();
    }

    g.globalCompositeOperation='lighter';
    // Fan thin shafts from the moving highlights. Vary their lengths
    // and blur across the illuminated surface to keep the label readable.
    for(let j=0;j<14;j++){
      const i=Math.round(4+j*5.45+2*sin(t*1.27+j));
      const x=i*4, depth=29+20*cos(t*1.8+j*4.8);
      const ray=lightBand(g,0,lip[i],0,lip[i]+depth,[
        [0,'#1daaff60'],[.35,'#0a6dff21'],[1,'#0a6dff00']
      ]);
      g.beginPath();g.moveTo(x-3,lip[i]-5);
      g.lineTo(x+10+7*sin(t*2+j),lip[i]-5);
      const endX=x+15*sin(x*.047+t);
      g.lineTo(endX+21,lip[i]+depth);
      g.lineTo(endX-7,lip[i]+depth);
      g.fillStyle=ray;g.fill();
    }
    for(let j=0;j<6;j++){
      const c=j*14+t*.65;
      g.beginPath();
      for(let i=0;i<=count;i++){
        const u=i/count;
        g.lineTo(4*i,lip[i]+12+3*j+sin(u*9+c)*(3+j)+2*cos(22*u+2*t+j*.68));
      }
      g.lineWidth=1.6;
      g.strokeStyle='rgba(20,157,255,'+(.16/(1+.38*j))+')';g.stroke();
    }
    for(const p of beads){
      const f=(t*(.046+.08*p.z)+p.y)%1;
      const x=12+p.x*296+5*sin(t*1.4+p.phase);
      const y=H-(H-lip[Math.round(x/4)])*f;
      const r=1.2+4.3*p.z**4;
      g.globalAlpha=sin(PI*f)**.55*(Math.abs(x - W/2) < 82 ? .31 : .88);
      g.drawImage(bubble,x-r,y-r,r*2,r*2);
    }
    g.globalAlpha=1;
    g.globalCompositeOperation='source-over';
    edge(lip);g.lineTo(W,0);g.lineTo(0,0);g.closePath();g.clip();
    g.fillStyle=lightBand(g,0,0,W,0,[
      [0,'#54e7ffd9'],[.22,'#047ff493'],[.53,'#79efffbb'],[.8,'#10acff88'],[1,'#6beeffcf']
    ]);
    g.fillRect(0,0,W,H);
    for(let j=0;j<8;j++){
      const x=20+38*j+14*sin(t+j);
      g.beginPath();g.ellipse(x,rear[Math.round(x/4)]+5,12+6*cos(t+j),2+.6*sin(2*t+j),.1*sin(t+j),0,2*PI);
      g.fillStyle='#ccffff3a';g.fill();
    }
    g.restore();
    g.save();g.globalCompositeOperation='lighter';
    for (const [line,width,color] of [[rear,2,'#299fff'],[lip,10,'#0060bd55'],[lip,4,'#00baff88'],[lip,1.35,'#e7ffff']]){
      edge(line);g.lineWidth=width;g.strokeStyle=color;g.stroke();
    }
    g.restore();
  }

  return function paint(time,x,y,cssWidth,still) {
    fit(cssWidth);
    const t=time+index*2;
    let elapsed=min(.09,time-previous);
    previous=time;
    while(elapsed>0){
      const dt=min(1/120,elapsed);
      velocity+=((x*43-slope)*72-5.8*velocity)*dt;
      heave+=((y*17-tip)*80-7*heave)*dt;
      slope+=velocity*dt;tip+=heave*dt;
      elapsed-=dt;
    }
    if (still) slope=velocity=heave=tip=0;
    const energy=min(1,(Math.abs(velocity)+Math.abs(heave))*.006);
    g.clearRect(0,0,W,H);
    g.save();boundary(g,.5);g.clip();
    g.fillStyle='#020b22';g.fillRect(0,0,W,H);
    g.globalCompositeOperation='lighter';
    g.globalAlpha=.66;
    g.drawImage(halo,-145+x*26,-90+y*18,610,530);
    g.globalAlpha=.46;
    g.drawImage(halo,-130,180+tip,580,164);
    for(const p of motes){
      dust(g,p,p.x*W+9*x*p.z+3*sin(t+p.phase),260*p.y+9*y*p.z+4*sin(.68*t+p.phase),t,.7,.95);
    }
    g.globalAlpha=1;g.globalCompositeOperation='source-over';
    water(t,266+tip,energy);

    // Softbox reflected in the face. The narrow beveled edge catches it too.
    const shine=68+28*sin(.64*t)-x*172-y*65;
    g.fillStyle=lightBand(g,shine-146,0,shine+60,152,[
      [0,'#96dfff00'],[.54,'#8bd7ff07'],[.85,'#bee9ff1a'],[.94,'#a7eeff04'],[1,'#88beff00']
    ]);
    g.fillRect(0,0,W,H);
    g.drawImage(rim,0,0,W,H);
    g.globalCompositeOperation='lighter';
    const u=W*.5+113*sin(t*.58-.85-x*.9);
    g.drawImage(halo,u-85,-8,170,26);
    g.drawImage(halo,W-u-70,H-15,140,21);
    g.globalAlpha=.72+.27*sin(t*2);
    g.drawImage(glint,u-14,-10,28,28);
    g.restore();
  };
}
