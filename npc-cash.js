import {randomUUID} from 'node:crypto';

// Pedestrians are simulated locally. Correlate reports with recent live combat
// or driving, then issue a short-lived pickup only on the reporting socket.
const repeatDelay=ped=>ped>=0x7d000000&&ped<0x7e000000?45000:120000; // clerk respawn
export function npcDrop(peer,row,now){
 const s=peer.s;
 if(!peer.uid||!peer.ready||!(now-peer.stateAt<2000)||!(s[9]>0)||(s[7]&144)||
    !(now-peer.npcActionAt<3500)||!row.slice(0,4).every(Number.isFinite)||
    Math.hypot(s[0]-row[1],s[1]-row[2],s[2]-row[3])>700)return;
 const drops=peer.npcDrops??=new Map();
 for(const [id,d] of drops){
  if(now-d.at>=120000)drops.delete(id);
  else if(d.ped===row[0]&&now-d.at<repeatDelay(d.ped))return;
 }
 if(drops.size>=120)return;
 const [ped,x,y,z]=row,id=randomUUID();
 drops.set(id,{id,ped,x,y,z,at:now});
 return {t:'npc.cash',id,x,y,z};
}

export function claimNpcCash(s,id,o,now,roll,fail){
 const d=o?.npcDrop;
 if(!d||d.id!==id||!(now>=d.at&&now-d.at<120000))fail('npc-expired','현금을 찾을 수 없어요.',409);
 if(!(now-o.at<2000&&o.hp>0&&!o.car&&!(o.flags&144)&&Math.hypot(d.x-o.x,d.z-o.z)<3.2&&Math.abs(d.y-o.y)<2.5))
   fail('npc-distance','현금 가까이 걸어가 주세요.',409);
 const claims=(s.npcClaims||[]).filter(c=>now-c.at<120000);
 if(claims.some(c=>c.id===id||(c.ped===d.ped&&Math.abs(c.reported-d.at)<repeatDelay(d.ped))))fail('npc-claimed','이미 받은 현금이에요.',409);
 if(claims.filter(c=>now-c.at<60000).length>=60)fail('npc-rate','잠시 뒤 다시 시도해 주세요.',429);
 claims.push({id,ped:d.ped,reported:d.at,at:now});s.npcClaims=claims;
 return 100+roll(201);
}
