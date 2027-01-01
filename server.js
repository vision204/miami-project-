import{aurelisPrivate}from'./aurelis-privacy.js';
import {SpeedRacing,RaceLedger} from './speed-racing.js';
import {sanitizeTierBadge} from './tier-badges.js';
import {sanitizeSerial} from './limited-serial.js';   // 2026-11-20 한정판 뒷범퍼 시리얼
import {CombatSecurity} from './combat-security.js';
import {ConnectionLimits} from './connection-limits.js';
import {AbuseGuard} from './abuse-guard.js';   // 2026-11-28 디도스 · 남용 대비 (IP 벌점 · 차단 · 과부하 때 새 접속 잠깐 막기)
import {Bombing} from './bombing.js';
import {FighterFlares} from './fighter-flares.js';
import fs from 'node:fs';
/* =====================================================================
   MIAMI 멀티플레이 중계 서버
   ---------------------------------------------------------------------
   같은 방의 위치·전투 이벤트를 중계하고 10초 수명의 채팅을 처리한다.
   도시 물리·충돌·전투는 브라우저에서 돈다. 골프의 발판·차례·공·타수는 서버가 판정한다.

   왜 이렇게 만들었나
   - 도시 생성이 완전히 결정론적이라(같은 시드 = 같은 도시) 맵을 보낼 필요가 없다.
     좌표만 주고받으면 서로 같은 건물 앞에 서 있게 된다.
   - 서버가 물리를 돌리면 32종 차량 물리를 서버에도 옮겨야 하는데, 친구 몇 명이
     같이 타는 규모에 그 복잡도는 과하다. 대신 '남을 밀어낼 수는 없다'
     (남의 차는 내 화면에서 통과한다) — 이건 의도한 한계다.

   실행
     npm install && npm start          (로컬 : ws://localhost:8080)
     Render 에서는 PORT 를 환경변수로 준다.
   ===================================================================== */
import http from 'http';
import { WebSocketServer } from 'ws';
import { RoomChat } from './chat.js';
import {ChatReports,FirestoreReports} from './chat-reports.js';
import { Sports } from './sports.js';
import { GolfRanks } from './golf-ranks.js';   // 2026-11-02 Opus · 클럽하우스 골프 랭킹보드
import { Friends, validUid } from './friends.js';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { createEconomyHttp } from './economy-http.js';

const PORT = process.env.PORT || 8080;

/* 배포된 서버가 어느 버전인지 확인하는 표시.
   https://<주소>/stats 를 열어 "pvp":true 가 보이면 PvP 서버가 돌고 있는 것이다.
   안 보이면 GitHub 의 server.js 가 아직 옛 파일이거나 Render 가 재배포를 안 한 것이다. */
const BUILD='claude-world-20270102-1';
// const BUILD_PREV18 = 'auvx7-20261204-1';
// const BUILD_PREV17 = 'auvex-auth-20261203-1';
// const BUILD_PREV16 = 'face-20261121-2';   // 2026-11-21 23:30 : 확인 필요 주문 10분 정리(만료 → FAILED · 1회 구매 자리 풀기 / 승인 완료 → 지급), 결제 안 된 주문은 내역에서 숨김
// const BUILD_PREV15 = 'face-20261121-1';   // 2026-11-21 : 옷장 애니풍 표정 구매 buy.face · 한정판 SVR-67 가격 15,000원 · 실결제 승인 멈춤 진단(토스 거절 사유 기록 · 일시 오류 자동 재승인 · 확정 거절은 FAILED)
// const BUILD_PREV14 = 'nwgolf-20261120-1';
// const BUILD_PREV13 = 'nw-public-20261119-1';   // 2026-11-19 : 위치 올려 보내기 32바이트 묶음(upBin) 추가
// const BUILD_PREV12 = 'new-cars-20261118-1';
// const BUILD_PREV11 = 'fish-mma-20261118-1';
// const BUILD_PREV10 = 'tz-vortice-20261108-1';
// const BUILD_PREV9 = 'estate-opts-20261107-4';
// const BUILD_PREV8 = 'estate-opts-20261107-3';
// const BUILD_PREV7 = 'estate-opts-20261107-2';
// const BUILD_PREV6 = 'estate-opts-20261107-1';
// const BUILD_PREV5 = 'estates-20261107-1';
// const BUILD_PREV4 = 'breach-20261104-1';
// const BUILD_PREV3 = 'golf-sets-20261103-1';
// const BUILD_PREV2 = 'golf-rank-20261102-1';
// const BUILD_PREV = 'combined-release-20261102-2';
// const BUILD_OLD = 'basketball-pads-1';           // 2026-10-03 : compact binary snapshots (older builds: war-1)

/* 접속을 허용할 출처. 비워 두면 전부 허용(로컬 개발용).
   Render 대시보드에서 ALLOWED_ORIGINS 환경변수로 지정한다.
   예: https://smm2online.com,https://www.smm2online.com,http://localhost:8765 */
const ALLOWED = (process.env.ALLOWED_ORIGINS || '')
  .split(',').map(s => s.trim()).filter(Boolean);

const LIMITS = {
  ROOMS: 50,            // 동시에 열 수 있는 방
  PER_ROOM: 120,        // 방 하나에 들어갈 수 있는 인원 (가까운 사람만 보내므로 크게 잡아도 된다)
  MSG_BYTES: 2048,      // 한 메시지 최대 크기
  RATE: 40,             // 초당 최대 메시지 수
  IDLE_MS: 25000,       // 이 시간 동안 조용하면 끊는다
  TICK_HZ: 20,          // 스냅샷 전송 주기
  NAME_MAX: 16,
  NEAR_M: 1000,         // 이 거리 안의 사람만 스냅샷에 넣는다 (클라이언트는 900 m 까지 그린다)
  FRIEND_EVERY: 20,     // 친구 위치는 20틱(=1초)에 한 번
};

/* ---------------------------------------------------------------------
   로그인 확인 — Firebase ID 토큰을 구글 공개키로 검사한다
   --------------------------------------------------------------------- */
const FB_PROJECT = process.env.FIREBASE_PROJECT_ID || 'smm2-505da';
const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
async function verifyUid(token){
  /* 로컬 시험 전용 : MIAMI_TEST_AUTH=1 일 때만 'test:<uid>' 를 받는다. Render 에는 이 변수를 넣지 마세요. */
  if (process.env.MIAMI_TEST_AUTH === '1' && String(token).startsWith('test:')) { const u = String(token).slice(5); return validUid(u) ? {uid:u,expiresAt:Date.now()+300000} : null; }
  const { payload } = await jwtVerify(String(token || ''), JWKS, { issuer: 'https://securetoken.google.com/' + FB_PROJECT, audience: FB_PROJECT });
  return validUid(payload.sub) ? {uid:payload.sub,expiresAt:payload.exp*1000} : null;
}
const friends = new Friends();

/* ---------------------------------------------------------------------
   상태
   --------------------------------------------------------------------- */
