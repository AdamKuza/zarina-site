'use strict';
function hueDescription(hue){
 const names=['красный','оранжевый','жёлтый','салатовый','зелёный','мятный','бирюзовый',
              'голубой','синий','фиолетовый','пурпурный','розовый'];
 return names[Math.round(hue/30)%12]+', '+hue+'°';
}
function setupPalette(changeColors){
 const panel=$('#palette'),picker=$('#hue'),tabs=[$('#calm'),$('#charged')];
 const storageKey='zarina.hues.1';
 let hues=originalHues.slice();
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey));
  if(Array.isArray(saved)&&saved.length===2&&saved.every(h=>Number.isInteger(h)&&h>=0&&h<=360))hues=saved;
 }catch{} // Private browsing can restrict storage. Editing still works.
 function save(){
  try{localStorage.setItem(storageKey,JSON.stringify(hues))}catch{}
 }
 const tube=makeTube($('#tube'));
 let active=0,dirty=true,drag=null,previewStart=-Infinity,previewEnd=-Infinity;
 let pair=[];
 function preview(){
  const now=performance.now();
  if(!active){previewEnd=-Infinity;return}
  // Resume from the current level if another edit arrives during the drain.
  if(now>previewEnd)previewStart=now-430*clamp((previewEnd+600-now)/600);
  previewEnd=now+1400;
 }
 function update(){
  if(hues.some((h,i)=>h!==pair[i]?.hue)){
   pair=hues.map((h,i)=>pair[i]?.hue===h?pair[i]:pigment(h));
   pair.forEach((p,i)=>{
    const style=tabs[i].style;
    style.setProperty('--ink',cssRGB(p.accent));
    style.setProperty('--body',cssRGB(p.glow));
    style.setProperty('--deep',cssRGB(p.glass.deep.map(x=>x*330)));
   });
   changeColors(pair);
  }
  const selected=pair[active];
  picker.setAttribute('aria-valuetext',hueDescription(selected.hue));
  tube.color(selected);
  dirty=false;
 }
 function select(index){
  active=index;
  picker.value=String(hues[index]);
  tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)));
  picker.setAttribute('aria-label',active?'Цвет при удержании':'Цвет в покое');
  preview();
  update();
 }
 tabs.forEach((tab,i)=>tab.onclick=()=>select(i));
 $('#defaults').onclick=()=>{
  hues=originalHues.slice();
  select(0);save();
 };
 picker.oninput=()=>{
  hues[active]=Number(picker.value);
  dirty=true;
  preview();
 };
 picker.onchange=save;
 picker.onpointerdown=e=>{
  if(!e.isPrimary||e.button)return;
  drag=e.pointerId;
  preview();
 };
 function end(e){
  if(e&&e.pointerId!==drag)return;
  if(drag!==null){drag=null;preview();save()}
 }
 addEventListener('pointerup',end);
 addEventListener('pointercancel',end);
 addEventListener('blur',()=>end());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)end()});
 picker.oncontextmenu=e=>e.preventDefault();
 const toggle=$('#colorsButton');
 let open=false;
 function show(value){
  open=value;
  toggle.setAttribute('aria-expanded',String(open));
  panel.inert=!open;
  if(!open){end();previewEnd=-Infinity}
 }
 toggle.onclick=()=>show(!open);
 addEventListener('keydown',e=>{
  if(open&&e.key==='Escape'){show(false);toggle.focus({preventScroll:true})}
 });
 select(0);
 show(false);
 return {
  owns:e=>drag===e.pointerId||!!e.target&&(toggle.contains(e.target)||panel.contains(e.target)),
  frame(now,hidden,charge){
   if(dirty)update();
   if(toggle.inert!==hidden)toggle.inert=hidden;
   if(panel.inert!==(hidden||!open))panel.inert=hidden||!open;
   if(hidden||!open){previewEnd=-Infinity;return 0}
   tube.draw(now,drag!==null);
   if(charge>0||!active||previewEnd===-Infinity)return 0;
   if(drag!==null)previewEnd=now+1400;
   if(reduce)return now<previewEnd?1:0;
   return smooth((now-previewStart)/430)*smooth((previewEnd+600-now)/600);
  }
 };
}
