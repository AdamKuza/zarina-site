'use strict';
// Cross-section of a hollow capsule. The straight part has a cylindrical
// normal and the ends are spherical. Cache the optical terms at display
// size, then only re-tint them when the selected pigment changes.
function glassSkin(width,radius,scale){
 const diameter=2*radius,w=width*scale,h=diameter*scale;
 const lens=width===diameter;
 const layer=surface(w,h),g=layer.getContext('2d'),image=g.createImageData(w,h);
 const map=new Float32Array(w*h*3);
 const bell=(a,b,c)=>exp(-(((a-b)/c)**2));
 const box=(a,b,c)=>exp(-(((a-b)/c)**4));
 // In the straight section all angles are identical across a row.
 // Only the two strip lights and their reflection vary with x.
 const lights=new Float32Array(w*4);
 for(let x=0;x<w;x++){
  const u=(x+.5)/w;
  lights[4*x]=.07+1.15*box(u,.15,.084)+.82*box(u,.76,.14);
  lights[4*x+1]=-.658+.053*cos(u*9);
  lights[4*x+2]=.3+.23*cos(10*u);
  lights[4*x+3]=.19*box(u,.25,.13);
 }
 for(let y=0,k=0;y<h;y++){
  const ny=(y+.5)*2/h-1;
  for(let x=0;x<w;x++,k+=3){
   const nx=(min(0,x+.5-h/2)+max(0,x+.5-w+h/2))*2/h;
   const r=Math.sqrt(nx*nx+ny*ny);
   if(r>1)continue;
   const z=Math.sqrt(1-r*r);
   // Grazing rays reflect back into the shell. A thin second highlight
   // sits at the glass/air critical angle inside the curved wall.
   const shell=smooth((r-.72)/.18);
   const fres=(1-z)**5;
   const inner=bell(r,.853,.028)+.53*bell(r,.74,.054);
   const rim=bell(r,.975,.018)+.74*bell(r,.91,.023);
   const band=ny+(lens?-.56:.18)*nx*nx;
   const light=lens
    ?1.6*box(nx,-.33,.33)*box(band,-.635,.112)+.43*bell(r,.65,.085)*clamp(-nx-ny)
    :0;
   const side=bell(nx,.77,.037)*bell(ny,-.18,.4)+bell(nx,-.74,.073)*bell(ny,-.22,.36);
   const key=light+side+.75*fres+.19*inner+.45*bell(ny,.79,.037);
   const shadow=1-.78*bell(r,.928,.031);
   const lower=bell(ny,.54,.27);
   const core=lens?(.41+.78*lower+.49*bell(ny,.71-.46*nx*nx,.064)): .115+.05*ny;
   const white=.014+key+.1*bell(ny,-.61,.22)+.04*lower;
   const color=shadow*(core+.56*shell+inner*.49+rim*.36);
   const deep=lens?(1-shell)*(.88+.42*ny):.33;
   const alpha=255*clamp((1-r)*h/2);
   const fill=bell(ny,-.53,.031);
   const stop=nx===0?w-h/2:x+1;
   for(;;){
    const j=x*4;
    map[k]=white+lights[j+2]*rim+lights[j+3]*fill;
    if(!lens&&Math.abs(band+.658)<.19)map[k]+=lights[j]*box(band,lights[j+1],.06);
    map[k+1]=color;
    map[k+2]=deep;
    image.data[k/3*4+3]=alpha;
    if(x+1>=stop)break;
    x++;k+=3;
   }
  }
 }
 return {
  layer,paint(p){
   const tint=p.glass.tint,deep=p.glass.pool,d=image.data;
   for(let j=0,k=0;j<d.length;j+=4,k+=3){
    const white=map[k],a=map[k+1],b=map[k+2];
    d[j]=255*(white+a*tint[0]+b*deep[0]);
    d[j+1]=255*(white+a*tint[1]+b*deep[1]);
    d[j+2]=255*(white+a*tint[2]+b*deep[2]);
   }
   g.putImageData(image,0,0);
  }
 };
}

