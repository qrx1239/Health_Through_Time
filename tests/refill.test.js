const test=require('node:test');
const assert=require('node:assert/strict');
const {mapRecord,fillInfo}=require('../assets/fhir-data.js');
const {patient,input}=require('./fixtures.js');
const rx=input.MedicationRequest[0];
function fill(date,days){
  return {resourceType:'MedicationDispense',id:'fill-'+date,status:'completed',subject:rx.subject,
    whenHandedOver:date,daysSupply:{value:days,unit:'days'},medicationCodeableConcept:rx.medicationCodeableConcept,
    authorizingPrescription:[{reference:'MedicationRequest/'+rx.id}]};
}
function medicine(fills,day='2026-12-17',orders=[rx]){
  const {patientData}=mapRecord(patient,{MedicationRequest:orders,MedicationDispense:fills},'',
    new Date(day+'T12:00:00'));
  return patientData.conds.flatMap(c=>c.meds).find(m=>m.sourceOrders);
}
test('Early fills extend the same timeline period and the latest period controls the refill line',()=>{
  const fills=[fill('2026-04-20',30),fill('2026-01-01',10),fill('2026-04-01',30)];
  const med=medicine(fills);
  assert.equal(med.supplySegments.length,2);
  assert.equal(med.supplySegments.at(-1)[5].fillEnd,'2026-05-31');
  assert.equal(fillInfo(med.sourceOrders[0]).text,'Last filled Apr 20, 2026 · 30-day supply · may have run out around May 31, 2026');
});
test('Gap starts strictly after half the supply or 14 days, whichever is longer',()=>{
  for(const [days,on,after] of [[7,'2026-01-22','2026-01-23'],[30,'2026-02-15','2026-02-16'],[90,'2026-05-16','2026-05-17']]){
    const f=fill('2026-01-01',days);
    assert.equal(medicine([f],on).sourceOrders[0].lastFill.gap,false);
    assert.equal(medicine([f],after).sourceOrders[0].lastFill.gap,true);
  }
});
test('Only active orders receive a refill estimate, with unlinked matches limited to an unambiguous product',()=>{
  const f=fill('2026-01-01',30);
  const stopped={...rx,status:'stopped'};
  const active={...rx,id:'new-order'};
  const orders=[stopped,active];
  assert(medicine([f],undefined,orders).sourceOrders.every(o=>!o.lastFill));
  delete f.authorizingPrescription;
  assert(medicine([f],undefined,orders).sourceOrders.every(o=>!o.lastFill));
  assert(medicine([f]).sourceOrders[0].lastFill.gap);
});
test('Variable dosage forms, PRN directions and missing days show only the latest handover',()=>{
  const dateOnly=order=>assert.deepEqual(fillInfo(order),{text:'Last filled Jan 1, 2026',short:'Last filled Jan 1, 2026'});
  const f=fill('2026-01-01',30);
  for(const form of ['Insulin glargine','Injection pen','Inhaler','Eye drops','Ear drops','Cream','Ointment','Gel','Lotion','Nasal spray','Oral solution 5 mg/mL']){
    const product={text:form};
    dateOnly(medicine([{...f,medicationCodeableConcept:product}],undefined,[{...rx,medicationCodeableConcept:product}]).sourceOrders[0]);
  }
  for(const dose of [{asNeededBoolean:true},{asNeededCodeableConcept:{text:'Pain'}},{text:'Take as needed'},{text:'1 PRN'},{text:'Take 5 mL daily'}]){
    dateOnly(medicine([f],undefined,[{...rx,dosageInstruction:[dose]}]).sourceOrders[0]);
  }
  dateOnly(medicine([fill('2025-10-01',30),fill('2026-01-01')]).sourceOrders[0]);
});

test('Completed clinic doses supersede overdue fills, with a 60-day window for a recent dose',()=>{
  const dose={resourceType:'MedicationAdministration',id:'admin',subject:rx.subject,status:'completed',
    medicationCodeableConcept:rx.medicationCodeableConcept,effectivePeriod:{start:'2026-10-18'}};
  for(const [date,recent] of [['2026-12-17',true],['2026-12-18',false]]){
    const {patientData}=mapRecord(patient,{MedicationRequest:[rx],MedicationDispense:[fill('2026-01-01',30)],
      MedicationAdministration:[dose,{...dose,id:'missed',status:'not-done',effectiveDateTime:'2026-12-16'}]},
      '',new Date(date+'T12:00:00'));
    const order=patientData.conds.flatMap(c=>c.meds).find(m=>m.sourceOrders).sourceOrders[0];
    assert.equal(order.lastFill,undefined);
    assert.equal(fillInfo(order,true).text,'Last dose given Oct 18, 2026');
    assert.equal(fillInfo(order).recentClinicDose,recent);
  }
});
