import {createTerrain, surfaceColor} from './northwest-terrain.mjs';
import {ironNear,ironGround,ironMode,ironDrop,ironBridges} from './iron-terrain.mjs';
import {hlNear,hlGround,buildHarborline,hudsonEnd} from './harborline-terrain.mjs';   // 2027-01-01 (Claude) 하버라인(뉴욕 느낌) 다시 짓기 : 땅 · 물길 · 길
import {bayNear,bayGround,bayReroute,bayCity,bayBridge,bayWorld,bayTint} from './baycrest-terrain.mjs';   // 2027-01-01 (Claude) 베이크레스트(샌프란시스코 느낌) 땅 · 바다 · 길

export const world = {minX:-52500,maxX:3500,minZ:-25400,maxZ:14600,sizeX:56000,sizeZ:40000};
const prototype = createTerrain({minX:1e6,minZ:1e6,step:50,rows:0,cols:0});
const source = [-8900,-3800], target = [-10300,-4100];
export function expand([x,z]){
  return [target[0]+2*(x-source[0]),target[1]+2*(z-source[1])];
}
function baseTerrain(x,z){
  const sx=source[0]+(x-target[0])/2,sz=source[1]+(z-target[1])/2;
  const ground=prototype(sx,sz);
  if(ground.waterEdge!==undefined)ground.waterEdge*=2;
  return ground;
}
const harborSound=[[-470,-17300],[-815,-18200],[-905,-19040],[-980,-19900],[-765,-20500],[-180,-21300],[650,-21620]];
const lakeRiver=[[-14550,-18130],[-14180,-17640],[-13830,-17480],[-13440,-17420],[-13050,-17460],[-12690,-17590],[-12350,-17840]];
const deltaRiver=[[-15340,-10050],[-15310,-9510],[-15100,-8910],[-14830,-8470],[-14790,-8190],[-14955,-7920],[-15185,-7620],[-15200,-6880]];
function distanceToLine(x,z,path){
  let best=Infinity;
  for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1],dx=path[i][0]-ax,dz=path[i][1]-az;
    const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    best=Math.min(best,(x-ax-t*dx)**2+(z-az-t*dz)**2);
  }
  return Math.sqrt(best);
}
function smooth(a,b,v){
  const t=Math.min(1,Math.max(0,(v-a)/(b-a)));
  return t*t*(3-2*t);
}
export const westportSign={x:-34655,z:-5126,angle:.37};
const westportRidges=[
  // Crest position, elevation gain, and width along and across each ridge.
  [-35430,-6100,153,540,255,.57],[-35070,-5700,111,385,220,.78],
  [-34720,-5410,151,375,220,.23],[-34290,-5740,143,422,238,-.52],
  [-33900,-5500,111,430,230,-.55],[-33670,-6060,138,445,266,-.69],
  [-34650,-6530,184,585,310,.06],[-34030,-6660,119,490,260,-.20],
].map(([x,z,height,width,depth,angle])=>({x,z,height,width,depth,c:Math.cos(angle),s:Math.sin(angle)}));

function westportHills(x,z,base){
  const edge=smooth(-36300,-35650,x)*(1-smooth(-33800,-33150,x))*
    smooth(-7480,-6990,z)*(1-smooth(-5100,-4850,z));
  if(edge===0)return base;
  let rise=0;
  for(const {x:cx,z:cz,height,width,depth,c,s} of westportRidges){
    const dx=x-cx,dz=z-cz,u=(dx*c+dz*s)/width,v=(-dx*s+dz*c)/depth;
    rise+=(height*Math.exp(-(u*u+v*v)))**3;
  }
  rise=Math.cbrt(rise);
  const gullies=(.87+.13*Math.cos(x*.020+z*.009+1.1*Math.sin(z*.014)));
  const {x:sx,z:sz,angle}=westportSign,dx=x-sx,dz=z-sz;
  const u=dx*Math.cos(angle)+dz*Math.sin(angle),v=-dx*Math.sin(angle)+dz*Math.cos(angle);
  const shoulder=(1-smooth(132,260,Math.abs(u)))*(1-smooth(18,101,Math.abs(v)));
  const height=base.height+edge*rise*gullies;
  return {...base,height:between(height,174+u*.012-v*.22,shoulder),
    westportScrub:edge*smooth(5,80,rise)};
}
// Baycrest Golden Gate: a strait cut north of the city plateau, crossed by a
// suspension bridge from the city's north-edge street to a north vista point.
// t runs along the bridge (north), l across it (east positive).
export const goldenGate={
  start:bayWorld(bayBridge.u,bayBridge.south),dir:[Math.sin(-.24),-Math.cos(-.24)],deck:bayBridge.deck,   // 2027-01-01 : 물 위 57 m 상판 (예전 209 m)
  center:(bayBridge.south*2-bayBridge.towerS-bayBridge.towerN)/2,anchorSouth:0,towerSouth:bayBridge.south-bayBridge.towerS,towerNorth:bayBridge.south-bayBridge.towerN,anchorNorth:bayBridge.south-bayBridge.north,end:bayBridge.south-bayBridge.north,
};
export function gatePoint(t,l=0){
  const {start:[sx,sz],dir:[dx,dz]}=goldenGate;
  return [sx+dx*t-dz*l,sz+dz*t+dx*l];
}
// Iron Junction incline: a 30-degree hillside cut into the far bank of the gorge,
// downstream of the steel bridge, with a bench at the river and a pad on the rim.
export const inclineSite={x:-6586.7,z:-17186.3,water:181.61,R:113,flow:[.6802,.733],normal:[.733,-.6802],
  bench:16,run:250,top:331,half:30};
function inclineGround(x,z,ground){
  const I=inclineSite,dx=x-I.x,dz=z-I.z;
  const u=dx*I.flow[0]+dz*I.flow[1],v=dx*I.normal[0]+dz*I.normal[1];
  const start=I.R+I.bench,end=start+I.run;
  if(v<I.R-6||v>end+150||Math.abs(u)>I.half+90)return ground;
  const bottom=I.water+4;
  const ramp=v<start?bottom:v<end?bottom+(I.top-bottom)*(v-start)/I.run:I.top;
  const across=1-smooth(I.half,I.half+75,Math.abs(u));
  const beyond=1-smooth(end+60,end+140,v);
  const w=across*beyond;
  if(w<=0)return ground;
  return {...ground,height:between(ground.height,ramp,w),zone:'land',incline:w,inclineCut:w*smooth(start-10,start+20,v)*(1-smooth(end,end+30,v))};
}
// Harborline: a small harbor island for the Harbor Light statue, south-east of downtown.
export const harborIsland={x:-450,z:-17550,r:80};
function harborIslandGround(x,z,ground){
  const I=harborIsland,dx=x-I.x,dz=z-I.z,d=Math.hypot(dx,dz);
  const a=Math.atan2(dz,dx),edge=I.r+6*Math.sin(a*3+.8)+4*Math.sin(a*7);
  if(d<edge-14)return {height:3.4+1.6*(1-smooth(0,edge-14,d)),zone:'land',harborIsle:1};
  if(d<edge)return {height:between(3.4,.6,smooth(edge-14,edge,d)),zone:'shore',harborIsle:1};
  return ground;
}
// ---------------------------------------------------------------------------------------------
// Nature finish (2026-11-14): Cascade volcanoes, a reservoir behind a dam in the canyon's west
// arm, regional ground colours and snow caps.
export const volcanoes=[
  {name:'Mount Tacora',x:-34243,z:-19118,R:2100,H:1150,seed:3},
  {name:'Mount Shastel',x:-32900,z:-15491,R:1800,H:980,seed:7},
];
function volcanoLift(x,z){
  let lift=0;
  for(const v of volcanoes){
    const dx=x-v.x,dz=z-v.z,d=Math.hypot(dx,dz);
    if(d>=v.R)continue;
    const a=Math.atan2(dz,dx),f=1-d/v.R;
    let h=v.H*Math.pow(f,1.75)*(1+.07*Math.sin(a*7+v.seed)+.05*gcNoise(x/260,z/260));
    const crater=v.R*.055;if(d<crater)h-=v.H*.07*(1-d/crater);
    lift+=h*smooth(0,.12,f);
  }
  return lift;
}
// Bridal-veil style falls on the north face of the Rockies: a creek runs to a cliff lip, drops
// into a carved amphitheatre with a plunge pool, and leaves as a stream down the valley.
export const bigFalls={x:-27500,z:-20500,angle:4.32,W:56,drop:135,pool:95,R:96};
let fallsTop=null;
function fallsCarve(q,x,z){
  const F=bigFalls,dx=x-F.x,dz=z-F.z;
  if(dx*dx+dz*dz>900*900)return q;
  if(fallsTop===null)fallsTop=terrainCore(F.x,F.z).height;
  const fx=Math.cos(F.angle),fz=Math.sin(F.angle),u=dx*fx+dz*fz,v=-dx*fz+dz*fx,Ht=fallsTop,Hb=Ht-F.drop;
  let h=q.height,out=null;
  // creek above the lip
  if(u<=2&&u>-300&&Math.abs(v)<F.W/2+16){
    const w=1-smooth(F.W/2,F.W/2+16,Math.abs(v)),end=smooth(-300,-240,u),bed=Ht-3.2;
    h=Math.min(h,between(h,bed,w*end));
    if(Math.abs(v)<F.W/2&&u>-262&&u<-30)out={zone:'river',water:Ht+.2,waterEdge:Math.min(F.W/2-Math.abs(v),-30-u)};
  }
  // amphitheatre below the lip
  const pu=u-F.pool,d=Math.hypot(pu,v);
  if(u>-4&&d<F.R+16){
    const floor=Hb+Math.max(0,d-(F.R-34))*.22,w=1-smooth(F.R,F.R+16,d);
    h=Math.min(h,between(h,floor,w));
    if(d<54){h=Math.min(h,between(Hb-6,Hb+.4,smooth(36,54,d)));out={zone:'lake',water:Hb+1.2,waterEdge:54-d};}
  }
  // outflow stream down the valley
  if(pu>40&&pu<700&&Math.abs(v)<20){
    const base=terrainCore(F.x+fx*u,F.z+fz*u).height,lvl=Math.min(Hb+1.2,base-1),w=1-smooth(8,20,Math.abs(v));
    h=Math.min(h,between(h,lvl-1.6,w));
    if(Math.abs(v)<8&&!out)out={zone:'river',water:lvl,waterEdge:8-Math.abs(v)};
  }
  if(h===q.height&&!out)return q;
  const cut=Math.min(1,(q.height-h)/10);
  return out?{...q,...out,height:Math.min(h,out.water-.3)}:{...q,height:h,fallsCut:cut};
}
// Keep the urban channels below the quays. The historic incline and the
// intercity viaducts have their own lower elevations along the eastern reach.
const easternCourse=[[-8250,-11620],[-7520,-10870],[-7070,-10350],[-6330,-10150],[-5620,-9510],[-5300,-9020]].map(expand);
function bearing(x,z,line){
  let best=Infinity,dir=[1,0];
  for(let i=1;i<line.length;i++){
    const [a,b]=line[i-1],dx=line[i][0]-a,dz=line[i][1]-b,l=dx*dx+dz*dz;
    const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/l));
    const d=(x-a-t*dx)**2+(z-b-t*dz)**2;
    if(d<best){best=d;dir=[dx/Math.sqrt(l),dz/Math.sqrt(l)];}
  }
  return dir;
}
function urbanChannel(q,x,z){
  if(q.zone!=='river'||q.reservoir!==undefined)return q;
  let level,line;
  if(x>-14800&&x<-12000&&z>-18500&&z<-17150&&distanceToLine(x,z,lakeRiver)<66){
    level=132.7-(x+13400)*.00075;line=lakeRiver;
  }else if(x>-9200&&x<-2900&&z<-14300&&distanceToLine(x,z,easternCourse)<97){
    level=263.15-(x+8000)*.0008-36*smooth(-7520,-7240,x)-45*smooth(-7120,-6590,x)-54*smooth(-6560,-6080,x)-17*smooth(-4480,-3870,x);
    level=between(q.water,level,smooth(-8990,-8470,x));
    line=easternCourse;
  }else if(x>-16200&&x<-13500&&z>-10400&&z<-6400){
    level=between(q.water,1,smooth(-10400,-9780,z)*(1-smooth(-6940,-6400,z)));line=deltaRiver;
  }else return q;
  return {...q,water:level,height:level-5.5,channel:bearing(x,z,line)};
}

export function terrain(x,z){
  const q=terrainCore(x,z);
  if(q.bay||q.iron&&q.water!==undefined)return q;   // 아이언 정션 새 강 (iron-terrain.mjs)
  if(q.zone==='sea'||q.water!==undefined)return urbanChannel(q,x,z);
  const lift=volcanoLift(x,z),r=lift>0?{...q,height:q.height+lift,volcano:lift}:q;
  return fallsCarve(r,x,z);
}
export function bigFallsInfo(){terrain(bigFalls.x,bigFalls.z);return {...bigFalls,top:fallsTop,bottom:fallsTop-bigFalls.drop};}
function terrainCore(x,z){
  if(hlNear(x,z))return hlGround(x,z,()=>terrainOld(x,z));   // 하버라인 : 새 섬 · 강 (harborline-terrain.mjs)
  return terrainOld(x,z);
}
function terrainOld(x,z){
  const ground=baseTerrain(x,z);
  if(bayNear(x,z))return bayGround(x,z,ground);
  if(ground.zone==='sea')return ground;
  if(x>-36300&&x<-33150&&z>-7480&&z<-4850&&ground.water===undefined)
    return westportHills(x,z,ground);
  if(ironNear(x,z))return ironGround(x,z,ground);
  if(x>-6800&&x<-6050&&z>-17750&&z<-16700&&ground.water===undefined)
    return inclineGround(x,z,ground);
  if(x>-1400&&x<1020&&z>-21790&&z<-17100){
    const distance=distanceToLine(x,z,harborSound);
    if(distance<125)return {height:-12,zone:'sea',water:0};
    if(distance<255)return {...ground,height:Math.max(.5,ground.height*smooth(125,255,distance)),zone:'shore'};
  }
  if(x>-14800&&x<-12000&&z>-18500&&z<-17150){
    const distance=distanceToLine(x,z,lakeRiver);
    if(distance<66)return {height:94,zone:'river',water:100,waterEdge:66-distance};
    if(distance<180&&ground.water===undefined)return {...ground,height:between(101,ground.height,smooth(66,180,distance)),waterEdge:Math.max(ground.waterEdge??-Infinity,66-distance)};
  }
  if(x>-15720&&x<-14500&&z>-10400&&z<-6540){
    const distance=distanceToLine(x,z,deltaRiver);
    if(distance<112)return {height:-5.2,zone:'river',water:1,waterEdge:112-distance};
    if(distance<215&&ground.water===undefined)return {...ground,height:between(1.2,ground.height,smooth(112,215,distance)),waterEdge:Math.max(ground.waterEdge??-Infinity,112-distance)};
  }
  if(x>gc.box[0]&&x<gc.box[2]&&z>gc.box[1]&&z<gc.box[3]){
    const carved=grandCanyon(x,z,ground);
    if(carved)return reservoir(trailBuilding?carved:applyTrails(carved,x,z),x,z);
  }
  return ground;
}