// A small, independent RGB dye field keeps the slider usable even without
// WebGPU. Backtrace through alternating vortices and inject the current
// pigment at a moving front. A second drag picks up the existing swirls.
function makeCurrent(w,h){
 const layer=surface(w,h),g=layer.getContext('2d'),img=g.createImageData(w,h);
 const waveX=new Float32Array(w),waveY=new Float32Array(w);
 let a=new Float32Array(w*h*3),b=new Float32Array(a.length);
 let target,deep,center=0,age=Infinity,painted=-Infinity;
 function color(p,x){
  painted=-Infinity;
  age=target&&!reduce?0:Infinity;
  target=p.glass.tint;deep=p.glass.pool;center=x;
  if(age===Infinity)settle();
 }
 function settle(){
  for(let j=0;j<a.length;j+=3)a.set(target,j);
  age=Infinity;
 }
 function advance(t,dt){
  if(age===Infinity)return;
  age+=dt;
  if(age>1.55){settle();return}
  const blend=1-exp(-dt*(.52+17*smooth((age-.83)/.64)));
  for(let x=0;x<w;x++){
   waveX[x]=sin(.168*x+2.7*t);waveY[x]=cos(.168*x+2.7*t);
  }
  for(let y=0,j=0;y<h;y++){
   const sy=sin(.22*y-t*2),cy=cos(.22*y-t*2);
   for(let x=0;x<w;x++,j+=3){
    const dx=x-center;
    const curl=waveX[x]*cy,turn=waveY[x]*sy;
    const vx=75*curl+21*sin(.52*y+.22*x+3*t)+50*dx/(Math.abs(dx)+14);
    const vy=-57*turn+16*sin(.26*x+.11*y-t*2);
    const u=min(w-1.001,max(0,x-vx*dt)),v=min(h-1.001,max(0,y-vy*dt));
    const i=floor(u),l=floor(v),fx=u-i,fy=v-l;
    const k=3*(l*w+i),row=3*w;
    // The advancing edge breaks up into lobes and thin, bright filaments.
    const arrival=age-Math.abs(dx)/(w*1.18);
    const fold=sin(.2*y+2.3*waveX[x]+1.8*t);
    const front=arrival*5+.89*fold+.67*turn+.32*sin(.56*x+.37*y+3*fold+t)-.68;
    const injection=1-exp(-dt*25*smooth(front+.5));
    const density=mix(injection,1,blend);
    const edge=(1-smooth(Math.abs(front)*3.6))*.66;
    const light=1+edge-.72*(1-smooth(Math.abs(front-.44)*2.5));
    for(let c=0;c<3;c++){
     const m=k+c;
     const prior=mix(mix(a[m],a[m+3],fx),mix(a[m+row],a[m+row+3],fx),fy);
     b[j+c]=mix(prior,target[c]*light,density)+injection*edge*.48;
    }
   }
  }
  const swap=a;a=b;b=swap;
 }
 function draw(t,dt){
  if(age===Infinity&&t-painted<.095)return layer;
  advance(t,dt);
  painted=t;
  const bytes=img.data;
  for(let y=0,j=0,k=0;y<h;y++){
   const v=y/h;
   const bright=.38+.82*smooth((v-.45)*2.4);
   for(let x=0;x<w;x++,j+=3,k+=4){
    const wave=sin(x*.067+1.12*sin(.11*x-v*6-t)+v*3+t);
    const caustic=(1-smooth(Math.abs(wave)*5))*.42*v;
    const shade=bright+.17*wave+caustic;
    for(let c=0;c<3;c++){
     bytes[k+c]=255*(a[j+c]*shade+deep[c]*(1-v*.67)+caustic*.26);
    }
    bytes[k+3]=255;
   }
  }
  g.putImageData(img,0,0);
  return layer;
 }
 return {draw,color,get moving(){return age!==Infinity}};
}