// Seats are indexed by the on-wire fleet. Driver occupies seat zero.
const rideLayout=[[5,5.57],[4,5.47],[2,5.53],[4,5.77],[4,5.27],[4,5.6],[5,5.73],[5,5.76],[5,6],[5,5.92],[5,5.61],[5,5.74],[5,6.9],[2,6.11],[5,5.89],[5,8.7],[5,9.1],[5,7.01],[5,7.22],[2,5.62],[2,5.7],[2,5.78],[2,5.57],[2,5.66],[2,5.65],[2,5.74],[2,5.77],[2,5.69],[2,5.59],[2,5.69],[2,5.67],[5,5.63],[2,5.76],[2,5.78],[2,5.44],[2,5.5],[2,5.82],[2,5.57],[2,5.49],[2,5.64],[2,5.63],[2,5.62],[2,5.63],[2,5.57],[2,5.6],[2,5.57],[2,5.6],[2,5.57],[2,5.63],[5,5.57],[5,5.6],[5,5.57],[5,5.6],[5,5.57],[5,5.63],[2,5.6],[2,5.63],[2,5.55],[2,5.63],[2,5.62],[2,5.55],[2,5.58],[2,5.58],[2,5.63],[2,5.58],[5,5.62],[5,5.63],[5,5.7],[5,5.73],[5,5.92],[5,5.41],[1,6.1],[1,5.9],[1,5.6],[1,5.2],[2,5.6],[2,5.75],[2,5.7],[2,5.75],[2,5.45],[2,5.65],[4,5],[5,5.75],[5,5.58],[4,5.28],[2,5.57],[2,5.67],[2,5.64],[2,5.75],[5,5.8],[5,5.75],[5,5.95],[2,5.56],[2,5.61],[2,5.7],[2,5.77],[2,7.15],[2,7.05],[0,6.95],[0,8.2],[0,9.8],[0,11.1],[2,4.22],[2,4.35],[2,4.53],[2,4.34],[2,4.4],[2,4.45],[2,4.45],[2,4.4],[2,4.53],[2,4.38],[2,4.5],[2,4.4],[2,5.73],[2,5.79],[2,5.65],[0,7.8],[0,9.8],[0,11.3],[0,10],[0,10.9],[0,11.7],[0,11],[0,11.4],[0,4.95],[0,6.6],[0,8],[0,8.9],[0,15.3],[5,7.45],[5,7.65],[2,7.15],[2,6.7],[5,8.2],[2,7.35],[1,4.95],[0,11.7],[0,42.3],[0,32.3],[5,8],[5,6.6],[2,6.6],[2,6.8],[2,5.58],[2,5.56],[2,5.53],[2,5.55],[5,5.48],[5,5.69],[5,5.83],[2,5.65],[5,5.66],[5,5.42],[4,5.23],[5,5.72],[5,5.61],[5,5.51],[5,5.45],[5,5.64],[5,5.88],[5,5.58],[5,5.67],[5,5.68],[4,5.29],[5,5.79],[5,5.71],[5,5.55],[2,5.29],[4,5.33],[5,5.73],[4,5.26],[4,4.66],[5,5.81],[2,5.9],[5,5.56],[4,5.72],[5,5.45],[5,5.75],[5,6.01],[5,5.95],[5,5.85],[5,5.73],[5,5.66],[4,4.99],[4,5.28],[2,5.01],[5,5.78],[4,5.09],[4,5.09],[5,5.64],[5,5.75],[5,5.9],[5,5.73],[4,5.3],[5,5.62],[5,5.73],[5,5.4],[5,5.65],[5,5.81],[5,5.88],[2,5.72],[5,5.75],[5,5.85],[2,5.85],[2,5.85],[5,5.88],[4,5.05],[2,5.45],[2,5.52],[2,5.54],[2,5.61],[2,5.59],[2,5.63],[2,5.65],[2,5.73],[2,5.6],[2,5.58],[2,5.55],[2,5.56],[2,5.66],[2,5.58],[2,5.67],[2,5.53],[2,5.75],[2,5.61],[2,5.67],[2,5.59],[2,5.56],[2,5.73],[2,5.75],[2,5.48],[2,5.7],[2,5.6],[2,5.45],[2,5.58],[2,5.6],[2,5.4],[2,5.57],[2,5.56],[2,5.73],[2,5.78],[2,5.65],[2,5.75],[0,6],[0,21.3],[0,5.05],[0,4.5],[0,4.95],[0,7.3],[0,37.3],[0,12.9],[0,10.6],[0,11.7],[0,16.8],[0,10.9],[0,12.1],[0,10.6],[0,11.1],[0,9.9],[0,12],[0,11.5],[0,11.2],[0,11.3],[0,11.2],[0,10.5],[0,12.4],[0,11.6],[0,11.5],[2,7],[5,6.2],[2,5.7],[2,5.68],[2,5.65],[2,5.62],[2,5.7],[2,5.55],[2,6.06],[2,5.81],[2,5.81],[5,5.63],[5,5.63],[5,5.63],[1,6.1],[2,4.36],[2,4.4],[5,5.95],[2,5.66],[2,5.66],[2,5.78],[5,5.79],[5,5.7],[2,5.47],[2,6.75],[0,9.6],[2,5.52],[2,5.52],[2,5.61],[2,5.7],[2,5.63],[2,5.59],[2,5.63],[2,5.66],[2,5.66],[2,5.66],[2,5.61],[5,6.29],[2,5.64],[2,5.68],[0,12.5],[2,5.6],[2,5.64],[2,5.64],[2,5.65],[2,4.45],[2,4.45],[2,5.64],[2,5.71],[2,5.71],[2,5.58],[2,5.81],[2,5.64],[5,6.44],[2,5.68],[2,5.67]];
function dismount(p,reason=''){
 const d=p.rideHost;
 if(d){d.riders?.delete(p.id);p.rideHost=null;p.rideSeat=0;}
 if(reason&&p.ws.readyState===1)send(p.ws,{t:'ride',reason});
}
function clearCabin(d){
 for(const q of d.riders?.values()||[])dismount(q,'운전자가 내렸어요.');
 d.riders?.clear();
}
function checkCabin(p,now){
 const blocked=!p.ready||p.indoorSpawn||aurelisPrivate(p)||!!(p.s[7]&(16|128))||!p.s[9];
 if(p.riders?.size&&(blocked||!p.s[4]||p.rideKind!==p.s[5]))clearCabin(p);
 const d=p.rideHost;
 if(d&&(blocked||p.s[4]||now-d.stateAt>3500||
    now-p.rideStart>1500&&Math.hypot(p.s[0]-d.s[0],p.s[2]-d.s[2])>Math.max(45,d.s[6]*1.7)))dismount(p,'동승이 종료됐어요.');
}
function requestSeat(p,room,m,now){
 if(m.leave){dismount(p);return;}
 const d=room.get(m.id),fail=reason=>send(p.ws,{t:'ride',reason});
 if(now-(p.lastBoard||0)<350)return;
 p.lastBoard=now;
 if(!d||d===p||!d.s[4]||p.s[4]||p.rideHost||d.rideHost||[p,d].some(x=>!x.ready||!x.uid||now-x.stateAt>2000||x.indoorSpawn||
   x.s[7]&(16|128)||!x.s[9]||aurelisPrivate(x)||sports.protected(x)))return fail('현재 동승할 수 없어요.');
 const [count,radius]=rideLayout[d.s[5]]||[0,0];
 if(!count||Math.hypot(p.s[0]-d.s[0],p.s[2]-d.s[2])>radius||Math.abs(p.s[1]-d.s[1])>4)return fail('차량 가까이에서 다시 시도하세요.');
 d.riders??=new Map();let seat=1;
 const used=new Set([...d.riders.values()].map(r=>r.rideSeat));
 while(used.has(seat))seat++;
 if(seat>=count)return fail('빈자리가 없어요.');
 d.rideKind=d.s[5];d.riders.set(p.id,p);p.rideHost=d;p.rideSeat=seat;p.rideStart=now;
 send(p.ws,{t:'ride',id:d.id,seat,count});
}

function validActorPose(peer,a){
  if(!Array.isArray(a)||![10,29,22,18,24].includes(a.length)||!a.every(Number.isSafeInteger)||
    a[0]<0||a[0]>4294967295||Math.abs(a[2])>500000||Math.abs(a[4])>3200||
    a[5]<0||a[5]>6300||a[6]<0||a[6]>2500||a[7]<0||a[7]>12863||a[8]<0||a[8]>100||
    a[9]<0||a[9]>500||a.slice(10).some(v=>Math.abs(v)>32767))return false;
  if(a.length===18&&(a[16]<0||a[16]>6||Math.abs(a[17])>1||a[11]<1||a[11]>1500||a[10]<0||a[10]>a[11]||a.slice(12).some(v=>Math.abs(v)>3200)))return false;
  if(a.length===24&&(a[22]<0||a[22]>6||a[23]<0||a[23]>2))return false;
  const x=a[1]/100,z=a[3]/100;
  if((peer.s[0]-x)**2+(peer.s[2]-z)**2>190**2||Math.abs(peer.s[1]-a[2]/100)>90)return false;
  return true;
}
// A hit changes the pose source immediately. No rewards or hit validation depend on pose data.
function actorHit(room,peer,id,now){
 if(!peer.crowd||!peer.uid||peer.indoorSpawn)return;
 const owners=room.crowdOwners??=new Map();
 if(owners.size<8192||owners.has(id))owners.set(id,{id:peer.id,t:now});
}
const rooms = new Map();
const abuseGuard=new AbuseGuard(),connectionLimits=new ConnectionLimits({guard:abuseGuard}),socketPeers=new WeakMap();   // roomId -> Map(id -> peer)
const chat = new RoomChat((roomId, message) => { const room=rooms.get(roomId); if(room)broadcast(room,message); });
setInterval(() => chat.tick(), 50).unref();
const sports = new Sports(rooms,send,broadcast);
setInterval(()=>sports.tick(),100).unref();
let nextId = 1;

