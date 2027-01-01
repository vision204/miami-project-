// 베이크레스트(샌프란시스코 느낌) 땅 · 바다 · 길 — 2027-01-01 Claude
//  반도 하나를 바다 높이(0 m)까지 내리고, 북쪽 해협과 동쪽 만을 판다. 언덕 열세 곳, 비탈을 그대로 오르내리는 바둑판 길.
//  좌표는 도시 좌표(u 동, v 남). 게임(layout.mjs)과 서버(물 판정)가 같은 파일을 쓴다. three.js 없이 계산만 한다.
export const BAY={x:-36260,z:-11986.5,a:-.24,name:'Baycrest'};
const C=Math.cos(BAY.a),S=Math.sin(BAY.a);
export const bayLocal=(x,z)=>[(x-BAY.x)*C+(z-BAY.z)*S,-(x-BAY.x)*S+(z-BAY.z)*C];
export const bayWorld=(u,v)=>[BAY.x+u*C-v*S,BAY.z+u*S+v*C];
const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t;
export function baySpline(P,step=12){   // 점을 지나는 부드러운 선
  const o=[];for(let i=0;i<P.length-1;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(P.length-1,i+2)],n=Math.max(1,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/step));
    for(let j=0;j<n;j++){const t=j/n;o.push([0,1].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t)));}}
  o.push(P.at(-1).slice(0,2));return o;}
// ───────── 물가 : 반도 둘레 (서쪽 바다 → 북쪽 해협 → 동쪽 만). 셋째 값 = 그 점부터의 물가 모양 (b 모래, c 절벽, q 돌벽 부두)
export const bayCoast=[
  [-1500,2150,'b'],[-1570,1700,'b'],[-1622,1200,'b'],[-1640,800,'b'],[-1648,400,'b'],[-1640,0,'b'],[-1628,-230,'c'],[-1690,-330,'c'],[-1742,-470,'c'],[-1700,-620,'c'],[-1600,-730,'c'],[-1520,-840,'b'],[-1490,-980,'b'],[-1440,-1100,'c'],
  [-1370,-1270,'c'],[-1290,-1440,'c'],[-1215,-1590,'c'],[-1128,-1640,'c'],[-1050,-1590,'c'],[-985,-1500,'b'],[-860,-1420,'b'],[-700,-1352,'b'],[-560,-1318,'q'],[-420,-1300,'q'],[-300,-1322,'q'],[-215,-1372,'q'],[-140,-1352,'q'],[-60,-1322,'q'],
  [200,-1320,'q'],[620,-1322,'q'],[776,-1254,'q'],[906,-1140,'q'],[996,-1004,'q'],[1062,-864,'q'],[1112,-710,'q'],[1149,-568,'q'],[1183,-406,'q'],[1213,-250,'q'],[1228,-83,'q'],[1223,86,'q'],[1198,248,'q'],[1183,410,'q'],[1198,572,'q'],[1233,734,'q'],
  [1238,896,'q'],[1213,1058,'q'],[1200,1150,'c'],[1245,1300,'c'],[1330,1480,'c'],[1450,1690,'c']];
