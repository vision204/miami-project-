// Shared server/client catalogue. Golf-only vehicles, bought with in-game cash.
export const GOLF_CARTS=Object.freeze([
 {id:'caddie_classic',name:'BISCAYNE CADDIE',price:12500,topSpeedKmH:35,color:0x176b57,style:'classic',caption:'클래식 크림 차체 · 딥그린 루프'},
 {id:'dune_runner',name:'DUNE RUNNER',price:32000,topSpeedKmH:37,color:0xcb7442,style:'sport',caption:'개별 펜더 · 높고 짧은 카울 · 하이백 시트'},
 {id:'crown_tourer',name:'CROWN TOURER',price:68000,topSpeedKmH:39,color:0x233d68,style:'tourer',caption:'긴 곡면 노즈 · 아치형 루프 · 독립 가죽 시트'},
].map(Object.freeze));
export const golfCartId=property=>GOLF_CARTS.some(q=>q.id===property?.golfCart?.equipped&&property.golfCart.owned?.includes(q.id))?property.golfCart.equipped:'caddie_classic';
