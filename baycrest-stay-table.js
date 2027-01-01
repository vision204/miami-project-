// 베이크레스트 펜트하우스 · 호텔 표 (2027-01-01 Claude)
//  assets/northwest/baycrest-stay-table.js = server/baycrest-stay-table.js  (두 파일은 항상 똑같이 둔다. 값은 서버 것으로 결제)
//  돈은 모두 게임 안의 돈이다. 호텔 기간은 현실 시간 기준.
export const BAY_PENTS=[
  {id:'bay-ph-gate',name:'GOLDEN GATE RESIDENCE',tower:'HARBOR CROWN RESIDENCES',floor:49,price:24000000,view:'북서쪽 · 붉은 다리와 노스비치 언덕',desc:'둥근 통유리 거실 · 그랜드 피아노 · 마스터 스위트'},
  {id:'bay-ph-bridge',name:'BAY BRIDGE RESIDENCE',tower:'HARBOR CROWN RESIDENCES',floor:38,price:18000000,view:'북동쪽 · 여객 부두와 만, 회색 다리',desc:'바다 쪽 거실 · 홈바 · 마스터 스위트'},
  {id:'bay-ph-hills',name:'TWIN HILLS RESIDENCE',tower:'OBSIDIAN TOWER',floor:36,price:14000000,view:'남서쪽 · 시내 언덕과 미션 거리',desc:'노을 쪽 거실 · 서재 · 홈짐'},
  {id:'bay-ph-pyramid',name:'PYRAMID RESIDENCE',tower:'OBSIDIAN TOWER',floor:42,price:22000000,view:'북서쪽 · 피라미드 빌딩과 붉은 다리',desc:'높은 거실 · 그랜드 피아노 · 마스터 스위트'},
  {id:'bay-ph-crown',name:'THE CROWN PENTHOUSE',tower:'HARBOR CROWN RESIDENCES',floor:54,price:42000000,view:'사방 360° · 베이크레스트 전체',desc:'최상층 한 층 전체 · 실내 수영장 · 홈바 · 다이닝'},
];
export const BAY_HOTEL={id:'bay-hotel',name:'HARBORLIGHT HOTEL',where:'동쪽 부두 큰길'};
export const BAY_ROOMS=[
  {id:'city',name:'CITY ROOM',floor:12,day:12000,view:'서쪽 · 금융지구 고층 거리'},
  {id:'bay',name:'BAY SUITE',floor:20,day:36000,view:'동쪽 · 만과 회색 다리'},
  {id:'royal',name:'ROYAL SUITE',floor:29,day:120000,view:'사방 · 한 층 전체'},
];
// [날짜, 이름, 하루값 대비 배수]
export const BAY_PLANS=[{days:1,name:'1일',times:1},{days:7,name:'주간 구독',times:5.5},{days:30,name:'월간 구독',times:18}];
export const bayPlanPrice=(room,plan)=>Math.round(room.day*plan.times/1000)*1000;
