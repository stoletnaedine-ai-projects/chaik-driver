'use strict';
const canvas=document.querySelector('#view');
const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'high-performance'});
try {

 start();
} catch(error) {
 const message=document.querySelector('#error');message.hidden=false;message.textContent='Не удалось открыть заезд. '+error.message;
}
function start(){
const {goal,clamp,track,height,gradient}=Hill;
const vert=`attribute vec3 pos,color;attribute vec2 uv;attribute float surface;
uniform vec3 eye,object;uniform vec2 heading,rotation,pitch,roll,look;uniform float aspect;
varying vec3 tint,world;varying vec2 tex;varying float kind,depth;
void main(){
 vec3 p=vec3(pos.x*roll.y-pos.y*roll.x,pos.x*roll.x+pos.y*roll.y,pos.z);
 p=vec3(p.x,p.y*pitch.y+p.z*pitch.x,-p.y*pitch.x+p.z*pitch.y);
 p=vec3(p.x*rotation.y+p.z*rotation.x,p.y,-p.x*rotation.x+p.z*rotation.y)+object;
 vec3 d=p-eye;
 float f=dot(d.xz,heading),z=f*look.y+d.y*look.x;
 gl_Position=vec4((d.x*heading.y-d.z*heading.x)*1.55/aspect,(d.y*look.y-f*look.x)*1.55,z*1.00008-.16,z);
 world=p;tint=color;tex=uv;kind=surface;depth=z;
}`;
const frag=`precision highp float;
varying vec3 tint,world;varying vec2 tex;varying float kind,depth;
uniform sampler2D shadeMap;uniform vec4 carPose;
float hash(vec2 p){return fract(sin(dot(mod(p,499.),vec2(17.17,53.77)))*43758.54);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
 vec3 c=tint;
 if(kind>6.5){
  float grit=hash(floor(world.xz*4.))-.5;
  c*=1.+grit*.10;
  float shade=texture2D(shadeMap,clamp((world.xz+vec2(130.,70.))/vec2(260.,360.),0.,1.)).r;
  c*=mix(vec3(.74,.79,.76),vec3(1.),shade);
  vec2 delta=world.xz-carPose.xy;
  vec2 local=vec2(dot(delta,vec2(carPose.w,-carPose.z)),dot(delta,carPose.zw));
  c*=1.-.34*(1.-smoothstep(.72,1.19,length(local/vec2(1.15,2.18))));
 }else if(kind>5.5){
  c+=.035*sin(world.z*.12+world.x*.06)*(.4+.6*noise(world.xz*.15));
 }else if(kind>3.5){
  c=mix(vec3(.14,.23,.23),vec3(.59,.68,.68),smoothstep(.10,.88,1.-tex.y+.07*sin(tex.x*11.)));
 }else{c*=.98+.04*noise(world.xz*1.4+world.y);}
 float haze=(1.-exp(-max(depth-17.,0.)*.00145))*.89;
 gl_FragColor=vec4(mix(c,vec3(.79,.84,.77),haze),1.);
}`.replaceAll('GOAL_Z',goal.z.toFixed(4)).replaceAll('GOAL_X',goal.x.toFixed(4));
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
let program; if(gl){program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);}
const uniforms={};if(gl)for(const n of ['eye','object','rotation','heading','aspect','carPose','look','pitch','roll'])uniforms[n]=gl.getUniformLocation(program,n);
let seed=3801;function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
function bindSheet(unit,name,sheet){
 if(!gl)return;
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
 gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.uniform1i(gl.getUniformLocation(program,name),unit);
}