const roomOf = (id) => {
  let r = rooms.get(id);
  if (!r){ r = new Map(); rooms.set(id, r); }
  return r;
};

const sanitizeName = (s) =>
  String(s == null ? '' : s).replace(/[\x00-\x1f<>]/g, '').trim().slice(0, LIMITS.NAME_MAX)
  || '플레이어';

const sanitizeRoom = (s) =>
  (String(s == null ? '' : s).match(/[A-Za-z0-9_-]{1,24}/) || ['lobby'])[0];

const num = (v, lo, hi) => {
  const n = +v;
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : 0;
};

/* ---------------------------------------------------------------------
   HTTP (Render 헬스체크 + 상태 확인용)
   --------------------------------------------------------------------- */
import {npcDrop} from './npc-cash.js';
const economy = createEconomyHttp({allowed:ALLOWED,projectId:FB_PROJECT,huntProof:(uid,id)=>combat.huntProof(uid,id),cueProof:(uid,id)=>sports.cue.proof(uid,id),onAccount:(uid,a,cmd)=>{for(const room of rooms.values())for(const p of room.values())if(p.uid===uid){const priorArmor=p.access?.property?.armor||0;p.access=a;if(!combat.init(p).armorInitialized){p.life.armor=Math.max(0,a.property?.armor||0);p.life.armorInitialized=true;}if(cmd?.type==='buy.armor'||cmd?.type==='commerce.claim'&&(a.property.armor||0)>priorArmor){combat.init(p).armor=a.property.armor;send(p.ws,combat.snapshot(p));}else if(p.life.armor>(a.property.armor||0)){p.life.armor=a.property.armor||0;send(p.ws,combat.snapshot(p));}}},observe:(uid,dropId)=>{for(const room of rooms.values())for(const p of room.values())if(p.uid===uid&&p.ready&&Date.now()-(p.stateAt||0)<5000)return {npcDrop:dropId?p.npcDrops?.get(dropId):undefined,x:p.s[0],y:p.s[1],z:p.s[2],car:!!p.s[4],kind:p.s[5],speed:p.s[6],flags:p.s[7],hp:p.s[9],at:p.stateAt};return null;}});
const reportRepo=new FirestoreReports(()=>economy.moderationBackend()),chatReports=new ChatReports({chat,repo:reportRepo,send,peers:()=>[...rooms.values()].flatMap(r=>[...r.values()])});
setInterval(()=>{chatReports.prune();reportRepo.cleanup().catch(()=>{});},60000).unref();
const combat=new CombatSecurity({catalog:JSON.parse(fs.readFileSync(new URL('./economy-catalog.json',import.meta.url))),rules:JSON.parse(fs.readFileSync(new URL('./combat-catalog.json',import.meta.url))),account:uid=>economy.securityAccount(uid)});
const speedRacing=new SpeedRacing({rooms,send,broadcast,ledger:new RaceLedger(()=>economy.moderationBackend()),blocked:p=>sports.protected(p)||economy.heistProtected(p.uid)});
setInterval(()=>speedRacing.tick(),100).unref();
const golfRanks=new GolfRanks(()=>economy.moderationBackend(),{send});
const bombing=new Bombing({fleet:JSON.parse(fs.readFileSync(new URL('./economy-catalog.json',import.meta.url),'utf8')).fleet,send,broadcast,protectedPeer:p=>sports.protected(p)||economy.heistProtected(p.uid)||speedRacing.protected(p)});
const flares = new FighterFlares();
const fighterPrices = new Map(combat.catalog.vehicles.map(k => [k.id, k.price]));
setInterval(()=>bombing.tick(rooms),50).unref();
setInterval(()=>{economy.heistTick();economy.fishingTick();},100).unref();
const server = http.createServer(async (req, res) => {
  if(abuseGuard.httpBlocked(connectionLimits.ip(req),req,res))return;
  if(await economy.handle(req,res))return;
  if (req.url === '/healthz'){ res.writeHead(200); res.end('ok'); return; }
  if (req.url === '/stats'){
    const body = JSON.stringify({
      /* build/pvp 는 '지금 돌고 있는 서버가 새 버전인지' 확인하는 표시다.
         브라우저로 /stats 를 열어서 pvp:true 가 보이면 PvP 서버가 맞다. */
      build: BUILD, golfRanks:1, aurelisPrivacy:1, speedRacing:1, tierBadges:1, chatReports:1, security:1, boxing:1, mma:1, billiards:1, bombing:1, bombFX:2, bombView:1800, fighterTiers:1, heists:1, worldJoin:1,crowd:1,crowdV2:1,seats:1,motionV2:true, snapshotBackpressure:true, basketball: true, golf: true, sportsPads: true, sp: true, war: true, pvp: true, chat: true, friends: true, rank: true, bin: true, ctune: true, nearM: LIMITS.NEAR_M,
      /* 스냅샷으로 나간 양 (서버가 켜진 뒤 누적). json 은 옛 화면에 보낸 양이다. */
      snapMB: { bin: +(OUT.bin / 1048576).toFixed(2), json: +(OUT.json / 1048576).toFixed(2) },
      snapshotSkips:OUT.skipped,economy:economy.status(),guard:abuseGuard.status(),
      rooms: [...rooms].map(([id, r]) => ({ id, players: r.size })),
      total: [...rooms.values()].reduce((a, r) => a + r.size, 0),
      uptimeSec: Math.round(process.uptime()),
    });
    res.writeHead(200, { 'Content-Type': 'application/json',
                         'Access-Control-Allow-Origin': '*' });
    res.end(body);
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('OK\n');
});

server.requestTimeout=15000;server.headersTimeout=10000;server.maxRequestsPerSocket=200;
const wss = new WebSocketServer({
  server,
  maxPayload: LIMITS.MSG_BYTES,
  clientTracking:true,
  verifyClient: (info, done) => {
    if(!connectionLimits.admit(info.req))return done(false,429,'connection limit');
    if (!ALLOWED.length) return done(true);
    const o = info.origin || '';
    done(ALLOWED.includes(o), 403, 'origin not allowed');
  },
});

/* ---------------------------------------------------------------------
   연결
   --------------------------------------------------------------------- */
wss.on('connection', (ws, req) => {
  connectionLimits.add(ws,req);ws.once('close',()=>connectionLimits.drop(ws));ws.once('error',()=>connectionLimits.drop(ws));
  const url = new URL(req.url, 'http://x');
  const roomId = sanitizeRoom(url.searchParams.get('room') || 'lobby');

  if (!rooms.has(roomId) && rooms.size >= LIMITS.ROOMS){
    ws.close(1013, 'too many rooms'); return;
  }
  const room = roomOf(roomId);
  if (room.size >= LIMITS.PER_ROOM){ ws.close(1013, 'room full'); return; }

  const peer = {
    id: nextId++,
    ws, roomId,
    name: sanitizeName(url.searchParams.get('name')),
    crowd: url.searchParams.get('crowd')==='1',
    motion: url.searchParams.get('motion') === '1',
    bin: url.searchParams.get('bin') === '1',   // 새 화면만 압축 스냅샷을 받는다 (옛 화면은 예전 JSON 그대로)
    known: new Map(),
    /* 0:x 1:y 2:z 3:yaw 4:차량탑승 5:색 6:속도
       7:flags(1앉기 2공중 4조준 8발사 16사망 32무적) 8:무기 9:체력 */
    s: [0, 0, 0, 0, 0, 0, 0, 0, 0, 100],
    look: null,                   // 캐릭터 외형 (팔레트 번호 배열)
    ctune: null,                  // 탄 차 튜닝 (숫자 배열, 튜닝 샵 2026-10-08)
    uid: null, friends: new Set(),  // 로그인 확인 뒤 채운다
    seen: Date.now(),
    count: 0, window: Date.now(), bad: 0, overSec: 0,
  };
  // Only current outdoor coordinates can be used for an arrival.
  function arrival(wait){
    const active=[],time=Date.now();let starting=false;
    for(const p of room.values()){
      if(p===peer||p.ws.readyState!==1)continue;
      if(!p.ready){if(!p.waiting&&time-p.connectedAt<12000)starting=true;continue;}
      if(time-p.stateAt>3500||p.indoorSpawn||p.s[7]&(128|16)||aurelisPrivate(p))continue;
      active.push([p.s[0],p.s[2]]);
    }
    if(!active.length)return wait&&starting?{wait:true}:{random:true};
    const i=Math.floor(Math.random()*active.length);
    return {anchor:active[i]};
  }
  const initial=arrival(true);peer.ready=false;peer.waiting=!!initial.wait;
  peer.connectedAt=Date.now();socketPeers.set(ws,peer);room.set(peer.id, peer);

  send(ws, { t: 'welcome', bombing:1, upBin:1, svrSerial:1, id: peer.id, room: roomId, hz: LIMITS.TICK_HZ, spawn: initial, worldJoin:1,crowd:1,crowdV2:1,seats:1 });
  send(ws, {t:'chat_state', messages:chat.snapshot(roomId), serverNow:Date.now()});
  /* 새로 들어온 사람에게 기존 인원의 이름을 먼저 알려준다.
     (예전에는 이걸 별도 connection 핸들러 + setTimeout 으로 했는데,
      두 명이 동시에 들어오면 join 이 중복으로 갔다) */
  for (const p of room.values())
    if (p.id !== peer.id){
      send(ws, { t: 'join', id: p.id, name: p.name });
      if (p.look) send(ws, { t: 'look', id: p.id, v: p.look });
      if (p.ctune) send(ws, { t: 'ctune', id: p.id, v: p.ctune });
    }
  broadcast(room, { t: 'join', id: peer.id, name: peer.name }, peer.id);

  ws.on('message', (buf, isBinary) => {
    peer.seen = Date.now();
    /* 초당 메시지 수 제한 — 한 명이 서버를 독차지하지 못하게 */
    const now = Date.now();
    if (now - peer.window > 1000){ if(peer.count>LIMITS.RATE)peer.overSec=(peer.overSec||0)+1;else peer.overSec=Math.max(0,(peer.overSec||0)-1); peer.window = now; peer.count = 0; }
    if (++peer.count > LIMITS.RATE){
      /* 2026-11-28 : 한도를 크게 넘기거나 오래 넘기면 끊고 그 IP 에 벌점 (계속하면 10분 차단) */
      if(peer.count===LIMITS.RATE*4||peer.overSec>=6){const ip=connectionLimits.ipOf(ws);abuseGuard.strike(ip,4);peer.overSec=0;ws.close(1008,'rate');}
      return;
    }

    let m;
    if (isBinary){ m = readUpState(buf); if (!m) return; }   // 2026-11-19 : 내 위치(s)를 32바이트 묶음으로 받는다 (JSON 의 약 1/3)
    else { try { m = JSON.parse(buf); } catch { if(++peer.bad%25===0)abuseGuard.strike(connectionLimits.ipOf(ws),2); if(peer.bad>=100)ws.close(1008,'bad'); return; } }
    if (!m || typeof m !== 'object') return;
    if(['warfx','ped','sp','pp','died','ev'].includes(m.t)&&!peer.uid)return;

    if(aurelisPrivate(peer)&&['hit','warfx','ped','sp','pp','died','ev','bomb','bombnpc','hunt_hit','golf','basket','boxing','cue','speedrace'].includes(m.t))return;
    if(m.t==='ride'){requestSeat(peer,room,m,now);return;}
    if(m.t==='crowd'){
      // Visual state only. Damage, death, cash and rewards stay on the verified event paths.
      if(!peer.uid||!peer.ready||peer.indoorSpawn||(peer.s[7]&128)||aurelisPrivate(peer)||
         now-peer.stateAt>2000||now-(peer.crowdAt||0)<59||!Array.isArray(m.a)||m.a.length>26)return;
      peer.crowdAt=now;
      const owners=room.crowdOwners??=new Map();
      if(!room.nextSweep||room.nextSweep<=now){
        room.nextSweep=now+1500;for(const [id,o] of owners)if(now-o.t>1500)owners.delete(id);
      }
      const rows=[];
      for(const a of m.a){
        if(!validActorPose(peer,a))continue;
        const o=owners.get(a[0]);
        if(o&&o.id!==peer.id&&now-o.t<1250){
          const prev=room.get(o.id);
          if(prev?.ready&&!prev.indoorSpawn&&!aurelisPrivate(prev)&&!(prev.s[7]&128)&&now-prev.stateAt<1800)continue;
        }
        if(!o&&owners.size>=8192)continue;
        owners.set(a[0],{id:peer.id,t:now});rows.push(a);
      }
      if(rows.length)for(const p of room.values()){
        if(p===peer||!p.crowd||!p.ready||!p.uid||p.indoorSpawn||p.s[7]&128||aurelisPrivate(p)||
           p.ws.bufferedAmount>32768||now-p.stateAt>2000||(p.s[0]-peer.s[0])**2+(p.s[2]-peer.s[2])**2>380**2)continue;
        const a=rows.filter(r=>(p.s[0]-r[1]/100)**2+(p.s[2]-r[3]/100)**2<190**2);
        if(!a.length)continue;
        if(!p.crowdReset||now>=p.crowdReset){p.crowdReset=now+1000;p.crowdBudget=36;}
        if(p.crowdBudget-->0)send(p.ws,{t:'crowd',from:peer.id,a,at:Number.isFinite(m.at)&&Math.abs(m.at-now)<500?Math.min(now,m.at):now});
      }
      return;
    }

    if(m.t==='arrival'&&!peer.ready&&(peer.queries||0)<3){
      peer.queries=(peer.queries||0)+1;
      const spawn=arrival(true);peer.waiting=!!spawn.wait;
      send(ws,{t:'spawn',spawn});return;
    }
    if (m.t === 's' && Array.isArray(m.s) && m.s.length >= 5){
      peer.s = [
        num(m.s[0], -53000, 20000),   // x (2026-11-18 미국 대륙 맵 서쪽 끝 -52,500 까지)
        num(m.s[1], -500, m.s[4] && combat.catalog.fleet[m.s[5]] === 'jb_vortex' ? 83886.07 : 5000), // signed 24-bit snapshot altitude
        num(m.s[2], -26000, 20000),   // z (미국 대륙 맵 북쪽 끝 -25,400 까지)
        num(m.s[3], -7, 7),           // yaw
        m.s[4] ? 1 : 0,               // 차량 탑승 여부
        num(m.s[5], 0, 65535) | 0,    // vehicle catalog index; 65535 = unknown
        num(m.s[6], 0, 600),          // 속도 (애니메이션용 · 전투기 시속 2000km = 556 m/s)
        num(m.s[7], 0, 255) | 0,      // 상태 플래그
        num(m.s[8], 0, 63) | 0,       // 무기 (0~63 — 총 26정, tools/arsenal.js)
        num(m.s[9], 0, 100) | 0,      // 체력
        num(m.s[10], -1.6, 1.6),     // optional aircraft pitch; old clients default to 0
        num(m.s[11], -3.2, 3.2),
        num(m.s[12], -1.6, 1.6), // front-wheel steering
        Number.isFinite(m.s[13])?num(m.s[13], -600, 600):num(m.s[6], 0, 600), // signed longitudinal speed     // optional aircraft roll (a full barrel roll: ±π)
      ];
      if(sports.protected(peer)){peer.s[7]=(peer.s[7]&~(4|8|16|64))|32;peer.s[8]=0;peer.s[4]=0;peer.s[6]=0;}
      const privateNow=aurelisPrivate(peer);if(privateNow)peer.s[7]|=128;
      if(privateNow&&!peer.aurelisPrivate){for(const other of room.values())other.known.delete(peer.id);broadcast(room,{t:'private',id:peer.id},peer.id);}
      peer.aurelisPrivate=privateNow;
      peer.indoorSpawn=!!(peer.s[7] & 128); // Arrival hint only. Combat still enforces verified privacy.
      combat.state(peer);
      sports.basket.place(peer);sports.boxing.place(peer);
      if(!(peer.s[7]&128))peer.anchor=[peer.s[0],peer.s[2]];
      if(!peer.ready)peer.ready=true;
      peer.stateAt=now;checkCabin(peer,now);
      for(const p of room.values())if(p.waiting){
        p.waiting=false;
        send(p.ws,{t:'spawn',spawn:privateNow||peer.indoorSpawn||(peer.s[7]&(128|16))?{random:true}:{anchor:peer.anchor}});
      }
      if((peer.s[7]&8)||(peer.s[4]&&peer.s[6]>2))peer.npcActionAt=now;
      peer.stateAt=now;economy.observe(peer.uid,peer.s);
      if(peer.uid&&peer.ws.bufferedAmount<65536&&now-(peer.heistSentAt||0)>200){peer.heistSentAt=now;const state=economy.heistState(peer.uid);if(state||peer.hadHeist){send(peer.ws,{t:'heist',state});peer.hadHeist=!!state;}}
      if(peer.uid&&peer.ws.bufferedAmount<65536&&now-(peer.fishingSentAt||0)>150){peer.fishingSentAt=now;const state=economy.fishingState(peer.uid);if(state||peer.hadFishing){send(peer.ws,{t:'fish',state});peer.hadFishing=!!state;}}
    } else if(m.t==='speedrace'){
      speedRacing.receive(peer,m);
    } else if (m.t === 'fish'){
      if(!peer.uid||!peer.ready)return;if(now-(peer.fishingActionAt||0)<70&&!m.hook&&m.k!=='cancel')return;peer.fishingActionAt=now;
      const state=economy.fishingAction(peer.uid,m);send(peer.ws,{t:'fish',state});
    } else if (m.t === 'heist'){
      if(!peer.uid||!peer.ready)return;
      if(now-(peer.heistActionAt||0)<80)return;peer.heistActionAt=now;
      const state=economy.heistAction(peer.uid,m);send(peer.ws,{t:'heist',state});
    } else if (m.t === 'golf'){
      sports.receive(peer,m);
    } else if (m.t === 'golfrank'){
      if(peer.ready)golfRanks.receive(peer,m);
    } else if (m.t === 'boxing'){
      sports.boxing.receive(peer,m);
    } else if (m.t === 'cue'){
      sports.cue.receive(peer,m);
    } else if (m.t === 'basket'){
      sports.basket.receive(peer,m);
     } else if(m.t==='hunt_hit'){
      if(!peer.uid||!peer.ready||typeof m.animal!=='string'||m.animal.length>64||(peer.huntDepth||0)>=12)return;
      const uid=peer.uid,at=now;
      peer.huntDepth=(peer.huntDepth||0)+1;
      peer.huntQueue=(peer.huntQueue||Promise.resolve()).then(async()=>{
        if(room.get(peer.id)!==peer||peer.uid!==uid||Date.now()-at>2000)return;
        const ok=await combat.huntHit(peer,m,at);
        const rec=combat.hunts.get(uid+':'+m.animal),dead=!!combat.huntProof(uid,m.animal);
        if(peer.ws.readyState===1)send(peer.ws,{t:'hunt_ack',animal:m.animal,ok,dead,hp:dead?0:rec?.hp>0?rec.hp:null,seq:Number(m.seq)||0});
      }).catch(()=>{}).finally(()=>{peer.huntDepth--;});
    } else if(m.t==='bomb'||m.t==='bombnpc'){
      if(m.t==='bombnpc'){if(peer.uid)bombing.receive(room,peer,m);return;}
      if(peer.bombPending)return;peer.bombPending=true;combat.fighter(peer).then(ok=>{if(ok&&room.has(peer.id)){combat.init(peer).shieldUntil=0;bombing.receive(room,peer,m);}else send(ws,{t:'bomb',phase:'reject',message:'로그인과 기체 소유를 확인해 주세요.'});}).catch(()=>{}).finally(()=>{peer.bombPending=false;});
    } else if (m.t === 'warfx'){
      if(sports.protected(peer)||economy.heistProtected(peer.uid)||speedRacing.protected(peer))return;
      // Cosmetic events only: retain existing hit validation, never apply damage here.
      const vec = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
      if (!peer.ready || (peer.s[7] & (16|128)) || !vec(m.o) || typeof m.id !== 'string' || !/^[a-zA-Z0-9_-]{1,32}$/.test(m.id)) return;
      if (Math.hypot(m.o[0]-peer.s[0],m.o[1]-peer.s[1],m.o[2]-peer.s[2])>6000) return;
      if (now-(peer.fxWindow||0)>1000){peer.fxWindow=now;peer.fxCount=0;}
      if ((peer.fxCount=(peer.fxCount||0)+1)>12) return;
      if (m.phase === 'flare') {
        if (peer.flarePending || Math.hypot(m.o[0]-peer.s[0],m.o[1]-peer.s[1],m.o[2]-peer.s[2]) > 120) return;
        peer.flarePending = true;
        combat.fighter(peer).then(allowed => {
          if (!allowed || room.get(peer.id) !== peer || Date.now() - peer.stateAt > 1500 || aurelisPrivate(peer) || sports.protected(peer) || economy.heistProtected(peer.uid) || speedRacing.protected(peer)) return;
          const price = fighterPrices.get(combat.catalog.fleet[peer.s[5]]) || 0;
          const tier = price >= 50000000 ? 3 : price >= 30000000 ? 2 : price >= 15000000 ? 1 : 0;
          const diverted = flares.deploy(room, peer, tier, Date.now());
          if (!diverted) return;
          broadcast(room, {t:'warfx', phase:'flare', id:m.id, from:peer.id, o:m.o, yaw:peer.s[3], tier});
          for (const [from, id] of diverted) broadcast(room, {t:'warfx', phase:'divert', from, id, o:m.o, flare:m.id, defender:peer.id});
        }).catch(()=>{}).finally(()=>{ peer.flarePending = false; });
      } else if(m.phase==='pose'){
        if(!Array.isArray(m.pose)||m.pose.length!==5||!m.pose.every(Number.isFinite)||!peer.s[4])return;
        const pose=[num(m.pose[0],-7,7),num(m.pose[1],-.2,1.1),num(m.pose[2],0,1),num(m.pose[3],0,1),num(m.pose[4],0,1)];
        broadcastNear(room,peer,{t:'warfx',from:peer.id,phase:'pose',id:'pose',o:m.o,pose});   // 포탑 자세는 보이는 거리의 사람에게만
      } else if(m.phase==='drone'){
        if(!vec(m.d)||Math.hypot(m.o[0]-peer.s[0],m.o[1]-peer.s[1],m.o[2]-peer.s[2])>2300)return;
        broadcast(room,{t:'warfx',from:peer.id,phase:'drone',id:'drone',o:m.o,d:m.d},peer.id);
      } else if (m.phase==='launch'){
        if (!vec(m.d) || !['missile','shell'].includes(m.kind)) return;
        const len=Math.hypot(...m.d);if(len<.5||len>1.5)return;
        const target=vec(m.target)&&m.target.every(v=>Math.abs(v)<55000)?m.target:null;
        const locked = target && m.kind === 'missile' && Number.isInteger(m.lock) && m.lock !== peer.id ? room.get(m.lock) : null;
        const lock = locked?.ready && !aurelisPrivate(locked) && Math.hypot(...target.map((v,i)=>v-locked.s[i])) < 180 ? locked.id : null;
        if (lock) flares.launch(peer, m.id, locked, now);
        broadcast(room,{t:'warfx',from:peer.id,phase:'launch',id:m.id,kind:m.kind,o:m.o,d:m.d.map(v=>v/len),target,lock},peer.id);
      } else if(m.phase==='impact') {
        flares.impact(peer, m.id);
        broadcast(room,{t:'warfx',from:peer.id,phase:'impact',id:m.id,o:m.o},peer.id);
      }
    } else if (m.t === 'ev'){
      /* 2026-11-26 실시간 사건 공유 (NETEV) : 폭발 · 차 파괴 · NPC 넘어짐. 화면 연출만 전달한다(피해 · 돈은 일으킨 사람 브라우저에서 이미 끝).
         보이는 거리(broadcastNear)의 사람에게만 · 1초에 20개까지 · 일으킨 사람 900 m 안의 사건만. */
      if(sports.protected(peer)||economy.heistProtected(peer.uid)||speedRacing.protected(peer))return;
      if(!peer.ready||(peer.s[7]&128)||!['boom','carx','pedk'].includes(m.k))return;
      if(!Array.isArray(m.p)||m.p.length!==3||!m.p.every(Number.isFinite))return;
      if(Math.hypot(m.p[0]-peer.s[0],m.p[2]-peer.s[2])>900)return;
      if(now-(peer.evWindow||0)>1000){peer.evWindow=now;peer.evCount=0;}
      if((peer.evCount=(peer.evCount||0)+1)>20)return;
      const id=Number.isInteger(m.id)&&m.id>=0&&m.id<=4294967295?m.id:null;
      const d=Array.isArray(m.d)?m.d.slice(0,6).map(v=>Number.isFinite(v)?Math.round(num(v,-1000,1000)*1000)/1000:0):[];
      broadcastNear(room,peer,{t:'ev',from:peer.id,k:m.k,p:m.p.map(v=>Math.round(v*100)/100),id,d});
    } else if (m.t === 'ped'){
      /* NPC 사망 공유 (2026-10-19) : 화면 연출만 전달한다. 현금은 본인에게만 별도로 발급하고,
         받는 쪽은 같은 번호(결정론적 슬롯)의 NPC 를 쓰러뜨리기만 한다. 가까운 사람에게만 보낸다. */
      if(sports.protected(peer)||economy.heistProtected(peer.uid)||speedRacing.protected(peer))return;
      if (!peer.ready || (peer.s[7] & 128) || !Array.isArray(m.k) || !m.k.length) return;
      if (now-(peer.pedWindow||0)>1000){peer.pedWindow=now;peer.pedCount=0;}
      const out=[];
      for (const a of m.k.slice(0,16)){
        if(!Array.isArray(a)||a.length<4||!a.slice(0,4).every(Number.isFinite))continue;
        if(!Number.isInteger(a[0])||a[0]<0||a[0]>4294967295)continue;
        if(Math.hypot(a[1]-peer.s[0],a[3]-peer.s[2])>700)continue;   // 죽인 사람 근처의 NPC 만
        if((peer.pedCount=(peer.pedCount||0)+1)>24)break;            // 1초에 24명까지
        if(a[6]===3||a[6]===4){
          if(!Number.isFinite(a[7])||!peer.npcActionAt||now-peer.npcActionAt>2500)continue;
          actorHit(room,peer,a[0],now);
          const pose=peer.uid&&m.k.length===1&&validActorPose(peer,m.pose)&&m.pose[0]===a[0]&&
            Math.hypot(m.pose[1]/100-a[1],m.pose[3]/100-a[3])<4?m.pose:undefined;
          const hit=[a[0],a[1],num(a[2],-500,5000),a[3],num(a[4],-5,5),num(a[5],-5,5),a[6]===4?0:num(a[7],1,100)];
          for(const p of room.values())if(p!==peer&&p.ready&&!p.indoorSpawn&&!(p.s[7]&128)&&!aurelisPrivate(p)&&p.ws.bufferedAmount<65536&&
            (p.s[0]-a[1])**2+(p.s[2]-a[3])**2<350**2)send(p.ws,{t:'pedHit',from:peer.id,hit,pose:p.crowd?pose:undefined,at:now});
          continue;
        }
        if(a[6]===1||a[6]===2){const drop=npcDrop(peer,a,now);if(drop)send(ws,drop);if(a[6]===2)continue;}
        if(a[6]===1&&peer.npcActionAt&&now-peer.npcActionAt<2500)actorHit(room,peer,a[0],now);
        out.push([a[0],Math.round(a[1]*100)/100,Math.round(num(a[2],-500,5000)*100)/100,Math.round(a[3]*100)/100,num(a[4],-5,5),num(a[5],-5,5)]);
      }
      if(out.length)broadcastNear(room,peer,{t:'ped',from:peer.id,k:out});
    } else if (m.t === 'sp'){
      /* 골프 · 농구 슛 대결 (sp-1) : 가벼운 전달만 한다. 판정은 각자 브라우저가 한다.
         보낸 사람 번호(id)는 서버가 붙이고, 값은 숫자 12개까지만 다시 만들어 보낸다. */
      if (!peer.ready || (peer.s[7] & 128)) return;
      if (now-(peer.spWindow||0)>1000){peer.spWindow=now;peer.spCount=0;}
      if ((peer.spCount=(peer.spCount||0)+1)>30) return;
      if (!['golf','hoop'].includes(m.g) || !['join','st','bye','sit','go','shot','sc'].includes(m.k) || !Array.isArray(m.d) || m.d.length>12) return;
      const d = m.d.map(v => Number.isFinite(v) ? Math.max(-1e13, Math.min(1e13, v)) : 0);
      broadcastNear(room, peer, { t:'sp', id:peer.id, g:m.g, k:m.k, d });
    } else if (m.t === 'pp'){
      /* 학교 탁구 (pp-1) : 경기 신호를 가까운 사람에게 전달만 한다. 판정은 브라우저가 한다(받는 쪽이 맞혔는지 스스로 정한다).
         값은 여기서 다시 만들어 보낸다 — 보낸 사람 번호(id)는 서버가 붙인다. */
      if (!peer.ready || (peer.s[7] & 128)) return;
      if (now-(peer.ppWindow||0)>1000){peer.ppWindow=now;peer.ppCount=0;}
      if ((peer.ppCount=(peer.ppCount||0)+1)>40) return;
      const k = m.k; if (!['sit','stand','pad','shot','point','end'].includes(k)) return;
      const out = sports.pp(peer,m); if(!out)return;
      const v3 = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) ? v.map(x => num(x,-25,25)) : null;
      if (k === 'pad') out.c = num(m.c,-1.2,1.2);
      else if (k === 'shot'){ out.p = v3(m.p); out.v = v3(m.v); if (!out.p || !out.v) return; out.n = num(m.n,0,500)|0; }
      if (k === 'shot' || k === 'point' || k === 'end'){
        if (Array.isArray(m.sc) && m.sc.length === 2 && m.sc.every(Number.isFinite)) out.sc = [num(m.sc[0],0,9)|0, num(m.sc[1],0,9)|0];
        else if (k === 'point') return;
      }
      if(k==='sit'||k==='stand')broadcast(room,out);else broadcastNear(room, peer, out);
    } else if(m.t==='chat_reports'){
      void chatReports.handle(peer,m);
    } else if (m.t === 'chat'){
      if(!peer.uid)return;
      chat.receive(peer, m.text, message => send(ws,message));
    } else if (m.t === 'name'){
      peer.name = sanitizeName(m.name);
      broadcast(room, { t: 'join', id: peer.id, name: peer.name }, peer.id);
    } else if(m.t==='fist_dodge'){
      const target=room.get(num(m.id,0,1e9)|0);
      if(!target||sports.protected(peer)||sports.protected(target)||economy.heistProtected(peer.uid)||
         economy.heistProtected(target.uid)||speedRacing.protected(peer)||speedRacing.protected(target))return;
      combat.startFistDodge(peer,target,now);
    } else if (m.t === 'hit'){
      if (flares.wasDiverted(peer, m.shot, now)) return;
      /* Server validates authenticated weapon ownership, range/cadence and canonical damage. */
      if(sports.protected(peer)||economy.heistProtected(peer.uid)||speedRacing.protected(peer))return;
      const target = room.get(num(m.id,0,1e9)|0);if(!target||aurelisPrivate(target)||sports.protected(target)||economy.heistProtected(target.uid)||speedRacing.protected(target)||peer.hitPending)return;peer.hitPending=true;combat.hit(peer,target,m).then(hit=>{if(hit&&room.has(peer.id)&&room.has(target.id)&&!flares.wasDiverted(peer,m.shot,Date.now()))send(target.ws,hit);}).catch(()=>{}).finally(()=>{peer.hitPending=false;});
    } else if (m.t === 'look' && Array.isArray(m.v)){
      /* 캐릭터 외형 : 팔레트 번호만 오간다. 값 범위를 자르고 그대로 중계한다. */
      peer.look = m.v.slice(0, 12).map(x => num(x, 0, 255) | 0);
      broadcast(room, { t: 'look', id: peer.id, v: peer.look }, peer.id);
    } else if (m.t === 'ctune' && Array.isArray(m.v)){
      /* 차 튜닝 (2026-10-08) : 색·휠·스포일러 같은 번호만 오간다. 값 범위를 자르고 그대로 중계한다. */
      const v=m.v.slice(0,16).map(x=>num(x,0,255)|0),seq=peer.ctuneSeq=(peer.ctuneSeq||0)+1;sanitizeSerial(v,peer.uid?peer.access:null);
      const publish=value=>{if(peer.ctuneSeq!==seq||!room.has(peer.id))return;peer.ctune=value;broadcast(room,{t:'ctune',id:peer.id,v:value},peer.id);};
      if(v[11]>=128&&v[11]<=135){if(!peer.uid){v[11]=0;publish(v);}else economy.tier(peer.uid).then(t=>publish(sanitizeTierBadge(v,t?.tier))).catch(()=>publish(sanitizeTierBadge(v,null)));}else publish(v);
    } else if (m.t === 'died'){
      /* 죽은 쪽이 스스로 알린다. 모두에게 알려 킬 로그를 띄운다. */
      if(sports.protected(peer)||economy.heistProtected(peer.uid)||speedRacing.protected(peer))return;
      broadcast(room, { t: 'dead', id: peer.id, by: num(m.by, 0, 1e9) | 0 }, null);
    } else if (m.t === 'auth' && !peer.authing && now-(peer.authCheckAt||0)>1000){
      /* 로그인 토큰 확인 → 친구 기능 켜기. 실패해도 게임(가까운 사람 보기)은 그대로 된다. */
      peer.authing = true;peer.authCheckAt=now;
      (economy.verifyToken?economy.verifyToken(m.token):verifyUid(m.token)).then(async verified => {
        const uid=verified?.uid;
        peer.authing = false;
        if (!uid || !room.has(peer.id)) { if(peer.uid)ws.close(1008,'authentication failed');else send(ws, { t: 'authfail' }); return; }
        if(peer.uid&&peer.uid!==uid||!connectionLimits.auth(ws,uid)){ws.close(1008,'session limit');return;}peer.authExpires=verified.expiresAt;peer.authToken=m.token;peer.recheckAt=Date.now()+120000;const ledger=await economy.securityAccount(uid);if(!room.has(peer.id))return;const r = friends.attach(peer, uid, m.friends);combat.init(peer,ledger);peer.access=ledger;if(ledger&&!peer.armorLoaded&&!peer.life.armorInitialized){peer.life.armor=Math.max(0,ledger.property?.armor||0);peer.armorLoaded=true;peer.life.armorInitialized=true;}send(ws,combat.snapshot(peer));
        send(ws, { t: 'authok', code: peer.code, incoming: r.incoming, added: r.added });
      }).catch(() => { peer.authing = false;if(peer.uid)ws.close(1008,'authentication expired');else send(ws, { t: 'authfail' }); });
    } else if (m.t === 'freq'){
      /* 친구 요청 : 코드(어디 있든) 또는 근처 사람의 번호 */
      let target = null;
      if (m.code) target = friends.byCode(m.code);
      else { const o = room.get(num(m.id, 0, 1e9) | 0); if (o && Math.hypot(o.s[0]-peer.s[0], o.s[2]-peer.s[2]) <= LIMITS.NEAR_M) target = o; }
      const r = friends.request(peer, target);
      send(ws, { t: 'freq_res', ok: r.ok, msg: r.msg, added: r.added || null });
      for (const p of r.notify || []) send(p.ws, { t: r.added ? 'fadd' : 'freq_in', ...r.payload });
    } else if (m.t === 'fresp' && peer.uid){
      const r = friends.respond(peer, String(m.uid || ''), !!m.ok);
      send(ws, { t: 'freq_res', ok: r.ok, msg: r.msg });
      if (r.added) for (const p of friends.online.get(peer.uid) || []) send(p.ws, { t: 'fadd', ...r.added });
      for (const p of r.notify || []) send(p.ws, { t: 'fadd', ...r.payload });
    } else if (m.t === 'fdel' && peer.uid){
      const uid = String(m.uid || '');
      const r = friends.remove(peer, uid);
      for (const p of r.notify || []) send(p.ws, { t: 'fdel', uid: peer.uid });
    } else if (m.t === 'cash'){
      if(economy.status().enabled){if(peer.uid)economy.balance(peer.uid).then(v=>{peer.cash=v;}).catch(()=>{});return;}
      /* 서버 순위표 : 각자 자기 돈을 알린다 (조작은 막을 수 없다 — 표시용) */
      peer.cash = Math.floor(num(m.v, 0, 1e12));
    } else if (m.t === 'rank'){
      /* 지금 이 서버에 접속한 모든 사람(모든 방) — 돈 많은 순 */
      const all = [];
      for (const r of rooms.values()) for (const p of r.values())
        if (Number.isFinite(p.cash)) all.push({ id: p.id, name: p.name, cash: p.cash, tier: p.uid ? economy.tierCached(p.uid) : null });
      all.sort((a, b) => b.cash - a.cash || a.id - b.id);
      const mine = all.findIndex(r => r.id === peer.id);
      send(ws, { t: 'rank', rows: all.slice(0, 20), me: peer.id, myRank: mine >= 0 ? mine + 1 : 0, total: all.length });
    } else if (m.t === 'tier'){
      /* 내 티어 (2026-10-22) : 로그인 확인된 연결만. 2초에 한 번까지. 계산은 tiers.js (서버 원장 + 기록) */
      if(!peer.uid){send(ws,{t:'tier',error:'login'});return;}
      if(now-(peer.tierAt||0)<2000){send(ws,{t:'tier',error:'busy'});return;}peer.tierAt=now;
      economy.tier(peer.uid).then(me=>send(ws,{t:'tier',me})).catch(()=>send(ws,{t:'tier',error:'unavailable'}));
    } else if (m.t === 'ping'){
      send(ws, { t: 'pong', c: m.c,actorClock:now });
    }
  });

  const drop = () => {
    if (!room.has(peer.id)) return;
    sports.drop(peer);
    clearCabin(peer);dismount(peer);room.delete(peer.id); friends.detach(peer);
    for(const p of room.values())if(p.waiting){p.waiting=false;send(p.ws,{t:"spawn",spawn:{random:true}});break;}
    broadcast(room, { t: 'bye', id: peer.id });
    if (!room.size) { rooms.delete(roomId); chat.drop(roomId); }
  };
  ws.on('close', drop);
  ws.on('error', drop);
});

