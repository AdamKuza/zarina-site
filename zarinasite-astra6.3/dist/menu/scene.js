import { createTide } from './tide.js';
import { createGlass } from './glass.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function gallery(canvas) {
  const tide = createTide(canvas);
  const items = [];
  let frame=0, last=0, time=0, dirty=true, activeUntil=0;

  function request() {
    if (!frame && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function resize() {
    dirty=true;
    request();
  }
  const sizes=new ResizeObserver(resize);
  sizes.observe(document.querySelector('main'));
  window.addEventListener('resize',resize);
  window.addEventListener('scroll',resize,{passive:true});
  reduced.addEventListener('change',resize);
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame=last=0;
    } else resize();
  });

  function draw(now) {
    frame=0;
    const still=reduced.matches;
    // Keep input fluid, and lower ambient rendering cost between gestures.
    if(!dirty && !still && now-last < (now<activeUntil?15:32)){
      request();
      return;
    }
    if(last && !still) time+=Math.min(.08,(now-last)/1000);
    last=now;
    if(dirty) {
      for(const item of items) item.bounds=item.link.getBoundingClientRect();
      dirty=false;
    }
    let focus;
    for(const item of items) {
      const {top,bottom,width}=item.bounds;
      if(bottom<0 || top>innerHeight) continue;
      if(!focus || item.changed>focus.changed) focus=item;
      item.paint(time,item.x,item.y,width,still);
    }
    const beat=time%2.6;
    const pulse=still?0:Math.exp(-((beat-.34)**2)/.022)+.64*Math.exp(-((beat-.8)**2)/.046);
    const center=focus ? focus.bounds.top+focus.bounds.height*.5 : innerHeight/2;
    tide(time,center,focus?.bounds.width || 320,focus?.x || 0,focus?.y || 0,pulse);
    if(!still)request();
  }

  return function mount(link) {
    const img=link.querySelector('img');
    const paint=createGlass(link.querySelector('canvas'),img,items.length);
    const item={link,paint,x:0,y:0,changed:0};
    items.push(item);
    img.addEventListener('load',resize);
    sizes.observe(link);
    resize();
    return (x,y)=>{
      item.x=x;item.y=y;item.changed=performance.now();
      activeUntil=item.changed+700;
      request();
    };
  };
}
