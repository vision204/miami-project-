// 2026-11-28 · 디도스 · 남용 대비 (Claude)
// Render 앞단(Cloudflare)이 큰 네트워크 공격은 막아 준다. 이 파일은 그걸 뚫고 들어온 '앱 수준' 남용을 막는다.
//  · IP 마다 벌점(strike)을 쌓고, 1분 안에 벌점이 BAN_AT 을 넘으면 BAN_MS 동안 그 IP 의 HTTP · 웹소켓을 모두 거절한다.
//  · 모든 HTTP 요청(/healthz 빼고)에 IP 당 분당 한도. 넘치면 429 + 벌점.
//  · 서버가 버거우면(이벤트 루프 지연이 길면) 새 웹소켓 접속을 잠깐 받지 않는다 → 이미 들어온 사람은 계속 논다.
import {monitorEventLoopDelay} from 'node:perf_hooks';
export class AbuseGuard{
 constructor({now=Date.now,httpPerMin=600,banAt=20,banMs=10*60*1000,lagMs=250}={}){
  Object.assign(this,{now,httpPerMin,banAt,banMs,lagMs});
  this.bans=new Map();this.strikes=new Map();this.http=new Map();this.stats={banned:0,strikes:0,http429:0,shed:0};
  this.lag=monitorEventLoopDelay({resolution:20});this.lag.enable();this.lagNow=0;
  setInterval(()=>{this.lagNow=this.lag.mean/1e6;this.lag.reset();this.sweep();},2000).unref();
 }
 sweep(){const t=this.now();for(const [ip,u] of this.bans)if(t>u)this.bans.delete(ip);for(const [ip,s] of this.strikes)if(t-s.at>60000)this.strikes.delete(ip);for(const [ip,b] of this.http)if(t-b.at>60000)this.http.delete(ip);}
 banned(ip){const u=this.bans.get(ip);return !!u&&this.now()<u;}
 strike(ip,w=1){if(!ip||ip==='unknown')return false;const t=this.now();let s=this.strikes.get(ip);if(!s||t-s.at>60000)s={at:t,n:0};s.n+=w;this.strikes.set(ip,s);this.stats.strikes+=w;
  if(s.n>=this.banAt&&!this.banned(ip)){this.bans.set(ip,t+this.banMs);this.stats.banned++;this.strikes.delete(ip);return true;}
  if(this.strikes.size>20000)this.sweep();return false;}
 /* HTTP : true 면 이미 거절 응답을 보냈다 */
 httpBlocked(ip,req,res){
  if(req.url==='/healthz')return false;
  if(this.banned(ip)){res.writeHead(429,{'Retry-After':'600','Content-Type':'text/plain'});res.end('blocked');return true;}
  const t=this.now();let b=this.http.get(ip);if(!b||t-b.at>60000)b={at:t,n:0};b.n++;this.http.set(ip,b);if(this.http.size>20000)this.sweep();
  if(b.n>this.httpPerMin){this.stats.http429++;this.strike(ip,b.n>this.httpPerMin*2?2:1);res.writeHead(429,{'Retry-After':'60','Content-Type':'text/plain'});res.end('slow down');return true;}
  return false;}
 overloaded(){return this.lagNow>this.lagMs;}
 status(){return {...this.stats,bans:this.bans.size,lagMs:+this.lagNow.toFixed(1)};}
}