const LAND=[...bayCoast.map(p=>p.slice(0,2)),[1500,3200],[-1500,3200]];   // 남쪽은 원래 땅과 이어진다
// 건너편 물가 (북쪽 곶 → 동쪽 언덕)
export const bayFar=[[-3400,-2560],[-1900,-2600],[-1560,-2700],[-1360,-2660],[-1190,-2672],[-1060,-2690],[-900,-2640],[-700,-2560],[-400,-2520],[0,-2500],[350,-2430],[620,-2330],[860,-2020],[1100,-1690],[1450,-1380],[1880,-1010],[2170,-560],[2260,0],[2230,600],[2090,1100],[1860,1480],[1640,1700],[1450,1690]];
const FAR=[...bayFar,[1500,3200],[4400,3200],[4400,-6000],[-3400,-6000]];
const inside=(P,u,v)=>{let q=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [ax,ay]=P[j],[bx,by]=P[i];if((by>v)!==(ay>v)&&u<(ax-bx)*(v-by)/(ay-by)+bx)q=!q;}return q;};
function lineDist(P,u,v,n=P.length-1){let best=1e9,k=0;for(let i=0;i<n;i++){const [ax,ay]=P[i],[bx,by]=P[i+1],dx=bx-ax,dy=by-ay,t=clamp(((u-ax)*dx+(v-ay)*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(u-ax-dx*t,v-ay-dy*t);if(d<best){best=d;k=i;}}return [best,k];}
// 감옥 섬 (만 가운데)
export const bayIsle={u:330,v:-1905,a:.18,ru:118,rv:58,top:21};
function isle(u,v){const I=bayIsle,c=Math.cos(I.a),s=Math.sin(I.a),x=(u-I.u)*c+(v-I.v)*s,y=-(u-I.u)*s+(v-I.v)*c,a=Math.atan2(y/I.rv,x/I.ru);return Math.hypot(x/I.ru,y/I.rv)-(1+.06*Math.sin(a*3+1)+.05*Math.sin(a*7));}   // 1 안쪽이 땅
// ───────── 언덕 [이름, 등성이 점들, 높이, 반지름(동,서,남,북)]
export const bayHills=[
  ['telegraph',[[744,-1062]],54,128,205,205,205],
  ['russian',[[112,-1040],[124,-1000]],55,262,340,330,320],
  ['nob',[[310,-650]],52,340,340,330,330],
  ['pacific',[[-470,-752],[-90,-752]],52,340,300,360,350],
  ['alamo',[[-300,-62]],31,250,250,240,240],
  ['dolores',[[-196,486]],13,150,110,130,130],
  ['buena',[[-553,176]],42,78,78,122,118],
  ['twin',[[-458,770],[-446,900]],108,212,300,290,280],
  ['sutro',[[-660,570]],110,250,235,270,262],
  ['davidson',[[-690,1205]],100,330,186,330,250],
  ['potrero',[[778,650]],44,280,300,300,300],
  ['bernal',[[300,1250]],58,280,280,330,215],
  ['rincon',[[1000,-20]],9,170,220,200,200],
  ['grand',[[-1215,890]],30,280,280,300,300],
  ['lands',[[-1610,-560]],46,240,200,200,220],
  ['presidio',[[-930,-800],[-960,-930]],42,300,170,200,330],
  ['baker',[[-1330,-1010],[-1290,-1150]],44,175,200,320,220],
  ['gate',[[-1128,-1640]],52,420,420,1000,500]];
function hillAt(h,u,v){const P=h[1];let best=1e9,dx=0,dy=0;if(P.length===1){dx=u-P[0][0];dy=v-P[0][1];}else for(let i=1;i<P.length;i++){const [ax,ay]=P[i-1],[bx,by]=P[i],ex=bx-ax,ey=by-ay,t=clamp(((u-ax)*ex+(v-ay)*ey)/(ex*ex+ey*ey),0,1),x=u-ax-ex*t,y=v-ay-ey*t,d=x*x+y*y;if(d<best){best=d;dx=x;dy=y;}}
  const r=Math.hypot(dx/(dx>0?h[3]:h[4]),dy/(dy>0?h[5]:h[6]));return r>=1?0:h[2]*(1-r*r*(3-2*r));}
export const bayHillAt=(name,u,v)=>hillAt(bayHills.find(h=>h[0]===name),u,v);
const wave=(u,v)=>Math.sin(u*.0121+1.9*Math.sin(v*.0073))*.5+Math.sin(v*.0157-u*.0061)*.32+Math.sin((u+v)*.031)*.18;
// 비탈 그대로의 땅 (길 다듬기 전)
export function bayHeight(u,v){
  const [d]=lineDist(bayCoast,u,v);let q=0;for(const h of bayHills){const k=hillAt(h,u,v);if(k>0)q+=k*k*k;}
  return 3.4+11*smooth(50,620,d)+Math.cbrt(q);
}
// ───────── 길 : 도시 좌표 꺾은선. w = 차도 폭, k = 종류
const HWY=-1128;
export const bayBridge={u:HWY,south:-1640,towerS:-1856,towerN:-2668,north:-2884,deck:57,width:18,top:187};   // 붉은 현수교 : 두 탑 사이 812 m, 상판 57 m, 탑 꼭대기 187 m (물 위)
export const bayEast={v:-83,from:620,rise:1300,towers:[1330,1700,2070],end:2330,deck:47,top:128,width:15};           // 회색 현수교 (동쪽 만)
const EMB=[[620,-1280],[762,-1217],[884,-1110],[968,-985],[1032,-850],[1080,-700],[1116,-560],[1150,-400],[1180,-248],[1195,-83],[1190,84],[1165,248],[1150,410],[1165,572],[1200,734],[1205,896],[1180,1058]];
const WEST=[-1474,-1388,-1302,-1215,-1041,-954,-868],RICH=[-640,-465,-290,-115,60],SUN=[300,470,640,810,980,1140];
const MID=[-610,-496,-372,-248,-124,0,124,248,372,496,620,744,868,992],NORTH=[-1280,-1194,-1108,-1022,-936,-850,-764,-678,-592,-506,-420,-334,-248];
const MISS=[-248,-158,-68,22,112,202,292,382,472,562,686,810,934,1058],SOUTH=[248,410,572,734,896,1058];
export const bayGrid={WEST:[-1560,...WEST.slice(0,4),HWY,...WEST.slice(4)],RICH,SUN,MID,NORTH,MISS,SOUTH,SOMA:[248,434,620,806,992],SOMAV:[-248,-83,82,248]};
// 지그재그 길 (러시안 힐 동쪽 비탈) : 위 (124,-1022) → 아래 (248,-1022)
export const bayMarket=[[1113,-592],[992,-506],[620,-248],[248,0],[-124,248]];   // 도심을 비스듬히 가로지르는 큰길 (폭 20 m)
export const bayCrook={u0:124,u1:248,v:-1022,turns:8,amp:9.2};
function crookedLine(){const K=bayCrook,o=[[K.u0,K.v]],a=K.u0+16,b=K.u1-15,n=K.turns*8;for(let i=0;i<=n;i++){const t=i/n,q=Math.sin(t*K.turns*Math.PI);o.push([mix(a,b,t),K.v+K.amp*Math.sign(q)*Math.pow(Math.abs(q),.72)*smooth(0,.05,t)*(1-smooth(.95,1,t))]);}o.push([K.u1,K.v]);return o;}
function cutAt(P,axis,val){for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i];if((a[axis]-val)*(b[axis]-val)<=0&&a[axis]!==b[axis]){const t=(val-a[axis])/(b[axis]-a[axis]);return mix(a[1-axis],b[1-axis],t);}}return null;}
function defineStreets(){
  const L=[],emb=baySpline(EMB,14),add=(p,w,k='st',o={})=>{L.push({p,w,k,...o});};
  const col=(u,a,b,w=11,k)=>add([[u,a],[u,b]],w,k),row=(v,a,b,w=11,k)=>add([[a,v],[b,v]],w,k),eu=v=>cutAt(emb,1,v),ev=u=>cutAt(emb,0,u);
  add(emb,22,'emb');
  // 서쪽 : 리치먼드 · 선셋
  add(baySpline([[-1560,1140],[-1566,700],[-1570,300],[-1564,60],[-1560,-115],[-1556,-290],[-1536,-400],[-1474,-465]],14),13,'beach');
  for(const u of WEST){col(u,u<-1400?-465:-640,60);col(u,300,1140);}
  for(const v of RICH)row(v,v===-640?-1388:v===-465?-1474:v===-290?-1556:v===-115?-1560:-1564,-610,v===-290||v===60?14:11);
  for(const v of SUN)row(v,v===300?-1570:v===1140?-1560:cutAt([[-1560,1140],[-1566,700],[-1570,300]],1,v),v===300?-496:-868,v===640||v===300?14:11);
  add(baySpline([[-1567,186],[-1440,150],[-1290,196],[HWY,176],[-960,150],[-800,204],[-610,180]],12),8.5,'park');
  // 북서쪽 숲
  add(baySpline([[-610,-1108],[-720,-1112],[-860,-1170],[-985,-1278],[HWY,-1392]],12),14,'park');
  add(baySpline([[-782,-640],[-800,-760],[-742,-880],[-664,-985],[-610,-1022]],12),8.5,'park');
  add(baySpline([[-1388,-640],[-1400,-770],[-1395,-900],[-1345,-1040],[-1262,-1180],[HWY,-1290]],12),8.5,'park');
  add(baySpline([[-1536,-400],[-1600,-440],[-1622,-540],[-1560,-622],[-1470,-660],[-1388,-640]],12),8.5,'park');
  col(-782,-640,60);col(-696,-640,60);
  // 가운데 · 북쪽
  for(const u of MID){
    const top=u<-124?-1194:u<=620?-1280:ev(u),wide=u===-248||u===372||u===620?15:11;
    if(u===-610){col(u,-1194,300,14);continue;}
    if(u===744){col(u,-936,-248);continue;}
    if(u===-496)col(u,top,300,wide);else col(u,top,u<=248?248:-248,wide);
  }
  row(-1280,-124,620,14,'wharf');
  for(const v of NORTH.slice(1)){
    const w=v===-1194||v===-592||v===-850?14:v===-248?17:11,end=eu(v);
    if(v===-1108||v===-1022){if(v===-1022){row(v,-610,124,w);row(v,248,620,w);}else row(v,-610,620,w);row(v,868,end,w);continue;}
    row(v,-610,end,w);}
  add(crookedLine(),6.4,'crook');
  add(baySpline([[620,-1022],[676,-1004],[742,-972],[800,-1010],[806,-1070],[762,-1112],[706,-1100],[694,-1052],[728,-1030]],9),7,'hill');
  for(const v of [-124,0,124])row(v,v===124?-496:-610,248,v===0?14:11);
  row(248,-496,eu(248),14);
  // 큰길 (비스듬히 가로지른다)
  add(bayMarket.map(p=>p.slice()),20,'market');
  add(baySpline([[-124,248],[-248,342],[-318,440],[-344,560],[-430,640],[-540,690],[-590,790],[-566,920],[-590,1040],[-700,1080],[-868,1140]],12),10,'hill');
  add(baySpline([[-430,640],[-420,720],[-356,790],[-330,890],[-392,980],[-486,950],[-520,850],[-486,760],[-420,720]],10),7,'hill');
  // 산비탈 동네 길 (수트로 · 트윈 피크스 둘레)
  add(baySpline([[-868,470],[-800,452],[-742,410],[-676,372],[-600,362],[-520,372],[-440,400],[-380,440],[-330,496]],11),8,'hill');
  add(baySpline([[-868,810],[-806,790],[-752,742],[-700,756],[-650,748],[-592,776]],11),8,'hill');
  add(baySpline([[-868,980],[-800,1000],[-744,968],[-690,962],[-640,1004],[-600,1036]],11),8,'hill');
  add(baySpline([[-248,734],[-286,716],[-306,664],[-322,612],[-340,566]],9),8,'hill');
  // 소마
  for(const u of [434,620,806,992])col(u,-248,248,u===620?15:12);
  row(-83,248,620,12);row(82,248,eu(82),12);
  // 미션 · 포트레로
  for(const u of MISS){if(u===-158){col(u,248,410);col(u,572,1058);continue;}col(u,248,1058,u===112||u===562?15:u===-248?14:11);}
  for(const v of SOUTH.slice(1))row(v,-248,eu(v),v===572?14:11);
  // 버널 언덕 · 남쪽으로 나가는 길
  add(baySpline([[202,1058],[214,1130],[290,1160],[372,1200],[384,1290],[300,1340],[216,1290],[226,1210],[290,1160]],10),7,'hill');
  add(baySpline([[112,1058],[84,1170],[-10,1280],[-180,1350],[-380,1372],[-561,1351],[-573,1510],[-550,1651],[-528,1800]],12),12,'out');
  add(baySpline([[810,1058],[800,1150],[700,1230],[560,1290],[470,1390],[300,1430],[120,1380],[-10,1280]],12),10,'out');
  return L;
}
// 국도 : 남쪽에서 들어와 도시 서쪽 길(u=-1128)을 곧게 지나 붉은 다리를 건넌다
export const bayHighwaySouth=[[-745,2320],[-800,2120],[-905,1880],[-1030,1640],[-1110,1430],[HWY,1240]];
export const bayHighwayNorth=[[HWY,-2884],[-1118,-3000],[-1070,-3180],[-965,-3420],[-935,-3700],[-985,-4000],[-985,-4340],[-930,-4660],[-800,-4850],[-650,-4850],[-560,-4700],[-590,-4480],[-560,-4260],[-575,-4010],[-500,-3790],[-350,-3650],[-205,-3690],[-95,-3840],[20,-4030],[111,-4224]];
let NET=null,building=false;
const CELL=48,ckey=(i,j)=>i*100003+j;
export function bayNet(){
  if(NET||building)return NET;building=true;
  const hwy=[...baySpline(bayHighwaySouth,12),[HWY,bayBridge.south]],list=[...defineStreets(),{p:hwy,w:18,k:'hwy'}];
  // 1) 서로 만나는 곳 찾기
  const segs=[],grid=new Map();
  list.forEach((r,ri)=>{r.id=ri;r.s=[0];for(let i=1;i<r.p.length;i++)r.s.push(r.s[i-1]+Math.hypot(r.p[i][0]-r.p[i-1][0],r.p[i][1]-r.p[i-1][1]));r.len=r.s.at(-1);r.nodes=[];
    for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],q={ri,i,a,b};segs.push(q);for(let x=Math.floor((Math.min(a[0],b[0])-1)/CELL);x<=Math.floor((Math.max(a[0],b[0])+1)/CELL);x++)for(let y=Math.floor((Math.min(a[1],b[1])-1)/CELL);y<=Math.floor((Math.max(a[1],b[1])+1)/CELL);y++){const k=ckey(x,y);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(q);}}});
  for(const cell of grid.values())for(let m=0;m<cell.length;m++)for(let n=m+1;n<cell.length;n++){const A=cell[m],B=cell[n];if(A.ri===B.ri)continue;
    const dx=A.b[0]-A.a[0],dy=A.b[1]-A.a[1],ex=B.b[0]-B.a[0],ey=B.b[1]-B.a[1],det=dx*ey-dy*ex,la=Math.hypot(dx,dy),lb=Math.hypot(ex,ey);if(Math.abs(det)<.08*la*lb)continue;
    const x=B.a[0]-A.a[0],y=B.a[1]-A.a[1],t=(x*ey-y*ex)/det,s=(x*dy-y*dx)/det;if(t<-.6/la||t>1+.6/la||s<-.6/lb||s>1+.6/lb)continue;
    const put=(r,i,t)=>{const q=r.s[i-1]+(r.s[i]-r.s[i-1])*clamp(t,0,1);if(!r.nodes.some(n=>Math.abs(n.s-q)<1.5))r.nodes.push({s:q,h:Math.max(list[A.ri].w,list[B.ri].w)/2});};put(list[A.ri],A.i,t);put(list[B.ri],B.i,s);}
  const at=(r,q)=>{let i=1;while(i<r.p.length-1&&r.s[i]<q)i++;const t=clamp((q-r.s[i-1])/(r.s[i]-r.s[i-1]||1),0,1);return [mix(r.p[i-1][0],r.p[i][0],t),mix(r.p[i-1][1],r.p[i][1],t)];};
  // 2) 높이 : 교차로는 평평하게, 사이는 언덕을 그대로 오르내린다
  for(const r of list){
    r.nodes.sort((a,b)=>a.s-b.s);const N=r.nodes,K=[];if(!N.length||N[0].s>1)N.unshift({s:0,h:0});if(N.at(-1).s<r.len-1)N.push({s:r.len,h:0});
    const flat=(n,L)=>n.h?Math.min(n.h+1.5,L*.24):0,Q=new Set();
    r.q=[];
    for(let i=1;i<N.length;i++){const a=N[i-1],b=N[i],L=b.s-a.s,fa=flat(a,L),fb=flat(b,L),n=Math.max(2,Math.round((L-fa-fb)/(r.k==='crook'?3:11))),ha=bayHeight(...at(r,a.s)),hb=bayHeight(...at(r,b.s));
      const put=(s,t)=>{const e=t*t*(3-2*t)*.18+t*.82,p=at(r,s);let y;if(r.k==='crook')y=mix(ha,hb,e);else{const m=at(r,mix(a.s,b.s,e));y=bayHeight(...m);}r.q.push([p[0],p[1],y]);};
      if(i===1)put(a.s,0);if(fa>1)put(a.s+fa,0);for(let k=1;k<n;k++)put(mix(a.s+fa,b.s-fb,k/n),k/n);if(fb>1)put(b.s-fb,1);put(b.s,1);}
    if(r.k==='hill'||r.k==='park'||r.k==='out'||r.k==='hwy'||r.k==='beach'){   // 굽은 길 · 큰길은 경사를 한 번 더 고른다
      const lim=r.k==='hwy'?.075:.15;for(let pass=0;pass<1500;pass++){let moved=false;for(let i=1;i<r.q.length;i++){const a=r.q[i-1],b=r.q[i],d=Math.hypot(b[0]-a[0],b[1]-a[1])||.01,dy=b[2]-a[2],m=lim*d;if(Math.abs(dy)>m){const ex=(Math.abs(dy)-m)*Math.sign(dy)/2,fa=near(r,a),fb=near(r,b);if(fa&&fb)continue;if(fa)b[2]-=ex*2;else if(fb)a[2]+=ex*2;else{a[2]+=ex;b[2]-=ex;}moved=true;}}if(!moved)break;}}
  }
  function near(r,p){for(const n of r.nodes)if(n.h){const q=n.at??=at(r,n.s);if(Math.hypot(q[0]-p[0],q[1]-p[1])<n.h+2)return true;}return false;}
  // 3) 다듬을 때 쓰는 칸
  const cells=new Map(),R=40;
  for(const r of list)for(let i=1;i<r.q.length;i++){const a=r.q[i-1],b=r.q[i],q={a,b,r,half:r.w/2,dx:b[0]-a[0],dy:b[1]-a[1]};const pad=R+r.w/2;
    for(let x=Math.floor((Math.min(a[0],b[0])-pad)/CELL);x<=Math.floor((Math.max(a[0],b[0])+pad)/CELL);x++)for(let y=Math.floor((Math.min(a[1],b[1])-pad)/CELL);y<=Math.floor((Math.max(a[1],b[1])+pad)/CELL);y++){const k=ckey(x,y);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(q);}}
  NET={list,cells,at};building=false;return NET;
}
// 길 둘레를 길 높이로 고른 땅. 돌려주는 값 [높이, 가장 가까운 길까지(차도 끝에서), 그 길]
export function bayGrade(u,v){
  const base=bayHeight(u,v),net=bayNet();if(!net)return [base,1e9,null];
  const cell=net.cells.get(ckey(Math.floor(u/CELL),Math.floor(v/CELL)));if(!cell)return [base,1e9,null];
  let sum=0,acc=0,near=1e9,who=null;const seen=new Map();
  for(const q of cell){const l=q.dx*q.dx+q.dy*q.dy||1,t=clamp(((u-q.a[0])*q.dx+(v-q.a[1])*q.dy)/l,0,1),d=Math.hypot(u-q.a[0]-q.dx*t,v-q.a[1]-q.dy*t),o=seen.get(q.r);if(!o||d<o[0])seen.set(q.r,[d,q.a[2]+(q.b[2]-q.a[2])*t]);}
  let top=0;for(const [r,[d,y]] of seen){const e=d-r.w/2;if(e<near){near=e;who=r;}const w=1-smooth(r.k==='crook'?.8:4.2,r.k==='crook'?7:r.k==='hill'||r.k==='out'?38:r.k==='hwy'||r.k==='park'?20:13.5,e);if(w<=0)continue;const k=w*w*(e<.2?40:1);sum+=k;acc+=k*y;if(w>top)top=w;}
  return [sum>0?mix(base,acc/sum,top):base,near,who];
}
// 물가 모양을 입힌 최종 땅 높이 (도시 안쪽)
const coastFar=new Map();   // 물가에서 320 m 넘게 떨어진 칸은 물가 계산을 건너뛴다 (값은 같다)
export function bayFloorAt(u,v){const [h]=bayGrade(u,v),i=Math.floor(u/64),j=Math.floor(v/64),c=i*100003+j;let far=coastFar.get(c);if(far===undefined){far=lineDist(bayCoast,i*64+32,j*64+32)[0]>368;coastFar.set(c,far);}if(far&&h<150)return h;const [d,k]=lineDist(bayCoast,u,v),t=bayCoast[k][2];
  if(t==='b')return Math.min(h,.3+Math.min(d,72)*.045+Math.max(0,d-72)*.7);if(t==='c')return Math.min(h,.8+d*(1.25+.35*wave(u*3,v*3)));return h;}
