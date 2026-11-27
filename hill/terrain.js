'use strict';
// Local metres, with x pointing south and z east. y is relative to the start.
const Hill = (() => {
  const start = [56.736353, 54.027819], peak = [56.736221, 54.031128];
  const rad = Math.PI/180, mid = (start[0]+peak[0])*rad/2;
  const goal = {x:(start[0]-peak[0])*111350,z:(peak[1]-start[1])*111320*Math.cos(mid)};
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  function track(z) {
    const t=clamp(z/goal.z,0,1);
    return goal.x*t + 26*Math.sin(Math.PI*t);
  }
  function smooth(a,b,x) {
    const t=clamp((x-a)/(b-a),0,1);
    return t*t*(3-2*t);
  }
  // Five TessaDEM readings along the start-to-summit line. Hermite slopes ease at the crest.
  const elevations=[79,97,119,136,142],rates=[.17,.395,.375,.18,0];
  function ridge(z){
    if(z<0)return Math.max(-4,z*.17);
    if(z>=goal.z)return 63-19*smooth(goal.z+5,goal.z+175,z);
    const step=goal.z/4, i=Math.min(3,Math.floor(z/step)),t=z/step-i;
    const a=elevations[i]-79,b=elevations[i+1]-79;
    return a+(b-a)*t*t*(3-2*t)+step*(rates[i]*t*(1-t)**2-rates[i+1]*t*t*(1-t));
  }
  function height(x,z) {
    const dx=x-goal.x*clamp(z/goal.z,0,1),flank=1-Math.exp(-(dx*dx)/(90*90));
    return ridge(z)*(1-.56*flank)-6*flank;
  }
  function gradient(x,z) {
    return {x:(height(x+.6,z)-height(x-.6,z))/1.2,z:(height(x,z+.6)-height(x,z-.6))/1.2};
  }
  function advance(car,input,dt) {
    const grad=gradient(car.x,car.z), dx=Math.sin(car.angle), dz=Math.cos(car.angle);
    const grade=grad.x*dx+grad.z*dz;
    const tilt=Math.atan(grade);
    const offTrack=Math.min(1,Math.abs(car.x-track(car.z))/5);
    const rolling=.29+.26*offTrack;
    const both=input.gas&&input.brake;
    const throttle=input.gas&&!both ? 1 : 0;
    const reverse=input.brake&&!input.gas&&car.speed<=0 ? 1 : 0;
    const braking=input.brake&&car.speed>0 || both;
    // Longitudinal forces in m/s² along the ground. Static resistance holds a shallow slope.
    const engine=throttle*7.8/(1+Math.abs(car.speed)*.15)-reverse*5.8/(1+Math.abs(car.speed)*.20);
    const applied=engine-9.81*Math.sin(tilt);
    const free=car.speed+applied*dt;
    const resistance=rolling+.018*car.speed*car.speed+(braking?10:0);
    car.speed=clamp(Math.sign(free)*Math.max(0,Math.abs(free)-resistance*dt),-7,17);
    car.steer+=(input.turn-car.steer)*(1-Math.exp(-7*dt));
    car.angle+=car.steer*car.speed/(3.25+.42*Math.abs(car.speed))*.68*dt;
    const horizontal=car.speed*Math.cos(tilt)*dt;
    // Keep the playable hillside clear of scenery and the river.
    const proposedZ=car.z+Math.cos(car.angle)*horizontal;
    const z=clamp(proposedZ,-6,goal.z+17);
    const limit=12+4*smooth(15,85,z);
    const x=car.x+Math.sin(car.angle)*horizontal,bound=clamp(x,track(z)-limit,track(z)+limit);
    if(bound!==x)car.speed*=Math.exp(-2.3*dt);
    if(z!==proposedZ)car.speed=0;
    car.x=bound;car.z=z;
    return Math.hypot(car.x-goal.x,car.z-goal.z)<4.5;
  }
  return {start,peak,goal,clamp,track,height,gradient,advance,smooth};
})();
