import {randomInt} from 'node:crypto';
import {EXCHANGE as EX,contractScore,distance,visible,wallDistance,floorAt,passable,GUARD_SIGHT,guardSees,cameraSees,guardSeesBody,canTakedown,inVault,localOf,worldOf} from './heist-layout.js';
// An isolated solo stealth session; money is exclusively settled by EconomyStore.
/* 2026-12-12 (Opus) 솔렌 다이아몬드 거래소 (블랙 타이드 대체)
   · 흐름 : 침투 → 2층 보안실 콘솔(CCTV 끄기 · 4칸 순서 기억) → 보안 게이트 · 금고문 열림 → 레이저 복도 → 금고 다이아몬드
            → 금고 비상문 열림 → 뒷골목 지급 차량 → 다운타운 밖 인계 지점.
   · 발각 : 경비 손전등 시야(20 m · 0.9초) · 카메라(1.1초) · 레이저 · 쓰러진 동료 발견 · 총소리 · 회로 실수 · CCTV 켜진 채 진열장 깨기.
     경보 → 사이렌 · 증원 3명(15초) · 60초 뒤 금고 셔터(다이아몬드를 못 꺼냈고 금고 밖이면 실패). 경보가 울려도 계속 진행할 수 있다.
   · 경비는 뒤에서 F 로 기절시킨다(서버가 거리 · 각도 · 들킴을 확인). 쓰러진 경비는 그대로 남는다.
   · 보상 : 주 목표 $120,000 + 진열장 4개 × $10,000. */
const RNG=()=>randomInt(1000000)/1000000;
const HZ={foot:16,car:65,burst:.6,
 shot:{range:70,spread:.012,near:20,dmgNear:34,dmgFar:20,interval:95},
 guard:{react:GUARD_SIGHT.reactionMs,fire:1300,dmg:8,walk:1.5,run:3.4,pause:2200,leash:34,
  hit:(d,moving,car)=>Math.max(.15,Math.min(.85,.92-d/110-(moving?.25:0)-(car?.15:0)))}};
