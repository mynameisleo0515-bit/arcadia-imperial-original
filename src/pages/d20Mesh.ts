type Vec = [number,number,number];
export type Orientation = [Vec,Vec,Vec];
export const neutral:Orientation = [[1,0,0],[0,1,0],[0,0,1]];
const dot = (a:Vec,b:Vec) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const normal = (v:Vec):Vec => { const m = Math.hypot(...v); return [v[0]/m,v[1]/m,v[2]/m]; };
const cross = (a:Vec,b:Vec):Vec => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const phi = (1+Math.sqrt(5))/2;
const raw:Vec[] = [];
for (const a of [-1,1]) for (const b of [-phi,phi]) raw.push([0,a,b],[a,b,0],[b,0,a]);
const faces:{indices:[number,number,number];direction:Vec}[] = [];
const edge = (a:Vec,b:Vec) => Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])-2)<.01;
for (let a=0;a<12;a++) for (let b=a+1;b<12;b++) for (let c=b+1;c<12;c++) {
  if (edge(raw[a],raw[b]) && edge(raw[b],raw[c]) && edge(raw[c],raw[a])) {
    faces.push({indices:[a,b,c],direction:normal([raw[a][0]+raw[b][0]+raw[c][0],raw[a][1]+raw[b][1]+raw[c][1],raw[a][2]+raw[b][2]+raw[c][2]])});
  }
}
const front = faces[0].direction;
const top = normal(cross(front,cross(raw[faces[0].indices[0]],front)));
const right = cross(top,front);
const orient = (v:Vec):Vec => [dot(v,right),dot(v,top),dot(v,front)];
const vertices = raw.map(v => orient(normal(v)));
const normals = faces.map(f => orient(f.direction));
const apothem = dot(normals[0],vertices[faces[0].indices[0]]);
const light = normal([-0.55,0.72,1]);
const transform = (v:Vec,[x,y,z]:Orientation):Vec => [
  v[0]*x[0]+v[1]*y[0]+v[2]*z[0],
  v[0]*x[1]+v[1]*y[1]+v[2]*z[1],
  v[0]*x[2]+v[1]*y[2]+v[2]*z[2],
];

export function spin([x,y,z]:Orientation, axis:Vec, angle:number):Orientation {
  const c = Math.cos(angle), s = Math.sin(angle);
  const rotate = (v:Vec):Vec => {
    const tangent = cross(axis,v);
    const along = dot(axis,v)*(1-c);
    return [v[0]*c+tangent[0]*s+axis[0]*along,v[1]*c+tangent[1]*s+axis[1]*along,v[2]*c+tangent[2]*s+axis[2]*along];
  };
  return [rotate(x),rotate(y),rotate(z)];
}

export function faceForward(value:number):Orientation {
  const [x,y,z] = normals[value-1];
  const length = Math.hypot(x,y);
  return spin(neutral,length > 1e-8 ? [y/length,-x/length,0] : [1,0,0],Math.atan2(length,z));
}

export function forwardRoll(from:Orientation,value:number,direction:number) {
  const face = transform(normals[value-1],from);
  const camera:Vec = [0,0,1];
  const preferred:Vec = [.24,.78*direction,-.57*direction];
  const difference:Vec = [face[0],face[1],face[2]-1];
  const length = Math.hypot(...difference);
  const turn = 2*Math.PI;
  if (length < 1e-8) return {axis:normal(preferred),angle:turn};

  // The axis must be perpendicular to the difference so both normals lie on its rotation circle.
  const plane = normal(difference);
  const offset = dot(preferred,plane);
  const projected = preferred.map((v,i)=>v-plane[i]*offset) as Vec;
  let axis = normal(Math.hypot(...projected) > 1e-8 ? projected : cross(plane,[0,1,0]));
  if (axis[2]*direction > 0) axis = [-axis[0],-axis[1],-axis[2]];
  const height = dot(axis,face);
  const angle = Math.atan2(dot(axis,cross(face,camera)),face[2]-height*height);
  return {axis,angle:turn+(angle < 0 ? turn+angle : angle)};
}

export const dieWidth = 144, dieHeight = 120;
export function paintDie(ctx:CanvasRenderingContext2D, orientation:Orientation, x:number, lift:number) {
  ctx.clearRect(0,0,dieWidth,dieHeight);
  const projected = vertices.map(v => {
    const [x,y,z] = transform(v,orientation);
    const scale = 39*3.8/(3.8-z);
    return [x*scale,-y*scale];
  });
  const center = dieWidth/2+x;
  const ground = 108;
  const lowest = Math.max(...projected.map(p => p[1]));
  ctx.save();
  ctx.translate(center,ground);
  ctx.scale(29+lift*.35,5+lift*.07);
  const shadow = ctx.createRadialGradient(0,0,0,0,0,1);
  shadow.addColorStop(0,`rgba(3,5,12,${.83-lift*.027})`);
  shadow.addColorStop(1,'rgba(3,5,12,0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();

  ctx.save();
  ctx.translate(center,ground-lowest-lift);
  faces.map((face,i) => ({...face,i,n:transform(normals[i],orientation)})).filter(f=>f.n[2]*3.8>apothem).sort((a,b)=>a.n[2]-b.n[2]).forEach(({indices,i,n}) => {
    const [a,b,c] = indices.map(k=>projected[k]);
    const glow = Math.max(0,dot(n,light));
    const surface = ctx.createLinearGradient(a[0],Math.min(a[1],b[1],c[1]),c[0],Math.max(a[1],b[1],c[1]));
    surface.addColorStop(0,`hsl(${220+glow*10} 31% ${21+glow*24}%)`);
    surface.addColorStop(1,`hsl(226 42% ${11+glow*18}%)`);
    ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(c[0],c[1]); ctx.closePath();
    ctx.fillStyle=surface; ctx.fill(); ctx.lineWidth=.85; ctx.strokeStyle=`rgba(244,203,132,${.35+glow*.54})`; ctx.stroke();
    if (n[2] < .36) return;
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font=`${Math.round(6+13*n[2])}px Jua, "Pretendard Variable", Pretendard, system-ui, sans-serif`;
    ctx.lineWidth=2; ctx.strokeStyle='#131928'; ctx.fillStyle=`rgba(255,221,157,${.57+glow*.43})`;
    const x=(a[0]+b[0]+c[0])/3, y=(a[1]+b[1]+c[1])/3;
    ctx.strokeText(String(i+1),x,y); ctx.fillText(String(i+1),x,y);
  });
  ctx.restore();
}
