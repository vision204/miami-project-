// Shared contract geometry (client + server, identical copies). +X east, Y up, +Z south. No player property is used.
// 2026-12-12 (Opus) : 블랙 타이드(항구) → 솔렌 다이아몬드 거래소(다운타운 금융가) 잠입 습격으로 교체.
//   건물 좌표는 로컬 (a,b) 로 적는다 : a = 정면(서쪽 도로)에서 뒤(동쪽)로, b = 북쪽 벽에서 남쪽으로. 월드 = (X0+a, Z0+b).
//   벽 상자 = [x, z, 폭, 깊이, 높이, 바닥(G 기준)] — 움직임 · 총알 · 시야를 모두 막는다.
const X0=-484,Z0=-27,G=2.52;
const W=(a,b)=>[X0+a,Z0+b];
const R=(a0,a1,b0,b1,h,bottom=0,c=0)=>[X0+(a0+a1)/2,Z0+(b0+b1)/2,a1-a0,b1-b0,h,bottom,c];
const T=.4; // 벽 두께
const STONE=0xd8d2c4,DARK=0x2b3138,WOOD=0x6b4a33,GLASS=0x29404f,STEEL=0x7c8790;
export const EXCHANGE={id:'solenne-exchange-v2',name:'솔렌 다이아몬드 거래소',brand:'SOLENNE',
 cooldownMs:50*60*1000,reward:120000,caseReward:10000,y:G,origin:[X0,Z0],size:[30,34],
 start:W(-4,-22),                       // 집결지 : 건물 북서쪽 공원 길가 (경비 시야 밖)
 terminal:W(21.6,4),terminalY:G+5,      // 2층 보안실 CCTV 콘솔
 vault:W(26.5,23.5),                    // 금고 안 다이아몬드 상자
 car:W(34,40),carYaw:Math.PI/2,         // 뒷골목 지급 차량 (남쪽 도로를 향해)
 exit:[-1934,690],exitY:2.71,exitName:'리틀 아바나 공터',  // 다운타운 밖 서쪽 인계 지점
 zone:{center:W(15,17),radius:240},
 cases:[W(4.5,6),W(4.5,28),W(10,4.2),W(10,29.8)],
 // 레이저 울타리 : 금고 앞 복도를 가로지른다 (a 위치, b 범위). 켜짐 0.9초 · 꺼짐 2.1초, 세 구간 동시 작동.
 lasers:{a:[16,18,20],b0:18,b1:23,period:3000,on:900,sweepFrom:20.55,sweepTo:15.55,sweepHeight:.21,offset:[0,0,0]},
 // 감시 카메라 [a,b,높이,기본 방향,흔들림,주기 ms,사거리] — 보안실에서 끄기 전까지만 작동
 cameras:[[0.6,0.6,4.6,.78,.6,9000,19],[13.4,33.4,4.6,-2.36,.6,8000,19],[29.4,31.6,3.6,Math.PI,.3,7000,15],[30.5,27.5,4.2,.85,.5,10000,17]],
 // 경비 : [a,b,층높이,기본 방향,순찰 경로(a,b)…] — 경로가 하나면 제자리에서 둘러본다
 guards:[
  {at:[-3,4],f:0,yaw:Math.PI/2,route:[[-3,4],[-3,30]]},             // 정문 앞 광장
  {at:[11,17],f:0,yaw:Math.PI,route:null,sway:.7},                   // 안내 데스크
  {at:[2.2,3],f:0,yaw:Math.PI/2,route:[[2.2,3],[2.2,31],[12,31],[12,3]]}, // 전시장 순찰
  {at:[16,31.5],f:0,yaw:0,route:[[16,31.5],[28,31.5]]},             // 직원 통로
  {at:[26,3],f:5,yaw:-Math.PI/2,route:null,sway:.25,glance:true},     // 2층 보안실 (모니터를 본다 · 가끔 뒤를 돌아본다)
  {at:[33,36],f:0,yaw:-Math.PI/2,route:[[33,36],[33,18]]}],          // 뒷골목
 reinforce:[[-7,15],[-7,17],[-7,19]],     // 경보 15초 뒤 정문으로 들어오는 증원
 reinforceMs:15000,shutterMs:60000,
 // 바닥 : 1층 전체 G · 계단(경사) · 2층 계단참 · 2층 보안실
 ramp:{a0:14,a1:26,b0:10,b1:13.5,rise:5},landing:{a0:26,a1:30,b0:8,b1:13.5},office2f:{a0:20,a1:30,b0:0,b1:8},
 vaultRoom:{a0:22,a1:30,b0:18,b1:29},
 walls:[
  // 외벽 (정문 b14~20, 남쪽 직원 출입문 a16~18, 동쪽 뒷문 b30~33 은 뚫려 있다)
  R(-T,0,0,14,10,0,GLASS),R(-T,0,20,34,10,0,GLASS),
  R(-T,30+T,-T,0,10,0,STONE),
  R(0,16,34,34+T,10,0,STONE),R(18,30+T,34,34+T,10,0,STONE),
  R(30,30+T,0,30,10,0,STONE),R(30,30+T,33,34,10,0,STONE),
  // 문 위 인방 (정문 4.4 m · 뒷문 · 직원 출입문 3.2 m · 칸막이 문 위) — 열린 구멍이 지붕까지 뚫려 보이지 않게
  R(-T,0,14,20,5.6,4.4,GLASS),R(16,18,34,34+T,6.8,3.2,STONE),R(30,30+T,30,33,6.8,3.2,STONE),
  R(14-T/2,14+T/2,10,13,6.4,3.6,STONE),R(14-T/2,14+T/2,18,23,5,5,STONE),R(14-T/2,14+T/2,30,33,6.6,3.4,STONE),
  // 전시장 ↔ 뒤쪽 칸막이 (직원 계단문 b10~13 · 보안 게이트 b18~23 · 통로문 b30~33)
  R(14-T/2,14+T/2,0,10,10,0,STONE),R(14-T/2,14+T/2,13,18,10,0,STONE),R(14-T/2,14+T/2,23,30,10,0,STONE),R(14-T/2,14+T/2,33,34,10,0,STONE),
  // 막힌 덩어리 (1층 서버실 · 계단참 아래 · 사무실 · 탈의실)
  R(14,30,0,10,5,0,0xbfb8aa),R(26,30,10,13.5,5,0,0xbfb8aa),R(14,30,13.5,18,5,0,0xbfb8aa),R(14,22,23,29,5,0,0xbfb8aa),
  // 계단 통로 벽 (높이 9 — 계단 위에서 옆으로 떨어지지 않는다)
  R(14,26,10-T/2,10+T/2,9,0,STONE),R(14,30,13.5-T/2,13.5+T/2,9,0,STONE),
  // 2층 보안실 벽 (서쪽 · 남쪽, 문 a26~29) + 계단참 서쪽 난간벽
  R(20-T/2,20+T/2,0,8,4,5,STONE),R(20,26,8-T/2,8+T/2,4,5,STONE),R(29,30,8-T/2,8+T/2,4,5,STONE),R(26-T/2,26+T/2,8,10,4,5,STONE),
  // 레이저 복도 남벽 · 금고 벽 (금고문 b19~22 · 비상문 a25~28)
  R(14,22,23-T/2,23+T/2,5,0,STONE),R(22-T/2,22+T/2,18,19,5,0,STEEL),R(22-T/2,22+T/2,22,29,5,0,STEEL),
  R(22,25,29-T/2,29+T/2,5,0,STEEL),R(28,30,29-T/2,29+T/2,5,0,STEEL),R(22,30,18-T/2,18+T/2,5,0,STEEL),
  // 전시장 안 : 안내 데스크 · 기둥 · 진열장(엄폐, 1.25 m)
  R(8.5,9.5,14,20,1.1,0,WOOD),R(6.55,7.45,10.55,11.45,10,0,DARK),R(6.55,7.45,22.55,23.45,10,0,DARK),
  R(3.4,5.6,5.4,6.6,1.25,0,DARK),R(3.4,5.6,27.4,28.6,1.25,0,DARK),R(8.9,11.1,3.6,4.8,1.25,0,DARK),R(8.9,11.1,29.2,30.4,1.25,0,DARK),
  // 금고 안 다이아몬드 상자 받침
  R(25.6,27.4,22.9,24.1,1,0,STEEL)],
 // 상태에 따라 닫히는 문 : gate(보안 게이트) · vault(금고문) · exit(금고 비상문)
 doors:[{id:'gate',box:R(14-T/2,14+T/2,18,23,5,0,STEEL)},{id:'vault',box:R(22-.3,22+.3,19,22,5,0,0xa9b2b8)},{id:'exit',box:R(25,28,29-.25,29+.25,5,0,STEEL)}]};
