import { mesh, seeded, min, max, framing } from './paper.js';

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

  // Backlit roofs recede towards the gap between towers.
  const inks=[
    [0x345268,0x243b51,0x1e3448,0x52728a],
    [0x223d54,0x172b3b,0x132339,0x415b73],
    [0x162c41,0x0b1626,0x081627,0x485f74],
    [0x102030,0x060e19,0x040c16,0x2a4157],
    [0x0a1521,0x030912,0x020712,0x22384f]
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
          strip(u,v,.003,.005,bright?0x6593a5:rim);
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
            if(l>h-.004 || rand()<(layer===0?.86:.64)) continue;
            const warm=rand();
            const c=warm<.12?0xeba668:warm<.58?0x456479:warm<.94?0x6a9bb5:0xb6d8dd;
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
      rect(x-.0009,tip+w*.38,.0018,w*.42,z-.01,0x536d82);
      page.set(4,shift,layer,0);
      rect(x-.0021,tip+w*.38,.0042,.0038,z-.02,0xff2e26);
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
  tower(-span*.354,.132,.116*scale,5.83,2,1);
  tower(span*.416,.021,.103*scale,5.7,2,1);
  tower(span*.536,.093,.133*scale,4.55,3);
  tower(-span*.51,.027,.144*scale,4.23,3);
  tower(span*.212,-.068,.086*scale,4.54,3);
  tower(-span*.238,-.107,.11*scale,4.4,3);
  tower(-span*.575,.145,.115,5.63,2,1);
  tower(span*.62,.18,.146,5.82,2,1);

  // The roof is one pop-up flap with scored joints, rain-darkened edges and a fascia.
  const roofY=(x,k)=>floor+.043-k-.046*x-.089*Math.abs(x-.16);
  const corner=(x,k,d=0)=>[x,roofY(x,k),1.25-min(k,.157)*1.84-d];
  function band(a,b,from,to,c1,c2=c1,d=0) {
    quad(corner(a,from,d),corner(b,from,d),corner(b,to,d),corner(a,to,d),c1,c2);
  }
  page.set(5);
  for (const [a,b] of [[-2.6,.16],[.16,2.6]]) {
    band(a,b,0,.151,0x293f51,0x0e1a29);
    band(a,b,.151,.17,0x132232,0x0a1520);
    band(a,b,.17,.19,0x050914,0x0e1a28);
    band(a,b,.19,.95,a<0?0x0a131f:0x080f19,0x01050b);
    for(const k of [.001,.15,.166,.19,.198])
      band(a,b,k,k+.0016,k===.15?0x4d6374:0x253546,0x263344,.006);
  }
  for(let i=-16;i<17;i++){
    const x=.16+i*.184;
    const x2=x+.091*i;
    const crease=(d,c)=>quad(corner(x+d,0,.005),corner(x+.002+d,0,.005),corner(x2+.002+d,.15,.005),corner(x2+d,.15,.005),c);
    crease(0,0x040812);crease(.002,0x3d5365);
    band(x2,x2+.003,.19,.85,0x02050a,0x040913,.006);
    band(x2+.003,x2+.005,.19,.85,0x152436,0x070e14,.006);
  }
  return page;
}