// ---------------------------------------------------------------------------------------------
// Grand Canyon: rebuilt from the real stratigraphy. Heights follow the rock layers from the
// Colorado River up to the Kaibab rim (inner gorge, Tonto platform, Redwall cliff, Supai ledges,
// Hermit slope, Coconino cliff, Toroweap, Kaibab rim). Side canyons branch off the main gorge and
// isolated "temples" (buttes) stand inside it, carved from the same layers.
function gcHash(i,j){
  let n=Math.imul(i|0,374761393)+Math.imul(j|0,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
function gcNoise(x,z){
  const i=Math.floor(x),j=Math.floor(z),fx=x-i,fz=z-j,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
  const a=gcHash(i,j)+(gcHash(i+1,j)-gcHash(i,j))*u,b=gcHash(i,j+1)+(gcHash(i+1,j+1)-gcHash(i,j+1))*u;
  return (a+(b-a)*v)*2-1;
}
// [name, run, rise, colour, kind] from the river upwards. kind: 0 slope, 1 cliff, 2 bench.
export const canyonStrata=[
  ['Vishnu schist (inner gorge)',.06,.24,[98,82,78],1],
  ['Tapeats sandstone',.016,.03,[128,94,70],1],
  ['Tonto platform',.13,.04,[142,136,100],2],
  ['Muav limestone',.018,.05,[152,124,98],1],
  ['Redwall limestone',.026,.18,[172,90,62],1],
  ['Supai group',.05,.035,[160,82,57],0],
  ['Supai ledge',.014,.04,[182,100,69],1],
  ['Supai group',.05,.035,[154,78,55],0],
  ['Supai ledge',.014,.04,[184,104,71],1],
  ['Hermit shale',.075,.08,[165,72,50],0],
  ['Coconino sandstone',.017,.11,[222,204,166],1],
  ['Toroweap formation',.04,.05,[178,132,98],0],
  ['Kaibab limestone',.014,.07,[190,178,148],1],
]
const gc=(()=>{
  const main=[[-18900,-5220],[-18000,-4800],[-17400,-4600],[-16850,-4380],[-16250,-4730],[-15450,-5350],[-14950,-6000]].map(expand);
  const runTotal=canyonStrata.reduce((a,q)=>a+q[1],0),riseTotal=canyonStrata.reduce((a,q)=>a+q[2],0);
  let t=0,f=0;
  const layers=canyonStrata.map(([name,run,rise,color,kind])=>{
    const q={name,t0:t,t1:t+run/runTotal,f0:f,f1:f+rise/riseTotal,color,kind};t=q.t1;f=q.f1;return q;
  });
  const solara=[-31371,-4331],branches=[],temples=[];
  const along=[];let total=0;
  for(let i=1;i<main.length;i++){
    const [ax,az]=main[i-1],[bx,bz]=main[i],len=Math.hypot(bx-ax,bz-az);
    along.push({ax,az,dx:(bx-ax)/len,dz:(bz-az)/len,len,s0:total});total+=len;
  }
  const at=s=>{const g=along.find(q=>s<=q.s0+q.len)??along.at(-1),u=Math.min(s-g.s0,g.len);return [g.ax+g.dx*u,g.az+g.dz*u,g.dx,g.dz];};
  function grow(x,z,heading,length,width,seed,order){
    const points=[[x,z]],n=6;
    for(let k=1;k<=n;k++){
      heading+=(gcHash(seed,k)-.5)*.75;
      x+=Math.cos(heading)*length/n;z+=Math.sin(heading)*length/n;points.push([x,z]);
    }
    if(points.some(([px,pz])=>Math.hypot(px-solara[0],pz-solara[1])<3300))return;
    const segs=[];let acc=0;
    for(let k=1;k<points.length;k++){
      const [ax,az]=points[k-1],[bx,bz]=points[k],len=Math.hypot(bx-ax,bz-az);
      segs.push({ax,az,dx:bx-ax,dz:bz-az,len,s0:acc});acc+=len;
    }
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    branches.push({segs,length:acc,width,order,box:[Math.min(...xs)-width*1.6,Math.min(...zs)-width*1.6,Math.max(...xs)+width*1.6,Math.max(...zs)+width*1.6]});
    if(order===0)for(const frac of [.35,.62]){
      const p=points[Math.round(frac*n)],side=gcHash(seed,91+frac*10)<.5?-1:1;
      grow(p[0],p[1],heading+side*(1+gcHash(seed,7)*.5),length*(.32+gcHash(seed,8)*.18),width*.62,seed*31+frac*100,1);
    }
  }
  let k=0;
  for(let s=380;s<total-250;s+=520+gcHash(k,3)*360,k++){
    const [px,pz,dx,dz]=at(s),side=k%2?1:-1;
    const heading=Math.atan2(dx*side,-dz*side)+(gcHash(k,5)-.5)*.6;    // roughly perpendicular to the river
    grow(px,pz,heading,1500+gcHash(k,6)*1300,560+gcHash(k,9)*200,k+11,0);
  }
  k=0;
  for(let s=650;s<total-400;s+=600+gcHash(k,13)*420,k++){
    const [px,pz,dx,dz]=at(s),side=gcHash(k,17)<.5?-1:1,off=(700+gcHash(k,19)*520)*side;
    temples.push({x:px-dz*off,z:pz+dx*off,r:190+gcHash(k,23)*190,top:.55+gcHash(k,29)*.38});
  }
  const xs=main.map(p=>p[0]),zs=main.map(p=>p[1]);
  const box=[Math.min(...xs)-4800,Math.min(...zs)-4800,Math.max(...xs)+4800,Math.max(...zs)+4800];
  return {main,layers,branches,temples,box,at,total};
})();
export const grandCanyonPath=gc.main;
// Along-canyon distance of a point (projection onto the main gorge line).
function canyonS(x,z){
  let best=Infinity,s=0,acc=0;
  for(let i=1;i<gc.main.length;i++){
    const [ax,az]=gc.main[i-1],[bx,bz]=gc.main[i],dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(L*L))),d=(x-ax-t*dx)**2+(z-az-t*dz)**2;
    if(d<best){best=d;s=acc+t*L;}
    acc+=L;
  }
  return s;
}
// Reservoir: a dam across the west arm (just upstream of the canyon road bridge) holds a lake
// back to the east, ending where the river comes in. A pale "bathtub ring" marks the old shore.
export const canyonDam={s:2650,end:4150,level:150};
export function canyonPoint(s){const [x,z,dx,dz]=gc.at(s);return {x,z,dx,dz};}
function reservoir(q,x,z){
  if(q.zone!=='canyon'&&q.zone!=='river')return q;
  const s=canyonS(x,z),D=canyonDam;
  if(s<D.s-1)return q;
  const w=1-smooth(D.end,D.end+320,s);
  if(w<=0)return q;
  const river=q.zone==='river'?q.water:72,L=river+(D.level-river)*w;
  if(q.height<L-.2)return {...q,zone:'river',water:L,waterEdge:Math.min(80,(L-q.height)*5),reservoir:w};
  if(q.height<L+15&&w>.6)return {...q,bathtub:1-(q.height-L)/15};
  return q;
}

// Canyon stair trails: three stone staircases from the river bank up to the rim, one near each
// end of the canyon and one in the middle. Each one is a straight line across the wall whose
// height profile is a smoothed, always-rising version of the cliffs it crosses; the terrain is
// cut/filled to that profile and the stairs sit on top. The cliffs themselves stay climbable.
export const trailSpec={step:.28,half:1.9,sample:4};
let trailBuilding=false,trailList=null;
function trailProbe(px,pz,nx,nz){
  let start=-1,end=-1,bad=0,top=-Infinity;
  for(let r=40;r<=2900;r+=8){
    const q=terrain(px+nx*r,pz+nz*r);
    if(start<0){if(q.zone!=='river')start=r;else continue;}
    if(q.zone==='river'||q.water!==undefined)bad+=40;
    if(q.height<top-6)bad+=(top-q.height)/6;              // dips = side canyons or temples in the way
    top=Math.max(top,q.height);
    if(q.zone==='plateau'){end=r;break;}
  }
  return end<0||start<0?null:{start,end,bad};
}
function buildTrails(){
  trailBuilding=true;
  const out=[];
  try{
    for(const frac of [.1,.5,.9]){
      let best=null;
      for(let ds=-480;ds<=480;ds+=120)for(const side of [-1,1]){
        const s=frac*gc.total+ds;
        if(s<200||s>gc.total-200)continue;
        const [px,pz,dx,dz]=gc.at(s),nx=-dz*side,nz=dx*side,probe=trailProbe(px,pz,nx,nz);
        if(!probe)continue;
        const score=probe.bad+(probe.end-probe.start)/300+Math.abs(ds)/400;
        if(!best||score<best.score)best={score,px,pz,nx,nz,...probe};
      }
      if(!best)continue;
      const {px,pz,nx,nz}=best,ax=px+nx*(best.start-4),az=pz+nz*(best.start-4);
      const len=best.end+50-(best.start-4),S=trailSpec.sample,n=Math.ceil(len/S)+1;
      const raw=new Float32Array(n);
      for(let i=0;i<n;i++)raw[i]=terrain(ax+nx*i*S,az+nz*i*S).height;
      let prof=Float32Array.from(raw);
      for(let pass=0;pass<2;pass++){                           // box filter, about 120 m wide
        const R=15,next=new Float32Array(n);
        for(let i=0;i<n;i++){let a=0,c=0;for(let j=Math.max(0,i-R);j<=Math.min(n-1,i+R);j++){a+=prof[j];c++;}next[i]=a/c;}
        prof=next;
      }
      const d0=raw[0]+.2-prof[0],d1=raw[n-1]-prof[n-1];
      let run=-Infinity;
      for(let i=0;i<n;i++){
        const u=i/(n-1);
        prof[i]+=d0*(1-u)*(1-u)+d1*u*u;
        run=Math.max(run,prof[i]);prof[i]=run;
      }
      for(let i=n-2;i>=0;i--)prof[i]=Math.max(prof[i],prof[i+1]-.62*S);   // no flight steeper than ~32 degrees
      out.push({ax,az,nx,nz,len:(n-1)*S,prof,
        box:[Math.min(ax,ax+nx*len)-260,Math.min(az,az+nz*len)-260,Math.max(ax,ax+nx*len)+260,Math.max(az,az+nz*len)+260]});
    }
  }finally{trailBuilding=false;}
  return out;
}
export function canyonTrails(){return trailList??=buildTrails();}
export function trailRamp(trail,u){
  const S=trailSpec.sample,f=Math.min(Math.max(u,0),trail.len)/S,i=Math.min(Math.floor(f),trail.prof.length-2),r=f-i;
  return trail.prof[i]+(trail.prof[i+1]-trail.prof[i])*r;
}
function trailHit(x,z){
  if(x<gc.box[0]||x>gc.box[2]||z<gc.box[1]||z>gc.box[3])return null;
  for(const trail of canyonTrails()){
    if(x<trail.box[0]||x>trail.box[2]||z<trail.box[1]||z>trail.box[3])continue;
    const rx=x-trail.ax,rz=z-trail.az,u=rx*trail.nx+rz*trail.nz,v=-rx*trail.nz+rz*trail.nx;
    if(u<-250||u>trail.len+250||Math.abs(v)>250)continue;
    return {trail,u,v};
  }
  return null;
}
function applyTrails(q,x,z){
  const hit=trailHit(x,z);
  if(!hit)return q;
  const {trail,u,v}=hit,uc=Math.min(Math.max(u,0),trail.len),d=Math.hypot(u-uc,v);
  const target=trailRamp(trail,uc)-.35,diff=Math.abs(q.height-target);
  const w=1-smooth(12,12+Math.max(26,diff*.9),d);
  if(w<=0)return q;
  return {...q,height:q.height+(target-q.height)*w,trail:w};
}
// Top of the stair tread under (x,z), or null when not on a staircase.
export function canyonTrailFloor(x,z){
  const hit=trailHit(x,z);
  if(!hit||Math.abs(hit.v)>trailSpec.half||hit.u<0||hit.u>hit.trail.len)return null;
  const H=trailSpec.step;
  return Math.ceil(trailRamp(hit.trail,hit.u)/H-1e-6)*H;
}
function canyonProfile(t){
  const river=.05;
  if(t<=river)return {f:0,layer:-1};
  const u=(t-river)/(1-river);
  for(let i=0;i<gc.layers.length;i++){
    const q=gc.layers[i];
    if(u>q.t1)continue;
    const r=(u-q.t0)/(q.t1-q.t0);
    const e=q.kind===1?Math.min(1,r*1.08):q.kind===2?r*r*(3-2*r):Math.pow(r,.75);
    return {f:q.f0+(q.f1-q.f0)*e,layer:i};
  }
  return {f:1,layer:gc.layers.length};
}
function grandCanyon(x,z,ground){
  if(ground.zone==='sea'||ground.zone==='lake'||ground.water!==undefined&&ground.rim===undefined)return null;
  const tx=source[0]+(x-target[0])/2,tz=source[1]+(z-target[1])/2;
  const plateau=Math.exp(-(((tx+16500)/3400)**2+((tz+5450)/2500)**2));
  const strength=smooth(.12,.5,plateau);
  if(strength<=0)return null;
  const raw=distanceToLine(x,z,gc.main);
  const width=1750+260*gcNoise(x/3000+5,z/3000);
  let t=(raw+150*gcNoise(x/1100,z/1100)+48*gcNoise(x/300+3,z/300))/width;
  // Spurs and gullies cut into every wall so the cliffs are never one smooth curtain.
  const rough=.05*gcNoise(x/170+11,z/170-4)+.028*gcNoise(x/75-7,z/75+2);
  for(const b of gc.branches){
    if(x<b.box[0]||z<b.box[1]||x>b.box[2]||z>b.box[3])continue;
    let best=Infinity,s=0;
    for(const g of b.segs){
      const q=Math.min(1,Math.max(0,((x-g.ax)*g.dx+(z-g.az)*g.dz)/(g.len*g.len)));
      const d=(x-g.ax-q*g.dx)**2+(z-g.az-q*g.dz)**2;
      if(d<best){best=d;s=(g.s0+q*g.len)/b.length;}
    }
    const tb=(b.order?.3:.16)+s*.78+(Math.sqrt(best)+40*gcNoise(x/200,z/200))/b.width;
    const h=.14,m=Math.max(h-Math.abs(t-tb),0)/h;
    t=Math.min(t,tb)-m*m*h*.25;                                      // smooth union of the canyons
  }
  for(const temple of gc.temples){
    const d=Math.hypot(x-temple.x,z-temple.z);
    if(d>temple.r)continue;
    const crown=temple.top*(1-smooth(temple.r*.42,temple.r,d+25*gcNoise(x/90,z/90)));
    if(crown>t)t=crown;
  }
  t+=rough*smooth(.08,.22,t);
  const base=ground.rim??(ground.water===undefined?ground.height:null);
  if(base===null)return null;
  // The south side drops toward the coast; hold it up as a real rim and let it fall away beyond.
  const rim=base+Math.max(0,440+40*gcNoise(x/900,z/900)-base)*strength*(1-smooth(1.05,1.9,t))*smooth(0,160,base);
  if(t>=1){
    // Kaibab plateau around the rim, blending back into the surrounding land.
    const blend=strength*(1-smooth(1.15,2.1,t));
    if(blend<=.02&&ground.zone!=='canyon'&&ground.zone!=='river')return null;
    return {...ground,height:rim,zone:'plateau',canyonF:1,canyonLayer:gc.layers.length,canyonRim:blend,waterEdge:-200};
  }
  const floor=(68+12*gcNoise(tx/700,tz/700))*1;
  const depth=Math.max(0,rim-floor)*strength;
  const riverDistance=raw+22*gcNoise(x/400,z/400),edge=85-riverDistance;
  if(edge>0&&strength>.3)return {height:floor-5-4*Math.min(1,edge/30),zone:'river',water:floor,waterEdge:edge};
  const {f,layer}=canyonProfile(t);
  const bed=edge>-30?1.4:0;
  return {...ground,height:rim-(1-f)*depth+bed*(1-f),zone:'canyon',canyonF:f,canyonLayer:layer,waterEdge:edge,rim};
}
function regionTint(point,x,z,c){
  if(point.zone==='sea'||point.zone==='shore'||point.water!==undefined||point.zone==='miami')return c;
  if(point.fallsCut>0){const k=point.fallsCut,n=gcNoise(x/18,z/18);return c.map((v,i)=>between(v,[[86,84,78],[70,72,70],[104,98,86]][n>.3?2:n>-.2?0:1][i],k*.9));}
  if(point.bathtub>0)return c.map((n,i)=>between(n,[226,220,204][i],Math.min(1,point.bathtub)*.85));
  const arid=point.zone==='canyon'||point.zone==='plateau'||point.zone==='desert';
  let out=c;
  if(!arid){
    // Great Plains patchwork: wheat, corn, stubble and pasture in 420 m squares.
    const plains=smooth(-21300,-20500,x)*(1-smooth(-17300,-16500,x))*smooth(-15900,-15100,z)*(1-smooth(-11200,-10400,z));
    if(plains>0){
      const i=Math.floor(x/420),j=Math.floor(z/420),h=gcHash(i*7+3,j*13+5);
      const tone=h<.34?[204,178,96]:h<.62?[104,146,58]:h<.82?[176,158,104]:[122,150,80];
      const stripe=.92+.08*Math.sin((x+z)*.09);
      out=out.map((n,k)=>between(n,tone[k]*stripe,plains*.72));
    }
    // Southern red clay.
    const south=smooth(-12300,-11600,x)*(1-smooth(-8900,-8200,x))*smooth(-10300,-9600,z)*(1-smooth(-6300,-5600,z));
    if(south>0){
      const patch=.55+.45*gcNoise(x/520+4,z/520-2);
      out=out.map((n,k)=>between(n,[176,88,56][k],south*.78*patch));
    }
    // Northern woods: darker, cooler greens.
    const north=1-smooth(-17500,-16500,z);
    if(north>0)out=out.map((n,k)=>between(n,[44,86,56][k]*(.9+.2*gcNoise(x/300,z/300)),north*.42));
  }
  // Snow on high peaks (Rockies and the Cascade volcanoes); a little lower on the volcanoes.
  const snowline=(point.volcano>0?1120:1360)+70*gcNoise(x/700+9,z/700+3);
  // Bare rock and alpine meadow below the snow, so only the real peaks turn white.
  if(!arid&&point.height>850&&point.height<snowline){
    const k=smooth(850,1000,point.height)*(1-smooth(snowline-140,snowline-50,point.height));
    const rock=gcNoise(x/240+1,z/240-5)>.15?[98,94,86]:[84,106,72];
    out=out.map((n,i)=>between(n,rock[i],k*.88));
  }
  if(point.height>snowline-60&&point.zone!=='canyon'){
    // Snow only settles on gentler ground: steep faces and ridgelines stay dark rock,
    // which gives the peaks their streaky, real-mountain look.
    const e=14,gx=terrain(x+e,z).height-terrain(x-e,z).height,gz=terrain(x,z+e).height-terrain(x,z-e).height,slope=Math.hypot(gx,gz)/(2*e);
    const gully=gcNoise(x/90+2,z/90-7);
    const hold=1-smooth(.62,1.05,slope+gully*.25);
    const patch=point.volcano>0?1:smooth(-.45,.2,gcNoise(x/260+5,z/260-1)+(point.height-snowline)/260);
    const k=smooth(snowline-60,snowline+90,point.height)*(.18+.82*hold)*patch;
    const rock=[92,94,98].map(n=>n*(.9+.2*gcNoise(x/60,z/60)));
    out=out.map((n,i)=>between(n,rock[i],smooth(snowline-60,snowline+40,point.height)*(1-hold)*.85));
    out=out.map((n,i)=>between(n,[238,242,247][i],k));
  }
  return out;
}
export function terrainColor(point,x,z){
  const c=regionTint(point,x,z,terrainColorBase(point,x,z));
  if(!(point.trail>.5))return c;
  const k=smooth(.5,1,point.trail),dust=[184,156,122];
  return c.map((n,i)=>between(n,dust[i],k*.85));
}
function terrainColorBase(point,x,z){
  if(point.inclineCut>.05){
    const grain=.5+.5*Math.sin(x*.07+z*.05);
    const scrub=[between(96,122,grain),between(104,116,grain),between(70,82,grain)];
    return surfaceColor(point,source[0]+(x-target[0])/2,source[1]+(z-target[1])/2).map((n,i)=>between(n,scrub[i],point.inclineCut));
  }
  if(point.gateCliff>.02){
    const grain=.5+.5*Math.sin(x*.05+z*.031+2*Math.sin(z*.013));
    const rock=[between(112,141,grain),between(99,118,grain),between(84,96,grain)];
    const above=point.gateHeadland?[118,124,80]:surfaceColor(point,source[0]+(x-target[0])/2,source[1]+(z-target[1])/2);
    return above.map((n,i)=>between(n,rock[i],point.gateCliff));
  }
  if(point.gateHeadland){
    const original=surfaceColor(point,source[0]+(x-target[0])/2,source[1]+(z-target[1])/2);
    const patch=.5+.5*Math.sin(x*.017+1.7*Math.sin(z*.011));
    const scrub=[between(104,138,patch),between(118,128,patch),between(74,84,patch)];
    return original.map((n,i)=>between(n,scrub[i],point.gateHeadland));
  }
  if(point.westportScrub){
    const patch=Math.sin(x*.013+2*Math.sin(z*.007))*.26+
      Math.sin(z*.023-x*.008)*.14+Math.cos(x*.061+z*.043)*.08;
    const cover=point.westportScrub*smooth(-.36,.30,patch);
    const dry=[171,145,101],scrub=[95,109,68];
    const original=surfaceColor(point,source[0]+(x-target[0])/2,source[1]+(z-target[1])/2);
    return original.map((n,i)=>between(n,between(dry[i],scrub[i],cover),point.westportScrub));
  }
  if((point.zone==='canyon'||point.zone==='plateau')&&point.canyonF!==undefined){
    const L=gc.layers,i=point.canyonLayer;
    if(i<0)return [150,128,100];                                   // river bank sand
    if(i>=L.length){
      const around=surfaceColor({...point,zone:point.height>420?'land':'desert'},source[0]+(x-target[0])/2,source[1]+(z-target[1])/2);
      const cover=smooth(-.15,.55,gcNoise(x/260,z/260)*.75+gcNoise(x/65+9,z/65)*.35+.15);
      const kaibab=[between(170,98,cover),between(152,108,cover),between(118,70,cover)];   // limestone soil under pinyon-juniper
      return around.map((n,k)=>between(n,kaibab[k],point.canyonRim??1));
    }
    const q=L[i],r=(point.canyonF-q.f0)/Math.max(1e-6,q.f1-q.f0);
    let c=q.color;
    if(r>.82&&L[i+1])c=c.map((n,k)=>between(n,L[i+1].color[k],(r-.82)/.36));   // soft contact with the layer above
    const bedding=.93+.07*Math.sin(point.height*.62+2.2*Math.sin(x*.004+z*.003));
    const grain=1+.05*Math.sin(x*.031+z*.027)*Math.cos(z*.019-x*.012);
    let out=c.map(n=>n*bedding*grain);
    if(q.kind===2||q.kind===0&&point.canyonF<.3){                 // scrub on benches and slopes
      const scrub=smooth(.35,.85,.5+.5*Math.sin(x*.021+3*Math.sin(z*.013))*Math.cos(z*.017));
      out=out.map((n,k)=>between(n,[104,112,78][k],scrub*(q.kind===2?.45:.2)));
    }
    if(q.kind===1)out=out.map(n=>n*.9);                            // desert varnish on cliff faces
    if(i===0){                                                     // pink Zoroaster granite veins in the schist
      const vein=smooth(.72,.95,.5+.5*Math.sin(x*.013-z*.021+3*Math.sin(point.height*.03)));
      out=out.map((n,k)=>between(n,[176,128,116][k],vein*.7));
    }
    return out;
  }
  if(point.zone==='canyon'){
    const layers=[[107,53,39],[153,81,52],[163,98,64],[134,67,46],[184,123,76],[147,89,63]];
    const edge=Math.floor((point.height+7*Math.sin(x*.008)+5*Math.cos(z*.011))/46);
    const base=layers[(edge%layers.length+layers.length)%layers.length];
    return base.map(n=>n+4*Math.sin(x*.045+z*.038));
  }
  return surfaceColor(point,source[0]+(x-target[0])/2,source[1]+(z-target[1])/2);
}
export const region = {minX:-40960,maxX:2048,minZ:-23552,maxZ:2048};
export const inRegion = (x,z) => x>=region.minX&&x<=region.maxX&&z>=region.minZ&&z<=region.maxZ;