const shadowSheet=document.createElement('canvas');shadowSheet.width=1024;shadowSheet.height=1024;
const shadow=shadowSheet.getContext('2d');shadow.fillStyle='white';shadow.fillRect(0,0,1024,1024);
shadow.setTransform(1024/260,0,0,1024/360,130*1024/260,70*1024/360);
function canopyShadow(x,z,r){
 shadow.save();shadow.translate(x-r*.65,z+r*.5);shadow.rotate(-.35);shadow.scale(r*1.7,r*.86);
 const grad=shadow.createRadialGradient(0,0,0,0,0,1);grad.addColorStop(0,'#252d39d0');grad.addColorStop(.6,'#394139ae');grad.addColorStop(1,'#37423300');
 shadow.fillStyle=grad;shadow.fillRect(-1,-1,2,2);shadow.restore();
}
const rgb=h=>[16,8,0].map(n=>((h>>n)&255)/255);
let mesh=[];
function quad(a,b,c,d,h,shade=1,kind=0,band=0){
 const color=rgb(h).map(v=>v*shade);const lo=kind===2?(band*64+1)/512:0,hi=kind===2?(band*64+63)/512:1;
 for(const [p,u,v] of [[a,0,hi],[b,1,hi],[c,1,lo],[a,0,hi],[c,1,lo],[d,0,lo]])mesh.push(...p,...color,kind===3?(band+.004+u*.992)/4:u,v,kind);
}
function box(x,y,z,w,h,l,col){
 const a=x-w/2,b=x+w/2,c=z-l/2,d=z+l/2,t=y+h;
 quad([a,y,c],[b,y,c],[b,t,c],[a,t,c],col,.95);
 quad([b,y,d],[a,y,d],[a,t,d],[b,t,d],col,.8);
 quad([a,y,d],[a,y,c],[a,t,c],[a,t,d],col,1.05);
 quad([b,y,c],[b,y,d],[b,t,d],[b,t,c],col,.73);
 quad([a,t,c],[b,t,c],[b,t,d],[a,t,d],col,1.14);
 quad([a,y,d],[b,y,d],[b,y,c],[a,y,c],col,.76);
}
function beam(a,b,r,col){const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)||1;const perp=[dz/len*r,0,-dx/len*r];const add=(p,t,h)=>[p[0]+t*perp[0],p[1]+h,p[2]+t*perp[2]];quad(add(a,-1,0),add(b,-1,0),add(b,-1,r*2),add(a,-1,r*2),col);quad(add(a,1,r*2),add(b,1,r*2),add(b,-1,r*2),add(a,-1,r*2),col);}
const software=gl?null:canvasRenderer(canvas);
function upload(){if(!gl){const model=software.prepare(new Float32Array(mesh));mesh=[];return model;}const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW);const count=mesh.length/9;mesh=[];return {buffer,count};}
// Focus mesh on the driveable face. A coarser apron extends down to the river.
const xs=[-1100,-790,-560,-400,-260,-180,-130,-100];
for(let x=-84;x<=84;x+=4)xs.push(x);
xs.push(100,130,180,260,400,650,1000);
const zs=[-950,-650,-420,-260,-165,-100,-60];
for(let z=-40;z<=296;z+=4)zs.push(z);
zs.push(320,380,480,680,960);
// The river bends away beyond the village. Water, bank and tree line share this curve.
function shore(z){return -49-.63*z-18*Math.sin(z*.005)-105*(1-Math.cos(z*.004));}
function bank(x,z){return x-shore(z);}
function ground(x,z){return -12+(height(x,z)+12)*Hill.smooth(-3,27,bank(x,z));}
const fieldColors=[0x81aa54,0x86ad55,0x79a050,0x8ab056,0x82a84e];
const turf=(x,z)=>fieldColors[Math.abs((Math.imul(x|0,73)^Math.imul(z|0,137))%fieldColors.length)];
const sandColors=[0xbe9466,0xc59c71,0xc19969,0xb98c5c,0xc7a477];
function sandyFace(u,z){
 const width=Hill.smooth(128,170,z)*(1-Hill.smooth(203,226,z))*(18+4*Math.sin(z*.17));
 return width>0 && Math.abs(u-2*Math.sin(z*.09))<width;
}
function groundColor(u,z){
 if(!sandyFace(u,z))return turf(u,z);
 return sandColors[Math.floor(Math.abs(2*Math.sin(u*.36+z*.15)+2*Math.cos(z*.25-u*.13))*2)%sandColors.length];
}
function terrainPoint(u,z,extra=0){
 const x=track(z)+u;
 return [x,ground(x,z)+extra,z];
}
for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
 const u=xs[i-1],v=xs[i],z=zs[j-1],zz=zs[j],middle=(u+v)/2;
 if(Math.abs(middle)<4&&z>=-12&&zz<=212)continue;
 const corners=[terrainPoint(u,z),terrainPoint(v,z),terrainPoint(v,zz),terrainPoint(u,zz)];
 if(Math.abs(middle)>=20&&Math.abs(middle)<85&&z>=-40&&zz<=296){
  const y=Math.floor(ground(track((z+zz)/2)+middle,(z+zz)/2)/1.35)*1.35;
  const flat=corners.map(q=>[q[0],y,q[2]]);
  quad(...flat,groundColor(middle,(z+zz)/2),1,8);
  for(let side=0;side<4;side++){
   const du=[0,4,0,-4][side],dz=[-4,0,4,0][side];
   const neighbourZ=(z+zz)/2+dz,neighbourU=middle+du;
   const neighbourY=ground(track(neighbourZ)+neighbourU,neighbourZ);
   const onSteps=Math.abs(neighbourU)>=20&&Math.abs(neighbourU)<85&&neighbourZ>=-40&&neighbourZ<=296;
   const bottom=onSteps?Math.floor(neighbourY/1.35)*1.35:Math.min(corners[side][1],corners[(side+1)%4][1])-.3;
   if(bottom>=y)continue;
   const a=flat[side],b=flat[(side+1)%4];
   quad([a[0],bottom,a[2]],[b[0],bottom,b[2]],b,a,side%2?0x887151:0x987c52,.94,8);
  }
 }else quad(...corners,groundColor(middle,(z+zz)/2),1,8);
}
// Each road tile uses the same height field as the tyres, down to the bottom of a pothole.
function roadMesh(length,width,kind){
for(let z=-12;z<212;z+=length){
 for(let u=-4;u<4;u+=width){
  const midZ=z+length/2,midU=u+width/2,x=track(midZ)+midU;
  const soil=Hill.surface(x,midZ),rut=Math.abs(Math.abs(midU)-.9)<.38;
  const relief=Hill.relief(x,midZ),g=gradient(x,midZ);
  const color=soil==='mud'?(rut?0x73573e:0x8a714f):
   soil==='gravel'?(rut?0xab9d82:0x978e7d):
   soil==='grass'?groundColor(midU,midZ):sandyFace(midU,midZ)?(rut?0xb5895a:0xc9a377):(rut?0xc5a777:0xae8e62);
  const light=1+.095*(rand()-.5)+.42*relief+.18*(g.z-.25)-.11*g.x;
  quad(terrainPoint(u,z),terrainPoint(u+width,z),terrainPoint(u+width,z+length),terrainPoint(u,z+length),color,light,kind);
 }
}
}
roadMesh(.5,.5,9);
if(!gl)roadMesh(2,1,10);
// Follow the NE–SW river axis. Place a wooded island and the opposite bank across the water.

