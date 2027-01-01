const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const {patient,input}=require('./fixtures.js');
const root=path.join(__dirname,'..');
const settle=()=>new Promise(resolve=>setTimeout(resolve,25));
async function waitFor(check){const until=Date.now()+1800;while(!check()){if(Date.now()>until)throw Error('Timed out waiting for app');await settle();}}
const reply=[1,['Example catalog medicine (Oral Pill)'],{STRENGTHS_AND_FORMS:[['25 mg Tab','50 mg Tab']],RXCUIS:[['1234','5678']]},[['Example catalog medicine (Oral Pill)']]];
async function openApp(results=reply){
 const dom=new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'),{url:'https://example.org/Health_Through_Time/',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,errors=[],requests=[];let app;
 w.addEventListener('error',event=>errors.push(event.error||event.message));
 w.matchMedia=()=>({matches:false});w.scrollBy=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
 w.fetch=async(url,options)=>{requests.push({url:String(url),options});return {ok:true,json:async()=>String(url).includes('clinicaltables.nlm.nih.gov')?results:JSON.parse(fs.readFileSync(path.join(root,'assets/app-template.json'),'utf8'))};};
 w.FHIR={oauth2:{ready:async()=>({patient:{id:patient.id,read:async()=>patient},state:{serverUrl:'https://example.org/fhir'},request:async url=>input[url.url.split('?')[0]]||[]})}};
 for(const script of w.document.querySelectorAll('script[src^="./assets/"]')){
   const file=script.getAttribute('src').split('?')[0];
   if(file.endsWith('/app.js')){const mount=w.__dcMount;w.__dcMount=(Comp,tree,el)=>{class Capture extends Comp{constructor(props){super(props);app=this}};return mount(Capture,tree,el);};}
   w.eval(fs.readFileSync(path.join(root,file),'utf8'));
 }
 await waitFor(()=>app&&!w.document.getElementById('app').hidden);
 const change=async(el,value,event='input')=>{assert(el,'Field exists');el.value=value;el.dispatchEvent(new w.Event(event,{bubbles:true}));await settle();};
 const button=(scope,text)=>[...scope.querySelectorAll('button')].find(b=>b.textContent.trim()===text);
 const close=()=>{w.preact.render(null,w.document.getElementById('app'));w.close();};
 return {w,app,errors,requests,change,button,close};
}
async function chooseStartDate(p,form){
 const picker=form.querySelector('.htt-date-picker');
 picker.querySelector('button').click();await settle();
 await p.change(picker.querySelector('[aria-label="Year"]'),'2026','change');
 await p.change(picker.querySelector('[aria-label="Month"]'),'11','change');
 picker.querySelector('[aria-label="December 1, 2026"]').click();await settle();
}
async function chooseProduct(p,scope){
 const name=scope.querySelector('[role="combobox"]');name.focus();await p.change(name,'example');
 await waitFor(()=>scope.querySelector('[role="option"]:not(.am-typed)'));
 scope.querySelector('[role="option"]').click();await settle();
 p.button(scope,'50 mg tablet').click();await settle();
}