const trunk = [[-9020,-4560],[-9500,-5450],[-10300,-5660],[-11350,-5560],
  [-12950,-5600],[-14600,-6040],[-15850,-6190],[-17400,-5890],[-18550,-5700],
  [-19350,-4800],[-19500,-4250],[-20600,-3700],[-21750,-2800]];
const canyonCrossing = [[-17900,-5380],[-17780,-4860],[-17740,-4430],[-18120,-3980],[-18400,-3640]];
const ridgeDrive = [[-15200,-6750],[-15700,-7460],[-15950,-8520],[-15300,-9220],[-15850,-10030],
  [-16600,-10500],[-17400,-10250],[-18500,-10000],[-18800,-11000]];
const eastern = [[-11140,-6530],[-10700,-7720],[-10400,-9350],[-10500,-10150],
  [-9370,-10320],[-8500,-10650],[-7450,-10700],[-6600,-10400],[-5780,-10170],
  [-5500,-9470]];
const northCoast = [[-5270,-10200],[-5130,-10560],[-5006.4,-10969]];
const pacific = [[-21500,-4400],[-21900,-6100],[-22150,-7750],[-22400,-9250],[-22200,-10800]];
const northern = [[-18050,-11300],[-15950,-11700],[-14300,-11350],[-12800,-10300],[-11000,-10100]];

function between(a,b,t){return a+(b-a)*t;}
function profilePoints(waypoints){
  const curved=waypoints.map((point,i)=>{
    if(i===0||i===waypoints.length-1)return [point];
    const before=waypoints[i-1],after=waypoints[i+1];
    const start=point.map((n,j)=>between(n,before[j],.18));
    const end=point.map((n,j)=>between(n,after[j],.18));
    return Array.from({length:9},(_,j)=>{
      const t=j/8,u=1-t;
      return start.map((n,k)=>n*u*u+2*point[k]*u*t+end[k]*t*t);
    });
  }).flat();
  const result=[curved[0]];
  for(let i=1;i<curved.length;i++){
    const a=curved[i-1],b=curved[i],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12);
    for(let j=1;j<=steps;j++)result.push([between(a[0],b[0],j/steps),between(a[1],b[1],j/steps)]);
  }
  return result;
}
function closest(points,[x,z]){
  return points.reduce((best,p)=>Math.hypot(p.x-x,p.z-z)<Math.hypot(best.x-x,best.z-z)?p:best);
}

// /* 2026-11-20 nw-lower-highways */ 도시 입구(진입로가 갈라지는 큰 길 점) 앞뒤 900m 는 예전 높이 그대로 — 도시 높이 · 집 · 가게 자리(서버 표)가 안 바뀌게.
const CITY_KEEP={western:[[-21700,-2820],[-19470,-4270],[-11280,-5560]],pacific:[[-22100,-7750]],east:[[-10450,-10150],[-7500,-10700],[-5570,-9600]],coast:[[-4420,-11280]]};
function route(id,waypoints,limit,width,{origin,destination,span,pins=[],floor}={}){
  /* 2026-11-20 nw-4lane */ if(['western','ridge','east','coast','pacific','north','canyon'].includes(id))width=Math.max(width,18); // 도시 사이 고속도로 = 4차선 (편도 2차선 3.6 m + 갓길)
  /* 2026-11-20 nw-lower-highways */ // 도시 밖 고속도로 : 경사 1.4배(최대 8%) · 높이 자리 32%→10% (고가 덜 뜨게)
  const HW=['western','ridge','east','coast','pacific','north'].includes(id)&&!span,limit0=limit;if(HW)limit=Math.min(.08,limit*1.4);
  const points=(id==="pine-pass"?waypoints:profilePoints(waypoints)).map(([x,z],i,array)=>{
    const previous=array[i-1];
    return {x,z,d:previous?Math.hypot(x-previous[0],z-previous[1]):0};
  });
  let length=0;
  for(const p of points){length+=p.d;p.s=length;}
  const raw=points.map(p=>{
    const q=id==='local'?terrain(p.x,p.z):baseTerrain(p.x,p.z);
    return Math.max((q.water??q.height)+.2,floor?floor(p):-Infinity);   // floor : 바닷가 낮은 땅에서 길 최저 높이 (2026-12-10d)
  });
  for(let i=0;i<points.length;i++){
    const p=points[i],t=p.s/length;
    if(span) {
      p.y=span(raw,t,p);
    } else {
      const from=Math.max(0,i-12),to=Math.min(points.length-1,i+12);
      let total=0;
      for(let j=from;j<=to;j++)total+=raw[j];
      p.y=total/(to-from+1);
    }
  }
  // The lower and upper envelopes both obey the grade limit. Their mean
  // balances the amount of fill and cut around sharp elevation changes.
  const lower=points.map(p=>p.y),upper=lower.slice();
  for(let i=1;i<points.length;i++){
    const delta=points[i].d*limit;
    lower[i]=Math.max(lower[i],lower[i-1]-delta);
    upper[i]=Math.min(upper[i],upper[i-1]+delta);
  }
  for(let i=points.length-2;i>=0;i--){
    const delta=points[i+1].d*limit;
    lower[i]=Math.max(lower[i],lower[i+1]-delta);
    upper[i]=Math.min(upper[i],upper[i+1]+delta);
  }
  const anchors=pins.map(([x,z,y])=>({s:closest(points,expand([x,z])).s,y}));
  if(origin!==undefined)anchors.push({s:0,y:origin});
  if(destination!==undefined)anchors.push({s:length,y:destination});
  anchors.sort((a,b)=>a.s-b.s);
  for(let i=1;i<anchors.length;i++){
    const a=anchors[i-1],b=anchors[i];
    if(Math.abs(a.y-b.y)>(b.s-a.s)*limit)
      throw new Error(id+' anchors exceed grade limit');
  }
  if(HW&&CITY_KEEP[id]){   // 예전 방식(경사 limit0 · 32%)으로 높이를 한 번 더 구해, 도시 입구 앞뒤 900m 는 그 높이에 묶는다
    const lo0=points.map(p=>p.y),up0=lo0.slice();
    for(let i=1;i<points.length;i++){const dl=points[i].d*limit0;lo0[i]=Math.max(lo0[i],lo0[i-1]-dl);up0[i]=Math.min(up0[i],up0[i-1]+dl);}
    for(let i=points.length-2;i>=0;i--){const dl=points[i+1].d*limit0;lo0[i]=Math.max(lo0[i],lo0[i+1]-dl);up0[i]=Math.min(up0[i],up0[i+1]+dl);}
    const y0=points.map((p,i)=>{let y=between(up0[i],lo0[i],.32),mn=-Infinity,mx=Infinity;for(const a of anchors){const r=Math.abs(p.s-a.s)*limit0;mn=Math.max(mn,a.y-r);mx=Math.min(mx,a.y+r);}return Math.max(mn,Math.min(mx,y));});
    for(const ref of CITY_KEEP[id]){const sr=closest(points,expand(ref)).s;points.forEach((p,i)=>{if(Math.abs(p.s-sr)<=900)anchors.push({s:p.s,y:y0[i]});});}
  }
  for(let i=0;i<points.length;i++){
    const p=points[i];
    p.y=between(upper[i],lower[i],HW?.1:.32);
    let min=-Infinity,max=Infinity;
    for(const anchor of anchors){
      const rise=Math.abs(p.s-anchor.s)*limit;
      min=Math.max(min,anchor.y-rise);
      max=Math.min(max,anchor.y+rise);
    }
    p.y=Math.max(min,Math.min(max,p.y));
  }
  return {id,points,width,limit,length};
}
const cityPlans={
  Westport:{
    x:[-1260,-1050,-835,-635,-465,-295,-130,0,115,240,380,545,745],
    z:[-710,-565,-430,-292,-145,0,125,260,410,565,730],
    bend:.23,open:[[-1050,-835,-145,125]],
    avenues:[0,-635],cross:[0,410],
    diagonal:[[-635,-430],[-295,-292],[0,0],[380,260]],
    // 2026-12-10 (Claude) 컴튼 : v 565 아래(남쪽)는 굽힘 · 물결 없이 곧은 바둑판. 줄 간격 89.5 m, 큰길 · 넓은 길 폭 따로,
    // 학교 · 공원 · 공공시설 · 물류 마당은 안쪽 길을 빼서(open) 큰 땅 하나로.
    compton:{from:565,rows:[654.5,744,833.5,923,1012.5,1102,1191.5,1281,1370.5,1460],
      rowWidth:{923:24,744:14,1191.5:14},colWidth:{0:24,'-635':14,545:14},width:10.5,
      open:[[-464,-131,1013.5,1190.5],[116,379,1192.5,1369.5],[241,544,1013.5,1101],[746,1171,655.5,832.5]],
      // 2026-12-10b 남동쪽 끝은 땅이 바깥길(둘레 길)을 따라 깎여 내려간다 → 그 위로 지나던 길(공중에 뜬 길)은 깔지 않는다.
      // [u0,u1,v0,v1] 안에 가운데가 들어가는 길 토막을 뺀다. 도시는 언덕 끝에서 끝나고, 내려가는 길은 바깥길이 맡는다.
      beach:{name:'WESTPORT BEACH',v0:880,v1:2160,road:168,roadWidth:28,band:340,top:923},
      drop:[[1173,1339,922,1461],[1171.5,1173,1101.5,1461],[950,1173,1190,1461],[948,950,1280.5,1461],[744,950,1369.5,1461],[379,1339,1459,1461],[544,546,1369.5,1461],[744,746,1369.5,1461],[1337,1339,833,1461]]},
  },
  Solara:{
    x:[-735,-540,-345,-174,0,184,365,555,740],
    z:[-1050,-790,-535,-275,0,250,505,760,1010],
    open:[[-174,0,-275,0]],avenues:[0],cross:[0,505],
    drop:[[741,1517,-789,759],[-175,-173,884,886],[183,185,884,886],[-175,-173,-138,-137],[183,185,-406,-404],[-175,-173,1092,1270],[-261,-86,1175,1177],[-902,-539,-1153,-1151],[-902,-900,-921,-919],[-541,-539,-921,-919],[-1087,-1085,124,378],[-1189,-993,249,251]],   // 2026-12-31 (Claude) 새 공항 · 분수 호수 · 철탑 · 화면 구체 · 전망대 · 피라미드 · 철도 · 창고 · 골프장 자리 : 가운데가 이 안에 드는 길 토막은 깔지 않는다
  },
  'Delta Haven':{
    x:[-465,-350,-248,-154,-65,0,75,156,241,340,455],
    z:[-535,-425,-324,-225,-115,0,99,202,314,428,548],
    bend:.56,open:[[-154,-65,0,99]],avenues:[0],cross:[-225,202],
  },
  Lakefront:{
    x:[-690,-535,-384,-230,-104,0,132,268,415,575,735],
    z:[-545,-403,-270,-141,0,135,278,430,585],
    bend:.27,
    open:[[415,735,-141,278]],avenues:[268,-230],cross:[0,-403],
  },
  'Union Capital':{
    x:[-650,-510,-360,-205,-45,115,275,435,590,750],
    z:[-615,-445,-276,-120,126,268,429,582],
    open:[[-510,590,-120,126]],avenues:[-510,590],cross:[-120,126],
    diagonal:[[-650,-276],[-360,-445],[115,-615]],
  },
  Harborline:{
    x:[-505,-395,-286,-176,-69,45,156,265,375,475],
    z:[-1040,-863,-690,-511,-330,-155,25,203,381,565,755,955],
    open:[[-176,156,-863,-330]],avenues:[-286,265],cross:[25,565],
    diagonal:[[-395,955],[-286,755],[-176,565],[-69,203],[45,25]],
  },
};

