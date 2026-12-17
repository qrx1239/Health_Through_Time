const test=require('node:test'),assert=require('node:assert/strict');
const {mapRecord}=require('../assets/fhir-data.js');
const {patient,input}=require('./fixtures.js');
const rx=(name,extra={})=>({...input.MedicationRequest[0],id:'match-order',reasonReference:[],medicationCodeableConcept:{text:name,coding:[{system:'http://www.nlm.nih.gov/research/umls/rxnorm',code:'test-medication',display:name}]},...extra});
const mapped=(meds,conditions=input.Condition)=>mapRecord(patient,{Condition:conditions,MedicationRequest:meds},'https://example.org/fhir').patientData;
test('unlinked existing medicines can be suggested without adding a medicine or confirming its use',()=>{
  const medication=rx('metformin 500 MG Oral Tablet'),before=JSON.stringify(medication),d=mapped([medication]);
  const c=d.conds.find(c=>!c.unassigned),other=d.conds.find(c=>c.unassigned);
  assert.equal(c.meds.length,1);assert.equal(c.meds[0].ref,true);assert.equal(c.meds[0].rel,'sug');
  assert.match(c.meds[0].relWhy,/does not explicitly state this indication/);assert.equal(other.meds[0].name,medication.medicationCodeableConcept.text);
  assert.equal(other.meds[0].segs[0][1][0],2022);assert.doesNotMatch(other.meds[0].recordText,/use unconfirmed/);
  assert.equal(JSON.stringify(medication),before);
});
test('an exact supplied reasonCode is documented while a source label alone is not matched',()=>{
  const codeReason=rx('metformin 500 MG Oral Tablet',{reasonCode:[input.Condition[0].code]});
  let c=mapped([codeReason]).conds[0];assert.equal(c.meds[0].rel,'doc');assert.match(c.meds[0].relWhy,/recorded reason.*matches the condition/);
  c=mapped([rx('metformin 500 MG Oral Tablet',{reasonCode:[{text:'Type 2 diabetes'}]})]).conds[0];assert.equal(c.meds.length,0);
});
test('explicit indications take precedence and ambiguous reason codes are not guessed',()=>{
  const c=input.Condition[0],variants=[c,{...c,id:'different-site',bodySite:[{text:'Different documented site'}]}];
  const d=mapped([rx('metformin 500 MG Oral Tablet',{reasonCode:[c.code]})],variants);
  assert(d.conds.filter(c=>!c.unassigned).every(c=>c.meds.length===0));
  const explicit=mapped([rx('metformin 500 MG Oral Tablet',{reasonReference:[{reference:'Condition/diabetes'}]})]);
  assert.equal(explicit.conds[0].meds[0].rel,'doc');
});
test('stopped, unknown-code, brand-only and injectable medicines are not proposed as common matches',()=>{
  const list=[rx('metformin 500 MG Oral Tablet',{status:'completed'}),rx('metformin 500 MG Oral Tablet',{id:'unknown',medicationCodeableConcept:{text:'metformin 500 MG Oral Tablet'}}),rx('Unknown brand'),rx('metformin Injection')];
  assert.equal(mapped(list).conds[0].meds.length,0);
});
test('suggestions do not create a diagnosis or attach medicines to an inactive condition',()=>{
  assert.equal(mapped([rx('metformin 500 MG Oral Tablet')],[]).conds.length,1);
  assert.equal(mapped([rx('metformin 500 MG Oral Tablet')],[{...input.Condition[0],clinicalStatus:{coding:[{code:'resolved'}]}}]).conds[0].meds.length,0);
});