test('sidebar medication addition keeps catalog identity, fractional use, and original FHIR records separate',async()=>{
 const before=JSON.stringify(input),p=await openApp();
 try{
   p.w.document.querySelector('.htt-sidebar-add-med').click();await settle();
   const form=p.w.document.querySelector('.htt-sidebar-med-form');assert(form);
   await chooseProduct(p,form);
   assert.equal(p.app.state.f.qty,'1');assert.equal(p.app.state.f.frequency,'');
   await p.change(form.querySelector('[id$="-qty"]'),'1/2');
   assert.equal(p.app.state.f.unit,'tablet');
   await p.change(form.querySelector('[id$="-frequency"]'),'Twice daily','change');
   await chooseStartDate(p,form);
   p.button(form,'✓ Yes').click();await settle();
   p.button(form,'Save').click();await settle();
   assert.equal(p.w.document.querySelector('.htt-sidebar-med-form'),null);
   const added=p.app.state.added.dol.at(-1);
   const reloaded=new p.app.constructor({record:p.w.HTT_RECORD});
   assert.equal(reloaded.state.added.dol.at(-1).name,added.name);
   assert.equal(reloaded.state.pedit.dol[added.name].dose,p.app.state.pedit.dol[added.name].dose);
   assert.equal(added.name,'Example catalog medicine (Oral Pill)');
   const card=p.w.document.querySelector('[data-medication-name="Example catalog medicine (Oral Pill)"]');
   assert.equal(card.querySelector('.htt-medication-origin').textContent,'Added by you');
   assert.equal(card.querySelector('.refill-line').textContent,'Started about Dec 2026');
   assert.equal(card.querySelector('.medication-action').textContent,'Details ›');
   assert.equal(added.strength,'50 mg Tab');assert.equal(added.medicationCoding.code,'5678');
   assert.match(added.dose,/^0\.5 tablet · Twice daily/);
   assert.match(added.dose,/Strength and form: 50 mg Tab/);
   assert.match(p.w.document.getElementById('sidecard').textContent,/Example catalog medicine/);
   assert.equal(JSON.stringify(input),before);assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});

test('condition missing-medicine and doctor-sample forms use the same product picker',async()=>{
 const p=await openApp();
 try{
   const table=p.app.renderVals().tables.find(t=>t.ckey&&!t.unassigned);
   table.openForm();await settle();
   let form=p.w.document.getElementById('card-'+table.ckey).querySelector('.htt-contribution-form');
   assert(form.querySelector('[role="combobox"]'));
   const sample=[...form.querySelectorAll('button')].find(b=>b.textContent.includes('Doctor samples'));
   assert(sample);sample.click();await settle();
   form=p.w.document.getElementById('card-'+table.ckey).querySelector('.htt-contribution-form');
   await chooseProduct(p,form);
   assert.equal(p.app.state.f.kind,'Samples');
   await p.change(form.querySelector('[id$="-frequency"]'),'unsure','change');
   await chooseStartDate(p,form);
   p.button(form,'? Not sure').click();await settle();
   p.button(form,'Save').click();await settle();
   const added=p.app.state.added.dol.at(-1);
   assert.equal(p.w.document.getElementById('card-'+table.ckey).querySelector('.rowlbl .htt-medication-origin')?.textContent,'You added');
   assert.equal(added.source,'Samples');assert.equal(added.medicationCoding.code,'5678');
   assert.match(added.dose,/Instructions incomplete — needs review/);
   assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});

test('manual medication entries require complete instructions or an explicit unsure response',async()=>{
 const p=await openApp();
 try{
   p.app.renderVals().openSidebarMedForm();await settle();
   const form=p.w.document.querySelector('.htt-sidebar-med-form');
   await p.change(form.querySelector('[role="combobox"]'),'Unlisted product');
   form.querySelector('.am-typed').click();await settle();
   form.querySelector('#medication-entry-sidebar-q2 input[type=checkbox]').click();await settle();
   await chooseStartDate(p,form);
   p.button(form,'✓ Yes').click();await settle();
   p.button(form,'Save').click();await settle();
   assert(p.button(form,'Save').disabled);assert.match(form.querySelector('.entry-hint').textContent,/To save/);assert.equal(p.app.state.added.dol.length,0);
   await p.change(form.querySelector('[id$="-frequency"]'),'unsure','change');p.button(form,'Save').click();await settle();
   assert.equal(p.app.state.added.dol.at(-1).medicationCoding,null);
   assert.match(p.app.state.added.dol.at(-1).dose,/Instructions incomplete/);
   assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});

test('switching to a non-medication report removes the picker and retains the original report fields',async()=>{
 const p=await openApp();
 try{
   const table=p.app.renderVals().tables[0];
   table.openForm();await settle();
   let form=p.w.document.getElementById('card-'+table.ckey).querySelector('.htt-contribution-form');
   const symptom=[...form.querySelectorAll('button')].find(b=>b.textContent.includes('A symptom'));
   symptom.click();await settle();
   assert.equal(form.querySelector('[role="combobox"]'),null);
   assert(form.querySelector('input[list="htt-contribution-name"]'));
   await p.change(form.querySelector('input[list="htt-contribution-name"]'),'New symptom');
   assert.equal(p.app.state.f.name,'New symptom');
   assert.equal(form.querySelector('.medication-strength-select'),null);
   assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});

test('allergy answers and medication reasons survive reload and tolerate blocked storage',async()=>{
 const p=await openApp();
 try{
   const {app,w}=p;
   const conf={dol:{'Example medicine A':{status:'no',detail:'Changed after visit'}}};
   const allergyReviews={dol:{[app.state.allergies.dol[0].id]:{allergen:'yes',reaction:'unsure'}}};
   app.setState({conf,allergyReviews});
   const reload=()=>new app.constructor({record:w.HTT_RECORD});
   const restored=reload();
   assert.equal(restored.state.conf.dol['Example medicine A'].detail,'Changed after visit');
   assert.equal(Object.values(restored.state.allergyReviews.dol)[0].reaction,'unsure');
   Object.defineProperty(w,'sessionStorage',{configurable:true,get(){throw Error('blocked')}});
   const memory=reload();
   memory.setState({conf,allergyReviews});
   assert.equal(memory.state.conf.dol['Example medicine A'].status,'no');
 }finally{p.close();}
});

test('clearing the visit draft keeps medication answers, edits, added medicines and allergy reviews after reload',async()=>{
 const p=await openApp();
 try{
   const {app,w}=p;
   const name='Example medicine A';
   const reviews={
     conf:{dol:{[name]:{status:'yes'}}},
     pedit:{dol:{[name]:{status:'active',dose:'2 tablets daily'}}},
     added:{dol:[{by:'Patient',name:'Added medicine',listStatus:'active',dose:'1 tablet daily'}]},
     allergyReviews:{dol:{[app.state.allergies.dol[0].id]:{allergen:'yes',reaction:'unsure'}}}
   };
   app.setState(reviews);
   app.renderVals().editVisitQuestion({target:{value:'What should I ask?'}});
   const key=app.storageKey+':visit:dol';
   assert(w.sessionStorage.getItem(key));
   app.renderVals().askClearVisit();
   assert.equal(app.renderVals().clearVisitQuestion,"Clear your note and selected records? This can't be undone.");
   app.renderVals().clearVisit();
   assert.equal(w.sessionStorage.getItem(key),null);
   const restored=new app.constructor({record:w.HTT_RECORD});
   for(const field of Object.keys(reviews)){
     assert.deepEqual(app.state[field].dol,reviews[field].dol);
     assert.deepEqual(JSON.parse(JSON.stringify(restored.state[field].dol)),reviews[field].dol);
   }
 }finally{p.close();}
});

async function searchPatientMedicine(p,name){
 p.app.renderVals().openSidebarMedForm();await settle();
 const form=p.w.document.querySelector('.am-form');
 const field=form.querySelector('[role=combobox]');
 field.focus();await p.change(field,name);
 await waitFor(()=>form.querySelector('[role=status]')?.textContent && !form.textContent.includes('Looking for medications'));
 return form;
}
function catalog(name,strengths){
 return [1,[name],{STRENGTHS_AND_FORMS:[strengths],RXCUIS:[strengths.map((_,i)=>String(197361+i))]},[[name]]];
}
test('Patient picker preserves capitalization, formats strength and steps through fractional tablets',async()=>{
 const p=await openApp(catalog('amLODIPine (Oral Pill)',['2.5 mg Tab','5 mg Tab','10 mg Tab']));
 try{
  const form=await searchPatientMedicine(p,'amlod');
  assert.match(form.textContent,/Medication name/);
  assert.doesNotMatch(form.textContent,/Yellow fields|until you leave|Patient-reported only|\bUnit\b/);
  assert.equal(form.querySelector('[role=combobox]').getAttribute('autocapitalize'),'sentences');
  assert.match(form.querySelector('[role=option]:last-child').textContent,/Add “amlod” as I typed it/);
  form.querySelector('[role=option]').click();await settle();
  assert.equal(p.app.state.f.name,'amLODIPine (Oral Pill)');
  p.button(form,'5 mg tablet').click();await settle();
  assert.equal(p.app.state.f.medicationCoding.code,'197362');
  for(const [key,value] of [['−','¾'],['−','½'],['−','¼'],['−','¼'],['+','½'],['+','¾'],['+','1'],['+','1½'],['+','2']]){
   p.button(form,key).click();await settle();
   assert.equal(form.querySelector('[id$="-qty"]').value,value);
   assert.equal(form.querySelector('.am-count strong').textContent,['1½','2'].includes(value)?'tablets':'tablet');
  }
  p.button(form,'Other').click();await settle();
  assert.equal(p.app.state.f.medicationCoding,null);
  assert(form.querySelector('[id$="-strength"]'));
 }finally{p.close();}
});
test('Long inhaler lists use a dropdown, oral liquids accept typed mL and pens allow manual selection',async()=>{
 const p=await openApp(catalog('Albuterol',['1 MDI','2 DPI','3 puff','4 Cap','5 Sol','6 Susp','7 Pen']));
 try{
  const form=await searchPatientMedicine(p,'alb');
  form.querySelector('[role=option]').click();await settle();
  const select=form.querySelector('[id$="-strength-choice"]');
  assert.equal(select.options.length,9);
  for(const [label,kind] of [['1 MDI','puff'],['2 DPI','puff'],['3 puff','puff'],['4 Cap','capsule'],['5 Sol','mL'],['6 Susp','mL'],['7 Pen','']]){
   await p.change(select,label,'change');
   assert.equal(p.app.state.f.unit,kind);
   if(kind==='mL'){
    assert(!form.querySelector('.am-step'));
    await p.change(form.querySelector('[id$="-qty"]'),'2.5');
    assert.equal(p.app.state.f.qty,'2.5');
   }
  }
  assert(form.querySelector('option[value="gummy"]'));
 }finally{p.close();}
});
test('Typed names work with and without matches, preserve internal capitals and allow custom schedules',async()=>{
 for(const name of ['fish oil','turmeric','vitamin D3','CoQ10']){
  const p=await openApp(name==='fish oil'?catalog('Fish oil (IV)',['1 Injection']):[0,[],null,[]]);
  try{
   const form=await searchPatientMedicine(p,name);
   if(name!=='fish oil')assert.match(form.textContent,/Not on the medication list/);
   form.querySelector('.am-typed').click();await settle();
   assert.equal(p.app.state.f.name,name[0].toUpperCase()+name.slice(1));
   assert.equal(p.app.state.f.medicationCoding,null);
   await p.change(form.querySelector('[id$="-frequency"]'),'Other','change');
   assert.match(form.textContent,/Tell us how often/);
   await p.change(form.querySelector('[id$="-customFrequency"]'),'every Monday and Thursday');
   assert.equal(p.app.state.f.customFrequency,'Every Monday and Thursday');
   p.button(form,'✕ I stopped').click();await settle();
   assert.match(form.textContent,/When did you take it\?/);
   assert.deepEqual([...form.querySelectorAll('.htt-date-trigger')].map(x=>x.getAttribute('aria-label').split(':')[0]),['Started','Stopped']);
  }finally{p.close();}
 }
});
test('Shared patient statements retain selected coding, month precision and PRN while manual names stay text only',async()=>{
 const p=await openApp(catalog('amLODIPine (Oral Pill)',['2.5 mg Tab','5 mg Tab']));
 try{
  const form=await searchPatientMedicine(p,'amlod');
  form.querySelector('[role=option]').click();await settle();
  p.button(form,'5 mg tablet').click();await settle();
  form.querySelector('[id$="-q4"] input').click();await settle();
  p.button(form,'✓ Yes').click();await settle();
  form.querySelector('.htt-date-trigger').click();await settle();
  await p.change(form.querySelector('[aria-label=Year]'),'2024','change');
  await p.change(form.querySelector('[aria-label=Month]'),'2','change');
  p.button(form,'Use month only').click();await settle();
  p.button(form,'Save').click();await settle();
  const row=p.app.renderVals().shareItems.find(r=>r.name.startsWith('amLODIPine'));
  const manual={name:'Turmeric',answer:{status:'stopped',start:'2023-04',stop:'2024-01-02'}};
  const bundle=p.w.HTT_HEALTH_LINK.bundle({name:'Example'},[{kind:'meds',label:'Medications',rows:[row,manual]}]);
  const [a,b]=bundle.entry.map(e=>e.resource).filter(r=>r.resourceType==='MedicationStatement');
  assert.equal(a.medicationCodeableConcept.text,row.name);
  const coding=a.medicationCodeableConcept.coding[0];
  assert.equal(coding.system,'http://www.nlm.nih.gov/research/umls/rxnorm');
  assert.equal(coding.code,'197362');
  assert.equal('display' in coding,false);
  assert.equal(a.effectivePeriod.start,'2024-03');
  assert.equal(a.note[0].text,'Dates are approximate.');
  assert.equal(a.dosage[0].asNeededBoolean,true);
  assert.match(a.dosage[0].text,/as needed/);
  assert.equal(b.medicationCodeableConcept.coding,undefined);
  assert.equal(b.effectivePeriod.end,'2024-01-02');
 }finally{p.close();}
});

test('Medication with blank dose can be saved, shared separately, edited and removed',async()=>{
 const p=await openApp();
 try{
  const d=p.w.document;
  p.app.renderVals().openSidebarMedForm();await settle();
  let form=d.querySelector('.htt-sidebar-med-form');
  await p.change(form.querySelector('[role=combobox]'),'New local medicine');
  form.querySelector('.am-typed').click();await settle();
  await p.change(form.querySelector('[id$="-qty"]'),'');
  await chooseStartDate(p,form);
  p.button(form,'✓ Yes').click();await settle();
  assert(!p.button(form,'Save').disabled);
  p.button(form,'Save').click();await settle();
  assert.equal(p.app.state.added.dol.at(-1).dosage.amount,'');
  let m=p.app.renderVals();
  assert(!m.shareSecs.some(s=>s.rows.some(r=>r.name.includes('New local medicine'))));
  const personal=m.shareCats.find(c=>c.k==='personal-meds');
  assert.equal(personal.onStr,'false');personal.selectAll(true);await settle();
  m=p.app.renderVals();
  const sec=m.shareSecs.find(s=>s.kind==='personal-meds');
  assert.match(sec.rows[0].sub,/Reported by the patient/);
  const doc=p.w.HTT_HEALTH_LINK.bundle({name:'Demo'},[sec]);
  const report=doc.entry.find(e=>e.resource.resourceType==='MedicationStatement').resource;
  assert.equal(report.informationSource.reference,doc.entry[1].fullUrl);
  assert.equal(report.medicationCodeableConcept.text,'New local medicine');
  assert.match(report.note[0].text,/Reported by the patient/);
  assert(!doc.entry.some(e=>e.resource.resourceType==='MedicationRequest'));
  const entry=d.querySelector('.medication-card .entry-tools');
  assert(entry);
  p.button(entry,'Edit').click();await settle();
  form=d.querySelector('.htt-sidebar-med-form');
  await p.change(form.querySelector('textarea'),'local note');
  p.button(form,'Save').click();await settle();
  assert.equal(p.app.state.added.dol.length,1);
  assert.equal(p.app.state.added.dol[0].note,'Local note');
  assert(!p.app.renderVals().shareSecs.some(s=>s.kind==='personal-meds'));
  p.button(d.querySelector('.entry-tools'),'Remove').click();await settle();
  d.querySelector('.visit-check .remove').click();await settle();
  assert.equal(p.app.state.added.dol.length,0);
  assert.deepEqual(p.errors,[]);
 }finally{p.close()}
});