const NB=[-3400,4200,-6000,2650];
// 물가까지 거리 (땅 +, 바다 -). 배가 물가에서 부드럽게 밀려나게 한다
export function bayShore(u,v){const d=Math.min(lineDist(bayCoast,u,v)[0],lineDist(bayFar,u,v)[0]),i=isle(u,v);if(i<0)return Math.min(55,-i*bayIsle.rv);return inside(LAND,u,v)||inside(FAR,u,v)?Math.min(55,d):-Math.min(d,i*bayIsle.rv);}
export const bayNear=(x,z)=>x>-39900&&x<-31500&&z>-18600&&z<-8600;
// 도시가 바닥을 직접 까는 곳 (게임 땅 그물은 그 아래로 1 m 내려 둔다). 모래 · 절벽 · 남쪽 산은 원래 그물
export function bayCover(u,v,pad=0){
  if(u<-1760||u>1260||v<-1660||v>1240)return false;if(!inside(LAND,u,v))return false;const [d,k]=lineDist(bayCoast,u,v),t=bayCoast[k][2];
  return d>(t==='q'?-1:t==='b'?64:26)+pad&&v<1218-pad;
}
/** 땅 한 점. ground = 원래 땅 */
export function bayGround(x,z,ground){
  const [u,v]=bayLocal(x,z);if(u<NB[0]||u>NB[1]||v<NB[2]||v>NB[3])return ground;
  if(inside(LAND,u,v)){
    const s=smooth(1560,2050,v)*(1),nat=ground.zone==='sea'?1:ground.height;   // 남쪽 : 원래 땅으로 넘어간다
    if(s>=1)return ground;
    const [d,k]=lineDist(bayCoast,u,v),t=bayCoast[k][2];let h=mix(bayFloorAt(u,v),Math.max(nat,.6),s);
    if(v>1240&&u>300)h=Math.min(h,4+.38*Math.min(d+40*smooth(1500,1900,v),lineDist(bayFar,u,v)[0]+8)+8*smooth(1500,2000,v));
    const shore=d<(t==='b'?64:t==='c'?16:0);
    return {height:h-(bayCover(u,v,17)?1:0),zone:shore&&v<1900?'shore':'land',incline:1-smooth(1700,1950,v),bay:1,sand:t==='b'?1-smooth(70,92,d):0,gateCliff:t==='c'?1-smooth(18,70,d):0};
  }
  if(!inside(FAR,u,v)){
    const q=isle(u,v);if(q<0){const I=bayIsle;return {height:Math.min(I.top,1+(-q)*62),zone:q>-.06?'shore':'land',incline:1,bay:1,gateCliff:1-smooth(.22,.42,-q)};}
    return {height:-14,zone:'sea',water:0,bay:1};
  }
  // 건너편 : 물가에서 천천히(북서쪽 곶은 절벽으로) 올라 원래 산과 만난다
  if(ground.zone==='sea'&&u<-1500)return ground;
  const [d]=lineDist(bayFar,u,v),west=1-smooth(-760,-120,u),golf=smooth(700,1250,u)*(1-smooth(-1300,-700,v)),n=wave(u*.55,v*.55);
  let nat=ground.water!==undefined?ground.water+1:ground.height;
  if(west>0){const head=78*Math.exp(-(((u+1330)/330)**2+((v+3010)/250)**2))+92*Math.exp(-(((u+760)/300)**2+((v+2960)/240)**2))+34*Math.exp(-(((u+1128)/260)**2+((v+2900)/200)**2));nat=mix(nat,Math.max(nat*mix(.55,1,smooth(250,900,d)),head+16),west);}
  const run=Math.min(nat,(west>.5?1.5+d*(1.15+.3*n):3+d*mix(.34,.72,golf)+26*(n+.4)*smooth(40,260,d)));
  const h=mix(run,Math.min(nat,3+d*.5+30*n*smooth(60,300,d)),west>0&&west<1?smooth(0,1,1-west)*.0:0);
  if(west>0&&v<-2690&&v>-3700&&u>-1500&&u<-700){   // 다리 북쪽 끝 : 길이 지나는 골짜기와 전망 마당은 길 높이까지 낮춘다
    const D=lineDist(bayHighwayNorth,u,v>-2884?-2884:v)[0],w=Math.exp(-((D/115)**2))*(1-smooth(3250,3700,-v)),e=Math.max(Math.abs(u+1182)-26,Math.abs(v+2954)-50),k=1-smooth(0,30,e);
    let y=mix(h,Math.min(h,56.6+Math.max(0,-2884-v)*.066+Math.max(0,D-60)*.12),w);if(k>0)y=mix(y,Math.min(1.5+d*1.15,61.6),k);
    return {height:Math.max(.5,y),zone:d<14?'shore':'land',bay:1,gateCliff:1-smooth(26,95,d)};}
  if(h>=nat-.01)return west>0&&d<900?{...ground,height:nat,bay:1}:ground;
  return {height:Math.max(.5,h),zone:d<14?'shore':'land',bay:1,gateCliff:west>.4?1-smooth(26,95,d):0};
}
// 땅빛 : 마른 풀(황록) · 짙은 숲 바닥 · 모래. 도시 안은 어차피 덮인다
export function bayTint(q,x,z,rgb){
  if(!q.bay||q.water!==undefined||!bayNear(x,z))return rgb;const [u,v]=bayLocal(x,z);
  if(q.sand>0){const m=wave(u*6,v*6)*5,s=[204+m,186+m,146+m];for(let i=0;i<3;i++)rgb[i]+=(s[i]-rgb[i])*Math.min(1,q.sand*1.2);if(q.sand>.8)return rgb;}
  if(q.zone==='shore'&&(!(q.gateCliff>.3)))return rgb;const c=q.gateCliff||0,n=wave(u*4,v*4)*11,far=u>0&&v<-1400||u>1500;
  const head=v<-2450&&u<200,m=wave(u*7+40,v*7),k=head?[122+n*2.2+m*20,112+n*1.4+m*9,60+n+m*7]:far?[104+n*1.6,106+n*1.2,66+n*.7]:[96+n*1.7,100+n*1.2,58+n*.8],r=[128+n*2+m*16,104+n*1.6+m*12,80+n*1.3+m*9],t=.94;
  for(let i=0;i<3;i++){const w=k[i]+(r[i]-k[i])*Math.min(1,c*1.15);rgb[i]+=(w-rgb[i])*t;}return rgb;
}
// ───────── 게임 길 목록에 넣기 : layout.mjs 가 부른다
// 예전 평평한 도시(높이 201.19)에 맞춰 두었던 국도 높이를 그대로 되살린다 → 남쪽 · 북쪽 길과 거기 이어진 길이 안 바뀐다 (layout.mjs settleHighways 와 같은 식)
function oldHeights(P){
  const H=201.19022446111333,G=.06,n=P.length,hi=new Array(n).fill(Infinity),lo=new Array(n).fill(-Infinity);let any=false;
  for(let i=0;i<n;i++){const [u,v]=bayLocal(P[i].x,P[i].z),h=P[i].y-H;if(Math.abs(u)<=1610&&Math.abs(v)<=1513&&Math.abs(h)<9&&Math.abs(h)>.05){hi[i]=lo[i]=H+.05;any=true;}if(i){const d=P[i].s-P[i-1].s;hi[i]=Math.min(hi[i],hi[i-1]+G*d);lo[i]=Math.max(lo[i],lo[i-1]-G*d);}}
  if(!any)return;for(let i=n-2;i>=0;i--){const d=P[i+1].s-P[i].s;hi[i]=Math.min(hi[i],hi[i+1]+G*d);lo[i]=Math.max(lo[i],lo[i+1]-G*d);}
  for(let i=0;i<n;i++)P[i].y=Math.min(Math.max(P[i].y,lo[i]),hi[i]);
}
export function bayReroute(road,ground,branches=[]){   // 국도 : v 2320 남쪽과 v -4224 북쪽은 예전 점 · 높이 그대로, 사이만 다리로 돌린다
  const last=road.points.at(-1),raw0=last.y;oldHeights(road.points);
  for(const q of branches){const P=q.points,e=P.at(-1),delta=last.y-raw0;if(Math.abs(delta)<.01)continue;const len=Math.max(60,Math.abs(delta)/.025),from=e.s;for(const p of P){const t=Math.abs(p.s-from)/len;if(t<1)p.y+=delta*(1-t*t*(3-2*t));}}   // 끝에 이어진 산길(서밋)도 예전처럼 따라온다
  const net=bayNet(),P=road.points,L=P.map(p=>bayLocal(p.x,p.z)),i0=L.findIndex(q=>q[1]<2330),i1=L.findIndex(q=>q[1]<-4224);if(i0<1||i1<0)return road;
  const hwy=net.list.find(r=>r.k==='hwy'),mid=[],B=bayBridge,put=(u,v,y)=>{const [x,z]=bayWorld(u,v);mid.push({x,z,y});};
  for(const [u,v,y] of hwy.q)put(u,v,y);
  const y0=hwy.q.at(-1)[2],n=Math.round((B.south-B.north)/14);for(let i=1;i<=n;i++){const t=i/n,crown=4*Math.sin(Math.PI*t);put(HWY,mix(B.south,B.north,t),mix(y0,B.deck,smooth(0,.12,t))+crown);}
  const N=baySpline(bayHighwayNorth,13);for(let i=1;i<N.length;i++)put(...N[i],0);
  const pts=[...P.slice(0,i0),...mid,...P.slice(i1)].map(p=>({...p}));let s=0;pts.forEach((p,i)=>{p.d=i?Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z):0;s+=p.d;p.s=s;});
  // 북쪽 산길 : 다리 끝 높이 → 예전 길 높이, 원래 땅을 따라가되 8% 안에서
  const a=i0+hwy.q.length+n-1,b=i0+mid.length,lim=.0795;for(let i=a+1;i<b;i++){const q=ground(pts[i].x,pts[i].z);pts[i].y=(q.water??q.height)+.3;}
  const raw=pts.map(p=>p.y);for(let i=a+1;i<b;i++){let t=0,c=0;for(let j=Math.max(a,i-9);j<=Math.min(b,i+9);j++){t+=raw[j];c++;}pts[i].y=t/c;}
  for(let i=a+1;i<b;i++){const lo=Math.max(pts[a].y-(pts[i].s-pts[a].s)*lim,pts[b].y-(pts[b].s-pts[i].s)*lim),hi=Math.min(pts[a].y+(pts[i].s-pts[a].s)*lim,pts[b].y+(pts[b].s-pts[i].s)*lim);pts[i].y=clamp(pts[i].y,lo,hi);}
  for(let i=a+1;i<b;i++)pts[i].y=clamp(pts[i].y,pts[i-1].y-pts[i].d*lim,pts[i-1].y+pts[i].d*lim);for(let i=b-1;i>a;i--)pts[i].y=clamp(pts[i].y,pts[i+1].y-pts[i+1].d*lim,pts[i+1].y+pts[i+1].d*lim);
  // 남쪽 이음 : 예전 높이에서 도시 높이로
  for(let i=i0;i<i0+hwy.q.length;i++){const m=pts[i0-1],w=(pts[i].s-m.s)*lim;pts[i].y=clamp(pts[i].y,m.y-w,m.y+w);}
  road.points=pts;road.length=s;const s0=pts[i0+hwy.q.length-1].s;
  road.bay={deckFrom:s0,deckTo:pts[a].s,cityFrom:pts[i0].s,gap:pts[b].y-pts[a].y,run:pts[b].s-pts[a].s};road.suspension=[s0-6,pts[a].s+4];
  return road;
}
/** 도시 하나 : 길을 list 에 넣고 블록 목록을 돌려준다 */
export function bayCity(list,route){
  const net=bayNet(),name=BAY.name,road=(pts,w,o={})=>{let s=0;const P=pts.map((q,i)=>{const [x,z]=bayWorld(q[0],q[1]),d=i?Math.hypot(q[0]-pts[i-1][0],q[1]-pts[i-1][1]):0;s+=d;return {x,z,y:q[2],d,s};});const r={id:'local',width:w,limit:.3,length:s,points:P,district:name,compton:true,bay:true,...o};list.push(r);return r;};
  const outskirts=[];
  for(const r of net.list){if(r.k==='hwy')continue;const q=road(r.q,r.w,{bayKind:r.k});r.road=q;if(r.k==='out'){q.outer=true;}}
  // 공항 쪽으로 가는 예전 바깥길 (자리 그대로) : 새 길 끝에서 이어 간다
  const end=net.list.find(r=>r.k==='out').q.at(-1),W=(u,v)=>bayWorld(u,v),old=[[-528,1800],[-552,1941],[-580,2053],[-651,2166],[-736,2294],[-772,2390],[-800,2552],[-806,2587]];
  const a=route('local',old.map(q=>W(...q)),.075,10,{origin:end[2]});a.district=name;a.outer=true;list.push(a);outskirts.push(a);
  const j=a.points.reduce((m,p)=>Math.abs(p.s-260)<Math.abs(m.s-260)?p:m),L=bayLocal(j.x,j.z),b=route('local',[[j.x,j.z],W(L[0]-200,L[1]+2),W(L[0]-400,L[1]+5)],.078,7,{origin:j.y});b.district=name;b.outer=true;list.push(b);outskirts.push(b);
  // 회색 다리 (동쪽 만)
  const E=bayEast,y0=bayFloorAt(E.from,E.v),D=[];for(let u=E.from;u<=E.end;u+=13){const y=u<E.rise?y0+(E.deck-y0)*smooth(-.08,1,(u-E.from)/(E.rise-E.from)):E.deck+3.4*Math.sin(Math.PI*(u-E.rise)/(E.end-E.rise));D.push([u,E.v,y]);}
  D[0][2]=y0;const east=road(D,E.width,{access:true,compton:false,bayKind:'east',id:'bay-bridge'});east.suspension=[E.rise-E.from-20,1e9];
  // 블록
  const blocks=[],G=bayGrid,street=(u,v,vert)=>{   // 그 변에 놓인 길의 반폭. 비스듬한 큰길이 가운데를 지나도 원래 길 폭을 쓴다
    for(const r of net.list){if(r.p.length!==2)continue;const [a,b]=r.p,i=vert?0:1;if(a[i]!==b[i]||Math.abs(a[i]-(vert?u:v))>.5)continue;const w=vert?v:u,lo=Math.min(a[1-i],b[1-i]),hi=Math.max(a[1-i],b[1-i]);if(w>lo-1&&w<hi+1)return r.w/2;}
    const [,e,r]=bayGrade(u,v);return e<2&&r&&r.k!=='market'?r.w/2:0;};
  const put=(kind,us,vs,skip)=>{for(let j=1;j<vs.length;j++)for(let i=1;i<us.length;i++){const l=us[i-1],r=us[i],t=vs[j-1],b=vs[j],x=(l+r)/2,z=(t+b)/2;if(skip?.(x,z))continue;
    blocks.push({row:j,col:i,x,z,w:r-l,d:b-t,fringe:false,kind,in:[street(l,z,1),street(r,z,1),street(x,t),street(x,b)]});}};
  put('richmond',[...G.WEST,-782,-696,-610],G.RICH,(x,z)=>x<-1388&&z<-465);
  put('sunset',G.WEST,G.SUN);
  put('north',G.MID.filter(u=>u<=620),G.NORTH,(x,z)=>x<-124&&z<-1194);
  put('north',G.MID.filter(u=>u>=620),G.NORTH,(x,z)=>x<868&&z<-936&&z>-1194||z<-1194||x>1100);
  put('victorian',G.MID.filter(u=>u<=248),[-248,-124,0,124,248]);
  put('soma',G.SOMA,G.SOMAV);
  put('mission',G.MISS.filter(u=>u<=562),G.SOUTH,(x,z)=>x<-68&&z>410&&z<572);
  put('potrero',G.MISS.filter(u=>u>=562),G.SOUTH);
  // 부두 큰길 옆 : 휘어진 길에 닿는 마지막 줄 (길이 허락하는 만큼 넓게)
  {const e=net.list.find(r=>r.k==='emb').p,edge=(a,b)=>{let m=1e9;for(let v=a;v<=b;v+=6)m=Math.min(m,cutAt(e,1,v)??1e9);return m;},front=(l,t,b,kind)=>{const r=edge(t,b)-11;if(r-l<27)return;const x=(l+r)/2,z=(t+b)/2;blocks.push({row:0,col:99,x,z,w:r-l,d:b-t,fringe:true,kind,in:[street(l,z,1),.5,street(x,t),street(x,b)]});};
    for(let i=1;i<G.NORTH.length;i++)if(G.NORTH[i-1]>=-936)front(992,G.NORTH[i-1],G.NORTH[i],'front');front(992,-248,-83,'front');front(992,-83,82,'front');front(992,82,248,'front');for(let i=1;i<G.SOUTH.length;i++)front(1058,G.SOUTH[i-1],G.SOUTH[i],'front');}
  for(const b of blocks)if(b.x>620){if(Math.abs(b.z-b.d/2+83)<1)b.in[2]=10;if(Math.abs(b.z+b.d/2+83)<1)b.in[3]=10;}   // 회색 다리로 오르는 길 자리
  for(const b of blocks){if(b.x===186&&b.z===-1065)b.in[3]=15.5;if(b.x===186&&b.z===-979)b.in[2]=15.5;}   // 지그재그 길 옆 집은 뒤로 물린다
  const special=[],pick=(x,z,kind)=>{const i=blocks.findIndex(b=>Math.abs(b.x-x)<2&&Math.abs(b.z-z)<2);if(i>=0){const b=blocks.splice(i,1)[0];b.kind=kind;special.push(b);}else throw Error('베이크레스트 자리 없음 '+kind+' '+x+' '+z);};
  {const i=blocks.findIndex(b=>b.kind==='victorian'&&b.x===-553&&b.z===62),j=blocks.findIndex(b=>b.kind==='victorian'&&b.x===-553&&b.z===186);for(const k of [i,j].sort((a,b)=>b-a))if(k>=0)blocks.splice(k,1);special.push({row:0,col:0,x:-553,z:150,w:114,d:300,fringe:false,kind:'buena',in:[7,5.5,7,5.5]});}
  pick(-310,-62,'alamo');pick(-186,-62,'ladies');
  special.push({row:0,col:0,x:-158,z:491,w:180,d:162,fringe:false,kind:'dolores',in:[7,5.5,5.5,7]});
  return {name,x:BAY.x,z:BAY.z,height:12,extent:1560,halfX:1560,halfZ:1420,coreX:620,coreZ:560,angle:BAY.a,step:124,radius:2,blocks,special,bay:true,
    plan:{x:G.MID.slice(),z:[...G.NORTH,-124,0,124,248],open:[],avenues:[0],cross:[0]},at:(u,v)=>bayWorld(u,v),outskirts,loop:null,heightWorld:(x,z)=>{const [u,v]=bayLocal(x,z);return bayCover(u,v)?bayFloorAt(u,v):undefined;}};
}
// 걷기 · 가로등 · 주차가 쓰는 땅 높이 (도시가 바닥을 까는 곳만)
const memo=new Map();
export function bayFloor(x,z){
  if(x<-38200||x>-34600||z<-14000||z>-10300)return undefined;const k=Math.round(x*4)*2097169+Math.round(z*4);let y=memo.get(k);if(y!==undefined)return y===null?undefined:y;
  const [u,v]=bayLocal(x,z);y=bayCover(u,v)?bayFloorAt(u,v):null;if(memo.size>400000)memo.clear();memo.set(k,y);return y===null?undefined:y;
}
export const bayHidden=(x,z)=>{const [u,v]=bayLocal(x,z);return bayCover(u,v,17);};
