// Offline assets only. The site does not load these Node dependencies.
import {create,globals} from 'webgpu';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import opentype from 'opentype.js';
import {makeStage} from '../dist/cards/dove/gpu.js';
import {shot} from '../dist/cards/dove/flight.js';
import {seeded} from '../dist/cards/dove/paper.js';

const dir=fileURLToPath(new URL('../dist/cards/dove/',import.meta.url));
const font=fileURLToPath(new URL('../dist/menu/script.woff',import.meta.url));

const path=opentype.loadSync(font).getPath('Зарина',0,0,410);
const {x1,x2,y1,y2}=path.getBoundingBox();
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="'+Math.ceil((y2-y1+16)/(x2-x1+16)*1600)+'" viewBox="'+[x1-8,y1-8,x2-x1+16,y2-y1+16].join(' ')+'">'+path.toSVG(2)+'</svg>';
const {data,info:{width,height}}=await sharp(Buffer.from(svg)).ensureAlpha().extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
const pts=[];
const random=seeded(5356);
for(let i=0;i<7200;i++){
 let x,y;
 do{x=random()*width;y=random()*height}while(data[Math.floor(x)+Math.floor(y)*width]<128);
 pts.push(Math.round(60000*(x-width*.5)/width), Math.round(60000*(height*.5-y)/width))
}
const word=new Int16Array(pts);
await fs.writeFile(dir+'name.bin',word);

Object.assign(globalThis,globals);
const gpu=create([]);
const ad=await gpu.requestAdapter();
const d=await ad.requestDevice();
const shader=(await fs.readFile(dir+'stage.wgsl','utf8'))+'\n'+await fs.readFile(dir+'lights.wgsl','utf8');
const format='rgba8unorm';
const draw=await makeStage(d,format,shader,word);
async function capture(w,h,state) {
 const tex=d.createTexture({size:[w,h],format,usage:GPUTextureUsage.COPY_SRC|GPUTextureUsage.RENDER_ATTACHMENT});
 const row=Math.ceil(4*w/256)*256;
 const buf=d.createBuffer({size:row*h,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
 draw(tex,state);
 const e=d.createCommandEncoder();
 e.copyTextureToBuffer({texture:tex},{buffer:buf,bytesPerRow:row},[w,h]);
 d.queue.submit([e.finish()]);
 await buf.mapAsync(GPUMapMode.READ);
 const pixels=Buffer.from(new Uint8Array(buf.getMappedRange()));
 tex.destroy();buf.destroy();
 return sharp(pixels,{raw:{width:row/4,height:h,channels:4}}).extract({left:0,top:0,width:w,height:h});
}

for(const [size,w,h] of [['tall',684,1400],['wide',1512,918],['square',924,1040]]){
 for (const [j,f] of [-1,.16,1.43,3.54,4.38,8].entries()){
  const snap=await capture(w,h,shot(w/h,5+Math.max(f,0),f));
  await snap.webp({quality:j===0||j===5?87:74,effort:5}).toFile(dir+size+'-'+j+'.webp');
 }
}
const cover=await capture(600,600,shot(1,2,-1,0,0,false,true));
await cover.webp({quality:93,alphaQuality:95}).toFile(dir+'dove.webp');
d.destroy();
