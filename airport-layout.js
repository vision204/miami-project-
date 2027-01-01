// Shared airport layout. tools/apply-airport-project.mjs copies this to assets/aviation.
export const AIRPORTS_LAYOUT={revision:4,fare:1000,boardingMs:2200,terminals:[
 {id:'mia',name:'MIAMI INTERNATIONAL',destination:'SUNHORN AIRPORT',x:-3350,z:-665,y:3.65,w:420,d:110,height:44,ticket:{x:-3370,z:-650},arrival:{x:-3350,y:3.7,z:-625,yaw:-1.5707963267948966}},
 {id:'sunhorn',name:'SUNHORN AIRPORT',destination:'MIAMI INTERNATIONAL',x:-6170,z:8255,y:8.85,w:220,d:72,height:12,ticket:{x:-6190,z:8270},arrival:{x:-6170,y:8.9,z:8275,yaw:-1.5707963267948966}}
],miaApron:{x0:-3630,x1:-3070,z0:-830,z1:-585},miaRunways:[
 {x0:-4230,x1:-2470,z:-875,w:45,number:'09L'},
 {x0:-4230,x1:-2470,z:-510,w:45,number:'09C'},
 {x0:-4230,x1:-2470,z:-350,w:54,number:'09R'}
],miaTaxi:[{x0:-4230,x1:-2470,z:-945,w:24},{x0:-4230,x1:-2470,z:-555,w:22},{x0:-4230,x1:-2470,z:-425,w:22}],hangars:{
 hangar_prestige:{x:-3900,z:-1020,front:1},hangar_executive:{x:-3690,z:-1020,front:1},hangar_business:{x:-3520,z:-1020,front:1},
 hangar_starter:{x:-3540,z:-3510},hangar_club:{x:-3420,z:-3510},hangar_standard:{x:-3290,z:-3510}
}};
// Northwest arrival walkways, sourced from the shipped activity bake.
export const NW_FLIGHT_STOPS=[
 {"id":"nw-westport","city":"Westport","name":"Westport Pacific","y":5.480839998584254,"ticket":{"x":-37309.13,"z":-3236.42},"arrival":{"x":-37309.13,"y":5.480839998584254,"z":-3236.42,"yaw":-1.5707963267948966}},
 {"id":"nw-baycrest","city":"Baycrest","name":"Baycrest Municipal","y":7.615497391177169,"ticket":{"x":-36874,"z":-8906.5},"arrival":{"x":-36874,"y":7.615497391177169,"z":-8906.5,"yaw":-1.5707963267948966}},
 {"id":"nw-solara","city":"Solara","name":"Solara Field","y":100.52526754139592,"ticket":{"x":-33877.366580329566,"z":-3394.7054108468274},"arrival":{"x":-33877.366580329566,"y":100.52526754139592,"z":-3394.7054108468274,"yaw":0.7853981633974483}},
 {"id":"nw-delta-haven","city":"Delta Haven","name":"Delta Regional","y":11.01179354952341,"ticket":{"x":-14775.365624999999,"z":-9799.631249999999},"arrival":{"x":-14775.365624999999,"y":11.01179354952341,"z":-9799.631249999999,"yaw":-1.5707963267948966}},
 {"id":"nw-lakefront","city":"Lakefront","name":"Lakefront Airfield","y":91.30802670352062,"ticket":{"x":-14732.543749999997,"z":-15906.66875},"arrival":{"x":-14732.543749999997,"y":91.30802670352062,"z":-15906.66875,"yaw":1.5707963267948966}},
 {"id":"nw-iron-junction","city":"Iron Junction","name":"Iron Valley Field","y":196.45753913620638,"ticket":{"x":-6414.625,"z":-18901.78125},"arrival":{"x":-6414.625,"y":196.45753913620638,"z":-18901.78125,"yaw":0}},
 {"id":"nw-union-capital","city":"Union Capital","name":"Capital National","y":5.668262920425987,"ticket":{"x":-5834.340026231443,"z":-12769.673083131971},"arrival":{"x":-5834.340026231443,"y":5.668262920425987,"z":-12769.673083131971,"yaw":-0.7853981633974483}},
 {"id":"nw-harborline","city":"Harborline","name":"Harborline Gateway","y":5.73865308182913,"ticket":{"x":-461.7371567773474,"z":-19410.92979873991},"arrival":{"x":-461.7371567773474,"y":5.73865308182913,"z":-19410.92979873991,"yaw":-0.7853981633974483}}
];
export function airportTerminal(id){return AIRPORTS_LAYOUT.terminals.find(t=>t.id===id)||NW_FLIGHT_STOPS.find(t=>t.id===id);}
export function airportRoutes(from){
 if(from==='mia')return [AIRPORTS_LAYOUT.terminals[1],...NW_FLIGHT_STOPS];
 return airportTerminal(from)?[AIRPORTS_LAYOUT.terminals[0]]:[];
}
export function airportDestination(from,to){
 // Old clients omit the destination for the original two-way service.
 return airportRoutes(from).find(t=>t.id===(to===undefined?(from==='mia'?'sunhorn':'mia'):to));
}
