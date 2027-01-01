import {dealerForVehicle,standingAtDealer} from './dealer-stock.js';
import {randomUUID, randomInt} from 'node:crypto';
import {JOBS,jobPayout,cleanJobSave} from './economy-job-core.js';
import {EXCHANGE as TIDE,contractScore,distance} from './heist-layout.js';
import{RODS,DOCKS,zoneAt,rollFish,fishById,payout}from'./fishing-catalog.js';
import {GOLF_SETS} from './golf-items.js';
import {GOLF_CARTS} from './golf-carts.js';
import{RESPAWN_MS as HUNT_RESPAWN,parseAnimal,speciesById}from'./hunting-catalog.js';
import {CUE_REWARD} from './sports-shared/billiards-rules.js';
import {AIRPORTS_LAYOUT,airportTerminal,airportDestination} from './airport-layout.js';
import {taxiCommand} from './leisure-taxi.js';
import {nwWater,nwRodShopNear,nwRecordRule} from './northwest-economy.js';
import {passDiscount,passAfterCommand,passClaim,passState,passNoteDiscount} from './battlepass.js';   // 2026-11-21 배틀패스 : 프리미엄 20% 할인 · 활동 XP · 보상   // 2026-11-18 미국 대륙 맵 : 낚시 물 · 낚싯대 상점
import {bayStayCommand} from './baycrest-stay.js';   // 2027-01-01 베이크레스트 펜트하우스 · 호텔 구독

export class EconomyError extends Error {
  constructor(code, message, status=400){super(message);this.code=code;this.status=status;}
}
const fail=(code,message,status)=>{throw new EconomyError(code,message,status);};
const copy=x=>JSON.parse(JSON.stringify(x));
const money=x=>Number.isSafeInteger(x)&&x>=0;
export const NPC_PAY=Object.freeze({tip:[1,20],food:[15,30],beg:[1,100],ice:[3,10]});   // ice : 2026-11-28 아이스크림 카트 $3~10   // 2026-11-27 거리 NPC 지불 범위
const list=x=>Array.isArray(x)?x:[];
const owns=(a,id)=>list(a).includes(id);
const add=(o,k,id)=>{o[k]=[...new Set([...list(o[k]),id])];};
const entry=(a,id)=>list(a).find(x=>String(x.id)===String(id))||fail('unknown-item','등록되지 않은 상품입니다.');
const paint=x=>Number.isInteger(x)&&x>=0&&x<=0xffffff?x:0xffffff;
let PASS_RATE=0,PASS_SAVED=0;   // 배틀패스 할인율 (applyCommand 한 번 동안만)
const charge=(s,n,fixed=false)=>{if(!fixed&&PASS_RATE>0&&money(n)&&n>0){const d=n-Math.floor(n*(1-PASS_RATE));PASS_SAVED+=d;n-=d;}if(!money(n))fail('invalid-price','가격을 확인할 수 없어요. 잠시 후 다시 시도해 주세요.',503);if(s.property.cash<n)fail('insufficient-funds','잔액이 부족해요.',409);s.property.cash-=n;return n;};
const credit=(s,n)=>{if(!money(n)||!money(s.property.cash+n))fail('balance-overflow','잔액 한도를 초과합니다.');s.property.cash+=n;};
// 출석 보상표 (2026-10-18) : 1일차 $100,000 + 로열 볼트(영웅 · 레전더리) 뽑기권 2장 · 2~7일차 $20,000~$70,000 · 7일 연속 출석하면 7일차 $770,000
// 스킨 = 총 1개 (2026-10-18) : 스킨 1장은 총 1자루에만 영구히 입힌다 · 중복은 장수(stock)로 쌓이고 1장씩 팔 수 있다 (등급별 소액)
export const SKIN_SELL=Object.freeze([200,400,750,2000,7500]);
// v2 로 바꿀 때 : 지금 끼운 것(eq)은 그대로 인정(고정) · 어디에도 안 끼운 가진 스킨은 1장씩
export function skinsV2(p){p.gunmods??={};const sk=p.gunmods.__skins??={inv:[],eq:{},pity:0};sk.eq??={};if(sk.v!==2){const used=new Set(Object.values(sk.eq));sk.stock={};for(const id of list(sk.inv))if(!used.has(id))sk.stock[id]=1;sk.v=2;}sk.stock??={};return sk;}
export const ATTENDANCE=Object.freeze([{cash:100000,tickets:{royal:2}},{cash:20000},{cash:30000},{cash:40000},{cash:50000},{cash:60000},{cash:70000,streak:770000}]);
export const saleRefund=paid=>Math.floor(paid/5)*2+Math.floor((paid%5)*2/5);

