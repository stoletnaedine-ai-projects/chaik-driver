'use strict';
// Canvas projection for browsers without WebGL. The track, foliage atlas, jeep and physics
// come from the same scene as the hardware renderer.
function canvasRenderer(canvas,foliage){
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
 function render(land,vehicle,trees,camera,car){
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
  function hiddenByHill(px,py,pz){
   const range=Math.hypot(px-x,pz-z);
   if(range<28)return false;
   for(let distance=10;distance<range-5;distance+=Math.max(7,distance*.17)){
    const t=distance/range,xx=x+(px-x)*t,zz=z+(pz-z)*t;
    const bank=xx+.63*zz+49+18*Math.sin(zz*.005);
    const surface=-12+(Hill.height(xx,zz)+12)*Hill.smooth(-3,27,bank);
    if(surface>y+(py-y)*t+.22)return true;
   }
   return false;
  }
  for(const s of land){
   const p=view(s.center);
   if(!inside(p,s.radius)||(s.radius<.48&&p[2]>31))continue;
   if(s.kind===7&&hiddenByHill(...s.center))continue;
   poly(s.points,s.c,p[2],s.kind===7?-.4:s.kind===5||s.kind===6?-1:0);
  }
  // Project the pale dirt and both wheel ruts directly on the curved hillside.
  const ground=(a,b)=>[a,Hill.height(a,b)+.045,b];
  for(let zz=-9;zz<Hill.goal.z+5;zz+=1.8){
   const next=zz+1.8,mid=Hill.track(zz+.9),dep=view(ground(mid,zz+.9))[2];
   if(dep<0||hiddenByHill(mid,Hill.height(mid,zz+.9)+.10,zz+.9))continue;
   for(const [a,b,c] of [[-2.3,2.3,[174,158,110]],[-1.18,-.53,[187,164,115]],[.53,1.18,[187,164,115]]]){
    poly([ground(Hill.track(zz)+a,zz),ground(Hill.track(zz)+b,zz),ground(Hill.track(next)+b,next),ground(Hill.track(next)+a,next)],c,dep,-.5);
   }
  }
  for(const t of trees){
   const b=view([t.x,t.y,t.z]),top=view([t.x,t.y+t.h,t.z]);if(b[2]<1||!inside(b,t.h*1.1)||hiddenByHill(t.x,t.y+t.h*.55,t.z))continue;
   const bot=screen(b),head=screen(top),sw=(t.r*2)*f/b[2];
   paint.push({tree:t,depth:b[2],layer:0,left:bot[0]-sw/2,top:head[1],width:sw,height:bot[1]-head[1]});
  }
  const yaw=car.angle,sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(car.pitch),cp=Math.cos(car.pitch),sr=Math.sin(car.roll),cr=Math.cos(car.roll);
  function pose(p){const a=p[0]*cr-p[1]*sr,b=p[0]*sr+p[1]*cr,c=p[2]*cp-b*sp;
   return [car.x+a*cy+c*sy,car.y+b*cp+p[2]*sp,car.z-a*sy+c*cy];}
  const shadow=[];
  for(let i=0;i<18;i++){const a=i*Math.PI/9,x=1.13*Math.cos(a),z=2.24*Math.sin(a);
   const px=car.x+x*cy+z*sy,pz=car.z-x*sy+z*cy;shadow.push([px,Hill.height(px,pz)+.04,pz]);}
  poly(shadow,[110,105,81],view([car.x,car.y,car.z])[2],-.25);
  for(const s of vehicle)poly(s.points.map(pose),s.c,view(pose(s.center))[2],0);
  ctx.clearRect(0,0,w,h);paint.sort((a,b)=>a.layer-b.layer||b.depth-a.depth);
  for(const p of paint){
   if(p.tree){ctx.drawImage(foliage,p.tree.band*256,0,256,512,p.left,p.top,p.width,p.height);continue;}
   ctx.beginPath();ctx.moveTo(...p.pts[0]);
   for(let i=1;i<p.pts.length;i++)ctx.lineTo(...p.pts[i]);
   ctx.closePath();ctx.fillStyle=p.col;ctx.fill();
   if(p.layer<0){ctx.strokeStyle=p.col;ctx.lineWidth=.7;ctx.stroke();}
  }
 }
 return {prepare,render};
}
