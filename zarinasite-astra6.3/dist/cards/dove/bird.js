import { mesh, sin, cos, PI, mix, smooth, min, max } from './paper.js';

const steel=0x5e788e, crown=0x3b586e, slate=0x314757, ash=0x465f74;
const graphite=0x1b2b3d, shadow=0x0b1626, neck=0x284654, claw=0x583f44;
const lerp=(p,q,v)=>[mix(p[0],q[0],v),mix(p[1],q[1],v),mix(p[2],q[2],v)];

// The wing is composed of scored strips. Their chord runs along the body
// while resting, then rotates into the span as the shoulder opens.
export function makeDove() {
  const shape=mesh(4500);
  const {tri,quad}=shape;
  function pose({time,charge,flight,opening,miss=0}) {
    shape.clear();
    shape.set(6);
    const t=max(0,flight), flying=flight>=0;
    const jump=smooth(.04,.31,t), fold=smooth(-.04,.22,t);
    const beat=2*PI*(1.88*t-.45*t*smooth(.3,2.4,t));
    const flap=(u)=>cos(beat-1.14-u*.67);
    const rest=1-jump;
    const crouch=(flying?1:charge)*(1-smooth(.02,.18,t));
    const breath=.014*sin(2.64*time)*rest;
    const peck=(sin(time*1.52)*.016+.041*Math.pow(max(0,cos(time*.93)),16))*rest;
    const pitch=.24*jump+.16*sin(t*1.63)*jump+.69*smooth(.8,2.3,t)+.09*crouch-.04*peck;
    const yaw=-.272+.059*sin(time*1.08)*rest+1.84*smooth(.02,1.52,t)+.33*sin(t*2.35)*jump*(1-smooth(2.3,3.8,t));
    const bank=jump*(.31*sin(t*2.72)* (1-smooth(2,3.8,t))-.17+.1*sin(t*1.5));
    const S=sin(pitch),C=cos(pitch),Y=sin(yaw),X=cos(yaw),B=sin(bank),A=cos(bank);
    // Fold the bird up about the crease at its feet with a small spring at the stop.
    const hinge=(1-opening)*1.47-.073*sin(PI*opening)*smooth(.62,.95,opening);
    const hc=cos(hinge),hs=sin(hinge),thickness=.13+.87*opening;
    const sink=breath-.159*crouch-.061*miss;
    const spread=flying?mix(.36,1,fold):charge*.45;
    function pt(x,y,z,feet=false) {
      if(!feet){
        // Tuck the head into the wind. The bill and eye share this rotation.
        const lean=rest*smooth(.28,.65,y);
        const dx=x-.63,dy=y-.82;
        x+=lean*(.09+.183*dy-.017*dx);
        y-=lean*(.1+.183*dx+.017*dy);
        const lift=smooth(.16,.68,y);
        y+=sink+lift*(.083*crouch-peck+.066*miss);
        x+=lift*(.083*crouch+.33*peck+.023*sin(time*2.5)*rest);
        const h=x*C-y*S;
        y=x*S+y*C;
        x=h;
      }
      const a=x*X+z*Y;
      z=-x*Y+z*X;
      const vertical=B*a+A*y+.85;
      return [A*a-B*y,vertical*hc-z*hs*thickness-.85,vertical*hs+z*thickness*hc];
    }
    function rod(p,q,width,colour,foot=false) {
      const along=Math.abs(q[1]-p[1])>Math.abs(q[0]-p[0]);
      const sides=(v,r)=>Array.from({length:5},(_,i)=>{
        const u=r*cos(i*2*PI/5),z=r*sin(i*2*PI/5);
        return pt(v[0]+(along?u:0),v[1]+(along?0:u),v[2]+z,foot);
      });
      const a=sides(p,width),b=sides(q,width*.69);
      for(let i=0;i<5;i++)quad(a[i],a[(i+1)%5],b[(i+1)%5],b[i],colour);
    }

    // Little folded russet feet tuck up under the breast.
    for(const s of [-1,1]){
      const x=-.02-s*.103,z=.166*s;
      const foot=(dx,dy,dz)=>lerp([x+dx,-.821+dy,z+dz],[-.64+dx*.42,-.372+dy*.39,z+dz*.6],jump);
      const ankle=foot(0,0,0);
      rod([x+.12,-.374+sink,z],ankle,.042,0x925452,true);
      for(const i of [-1,0,1]){
        const mid=foot(.078,.018,i*.056);
        rod(ankle,mid,.031,0x9b5b54,true);
        rod(mid,foot(i===0?.254:.182,-.02,i*.113),.026,0x7d4744,true);
      }
      rod(ankle,foot(-.112,-.018,0),.026,claw,true);
    }
    // A fan of tail feathers, each with a lit ridge.
    for(let i=-3;i<=3;i++){
      const a=i/3;
      const end=-1.91+Math.abs(a)*.22;
      const h=.285+a*.105+a*a*.036+.096*charge-.23*jump+.021*sin(time*4.6+a*2.)*rest;
      const z=a*(.34+.42*jump);
      const root=pt(-.37,-.13,.14*a);
      const width=.109+.044*jump;
      const edge=pt(end+.06,h-.096,z-width),tip=pt(end,h,z),far=pt(end+.045,h+.018,z+width);
      const spine=pt(-1.16,.179+a*.082+a*a*.04-.125*jump,z*.58);
      tri(root,spine,edge,neck);
      tri(spine,tip,edge,steel);
      tri(root,far,spine,graphite);
      tri(spine,far,tip,slate);
    }

    // A single continuous sheet from belly to forehead. The smaller, denser
    // rings around the head define a squared crown and a broad chest.
    const rows=[
      [-.54,.063,.05,.05,shadow],[-.465,.064,.422,.275,graphite],
      [-.29,-.032,.767,.418,neck],[-.036,-.104,1.01,.497,ash],
      [.19,-.048,.98,.478,slate],[.37,.174,.762,.427,neck],
      [.522,.44,.51,.365,0x195060],[.674,.58,.376,.326,0x1e364c],
      [.832,.63,.387,.346,crown],[.997,.631,.33,.298,crown],
      [1.095,.59,.216,.213,crown],[1.127,.59,.049,.063,crown]
    ];
    let prev;
    for(const [y,x,w,d,c] of rows){
      const ring=Array.from({length:14},(_,j)=>{
        const a=j*PI/7;
        const pleat=.078*(1-smooth(.2,.8,y))*sin(1.7*y+.38)*cos(3*a);
        return pt(x+w*cos(a),y+pleat+.038*cos(a)*sin(2.26*y),d*sin(a));
      });
      for(let j=0;j<14;j++){
        const k=(j+1)%14;
        if(prev) {
          tri(prev[j],prev[k],ring[j],c);
          tri(prev[k],ring[k],ring[j],c);
        } else tri(ring[j],ring[k],pt(.063,-.566,0),c);
      }
      prev=ring;
    }
    for(let j=0;j<14;j++) tri(prev[j],prev[(j+1)%14],pt(.59,1.13,0),crown);
    const tip=pt(1.316,.715,0),bridge=pt(.967,.873,0),chin=pt(.916,.658,0);
    for(const s of [-1,1]){
      const base=pt(.948,.766,s*.139);
      tri(base,tip,bridge,0x9eaab6);
      tri(base,tip,chin,0x4c5561);
      tri(bridge,base,chin,0x69798a);
      tri(base,pt(1.221,.742,s*.038),pt(.955,.75,s*.142),0x09131f);
      // A slanted fold overlaps the iris. The eye narrows as the wings tense.
      shape.set(7);
      const eye=(u,v,d=0)=>pt(.765+u,.854+v,(.334-.425*u-.125*v+d)*s);
      function lens(radius,depth,col,offset=0){
        const center=eye(offset,-.01,depth);
        let last=eye(offset+radius,-.01,depth);
        for(let i=1;i<=20;i++){
          const a=i*PI/10;
          const p=eye(offset+radius*cos(a),-.01+radius*sin(a),depth);
          tri(center,last,p,col);
          last=p;
        }
      }
      lens(.106,0,0x07101b);
      lens(.079,.005,0xb63816);
      lens(.062,.009,0xff842e);
      lens(.034,.013,0x160c0c,.012);
      tri(eye(-.025,-.012,.02),eye(-.009,.008,.02),eye(.001,-.018,.02),0xffecbd);
      const lid=.022-.024*charge;
      const left=eye(-.153,lid+.043,.023),right=eye(.139,lid-.061,.023);
      const ridge=eye(-.019,.138,.007);
      tri(left,right,ridge,0x101f2c);
      tri(left,ridge,eye(-.237,.103,-.063),0x466379);
      tri(right,ridge,eye(.129,.079,-.027),0x284057);
      tri(left,right,eye(-.128,lid+.023,.025),0x060b11);
      shape.set(6);
    }

    for(const s of [-1,1]){
      // The wrist follows the shoulder with a phase lag. At the final
      // upstroke it holds a broad V before the paper breaks into lights.
      function wing(p,q) {
        const reach=q[2];
        const f=flap(reach*.56);
        const angle=mix(1.22,.16+.91*f,smooth(.08,.36,t));
        const elevation=mix(angle,.63+.086*sin(t*3),smooth(2.75,3.58,t));
        const bend=elevation+(1-reach/2.5)*.25;
        const open=[q[0],.17+reach*sin(bend)+q[1],.32+reach*cos(bend)];
        const a=lerp(p,open,spread);
        return pt(a[0],a[1],s*a[2]);
      }
      const root=wing([.522,.205,.317],[.368,.04,0]);
      for(let i=0;i<10;i++){
        const a=i/9;
        const length=1.24+1.75*a-.58*a*a;
        const left=-.82-.55*a+.18*a*a;
        const end=-.397-.106*sin(PI*a)+.684*a;
        const high=-.16+.355*a+.095*a*a;
        const height=.451-.127*a;
        const spanX=-1.13+1.69*a;
        const side=(u,h=0)=>wing([left+.11*u,high+.075*u+h,height+.061*h],
          [spanX+.151*u,.049+h*.59,length-.178*u*u]);
        const l=side(-1),r=side(1),point=wing([left-.133,high+.033,height],[spanX,.064,length+.108]);
        const mid=wing([end,.011+.23*a,.491-.061*a],[spanX*.61,.15,.68*length]);
        tri(root,mid,l,ash);
        tri(l,mid,point,steel);
        tri(root,r,mid,neck);
        tri(mid,r,point,i%2?graphite:0x314354);
      }
      // The covert feathers overlap the bases of the longer flight feathers.
      const ridge=wing([.13,.09,.647],[.08,.22,.38]);
      const peak=wing([.322,.386,.385],[.491,.096,.43]);
      const upper=wing([-.35,.418,.511],[.47,.11,1.08]);
      const shoulder=wing([.581,.069,.327],[.31,-.034,.01]);
      const low=wing([.26,-.227,.438],[-.38,.064,.11]);
      const back=wing([-.319,-.299,.515],[-.81,.08,.6]);
      tri(peak,root,shoulder,steel);
      tri(ridge,peak,shoulder,crown);
      tri(ridge,shoulder,low,ash);
      tri(ridge,low,back,graphite);
      tri(ridge,peak,upper,0x7394a6);
      tri(root,peak,upper,crown);
      let last=back;
      for(let i=1;i<=6;i++){
        const a=i/6;
        const edge=wing([-.32-.73*sin(a*2.78),-.298+.69*a,.574-.044*a],
          [-.72+1.1*a,.12, .58+.64*sin(a*1.98)]);
        const tip=wing([-.49-.74*sin((a-.08)*2.78),-.293+.69*(a-.08),.559],
          [-.87+1.26*a,.095,.77+.69*sin((a-.08)*1.98)]);
        tri(ridge,last,tip,i<3?neck:steel);
        tri(ridge,tip,edge,i<3?graphite:ash);
        last=edge;
      }
      tri(last,ridge,upper,steel);
    }
    return shape;
  }
  return pose;
}