// All physical assets carry a server-generated identity independent of model/paint.
// 거실 차 전시를 할 수 있는 집 : 내 펜트하우스 (도시 빌딩 · 마이애미 타워 · AURELIS · 베이크레스트)
function showcaseHome(p,id,catalog){
 if(typeof id!=='string'||id.length>80)fail('invalid-command','집을 확인해 주세요.');
 const f=/^aurelis-ph-(\d+)$/.exec(id);if(f){if(!owns(p.pent?.owned,+f[1]))fail('not-owner','내 펜트하우스가 아닙니다.',403);return id;}
 if(id.startsWith('bay:')){if(!owns(p.baycrest?.owned,id.slice(4)))fail('not-owner','내 펜트하우스가 아닙니다.',403);return id;}
 const h=entry(catalog.homes,id);if(!h.showcase)fail('invalid-interior','펜트하우스에서만 만들 수 있어요.');if(!owns(p.homes,h.id))fail('not-owner','내 펜트하우스가 아닙니다.',403);return id;
}
export function assetSlots(p){
 const out=[];const arrays=(obj,prefix)=>{for(const [id,a] of Object.entries(obj||{}))for(const r of list(a))if(r&&typeof r==='object')out.push({r,where:prefix+id,remove:()=>a.splice(a.indexOf(r),1)});};
 arrays(p.cars,'car:');arrays(p.pent?.cars,'pent:');arrays(p.hangars?.planes,'plane:');
 for(const [id,r] of Object.entries(p.helis||{}))if(r)out.push({r,where:'heli:'+id,remove:()=>delete p.helis[id]});
 for(const r of list(p.boats?.boats))out.push({r,where:'boat',remove:()=>p.boats.boats.splice(p.boats.boats.indexOf(r),1)});
 for(const r of list(p.over))out.push({r,where:'over',remove:()=>p.over.splice(p.over.indexOf(r),1)});
 if(p.starter?.car)out.push({r:p.starter.car,where:'starter',remove:()=>p.starter.car=null});
 return out;
}
export function replaceStradas(p){
 let changed=false;
 for(const {r} of assetSlots(p))if(r.k==='tz_f10'){r.k='tz_f10_staria';changed=true;}
 return changed;
}
export function migrateAccount(legacy,catalog,now=Date.now(),uuid=randomUUID){
 // Never accept a browser migration payload. Caller supplies a database snapshot.
 const p=copy(legacy?.save?.property||{cash:5000,homes:[],guns:['fists']});
 // Older game snapshots wrote each AURELIS garage both in cars[id] and
 // pent.cars[floor]. Collapse only these aliases, retaining genuine multiples.
 for(const [id,rows]of Object.entries(p.cars||{})){
  const match=/^aurelis-ph-(\d+)$/.exec(id);if(!match||!Array.isArray(rows))continue;
  p.pent??={owned:[],cars:{}};p.pent.cars??={};const canonical=p.pent.cars[match[1]]??=[];
  const signature=r=>JSON.stringify([r.a??null,r.k,r.c,r.p??null,r.f??null,r.t??null,r.nfRim??null]);
  const remaining=new Map();for(const r of canonical){const key=signature(r);remaining.set(key,(remaining.get(key)||0)+1);}
  for(const r of rows){const key=signature(r),n=remaining.get(key)||0;if(n)remaining.set(key,n-1);else canonical.push(r);}
  delete p.cars[id];
 }
 if(!money(p.cash))fail('migration-review','잔액 확인이 필요해요. 고객센터로 문의해 주세요.',409);
 replaceStradas(p);
 const seen=new Set();for(const {r,where} of assetSlots(p)){
  if(!r.a||seen.has(r.a))r.a=uuid();seen.add(r.a);
  const K=catalog.vehicles.find(k=>k.id===r.k);
  // Preserve unknown historical models; they remain stored, but cannot be sold until catalogued.
  r.p=where==='starter'?0:money(r.p)?r.p:K?.price??0;
 }
 if(!p.starter?.given&&!list(p.homes).length&&!list(p.pent?.owned).length){const k=entry(catalog.vehicles,catalog.starter);p.starter={given:true,car:{a:uuid(),k:k.id,p:0,c:0xf2f2f0,f:k.fuel?.capacity??null}};}
 p.guns=[...new Set(['fists',...list(p.guns)])];
 p.golf={owned:[],equipped:'rental'};
 p.golfCart={owned:[],equipped:'rental'};
 return {schema:1,version:0,property:p,work:copy(legacy?.work||{}),coupons:copy(legacy?.redeemedCoupons||{}),migratedAt:now,migrationSource:'players-database',updatedAt:now};
}
function garage(p,c,id,type){
 if(type==='plane'){const h=entry(c.hangars,id);if(!owns(p.hangars?.owned,id))fail('not-owner','내 격납고가 아닙니다.',403);p.hangars.planes??={};return {a:p.hangars.planes[id]??=[],slots:h.slots};}
 if(/^aurelis-ph-/.test(id)){const f=Number(id.slice(11));if(!owns(p.pent?.owned,f))fail('not-owner','내 타워 차고가 아닙니다.',403);p.pent.cars??={};return {a:p.pent.cars[f]??=[],slots:6,bunker:false};}
 const h=entry(c.homes,id);if(!owns(p.homes,id))fail('not-owner','내 차고가 아닙니다.',403);p.cars??={};return {a:p.cars[id]??=[],slots:h.slots,bunker:h.bunker,heli:h.heli};
}
// AURELIS penthouse floors (118~123) share the public tower-roof pad: one helicopter per owned floor, keyed 'aurelis-ph-<floor>' like their garages.
const aurelisPadHome=id=>{const m=/^aurelis-ph-([1-9]\d{0,3})$/.exec(typeof id==='string'?id:'');return m?Number(m[1]):0;};
const asset=(p,id)=>assetSlots(p).find(x=>x.r.a===id)||fail('not-owner','소유하지 않거나 이미 판매한 차량입니다.',403);
function tuneClean(t={}){const out={};for(const [k,max] of Object.entries({f:2,w:18,s:3,l:2,n:8,e:3,x:3,b:3,y:3,u:3,rc:16,wr:3,wc:16,ee:20})){if(t[k]!==undefined){if(!Number.isInteger(t[k])||t[k]<0||t[k]>max)fail('invalid-tuning','잘못된 튜닝 값입니다.');out[k]=t[k];}}for(const k of ['tb','ni','ap','fx'])if(t[k])out[k]=true;if(t.pl!==undefined){if(typeof t.pl!=='string'||t.pl.length>12)fail('invalid-plate','번호판을 확인해 주세요.');out.pl=t.pl;}return out;}
export function tuningCost(o,n,P){let v=0;const a=o.t||{},b=n.t||{};if(n.c!==o.c)v+=P.paint;for(const k of ['f','s','l'])if((a[k]||0)!==(b[k]||0))v+=P[k][b[k]||0];if((a.w||0)!==(b.w||0))v+=P.w;for(const k of ['n','pl'])if((b[k]||'')!==(a[k]||'')&&b[k])v+=P[k];for(const k of ['e','x','b','y','u'])for(let i=(a[k]||0)+1;i<=(b[k]||0);i++)v+=P[k][i];for(const k of ['tb','ni','ap','fx'])if(b[k]&&!a[k])v+=P[k]||0;if((b.rc||0)!==(a.rc||0)&&b.rc)v+=P.rc||0;if(((b.wr||0)!==(a.wr||0)||(b.wc||0)!==(a.wc||0))&&b.wr)v+=P.wr||0;return v;}

