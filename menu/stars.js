// One static sky per viewport. The menu never initializes a GPU device.
export function drawSky(canvas){
 const ctx=canvas.getContext('2d');
 function draw(){
  const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,2);
  canvas.width=w*d;canvas.height=h*d;ctx.scale(d,d);
  let seed=812;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<Math.min(1900,w*h/1800);i++){
   const x=rand()*w,y=rand()*h,r=rand()**5*1.1+.28;
   ctx.globalAlpha=.16+rand()*.65;
   ctx.fillStyle=i%4?'#a2d8ff':'#fff';
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   if(i%36===0){
    const glow=ctx.createRadialGradient(x,y,0,x,y,15);
    glow.addColorStop(0,'#52bbffbd');glow.addColorStop(1,'#227aff00');
    ctx.fillStyle=glow;ctx.fillRect(x-15,y-15,30,30);
    ctx.fillStyle='#ddf7ff';ctx.fillRect(x-5,y-.4,10,.8);ctx.fillRect(x-.4,y-6,.8,12);
   }
  }
 }
 draw();addEventListener('resize',draw);
}