function send(ws,obj){
 if(ws.readyState!==1)return;if(ws.bufferedAmount>262144){ws.close(1008,'slow receiver');return;}
 if(obj.t==='hurt'){const p=socketPeers.get(ws),state=p?combat.damage(p,obj.dmg):null;if(!state)return;ws.send(JSON.stringify(obj));ws.send(JSON.stringify({...state,from:obj.from}));const attacker=rooms.get(p.roomId)?.get(obj.from);if(attacker&&attacker!==p)send(attacker.ws,{t:'hit_hp',id:p.id,hp:Math.ceil(state.hp)});return;}
 ws.send(JSON.stringify(obj));
}
function broadcast(room, obj, exceptId){
  const msg = JSON.stringify(obj);
  for (const p of room.values())
    if (p.id !== exceptId && p.ws.readyState === 1 && !(['warfx','ped','sp','pp','dead','ev'].includes(obj.t)&&aurelisPrivate(p))){if(p.ws.bufferedAmount>262144)p.ws.close(1008,'slow receiver');else p.ws.send(msg);}
}

/** 가까운 사람(스냅샷과 같은 범위)에게만 보낸다 */
function broadcastNear(room, from, obj){
  if(aurelisPrivate(from))return;
  const msg = JSON.stringify(obj);
  for (const p of room.values()){
    if (p.id === from.id || p.ws.readyState !== 1 || aurelisPrivate(p)) continue;
    const dx = p.s[0] - from.s[0], dz = p.s[2] - from.s[2];
    if (p.ready && dx*dx + dz*dz > NEAR2) continue;
    if(p.ws.bufferedAmount>262144)p.ws.close(1008,'slow receiver');else p.ws.send(msg);
  }
}