const growth={
  Westport:[-1620,1430,-1450,1460], Baycrest:[-1550,1460,-1580,1440],
  Solara:[-1500,1580,-1590,1510], 'Delta Haven':[-1260,1760,-1420,1560],
  Lakefront:[-1560,1470,-1450,1600], 'Iron Junction':[-1430,1550,-1520,1480],
  'Union Capital':[-1490,1530,-1500,1480], Harborline:[-1730,1180,-1540,1540],
};
function extendStreets(lines,left,right,phase){
  const before=[],after=[];
  for(let u=lines[0],i=phase;u-left>145;){u-=Math.min(u-left,166+(i++%4)*19);before.unshift(u);}
  for(let u=lines.at(-1),i=phase+2;right-u>145;){u+=Math.min(right-u,166+(i++%4)*19);after.push(u);}
  return [...before,...lines,...after];
}

function uniformPlan(step,radius){
  const lines=Array.from({length:radius*2+1},(_,i)=>(i-radius)*step);
  return {x:lines,z:lines,open:[],avenues:[0],cross:[0]};
}
function insideOpen(plan,x,z){
  const inside=([left,right,top,bottom])=>x>left&&x<right&&z>top&&z<bottom;
  return plan.open.some(inside)||!!plan.compton?.open.some(inside);   // 컴튼 큰 땅은 공원(publicSpace)을 깔지 않게 따로 둔다
}
function buildCityRoads(list,name,parent,ref,offset,angle,step,radius){
  if(name==='Baycrest')return bayCity(list,route);   // 2027-01-01 : 길 · 블록 전체를 baycrest-terrain.mjs 가 만든다
  const p=closest(parent.points,expand(ref)),x=p.x+offset[0],z=p.z+offset[1];
  const core=cityPlans[name]??uniformPlan(step,radius);
  const [left,right,top,bottom]=growth[name];
  const plan={...core,x:extendStreets(core.x,left,right,0),z:extendStreets(core.z,top,bottom,2)};
  if(name==='Iron Junction')plan.drop=ironDrop;
  const compton=core.compton;
  if(compton)plan.z=[...plan.z.filter(v=>v<=compton.from),...compton.rows];
  const coreX=Math.max(...core.x.map(Math.abs)),coreZ=Math.max(...core.z.map(Math.abs));
  const c=Math.cos(angle),s=Math.sin(angle);
  const atOrig=(u,v)=>{
    const bend=plan.bend??0;
    const fringe=Math.min(1,Math.max(0,(Math.abs(u)-coreX)/420,(Math.abs(v)-coreZ)/420));
    const curvedU=u+bend*(v*v/1300-53*Math.sin(v/165))+fringe*84*Math.sin(v/390+u/700);
    const curvedV=v+fringe*105*Math.sin(u/425-v/930);
    return [x+curvedU*c-curvedV*s,z+curvedU*s+curvedV*c];
  };
  // 2026-12-10 컴튼 : v 565 ~ 마지막 줄은 곧은 바둑판 (기둥 길은 v 565 에서 꺾여 곧게 내려간다). 그 밖은 예전 그대로.
  const lastRow=compton?compton.rows.at(-1):Infinity;
  const at=(u,v)=>{
    if(compton&&v>=compton.from&&v<=lastRow+1e-6){
      const v0=compton.from,U=u+(plan.bend??0)*(v0*v0/1300-53*Math.sin(v0/165));
      return [x+U*c-v*s,z+U*s+v*c];
    }
    return atOrig(u,v);
  };
  // 2026-12-10d (Claude) WESTPORT BEACH : 컴튼 남서쪽 바닷가. 원래 땅의 해안선 → 바다에서 잰 거리 d(u,v) · 해안도로 선(d = road).
  if(compton?.beach&&!compton.beach.dist){
    const B=compton.beach,U0=(plan.bend??0)*(compton.from**2/1300-53*Math.sin(compton.from/165));
    const sea=(u,v)=>terrain(x+(u+U0)*c-v*s,z+(u+U0)*s+v*c).zone==='sea';
    const raw=[];
    for(let v=B.v0;v<=B.v1;v+=15){
      let u=-2600;if(!sea(u,v))continue;
      while(u<1400&&sea(u+20,v))u+=20;
      let lo=u,hi=u+20;for(let k=0;k<6;k++){const m=(lo+hi)/2;if(sea(m,v))lo=m;else hi=m;}
      raw.push([hi,v]);
    }
    const shore=raw.map((p,i)=>{let a=0,n=0;for(let j=Math.max(0,i-4);j<=Math.min(raw.length-1,i+4);j++){a+=raw[j][0];n++;}return [a/n,p[1]];});
    const normal=i=>{const a=shore[Math.max(0,i-2)],b=shore[Math.min(shore.length-1,i+2)],tx=b[0]-a[0],tz=b[1]-a[1],l=Math.hypot(tx,tz)||1;return [tz/l,-tx/l];};   // 땅 쪽
    B.shore=shore;B.junctions=[];
    B.dist=(u,v)=>{   // 해안선에서 땅 쪽으로 잰 거리 (바다 쪽은 음수)
      let best=Infinity,sign=1;
      for(let i=0;i+1<shore.length;i++){
        const [ax,az]=shore[i],[bx,bz]=shore[i+1],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz;
        let t=((u-ax)*dx+(v-az)*dz)/l2;const ends=(i===0&&t<0)||(i+2===shore.length&&t>1);if(!ends)t=Math.max(0,Math.min(1,t));
        const px=ax+dx*t,pz=az+dz*t,d=Math.hypot(u-px,v-pz);
        if(d<best){best=d;sign=((u-px)*dz-(v-pz)*dx)>0?1:-1;}
      }
      return best*sign;
    };
    const line=shore.map((p,i)=>{const n=normal(i);return [p[0]+n[0]*B.road,p[1]+n[1]*B.road];});
    B.roadLine=line.map((p,i)=>{let a=0,b=0,n=0;for(let j=Math.max(0,i-3);j<=Math.min(line.length-1,i+3);j++){a+=line[j][0];b+=line[j][1];n++;}return [a/n,b/n];});
    B.inside=(u,v)=>v>B.top+.5&&B.dist(u,v)<B.road;   // 해안도로 바다 쪽 (컴튼 길을 깔지 않는 곳)
    B.world=(u,v)=>[x+(u+U0)*c-v*s,z+(u+U0)*s+v*c];
    B.local=(px,pz)=>{const dx=px-x,dz=pz-z;return [dx*c+dz*s-U0,-dx*s+dz*c];};
  }
  const beach=compton?.beach?.dist?compton.beach:null;
  const {x:columns,z:rows}=plan,nx=columns.length,nz=rows.length;
  const key=(i,j)=>j*nx+i;
  const points=rows.flatMap(v=>columns.map(u=>at(u,v)));
  const edges=[],neighbors=new Map();
  const allowed=(a,b,river=true)=>{
    for(const t of [0,.25,.5,.75,1]){
      const q=terrain(between(a[0],b[0],t),between(a[1],b[1],t));
      if(q.zone==='sea'||q.zone==='lake'||q.zone==='river'&&!river)return false;
    }
    return true;
  };
  const connect=(a,b,horizontal,line,index)=>{
    const ax=columns[a%nx],az=rows[Math.floor(a/nx)],bx=columns[b%nx],bz=rows[Math.floor(b/nx)];
    const avenue=(horizontal?plan.cross:plan.avenues).includes(horizontal?az:ax);
    const crossesRiver=name!=='Delta Haven'&&(name!=='Lakefront'||avenue);
    if(insideOpen(plan,(ax+bx)/2,(az+bz)/2)||!allowed(points[a],points[b],crossesRiver))return;
    const mu=(ax+bx)/2,mv=(az+bz)/2;
    if((compton?.drop??plan.drop)?.some(([l,r,t,b])=>mu>l&&mu<r&&mv>t&&mv<b))return;
    if(beach&&beach.inside(ax,az)&&beach.inside(bx,bz))return;   // 해안도로 바다 쪽 길은 안 깐다
    for(const [from,to] of [[a,b],[b,a]]){
      if(!neighbors.has(from))neighbors.set(from,[]);
      neighbors.get(from).push(to);
    }
    edges.push({a,b,horizontal,line,index});
  };
  // 2026-12-31 아이언 정션 : 바깥길은 예전 땅 · 예전 격자로 계산해 그대로 둔다 (주유소 · 화물 마당 자리 유지)
  let ironLegacy=null;
  if(name==='Iron Junction'){
    ironMode(false);const N=new Map(),link=(a,b)=>{if(!allowed(points[a],points[b],true))return;for(const [f,t] of [[a,b],[b,a]]){if(!N.has(f))N.set(f,[]);N.get(f).push(t);}};
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){if(i+1<nx)link(key(i,j),key(i+1,j));if(j+1<nz)link(key(i,j),key(i,j+1));}
    const C0=[...N.keys()].filter(i=>core.x.includes(columns[i%nx])&&core.z.includes(rows[Math.floor(i/nx)])&&terrain(...points[i]).water===undefined);
    const g0=C0.reduce((a,b)=>Math.hypot(points[a][0]-p.x,points[a][1]-p.z)<Math.hypot(points[b][0]-p.x,points[b][1]-p.z)?a:b),R=new Set([g0]),Q=[g0];
    for(let i=0;i<Q.length;i++)for(const n of N.get(Q[i])??[])if(!R.has(n)){R.add(n);Q.push(n);}
    ironLegacy={points,reached:R,rows,nx,nz};ironMode(true);
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    if(i+1<nx)connect(key(i,j),key(i+1,j),true,j,i);
    if(j+1<nz)connect(key(i,j),key(i,j+1),false,i,j);
  }
  // Use the nearest dry junction with an actual road, then keep its connected grid.
  const candidates=[...neighbors.keys()].filter(i=>core.x.includes(columns[i%nx])&&
    core.z.includes(rows[Math.floor(i/nx)])&&terrain(...points[i]).water===undefined);
  if(!candidates.length)return null;
  const gate=candidates.reduce((a,b)=>Math.hypot(points[a][0]-p.x,points[a][1]-p.z)<Math.hypot(points[b][0]-p.x,points[b][1]-p.z)?a:b);
  // 2026-11-19c : 큰 길과 거의 나란히(25도 미만) 떠나는 진입로는 큰 길 위에 겹쳐 달린다(델타 헤이븐 300 m) →
  // 도시 입구 쪽으로 30도 넘게 꺾여 나가는 큰 길 점 중 입구에 가장 가까운 점에서 떠나게 한다.
  let from=p;
  {
    const P=parent.points,G=points[gate];
    const slope=(q,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],tx=b.x-a.x,tz=b.z-a.z,ux=G[0]-q.x,uz=G[1]-q.z;
      return Math.abs(tx*uz-tz*ux)/((Math.hypot(tx,tz)*Math.hypot(ux,uz))||1);};
    if(slope(p,P.indexOf(p))<Math.sin(25*Math.PI/180)){
      let best=null;
      P.forEach((q,i)=>{const d=Math.hypot(q.x-G[0],q.z-G[1]);if(d<20||d>900||slope(q,i)<Math.sin(30*Math.PI/180))return;if(!best||d<best.d)best={q,d};});
      if(best)from=best.q;
    }
  }
  // 그래도 나란하면(입구가 큰 길 바로 밑) : 큰 길 옆으로 비켜서 나란히 달리다 입구로 들어간다.
  let way=[[from.x,from.z],points[gate]];
  {
    const P=parent.points,i=P.indexOf(from),G=points[gate],a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)];
    let tx=b.x-a.x,tz=b.z-a.z;const tl=Math.hypot(tx,tz)||1;tx/=tl;tz/=tl;
    const ux=G[0]-from.x,uz=G[1]-from.z,along=ux*tx+uz*tz;
    if(along<0){tx=-tx;tz=-tz;}
    const run=Math.abs(along),side=Math.abs(ux*tz-uz*tx)/(Math.hypot(ux,uz)||1);
    if(side<Math.sin(25*Math.PI/180)&&run>120){
      let nx=-tz,nz=tx;if((x-from.x)*nx+(z-from.z)*nz<0){nx=-nx;nz=-nz;}
      const off=parent.width/2+9/2+2.5,lead=Math.min(80,run*.3);
      way=[[from.x,from.z],[from.x+tx*lead+nx*off,from.z+tz*lead+nz*off],[G[0]-tx*lead+nx*off,G[1]-tz*lead+nz*off],G];
    }
  }
  // Delta Haven: approach on the dry eastern bank. Keep the gate and datum.
  if(name==='Delta Haven'){
    from=closest(parent.points,[x+720,z+360]);
    const [gx,gz]=points[gate];
    way=[[from.x,from.z],[from.x-86,from.z+27],[x+280,z+436],[gx+84,gz+32],[gx,gz]];
  }
  const distance=Math.hypot(points[gate][0]-from.x,points[gate][1]-from.z);
  if(distance<.1)return null;
  const datum=name==='Lakefront'?117:name==='Harborline'?14:baseTerrain(x,z).height+.2;
  const climb=Math.min(36,distance*.045);
  const minY=name==='Lakefront'?103:name==='Delta Haven'?3:-Infinity;
  // 도시 높이(진입로 끝 높이)는 예전 출발점(p) 기준 그대로 — 집 · 가게 위치(서버 목록)가 바뀌지 않게.
  const oldDistance=Math.hypot(points[gate][0]-p.x,points[gate][1]-p.z),oldClimb=Math.min(36,oldDistance*.045);
  const gradeY=Math.min(p.y+oldClimb,Math.max(p.y-oldClimb,minY,datum));
  let connector;
  try{connector=route('local',way,.055,9,{origin:from.y,destination:gradeY});}
  catch{connector=route('local',[[p.x,p.z],points[gate]],.055,9,{origin:p.y,destination:gradeY});}
  connector.access=true;
  connector.district=name;
  list.push(connector);
  const reached=new Set([gate]),queue=[gate];
  for(let i=0;i<queue.length;i++)for(const node of neighbors.get(queue[i])){
    if(reached.has(node))continue;
    reached.add(node);
    queue.push(node);
  }
  const height=connector.points.at(-1).y;
  // 2026-12-10c (Claude) 컴튼은 평평한 단(height)에 고정하지 않고 원래 땅(바다 쪽으로 낮아지는 비탈)을 따라간다.
  // 원래 땅 높이를 40 m 격자로 살짝 고르게 한 값(바닷가는 2.2 m 아래로 안 내려감). 다운타운(평평한 단)과는 v 565 ~ 1085 사이를 언덕으로 잇는다.
  if(compton&&!compton.heightAt){
    const vTop=compton.from,U0=(plan.bend??0)*(vTop*vTop/1300-53*Math.sin(vTop/165)),G=40,gu=-1880,gv=440,nu=96,nv=36,T=520;
    const nat=(u,v)=>{const q=terrain(x+(u+U0)*c-v*s,z+(u+U0)*s+v*c);return q.water??q.height;};
    const cells=new Float32Array(nu*nv);
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const u=gu+i*G,v=gv+j*G;
      cells[j*nu+i]=(2*nat(u,v)+nat(u-45,v)+nat(u+45,v)+nat(u,v-45)+nat(u,v+45))/6;}
    const N=(u,v)=>{
      const fi=Math.max(0,Math.min(nu-1.001,(u-gu)/G)),fj=Math.max(0,Math.min(nv-1.001,(v-gv)/G)),i=Math.floor(fi),j=Math.floor(fj),a=fi-i,b=fj-j,g=(p,q)=>cells[q*nu+p];
      return (g(i,j)*(1-a)+g(i+1,j)*a)*(1-b)+(g(i,j+1)*(1-a)+g(i+1,j+1)*a)*b;
    };
    const base=(u,v)=>{if(v<=vTop)return height;const t=Math.min(1,(v-vTop)/T),k=t*t*(3-2*t);return height+(Math.max(2.2,N(u,v))-height)*k;};
    const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    // WESTPORT BEACH : 물가 0.4 m → 150 m 안쪽 2.0 m 모래 비탈, 400 m 안쪽에서 컴튼 높이에 닿는다 (북서쪽 언덕 v 900~1020 사이는 천천히)
    compton.heightAt=compton.beach?.dist?(u,v)=>{
      const h=base(u,v);if(v<820)return h;const d=compton.beach.dist(u,v);if(d>420)return h;
      const shoreY=.9+1.4*sm(d/150),w=sm((d-60)/320),a=sm((v-900)/120);
      return h+((shoreY+(h-shoreY)*w)-h)*a;
    }:base;
    compton.heightWorld=(px,pz)=>{const dx=px-x,dz=pz-z,v=-dx*s+dz*c;if(v<vTop-1||v>2200)return undefined;const u=dx*c+dz*s-U0;return u<-2000||u>2000?undefined:compton.heightAt(u,v);};
  }
  let loop=null;
  if(name==='Lakefront'){
    const linked=(a,b)=>neighbors.get(a)?.includes(b)&&reached.has(a)&&reached.has(b);
    let area=0;
    for(let l=0;l<nx-3;l++)for(let r=l+3;r<nx;r++)for(let t=0;t<nz-3;t++)for(let b=t+3;b<nz;b++){
      if(columns[l]>=0||columns[r]<=0||rows[t]>=0||rows[b]<=0)continue;
      const size=(columns[r]-columns[l])*(rows[b]-rows[t]);
      if(size<=area)continue;
      const ring=[key(l,t)];
      for(let i=l+1;i<=r;i++)ring.push(key(i,t));
      for(let j=t+1;j<=b;j++)ring.push(key(r,j));
      for(let i=r-1;i>=l;i--)ring.push(key(i,b));
      for(let j=b-1;j>=t;j--)ring.push(key(l,j));
      if(!ring.slice(1).every((q,i)=>linked(ring[i],q)))continue;
      area=size;loop=ring.map(i=>({x:points[i][0],z:points[i][1],y:height}));
    }
  }
  const flat={origin:height,destination:height,span:()=>height};
  const byLine=new Map();
  for(const edge of edges){
    if(!reached.has(edge.a)||!reached.has(edge.b))continue;
    const south=compton&&!edge.horizontal&&rows[edge.index]>=compton.from;   // 컴튼 구간 기둥 길은 따로 (폭이 다름)
    const label=(edge.horizontal?'h':'v')+edge.line+(south?'s':'');
    if(!byLine.has(label))byLine.set(label,[]);
    byLine.get(label).push(edge);
  }
  for(const items of byLine.values()){
    const first=items[0];
    const value=first.horizontal?rows[first.line]:columns[first.line];
    const avenue=(first.horizontal?plan.cross:plan.avenues).includes(value);
    const southPart=compton&&(first.horizontal?value>compton.from:rows[first.index]>=compton.from);
    const width=southPart?(first.horizontal?compton.rowWidth[value]:compton.colWidth[value])??compton.width:
      avenue?(name==='Solara'&&!first.horizontal?30:17):name==='Delta Haven'?6.5:9;
    const append=path=>{
      if(beach&&southPart){   // 해안도로 바다 쪽 부분은 잘라내고, 해안도로 선(d = road)에서 끝낸다
        const L=path.map(q=>beach.local(q[0],q[1])),inn=L.map(([u,v])=>beach.inside(u,v));
        if(inn.some(Boolean)){
          const cross=(i,j)=>{let a=0,b=1;for(let k=0;k<22;k++){const m=(a+b)/2,u=L[i][0]+(L[j][0]-L[i][0])*m,v=L[i][1]+(L[j][1]-L[i][1])*m;if(beach.inside(u,v)===inn[i])a=m;else b=m;}
            const m=(a+b)/2;return [path[i][0]+(path[j][0]-path[i][0])*m,path[i][1]+(path[j][1]-path[i][1])*m];};
          let run=[];
          const flush=()=>{if(run.length>1&&Math.hypot(run.at(-1)[0]-run[0][0],run.at(-1)[1]-run[0][1])>8)appendRun(run);run=[];};
          for(let i=0;i<path.length;i++){
            if(i&&inn[i]!==inn[i-1]){const q=cross(i-1,i);beach.junctions.push(beach.local(q[0],q[1]));if(inn[i]){run.push(q);flush();}else run=[q];}
            if(!inn[i])run.push(path[i]);
          }
          flush();return;
        }
      }
      appendRun(path);
    };
    const appendRun=path=>{
      const hw=q=>compton.heightWorld(q[0],q[1])??height;
      const street=southPart&&compton.heightAt?route('local',path,.2,width,{origin:hw(path[0]),destination:hw(path.at(-1)),span:(raw,t,p)=>compton.heightWorld(p.x,p.z)??height})
        :route('local',path,.04,width,flat);
      if(southPart&&compton.heightAt)street.compton=true;   // 컴튼 길 : 땅은 높이 판(pad)이 맞추므로 길이 둘레를 깎거나 돋우지 않는다
      street.district=name;
      list.push(street);
    };
    let batch=[points[first.a]],last=first.index-1;
    for(const edge of items){
      if(edge.index!==last+1){
        append(batch);
        batch=[points[edge.a]];
      }
      batch.push(points[edge.b]);
      last=edge.index;
    }
    append(batch);
  }
  if(plan.diagonal){
    const path=plan.diagonal.map(([u,v])=>key(columns.indexOf(u),rows.indexOf(v)));
    if(path.every(node=>reached.has(node))&&path.slice(1).every((node,i)=>allowed(points[path[i]],points[node]))){
      const diagonal=route('local',path.map(node=>points[node]),.04,13,flat);
      diagonal.district=name;
      list.push(diagonal);
    }
  }
  const blocks=[];
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
    if(![key(i,j),key(i+1,j),key(i,j+1),key(i+1,j+1)].some(node=>reached.has(node)))continue;
    const left=columns[i],right=columns[i+1],top=rows[j],bottom=rows[j+1];
    const u=(left+right)/2,v=(top+bottom)/2;
    if(!insideOpen(plan,u,v))blocks.push({row:j,col:i,x:u,z:v,w:right-left,d:bottom-top,
      fringe:left<core.x[0]||right>core.x.at(-1)||top<core.z[0]||bottom>core.z.at(-1)});
  }
  const halfX=Math.max(...columns.map(Math.abs)),halfZ=Math.max(...rows.map(Math.abs));
  const outskirts=[];
  const outerJunctions=[];
  const neighborhoodJunctions=[];
  // 2026-12-10 컴튼 : 도시 밖으로 나가는 길(outskirts · 둘레 길)은 예전 격자(굽힘 · 물결)로 계산해 예전과 똑같이 둔다
  // → 그 길에 붙는 정비소 · 화물 마당 · 공항 자리가 안 바뀐다. 새 격자 마디와는 짧은 길로 잇는다.
  let legacy=ironLegacy??{points,reached,rows,nx,nz};if(ironLegacy)ironMode(false);
  if(compton){
    const lrows=extendStreets(core.z,top,bottom,2),lnx=columns.length,lkey=(i,j)=>j*lnx+i;
    const lpoints=lrows.flatMap(v=>columns.map(u=>atOrig(u,v)));
    const lneighbors=new Map(),lopen=(px,pz)=>core.open.some(([l,r,t,b])=>px>l&&px<r&&pz>t&&pz<b);
    const lconnect=(a,b,horizontal)=>{
      const ax=columns[a%lnx],az=lrows[Math.floor(a/lnx)],bx=columns[b%lnx],bz=lrows[Math.floor(b/lnx)];
      const avenue=(horizontal?plan.cross:plan.avenues).includes(horizontal?az:ax);
      const crossesRiver=name!=='Delta Haven'&&(name!=='Lakefront'||avenue);
      if(lopen((ax+bx)/2,(az+bz)/2)||!allowed(lpoints[a],lpoints[b],crossesRiver))return;
      for(const [f,t] of [[a,b],[b,a]]){if(!lneighbors.has(f))lneighbors.set(f,[]);lneighbors.get(f).push(t);}
    };
    for(let j=0;j<lrows.length;j++)for(let i=0;i<lnx;i++){
      if(i+1<lnx)lconnect(lkey(i,j),lkey(i+1,j),true);
      if(j+1<lrows.length)lconnect(lkey(i,j),lkey(i,j+1),false);
    }
    const lcand=[...lneighbors.keys()].filter(i=>core.x.includes(columns[i%lnx])&&core.z.includes(lrows[Math.floor(i/lnx)])&&terrain(...lpoints[i]).water===undefined);
    const lgate=lcand.reduce((a,b)=>Math.hypot(lpoints[a][0]-p.x,lpoints[a][1]-p.z)<Math.hypot(lpoints[b][0]-p.x,lpoints[b][1]-p.z)?a:b);
    const lreached=new Set([lgate]),queue2=[lgate];
    for(let i=0;i<queue2.length;i++)for(const node of lneighbors.get(queue2[i])??[]){if(lreached.has(node))continue;lreached.add(node);queue2.push(node);}
    legacy={points:lpoints,reached:lreached,rows:lrows,nx:lnx,nz:lrows.length};
  }
  // 2026-12-10b 컴튼 : 예전 출발점이 새 바둑판 블럭 안에 떨어지는 바깥길(남쪽)은 길 머리만 바꾼다 —
  // 새 바둑판 가장자리 마디(같은 높이)에서 출발해 땅을 따라 내려가다 예전 길에 합류. 합류점 뒤(갈림 · 이웃길 · 정비소 자리)는 예전 그대로.
  const grid={points,reached,nx,nz};
  // 2026-12-10d 웨스트포트 남쪽 바닷가 : 길이 바다 높이(0)에 붙으면 둘레 땅이 바다 아래로 깎여 물이 찬다 → 길 최저 1.9 m
  const lowFloor=beach?p=>{const [u,v]=beach.local(p.x,p.z);return u>-1800&&u<1960&&v>430&&v<2160?1.9:-Infinity;}:null;
  const profile=(pts,limit,y0)=>{   // route() 와 같은 높이 (원래 땅 · 평균 · 경사 한도), 출발 높이 y0
    let L=0;
    pts.forEach((p,i)=>{p.d=i?Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z):0;L+=p.d;p.s=L;});
    const raw=pts.map(p=>{const q=terrain(p.x,p.z);return Math.max((q.water??q.height)+.2,lowFloor?lowFloor(p):-Infinity);});
    const avg=pts.map((p,i)=>{const a=Math.max(0,i-12),b=Math.min(pts.length-1,i+12);let t=0;for(let j=a;j<=b;j++)t+=raw[j];return t/(b-a+1);});
    const lo=avg.slice(),up=avg.slice();
    for(let i=1;i<pts.length;i++){const dl=pts[i].d*limit;lo[i]=Math.max(lo[i],lo[i-1]-dl);up[i]=Math.min(up[i],up[i-1]+dl);}
    for(let i=pts.length-2;i>=0;i--){const dl=pts[i+1].d*limit;lo[i]=Math.max(lo[i],lo[i+1]-dl);up[i]=Math.min(up[i],up[i+1]+dl);}
    pts.forEach((p,i)=>{const r=p.s*limit;p.y=Math.max(y0-r,Math.min(y0+r,between(up[i],lo[i],.32)));});
    return L;
  };
  // 2026-12-10d WESTPORT BEACH : 해안도로(6차선) = 큰길(v 923)에서 해안선 따라 남동쪽, 남쪽 바깥길 위 한 점에서 끝. 바깥길은 그 점부터 시작.
  const coastal=(street,guard)=>{
    const P=street.points;let k=-1,err=Infinity;
    for(let i=1;i<P.length-1;i++){
      if(P[i].s<160)continue;if(P[i].s>=guard-24)break;
      const [u,v]=beach.local(P[i].x,P[i].z),e=Math.abs(beach.dist(u,v)-beach.road);
      if(e<err){err=e;k=i;}
    }
    if(k<0||err>45)return false;
    const R=beach.roadLine,[ku,kv]=beach.local(P[k].x,P[k].z);
    let i0=R.findIndex((p,i)=>i+1<R.length&&p[1]<=beach.top&&R[i+1][1]>beach.top);if(i0<0)return false;
    const t=(beach.top-R[i0][1])/(R[i0+1][1]-R[i0][1]),cu=R[i0][0]+(R[i0+1][0]-R[i0][0])*t;
    const node=columns.reduce((b,u)=>Math.abs(u-cu)<Math.abs(b-cu)?u:b,columns[0]),startU=Math.abs(node-cu)<45?node:cu;
    let i1=R.length-1,best=Infinity;R.forEach((p,i)=>{const d=Math.hypot(p[0]-ku,p[1]-kv);if(d<best){best=d;i1=i;}});
    const way=[[startU,beach.top],...R.slice(i0+1,i1).filter(p=>Math.hypot(p[0]-ku,p[1]-kv)>20&&p[1]>beach.top+20)];
    const path=[...way.map(([u,v])=>beach.world(u,v)),[P[k].x,P[k].z]];
    const H=q=>compton.heightWorld(q[0],q[1])??height;
    const road=route('local',path,.2,beach.roadWidth,{origin:H(path[0]),destination:H(path.at(-1)),span:(raw,t,p)=>compton.heightWorld(p.x,p.z)??height});
    road.district=name;road.compton=true;road.coastal=true;
    list.push(road);beach.coastalRoad=road;beach.coastalStart=[startU,beach.top];beach.coastalEnd=[ku,kv];
    const pts=P.slice(k);profile(pts,street.limit??.068,H([P[k].x,P[k].z]));
    street.points=pts;street.length=pts.at(-1).s;
    return true;
  };
  const reanchor=(street,axis,sign,guard)=>{
    if(beach&&axis===1&&sign===1)return coastal(street,guard);
    const P=street.points,S=[P[0].x,P[0].z];
    let best=null,bd=Infinity;
    for(const i of grid.reached){
      const col=i%grid.nx,row=Math.floor(i/grid.nx);
      if(!(axis===0?col===(sign<0?0:grid.nx-1):row===(sign<0?0:grid.nz-1)))continue;
      const d=Math.hypot(grid.points[i][0]-S[0],grid.points[i][1]-S[1]);
      if(d<bd){bd=d;best=i;}
    }
    if(best===null||bd<.5||bd>160)return false;
    const A=grid.points[best],y0=compton.heightWorld?.(A[0],A[1])??P[0].y,limit=street.limit??.068;
    for(let k=2;k<P.length-1;k++){
      if(P[k].s>=guard-24)break;
      const D=Math.hypot(P[k].x-A[0],P[k].z-A[1]);
      if(P[k].s<160||!allowed(A,[P[k].x,P[k].z],false))continue;
      const n=Math.max(3,Math.round(D/12)),head=[];
      for(let i=0;i<n;i++){const t=i/n;head.push({x:A[0]+(P[k].x-A[0])*t,z:A[1]+(P[k].z-A[1])*t,y:0});}
      const pts=[...head,...P.slice(k)];
      let L=0;
      pts.forEach((p,i)=>{p.d=i?Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z):0;L+=p.d;p.s=L;});
      // 높이 : route() 와 같은 방식(원래 땅 · 평균 · 경사 한도) — 출발은 컴튼 가장자리 마디 높이
      const raw=pts.map(p=>{const q=terrain(p.x,p.z);return Math.max((q.water??q.height)+.2,lowFloor?lowFloor(p):-Infinity);});
      const avg=pts.map((p,i)=>{const a=Math.max(0,i-12),b=Math.min(pts.length-1,i+12);let t=0;for(let j=a;j<=b;j++)t+=raw[j];return t/(b-a+1);});
      const lo=avg.slice(),up=avg.slice();
      for(let i=1;i<pts.length;i++){const dl=pts[i].d*limit;lo[i]=Math.max(lo[i],lo[i-1]-dl);up[i]=Math.min(up[i],up[i-1]+dl);}
      for(let i=pts.length-2;i>=0;i--){const dl=pts[i+1].d*limit;lo[i]=Math.max(lo[i],lo[i+1]-dl);up[i]=Math.min(up[i],up[i+1]+dl);}
      pts.forEach((p,i)=>{const r=p.s*limit;p.y=Math.max(y0-r,Math.min(y0+r,between(up[i],lo[i],.32)));});
      street.points=pts;street.length=L;
      return true;
    }
    return false;
  };
  const linkToGrid=(start)=>{   // 예전 출발점 → 가장 가까운 새 격자 마디 (5 m 넘게 떨어져 있으면 짧은 길)
    if(!compton)return;
    let best=null,bd=Infinity;
    for(const i of reached){const d=Math.hypot(points[i][0]-start[0],points[i][1]-start[1]);if(d<bd){bd=d;best=i;}}
    if(best===null||bd<.5||bd>160)return;
    const link=route('local',[points[best],start],.04,9,{origin:height,destination:height,span:()=>height});
    link.district=name;list.push(link);
  };
  {
    const {points,reached,rows,nx,nz}=legacy,at=atOrig;
    const scale=name==='Westport'?1.42:name==='Harborline'?1.22:1;
    for(const [axis,sign,offset] of [[0,1,.36],[1,1,-.39],[0,-1,-.31],[1,-1,.35]]){
      const border=axis===0?(sign<0?0:nx-1):(sign<0?0:nz-1);
      const cross=axis===0?rows:columns;
      const extent=axis===0?halfZ:halfX;
      const options=[...reached].filter(i=>axis===0?i%nx===border:Math.floor(i/nx)===border);
      options.sort((a,b)=>Math.abs(cross[axis===0?Math.floor(a/nx):a%nx]-offset*extent)
        -Math.abs(cross[axis===0?Math.floor(b/nx):b%nx]-offset*extent));
      for(const edge of options.slice(0,4)){
        const u=columns[edge%nx],v=rows[Math.floor(edge/nx)];
        const path=[points[edge]];
        for(const [distance,bend] of [[180,26],[405,135],[650,110],[875,-80],[1110,-138]]){
          const p=axis===0?at(u+sign*distance*scale,v+bend*sign):at(u+bend*sign,v+sign*distance*scale);
          if(!allowed(path.at(-1),p,false))break;
          path.push(p);
        }
        if(path.length<3)continue;
        const street=route('local',path,.068,8,{origin:height});
        street.district=name;
        street.outer=true;
        list.push(street);
        outskirts.push(street);
        const inside=compton&&v>compton.from+1e-6;
        if(!inside)linkToGrid(path[0]);
        const neighborhood=street.points.find(q=>q.s>245*scale);
        if(neighborhood)neighborhoodJunctions.push(neighborhood);
        const junction=street.points.find(q=>q.s>street.length*.52);
        if(junction)outerJunctions.push(junction);
        const moved=inside&&reanchor(street,axis,sign,Math.min(neighborhood?.s??Infinity,junction?.s??Infinity));
        const end=axis===0?at(u+sign*555*scale,v-sign*330):at(u-sign*330,v+sign*555*scale);
        if(junction&&allowed([junction.x,junction.z],end,false)){
          const branch=route('local',[[junction.x,junction.z],end],.078,7,{origin:junction.y,floor:lowFloor??undefined});
          branch.district=name;
          branch.outer=true;
          list.push(branch);
          outskirts.push(branch);
        }
        if(inside&&!moved)linkToGrid(path[0]);
        break;
      }
    }
  }
  outerJunctions.sort((a,b)=>Math.atan2(a.z-z,a.x-x)-Math.atan2(b.z-z,b.x-x));
  if(outerJunctions.length>=3)for(let i=0;i<outerJunctions.length;i++){
    const a=outerJunctions[i],b=outerJunctions[(i+1)%outerJunctions.length];
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    if(length<540||length>2600||Math.abs(a.y-b.y)>length*.062)continue;
    const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,rx=mx-x,rz=mz-z;
    const radius=Math.hypot(rx,rz);
    if(radius<420)continue;
    const mid=[mx+rx/radius*340,mz+rz/radius*340];
    const path=[[a.x,a.z],mid,[b.x,b.z]];
    if(!allowed(path[0],mid,false)||!allowed(mid,path[2],false))continue;
    const street=route('local',path,.069,8,{origin:a.y,destination:b.y,floor:lowFloor??undefined});
    street.district=name;
    street.outer=true;
    list.push(street);
    outskirts.push(street);
  }
  neighborhoodJunctions.sort((a,b)=>Math.atan2(a.z-z,a.x-x)-Math.atan2(b.z-z,b.x-x));
  if(neighborhoodJunctions.length>=3)for(let i=0;i<neighborhoodJunctions.length;i++){
    const a=neighborhoodJunctions[i],b=neighborhoodJunctions[(i+1)%neighborhoodJunctions.length];
    const ar=Math.atan2(a.z-z,a.x-x),br=Math.atan2(b.z-z,b.x-x);
    const turn=(br-ar+Math.PI*2)%(Math.PI*2);
    if(turn>2.2)continue;
    const heading=ar+turn/2;
    const ux=Math.cos(heading-angle),vz=Math.sin(heading-angle);
    const rim=1/Math.max(Math.abs(ux)/(halfX+110),Math.abs(vz)/(halfZ+110));
    const mid=[x+Math.cos(heading)*rim,z+Math.sin(heading)*rim];
    const start=[a.x,a.z],end=[b.x,b.z];
    const length=Math.hypot(a.x-mid[0],a.z-mid[1])+Math.hypot(b.x-mid[0],b.z-mid[1]);
    if(Math.abs(a.y-b.y)>length*.06||!allowed(start,mid,false)||!allowed(mid,end,false))continue;
    const street=route('local',[start,mid,end],.065,10,{origin:a.y,destination:b.y,floor:lowFloor??undefined});
    street.district=name;
    street.outer=true;
    street.neighborhood=true;
    list.push(street);
    outskirts.push(street);
  }
  return {name,x,z,height,extent:Math.max(halfX,halfZ),halfX,halfZ,coreX,coreZ,angle,step,radius,blocks,plan,at,outskirts,loop};
}

