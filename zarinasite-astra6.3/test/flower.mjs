import test from 'node:test';
import assert from 'node:assert/strict';
import { mesh,scene } from '../dist/cards/flower/model.js';

test('Mesh indices and portrait / landscape camera',()=>{
  const {indices,vertices}=mesh();
  assert.ok(Math.max(...indices)<vertices.length/2);
  assert.equal(indices.length%3,0);
  for(const [w,h] of [[390,844],[390,360],[1440,900]]){
    const bud=scene(w,h,0,0), flower=scene(w,h,0,1);
    assert.ok(flower.unit*2<w);
    assert.ok(1.3*bud.unit<h*.5);
    assert.ok(flower.view>bud.view);
  }
});

test('Unlock, pause, replay and reduced motion without WebGPU',async()=>{
  const elements=new Map();
  function find(id){
    if (!elements.has(id))elements.set(id,Object.assign(new EventTarget(),{
      clientWidth:390,clientHeight:844,style:{},hidden:id==='#again',value:'',
      textContent:'',getContext:()=>null,classList:new Set(),focus(){},blur(){}
    }));
    return elements.get(id);
  }
  const motion=new EventTarget();
  const viewport=Object.assign(new EventTarget(),{pageTop:0,height:844,scale:1});
  let pending;
  Object.assign(globalThis,{
    document:Object.assign(new EventTarget(),{querySelector:find}),
    window:Object.assign(new EventTarget(),{visualViewport:viewport}),
    matchMedia:()=>motion,devicePixelRatio:3,
    requestAnimationFrame:fn=>{pending=fn;return 1},
    cancelAnimationFrame:()=>{pending=null}
  });
  const still=find('#still'),input=find('#words'),again=find('#again');
  still.classList.remove=still.classList.delete;
  let now=0;
  function tick(ms) {
    for(let i=0;i<ms;i+=20){
      now+=20;
      const frame=pending;
      pending=null;
      frame?.(now);
    }
  }
  function type(value){
    input.value=value;
    input.dispatchEvent(new Event('input'));
  }
  await import('../dist/cards/flower/flower.js');
  tick(40);
  viewport.height=390;
  viewport.dispatchEvent(new Event('resize'));
  assert.equal(find('main').style.height,'390px');
  type('Я люблю');
  find('form').dispatchEvent(new Event('submit'));
  assert.ok(find('#hint').textContent);
  assert.equal(still.classList.has('open'),false);
  type('Я люблю тебя');
  assert.ok(still.classList.has('open'));
  tick(1000);
  document.hidden=true;
  document.dispatchEvent(new Event('visibilitychange'));
  tick(6000);
  assert.equal(again.hidden,true);
  document.hidden=false;
  document.dispatchEvent(new Event('visibilitychange'));
  tick(5000);
  assert.equal(again.hidden,false);
  assert.match(find('h1').textContent,/Зарина/);
  again.onclick();
  tick(3000);
  assert.equal(input.value,'');
  assert.equal(find('form').inert,false);
  motion.matches=true;
  type('  я  ЛЮБЛЮ тебя!  ');
  tick(20);
  assert.equal(again.hidden,false);
  assert.equal(pending,null);
});
