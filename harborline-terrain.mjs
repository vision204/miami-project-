// 하버라인(뉴욕 느낌) 땅 · 물길 · 도로 틀 — 2027-01-01 Claude
//  허드슨(서) · 할렘(북) · 이스트 강(동)이 감싼 긴 섬 + 강 건너 벽돌 동네(남동) · 철길과 공장(북동) + 항구 안 여신상 섬.
//  예전 자리보다 약 1.5 km 남쪽. 게임과 서버(물 판정)가 같은 파일을 쓴다 (서버 사본 : server/harborline-terrain.mjs).
//  좌표 세 가지 : 세계(x,z) → 돌린 좌표(p 동, q 남) → 길 좌표(u,v). 섬 남쪽 끝은 폭이 좁아져서 길이 모인다.
export const HL={x:-820,z:-17745,a:-.07,y:5.2,mc:-660,wall:3.2};
const C=Math.cos(HL.a),S=Math.sin(HL.a);
const mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
export const hlWorld=(p,q)=>[HL.x+p*C-q*S,HL.z+p*S+q*C];
export const hlLocal=(x,z)=>[(x-HL.x)*C+(z-HL.z)*S,-(x-HL.x)*S+(z-HL.z)*C];
const W0=-1180,E0=-140,L0=165,SH=.075;
export const hlTaper=v=>1-.5*smooth(640,1340,v);
export function hlWarp(u,v){   // 길 좌표 → 돌린 좌표
  if(u>=L0)return [u,v+SH*(u-L0)];
  const t=hlTaper(v),e=HL.mc+(E0-HL.mc)*t;
  if(u<W0)return [HL.mc+(W0-HL.mc)*t+(u-W0),v];
  if(u<=E0)return [HL.mc+(u-HL.mc)*t,v];
  return [mix(e,L0,(u-E0)/(L0-E0)),v];
}
export function hlUnwarp(p,q){
  if(p>=L0)return [p,q-SH*(p-L0)];
  const t=hlTaper(q),e=HL.mc+(E0-HL.mc)*t,w=HL.mc+(W0-HL.mc)*t;
  if(p<w)return [W0+(p-w),q];
  if(p<=e)return [HL.mc+(p-HL.mc)/t,q];
  return [E0+(p-e)/(L0-e)*(L0-E0),q];
}
export const hlAt=(u,v)=>hlWorld(...hlWarp(u,v));
export const hlBack=(x,z)=>hlUnwarp(...hlLocal(x,z));
// 부드러운 닫힌 선
function loop(P,n=6){const o=[],m=P.length;for(let i=0;i<m;i++){const a=P[(i+m-1)%m],b=P[i],c=P[(i+1)%m],d=P[(i+2)%m];for(let j=0;j<n;j++){const t=j/n;o.push([0,1].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t)));}}return o;}
const seg=(P,step=60)=>P.flatMap((a,i)=>{const b=P[i+1];if(!b)return [a];const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/step));return Array.from({length:n},(_,j)=>[mix(a[0],b[0],j/n),mix(a[1],b[1],j/n)]);});
// ── 물가 선 (= 강둑 돌벽 자리, 시계 방향). 길 좌표로 적고 돌린 좌표로 바꾼다
const isle=seg([[-1182,-1300],[-1184,-1420],[-1174,-1462],[-1146,-1486],[-1100,-1494],[-930,-1497],[-390,-1497],[-220,-1494],[-172,-1486],[-146,-1462],[-136,-1420],[-138,-1300],[-140,1080],[-152,1170],[-196,1256],[-276,1330],[-390,1384],[-520,1414],[-660,1424],[-800,1414],[-930,1384],[-1044,1330],[-1124,1256],[-1168,1170],[-1180,1080],[-1182,-1300]],64).slice(0,-1);
export const hlIsle=isle.map(([u,v])=>hlWarp(u,v));
// 롱아일랜드 쪽 : 강가 공원은 굽은 물가 (바위), 동쪽 끝은 낮은 바닷가
export const hlEastRaw=[[128,-1610],[136,-1480],[141,-1300],[141,-1060],[141,-820],[141,-600],[146,-512],[190,-498],[330,-500],[560,-492],[760,-504],[930,-506],[985,-452],[930,-396],[760,-404],[560,-388],[330,-396],[190,-398],[146,-384],[138,-300],[136,-150],[134,20],[128,170],[112,300],[92,410],[66,500],[70,590],[92,680],[84,760],[40,850],[6,950],[8,1050],[48,1140],[112,1220],[210,1290],[360,1322],[620,1330],[900,1326],[1130,1308],[1262,1260],[1322,1150],[1336,900],[1330,500],[1336,60],[1344,-420],[1372,-1000],[1420,-1620]];
const eastP=hlEastRaw.map(([u,v])=>hlWarp(u,v));
export const hlEast=[...eastP.slice(0,1),...loop(eastP,5).slice(5,(eastP.length-1)*5),eastP.at(-1)];
export const STATUE={p:-1130,q:1985,rx:176,rz:128,y:3.6};
export const hlStatue=Array.from({length:44},(_,i)=>{const a=i/44*Math.PI*2,k=1+.035*Math.sin(a*3+.7)+.025*Math.sin(a*5+2);return [STATUE.p+Math.cos(a)*STATUE.rx*k,STATUE.q+Math.sin(a)*STATUE.rz*k];});
function makeDistance(P){   // 닫힌 선까지 거리 (+ 안쪽). 40 m 칸 색인
  const E=P.map((a,i)=>{const b=P[(i+1)%P.length];return [a[0],a[1],b[0],b[1]];}),xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),box=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
  return (x,z,far=420)=>{
    if(x<box[0]-far||x>box[2]+far||z<box[1]-far||z>box[3]+far)return -1e6;
    let d=1e18,inside=false;
    for(const [ax,az,bx,bz] of E){const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz))),e=(x-ax-dx*t)**2+(z-az-dz*t)**2;if(e<d)d=e;if((bz>z)!==(az>z)&&x<(ax-bx)*(z-bz)/(az-bz)+bx)inside=!inside;}
    return Math.sqrt(d)*(inside?1:-1);
  };
}
export const inIsle=makeDistance(hlIsle),inEast=makeDistance(hlEast),inStatue=makeDistance(hlStatue);
// 서쪽 · 북쪽 뭍 (허드슨 건너) : 물 바깥까지 거리 (+ 뭍). 모서리는 둥글다
const bankWest=q=>-1462+20*Math.sin(q/187)+11*Math.sin(q/71+1),bankNorth=p=>-1722+13*Math.sin(p/163);
function mainland(p,q){
  const a=bankWest(q)-p,b=bankNorth(p)-q,R=230,ax=a+R,bz=b+R;   // a>0 : 서쪽 뭍, b>0 : 북쪽 뭍
  if(ax>0&&bz>0)return Math.hypot(ax,bz)-R;return Math.max(a,b);
}
// 큰 공원 호수 : [p,q,반폭,반깊이]. 겹치면 이어진다. 저수지는 북쪽
export const LAKE=4.55;
export const lakes=[[-742,-792,46,40],[-690,-770,40,44],[-722,-742,34,30],[-706,-706,13,30],[-726,-664,40,20],[-690,-655,22,14],[-662,-1118,112,46]];
export function lakeEdge(p,q){let b=-1e9;for(const [x,z,rx,rz] of lakes){const a=Math.atan2((q-z)/rz,(p-x)/rx),k=1+.07*Math.sin(a*3+x)+.05*Math.sin(a*5+z),d=(1-Math.hypot((p-x)/rx,(q-z)/rz)/k)*Math.min(rx,rz)*(rz>45&&rx>100?1.25:1);if(d>b)b=d;}return b;}
export const hlNear=(x,z)=>x>-3100&&x<1500&&z>-19950&&z<-14700;
/** 땅 한 점. natural() = 원래 땅 (예전 해협 포함) */
export function hlGround(x,z,natural){
  const [p,q]=hlLocal(x,z),i=inIsle(p,q),w=HL.wall;
  if(i>w){const e=p>-840&&p<-480&&q>-1230&&q<-480?lakeEdge(p,q):-1e9;   // 큰 공원의 호수 셋
    if(e>0)return {height:LAKE-Math.min(3.4,.5+e*.12),zone:'lake',water:LAKE,waterEdge:e,hl:1};
    return e>-60?{height:HL.y,zone:'land',hl:1,waterEdge:e}:{height:HL.y,zone:'land',hl:1};}
  const e=inEast(p,q);if(e>w)return {height:HL.y,zone:'land',hl:2};
  const s=inStatue(p,q);if(s>w)return {height:mix(3.1,STATUE.y+.4,smooth(5,40,s)),zone:'land',hl:3};
  const m=p>1200?-1e6:mainland(p,q);
  if(p>-150&&p<118&&q>-1990&&q<-1500)return {height:-12,zone:'sea',water:0,hl:9};   // 이스트 강 위쪽 = 예전 해협으로 이어진다
  if(m>0||p>150&&q<-1500||p>1330&&q<400){   // 허드슨 건너 · 북쪽 · 동쪽 뭍 : 물가에서 원래 땅으로 올라간다
    const g=natural();if(g.water!==undefined)return m>0&&m<120&&g.zone==='sea'&&q<1180&&p<-500?{height:mix(1.2,4,smooth(0,60,m)),zone:'land',hl:4}:g;
    const d=Math.min(m>0?m:1e6,e>-1e5?-e:1e6),k=smooth(4,d===-e?300:210,d),low=d===-e?HL.y:1.6+Math.min(6,m*.05);
    return {...g,height:mix(low,Math.max(low,g.height),k),zone:g.zone==='shore'?'land':g.zone,hl:4};
  }
  return {height:-12,zone:'sea',water:0,hl:9};
}
// 풀빛 · 흙빛 (사진처럼 눌린 초록)
export function hlTint(q,x,z,rgb){
  if(!q.hl||q.water!==undefined)return rgb;const n=Math.sin(x*.031+1.3*Math.sin(z*.017))*5+Math.sin(z*.047-x*.019)*4;
  const k=q.hl===3?[92+n,106+n,58]:q.hl===4?[84+n,99+n,58]:[118+n,113+n,101+n],t=q.hl===4?.62:.95;for(let i=0;i<3;i++)rgb[i]+=(k[i]-rgb[i])*t;return rgb;
}
// ───────── 길
const M=[-1146,-984,-822,-660,-498,-336,-174],MR=[-1440,-1320,-1215,-1114,-1013,-912,-810,-705,-600,-497,-400,-303,-206,-110,-12,85,182,278,376,472,570,665,762,861,970,1075,1180];
const L=[175,340,508,676,848,1018,1190],LR=[-1440,-1293,-1146,-1000,-852,-705,-575,-325,-180,-35,110,255,410,570,715,861,1010,1160];
export const PARK={u0:-822,u1:-498,v0:-1215,v1:-497};
const inPark=(u,v)=>u>PARK.u0&&u<PARK.u1&&v>PARK.v0&&v<PARK.v1;
// 철길 마당 : 퀸스 가운데 (길 토막을 뺀다)
export const YARD={u0:508,u1:848,v0:-1440,v1:-575};
const inYard=(u,v)=>u>YARD.u0&&u<YARD.u1&&v>YARD.v0&&v<YARD.v1&&!(v===-852);
// 큰 다리 : 섬 쪽 내리는 마디 · 건너편 마디 · 폭 · 가운데 높이. 끝이 정해진 허드슨 다리는 도시 진입로
export const BRIDGES=[
  {id:'stone',name:'Harbor Stone Bridge',a:[-336,861],b:[340,861],w:18,top:25},
  {id:'blue',name:'East Steel Bridge',a:[-336,570],b:[340,570],w:20,top:26},
  {id:'truss',name:'Midriver Truss Bridge',a:[-336,-705],b:[340,-705],w:18,top:25},
  {id:'hudson',name:'Palisade Bridge',a:[-984,-810],b:[-1640,-810],w:18,top:28,access:true},
];
export const hudsonEnd=hlWorld(-1640,-810);
// 다리 높이 : 양 끝에서 완만하게 올라 물 위에서 평평
export const bridgeRise=(s,len,y0,y1,top,g=.066)=>{const f=(a,b)=>{const h=Math.max(8-Math.abs(a-b),0)/8;return Math.min(a,b)-h*h*8/4;};return f(f(y0+g*s,top+2.2*Math.sin(Math.PI*s/len)),y1+g*(len-s));};
export function buildHarborline(list,parent,route){
  const at=hlAt,y=HL.y+.0,district='Harborline',roads=[],end=parent.points.at(-1);
  const flat={origin:y,destination:y,span:()=>y};
  const add=(P,width,o={})=>{const r=route('local',P.map(q=>at(...q)),.04,width,flat);r.district=district;Object.assign(r,o);list.push(r);roads.push(r);return r;};
  const cut=(line,open)=>{let run=[line[0]];for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];if(open((a[0]+b[0])/2,(a[1]+b[1])/2)){if(run.length>1)yieldRun(run);run=[b];}else run.push(b);}if(run.length>1)yieldRun(run);};
  let yieldRun;
  // 허드슨 다리 = 진입로 (제일 먼저 : 다른 코드가 access 길을 찾는다)
  const bridge=B=>{
    const a=at(...B.a),b=B.access?[end.x,end.z]:at(...B.b),yb=B.access?end.y:y,len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const r=route('hl-bridge',[a,b],.09,B.w,{origin:y,destination:yb,span:(_r,t)=>bridgeRise(t*len,len,y,yb,B.top)});
    r.access=true;r.district=district;r.viaduct=true;r.suspension=[-1,1e9];r.hlBridge=B.id;list.push(r);return r;};
  const bridges=[bridge(BRIDGES[3])];
  // 섬 : 큰길(남북) · 거리(동서). 다리 비탈이 차지하는 토막 · 공원 안은 비운다
  const ramp=(u,v)=>BRIDGES.some(B=>B.a[1]===v&&(B.access?u<B.a[0]:u>B.a[0]&&u<E0||u>L0&&u<B.b[0]));
  const nBend=v=>v===MR[0]?0:0;
  yieldRun=P=>add(P,[-822,-498].includes(P[0][0])?15:[-1146,-174].includes(P[0][0])?17:P[0][0]===-660?17:11);
  for(const u of M)cut(MR.map(v=>[u,v]),inPark);
  yieldRun=P=>add(P,[376,-206,-497,-1215].includes(P[0][1])?15:9);
  for(const v of MR)cut(M.map(u=>[u,v+nBend(v)]),(u,q)=>inPark(u,q)||ramp(u,q));
  add([[-984,-497],[-822,-110],[-660,278],[-498,665]],13,{broadway:true});
  // 강 건너 : 남쪽 벽돌 동네와 북쪽 공장 동네. 냇물은 큰길 셋만 건넌다
  const creek=(u,v)=>v>-575&&v<-325&&![340,676,1018].includes(u);
  yieldRun=P=>add(P,P[0][0]===676?15:P[0][0]===175?13:9);
  for(const u of L)cut(LR.map(v=>[u,v]),(a,v)=>creek(a,v)||inYard(a,v)||a===676&&v<-575&&v>-1440&&inYard(a,v));
  yieldRun=P=>add(P,[-852,255].includes(P[0][1])?15:9);
  for(const v of LR)cut(L.map(u=>[u,v]),(u,q)=>ramp(u,q)||inYard(u,q));
  for(const B of BRIDGES.slice(0,3))bridges.push(bridge(B));
  // 허드슨 건너 벼랑길 (주유소 · 화물 마당 자리)
  const outskirts=[];
  for(const P of [[[end.x,end.z],...[[-1655,-640],[-1672,-420],[-1660,-160],[-1684,110],[-1672,380],[-1690,640]].map(q=>hlWorld(...q))],[[end.x,end.z],...[[-1668,-960],[-1690,-1180],[-1660,-1420],[-1560,-1680],[-1330,-1880]].map(q=>hlWorld(...q))]]){
    const r=route('local',P,.075,8,{origin:end.y});r.district=district;r.outer=true;list.push(r);outskirts.push(r);}
  const blocks=[];let row=0;
  for(const [X,Z,k] of [[M,MR,1],[L,LR,2]])for(let j=1;j<Z.length;j++)for(let i=1;i<X.length;i++){
    const u=(X[i]+X[i-1])/2,v=(Z[j]+Z[j-1])/2;if(inPark(u,v)||k===2&&(inYard(u,v)||v<-325&&v>-575))continue;
    blocks.push({row:row+j,col:i,x:u,z:v,w:X[i]-X[i-1],d:Z[j]-Z[j-1],fringe:false,side:k});}
  const plan={x:[...M,...L],z:[...MR],open:[[PARK.u0,PARK.u1,PARK.v0,PARK.v1]],avenues:[],cross:[],focus:[-600,60]};
  return {name:district,x:HL.x,z:HL.z,height:y,extent:1500,halfX:1200,halfZ:1450,coreX:1190,coreZ:1440,angle:HL.a,step:115,radius:3,blocks,plan,at,outskirts,loop:null,bridges,focus:[-600,60]};
}

// 길 가운데에서 도로 가장자리까지 (블록 짓기용)
export const hlHalf=(side,axis,k)=>side===1?(axis==='u'?({'-822':7.5,'-498':7.5,'-1146':8.5,'-174':8.5,'-660':8.5})[k]??5.5:({376:7.5,'-206':7.5,'-497':7.5,'-1215':7.5})[k]??4.5):(axis==='u'?({676:7.5,175:6.5})[k]??4.5:({'-852':7.5,255:7.5})[k]??4.5);
