struct BranchVertex {
  @builtin(position) clip:vec4f,
  @location(0) color:vec3f
}

@vertex fn wind(@location(0) point:vec3f,@location(1) detail:vec3f,
                @builtin(instance_index) index:u32)->BranchVertex {
  let id=f32(index);
  let aspect=frame.size.x/frame.size.y;
  let side=select(-1.,1.,index%2u==1u);
  let rand=hash(vec2f(id,23.));
  let seed=hash(vec2f(id,13.));
  let lane=floor(id*.5);
  var distance=12.8+rand*17.4;
  var x=side*aspect*distance*(.07+.45*fract(lane*.618+seed*.061));
  var height=distance*(.025+.075*seed);
  if(index>=30u && index<44u){
    distance=7.6+rand*6.4;
    x=side*aspect*distance*(.21+.344*seed);
    height=distance*(.133+rand*.086);
  }
  if(index>=44u){
    let row=floor((id-44.)*.5);
    distance=3.85+1.86*row+.43*rand;
    let place=.38+.108*select(row*.4,1.,row==1.)+.031*side;
    x=side*aspect*distance*place;
    height=distance*(.31+.087*seed-.04*row)*clamp(aspect+.53,.9,1.08);
  }
  let angle=seed*6.28;
  let dir=vec2f(cos(angle),sin(angle));
  var model=vec3f(dot(point.xz,dir),point.y,dot(point.xz,vec2f(-dir.y,dir.x)));
  let gust=sin(1.46*frame.t+2.*x+point.y*1.72)+.41*sin(2.82*frame.t+seed*3.);
  let flutter=sin(3.1*frame.t+detail.z+angle);
  let sway=point.y*point.y;
  model.x+=.028*sway*gust+detail.y*.016*flutter;
  model.y+=detail.y*.013*sin(frame.t*2.7+detail.z);
  model.z+=.013*sway*gust+detail.y*.012*flutter;
  let root=vec2f(x,distance);
  let p=vec3f(root.x,groundHeight(root),root.y)+model*height;
  let dawn=smoothstep(.03,.85,frame.progress);
  let fog=smoothstep(4.5,29.,distance);
  let leaf=detail.x>0.;
  let exposure=smoothstep(-.2,.83,.30+.47*model.y-.83*model.x+.15*flutter*detail.y);
  let bark=mix(vec3f(.161,.197,.09),vec3f(.454,.405,.198),clamp(-detail.x,0.,1.));
  let shadow=vec3f(.108,.286,.12)+.08*seed;
  let lit=mix(vec3f(.492,.683,.228),vec3f(.723,.761,.25),dawn*.50+seed*.17);
  let green=mix(shadow,lit,clamp(detail.x*.73*exposure,0.,1.));
  var c=mix(select(bark,green,leaf),vec3f(.534,.688,.429),fog*.74);
  c+=vec3f(.035,.044,.017)*sin(model.y*11.+seed*21.);
  return BranchVertex(meadowPosition(p),c);
}

@fragment fn foliage(v:BranchVertex)->@location(0) vec4f {
  return vec4f(v.color,1.);
}
