'use strict';
// Canvas projection for browsers without WebGL. The track, scenery, jeep and physics
// come from the same scene as the hardware renderer.
function canvasRenderer(canvas){
 const ctx=canvas.getContext('2d');
 const toCSS=c=>'rgb('+c.map(v=>Math.max(0,Math.min(255,Math.round(v)))).join(',')+')';
 const haze=[204,217,199];
 function material(c,z){const fade=.84*(1-Math.exp(-Math.max(0,z-18)*.0019));return toCSS(c.map((v,i)=>v*(1-fade)+haze[i]*fade));}
 function prepare(data){
  const surfaces=[];
  for(let n=0;n<data.length;n+=54){
   const v=i=>Array.from(data.subarray(n+9*i,n+9*i+3));
   const points=[v(0),v(1),v(2),v(5)],c=Array.from(data.subarray(n+3,n+6),v=>v*255),kind=data[n+8];
   if(kind===3)continue;
   const center=[0,1,2].map(i=>points.reduce((total,p)=>total+p[i],0)/4);
   const radius=Math.max(...points.map(p=>Math.hypot(...p.map((v,i)=>v-center[i]))));
   if(kind===4)c.splice(0,3,100,127,129);
   surfaces.push({points,c,center,radius,kind});
  }
  return surfaces;
 }
 function partition(faces){
  const groups=new Map();
  for(const face of faces){
   const [x,y,z]=face.center,key=[Math.floor(x/24),Math.floor(y/24),Math.floor(z/24)].join(',');
   if(!groups.has(key))groups.set(key,{center:[Math.floor(x/24)*24+12,Math.floor(y/24)*24+12,Math.floor(z/24)*24+12],faces:[],radius:0});
   const group=groups.get(key);group.faces.push(face);
   group.radius=Math.max(group.radius,21+face.radius);
   if(face.kind===0&&face.radius<90){
    const [a,b,c]=face.points;
    const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-b[i]);
    face.normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   }
  }
  return [...groups.values()];
 }
 function render(land,models,camera,car){
  const {w,h,x,y,z,angle,look}=camera,sa=Math.sin(angle),ca=Math.cos(angle),sl=Math.sin(look),cl=Math.cos(look),f=.775*h;
  const paint=[];
  function view(p){
   const dx=p[0]-x,dy=p[1]-y,dz=p[2]-z,front=dx*sa+dz*ca;
   return [dx*ca-dz*sa,dy*cl-front*sl,front*cl+dy*sl];
  }
  const screen=p=>[w*.5+f*p[0]/p[2],h*.5-f*p[1]/p[2]];
  function clip(points){
   const kept=[];let prev=points[points.length-1];
   for(const p of points){
    if((p[2]>.18)!==(prev[2]>.18)){
     const t=(.18-prev[2])/(p[2]-prev[2]);kept.push([prev[0]+(p[0]-prev[0])*t,prev[1]+(p[1]-prev[1])*t,.18]);
    }
    if(p[2]>.18)kept.push(p);prev=p;
   }
   return kept;
  }
  function poly(points,c,depth,layer=0){
   let pts=points.map(view);
   if(pts.every(p=>p[2]<=.18))return;
   if(pts.some(p=>p[2]<=.18))pts=clip(pts);
   pts=pts.map(screen);
   if(pts.length<3||pts.every(p=>p[0]<0)||pts.every(p=>p[0]>w)||pts.every(p=>p[1]<0)||pts.every(p=>p[1]>h))return;
   paint.push({depth,pts,col:material(c,depth),layer});
  }
  const inside=(p,r)=>p[2]+r>.18&&Math.abs(p[0])<p[2]*w/(2*f)+r*2&&Math.abs(p[1])<p[2]*h/(2*f)+r*2;
  const roadSplitMin=camera.z<car.z?Math.ceil((car.z+24)/2)*2:-Infinity;
  const roadSplitMax=camera.z<car.z?Infinity:Math.floor((car.z-24)/2)*2;
  for(const chunk of land){
   if(!inside(view(chunk.center),chunk.radius))continue;
   for(const s of chunk.faces){
    const p=view(s.center);
    if(!inside(p,s.radius))continue;
    if(s.kind===9&&s.center[2]>=roadSplitMin&&s.center[2]<roadSplitMax)continue;
    if(s.kind===10&&(s.center[2]<roadSplitMin||s.center[2]>=roadSplitMax))continue;
    if(s.kind===0&&s.radius<.48&&p[2]>31)continue;
    const n=s.normal;
    if(n&&(s.center[0]-x)*n[0]+(s.center[1]-y)*n[1]+(s.center[2]-z)*n[2]<=0)continue;
    poly(s.points,s.c,p[2],-1);
   }
  }
  const sy=Math.sin(car.angle),cy=Math.cos(car.angle);
  const shadow=[];
  for(let i=0;i<18;i++){const a=i*Math.PI/9,x=1.13*Math.cos(a),z=2.24*Math.sin(a);
   const px=car.x+x*cy+z*sy,pz=car.z-x*sy+z*cy;shadow.push([px,Hill.height(px,pz)+.04,pz]);}
  poly(shadow,[110,105,81],view([car.x,car.y,car.z])[2],-.25);
  for(const {model,pose} of models){
   const cy=Math.cos(pose.angle),sy=Math.sin(pose.angle),sp=Math.sin(pose.pitch),cp=Math.cos(pose.pitch),sr=Math.sin(pose.roll),cr=Math.cos(pose.roll);
   function transform(p){
    const a=p[0]*cr-p[1]*sr,b=p[0]*sr+p[1]*cr,c=p[2]*cp-b*sp;
    return [pose.x+a*cy+c*sy,pose.y+b*cp+p[2]*sp,pose.z-a*sy+c*cy];
   }
   for(const face of model)poly(face.points.map(transform),face.c,view(transform(face.center))[2],0);
  }
  ctx.clearRect(0,0,w,h);paint.sort((a,b)=>a.layer-b.layer||b.depth-a.depth);
  for(const p of paint){

   ctx.beginPath();ctx.moveTo(...p.pts[0]);
   for(let i=1;i<p.pts.length;i++)ctx.lineTo(...p.pts[i]);
   ctx.closePath();ctx.fillStyle=p.col;ctx.fill();
   if(p.layer<0&&p.depth<95){ctx.strokeStyle=p.col;ctx.lineWidth=.7;ctx.stroke();}
  }
 }
 return {prepare,partition,render};
}