const W=(a,b)=>worldOf(a,b);
function patrol(spec,i,pattern){
 if(!spec.route || ![[ ],[0,2],[2,3,5]][pattern].includes(i))return spec;
 const route=spec.route.slice().reverse();
 if(i===2&&pattern===2)route.push(...route.splice(0,2));
 const [[x,z],[tx,tz]]=route;
 return {...spec,route,at:route[0],yaw:Math.atan2(tz-z,tx-x)};
}
function record(r,now){
 const elapsed=(r.finishedAt??now)-r.began,bonus=r.cases.filter(Boolean).length;
 return {elapsed,bonus,alarm:r.alarm,entry:r.entry,pattern:r.pattern,detections:r.detections,mistakes:r.mistakes,
  splits:r.marks.map((v,i)=>v-(r.marks[i-1]??r.began)),...contractScore({elapsed,bonus,alarm:r.alarm})};
}
// Clip each observed movement segment against the two phases of the cycle.
// The moving beam is stationary in relative coordinates. A cycle reset is never swept.
function laserContact(r,p){
 const L=EX.lasers,q=r.p;
 const [x,z]=localOf(q.x,q.z),[endX,endZ]=localOf(p.x,p.z);
 if(Math.max(x,endX)<L.sweepTo-.18||Math.min(x,endX)>L.sweepFrom+.18||
    Math.max(z,endZ)<L.b0||Math.min(z,endZ)>L.b1)return false;
 const t0=q.at-r.began,t1=p.at-r.began,dt=t1-t0;
 if(dt<0)return false;
 const hit=(start,stop,from,to,below)=>{
  if(t1<start||t0>=stop)return false;
  let lo=dt?Math.max(0,(start-t0)/dt):0,hi=dt?Math.min(1,(stop-t0-.0001)/dt):1;
  function clip(v,d,min,max){
   if(Math.abs(d)<1e-9)return v>=min&&v<=max;
   const a=(min-v)/d,b=(max-v)/d;
   lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));return lo<=hi;
  }
  const velocity=(to-from)/(stop-start);
  return clip(z,endZ-z,L.b0,L.b1)&&clip(q.y-EX.y,p.y-q.y,-1.9,below)&&
   clip(x-from-velocity*(t0-start),endX-x-velocity*dt,-.16,.16)&&lo<=hi;
 };
 for(let base=Math.floor(t0/L.period)*L.period;base<=t1;base+=L.period){
  const open=base+L.on;
  for(const a of L.a)if(hit(base,open,a,a,1.47))return true;
  if(hit(open,base+L.period,L.sweepFrom,L.sweepTo,L.sweepHeight+.03))return true;
 }
 return false;
}
function guardOf(i,spec){const [x,z]=W(...spec.at);return {id:i,x,y:EX.y+(spec.f||0),z,yaw:spec.yaw,hp:100,down:false,spec,route:spec.route?spec.route.map(q=>W(...q)):null,leg:1,waitUntil:0,homeX:x,homeZ:z,homeYaw:spec.yaw,shotAt:0,seenAt:0,lastX:null,lastZ:null};}
function newCode(){return Array.from({length:4},()=>randomInt(3));}
const st=r=>({cctv:r.cctv,taken:r.taken,shutter:r.shutter});
export class Heists{
 constructor({clock=Date.now,capacity=24,fleet=[],patternOf=()=>randomInt(3),random=RNG}={}){this.clock=clock;this.capacity=capacity;this.fleet=fleet;this.patternOf=patternOf;this.random=random;this.runs=new Map();this.reservations=new Map();}
 reserve(uid){if(this.runs.has(uid))return;if(!this.reservations.has(uid)&&this.runs.size+this.reservations.size>=this.capacity)throw Error('지금은 혼잡해요. 잠시 후 다시 시도해 주세요.');this.reservations.set(uid,(this.reservations.get(uid)||0)+1);}
 release(uid){const n=this.reservations.get(uid)||0;if(n>1)this.reservations.set(uid,n-1);else this.reservations.delete(uid);}
 start(uid,a,position=null,armor=0){if(this.runs.get(uid)?.id===a.id)return;const now=this.clock();for(const [k,r]of this.runs)if(now-r.at>1800000)this.runs.delete(k);if(this.runs.size>=this.capacity)throw Error('지금은 혼잡해요. 잠시 후 다시 시도해 주세요.');
  const pattern=this.patternOf();this.runs.set(uid,{pattern,entry:null,marks:[],mistakes:0,detections:0,id:a.id,at:now,began:now,phase:'infiltrate',hp:100,armor:Math.max(0,Math.min(150,Math.floor(Number(armor)||0))),ammo:30,reloadAt:0,shotAt:0,
   alarm:false,alarmAt:0,alarmReason:'',cctv:false,taken:false,shutter:false,reinforced:false,cases:EX.cases.map(()=>false),invalid:false,seq:0,budget:3,speed:0,offAt:0,
   p:{x:position?.x??EX.start[0],y:position?.y??EX.y,z:position?.z??EX.start[1],car:false,at:now},guards:EX.guards.map((g,i)=>guardOf(i,patrol(g,i,pattern))),cams:EX.cameras.map(()=>0),code:newCode()});}
 get(uid,id){const r=this.runs.get(uid);return r&&(!id||r.id===id)?r:null;}
 fail(r,reason){r.invalid=true;r.phase='failed';r.reason=reason;}
 raise(r,why,x,z){const now=this.clock();if(!r.alarm||now-r.lastExposure>2500)r.detections++;r.lastExposure=now;if(!r.alarm){r.alarm=true;r.alarmAt=now;r.alarmReason=why;}for(const g of r.guards)if(!g.down&&g.hp>0&&g.lastX===null&&x!==undefined){g.lastX=x;g.lastZ=z;}}
 observe(uid,s){const r=this.get(uid);if(!r||['done','failed'].includes(r.phase))return;const now=this.clock(),p={x:s[0],y:s[1],z:s[2],car:!!s[4],yaw:s[3],at:now};if(![p.x,p.y,p.z].every(Number.isFinite))return;
  if(p.car&&this.fleet.length&&this.fleet[s[5]]!=='sports'){this.fail(r,'작전에는 지급 차량만 쓸 수 있어요.');return;}
  if(r.phase!=='escape'){
   /* 높이 : 건물 안은 바닥(1층 · 계단 · 2층) 기준, 밖은 지면. 지붕 위로 올라가거나 땅 밑으로 빠지면 끝 */
   const f=floorAt(p.x,p.z)??EX.y;
   if(p.y>f+2.6){this.fail(r,'이동할 수 없는 위치예요.');return;}
   if(p.y<f-2.4){this.fail(r,'작전 구역 밖으로 떨어졌어요 · 집결지에서 다시 도전하세요.');return;}
   const out=distance(p,EX.zone.center)>EX.zone.radius;
   if(out){r.offAt||=now;if(now-r.offAt>4000){this.fail(r,'작전 구역을 벗어났어요.');return;}}else r.offAt=0;}
  else r.offAt=0;
  if(r.p){const dt=(now-r.p.at)/1000,len=Math.hypot(p.x-r.p.x,p.y-r.p.y,p.z-r.p.z),max=p.car?HZ.car:HZ.foot;
   r.budget=Math.min(max*HZ.burst,Math.max(3,r.budget??3)+max*Math.max(0,dt));
   if(dt>30||len>r.budget){this.fail(r,'이동 또는 연결 상태를 확인하지 못했습니다.');return;}
   r.budget-=len;r.speed=dt>0?len/dt:r.speed;
   if(len>.05&&!p.car&&distance(p,EX.zone.center)<60&&!passable([r.p.x,r.p.y+.7,r.p.z],[p.x,p.y+.7,p.z],st(r))){this.fail(r,'막힌 통로를 통과한 이동입니다.');return;}
   if(!r.taken&&laserContact(r,p)){this.laserDeath(r);return;}
  }
  if(!r.entry&&!p.car){
   const [a,b]=localOf(p.x,p.z),[x,z]=localOf(r.p.x,r.p.z);
   if(a>=0&&a<=30&&b>=0&&b<=34)r.entry=x<=0?'정문':z>=34?'직원문':x>=30?'뒷문':null;
  }
  r.p=p;r.at=now;if(now-r.began>1800000)this.fail(r,'제한 시간 30분이 지났습니다.');}
 laserDeath(r){r.hp=0;r.armor=0;r.laserDeath=true;this.fail(r,'레이저 접촉');}
 hurt(r,n){const a=Math.min(r.armor,n);r.armor-=a;r.hp=Math.max(0,r.hp-(n-a));if(!r.hp){r.phase='failed';r.reason='전투불능 · 집결지에서 다시 도전하세요.';}}
 /* 경비 이동 : 곧장 가 보고, 막히면 x · z 한 축씩 미끄러진다. 층은 바꾸지 않는다 */
 step(r,g,tx,tz,speed,dt){const dx=tx-g.x,dz=tz-g.z,l=Math.hypot(dx,dz);if(l<.05)return true;const s=Math.min(l,speed*dt),S=st(r),y=g.y+.7;
  for(const [nx,nz] of [[g.x+dx/l*s,g.z+dz/l*s],[g.x+Math.sign(dx)*s,g.z],[g.x,g.z+Math.sign(dz)*s]]){
   if(Math.abs((floorAt(nx,nz)??EX.y)-g.y)>.6)continue;
   if(passable([g.x,y,g.z],[nx,y,nz],S)){g.yaw=Math.atan2(nz-g.z,nx-g.x);g.x=nx;g.z=nz;return l<=s+.01;}}
  return false;}
 tick(){const now=this.clock();for(const [uid,r]of this.runs){if(now-r.at>1800000){this.runs.delete(uid);continue;}if(['done','failed'].includes(r.phase))continue;if(!r.p)continue;if(now-r.p.at>30000){r.phase='failed';r.reason='연결이 끊겨 작업을 종료했습니다.';continue;}if(now-r.p.at>1500)continue;
   if(!r.taken&&now-r.p.at>250&&laserContact(r,{...r.p,at:now-200})){this.laserDeath(r);continue;}
   if(r.reloadAt&&now>=r.reloadAt){r.ammo=30;r.reloadAt=0;}
   const p=r.p,dt=Math.min(.25,(now-(r.tickAt||now))/1000),t=now-r.began,S=st(r);r.tickAt=now;
   // 경보 탈출 시 인계점까지 줄인 거리만큼 추격에서 멀어진다. 하차해도 유지.
   if(r.alarm&&r.taken&&(p.car||r.tail||distance(p,EX.car)>110)){
    const left=distance(p,EX.exit);
    r.tail??={gap:160,left,at:now};
    const q=r.tail;
    q.gap=Math.min(280,q.gap+q.left-left-(now-q.at)*.012);
    q.left=left;q.at=now;
    if(q.gap<=0){this.fail(r,'추격에 붙잡혔어요 · 인계 지점까지 거리를 줄이세요.');continue;}
   }
   /* 경보 뒤 : 증원 · 금고 셔터 */
   if(r.alarm&&!r.reinforced&&now-r.alarmAt>=EX.reinforceMs){r.reinforced=true;const n=r.guards.length;EX.reinforce.forEach((q,i)=>{const g=guardOf(n+i,{at:q,f:0,yaw:0,route:null});g.reinforcement=true;g.lastX=p.x;g.lastZ=p.z;r.guards.push(g);});}
   if(r.alarm&&!r.shutter&&now-r.alarmAt>=EX.shutterMs){r.shutter=true;if(!r.taken&&!inVault(p)){this.fail(r,'금고 셔터가 닫혔어요 · 집결지에서 다시 도전하세요.');continue;}}
   /* 카메라 */
   if(!r.cctv&&!p.car)EX.cameras.forEach((c,i)=>{if(cameraSees(i,t,p,S)){r.cams[i]||=now;if(now-r.cams[i]>=1100)this.raise(r,'감시 카메라에 찍혔어요',p.x,p.z);}else r.cams[i]=0;});
   const moving=(r.speed||0)>2.5;
   for(const g of r.guards){if(g.hp<=0||g.down)continue;
    if(!g.seenAt){
     if(r.alarm&&g.lastX!==null){/* 경보 : 마지막으로 본 곳으로 뛴다 (집에서 leash 안) */
      if(g.reinforcement||Math.hypot(g.lastX-g.homeX,g.lastZ-g.homeZ)<=HZ.guard.leash)this.step(r,g,g.lastX,g.lastZ,HZ.guard.run,dt);else g.yaw=Math.atan2(g.lastZ-g.z,g.lastX-g.x);}
     else if(!r.alarm){
      if(g.route){if(now<g.waitUntil){g.yaw+=Math.sin(now/600+g.id)*.02;}else{const q=g.route[g.leg%g.route.length];if(this.step(r,g,q[0],q[1],HZ.guard.walk,dt)){g.leg=(g.leg+1)%g.route.length;g.waitUntil=now+HZ.guard.pause;}}}
      else{const sw=g.spec.sway||.5,cyc=t/5200+g.id;g.yaw=g.homeYaw+Math.sin(cyc)*sw;if(g.spec.glance&&(t%14000)>11500)g.yaw=g.homeYaw+Math.PI;}}
     /* 쓰러진 동료를 보면 경보 */
     if(!r.alarm)for(const b of r.guards)if(b.down&&guardSeesBody(g,b,S)){this.raise(r,'쓰러진 경비가 발견됐어요',b.x,b.z);g.lastX=b.x;g.lastZ=b.z;break;}}
    if(p.car&&!r.alarm)continue;                       // 차 안에 있으면 들키지 않는다 (탈출 중 경보 없이 빠져나가기)
    const dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz),sees=guardSees(g,p,r.alarm,S);
    if(!sees){g.seenAt=0;continue;}
    g.yaw=Math.atan2(dz,dx);g.lastX=p.x;g.lastZ=p.z;if(!g.seenAt)g.seenAt=now;if(now-g.seenAt<HZ.guard.react)continue;
    this.raise(r,'경비에게 들켰어요',p.x,p.z);
    if(now-g.shotAt>HZ.guard.fire){g.shotAt=now;if(this.random()<HZ.guard.hit(d,moving,p.car)){this.hurt(r,HZ.guard.dmg);if(r.phase==='failed')break;}}}
  }}
 action(uid,m){const r=this.get(uid,m.run),now=this.clock();if(!r)return {error:'진행 중인 습격이 없습니다. 취소 후 다시 시작하세요.'};if(['done','failed'].includes(r.phase))return this.snapshot(uid);if(!r.p||now-r.p.at>1500)return {error:'멀티플레이 연결을 확인해 주세요.'};if(!Number.isSafeInteger(m.seq)||m.seq<=r.seq||m.seq>r.seq+10000)return this.snapshot(uid);r.seq=m.seq;
  const p=r.p,S=st(r),near=(q,y=EX.y,reach=2.6)=>!p.car&&distance(p,q)<reach&&Math.abs(p.y-y)<1.5&&visible([p.x,p.y+1.5,p.z],[q[0],y+1.7,q[1]],0,S);
  if(m.action==='reload'){if(!r.reloadAt&&r.ammo<30)r.reloadAt=now+1500;}
  else if(m.action==='shoot'){
   if(p.car||r.reloadAt||r.ammo<=0||now-r.shotAt<HZ.shot.interval)return this.snapshot(uid);let d=m.dir;if(!Array.isArray(d)||d.length!==3||!d.every(Number.isFinite)||Math.abs(Math.hypot(...d)-1)>.02)return this.snapshot(uid);
   r.ammo--;r.shotAt=now;
   const SP=HZ.shot.spread*(r.speed>2.5?1.6:1),j=[0,1,2].map(()=>(this.random()*2-1)*SP);d=d.map((n,i)=>n+j[i]);const dl=Math.hypot(...d);d=d.map(n=>n/dl);
   const o=[p.x,p.y+1.4,p.z],max=wallDistance(o,d,HZ.shot.range,0,S);let hit=null,at=max;
   for(const g of r.guards){if(g.hp<=0||g.down)continue;const v=[g.x-o[0],g.y+1-o[1],g.z-o[2]],tt=v.reduce((s,n,i)=>s+n*d[i],0);if(tt<0||tt>at)continue;if(v.reduce((s,n,i)=>s+(n-d[i]*tt)**2,0)<.65**2){hit=g;at=tt;}}
   if(hit){const k=Math.max(0,Math.min(1,(at-HZ.shot.near)/(HZ.shot.range-HZ.shot.near))),dmg=Math.round(HZ.shot.dmgNear+(HZ.shot.dmgFar-HZ.shot.dmgNear)*k);hit.hp=Math.max(0,hit.hp-dmg);hit.lastX=p.x;hit.lastZ=p.z;}
   /* 총소리 : 50 m 안의 경비가 알아채고 경보 */
   for(const g of r.guards)if(g.hp>0&&!g.down&&Math.hypot(g.x-p.x,g.z-p.z)<50){g.lastX??=p.x;g.lastZ??=p.z;}this.raise(r,'총소리가 났어요',p.x,p.z);
  }else if(m.action==='takedown'){const g=r.guards[m.guard|0];if(g&&!g.seenAt&&canTakedown(g,p)&&visible([p.x,p.y+1,p.z],[g.x,g.y+1,g.z],0,S)){g.down=true;g.hp=0;g.downAt=now;}}
  else if(m.action==='terminal'&&r.phase==='infiltrate'&&near(EX.terminal,EX.terminalY)){r.marks.push(now);r.phase='security';}
  else if(m.action==='puzzle'&&r.phase==='security'&&near(EX.terminal,EX.terminalY,3.2)){if(now<r.retryAt)return this.snapshot(uid);if(Array.isArray(m.code)&&JSON.stringify(m.code)===JSON.stringify(r.code)){r.marks.push(now);r.phase='vault';r.cctv=true;}else{r.mistakes++;r.retryAt=now+3000;this.raise(r,'보안 회로를 잘못 건드렸어요',p.x,p.z);r.code=newCode();}}
  else if(m.action==='take'&&r.phase==='vault'&&!r.taken&&near(EX.vault,EX.y,2.8)){r.marks.push(now);r.taken=true;r.phase='escape';}
  else if(m.action==='case'&&['infiltrate','security','vault','escape'].includes(r.phase)){const i=m.case|0,q=EX.cases[i];if(q&&!r.cases[i]&&near(q,EX.y,2.4)){r.cases[i]=true;if(!r.cctv)this.raise(r,'진열장 경보가 울렸어요',p.x,p.z);}}
  else if(m.action==='exit'&&r.phase==='escape'&&distance(p,EX.exit)<10&&Math.abs(p.y-EX.exitY)<3){r.marks.push(now);r.phase='done';r.finishedAt=now;}
  return this.snapshot(uid);
 }
 snapshot(uid){const r=this.get(uid);if(!r)return null;const now=this.clock();return {laserDeath:!!r.laserDeath,score:record(r,now),gap:r.tail?Math.max(0,Math.ceil(r.tail.gap)):null,retryIn:Math.max(0,(r.retryAt||0)-now),visibilityVersion:GUARD_SIGHT.version,layout:EX.id,id:r.id,phase:r.phase,hp:r.hp,armor:r.armor,ammo:r.ammo,reloading:r.reloadAt>now,
  alarm:r.alarm,alarmReason:r.alarmReason,shutterIn:r.alarm&&!r.shutter?Math.max(0,Math.ceil((EX.shutterMs-(now-r.alarmAt))/1000)):0,shutter:r.shutter,cctv:r.cctv,taken:r.taken,cases:r.cases.slice(),bonus:r.cases.filter(Boolean).length,
  reason:r.reason||'',seconds:Math.floor(((r.finishedAt??now)-r.began)/1000),t:now-r.began,seq:r.seq,code:r.phase==='security'?r.code:null,offZone:!!r.offAt,reinforced:r.reinforced,
  cams:r.cams.map(v=>!!v),guards:r.guards.map(g=>({id:g.id,x:+g.x.toFixed(2),y:+g.y.toFixed(2),z:+g.z.toFixed(2),yaw:+g.yaw.toFixed(3),hp:g.hp,down:g.down,alert:!!g.seenAt,flash:now-g.shotAt<180,moving:!g.down&&g.hp>0&&(r.alarm||!!g.route&&now>=g.waitUntil)}))};}
 proof(uid,id){const r=this.get(uid,id);return r?{id:r.id,finishedAt:r.finishedAt,valid:!r.invalid&&r.phase==='done'&&r.hp>0,seconds:Math.ceil((r.finishedAt-r.began)/1000),...record(r,this.clock())}:null;}
 clear(uid,id){if(this.get(uid,id))this.runs.delete(uid);}
}