/* ---------------------------------------------------------------------
   압축 스냅샷 (2026-10-03)
   ---------------------------------------------------------------------
   전송량이 곧 Render 요금이라, 같은 내용을 JSON 글자 대신 바이트로 보낸다.
   화면에 보이는 값은 예전과 같거나 더 정밀하다 (위치 1cm, 방향 0.00025rad).

   프레임 : [1] 뒤에 사람마다
     u32  id*2 + full      full=0 이면 '지난 틱과 똑같다' — 뒤에 아무것도 없다 (4바이트)
     i24×3 x,y,z (cm) · i16 yaw×4000 · u8 flags · u8 무기 · u8 체력 · u16 속도×10 · u8 mode
     mode&1 = 차량(긴 형식) : u16 차종 · i16 pitch×10000 · i16 roll×10000
     아니면 (걷는 사람)      : i16 자세×10000
   받는 사람마다 '지난 틱에 무엇을 보냈는지' 기억한다. 지난 틱에 안 보낸 사람,
   값이 바뀐 사람, 2초가 지난 사람은 전체를 다시 보낸다. */
const OUT = { bin: 0, json: 0, skipped: 0 };
/* 2026-11-19 : 위치 올려 보내기 묶음 (mp.js packUpState 와 같은 배치 · 리틀엔디언 32바이트)
   0 'S' · 1 판(1) · 2/6/10 x y z (float32) · 14 yaw×1000 · 16 탑승 · 17 차 번호 · 19 속도×10 · 21 상태 · 22 무기 · 23 체력
   · 24 피치×1000 · 26 롤×1000 · 28 조향×10000 · 30 앞뒤 속도×10.  아래 's' 처리에서 범위를 다시 자른다. */