function makeTube(canvas){
 const g=canvas.getContext('2d');
 const center=28,handle=27,radius=20;
 let width,scale,body,lens,water,rail,paint,last=-Infinity,pressed=false,dirty=true;
 function resize(){
  width=canvas.clientWidth;scale=devicePixelRatio>1?2:1;
  canvas.width=width*scale;canvas.height=66*scale;
  g.setTransform(scale,0,0,scale,0,0);
  body=glassSkin(width-14,radius,scale);
  lens=glassSkin(52,26,scale);
  water=makeCurrent(width-20,32);
  rail=g.createLinearGradient(handle,0,width-handle,0);
  for(let i=0;i<=12;i++)rail.addColorStop(i/12,cssRGB(spectrum(30*i,36,255)));
  dirty=true;
 }
 // Draw bubbles from one highlight map at different depths.
 const bead=surface(24),bg=bead.getContext('2d');
 function prepareBead(){
  const light=bg.createRadialGradient(9,8,.48,12,12,12);
  light.addColorStop(0,'#fff');light.addColorStop(.22,'#ffffff3b');
  light.addColorStop(.56,'#0316355c');light.addColorStop(.86,'#ffffff94');light.addColorStop(1,'#ffffff10');
  bg.fillStyle=light;bg.beginPath();bg.arc(12,12,12,0,2*PI);bg.fill();
 }
 prepareBead();
 function bubble(x,y,r){
  if(r>.3)g.drawImage(bead,x-r,y-r,2*r,2*r);
 }
 function surfaceLine(t,x,amplitude){
  return center-5+amplitude*(sin(x*.063+t*2.7)+.63*cos(x*.1-t*2)+.32*sin(x*.14+t*4));
 }
 function draw(now,down){
  const resized=width!==canvas.clientWidth||!width||scale!==(devicePixelRatio>1?2:1);
  if(resized){
   if(canvas.clientWidth<82||!canvas.clientWidth)return;
   resize();
  }
  if(!dirty&&pressed===down&&(reduce||now-last<(water.moving?13:48)))return;
  pressed=down;
  const dt=min(.055,max(.001,(now-last)/1000));
  last=now;
  const t=reduce?0:now/1000;
  const x=handle+(width-2*handle)*paint.hue/360;
  if(dirty){
   body.paint(paint);lens.paint(paint);water.color(paint,x-10);
   dirty=false;
  }
  const ink=cssRGB(paint.accent);
  const amplitude=water.moving?2.35:1.26;
  const liquid=water.draw(t,dt);
  g.clearRect(0,0,width,66);
  g.drawImage(body.layer,7,center-radius,width-14,radius*2);
  g.save();
  g.beginPath();g.arc(handle,center,16,PI/2,-PI/2);
  g.arc(width-handle,center,16,-PI/2,PI/2);g.clip();
  // Back and front lip of the curved meniscus.
  g.beginPath();g.moveTo(10,center+18);
  for(let i=10;i<=width-10;i+=2)g.lineTo(i,surfaceLine(t,i,amplitude)-2.4);
  g.lineTo(width-10,center+18);g.closePath();g.clip();
  g.drawImage(liquid,10,center-13,width-20,30);
  g.save();
  g.beginPath();g.moveTo(10,center-15);
  for(let i=10;i<=width-10;i+=2)g.lineTo(i,surfaceLine(t,i,amplitude)+1.55+1.56*sin(.075*i+t*3)+.47*sin(.116*i+t*2));
  g.lineTo(width-10,center-15);
  g.fillStyle=ink;g.globalAlpha=.72;g.fill();g.globalAlpha=1;
  g.strokeStyle='#fffffff2';g.lineWidth=.93;g.stroke();g.clip();
  g.globalCompositeOperation='lighter';
  for(let i=0;i<14;i++){
   const j=21+((i*.382)%1)*(width-46)+6*sin(t+i);
   g.beginPath();g.ellipse(j,surfaceLine(t,j,amplitude)-1,4+i%6*1.7,1.9,.13*cos(i+t),0,PI*2);
   g.fillStyle=i%2?'#ffffff4d':'#ffffff27';g.fill();
  }
  g.restore();
  for(let i=0;i<29;i++){
   const bx=21+((i*.61803)%1)*(width-42)+sin(t*1.7+i)*1.5;
   const v=(i*.75488+t*(.21+.013*(i%9)))%1;
   const r=(1+.071*(i%7)**2)*sin(v*PI)**.45;
   const by=mix(center+15,surfaceLine(t,bx,amplitude),v);
   bubble(bx,by,r);
  }
  g.restore();
  // Refracted bands of light along the underside of the tube.
  g.beginPath();g.moveTo(16,center+10);
  g.bezierCurveTo(width*.21,center+21,width*.84,center+10,width-17,center+14);
  g.lineWidth=1.5;g.strokeStyle='#ffffff68';g.stroke();
  // Spectrum and thumb use the same end stops as the native range.
  g.save();g.lineWidth=4.5;g.lineCap='round';g.strokeStyle=rail;
  g.beginPath();g.moveTo(handle,59);g.lineTo(width-handle,59);g.stroke();
  g.globalAlpha=.29;g.lineWidth=1;g.translate(0,-1.3);g.strokeStyle='#fff';g.stroke();g.restore();
  g.save();g.shadowColor='#000d';g.shadowBlur=6*scale;g.shadowOffsetY=2*scale;
  const r=down&&!reduce?27:25;
  g.drawImage(lens.layer,x-r,center-r,2*r,2*r);
  g.restore();
  // The glass bead magnifies the moving plume directly below it.
  g.save();g.translate(x,center);g.scale(r/25,r/25);
  g.beginPath();g.arc(0,0,20.2,0,2*PI);g.clip();
  const level=-3+sin(t*3)*1.6;
  g.beginPath();g.moveTo(-22,level-2.6);
  g.bezierCurveTo(-10,level+3,4,level-5,22,level-2.6);
  g.lineTo(22,22);g.lineTo(-22,22);g.closePath();g.clip();
  g.drawImage(liquid,x-23,1,26,30,-21,-9,42,32);
  g.beginPath();g.moveTo(-21,level-2);
  g.bezierCurveTo(-14,level+7,9,level+4,21,level-2);
  g.strokeStyle='#fff';g.lineWidth=1.15;g.stroke();
  g.lineTo(21,-10);g.lineTo(-21,-10);g.closePath();
  g.fillStyle=ink;g.globalAlpha=.8;g.fill();g.globalAlpha=1;
  bubble(-10,5+sin(t*3)*2,2.77);bubble(-6,10+sin(t*2.7)*3,1.37);
  bubble(11,6+sin(t*1.9)*4,1.85);
  g.beginPath();g.arc(-1,-1,18.75,.44,2.64);
  g.strokeStyle='#ffffff9e';g.lineWidth=1.25;g.stroke();g.restore();
  g.strokeStyle='#ffffffe6';g.lineWidth=1.25;g.beginPath();g.arc(x,center,r-.65,0,2*PI);g.stroke();
  g.fillStyle='#fff';g.beginPath();g.arc(x,59,3.8,0,2*PI);g.fill();
  g.fillStyle=ink;g.beginPath();g.arc(x,59,2.1,0,2*PI);g.fill();
 }
 return {draw,color(p){if(paint!==p){paint=p;dirty=true}}};
}