export const TIDE=EXCHANGE; // 예전 이름 (economy-engine 등에서 쓰던 별칭)
export const localOf=(x,z)=>[x-X0,z-Z0];
export const worldOf=W;
export const distance=(a,b)=>Math.hypot(a.x-b[0],a.z-b[1]);
// 손전등을 든 경비 : 좁고 짧은 시야. 경보가 울리면 사방 45 m.
export const GUARD_SIGHT=Object.freeze({version:2,range:20,alarmRange:45,cosHalfAngle:.74,reactionMs:900});
export const CAMERA_SIGHT=Object.freeze({cosHalfAngle:.9,reactionMs:1100});
export function doorClosed(id,st={}){if(id==='gate')return !st.cctv;if(id==='vault')return !st.cctv||!!st.shutter;if(id==='exit')return !st.taken;return false;}
export function boxes(st){const out=EXCHANGE.walls.slice();for(const d of EXCHANGE.doors)if(doorClosed(d.id,st))out.push(d.box);return out;}
/** 바닥 높이 : 건물 밖이면 null (지형 그대로). */
export function floorAt(x,z){const [a,b]=localOf(x,z);if(a<-.05||a>30.05||b<-.05||b>34.05)return null;
 const r=EXCHANGE.ramp,l=EXCHANGE.landing,o=EXCHANGE.office2f;
 if(a>=r.a0&&a<=r.a1&&b>=r.b0&&b<=r.b1)return G+r.rise*Math.max(0,Math.min(1,(a-r.a0)/(r.a1-r.a0)));
 if(a>=l.a0&&a<=l.a1&&b>=l.b0&&b<=l.b1)return G+5;
 if(a>=o.a0&&a<=o.a1&&b>=o.b0&&b<=o.b1)return G+5;
 return G;}