// 2026-11-19 (Claude) 도시를 지나는 국도 높이 정리 · 끊긴 끝 다듬기.
// · 도시 땅은 도시 높이로 평평하게 다진다. 그런데 국도는 원래 지형을 따라 그려서, 도시 안에서 거리보다 3~9m 높게
//   떠 있었다(고가로 보기엔 낮아서 도로 바로 위에 판이 걸린 모양, 교차로에서도 안 만난다).
//   → 도시 구역(+60m) 안에서 도시 높이와 9m 안쪽으로 차이 나는 국도 점은 도시 높이로 내리고(또는 올리고),
//     그 앞뒤는 6% 경사로 이어 붙인다. 9m 넘게 높은 곳은 진짜 고가라 그대로.
// · 다른 길이 갈라져 나가는 점(분기점)은 높이를 그대로 둔다. 도시 진입로(connector)는 시작 높이 차이만큼 길이에 따라 고르게 맞춘다.
// · 국도 끝이 아무 길에도 안 닿고(막다른 끝) 마지막 갈림점에서 300m 안이면 그 갈림점까지 잘라 낸다(허공에 떠 있던 끝).
function* settleHighways(list,districts){
  const G=.06,CLEAR=9,PAD=60,ids=new Set(['western','canyon','ridge','east','coast','pacific','north']);
  const connectors=list.filter(r=>r.access&&r.district&&r.id==='local');
  const near=(a,b,r=1.5)=>Math.abs(a.x-b.x)<r&&Math.abs(a.z-b.z)<r;
  // 2026-11-19b : 갈림점 기록 — 어떤 길의 끝이 국도 위에 닿아 있으면, 국도 높이를 고친 뒤 그 끝을 국도 새 높이에 맞춰
  // 완만하게(5%) 따라오게 한다. (예전엔 국도 쪽 점을 얼려서 국도에 7m 턱이 생기고 갈래 길은 따로 내려가 어긋났다)
  const touches=[];
  for(const road of list){
    for(const end of [0,road.points.length-1]){
      const e=road.points[end];
      for(const other of list){
        if(other===road||!ids.has(other.id))continue;
        const j=other.points.findIndex(q=>near(q,e,3)&&Math.abs(q.y-e.y)<1.5);
        if(j>=0){touches.push({road,end,other,j});break;}
      }
    }
  }
  for(const road of list){
    if(!ids.has(road.id))continue;
    const P=road.points,target=new Array(P.length).fill(null),T=[];
    for(let i=0;i<P.length;i++){
      const p=P[i];
      for(const d of districts){
        const dx=p.x-d.x,dz=p.z-d.z,c=Math.cos(d.angle),s=Math.sin(d.angle);
        if(Math.abs(dx*c+dz*s)>d.halfX+PAD||Math.abs(-dx*s+dz*c)>d.halfZ+PAD)continue;
        const h=p.y-d.height;
        if(Math.abs(h)<CLEAR&&Math.abs(h)>.05){target[i]=d.height+.05;T.push(i);break;}
      }
    }
    if(!T.length)continue;
    yield;
    const frozen=new Set();
    // 6% 경사 띠 (앞 · 뒤로 한 번씩 훑기) = 모든 목표점에서 잰 min / max 와 같다
    const old=P.map(p=>p.y),hi=new Array(P.length).fill(Infinity),lo=new Array(P.length).fill(-Infinity);
    for(let i=0;i<P.length;i++){if(target[i]!==null){hi[i]=lo[i]=target[i];}if(i){const ds=P[i].s-P[i-1].s;hi[i]=Math.min(hi[i],hi[i-1]+G*ds);lo[i]=Math.max(lo[i],lo[i-1]-G*ds);}}
    for(let i=P.length-2;i>=0;i--){const ds=P[i+1].s-P[i].s;hi[i]=Math.min(hi[i],hi[i+1]+G*ds);lo[i]=Math.max(lo[i],lo[i+1]-G*ds);}
    for(let i=0;i<P.length;i++){if(frozen.has(i))continue;P[i].y=Math.min(Math.max(old[i],lo[i]),hi[i]);}
    for(const c of connectors){
      const a=c.points[0],i=P.findIndex(p=>near(p,a));
      if(i<0)continue;
      const delta=P[i].y-a.y;if(Math.abs(delta)<1e-6)continue;
      for(const q of c.points)q.y+=delta*Math.max(0,1-q.s/Math.max(1,c.length));
    }
  }
  // 갈림점 맞추기 (두 번 돌려 갈래의 갈래까지 따라오게)
  for(let pass=0;pass<2;pass++)for(const {road,end,other,j} of touches){
    const P=road.points,e=P[end],delta=other.points[j].y-e.y;
    if(Math.abs(delta)<.01)continue;
    const len=Math.max(60,Math.abs(delta)/.025),from=e.s;
    for(const q of P){const t=Math.abs(q.s-from)/len;if(t>=1)continue;q.y+=delta*(1-t*t*(3-2*t));}
  }
  // 막다른 국도 끝 : 다른 길과 안 닿으면 가장 가까운 갈림점까지 자른다 (300m 안일 때만)
  for(const road of list){
    if(!ids.has(road.id))continue;
    for(const atEnd of [true,false]){
      const P=road.points,e=atEnd?P.at(-1):P[0];
      const touches=list.some(o=>o!==road&&o.points.some(q=>near(q,e,3)));
      if(touches)continue;
      const order=atEnd?[...P.keys()].reverse():[...P.keys()];
      let k=-1;
      for(const i of order){
        if(Math.abs(P[i].s-e.s)>300)break;
        if(list.some(o=>o!==road&&(near(o.points[0],P[i])||near(o.points.at(-1),P[i])))){k=i;break;}
      }
      if(k>=0){
        if(atEnd)P.length=k+1;
        else{const cut=P[k].s;P.splice(0,k);for(const q of P)q.s-=cut;P[0].d=0;}
        road.length=P.at(-1).s;
        continue;
      }
      // 갈림점이 없으면 : 끝에서 1.5km 안쪽 점 중, 600m 안의 도시 길로 6% 안쪽 경사 연결로를 낼 수 있는 곳을 찾아
      // 거기까지 자르고 연결로를 낸다 (예 : 솔라라 쪽 협곡 도로 끝이 도시 길보다 180m 높이 허공에서 끝나던 것)
      let best=null;
      const cityRoads=list.filter(o=>o.district&&o!==road&&o.points.some(q=>Math.abs(q.x-e.x)<2200&&Math.abs(q.z-e.z)<2200));
      for(const i of order){
        const back=Math.abs(P[i].s-e.s);if(back>1500)break;
        if(best&&back>best.back+1)break;
        yield;
        for(const o of cityRoads){
          for(const q of o.points){
            const d=Math.hypot(q.x-P[i].x,q.z-P[i].z);
            if(d<25||d>600||Math.abs(q.y-P[i].y)>.054*d)continue;
            if(!best||back<best.back-1||d<best.d)best={i,q,d,back,district:o.district};
          }
        }
      }
      if(!best){
        // 가까운 도시 길(600m 안)이 있는데 높이 차가 커서 곧장 못 내려가면, 도시 바깥쪽으로 크게 돌아 내려가는 연결로(5.5%)를 낸다.
        let near=null;
        for(const o of list){if(!o.district||o===road)continue;for(const q of o.points){const d=Math.hypot(q.x-e.x,q.z-e.z);if(d<600&&(!near||d<near.d))near={q,d,district:o.district};}}
        if(!near)continue;
        const city=districts.find(c=>c.name===near.district),dy=Math.abs(e.y-near.q.y),need=dy/.05;
        if(!city||need<near.d*1.2)continue;
        let ox=e.x-city.x,oz=e.z-city.z;const ol=Math.hypot(ox,oz)||1;ox/=ol;oz/=ol;
        const reach=need*.5,turn=.5,c=Math.cos(turn),s=Math.sin(turn);
        const mid=[e.x+(ox*c-oz*s)*reach,e.z+(ox*s+oz*c)*reach];
        try{
          if(road.id==='canyon'&&atEnd&&near.district==='Solara'){
            // One broad descending bend. Match the incoming tangent and land on the existing street.
            const prev=P.at(-2),tx=(e.x-prev.x)/e.d,tz=(e.z-prev.z)/e.d;
            const radius=need/(2*Math.PI),last=near.q,points=[];
            let length=0;
            for(let j=0;j<=320;j++){
              const t=j/320,a=t*2*Math.PI,u=t*t*(3-2*t);
              const along=radius*Math.sin(a),across=radius*(1-Math.cos(a));
              const x=e.x+tx*along+tz*across+(last.x-e.x)*u;
              const z=e.z+tz*along-tx*across+(last.z-e.z)*u;
              const b=points.at(-1),d=b?Math.hypot(x-b.x,z-b.z):0;
              length+=d;points.push({x,z,d,s:length});
            }
            // Ease into the descent and level out before the junction.
            const k=.08,fall=t=>t<k?t*t/(2*k):t>1-k?1-k-(1-t)**2/(2*k):t-k/2;
            for(const p of points)p.y=between(e.y,last.y,fall(p.s/length)/(1-k));
            list.push({id:'local',width:road.width,limit:.06,length,points,access:true,district:near.district,link:road.id});
            continue;
          }
          const link=route('local',[[e.x,e.z],mid,[near.q.x,near.q.z]],.06,Math.min(road.width,12),{origin:e.y,destination:near.q.y});
          link.access=true;link.district=near.district;link.link=road.id;
          list.push(link);
        }catch{}
        continue;
      }
      const {i,q}=best,from=P[i];
      if(atEnd)P.length=i+1;
      else{const cut=P[i].s;P.splice(0,i);for(const p of P)p.s-=cut;P[0].d=0;}
      road.length=P.at(-1).s;
      try{
        const link=route('local',[[from.x,from.z],[q.x,q.z]],.06,Math.min(road.width,12),{origin:from.y,destination:q.y});
        link.access=true;link.district=best.district;link.link=road.id;
        list.push(link);
      }catch{}
    }
  }
  return touches;
}

