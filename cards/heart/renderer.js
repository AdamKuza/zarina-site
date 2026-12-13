'use strict';
// Offline renders keep the interaction usable if WebGPU is unavailable.
let useFrames=false,showPoster=true,sprite=null;
const atlas={hold:{cols:8,count:64},blue:{cols:8,count:48,fps:14},ruby:{cols:6,count:30,fps:12}};
const sheets={};
function loadSheet(key){
 if(sheets[key])return;
 const img=new Image();
 img.decoding='async';
 img.src=key+'.webp';
 sheets[key]=img;
}
function fallback(){
 if(useFrames)return;
 useFrames=true;
 render3D=null;
 gravity.disable();
 document.querySelector('#alternative').hidden=false;
 loadSheet('hold');loadSheet('blue');
 if(charge>0)loadSheet('ruby');
}
let prevSheet='',prevIndex=-1;
function paintFrames(f,t){
 if(f>0)loadSheet('ruby');
 let key=f<=0?'blue':f>=1?'ruby':'hold';
 let image=sheets[key];
 if(!image.complete||!image.naturalWidth){
  if(!sheets.hold.complete||!sheets.hold.naturalWidth)return;
  key='hold';image=sheets.hold;
 }
 function frameAt(name){
  const {count,fps}=atlas[name];
  return name==='hold'?f*(count-1):reduce?0:(t*fps)%count;
 }
 const frameNo=frameAt(key);
 if(key===prevSheet&&frameNo===prevIndex)return;
 prevSheet=key;prevIndex=frameNo;
 sprite??=strip.getContext('2d',{willReadFrequently:true});
 sprite.clearRect(0,0,strip.width,strip.height);
 function drawSheet(name,frame,weight){
  const {cols,count}=atlas[name],sheet=sheets[name],side=sheet.naturalWidth/cols;
  const idx=floor(frame),frac=frame-idx;
  function layer(i,alpha){
   sprite.globalAlpha=weight*alpha;
   sprite.drawImage(sheet,(i%cols)*side,floor(i/cols)*side,side,side,0,0,strip.width,strip.height);
  }
  layer(idx,1-frac);
  if(frac>.001)layer((idx+1)%count,frac);
 }
 sprite.globalCompositeOperation='lighter';
 // Blend the ends of the simulation into the independently looping poses.
 const loop=f<.5?'blue':'ruby';
 const blend=key==='hold'&&sheets[loop]?.complete&&sheets[loop].naturalWidth
  ?1-smooth(min(f,1-f)/.052):0;
 if(blend<1)drawSheet(key,frameNo,1-blend);
 if(blend>0)drawSheet(loop,frameAt(loop),blend);
 sprite.globalAlpha=1;
 sprite.globalCompositeOperation='source-over';
 if(backupColors){
  const frame=sprite.getImageData(0,0,strip.width,strip.height);
  tintFrame(frame.data,backupColors);
  sprite.putImageData(frame,0,0);
 }
 if(strip.hidden){poster.hidden=true;volumeCanvas.hidden=true;strip.hidden=false}
}
let render3D=null;
function drawHeart(x,y,zoom,f,t,dt){
 const pose=evolve(t,f,dt);
 const offset=-.055*S*sin((pose?pose.yaw:-26)*RAD);
 const position='translate3d('+(x+offset-S*.575)+'px,'+(y-S*.558)+'px,0) ';
 const tiltFrames=useFrames?'perspective(760px) rotateY('+(tilt*19)+'deg) rotateX('+(-nod*13)+'deg) rotate('+(-tilt*6)+'deg) ':'';
 gem.style.transform=position+tiltFrames+'scale('+zoom+')';
 if(useFrames)paintFrames(f,t);
 else if(render3D)render3D(f,t,dt,pose);
}
const palette=setupPalette(changeColors);
const gravity=setupTilt();
const liquid=makeLiquid();
if(!navigator.gpu||!window.DecompressionStream)fallback();
else setup3D().catch(error=>{console.warn(error);fallback()});
