const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const fhir=require('../assets/fhir-data.js');
const {patient}=require('./fixtures.js');

const {generic,brand,order,rxnav}=require('./rxnav-fixture.js');
function record(sourceName,...orders){
 return {...fhir.mapRecord(patient,{MedicationRequest:orders},'https://example.org/fhir'),sourceName};
}
function setup(fetch=async url=>({ok:true,json:()=>rxnav(url)}),sessionStorage){
 const window={HTT_FHIR:fhir,AbortSignal,fetch,sessionStorage};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/record-sources.js'),'utf8'),{window});
 return window.HTT_SOURCES;
}
const meds=r=>r.patientData.conds.flatMap(c=>c.meds.filter(m=>!m.ref));
test('two active orders for atorvastatin and Lipitor stay separate and prompt duplicate review',async()=>{
 const sources=setup(),local=record('Sandbox',order(generic),order(brand));
 assert.equal(meds(local).length,2);
 await sources.resolveProducts(local);
 const {brands,brandPartners}=sources.medicationReview(local);
 assert.equal(brandPartners.get(brand),generic);
 assert.equal(brandPartners.get(generic),brand);
 for(const med of meds(local))assert.equal(brands.get(med.name),'Possibly the same medicine (brand and generic)');
 assert.equal(meds(local).length,2);
});
test('active atorvastatin and stopped Lipitor trigger Medication records differ across sources',async()=>{
 const sources=setup(),local=record('Sandbox',order(generic)),other=record('Riverbend Clinic',order(brand,'stopped'));
 await Promise.all([sources.resolveProducts(local),sources.resolveProducts(other)]);
 for(const {brandPartners} of [sources.medicationReview(local,other),sources.medicationReview(other,local)]){
   assert.equal(brandPartners.get(brand),generic);
   assert.equal(brandPartners.get(generic),brand);
 }
 const conflicts=sources.medicationConflicts(local,other);
 assert.equal(conflicts.has(generic),true);
 assert.deepEqual([...conflicts.get(generic)],['Sandbox — Active','Riverbend Clinic — Stopped']);
});
test('a different strength does not trigger a brand match or cross-clinic conflict',async()=>{
 const lower=order(generic);
 lower.medicationCodeableConcept.text='atorvastatin 20 MG Oral Tablet';
 lower.medicationCodeableConcept.coding[0].code='617310';
 const sources=setup(),local=record('Sandbox',lower),other=record('Riverbend Clinic',order(brand,'stopped'));
 await Promise.all([sources.resolveProducts(local),sources.resolveProducts(other)]);
 const {brands,conflicts}=sources.medicationReview(local,other);
 assert.equal(brands.size,0);assert.equal(conflicts.size,0);
});
test('unavailable RxNav leaves original code matching intact and does not guess brand matches',async()=>{
 const sources=setup(async()=>{throw Error('Offline')});
 const local=record('Sandbox',order(generic)),other=record('Clinic',order(brand,'stopped'),order(generic,'stopped'));
 await Promise.all([sources.resolveProducts(local),sources.resolveProducts(other)]);
 const {brands,conflicts}=sources.medicationReview(local,other);
 assert.equal(brands.size,0);assert(conflicts.has(generic));
});
test('only RxCUIs are sent and a session cache avoids duplicate requests across reloads',async()=>{
 const values=new Map(),calls=[];
 const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const fetch=async(url,options)=>{calls.push({url,options});return {ok:true,json:()=>rxnav(url)};};
 const local=record('Sandbox',order(generic),order(brand)),before=JSON.stringify(local);
 const sources=setup(fetch,storage);
 await Promise.all([sources.resolveProducts(local),sources.resolveProducts(local)]);
 const reloaded=setup(fetch,storage);
 await reloaded.resolveProducts(local);
 assert.equal(reloaded.medicationReview(local).brands.size,2);
 assert.equal(calls.length,2);
 for(const {url,options} of calls){
   assert.match(url,/^https:\/\/rxnav\.nlm\.nih\.gov\/REST\/rxcui\/(617311|617320)\/historystatus\.json$/);
   assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
   assert(!options.body && !options.headers);
 }
 assert.doesNotMatch(JSON.stringify([...values]),/class-demo|Patient|atorvastatin|Lipitor/);
 assert.equal(JSON.stringify(local),before);
});

test('Opsynvi and macitentan overlap across clinics only when both orders are current',async()=>{
 const {opsynvi,macitentan,overlapOrders,overlapRxnav}=require('./rxnav-fixture.js');
 const [combo,single]=overlapOrders();
 const sources=setup(async url=>({ok:true,json:()=>overlapRxnav(url)}));
 const a=record('Sandbox',combo),b=record('Second',single);
 await Promise.all([sources.resolveProducts(a),sources.resolveProducts(b)]);
 for(const group of [sources.medicationReview(a,b),sources.medicationReview(b,a)]){
   assert.equal(group.overlaps.length,1);
   assert.deepEqual([...group.overlaps[0].members.map(m=>m.name)].sort(),[opsynvi,macitentan].sort());
   assert.deepEqual([...group.overlaps[0].shared],['macitentan']);
 }
 assert.equal(sources.medicationReview(a,b).brands.size,0);
 assert.equal(sources.medicationReview(a,record('Second',{...single,status:'stopped'})).overlaps.length,0);
 assert.equal(sources.medicationReview(a).overlaps.length,0);
});

test('an unrelated active order and offline lookups do not produce ingredient warnings',async()=>{
 const {overlapOrders,overlapRxnav}=require('./rxnav-fixture.js');
 const [combo,single]=overlapOrders();
 const unrelated=record('Sandbox',combo,order(generic));
 const sources=setup(async url=>({ok:true,json:()=>url.includes('2677775')?overlapRxnav(url):rxnav(url)}));
 await sources.resolveProducts(unrelated);
 assert.equal(sources.medicationReview(unrelated).overlaps.length,0);
 const offline=setup(async()=>{throw Error('offline')});
 const local=record('Sandbox',combo,single);
 await offline.resolveProducts(local);
 assert.equal(offline.medicationReview(local).overlaps.length,0);
});

test('Three current orders sharing macitentan form a single review group',async()=>{
 const {overlapOrders,overlapRxnav}=require("./rxnav-fixture.js");
 const [combo,single]=overlapOrders();
 const other={...single,id:'third',medicationCodeableConcept:{...single.medicationCodeableConcept,text:'Another macitentan product'}};
 const sources=setup(async url=>({ok:true,json:()=>overlapRxnav(url)}));
 const local=record('Sandbox',combo,single,other);
 await sources.resolveProducts(local);
 const groups=sources.medicationReview(local).overlaps;
 assert.equal(groups.length,1);
 assert.equal(groups[0].members.length,3);
});
