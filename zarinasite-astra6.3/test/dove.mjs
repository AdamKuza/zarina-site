import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDove } from '../dist/cards/dove/bird.js';
import { shot } from '../dist/cards/dove/flight.js';
import { stride } from '../dist/cards/dove/paper.js';

test('Wingtips stay on the page during the launch and the full turn',()=>{
  const pose=makeDove();
  for(const aspect of [.433,.74,1,1.8]) {
    for(let i=0;i<216;i++){
      const s=shot(aspect,6+i/60,i/60);
      const points=pose(s).vertices;
      let edge=0;
      for(let j=0;j<points.length;j+=stride){
        const scale=s.scale/(1-points[j+2]*s.scale*.61);
        const x=(s.x+scale*points[j])*s.zoom+s.shiftX;
        const y=(s.y+scale*points[j+1])*s.zoom+s.shiftY;
        edge=Math.max(edge,Math.abs(x)/aspect,Math.abs(y));
      }
      assert.ok(edge<.5,'Clipped at aspect '+aspect+', frame '+i+': '+edge);
    }
  }
});

test('Miss, cancellation, release on the return pass, pause, replay and keyboard launch',async()=>{
  let now=0, next;
  const elements=new Map();
  class Target extends EventTarget {
    classList=new class extends Set {
      toggle(k,v){if(v)this.add(k);else this.delete(k)}
      remove(...keys){keys.forEach(k=>this.delete(k))}
    }();
    clientWidth=390;clientHeight=844;children=[];style={};
    replaceChildren(){this.children=[]}
    append(node){this.children.push(node)}
    setPointerCapture(){}
  }
  function find(sel){
    if(!elements.has(sel))elements.set(sel,new Target());
    return elements.get(sel);
  }
  const motion=new Target();
  Object.assign(globalThis,{
    document:Object.assign(new Target(),{querySelector:find}),
    window:new Target(),matchMedia:()=>motion,devicePixelRatio:3,
    ResizeObserver:class {observe(){}},Image:Target,
    requestAnimationFrame:fn=>{next=fn; return 1},cancelAnimationFrame:()=>{next=null},
    performance:{now:()=>now}
  });
  const button=find('#hold'),again=find('#again'),controls=find('#controls'),pages=find('#pages');
  again.hidden=true;
  const fire=(type,id=1)=>button.dispatchEvent(Object.assign(new Event(type),{key:' ',pointerId:id,button:0,isPrimary:true}));
  function tick(ms){
    for(let i=0;i<ms;i+=20){
      now+=20;
      const task=next;
      next=null;
      task?.(now);
    }
  }
  await import('../dist/cards/dove/dove.js');
  tick(100);
  assert.equal(pages.children.length,6);
  fire('pointerdown');tick(250);fire('pointerup');
  assert.ok(!controls.inert);
  fire('pointerdown');tick(1400);fire('pointercancel');
  assert.ok(!controls.inert);
  fire('pointerdown');tick(2100);fire('pointerup',2);
  assert.ok(!controls.inert);
  fire('pointerup');
  assert.ok(controls.inert);
  tick(2000);
  document.hidden=true;
  document.dispatchEvent(new Event('visibilitychange'));
  tick(10000);
  assert.ok(again.hidden);
  document.hidden=false;
  document.dispatchEvent(new Event('visibilitychange'));
  tick(6200);
  assert.ok(!again.hidden);
  assert.equal(find('#status').textContent,'Зарина');
  assert.ok(pages.children.at(-1).classList.has('visible'));
  again.dispatchEvent(new Event('click'));
  tick(200);
  assert.ok(again.hidden);
  await new Promise(resolve=>setTimeout(resolve,370));
  tick(100);
  assert.ok(!controls.inert);
  assert.ok(!pages.children.at(-1).classList.has('visible'));
  motion.matches=true;
  fire('keydown');tick(1500);fire('keyup');tick(40);
  assert.ok(!again.hidden);
  assert.equal(find('#status').textContent,'Зарина');
  assert.equal(next,null);
});
