import { mesh, sin, cos, PI, mix, smooth, min, max } from './paper.js';

const cream=0xfff9e9, snow=0xfffef9, pearl=0xf2eedf, pale=0xefeef5;
const lilac=0xd6d6ee, shadow=0xadb4d9, neck=0xe6e6fa, amber=0xe88c44;
const plus=(p,q)=>[p[0]+q[0],p[1]+q[1],p[2]+q[2]];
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
    const peck=(sin(time*1.52)*.042+.14*Math.pow(max(0,cos(time*.93)),16))*rest;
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
        const lift=smooth(.16,.84,y);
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

    // Little folded copper feet tuck up under the breast.
    for(const s of [-1,1]){
      const x=-.02-s*.103,z=.166*s;
      const foot=(dx,dy,dz)=>lerp([x+dx,-.821+dy,z+dz],[-.64+dx*.42,-.372+dy*.39,z+dz*.6],jump);
      const ankle=foot(0,0,0);
      rod([x+.12,-.374+sink,z],ankle,.042,0xd78854,true);
      for(const i of [-1,0,1]){
        const mid=foot(.078,.018,i*.056);
        rod(ankle,mid,.031,0xe69958,true);
        rod(mid,foot(i===0?.254:.182,-.02,i*.113),.026,0xf2a257,true);
      }
      rod(ankle,foot(-.112,-.018,0),.026,amber,true);
    }
    // A fan of tail feathers, each with a lit ridge.
    for(let i=-3;i<=3;i++){
      const a=i/3;
      const end=-1.91+Math.abs(a)*.22;
      const h=.33+a*.154+a*a*.055+.096*charge-.26*jump;
      const z=a*(.34+.42*jump);
      const root=pt(-.37,-.13,.14*a);
      const width=.109+.044*jump;
      const edge=pt(end+.06,h-.087,z-width),tip=pt(end,h,z),far=pt(end+.045,h-.011,z+width);
      const spine=pt(-1.16,.179+a*.082+a*a*.04-.125*jump,z*.58);
      tri(root,spine,edge,neck);
      tri(spine,tip,edge,cream);
      tri(root,far,spine,lilac);
      tri(spine,far,tip,pearl);
    }

    // A single continuous sheet from belly to forehead. The smaller, denser
    // rings around the head keep a gentle silhouette next to the deep folds.
    const rows=[
      [-.54,.063,.05,.05,shadow],[-.465,.064,.422,.275,lilac],
      [-.29,-.032,.767,.418,neck],[-.036,-.104,1.01,.497,pale],
      [.19,-.048,.98,.478,cream],[.37,.174,.746,.411,pearl],
      [.522,.44,.49,.332,pale],[.674,.58,.376,.326,cream],
      [.832,.63,.387,.346,snow],[.997,.631,.33,.298,snow],
      [1.124,.61,.194,.198,cream],[1.166,.59,.049,.063,cream]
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
    for(let j=0;j<14;j++) tri(prev[j],prev[(j+1)%14],pt(.59,1.17,0),snow);
    const tip=pt(1.295,.735,0),bridge=pt(.967,.873,0),chin=pt(.916,.658,0);
    for(const s of [-1,1]){
      const base=pt(.948,.766,s*.139);
      tri(base,tip,bridge,0xffbb60);
      tri(base,tip,chin,0xeb8742);
      tri(bridge,base,chin,0xde8e46);
      tri(base,pt(1.221,.742,s*.038),pt(.955,.75,s*.142),0x995435);
      // Layered paper eye, ink pupil and tiny specular catchlight.
      shape.set(7);
      function disc(cx,cy,depth,r,col){
        const eye=(u,v)=>pt(cx+u,cy+v,(depth-.43*u-.125*v)*s);
        const center=eye(0,0);
        let last=eye(r,0);
        for(let i=1;i<=16;i++){
          const a=i*PI/8;
          const p=eye(r*cos(a),r*sin(a));
          tri(center,last,p,col);
          last=p;
        }
      }
      disc(.775,.862,.318,.078,0xe4b276);
      disc(.775,.862,.322,.066,0x151932);
      disc(.79,.888,.322,.018,0xfffefa);
      disc(.755,.839,.342,.007,0x909bc2);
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
        tri(root,mid,l,pale);
        tri(l,mid,point,cream);
        tri(root,r,mid,neck);
        tri(mid,r,point,i%2?lilac:0xe4e4f3);
      }
      // The covert feathers overlap the bases of the longer flight feathers.
      const ridge=wing([.13,.09,.647],[.08,.22,.38]);
      const peak=wing([.322,.386,.385],[.491,.096,.43]);
      const upper=wing([-.35,.418,.511],[.47,.11,1.08]);
      const shoulder=wing([.581,.069,.327],[.31,-.034,.01]);
      const low=wing([.26,-.227,.438],[-.38,.064,.11]);
      const back=wing([-.319,-.299,.515],[-.81,.08,.6]);
      tri(peak,root,shoulder,cream);
      tri(ridge,peak,shoulder,snow);
      tri(ridge,shoulder,low,pale);
      tri(ridge,low,back,lilac);
      tri(ridge,peak,upper,0xfffaeb);
      tri(root,peak,upper,snow);
      let last=back;
      for(let i=1;i<=6;i++){
        const a=i/6;
        const edge=wing([-.32-.73*sin(a*2.78),-.298+.69*a,.574-.044*a],
          [-.72+1.1*a,.12, .58+.64*sin(a*1.98)]);
        const tip=wing([-.49-.74*sin((a-.08)*2.78),-.293+.69*(a-.08),.559],
          [-.87+1.26*a,.095,.77+.69*sin((a-.08)*1.98)]);
        tri(ridge,last,tip,i<3?neck:cream);
        tri(ridge,tip,edge,i<3?lilac:pale);
        last=edge;
      }
      tri(last,ridge,upper,cream);
    }
    return shape;
  }
  return pose;
}
