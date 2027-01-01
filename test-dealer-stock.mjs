import assert from 'node:assert/strict';
import fs from 'node:fs';
import {applyCommand,migrateAccount} from './economy-engine.js';
import {createDealerSchedule,dealerForVehicle,isDealerStockOpen,standingAtDealer,stockDay} from './dealer-stock.js';
import {EconomyStore} from './economy-store.js';

const catalog=JSON.parse(fs.readFileSync(new URL('./economy-catalog.json',import.meta.url)));
const minute=60000,day=stockDay(Date.UTC(2026,11,30)),at=m=>day*1440*minute+m*minute;
const gt=catalog.vehicles.find(v=>v.id==='rs_aeterna_vantorre_gt');
const studio=catalog.vehicles.find(v=>v.id==='nf_velion');
const starts=createDealerSchedule(catalog.vehicles,max=>max-1);
assert.equal(Object.keys(starts).length,6);
assert.deepEqual(starts[gt.id],[460,940,1420]);
const fixture={day,starts};
assert.equal(isDealerStockOpen(fixture,gt.id,at(459)),false);
assert.equal(isDealerStockOpen(fixture,gt.id,at(460)),true);
assert.equal(isDealerStockOpen(fixture,gt.id,at(479)+59999),true);
assert.equal(isDealerStockOpen(fixture,gt.id,at(480)),false);
assert.equal(isDealerStockOpen(fixture,gt.id,at(1440)),false);
assert.equal(isDealerStockOpen(fixture,'sedan',at(460)),false);

const docs=new Map(),db={
 doc:path=>({path,get:async()=>read(path)}),
 async runTransaction(callback){
  const pending=[];
  const result=await callback({get:ref=>read(ref.path),create:(ref,v)=>pending.push([ref.path,v])});
  for(const [path,value] of pending){assert.ok(!docs.has(path));docs.set(path,value);}
  return result;
 },
};
function read(path){return {exists:docs.has(path),data:()=>docs.get(path)};}
const clock=Date.now();
let observation;
const store=new EconomyStore(db,catalog,{observe:()=>observation});
const another=new EconomyStore(db,catalog);
assert.equal(await store.dealerSchedule(clock),await another.dealerSchedule(clock));
assert.equal(docs.size,1);
docs.set('economyEditionStock/'+gt.id,{sold:25});
observation={...dealerForVehicle(gt).stand,at:clock,car:false,hp:100};
assert.deepEqual(await store.dealerStock('local-user',gt.id),{state:'sold-out'});
assert.equal(standingAtDealer(dealerForVehicle(gt),observation,clock+3001),false);
await assert.rejects(store.dealerStock('local-user',studio.id),{code:'nightforge-store-only'});
const home=catalog.homes.find(h=>!h.bunker&&h.slots>=2).id;
const account=()=>migrateAccount({save:{property:{cash:20000000,homes:[home]}}},catalog,clock);
const cmd={type:'buy.vehicle',kind:gt.id,home,color:gt.paint,dealer:'vantorre-atelier'};
const buy=(available,sold=0,o=observation,request=cmd)=>applyCommand(account(),request,catalog,
 {now:clock,observation:o,editionSold:sold,dealerStockOpen:available});
assert.throws(()=>buy(false),{code:'dealer-out-of-stock'});
assert.throws(()=>buy(true,0,{...observation,x:observation.x+5}),{code:'atelier-store-only'});
assert.throws(()=>buy(true,0,observation,{...cmd,dealer:null}),{code:'atelier-store-only'});
assert.throws(()=>buy(true,25),{code:'sold-out'});
assert.equal(buy(true,24).result.asset.editionNo,25);
console.log('PASS shared stock schedule, server clock boundaries, in-person restrictions, and limited-edition stock');
