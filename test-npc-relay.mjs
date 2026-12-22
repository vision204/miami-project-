// Authenticated local relay. No external accounts or persistence.
import { spawn } from 'child_process';import {fileURLToPath} from 'node:url';import assert from 'assert';import { WebSocket } from 'ws';
const PORT = 18000 + Math.floor(Math.random() * 900), srv = spawn(process.execPath, ['server.js'], { cwd: fileURLToPath(new URL('.', import.meta.url)), env: { MIAMI_TEST_AUTH:'1', PORT, ALLOWED_ORIGINS: '' }, stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
for(let n=0;n<100;n++){try{if((await fetch('http://127.0.0.1:'+PORT+'/healthz')).ok)break;}catch{}if(n===99)throw Error('server did not start');await wait(100);}
const open = name => new Promise(res => { const ws = new WebSocket(`ws://localhost:${PORT}/?room=pt&name=${name}`); const c={ws,id:0,ped:[]};
  ws.on('message',(d,bin)=>{if(bin)return;const m=JSON.parse(d.toString());if(m.t==='welcome')c.id=m.id;if(m.t==='npc.cash')(c.cash??=[]).push(m);if(m.t==='authok')c.ok=true;if(m.t==='ped')c.ped.push(m);}); ws.on('open',()=>res(c)); });
const st = (c,x,z,f=0) => c.ws.send(JSON.stringify({t:'s',s:[x,1,z,0,0,0,0,f,0,100]}));
try{
  const A=await open('a'),B=await open('b'),Far=await open('far');await wait(150);for(const [i,c] of [A,B,Far].entries())c.ws.send(JSON.stringify({t:'auth',token:'test:localnpcqa0000'+i,friends:[]}));await wait(400);assert(A.ok&&B.ok&&Far.ok);
  for(let i=0;i<5;i++){st(A,0,0);st(B,30,10);st(Far,5000,5000);await wait(60);}

 st(A,0,0,8);await wait(100);
 const msg={t:'ped',k:[[100,1,1,1,1,1,1],[101,2,1,1,1,1,2]]};
 A.ws.send(JSON.stringify(msg));await wait(300);
 assert.equal(A.cash?.length,2);assert(!B.cash&&!Far.cash);assert.equal(B.ped[0].k.length,1);assert(!Far.ped.length);
 A.ws.send(JSON.stringify(msg));await wait(200);assert.equal(A.cash.length,2);
 console.log('PASS authenticated relay, private pickup, local-only slot, duplicate');
}finally{srv.kill();}