export const inVault=(p)=>{const [a,b]=localOf(p.x,p.z),v=EXCHANGE.vaultRoom;return a>v.a0&&a<v.a1&&b>v.b0&&b<v.b1&&Math.abs(p.y-G)<2;};
// 경계에서 초 단위 반올림으로 등급이 달라지지 않도록 서버 밀리초 사용
export function contractScore({elapsed,bonus,alarm}){
 if(!Number.isSafeInteger(elapsed)||elapsed<0||!Number.isInteger(bonus)||bonus<0||bonus>EXCHANGE.cases.length||typeof alarm!=='boolean')return null;
 const full=bonus===EXCHANGE.cases.length;
 const rank=alarm?(full?'B':'C'):full&&elapsed<=240000?'S+':elapsed<=360000?'S':'A';
 if(rank==='S+'||rank==='S')return {rank,reward:rank==='S+'?600000:500000};
 const premium=rank==='A'?40000:0;
 return {rank,reward:EXCHANGE.reward+premium+bonus*EXCHANGE.caseReward};
}
// One low beam travels toward the entrance during each opening.
export function sweepPosition(t){
 const L=EXCHANGE.lasers,phase=((t%L.period)+L.period)%L.period;
 return phase<L.on?null:L.sweepFrom+(L.sweepTo-L.sweepFrom)*(phase-L.on)/(L.period-L.on);
}
export function laserOn(i,t){const L=EXCHANGE.lasers;return ((t-L.offset[i])%L.period+L.period)%L.period<L.on;}
export function cameraYaw(i,t){const c=EXCHANGE.cameras[i];return c[3]+c[4]*Math.sin(t/c[5]*Math.PI*2+i*1.7);}
export function cameraPos(i){const c=EXCHANGE.cameras[i],p=W(c[0],c[1]);return [p[0],G+c[2],p[1]];}
export function rayBox(o,d,box,max=Infinity,shrink=0){let near=0,far=max;const [x,z,w,l,h,bot=0]=box,sx=Math.min(shrink,Math.max(0,(w-.2)/2)),sz=Math.min(shrink,Math.max(0,(l-.2)/2)),lo=[x-w/2+sx,G+bot,z-l/2+sz],hi=[x+w/2-sx,G+bot+h,z+l/2-sz];for(let i=0;i<3;i++){if(Math.abs(d[i])<1e-8){if(o[i]<lo[i]||o[i]>hi[i])return null;}else{let a=(lo[i]-o[i])/d[i],b=(hi[i]-o[i])/d[i];if(a>b)[a,b]=[b,a];near=Math.max(near,a);far=Math.min(far,b);if(near>far)return null;}}return near;}
export function wallDistance(o,d,max,shrink=0,st){let n=max;for(const box of boxes(st)){const t=rayBox(o,d,box,n,shrink);if(t!==null)n=t;}return n;}
export function visible(a,b,shrink=0,st){const v=b.map((n,i)=>n-a[i]),len=Math.hypot(...v);return len<.001||wallDistance(a,v.map(n=>n/len),len,shrink,st)>=len-.05;}
/** 이동 판정용 : 벽 길이 방향은 0.45 m 씩 줄여 본다(모서리 스침 허용). 얇은 벽은 두께 0.2 m 까지만 줄인다. */
export const passable=(a,b,st)=>visible(a,b,.45,st);
export const guardEye=g=>[g.x,(g.y??G)+1.45,g.z];
export function guardSees(g,p,alarm=false,st){if(g.hp<=0||g.down)return false;const dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz);if(Math.abs(p.y-(g.y??G))>3.2)return false;return d<(alarm?GUARD_SIGHT.alarmRange:GUARD_SIGHT.range)&&(alarm||d<1.2||(Math.cos(g.yaw)*dx+Math.sin(g.yaw)*dz)/Math.max(1,d)>GUARD_SIGHT.cosHalfAngle)&&visible(guardEye(g),[p.x,p.y+1,p.z],0,st);}
export function cameraSees(i,t,p,st){if(st?.cctv)return false;const c=EXCHANGE.cameras[i],o=cameraPos(i),dx=p.x-o[0],dz=p.z-o[2],d=Math.hypot(dx,dz);if(d>c[6]||p.y>G+3.5)return false;const y=cameraYaw(i,t);return (Math.cos(y)*dx+Math.sin(y)*dz)/Math.max(.5,d)>CAMERA_SIGHT.cosHalfAngle&&visible(o,[p.x,p.y+1,p.z],0,st);}
/** 경비가 쓰러진 동료를 보는가 (같은 손전등 시야) */
export function guardSeesBody(g,b,st){if(g.hp<=0||g.down||g===b)return false;return guardSees(g,{x:b.x,y:(b.y??G)-.6,z:b.z},false,st);}
/** 뒤에서 기절시키기 : 1.9 m 안 · 경비 등 뒤(정면과 110° 이상) · 같은 층 */
export function canTakedown(g,p){if(g.hp<=0||g.down||p.car)return false;const dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz);if(d>1.9||d<.05||Math.abs(p.y-(g.y??G))>1.2)return false;return (Math.cos(g.yaw)*dx+Math.sin(g.yaw)*dz)/d<-.34;}
/** 시야 경계 (바닥 표시용) : 벽 모서리에서 끊기는 부채꼴 */
export function sightBoundary(g,alarm=false,segments=72,st,eye,range){range=range??(alarm?GUARD_SIGHT.alarmRange:GUARD_SIGHT.range);const half=alarm?Math.PI:Math.acos(GUARD_SIGHT.cosHalfAngle),o=eye||guardEye(g);return Array.from({length:segments+1},(_,i)=>{const a=g.yaw-half+2*half*i/segments,dir=[Math.cos(a),0,Math.sin(a)],r=Math.max(0,wallDistance(o,dir,range,-.045,st)-.025);return [o[0]+dir[0]*r,o[2]+dir[2]*r];});}
export function cameraBoundary(i,t,segments=40,st){const c=EXCHANGE.cameras[i],o=cameraPos(i),yaw=cameraYaw(i,t),half=Math.acos(CAMERA_SIGHT.cosHalfAngle),floor=[o[0],G+1,o[2]];return Array.from({length:segments+1},(_,k)=>{const a=yaw-half+2*half*k/segments,dir=[Math.cos(a),0,Math.sin(a)],r=Math.max(0,wallDistance(floor,dir,c[6],-.045,st)-.025);return [o[0]+dir[0]*r,o[2]+dir[2]*r];});}
