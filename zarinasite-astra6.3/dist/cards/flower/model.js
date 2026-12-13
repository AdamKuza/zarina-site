import { petalVertex, petalFragment } from './petals.js';
import { quad, lake } from './lake.js';
import { dustVertex, dustFragment } from './dust.js';

const common=`#version 300 es
precision highp float;
uniform float t, progress, turn, view, unit, center;
uniform vec2 size;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec4 project(vec3 p){
  float s=sin(view),c=cos(view);
  float z=p.z*c+p.y*s;
  float zoom=1./(1.-z*.094);
  return vec4(vec2(p.x*zoom,(p.y*c-p.z*s)*zoom-.18)/1.12,-z*.5,1.);
}
`;
export const programs = [[petalVertex,petalFragment],[quad,lake],[dustVertex,dustFragment]]
  .map(pair=>pair.map(shader=>common+shader));
export function scene(w,h,t,progress,look=0) {
  const opening=progress*progress*(3-2*progress);
  const unit=Math.min(w*.469,h*.336);
  return {
    size:[w,h],unit,t,progress,
    view:.14+.84*opening+.021*Math.sin(t*.83),
    turn:.14*Math.sin(t*.41)+.55*opening+look*.28,
    center:(-.104+.363*opening+.009*Math.sin(1.48*t))
  };
}

export const petals=48;
export function mesh(){
  const columns=26, rows=32;
  const vertices=[], indices=[];
  for(let y=0;y<=rows;y++){
    for(let x=0;x<=columns;x++){
      vertices.push(2*x/columns-1,y/rows);
      const i=y*(columns+1)+x, j=i+columns+1;
      if(x<columns && y<rows)indices.push(i,j,i+1,i+1,j,j+1);
    }
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}
