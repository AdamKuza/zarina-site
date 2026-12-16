export const { sin, cos, PI, max, min, abs, sqrt } = Math;
export const clamp = x => min(1, max(0, x));
export const mix = (a,b,t) => a+(b-a)*t;
export const smooth = (a,b,v) => {const t=clamp((v-a)/(b-a)); return t*t*(3-2*t)};
export function seeded(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

export const stride=8;
export function mesh(capacity) {
  let data=new Float32Array(capacity*stride);
  let length=0, type=0, id=0, param=0, extra=0;
  function vertex(p,c) {
    if (length===data.length) {
      const next=new Float32Array(data.length*2);
      next.set(data);
      data=next;
    }
    data[length++]=p[0]; data[length++]=p[1]; data[length++]=p[2];
    data[length++]=c;
    data[length++]=type; data[length++]=id; data[length++]=param; data[length++]=extra;
  }
  function tri(a,b,c,col,mid=col,end=col) {
    vertex(a,col); vertex(b,mid); vertex(c,end);
  }
  function quad(a,b,c,d,col,low=col) {
    tri(a,b,c,col,col,low);
    tri(a,c,d,col,low,low);
  }
  return {
    tri,quad,
    set(t,s=0,p=0,e=0){type=t;id=s;param=p;extra=e},
    clear(){length=0},
    get count(){return length/stride},
    get vertices(){return data.subarray(0,length)}
  };
}

export function framing(aspect) {
  const size=min(.169,aspect*.223);
  return {size, floor: -.85*size - .003, span:min(aspect,1.66)};
}
