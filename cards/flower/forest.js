// Models are built once. Branches are tapered tubes, each leaf a folded blade.
function tree(seed, pine) {
  const data=[], indices=[];
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const point=(p,angle,reach,rise)=>[p[0]+Math.cos(angle)*reach,p[1]+rise,p[2]+Math.sin(angle)*reach];
  function vertex(p,shade,flex,phase){
    data.push(...p,shade,flex,phase);
    return data.length/6-1;
  }
  function wood(p,q,r,end){
    const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
    const a=Math.atan2(dz,dx), tilt=Math.atan2(dy,Math.hypot(dx,dz));
    const base=data.length/6, sides=r>.009?7:4;
    for(let i=0;i<sides;i++){
      const b=i*6.283185/sides;
      const along=Math.cos(b)*Math.sin(tilt),across=Math.sin(b);
      const n=[along*Math.cos(a)-across*Math.sin(a),-Math.cos(b)*Math.cos(tilt),along*Math.sin(a)+across*Math.cos(a)];
      const shade=-.55-.38*n[0];
      vertex(p.map((x,j)=>x+n[j]*r),shade,0,0);
      vertex(q.map((x,j)=>x+n[j]*end),shade,0,0);
      const j=base+i*2,k=base+(i+1)%sides*2;
      indices.push(j,j+1,k,k,k+1,j+1);
    }
  }
  function leaf(p,a,len,rise,w){
    const phase=random()*6.28, shade=.22+.78*random();
    const m=point(p,a,len*.53,rise*.38);
    const i=vertex(p,shade*.42,0,phase);
    vertex(point(m,a+1.57,w,.002),shade,.5,phase);
    vertex(point(m,a-1.57,w,-.003),shade*.66,.5,phase);
    vertex(point(p,a,len,rise),shade*1.16,1,phase);
    indices.push(i,i+1,i+2,i+1,i+2,i+3);
  }
  function crown(origin,angle,radius){
    const base=vertex(point(origin,angle,radius*.19,radius*.63),1.25,.5,angle);
    const sides=7, phase=random()*6.28;
    for(let i=0;i<sides;i++){
      const a=i*6.283185/sides;
      const r=radius*(.68+.46*random());
      const light=.84+.26*Math.cos(a-2.7)+.21*random();
      vertex(point(origin,a,r,radius*(.05+.28*random())),light,.9,phase);
      vertex(point(origin,a+.21,r*.79,-radius*(.23+.28*random())),light*.77,.68,phase);
      const top=base+1+2*i,next=base+1+2*((i+1)%sides);
      indices.push(base,top,next,top,top+1,next,top+1,next+1,next);
    }
    const foot=vertex(point(origin,angle,0,-radius*.48),.5,.4,phase);
    for(let i=0;i<sides;i++){
      indices.push(foot,base+2+2*i,base+2+2*((i+1)%sides));
    }
  }
  let p=[0,0,0];
  const count=pine?35:13;
  for(let i=0;i<count;i++){
    const v=(i+1)/count,a=i*2.39996+.4*random();
    const next=[.017*Math.sin(v*6)*v,v,.016*Math.sin(v*8)];
    wood(p,next,(1.1-v)*(pine?.014:.029),(1.05-v)*(pine?.014:.029));
    p=next;
    if(v<.19)continue;
    if(pine){
      const length=(1.12-v)*(.135+random()*.12),drop=-length*(.15+.45*random());
      wood(p,point(p,a,length,drop),.004,.0005);
      for(let j=0;j<12;j++){
        const s=j/12;
        const origin=point(p,a,length*s,drop*s);
        leaf(origin,a+(.38+random()*.54)*(j%2?1:-1),length*(.26+.2*random()),drop*.69-.024,.018*(1.25-v));
      }
    }else{
      const length=(.17+.12*random())*(1.-v*.6);
      const joint=point(p,a,length*.61,.075);
      wood(p,joint,.011,.006);
      for(let j=0;j<4;j++){
        const dir=a+(j-1.5)*.8;
        const tip=point(joint,dir,length*.69,.046+random()*.088);
        wood(joint,tip,.005,.001);
        crown(tip,dir,(.079+.042*random())*(1.12-.43*v));
        for(let k=0;k<8;k++){
          const angle=dir+k*2.4;
          const root=point(tip,angle,.012+random()*.076,random()*.076-.039);
          wood(tip,root,.0018,.0006);
          for(let l=0;l<4;l++)leaf(root,angle+l*2.4,.022+random()*.043,random()*.072-.056,.01+random()*.012);
        }
      }
    }
  }
  return {vertices:new Float32Array(data),indices:new Uint16Array(indices)};
}

export function forest(device,pipe,group,buffer,groundCover) {
  const models=[tree(426,true),tree(372,false),tree(731,false)].map(({vertices,indices})=>({
    grid:buffer(vertices,GPUBufferUsage.VERTEX),index:buffer(indices,GPUBufferUsage.INDEX),count:indices.length
  }));
  let color,depth,width,height;
  function resize(w,h){
    const scale=Math.min(1,1000/Math.max(w,h));
    const x=Math.ceil(w*scale),y=Math.ceil(h*scale);
    if(width===x && height===y)return false;
    width=x;height=y;
    color?.destroy();depth?.destroy();
    const size=[x,y],usage=GPUTextureUsage.RENDER_ATTACHMENT;
    color=device.createTexture({size,format:'rgba8unorm',usage:usage|GPUTextureUsage.TEXTURE_BINDING});
    depth=device.createTexture({size,format:'depth24plus',usage});
    return true;
  }
  function draw(encoder){
    const pass=encoder.beginRenderPass({
      colorAttachments:[{view:color.createView(),loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}],
      depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}
    });
    pass.setPipeline(pipe);
    pass.setBindGroup(0,group);
    const counts=[30,10,10];
    let first=0;
    for(const [i,model] of models.entries()){
      pass.setVertexBuffer(0,model.grid);
      pass.setIndexBuffer(model.index,'uint16');
      pass.drawIndexed(model.count,counts[i],0,0,first);
      first+=counts[i];
    }
    for(const cover of groundCover){
      pass.setPipeline(cover.pipeline);
      pass.setBindGroup(0,cover.group);
      pass.draw(cover.vertices,cover.instances);
    }
    pass.end();
  }
  return {resize,draw,view:()=>color.createView()};
}