// The server accepts intents, never client totals, cash, ownership lists or paid prices.
import {claimNpcCash} from './npc-cash.js';
export function applyCommand(account,cmd,catalog,{now=Date.now(),uuid=randomUUID,roll=n=>randomInt(n),plan=null,proof=null,huntProof=null,cueProof=null,heistProof=null,fishingProof=null,coupons={},observation=null,editionSold=null,dealerStockOpen=false}={}){
 if(!account||account.schema!==1)fail('invalid-account','계정 정보를 불러올 수 없습니다.',503);
 const s=copy(account),p=s.property;let spent=0,result={},flightSave=null,taxiPosition=null;
 PASS_RATE=passDiscount(s,cmd?.type,now);PASS_SAVED=0;
 if(!cmd||typeof cmd.type!=='string')fail('invalid-command','거래 종류를 확인해 주세요.');
 if(s.cityTaxi?.pending&&['flight.board','job.start','heist.start','fishing.start','vehicle.use'].includes(cmd.type))fail('taxi-pending','택시 도착을 먼저 확인해 주세요.',409);
 switch(cmd.type){
 case 'taxi.ride':case 'taxi.arrive':{
  const t=taxiCommand(s,cmd,{now,observation,charge,fail});spent=t.spent;result={taxi:t.taxi};taxiPosition=t.position;break;
 }
 case 'flight.board':{
  const t=airportTerminal(cmd.from),to=airportDestination(cmd.from,cmd.to),o=observation;
  if(!t||!to||typeof cmd.pass!=='string'||!/^[A-Za-z0-9_-]{16,100}$/.test(cmd.pass))fail('flight-route','항공편을 확인해 주세요.');
  if(s.flight?.id===cmd.pass||s.flight?.pending)fail('flight-pending','이전 항공편 도착을 먼저 확인해 주세요.',409);
  if(!o||now-o.at>2500||!Number.isFinite(o.speed)||o.hp<=0||o.car||(o.flags&18)||Math.abs(o.speed)>1.5||Math.hypot(o.x-t.ticket.x,o.z-t.ticket.z)>8||Math.abs(o.y-t.y)>4)fail('flight-location','차에서 내려 공항 매표소 앞에서 구매해 주세요.',409);
  if(s.heist?.active||s.work?.active?.expiresAt>now||s.fishing?.active?.expiresAt>now)fail('flight-busy','진행 중인 습격·작업·낚시를 먼저 종료하세요.',409);
  spent=charge(s,AIRPORTS_LAYOUT.fare);s.flight={id:cmd.pass,from:t.id,to:to.id,arrival:{...to.arrival},pending:true,at:now};result={flight:s.flight};flightSave={...to.arrival,property:p};break;
 }
 case 'flight.arrive':{
  const f=s.flight,o=observation;if(!f||f.id!==cmd.pass)fail('flight-missing','구매한 탑승권을 찾을 수 없어요.',409);
  if(!f.pending){result={flight:f};break;}
  if(!o||now-o.at>2500||o.car||!(o.hp>0)||Math.hypot(o.x-f.arrival.x,o.z-f.arrival.z)>22||Math.abs(o.y-f.arrival.y)>5)fail('flight-arrival','도착 공항에서 연결을 다시 확인해 주세요.',409);
  f.pending=false;f.arrivedAt=now;result={flight:f};flightSave={...f.arrival,property:p};break;
 }
 case 'buy.rod':{const q=entry(RODS,cmd.id);if(!observation||now-observation.at>2000||!(DOCKS.some(d=>Math.hypot(d.x-observation.x,d.z-observation.z)<5.5&&Math.abs(d.y-observation.y)<3)||nwRodShopNear(observation))||observation.car)fail('fishing-shop-location','부두 낚시 상인 앞에서 구매해 주세요.',409);p.fishing??={owned:[],equipped:null};if(owns(p.fishing.owned,q.id))fail('already-owned','이미 가진 낚싯대입니다.',409);spent=charge(s,q.price);add(p.fishing,'owned',q.id);p.fishing.equipped=q.id;break;}
 case 'equip.rod':{entry(RODS,cmd.id);if(!owns(p.fishing?.owned,cmd.id))fail('not-owner','구매한 낚싯대만 장착할 수 있어요.',403);p.fishing.equipped=cmd.id;break;}
 case 'fishing.start':{
  if(typeof cmd.run!=='string'||!/^[A-Za-z0-9_-]{16,100}$/.test(cmd.run))fail('invalid-fishing','낚시 식별자를 확인해 주세요.');
  if(s.heist?.active||s.work?.active?.expiresAt>now||s.fishing?.active?.expiresAt>now)fail('job-active','진행 중인 낚시나 작업을 먼저 끝내세요.',409);
  const rod=RODS.find(r=>r.id===p.fishing?.equipped);if(!rod||!owns(p.fishing?.owned,rod.id))fail('rod-required','먼저 부두 상인에게 낚싯대를 구매하세요.',409);
  const o=observation,K=catalog.vehicles?.[o?.kind],boat=o?.car&&K?.type==='boat',target=cmd.target;
  if(!Array.isArray(target)||target.length!==2||!target.every(Number.isFinite))fail('fishing-water','물 위를 향해 던지세요.');
  // 2026-11-18 미국 대륙 맵 : 마이애미 물이 아니면 북서 맵 물(강 · 호수 · 바다)을 본다. 서 있는 높이는 그 수면 기준.
  const miamiZone=zoneAt(...target),nw=miamiZone?null:nwWater(...target),level=nw?nw.level:0;
  if(!o||now-o.at>1500||!Number.isFinite(o.speed)||Math.abs(o.speed)>.35||(o.flags&18)||o.hp<=0||(o.car&&!boat)||o.y<level+(boat?-2:-.1)||o.y>level+(boat?18:(nw?6:5)))fail('fishing-location','물가나 정박한 배 위에서 멈춰 낚시하세요.',409);
  const range=Math.hypot(target[0]-o.x,target[1]-o.z),zone=miamiZone||nw?.zone;if(!zone||range<3||range>rod.range+1)fail('fishing-water','낚싯대 사거리 안의 수면을 선택하세요.',409);
  const caught=rollFish(zone,roll);s.fishing={...(s.fishing||{}),active:{id:cmd.run,rod:rod.id,zone,target,origin:{x:o.x,y:o.y,z:o.z},startedAt:now,biteAt:now+6000+roll(6000),expiresAt:now+125000,catch:caught}};result={active:s.fishing.active};break;
 }
 case 'nw.record':{   // 2026-11-19 미국 대륙 맵 기록 : 더 좋은 기록일 때만 바꾼다
  const rule=nwRecordRule(cmd.key,cmd.value);if(!rule)fail('invalid-record','기록을 저장할 수 없어요.');
  s.northwest??={records:{}};s.northwest.records??={};const cur=s.northwest.records[cmd.key];
  const improved=cur===undefined||rule.better(cmd.value,cur);if(improved)s.northwest.records[cmd.key]=cmd.value;result={record:{key:cmd.key,value:s.northwest.records[cmd.key],improved}};break;
 }
 case 'attendance.claim':{   // 출석 보상 (2026-10-18) : 한국 시간 날짜 · 7일 주기 · 7일 연속이면 7일차 $770,000
  const day=t=>new Date(t+9*3600000).toISOString().slice(0,10),today=day(now),yesterday=day(now-86400000);
  const a=s.attendance&&typeof s.attendance==='object'?s.attendance:{day:0,last:null,chain:false,total:0,cycles:0};
  if(a.last===today)fail('attendance-done','오늘은 이미 출석 보상을 받았어요.',409);
  const n=(a.day|0)>=1&&(a.day|0)<7?(a.day|0)+1:1,chain=n===1?true:!!a.chain&&a.last===yesterday;
  const R=ATTENDANCE[n-1],reward=n===7&&chain?R.streak:R.cash;credit(s,reward);
  if(R.tickets){p.gunmods??={};const sk=p.gunmods.__skins??={inv:[],eq:{},pity:0};sk.tickets??={};for(const [id,k] of Object.entries(R.tickets))sk.tickets[id]=(sk.tickets[id]|0)+k;}
  s.attendance={day:n,last:today,chain,total:(money(a.total)?a.total:0)+reward,cycles:(a.cycles|0)+(n===7?1:0),at:now};
  result={day:n,reward,tickets:R.tickets||null,chain,streakBonus:n===7&&chain,attendance:s.attendance};break;}
 case 'npc.claim':{const reward=claimNpcCash(s,cmd.drop,observation,now,roll,fail);credit(s,reward);result={reward};break;}
 case 'cue.claim':{   // 당구 · 포켓볼 승리 보상 (2026-11-05) : 서버 테이블이 만든 승리 증빙 · 하루 횟수 · 짧은 경기 제외
  if(typeof cmd.game!=='string'||!/^[A-Za-z0-9_-]{8,64}$/.test(cmd.game))fail('invalid-cue','경기 기록을 확인해 주세요.');
  const pr=cueProof;if(!pr||pr.game!==cmd.game)fail('cue-unverified','진행을 확인하지 못했어요. 다시 시도해 주세요.',409);
  if(now-pr.endedAt>15*60000)fail('cue-expired','보상 받을 시간이 지났어요.',409);
  if(pr.endedAt-pr.startedAt<CUE_REWARD.minMs||pr.shots<CUE_REWARD.minShots)fail('cue-short','1분 넘게, 다섯 번 넘게 친 경기만 보상이 있어요.',409);
  const day=new Date(now+9*3600000).toISOString().slice(0,10),c=s.cue&&typeof s.cue==='object'?s.cue:{};if(c.day!==day){c.day=day;c.wins=0;c.ids=[];}c.ids=list(c.ids).filter(x=>typeof x==='string').slice(-30);
  if(c.ids.includes(cmd.game))fail('cue-claimed','이미 받은 보상이에요.',409);if((c.wins|0)>=CUE_REWARD.daily)fail('cue-limit','오늘 당구 보상은 모두 받았어요 (하루 '+CUE_REWARD.daily+'번).',429);
  const reward=pr.mode==='pvp'?CUE_REWARD.pvp:(CUE_REWARD.npc[pr.diff]||0);credit(s,reward);c.wins=(c.wins|0)+1;c.ids.push(cmd.game);c.total=(money(c.total)?c.total:0)+reward;s.cue=c;result={reward,wins:c.wins};break;}
 case 'hunt.claim':{   // SUNHORN 사냥 (2026-10-17) : 서버가 무리 표 · 위치 · 재등장 시간 · 보상을 다시 계산한다
  const a=parseAnimal(cmd.animal),at=cmd.at;if(!a)fail('invalid-hunt','사냥감을 확인할 수 없어요.');
  if(!Array.isArray(at)||at.length!==2||!at.every(Number.isFinite))fail('invalid-hunt','사냥감 위치를 확인할 수 없어요.');
  const o=observation;if(!o||now-o.at>3000||o.car||!(o.hp>0))fail('hunt-location','차에서 내려 쓰러진 동물 옆에서 수확하세요.',409);
  if(Math.hypot(at[0]-o.x,at[1]-o.z)>9)fail('hunt-location','쓰러진 동물 가까이에서 수확하세요.',409);
  if(a.herd!==null&&Math.hypot(at[0]-a.x,at[1]-a.z)>a.r*2.4+300)fail('hunt-unverified','이 동물을 확인하지 못했어요.',409);
  const h=s.hunting=s.hunting&&typeof s.hunting==='object'?s.hunting:{records:{},claims:{},recent:[],total:0};h.records??={};h.claims??={};h.recent=list(h.recent).filter(t=>Number.isFinite(t)&&now-t<600000);h.total=money(h.total)?h.total:0;
  for(const [k,t] of Object.entries(h.claims))if(!Number.isFinite(t)||now-t>HUNT_RESPAWN)delete h.claims[k];
  if(h.claims[a.id]&&now-h.claims[a.id]<HUNT_RESPAWN-20000)fail('hunt-claimed','이미 수확한 동물이에요. 다시 나타나면 사냥할 수 있어요.',409);
  if(h.recent.length&&now-h.recent[h.recent.length-1]<1500)fail('rate-limit','수확이 너무 빨라요. 잠시 뒤 다시 해 주세요.',429);
  if(h.recent.length>=40)fail('hunt-limit','지금은 보상을 받을 수 없어요. 잠시 후 다시 시도해 주세요.',429);
  if(!huntProof||huntProof.id!==a.id||!Number.isFinite(huntProof.deadAt)||now-huntProof.deadAt>HUNT_RESPAWN||!Array.isArray(huntProof.pos)||Math.hypot(at[0]-huntProof.pos[0],at[1]-huntProof.pos[2])>12)fail('hunt-unverified','진행을 확인하지 못했어요. 다시 시도해 주세요.',409);
  const reward=a.price;credit(s,reward);h.claims[a.id]=now;h.recent.push(now);h.total+=reward;
  const r=h.records[a.species]&&typeof h.records[a.species]==='object'?h.records[a.species]:{count:0,best:0,total:0};r.count=(r.count|0)+1;r.best=Math.max(r.best|0,reward);r.total=(money(r.total)?r.total:0)+reward;h.records[a.species]=r;
  result={reward,species:a.species,name:speciesById(a.species).name,animal:a.id};break;}
 case 'fishing.settle':{
  const f=s.fishing||{},a=f.active;if(!a||a.id!==cmd.run){if(f.last?.id===cmd.run){result={reward:0,already:true,catch:f.last.catch};break;}fail('invalid-fishing','진행 중인 낚시가 아닙니다.',409);}
  let caught=null,reward=0;if(cmd.completed===true){if(!fishingProof?.valid||fishingProof.id!==a.id||JSON.stringify(fishingProof.catch)!==JSON.stringify(a.catch))fail('fishing-unverified','진행을 확인하지 못했어요. 다시 시도해 주세요.',409);caught=a.catch;const fish=fishById(caught.fish);reward=payout(fish,caught.grams);credit(s,reward);f.records??={};const r=f.records[fish.id]||{count:0,grams:0,length:0};f.records[fish.id]={count:r.count+1,grams:Math.max(r.grams,caught.grams),length:Math.max(r.length,caught.length)};f.total=(f.total||0)+1;f.earnings=(f.earnings||0)+reward;}
  s.fishing={...f,active:null,last:{id:a.id,catch:caught,reward,at:now}};result={catch:caught,reward};break;
 }

 case 'buy.golfCart':{const q=entry(GOLF_CARTS,cmd.id);p.golfCart??={owned:[],equipped:'rental'};if(owns(p.golfCart.owned,q.id))fail('already-owned','이미 보유한 골프카트입니다.',409);spent=charge(s,q.price);add(p.golfCart,'owned',q.id);p.golfCart.equipped=q.id;break;}
 case 'equip.golfCart':{p.golfCart??={owned:[],equipped:'rental'};if(cmd.id!=='rental'){entry(GOLF_CARTS,cmd.id);if(!owns(p.golfCart.owned,cmd.id))fail('not-owner','구매한 골프카트만 선택할 수 있어요.',403);}p.golfCart.equipped=cmd.id;break;}
 case 'buy.golf':{const q=entry(GOLF_SETS,cmd.id);p.golf??={owned:[],equipped:'rental'};if(owns(p.golf.owned,q.id))fail('already-owned','이미 보유한 골프채 세트입니다.',409);spent=charge(s,q.price);add(p.golf,'owned',q.id);p.golf.equipped=q.id;break;}
 case 'equip.golf':{p.golf??={owned:[],equipped:'rental'};if(cmd.id!=='rental'){entry(GOLF_SETS,cmd.id);if(!owns(p.golf.owned,cmd.id))fail('not-owner','구매한 골프채만 장착할 수 있습니다.',403);}p.golf.equipped=cmd.id;break;}
 case 'heist.start':{
  if(s.heist?.readyAt>now)fail('heist-cooldown','습격 재도전까지 '+Math.ceil((s.heist.readyAt-now)/60000)+'분 남았어요.',409);
  if(typeof cmd.run!=='string'||!/^[A-Za-z0-9_-]{16,100}$/.test(cmd.run))fail('invalid-heist','작업 식별자가 필요합니다.');if(s.heist?.active||s.work?.active?.expiresAt>now||s.fishing?.active?.expiresAt>now)fail('job-active','진행 중인 작업을 먼저 종료하세요.',409);if(!observation||now-observation.at>1500||observation.car||distance(observation,TIDE.start)>7||Math.abs(observation.y-TIDE.y)>2)fail('heist-location','거래소 집결지에서 하차한 뒤 시작하세요.',409);s.heist={...(s.heist||{}),active:{id:cmd.run,type:TIDE.id,startedAt:now}};result={active:s.heist.active};break;}
 case 'heist.settle':{const h=s.heist||{},a=h.active;if(!a||a.id!==cmd.run){if(h.last?.id===cmd.run){result={reward:0,already:true};break;}fail('invalid-heist','진행 중인 습격이 아닙니다.',409);}const finished=heistProof?.valid&&heistProof.id===a.id;
 const readyAt=finished?Math.min(now,heistProof.finishedAt??now)+TIDE.cooldownMs:h.readyAt||0;
 let reward=0;if(cmd.completed){if(!heistProof?.valid||heistProof.id!==a.id)fail('heist-unverified','진행을 확인하지 못했어요. 다시 시도해 주세요.',409);reward=heistProof.reward;const score=contractScore(heistProof);
 if(!score||reward!==score.reward||heistProof.rank!==score.rank||!Array.isArray(heistProof.splits)||heistProof.splits.length!==4||
 !heistProof.splits.every(ms=>Number.isSafeInteger(ms)&&ms>=0)||heistProof.splits.reduce((a,b)=>a+b,0)!==heistProof.elapsed)fail('heist-unverified','보상을 확인할 수 없습니다.',409);credit(s,reward);}if(cmd.completed)s.stats={...(s.stats||{}),missions:((s.stats?.missions)|0)+1};const bests={...h.bests},detail={};
 if(cmd.completed){
  const {rank,elapsed,splits,entry,detections,bonus,mistakes}=heistProof;
  Object.assign(detail,{rank,elapsed,splits,entry,detections,bonus,mistakes});
  bests.total=Math.min(bests.total??(h.best?h.best*1000:Infinity),elapsed);
  bests.splits=splits.map((v,i)=>Math.min(v,bests.splits?.[i]??Infinity));
  if(entry)bests.routes={...bests.routes,[entry]:Math.min(bests.routes?.[entry]??Infinity,splits[0])};
 }
 s.heist={active:null,readyAt,bests,last:{...detail,id:a.id,completed:!!cmd.completed,reward,seconds:cmd.completed?heistProof.seconds:null,at:now},best:cmd.completed?Math.min(h.best||Infinity,heistProof.seconds):h.best||null};result={reward,heist:s.heist};break;}
 case 'vehicle.use':{const a=asset(p,cmd.asset);if(a.r.k!==cmd.kind)fail('forged-assets','이 차량은 사용할 수 없어요.',403);if(cmd.service!==undefined){if(!['chauffeur','heli-call','heli-call-pilot'].includes(cmd.service))fail('invalid-service','이동 서비스를 확인해 주세요.');const hid=a.where.startsWith('heli:')?a.where.slice(5):'',pf=aurelisPadHome(hid),home=hid&&!pf?entry(catalog.homes,hid):null;if(pf?!owns(p.pent?.owned,pf):(!home?.heli||!owns(p.homes,home.id)))fail('not-owner','소유한 펜트하우스 헬기만 이용할 수 있어요.',403);if(cmd.service!=='heli-call'&&(s.heist?.active||s.work?.active?.expiresAt>now||s.fishing?.active?.expiresAt>now))fail('service-busy','진행 중인 활동을 먼저 마쳐 주세요.',409);
 if(cmd.service==='chauffeur')spent=charge(s,500);
 else{
  if(!hid||entry(catalog.vehicles,a.r.k).type!=='heli')fail('not-owner','보유 헬기만 호출할 수 있어요.',403);
  PASS_RATE=0;spent=charge(s,cmd.service==='heli-call-pilot'?5500:5000);
 }}result={asset:a.r,...(cmd.service?{service:cmd.service,fare:spent}:{})};break;}
 case 'claim.vehicle':{const K=entry(catalog.vehicles,cmd.kind);if(!K.street||!observation?.car||catalog.fleet?.[observation.kind]!==K.id||now-observation.at>5000)fail('invalid-claim','탑승을 확인하지 못했어요. 다시 시도해 주세요.',409);const g=garage(p,catalog,cmd.home,'car');if(g.a.length>=g.slots||g.bunker)fail('capacity','차고에 빈 자리가 없습니다.');const h=catalog.homes.find(h=>h.id===cmd.home);if(h&&Math.hypot(observation.x-h.x,observation.z-h.z)>100)fail('invalid-claim','내 차고 앞에서 보관해 주세요.');const r={a:uuid(),k:K.id,p:0,c:paint(cmd.color)};if(K.fuel)r.f=K.fuel.capacity;g.a.push(r);result={asset:r};break;}
 case 'redeem.coupon':{
  const code=String(cmd.code||'').trim().toLowerCase();
  s.coupons??={};
  if(Object.hasOwn(s.coupons,code)&&s.coupons[code])fail('already-redeemed','이미 사용한 쿠폰입니다.',409);
  if(code==='ssss7777'){
   const K=entry(catalog.vehicles,'ro_lamella');
   const homes=list(p.homes).filter(id=>catalog.homes.some(h=>h.id===id&&!h.bunker&&h.slots>0));
   const places=[...homes,...list(p.pent?.owned).map(n=>'aurelis-ph-'+n)];
   const home=places.find(id=>{const g=garage(p,catalog,id,'car');return !g.bunker&&g.a.length<g.slots;});
   if(!home)fail('capacity','일반 주택이나 펜트하우스 차고에 한 칸을 비운 뒤 다시 입력해 주세요. 쿠폰은 아직 사용되지 않았어요.',409);
   const r={a:uuid(),k:K.id,p:0,c:K.paint,f:K.fuel.capacity};
   garage(p,catalog,home,'car').a.push(r);
   result={asset:r,home};
  }else{
   const n=Object.hasOwn(coupons,code)?coupons[code]:0;
   if(!money(n)||!n)fail('invalid-coupon','사용할 수 없는 쿠폰입니다.');
   credit(s,n);result={reward:n};
  }
  s.coupons[code]=true;break;
 }
 case 'job.start':{if(typeof cmd.run!=='string'||!/^[A-Za-z0-9_-]{16,100}$/.test(cmd.run))fail('invalid-job','업무 식별자가 필요합니다.');const d=JOBS[cmd.job];if(!d||!plan?.goals?.length)fail('invalid-job','일거리 경로를 확인할 수 없습니다.');const w={...cleanJobSave(s.work),active:s.work?.active||null};if(w.active&&w.active.expiresAt>now)fail('job-active','진행 중인 일거리가 있습니다.',409);if((w.next[cmd.job]||0)>now)fail('job-cooldown','재도전 대기시간이 남았습니다.',409);let owned=false,vehicleKind=d.rental;if(cmd.asset){const a=asset(p,cmd.asset),K=entry(catalog.vehicles,a.r.k);if(!K.jobs?.includes(cmd.job)||!observation?.car||catalog.fleet?.[observation.kind]!==K.id)fail('invalid-job-vehicle','업무에 맞는 개인 장비가 아닙니다.');owned=true;vehicleKind=K.id;}const fee=owned?0:d.fee;spent=charge(s,fee);if(d.cooldown)w.next[cmd.job]=now+d.cooldown;w.active={id:cmd.run,type:cmd.job,owned,fee,startedAt:now,expiresAt:now+3600000,vehicleKind,plan};s.work=w;result={ledger:w,cash:p.cash,plan};break;}
 case 'job.settle':{const w=s.work||{},a=w.active;if(!a||a.id!==cmd.run){if(w.last?.id===cmd.run){result={ledger:w,reward:0,cash:p.cash,already:true};break;}fail('invalid-job','진행 중인 일거리가 아닙니다.',409);}let reward=0;if(cmd.completed){if(!proof||proof.invalid||!proof.finishedAt||proof.id!==a.id||a.expiresAt<now)fail('job-unverified','진행을 확인하지 못했어요. 다시 시도해 주세요.',409);const elapsed=(proof.finishedAt-(proof.raceAt||a.startedAt))/1000,min=a.plan.length/(a.type==='air'?300:130);if((proof.finishedAt-a.startedAt)/1000<min)fail('job-too-fast','운행 시간을 확인할 수 없습니다.',409);const gold=a.type==='race'?Math.max(110,a.plan.length/20):a.type==='air'?Math.max(600,a.plan.length/45):Math.max(300,a.plan.length/10);const punctual=Math.max(0,Math.min(1,1-(elapsed-gold)/(gold*.5))),quality=a.type==='race'?(elapsed<=gold?1:elapsed<=gold*1.5?.5:0):.5+.5*punctual;reward=jobPayout(a.type,quality,a.owned).total;credit(s,reward);}const next={...cleanJobSave(w),active:null};next.runs++;next.earned+=reward;next.last={id:a.id,type:a.type,completed:!!cmd.completed,total:reward,at:now};s.work=next;if(cmd.completed)s.stats={...(s.stats||{}),missions:((s.stats?.missions)|0)+1};result={ledger:next,reward,cash:p.cash};break;}
 case 'buy.vehicle': {
  if(cmd.kind==='sv_sovrano')fail('founders-only','판매 중지 · 최초 가입자 200명 전용 차량입니다.',409);
  if(cmd.kind==='tz_lanza')fail('limited-package-only','SVR 67은 리미티드 패키지 전용 차량입니다. 현재 판매 준비 중입니다.',409);
  const K=entry(catalog.vehicles,cmd.kind),type=K.type;
  const dealer=dealerForVehicle(K);
  if(dealer&&(cmd.dealer!==dealer.id||!standingAtDealer(dealer,observation,now)))
   fail(dealer.code,dealer.message,409);
  if(K.edition){
   const {cap}=K.edition;
   if(!Number.isSafeInteger(editionSold)||editionSold<0)fail('stock-unavailable','한정 판매 수량을 확인할 수 없어요.',503);
   if(editionSold>=cap)fail('sold-out','한정 수량이 모두 판매됐어요.',409);
   if(cmd.color!==K.paint)fail('fixed-edition','한정판 출고색을 확인해 주세요.');
  }
  if(dealer&&!dealerStockOpen)fail('dealer-out-of-stock','지금은 재고가 없어요',409);
  if(K.sale===false)fail('not-for-sale','상점에서 판매하지 않는 차량입니다.');if(K.id==='war_drone')fail('invalid-command','드론 라이선스 구매를 이용해 주세요.');
  if(type==='boat'){p.boats??={seq:0,boats:[]};if(list(p.boats.boats).length>=200)fail('capacity','보유 한도입니다.');}
  let target;if(type==='car'||type==='plane')target=garage(p,catalog,cmd.home,type);
  if(target&&(target.a.length>=target.slots||type==='car'&&!!K.bunker!==!!target.bunker))fail('capacity','맞는 차고에 빈 자리가 없습니다.',409);
  if(type==='heli'){const pf=aurelisPadHome(cmd.home);if(pf){if(!owns(p.pent?.owned,pf))fail('not-owner','내 헬리패드가 아닙니다.',403);}else{const h=entry(catalog.homes,cmd.home);if(!owns(p.homes,cmd.home)||!h.heli)fail('not-owner','내 헬리패드가 아닙니다.',403);}p.helis??={};if(p.helis[cmd.home])fail('capacity','헬리패드가 이미 차 있습니다.',409);}
  const rim=cmd.nfRim??0;
  if(![0,1,2,3].includes(rim)||(rim&&!['nf_bastion900','nf_velion','nf_s9_noir','nf_auvx7','nf_vxr1'].includes(K.id)))fail('invalid-command','휠 옵션을 확인해 주세요.');
  spent=charge(s,K.price+(rim?300000:0),!!K.edition);const r={a:uuid(),k:K.id,p:spent,c:paint(cmd.color)};
  if(rim)r.nfRim=rim;
  if(K.edition)r.editionNo=editionSold+1;
  if(K.fuel)r.f=K.fuel.capacity;
  if(type==='boat'){r.id='boat-'+(++p.boats.seq);r.col=r.c;p.boats.boats.push(r);}
  else if(type==='plane'){r.id='air-'+(p.hangars.seq=(p.hangars.seq||0)+1);target.a.push(r);}
  else if(type==='heli')p.helis[cmd.home]=r;else target.a.push(r);
  result={asset:r};break;
 }
 case 'sell.vehicle':{
  const a=asset(p,cmd.asset),K=entry(catalog.vehicles,a.r.k);if(K.type!=='car')fail('unsupported-sale','이 탈것의 판매는 지원하지 않습니다.');
  const refund=saleRefund(a.r.p);a.remove();credit(s,refund);result={refund};break;
 }
 case 'buy.home':{const h=entry(catalog.homes,cmd.id);if(owns(p.homes,h.id))fail('already-owned','이미 보유 중입니다.',409);spent=charge(s,h.price);add(p,'homes',h.id);p.cars??={};p.cars[h.id]=[];p.designs??={};p.designs[h.id]=(h.bunker?catalog.bunkerDesigns:catalog.homeDesigns)?.includes(cmd.design)?cmd.design:h.bunker?'military':'coastal';if(!Object.hasOwn(p,'spawn')&&!p.pent?.spawn)p.spawn=h.id;break;}
 case 'buy.showcase':{const id=showcaseHome(p,cmd.id,catalog);p.showcase??={};if(Object.hasOwn(p.showcase,id))fail('already-owned','이미 만든 전시대예요.',409);spent=charge(s,catalog.showcasePrice);p.showcase[id]=null;result={showcase:id};break;}   // 2027-01-01 펜트하우스 거실 차 전시
 case 'showcase.car':{const id=showcaseHome(p,cmd.id,catalog);if(!p.showcase||!Object.hasOwn(p.showcase,id))fail('needs-option','먼저 거실 차 전시를 만들어 주세요.',409);const a=cmd.asset??null;if(a!==null){if(typeof a!=='string'||a.length>80)fail('invalid-command','차를 확인해 주세요.');const x=asset(p,a),K=entry(catalog.vehicles,x.r.k);if(K.type!=='car')fail('invalid-command','차만 전시할 수 있어요.');for(const k of Object.keys(p.showcase))if(p.showcase[k]===a)p.showcase[k]=null;}p.showcase[id]=a;result={showcase:id,asset:a};break;}
 case 'buy.hangar':{const h=entry(catalog.hangars,cmd.id);p.hangars??={owned:[],planes:{},seq:0};if(owns(p.hangars.owned,h.id))fail('already-owned','이미 보유 중입니다.',409);spent=charge(s,h.price);add(p.hangars,'owned',h.id);p.hangars.planes??={};p.hangars.planes[h.id]=[];break;}
 case 'buy.penthouse':{const h=list(catalog.penthouses).find(h=>h.floor===cmd.floor)||fail('unknown-item','없는 층입니다.');p.pent??={owned:[],cars:{},rooms:{}};if(owns(p.pent.owned,h.floor))fail('already-owned','이미 보유 중입니다.',409);spent=charge(s,h.price);add(p.pent,'owned',h.floor);break;}
 case 'buy.estate':{const h=entry(catalog.estates,cmd.id);p.estates??={owned:[],theme:{}};if(owns(p.estates.owned,h.id))fail('already-owned','이미 보유 중입니다.',409);spent=charge(s,h.price);add(p.estates,'owned',h.id);p.estates.theme??={};result={estate:h.id};break;}
 case 'estate.option':{const lx=entry(catalog.estates,cmd.id);if(!owns(p.estates?.owned,lx.id))fail('not-owner','내 저택이 아닙니다.',403);if(!lx.luxe)fail('invalid-interior','이 저택은 바꿀 수 없어요.');const op=lx.options?.[cmd.opt];if(!op)fail('unknown-item','없는 옵션입니다.');p.estates.opts??={};const have=list(p.estates.opts[lx.id]);if(have.includes(cmd.opt))fail('already-owned','이미 있는 옵션이에요.',409);if(op.needs&&!have.includes(op.needs))fail('needs-option','먼저 '+(lx.options[op.needs]?.name||op.needs)+'을(를) 추가하세요.',409);spent=charge(s,op.price);p.estates.opts[lx.id]=[...have,cmd.opt];result={estate:lx.id,opt:cmd.opt};break;}
 case 'estate.pick':{const lx=entry(catalog.estates,cmd.id);if(!owns(p.estates?.owned,lx.id))fail('not-owner','내 저택이 아닙니다.',403);if(!lx.luxe)fail('invalid-interior','이 저택은 바꿀 수 없어요.');if(!Object.hasOwn(catalog.estatePicks||{},cmd.key)||!list(catalog.estatePicks[cmd.key]).includes(cmd.val))fail('invalid-interior','없는 선택입니다.');if((cmd.key==='court'||cmd.key==='range')&&!list(p.estates.opts?.[lx.id]).includes(cmd.key))fail('needs-option','먼저 '+(lx.options?.[cmd.key]?.name||cmd.key)+'을(를) 추가하세요.',409);p.estates.picks??={};p.estates.picks[lx.id]={...(p.estates.picks[lx.id]||{}),[cmd.key]:cmd.val};break;}
 case 'estate.style':{const lx=entry(catalog.estates,cmd.id);if(!owns(p.estates?.owned,lx.id))fail('not-owner','내 저택이 아닙니다.',403);if(!lx.luxe)fail('invalid-interior','이 저택은 바꿀 수 없어요.');if(!list(catalog.estateStyles).includes(cmd.style))fail('invalid-interior','없는 스타일입니다.');p.estates.style??={};p.estates.style[lx.id]=cmd.style;break;}
 case 'estate.room':{const lx=entry(catalog.estates,cmd.id);if(!owns(p.estates?.owned,lx.id))fail('not-owner','내 저택이 아닙니다.',403);if(!lx.luxe)fail('invalid-interior','이 저택은 바꿀 수 없어요.');if(!list(catalog.estateRooms).includes(cmd.room)||!(cmd.use==='default'||list(catalog.estateUses).includes(cmd.use)))fail('invalid-interior','바꿀 수 없는 방이에요.');p.estates.rooms??={};const rr={...(p.estates.rooms[lx.id]||{})};if(cmd.use==='default')delete rr[cmd.room];else rr[cmd.room]=cmd.use;p.estates.rooms[lx.id]=rr;break;}
 case 'estate.theme':{if(!owns(p.estates?.owned,cmd.id))fail('not-owner','내 저택이 아닙니다.',403);if(!list(catalog.estateThemes).includes(cmd.theme))fail('invalid-interior','없는 인테리어입니다.');p.estates.theme??={};p.estates.theme[cmd.id]=cmd.theme;break;}
 case 'buy.gun':{const w=entry(catalog.guns,cmd.id);if(owns(p.guns,w.id))fail('already-owned','이미 보유 중입니다.',409);spent=charge(s,w.price);add(p,'guns',w.id);break;}
 case 'buy.clothes':{const q=entry(catalog.clothes,cmd.id);p.clothes??={owned:[0]};if(!owns(p.clothes.owned,q.id)){spent=charge(s,q.p);add(p.clothes,'owned',q.id);}break;}
 case 'buy.face':{const q=entry(catalog.faces,cmd.id);if(!(q.p>0))fail('unknown-item','무료 표정은 살 필요가 없어요.');p.clothes??={owned:[0]};if(!owns(p.clothes.faces,q.id)){spent=charge(s,q.p);add(p.clothes,'faces',q.id);}break;}   // 2026-11-21 옷장 애니풍 표정
 case 'buy.luxury':{const q=list(catalog.lux).find(q=>q.k===cmd.kind&&q.id===cmd.id)||fail('unknown-item','없는 상품입니다.');const key={t:'tops',b:'bottoms',w:'watches'}[q.k];p.lux??={tops:[],bottoms:[],watches:[]};if(!owns(p.lux[key],q.id)){if(q.o?.tier&&catalog.lux.some(w=>w.k==='w'&&w.brand===q.brand&&w.o?.tier<q.o.tier&&!owns(p.lux.watches,w.id)))fail('prerequisite','앞 단계 시계를 먼저 소장해야 합니다.');spent=charge(s,q.p);add(p.lux,key,q.id);}break;}
 case 'buy.drone':{const q=entry(catalog.vehicles,cmd.kind);if(q.id!=='war_drone')fail('unknown-item','없는 장비입니다.');if(p.war?.drone)fail('already-owned','이미 보유 중입니다.',409);spent=charge(s,q.price);p.war={drone:true};break;}
 case 'buy.armor':{const q=catalog.armor[cmd.index];if(!q)fail('unknown-item','없는 방탄복입니다.');if((p.armor||0)>=q.v)fail('already-owned','현재 방탄복으로 충분합니다.',409);spent=charge(s,q.p);p.armor=q.v;break;}
 case 'buy.parts':{if(!owns(p.guns,cmd.weapon))fail('not-owner','내 무기가 아닙니다.',403);if(!Array.isArray(cmd.selection)||cmd.selection.length!==catalog.partSlots.length)fail('invalid-parts','파츠를 확인해 주세요.');p.gunmods??={};const r=p.gunmods[cmd.weapon]??={o:[],e:[]};cmd.selection.forEach((i,k)=>{const slot=catalog.partSlots[k],q=catalog.parts[slot]?.[i];if(!q||!catalog.partAllowed[cmd.weapon]?.[slot]?.[i])fail('invalid-parts','장착할 수 없는 파츠입니다.');const id=slot+':'+q.id;if(i&&!owns(r.o,id)){spent+=q.p;r.o.push(id);}});charge(s,spent);r.e=[...cmd.selection];break;}
 case 'buy.interior':{if(!owns(p.pent?.owned,cmd.floor))fail('not-owner','내 층이 아닙니다.',403);if(!Array.isArray(cmd.selection)||cmd.selection.length!==6)fail('invalid-interior','인테리어 선택을 확인해 주세요.');p.pent.rooms??={};const r=p.pent.rooms[cmd.floor]??={sel:[0,0,0,0,0,0],own:['','','','','','']};cmd.selection.forEach((i,k)=>{if(!Number.isInteger(i)||!catalog.pentSets[i])fail('invalid-interior','없는 인테리어입니다.');const have=String(r.own[k]||'').split(',').filter(Boolean).map(Number);if(i&&!have.includes(i)){spent+=catalog.pentItemPrices[k][i];have.push(i);r.own[k]=have.join(',');}});if(cmd.selection[0]&&cmd.selection.every(i=>i===cmd.selection[0]))spent=Math.round(spent*.8/10000)*10000;charge(s,spent);r.sel=[...cmd.selection];break;}
 case 'buy.tuning':{const a=asset(p,cmd.asset);if(a.r.k==='rs_aeterna_vantorre_gt')fail('fixed-edition','VANTORRE GT는 출고 사양이 고정되어 있어요.');const t=tuneClean(cmd.tuning),c=paint(cmd.color);delete t.ee;if(a.r.t?.ee)t.ee=a.r.t.ee;spent=charge(s,tuningCost({t:a.r.t,c:a.r.c},{t,c},catalog.tune));a.r.t=t;a.r.c=c;result={asset:a.r};break;}
 case 'tune.enhance':{const a=asset(p,cmd.asset),t=tuneClean(a.r.t||{}),E=catalog.tune?.ee;if(!E)fail('invalid-command','강화를 쓸 수 없습니다.');if((t.e||0)<3)fail('enhance-locked','엔진 3단계부터 강화할 수 있어요.');const lv=t.ee||0;if(lv>=E.rate.length)fail('enhance-max','이미 최고 단계예요.');spent=charge(s,E.cost[lv]);const ok=roll(10000)<Math.round(E.rate[lv]*100);if(ok)t.ee=lv+1;a.r.t=t;result={asset:a.r,success:ok,level:t.ee||0};break;}
 case 'buy.skinbox':{const B=entry(catalog.boxes,cmd.id);const sk=skinsV2(p);if(cmd.ticket===true){sk.tickets??={};const n=sk.tickets[B.id]|0;if(n<1)fail('no-ticket','뽑기권이 없어요.',409);sk.tickets[B.id]=n-1;}else spent=charge(s,B.price);if(B.pity)sk.pity=(sk.pity||0)+1;let n=roll(1000000)/1000000,t=0;for(;t<4&&n>=B.odds[t];t++)n-=B.odds[t];let pool=catalog.skins.filter(k=>k.t===t),pity=false;if(B.pity&&sk.pity>=catalog.pity&&t!==4){pool=catalog.skins.filter(k=>k.t===4);const fresh=pool.filter(k=>!owns(sk.inv,k.id));if(fresh.length)pool=fresh;pity=true;}const win=pool[roll(pool.length)];if(win.t===4&&B.pity)sk.pity=0;const dup=owns(sk.inv,win.id),back=0;add(sk,'inv',win.id);sk.stock[win.id]=(sk.stock[win.id]|0)+1;result={skin:{id:win.id,dup,back,pity,box:B.id,count:sk.stock[win.id]}};break;}
 case 'skin.apply':{   // 스킨 입히기 (영구 · 되돌릴 수 없음)
  const sk=skinsV2(p),w=cmd.weapon,id=cmd.skin;if(typeof w!=='string'||w==='fists'||!owns(p.guns,w))fail('not-owner','가진 총에만 스킨을 입힐 수 있어요.',403);
  if(!catalog.skins.some(k=>k.id===id))fail('invalid-skin','없는 스킨이에요.');if(sk.eq[w])fail('skin-locked','이 총은 이미 스킨이 입혀져 있어서 바꿀 수 없어요.',409);
  if((sk.stock[id]|0)<1)fail('no-skin','남은 스킨이 없어요.',409);sk.stock[id]--;if(!sk.stock[id])delete sk.stock[id];sk.eq[w]=id;result={weapon:w,skin:id};break;}
 case 'skin.sell':{   // 남은 스킨 1장 팔기 (입힌 스킨은 못 팖)
  const sk=skinsV2(p),id=cmd.id,S=catalog.skins.find(k=>k.id===id);if(!S)fail('invalid-skin','없는 스킨이에요.');if((sk.stock[id]|0)<1)fail('no-skin','팔 수 있는 스킨이 없어요.',409);
  sk.stock[id]--;if(!sk.stock[id])delete sk.stock[id];if(!sk.stock[id]&&!Object.values(sk.eq).includes(id))sk.inv=list(sk.inv).filter(x=>x!==id);const reward=SKIN_SELL[S.t]|0;credit(s,reward);result={id,reward,count:sk.stock[id]|0};break;}
 case 'buy.food':{const menu=entry(catalog.menus,cmd.shop).menu,q=menu[cmd.index];if(!q)fail('unknown-item','없는 메뉴입니다.');spent=charge(s,q[1]);result={heal:q[2]||0};break;}
 case 'npc.pay':{   // 2026-11-27 거리 NPC 에게 직접 정한 금액 : 공연 팁 $1~20 · 푸드트럭 $15~30 · 구걸 $1~100 (돈은 정수 달러)
  const L=NPC_PAY[cmd.kind];if(!L)fail('invalid-command','거래 종류를 확인해 주세요.');const n=cmd.amount;
  if(!Number.isSafeInteger(n)||n<L[0]||n>L[1])fail('invalid-amount','$'+L[0]+' ~ $'+L[1]+' 사이로 정해 주세요.');
  if(s.property.cash<n)fail('insufficient-funds','잔액이 부족해요.',409);s.property.cash-=n;spent=n;result={heal:cmd.kind==='food'?Math.min(25,Math.round(n*.8)):cmd.kind==='ice'?Math.min(15,n+5):0,kind:cmd.kind,amount:n};break;}
 case 'buy.heal':spent=charge(s,catalog.healPrice);break;
 case 'buy.rental':spent=charge(s,entry(catalog.rentals,cmd.id).fee);break;
 case 'buy.fuel':{const a=asset(p,cmd.asset),K=entry(catalog.vehicles,a.r.k);if(!K.fuel)fail('unknown-item','주유할 수 없는 차량입니다.');const have=Number.isFinite(a.r.f)?a.r.f:K.fuel.capacity,amount=cmd.amount==='full'?K.fuel.capacity:cmd.amount;if(!Number.isFinite(amount)||amount<0)fail('invalid-fuel','주유량을 확인해 주세요.');const liters=Math.min(K.fuel.capacity-have,amount);spent=charge(s,Math.round(liters*20));a.r.f=have+liters;result={liters,cost:spent,capacity:K.fuel.capacity};break;}
 case 'pass.claim':result=passClaim(s,cmd,catalog,now,{credit,uuid});break;
 case 'pass.sync':passState(s,now);result={pass:s.pass||null};break;
 case 'buy.baypent':case 'bay.stay':case 'bay.stay.auto':case 'bay.stay.renew':{const r=bayStayCommand(s,cmd,now,{charge,fail});spent=r.spent;result=r.result;break;}
 default:fail('unsupported-command','지금은 이용할 수 없어요.');
 }
 if(PASS_SAVED>0)passNoteDiscount(s,PASS_SAVED,now);const passXp=passAfterCommand(s,cmd,result,spent,now);if(passXp)result={...result,passXp};if(PASS_SAVED>0)result={...result,passSaved:PASS_SAVED};PASS_RATE=0;PASS_SAVED=0;
 s.version++;s.updatedAt=now;return {account:s,result:{...result,spent},...(flightSave?{save:flightSave}:{}),...(taxiPosition?{position:taxiPosition}:{})};
}