// 2026-11-19c : 국도 · 진입로가 다른 길과 어중간한 높이(1.05~5.5 m)로 엇갈리는 곳을 고친다.
// 강 접근로 올리기(clearRiver)까지 끝난 뒤에 돌리고, 끝에 갈림점을 다시 맞춘다.
function* fixCrossings(list,touches){
  const ids=new Set(['western','canyon','ridge','east','coast','pacific','north']);
  // 어중간한 교차 : 국도가 다른 길과 1.05~5.5 m 차이로 엇갈리면 차가 걸리거나 파묻힌다.
  // 3 m 이하는 같은 높이(평면 교차), 그보다 크면 7.5 m 차이(고가 · 지하차도)가 되게 국도 높이를 완만하게 고친다.
  // 이미 맞는 교차(1.05 m 안)는 그 높이를 지키게 같이 붙잡는다. 갈래 길 끝은 아래 '갈림점 맞추기'가 따라오게 한다.
  {
    const GC=64,segs=new Map(),fixable=r=>ids.has(r.id)||r.access&&r.district&&r.id==='local';
    for(const r of list){
      if(fixable(r))continue;
      for(let i=1;i<r.points.length;i++){
        const a=r.points[i-1],b=r.points[i];
        for(let gx=Math.floor(Math.min(a.x,b.x)/GC);gx<=Math.floor(Math.max(a.x,b.x)/GC);gx++)
          for(let gz=Math.floor(Math.min(a.z,b.z)/GC);gz<=Math.floor(Math.max(a.z,b.z)/GC);gz++){
            const k=gx*100003+gz;if(!segs.has(k))segs.set(k,[]);segs.get(k).push({r,a,b});
          }
      }
    }
    for(let pass=0;pass<3;pass++)for(const road of list){
      if(!fixable(road))continue;
      yield;
      const P=road.points,target=new Array(P.length).fill(null),fixes=[],hits=[];let fix=false;
      for(let i=1;i<P.length;i++){
        const a=P[i-1],b=P[i],dx=b.x-a.x,dz=b.z-a.z,seen=new Set();
        for(let gx=Math.floor(Math.min(a.x,b.x)/GC);gx<=Math.floor(Math.max(a.x,b.x)/GC);gx++)
          for(let gz=Math.floor(Math.min(a.z,b.z)/GC);gz<=Math.floor(Math.max(a.z,b.z)/GC);gz++)
            for(const q of segs.get(gx*100003+gz)??[]){
              if(seen.has(q))continue;seen.add(q);
              const ex=q.b.x-q.a.x,ez=q.b.z-q.a.z,cross=dx*ez-dz*ex,len=Math.hypot(dx,dz)*Math.hypot(ex,ez);
              if(!len)continue;
              if(Math.abs(cross)/len<.28){   /* 2026-11-20 nw-lower-highways */ // 나란히 겹치는 길 : 가운데 점에서 옆 거리가 두 폭 안이면 교차처럼 다룬다
                const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,ll=ex*ex+ez*ez||1,v=Math.max(0,Math.min(1,((mx-q.a.x)*ex+(mz-q.a.z)*ez)/ll));
                if(Math.hypot(mx-q.a.x-ex*v,mz-q.a.z-ez*v)<(road.width+q.r.width)/2-1&&v>0&&v<1&&a.s>150&&b.s<P.at(-1).s-150){const yH=(a.y+b.y)/2,yL=between(q.a.y,q.b.y,v);hits.push({k:i,s:(a.s+b.s)/2,yH,yL,dy:yH-yL});}
                continue;
              }
              const ox=q.a.x-a.x,oz=q.a.z-a.z,u=(ox*ez-oz*ex)/cross,v=(ox*dz-oz*dx)/cross;
              if(u<0||u>1||v<0||v>1)continue;
              const cx=a.x+dx*u,cz=a.z+dz*u,ends=[q.r.points[0],q.r.points.at(-1)];
              if(ends.some(e=>Math.hypot(e.x-cx,e.z-cz)<18))continue;          // 갈래 길 끝(T 자) 은 갈림점
              const yH=between(a.y,b.y,u),yL=between(q.a.y,q.b.y,v),k=u<.5?i-1:i;
              hits.push({k,s:between(a.s,b.s,u),yH,yL,dy:yH-yL,sin:Math.abs(cross)/len});
            }
      }
      // 가까운(80 m 안) 교차는 한 묶음으로 정한다 : 모두 3 m 안이고 상대 길 높이가 비슷하면 평면 교차,
      // 아니면 묶음 전체를 7.5 m 위(또는 아래)로 지나간다 (도로 폭 끝에서도 5.5 m 넘게 비게).
      hits.sort((p,q)=>p.s-q.s);
      for(let g=0;g<hits.length;){
        let h=g;while(h+1<hits.length&&hits[h+1].s-hits[h].s<80)h++;
        const grp=hits.slice(g,h+1);g=h+1;
        if(grp.every(c=>Math.abs(c.dy)<=1.05||Math.abs(c.dy)>=7)){for(const c of grp)if(Math.abs(c.dy)<=1.05&&target[c.k]===null)target[c.k]=P[c.k].y;continue;}
        const ys=grp.map(c=>c.yL),flat=Math.max(...ys)-Math.min(...ys)<=1.5&&grp.every(c=>Math.abs(c.dy)<=3);
        const up=grp.reduce((t,c)=>t+c.dy,0)>=0;
        for(const c of grp){
          const want=flat?(Math.max(...ys)+Math.min(...ys))/2:up?Math.max(...ys)+7.5:Math.min(...ys)-7.5;
          target[c.k]=P[c.k].y+(want-c.yH);fixes.push(c.k);fix=true;   /* 2026-11-20 nw-lower-highways */
          if(!flat&&!(c.sin>.6))for(const kk of [c.k-2,c.k-1,c.k+1,c.k+2])if(kk>=0&&kk<P.length&&target[kk]===null)target[kk]=P[kk].y+(want-c.yH);   // 위아래로 지날 땐 비스듬히 겹치는 앞뒤도 같이
        }
      }
      if(!fix)continue;
      // 높이 '바뀐 양'으로 맞춘다 (3번 되풀이) : 교차점에서 정한 만큼, 그 둘레는 3.5% 경사로 줄어들어 멀리선 0 (길 나머지는 그대로).
      const G=.035,old=P.map(p=>p.y),ts=[];
      for(let k=0;k<P.length;k++)if(target[k]!==null)ts.push({s:P[k].s,d:target[k]-old[k]});
      for(let i=0;i<P.length;i++){
        let lo=-Infinity,hi=Infinity;
        for(const t of ts){const ds=Math.abs(P[i].s-t.s);lo=Math.max(lo,t.d-G*ds);hi=Math.min(hi,t.d+G*ds);}
        P[i].y=old[i]+(lo<=hi?Math.min(Math.max(0,lo),hi):(lo+hi)/2);
      }
    }
  }
  // 갈림점 맞추기 (두 번 돌려 갈래의 갈래까지 따라오게)
  for(let pass=0;pass<2;pass++)for(const {road,end,other,j} of touches){
    const P=road.points,e=P[end],delta=other.points[j].y-e.y;
    if(Math.abs(delta)<.01)continue;
    const len=Math.max(60,Math.abs(delta)/.025),from=e.s;
    for(const q of P){const t=Math.abs(q.s-from)/len;if(t>=1)continue;q.y+=delta*(1-t*t*(3-2*t));}
  }
}