for(let z=-1800;z<1800;z+=30){
 const zz=z+30;
 const vertex=(t,w,y)=>[shore(t)-w,y,t];
 for(const [w1,w2,y,col,kind] of [[0,760,-5.3,0x739aa8,6],[760,1500,-4.8,0xa2ad89,0]]){
  quad(vertex(z,w1,y),vertex(z,w2,y),vertex(zz,w2,y),vertex(zz,w1,y),col,1,kind);
 }
 function island(t,side){
  const envelope=Math.max(0,1-Math.pow((t-70)/540,2));
  return 378+26*Math.sin(t*.008)+side*envelope*(36+7*Math.sin(t*.03));
 }
 if(Math.abs(z-70)<525){
  quad(vertex(z,island(z,-1),-4.4),vertex(z,island(z,1),-4.4),vertex(zz,island(zz,1),-4.4),vertex(zz,island(zz,-1),-4.4),0x929e70);
  const a=vertex(z,island(z,0),-4.35),b=vertex(zz,island(zz,0),-4.35);
  quad(a,b,[b[0],3.5+2*Math.sin(zz*.05),zz],[a[0],3.5+2*Math.sin(z*.05),z],0x607a64);
 }
 const a=vertex(z,760,-4.7),b=vertex(zz,760,-4.7);
 quad(a,b,[b[0],4+2*Math.sin(zz*.03),zz],[a[0],4+2*Math.sin(z*.03),z],0x687d6a);
}
function tree(x,z,size,pine){
 const y=ground(x,z)-.1;
 canopyShadow(x,z,size*.34);
 BlockArt.tree(box,x,y,z,size,pine);
}
BlockArt.sky(box);
function grove(cx,cz,radius,count){
 for(let i=0;i<count;i++){
  const a=rand()*Math.PI*2,r=Math.sqrt(rand())*radius,x=cx+r*Math.cos(a),z=cz+r*Math.sin(a);
  if(bank(x,z)>15 && (Math.abs(x-track(z))>17 || z< -15 || z>goal.z+24) &&
      !(x>14&&x<62&&z> -26&&z<35))tree(x,z,7+rand()*9,rand()<.66);
 }
}
for(const [x,z,r,n] of [[-24,6,14,17],[-29,38,14,14],[48,67,20,23],[70,117,25,30],[-38,114,17,10],[43,260,26,23],[-73,210,23,21],[-82,-5,32,25],[100,-45,35,30]])grove(x,z,r,n);
for(let i=0;i<85;i++){const z=-240+rand()*730;tree(shore(z)+20+rand()*9,z,8+rand()*7,rand()<.7);}
function cottage(x,z,wall,roof){
 BlockArt.cottage(box,x,ground(x,z)-.25,z,wall,roof);
}
cottage(18,-4,0xb79a6e,0x777e80);cottage(30,-16,0xa6a789,0x946952);cottage(41,-8,0xb9a282,0x6b7774);
// From the summit the metal roofs trace the low, inhabited side of the bend.
const roofColors=[0x9e5144,0x87999b,0x597d70,0xaaa99c];
for(let i=0;i<22;i++){
 const z=-35-i*14, x=shore(z)+32+(i%3)*13+5*Math.sin(i*1.7);
 const y=ground(x,z);
 box(x,y-.6,z,6.3,3.3,8.0,i%2?0xd6c4a1:0xbfa588);
 box(x,y+2.7,z,7.1,.68,8.8,roofColors[i%4]);
 box(x,y+3.38,z,4.4,.57,8.8,roofColors[i%4]);
}
// Spruce borders frame the bare crown and leave the overlook open.
for(let i=0;i<38;i++){
 const z=149+i*2.1;
 const side=i%2?1:-1, x=track(z)+side*(26+5*Math.sin(i*2.3));
 tree(x,z,7.5+3*Math.sin(i*1.3),true);
}
for(let i=0;i<32;i++){
 const z=132+(i*17)%83,u=(i%2?1:-1)*(6+(i*7)%14),x=track(z)+u;
 box(x,ground(x,z)-.14,z,1.65,.93,1.4,0x788747);
}
for(let z=-13;z<17;z+=2.4){
 const x=15.8,y=ground(x,z);box(x,y,z,.11,1.05,.12,0x887959);
 for(const h of [.38,.78])beam([x,y+h,z],[x,ground(x,z+2.4)+h,z+2.4],.045,0xa69773);
}
// Sparse square flower heads and stems beside the track.
for(let i=0;i<410;i++){
 const z=rand()*212,x=track(z)+(rand()<.5?-1:1)*(3.9+rand()*12);
 const y=ground(x,z)-.04,h=.15+rand()*.22;
 box(x,y,z,.06,h,.06,0x647d39);
 if(i%3===0)box(x,y+h,z,.17,.10,.16,i%2?0xffdc73:0xe9e2cb);
}
const finishTop=BlockArt.finish(box,goal,ground);
bindSheet(2,'shadeMap',shadowSheet);if(gl)gl.activeTexture(gl.TEXTURE0);
const sceneModel=upload();
const landscape=gl?sceneModel:software.partition(sceneModel);
// The tyre profile is revolved about the axle. The spare uses the same mesh facing aft.
function wheel(x,y,z,r,width,spare=false){
 const point=(t,radius,offset)=>spare?[x+Math.cos(t)*radius,y+Math.sin(t)*radius,z+offset]:[x+offset,y+Math.sin(t)*radius,z+Math.cos(t)*radius];
 const shape=[[-.5,.62],[-.5,.86],[-.40,1],[.4,1],[.5,.86],[.5,.62]];
 for(let i=0;i<12;i++){let a=i*Math.PI/6,b=a+Math.PI/6;
 for(let j=0;j<shape.length-1;j++){let [u,ru]=shape[j],[v,rv]=shape[j+1];quad(point(a,ru*r,u*width),point(b,ru*r,u*width),point(b,rv*r,v*width),point(a,rv*r,v*width),0x353935,.79+.19*Math.sin(a)+.09*(i%2));}
 for(let side of [-1,1]){
 let off=width*.505*side;quad(point(a,r*.62,off),point(b,r*.62,off),point(b,r*.23,off),point(a,r*.23,off),i%3?0x566064:0xbbb8a5);
 quad(point(a,r*.23,off),point(b,r*.23,off),point(0,0,off),point(0,0,off),0x999a8a);}
 }}
