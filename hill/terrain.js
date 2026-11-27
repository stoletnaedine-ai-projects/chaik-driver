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
  // [distance uphill, offset across the track, half-length, half-width, relief in m]
  const bumps=[
    [8,.78,1.8,1.25,-.22],[16,-.85,2.1,1.3,.21],[26,.35,2.6,2.2,-.28],
    [39,-.85,2.6,1.4,.23],[55,1.05,2,1.3,-.25],[66,-.9,2.3,1.5,-.24],
    [79,0,2.2,2.4,.21],[93,.9,2.3,1.4,-.33],[105,-.8,2,1.2,-.22],
    [117,.72,1.9,1.4,.26],[124,-.86,2.5,1.4,.23],[140,.85,2.4,1.4,-.28],
    [154,-.65,2.7,1.6,-.31],[167,.18,2.5,2.0,.22],[183,-.85,2.2,1.4,-.19]
  ];
  function relief(x,z){
    const offset=x-track(z);
    if(Math.abs(offset)>3.5||z<4||z>189)return 0;
    let y=0;
    for(const [at,lane,length,width,depth] of bumps){
      if(Math.abs(z-at)>=length)continue;
      const r=((z-at)/length)**2+((offset-lane)/width)**2;
      if(r<1)y+=depth*(1-r)**2;
    }
    return y;
  }
  function height(x,z) {
    const dx=x-goal.x*clamp(z/goal.z,0,1),flank=1-Math.exp(-(dx*dx)/(90*90));
    return ridge(z)*(1-.56*flank)-6*flank+relief(x,z);
  }
  function gradient(x,z) {
    return {x:(height(x+.6,z)-height(x-.6,z))/1.2,z:(height(x,z+.6)-height(x,z-.6))/1.2};
  }
  // Each patch tapers at both ends. Physics and both renderers sample these same banks.
  const patches=[
    {type:'mud',from:48,to:82,offset:.55,width:4.1},
    {type:'gravel',from:113,to:128,offset:-.75,width:3.4}
  ];
  function banks(p,z){
    const t=clamp((z-p.from)/(p.to-p.from),0,1);
    const radius=p.width*Math.pow(Math.sin(Math.PI*t),.62);
    const center=track(z)+p.offset+.38*Math.sin(t*Math.PI*2);
    return [center-radius,center+radius];
  }
  function surface(x,z){
    for(const p of patches){
      if(z<=p.from||z>=p.to)continue;
      const [left,right]=banks(p,z);
      if(x>=left&&x<=right)return p.type;
    }
    return Math.abs(x-track(z))<=2.55?'dirt':'grass';
  }
  function advance(car,input,dt) {
    const grad=gradient(car.x,car.z), dx=Math.sin(car.angle), dz=Math.cos(car.angle);
    const grade=grad.x*dx+grad.z*dz;
    const tilt=Math.atan(grade);
    const soil=surface(car.x,car.z), speed=Math.abs(car.speed);
    const rolling={dirt:.29,grass:1.05,mud:.85,gravel:1.42}[soil];
    const both=input.gas&&input.brake;
    const reverse=input.brake&&!input.gas&&car.speed<=0;
    const braking=input.brake&&car.speed>0 || both;
    const drive=both?0:(input.gas?1:reverse?-1:0);
    const low=Boolean(input.low);
    const torque=low?8.7/(1+speed*.45):7.8/(1+speed*.15);
    const grip={dirt:9,grass:5.65,mud:low?6.2:2.55,gravel:low?6.15:4.05}[soil];
    // Wheelspin grows under load and fades when grip returns. Low range meters wheel torque.
    const requested=drive>0?torque:torque*.77;
    const slipping=Boolean(drive && !low && requested>grip+.3);
    car.slip+=(Number(slipping)-car.slip)*(1-Math.exp(-3*dt));
    const engine=drive*Math.min(requested,grip)*(1-.18*car.slip);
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
  return {start,peak,goal,clamp,track,height,gradient,advance,smooth,relief,patches,banks,surface};
})();
