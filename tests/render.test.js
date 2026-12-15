const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const {patient, input} = require('./fixtures.js');
const root = path.join(__dirname, '..');
const settle = () => new Promise(resolve => setTimeout(resolve, 30));
async function open({fixtureOnly=false, query="", data=input, fail=[], missingPatient=false, signedIn=true, storedChoices={}, patientRecord=patient}={}) {
  const dom = new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'), {url:'https://example.org/Health_Through_Time/' + query,runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window, errors=[], requests=[];
  for(const [key,value] of Object.entries(storedChoices)) w.localStorage.setItem(key,value);
  w.addEventListener('error',e => errors.push(e.error || e.message));
  w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  w.HTMLElement.prototype.scrollIntoView=function(){};
  w.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,'assets/app-template.json'),'utf8'))});
  w.FHIR={oauth2:{ready:async()=>{
    if (!signedIn || fixtureOnly) throw Error('No session');
    return {patient:{id:missingPatient?null:patientRecord.id,read:async()=>patientRecord},state:{serverUrl:'https://example.org/fhir'},request:async(url,opts)=>{
      requests.push({url,opts});const type=url.split('?')[0];if(fail.includes(type)) throw Error('Access denied');return data[type]||[];
    }};
  }}};
  for (const script of w.document.querySelectorAll('script[src^="./assets/"]')) {
    w.eval(fs.readFileSync(path.join(root, script.getAttribute('src').split('?')[0]), 'utf8'));
  }
  if (fixtureOnly) w.HTT_MOUNT(JSON.parse(fs.readFileSync(path.join(root,'assets/app-template.json'),'utf8')));
  await settle();
  return {dom,w,errors,requests};
}
test('signed-out landing keeps the supplied title, statement, logo and sign-in link', async()=>{
  const {dom,w,errors}=await open({signedIn:false});
  assert.equal(w.document.querySelector('.welcome-brand-name').textContent,'Health Through Time');
  assert.match(w.document.querySelector('.welcome-tagline').textContent,/^Health history, told as a story$/);
  assert.equal(w.document.querySelector('#welcome header img').getAttribute('src'),'./assets/logo.png');
  assert.equal(w.document.querySelector('.welcome-signin').getAttribute('href'),'./launch.html');
  assert.equal(w.document.getElementById('app').hidden,true);assert.deepEqual(errors,[]);dom.window.close();
});
for (const query of ['?demo=1', '?case=eleanor']) {
  test('signed-out timeline requires SMART sign-in at ' + query, async()=>{
    const {dom,w,errors,requests}=await open({query,signedIn:false});
    assert.equal(w.document.getElementById('app').hidden,true);
    assert.equal(w.document.getElementById('welcome').hidden,false);
    assert.equal(w.document.querySelector('.welcome-signin').getAttribute('href'),'./launch.html');
    assert.equal(requests.length,0);assert.deepEqual(errors,[]);dom.window.close();
  });
}
for (const query of ['', '?demo=1', '?case=eleanor']) {
  test('connected timeline uses the sandbox patient and never the sample identity at ' + (query || '/'),async()=>{
    const {dom,w,errors,requests}=await open({query});
    assert.equal(w.document.getElementById('app').hidden,false);
    const text=w.document.getElementById('app').textContent;
    assert.match(text,/Class Demo/);assert.match(text,/Example medicine A/);
    assert.doesNotMatch(text,/Dolores M\.|Anita Patel|Sun City Medical Center/);
    assert(requests.length > 0);
    assert(requests.every(r=>r.url.includes('patient=class-demo')&&r.opts.pageLimit===0));
    assert.deepEqual(errors,[]);dom.window.close();
  });
}
test('empty or partly unavailable records render without falling back to demo data',async()=>{
  for (const options of [{data:{}},{fail:['MedicationRequest','Observation','DiagnosticReport']}]) {
    const {dom,w,errors}=await open(options);
    assert.equal(w.document.getElementById('app').hidden,false);
    assert.doesNotMatch(w.document.getElementById('app').textContent,/Dolores M\./);
    if(options.fail) assert.match(w.document.getElementById('load-status').textContent,/Observation: unavailable/);
    assert.deepEqual(errors,[]);dom.window.close();
  }
});
test('missing patient context keeps sign-in visible and explains recovery',async()=>{
  const {dom,w,errors,requests}=await open({missingPatient:true});
  assert.equal(w.document.getElementById('welcome').hidden,false);
  assert.match(w.document.getElementById('session-error').textContent,/No patient was selected/);
  assert.equal(requests.length,0);assert.deepEqual(errors,[]);dom.window.close();
});
test('information menus show imported vaccines, procedures, allergies, results and office visits',async()=>{
  const {dom,w,errors}=await open();
  for (const [topic, expected] of [['vax','Example vaccine'],['procs','Example procedure'],['allergies','Example allergy'],['tests','Example qualitative test'],['visits','Example office visit'],['sources','SMART FHIR sandbox']]) {
    const select=w.document.querySelector('#sidecard select');
    assert(select, 'Information menu is present');
    select.value=topic;select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
    assert.match(w.document.getElementById('sidecard').textContent,new RegExp(expected));
  }
  assert.deepEqual(errors,[]);dom.window.close();
});
test('every patient condition table keeps its legend and add actions when collapsed',async()=>{
  const {dom,w,errors}=await open();
  const cards=()=>[...w.document.querySelectorAll('[id^="card-"]')];
  const namedButton=(card,text)=>[...card.querySelectorAll('button')].find(b=>b.textContent.trim()===text);
  for (const card of cards()) {
    const heading=card.querySelector('.sechead');
    if (heading.getAttribute('aria-expanded')==='true') {heading.click();await settle();}
    assert.equal(card.querySelector('.sechead').getAttribute('aria-expanded'),'false');
    assert.match(card.textContent,/Condition milestones/);assert.match(card.textContent,/Test result/);
    assert(namedButton(card,'+ Add medication to table'));
    assert(namedButton(card,'+ Add something we’re missing'));
  }
  const card=cards()[0];
  namedButton(card,'+ Add medication to table').click();await settle();
  const choice=[...card.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')?.includes('Example medicine A'));
  assert(choice,'Medication history opens below a collapsed table');
  choice.click();await settle();
  assert.equal(card.querySelector('.sechead').getAttribute('aria-expanded'),'true');
  assert.match(card.textContent,/Example medicine A/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('clinician condition tables retain their footer after Collapse all',async()=>{
  const {dom,w,errors}=await open({fixtureOnly:true});
  const collapse=[...w.document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Collapse all');
  collapse.click();await settle();
  for(const card of w.document.querySelectorAll('[id^="card-"]')) {
    assert.equal(card.querySelector('.sechead').getAttribute('aria-expanded'),'false');
    assert.match(card.textContent,/Lab result/);
    assert([...card.querySelectorAll('button')].some(b=>b.textContent.trim()==='+ Add medication to table'));
    assert([...card.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('+ Add a med to ')));
  }
  assert.deepEqual(errors,[]);dom.window.close();
});
const displayFixture={...input,Condition:[...input.Condition,
  {resourceType:'Condition',id:'employment',subject:{reference:'Patient/'+patient.id},code:{text:'Full-time employment (finding)',coding:[{system:'http://snomed.info/sct',code:'160903007'}]},recordedDate:'2024-01-01',clinicalStatus:{coding:[{code:'active'}]}},
  {resourceType:'Condition',id:'dental',subject:{reference:'Patient/'+patient.id},code:{text:'Fractured dental filling (finding)',coding:[{system:'http://snomed.info/sct',code:'278588009'}]},recordedDate:'2023-01-01',clinicalStatus:{coding:[{code:'resolved'}]}}
]};
const button=(w,name)=>[...w.document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===name||b.textContent.trim()===name);
const cardNames=w=>[...w.document.querySelectorAll('[id^="card-"] .sechead')].map(x=>x.textContent);
test('main view hides contextual cards while Show all restores them and leaves medications intact',async()=>{
  const {dom,w,errors}=await open({data:displayFixture});
  assert(cardNames(w).some(n=>n.includes('Type 2 diabetes')));
  assert(!cardNames(w).some(n=>/employment|dental/.test(n)));
  assert.match(w.document.getElementById('sidecard').textContent,/Example medicine A/);
  button(w,'Show all recorded conditions').click();await settle();
  assert(cardNames(w).some(n=>n.includes('employment')));assert(cardNames(w).some(n=>n.includes('dental')));
  button(w,'Common diagnoses').click();await settle();
  assert(!cardNames(w).some(n=>/employment|dental/.test(n)));assert.deepEqual(errors,[]);dom.window.close();
});
test('condition chooser supports manual additions, removals and resetting the default',async()=>{
  const {dom,w,errors}=await open({data:displayFixture});
  button(w,'Choose conditions to display').click();await settle();
  let box=w.document.querySelector('input[aria-label="Full-time employment"]');
  assert.equal(box.checked,false);box.checked=true;box.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert(cardNames(w).some(n=>n.includes('employment')));
  box=w.document.querySelector('input[aria-label="Type 2 diabetes"]');box.checked=false;box.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert(!cardNames(w).some(n=>n.includes('Type 2 diabetes')));
  button(w,'Use default selection').click();await settle();
  assert(cardNames(w).some(n=>n.includes('Type 2 diabetes')));assert(!cardNames(w).some(n=>n.includes('employment')));
  assert.deepEqual(errors,[]);dom.window.close();
});
test('display preferences persist for the same patient and do not apply to another patient',async()=>{
  let state=await open({data:displayFixture});
  button(state.w,'Choose conditions to display').click();await settle();
  const box=state.w.document.querySelector('input[aria-label="Full-time employment"]');box.checked=true;box.dispatchEvent(new state.w.Event('change',{bubbles:true}));await settle();
  const storedChoices={};for(let i=0;i<state.w.localStorage.length;i++){const key=state.w.localStorage.key(i);storedChoices[key]=state.w.localStorage.getItem(key);}
  state.dom.window.close();
  state=await open({data:displayFixture,storedChoices});assert(cardNames(state.w).some(n=>n.includes('employment')));state.dom.window.close();
  const other={...patient,id:'another-patient'};
  const otherData={Condition:displayFixture.Condition.map(c=>({...c,subject:{reference:'Patient/'+other.id}}))};
  state=await open({data:otherData,patientRecord:other,storedChoices});assert(!cardNames(state.w).some(n=>n.includes('employment')));state.dom.window.close();
});
test('Health conditions shows only coded chronic diagnoses while source entries remain accessible',async()=>{
  const {dom,w,errors}=await open({data:displayFixture});
  const select=w.document.querySelector('#sidecard select');select.value='conds';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  const panel=w.document.getElementById('sidecard');
  assert.match(panel.textContent,/Type 2 diabetes/);assert.doesNotMatch(panel.textContent,/Full-time employment|Fractured dental filling/);
  button(w,'Show all recorded conditions').click();await settle();
  assert(cardNames(w).some(n=>n.includes('employment')));assert(cardNames(w).some(n=>n.includes('dental')));
  assert.doesNotMatch(panel.textContent,/Full-time employment|Fractured dental filling/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('previously saved custom views retain condition selections after entries are combined',async()=>{
  const key='htt-views:'+encodeURIComponent('https://example.org/fhir|'+patient.id);
  const storedChoices={[key]:JSON.stringify({dol:[{id:'legacy-view',name:'Saved diabetes view',sel:['cond:condition-diabetes'],from:2020*12,to:2026*12+11}]})};
  const {dom,w,errors}=await open({storedChoices});
  button(w,'Customize view').click();await settle();
  const saved=[...w.document.querySelectorAll('button')].find(b=>b.textContent.includes('Saved diabetes view'));
  assert(saved);saved.click();await settle();
  assert.match(w.document.querySelector('.tblmin').textContent,/Type 2 diabetes/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('common diagnosis view removes the sparse acute and BMI cards shown in the screenshot and keeps original wording in details',async()=>{
  const records=[['htn','59621000','Essential hypertension (disorder)'],['heart','414545008','Ischemic heart disease (disorder)'],['hip','239872002','Osteoarthritis of hip (disorder)'],
    ['mi','401303003','Acute ST segment elevation myocardial infarction (disorder)'],['bmi','162864005','Body mass index 30+ - obesity (finding)'],['sepsis','91302008','Sepsis (disorder)']].map(([id,code,name])=>({
    resourceType:'Condition',id,subject:{reference:'Patient/'+patient.id},code:{text:name,coding:[{system:'http://snomed.info/sct',code,display:name}]},
    recordedDate:'2024-01-01',clinicalStatus:{coding:[{code:'active'}]},category:[{coding:[{code:'problem-list-item'}]}]
  }));
  const {dom,w,errors}=await open({data:{...input,Condition:records}});
  const headings=cardNames(w).join(' ');
  assert.match(headings,/High blood pressure/);assert.match(headings,/Coronary heart disease/);assert.match(headings,/Hip arthritis/);
  assert.doesNotMatch(headings,/myocardial|Body mass|Sepsis|\(disorder\)|\(finding\)/);
  assert.match(w.document.getElementById('sidecard').textContent,/Example medicine A/);
  const select=w.document.querySelector('#sidecard select');select.value='conds';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  const entry=[...w.document.querySelectorAll('#sidecard button')].find(b=>b.textContent.includes('High blood pressure'));assert(entry);entry.click();await settle();
  assert.match(w.document.getElementById('sidecard').textContent,/Original record wording/);
  assert.match(w.document.getElementById('sidecard').textContent,/Essential hypertension \(disorder\)/);
  button(w,'Show all recorded conditions').click();await settle();
  assert.match(cardNames(w).join(' '),/Acute ST segment elevation myocardial infarction/);
  assert.match(cardNames(w).join(' '),/Body mass index/);assert.match(cardNames(w).join(' '),/Sepsis/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('test picker shows every available result for scrolling and keeps selected results visible across filters',async()=>{
  const many=Array.from({length:35},(_,i)=>({...input.Observation[0],id:'test-'+i,code:{text:'Test '+String(i).padStart(2,'0'),coding:[{system:'http://example.org/tests',code:'test-code-'+i}]},category:[{coding:[{system:'http://terminology.hl7.org/CodeSystem/observation-category',code:i%2?'laboratory':'vital-signs'}]}]}));
  const {dom,w,errors}=await open({data:{...input,Observation:many}});
  const card=w.document.querySelector('[id^="card-"]');[...card.querySelectorAll('button')].find(b=>b.textContent.includes('Choose tests and measurements')).click();await settle();
  let picker=card.querySelector('.test-picker');assert(picker);assert.equal(picker.querySelectorAll('.test-picker-results input[type="checkbox"]').length,35);
  assert.equal([...picker.querySelectorAll('button')].some(b=>b.textContent.includes('Show 10 more')),false);
  assert.match(picker.querySelector('.test-picker-summary').textContent,/35 available tests and measurements/);
  const search=picker.querySelector('input[type="search"]');search.value='Test 34';search.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  assert.equal(picker.querySelectorAll('.test-picker-results input[type="checkbox"]').length,1);
  let box=picker.querySelector('.test-picker-results input[type="checkbox"]');box.checked=true;box.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.match(card.textContent,/Test 34/);assert.match(picker.querySelector('.test-picker-selected').textContent,/Test 34/);
  search.value='';search.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  const type=picker.querySelector('select');type.value='laboratory';type.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.match(picker.querySelector('.test-picker-selected').textContent,/Test 34/);
  assert.equal(picker.querySelectorAll('.test-picker-results input[type="checkbox"]').length,17);
  box=picker.querySelector('.test-picker-selected input');box.checked=false;box.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.equal(picker.querySelector('.test-picker-selected'),null);
  [...picker.querySelectorAll('button')].find(b=>b.textContent==='Done choosing tests').click();await settle();assert.equal(card.querySelector('.test-picker'),null);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('existing medicine suggestions are labeled on each table and can be removed without deleting the medicine',async()=>{
  const drug='metformin 500 MG Oral Tablet';
  const medicine={...input.MedicationRequest[0],reasonReference:[],medicationCodeableConcept:{text:drug,coding:[{system:'http://www.nlm.nih.gov/research/umls/rxnorm',code:'test-metformin',display:drug}]}};
  const {dom,w,errors}=await open({data:{...input,MedicationRequest:[medicine]}});
  const card=w.document.querySelector('[id^="card-"]');assert.match(card.textContent,new RegExp(drug));
  assert.match(card.querySelector('.medicine-match-badge').textContent,/Possible match/);
  const remove=[...card.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Remove '+drug+' from this view');assert(remove);remove.click();await settle();
  assert.equal(card.querySelector('.medicine-match-badge'),null);assert([...w.document.querySelectorAll('#sidecard .medication-card-button')].some(b=>b.title===drug));
  [...card.querySelectorAll('button')].find(b=>b.textContent==='Restore possible medicine matches').click();await settle();assert(card.querySelector('.medicine-match-badge'));
  assert.deepEqual(errors,[]);dom.window.close();
});
test('connected app opens on the Last 5 years preset while older records stay available',async()=>{
  const {dom,w,errors}=await open();
  const pressedFive=[...w.document.querySelectorAll('button')].find(b=>/Last 5 years|Last 5 yrs/.test(b.textContent)&&b.getAttribute('aria-pressed')==='true');
  assert(pressedFive,'Last 5 years is selected immediately');
  [...w.document.querySelectorAll('button')].find(b=>b.textContent.includes('Custom dates')).click();await settle();
  const span=w.document.querySelectorAll('input[type="date"]');
  const from=w.HTT_RECORD.maxMonth-59;
  const expected=Math.floor(from/12)+'-'+String(from%12+1).padStart(2,'0')+'-01';
  assert([...span].some(el=>el.value===expected));
  const all=[...w.document.querySelectorAll('button')].find(b=>b.textContent.trim()==='All time');assert(all);all.click();await settle();
  assert([...w.document.querySelectorAll('input[type="date"]')].some(el=>el.value===Math.floor(w.HTT_RECORD.minMonth/12)+'-01-01'));
  assert.deepEqual(errors,[]);dom.window.close();
});
test('shared diagnosis section excludes findings and context even when shown on the timeline',async()=>{
  const c=(id,code,text,clinical='active',verification='confirmed')=>({...input.Condition[0],id,code:{text,coding:[{system:'http://snomed.info/sct',code}]},clinicalStatus:{coding:[{code:clinical}]},verificationStatus:{coding:[{code:verification}]}});
  const data={...input,Condition:[...input.Condition,c('employment','160903007','Full-time employment (finding)'),c('bmi','162864005','Body mass index 30+ - obesity (finding)'),c('procedure','103697008','Patient referral for dental care (procedure)'),c('mi','22298006','Myocardial infarction (disorder)','resolved'),c('past-asthma','195967001','Asthma (disorder)','resolved'),c('possible','59621000','Possible hypertension','active','provisional')]};
  const {dom,w,errors}=await open({data});
  button(w,'Show all recorded conditions').click();await settle();
  assert.match(cardNames(w).join(' '),/employment/);
  button(w,'Share my health information').click();await settle();
  const dialog=w.document.querySelector('[role="dialog"]'),diagnoses=dialog.querySelector('[data-share-kind="conds"]');assert(diagnoses);
  assert.match(diagnoses.textContent,/Type 2 diabetes/);assert.match(diagnoses.textContent,/Asthma/);assert.match(diagnoses.textContent,/Past diagnosis/);
  assert.doesNotMatch(diagnoses.textContent,/employment|Body mass|referral|Possible hypertension|Myocardial infarction/);
  assert.match(dialog.querySelector('[data-share-kind="meds"]').textContent,/Example medicine A/);
  const toggle=[...dialog.querySelectorAll('button')].find(b=>b.getAttribute('role')==='checkbox'&&b.textContent.includes('Chronic diagnoses'));toggle.click();await settle();
  assert.equal(dialog.querySelector('[data-share-kind="conds"]'),null);toggle.click();await settle();
  assert.doesNotMatch(dialog.querySelector('[data-share-kind="conds"]').textContent,/employment|Body mass|referral/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('hospital medicines stay out of default tables, current list and share while ongoing infusions stay visible',async()=>{
  const rx=name=>({text:name,coding:[{system:'http://www.nlm.nih.gov/research/umls/rxnorm',code:'fixture',display:name}]});
  const order=(id,name,extra={})=>({...input.MedicationRequest[0],id,medicationCodeableConcept:rx(name),...extra});
  const data={...input,MedicationRequest:[...input.MedicationRequest,
    order('bival','Bivalirudin 250 MG Injection'),
    order('tpa','Alteplase 100 MG Injection'),
    order('clinic','Example ongoing IV infusion',{category:[{coding:[{system:'http://terminology.hl7.org/CodeSystem/medicationrequest-category',code:'outpatient'}]}],dosageInstruction:[{text:'Infuse every four weeks'}]})]};
  const {dom,w,errors}=await open({data});
  const panel=w.document.getElementById('sidecard');
  assert.doesNotMatch(panel.textContent,/Bivalirudin|Alteplase/);assert.match(panel.textContent,/Example ongoing IV infusion/);
  const cards=[...w.document.querySelectorAll('[id^="card-"]')].map(x=>x.textContent).join(' ');
  assert.doesNotMatch(cards,/Bivalirudin|Alteplase/);assert.match(cards,/Example ongoing IV infusion/);
  button(w,'Share my health information').click();await settle();
  const shared=w.document.querySelector('[data-share-kind="meds"]');
  assert.doesNotMatch(shared.textContent,/Bivalirudin|Alteplase/);assert.match(shared.textContent,/Example ongoing IV infusion/);
  button(w,'Close ✕').click();await settle();
  const history=[...w.document.querySelectorAll('#sidecard button')].find(b=>b.textContent.includes('Show treatment and medication history'));
  assert(history);history.click();await settle();
  assert.match(w.document.getElementById('sidecard').textContent,/Bivalirudin/);assert.match(w.document.getElementById('sidecard').textContent,/Acute or procedure medication/);
  // Excluding hospital orders from current use must not change their source status.
  assert.match(w.document.getElementById('sidecard').textContent,/source status: active/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('condition medication rows, sidebar cards and share preview sort by name rather than release-duration prefixes',async()=>{
  const names=['24 HR metoprolol succinate 100 MG Extended Release Oral Tablet','Bupropion XL','aspirin 81 MG Oral Tablet','atorvastatin 40 MG Oral Tablet','Carvedilol'];
  const requests=names.map((name,i)=>({...input.MedicationRequest[0],id:'alphabet-'+i,medicationCodeableConcept:{text:name}}));
  requests.push(...['Zolpidem','24 HR diltiazem','Acyclovir'].map((name,i)=>({...input.MedicationRequest[0],id:'past-alphabet-'+i,status:'completed',medicationCodeableConcept:{text:name}})));
  const {dom,w,errors}=await open({data:{...input,MedicationRequest:requests}});
  const current=['aspirin 81 MG Oral Tablet','atorvastatin 40 MG Oral Tablet','Bupropion XL','Carvedilol','24 HR metoprolol succinate 100 MG Extended Release Oral Tablet'];
  const condition=w.document.querySelector('[id^="card-"]');
  const conditionNames=['Acyclovir',...current.slice(0,4),'24 HR diltiazem',current[4],'Zolpidem'];
  const expectedRowIds=conditionNames.map(name=>'row-'+condition.id.slice(5)+'-'+name.replace(/[^A-Za-z0-9]/g,''));
  assert.deepEqual([...condition.querySelectorAll('[id^="row-"]')].map(x=>x.id).filter(id=>expectedRowIds.includes(id)),expectedRowIds);
  assert.deepEqual([...w.document.querySelectorAll('#sidecard .medication-card-button')].map(x=>x.getAttribute('data-medication-name')),current);
  const aspirin=[...w.document.querySelectorAll('#sidecard .medication-card')].find(x=>x.querySelector('.medication-card-button').getAttribute('data-medication-name')===current[0]);
  assert.equal(aspirin.querySelector('.medication-name').textContent,'aspirin');
  assert.equal(aspirin.querySelector('.medication-product').textContent,'81 MG Oral Tablet');
  assert.equal(aspirin.querySelector('.medication-card-button').title,current[0]);
  assert.equal(aspirin.querySelector('.medication-dose').textContent,'One tablet daily');
  button(w,'Share my health information').click();await settle();
  const text=w.document.querySelector('[data-share-kind="meds"]').textContent;
  for(let i=1;i<current.length;i++) assert(text.indexOf(current[i-1])<text.indexOf(current[i]));
  button(w,'Close ✕').click();await settle();
  [...w.document.querySelectorAll('#sidecard button')].find(b=>b.textContent.includes('Show treatment and medication history')).click();await settle();
  assert.deepEqual([...w.document.querySelectorAll('#sidecard .medication-card-button')].map(x=>x.getAttribute('data-medication-name')),current.concat(['Acyclovir','24 HR diltiazem','Zolpidem']));
  assert.deepEqual(errors,[]);dom.window.close();
});

test('dose editor separates amount, unit and frequency and saves a normalized patient update',async()=>{
  const drug='amLODIPine 2.5 MG Oral Tablet';
  const request={...input.MedicationRequest[0],medicationCodeableConcept:{text:drug},dosageInstruction:[{doseAndRate:[{doseQuantity:{value:1}}],timing:{repeat:{frequency:1,period:1,periodUnit:'d'}}}]};
  const data={...input,MedicationRequest:[request]},before=JSON.stringify(data);
  const {dom,w,errors}=await open({data});
  const card=()=>w.document.querySelector('#sidecard .medication-card');
  card().querySelector('.medication-card-button').click();await settle();
  button(w,'Taking it differently? Tell us').click();await settle();
  let form=card().querySelector('[role="dialog"]');
  assert(form.querySelector('.dose-entry'));assert.equal(form.querySelector('.dose-amount').value,'1');
  assert.equal(form.querySelector('.dose-unit').value,'');assert.equal(form.querySelector('.dose-frequency').value,'once a day');
  assert.equal(form.querySelector('[aria-label="Choose a recorded quantity"]'),null,'Product strength does not become a dose option');
  const edit=async(selector,value)=>{const e=form.querySelector(selector);e.value=value;e.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();};
  [...form.querySelectorAll('button')].find(b=>b.textContent==='Save and confirm').click();await settle();
  assert.match(form.querySelector('[role="alert"]').textContent,/unit/);
  await edit('.dose-amount','2.50');await edit('.dose-unit','MG');await edit('.dose-frequency','QD');
  assert.equal(form.querySelector('output').textContent,'2.5 mg once a day');
  for(const selector of ['.dose-amount','.dose-unit','.dose-frequency']) {
    const field=form.querySelector(selector);assert(w.document.getElementById(field.getAttribute('list')),'Each field links to its autocomplete choices');
  }
  assert([...w.document.getElementById(form.querySelector('.dose-unit').getAttribute('list')).options].some(x=>x.value==='mg'));
  [...form.querySelectorAll('button')].find(b=>b.textContent==='Save and confirm').click();await settle();
  assert.equal(card().querySelector('.medication-dose').textContent,'2.5 mg once a day');
  card().querySelector('.medication-card-button').click();await settle();
  button(w,'Taking it differently? Tell us').click();await settle();form=card().querySelector('[role="dialog"]');
  assert.equal(form.querySelector('.dose-amount').value,'2.5');assert.equal(form.querySelector('.dose-unit').value,'mg');
  assert.equal(form.querySelector('.dose-frequency').value,'once a day');
  assert.equal(JSON.stringify(data),before);assert.deepEqual(errors,[]);dom.window.close();
});

test('recorded dose choices fill only dose and unit and leave frequency editable',async()=>{
  const drug='Example medicine 10 MG Oral Tablet';
  const requests=[5,10].map((value,i)=>({...input.MedicationRequest[0],id:'dose-option-'+i,medicationCodeableConcept:{text:drug},dosageInstruction:[{doseAndRate:[{doseQuantity:{value,unit:'MG',code:'mg'}}],timing:{repeat:{frequency:1,period:1,periodUnit:'d'}}}]}));
  const {dom,w,errors}=await open({data:{...input,MedicationRequest:requests}});
  w.document.querySelector('#sidecard .medication-card-button').click();await settle();
  button(w,'Taking it differently? Tell us').click();await settle();
  const form=w.document.querySelector('#sidecard [role="dialog"]'),select=form.querySelector('[aria-label="Choose a recorded quantity"]');
  assert(select);assert.deepEqual([...select.options].slice(1).map(x=>x.value),['5 mg','10 mg']);
  select.value='5 mg';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.equal(form.querySelector('.dose-amount').value,'5');assert.equal(form.querySelector('.dose-unit').value,'mg');
  assert.equal(form.querySelector('.dose-frequency').value,'once a day');assert.equal(form.querySelector('output').textContent,'5 mg once a day');
  assert.deepEqual(errors,[]);dom.window.close();
});

test('Yes taking requires missing dose details before confirmation and accepts half a tablet',async()=>{
  const name='Example half-tablet medicine 2.5 MG Oral Tablet';
  const request={...input.MedicationRequest[0],medicationCodeableConcept:{text:name},dosageInstruction:[{doseAndRate:[{doseQuantity:{value:1}}],timing:{repeat:{frequency:1,period:1,periodUnit:'d'}}}]};
  const data={...input,MedicationRequest:[request]},before=JSON.stringify(data);
  const {dom,w,errors}=await open({data});
  const card=()=>w.document.querySelector('#sidecard .medication-card');
  assert.match(card().querySelector('.medication-status').textContent,/Needs review/);
  card().querySelector('.medication-card-button').click();await settle();
  button(w,'✓ Yes, taking').click();await settle();
  const form=card().querySelector('[role="dialog"]');assert(form.querySelector('.dose-entry'));
  assert.match(form.querySelector('.dose-required-note').textContent,/before confirming/);
  assert.doesNotMatch(card().querySelector('.medication-status').textContent,/Confirmed/);
  assert.equal(form.querySelector('.dose-unit').value,'');
  button(w,'Save and confirm').click();await settle();assert.match(form.querySelector('[role="alert"]').textContent,/unit/);
  assert.doesNotMatch(card().querySelector('.medication-status').textContent,/Confirmed/);
  for(const [selector,value] of [['.dose-amount','1/2'],['.dose-unit','TAB']]) {
    const field=form.querySelector(selector);field.value=value;field.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  }
  assert.equal(form.querySelector('output').textContent,'0.5 tablet once a day');
  button(w,'Save and confirm').click();await settle();
  assert.equal(card().querySelector('[role="dialog"]'),null);assert.match(card().querySelector('.medication-status').textContent,/Confirmed/);
  assert.equal(card().querySelector('.medication-dose').textContent,'0.5 tablet once a day');
  assert.equal(JSON.stringify(data),before);assert.deepEqual(errors,[]);dom.window.close();
});

test('missing amounts or frequencies stay pending and Not sure and Not taking remain available',async()=>{
  const scenarios=[{timing:{repeat:{frequency:1,period:1,periodUnit:'d'}}},{doseAndRate:[{doseQuantity:{value:1,unit:'tablet'}}]},{}];
  for(const dosage of scenarios) {
    const request={...input.MedicationRequest[0],dosageInstruction:[dosage]};
    const {dom,w,errors}=await open({data:{...input,MedicationRequest:[request]}});
    const card=()=>w.document.querySelector('#sidecard .medication-card');
    card().querySelector('.medication-card-button').click();await settle();button(w,'✓ Yes, taking').click();await settle();
    let form=card().querySelector('[role="dialog"]');assert(form.querySelector('.dose-entry'));
    button(w,'Save and confirm').click();await settle();assert(form.querySelector('[role="alert"]'));
    assert.doesNotMatch(card().querySelector('.medication-status').textContent,/Confirmed/);
    button(w,'Cancel').click();await settle();card().querySelector('.medication-card-button').click();await settle();
    button(w,'? Not sure').click();await settle();assert.match(card().querySelector('.medication-status').textContent,/Not sure/);
    card().querySelector('.medication-card-button').click();await settle();button(w,'✕ No, not taking').click();await settle();
    assert.match(card().querySelector('.medication-status').textContent,/not taking/);
    assert.equal(card().querySelector('.dose-entry'),null);assert.deepEqual(errors,[]);dom.window.close();
  }
});

test('a complete recorded dose can be confirmed directly while an incomplete seeded confirmation stays pending',async()=>{
  let {dom,w,errors}=await open();
  w.document.querySelector('#sidecard .medication-card-button').click();await settle();button(w,'✓ Yes, taking').click();await settle();
  assert.match(w.document.querySelector('#sidecard .medication-status').textContent,/Confirmed/);
  assert.equal(w.document.querySelector('#sidecard .dose-entry'),null);assert.deepEqual(errors,[]);dom.window.close();
  ({dom,w,errors}=await open({fixtureOnly:true}));button(w,'Patient view').click();await settle();
  const card=[...w.document.querySelectorAll('#sidecard .medication-card')].find(c=>c.querySelector('.medication-name').textContent==='Entresto');
  assert(card);assert.match(card.querySelector('.medication-status').textContent,/Needs review/);
  assert.doesNotMatch(card.querySelector('.medication-status').textContent,/Confirmed/);
  assert.deepEqual(errors,[]);dom.window.close();
});

test('switching to Not taking in the required dose form does not demand a dose',async()=>{
  const request={...input.MedicationRequest[0],dosageInstruction:[{doseAndRate:[{doseQuantity:{value:1}}]}]};
  const {dom,w,errors}=await open({data:{...input,MedicationRequest:[request]}});
  w.document.querySelector('#sidecard .medication-card-button').click();await settle();button(w,'✓ Yes, taking').click();await settle();
  button(w,'No, not taking').click();await settle();button(w,'Save').click();await settle();
  const history=[...w.document.querySelectorAll('#sidecard button')].find(b=>b.textContent.includes('Show treatment and medication history'));
  assert(history);history.click();await settle();
  assert.match(w.document.querySelector('#sidecard .medication-status').textContent,/not taking/);
  assert.equal(request.status,'active','Reporting stopped use does not alter the source order');
  assert.equal(w.document.querySelector('#sidecard .dose-entry'),null);assert.deepEqual(errors,[]);dom.window.close();
});
test('procedures and scans share the test dropdown and checkbox controls',async()=>{
  const data={...input,
    Procedure:[{resourceType:'Procedure',id:'retinal',subject:{reference:'Patient/'+patient.id},status:'completed',performedDateTime:'2025-03-01',code:{text:'Diabetic retinal eye exam',coding:[{system:'http://snomed.info/sct',code:'722161008',display:'Diabetic retinal eye exam'}]}}],
    DiagnosticReport:[{resourceType:'DiagnosticReport',id:'scan',subject:{reference:'Patient/'+patient.id},status:'final',effectiveDateTime:'2025-04-01',category:[{coding:[{code:'RAD'}]}],code:{text:'Example scan'},conclusion:'Fictional scan report'}]
  };
  const {dom,w,errors}=await open({data});
  const card=w.document.querySelector('[id^="card-"]');
  [...card.querySelectorAll('button')].find(b=>b.textContent.includes('Choose tests and measurements')).click();await settle();
  const picker=card.querySelector('.test-picker'),type=picker.querySelector('select');
  assert([...type.options].some(o=>o.value==='procedures' && o.textContent==='Procedures & studies (2)'));
  type.value='procedures';type.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.match(picker.querySelector('.test-picker-selected .test-choice').textContent,/Diabetic retinal examination/);
  assert.equal(picker.querySelectorAll('.test-picker-results input').length,1);
  assert.match(picker.querySelector('.test-picker-results').textContent,/Example scan/);
  const choice=()=>[...picker.querySelectorAll('label.test-choice')].find(l=>l.textContent.includes('Diabetic retinal examination')).querySelector('input');
  choice().checked=false;choice().dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert(!card.querySelector('[id$="-study-retinal"]'));
  assert.match(picker.querySelector('.test-picker-results').textContent,/Diabetic retinal examination/);
  const search=picker.querySelector('input[type="search"]');search.value='722161008';search.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  assert.equal(picker.querySelectorAll('.test-picker-results input').length,1);
  choice().checked=true;choice().dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert(card.querySelector('[id$="-study-retinal"]'));
  search.value='';search.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  const scan=picker.querySelector('.test-picker-results input');scan.checked=true;scan.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert([...card.querySelectorAll('.lab-name-button')].some(b=>b.textContent==='Example scan'));
  assert.match(picker.textContent,/All procedures and studies are selected above/);
  assert.equal(picker.querySelector('[role="group"][aria-label="Procedures & studies"]'),null);
  assert([...type.options].some(o=>o.value==='procedures'));
  assert.deepEqual(errors,[]);dom.window.close();
});
