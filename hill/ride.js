'use strict';
// Four tyre contacts follow the ground; three damped springs carry the body.
const Ride = (() => {
 const radius=.44, halfTrack=.93, halfBase=1.14;
 const mounts=[[-halfTrack,-halfBase],[halfTrack,-halfBase],[-halfTrack,halfBase],[halfTrack,halfBase]];
 function create(){
  return {wheels:mounts.map(()=>({spin:0})),body:{},velocity:{y:0,pitch:0,roll:0}};
 }
 function update(ride,car,dt,drive=0){
  const sin=Math.sin(car.angle),cos=Math.cos(car.angle);
  for(let i=0;i<mounts.length;i++){
   const [side,axle]=mounts[i],w=ride.wheels[i];
   const x=car.x+side*cos+axle*sin,z=car.z-side*sin+axle*cos;
   const bed=Hill.height(x,z),angle=car.angle+(axle>0?car.steer*.39:0);
   if(dt&&w.x!==undefined){
    const forward=(x-w.x)*Math.sin(angle)+(z-w.z)*Math.cos(angle);
    const run=Math.sign(forward)*Math.hypot(forward,bed-w.bed);
    w.spin=(w.spin-(run+drive*car.slip*2.2*dt)/radius)%(2*Math.PI);
   }
   Object.assign(w,{x,z,bed,y:bed+radius,angle,pitch:w.spin,roll:0});
  }
  const [rl,rr,fl,fr]=ride.wheels.map(w=>w.bed);
  const pitch=Math.atan2(fl+fr-rl-rr,4*halfBase);
  const roll=Math.atan2(rr+fr-rl-fl,4*halfTrack);
  const target={y:(rl+rr+fl+fr)/4+.08,pitch,roll};
  const groundRate=dt?(target.y-ride.lastHeight)/dt:0;
  ride.lastHeight=target.y;
  ride.climbRate=dt?ride.climbRate+(groundRate-ride.climbRate)*(1-Math.exp(-3*dt)):0;
  for(const axis of ['y','pitch','roll']){
   if(!dt){ride.body[axis]=target[axis];ride.velocity[axis]=0;continue;}
   const k=axis==='y'?100:83,c=axis==='y'?13:11.4;
   ride.velocity[axis]+=((target[axis]-ride.body[axis])*k-c*(ride.velocity[axis]-(axis==='y'?ride.climbRate:0)))*dt;
   ride.body[axis]+=ride.velocity[axis]*dt;
  }
  Object.assign(ride.body,{x:car.x,z:car.z,angle:car.angle});
 }
 return {create,update,radius};
})();
