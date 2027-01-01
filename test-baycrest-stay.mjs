// 베이크레스트 펜트하우스 · 호텔 구독 (2027-01-01) : node test-baycrest-stay.mjs
import assert from'node:assert/strict';import fs from'node:fs';import {randomUUID} from'node:crypto';
import {migrateAccount,applyProgress,applyCommand} from'./economy-engine.js';import {BAY_PENTS,BAY_ROOMS,BAY_PLANS,bayPlanPrice} from'./baycrest-stay-table.js';
const catalog=JSON.parse(fs.readFileSync(new URL('./economy-catalog.json',import.meta.url))),DAY=86400000,T=Date.UTC(2027,0,10);
const seed=cash=>migrateAccount({save:{property:{cash,homes:[],guns:['fists']}}},catalog,T),run=(a,cmd,now=T)=>applyCommand(a,cmd,catalog,{now}),no=(a,cmd,code,now=T)=>assert.throws(()=>run(a,cmd,now),e=>e.code===code);
const same=new URL('../assets/northwest/baycrest-stay-table.js',import.meta.url);if(fs.existsSync(same))assert.equal(fs.readFileSync(same,'utf8'),fs.readFileSync(new URL('./baycrest-stay-table.js',import.meta.url),'utf8'),'게임 표와 서버 표가 같아야 한다');
// 펜트하우스
const top=BAY_PENTS.at(-1);let r=run(seed(100_000_000),{type:'buy.baypent',id:top.id});assert.equal(r.result.spent,top.price);assert.equal(r.account.property.cash,100_000_000-top.price);assert.deepEqual(r.account.property.baycrest.owned,[top.id]);
no(r.account,{type:'buy.baypent',id:top.id},'already-owned');no(r.account,{type:'buy.baypent',id:'bay-ph-none'},'unknown-item');no(seed(1000),{type:'buy.baypent',id:top.id},'insufficient-funds');
assert.equal(new Set(BAY_PENTS.map(h=>h.id)).size,BAY_PENTS.length);
// 호텔 : 결제 · 이어 붙이기 · 방 바꾸기 · 한도
const [city,bay]=BAY_ROOMS,[day,week,month]=BAY_PLANS;let a=run(seed(50_000_000),{type:'bay.stay',room:'city',days:7,auto:true});assert.equal(a.result.spent,bayPlanPrice(city,week));assert.equal(a.account.property.baycrest.stay.until,T+7*DAY);
let b=run(a.account,{type:'bay.stay',room:'city',days:1,auto:true},T+DAY);assert.equal(b.account.property.baycrest.stay.until,T+8*DAY);assert.equal(b.account.property.baycrest.stay.since,T);
no(b.account,{type:'bay.stay',room:'bay',days:1},'stay-active',T+DAY);const c=run(b.account,{type:'bay.stay',room:'bay',days:30,replace:true},T+DAY);assert.equal(c.account.property.baycrest.stay.room,'bay');assert.equal(c.account.property.baycrest.stay.until,T+31*DAY);assert.equal(c.result.spent,bayPlanPrice(bay,month));assert.equal(c.account.property.baycrest.stay.auto,false);
let long=seed(900_000_000);for(let i=0;i<4;i++)long=run(long,{type:'bay.stay',room:'city',days:30}).account;no(long,{type:'bay.stay',room:'city',days:1},'stay-limit');
no(seed(1e7),{type:'bay.stay',room:'attic',days:1},'unknown-item');no(seed(1e7),{type:'bay.stay',room:'city',days:3},'unknown-item');no(seed(10),{type:'bay.stay',room:'city',days:1},'insufficient-funds');
// 자동 갱신 · 해지
let q=run(a.account,{type:'bay.stay.renew'},T+DAY);assert.equal(q.result.renewed,false);assert.equal(q.result.spent,0);
q=run(a.account,{type:'bay.stay.renew'},T+8*DAY);assert.equal(q.result.renewed,true);assert.equal(q.result.spent,bayPlanPrice(city,week));assert.equal(q.account.property.baycrest.stay.until,T+15*DAY);
const off=run(a.account,{type:'bay.stay.auto',auto:false},T+DAY);assert.equal(off.account.property.baycrest.stay.auto,false);assert.equal(off.account.property.baycrest.stay.until,T+7*DAY);q=run(off.account,{type:'bay.stay.renew'},T+8*DAY);assert.equal(q.result.spent,0);assert.equal(q.result.renewed,false);
q=run(a.account,{type:'bay.stay.renew'},T+20*DAY);assert.equal(q.result.spent,0);assert.equal(q.account.property.baycrest.stay.auto,false);   // 오래 비운 계정에서는 돈을 빼지 않는다
no(seed(1000),{type:'bay.stay.auto',auto:true},'no-stay');const broke=structuredClone(a.account);broke.property.cash=5;no(broke,{type:'bay.stay.renew'},'insufficient-funds',T+8*DAY);
// 브라우저 저장이 소유 · 기간을 바꿀 수 없다
const forged=structuredClone(a.account.property);forged.baycrest={owned:BAY_PENTS.map(h=>h.id),stay:{room:'royal',days:30,until:9e15,auto:false}};forged.cash=9e9;const after=applyProgress(a.account,{property:forged},catalog).account;assert.deepEqual(after.property.baycrest,a.account.property.baycrest);assert.equal(after.property.cash,a.account.property.cash);
// 클라이언트가 값을 보내도 무시한다
assert.equal(run(seed(100_000_000),{type:'buy.baypent',id:top.id,price:1,quote:1}).result.spent,top.price);
console.log('PASS baycrest stay: penthouse once per account · hotel extend/replace/limit · renew/cancel · prices from the server · browser save cannot forge');
