export function scene(w,h,t,progress,look=0) {
  const opening=progress*progress*(3-2*progress);
  const unit=Math.min(w*.469,h*.336);
  return {
    size:[w,h],unit,t,progress,
    view:.14+.84*opening+.021*Math.sin(t*.83),
    turn:.14*Math.sin(t*.41)+.55*opening+.17*Math.sin(opening*Math.PI)+look*.28,
    center:(-.104+.266*opening+.009*Math.sin(1.48*t))
  };
}

export const petals=15;
export function mesh(){
  const columns=26, rows=64;
  const vertices=[], indices=[];
  for(let y=0;y<=rows;y++){
    for(let x=0;x<=columns;x++){
      vertices.push(2*x/columns-1,y/rows);
      const i=y*(columns+1)+x, j=i+columns+1;
      if(x<columns && y<rows)indices.push(i,j,i+1,i+1,j,j+1);
    }
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}
