const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const fhir=require('../assets/fhir-data.js');
const tests=require('../assets/test-picker.js');
const dose=require('../assets/dose-entry.js');
const name='aspirin 81 MG Oral Tablet';
const subject={reference:'Patient/review-test'};
const patient={resourceType:'Patient',id:'review-test',name:[{given:['Synthetic'],family:'Patient'}],birthDate:'1960-01-01'};
const order={resourceType:'MedicationRequest',id:'rx-review',status:'active',intent:'order',subject,authoredOn:'2025-01-15',medicationCodeableConcept:{text:name,coding:[{system:'http://www.nlm.nih.gov/research/umls/rxnorm',code:'fixture-review',display:name}]}};
function makeApp(){
 const win={HTT_FHIR:fhir,HTT_RECORD:fhir.mapRecord(patient,{MedicationRequest:[order]},'https://example.test/fhir',new Date('2026-12-09T12:00:00Z')),localStorage:{getItem:()=>null,setItem:()=>{}},HTT_TESTS:tests,HTT_DOSE_ENTRY:dose};
 new Function("window",fs.readFileSync(require.resolve("../assets/patient-visits.js"),"utf8"))(win);
 new Function("window",fs.readFileSync(require.resolve("../assets/patient-additions.js"),"utf8"))(win);
 class DCLogic{constructor(){}setState(p){this.state={...this.state,...p}}}
 const source=fs.readFileSync(require.resolve('../assets/app.js'),'utf8');
 const Component=new Function('window','DCLogic',source+'\nreturn Component;')(win,DCLogic);
 return new Component({});
}
const item=app=>app.renderVals().medItems.find(m=>m.name===name);
const open=app=>{item(app).toggle();item(app).openEdit();return item(app).epop};
test('taking-status controls edit the draft only; completion requires valid fields and closes both dialogs',()=>{
 const app=makeApp(),ep=open(app);
 assert.equal(ep.saveLabel,'Save & complete review');
 assert(ep.statusBtns.find(o=>o.value==='active').checked);
 ep.statusBtns.find(o=>o.value==='active').pick();
 assert(!app.state.conf.dol[name]);
 item(app).epop.save();
 assert(app.state.peErr);
 assert(app.state.editPop);
 item(app).epop.onAmount({target:{value:'1/2'}});
 item(app).epop.onUnit({target:{value:'tablet'}});
 item(app).epop.onFrequency({target:{value:'once a day'}});
 assert(!app.state.conf.dol[name]);
 assert.equal(item(app).epop.preview,'0.5 tablet once a day');
 item(app).epop.save();
 assert.equal(app.state.conf.dol[name].status,'yes');
 assert.equal(app.state.pedit.dol[name].dose,'0.5 tablet once a day');
 assert.equal(app.state.editPop,null);
 assert.equal(app.state.confPop,null);
 assert.match(item(app).statusText,/Confirmed/);
});
test('not taking can be saved without inventing a dose and optional details remain editable',()=>{
 const app=makeApp(),ep=open(app);
 ep.statusBtns.find(o=>o.value==='stopped').pick();
 assert(!app.state.conf.dol[name]);
 const draft=item(app).epop;
 assert.equal(draft.requireDose,false);
 assert.equal(draft.showStop,true);
 draft.onDirections({target:{value:'Patient reports stopped'}});
 item(app).epop.save();
 assert.equal(app.state.conf.dol[name].status,'no');
 assert.equal(app.state.pedit.dol[name].dosage.amount,'');
 assert.equal(app.state.pedit.dol[name].dosage.directions,'Patient reports stopped');
 assert.equal(app.state.editPop,null);
});
test('both templates keep the single completion button outside scrollable fields',()=>{
 const tree=JSON.parse(fs.readFileSync(require.resolve('../assets/app-template.json'),'utf8'));
 const found=[];
 function walk(n){if(Array.isArray(n)){n.forEach(walk);return}if(!n||typeof n!=='object')return;if(n.a?.class==='med-review-editor')found.push(n);if(n.c)walk(n.c)}
 walk(tree);assert.equal(found.length,2);
 for(const dialog of found){
  const body=dialog.c.find(x=>x.a.class==='review-editor-fields'),footer=dialog.c.find(x=>x.a.class==='review-editor-footer');
  assert(body&&footer);
  assert.equal(body.c[1].t,'fieldset');
  assert.equal(footer.c.filter(x=>x.a?.class==='review-complete').length,1);
  assert(!JSON.stringify(body).includes('"review-complete"'));
  assert(JSON.stringify(body).includes('Dates & extra directions (optional)'));
 }
});