// Saves may move existing assets between owned garages and consume fuel/armor;
// no save proposal can mint assets, change paid price, grant items or set cash.
export function applyProgress(account,proposal,catalog,now=Date.now()){
 const s=copy(account),p=s.property,v=proposal?.property||{};
 const all=assetSlots(p),offered=assetSlots(v),seen=new Set();
 for(const o of offered){if(!o.r.a||seen.has(o.r.a))fail('invalid-assets','차량 식별자를 확인해 주세요.');seen.add(o.r.a);const a=all.find(a=>a.r.a===o.r.a);if(!a||a.r.k!==o.r.k)fail('forged-assets','사용할 수 없는 항목이에요.',403);if(o.r.p!==a.r.p)fail('forged-price','구매 가격을 바꿀 수 없습니다.',403);
  const K=catalog.vehicles.find(k=>k.id===a.r.k);if(Number.isFinite(o.r.f)&&K?.fuel)a.r.f=Math.min(a.r.f??K.fuel.capacity,Math.max(0,o.r.f));
  if(a.where!==o.where){const plane=a.where.startsWith('plane:')&&o.where.startsWith('plane:');if(!plane&&(!a.where.startsWith('car:')&&!a.where.startsWith('pent:')&&a.where!=='over'&&a.where!=='starter'||!o.where.startsWith('car:')&&!o.where.startsWith('pent:')&&o.where!=='over'))fail('invalid-transfer','다른 종류의 보관소로 옮길 수 없습니다.');
   if(o.where==='over')fail('invalid-transfer','예비 저장 목록으로 임의 이동할 수 없습니다.');
   let to;{const id=plane?o.where.slice(6):o.where.startsWith('pent:')?'aurelis-ph-'+o.where.slice(5):o.where.slice(4);const h=garage(p,catalog,id,plane?'plane':'car');if(a.where==='over'&&h.a.length>=h.slots)continue;if(h.a.length>=h.slots||!plane&&!!K?.bunker!==!!h.bunker)fail('capacity','목적지 차고를 확인해 주세요.');to=h.a;}
   a.remove();to.push(a.r);
  }
 }
 // Missing assets are deliberately retained: a partial snapshot must not delete a purchase.
 for(const [id,design]of Object.entries(v.designs||{})){const h=catalog.homes.find(h=>h.id===id);if(h&&owns(p.homes,id)&&(h.bunker?catalog.bunkerDesigns:catalog.homeDesigns)?.includes(design)){p.designs??={};p.designs[id]=design;}}
 const homeSpawn = typeof v.spawn==='string' && owns(p.homes,v.spawn);
 const towerSpawn = Number.isInteger(v.pent?.spawn) && owns(p.pent?.owned,v.pent.spawn);
 if(towerSpawn){
  p.spawn=null;
  p.pent.spawn=v.pent.spawn;
 }else if(homeSpawn){
  p.spawn=v.spawn;
  if(p.pent)p.pent.spawn=null;
 }else{
  if(Object.hasOwn(v,'spawn')&&v.spawn===null)p.spawn=null;
  if(p.pent&&v.pent&&Object.hasOwn(v.pent,'spawn')&&v.pent.spawn===null)p.pent.spawn=null;
 }
 if(Number.isFinite(v.armor))p.armor=Math.min(p.armor||0,Math.max(0,v.armor));
 for(const [wid,r]of Object.entries(v.gunmods||{})){if(wid==='__skins')continue;const own=p.gunmods?.[wid];if(!own)continue;const e=list(r.e);if(e.length!==catalog.partSlots.length)continue;if(e.every((i,k)=>i===0||owns(own.o,catalog.partSlots[k]+':'+catalog.parts[catalog.partSlots[k]]?.[i]?.id)))own.e=e;}
 const sk=p.gunmods?.__skins;if(sk&&sk.v!==2){sk.eq??={};for(const [wid,id]of Object.entries(v.gunmods?.__skins?.eq||{}))if(owns(p.guns,wid)&&owns(sk.inv,id))sk.eq[wid]=id;skinsV2(p);}   // v2 부터 입히기는 서버 명령 skin.apply 로만
 for(const [floor,r]of Object.entries(v.pent?.rooms||{})){const own=p.pent?.rooms?.[floor];if(own&&list(r.sel).length===6&&r.sel.every((i,k)=>i===0||String(own.own[k]).split(',').includes(String(i))))own.sel=r.sel;}
 s.version++;s.updatedAt=now;
 const save={property:p};for(const k of ['x','y','z','yaw'])if(Number.isFinite(proposal?.[k])&&Math.abs(proposal[k])<=100000)save[k]=proposal[k];
 // A delayed departure autosave must never undo an already paid flight on reload.
 if(s.flight?.pending)Object.assign(save,s.flight.arrival);
 if(s.cityTaxi?.pending)Object.assign(save,s.cityTaxi.arrival);
 if(typeof proposal?.tod==='string')save.tod=proposal.tod.slice(0,20);
 // Ammo/health/physics remain outside this economy boundary, but weapon ownership is authoritative.
 return {account:s,save};
}