// 2026-11-19c : 산길 '서밋 패스' — 능선 도로 끝(산 앞 고가에서 허공으로 끊기던 곳)을 바로 앞 산에 터널로 넣고,
// 계곡은 높은 다리로 건너, 서쪽 산은 두 번째 터널로 지나 태평양 도로 끝(숲속에서 끊기던 곳)에 닿게 한다.
// 높이는 두 끝을 곧게 잇는 내리막(약 6.5%). 땅보다 11m 넘게 낮은 구간(좌우 폭까지)은 터널로 표시한다
// (p.tunnel). 게임은 터널 구간 위 땅을 깎지 않고, 입구에 갱문을 세우고 안에 터널 벽을 만든다.
const SUMMIT_COVER=11;
function summitRoad(ridge,pacific){
  const a=ridge.points.at(-1),b=pacific.points.at(-1),pa=ridge.points.at(-7),pb=pacific.points.at(-7);
  const unit=(x,z)=>{const l=Math.hypot(x,z)||1;return [x/l,z/l];};
  const ua=unit(a.x-pa.x,a.z-pa.z),ub=unit(b.x-pb.x,b.z-pb.z);
  const way=[[a.x,a.z],[a.x+ua[0]*350,a.z+ua[1]*350],[-30650,-19250],[-31300,-19150],[-32800,-18750],
    [-34300,-18650],[-35900,-18650],[b.x+ub[0]*450,b.z+ub[1]*450],[b.x,b.z]];
  const road=route('summit',way,.07,11,{origin:a.y,destination:b.y,span:(_raw,t)=>between(a.y,b.y,t)});
  markTunnels(road);
  a.stop=true;b.stop=true;road.points[0].stop=true;road.points.at(-1).stop=true;
  return road;
}
function markTunnels(road){
  const P=road.points,n=P.length,deep=new Array(n).fill(false),side=road.width/2+10;
  for(let i=0;i<n;i++){
    const p=P[i],q=P[Math.min(n-1,i+1)],o=P[Math.max(0,i-1)],dx=q.x-o.x,dz=q.z-o.z,l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
    let cover=Infinity;
    for(const u of [-side,0,side]){const t=terrain(p.x+nx*u,p.z+nz*u);cover=Math.min(cover,(t.water??t.height)-p.y);}
    p.cover=cover;deep[i]=cover>=SUMMIT_COVER;
  }
  const runs=[];
  for(let i=0;i<n;i++){
    if(!deep[i])continue;
    let j=i;while(j+1<n&&deep[j+1])j++;
    const last=runs.at(-1);
    if(last&&P[i].s-P[last[1]].s<=40)last[1]=j;else runs.push([i,j]);
    i=j;
  }
  road.tunnels=[];
  for(const [i,j] of runs){
    // 태평양 도로 끝 쪽(마지막 1.1km)은 태평양 도로처럼 깎은 길로 둔다 (끝 바로 앞 갱문은 150m 절벽이 된다)
    if(P[j].s-P[i].s<100||P[i].s>road.length-1100)continue;
    for(let k=i;k<=j;k++)P[k].tunnel=true;
    P[Math.max(0,i-1)].portal=true;P[Math.min(n-1,j+1)].portal=true;
    road.tunnels.push([P[i].s,P[j].s]);
  }
  const portals=P.filter(p=>p.portal);
  for(const p of P)if(!p.tunnel&&portals.length)p.portalGap=Math.min(...portals.map(q=>Math.abs(q.s-p.s)));
}

