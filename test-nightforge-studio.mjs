import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrateAccount,applyCommand} from './economy-engine.js';
const catalog=JSON.parse(fs.readFileSync(new URL('./economy-catalog.json',import.meta.url)));
const home=catalog.homes.find(h=>!h.bunker&&h.slots>=2).id;
const now=Date.now(),at={at:now,x:-35677.986,y:50.30,z:-2854.396,hp:100,car:false};
const order={type:'buy.vehicle',kind:'nf_bastion900',home,color:0x17191e,dealer:'nightforge-la'};
const run=(observation,cmd=order,cash=4000000,dealerStockOpen=true)=>applyCommand(migrateAccount({save:{property:{cash,homes:[home],guns:['fists']}}},catalog),cmd,catalog,{now,observation,dealerStockOpen});
for(const o of [null,{...at,car:true},{...at,hp:0},{...at,y:70},{...at,x:NaN},{...at,z:at.z+5},{...at,at:now-4000},{...at,x:-34256,z:-2164}])
 assert.throws(()=>run(o),{code:'nightforge-store-only'});
assert.throws(()=>run(at,{...order,dealer:undefined}),{code:'nightforge-store-only'});
assert.throws(()=>run(at,order,3199999),{code:'insufficient-funds'});
assert.throws(()=>run(at,order,4000000,false),{code:'dealer-out-of-stock'});
const ok=run(at);assert.equal(ok.account.property.cash,800000);assert.equal(ok.result.asset.k,order.kind);
assert.equal(run(null,{...order,kind:'iv_bastion',dealer:undefined}).account.property.cash,3400000);
const velion={...order,kind:'nf_velion',color:0x18191e},right={...at,x:-35671.5653,z:-2852.7033};
for(const o of [null,at,{...right,car:true},{...right,at:now-4000}])
 assert.throws(()=>run(o,velion,12000000),{code:'nightforge-store-only'});
assert.throws(()=>run(right),{code:'nightforge-store-only'});
assert.throws(()=>run(right,{...velion,dealer:undefined},12000000),{code:'nightforge-store-only'});
assert.throws(()=>run(right,velion,11999999),{code:'insufficient-funds'});
const sold=run(right,velion,12000000);
assert.equal(sold.account.property.cash,0);
assert.equal(sold.result.asset.k,velion.kind);
console.log('PASS showroom-only, both stands verified, insufficient funds, normal store, price and vehicle');
const rear={...at,x:-35673.254,z:-2859.3223},noir={...order,kind:'nf_s9_noir',color:0x101115};
assert.equal(run(rear,noir,12000000).result.asset.k,noir.kind);
for(const o of [null,at,right,{...rear,car:true}])assert.throws(()=>run(o,noir,12000000),{code:'nightforge-store-only'});
assert.throws(()=>run(rear,{...noir,dealer:undefined},12000000),{code:'nightforge-store-only'});
const cherry={...order,kind:'nf_auvx7',color:0x500a20},bay={...at,x:-35666.8283,z:-2858.5904};
assert.equal(run(bay,cherry,8500000).result.asset.k,cherry.kind);
for(const o of [null,at,right,rear,{...bay,car:true}])assert.throws(()=>run(o,cherry,8500000),{code:'nightforge-store-only'});
assert.throws(()=>run(bay,{...cherry,dealer:undefined},8500000),{code:'nightforge-store-only'});
const vxr={...order,kind:'nf_vxr1',color:0x393b40},track={...at,x:-35679.2056,z:-2861.8528};
assert.equal(run(track,vxr,22000000).result.asset.k,vxr.kind);
for(const o of [null,at,right,rear,bay,{...track,car:true}])assert.throws(()=>run(o,vxr,22000000),{code:'nightforge-store-only'});
assert.throws(()=>run(track,{...vxr,dealer:undefined},22000000),{code:'nightforge-store-only'});
for(const [where,cmd,base] of [[at,order,3200000],[right,velion,12000000],[rear,noir,12000000],[bay,cherry,8500000],[track,vxr,22000000]]){
 for(const nfRim of [1,2,3]){
   const buy={...cmd,nfRim,quote:1};
   assert.throws(()=>run(where,buy,base+299999),{code:'insufficient-funds'});
   const out=run(where,buy,base+300000);
   assert.equal(out.result.asset.nfRim,nfRim);
   assert.equal(out.result.asset.p,base+300000);
   assert.equal(out.account.property.cash,0);
   assert.equal(out.account.property.cars[home][0].nfRim,nfRim);
 }
 for(const nfRim of [-1,4,1.5,'2'])assert.throws(()=>run(where,{...cmd,nfRim},20000000),{code:'invalid-command'});
}
assert.throws(()=>run(null,{...order,kind:'iv_bastion',nfRim:1}),{code:'invalid-command'});
console.log('PASS NIGHTFORGE factory wheels');
for(const [where,cmd] of [[track,vxr],[bay,cherry],[rear,noir],[at,order],[right,velion]]){
 assert.throws(()=>run({...where,at:now-3001},cmd,23000000),{code:'nightforge-store-only'});
 assert.throws(()=>run({...where,y:where.y+3},cmd,23000000),{code:'nightforge-store-only'});
}
console.log('PASS all five stands reject stale and wrong-floor observations');