function readUpState(buf){
  if (!Buffer.isBuffer(buf) || buf.length !== 32 || buf[0] !== 0x53 || buf[1] !== 1) return null;
  return { t: 's', s: [buf.readFloatLE(2), buf.readFloatLE(6), buf.readFloatLE(10), buf.readInt16LE(14)/1000, buf[16], buf.readUInt16LE(17),
    buf.readUInt16LE(19)/10, buf[21], buf[22], buf[23], buf.readInt16LE(24)/1000, buf.readInt16LE(26)/1000, buf.readInt16LE(28)/10000, buf.readInt16LE(30)/10] };
}
const q = (v, k, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v * k)));
function packPeer(o){
  const s = o.s, long = !!s[4] || !!s[11], b = Buffer.allocUnsafe(long ? 23 : 19);
  b.writeIntLE(q(s[0], 100, -8388607, 8388607), 0, 3);
  b.writeIntLE(q(s[1], 100, -8388607, 8388607), 3, 3);
  b.writeIntLE(q(s[2], 100, -8388607, 8388607), 6, 3);
  b.writeInt16LE(q(s[3], 4000, -32767, 32767), 9);
  b.writeUInt8(s[7] & 255, 11); b.writeUInt8(s[8] & 255, 12); b.writeUInt8(s[9] & 255, 13);
  b.writeUInt16LE(q(s[6], 10, 0, 65535), 14);
  b.writeUInt8((s[4] ? 1 : 0) | (long ? 2 : 0), 16);
  if (long){
    b.writeUInt16LE(s[5] & 65535, 17);
    b.writeInt16LE(q(s[10] || 0, 10000, -32767, 32767), 19);
    b.writeInt16LE(q(s[11] || 0, 10000, -32767, 32767), 21);
  } else b.writeInt16LE(q(s[10] || 0, 10000, -32767, 32767), 17);
  if (!o.pack || !o.pack.equals(b)){ o.pack = b; o.ver = (o.ver || 0) + 1; }
  const motion=long?Buffer.concat([b,Buffer.alloc(4)]):b;
  if(long){motion.writeInt16LE(q(s[12]||0,10000,-32767,32767),23);motion.writeInt16LE(q(s[13]||0,10,-32767,32767),25);}
  if(!o.motionPack||!o.motionPack.equals(motion)){o.motionPack=motion;o.motionVer=(o.motionVer||0)+1;}
}
const SNAP_MOTION_HEAD=Buffer.from([2]);
const SNAP_HEAD = Buffer.from([1]), REFRESH_TICKS = 30;

