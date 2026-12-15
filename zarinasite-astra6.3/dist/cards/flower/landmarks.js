const STONE=0, CUT_STONE=1, INLAY=2, IRON=3, BRONZE=4, LANTERN=5, ENAMEL=6;
const BODY=0, HEAD=1;
export const walkerCount=2;
export const walkerJoints=14;
export const landmarkLayout={
  arrayStride:32,
  attributes:[
    {shaderLocation:0,format:'float32x3',offset:0},
    {shaderLocation:1,format:'float32x3',offset:12},
    {shaderLocation:2,format:'float32x2',offset:24}
  ]
};

const TAU=Math.PI*2;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>a.map(v=>v/Math.hypot(...a));

function sculpture() {
  const vertices=[];
  function face(points,material,joint) {
    const normal=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    for(let i=1;i<points.length-1;i++){
      for(const p of [points[0],points[i],points[i+1]]) vertices.push(...p,...normal,material,joint);
    }
  }
  function shell(rings,material,joint) {
    face(rings[0],material,joint);
    for(let row=1;row<rings.length;row++){
      const before=rings[row-1],after=rings[row];
      for(let i=0;i<before.length;i++){
        const j=(i+1)%before.length;
        face([before[i],after[i],after[j],before[j]],material,joint);
      }
    }
    face([...rings.at(-1)].reverse(),material,joint);
  }
  // Polygon profiles keep the hard edges of cut stone and hammered metal.
  function loft(origin,sections,material,joint=BODY,sides=8,yaw=Math.PI/sides) {
    const rings=sections.map(([y,xRadius,zRadius,dx=0,dz=0])=>
      Array.from({length:sides},(_,i)=>{
        const angle=i*TAU/sides+yaw;
        return [origin[0]+dx+xRadius*Math.cos(angle),origin[1]+y,origin[2]+dz+zRadius*Math.sin(angle)];
      }));
    shell(rings,material,joint);
  }
  function block(x,y,z,w,h,d,material,joint=BODY) {
    const profile=[[-1,-1],[1,-1],[1,1],[-1,1]];
    shell([y,y+h].map(level=>profile.map(([u,v])=>[x+u*w/2,level,z+v*d/2])),material,joint);
  }
  function rod(a,b,base,tip,material,joint=BODY,sides=6) {
    const along=unit(sub(b,a));
    const across=unit(cross(Math.abs(along[1])>.86?[1,0,0]:[0,1,0],along));
    const other=cross(across,along);
    shell([[a,base],[b,tip]].map(([p,r])=>Array.from({length:sides},(_,i)=>{
      const angle=i*TAU/sides;
      return p.map((v,j)=>v+r*(across[j]*Math.cos(angle)+other[j]*Math.sin(angle)));
    })),material,joint);
  }
  return {face,loft,block,rod,finish:()=>new Float32Array(vertices)};
}

function sentinel() {
  const {loft,block,rod,finish}=sculpture();
  // Four jointed legs beneath a low, armored lantern carrier.
  loft([0,0,0],[[-.25,.18,.33],[-.17,.30,.52],[.08,.38,.55],[.23,.29,.49],[.30,.17,.35]],IRON);
  loft([0,0,0],[[.13,.37,.53],[.20,.36,.51],[.27,.28,.41]],BRONZE);
  loft([0,0,-.12],[[.27,.25,.31],[.33,.23,.27],[.39,.12,.19]],IRON);
  loft([0,0,-.12],[[.33,.23,.27],[.35,.20,.25]],ENAMEL);
  for(const side of [-1,1]){
    for(const z of [-.35,.31]){
      rod([side*.22,-.065,z],[side*.365,-.065,z],.145,.104,BRONZE);
      rod([side*.36,-.065,z],[side*.402,-.065,z],.10,.066,IRON);
    }
    for(let i=0;i<3;i++){
      const z=-.21+i*.13;
      rod([side*.358,.071,z],[side*.31,.185,z+.085],.017,.012,LANTERN);
    }
    rod([side*.07,.23,-.27],[side*.23,.49,-.38],.047,.031,BRONZE);
    rod([side*.23,.49,-.38],[side*.34,.57,-.49],.031,.008,IRON);
  }
  rod([0,.05,.38],[0,.14,.53],.16,.122,BRONZE);

  loft([0,0,0],[[-.17,.095,.15,0,.098],[-.09,.17,.22,0,.088],[.12,.205,.26,0,.098],
    [.23,.142,.19,0,.09],[.255,.063,.071,0,.064]],IRON,HEAD);
  loft([0,0,.12],[[.11,.212,.238],[.16,.20,.219],[.20,.154,.17]],BRONZE,HEAD);
  for(const side of [-1,1]){
    const x=side*.073;
    rod([x,-.058,.291],[x,.094,.343],.042,.029,LANTERN,HEAD,5);
    rod([side*.16,.10,.08],[side*.242,.32,.034],.045,.032,BRONZE,HEAD);
    rod([side*.242,.32,.034],[side*.198,.48,.06],.032,.009,BRONZE,HEAD);
    rod([side*.23,.30,.05],[side*.31,.359,.12],.021,.009,IRON,HEAD);
  }
  block(0,-.095,.27,.12,.047,.06,ENAMEL,HEAD);

  for(let leg=0;leg<4;leg++){
    const upper=2+leg*3,lower=upper+1,foot=upper+2;
    loft([0,0,0],[[-.13,.077,.085],[.14,.127,.106],[.38,.096,.083],[.64,.077,.074],
      [1.01,.066,.059]],IRON,upper,6);
    loft([0,0,0],[[.21,.123,.11],[.31,.126,.107],[.40,.10,.093]],BRONZE,upper,6);
    loft([0,0,0],[[-.12,.092,.102],[.11,.098,.105],[.26,.08,.08],[.69,.053,.063],
      [1.02,.051,.056]],BRONZE,lower,6);
    loft([0,0,0],[[.36,.075,.081],[.43,.074,.08]],ENAMEL,lower,6);
    loft([0,0,0],[[.0,.085,.133,0,.041],[.034,.095,.15,0,.049],[.107,.069,.081],
      [.145,.045,.059]],IRON,foot,6);
    for(const toe of [-1,1]){
      rod([toe*.057,.058,.11],[toe*.068,.027,.221],.041,.024,BRONZE,foot);
    }
  }
  return finish();
}

