// 아이언 정션(피츠버그 느낌) 땅 모양 — 2026-12-31 Claude
//  원래 있던 강(북동) + 새 강(남서)이 북서쪽 끝에서 만나 '삼각형 끝'을 만들고, 합친 강은 새로 돋운 곶을 지나 큰 호수 위 둑에서 끝난다.
//  서쪽 강가에 산등성이, 남쪽 · 북쪽 · 가운데에 언덕. 좌표는 도시 좌표(u 동, v 남). 게임과 서버(물 판정)가 같은 파일을 쓴다.
export const IRON={x:-8084.625,z:-18037.78125,a:.27,pad:268.42945809957575,level:263.3};
const C=Math.cos(IRON.a),S=Math.sin(IRON.a);
export const ironLocal=(x,z)=>[(x-IRON.x)*C+(z-IRON.z)*S,-(x-IRON.x)*S+(z-IRON.z)*C];
export const ironWorld=(u,v)=>[IRON.x+u*C-v*S,IRON.z+u*S+v*C];
const smooth=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t;
// 부드러운 선 : [u,v,값…]
function spline(P,n=10){const o=[];for(let i=0;i<P.length-1;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(P.length-1,i+2)];for(let j=0;j<n;j++){const t=j/n;o.push(b.map((_,k)=>k<2?.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t):mix(b[k],c[k],t)));}}o.push(P.at(-1));return o;}
// 새 강 (만나는 곳 → 상류) · 합친 강 (만나는 곳 → 둑) : [u,v,반폭]
export const ironRiver=spline([[-925,-985,112],[-845,-745,102],[-782,-500,98],[-742,-250,98],[-710,-20,98],[-700,210,98],[-722,430,98],[-762,650,98],[-758,870,96],[-735,1060,92],[-695,1230,86],[-672,1375,76]]);
export const ironOhio=spline([[-760,-1045,120],[-890,-1070,142],[-1010,-1130,152],[-1140,-1210,152],[-1290,-1300,150],[-1450,-1395,150]]);
function flow(L,u,v,sg){let best=1e9,o=[1,0];for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=Math.max(0,Math.min(1,((u-a[0])*dx+(v-a[1])*dy)/l)),d=Math.hypot(u-a[0]-dx*t,v-a[1]-dy*t);if(d<best){best=d;const q=sg/Math.sqrt(l);o=[dx*q,dy*q];}}return [best,o[0]*C-o[1]*S,o[0]*S+o[1]*C];}
function toLine(L,u,v){let best=1e9,w=0,end=0;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],dx=b[0]-a[0],dy=b[1]-a[1],raw=((u-a[0])*dx+(v-a[1])*dy)/(dx*dx+dy*dy),t=Math.max(0,Math.min(1,raw)),d=Math.hypot(u-a[0]-dx*t,v-a[1]-dy*t);if(d<best){best=d;w=mix(a[2],b[2],t);end=i===L.length-1&&raw>1?1:0;}}return [best,w,end];}
// 돋운 곶 (안쪽 = 도시 높이, 바깥 = 호수까지 비탈)
export const ironCape=[[-540,-1260],[-640,-1530],[-880,-1690],[-1160,-1680],[-1330,-1560],[-1400,-1375],[-1455,-1180],[-1440,-900],[-1450,-620],[-1520,-330],[-1580,-60],[-1420,120],[-1000,60],[-640,-640]];
function toCape(u,v){let d=1e9,inside=false;const P=ironCape;for(let i=0,j=P.length-1;i<P.length;j=i++){const [ax,ay]=P[j],[bx,by]=P[i],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((u-ax)*dx+(v-ay)*dy)/(dx*dx+dy*dy)));d=Math.min(d,Math.hypot(u-ax-dx*t,v-ay-dy*t));if((by>v)!==(ay>v)&&u<(ax-bx)*(v-by)/(ay-by)+bx)inside=!inside;}return inside?d:-d;}
// 언덕 : 이름, 등성이 [u,v,높이], 꼭대기 반폭, 비탈 길이
export const ironHills=[
  {name:'west',P:spline([[-1120,-810,64],[-1128,-600,116],[-1150,-350,134],[-1182,-100,130],[-1212,110,112],[-1238,285,80]],6),top:32,run:142},
  {name:'mill',P:spline([[-1312,780,62],[-1330,890,108],[-1312,995,76]],6),top:26,run:138},
  {name:'north',P:spline([[-300,-1430,62],[-60,-1420,92],[170,-1395,70]],6),top:26,run:160},
  {name:'polish',P:spline([[40,575,42],[55,690,64],[42,800,58],[25,890,36]],6),top:24,run:108},
  {name:'cape',P:spline([[-760,-1470,48],[-960,-1560,66],[-1170,-1540,46]],6),top:22,run:120}];
