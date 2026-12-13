'use strict';
// Flowing layers of noise displace a field of heat around both lobes.
let flame,fc,pixels,noiseMap,columns,noiseRows;
function prepareFire(){
 flame=surface(224,192);fc=flame.getContext('2d');
 pixels=fc.createImageData(flame.width,flame.height);
 noiseMap=new Float32Array(256*256);
 for(let i=0;i<noiseMap.length;i++)noiseMap[i]=random()-.5;
 columns=Array.from({length:flame.width},(_,i)=>{
  const x=(i-flame.width/2)/(flame.width/1.4);
  const a=floor(x*6),b=floor(x*15);
  return {x,a,b,u:smooth(x*6-a),v:smooth(x*15-b),fade:clamp((.7-Math.abs(x))*10)};
 });
 noiseRows=frequencies.map(()=>new Float64Array(96));
}
const frequencies=[1,1.75,1.3,2,4];
let lastFire=-Infinity;
// x stays within ±.7 plus curl of at most .1095. Even the finest
// octave (54x) only uses columns -44..45. Interpolate each pair once.
const radii=[6,12,10,23,45];
function noise(x,row){
 const a=floor(x),u=x-a;
 return mix(row[a+48],row[a+49],u*u*(3-2*u));
}
function refreshFire(t,amount){
 if(!flame)prepareFire();
 const [large,small,low,mid,high]=noiseRows;
 const {width,height}=flame;
 const data=pixels.data,scale=width/1.4;
 const radius=.19+.184*amount;
 for(let j=0,k=0;j<height;j++){
  const y=j/scale-.9,flow=y*4+t*2.7;
  const vertical=((y+.115)*.66)**2,curlStrength=min(1,-y+.4);
  const opacity=255*clamp((.26-y)*4)*clamp(j/15);
  for(let layer=0;layer<frequencies.length;layer++){
   const sampleY=flow*frequencies[layer],row=floor(sampleY),v=sampleY-row;
   const values=noiseRows[layer],n=radii[layer],weight=v*v*(3-2*v);
   for(let x=-n;x<=n;x++){
    const index=(row*256+x)&65535;
    values[x+48]=mix(noiseMap[index],noiseMap[(index+256)&65535],weight);
   }
  }
  for(let i=0;i<width;i++,k+=4){
   const col=columns[i],x=col.x;
   const curl=mix(large[col.a+48],large[col.a+49],col.u)*.165+
              mix(small[col.b+48],small[col.b+49],col.v)*.054;
   const a=x+curl*curlStrength;
   const dist=Math.sqrt(((Math.abs(a)-.225)*1.24)**2+vertical);
   // The remaining three layers can add at most .43 * .45 to the radius.
   if(dist>radius+.194){data[k+3]=0;continue}
   const v=noise(a*11,low)*.51+noise(a*27,mid)*.24+noise(a*54,high)*.11;
   const h=(radius-dist+v*.45)*5;
   data[k]=255*clamp(h*4);data[k+1]=255*clamp(h*1.55-.18);data[k+2]=185*clamp(h*1.7-.85);
   if(fireRamp){
    // Heat runs from red to yellow to a white core in the source field.
    const [base,tip]=fireRamp,red=data[k]-data[k+1],gold=data[k+1]-data[k+2],white=data[k+2];
    for(let i=0;i<3;i++)data[k+i]=white+red*base[i]+gold*tip[i];
   }
   data[k+3]=opacity*smooth(h*3)*col.fade;
  }
 }
 fc.putImageData(pixels,0,0);
 lastFire=t;
}
function fireField(t,amount){
 // Reuse the heat map between updates. Glow and placement still animate every frame.
 if(t-lastFire>=1/30-.001)refreshFire(t,amount);
 ctx.globalAlpha=amount;ctx.drawImage(flame,-S*.7,-S*.9,S*1.4,S*1.2);
}