function sanctuary() {
  const {loft,block,face,rod,finish}=sculpture();
  // Weathered terrace and an offset, open crown of standing stones.
  loft([0,0,0],[[-1.52,4.14,2.88],[-.64,3.52,2.39],[-.17,3.18,1.89],
    [.23,2.95,1.65],[.62,2.4,1.30]],STONE,0,9,.39);
  loft([0,0,0],[[.48,2.26,1.43],[.69,2.16,1.39],[.83,1.98,1.26]],CUT_STONE);
  for(let step=0;step<4;step++){
    block(0,.263+step*.107,-1.69+step*.17,1.54-step*.11,.14,.32,CUT_STONE);
  }
  for(const [x,z,height,tilt] of [[-1.77,.25,2.42,-.22],[1.76,.35,1.82,.18],[-.93,.94,2.77,.22],[1.24,1.03,2.11,-.16]]){
    const y=.76;
    loft([x,y,z],[[0,.44,.42],[.35,.35,.33],[height-.29,.26,.24,tilt],
      [height,.18,.19,tilt+.046]],STONE,0,5,.14);
    loft([x,y,z],[[height-.48,.283,.247,tilt],[height-.39,.289,.252,tilt]],CUT_STONE,0,5,.14);
  }
  const arcCenter=[-.06,2.58,-.34];
  const arcPoint=(a,r,z)=>[arcCenter[0]+Math.cos(a)*r,arcCenter[1]+Math.sin(a)*r,arcCenter[2]+z];
  for(let i=0;i<12;i++){
    if(i===2 || i===3) continue;
    const a=-.26+i*.278, b=a+.267;
    const inner=1.13,outer=1.52+(i%3)*.035;
    const back=[arcPoint(a,inner,-.20),arcPoint(a,outer,-.20),arcPoint(b,outer,-.20),arcPoint(b,inner,-.20)];
    const front=[arcPoint(a,inner,.22),arcPoint(a,outer,.22),arcPoint(b,outer,.22),arcPoint(b,inner,.22)];
    face([...back].reverse(),CUT_STONE,BODY);
    face(front,CUT_STONE,BODY);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      face([front[k],front[j],back[j],back[k]],STONE,BODY);
    }
    if(i%3!==1){
      face([arcPoint(a+.042,1.225,-.207),arcPoint(b-.035,1.225,-.207),
        arcPoint(b-.035,1.271,-.207),arcPoint(a+.042,1.271,-.207)],INLAY,BODY);
    }
  }
  loft([-1.45,.75,-.29],[[0,.55,.44],[.21,.44,.36],[1.97,.30,.26],[2.25,.25,.24,.14]],STONE);
  loft([1.37,.75,-.20],[[0,.52,.45],[.26,.42,.33],[1.45,.31,.25],[1.72,.24,.19,-.09]],STONE);
  loft([0,.82,-.18],[[0,.42,.38],[.29,.34,.29],[.45,.26,.24]],CUT_STONE);
  loft([0,1.26,-.18],[[0,.14,.12],[.19,.25,.20],[.86,.033,.036]],INLAY,0,5,.36);
  // A forked knoll marker breaks the skyline above the far side of the arch.
  loft([-1.83,.77,.71],[[0,.48,.41],[.38,.36,.33],[2.65,.225,.224,-.22],
    [3.02,.16,.16,-.32]],STONE,0,5,.31);
  rod([-2.03,3.39,.71],[-2.25,4.07,.71],.152,.061,CUT_STONE);
  rod([-2.00,3.43,.69],[-1.80,3.82,.74],.103,.064,STONE);
  rod([-2.14,3.37,.60],[-2.25,3.74,.64],.019,.015,INLAY);
  for(const side of [-1,1]){
    const x=side*1.35;
    rod([x,.94,-.522],[x,1.34,-.503],.018,.018,INLAY);
    rod([x,1.35,-.503],[x+side*.095,1.51,-.494],.018,.014,INLAY);
  }
  for(const [x,z,y] of [[-2.91,-.8,.22],[2.67,.66,.31],[2.01,-1.6,.24],[-1.78,-1.78,.22],[-2.53,1.1,.20]]){
    loft([x,-.61,z],[[0,.55,.36],[y,.42,.28],[y+.21,.16,.12,.076]],STONE,0,5,.61);
  }
  return finish();
}

export function landmarks(device,buffer) {
  const poses=device.createBuffer({
    label:'Sentinel world transforms',
    size:walkerCount*walkerJoints*16*Float32Array.BYTES_PER_ELEMENT,
    usage:GPUBufferUsage.STORAGE
  });
  const guardians=sentinel(),ruins=sanctuary();
  const geometry=new Float32Array(guardians.length+ruins.length);
  geometry.set(guardians);
  geometry.set(ruins,guardians.length);
  const mesh=buffer(geometry,GPUBufferUsage.VERTEX);
  const guardianVertices=guardians.length/8;
  return {
    poses,
    draw(pass){
      pass.setVertexBuffer(0,mesh);
      pass.draw(geometry.length/8-guardianVertices,1,guardianVertices,walkerCount);
      pass.draw(guardianVertices,walkerCount);
    }
  };
}
