import { mesh, seeded, mix, sin, cos, sqrt, PI, min, max, framing } from './paper.js';

// Positions on the open page are in screen heights. Each paper layer has its
// own distance to the camera, so the layers separate as it moves.
export function city(aspect) {
  const page=mesh(92000), rand=seeded(5006);
  const {quad,tri}=page;
  const {span,floor}=framing(aspect);
  const extent=min(aspect*.57,1.9);
  function rect(x,y,w,h,z,col,bottom=col) {
    quad([x,y,z],[x+w,y,z],[x+w,y-h,z],[x,y-h,z],col,bottom);
  }

  function cloud(x,y,w,h,z,light,ink,shade) {
    const puffs=[[.24,.39,.2],[.4,.75,.22],[.55,1,.18],[.69,.67,.15],[.81,.31,.18]];
    page.set(2,z,x,y);
    let last=0;
    for(let i=1;i<=88;i++){
      const u=i/88;
      let v=.05*sin(PI*u);
      for(const [mid,r,s] of puffs) v=max(v,r*sqrt(max(0,1-((u-mid)/s)**2)));
      const a=x+w*(i-1)/88,b=x+w*u;
      const ya=y+last*h,yb=y+v*h;
      quad([a,ya,z],[b,yb,z],[b,y,z],[a,y,z],ink,shade);
      quad([a,ya,z-.002],[b,yb,z-.002],[b,yb-.0014,z-.002],[a,ya-.0014,z-.002],light);
      last=v;
    }
  }
  for(const s of [-1,1]) {
    const left=s<0;
    const edge=s*span*.39;
    for(let j=0;j<3;j++){
      const x=edge+s*span*.43*j;
      const w=min(.52,span*.6);
      cloud(x-.47*w,left?.156:.085,w,.078,14,0xb6b8eb,0x6979bf,0x4c5ea7);
      cloud(x-.44*w,left?.133:.063,w*.91,.06,13.8,0xa7b4f0,0x435ca6,0x394994);
      cloud(x-.53*w,left?.062:.015,w*1.12,.071,13.4,0xe4bfdb,0xa486c0,0x726ab0);
    }
    if(left) cloud(-span*.52-.24,.246,.35,.052,14.4,0x799ee6,0x374f96,0x243b80);
  }

  // A folded crescent, with the two arcs meeting at the points.
  const mx=span*.228,my=.272,r=min(.087,span*.144);
  page.set(3,5,mx,my);
  const moonPoint=(t,inside,z)=>{
    const a=inside?1.31: .96;
    const angle=a+(2*PI-2*a)*t;
    const px=inside?.35+.848*cos(angle):cos(angle);
    const py=(inside?.848:1)*sin(angle);
    return [mx+r*(px*.87+py*.493),my+r*(py*.87-px*.493),z];
  };
  page.set(8,5,mx,my);
  rect(mx-r*.22,3,.00075,3-my-r*.78,12.12,0xbea987);
  page.set(3,5,mx,my);
  for(let i=0;i<60;i++){
    const a=moonPoint(i/60,false,12),b=moonPoint((i+1)/60,false,12);
    const c=moonPoint((i+1)/60,true,12),d=moonPoint(i/60,true,12);
    quad(...[a,b,c,d].map(([x,y])=>[x-.002,y-.003,12.01]),0xdd9759);
    const m=[mx-r*.36,my+r*.12,11.985];
    const center=(p,q)=>[mix(p[0],q[0],.46),mix(p[1],q[1],.46),m[2]];
    const A=center(a,d),B=center(b,c);
    quad(a,b,B,A,0xfffcde,0xffe399);
    quad(A,B,c,d,0xffcf79,0xffefb8);
  }
  function star(x,y,r,z,tether) {
    const swing=rand()*12;
    page.set(8,swing,x,y);
    if(tether) rect(x-.00028,3,.00056,3-y,z+.02,0xc0ad92);
    page.set(3,swing,x,y);
    const point=i=>{
      const a=i*PI/5;
      return [x+r*sin(a)*(i%2?.46:1),y+r*cos(a)*(i%2?.46:1),z];
    };
    for(let i=0;i<10;i++)
      tri([x,y,z-.012],point(i),point(i+1),i%2?0xffdc91:0xfff2c8,i%2?0xffc475:0xfff8d5,i%2?0xefaa60:0xffdf8f);
  }
  for (const [x,y,size] of [[-.342,.305,.027],[-.206,.381,.015],[-.054,.244,.019],[.39,.358,.018],[.106,.394,.012],[-.46,.194,.013],[.425,.143,.013]]) {
    star(x*span,y,size*min(1,span*1.56),10+rand()*1.5,true);
  }
  for(let i=0;i<34;i++){
    const x=(rand()-.5)*3,y=rand()*1.42+.04;
    if(Math.hypot(x-mx,y-my)>.134) star(x,y,.003+rand()*.007,11.7,false);
  }

  // Make a vertical crease between the lit and unlit faces of each tower.
  const inks=[
    [0x9384be,0x756da7,0x5d5592,0xecbbd1],
    [0x6461a2,0x484985,0x373a78,0xb6a3d8],
    [0x414e93,0x293670,0x212858,0x878fcf],
    [0x28366b,0x172050,0x11163d,0x646fa8],
    [0x172855,0x101539,0x090f2c,0x444e88]
  ];
  function tower(x,top,w,z,layer,spire=0) {
    const [lit,dark,base,rim]=inks[layer];
    const side=x>0?1:-1;
    const colWidth=layer<2?.0085:.013;
    const rowHeight=colWidth*(1.16+rand()*.6);
    const split=side*(rand()*.19+.08);
    const slope=side*(.04+rand()*.092);
    const shift=rand();
    page.set(1,shift,layer,x);
    function block(t,width,h,windows=true,cap=false) {
      const corners=[-.5,split,.5];
      for(let f=0;f<2;f++) {
        const bright=(f===0)===(side>0);
        const u=corners[f],v=corners[f+1];
        const dy=n=>slope*n*width-Math.abs(n-split)*.078*width;
        const P=(n,k,offset=0)=>[x+n*width,t+dy(n)-k,z+Math.abs(n-split)*width*.9+offset];
        const strip=(a,b,k,l,color,end=color,offset=-.003)=>quad(P(a,k,offset),P(b,k,offset),P(b,l,offset),P(a,l,offset),color,end);
        strip(u,v,0,h,bright?lit:dark,base,0);
        strip(u,v,0,.0016,bright?rim:lit);
        if(layer>=2) strip(u,u+.012,0,h,rim,dark);
        if(cap){
          strip(u,v,.003,.005,bright?0xffcf97:rim);
          strip(u,v,.008,.01,dark);
        }
        if(!windows) continue;
        const n=max(1,Math.floor(width*(v-u)/colWidth));
        const spacing=(v-u)/n;
        const rows=min(36,Math.floor(h/rowHeight));
        const tall=spire || shift<.35;
        for(let i=0;i<n;i++){
          const a=u+spacing*(i+(tall?.36:.24)),b=a+spacing*(tall?.28:.49);
          if(spire || (layer>=3 && shift<.27)) strip(a,b,.006,h,bright?dark:base,base);
          for(let k=0;k<rows;k++){
            const l=.007+rowHeight*k;
            if(l>h-.004 || rand()<(layer===0?.8:.47)) continue;
            const warm=rand();
            const c=warm<.26?0xffedb5:warm<.64?0xffb779:warm<.82?0xefa075:0x9cbaef;
            page.set(4,shift,layer,rand()*6.28);
            strip(a,b,l,l+rowHeight*(tall?.58:.32),c,c,-.006);
          }
          page.set(1,shift,layer,x);
        }
      }
    }
    block(top,w,top+.48,true,spire);
    if(spire) {
      let t=top;
      for(let j=1;j<=3;j++){
        const step=w*(j===3?.24:.16);
        t+=step;
        block(t,w*(1-j*.21),step+.002,true,true);
      }
      const tip=t+w*.32;
      tri([x-w*.17,t,z],[x,tip,z],[x,t,z-.02],lit,rim,lit);
      tri([x+w*.17,t,z],[x,tip,z],[x,t,z-.02],dark,lit,dark);
      rect(x-.0009,tip+w*.38,.0018,w*.42,z-.01,0xffde9d);
      rect(x-.0016,tip+w*.38,.0032,.0033,z-.02,0xff995d);
    } else if(shift<.52) {
      block(top+w*.096,w*.59,w*.13,false);
      if(shift<.22) rect(x,top+w*.36,.001,w*.34,z+.01,lit);
    }
  }
  for(let layer=0;layer<5;layer++){
    const z=[9.4,8.1,6.6,5.1,3.8][layer];
    const wBase=[.035,.056,.079,.094,.133][layer]*min(1,.54+span*.49);
    for(let x=-extent-.15;x<extent+.14;){
      const w=wBase*(.65+.65*rand());
      const sides=min(1,Math.abs(x)/span*2.7);
      const h=[-.034,-.064,-.096,-.18,-.265][layer]+(.052+layer*.024)*rand()+.085*sides;
      tower(x,h,w,z+rand()*.34,layer);
      x+=w*.89;
    }
  }
  const scale=min(1,.46+span*.62);
  tower(-span*.325,.085,.116*scale,5.83,2,1);
  tower(span*.353,.038,.103*scale,5.7,2,1);
  tower(span*.473,-.014,.133*scale,4.55,3);
  tower(-span*.477,-.048,.144*scale,4.23,3);
  tower(span*.212,-.068,.086*scale,4.54,3);
  tower(-span*.238,-.107,.11*scale,4.4,3);
  tower(-span*.575,.032,.115,5.63,2,1);
  tower(span*.62,.088,.146,5.82,2,1);

  // The roof is one pop-up flap with scored joints, gilded edges and a fascia.
  const roofY=(x,k)=>floor+.043-k-.046*x-.089*Math.abs(x-.16);
  const corner=(x,k,d=0)=>[x,roofY(x,k),1.25-min(k,.157)*1.84-d];
  function band(a,b,from,to,c1,c2=c1,d=0) {
    quad(corner(a,from,d),corner(b,from,d),corner(b,to,d),corner(a,to,d),c1,c2);
  }
  page.set(5);
  for (const [a,b] of [[-2.6,.16],[.16,2.6]]) {
    band(a,b,0,.151,0x9b94bc,0x444e82);
    band(a,b,.151,.17,0x3e4579,0x2d3460);
    band(a,b,.17,.19,0x111934,0x29345e);
    band(a,b,.19,.95,a<0?0x19234a:0x121939,0x070b24);
    for(const k of [.001,.15,.166,.19,.198])
      band(a,b,k,k+.0016,k===.15?0xf9cb94:0x8384ac,0x737bb3,.006);
  }
  for(let i=-16;i<17;i++){
    const x=.16+i*.184;
    const x2=x+.091*i;
    const crease=(d,c)=>quad(corner(x+d,0,.005),corner(x+.002+d,0,.005),corner(x2+.002+d,.15,.005),corner(x2+d,.15,.005),c);
    crease(0,0x313d6d);crease(.002,0xb9b3d3);
    band(x2,x2+.003,.19,.85,0x080d29,0x101739,.006);
    band(x2+.003,x2+.005,.19,.85,0x3f4a79,0x141b3c,.006);
  }
  return page;
}
