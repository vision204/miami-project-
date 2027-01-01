import {randomInt} from 'node:crypto';

const MINUTE=60_000;
const DAY=1440;
const BLOCK=480;
const OPEN_MINUTES=20;
const NIGHTFORGE_STANDS={
 nf_bastion900:[-35677.986,-2854.396],
 nf_velion:[-35671.5653,-2852.7033],
 nf_s9_noir:[-35673.254,-2859.3223],
 nf_auvx7:[-35666.8283,-2858.5904],
 nf_vxr1:[-35679.2056,-2861.8528],
};

export function dealerForVehicle(vehicle){
 if(vehicle?.edition?.dealer==='vantorre-atelier'){
  return {id:vehicle.edition.dealer,stand:vehicle.edition.stand,height:2.6,code:'atelier-store-only',
   message:'VANTORRE ATELIER 전시차 앞에서 구매해 주세요.'};
 }
 if(!vehicle||!(Object.hasOwn(NIGHTFORGE_STANDS,vehicle.id)||vehicle.name?.startsWith('NIGHTFORGE ')))return null;
 const point=NIGHTFORGE_STANDS[vehicle.id];
 return {id:'nightforge-la',stand:point&&{x:point[0],y:50.306,z:point[1]},height:2.8,
  code:'nightforge-store-only',message:'LA 금융가 NIGHTFORGE 매장 전시차 앞에서 구매해 주세요.'};
}

export function standingAtDealer(dealer,observation,now){
 const o=observation,s=dealer?.stand;
 return !!(s&&o&&[o.at,o.x,o.y,o.z].every(Number.isFinite)&&
  now-o.at<=3000&&o.at<=now+500&&!o.car&&o.hp>0&&
  Math.abs(o.y-s.y)<=dealer.height&&Math.hypot(o.x-s.x,o.z-s.z)<=4.15);
}

export const stockDay=now=>Math.floor(now/(DAY*MINUTE));
export function createDealerSchedule(vehicles,random=randomInt){
 const starts={};
 for(const vehicle of vehicles){
  if(!dealerForVehicle(vehicle)?.stand||vehicle.sale===false)continue;
  starts[vehicle.id]=Array.from({length:3},(_,i)=>i*BLOCK+random(BLOCK-OPEN_MINUTES+1));
 }
 return starts;
}
export function isDealerStockOpen(schedule,kind,now){
 if(schedule?.day!==stockDay(now)||!Object.hasOwn(schedule.starts??{},kind))return false;
 const minute=Math.floor(now/MINUTE)%DAY;
 return schedule.starts[kind].some(start=>minute>=start&&minute<start+OPEN_MINUTES);
}