box(0,.10,0,1.72,.39,3.08,0x383d37);
box(0,.48,0,1.82,.46,3.65,0x939b8c);box(0,.88,0,1.85,.40,3.63,0x375747);
// Slanted pillars, a short bonnet and dark window rubber define the short wheelbase.
const belt=1.28,roof=2.10;
quad([-.86,belt,-1.81],[.86,belt,-1.81],[.77,roof,-1.68],[-.77,roof,-1.68],0x365143);
quad([.86,belt,1.03],[-.86,belt,1.03],[-.77,roof,.57],[.77,roof,.57],0x486552);
for(const side of [-1,1])quad([side*.86,belt,-1.81],[side*.86,belt,1.03],[side*.77,roof,.57],[side*.77,roof,-1.68],0x3c5a48);
box(0,roof,-.55,1.6,.075,2.32,0x526b58);
for(const side of [-1,1]){
 box(side*.79,roof+.045,-.55,.045,.045,2.29,0x728170);
 box(side*.93,.87,-.03,.035,.045,3.35,0x293e35);
}

box(0,1.31,1.24,1.74,.085,1.1,0x607665);
quad([-.766,1.42,-1.795],[.766,1.42,-1.795],[.704,2.006,-1.709],[-.704,2.006,-1.709],0xffffff,1,4);
quad([.765,1.41,.974],[-.765,1.41,.974],[-.702,2.008,.635],[.702,2.008,.635],0xffffff,1,4);
box(-.55,1.045,-1.843,.22,.06,.06,0x252f2b);
box(0,.64,-1.837,1.79,.055,.09,0x434a42);
for(const side of [-1,1]){
 const lo=side*.85,hi=side*.79;
 quad([lo,1.43,-1.66],[lo,1.43,-.56],[hi,1.99,-.56],[hi,1.99,-1.59],0xffffff,1,4);
 quad([lo,1.43,-.44],[lo,1.43,.89],[hi,1.99,.54],[hi,1.99,-.44],0xffffff,1,4);
 box(side*.936,.96,.60,.025,.27,.018,0x263c31);
 for(const axle of [-1.14,1.13]){
  box(side*.946,.79,axle,.13,.12,.82,0x91998b);
  for(const end of [-1,1])box(side*.944,.54,axle+end*.41,.13,.27,.12,0x858c7e);
 }
 box(side*.94,.65,-.1,.12,.11,1.9,0x828b81);box(side*.937,1.21,-.39,.055,.055,.20,0x232d29);
 box(side*.99,1.48,.61,.25,.16,.19,0x394d40);

 box(side*.76,.74,-1.825,.22,.39,.09,0x8c342f);box(side*.76,.96,-1.88,.21,.063,.026,0xd29155);
 box(side*.65,1.01,1.83,.41,.18,.06,0xd9cb9e);
}
box(0,.46,-1.86,1.92,.17,.19,0x72796d);box(0,.49,1.85,1.92,.17,.17,0x737c70);
box(-.48,.79,-1.84,.44,.14,.025,0xd7cbb1);wheel(.26,1.10,-1.91,.415,.29,true);
box(0,1.47,-1.835,.65,.026,.04,0x39433e);
for(let i=0;i<6;i++)box(-.29+i*.115,.90,1.836,.055,.15,.05,0x29352c);
const jeep=upload();
wheel(0,0,0,Ride.radius,.39);
for(const side of [-1,1]){
 box(side*.203,.12,.04,.025,.23,.075,0xd6ceb5);
 box(side*.205,-.13,-.04,.026,.10,.06,0x455457);
}
const tyre=upload();
const ride=Ride.create();
const sound=engineAudio(document.querySelector('#sound'));
const keyboard=new Set(),fingers=new Map();
const buttons=Array.from(document.querySelectorAll('[data-key]'));
const held=key=>keyboard.has(key)||Array.from(fingers.values()).includes(key);
const refresh=()=>buttons.forEach(b=>b.classList.toggle('held',held(b.dataset.key)));
function releaseAll(){keyboard.clear();fingers.clear();refresh();}
const state={};let cameraAngle,cameraLook,cameraHeight,camX,camZ,paused=false;
const arrival=document.querySelector('#arrival'),gearButtons=document.querySelectorAll('[data-gear]');
const finishHint=document.querySelector('#finishHint');
const clock=document.querySelector('#clock'),gripLabel=document.querySelector('#grip');
const recordKey='chaik-driver.hill.traction.v1';
let bestTime=Infinity,bestHeight=0;
try{
 const record=JSON.parse(localStorage.getItem(recordKey));
 if(record&&Number.isFinite(record.time)&&record.time>0)bestTime=record.time;
 if(record&&Number.isFinite(record.height))bestHeight=clamp(record.height,0,63);
}catch{}
function saveRecord(){
 try{localStorage.setItem(recordKey,JSON.stringify({time:Number.isFinite(bestTime)?bestTime:null,height:bestHeight}));}catch{}
}
function formatTime(seconds){
 const tenths=Math.floor(seconds*10+.00001);
 return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+','+(tenths%10);
}
function setGear(low){
 state.low=low;
 for(const button of gearButtons){
  button.setAttribute('aria-pressed',String(low));
  if(button.id==='gear')button.textContent=low?'Пониженная · вкл':'Пониженная · выкл';
 }
}
function toggleGear(){sound.wake();setGear(!state.low);}
for(const button of gearButtons){
 if(button.id==='touchGear'){
  // A second finger can switch range while the first keeps the throttle down.
  button.addEventListener('pointerdown',e=>{if(e.button===0){e.preventDefault();toggleGear();}});
  button.addEventListener('click',e=>{if(e.detail===0)toggleGear();});
 }else button.addEventListener('click',toggleGear);
}
function reset(){
 Object.assign(state,{x:0,z:0,speed:0,steer:0,angle:Math.atan2(track(3),3),arrived:false,orbit:0,slip:0,elapsed:0,started:false});
 Ride.update(ride,state,0);
 setGear(false);cameraAngle=state.angle;cameraLook=-.136;camX=state.x-Math.sin(cameraAngle)*6.8;camZ=state.z-Math.cos(cameraAngle)*6.8;
 cameraHeight=height(camX,camZ)+3.05;arrival.hidden=true;releaseAll();paused=true;
}
reset();document.querySelector('#reset').onclick=()=>{sound.wake();reset();};
const arrows=buttons.map(b=>b.dataset.key);
for(const name of ['keydown','keyup'])window.addEventListener(name,e=>{
 if(name==='keydown'&&!e.repeat&&(arrows.includes(e.key)||e.code==='KeyL'||e.code==='KeyR'))sound.wake();
 if(e.code==='KeyL'&&name==='keydown'){if(!e.repeat)setGear(!state.low);return;}
 if(e.code==='KeyR'&&name==='keydown'){reset();return;}
 if(!arrows.includes(e.key))return;
 e.preventDefault();if(name==='keydown'){keyboard.add(e.key);paused=false;}else keyboard.delete(e.key);refresh();
});
const pad=document.querySelector('.touch');
for(const event of ['contextmenu','selectstart','dragstart'])pad.addEventListener(event,e=>e.preventDefault());
for(const b of buttons){
 b.addEventListener('pointerup',sound.wake);
 b.addEventListener('pointerdown',e=>{sound.wake();e.preventDefault();b.setPointerCapture(e.pointerId);fingers.set(e.pointerId,b.dataset.key);paused=false;refresh();});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>{fingers.delete(e.pointerId);refresh();});
}
function pause(){sound.quiet();releaseAll();paused=true;state.speed=0;}
window.addEventListener('blur',pause);window.addEventListener('pagehide',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
const attributes=!gl?[]:[['pos',3,0],['color',3,12],['uv',2,24],['surface',1,32]].map(([n,size,offset])=>({loc:gl.getAttribLocation(program,n),size,offset}));
for(const a of attributes)gl.enableVertexAttribArray(a.loc);
function draw(model,x,y,z,yaw,pitch=0,roll=0){
 gl.uniform3f(uniforms.object,x,y,z);
 for(const [key,angle] of [['rotation',yaw],['pitch',pitch],['roll',roll]])gl.uniform2f(uniforms[key],Math.sin(angle),Math.cos(angle));
 gl.bindBuffer(gl.ARRAY_BUFFER,model.buffer);
 for(const a of attributes)gl.vertexAttribPointer(a.loc,a.size,gl.FLOAT,false,36,a.offset);
 gl.drawArrays(gl.TRIANGLES,0,model.count);
}
if(gl){gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);}
const route=document.querySelector('#route'),speed=document.querySelector('#speed'),slope=document.querySelector('#slope');
const profile=document.querySelector('#profile').getContext('2d');
function drawProfile(){
 const peakHeight=height(goal.x,goal.z),startHeight=height(0,0);
 const chart=(z)=>50-41*(height(track(z),z)-startHeight)/Math.max(1,peakHeight-startHeight);
 profile.clearRect(0,0,256,58);profile.beginPath();profile.moveTo(3,55);
 for(let k=0;k<=64;k++)profile.lineTo(3+k*3.9,chart(goal.z*k/64));
 profile.lineTo(253,55);profile.closePath();profile.fillStyle='#ffefc84d';profile.fill();
 profile.beginPath();
 for(let k=0;k<=64;k++){const x=3+k*3.9,y=chart(goal.z*k/64);if(k===0)profile.moveTo(x,y);else profile.lineTo(x,y);}
 profile.strokeStyle='#fff4d4';profile.lineWidth=2.2;profile.stroke();
 const t=clamp(state.z/goal.z,0,1);profile.beginPath();profile.arc(3+249.6*t,chart(goal.z*t),4.2,0,2*Math.PI);profile.fillStyle='#ffdc87';profile.fill();
}
function step(dt){
 if(!paused&&!state.arrived){
  const gas=held('ArrowUp'),brake=held('ArrowDown');
  state.started=state.started||gas||brake;
  if(state.started){
   state.elapsed+=dt;
   const finished=Hill.advance(state,{gas,brake,low:state.low,turn:Number(held('ArrowRight'))-Number(held('ArrowLeft'))},dt);
   const reached=Math.floor(clamp(height(state.x,state.z)-height(0,0),0,63));
   if(reached>bestHeight){bestHeight=reached;saveRecord();}
   if(finished){
    state.arrived=true;state.speed=0;releaseAll();
    const improved=state.elapsed<bestTime;
    bestTime=Math.min(bestTime,state.elapsed);bestHeight=63;saveRecord();
    arrival.textContent=(improved?'Личный рекорд':'Вершина достигнута')+' · '+formatTime(state.elapsed);
    arrival.hidden=false;
   }
  }
 }
 const drive=Number(held('ArrowUp'))-Number(held('ArrowDown'));
 Ride.update(ride,state,dt,paused||state.arrived?0:drive);
 if(state.arrived)state.orbit=clamp(state.orbit+dt*.25,0,1);
 const blend=Hill.smooth(0,1,state.orbit);
 const panorama=-2.95;
 const target=state.arrived?state.angle+Math.atan2(Math.sin(panorama-state.angle),Math.cos(panorama-state.angle))*blend:state.angle;
 cameraAngle+=Math.atan2(Math.sin(target-cameraAngle),Math.cos(target-cameraAngle))*(1-Math.exp(-5*dt));
 const dx=Math.sin(cameraAngle),dz=Math.cos(cameraAngle),back=7.1+blend*2.8;
 camX=state.x-dx*back-dz*2.45;camZ=state.z-dz*back+dx*2.45;
 const roadHeight=height(state.x,state.z),eyeY=Math.max(ground(camX,camZ)+2.00,roadHeight+3.35+(ground(camX,camZ)-roadHeight)*.66+blend*4.60);
 const aimY=height(state.x+dx*6,state.z+dz*6)+1.18;
 const aim=clamp(Math.atan2(aimY-eyeY,back+6),-.39,.63);
 cameraHeight+=(eyeY-cameraHeight)*(1-Math.exp(-12*dt));
 cameraLook+=(aim-cameraLook)*(1-Math.exp(-8*dt));
}
// Project the summit above the terrain until the actual banner is large enough to read.
function placeFinishHint(viewAngle,aspect){
 const dx=goal.x-camX,dz=goal.z-camZ,dy=finishTop+.7-cameraHeight;
 const forward=dx*Math.sin(viewAngle)+dz*Math.cos(viewAngle);
 const depth=forward*Math.cos(cameraLook)+dy*Math.sin(cameraLook);
 const side=dx*Math.cos(viewAngle)-dz*Math.sin(viewAngle);
 const up=dy*Math.cos(cameraLook)-forward*Math.sin(cameraLook);
 finishHint.hidden=state.arrived||depth<38;
 if(finishHint.hidden)return;
 const x=.5+.775*side/(depth*aspect),y=.5-.775*up/depth;
 finishHint.hidden=x<.06||x>.94||y<.09||y>.90;
 if(!finishHint.hidden){finishHint.style.left=x*100+'%';finishHint.style.top=y*100+'%';}
}
let last=performance.now(),hudTime=-1;
let lastView;
function frame(now){
 const dt=clamp((now-last)/1000,0,.09);last=now;
 const steps=Math.max(1,Math.ceil(dt*90));for(let k=0;k<steps;k++)step(dt/steps);
 const gas=held('ArrowUp'),brake=held('ArrowDown');
 const throttle=!paused&&!state.arrived&&(gas&&!brake||brake&&!gas&&state.speed<=0);
 sound.update(state.speed,state.low,throttle,state.slip);
 const scale=Math.min(devicePixelRatio||1,gl?1.1:1,(gl?1100:850)/Math.max(canvas.clientWidth,canvas.clientHeight));
 const w=Math.max(1,Math.round(canvas.clientWidth*scale)),h=Math.max(1,Math.round(canvas.clientHeight*scale));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;if(gl)gl.viewport(0,0,w,h);}
 const dx=Math.sin(state.angle),dz=Math.cos(state.angle),g=gradient(state.x,state.z),grade=g.x*dx+g.z*dz;
 const viewAngle=cameraAngle+.17;
 placeFinishHint(viewAngle,w/h);
 const models=[{model:jeep,pose:ride.body},...ride.wheels.map(pose=>({model:tyre,pose}))];
 if(gl){
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform1f(uniforms.aspect,w/h);gl.uniform3f(uniforms.eye,camX,cameraHeight,camZ);
 gl.uniform2f(uniforms.heading,Math.sin(viewAngle),Math.cos(viewAngle));gl.uniform2f(uniforms.look,Math.sin(cameraLook),Math.cos(cameraLook));
 gl.uniform4f(uniforms.carPose,state.x,state.z,dx,dz);
 draw(landscape,0,0,0,0);
 for(const {model,pose} of models)draw(model,pose.x,pose.y,pose.z,pose.angle,pose.pitch,pose.roll);
 }else{
  const signature=[w,h,camX,camZ,cameraHeight,viewAngle,cameraLook,ride.body.x,ride.body.y,ride.body.z,ride.body.angle,ride.body.pitch,ride.body.roll,...ride.wheels.flatMap(w=>[w.spin,w.angle])];
  if(!lastView||signature.some((v,i)=>Math.abs(v-lastView[i])>.00004)){
   lastView=signature;
   software.render(landscape,models,{w,h,x:camX,y:cameraHeight,z:camZ,angle:viewAngle,look:cameraLook},ride.body);
  }
 }
 if(now-hudTime>90||hudTime<0){
  speed.textContent=Math.round(Math.abs(state.speed)*3.6);
  const deg=Math.round(Math.atan(grade)*180/Math.PI);
  slope.textContent='Уклон '+deg+'°';
  route.textContent=state.arrived?'Лысая гора':Math.round(Math.hypot(goal.x-state.x,goal.z-state.z))+' м до вершины';
  const soil=Hill.surface(state.x,state.z);
  const label={dirt:'Сухая колея',grass:'Трава',mud:'Грязь',gravel:'Осыпь'}[soil];
  gripLabel.textContent=state.slip>.45?label+' · пробуксовка':label;
  gripLabel.classList.toggle('slip',state.slip>.45);
  const help=document.querySelector('#recovery');
  help.hidden=state.arrived||state.low||state.slip<.70||Math.abs(state.speed)>1.8;
  const record=Number.isFinite(bestTime)?'Лучшее '+formatTime(bestTime):'Лучший набор +'+bestHeight+' м';
  clock.textContent=formatTime(state.elapsed)+' · '+record;
  drawProfile();hudTime=now;
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
}
