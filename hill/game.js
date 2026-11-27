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
uniform sampler2D foliage,shadeMap;uniform vec4 carPose;
float hash(vec2 p){return fract(sin(dot(mod(p,499.),vec2(17.17,53.77)))*43758.54);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
 vec3 c=tint;
 if(kind>6.5){
  float grit=noise(world.xz*3.)-.5;
  c*=1.+grit*.23;
 }else if(kind>5.5){
  c+=.035*sin(world.z*.12+world.x*.06)*(.4+.6*noise(world.xz*.15));
 }else if(kind>4.5){
  vec2 p=world.xz;
  float grass=noise(p*.37),grain=hash(floor(p*21.));
  c*=.91+.13*noise(p*.053)+.11*grass+(grain-.5)*.13*exp(-depth*.022);
  float t=clamp(p.y/GOAL_Z,0.,1.);
  float line=GOAL_X*t+26.*sin(3.141593*t);
  float offset=abs(p.x-line)+.17*(grass-.5);
  float path=(1.-smoothstep(1.9,2.65,offset))*smoothstep(-14.,-5.,p.y)*(1.-smoothstep(GOAL_Z,GOAL_Z+7.,p.y));
  float rut=1.-smoothstep(.19,.54,abs(offset-.81));
  vec3 earth=mix(vec3(.60,.52,.35),vec3(.69,.59,.41),rut);
  earth+=.065*(grass-.5)+.13*(grain-.5)*exp(-depth*.028);
  c=mix(c,earth,path*(.45+.47*rut+.08*grass));
  float s=texture2D(shadeMap,clamp((p+vec2(130.,70.))/vec2(260.,360.),0.,1.)).r;
  c*=mix(vec3(.59,.65,.66),vec3(1.),s);
  vec2 delta=p-carPose.xy-vec2(.24,.19);
  vec2 local=vec2(dot(delta,vec2(carPose.w,-carPose.z)),dot(delta,carPose.zw));
  c*=1.-.42*(1.-smoothstep(.7,1.24,length(local/vec2(1.18,2.24))));
 }else if(kind>3.5){
  c=mix(vec3(.14,.23,.23),vec3(.59,.68,.68),smoothstep(.10,.88,1.-tex.y+.07*sin(tex.x*11.)));
 }else if(kind>2.5){
  vec4 leaf=texture2D(foliage,tex);if(leaf.a<.40)discard;c*=leaf.rgb;
 }else{c*=.98+.04*noise(world.xz*1.4+world.y);}
 float haze=(1.-exp(-max(depth-17.,0.)*.00145))*.89;
 gl_FragColor=vec4(mix(c,vec3(.79,.84,.77),haze),1.);
}`.replaceAll('GOAL_Z',goal.z.toFixed(4)).replaceAll('GOAL_X',goal.x.toFixed(4));
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
let program; if(gl){program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);}
const uniforms={};if(gl)for(const n of ['eye','object','rotation','heading','aspect','carPose','look','pitch','roll'])uniforms[n]=gl.getUniformLocation(program,n);
let seed=3801;function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
// Each tree uses three intersecting cutouts painted with twigs and clusters of leaves.
const leafSheet=document.createElement('canvas');leafSheet.width=1024;leafSheet.height=512;
const leaf=leafSheet.getContext('2d');
function paintTree(index){
 const tall=index<2,cx=index*256+128;
 leaf.save();leaf.beginPath();leaf.rect(index*256,0,256,512);leaf.clip();
 function limb(x,y,toX,toY,width){leaf.beginPath();leaf.moveTo(x,y);leaf.lineTo(toX,toY);leaf.strokeStyle=tall?'#8f9082':'#665e52';leaf.lineWidth=width;leaf.stroke();}
 limb(cx,510,cx+2,74,5);
 const clusters=[];
 for(let i=0;i<84;i++){
  const t=(i+.5)/84, y=39+t*315;
  const width=Math.pow(Math.sin(t*Math.PI),.58)*(tall?75:94);
  const x=cx+(rand()*2-1)*width,tip=y+rand()*13;
  limb(cx,Math.min(470,y+60),x,tip,1+2*t);
  clusters.push([x,tip,11+rand()*16]);
 }
 for(const [x,y,r] of clusters){
  for(let j=0;j<90;j++){const a=rand()*6.283,rr=Math.sqrt(rand())*r;
   const dx=Math.cos(a)*rr,dy=Math.sin(a)*rr*1.38;
   const light=rand()*.35+.38-(dx+dy)/(r*9);
   leaf.fillStyle='rgb('+[69+light*80,86+light*78,53+light*51].map(Math.round).join(',')+')';
   leaf.fillRect(x+dx,y+dy,2+rand()*5,2+rand()*6);
  }
 }
 leaf.restore();
}

function paintPine(index){
 const cx=128+index*256;
 leaf.fillStyle='#786949';leaf.fillRect(cx-3,125,6,384);
 for(let i=0;i<66;i++){
  const y=27+i*5.35,w=7+(i/65)**.82*85;
  const span=w*(.64+.36*rand());
  for(const side of [-1,1]){
   const start=cx+side*span,tip=y+18+rand()*17;
   leaf.beginPath();leaf.moveTo(cx,y-5);leaf.lineTo(start,tip);
   leaf.lineTo(cx+side*span*.5,tip+6);leaf.lineTo(cx,y+7);leaf.closePath();
   leaf.fillStyle=side<0?['#687951','#79885e','#71835a'][i%3]:['#4f664b','#5b704d','#607352'][i%3];leaf.fill();
   for(let k=0;k<24;k++){
    const t=rand(),x=cx+side*span*t,yy=y+(tip-y)*t;
    leaf.fillRect(x-1,yy+rand()*6,3+rand()*4,3+rand()*6);
   }
  }
 }
}
for(let i=0;i<4;i++){if(i<2)paintTree(i);else paintPine(i);}
function bindSheet(unit,name,sheet){
 if(!gl)return;
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
 gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.uniform1i(gl.getUniformLocation(program,name),unit);
}
bindSheet(1,'foliage',leafSheet);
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
}
function beam(a,b,r,col){const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)||1;const perp=[dz/len*r,0,-dx/len*r];const add=(p,t,h)=>[p[0]+t*perp[0],p[1]+h,p[2]+t*perp[2]];quad(add(a,-1,0),add(b,-1,0),add(b,-1,r*2),add(a,-1,r*2),col);quad(add(a,1,r*2),add(b,1,r*2),add(b,-1,r*2),add(a,-1,r*2),col);}
const software=gl?null:canvasRenderer(canvas,leafSheet);
function upload(){if(!gl){const model=software.prepare(new Float32Array(mesh));mesh=[];return model;}const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW);const count=mesh.length/9;mesh=[];return {buffer,count};}
// Focus mesh on the driveable face. A coarser apron extends down to the river.
const xs=[-1100,-790,-560,-400,-260,-180,-130,-100];
for(let x=-84;x<=84;x+=4)xs.push(x);
xs.push(100,130,180,260,400,650,1000);
const zs=[-950,-650,-420,-260,-165,-100,-60];
for(let z=-40;z<=296;z+=4)zs.push(z);
zs.push(320,380,480,680,960);
function bank(x,z){return x+.63*z+49+18*Math.sin(z*.005);}
function ground(x,z){return -12+(height(x,z)+12)*Hill.smooth(-3,27,bank(x,z));}
for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
 const x=xs[i-1],xx=xs[i],z=zs[j-1],zz=zs[j];
 const p=(a,b)=>[a,ground(a,b),b],midX=(x+xx)/2,midZ=(z+zz)/2;
 const g=gradient(midX,midZ);
 const light=.99-.18*g.x+.21*g.z;
 quad(p(x,z),p(xx,z),p(xx,zz),p(x,zz),0xa5ad68,light,5);
}
// Follow the NE–SW river axis. Place a wooded island and the opposite bank across the water.
const shore=z=>-49-.63*z-18*Math.sin(z*.005);
for(let z=-1800;z<1800;z+=30){
 const zz=z+30;
 const vertex=(t,w,y)=>[shore(t)-w,y,t];
 for(const [w1,w2,y,col,kind] of [[0,760,-5.3,0x87b0b1,6],[760,1500,-4.8,0xa2ad89,0]]){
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
const treeSprites=[];
function tree(x,z,size,pine){
 const base=ground(x,z)-.12;
 const band=(pine?2:0)+Math.floor(rand()*2),angle=rand()*2,r=size*(pine?.31:.35);
 treeSprites.push({x,y:base,z,h:size,r,band});
 canopyShadow(x,z,r);
 box(x,base,z,size*.032,size*.55,size*.032,pine?0x796f59:0xc5bdb0);
 for(let i=0;i<3;i++){
  const a=angle+i*Math.PI/3,dx=Math.cos(a)*r,dz=Math.sin(a)*r;
  quad([x-dx,base,z-dz],[x+dx,base,z+dz],[x+dx,base+size,z+dz],[x-dx,base+size,z-dz],0xf7f5dd,1,3,band);
 }
}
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
 const y=ground(x,z)-.25,w=6.6,l=8,top=y+3.45,peak=top+1.9;
 box(x,y-.5,z,w,.95,l,0x858475);box(x,y+.4,z,w,3.05,l,wall);
 for(const k of [-1,1]){
  const edge=x+k*(w/2+.38);
  quad([edge,top,z-l/2-.4],[edge,top,z+l/2+.4],[x,peak,z+l/2+.4],[x,peak,z-l/2-.4],roof,k>0?.79:1.03);
  const end=z+k*(l/2+.01);
  quad([x-w/2,top,end],[x+w/2,top,end],[x,peak,end],[x,peak,end],wall);
  for(const u of [-1.55,1.55]){
   box(x+u,y+1.35,end,1.19,1.30,.15,0xe0d6b8);box(x+u,y+1.46,end+k*.08,.93,1.08,.1,0x637b7a);
  }
 }
 for(const u of [-2.1,1.8]){
  box(x-w/2,y+1.37,z+u,.12,1.28,1.22,0xe1d7b9);box(x-w/2-.06,y+1.48,z+u,.1,1.05,.98,0x5d7574);
 }
 box(x+1,peak-.5,z+1,.64,1.4,.64,0x947c68);
}
cottage(18,-4,0xb79a6e,0x777e80);cottage(30,-16,0xa6a789,0x946952);cottage(41,-8,0xb9a282,0x6b7774);
for(let z=-13;z<17;z+=2.4){
 const x=15.8,y=ground(x,z);box(x,y,z,.11,1.05,.12,0x887959);
 for(const h of [.38,.78])beam([x,y+h,z],[x,ground(x,z+2.4)+h,z+2.4],.045,0xa69773);
}
// Wet ruts and pale loose scree follow the physical footprints, including the narrow ends.
for(const patch of Hill.patches){
 const mud=patch.type==='mud',point=(z,t,lift)=>{
  const [lo,hi]=Hill.banks(patch,z),x=lo+(hi-lo)*t;
  return [x,height(x,z)+lift,z];
 };
 for(let z=patch.from;z<patch.to;z+=1){
  for(let band=0;band<8;band++){
   const a=band/8,b=(band+1)/8;
   const color=mud?0x786348:0xaaa18c;
   quad(point(z,a,.105),point(z,b,.105),point(z+1,b,.105),point(z+1,a,.105),color,.94+.09*rand(),7);
  }
  for(let k=0;k<8;k++){
   const t=.04+.90*rand(),zz=z+.3*rand(),span=mud?.035:.018,length=mud?.53:.18;
   quad(point(zz,t,.119),point(zz,t+span,.119),point(zz+length,t+span,.119),point(zz+length,t,.119),
     mud?(k%3?0x695843:0x9a9781):(k%2?0x827e73:0xcebf9f),1,7);
  }
 }
}
// Seed heads and meadow flowers give the close verge a different texture from the tyre ruts.
for(let i=0;i<7800;i++){
 const z=-15+rand()*(goal.z+42),x=track(z)+(rand()>.5?1:-1)*(2.2+rand()*rand()*58);
 if(['mud','gravel'].includes(Hill.surface(x,z)))continue;
 const y=height(x,z)-.035,h=.12+rand()*.28,w=.025+rand()*.057;
 const c=rand()<.41?0xb8b06c:0x8b9a58;
 quad([x-w,y,z],[x+w,y,z+.03],[x+.09,y+h,z+.04],[x+.09,y+h,z+.04],c);
 if(i%17===0)quad([x+.055,y+h-.02,z],[x+.13,y+h-.02,z],[x+.115,y+h+.062,z],[x+.067,y+h+.048,z],i%51===0?0xc8a3b0:0xf1e8be);
}
bindSheet(2,'shadeMap',shadowSheet);if(gl)gl.activeTexture(gl.TEXTURE0);
const landscape=upload();
// The tyre profile is revolved about the axle. The spare uses the same mesh facing aft.
function wheel(x,y,z,r,width,spare=false){
 const point=(t,radius,offset)=>spare?[x+Math.cos(t)*radius,y+Math.sin(t)*radius,z+offset]:[x+offset,y+Math.sin(t)*radius,z+Math.cos(t)*radius];
 const shape=[[-.5,.62],[-.5,.86],[-.40,1],[.4,1],[.5,.86],[.5,.62]];
 for(let i=0;i<16;i++){let a=i*Math.PI/8,b=a+Math.PI/8;
 for(let j=0;j<shape.length-1;j++){let [u,ru]=shape[j],[v,rv]=shape[j+1];quad(point(a,ru*r,u*width),point(b,ru*r,u*width),point(b,rv*r,v*width),point(a,rv*r,v*width),0x353935,.79+.19*Math.sin(a)+.09*(i%2));}
 for(let side of [-1,1]){
 let off=width*.505*side;quad(point(a,r*.62,off),point(b,r*.62,off),point(b,r*.23,off),point(a,r*.23,off),i%2?0x818680:0x5c625d);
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
 for(let z of [-1.14,1.13])wheel(side*.88,.43,z,.42,.27);
 box(side*.76,.74,-1.825,.22,.39,.09,0x8c342f);box(side*.76,.96,-1.88,.21,.063,.026,0xd29155);
 box(side*.65,1.01,1.83,.41,.18,.06,0xd9cb9e);
}
box(0,.46,-1.86,1.92,.17,.19,0x72796d);box(0,.49,1.85,1.92,.17,.17,0x737c70);
box(-.48,.79,-1.84,.44,.14,.025,0xd7cbb1);wheel(.26,1.10,-1.91,.415,.29,true);
box(0,1.47,-1.835,.65,.026,.04,0x39433e);
for(let i=0;i<6;i++)box(-.29+i*.115,.90,1.836,.055,.15,.05,0x29352c);
const jeep=upload();
const keyboard=new Set(),fingers=new Map();
const buttons=Array.from(document.querySelectorAll('[data-key]'));
const held=key=>keyboard.has(key)||Array.from(fingers.values()).includes(key);
const refresh=()=>buttons.forEach(b=>b.classList.toggle('held',held(b.dataset.key)));
function releaseAll(){keyboard.clear();fingers.clear();refresh();}
const state={};let cameraAngle,cameraLook,cameraHeight,camX,camZ,paused=false;
const arrival=document.querySelector('#arrival'),gear=document.querySelector('#gear');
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
 state.low=low;gear.setAttribute('aria-pressed',String(low));
 gear.textContent=low?'Пониженная · вкл':'Пониженная · выкл';
}
gear.onclick=()=>setGear(!state.low);
function reset(){
 Object.assign(state,{x:0,z:0,speed:0,steer:0,angle:Math.atan2(track(3),3),arrived:false,orbit:0,slip:0,elapsed:0,started:false});
 setGear(false);cameraAngle=state.angle;cameraLook=-.136;camX=state.x-Math.sin(cameraAngle)*6.8;camZ=state.z-Math.cos(cameraAngle)*6.8;
 cameraHeight=height(camX,camZ)+3.05;arrival.hidden=true;releaseAll();paused=true;
}
reset();document.querySelector('#reset').onclick=reset;
const arrows=buttons.map(b=>b.dataset.key);
for(const name of ['keydown','keyup'])window.addEventListener(name,e=>{
 if(e.code==='KeyL'&&name==='keydown'){if(!e.repeat)setGear(!state.low);return;}
 if(e.code==='KeyR'&&name==='keydown'){reset();return;}
 if(!arrows.includes(e.key))return;
 e.preventDefault();if(name==='keydown'){keyboard.add(e.key);paused=false;}else keyboard.delete(e.key);refresh();
});
const pad=document.querySelector('.touch');
for(const event of ['contextmenu','selectstart','dragstart'])pad.addEventListener(event,e=>e.preventDefault());
for(const b of buttons){
 b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);fingers.set(e.pointerId,b.dataset.key);paused=false;refresh();});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>{fingers.delete(e.pointerId);refresh();});
}
function pause(){releaseAll();paused=true;state.speed=0;}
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
 if(state.arrived)state.orbit=clamp(state.orbit+dt*.25,0,1);
 const blend=Hill.smooth(0,1,state.orbit);
 const panorama=-2.01;
 const target=state.arrived?state.angle+Math.atan2(Math.sin(panorama-state.angle),Math.cos(panorama-state.angle))*blend:state.angle;
 cameraAngle+=Math.atan2(Math.sin(target-cameraAngle),Math.cos(target-cameraAngle))*(1-Math.exp(-5*dt));
 const dx=Math.sin(cameraAngle),dz=Math.cos(cameraAngle),back=7.1+blend*2.8;
 camX=state.x-dx*back;camZ=state.z-dz*back;
 const roadHeight=height(state.x,state.z),eyeY=Math.max(ground(camX,camZ)+2.00,roadHeight+3.35+(ground(camX,camZ)-roadHeight)*.66+blend*1.05);
 const aimY=height(state.x+dx*6,state.z+dz*6)+1.18;
 const aim=clamp(Math.atan2(aimY-eyeY,back+6),-.39,.63);
 cameraHeight+=(eyeY-cameraHeight)*(1-Math.exp(-12*dt));
 cameraLook+=(aim-cameraLook)*(1-Math.exp(-8*dt));
}
let last=performance.now(),hudTime=-1;
function frame(now){
 const dt=clamp((now-last)/1000,0,.09);last=now;
 const steps=Math.max(1,Math.ceil(dt*90));for(let k=0;k<steps;k++)step(dt/steps);
 const scale=Math.min(devicePixelRatio||1,gl?1.45:1,(gl?1440:980)/Math.max(canvas.clientWidth,canvas.clientHeight));
 const w=Math.max(1,Math.round(canvas.clientWidth*scale)),h=Math.max(1,Math.round(canvas.clientHeight*scale));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;if(gl)gl.viewport(0,0,w,h);}
 const dx=Math.sin(state.angle),dz=Math.cos(state.angle),g=gradient(state.x,state.z),grade=g.x*dx+g.z*dz;
 if(gl){
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform1f(uniforms.aspect,w/h);gl.uniform3f(uniforms.eye,camX,cameraHeight,camZ);
 gl.uniform2f(uniforms.heading,Math.sin(cameraAngle),Math.cos(cameraAngle));gl.uniform2f(uniforms.look,Math.sin(cameraLook),Math.cos(cameraLook));
 gl.uniform4f(uniforms.carPose,state.x,state.z,dx,dz);
 draw(landscape,0,0,0,0);draw(jeep,state.x,height(state.x,state.z)+.05,state.z,state.angle,Math.atan(grade),Math.atan(g.x*dz-g.z*dx));
 }else{
  software.render(landscape,jeep,treeSprites,{w,h,x:camX,y:cameraHeight,z:camZ,angle:cameraAngle,look:cameraLook},{x:state.x,y:height(state.x,state.z)+.05,z:state.z,angle:state.angle,pitch:Math.atan(grade),roll:Math.atan(g.x*dz-g.z*dx)});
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
