// Authenticated local relay. No external accounts or persistence.
import { spawn } from 'child_process';import {fileURLToPath} from 'node:url';import assert from 'assert';import { WebSocket } from 'ws';
const PORT = 18000 + Math.floor(Math.random() * 900), srv = spawn(process.execPath, ['server.js'], { cwd: fileURLToPath(new URL('.', import.meta.url)), env: { MIAMI_TEST_AUTH:'1', PORT, ALLOWED_ORIGINS: '' }, stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
for(let n=0;n<100;n++){try{if((await fetch('http://127.0.0.1:'+PORT+'/healthz')).ok)break;}catch{}if(n===99)throw Error('server did not start');await wait(100);}
const open = name => new Promise(res => { const ws = new WebSocket(`ws://localhost:${PORT}/?room=pt&crowd=1&name=${name}`); const c={ws,id:0,ped:[]};
  ws.on('message',(d,bin)=>{if(bin)return;const m=JSON.parse(d.toString());if(m.t==='welcome'){c.id=m.id;c.spawn=m.spawn;}if(m.t==='ride')c.ride=m;if(m.t==='sp')c.sp=m;if(m.t==='crowd')(c.crowd??=[]).push(m);if(m.t==='pedHit')c.hit=m.hit;if(m.t==='spawn')c.spawn=m.spawn;if(m.t==='npc.cash')(c.cash??=[]).push(m);if(m.t==='authok')c.ok=true;if(m.t==='ped')c.ped.push(m);}); ws.on('open',()=>res(c)); });
const st = (c,x,z,f=0) => c.ws.send(JSON.stringify({t:'s',s:[x,1,z,0,0,0,0,f,0,100]}));
try{
 const [a,...rs]=await Promise.all(Array.from({length:6},(_,i)=>open('qa'+i)));
 const tx=(c,m)=>c.ws.send(JSON.stringify(m));
 for(const [i,c] of [a,...rs].entries())tx(c,{t:'auth',token:'test:localrideqa0000'+i,friends:[]});
 await wait(360);
 for(const [idx,n] of [[2,2],[0,5],[1,4]]){
 for(const c of rs){st(c,306,700);c.ride=null;}
 tx(a,{t:'s',s:[305,1,700,0,1,idx,0,0,0,100]});await wait(130);
 for(const c of rs)tx(c,{t:'ride',id:a.id});
 await wait(200);console.log(idx,rs.map(c=>c.ride?.seat||c.ride?.reason));
 assert.equal(new Set(rs.map(c=>c.ride?.seat).filter(Boolean)).size,n-1);
 assert.equal(rs.filter(c=>c.ride?.reason).length,6-n);st(a,305,700);await wait(170);assert(rs.every(c=>c.ride?.reason));}
 tx(a,{t:'sp',g:'golf',k:'join',d:[3,Date.now()+5000,2]});await wait(180);console.log(rs[0].sp);assert.equal(rs[0].sp?.k,'join');
}finally{srv.kill()}