/* ---------------------------------------------------------------------
   스냅샷 전송 — 가까운 사람만 (관심 범위)
   ---------------------------------------------------------------------
   예전에는 방 전원의 위치를 모두에게 보냈다(16명 방 기준 1인 11.6 KB/s).
   이제 NEAR_M 안의 사람만 넣는다. 멀리 있는 친구는 1초에 한 번 x·z 만 따로 보낸다
   (지도 표시용). 보낼 사람이 없으면 스냅샷을 아예 보내지 않는다. */
let tickNo = 0;
const NEAR2 = LIMITS.NEAR_M * LIMITS.NEAR_M;
setInterval(() => {
  const now = Date.now(), friendTick = (++tickNo % LIMITS.FRIEND_EVERY) === 0;
  for (const [roomId, room] of rooms){
    for (const p of [...room.values()]){
      if(p.uid&&now>p.authExpires||!p.uid&&now-p.connectedAt>300000){p.ws.close(1008,'authentication required');continue;}
      if(p.uid&&now>p.recheckAt&&!p.rechecking&&economy.verifyToken){p.rechecking=true;p.recheckAt=now+120000;economy.verifyToken(p.authToken).then(v=>{if(v.uid!==p.uid)p.ws.close(1008,'session changed');}).catch(()=>p.ws.close(1008,'session revoked')).finally(()=>{p.rechecking=false;});}
      if (now - p.seen > LIMITS.IDLE_MS){ p.ws.close(1000, 'idle'); /* close handler owns sports/friends/bye cleanup */ }
    }
    if (!room.size){ rooms.delete(roomId); chat.drop(roomId); continue; }
    if (room.size < 2) continue;

    /* 각자에게 '나를 뺀, 가까운 사람' 목록을 보낸다 */
    const all = [...room.values()];
    if (all.some(p => p.bin)) for (const o of all) if (o.ready) packPeer(o);
    for (const me of all){
      if (me.ws.readyState !== 1) continue;
      if(me.ws.bufferedAmount>65536){OUT.skipped++;if(me.ws.bufferedAmount>1048576)me.ws.close(1013,'slow connection');continue;}
      if (me.bin){
        const parts = [me.motion?SNAP_MOTION_HEAD:SNAP_HEAD], known = new Map();
        for (const o of all){
          if (o.id === me.id || !o.ready || aurelisPrivate(o)) continue;
          const dx = o.s[0] - me.s[0], dz = o.s[2] - me.s[2];
          if (me.ready && dx*dx + dz*dz > NEAR2) continue;
          // Distant actors need only 5 Hz. Keep their delta baseline across skipped ticks.
          if(me.motion && dx*dx+dz*dz>320**2 && (tickNo+o.id)%4!==0 && me.known.has(o.id)){
            known.set(o.id,me.known.get(o.id));continue;
          }
          const ver=me.motion?o.motionVer:o.ver;
          const k = me.known.get(o.id), full = !k || k.ver !== ver || tickNo - k.at >= REFRESH_TICKS;
          const head = Buffer.allocUnsafe(4); head.writeUInt32LE(o.id * 2 + (full ? 1 : 0), 0);
          parts.push(head); if (full) parts.push(me.motion?o.motionPack:o.pack);
          known.set(o.id, full ? { ver, at: tickNo } : k);
        }
        me.known = known;
        if (parts.length > 1){ const buf = Buffer.concat(parts); OUT.bin += buf.length; me.ws.send(buf); }
        continue;
      }
      const others = [];
      for (const o of all){
        if (o.id === me.id || !o.ready || aurelisPrivate(o)) continue;
        const dx = o.s[0] - me.s[0], dz = o.s[2] - me.s[2];
        if (me.ready && dx*dx + dz*dz > NEAR2) continue;
        others.push([o.id, ...o.s.map(v => Math.round(v * 100) / 100)]);
      }
      if (others.length){ const msg = JSON.stringify({ t: 'snap', a: others }); OUT.json += msg.length; me.ws.send(msg); }
    }
  }
  /* 친구 위치 (1초에 한 번) : 서로 친구인 접속 중인 사람의 x·z. 방이 달라도 보낸다. */
  if (friendTick){
    for (const set of friends.online.values()) for (const me of set){
      if (me.ws.readyState !== 1 || (!me.friends.size && !me.frSent)) continue;
      const a = [];
      for (const uid of me.friends){
        for (const o of friends.online.get(uid) || []){
          if (!o.ready || aurelisPrivate(o) || !friends.mutual(me, o)) continue;
          a.push([o.uid, o.roomId === me.roomId ? o.id : 0, Math.round(o.s[0]), Math.round(o.s[2]), o.s[4], o.name]);
          break;
        }
      }
      if (a.length || me.frSent) me.ws.send(JSON.stringify({ t: 'fr', a }));   // 비었으면 한 번만 알린다
      me.frSent = a.length > 0;
    }
  }
}, Math.round(1000 / LIMITS.TICK_HZ));

server.listen(PORT, () => {
  console.log(`MIAMI relay listening on :${PORT}`);
  console.log(ALLOWED.length ? `허용 출처: ${ALLOWED.join(', ')}` : '출처 제한 없음 (개발 모드)');
});