const wave=(u,v)=>Math.sin(u*.021+1.7*Math.sin(v*.013))*.5+Math.sin(v*.027-u*.011)*.32+Math.sin((u+v)*.052)*.18;
export function ironHill(u,v){let h=0;for(const H of ironHills){const [d,k]=toLine(H.P,u,v);if(d>H.top+H.run)continue;const q=k*(1-smooth(H.top,H.top+H.run,d+wave(u,v)*9));if(q>h)h=q;}return h>0?Math.max(0,h*(1+.07*wave(u*1.7,v*1.7))):0;}
// 바깥길은 예전 땅 기준으로 계산한다 (주유소 · 화물 마당 · 공항 자리가 안 바뀌게) → layout.mjs 가 잠깐 끈다
let on=true;export const ironMode=v=>{on=v;};
export const ironNear=(x,z)=>on&&x>-10200&&x<-6900&&z>-20300&&z<-16100;
// 물가까지 거리 (+ 물 안). 합친 강은 곶 가장자리(둑)에서 끝난다
export function ironWater(u,v,cape=toCape(u,v)){const [a,aw,ae]=toLine(ironRiver,u,v),[b,bw]=toLine(ironOhio,u,v);let f=ae?Math.min(aw-a,-1):aw-a;const o=Math.min(bw-b,cape-9);return Math.max(f,o);}
// 격자 길에서 뺄 토막 [왼,오,위,아래] (휘기 전 좌표, 토막 가운데가 안에 들면 뺀다) · 새 강에 놓을 다리 [u,v]
export const ironDrop=[
  [-1400,-766,-1000,-1],[-1400,-989,-1,1],[-989,-765,-104,1],[-1400,-989,1,209],[-1340,-1338,-1000,104],[-1400,-989,209,211],[-1400,-989,375,377],[-1156,-1152,209,560],[-990,-986,-1000,209],[-989,-765,104,106],   // 서쪽 산등성이
  [-1400,-562,-1416,-1414],[-1400,-762,-1414,-1194],[-562,414,-1416,-1414],[-562,213,-1414,-1194],   // 곶 · 북쪽 언덕
  [-1400,-376,-804,-802],[-562,-560,-1000,-638],[-766,-762,-1000,-212],[-1400,-562,-989,-987],[-562,-377,-989,-987],[-766,-562,-640,-634],   // 삼각형 끝 공원
  [-377,-104,-989,-987],[-212,-208,-1194,-987],   // 야구장
  [-212,-208,377,1340],[-209,209,560,990],[-106,106,377,1153],   // 철길 · 가운데 언덕
  [-562,-560,766,1153],[-1000,-377,987,989],   // 제철소
  [636,989,560,562],[802,804,377,764],   // 대학
  [-1341,-1155,764,990],[-1341,-1338,562,1153],   // 서남쪽 언덕
  [804,1192,-1,1],[415,987,-211,-209],
  [-212,-208,-987,-800],[-562,-560,-1191,-988],[-766,-762,-1191,-989]];   // 물가에 남는 짧은 토막
export const ironBridges=[[-745,-298],[-725,-92],[-765,715],[-700,1150]];
// 땅빛 : 마른 올리브색 풀 (사진처럼 어둡게). rgb 를 바로 고친다
export function ironTint(q,x,z,rgb){
  if(!ironNear(x,z)||q.water!==undefined||q.zone==='sea'||q.zone==='shore')return rgb;const [u,v]=ironLocal(x,z),t=(1-smooth(1450,2300,Math.abs(u)))*(1-smooth(1450,2100,Math.abs(v)))*.94;if(t<=0)return rgb;
  const n=wave(u*.8,v*.8)*9,k=[80+n,91+n,52+n*.5];for(let i=0;i<3;i++)rgb[i]+=(k[i]-rgb[i])*t;return rgb;
}
/** 땅 한 점. ground = 원래 땅 (baseTerrain + 도시 물길) */
export function ironGround(x,z,ground){
  const [u,v]=ironLocal(x,z);if(u<-1800||u>560||v<-1960||v>1560)return ground;
  const cape=toCape(u,v),wet=ironWater(u,v,cape),river=ground.zone==='river';
  if(wet>0||river&&u<-640&&u>-1000&&(ground.waterEdge??0)>0&&cape>30&&v<-820&&v>-1190&&u+v*.2>-1010){
    const edge=Math.max(wet,river?ground.waterEdge??0:-1e9);
    const m=flow(ironRiver,u,v,-1),o=flow(ironOhio,u,v,1),q=m[0]<o[0]?m:o;   // 물 흐르는 방향 (모래톱이 안 생긴다)
    return {height:IRON.level-5.5,zone:'river',water:IRON.level,waterEdge:edge,iron:1,channel:[q[1],q[2]]};
  }
  const hill=ironHill(u,v),inPad=Math.abs(u)<1470&&Math.abs(v)<1470,edge=Math.max(wet,ground.waterEdge!==undefined&&ground.zone!=='lake'?ground.waterEdge:-1e9);
  if(river&&!(cape>0&&u<-700))return ground;
  if(cape>0){   // 곶 안
    if(ground.water===undefined&&!inPad){const h=Math.max(ground.height,IRON.pad)+hill;return {height:h,zone:'land',waterEdge:edge,incline:1,iron:1};}
    return {height:IRON.pad+hill,zone:'land',waterEdge:edge,incline:hill>0?smooth(0,5,hill):0,iron:1};
  }
  const slope=IRON.pad+Math.min(0,cape)*1.02+hill*smooth(-60,0,cape);   // 바깥 비탈
  if(ground.zone==='lake'){
    if(slope<=ground.water+.4)return {...ground,waterEdge:Math.min(ground.waterEdge??1e9,-cape-(IRON.pad-ground.water)/1.02+4)};
    return {height:slope,zone:'land',waterEdge:-(slope-ground.water)/1.02-1,incline:1,iron:1};
  }
  if(cape>-175&&!inPad&&slope>ground.height&&ground.water===undefined)return {...ground,height:slope,zone:'land',incline:1,iron:1};
  if(hill>0){const base=inPad?IRON.pad:ground.height;return {...ground,height:base+hill,zone:'land',waterEdge:edge,incline:smooth(0,5,hill),iron:1};}
  return wet>-400&&ground.water===undefined?{...ground,waterEdge:edge}:ground;
}
