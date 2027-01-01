import{assetSlots}from'./economy-engine.js';
import{aurelisPrivate}from'./aurelis-privacy.js';
import {parseAnimal,RESPAWN_MS} from './hunting-catalog.js';
const HP={zebra:130,wildebeest:140,gazelle:45,warthog:60,ostrich:70,giraffe:240,elephant:700,lion:200,cheetah:110,hyena:100,buffalo:380,rhino:520,hippo:480,
 // 미국 대륙 맵 (2026-11-16) — nwwild.mjs 의 hp 와 같다
 bison:900,elk:420,deer:160,pronghorn:140,coyote:110,wolf:170,grizzly:1100,mustang:380,cattle:420,eagle:40,alligator:260};
// All authorization data comes from the server ledger. The browser never supplies a grant.
export class CombatSecurity{
 constructor({catalog,rules,account,now=Date.now}){Object.assign(this,{catalog,rules,account,now});this.lives=new Map();this.shots=new Map();this.hunts=new Map();}
 init(p,a){if(p.uid&&this.lives.has(p.uid))p.life=this.lives.get(p.uid);if(!p.life)p.life={hp:100,armor:Math.max(0,a?.property?.armor||0),shieldUntil:this.now()+120000,deadUntil:0};if(p.uid)this.lives.set(p.uid,p.life);p.life.lastAt=this.now();if(this.lives.size>5000)for(const[id,l]of this.lives)if(this.now()-l.lastAt>3600000)this.lives.delete(id);return p.life;}
 private(p){if(aurelisPrivate(p))return true;const a=p.access?.property;if(!a)return false;return (this.rules.privateZones||[]).some(q=>{const owns=q.kind==='hangar'?a.hangars?.owned?.includes(q.id):a.homes?.includes(q.id);if(!owns)return false;const dx=p.s[0]-q.x,dz=p.s[2]-q.z,co=Math.cos(q.rot||0),si=Math.sin(q.rot||0);return Math.abs(dx*co+dz*si)<=q.w+2&&Math.abs(-dx*si+dz*co)<=q.d+2&&p.s[1]>=q.y-2&&p.s[1]<=q.y+q.h+2;});}
 state(p){if((p.s[7]&128)&&!this.private(p))p.s[7]&=~128;const l=this.init(p),now=this.now();if(l.hp<=0&&now>=l.deadUntil&&p.s[9]>0){l.hp=100;l.armor=0;l.shieldUntil=now+120000;}l.hp=Math.min(l.hp,p.s[9]);if(l.hp<=0&&!l.deadUntil){l.deadUntil=now+4000;l.armor=0;}if(l.hp>0)l.deadUntil=0;p.s[9]=l.hp;p.s[7]=(p.s[7]&~(32|16))|(l.hp<=0?16:0)|(now<l.shieldUntil?32:0);}
 alive(p){return !this.private(p)&&!!p.uid&&p.ready&&p.s[9]>0&&!(p.s[7]&(16|128))&&this.now()-(p.stateAt||0)<2000;}
 weapon(a,i){if(!Number.isInteger(i))return null;const base=this.rules.weapons[i];if(!base||base.id!=='fists'&&!a?.property?.guns?.includes(base.id))return null;const w={...base};for(const [j,slot]of this.catalog.partSlots.entries()){const n=a?.property?.gunmods?.[base.id]?.e?.[j],part=this.catalog.parts[slot]?.[n||0];if(part){w.damage*=part.dmg||1;w.pvp*=part.dmg||1;w.range*=part.range||1;}}return w;}
 shot(p,w,now=this.now()){const last=this.shots.get(p.uid);if(last&&now-last.at<Math.max(last.rate,w.rate)*850-25)return false;this.shots.set(p.uid,{at:now,rate:w.rate});if(this.shots.size>10000)for(const [id,s]of this.shots)if(now-s.at>60000)this.shots.delete(id);this.init(p).shieldUntil=0;p.s[7]&=~32;return true;}
 startFistDodge(player,target,now=this.now()){
  if(!target||target===player||!this.alive(player)||!this.alive(target))return false;
  if(player.s[4]||target.s[4]||player.s[7]&2||this.rules.weapons[player.s[8]]?.id!=='fists')return false;
  if(Math.hypot(player.s[0]-target.s[0],player.s[1]-target.s[1],player.s[2]-target.s[2])>4.4)return false;
  const life=this.init(player);
  if(now<(life.fistDodgeNext||0))return false;
  life.fistDodgeNext=now+840;
  life.fistDodgeUntil=now+255;
  life.fistDodgeTarget=target.id;
  return true;
 }
 async hit(p,target,m){if(!this.alive(p)||!target?.ready||this.private(target)||p===target||target.s[9]<=0||this.now()-(target.stateAt||0)>2500)return null;const a=await this.account(p.uid);if(!a||!this.alive(p)||this.private(target))return null;if(m.source==='fighter'){if(!await this.fighter(p))return null;const k=this.catalog.vehicles.find(k=>k.id===this.catalog.fleet[p.s[5]]),tier=k?.price>=50000000?1:k?.price>=30000000?2:k?.price>=15000000?3:4;if(m.arm!=='shell'&&m.arm!=='missile'||m.arm==='shell'&&tier!==1||tier===4)return null;const w={rate:m.arm==='shell'?.15:.8,range:m.arm==='shell'?700:2100,pvp:m.arm==='shell'?36:180};if(Math.hypot(p.s[0]-target.s[0],p.s[1]-target.s[1],p.s[2]-target.s[2])>w.range+20||!this.shot(p,w))return null;return {t:'hurt',from:p.id,w:2,dmg:w.pvp};}const w=this.weapon(a,m.w);if(!w||p.s[4]&&['rpg','sniper'].includes(w.id))return null;const d=Math.hypot(p.s[0]-target.s[0],p.s[1]-target.s[1],p.s[2]-target.s[2]);const now=this.now();
  if(w.id==='fists'&&now<(p.life?.fistDodgeUntil||0))return null;
  if(d>w.range+Math.min(20,2+(p.s[6]+target.s[6])*.12)||!this.shot(p,w,now))return null;
  if(w.id==='fists'&&!target.s[4]&&target.life?.fistDodgeTarget===p.id&&now<target.life.fistDodgeUntil)return null;
  return {t:'hurt',from:p.id,w:m.w,dmg:Math.round(w.pvp)};}
 async fighter(p){if(!this.alive(p)||!p.s[4])return false;const kind=this.catalog.fleet[p.s[5]];if(!kind?.startsWith('fighter_')&&kind!=='war_boram')return false;const a=await this.account(p.uid);if(!a||!this.alive(p)||this.catalog.fleet[p.s[5]]!==kind)return false;const q=a.property;const rows=[...Object.values(q.cars||{}).flat(),...Object.values(q.pent?.cars||{}).flat(),...Object.values(q.hangars?.planes||{}).flat(),...(q.over||[])];return rows.some(r=>r?.k===kind&&typeof r.a==='string');}
 damage(p,dmg){const l=this.init(p),now=this.now();if(!p.ready||l.hp<=0||now<l.shieldUntil||this.private(p))return null;let d=Math.max(0,Math.min(1000,dmg));if(p.s[4])d=Math.round(d*.15);const used=Math.min(l.armor,d);l.armor-=used;l.hp=Math.max(0,l.hp-(d-used));if(l.hp<=0){l.deadUntil=now+4000;l.armor=0;}p.s[9]=l.hp;return this.snapshot(p);}
 snapshot(p){const l=this.init(p);return {t:'combat_state',hp:l.hp,armor:l.armor,shieldUntil:l.shieldUntil,serverNow:this.now()};}
 animal(id,at){const a=parseAnimal(id);if(!a||!Array.isArray(at)||at.length!==3||!at.every(Number.isFinite))return null;if(a.herd!==null){if(id!==(a.nw?'n':'h')+a.herd+'.'+a.i)return null;if(Math.hypot(at[0]-a.x,at[2]-a.z)>a.r*2.4+300)return null;return {...a,hp:Math.round(HP[a.species]*(.85+.3*a.size))};}const plan=this.rules.reptiles.find(p=>'w.'+p.id===id);if(!plan||Math.hypot(at[0]-plan.x,at[2]-plan.z)>14)return null;return {...a,hp:160};}
 async huntHit(p,m,arrived=this.now()){if(!this.alive(p))return false;const a=this.animal(m.animal,m.at);if(!a)return false;const ledger=await this.account(p.uid);let w=this.weapon(ledger,m.w);if(m.source==='car'){const kind=this.catalog.fleet[p.s[5]];if(!p.s[4]||p.s[6]<=5||Math.hypot(p.s[0]-m.at[0],p.s[2]-m.at[2])>12||!assetSlots(ledger?.property||{}).some(a=>a.r.k===kind))return false;w={damage:Math.min(900,p.s[6]*14)/1.8,range:12,rate:.5};}else if(p.s[4])return false;if(!ledger||!w||!this.alive(p)||Math.hypot(p.s[0]-m.at[0],p.s[1]-m.at[1],p.s[2]-m.at[2])>w.range+12)return false;const key=p.uid+':'+a.id,now=this.now();let r=this.hunts.get(key);if(r&&now-r.deadAt<RESPAWN_MS&&r.hp<=0)return false;if(!this.shot(p,w,arrived))return false;if(!r||now-r.at>RESPAWN_MS)r={id:a.id,hp:a.hp,at:now,deadAt:0};r.hp-=w.damage*1.8;r.at=now;r.pos=[...m.at];if(r.hp<=0)r.deadAt=now;this.hunts.set(key,r);if(this.hunts.size>4000)for(const[k,v]of this.hunts)if(now-v.at>RESPAWN_MS)this.hunts.delete(k);return true;}
 huntProof(uid,id){const r=this.hunts.get(uid+':'+id);return r&&r.hp<=0&&this.now()-r.deadAt<RESPAWN_MS?{id,pos:r.pos,deadAt:r.deadAt}:null;}
}