const gridSize=256;
// 2026-11-19 : 잘게 나눠 짓기(제너레이터). createRoads 는 예전처럼 한 번에 (서버 northwest-layout.mjs 도 같은 결과).
export function createRoads(start){const it=createRoadsSteps(start);for(;;){const r=it.next();if(r.done)return r.value;}}
export function* createRoadsSteps(start){
  const main=route('western',trunk.map(expand),.053,15,{pins:[
    [-11280,-5560,14],[-19470,-4270,151],[-21700,-2820,52],
  ]});
  function branch(id,list,parent,junction,grade,width,options={}){
    const p=closest(parent.points,expand(junction));
    return route(id,[[p.x,p.z],...list.map(expand)],grade,width,{origin:p.y,...options});
  }
  yield;
  const canyonStart=closest(main.points,expand([-17900,-5800]));
  const end=expand(canyonCrossing.at(-1));
  const endY=Math.max(55,terrain(...end).height)+.2;
  yield;
  const canyon=branch('canyon',canyonCrossing,main,[-17900,-5800],.052,12,{
    destination:Math.max(endY,canyonStart.y-175),
    span:(_raw,t)=>between(canyonStart.y,Math.max(endY,canyonStart.y-175),t),
  });
  yield;
  const ridge=branch('ridge',ridgeDrive,main,[-15100,-6080],.075,10);
  yield;
  const east=branch('east',eastern,main,[-11350,-5560],.051,13,{pins:[[-10450,-10150,140]]});
  yield;
  const coast=branch('coast',northCoast,east,[-5790,-10170],.047,11,{destination:24});
  {const e=coast.points.at(-1);[e.x,e.z]=hudsonEnd;}   // 허드슨 다리 앞에서 끝난다
  yield;
  const pacificRoad=branch('pacific',pacific,main,[-21100,-3600],.058,13,{pins:[[-22100,-7750,200]]});
  yield;
  const northStart=closest(ridge.points,expand([-18650,-10400]));
  const northEnd=closest(east.points,expand([-10500,-10150]));
  yield;
  const north=route('north',[[northStart.x,northStart.z],...northern.map(expand),[northEnd.x,northEnd.z]],.064,13,{origin:northStart.y,destination:northEnd.y});
  const junction=closest(north.points,[-25285,-19731]);
  const index=north.points.indexOf(junction),before=north.points[index-3],after=north.points[index+3];
  const angle=Math.atan2(after.z-before.z,after.x-before.x),c=Math.cos(angle),s=Math.sin(angle);
  const place=(u,v,rise)=>({x:junction.x+u*c-v*s,z:junction.z+u*s+v*c,y:junction.y+rise,angle});
  const parking={...place(0,48,2.5),w:56,d:33};
  const overlook={...place(0,91,3.5),w:64,d:24};
  const mountain={...place(0,166,9),angle:angle+Math.PI};
  const driveway=[junction,place(7,15,.35),place(4,31,1.7),parking];
  yield;
  const approach=route('rushmore-access',driveway.map(p=>[p.x,p.z]),.085,7,{
    origin:junction.y,destination:parking.y,
    span:(_raw,t)=>between(junction.y,parking.y,t),
  });
  const rushmore={parking,overlook,mountain,junction,approach};
  const join=main.points[0];
  yield;
  const bridge=route('bridge',[[start.x,start.z],[join.x,join.z]],.055,32,{   // 2026-11-28 : 마이애미 ↔ 미국 대륙 연결교 왕복 8차선 (예전 16m · 4차선)
    origin:start.y,destination:join.y,
    span:(_raw,t)=>between(start.y,join.y,t)+28*Math.sin(Math.PI*t)**2,
  });
  yield;
  yield;
  const summit=summitRoad(ridge,pacificRoad);
  bayReroute(pacificRoad,terrain,[summit]);   // 2027-01-01 : 베이크레스트 서쪽 길 → 붉은 다리 → 북쪽 산길
  const list=[bridge,main,canyon,ridge,east,coast,pacificRoad,north,approach,summit];
  const districts=[];
  const grids=[
    ['Westport',main,[-21700,-2820], [220,-510], .21, 135, 2],
    ['Baycrest',pacificRoad,[-22100,-7750], [540,0], -.24, 124, 2],
    ['Solara',main,[-19470,-4270], [130,760], 0, 160, 3],
    ['Delta Haven',main,[-11280,-5560], [645,-490], .28, 110, 2],
    ['Lakefront',east,[-10450,-10150], [25,-460], .03, 128, 3],
    ['Iron Junction',east,[-7500,-10700], [-580,-160], .27, 105, 2],
    ['Union Capital',east,[-5570,-9600], [-1410,-60], .10, 130, 2],
  ];
  for(const [name,parent,ref,offset,angle,step,radius] of grids){
    yield;
    const city=buildCityRoads(list,name,parent,ref,offset,angle,step,radius);ironMode(true);
    if(city)districts.push(city);
  }
  yield;districts.push(buildHarborline(list,coast,route));   // 하버라인은 자기 틀로 (harborline-terrain.mjs)
  yield;
  const touches=yield* settleHighways(list,districts.filter(d=>!d.bay));
  yield;
  const observatorySite={x:-34610,y:109,z:-4770,angle:.16,w:112,d:86};
  const westportRoads=list.filter(road=>road.district==='Westport');
  const observatoryJunction=closest(westportRoads.flatMap(road=>road.points),[-34662,-4183]);
  const observatoryEntry=observatorySite.y-.06;
  const observatoryApproach=route('observatory-access',[
    [observatoryJunction.x,observatoryJunction.z],[-34666,-4250],[-34631,-4350],
    [-34559,-4440],[-34541,-4540],[-34562,-4620],[-34600,-4690],[-34614,-4740],
  ],.075,8,{
    origin:observatoryJunction.y,destination:observatoryEntry,
    span:(_raw,t)=>between(observatoryJunction.y,observatoryEntry,t),
  });
  observatoryApproach.access=true;
  list.push(observatoryApproach);
  const observatory={site:observatorySite,approach:observatoryApproach,junction:observatoryJunction};
  yield;
  // 2027-01-01 : 붉은 다리는 국도(pacific)가 그대로 건넌다. s 는 다리 남쪽 끝부터
  const gateRoad={...pacificRoad,points:pacificRoad.points.filter(p=>p.s>=pacificRoad.bay.deckFrom-1&&p.s<=pacificRoad.bay.deckTo+1).map(p=>({...p,s:p.s-pacificRoad.bay.deckFrom}))};
  const [vx,vz]=gatePoint(goldenGate.end+70,-54);
  const gate={...goldenGate,road:gateRoad,
    vista:{x:vx,z:vz,y:goldenGate.deck+5.6,angle:Math.atan2(goldenGate.dir[1],goldenGate.dir[0]),w:92,d:44}};
  yield;
  const riverApproaches=new Map();
  for(const road of list){
    yield;
    const key=road.district??road.id;
    for(const p of road.points){
      const water=terrain(p.x,p.z);
      if(water.water===undefined||water.zone==='sea'||p.y>=water.water+3.5)continue;
      if(!riverApproaches.has(key))riverApproaches.set(key,[]);
      riverApproaches.get(key).push({x:p.x,z:p.z,y:water.water+3.5});
    }
  }
  // A shared elevation profile keeps streets at the same height where they meet
  // on the bridge approaches. Existing dry routes and elevated decks stay higher.
  function clearRiver(road){
    const approaches=riverApproaches.get(road.district??road.id);
    if(!approaches)return;
    for(const p of road.points)for(const a of approaches)
      p.y=Math.max(p.y,a.y-Math.hypot(p.x-a.x,p.z-a.z)*.04);
  }
  for(const road of list){clearRiver(road);yield;}
  yield* fixCrossings(list,touches);
  // Preserve the through route and three distributed city streets on each bank.
  // Cut the actual centerlines before spatial indexing, navigation and paving.
  const crossings={};
  for(const [name,avenues] of Object.entries({'Iron Junction':[-418,-78,386],'Union Capital':[-1126,-489,269]})){
    const city=districts.find(c=>c.name===name),cos=Math.cos(city.angle),sin=Math.sin(city.angle);
    const candidates=[];
    for(const road of list){
      if(road.district!==name||road.access)continue;
      const wet=road.points.map(p=>terrain(p.x,p.z).zone==='river');
      const channel=road.points.filter((_,i)=>wet[i]);
      if(!channel.length)continue;
      const p=channel[channel.length>>1];
      candidates.push({road,wet,u:(p.x-city.x)*cos+(p.z-city.z)*sin,v:-(p.x-city.x)*sin+(p.z-city.z)*cos,iron:!!terrain(p.x,p.z).iron});
    }
    const old=candidates.filter(e=>!e.iron),keep=new Set(avenues.map(x=>old.reduce((a,b)=>Math.abs(a.u-x)<Math.abs(b.u-x)?a:b)));
    if(name==='Iron Junction')for(const [u,v] of ironBridges){const fresh=candidates.filter(e=>e.iron);if(!fresh.length)break;const b=fresh.reduce((a,b)=>Math.hypot(a.u-u,a.v-v)<Math.hypot(b.u-u,b.v-v)?a:b);if(Math.hypot(b.u-u,b.v-v)<70)keep.add(b);}   // 새 강 다리
    crossings[name]=[...keep].map(e=>Math.round(e.u));
    for(const item of candidates){
      if(keep.has(item))continue;
      const {road,wet}=item,pieces=[];let points=[],length=0;
      const flush=()=>{
        if(length>18)pieces.push({...road,points,length,bankStart:points[0].x!==road.points[0].x||points[0].z!==road.points[0].z,bankEnd:points.at(-1).x!==road.points.at(-1).x||points.at(-1).z!==road.points.at(-1).z});
        points=[];length=0;
      };
      road.points.forEach((p,i)=>{
        if(wet[i]||wet[i-1]||wet[i+1]||wet[i-2]||wet[i+2])return flush();
        const prev=points.at(-1),d=prev?Math.hypot(p.x-prev.x,p.z-prev.z):0;
        length+=d;points.push({...p,s:length,d});
      });
      flush();
      for(const roads of [list,city.outskirts]){
        const k=roads.indexOf(road);if(k!==-1)roads.splice(k,1,...pieces);
      }
    }
  }
  const grid=new Map();
  function indexRoad(road){
    const p=road.points;
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],pad=420;
      const q={a,b,road,dx:b.x-a.x,dz:b.z-a.z};
      for(let x=Math.floor((Math.min(a.x,b.x)-pad)/gridSize);x<=Math.floor((Math.max(a.x,b.x)+pad)/gridSize);x++)
        for(let z=Math.floor((Math.min(a.z,b.z)-pad)/gridSize);z<=Math.floor((Math.max(a.z,b.z)+pad)/gridSize);z++){
          const key=x*100003+z;
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push(q);
        }
    }
  }
  for(const road of list){indexRoad(road);yield;}
  // Two undivided, public surface routes. Keep the original trunk profiles fixed.
  const tie=(road,x,z)=>closest(road.points,[x,z]);
  const cityTie=(name,x,z)=>closest(list.filter(r=>r.district===name&&!r.access).flatMap(r=>r.points),[x,z]);
  const drives=[
    ['pine-pass',tie(pacificRoad,-35760,-6270),tie(coast,...hudsonEnd),.086,[
      [-34800,-6540],[-34000,-6310],[-33450,-6720],[-33520,-7420],[-32850,-7920],[-32200,-8750],
      [-31700,-9210],[-32600,-9900],[-32200,-10600],[-31200,-10300],[-30600,-10900],[-31300,-11600],[-30900,-12150],
      [-30150,-11750],[-29500,-12300],[-29800,-13300],[-29200,-13900],[-28000,-13100],[-27300,-12950],[-26600,-12600],
      [-26150,-14100],[-25600,-13400],[-25100,-13000],[-24600,-13700],[-24800,-14650],[-24100,-15690],[-23100,-15580],[-22800,-14400],
      [-22250,-13900],[-22650,-12800],[-21800,-12400],[-21400,-13500],[-20800,-14100],[-19600,-14450],
      [-18700,-13850],[-17600,-14000],[-16600,-14650],[-15700,-14550],[-14900,-14000],
      [-13800,-14100],[-12500,-14250],[-11150,-14650],[-10400,-15420],[-10500,-16500],
      [-10150,-17500],[-10800,-18700],[-10900,-19850],[-10200,-20470],[-8200,-20700],[-6850,-20600],
      [-6020,-20600],[-5070,-20420],[-4540,-19970],[-3560,-19660],[-2860,-19130]
    ]],
    ['river-vale',cityTie('Westport',-33684,-2115),tie(coast,-3070,-16950),.048,[
      [-32700,-1830],[-30700,-1950],[-29300,-2180],[-28200,-2770],[-27050,-3290],[-26250,-4280],[-25400,-5450],
      [-23200,-6350],[-21400,-6920],[-19700,-6750],[-17500,-6740],[-16600,-7400],
      [-16480,-8840],[-16070,-9850],[-15630,-10560],[-15445,-11200],[-15750,-11800],[-16050,-12280],[-15980,-12570],[-15630,-12640],[-15170,-12150],[-14870,-11300],[-14350,-10670],[-12300,-10150],
      [-10300,-10600],[-8930,-10930],[-7840,-11400],[-6580,-11570],[-5360,-12220],[-4700,-13300],
      [-4510,-13980],[-3740,-14150],[-3020,-14360],[-2640,-14970],[-2740,-15840],[-2890,-16510]
    ]]
  ];
  // Fit bends to the slope, then round the control polygon and sample at road resolution.
  function contourPath(path){
    const knots=[path[0]];
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i],D=Math.hypot(u-x,v-z);
      const n=x<-15700&&i>1?Math.max(1,Math.round(D/440)):1;
      for(let j=1;j<n;j++){
        const t=j/n,X=x+(u-x)*t,Z=z+(v-z)*t,ux=(z-v)/D,uz=(u-x)/D;
        const delta=terrain(X+ux*90,Z+uz*90).height-terrain(X-ux*90,Z-uz*90).height;
        const offset=Math.sin(i*4.7+j*2.65)*118+Math.cos(i*1.55+j)*54-Math.max(-62,Math.min(62,delta*.54));
        knots.push([X+ux*offset,Z+uz*offset]);
      }
      knots.push([u,v]);
    }
    let curve=knots;
    for(let it=0;it<4;it++){
      const next=[curve[0]];
      for(let i=1;i<curve.length;i++){
        const a=curve[i-1],b=curve[i];
        for(const t of [.25,.75])next.push([between(a[0],b[0],t),between(a[1],b[1],t)]);
      }
      next.push(curve.at(-1));curve=next;
    }
    const out=[curve[0]];
    for(let i=1;i<curve.length;i++){
      const a=curve[i-1],b=curve[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12);
      for(let j=1;j<=n;j++)out.push([between(a[0],b[0],j/n),between(a[1],b[1],j/n)]);
    }
    return out;
  }
  for(const [id,from,to,grade,via] of drives){
    const path=[[from.x,from.z],...via,[to.x,to.z]];
    const r=route(id,id==='pine-pass'?contourPath(path):path,grade,17,{origin:from.y,destination:to.y});
    r.national=true;
    const P=r.points,low=P.map((p,i)=>{
      const w=terrain(p.x,p.z);
      return i===0||i===P.length-1?p.y:w.water===undefined?-Infinity:w.water+5;
    }),high=low.map((_,i)=>i===0||i===P.length-1?P[i].y:Infinity);
    function constrain(){
      for(const inc of [1,-1])for(let i=inc>0?1:P.length-2;i>=0&&i<P.length;i+=inc){
        const dy=grade*P[Math.max(i,i-inc)].d;
        low[i]=Math.max(low[i],low[i-inc]-dy);
        high[i]=Math.min(high[i],high[i-inc]+dy);
      }
    }
    constrain();
    // Respect existing pavements, retaining grade separation on overpasses.
    const ties=[];
    for(let i=1;i<P.length;i++){
      const a=P[i-1],b=P[i],dx=b.x-a.x,dz=b.z-a.z;
      const bucket=grid.get(Math.floor(a.x/gridSize)*100003+Math.floor(a.z/gridSize))??[];
      for(const q of bucket){
        const det=dx*q.dz-dz*q.dx;
        if(Math.abs(det)<.001)continue;
        const x=q.a.x-a.x,z=q.a.z-a.z,u=(x*q.dz-z*q.dx)/det,v=(x*dz-z*dx)/det;
        if(u<0||u>1||v<0||v>1)continue;
        const y=between(q.a.y,q.b.y,v),goal=between(a.y,b.y,u);
        if(Math.abs(goal-y)>120)continue;
        ties.push({i,u,y,delta:Math.abs(goal-y)});
      }
    }
    for(const {i,y} of ties.sort((a,b)=>a.delta-b.delta)){
      if(i<3||i>P.length-4||low[i]>y||high[i]<y||low[i-1]>y||high[i-1]<y)continue;
      low[i]=high[i]=low[i-1]=high[i-1]=y;constrain();
    }
    for(let i=0;i<P.length;i++)P[i].y=Math.max(low[i],Math.min(high[i],P[i].y));
    // Shorten dry viaducts by following the ground wherever the ruling grade permits.
    for(let i=1;i<P.length-1;i++){
      const p=P[i],g=terrain(p.x,p.z);
      if(g.water===undefined)p.y=Math.max(low[i],Math.min(p.y,g.height+32));
    }
    for(const inc of [1,-1])for(let i=inc>0?1:P.length-2;i>=0&&i<P.length;i+=inc){
      P[i].y=Math.min(P[i].y,P[i-inc].y+grade*P[Math.max(i,i-inc)].d);
    }
    for(let pass=0;pass<24;pass++){
      const Y=P.map(p=>p.y);
      for(let i=1;i<P.length-1;i++){
        const p=P[i],d=p.d,e=P[i+1].d;
        p.y=Math.max(low[i],Math.min(high[i],(Y[i]+(Y[i-1]*e+Y[i+1]*d)/(d+e))*.5));
      }
    }
    list.push(r);indexRoad(r);yield;
  }

  function addBlockStreet(city,points,purpose){
    const height=city.height,hw=city.plan?.compton?.heightWorld??city.heightWorld,H=(x,z)=>hw?.(x,z)??height;
    const slope=!!hw&&points.some(q=>hw(q[0]??q.x,q[1]??q.z)!==undefined);   // 2026-12-10c 컴튼 안 : 땅 높이를 따라
    const first=points[0],last=points.at(-1);
    const profile=slope?{origin:H(first[0]??first.x,first[1]??first.z),destination:H(last[0]??last.x,last[1]??last.z),span:(raw,t,p)=>H(p.x,p.z)}
      :{origin:height,destination:height,span:()=>height};
    const street=route('local',points,slope?.2:.04,6.5,profile);
    if(slope)street.compton=true;
    street.district=city.name;
    street.blockStreet=true;
    street.purpose=purpose;
    clearRiver(street);
    list.push(street);indexRoad(street);
  }
  function finishCityStreets(){for(const _ of finishCityStreetsSteps());}
  const bankParks=[];
  function* finishCityStreetsSteps(){
    // Convert the last block of every retired crossing before paving and routing.
    // The planning pass has reserved these strips, so no lots consume the park.
    for(let pass=0;pass<4;pass++){
    const parks=[],removed=new Set();
    for(const road of list){
      if(!road.bankStart&&!road.bankEnd)continue;
      const P=road.points,hits=[];
      for(let i=1;i<P.length;i++){
        const a=P[i-1],b=P[i],dx=b.x-a.x,dz=b.z-a.z;
        for(const q of grid.get(Math.floor(a.x/gridSize)*100003+Math.floor(a.z/gridSize))??[]){
          if(q.road===road||removed.has(q.road))continue;
          const det=dx*q.dz-dz*q.dx;
          if(Math.abs(det)<.28*b.d*q.b.d)continue;
          const x=q.a.x-a.x,z=q.a.z-a.z,u=(x*q.dz-z*q.dx)/det,v=(x*dz-z*dx)/det;
          if(u<-.0001||u>1.0001||v<-.0001||v>1.0001||Math.abs(between(a.y,b.y,u)-between(q.a.y,q.b.y,v))>1.05)continue;
          const t=Math.min(1,Math.max(0,u));
          hits.push({x:a.x+t*dx,z:a.z+t*dz,y:between(a.y,b.y,t),s:between(a.s,b.s,t),margin:q.road.width/2+2.4});
        }
      }
      const start=road.bankStart?hits[0]:P[0],end=road.bankEnd?hits.at(-1):P.at(-1);
      function park(a,b,margin){
        if(!a||!b||pass&&Math.hypot(a.x-b.x,a.z-b.z)<.05)return;
        parks.push({a,b,margin,city:road.district});
      }
      if(!start||!end||end.s-start.s<1){
        removed.add(road);park(P[0],P.at(-1),1);continue;
      }
      if(road.bankStart)park(start,P[0],start.margin);
      if(road.bankEnd)park(end,P.at(-1),end.margin);
      const pts=[start,...P.filter(p=>p.s>start.s+.01&&p.s<end.s-.01),end];
      road.length=end.s-start.s;
      road.points=pts.map((p,i)=>({...p,d:i?p.s-pts[i-1].s:0,s:p.s-start.s}));
    }
    for(const roads of [list,...districts.map(c=>c.outskirts).filter(Boolean)])
      for(let i=roads.length-1;i>=0;i--)if(removed.has(roads[i]))roads.splice(i,1);
    if(pass&&!parks.length)break;
    for(const [key,bucket] of grid){
      const kept=bucket.filter(q=>!q.road.bankStart&&!q.road.bankEnd);
      if(kept.length!==bucket.length)grid.set(key,kept);
    }
    for(const r of list)if(r.bankStart||r.bankEnd)indexRoad(r);
    bankParks.push(...parks);
    if(!parks.length)break;
    }


    for(const road of list){
      yield;
      const junctions=[];
      for(let i=1;i<road.points.length;i++){
        const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dz=b.z-a.z;
        const bucket=grid.get(Math.floor(a.x/gridSize)*100003+Math.floor(a.z/gridSize))??[];
        for(const q of bucket){
          if(q.road===road)continue;
          if(Math.max(a.x,b.x)<Math.min(q.a.x,q.b.x)-.05||Math.min(a.x,b.x)>Math.max(q.a.x,q.b.x)+.05||
             Math.max(a.z,b.z)<Math.min(q.a.z,q.b.z)-.05||Math.min(a.z,b.z)>Math.max(q.a.z,q.b.z)+.05)continue;
          const cross=dx*q.dz-dz*q.dx,sine=Math.abs(cross)/(b.d*q.b.d);
          if(!(sine>.28))continue;
          const x=q.a.x-a.x,z=q.a.z-a.z;
          const u=(x*q.dz-z*q.dx)/cross,v=(x*dz-z*dx)/cross;
          if(u<-.004||u>1.004||v<-.004||v>1.004||
             Math.abs(between(a.y,b.y,u)-between(q.a.y,q.b.y,v))>1.05)continue;
          const s=between(a.s,b.s,Math.max(0,Math.min(1,u)));
          const half=q.road.width/2/sine+.7;
          junctions.push([Math.max(0,s-half),Math.min(road.length,s+half)]);
        }
      }
      const merged=[];
      for(const interval of junctions.sort((a,b)=>a[0]-b[0])){
        const last=merged.at(-1);
        if(last&&interval[0]<=last[1]+.5)last[1]=Math.max(last[1],interval[1]);
        else merged.push(interval);
      }
      road.junctions=merged;
      if(!road.district)continue;
      road.streetRuns=[];
      let start=0;
      for(const [lo,hi] of merged){
        if(lo-start>2)road.streetRuns.push({start,end:lo,crossStart:start>0,crossEnd:true});
        start=hi;
      }
      if(road.length-start>2)road.streetRuns.push({start,end:road.length,crossStart:start>0,crossEnd:false});
    }
  }
  function nearest(x,z,radius=140,paved=false,heightLimit=null,extraWidth=0,fromY=null){
    const bucket=grid.get(Math.floor(x/gridSize)*100003+Math.floor(z/gridSize));
    if(!bucket)return null;
    let best=radius*radius,result=null,onCurrentDeck=false;
    for(const {a,b,dx,dz,road} of bucket){
      const projection=((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz);
      if(projection < -1e-7 || projection > 1+1e-7)continue;
      const t=Math.min(1,Math.max(0,projection));
      const distance=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
      if(paved&&distance>(road.width*.5+.08+extraWidth)**2)continue;
      const y=between(a.y,b.y,t);
      if(heightLimit!==null){
        if(distance>radius*radius||y>heightLimit)continue;
        const current=fromY!==null&&Math.abs(y-fromY)<=.35;
        if(result&&(onCurrentDeck&&!current||onCurrentDeck===current&&
          (y<result.y-.08||Math.abs(y-result.y)<=.08&&distance>best)))continue;
        onCurrentDeck=current;
      }else if(distance>best)continue;
      best=distance;
      result={road,y,distance:Math.sqrt(distance),s:between(a.s,b.s,t)};
    }
    return result;
  }
  function segmentsNear(x,z,radius){
    const nearby=new Set(),radiusSq=radius*radius;
    for(let i=Math.floor((x-radius)/gridSize);i<=Math.floor((x+radius)/gridSize);i++)
      for(let j=Math.floor((z-radius)/gridSize);j<=Math.floor((z+radius)/gridSize);j++)
        for(const segment of grid.get(i*100003+j)??[]){
          if(nearby.has(segment))continue;
          const {a,dx,dz}=segment;
          const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
          if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<radiusSq)nearby.add(segment);
        }
    return [...nearby].map(({a,b,road})=>[a.x,a.z,b.x,b.z,road.width]);
  }
  return {bankParks,crossings,list,nearest,districts,segmentsNear,addBlockStreet,finishCityStreets,finishCityStreetsSteps,rushmore,observatory,gate};
}
