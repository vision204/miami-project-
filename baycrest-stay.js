// 베이크레스트 펜트하우스 구매 · 호텔 구독 (2027-01-01 Claude)
//  buy.baypent {id}            펜트하우스 구매
//  bay.stay {room,days,auto,replace}  호텔 결제. 같은 방이면 남은 기간에 이어 붙인다. 다른 방은 replace:true 일 때만 바꾼다 (남은 기간은 사라짐)
//  bay.stay.auto {auto}        자동 갱신 켜기 · 끄기 (끄면 낸 기간까지만 묵는다 = 구독 해지)
//  bay.stay.renew              기간이 끝났고 자동 갱신이 켜져 있으면 같은 요금으로 한 번 더. 끝난 지 7일이 넘으면 결제하지 않고 해지
//  저장 : property.baycrest = {owned:[id], stay:{room,days,until,auto,since}}
import {BAY_PENTS,BAY_ROOMS,BAY_PLANS,bayPlanPrice} from './baycrest-stay-table.js';
const DAY=86400000,CAP=120*DAY,LATE=7*DAY;
export const isBayStay=type=>type==='buy.baypent'||typeof type==='string'&&/^bay\.stay(\.auto|\.renew)?$/.test(type);
export function bayStayCommand(s,cmd,now,{charge,fail}){
  const p=s.property,old=p.baycrest,b=p.baycrest={owned:Array.isArray(old?.owned)?old.owned.filter(id=>BAY_PENTS.some(h=>h.id===id)):[],stay:old?.stay??null};
  const room=id=>BAY_ROOMS.find(r=>r.id===id)||fail('unknown-item','없는 방이에요.'),plan=d=>BAY_PLANS.find(q=>q.days===d)||fail('unknown-item','없는 요금제예요.');
  const live=b.stay&&b.stay.until>now?b.stay:null;
  if(cmd.type==='buy.baypent'){
    const h=BAY_PENTS.find(h=>h.id===cmd.id)||fail('unknown-item','없는 매물이에요.');
    if(b.owned.includes(h.id))fail('already-owned','이미 보유 중입니다.',409);
    const spent=charge(s,h.price);b.owned=[...b.owned,h.id];return {spent,result:{pent:h.id}};
  }
  if(cmd.type==='bay.stay'){
    const r=room(cmd.room),q=plan(cmd.days);
    if(live&&live.room!==r.id&&cmd.replace!==true)fail('stay-active','지금 묵는 방이 있어요. 방을 바꾸면 남은 기간은 사라져요.',409);
    const from=live&&live.room===r.id?live.until:now,until=from+q.days*DAY;
    if(until>now+CAP)fail('stay-limit','120일치까지만 미리 낼 수 있어요.',409);
    const spent=charge(s,bayPlanPrice(r,q));b.stay={room:r.id,days:q.days,until,auto:cmd.auto===true,since:live&&live.room===r.id?live.since:now};
    return {spent,result:{stay:{...b.stay}}};
  }
  if(cmd.type==='bay.stay.auto'){
    if(!live)fail('no-stay','지금 구독 중인 방이 없어요.',409);
    b.stay={...live,auto:cmd.auto===true};return {spent:0,result:{stay:{...b.stay}}};
  }
  if(cmd.type==='bay.stay.renew'){
    if(!b.stay||live||!b.stay.auto)return {spent:0,result:{stay:b.stay,renewed:false}};
    if(now-b.stay.until>LATE){b.stay={...b.stay,auto:false};return {spent:0,result:{stay:{...b.stay},renewed:false}};}
    const r=room(b.stay.room),q=plan(b.stay.days);
    const spent=charge(s,bayPlanPrice(r,q));b.stay={...b.stay,until:now+q.days*DAY};return {spent,result:{stay:{...b.stay},renewed:true}};
  }
  fail('unsupported-command','지금은 이용할 수 없어요.');
}
