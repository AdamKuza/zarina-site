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
