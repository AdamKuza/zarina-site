struct BranchVertex {
  @builtin(position) clip:vec4f,
  @location(0) color:vec3f
}

struct TreeVertex {
  @builtin(position) clip:vec4f,
  @location(0) color:vec3f,
  @location(1) local:vec3f,
  @location(2) leaf:f32,
  @location(3) proximity:f32
}

@vertex fn wind(@location(0) point:vec3f,@location(1) detail:vec3f,
                @builtin(instance_index) index:u32)->TreeVertex {
  let id=f32(index);
  let aspect=frame.size.x/frame.size.y;
  let side=select(-1.,1.,index%2u==1u);
  let rand=hash(vec2f(id,23.));
  let seed=hash(vec2f(id,13.));
  let lane=floor(id*.5);
  var distance=15.8+rand*24.4;
  var x=side*aspect*distance*(.07+.45*fract(lane*.618+seed*.061));
  var height=distance*(.018+.046*seed);
  if(index>=30u && index<44u){
    distance=9.4+rand*8.9;
    x=side*aspect*distance*(.21+.34*seed);
    height=distance*(.083+rand*.074);
  }
  if(index>=44u){
    let row=floor((id-44.)*.5);
    distance=3.85+1.86*row+.43*rand+select(0.,2.2,side>0.);
    let place=.375+.13*select(row*.4,1.,row==1.)+.036*side;
    x=side*aspect*distance*place;
    let scale=select(.366,.217,side>0.);
    height=distance*(scale+.054*seed-.053*row)*clamp(aspect+.53,.9,1.08);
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
  let lamp=flowerLight(p);
  let fog=smoothstep(4.5,29.,distance);
  let leaf=detail.x>0.;
  let exposure=smoothstep(-.2,.83,.30+.47*model.y-.83*model.x+.15*flutter*detail.y);
  let bark=mix(vec3f(.023,.055,.063),vec3f(.114,.139,.161),clamp(-detail.x,0.,1.));
  let shadow=vec3f(.016,.054,.06)+vec3f(.025,.045,.05)*seed;
  let lit=mix(vec3f(.064,.163,.161),vec3f(.143,.247,.245),seed*.71);
  let green=mix(shadow,lit,smoothstep(.15,.83,detail.x*.68*exposure));
  var c=mix(select(bark,green,leaf),vec3f(.104,.198,.227),fog*.81);
  c+=vec3f(.012,.017,.024)*sin(model.y*11.+seed*21.)+vec3f(.021,.123,.209)*lamp;
  return TreeVertex(meadowPosition(p),c,point,select(0.,1.,leaf),1.-fog);
}

@fragment fn paintedTree(v:TreeVertex)->@location(0) vec4f {
  let p=v.local;
  let brush=noise(vec2f(p.x*52.+p.z*34.,p.y*67.));
  let leafLight=.90+.15*smoothstep(.22,.80,brush)+.04*noise(p.zy*143.);
  let grain=noise(vec2f(p.x*55.+p.z*79.+.43*sin(p.y*11.),p.y*8.6));
  let grainDetail=noise(vec2f(p.z*173.-p.x*112.,p.y*21.));
  let barkLight=.76+.28*grain+.2*grainDetail;
  let finish=mix(barkLight,leafLight,smoothstep(.15,.80,v.leaf));
  return vec4f(v.color*mix(1.,finish,v.proximity),1.);
}

@fragment fn foliage(v:BranchVertex)->@location(0) vec4f {
  return vec4f(v.color,1.);
}
