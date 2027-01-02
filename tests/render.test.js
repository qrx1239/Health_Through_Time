const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const {patient, input} = require('./fixtures.js');
const root = path.join(__dirname, '..');
const settle = () => new Promise(resolve => setTimeout(resolve, 30));
async function open({clinician=false,enableReviewTopics=false,beforeStart,readRxNav,readRiverbend,simulateHosting=false,virtualConsole,serverUrl='https://example.org/fhir', fixtureOnly=false, query="", data=input, fail=[], missingPatient=false, signedIn=true, storedChoices={}, patientRecord=patient}={}) {
  const dom = new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'), {url:'https://example.org/Health_Through_Time/' + query,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole});
  const w=dom.window, errors=[], requests=[];
  for(const [key,value] of Object.entries(storedChoices)) w.sessionStorage.setItem(key,value);
  w.addEventListener('error',e => errors.push(e.error || e.message));
  w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  w.HTMLElement.prototype.scrollIntoView=function(){};
  w.fetch=async url=>({ok:true,json:async()=>readRiverbend && String(url).includes('cases/riverbend.json')
    ? readRiverbend() : JSON.parse(fs.readFileSync(path.join(root,'assets/app-template.json'),'utf8'))});
  if(readRxNav){
    const fetch=w.fetch;
    w.fetch=async url=>String(url).startsWith('https://rxnav.nlm.nih.gov/')
      ? {ok:true,json:()=>readRxNav(url)} : fetch(url);
  }
  let smartClient;
  w.FHIR={oauth2:{ready:async()=>{
    if (!signedIn || fixtureOnly) throw Error('No session');
    return smartClient ??= {patient:{id:missingPatient?null:patientRecord.id,read:async()=>patientRecord},state:{serverUrl},request:async({url,signal},opts)=>{
      requests.push({url,opts,signal});const type=url.split('?')[0];if(fail.includes(type)) throw Error('Access denied');return data[type]||[];
    }};
  }}};
  beforeStart?.(w);
  for (const script of w.document.querySelectorAll('script[src^="./assets/"]')) {
    let source=fs.readFileSync(path.join(root, script.getAttribute('src').split('?')[0]), 'utf8');
    // The shipped app selects patient mode. Exercise the alternate template without changing that default.
    if (clinician && script.src.includes('/assets/app.js')) {
      source=source.replace('const P = true, T =','const P = false, T =');
    }
    // Exercise the dormant patient feature separately from the shipped navigation.
    if(enableReviewTopics && script.src.includes('/assets/app.js')){
      source=source.replace('const showReviewTopics = !P;', 'const showReviewTopics = true;');
    }
    if(simulateHosting && script.src.includes('health-link.js')){
      w.TextEncoder=TextEncoder;
      source=source.replace("import('https://cdn.jsdelivr.net/npm/jose@4.15.5/+esm')","window.mockJose");
    }
    w.eval(source);
  }
  if (fixtureOnly) w.HTT_MOUNT(JSON.parse(fs.readFileSync(path.join(root,'assets/app-template.json'),'utf8')));
  await settle();
  return {dom,w,errors,requests};
}
test('signed-out landing keeps the supplied title, statement, logo and sign-in link', async()=>{
  const {dom,w,errors}=await open({signedIn:false});
  assert.equal(w.document.querySelector('#welcome-title').textContent,'See your health history as one story.');
  assert.equal(w.document.querySelector('.welcome-lead').textContent,'Bring your visits, medications, and test results together on one timeline. See what’s changed, recognize patterns, and know what to ask your care team moving forward.');
  assert.equal(w.document.querySelector('.welcome-note').textContent,'This demonstration uses fictional patients.');
  assert.doesNotMatch(w.document.querySelector('#welcome').innerHTML,/eleanor/i);
  const tour=w.document.querySelector('#welcome #how-it-works');
  assert.equal(tour.querySelector('h2 button').textContent.trim(),'See how it works');
  assert.equal(tour.querySelectorAll('button.step').length,3);
  const secondSignIn=tour.querySelector('.welcome-signin');
  assert.equal(secondSignIn.getAttribute('href'),'./launch.html');
  assert.equal(secondSignIn.textContent.trim(),'Sign in to see your timeline');
  assert.equal(secondSignIn.querySelector('svg').outerHTML,w.document.querySelector('.welcome-signin svg').outerHTML);
  assert.equal(tour.querySelector('.welcome-note').textContent,w.document.querySelector('.welcome-note').textContent);
  const footer=w.document.querySelector('#welcome footer');
  assert.equal(footer.querySelectorAll('dt').length,5);
  assert.deepEqual([...footer.querySelectorAll('a')].map(a=>a.getAttribute('href')),[
    'https://github.com/qrx1239/Health_Through_Time','https://www.linkedin.com/in/christina-corona-pharmd/','./health.html'
  ]);
  const privacy=w.document.querySelector('#welcome-privacy');
  assert.equal(privacy.hidden,false);
  assert.equal(privacy.textContent,"For your privacy, you'll be signed out after 15 minutes without activity. Drafts and saved views in this tab are cleared.");
  assert.equal(w.document.querySelector('.welcome-brand-name').textContent,'Health Through Time™');
  assert.equal(w.document.querySelector('.welcome-tagline').textContent,'Understand your past. Connect the dots. Shape your future.');
  assert.equal(w.document.querySelector('#welcome header img').getAttribute('src'),'./assets/logo.png');
  assert.equal(w.document.querySelector('.welcome-signin').getAttribute('href'),'./launch.html');
  assert.equal(w.document.getElementById('app').hidden,true);assert.deepEqual(errors,[]);dom.window.close();
});
for (const reason of ['manual','idle','expired']) {
  test('welcome privacy reminder stays hidden after '+reason+' sign-out',async()=>{
    const {dom,w,errors}=await open({signedIn:false,query:'?signedout='+reason});
    try {
      assert.equal(w.document.querySelector('#welcome-title').textContent,'You’re signed out');
      if(reason==='expired')assert.match(w.document.querySelector('.welcome-lead').textContent,/^Your sign-in expired\./);
      assert.equal(w.document.querySelector('.welcome-note').textContent,'Previously shared links may still work.');
      assert.equal(w.document.querySelector('#welcome-privacy').hidden,true);
      assert.deepEqual(errors,[]);
    } finally { dom.window.close(); }
  });
}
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
    if(options.fail) assert.match(w.document.getElementById('load-status').textContent,/Lab results and vital signs \(Observation\): couldn't load\. The request failed\. Try Refresh\./);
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
test('patients can collapse a condition and reopen its medication and health record actions',async()=>{
  const {dom,w,errors}=await open();
  const card=w.document.querySelector('.htt-timeline-card');
  const heading=card.querySelector('.condition-title-toggle');
  heading.click();await settle();
  assert.equal(heading.getAttribute('aria-expanded'),'false');
  assert.equal(card.querySelector('.test-picker-toggle'),null);
  heading.click();await settle();
  assert.equal(heading.getAttribute('aria-expanded'),'true');
  assert(card.querySelector('.test-picker-toggle'));
  card.querySelector('.add-medication-inline').click();await settle();
  const add=card.querySelector('[aria-label="Add Undated example medicine to this view"]');
  assert(add);add.click();await settle();
  assert(card.querySelector('[aria-label="Remove Undated example medicine from this view"]'));
  assert.deepEqual(errors,[]);dom.window.close();
});
test('Expand all and Collapse all update every condition card',async()=>{
  const {dom,w,errors}=await open({fixtureOnly:true});
  for(const [action,expanded] of [['Expand all','true'],['Collapse all','false']]){
    button(w,action).click();await settle();
    const headings=[...w.document.querySelectorAll('.condition-title-toggle')];
    assert(headings.length>1);
    assert(headings.every(h=>h.getAttribute('aria-expanded')===expanded));
  }
  assert.deepEqual(errors,[]);dom.window.close();
});
const displayFixture={...input,Condition:[...input.Condition,
  {resourceType:'Condition',id:'employment',subject:{reference:'Patient/'+patient.id},code:{text:'Full-time employment (finding)',coding:[{system:'http://snomed.info/sct',code:'160903007'}]},recordedDate:'2024-01-01',clinicalStatus:{coding:[{code:'active'}]}},
  {resourceType:'Condition',id:'dental',subject:{reference:'Patient/'+patient.id},code:{text:'Fractured dental filling (finding)',coding:[{system:'http://snomed.info/sct',code:'278588009'}]},recordedDate:'2023-01-01',clinicalStatus:{coding:[{code:'resolved'}]}}
]};
async function unselectAll(w){
 for(const b of w.document.querySelectorAll('.flow-toggle:not([aria-checked=false])')){
   b.click();await settle();
 }
}
async function nextStep(w){
 const next=w.document.querySelector('.flow-nav:not([hidden]) .flow-primary');
 assert(next && !next.disabled);next.click();await settle();
}
const button=(w,name)=>[...w.document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===name||b.textContent.trim()===name);
function selectConditions(w,value){
  const select=w.document.querySelector('.htt-condition-dropdown');
  select.value=value;select.dispatchEvent(new w.Event('change',{bubbles:true}));
}
const cardNames=w=>[...w.document.querySelectorAll('[id^="card-"] .condition-title-toggle')].map(x=>x.textContent);
test('main view hides contextual cards while Show all restores them and leaves medications intact',async()=>{
  const {dom,w,errors}=await open({data:displayFixture});
  assert(cardNames(w).some(n=>n.includes('Type 2 diabetes')));
  assert(!cardNames(w).some(n=>/employment|dental/.test(n)));
  assert.match(w.document.getElementById('sidecard').textContent,/Example medicine A/);
  selectConditions(w,'all');await settle();
  assert(cardNames(w).some(n=>n.includes('employment')));assert(cardNames(w).some(n=>n.includes('dental')));
  selectConditions(w,'main');await settle();
  assert(!cardNames(w).some(n=>/employment|dental/.test(n)));assert.deepEqual(errors,[]);dom.window.close();
});
test('condition chooser supports manual additions, removals and resetting the default',async()=>{
  const {dom,w,errors}=await open({data:displayFixture});
  selectConditions(w,'custom');await settle();
  let box=w.document.querySelector('input[aria-label="Full-time employment"]');
  assert.equal(box.checked,false);box.checked=true;box.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert(cardNames(w).some(n=>n.includes('employment')));
  box=w.document.querySelector('input[aria-label="Type 2 diabetes"]');box.checked=false;box.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert(!cardNames(w).some(n=>n.includes('Type 2 diabetes')));
  button(w,'Use default selection').click();await settle();
  assert(cardNames(w).some(n=>n.includes('Type 2 diabetes')));assert(!cardNames(w).some(n=>n.includes('employment')));
  assert.deepEqual(errors,[]);dom.window.close();
});
test('session preferences survive a reload for the same patient and do not apply to another patient',async()=>{
  let state=await open({data:displayFixture});
  selectConditions(state.w,'custom');await settle();
  const box=state.w.document.querySelector('input[aria-label="Full-time employment"]');box.checked=true;box.dispatchEvent(new state.w.Event('change',{bubbles:true}));await settle();
  const storedChoices={};for(let i=0;i<state.w.sessionStorage.length;i++){const key=state.w.sessionStorage.key(i);storedChoices[key]=state.w.sessionStorage.getItem(key);}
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
  selectConditions(w,'all');await settle();
  assert(cardNames(w).some(n=>n.includes('employment')));assert(cardNames(w).some(n=>n.includes('dental')));
  assert.doesNotMatch(panel.textContent,/Full-time employment|Fractured dental filling/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('previously saved custom views retain condition selections after entries are combined',async()=>{
  const key='htt-views:'+encodeURIComponent('https://example.org/fhir|'+patient.id);
  const storedChoices={[key]:JSON.stringify({dol:[{id:'legacy-view',name:'Saved diabetes view',sel:['cond:condition-diabetes'],from:2020*12,to:2026*12+11}]})};
  const {dom,w,errors}=await open({storedChoices});
  button(w,'Build my own timeline').click();await settle();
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
  selectConditions(w,'all');await settle();
  assert.match(cardNames(w).join(' '),/Acute ST segment elevation myocardial infarction/);
  assert.match(cardNames(w).join(' '),/Body mass index/);assert.match(cardNames(w).join(' '),/Sepsis/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('test picker lists all results and preserves selections when switching categories',async()=>{
  const many=Array.from({length:35},(_,i)=>({...input.Observation[0],id:'test-'+i,code:{text:'Test '+String(i).padStart(2,'0'),coding:[{system:'http://example.org/tests',code:'test-code-'+i}]},category:[{coding:[{system:'http://terminology.hl7.org/CodeSystem/observation-category',code:i%2?'laboratory':'vital-signs'}]}]}));
  const {dom,w,errors}=await open({data:{...input,Observation:many}});
  const card=w.document.querySelector('[id^="card-"]');[...card.querySelectorAll('button')].find(b=>b.textContent.includes('Choose what to show')).click();await settle();
  let picker=card.querySelector('.test-picker');assert(picker);assert.equal(picker.querySelectorAll('.test-picker-results input[type="checkbox"]').length,35);
  assert.equal([...picker.querySelectorAll('button')].some(b=>b.textContent.includes('Show 10 more')),false);
  assert.match(picker.querySelector('.test-picker-summary').textContent,/35 available items/);
  const search=picker.querySelector('input[type="search"]');search.value='Test 34';search.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  assert.equal(picker.querySelectorAll('.test-picker-results input[type="checkbox"]').length,1);
  let box=picker.querySelector('.test-picker-results input[type="checkbox"]');box.checked=true;box.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.match(card.textContent,/Test 34/);assert.match(picker.querySelector('.test-picker-selected').textContent,/Test 34/);
  search.value='';search.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  const type=picker.querySelector('select');type.value='laboratory';type.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.match(picker.querySelector('.test-picker-selected').textContent,/0 lab results selected/);
  assert.equal(picker.querySelectorAll('.test-picker-results input[type="checkbox"]').length,17);
  type.value='vital-signs';type.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.match(picker.querySelector('.test-picker-selected').textContent,/Test 34/);
  box=picker.querySelector('.test-picker-selected input');box.checked=false;box.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.equal(picker.querySelector('.test-picker-selected input'),null);
  [...picker.querySelectorAll('button')].find(b=>b.textContent==='Done').click();await settle();assert.equal(card.querySelector('.test-picker'),null);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('existing medicine suggestions are labeled on each table and can be removed without deleting the medicine',async()=>{
  const drug='metformin 500 MG Oral Tablet';
  const medicine={...input.MedicationRequest[0],reasonReference:[],medicationCodeableConcept:{text:drug,coding:[{system:'http://www.nlm.nih.gov/research/umls/rxnorm',code:'test-metformin',display:drug}]}};
  const {dom,w,errors}=await open({data:{...input,MedicationRequest:[medicine]}});
  const card=w.document.querySelector('[id^="card-"]');assert.match(card.textContent,/Metformin/);
  assert.match(card.querySelector('.bar').getAttribute('aria-label'),/Suggested connection/);
  const remove=[...card.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Remove Metformin from this view');assert(remove);remove.click();await settle();
  assert.equal(card.querySelector('.bar'),null);assert([...w.document.querySelectorAll('#sidecard .medication-card-button')].some(b=>b.title==='metformin 500 mg tablet'));
  [...card.querySelectorAll('button')].find(b=>b.textContent==='Restore hidden medications').click();await settle();assert.match(card.querySelector('.bar').getAttribute('aria-label'),/Suggested connection/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('matching five-year and all-time dates highlight only the chosen preset',async()=>{
  // End in December so both ranges start in January, regardless of the current month.
  const year=new Date().getFullYear()+1;
  const data={Condition:[{...input.Condition[0],recordedDate:(year-4)+'-01-01'}],
    Observation:[{...input.Observation[0],effectiveDateTime:year+'-12-01'}]};
  const {dom,w,errors}=await open({data});
  try {
    const presets=['Last year','Last 5 years','Last 10 years','All time'];
    const selected=()=>presets.filter(label=>button(w,label).getAttribute('aria-pressed')==='true');
    assert.deepEqual(selected(),['Last 5 years']);
    for(const label of ['All time','Last 5 years']){
      button(w,label).click(); await settle();
      assert.deepEqual(selected(),[label]);
    }
    assert.deepEqual(errors,[]);
  } finally { dom.window.close(); }
});
test('connected app opens on the Last 5 years preset while older records stay available',async()=>{
  const {dom,w,errors}=await open();
  const pressedFive=[...w.document.querySelectorAll('button')].find(b=>/Last 5 years|Last 5 yrs/.test(b.textContent)&&b.getAttribute('aria-pressed')==='true');
  assert(pressedFive,'Last 5 years is selected immediately');
  [...w.document.querySelectorAll('button')].find(b=>b.textContent.includes('Custom dates')).click();await settle();
  const dateButtons=()=>[...w.document.querySelectorAll('.htt-date-trigger')].map(el=>el.getAttribute('aria-label'));
  const from=w.HTT_RECORD.maxMonth-59;
  const expected=Math.floor(from/12)+'-'+String(from%12+1).padStart(2,'0')+'-01';
  assert(dateButtons().includes('From: '+expected.slice(5,7)+'/01/'+expected.slice(0,4)));
  const all=[...w.document.querySelectorAll('button')].find(b=>b.textContent.trim()==='All time');assert(all);all.click();await settle();
  assert.match(w.document.body.textContent,new RegExp('Jan 1, '+Math.floor(w.HTT_RECORD.minMonth/12)));
  assert.deepEqual(errors,[]);dom.window.close();
});
test('shared diagnosis section excludes findings and context even when shown on the timeline',async()=>{
  const c=(id,code,text,clinical='active',verification='confirmed')=>({...input.Condition[0],id,code:{text,coding:[{system:'http://snomed.info/sct',code}]},clinicalStatus:{coding:[{code:clinical}]},verificationStatus:{coding:[{code:verification}]}});
  const data={...input,Condition:[...input.Condition,c('employment','160903007','Full-time employment (finding)'),c('bmi','162864005','Body mass index 30+ - obesity (finding)'),c('procedure','103697008','Patient referral for dental care (procedure)'),c('mi','22298006','Myocardial infarction (disorder)','resolved'),c('past-asthma','195967001','Asthma (disorder)','resolved'),c('possible','59621000','Possible hypertension','active','provisional')]};
  const {dom,w,errors}=await open({data});
  selectConditions(w,'all');await settle();
  assert.match(cardNames(w).join(' '),/employment/);
  button(w,'Share my health information').click();await settle();
  const dialog=w.document.querySelector('[role="dialog"]'),diagnoses=dialog.querySelector('[data-share-kind="conds"]');assert(diagnoses);
  assert.match(diagnoses.textContent,/Type 2 diabetes/);assert.match(diagnoses.textContent,/Asthma/);assert.match(diagnoses.textContent,/Past diagnosis/);
  assert.doesNotMatch(diagnoses.textContent,/employment|Body mass|referral|Possible hypertension|Myocardial infarction/);
  assert.match(dialog.querySelector('[data-share-kind="meds"]').textContent,/Example medicine A/);
  const toggle=[...dialog.querySelectorAll('button')].find(b=>b.getAttribute('role')==='checkbox'&&b.textContent.includes('Health conditions'));toggle.click();await settle();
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
  const history=[...w.document.querySelectorAll('#sidecard button')].find(b=>b.textContent.includes('Past medications'));
  assert(history);history.click();await settle();
  assert.match(w.document.getElementById('sidecard').textContent,/Bivalirudin/);assert.match(w.document.getElementById('sidecard').textContent,/Acute or procedure medication/);
  // Excluding hospital orders from current use must not change their source status.
  assert.match(w.document.getElementById('sidecard').textContent,/Order status: Active/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('preview and QR document match sidebar order details without sharing past orders',async()=>{
  const rx=input.MedicationRequest[0];
  const orders=[
    {...rx,id:'rx1',status:'active',authoredOn:'2026-04-09T23:45:00-07:00'},
    {...rx,id:'rx2',status:'active',authoredOn:undefined,medicationCodeableConcept:{text:'Undated medicine'}},
    {...rx,id:'rx3',status:'completed',authoredOn:'2024-05-10',medicationCodeableConcept:{text:'Past medicine'}}
  ];
  const {dom,w,errors}=await open({data:{...input,MedicationRequest:orders}});
  const sidebar=[...w.document.querySelectorAll('#sidecard .medication-order-summary')].map(el=>el.textContent);
  assert.deepEqual(sidebar,[]);
  w.HTT_RECORD.shareIdentity={synthetic:true,name:'Test patient'};
  let documentText;
  // Build the real document locally without uploading a health link.
  w.HTT_HEALTH_LINK.create=async(identity,sections)=>{
    const bundle=w.HTT_HEALTH_LINK.bundle(identity,sections);
    documentText=bundle.entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
    return 'https://example.org/test-link';
  };
  button(w,'Share my health information').click();await settle();
  const preview=w.document.querySelector('[data-share-kind="meds"]').textContent;
  const note=w.HTT_HEALTH_LINK.medicationNote;
  for(const selector of ['#sidecard','[data-share-kind="meds"]']){
    const notes=w.document.querySelectorAll(selector+' details.medication-note');
    assert.equal(notes.length,1);
    assert.equal(notes[0].open,false);
    notes[0].querySelector('summary').click();
    assert(notes[0].open);
    assert.equal(notes[0].querySelector('p').textContent,note);
  }
  assert.equal(w.document.querySelectorAll('.shared-section .medication-note').length,1);
  button(w,'Create my link').click();await settle();
  assert.doesNotMatch(documentText,/Medication information is based on|An active prescription does not necessarily/);
  assert.match(documentText,/<td><span [^>]*>Fill data unavailable<\/span><\/td>/);
  assert.doesNotMatch(documentText,/Past medicine/);
  assert.match(preview,/Order status — Active · Written Apr 9, 2026/);
  assert.match(preview,/Order status — Active · Date not recorded/);
  assert.doesNotMatch(preview,/Past medicine/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('sidebar displays the active order date separately from review and past orders',async()=>{
  const rx=input.MedicationRequest[0];
  const orders=[
    {...rx,id:'active',status:'active',authoredOn:'2026-04-09T23:45:00-07:00'},
    {...rx,id:'old',status:'stopped',authoredOn:'2026-05-11'},
    {...rx,id:'past',status:'completed',authoredOn:undefined,medicationCodeableConcept:{text:'Past medicine'}}
  ];
  const {dom,w,errors}=await open({data:{...input,MedicationRequest:orders}});
  const d=w.document;
  await groupClick(d.querySelector('.medication-card-button'));
  assert.match(d.querySelector('.med-confirm-prompt').textContent,/ActiveWritten: Apr 9, 2026/);
  await groupClick(d.querySelector('.rx-close'));
  await groupClick([...d.querySelectorAll('#sidecard button')].find(b=>b.textContent.includes('Past medications')));
  await groupClick(d.querySelector('[data-medication-name="Past medicine"]'));
  assert.match(d.querySelector('.med-confirm-prompt').textContent,/FinishedDate not recorded/);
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
  assert.equal(aspirin.querySelector('.medication-product').textContent,'81 mg tablet');
  assert.equal(aspirin.querySelector('.medication-card-button').title,'aspirin 81 mg tablet');
  assert.equal(aspirin.querySelector('.medication-dose').textContent,'One tablet daily');
  button(w,'Share my health information').click();await settle();
  const text=w.document.querySelector('[data-share-kind="meds"]').textContent;
  for(let i=1;i<current.length;i++) assert(text.indexOf(current[i-1])<text.indexOf(current[i]));
  button(w,'Close ✕').click();await settle();
  [...w.document.querySelectorAll('#sidecard button')].find(b=>b.textContent.includes('Past medications')).click();await settle();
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
  [...form.querySelectorAll('button')].find(b=>b.textContent==='Save & complete review').click();await settle();
  assert.match(form.querySelector('[role="alert"]').textContent,/unit/);
  await edit('.dose-amount','2.50');await edit('.dose-unit','MG');await edit('.dose-frequency','QD');
  assert.equal(form.querySelector('output').textContent,'2.5 mg once a day');
  for(const selector of ['.dose-amount','.dose-unit','.dose-frequency']) {
    const field=form.querySelector(selector);assert(w.document.getElementById(field.getAttribute('list')),'Each field links to its autocomplete choices');
  }
  assert([...w.document.getElementById(form.querySelector('.dose-unit').getAttribute('list')).options].some(x=>x.value==='mg'));
  [...form.querySelectorAll('button')].find(b=>b.textContent==='Save & complete review').click();await settle();
  assert.equal(card().querySelector('.reported-dose').textContent,'You reported: 2.5 mg once a day');
  button(w,'Emergency wallet card').click();
  assert.equal(w.document.querySelector('.wc-med span').textContent,'2.5 mg once a day');
  assert.match(w.document.querySelector('.wc-paper').textContent,/Reported taking/);
  w.document.querySelector('.wallet-preview .wc-controls button').click();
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
  assert.equal(form.querySelector('.dose-amount').value,'');
  assert(select);assert.deepEqual([...select.options].slice(1).map(x=>x.value),['5 mg','10 mg']);
  select.value='5 mg';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.equal(form.querySelector('.dose-amount').value,'5');assert.equal(form.querySelector('.dose-unit').value,'mg');
  assert.equal(form.querySelector('.dose-frequency').value,'once a day');assert.equal(form.querySelector('output').textContent,'5 mg once a day');
  assert.deepEqual(errors,[]);dom.window.close();
});

test('Editing directions requires missing dose details and accepts half a tablet',async()=>{
  const name='Example half-tablet medicine 2.5 MG Oral Tablet';
  const request={...input.MedicationRequest[0],medicationCodeableConcept:{text:name},dosageInstruction:[{doseAndRate:[{doseQuantity:{value:1}}],timing:{repeat:{frequency:1,period:1,periodUnit:'d'}}}]};
  const data={...input,MedicationRequest:[request]},before=JSON.stringify(data);
  const {dom,w,errors}=await open({data});
  const card=()=>w.document.querySelector('#sidecard .medication-card');
  assert.match(card().querySelector('.medication-status').textContent,/! Needs your review/);
  card().querySelector('.medication-card-button').click();await settle();
  button(w,'Taking it differently? Tell us').click();await settle();
  const form=card().querySelector('[role="dialog"]');assert(form.querySelector('.dose-entry'));
  assert.equal(form.querySelector('.dose-amount').value,'1');
  assert.doesNotMatch(card().querySelector('.medication-status').textContent,/Confirmed/);
  assert.equal(form.querySelector('.dose-unit').value,'');
  button(w,'Save & complete review').click();await settle();assert.match(form.querySelector('[role="alert"]').textContent,/unit/);
  assert.doesNotMatch(card().querySelector('.medication-status').textContent,/Confirmed/);
  for(const [selector,value] of [['.dose-amount','1/2'],['.dose-unit','TAB']]) {
    const field=form.querySelector(selector);field.value=value;field.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  }
  assert.equal(form.querySelector('output').textContent,'0.5 tablet once a day');
  button(w,'Save & complete review').click();await settle();
  assert.equal(card().querySelector('[role="dialog"]'),null);assert.match(card().querySelector('.medication-status').textContent,/Confirmed/);
  assert.equal(card().querySelector('.reported-dose').textContent,'You reported: 0.5 tablet once a day');
  assert.equal(JSON.stringify(data),before);assert.deepEqual(errors,[]);dom.window.close();
});

test('Patient medication review puts original details before the question and closes without saving',async()=>{
 const drug={...input.MedicationRequest[0],medicationCodeableConcept:{text:'Aspirin 81 MG Oral Tablet'},dosageInstruction:[{text:'Take 1 tablet BID'}]};
 const {w,errors}=await open({data:{MedicationRequest:[drug]}});
 try{
  const d=w.document;
  await groupClick(d.querySelector('.medication-card-button'));
  const card=d.querySelector('.med-confirm-prompt');
  assert.deepEqual([...card.querySelector('.rx-box').children].map(e=>e.textContent),['AspirinFrom your records','81 mg tablet','Take 1 tablet BID · twice a day']);
  assert.match(card.textContent,/Written: Mar 1, 2022.*Are you still taking this\?/s);
  assert.doesNotMatch(card.textContent,/How to take it|Save to record your answer as|Do you take/);
  assert.equal(d.querySelector('.medication-card').textContent.split('Take 1 tablet BID').length,2);
  const close=card.querySelector('[aria-label="Close"]');
  assert.equal(close.textContent,'✕');
  await groupClick(close);
  assert(!d.querySelector('.med-confirm-prompt'));
  assert.deepEqual(errors,[]);
 }finally{w.close();}
});
test('Missing strength and directions leave a name and a plain explanation',async()=>{
 const {w}=await open({data:{MedicationRequest:[{...input.MedicationRequest[0],dosageInstruction:[]}]}});
 try{
  await groupClick(w.document.querySelector('.medication-card-button'));
  assert.deepEqual([...w.document.querySelector('.rx-box').children].map(e=>e.textContent),['Example medicine AFrom your records','Directions not listed in your records']);
 }finally{w.close();}
});
test('Clinician medication confirmation keeps verification and history actions',async()=>{
 const {w}=await open({clinician:true});
 try{
  await groupClick(w.document.querySelector('.medication-card-button'));
  const dialog=w.document.querySelector('.med-confirm-prompt');
  assert.match(dialog.textContent,/Med rec: is the patient taking/);
  assert.match(dialog.textContent,/Different dose or dates\? Update med history/);
  await groupClick(button(w,'✓ Verified, taking'));
  await saveMedAnswer(w);
  assert(!w.document.querySelector('.med-confirm-prompt'));
 }finally{w.close();}
});

test('closing a sidebar medication review restores the selected card and page position',async()=>{
  const {w,errors}=await open();
  try {
    const d=w.document;
    const card=d.querySelector('#sidecard .medication-card-button');
    const pane=card.closest('.sidescroll');
    Object.defineProperty(pane,'clientHeight',{value:500});
    pane.getBoundingClientRect=()=>({top:100});
    // jsdom has no layout. Mark the inline prompt and its trigger as visible.
    w.HTMLElement.prototype.getClientRects=function(){
      return this===card || this.matches('[data-med-review],.htt-sidebar-med-form') ? [this.getBoundingClientRect()] : [];
    };
    card.getBoundingClientRect=()=>({top:480-pane.scrollTop,height:150});
    w.scrollTo=({top})=>{w.scrollY=top;};
    pane.scrollTop=325;
    w.scrollY=120;
    for(const answer of ['✓ Yes','? Not sure','✕ No']){
      card.click(); await settle();
      // Simulate scrolling the form into view above the original card position.
      pane.scrollTop=470;
      w.scrollY=185;
      button(w,answer).click(); await settle();
      assert.equal(pane.scrollTop,470);
      await saveMedAnswer(w);
      assert.equal(pane.scrollTop,325);
      assert.equal(w.scrollY,120);
      assert.equal(d.activeElement,card);
    }
    // Switching to Add should leave the previous review's return position behind.
    card.click(); await settle();
    pane.scrollTop=0;
    w.scrollY=40;
    const add=d.querySelector('.htt-sidebar-add-med');
    add.focus();
    let revealed;
    w.HTMLElement.prototype.scrollIntoView=function(){revealed=this;};
    add.click(); await settle();
    assert.equal(revealed,d.querySelector('.htt-sidebar-med-form'));
    assert.equal(pane.scrollTop,0);
    assert.equal(w.scrollY,40);
    assert.notEqual(d.activeElement,card);
    assert.deepEqual(errors,[]);
  } finally { w.close(); }
});

async function saveMedAnswer(w){
  const save=w.document.querySelector('.med-confirm-actions button');
  assert.equal(save?.textContent,'Save');
  save.click();await settle();
}

test('single medication answers stay drafts until Save and Close discards changes',async()=>{
  const {w,errors}=await open();
  try{
    const d=w.document;
    const toggle=()=>d.querySelector('#sidecard .medication-card-button').click();
    const answers=()=>JSON.stringify(medicationAnswers(w));
    const initial=answers();
    for(const choice of ['✓ Yes','? Not sure','✕ No']){
      toggle();await settle();
      button(w,choice).click();await settle();
      assert.equal(answers(),initial);
      const dialog=d.querySelector('.med-confirm-prompt');
      assert.doesNotMatch(dialog.textContent,/Skip/);
      assert.equal(dialog.querySelector('.med-confirm-actions button').textContent,'Save');
      dialog.querySelector('[aria-label="Close"]').click();await settle();
      assert.equal(answers(),initial);
    }
    toggle();await settle();
    button(w,'✓ Yes').click();await settle();await saveMedAnswer(w);
    const saved=answers();
    assert.notEqual(saved,initial);
    toggle();await settle();
    button(w,'✕ No').click();await settle();
    d.querySelector('.med-confirm-prompt [aria-label="Close"]').click();await settle();
    assert.equal(answers(),saved);
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('Yes saves without an amount or frequency and Not sure and Not taking remain available',async()=>{
  const scenarios=[{timing:{repeat:{frequency:1,period:1,periodUnit:'d'}}},{doseAndRate:[{doseQuantity:{value:1,unit:'tablet'}}]},{}];
  for(const dosage of scenarios) {
    const request={...input.MedicationRequest[0],dosageInstruction:[dosage]};
    const {dom,w,errors}=await open({data:{...input,MedicationRequest:[request]}});
    const card=()=>w.document.querySelector('#sidecard .medication-card');
    card().querySelector('.medication-card-button').click();await settle();button(w,'✓ Yes').click();await settle();await saveMedAnswer(w);
    assert.equal(card().querySelector('[role="dialog"]'),null);
    assert.match(card().querySelector('.medication-status').textContent,/Confirmed/);
    card().querySelector('.medication-card-button').click();await settle();
    button(w,'? Not sure').click();await settle();await saveMedAnswer(w);assert.match(card().querySelector('.medication-status').textContent,/Not sure/);
    card().querySelector('.medication-card-button').click();await settle();button(w,'✕ No').click();await settle();await saveMedAnswer(w);
    assert.match(card().querySelector('.medication-status').textContent,/not taking/);
    assert.equal(card().querySelector('.dose-entry'),null);assert.deepEqual(errors,[]);dom.window.close();
  }
});

test('a complete recorded dose can be confirmed directly while an incomplete seeded confirmation stays pending',async()=>{
  let {dom,w,errors}=await open();
  w.document.querySelector('#sidecard .medication-card-button').click();await settle();button(w,'✓ Yes').click();await settle();await saveMedAnswer(w);
  assert.match(w.document.querySelector('#sidecard .medication-status').textContent,/Confirmed/);
  assert.equal(w.document.querySelector('#sidecard .dose-entry'),null);assert.deepEqual(errors,[]);dom.window.close();
  ({dom,w,errors}=await open({fixtureOnly:true}));
  const card=[...w.document.querySelectorAll('#sidecard .medication-card')].find(c=>c.querySelector('.medication-name').textContent==='Entresto');
  assert(card);assert.match(card.querySelector('.medication-status').textContent,/! Needs your review/);
  assert.doesNotMatch(card.querySelector('.medication-status').textContent,/Confirmed/);
  assert.deepEqual(errors,[]);dom.window.close();
});

test('switching to Not taking in the dose editor does not demand a dose',async()=>{
  const request={...input.MedicationRequest[0],dosageInstruction:[{doseAndRate:[{doseQuantity:{value:1}}]}]};
  const {dom,w,errors}=await open({data:{...input,MedicationRequest:[request]}});
  w.document.querySelector('#sidecard .medication-card-button').click();await settle();button(w,'Taking it differently? Tell us').click();await settle();
  w.document.querySelector('[role="dialog"] input[value="stopped"]').click();await settle();button(w,'Save & complete review').click();await settle();
  const history=[...w.document.querySelectorAll('#sidecard button')].find(b=>b.textContent.includes('Past medications'));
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
  [...card.querySelectorAll('button')].find(b=>b.textContent.includes('Choose what to show')).click();await settle();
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
  assert.match(picker.textContent,/No more available items in this category/);
  assert.equal(picker.querySelector('[role="group"][aria-label="Procedures & studies"]'),null);
  assert([...type.options].some(o=>o.value==='procedures'));
  assert.deepEqual(errors,[]);dom.window.close();
});
test('allergy history, verification, reaction severity and QR selection stay consistent',async()=>{
  function allergy(name,state,verification,kind='allergy',severity='moderate',reaction='Hives'){
    const coding=code=>({coding:[{code}]});
    return {...input.AllergyIntolerance[0],id:name,code:{text:name},type:kind,
      clinicalStatus:state?coding(state):undefined,verificationStatus:verification?coding(verification):undefined,
      reaction:[{manifestation:[{text:reaction}],severity}]};
  }
  const records=[allergy('Penicillin','active','confirmed'),allergy('Lactose','active','unconfirmed','intolerance','mild','Bloating'),
    allergy('Latex',null,null,'allergy',null,'Rash'),allergy('Egg','resolved','confirmed','allergy','mild','Rash'),
    allergy('Kiwi','inactive','confirmed'),allergy('RefutedTest','active','refuted'),allergy('ErrorTest','active','entered-in-error')];
  records[5].verificationStatus.coding.unshift({code:'local'});
  const {w,dom,errors}=await open({data:{...input,AllergyIntolerance:records}});
  w.HTT_RECORD.shareIdentity={synthetic:true,name:'Demo patient'};
  const d=w.document,panel=d.querySelector('#sidecard'),select=panel.querySelector('select');
  select.value='allergies';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  assert.doesNotMatch(panel.textContent,/RefutedTest|ErrorTest/);
  assert.match(panel.textContent,/History · Not shared/);
  assert.match(panel.textContent,/Resolved/);assert.match(panel.textContent,/Inactive/);
  const sidebar=panel.innerHTML;
  let qr;
  w.HTT_HEALTH_LINK.create=async(identity,sections)=>{
    qr=w.HTT_HEALTH_LINK.bundle(identity,sections).entry[0].resource.section.find(s=>s.title==='Allergies and Intolerances').text.div;
    return 'https://example.org/test';
  };
  button(w,'Share my health information').click();await settle();
  assert.equal(d.querySelector('[data-share-kind="allergies"]'),null);
  d.querySelectorAll('[role="checkbox"]').forEach(b=>{if(b.textContent.includes('Allergies'))b.click()});await settle();
  const preview=d.querySelector('[data-share-kind="allergies"]');
  button(w,'Create my link').click();await settle();
  assert.match(qr,/Penicillin.*Hives.*Moderate.*Clinical: .*Active.*Verification: .*Confirmed/);
  assert.match(qr,/Intolerances.*Lactose.*Unconfirmed/);
  assert.match(qr,/Latex.*Clinical: .*—.*Verification: .*—/);
  assert.doesNotMatch(qr,/RefutedTest|ErrorTest/);
  for (const text of [panel.textContent,preview.textContent]) {
    assert.match(text,/Penicillin.*Confirmed in record.*Hives \(moderate\)/);
    assert.match(text,/Lactose.*Intolerance.*Unconfirmed/);
    assert.match(text,/Latex.*Status not recorded.*Verification not recorded/);
    assert.doesNotMatch(text,/RefutedTest|ErrorTest/);
  }
  for(const text of [preview.textContent,qr])assert.doesNotMatch(text,/Egg|Kiwi/);
  assert.deepEqual(errors,[]);
  dom.window.close();
});
test('order review distinguishes different strengths, competing directions and potential duplicates in the app, share preview and QR document',async()=>{
  const order=(id,text,directions,date,status='active')=>({...input.MedicationRequest[0],id,status,authoredOn:date,medicationCodeableConcept:{text},dosageInstruction:[{text:directions}]});
  const cases=[
    [order('m1','Metformin 500 MG Oral Tablet','Take 1 tablet daily','2026-02-08'),order('m2','Metformin 1000 MG Oral Tablet','Take 1 tablet daily','2026-04-19')],
    [order('a1','Example A 10 MG Tablet','Take 1 tablet daily','2026-01-21'),order('a2','Example A 10 MG Tablet','Take 2 tablets daily','2026-05-02')],
    [order('b1','Example B 20 MG Tablet','Take 1 tablet daily','2026-04-08'),order('b2','Example B 20 MG Tablet','Take 1 tablet daily','2026-04-14')],
    [order('c1','Example C 5 MG Tablet','Take 1 tablet daily','2026-04-08'),order('c2','Example C 5 MG Tablet','Old directions','2025-03-01','stopped')]
  ];
  for(const [i,orders] of cases.entries()){
    const {w,dom,errors}=await open({data:{...input,MedicationRequest:orders.concat(orders[0])}});
    const d=w.document;
    w.HTT_RECORD.shareIdentity={synthetic:true,name:'Fictional patient'};
    const sidebar=d.querySelector('#sidecard').textContent;
    let qr;
    w.HTT_HEALTH_LINK.create=async(identity,sections)=>{
      qr=w.HTT_HEALTH_LINK.bundle(identity,sections).entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
      return 'https://example.org/test';
    };
    button(w,'Share my health information').click();await settle();
    const preview=d.querySelector('[data-share-kind="meds"]');
    button(w,'Create my link').click();await settle();
    if(i===0)assert.equal(qr.split('Confirm the total dose').length,3);
    if(i===1){
      assert.match(qr,/Take 2 tablets daily.*2 active orders with different directions/s);
      assert.doesNotMatch(qr,/Take 1 tablet daily|05\/02\/2026/);
    }
    if(i===2)assert.match(qr,/Fill data unavailable.*Fill data unavailable.*Confirm with patient/s);
    if(i===3)assert.doesNotMatch(qr,/Old directions/);
    if(i===0){
      assert.match(preview.textContent,/Feb 8, 2026/);
      assert.match(preview.textContent,/Apr 19, 2026/);
    }
    if(i===2)assert.match(preview.textContent,/2 active orders/);
    for(const text of [sidebar,preview.textContent]){
      if(i===0){assert.match(text,/Multiple strengths/);}
      if(i===1){assert.match(text,/Different directions/);assert.match(text,/Jan 21, 2026 — Take 1 tablet daily/);assert.match(text,/May 2, 2026 — Take 2 tablets daily/);}
      if(i===2){assert.match(text,/Possible duplicate/);}
      if(i===3)assert.doesNotMatch(text,/Multiple strengths|Different directions|Possible duplicate|Old directions/);
    }
    assert.deepEqual(errors,[]);dom.window.close();
  }
});
test('competing schedules do not preselect an amount or frequency',async()=>{
  const orders=['1 tablet once a day','2 tablets twice a day'].map((text,i)=>({...input.MedicationRequest[0],id:'schedule-'+i,dosageInstruction:[{text}]}));
  const {dom,w,errors}=await open({data:{...input,MedicationRequest:orders}});
  w.document.querySelector('#sidecard .medication-card-button').click();await settle();
  button(w,'Taking it differently? Tell us').click();await settle();
  const form=w.document.querySelector('#sidecard [role="dialog"]');
  assert.equal(form.querySelector('.dose-amount').value,'');
  assert.equal(form.querySelector('.dose-frequency').value,'');
  assert.deepEqual(errors,[]);dom.window.close();
});
test('sidebar, opt-in sharing and QR document distinguish absent, unavailable, partial and explicit allergy data',async()=>{
  const known=(code,verified='confirmed')=>({...input.AllergyIntolerance[0],reaction:[],
    code:{coding:[{system:'http://snomed.info/sct',code}]},
    verificationStatus:{coding:[{code:verified}]},clinicalStatus:{coding:[{code:'active'}]}});
  const cases=[
    ['allergies','Allergies',{},[],'No records returned'],
    ['allergies','Allergies',{},['AllergyIntolerance'],'Records unavailable'],
    ['allergies','Allergies',{AllergyIntolerance:[known('716186003')]},[],'No known allergies'],
    ['meds','Medications',{MedicationRequest:[input.MedicationRequest[0]]},['MedicationDispense'],'Some records unavailable'],
    ['allergies','Allergies',{AllergyIntolerance:[known('716186003'),{...input.AllergyIntolerance[0],id:'different',code:{text:'Latex'}}]},[],'Check allergy records'],
    ['allergies','Allergies',{AllergyIntolerance:[known('409137002')]},[],'No known drug allergies'],
    ['allergies','Allergies',{AllergyIntolerance:[known('716186003','unconfirmed')]},[],'Allergy statement needs review'],
    ['allergies','Allergies',{AllergyIntolerance:[known('429625007')]},[],'No known food allergies'],
    ['allergies','Allergies',{AllergyIntolerance:[known('428607008')]},[],'No known environmental allergies'],
    ['allergies','Allergies',{AllergyIntolerance:[known('716186003','refuted')]},[],'No matching entries'],
    ['tests','Lab results',{},['Observation','DiagnosticReport'],'Records unavailable'],
    ['visits','Hospital stays and visits',{},[],'No records returned'],
    ['procs','Procedures',{},[],'No records returned'],
    ['conds','Chronic diagnoses',{},[],'No records returned'],
    ['vax','Vaccinations',{},[],'No records returned']
  ];
  for(const [key,label,data,fail,title] of cases){
    const {dom,w,errors}=await open({data,fail});
    const d=w.document;
    w.HTT_RECORD.shareIdentity={synthetic:true,name:'Demo patient'};
    const select=d.querySelector('#sidecard select');
    select.value=key;select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
    const note=d.querySelector('#sidecard .availability-note');
    assert.equal(note?.querySelector('strong')?.textContent,title,key);
    assert(!d.querySelector('#sidecard').textContent.includes('No information available'));
    let qr;
    w.HTT_HEALTH_LINK.create=async(identity,sections)=>{
      qr=w.HTT_HEALTH_LINK.bundle(identity,sections).entry[0].resource.section.find(s=>s.title.startsWith(({meds:'Medication Summary',conds:'Problems',vax:'Immunizations'})[key]||label)).text.div;
      return 'https://example.org/test';
    };
    button(w,'Share my health information').click();await settle();
    const row=d.querySelector('[data-pick="'+key+'"]');
    const toggle=()=>row.querySelector('.share-notice')||row.querySelector('.flow-toggle');
    if(row.querySelector('.share-notice'))assert(row.querySelector('.flow-toggle').disabled);
    const section=()=>d.querySelector('[data-share-kind="'+key+'"]');
    if(key!=='meds')assert(!section());
    if(!section()){toggle().click();await settle();}
    const preview=section();
    if(title!=='No matching entries')assert.equal(preview.querySelector('.availability-note').textContent,note.textContent);
    else assert.match(preview.textContent,/No matching entries to share/);
    toggle().click();await settle();assert(!section());toggle().click();await settle();
    button(w,'Create my link').click();await settle();
    if(title==='Records unavailable')assert.match(qr,/Not available. These records could not be retrieved./);
    else if(title==='Some records unavailable'){
      assert(qr.includes('<b>SMART FHIR sandbox:</b> Pharmacy fills couldn&apos;t be retrieved, so some may be missing. This doesn&apos;t mean there are none.'));
    }else{
      assert(qr.includes(title));assert(qr.includes(note.querySelector('span').textContent));
    }
    if(title==='No records returned'||title==='Records unavailable') assert(!qr.includes('No known'));
    if(title==='Check allergy records')assert(qr.includes('Latex'));
    if(key==='meds')assert(qr.includes('Example medicine A'));
    if(title==='No known drug allergies')assert(!qr.includes('No known allergies'));
    assert.deepEqual(errors,[]);dom.window.close();
  }
});
test('preview, generated QR and shared document distinguish retrieval and creation dates',async()=>{
  const {w,dom,errors}=await open();
  const d=w.document;
  w.HTT_RECORD.shareIdentity={synthetic:true,name:'Sample Patient'};
  w.HTT_RECORD.retrievedAt='2026-12-17T22:20:00Z';
  const clock=Date.parse('2026-12-17T22:23:00Z');
  w.Date=class extends w.Date { constructor(...args){super(...(args.length?args:[clock]));} static now(){return clock;} };
  let bundle;
  w.HTT_HEALTH_LINK.create=async(identity,sections,progress,generatedAt,retrievedAt)=>{
    bundle=w.HTT_HEALTH_LINK.bundle(identity,sections,generatedAt,retrievedAt);
    return 'https://example.org/test';
  };
  button(w,'Share my health information').click();await settle();
  const preview=d.querySelector('.htt-share-preview .summary-freshness');
  assert.equal(preview.querySelector('strong').textContent,'Preview · Dec 17, 2026 at 10:23 PM UTC');
  const expected=[
    "A snapshot of what the patient chose to share. It won't update, and some information may be missing.",
    "Shown as each clinic sent it, not independently checked. Missing doesn't mean it didn't happen.",
    'Records retrieved Dec 17, 2026 at 10:20 PM UTC.'
  ];
  const bullets=el=>Array.from(el.querySelectorAll('ul li'),li=>li.textContent);
  assert.deepEqual(bullets(preview),expected);
  assert.doesNotMatch(preview.textContent,/Shared by|expir|stop sharing/i);
  button(w,'Create my link').click();await settle();
  const ready=d.querySelector('.htt-share-ready .summary-freshness');
  const composition=bundle.entry[0].resource;
  const narrative=composition.section[0].text.div;
  assert.equal(bundle.timestamp,new w.Date(clock).toISOString());
  assert.equal(composition.date,bundle.timestamp);
  const xml=new w.DOMParser().parseFromString(narrative,'application/xhtml+xml');
  for(const el of [ready,xml.documentElement]){
    assert.equal(el.firstElementChild.textContent,'Shared by the patient on Dec 17, 2026 at 10:23 PM UTC');
    assert.deepEqual(bullets(el),expected);
    assert.doesNotMatch(el.textContent,/Link expires|This is a selection|See each source|Records are shown as each clinic/);
  }
  assert.equal(composition.section.filter(s=>s.title==='About this summary').length,1);
  assert.deepEqual(errors,[]);
  dom.window.close();
});
for(const oncology of [true,false]){
 const fixture=oncology?'oncology-crc':'eleanor';
 test('Clinic doses group completed administrations by medicine in '+fixture,async()=>{
   const data={};
   for(const {resource:r} of require('../assets/cases/'+fixture+'.json').entry)(data[r.resourceType]??=[]).push(r);
   const {w,errors}=await open({data,patientRecord:data.Patient[0],serverUrl:'https://r4.smarthealthit.org'});
   try{
     let doc;
     w.HTT_HEALTH_LINK.create=async(id,sections)=>{
       if(oncology)sections.find(s=>s.kind==='medEvents').otherMissing={
         clinic:'Second clinic',missing:[{type:'MedicationAdministration',notShared:false}]
       };
       doc=w.HTT_HEALTH_LINK.bundle(id,sections);
       return 'https://example.org/test';
     };
     const expected=oncology?[
       ['Bevacizumab injection','Nov 24, 2026','395 mg by IV over 30 minutes','Jul 8, 2024'],
       ['Fluorouracil injection','Aug 4, 2025','780 mg IV push, then 4,680 mg by pump over 46 hours','Jul 8, 2024'],
       ['Irinotecan injection','Aug 4, 2025','290 mg by IV over 90 minutes','Jul 8, 2024'],
       ['Leucovorin injection','Aug 4, 2025','780 mg by IV','Jul 8, 2024'],
       ['Oxaliplatin injection','Mar 14, 2022','250 mg by IV over 2 hours','Jan 10, 2022']
     ]:[['Furosemide injection','May 1, 2024','40 mg through an IV','May 1, 2024']];
     button(w,'Share my health information').click();await settle();
     const picker=()=>w.document.querySelector('[data-pick="medEvents"]');
     picker().querySelector('summary').click();await settle();
     const labels=[...picker().querySelectorAll('label')];
     assert.equal(labels.length,expected.length);
     labels.forEach((label,i)=>assert(label.textContent.includes(expected[i][0])));
     picker().querySelector('button[role="checkbox"]').click();await settle();
     button(w,'Create my link').click();await settle();
     const section=doc.entry[0].resource.section.find(s=>s.title==='Infusions and injections given');
     const xml=new w.DOMParser().parseFromString(section.text.div,'application/xhtml+xml');
     assert.deepEqual([...xml.querySelectorAll('th')].map(c=>c.textContent),
       ['Medication','Last dose given','Dose given','First dose given','Origin']);
     assert.deepEqual([...xml.querySelectorAll('tbody tr')].map(tr=>[...tr.children].map(c=>c.textContent)),
       expected.map(row=>[...row,'SMART FHIR sandbox']));
     assert.doesNotMatch(section.text.div,/Retrieved|Listed in alphabetical order|Each row shows/);
     assert.deepEqual([...xml.documentElement.children].map(el=>el.localName),oncology?['ul','p','table','p']:['p','table']);
     assert.equal(section.code.coding[0].display,section.title);
     const description=xml.querySelector('table').previousElementSibling.querySelector('span');
     assert.equal(description.getAttribute('style'),'font-size:smaller;color:#555');
     assert.equal(description.textContent,'Given in an office, infusion center, or hospital. These are not prescriptions.');
     if(oncology)assert.match(xml.querySelector('ul > li').textContent,/Second clinic: Doses given in the clinic couldn't be retrieved/);
     assert.doesNotMatch(section.text.div,/From SMART|\d{4}-\d\d-\d\dT/);
     assert.equal(section.text.div.includes('Earlier doses are not shown'),oncology);
     assert.equal(section.entry.length,oncology?153:1);
     assert.equal(doc.entry.filter(e=>e.resource.resourceType==='MedicationAdministration').length,section.entry.length);
     assert.deepEqual(errors,[]);
   }finally{w.close();}
 });
}

for(const includeDoses of [true,false]){
 test(includeDoses?'Sharing lists clinic doses by medicine and newest first without pharmacy fills':
   'Fills without administrations still supply the timeline but have no sharing option',async()=>{
   const data={};
   for(const {resource:r} of require('../assets/cases/eleanor.json').entry)(data[r.resourceType]??=[]).push(r);
   const [dose]=data.MedicationAdministration;
   const later={...dose,id:'later',effectiveDateTime:'2024-05-01T15:00:00-06:00',dosage:{dose:{value:20,unit:'mg'},route:{text:'IV'}}};
   const other={...dose,id:'other',medicationCodeableConcept:{text:'Aspirin'},effectivePeriod:{start:'2024-04-01'}};
   delete other.effectiveDateTime;
   data.MedicationAdministration=includeDoses?[dose,later,other,
     {...dose,id:'missed',status:'not-done',effectiveDateTime:'2025-01-01'},
     {...dose,id:'wrong',status:'entered-in-error',effectiveDateTime:'2023-01-01'}]:[];
   const {w,errors}=await open({data,patientRecord:data.Patient[0],serverUrl:'https://r4.smarthealthit.org'});
   try{
     const d=w.document;
     const supply=d.querySelector('.tlrow .bar[aria-label^="Carvedilol 12.5"]');
     assert(d.querySelector('.tlrow .bar[aria-label^="Lisinopril"]'),'stopped medicine remains on timeline');
     assert(supply);
     supply.click();await settle();
     assert.match(d.querySelector('#sidecard').textContent,/Where this came from.*Pharmacy fill record/s);
     let doc;
     w.HTT_HEALTH_LINK.create=async(id,sections)=>{
       doc=w.HTT_HEALTH_LINK.bundle(id,sections);
       return 'https://example.org/test';
     };
     button(w,'Share my health information').click();await settle();
     const title='Infusions and injections given';
     const picker=d.querySelector('[data-pick="medEvents"]');
     assert.equal(!!picker,includeDoses);
     assert.doesNotMatch(d.body.textContent,/Dispensing and administration|Dispensed ·/);
     if(includeDoses){
       assert(picker.closest(".share-topic").querySelector(".topic-check").textContent.includes(title));
       picker.querySelector('button[role="checkbox"]').click();await settle();
       const preview=d.querySelector('[data-share-kind="medEvents"]').textContent;
       assert.match(preview,/Aspirin.*Apr 1, 2024.*Furosemide.*May 1, 2024.*20 mg · IV.*May 1, 2024/s);
       assert.doesNotMatch(preview,/Dispensed ·/);
     }else assert(!d.body.textContent.includes(title));
     button(w,'Create my link').click();await settle();
     const section=doc.entry[0].resource.section.find(s=>s.title===title);
     assert.equal(!!section,includeDoses);
     const meds=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary');
     const xml=new w.DOMParser().parseFromString(meds.text.div,'application/xhtml+xml');
     const description=xml.querySelector('p span');
     assert.equal(description.getAttribute('style'),'font-size:smaller;color:#555');
     assert.equal(description.textContent,'Prescriptions and what the patient reports taking.'+
       (includeDoses?' Infusions and injections given are listed in their own section.':''));
     assert.doesNotMatch(JSON.stringify(doc),/Dispensing and administration|Dispensed ·|MedicationDispense/);
     if(section){
       assert.match(section.text.div,/Aspirin.*Apr 1, 2024.*Furosemide.*May 1, 2024.*20 mg · IV.*May 1, 2024/s);
       assert.doesNotMatch(section.text.div,/2025|2023|T15:00|T10:00/);
       assert.equal(section.entry.length,3);
       for(const ref of section.entry)assert.equal(doc.entry.find(e=>e.fullUrl===ref.reference).resource.resourceType,'MedicationAdministration');
     }
     assert.deepEqual(errors,[]);
   }finally{w.close();}
 });
}

test('IPS combines selected lab sources into one table without trimming Observation entries',async()=>{
 const data={};
 const [patientEntry,...entries]=require('../assets/cases/eleanor.json').entry;
 for(const {resource:r} of entries)(data[r.resourceType]??=[]).push(r);
 const sample=structuredClone(require('../assets/cases/riverbend.json'));
 const original=sample.entry.find(e=>e.resource.resourceType==='Observation').resource;
 const reading={...original,performer:[],code:{text:'Test <A> & B'},status:'amended',
   referenceRange:[{low:{value:4,unit:'%'},high:{value:6,unit:'%'}}]};
 sample.entry.push({resource:{...reading,id:'high',effectiveDateTime:'2026-12-01'}},
   {resource:{...reading,id:'low',code:{text:'Low test'},effectiveDateTime:'2026-11-30',valueQuantity:{value:3,unit:'%'}}},
   {resource:{...reading,id:'flag',code:{text:'Flag test'},effectiveDateTime:'2026-11-29',interpretation:[{coding:[
     {system:'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation',code:'N'}]}]}});
 const {w,errors}=await open({patientRecord:patientEntry.resource,serverUrl:'https://r4.smarthealthit.org',data,readRiverbend:()=>sample});
 try{
   const d=w.document,click=async el=>{assert(el);el.click();await settle();};
   const select=d.querySelector('#sidecard select');
   select.value='sources';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
   await click(button(w,'Add Riverbend Clinic (sample)'));await click(button(w,'Connect Riverbend Clinic'));
   let doc,selected;
   w.HTT_HEALTH_LINK.create=async(id,sections)=>{
     selected=sections.filter(s=>s.kind==='tests').flatMap(s=>s.rows.flatMap(r=>r.sources().map(x=>x.resource)));
     const labs=sections.filter(s=>s.kind==='tests');
     for(const lab of labs)lab.retrievedAt='2026-12-17T20:18:00Z';
     doc=w.HTT_HEALTH_LINK.bundle(id,sections);
     labs[1].retrievedAt='2026-12-17T20:20:00Z';
     const other=w.HTT_HEALTH_LINK.bundle(id,sections).entry[0].resource.section.find(s=>s.title==='Lab results');
     assert.doesNotMatch(other.text.div,/Retrieved/);
     return 'https://example.org/test';
   };
   await click(button(w,'Share my health information'));
   await click(d.querySelector('[aria-label="Optional second source"] [data-pick="meds"] button[role="checkbox"]'));
   for(const b of d.querySelectorAll('[data-pick="tests"] button[role="checkbox"]'))await click(b);
   const preview=d.querySelector('[data-share-kind="tests"]').textContent;
   for(const value of ['120 mmHg','70 mmHg'])assert(preview.includes(value),value);
   assert(!preview.includes('mm[Hg]'));
   await click(button(w,'Create my link'));
   const sec=doc.entry[0].resource.section.find(s=>s.title==='Lab results');
   const xml=new w.DOMParser().parseFromString(sec.text.div,'application/xhtml+xml');
   assert.equal(xml.querySelectorAll('table').length,1);
   const sections=doc.entry[0].resource.section;
   const checked="Shown as each clinic sent it, not independently checked. Missing doesn't mean it didn't happen.";
   const text=s=>new w.DOMParser().parseFromString(s.text.div,'application/xhtml+xml').documentElement.textContent;
   assert.deepEqual(Array.from(sections.filter(s=>text(s).includes(checked)),s=>s.title),['About this summary']);
   assert(!sections.some(s=>text(s).includes('Not independently verified')));
   const meds=sections.find(s=>s.title==='Medication Summary');
   assert(text(meds).includes("Riverbend Clinic (sample): Pharmacy fills and doses given in the clinic couldn't be retrieved, so some may be missing. This doesn't mean there are none."));
   assert.match(meds.text.div,/<ul><li><b>Riverbend Clinic/);
   assert.doesNotMatch(meds.text.div,/Retrieved|Listed in alphabetical order/);
   const table=xml.querySelector('table');
   const [intro,note]=xml.documentElement.children;
   assert.equal(note.nextElementSibling,table);
   assert.equal(intro.textContent,'Most recent result for each test from each clinic, newest first.');
   assert.equal(note.querySelector('b').textContent,'Riverbend Clinic (sample):');
   assert.equal(note.textContent,"Riverbend Clinic (sample): Test reports (such as imaging and heart test reports) couldn't be retrieved, so some may be missing. This doesn't mean there are none.");
   assert.deepEqual([...table.querySelectorAll('th')].map(c=>c.textContent),['Date','Test','Result','High / Low','Source']);
   assert.doesNotMatch(table.textContent,/Normal range| more/);
   const rows=[...table.querySelectorAll('tbody tr')].map(tr=>[...tr.querySelectorAll('td')]);
   let day=Infinity,previous='';
   const keys=new Set();
   for(const cells of rows){
     if(cells.length===5){
       const date=cells.shift();
       assert.equal(date.textContent,date.querySelector('b').textContent);
       const next=Date.parse(date.textContent);
       assert(next<day);
       day=next;previous='';
       if(date.textContent==='Nov 10, 2026')assert.equal(date.getAttribute('rowspan'),'8');
     }
     const name=cells[0].querySelector('b').textContent;
     assert(previous.localeCompare(name,'en')<=0);
     previous=name;
     assert.match(cells[3].textContent,/^(SMART FHIR sandbox|Riverbend Clinic \(sample\))/);
     keys.add(name+'|'+cells[3].firstChild.textContent);
   }
   assert.equal(keys.size,rows.length);
   const byName=name=>rows.filter(c=>c[0].textContent===name);
   const a=byName('A1c');
   assert.deepEqual(a.map(c=>c[1].textContent),['7.4%','6.9%']);
   assert.equal(a[1][3].textContent,'Riverbend Clinic (sample)Riverbend Lab');
   assert(a[1][3].querySelector('br'));
   assert.deepEqual(a.map(c=>c[2].textContent),['High','High']);
   const pressure=byName('Systolic blood pressure')[0][2];
   assert.equal(pressure.textContent,'—');
   assert.match(pressure.getAttribute('style'),/center.*#888/);
   for(const [name,flag,color] of [['Test <A> & B','High','#b3261e'],['Low test','Low','#1f5fa8'],
     ['NT-proBNP','High','#b3261e'],['Ejection fraction (LVEF)','Low','#1f5fa8'],
     ['LDL cholesterol','Normal','#1b7a3a'],['HDL cholesterol','Normal','#1b7a3a'],
     ['Total cholesterol','Normal','#1b7a3a'],['Triglycerides','Normal','#1b7a3a'],
     ['Flag test','Normal','#1b7a3a'],['Potassium','Normal','#1b7a3a']]){
     const bold=byName(name)[0][2].querySelector('b');
     assert.equal(bold.textContent,flag);
     assert.equal(bold.getAttribute('style'),'color: '+color);
   }
   assert.match(byName('Test <A> & B')[0][1].textContent,/Amended/);
   assert.equal(table.nextElementSibling.textContent,"Older results are not shown in this table but are included in this summary's data.");
   const refs=new Set(sec.entry.map(e=>e.reference));
   const observations=doc.entry.filter(e=>refs.has(e.fullUrl)&&e.resource.resourceType==='Observation');
   assert.equal(observations.length,new Set(selected.filter(r=>r.resourceType==='Observation')).size);
   const riverbend=observations.find(e=>e.resource.effectiveDateTime==='2026-11-02').resource;
   assert.deepEqual(JSON.parse(JSON.stringify(riverbend.performer)),[{display:'Riverbend Lab'}]);
   const bp=observations.filter(e=>e.resource.effectiveDateTime==='2026-11-10' &&
     ['85354-9','8480-6','8462-4'].includes(e.resource.code.coding[0].code));
   assert.equal(bp.length,1);
   assert.equal(bp[0].resource.performer,undefined);
   assert.equal(bp[0].resource.code.coding[0].code,'85354-9');
   assert.deepEqual(Array.from(bp[0].resource.component,c=>[c.code.coding[0].code,c.valueQuantity.value,c.valueQuantity.code]),
     [['8480-6',120,'mm[Hg]'],['8462-4',70,'mm[Hg]']]);
   assert.match(sec.text.div,/120 mmHg/);
   assert.match(sec.text.div,/70 mmHg/);
   assert.doesNotMatch(sec.text.div,/mm\[Hg\]/);
   assert(observations.some(e=>e.resource.effectiveDateTime==='2022-05-10'));
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('lab sidebar and preview explain comparisons while IPS lists concise results with source and status',async()=>{
  const result=(id,date,value,unit,low,high,extra={})=>({
    ...input.Observation[0],id,code:{text:'Glucose',coding:[{system:'https://example.org/test-codes',code:'glucose',display:'Glucose'}]},
    category:[{coding:[{code:'laboratory'}]}],effectiveDateTime:date,valueQuantity:{value,unit},
    performer:[{display:'North Lab'}],method:{text:'Method A'},
    referenceRange:[{low:{value:low,unit},high:{value:high,unit}}],...extra
  });
  const earlier=result('old','2026-02-07',92,'mg/dL',70,99);
  const newer=(extra={})=>result('new','2026-05-12',96,'mg/dL',70,99,extra);
  const cases=[
    [result('new','2026-05-12',5.3,'mmol/L',3.9,5.5),'Different units'],
    [result('new','2026-05-12',96,'mg/dL',65,105),'Different reference ranges'],
    [newer({method:{text:'Method B'}}),'Different methods'],
    [newer({performer:[{display:'West Lab'}]}),'Different sources'],
    [newer({status:'preliminary'}),'Result may still change'],
    [newer({valueQuantity:{value:96},referenceRange:[]}), 'The unit is missing'],
    [newer({status:'corrected'}),'Corrected']
  ];
  for (const [next,warning] of cases){
    const {w,dom,errors}=await open({data:{...input,Observation:[next,earlier]}});
    const d=w.document;
    w.HTT_RECORD.shareIdentity={synthetic:true,name:'Sample patient'};
    const labs=w.HTT_RECORD.patientData.labs;
    assert.equal(labs.length,warning==='Corrected'?1:2,warning);
    const select=d.querySelector('#sidecard select');
    select.value='tests';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
    const sidebar=d.querySelector('#sidecard');
    const text=sidebar.textContent;
    let qr;
    w.HTT_HEALTH_LINK.create=async(identity,sections)=>{
      qr=w.HTT_HEALTH_LINK.bundle(identity,sections).entry[0].resource.section.find(s=>s.title==='Lab results').text.div;
      return 'https://example.org/test';
    };
    button(w,'Share my health information').click();await settle();
    [...d.querySelectorAll('[role="checkbox"]')].find(b=>b.textContent.includes('Lab results')).click();await settle();
    const preview=d.querySelector('[data-share-kind="tests"]');
    button(w,'Create my link').click();await settle();
    assert.match(qr,/Most recent result.*<table>.*May 12, 2026.*Glucose/);
    assert.match(qr,/SMART FHIR sandbox<br\/>(North|West) Lab/);
    assert.doesNotMatch(qr,/Normal range|Range not supplied|Lab range:|Different |Some test details are missing|with past results|Method A|Feb 7, 2026/);
    assert.equal(qr.includes('Older results are not shown'),warning!=='Corrected');
    if(warning==='Different sources')assert.match(qr,/West Lab/);
    if(warning==='Result may still change')assert.match(qr,/Preliminary/);
    if(warning==='Corrected')assert.match(qr,/Corrected/);
    if(warning==='Different units')assert(qr.includes('5.3 mmol/L')&&!qr.includes('92 mg/dL'));
    assert.match(text,/Glucose.*May 12, 2026/);
    assert.equal(sidebar.querySelectorAll('.record-card').length,['Different units','The unit is missing'].includes(warning)?2:1);
    for(const view of [preview.textContent]){
      assert(view.includes(warning),view.slice(0,450));
      assert.doesNotMatch(view,/No trend shown/i);
      if (warning==='Result may still change' || warning==='The unit is missing') assert.match(view,/with past results/);
      assert(view.includes('May 12, 2026'));
      if(warning!=='Corrected')assert(view.includes('Feb 7, 2026'));
      if(warning==='Different units')assert(view.includes('5.3 mmol/L')&&view.includes('92 mg/dL'));
    }
    assert.deepEqual(errors,[]);dom.window.close();
  }
});
test('SMART connected records omit the demo clinic search and keep the shorter source note',async()=>{
 const {dom,w,errors}=await open({});
 try{
   const d=w.document;
   assert.equal(d.querySelector('.htt-floating-sources-note').textContent,'More connected records could give a fuller picture.');
   d.querySelector('.htt-floating-sources-button').click();await settle();
   const side=d.querySelector('#sidecard');
   assert.match(side.textContent,/Record availability/);
   assert.doesNotMatch(side.textContent,/Connect another|Prototype: search/);
   assert.equal(side.querySelector('[data-reveal="connection"]'),null);
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('secondary clinic stays separate, requires selection and carries provenance into the QR document',async()=>{
 const patientRecord=require('../assets/cases/eleanor.json').entry[0].resource;
 const data={MedicationRequest:[{...input.MedicationRequest[0],subject:{reference:'Patient/'+patientRecord.id},medicationCodeableConcept:{text:'Metformin 500 MG Oral Tablet'},authoredOn:'2026-05-10',dosageInstruction:[{text:'Take 1 tablet twice daily'}]}]};
 const {w,dom,errors}=await open({data,patientRecord,serverUrl:'https://r4.smarthealthit.org'});
 try{
 const d=w.document,side=()=>d.querySelector('#sidecard');
 assert.equal(w.HTT_SOURCES.matches(patientRecord,{...patientRecord,birthDate:'1958-04-11'}),false);
 const clinic=require('../assets/cases/riverbend.json');
 w.fetch=async()=>({ok:true,json:async()=>clinic});
 const sources=async()=>{const select=side().querySelector('select');select.value='sources';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();};
 button(w,'See where my records come from →').click();await settle();
 assert(!button(w,'+ Connect another'));
 button(w,'Add Riverbend Clinic (sample)').click();await settle();button(w,'Connect Riverbend Clinic').click();await settle();
 button(w,'View Riverbend Clinic (sample)').click();await settle();
 assert.match(side().textContent,/1000 mg/i);assert.doesNotMatch(side().textContent,/500 mg/i);
 assert.match(side().textContent,/Your prescription from Riverbend Clinic \(sample\) is still listed as active/);
 button(w,'See where my records come from →').click();await settle();
 assert(!button(w,'+ Connect another'));
 button(w,'View SMART FHIR sandbox').click();await settle();
 assert.match(side().textContent,/500 mg/i);assert.doesNotMatch(side().textContent,/1000 mg/i);
 assert.match(side().textContent,/Listed by both sources/);
 let qr;
 w.HTT_HEALTH_LINK.create=async(identity,sections,progress,now,retrieved)=>{
   qr=w.HTT_HEALTH_LINK.bundle(identity,sections,now,retrieved).entry[0].resource.section.filter(s=>s.title==='Medication Summary').map(s=>s.text.div);
   return 'https://example.org/test';
 };
 button(w,'Share my health information').click();await settle();
 const preview=()=>Array.from(d.querySelectorAll('[data-share-kind="meds"]'),s=>s.outerHTML);
 const single=preview();
 assert.equal(single.length,1);
 button(w,'Create my link').click();await settle();
 assert.doesNotMatch(qr.join(''),/Riverbend|both sources/);
 for(let i=0;i<2;i++){button(w,"Share my health information").click();await settle();}
 d.querySelector('[aria-label="Optional second source"] [data-pick="meds"] button').click();await settle();
 const both=preview();
 assert.equal(both.length,2);
 button(w,'Create my link').click();await settle();
 assert.equal(qr.length,1,'Both clinics share one IPS medication section');
 const xml=new w.DOMParser().parseFromString(qr[0],'application/xhtml+xml');
 assert.equal(xml.querySelectorAll('table').length,1);
 assert.deepEqual([...xml.querySelectorAll('th')].map(el=>el.textContent),
   ['Medication','Patient reports taking','Last recorded fill','Origin','Needs clinician review']);
 const rows=[...xml.querySelectorAll('tbody tr')].filter(tr=>tr.children.length>1);
 const names=rows.map(r=>r.children[0].querySelector('b').textContent);
 assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b,'en',{numeric:true,sensitivity:'base'})));
 assert.deepEqual(new Set(rows.map(r=>r.children[3].textContent)),new Set(['SMART FHIR sandbox','Riverbend Clinic (sample)']));
 assert.equal(xml.querySelector('[colspan="5"]').textContent,'Possible duplicates (2)');
 assert.equal(xml.querySelector('[rowspan="2"]').textContent,'Confirm which metformin order is current');
 assert.match(both[0],/SMART FHIR sandbox · Retrieved \d\d\/\d\d\/\d{4}/);
 assert.match(both[1],/Riverbend Clinic/);
 assert(both.every(s=>s.includes('Listed by both sources')));
 for(let i=0;i<2;i++){button(w,"Share my health information").click();await settle();}
 assert.equal(preview().length,1);
 button(w,'Share my health information').click();await settle();
 await sources();button(w,'Remove Riverbend Clinic').click();await settle();
 assert(button(w,'Add Riverbend Clinic (sample)'));
 assert(!button(w,'View Riverbend Clinic (sample)'));
 assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('authorized second sandbox checks identity before reading and isolates partial results',async()=>{
 const {w,dom}=await open();
 try{
   const a=require('../assets/cases/eleanor.json').entry[0].resource;
   const [b,rx]=require('../assets/cases/riverbend.json').entry.map(e=>e.resource);
   let requests=0;
   const client={state:{serverUrl:'https://r4.smarthealthit.org'},patient:{id:b.id,read:async()=>b},request:async url=>{
     requests++;
     assert.equal(new URLSearchParams(url.split('?')[1]).get('patient'),b.id);
     if(url.startsWith('Observation?'))throw Error('Denied');
     return url.startsWith('MedicationRequest?')?[rx]:[];
   }};
   await assert.rejects(w.HTT_SOURCES.read({...a,identifier:[]},client,'Second sandbox'),/could not be matched/);
   assert.equal(requests,0);
   const record=await w.HTT_SOURCES.read(a,client,'Second sandbox');
   assert.deepEqual(Array.from(record.unavailable),['Observation']);
   assert.match(record.storageId,/riverbend-884/);
   assert.equal(record.sourceName,'Second sandbox');
 }finally{dom.window.close();}
});

test('refresh replaces a complete record, keeps the previous QR static and warns on failed updates',async()=>{
 const fail=[],data=JSON.parse(JSON.stringify(input));
 const patientRecord={...patient,identifier:[{system:'https://health-through-time.example/synthetic',value:'test'}]};
 const {w,dom,errors,requests}=await open({data,patientRecord,fail,serverUrl:'https://r4.smarthealthit.org'});
 try{
   const d=w.document;
   const click=async label=>{const b=button(w,label);assert(b,label);b.click();await settle();};
   const share=()=>click('Share my health information');
   const header=()=>d.querySelector('.htt-record-retrieved').textContent;
   const preview=()=>d.querySelector('.htt-share-preview').textContent;
   const create=()=>click('Create my link');
   const documents=[];
   w.HTT_HEALTH_LINK.create=async(id,secs,cb,now,time)=>{
     documents.push(JSON.stringify(w.HTT_HEALTH_LINK.bundle(id,secs,now,time)));
     return 'https://example.org/synthetic';
   };
   await share();await create();await share();
   const old=w.HTT_RECORD, previous=requests.length;
   data.MedicationRequest.push({...data.MedicationRequest[0],id:'new',medicationCodeableConcept:{text:'New example order'}});
   await click('Refresh');
   assert.match(header(),/Records refreshed/);
   assert.notEqual(w.HTT_RECORD,old);
   assert.equal(requests.length,previous+11);
   assert.match(d.querySelector('#sidecard').textContent,/New example order/);
   assert.doesNotMatch(documents[0],/New example order/);
   const updated=w.HTT_RECORD.retrievedAt;
   await share();
   assert.match(preview(),/New example order/);
   fail.push('Observation');
   data.MedicationRequest=[];
   await share();await click('Refresh');await share();
   assert.equal(w.HTT_RECORD.retrievedAt,updated);
   assert.match(preview(),/Couldn’t refresh/);
   assert.match(preview(),/New example order/);
   await create();
   assert.match(documents[1],/Couldn’t refresh/);
   assert.match(documents[1],/New example order/);
   await share();fail.pop();
   await click('Try again');
   assert.doesNotMatch(header(),/Couldn’t refresh/);
   assert.doesNotMatch(d.querySelector('#sidecard').textContent,/New example order/);
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('refresh ignores repeated clicks, a different patient and a late result after sign-out',async()=>{
 const {w,dom,errors}=await open({virtualConsole:new (require('jsdom').VirtualConsole)()});
 try{
   const record=w.HTT_RECORD;
   let finish,calls=0;
   record.reload=()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
   const b=button(w,'Refresh');b.click();b.click();await settle();
   assert.equal(calls,1);
   finish({...record,storageId:'other patient'});await settle();
   assert.equal(w.HTT_RECORD,record);
   assert.match(record.refreshWarning,/earlier records/);
   button(w,'Try again').click();await settle();
   w.HTT_SIGN_OUT();finish({...record});await settle();
   assert.equal(w.HTT_RECORD,null);
   assert(!w.document.querySelector('#sidecard'));
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('failed refresh on a second source is disclosed only when that source is shared',async()=>{
 const patientRecord=require('../assets/cases/eleanor.json').entry[0].resource;
 const {w,dom,errors}=await open({patientRecord,serverUrl:'https://r4.smarthealthit.org'});
 try{
   const d=w.document;
   const sources=async()=>{const sel=d.querySelector('#sidecard select');sel.value='sources';sel.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();};
   const click=async name=>{button(w,name).click();await settle();};
   const first=w.HTT_RECORD.retrievedAt;
   w.fetch=async()=>({ok:true,json:async()=>require('../assets/cases/riverbend.json')});
   await sources();await click('Add Riverbend Clinic (sample)');await click('Connect Riverbend Clinic');await click('View Riverbend Clinic (sample)');
   w.fetch=async()=>({ok:false});
   await click('Refresh');
   assert.match(d.querySelector('.htt-record-retrieved').textContent,/Couldn’t refresh/);
   await sources();await click('View SMART FHIR sandbox');
   assert.equal(w.HTT_RECORD.retrievedAt,first);
   await click('Share my health information');
   const banner=()=>d.querySelector('.htt-share-preview .summary-freshness').textContent;
   assert.doesNotMatch(banner(),/Riverbend|Couldn’t refresh/);
   d.querySelector('[aria-label="Optional second source"] [data-pick="meds"] button').click();await settle();
   assert.match(banner(),/Riverbend Clinic .*Couldn’t refresh/);
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('expiry matches the host, QR and summary, with confirmed per-link revocation and clock expiry',async()=>{
 const patientRecord={...patient,identifier:[{system:'https://health-through-time.example/synthetic',value:'test'}]};
 const {w,dom,errors}=await open({simulateHosting:true,patientRecord,serverUrl:'https://r4.smarthealthit.org'});
 try{
   let now=Date.now(),count=0,reject=true,document,expiry,qrValue;
   const random=w.crypto.getRandomValues.bind(w.crypto);
   const draws=[4294000000,4293042917,1000000,999999];
   w.crypto.getRandomValues=buffer=>{
     if(buffer instanceof w.Uint32Array && buffer.length===1){
       assert(draws.length);
       buffer[0]=draws.shift();
       return buffer;
     }
     return random(buffer);
   };
   w.QRCode=function(holder,options){qrValue=options.text;};
   w.QRCode.CorrectLevel={M:0};
   w.Date.now=()=>now;
   let expiryCheck;
   const schedule=w.setTimeout.bind(w);
   w.setTimeout=(fn,ms,...args)=>{if(ms>3600000)expiryCheck=fn;return schedule(fn,ms,...args);};
   w.mockJose={CompactEncrypt:class {
     constructor(bytes){document=JSON.parse(new TextDecoder().decode(bytes));}
     setProtectedHeader(){return this;}
     async encrypt(){return 'opaque-file';}
   }};
   w.confirm=()=>true;
   const calls=[];
   w.fetch=async(url,opts)=>{
     calls.push([url,opts]);
     if(opts.method==='DELETE')return {ok:!reject,json:async()=>true};
     if(url.endsWith('/file'))return {ok:true};
     expiry=JSON.parse(opts.body).exp;
     const id='demo'+(++count);
     return {ok:true,json:async()=>({id,managementToken:'secret-'+id})};
   };
   const d=w.document;
   const click=async name=>{const b=button(w,name);assert(b,name);b.click();await settle();};
   const share=()=>click('Share my health information');
   const create=()=>click('Create my link');
   const manage=()=>d.querySelector('htt-link-manager');
   await share();await nextStep(w);await nextStep(w);await click('7 days');await create();
   assert.equal(expiry,Math.floor(now/1000)+604800);
   const url=d.querySelector('.htt-share-ready a').href;
   const payload=JSON.parse(Buffer.from(url.split('shlink:/')[1],'base64url').toString());
   assert.equal(payload.exp,expiry);
   const codes=()=>calls.filter(([url,opts])=>opts.method==='POST'&&!url.endsWith('/file')).map(([,opts])=>JSON.parse(opts.body).passcode);
   assert.deepEqual(codes(),['042917']);
   assert.equal(payload.v,1);
   assert.equal(payload.flag,'P');
   assert.equal(qrValue,url);
   assert(!('passcode' in payload));
   for(const value of [payload,url,qrValue,document,w.localStorage])assert(!JSON.stringify(value).includes('042917'));
   const ready=d.querySelector('.htt-share-ready htt-link-code');
   assert.match(ready.textContent,/Passcode: 042 917/);
   assert.equal(ready.querySelector('strong').getAttribute('aria-label'),'Passcode: 0 4 2 9 1 7');
   assert.match(ready.textContent,/Say this code out loud.*After 5 wrong tries/);
   assert.match(manage().textContent,/042 917/);
   assert.deepEqual(Object.keys(w.sessionStorage).filter(k=>w.sessionStorage[k].includes('042917')).map(k=>k.endsWith(':links')),[true]);
   assert.equal(payload.label,'Health Through Time™ demo summary');
   assert.equal(document.entry.find(e=>e.resource.resourceType==='Organization').resource.name,'Health Through Time™ (synthetic demonstration)');
   assert(!JSON.stringify(payload).includes('secret'));
   assert(!JSON.stringify(w.sessionStorage).includes(payload.key));
   const about=document.entry[0].resource.section[0].text.div;
   const xml=new w.DOMParser().parseFromString(about,'application/xhtml+xml');
   const header=xml.querySelector('p');
   const utc=ms=>new Date(ms).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})+
     ' at '+new Date(ms).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'UTC'})+' UTC';
   assert.equal(header.firstElementChild.localName,'b');
   assert.equal(header.firstElementChild.textContent,'Shared by the patient on '+utc(document.timestamp));
   assert.equal(header.lastChild.nodeValue,' · Link expires '+utc(expiry*1000));
   assert.equal(d.querySelector('.htt-share-ready .summary-freshness strong').parentElement.textContent,header.textContent);
   assert([...xml.querySelectorAll('li')].some(li=>li.textContent==='The patient can stop sharing early. Saved copies may remain.'));
   assert.doesNotMatch(about,/The sender can stop sharing earlier|See each source|Records from \d+ clinics/);
   assert.match(manage().textContent,/1 active/);
   await share();await share();
   assert(!manage().hidden);
   assert.match(manage().textContent,/1 active link/);
   await nextStep(w);await nextStep(w);await click('24 hours');await create();
   assert.match(manage().textContent,/2 active/);
   assert.deepEqual(codes(),['042917','000000']);
   assert.match(manage().textContent,/000 000/);
   await click('Stop sharing link 2');
   assert.match(manage().textContent,/Couldn’t confirm/);
   assert(d.getElementById('htt-health-qr'));
   w.confirm=()=>false;
   const beforeCancel=calls.length;
   await click('Stop sharing');
   assert.equal(calls.length,beforeCancel);
   assert(d.querySelector('#htt-sharing-dialog #htt-health-qr'));
   w.confirm=()=>true;
   await click('Stop sharing');
   assert(d.querySelector('#htt-sharing-dialog #htt-health-qr'));
   reject=false;
   await click('Stop sharing');
   assert(!d.getElementById('htt-sharing-dialog'));
   await share();
   assert.equal(calls.at(-1)[1].headers.authorization,'Bearer secret-demo2');
   assert.match(manage().textContent,/Link 2 · Sharing stopped/);
   assert.match(manage().textContent,/Link 1 · Active/);
   assert(!d.getElementById('htt-health-qr'));
   assert(!JSON.stringify(w.sessionStorage).includes('secret-demo2'));
   assert.doesNotMatch(manage().textContent,/000 000/);
   assert(!JSON.stringify(w.sessionStorage).includes('"passcode":"000000"'));
   assert.match(manage().textContent,/042 917/);
   await nextStep(w);await nextStep(w);await click('30 days');await create();
   assert.equal(expiry,Math.floor(now/1000)+2592000);
   assert.deepEqual(codes(),['042917','000000','999999']);
   now=expiry*1000;
   expiryCheck();await settle();
   assert.match(manage().textContent,/Link 3 · Expired/);
   assert(!JSON.stringify(w.sessionStorage).includes('"passcode"'));
   assert(!d.querySelector('.htt-passcode'));
   assert(!d.getElementById('htt-health-qr'));
   assert(!JSON.stringify(w.sessionStorage).includes('secret-demo'));
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('individual selections filter the shared document and survive reordered or changed source data',async()=>{
 const data=JSON.parse(JSON.stringify(input));
 const rx=(id,name)=>({...data.MedicationRequest[0],id,medicationCodeableConcept:{text:name}});
 data.MedicationRequest.push(rx('private','Private medicine B'));
 const patientRecord={...patient,identifier:[{system:'https://health-through-time.example/synthetic',value:'test'}]};
 const {w,dom,errors}=await open({patientRecord,data,serverUrl:'https://r4.smarthealthit.org'});
 try{
   const d=w.document;
   const click=async b=>{assert(b);b.click();await settle();};
   const find=name=>button(w,name);
   const pick=(cat,text)=>[...d.querySelectorAll('[data-pick="'+cat+'"] label')].find(l=>l.textContent.includes(text))?.querySelector('input');
   const preview=()=>d.querySelector('.htt-share-preview').textContent;
   let doc;
   w.HTT_HEALTH_LINK.create=async(identity,sections)=>{
     doc=JSON.stringify(w.HTT_HEALTH_LINK.bundle(identity,sections));
     return 'https://example.org/test';
   };
   await click(find('Share my health information'));
   await click(d.querySelector('[data-pick="meds"] summary'));
   await click(pick('meds','Private medicine B'));
   assert.equal(d.querySelector('[data-pick="meds"] button').getAttribute('aria-checked'),'mixed');
   assert.doesNotMatch(preview(),/Private medicine B/);
   assert.match(preview(),/Example medicine A/);
   await unselectAll(w);
   assert(d.querySelector('.flow-nav:not([hidden]) .flow-primary').disabled);
   await click(pick('meds','Example medicine A'));
   await click(pick('tests','Example glucose'));
   data.MedicationRequest.reverse();
   data.MedicationRequest.push(rx('new','New medicine C'));
   await click(find('Share my health information'));await click(find('Refresh'));await click(find('Share my health information'));
   assert.match(preview(),/Example medicine A/);
   assert.doesNotMatch(preview(),/Private medicine B|New medicine C|diabetes/i);
   await click(find('Create my link'));
   assert.match(doc,/Example medicine A/);assert.match(doc,/Example glucose/);
   assert.match(doc,/A snapshot of what the patient chose to share.*some information may be missing/);
   assert.doesNotMatch(doc,/Private medicine B|New medicine C|diabetes|Example allergy/i);
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('visit questions are opt-in and draft selections cannot add a hidden chart row back',async()=>{
 const key='htt-views:'+encodeURIComponent('https://example.org/fhir|'+patient.id)+':visit:dol';
 const draft={question:'Private question',selected:{[JSON.stringify(['Chronic diagnoses','Type 2 diabetes',''])]:true}};
 const {w,dom,errors}=await open({storedChoices:{[key]:JSON.stringify(draft)}});
 try{
   const d=w.document;
   button(w,'Share my health information').click();await settle();
   await unselectAll(w);
   assert.doesNotMatch(d.querySelector('.htt-share-preview').textContent,/Private question|diabetes/i);
   const group=d.querySelector('[data-pick="visitPrep"]');
   assert.doesNotMatch(group.textContent,/diabetes/i);
   group.querySelector('input').click();await settle();
   assert.match(d.querySelector('.htt-share-preview').textContent,/Private question/);
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('original FHIR summary shares only chosen results and basic patient identity',async()=>{
 const dom=new JSDOM(fs.readFileSync(path.join(root,'summary.html'),'utf8'),{url:'https://example.org/summary.html',runScripts:'outside-only'});
 try{
   const w=dom.window,d=w.document;
   w.eval(fs.readFileSync(path.join(root,'assets/health-link.js'),'utf8'));
   let doc;
   w.HTT_HEALTH_LINK.createOriginal=async(data,bundle)=>{doc=JSON.stringify(bundle);return {url:'test',number:1,id:'a',exp:12};};
   w.eval(d.querySelector('script:not([src])').textContent.replace('    start();','    window.setup=setUpSharing;'));
   w.setup({patient:{...patient,address:[{text:'Private address'}]},results:input.Observation});
   assert(d.querySelector('#share').disabled);
   d.querySelector('#pick-results input').click();
   d.querySelector('#share').click();await settle();
   assert.match(doc,/2023-01-05/);
   assert.doesNotMatch(doc,/2024-01-05|Private address|Example qualitative/);
 }finally{dom.window.close();}
});

test('a second clinic has independent item choices and cannot disclose an unchecked order',async()=>{
 const patientRecord=require('../assets/cases/eleanor.json').entry[0].resource;
 const rx={...input.MedicationRequest[0],subject:{reference:'Patient/'+patientRecord.id},medicationCodeableConcept:{text:'Metformin 500 MG Oral Tablet'}};
 const {w,dom,errors}=await open({patientRecord,data:{MedicationRequest:[rx]},serverUrl:'https://r4.smarthealthit.org'});
 try{
   const d=w.document;
   const click=async node=>{node.click();await settle();};
   const sample=JSON.parse(JSON.stringify(require('../assets/cases/riverbend.json')));
   const second=sample.entry.find(e=>e.resource.resourceType==='MedicationRequest').resource;
   sample.entry.push({resource:{...second,id:'another',medicationCodeableConcept:{text:'Riverbend selected medicine'}}});
   w.fetch=async()=>({ok:true,json:async()=>sample});
   const select=d.querySelector('#sidecard select');select.value='sources';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
   await click(button(w,'Add Riverbend Clinic (sample)'));await click(button(w,'Connect Riverbend Clinic'));
   await click(button(w,'Share my health information'));
   const group=d.querySelector('[aria-label="Optional second source"] [data-pick="meds"]');
   await click([...group.querySelectorAll('label')].find(l=>l.textContent.includes('Riverbend selected')).querySelector('input'));
   const peek=d.querySelector('.htt-share-preview').textContent;
   assert.match(peek,/500 MG/);assert.match(peek,/Riverbend selected/);
   assert.doesNotMatch(peek,/1000 MG|Listed by both sources/);
   let doc;
   w.HTT_HEALTH_LINK.create=async(identity,sections)=>{doc=JSON.stringify(w.HTT_HEALTH_LINK.bundle(identity,sections));return 'https://example.org/test';};
   await click(button(w,'Create my link'));
   assert.match(doc,/500 MG/);assert.match(doc,/Riverbend selected/);
   assert.doesNotMatch(doc,/1000 MG|Listed by both sources/);
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('reported use is independently selectable and order comparisons never disclose a hidden order',async()=>{
 const rx={...input.MedicationRequest[0],medicationCodeableConcept:{text:'Metformin 500 mg'},authoredOn:'2026-12-01',dosageInstruction:[{text:'Take 1 tablet daily'}]};
 const report={resourceType:'MedicationStatement',id:'pause',subject:rx.subject,medicationCodeableConcept:rx.medicationCodeableConcept,status:'on-hold',informationSource:rx.subject,dateAsserted:'2026-12-11'};
 const supplement={...report,id:'supplement',medicationCodeableConcept:{text:'Vitamin D'},status:'active',dateAsserted:'2026-12-09',effectivePeriod:{start:'2026-11-01'},informationSource:{reference:'Practitioner/test'}};
 const {w,dom,errors,requests}=await open({data:{MedicationStatement:[report,supplement],MedicationRequest:[rx]}});
 try{
  const d=w.document;
  assert(requests.some(r=>r.url.startsWith('MedicationStatement?')&&decodeURIComponent(r.url).includes('_include=MedicationStatement:medication')));
  const panel=d.querySelector('#sidecard .use-reports');
  assert.match(panel.textContent,/Reported medication use \(2\)/);
  assert.match(panel.textContent,/Paused · Source: patient/);
  assert.match(panel.textContent,/Your prescription is still listed as active, but you reported that you paused this medicine\. Please confirm with your healthcare team whether you should be taking it\./);
  assert.match(panel.textContent,/Reported as taking · Source: clinician/);
  assert.match(d.querySelector('#sidecard').textContent,/Your medications \(1\)/);
  const click=async el=>{assert(el);el.click();await settle();};
  const action=label=>click(button(w,label));
  w.HTT_RECORD.shareIdentity={synthetic:true,name:'Teaching Patient'};
  let doc;
  w.HTT_HEALTH_LINK.create=async(id,sections)=>{doc=JSON.stringify(w.HTT_HEALTH_LINK.bundle(id,sections));return 'https://example.org/demo';};
  await action('Share my health information');
  const preview=()=>d.querySelector('.htt-share-preview').textContent;
  assert.doesNotMatch(preview(),/Paused|Vitamin D/);
  const choose=()=>d.querySelector('[data-pick="medUse"] input');
  await click(choose());
  assert.match(preview(),/Paused · Source: patient/);
  assert.match(preview(),/Active prescription differs from reported medication use/);
  await action('Create my link');
  assert.match(doc,/Paused.*Confirm with patient/);
  assert.match(doc,/Told SMART FHIR sandbox, Dec 11, 2026/);
  assert.doesNotMatch(doc,/Vitamin D|Practitioner\/test/);
  await action('Share my health information');await action('Share my health information');
  await unselectAll(w);await click(choose());
  assert.doesNotMatch(preview(),/still listed as active|active order|12\/01\/2026/i);
  await action('Create my link');
  assert.match(doc,/Paused.*SMART FHIR sandbox \(patient report\)/);
  assert.doesNotMatch(doc,/still listed as active|active order|12\/01\/2026|Vitamin D|Take 1 tablet/i);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('denied medication reports are distinct from an empty result and do not prevent loading orders',async()=>{
 const {w,dom,errors}=await open({fail:['MedicationStatement']});
 try{
   const d=w.document;
   assert.match(d.querySelector('#sidecard').textContent,/couldn’t load reports of medication use/);
   assert.match(d.querySelector('#sidecard').textContent,/Example medicine A/);
   button(w,'Share my health information').click();await settle();
   const c=d.querySelector('[data-pick="medUse"] .share-notice');
   assert.equal(c.getAttribute('aria-pressed'),'false');
   c.click();await settle();
   assert.match(d.querySelector('.htt-share-preview').textContent,/Reports unavailable/);
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('original summary can share a report without selected labs, raw identifiers or chart notes',async()=>{
 const dom=new JSDOM(fs.readFileSync(path.join(root,'summary.html'),'utf8'),{url:'https://example.org/summary.html',runScripts:'outside-only'});
 try{
   const w=dom.window,d=w.document;
   for(const name of ['fhir-data.js','health-link.js'])w.eval(fs.readFileSync(path.join(root,'assets',name),'utf8'));
   let doc;
   w.HTT_HEALTH_LINK.createOriginal=async(data,bundle)=>{doc=JSON.stringify(bundle);return {url:'test',number:1,id:'a',exp:12};};
   w.eval(d.querySelector('script:not([src])').textContent.replace('    start();','    window.setup=setUpSharing;window.loadUse=loadUseReports;'));
   const client={patient:{id:patient.id},request:async()=>[{resourceType:'MedicationStatement',id:'private-id',subject:{reference:'Patient/'+patient.id},status:'intended',dateAsserted:'2026-12-10',medicationCodeableConcept:{text:'Medicine X'},note:[{text:'private note'}]}]};
   const reports=await w.loadUse(client,patient);
   w.setup({patient,results:input.Observation,reports});
   const choices=d.querySelectorAll('#pick-results input');
   choices[choices.length-1].click();
   d.querySelector('#share').click();await settle();
   assert.match(doc,/Medicine X/);assert.match(doc,/Planned/);assert.match(doc,/12\/10\/2026/);
   assert.doesNotMatch(doc,/Example glucose|private-id|private note/);
 }finally{dom.window.close();}
});

async function identityScenario(){
 const patientRecord=structuredClone(require('../assets/cases/eleanor.json').entry[0].resource);
 const sample=structuredClone(require('../assets/cases/riverbend.json'));
 const data={MedicationRequest:[{...input.MedicationRequest[0],subject:{reference:'Patient/'+patientRecord.id},
   authoredOn:'2026-12-01',medicationCodeableConcept:{text:'Metformin 500 mg'}}]};
 const ctx=await open({patientRecord,data,serverUrl:'https://r4.smarthealthit.org'});
 const {w}=ctx,d=w.document;
 w.fetch=async()=>({ok:true,json:async()=>structuredClone(sample)});
 const sel=d.querySelector('#sidecard select');
 sel.value='sources';sel.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
 const click=async name=>{const b=button(w,name);assert(b,name);b.click();await settle();};
 const documents=[];
 w.HTT_HEALTH_LINK.create=async(id,sections,progress,now,date)=>{
   documents.push(w.HTT_HEALTH_LINK.bundle(id,sections,now,date));
   return 'https://example.org/test';
 };
 return {...ctx,d,click,documents,patientRecord,sample,other:sample.entry[0].resource};
}

test('only complete matching sample identities can be paired, independent of local chart numbers',async()=>{
 const {w,dom,patientRecord,other}=await identityScenario();
 try{
   const check=p=>w.HTT_SOURCES.matches(patientRecord,p);
   assert(check(other));
   assert(check({...other,name:[{use:'official',given:[' ELEANOR '],family:'smith'}]}));
   for(const patch of [
    {birthDate:'1958-04'},{birthDate:'1958-04-13'},{active:false},{name:[]},
    {name:[{...other.name[0],given:['Ellie']}]},{name:[...other.name,...other.name]},
    {identifier:[]},{identifier:[...other.identifier,...other.identifier]},
    {identifier:[{...other.identifier[0],system:'https://other.example'}]},
    {id:patientRecord.id,identifier:[{...other.identifier[0],value:'different'}]}
   ])assert(!check({...other,...patch}));
 }finally{dom.window.close();}
});

test('no second chart is displayed before confirmation or after cancellation, missing details or a mismatch',async()=>{
 const {w,d,dom,click,other,errors}=await identityScenario();
 try{
   const add='Add Riverbend Clinic (sample)';
   await click(add);
   assert.match(d.querySelector('.record-match').textContent,/Eleanor Smith · 04\/12\/1958/);
   assert.match(d.querySelector('.existing-source').textContent,/Already connectedSMART FHIR sandbox/);
   const brand=d.querySelector('.candidate-source .app-wordmark');
   assert.equal(brand.parentElement.textContent,'Would you like to connect it to Health Through Time™?');
   assert.equal(brand.querySelector('img').getAttribute('src'),'./assets/logo.png');
   assert.equal(brand.querySelector('img').alt,'');
   assert.match(d.querySelector('.candidate-name').textContent,/Riverbend Clinic/);
   assert(!button(w,'View Riverbend Clinic (sample)'));
   await click('Not now');
   await click(add);
   other.name[0].family='PrivateMismatch';
   await click('Connect Riverbend Clinic');
   assert.match(d.querySelector('#sidecard').textContent,/don’t match/);
   assert.doesNotMatch(d.body.textContent,/PrivateMismatch|1000 MG/);
   other.birthDate='';
   await click(add);
   assert.match(d.querySelector('#sidecard').textContent,/couldn’t check all/);
   assert(!button(w,'Connect Riverbend Clinic'));
   await click('Share my health information');
   assert(!d.querySelector('[aria-label="Optional second source"]'));
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('only selected paired records include a match note and changed identity blocks QR publication',async()=>{
 const {w,d,dom,click,documents,other,errors}=await identityScenario();
 try{
   await click('Add Riverbend Clinic (sample)');await click('Connect Riverbend Clinic');
   const share=()=>click('Share my health information');
   const choose=async()=>{d.querySelector('[aria-label="Optional second source"] [data-pick="meds"] button').click();await settle();};
   const preview=()=>d.querySelector('.htt-share-preview').textContent;
   const create=()=>click('Create my link');
   await share();assert.doesNotMatch(preview(),/Records from \d+ clinics|Riverbend/);
   await create();
   assert.doesNotMatch(JSON.stringify(documents[0]),/Records from \d+ clinics|Riverbend/);
   await share();await share();await choose();
   assert(preview().includes('Records from 2 clinics, matched by name, birth date, and sample ID.'));
   await create();
   assert.equal(documents.length,2);
   assert(JSON.stringify(documents[1]).includes('Records from 2 clinics, matched by name, birth date, and sample ID.'));
   assert.doesNotMatch(JSON.stringify(documents[1]),/riverbend-884|complex-care|health-through-time.example/);
   await share();await share();await choose();
   other.identifier[0].value='changed';
   await create();
   assert.equal(documents.length,2);
   assert(!button(w,'View Riverbend Clinic (sample)'));
   assert.match(d.querySelector('#sidecard').textContent,/No new link was created/);
   assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('refresh disconnects the second chart if its patient details change',async()=>{
 const {w,d,dom,click,other}=await identityScenario();
 try{
   await click('Add Riverbend Clinic (sample)');await click('Connect Riverbend Clinic');
   await click('View Riverbend Clinic (sample)');
   other.birthDate='1970-01-01';
   await click('Refresh');
   assert(!button(w,'View Riverbend Clinic (sample)'));
   assert.doesNotMatch(d.querySelector('#sidecard').textContent,/1000 MG/);
   assert.match(d.querySelector('#sidecard').textContent,/disconnected/);
 }finally{dom.window.close();}
});

test('Short landscape screens limit QR size while keeping 160px plus the white border',()=>{
 const css=fs.readFileSync(path.join(root,'assets/app.css'),'utf8');
 const dom=new JSDOM('<style>'+css+'</style>');
 try{
  const rules=[...dom.window.document.styleSheets[0].cssRules];
  const landscape=rules.find(rule=>rule.conditionText==='screen and (orientation:landscape) and (max-height:500px)');
  assert(landscape);
  const width=selector=>[...landscape.cssRules].find(rule=>rule.selectorText===selector)?.style.width;
  assert.equal(width('.htt-share-ready #htt-health-qr'),'clamp(196px,55vh,224px)');
  assert.equal(width('.htt-share-ready #htt-health-qr.large-qr'),'max(196px,calc(60vh + 36px))');
 }finally{dom.window.close();}
});

test('Sharing supports keyboard navigation, QR resizing and restoring focus', async()=>{
 let rotate;
 const {dom,w,errors}=await open({beforeStart(win){
   const match=win.matchMedia;
   win.matchMedia=query=>query.includes('orientation:landscape')
     ? {addEventListener(type,listener){if(type==='change')rotate=listener;}}
     : match(query);
 }});
 try{
  const d=w.document;
  w.HTT_RECORD.shareIdentity={synthetic:true,name:'Demo patient'};
  w.HTT_HEALTH_LINK.create=async()=> 'https://example.org/demo';
  w.QRCode=function(el){el.title='private';el.append(d.createElement('canvas'));};
  w.QRCode.CorrectLevel={M:0};
  const trigger=button(w,'Share my health information');
  trigger.focus(); trigger.click(); await settle();
  const press=(key,shiftKey=false)=>d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown',{key,shiftKey,bubbles:true,cancelable:true}));
  assert.equal(d.activeElement.id,'share-step-1');
  assert(trigger.closest('[inert]'));
  press('Tab');
  assert(d.activeElement.closest('.htt-sharing-header'));
  press('Tab',true);
  assert(!d.activeElement.closest('.htt-sharing-header'));
  press('Tab');
  assert(d.activeElement.closest('.htt-sharing-header'));
  await nextStep(w);
  assert.equal(d.activeElement.id,'share-step-2');
  await nextStep(w);
  assert.equal(d.activeElement.id,'share-step-3');
  button(w,'Create my link').click();await settle();
  assert.equal(d.activeElement.id,'htt-share-title');
  const qr=d.querySelector('#htt-health-qr'),image=qr.firstChild;
  assert(image && !qr.hasAttribute('title'));
  button(w,'Enlarge QR code').click();await settle();
  assert(qr.matches('.large-qr'));
  assert.equal(qr.firstChild,image);
  const scrolls=[];
  qr.getClientRects=()=>[{}];
  qr.scrollIntoView=opts=>scrolls.push(opts.behavior);
  rotate();await settle();
  w.matchMedia=query=>({matches:query.includes('prefers-reduced-motion')});
  rotate();await settle();
  assert.deepEqual(scrolls,['smooth','instant']);
  assert.equal(qr.firstChild,image);
  assert.equal(d.querySelector('.htt-share-ready a').href,'https://example.org/demo');
  press('Escape');await settle();
  assert.equal(d.activeElement,trigger);
  assert(!trigger.closest('[inert]'));
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('Rotation tip belongs to the timeline and stays dismissed while navigating',async()=>{
 const {dom,w,errors}=await open({});
 try {
  const d=w.document, tip=()=>d.querySelector('.timeline-rotation-tip');
  const tabs=()=>d.querySelectorAll('.mswitch button');
  const select=async el=>{el.click();await settle();};
  assert.match(tip().textContent,/Turn your phone sideways/);
  await select(tabs()[1]);assert(!tip());
  await select(tabs()[0]);assert(tip());
  await select(d.querySelector('.htt-header-share-button'));assert(!tip());
  await select(d.querySelector('.htt-sharing-header button'));assert(tip());
  await select(button(w,'Continue in portrait'));assert(!tip());
  assert.equal(d.activeElement,tabs()[0]);
  await select(tabs()[1]);await select(tabs()[0]);assert(!tip());
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

async function storyCase(sample='eleanor',clinician=false,beforeStart){
  const data={};
  for(const {resource:r} of require('../assets/cases/'+sample+'.json').entry)(data[r.resourceType]??=[]).push(r);
  return open({data,patientRecord:data.Patient[0],clinician,beforeStart});
}

// Eleanor's two initial medication orders are dated Jan 1, 2022.
// Anchor only the date-sensitive story tests, inside their own browser window.
function eleanorStoryAt(iso='2026-12-20T12:00:00Z'){
  const clock=Date.parse(iso);
  return storyCase('eleanor',false,w=>{
    w.Date=class extends w.Date {
      constructor(...args){super(...(args.length?args:[clock]));}
      static now(){return clock;}
    };
  });
}

test('Read my story groups changes and compares only the chosen period',async()=>{
  const {w,errors}=await eleanorStoryAt();
  try{
    const d=w.document;
    button(w,'Read my story').click();await settle();
    const panel=d.querySelector('.rs-story'),text=panel.textContent;
    assert.match(text,/Chronic systolic heart failureFirst mentioned in your records: Mar 2021What it is/);
    assert.match(panel.querySelector('.rs-period strong').textContent,/Last 5 years/);
    assert.match(text,/Jan 2022 – Dec 2026/);
    for(const fragment of ['SymptomsClass II','32% → 46% ✓','1,450 → 310 ✓','Switched from lisinopril to sacubitril/valsartan',
      'Spironolactone paused, then restarted','Hospital stay · 4 nights','Carvedilol dose increased','2026No changes recorded',
      'Furosemide changed to twice a day','may not be directly comparable'])assert(text.includes(fragment),fragment);
    assert.doesNotMatch(d.querySelector('#sidecard').textContent,/✦ Story|Connections worth exploring|Looking ahead|How your treatment changed|Other tests in your records|How your health has changed|better overall|Eleanor/);
    assert.equal(panel.querySelector('.rs-year strong').textContent,'2022');
    assert(w.HTT_RECORD.patientData.conds.flatMap(c=>c.history||[]).flatMap(h=>h.entries).some(e=>e.detail?.startsWith('Eleanor needed to stop halfway')));
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('Read my story moves the five-year window forward in January and keeps older orders in All time',async()=>{
  const {w,errors}=await eleanorStoryAt('2027-01-15T12:00:00Z');
  try{
    const d=w.document;
    button(w,'Read my story').click();await settle();
    assert.match(d.querySelector('.rs-period').textContent,/Feb 2022 – Jan 2027/);
    const groupedOrders=()=>[...d.querySelectorAll('.rs-drug')].map(b=>b.textContent);
    assert(!groupedOrders().includes('carvedilol'));
    assert(!groupedOrders().includes('furosemide'));
    d.querySelector('.rs-toggle').click();await settle();
    [...d.querySelectorAll('.rs-menu button')].find(b=>b.textContent==='All time').click();await settle();
    assert(groupedOrders().includes('carvedilol'));
    assert(groupedOrders().includes('furosemide'));
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('All three patients can open each timeline story and return to the story list',async()=>{
  for(const sample of ['eleanor','specialty-ra','oncology-crc']){
    const {w,errors}=await storyCase(sample);
    try{
      const d=w.document,selector='[aria-label^="Read my story for "]';
      const labels=[...d.querySelectorAll(selector)].map(b=>b.getAttribute('aria-label'));
      assert(labels.length);
      for(const label of labels){
        button(w,label).click();await settle();
        assert.equal(d.querySelector('#topicSel option:checked').textContent.trim(),'Read My Story');
        assert.equal(d.querySelector('.rs-heading h2').textContent,label.slice('Read my story for '.length));
        const back=d.querySelector('#sidecard .sidebar-back button');
        assert.match(back.textContent,/Back to all stories/);
        back.click();await settle();
        assert(!d.querySelector('.rs-story'));
      }
      assert.deepEqual(errors,[]);
    }finally{w.close();}
  }
});

test('Story time menu closes and keeps presets and custom dates in sync with the timeline',async()=>{
  const {w,errors}=await eleanorStoryAt();
  try{
    const d=w.document,find=s=>d.querySelector(s);
    button(w,'Read my story').click();await settle();
    const toggle=async()=>{find('.rs-toggle').click();await settle();};
    for(const close of [toggle,()=>d.body.click(),()=>d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}))]){
      await toggle();
      assert.equal(d.querySelectorAll('.rs-menu button').length,5);
      assert.equal(find('.rs-menu [aria-pressed=true]').textContent,'Last 5 years');
      await close();await settle();assert(!find('.rs-menu'));
    }
    for(const index of [0,2,3,4]){
      await toggle();
      const choice=d.querySelectorAll('.rs-menu button')[index];
      choice.click();await settle();assert(!find('.rs-menu'));
      if(index===4)break;
      assert.equal(find('.rs-period strong').textContent,choice.textContent);
      assert.equal(button(w,choice.textContent).getAttribute('aria-pressed'),'true');
      if(index===0){
        assert.match(find('.rs-story').textContent,/Nothing changed for this condition/);
        assert.doesNotMatch(find('.rs-summary').textContent,/2022/);
      }
      if(index===3)assert.match(find('.rs-story').textContent,/2021Mar●Started lisinopril/);
    }
    find('.rs-dates .htt-date-trigger').click();await settle();
    find('.rs-dates .htt-date-calendar button[aria-pressed]').click();await settle();
    assert.equal(find('.rs-period strong').textContent,'Custom dates');
    assert(d.body.textContent.includes('Timeline period: '+find('.rs-period').textContent.split(' · ')[1]));
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('Story events open existing visit, milestone and medication details',async()=>{
  const {w,errors}=await eleanorStoryAt();
  try{
    const d=w.document;
    button(w,'Read my story').click();await settle();
    for(const drug of ['carvedilol','furosemide']){
      button(w,drug).click();await settle();
      assert.match(d.querySelector('#sidecard .detail-heading h2').textContent,new RegExp('^'+drug+'$','i'));
      d.querySelector('#sidecard .sidebar-back button').click();await settle();
    }
    for(const [label,expected] of [['Hospital stay',/4 nights/],['Symptoms got worse',/May 14, 2024/],['Carvedilol',/25 mg tablet/]]){
      [...d.querySelectorAll('.rs-event')].find(b=>b.textContent.includes(label)).click();await settle();
      assert(!d.querySelector('.rs-story'));
      assert.match(d.querySelector('#sidecard').textContent,expected);
      d.querySelector('#sidecard .sidebar-back button').click();await settle();
      assert(d.querySelector('.rs-story'));
    }
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('Clinician condition summaries retain their original story sections',async()=>{
  const {w,errors}=await storyCase('eleanor',true);
  try{
    button(w,'Read their story').click();await settle();
    assert.match(w.document.querySelector('#sidecard').textContent,/How your treatment changed/);
    assert(!w.document.querySelector('.rs-story'));
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});
test('Teaching timeline draws matching lab symbols and connects each visible sample series',async()=>{
 const data={};
 for(const {resource:r} of require('../assets/cases/eleanor.json').entry)(data[r.resourceType]??=[]).push(r);
 const {dom,w,errors}=await open({data,patientRecord:data.Patient[0]});
 try{
  const d=w.document;
  for(const [name,flag] of [['NT-proBNP','high'],['Ejection fraction','low'],['Potassium','normal']]){
   const row=[...d.querySelectorAll('.tlrow')].find(el=>el.textContent.trim().startsWith(name)&&el.querySelector('.dot'));
   const points=row.querySelector('polyline').getAttribute('points').trim().split(/\s+/);
   const marks=[...row.querySelectorAll('.dot[data-lab-flag]')];
   assert(marks.length>=2);
   assert.equal(points.length,marks.length);
   if(name==='Potassium'){
    assert.deepEqual(marks.map(el=>el.dataset.labFlag),['normal','normal','normal','normal','high','high',...Array(7).fill('normal')]);
    assert.equal(new Set(points.slice(4,8).map(pt=>pt.split(',')[0])).size,4);
   }else assert(marks.every(el=>el.dataset.labFlag===flag));
   assert(marks[0].getAttribute('aria-label').includes(name));
  }
  assert(w.HTT_RECORD.patientData.labs[0].noTrend);
  button(w,'Expand all').click();await settle();
  const readings=[...d.querySelectorAll('.tlrow .dot')].map(el=>el.getAttribute('aria-label')||'');
  for(const measurement of ['Systolic blood pressure · 120 mmHg','Diastolic blood pressure · 70 mmHg'])
    assert(readings.some(label=>label.startsWith(measurement+' · Nov 10, 2026')),measurement);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('Read my story uses prescription months and skips incomplete dates in timeline prompts', async()=>{
  for(const authoredOn of ['2022-03-01','2022']){
    const data={...input,MedicationRequest:[{...input.MedicationRequest[0],authoredOn}]};
    const {dom,w,errors}=await open({data});
    try{
      button(w,'Read my story').click();await settle();
      const story=w.document.querySelector('#sidecard').textContent;
      if(authoredOn==='2022-03-01'){
        assert.match(story,/2022Mar●Prescribed example medicine A/);
      }else{
        assert.doesNotMatch(story,/Prescribed example medicine A/);
      }
      assert.deepEqual(errors,[]);
    }finally{dom.window.close();}
  }
});

for (const [sample, expected] of [
  ['specialty-ra', ['C-reactive protein', 'Erythrocyte sedimentation rate', 'ALT', 'Hemoglobin', 'White blood cell count']],
  ['oncology-crc', ['Carcinoembryonic antigen']]
]) {
  test(sample + ' connects each visible teaching result without enabling clinical comparisons', async () => {
    const data = {};
    for (const {resource} of require('../assets/cases/' + sample + '.json').entry) {
      (data[resource.resourceType] ??= []).push(resource);
    }
    const {dom, w, errors} = await open({data, patientRecord: data.Patient[0]});
    try {
      const rows = [...w.document.querySelectorAll('.tlrow')].filter(row => row.querySelector('.dot[data-lab-flag]'));
      for (const name of expected) {
        const row = rows.find(row => row.textContent.trim().startsWith(name));
        assert(row, name);
        const dots = row.querySelectorAll('.dot[data-lab-flag]');
        const points = row.querySelector('polyline').getAttribute('points').trim().split(/\s+/);
        assert(dots.length > 1);
        assert.equal(points.length, dots.length, name);
        const line = row.querySelector('polyline');
        const height = parseFloat(line.closest('svg').parentElement.style.height);
        assert.equal(line.closest('svg').getAttribute('viewBox'), '0 0 100 ' + height);
        const coords = points.map(point => point.split(',').map(Number));
        const ys = coords.map(([, y]) => y);
        assert.equal(Math.min(...ys) + Math.max(...ys), height, name);
        dots.forEach((dot, i) => {
          assert.deepEqual([parseFloat(dot.style.left), parseFloat(dot.style.top)], coords[i]);
        });
        const latest = row.querySelector('.lab-latest-value');
        assert.equal(latest.style.left, dots[dots.length - 1].style.left);
        assert.equal(parseFloat(latest.style.top), ys[ys.length - 1]);
        const lab = w.HTT_RECORD.patientData.labs.find(l => l.name.startsWith(name));
        assert(lab.noTrend && lab.demoLine);
        assert(!lab.demoGuide);
      }
      assert.deepEqual(errors, []);
    } finally { dom.window.close(); }
  });
}

test('oncology blood pressure shows systolic results and keeps unmeasured diastolic data out of result rows',async()=>{
  const data={};
  for(const {resource:r} of require('../assets/cases/oncology-crc.json').entry)(data[r.resourceType]??=[]).push(r);
  const {w,errors}=await open({data,serverUrl:'https://r4.smarthealthit.org',patientRecord:data.Patient[0]});
  try{
    const d=w.document;
    const labs=w.HTT_RECORD.patientData.labs;
    assert.equal(labs.filter(l=>l.code==='8480-6').flatMap(l=>l.vals).length,72);
    assert(!labs.some(l=>l.code==='8462-4'));
    assert([...d.querySelectorAll('.tlrow')].some(el=>el.textContent.includes('Colonoscopy')));
    d.querySelector('.test-picker-toggle').click();await settle();
    const choice=[...d.querySelectorAll('.test-picker-results .test-choice')].find(el=>el.textContent.includes('Systolic blood pressure'));
    choice.querySelector('input').click();await settle();
    assert([...d.querySelectorAll('.tlrow .dot')].some(el=>el.getAttribute('aria-label')?.includes('Systolic blood pressure · 134 mmHg')));
    let doc;
    w.HTT_HEALTH_LINK.create=async(id,sections)=>{
      doc=w.HTT_HEALTH_LINK.bundle(id,sections);return 'https://example.org/test';
    };
    button(w,'Share my health information').click();await settle();
    d.querySelector('[data-pick="tests"] button[role="checkbox"]').click();await settle();
    const preview=d.querySelector('[data-share-kind="tests"]').textContent;
    button(w,'Create my link').click();await settle();
    const table=doc.entry[0].resource.section.find(s=>s.title==='Lab results').text.div;
    for(const text of [preview,table]){
      assert.match(text,/Systolic blood pressure/);
      assert.doesNotMatch(text,/Diastolic blood pressure/);
    }
    const panel=doc.entry.find(e=>e.resource.code?.coding?.[0].code==='85354-9').resource;
    assert.equal(panel.component[1].dataAbsentReason.coding[0].code,'not-performed');
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('sample lines require the matching teaching identifier', async () => {
  const data = {};
  for (const {resource} of require('../assets/cases/specialty-ra.json').entry) {
    (data[resource.resourceType] ??= []).push(resource);
  }
  const patientRecord = {...data.Patient[0], identifier: [{...data.Patient[0].identifier[0], value:'different-case'}]};
  const {dom, w} = await open({data, patientRecord});
  try {
    const labs = w.HTT_RECORD.patientData.labs;
    assert(labs.some(l => l.noTrend && l.vals.length > 1));
    assert(!labs.some(l => l.demoLine));
  } finally { dom.window.close(); }
});

test('A dated lab marker opens the complete series with the right topic and comparison warning',async()=>{
 const data={};
 for(const {resource:r} of require('../assets/cases/eleanor.json').entry)(data[r.resourceType]??=[]).push(r);
 const {dom,w,errors}=await open({data,patientRecord:data.Patient[0]});
 try{
  const d=w.document;
  d.querySelector('[aria-label^="NT-proBNP · 840"]').click();await settle();
  const card=d.querySelector('#sidecard');
  assert.equal(d.querySelector('#topicSel').value,'tests');
  assert.equal(card.querySelector('.detail-heading h2').textContent,'NT-proBNP');
  assert.equal(card.querySelector('.detail-subtitle').textContent,'Heart strain test');
  assert.match(card.querySelector('.ms-visit').textContent,/Your result · Nov 12, 2024.*840 pg.mL▲ Above normalDone atSMART FHIR sandbox/);
  assert.doesNotMatch(card.querySelector('.ms-visit').textContent,/Normal|Visit|Previous result/);
  assert.match(card.querySelector('.lab-panel a').href,/medlineplus.gov/);
  assert.deepEqual([...card.querySelectorAll('.lab-condition')].map(n=>n.textContent),['Chronic systolic heart failure']);
  const rows=card.querySelectorAll('.lab-panel tbody tr');
  assert.equal(rows.length,10);
  assert.match(rows[0].textContent,/May 10, 2022.*1,450 ▲ Above normal/);
  assert.match(rows[9].textContent,/Nov 10, 2026.*310 ▲ Above normal/);
  assert.match(card.querySelector('tr[aria-current]').textContent,/Nov 12, 2024 · this result840/);
  assert.match(card.textContent,/Normal: 125 pg.mL or lower/);
  assert.match(card.querySelector('.lab-caution').textContent,/not be directly comparable/);
  button(w,'← Back to labs and vitals').click();await settle();
  assert(!card.querySelector('.lab-panel'));
  assert.match(card.textContent,/NT-proBNP/);
  const entry=[...card.querySelectorAll('[data-sidebar-entry]')].find(e=>e.textContent.includes('NT-proBNP')&&e.textContent.includes('310 pg/mL'));
  entry.click();await settle();
  assert.match(card.querySelector('tr[aria-current]').textContent,/Nov 10, 2026 · this result310/);
  button(w,'← Back to labs and vitals').click();await settle();
  d.querySelector('.tlrow .bar[aria-label^="Carvedilol 25"]').click();await settle();
  assert.equal(d.querySelector('#topicSel').value,'meds');
  assert(button(w,'← Back to medications'));
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('Overlapping potassium markers let patients choose the exact dated result only in that row',async()=>{
 const data={};
 for(const {resource:r} of require('../assets/cases/eleanor.json').entry)(data[r.resourceType]??=[]).push(r);
 const {dom,w,errors}=await open({data,patientRecord:data.Patient[0]});
 try{
  const d=w.document;
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
  const row=d.querySelector('[aria-label^="Potassium · 5.7"]').closest('.tlrow');
  const marks=[...row.querySelectorAll('.dot[data-lab-flag]')];
  const may=['May 8, 2024','May 10, 2024','May 14, 2024','May 21, 2024'];
  marks.forEach((mark,i)=>{
   const clustered=may.some(day=>mark.getAttribute('aria-label').includes(day));
   mark.getBoundingClientRect=()=>({left:clustered?100+i:200+i*40,top:20,width:8,height:8});
  });
  const picker=()=>d.querySelector('dialog.lab-picker');
  marks[5].click();
  const options=[...picker().querySelectorAll('button')];
  assert.deepEqual(options.map(el=>el.textContent),may.map((day,i)=>day+[5.7,5.2,4.8,4.7][i]+' mmol/L').concat('Cancel'));
  options.at(-1).click();
  assert(!picker());
  marks[5].click();
  picker().querySelector('button').click();
  await settle();
  assert(!picker());
  const detail=d.querySelector('#sidecard').textContent;
  assert.match(detail,/5\.7 mmol\/L/);
  assert(detail.includes('May 8, 2024'));
  assert.equal(d.querySelectorAll('.lab-panel tbody tr').length,10);
  button(w,'Show earlier results').click();await settle();
  assert(d.querySelectorAll('.lab-panel tbody tr').length>10);
  assert.match(d.querySelector('.lab-panel tr[aria-current]').textContent,/May 8, 2024/);
  marks[0].click();
  await settle();
  assert(!picker());
  assert(d.querySelector('#sidecard').textContent.includes('4.1 mmol/L'));
  assert(button(w,'Show earlier results'));
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('Clicking consecutive timeline results reveals each detail and keeps tall headings visible',async()=>{
 const data={};
 for(const {resource:r} of require('../assets/cases/eleanor.json').entry)(data[r.resourceType]??=[]).push(r);
 const {dom,w,errors}=await open({data,patientRecord:data.Patient[0]});
 try{
  const d=w.document, calls=[];
  let height=150,mobile=false;
  w.matchMedia=q=>({matches:q.includes('reduced-motion')||mobile&&q.includes('max-width')});
  const proto=w.HTMLElement.prototype;
  proto.getClientRects=function(){return mobile && this.closest('.pv[data-mtab="timeline"] .rcol')?[]:[{}]};
  proto.getBoundingClientRect=()=>({height});
  proto.scrollIntoView=function(options){calls.push([this,options.block,options.behavior])};
  const click=async el=>{el.click();await settle()};
  const dots=d.querySelectorAll('.dot[data-lab-flag]');
  await click(dots[0]);
  const result=d.querySelector('[data-reveal=result]');
  assert.deepEqual(calls.pop(),[result,'center','instant']);
  Object.defineProperty(result.closest('.sidescroll'),'clientHeight',{value:250});
  height=340;
  await click(dots[1]);
  assert.deepEqual(calls.pop(),[result,'start','instant']);
  height=120;mobile=true;
  const row=dots[2].closest('.tlrow');
  await click(dots[2]);
  assert.equal(calls.pop()[0],d.querySelector('#sidecard'));
  await click(d.querySelector('.mswitch button'));
  const restored=d.getElementById(row.id);
  assert(restored);
  assert.deepEqual(calls.pop(),[restored,'center','instant']);
  await click(restored.querySelectorAll('.dot[data-lab-flag]')[2]);
  assert.equal(calls.pop()[0],d.querySelector('#sidecard'));
  assert.equal(calls.length,0);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('Share navigation focuses the requested step without recentering on checkbox changes',async()=>{
 const {dom,w,errors}=await open({});
 try{
  const d=w.document,calls=[];
  w.HTMLElement.prototype.getClientRects=()=>[{}];
  w.HTMLElement.prototype.getBoundingClientRect=()=>({height:140});
  w.HTMLElement.prototype.scrollIntoView=function(options){calls.push([this,options.block])};
  button(w,'Share my health information').click();await settle();
  assert.equal(d.querySelector('[aria-current=step]').textContent,'1Choose');
  await nextStep(w);
  assert.equal(d.querySelector('[aria-current=step]').textContent,'2Check');
  d.querySelector('.flow-nav:not([hidden]) .linkbtn').click();await settle();
  assert.equal(d.activeElement.id,'share-step-1');
  d.querySelector('.htt-share-options [role=checkbox]').click();await settle();
  assert.equal(calls.length,0);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('Returning from a sidebar result restores the selected row and focus',async()=>{
 const {dom,w,errors}=await open({});
 try{
  const d=w.document,calls=[];
  w.HTMLElement.prototype.getClientRects=()=>[{}];
  w.HTMLElement.prototype.getBoundingClientRect=()=>({height:110});
  w.HTMLElement.prototype.scrollIntoView=function(options){calls.push([this,options.block])};
  const select=d.querySelector('#sidecard select');
  select.value='tests';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  const entry=()=>d.querySelectorAll('#sidecard [data-sidebar-entry]')[1];
  entry().click();await settle();
  const panel=d.querySelector('[data-reveal=result],.htt-sidebar-record-detail');
  assert.deepEqual(calls.pop(),[panel,'center']);
  panel.querySelector('button').click();await settle();
  assert.deepEqual(calls.pop(),[entry(),'center']);
  assert.equal(d.activeElement,entry());
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('Floating questions keep edits private until selected for sharing', async () => {
  const {w,dom,errors}=await open({});
  try {
    const d=w.document;
    const step=d.querySelector('#htt-visit-trigger');
    assert(!d.querySelector('#htt-visit-step'));
    let scroll;
    w.scrollTo=options=>{scroll=options;};
    assert.equal(step.getAttribute('aria-expanded'),'false');
    step.click(); await settle();
    const field=d.querySelector('#htt-visit-note');
    assert.equal(d.activeElement,field);
    assert.equal(step.getAttribute('aria-expanded'),'true');
    field.value='My hands feel stiff in the morning.';
    field.dispatchEvent(new w.Event('input',{bubbles:true})); await settle();
    assert.equal(d.querySelector('#htt-visit-privacy').textContent,
      'Saved on this device until you sign out. To show your care team, include your questions when you choose Share my health information.');
    const status=d.querySelector('.htt-header-share-button + [aria-live="polite"]');
    assert.equal(status.textContent,'');
    d.querySelector('.htt-visit-done').click(); await settle();
    assert.equal(status.textContent,'Note saved');
    assert.equal(step.getAttribute('aria-expanded'),'false');
    assert.equal(d.activeElement,step);
    assert.equal(scroll,undefined);
    assert.equal(d.querySelector('#htt-visit-note'),null);
    assert.equal(step.textContent,'Questions for my next visit · 1');
    step.click(); await settle();
    assert.equal(d.querySelector('#htt-visit-note').value,field.value);
    button(w,'Share my health information').click(); await settle();
    const preview=d.querySelector('.htt-share-preview');
    assert(!preview.textContent.includes(field.value));
    d.querySelector('[data-pick="visitPrep"] input').click(); await settle();
    assert(preview.textContent.includes('My changes and questions'));
    assert(preview.textContent.includes(field.value));
    assert.deepEqual(errors,[]);
  } finally { dom.window.close(); }
});

test('Question dialog dismisses in four ways without moving the page',async t=>{
  const {w}=await open({});
  t.after(()=>w.close());
  const d=w.document,trigger=d.querySelector('#htt-visit-trigger');
  let moved=false;
  w.scrollTo=w.HTMLElement.prototype.scrollIntoView=()=>{moved=true;};
  trigger.getBoundingClientRect=()=>({bottom:125,right:700});
  for(const close of [()=>trigger.click(),()=>d.querySelector('#htt-questions [aria-label=Close]').click(),
    ()=>d.body.click(),()=>d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}))]){
    await rememberClick(trigger);
    const panel=d.querySelector('#htt-questions');
    assert.equal(panel.style.getPropertyValue('--question-top'),'135px');
    assert(!panel.querySelector('details').open);
    close();await settle();
    assert(!d.querySelector('#htt-questions'));
    assert.equal(d.activeElement,trigger);
    assert(!moved);
  }
});

test('Saved question lines open and delete individually in What I added',async t=>{
  const {w}=await open({});
  t.after(()=>w.close());
  const d=w.document,trigger=d.querySelector('#htt-visit-trigger');
  await rememberClick(trigger);
  const field=d.querySelector('#htt-visit-note');
  field.value='my BP?\nask Dr. Liu?';
  field.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  await rememberClick(d.querySelector('.htt-visit-done'));
  assert.match(trigger.textContent,/· 2$/);
  const select=d.querySelector('#sidecard select');
  select.value='patientNotes';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  const area=d.querySelector('.additions');
  assert.match(area.textContent,/clears when you sign out/);
  assert.match(area.querySelector('.addition-text').textContent,/Ask Dr. Liu\?Added/);
  await rememberClick(area.querySelector('.addition-text'));
  assert.equal(d.querySelector('#htt-visit-note').value,'My BP?\nAsk Dr. Liu?');
  await rememberClick(trigger);
  await rememberClick(area.querySelector('.addition-delete'));
  assert.match(trigger.textContent,/· 1$/);
  assert.match(area.textContent,/My BP/);
  assert.doesNotMatch(area.textContent,/Dr. Liu/);
  await rememberClick(area.querySelector('.addition-delete'));
  assert.equal(trigger.textContent,'Questions for my next visit');
  assert.match(area.textContent,/haven’t added/);
});

test('Addition cards use licensed icons and a mobile bottom sheet',()=>{
  const icons=path.join(root,'assets/icons');
  for(const file of ['memo','sneezing_face','pill','test_tube','anatomical_heart','stethoscope'])
    assert(fs.statSync(path.join(icons,file+'_3d.png')).size>0);
  assert.match(fs.readFileSync(path.join(icons,'LICENSE-fluentui-emoji.txt'),'utf8'),/Microsoft/);
  const css=fs.readFileSync(path.join(root,'assets/app.css'),'utf8');
  assert.match(css,/\.addition-card summary\s*\{[^}]*#E6ECF1/);
  assert.match(css,/\.question-panel\s*\{[^}]*bottom:0/);
});

test('Clear visit draft requires in-page confirmation and Cancel preserves the note and selections',async()=>{
  const {w,dom,errors}=await open({});
  try {
    const d=w.document;
    const click=async selector=>{d.querySelector(selector).click();await settle();};
    await click('#htt-visit-trigger');
    const note=d.querySelector('#htt-visit-note');
    note.value='Ask about my results';
    note.dispatchEvent(new w.Event('input',{bubbles:true})); await settle();
    await click('.htt-visit-records input');
    const key='htt-views:'+encodeURIComponent('https://example.org/fhir|'+patient.id)+':visit:dol';
    const saved=w.sessionStorage.getItem(key);
    assert.equal(JSON.parse(saved).question,note.value);
    await click('#htt-clear-visit');
    assert.equal(d.querySelector('#htt-clear-question').textContent,"Clear your note and selected records? This can't be undone.");
    assert.equal(d.activeElement.textContent,'Cancel');
    await click('#htt-cancel-clear');
    assert.equal(d.querySelector('#htt-clear-question'),null);
    assert.equal(d.querySelector('#htt-visit-note').value,'Ask about my results');
    assert(d.querySelector('.htt-visit-records input').checked);
    assert.equal(w.sessionStorage.getItem(key),saved);
    await click('#htt-clear-visit');
    await click('#htt-confirm-clear');
    assert.equal(d.querySelector('#htt-visit-note').value,'');
    assert.equal(d.querySelector('.htt-visit-records input:checked'),null);
    assert.equal(w.sessionStorage.getItem(key),null);
    assert.equal(d.activeElement.id,'htt-clear-visit');
    assert.deepEqual(errors,[]);
  } finally { dom.window.close(); }
});

test('patient answers survive reload, stay scoped to the patient and export separately from the selected order',async()=>{
 const data=structuredClone(input),rx=data.MedicationRequest[0];
 rx.dosageInstruction=[{text:'1 tablet daily'}];
 rx.identifier=[{value:'secret-identifier'}];
 rx.requester={reference:'Practitioner/secret-prescriber'};
 rx.meta={source:'https://example.org/?access_token=secret-token'};
 const original=JSON.stringify(data);
 let ctx=await open({data});
 try{
   const {w}=ctx;
   w.document.querySelector('#sidecard .medication-card-button').click();await settle();
   button(w,'Taking it differently? Tell us').click();await settle();
   for(const [field,value] of [['amount','2'],['unit','tablet'],['frequency','daily']]){
     const el=w.document.querySelector('.dose-'+field);
     el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
   }
   button(w,'Save & complete review').click();await settle();
   const storedChoices={...w.sessionStorage};
   const key=Object.keys(storedChoices).find(k=>k.endsWith(':meds:dol'));
   assert.equal(JSON.parse(storedChoices[key]).conf['Example medicine A'].status,'yes');
   w.close();
   ctx=await open({data:JSON.parse(JSON.stringify(data).replaceAll('class-demo','other-demo')),
     patientRecord:{...patient,id:'other-demo'},storedChoices});
   assert.doesNotMatch(ctx.w.document.querySelector('#sidecard').textContent,/2 tablets/);
   ctx.w.close();
   ctx=await open({data,storedChoices});
   const win=ctx.w,d=win.document;
   assert.match(d.querySelector('#sidecard').textContent,/2 tablets/);
   win.HTT_RECORD.shareIdentity={synthetic:true,name:'Teaching patient',birthDate:patient.birthDate};
   let doc;
   win.HTT_HEALTH_LINK.create=async(id,sections)=>{
     doc=win.HTT_HEALTH_LINK.bundle(id,sections);return 'https://example.org/test';
   };
   button(win,'Share my health information').click();await settle();
   const preview=d.querySelector('[data-share-kind="meds"]').textContent;
   button(win,'Create my link').click();await settle();
   const get=t=>doc.entry.find(e=>e.resource.resourceType===t);
   const order=get('MedicationRequest'),report=get('MedicationStatement').resource;
   assert.equal(order.resource.status,'active');
   assert.equal(order.resource.dosageInstruction[0].text,'1 tablet daily');
   assert.equal(order.resource.subject.reference,get('Patient').fullUrl);
   assert.equal(order.resource.reasonReference[0].reference,get('Condition').fullUrl);
   assert.equal(report.informationSource.reference,get('Patient').fullUrl);
   assert.equal(report.status,'active');assert.match(report.dosage[0].text,/2 tablets/);
   assert.equal(report.derivedFrom[0].reference,order.fullUrl);
   assert.doesNotMatch(JSON.stringify(doc),/secret-|class-demo|access_token|Undated example medicine|Example glucose|Patient\//);
   const sections=get('Composition').resource.section;
   const meds=sections.find(s=>s.title==='Medication Summary');
   assert.match(meds.text.div,/1 tablet daily.*#1b7a3a">&#10003; Yes.*<br\/>2 tablets once a day.*<td>Clarify correct dose/s);
   for(const line of ['Original prescription — 1 tablet daily','Order status — Active','Patient-reported use — 2 tablets','Needs review by clinician','Patient-reported dose differs from prescription.'])
     assert(preview.includes(line),line);
   assert(!sections.some(s=>s.title==='Reported medication use'));
   assert(meds.entry.some(e=>e.reference===get('MedicationStatement').fullUrl));
   for(const section of sections){
     assert.equal(new win.DOMParser().parseFromString(section.text.div,'application/xhtml+xml').documentElement.localName,'div');
     for(const e of section.entry||[])assert(doc.entry.some(item=>item.fullUrl===e.reference));
   }
   assert.equal(JSON.stringify(data),original);assert.deepEqual(ctx.errors,[]);
 }finally{ctx.w.close();}
});

test('required IPS sections distinguish unavailable, withheld and explicitly absent records',async()=>{
 const none={...input.AllergyIntolerance[0],reaction:[],code:{coding:[{system:'http://snomed.info/sct',code:'716186003'}]},
   verificationStatus:{coding:[{code:'confirmed'}]},clinicalStatus:{coding:[{code:'active'}]}};
 for(const [fail,records,reason,message] of [
   [true,[],'unavailable','Not available. These records could not be retrieved.'],
   [false,input.AllergyIntolerance,'withheld','Patient chose not to share this section.'],
   [false,[none],'nilknown','None recorded.']
 ]){
   const {w}=await open({data:{...input,AllergyIntolerance:records},fail:fail?['AllergyIntolerance']:[]});
   try{
     let sections;
     w.HTT_RECORD.shareIdentity={synthetic:true,name:'Teaching patient'};
     w.HTT_HEALTH_LINK.create=async(id,chosen)=>{
       sections=w.HTT_HEALTH_LINK.bundle(id,chosen).entry[0].resource.section;return 'https://example.org/test';
     };
     button(w,'Share my health information').click();await settle();
     const toggle=[...w.document.querySelectorAll('[role="checkbox"]')].find(el=>el.textContent.includes('Allergies'));
     if((toggle.getAttribute('aria-checked')==='true')!==(reason==='nilknown')){toggle.click();await settle();}
     button(w,'Create my link').click();await settle();
     for(const code of ['10160-0','48765-2','11450-4'])assert.equal(sections.filter(s=>s.code.coding[0].code===code).length,1);
     const sec=sections.find(s=>s.title==='Allergies and Intolerances');
     assert.equal(sec.emptyReason.coding[0].code,reason);assert(!sec.entry);
     assert(sec.text.div.includes(message));assert(!sec.text.div.includes(reason));
   }finally{w.close();}
 }
});

test('only conflicting sources flag active versus historical orders and warn when shared',async()=>{
 const {w,d,click,sample,documents}=await identityScenario();
 try{
   const compare=w.HTT_SOURCES.medicationConflicts;
   const source=(status,key='rx:123')=>({sourceName:'Clinic',patientData:{conds:[{meds:[
     {name:'Metformin',sourceOrders:[{matchKey:key,resource:{status}}]}
   ]}]}});
   assert.equal(compare(source('active')).size,0);
   assert.equal(compare(source('active'),source('active')).size,0);
   assert.equal(compare(source('active'),source('stopped','rx:456')).size,0);
   for(const status of ['stopped','cancelled','completed','on-hold'])
     assert(compare(source('active'),source(status)).has('Metformin'));
   const order=sample.entry.find(e=>e.resource.resourceType==='MedicationRequest').resource;
   order.medicationCodeableConcept={text:'Metformin 500 mg'};order.status='stopped';
   await click('Add Riverbend Clinic (sample)');await click('Connect Riverbend Clinic');
   const select=d.querySelector('#sidecard select');
   select.value='meds';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
   assert.match(d.querySelector('#sidecard').textContent,/Medication records differ[\s\S]*SMART FHIR sandbox — Active[\s\S]*Riverbend Clinic — Stopped/);
   await click('Share my health information');
   assert.match(d.querySelector('[data-share-kind="meds"]').textContent,/Another record lists a different prescription status for this medicine/);
   await click('Create my link');
   const meds=documents[0].entry[0].resource.section.find(s=>s.title==='Medication Summary');
   const xml=new w.DOMParser().parseFromString(meds.text.div,'application/xhtml+xml');
   assert.equal(xml.querySelector('tbody tr:last-child td:last-child').textContent,'Confirm if patient should have stopped');
   assert.doesNotMatch(meds.text.div,/Needs review by clinician|Please confirm what you currently take/);
   assert.doesNotMatch(JSON.stringify(documents[0]),/Riverbend Clinic .* — Stopped|Medication records differ/);
   assert(!documents[0].entry.some(e=>e.resource.status==='stopped'));
   await click('Share my health information');
   d.querySelector('#sidecard .medication-card-button').click();await settle();
   await click('✕ No');await saveMedAnswer(w);
   assert.match(d.body.textContent,/1 medication to confirm/);
   await click('Share my health information');await click('Create my link');
   const statement=documents[1].entry.find(e=>e.resource.resourceType==='MedicationStatement');
   assert.equal(statement.resource.status,'not-taken');
   assert.match(documents[1].entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div,/<td><b>No<\/b>/);
 }finally{w.close();}
});

test('Refresh preserves unchanged answers, asks before discarding changed reviews and persists the result',async()=>{
 const data=structuredClone(input),{w}=await open({data,serverUrl:'https://r4.smarthealthit.org',
   patientRecord:{...patient,identifier:[{system:'https://health-through-time.example/synthetic',value:'test'}]}});
 try{
   w.document.querySelector('#sidecard .medication-card-button').click();await settle();
   button(w,'✕ No').click();await settle();await saveMedAnswer(w);
   const key=Object.keys(w.sessionStorage).find(k=>k.endsWith(':meds:dol'));
   const saved=w.sessionStorage.getItem(key);
   let prompts=0;
   w.confirm=()=>++prompts===2;
   const refresh=async()=>{button(w,'Refresh').click();await settle();};
   await refresh();assert.equal(prompts,0);assert.equal(w.sessionStorage.getItem(key),saved);
   data.MedicationRequest[0]={...data.MedicationRequest[0],dosageInstruction:[{text:'Changed directions'}]};
   await refresh();assert.equal(prompts,1);assert.equal(w.sessionStorage.getItem(key),saved);
   button(w,'Try again').click();await settle();assert.equal(prompts,2);assert.equal(w.sessionStorage.getItem(key),null);
 }finally{w.close();}
});

test('selected FHIR graph keeps referenced products and chosen panel components in the originating clinic',async()=>{
 const {w}=await open();
 try{
   const product={resourceType:'Medication',id:'product1',code:{text:'Original product'}};
   const request={...input.MedicationRequest[0],medicationReference:{reference:'Medication/product1'}};
   delete request.medicationCodeableConcept;
   const panel={resourceType:'Observation',id:'panel',subject:request.subject,status:'final',component:[
     {code:{text:'chosen'},valueQuantity:{value:14,unit:'mg'},referenceRange:[{low:{value:13}}]},
     {code:{text:'unselected'}}]};
   panel.performer=[{reference:'Organization/private-lab',identifier:{value:'private-number'},display:'North Lab'},
     {identifier:{value:'private-only'}},{reference:'Organization/unnamed'}];
   const source={uri:'https://example.org',medications:[product],identifiers:[patient.id]};
   const rows=(resource,component)=>[{name:resource.resourceType,sources:()=>[{resource,component}]}];
   const sections=[
     {kind:'meds',source:()=>source,rows:rows(request)},
     {kind:'tests',label:'Tests',source:()=>source,rows:rows(panel,panel.component[0])},
     {kind:'conds',source:()=>({uri:'urn:htt:riverbend'}),rows:rows(input.Condition[0])},
     {kind:'visitPrep',label:'Questions for my next visit',rows:[{name:'Question only',sources:()=>[{resource:input.Immunization[0]}]}]}
   ];
   const doc=w.HTT_HEALTH_LINK.bundle({name:'Demo'},sections);
   const get=t=>doc.entry.find(e=>e.resource.resourceType===t);
   const order=get('MedicationRequest').resource;
   assert.equal(order.medicationReference.reference,get('Medication').fullUrl);
   assert.equal(get('Medication').resource.code.text,'Original product');
   assert.equal(get('Condition').resource.meta.source,'urn:htt:riverbend');
   assert(!order.reasonReference);
   assert(!get('Immunization'));assert.match(JSON.stringify(doc),/Question only/);
   assert.deepEqual(JSON.parse(JSON.stringify(get('Observation').resource.component)),[panel.component[0]]);
   assert.equal(panel.component.length,2);
   assert.deepEqual(JSON.parse(JSON.stringify(get('Observation').resource.performer)),[{display:'North Lab'}]);
   assert.doesNotMatch(JSON.stringify(doc),/private-lab|private-number|private-only|Organization\/unnamed/);
   assert.equal(panel.performer[0].reference,'Organization/private-lab');
   panel.performer=[{display:patient.id}];
   assert.throws(()=>w.HTT_HEALTH_LINK.bundle({name:'Demo'},sections),/Patient identifier/);
 }finally{w.close();}
});

test('Eleanor and Riverbend have matching atorvastatin strengths with conflicting statuses',async()=>{
 const {w,sample}=await identityScenario();
 try{
   const snapshot=bundle=>{
     const records=bundle.entry.map(e=>e.resource);
     return w.HTT_FHIR.mapRecord(records.find(r=>r.resourceType==='Patient'),{
       MedicationRequest:records.filter(r=>r.resourceType==='MedicationRequest')
     },'https://example.org/fhir');
   };
   const primary=snapshot(require('../assets/cases/eleanor.json')),clinic=snapshot(sample);
   primary.sourceName='SMART FHIR sandbox';clinic.sourceName='Riverbend Clinic (sample)';
   const matches=w.HTT_SOURCES.medicationConflicts(primary,clinic);
   assert(matches.has('Atorvastatin 40 MG Oral Tablet'));
   assert.equal(matches.get('Atorvastatin 40 MG Oral Tablet').size,2);
 }finally{w.close();}
});

test('a shared diagnosis includes and references only its most recent Condition update',async()=>{
 const {w}=await open();
 try{
   const updates=['2025-01-02','2026-03-12','2024-05-01',undefined].map((recordedDate,i)=>({
     resource:{...input.Condition[0],id:'update-'+i,recordedDate}
   }));
   const row={name:'Type 2 diabetes',sources:()=>updates};
   const doc=w.HTT_HEALTH_LINK.bundle({name:'Demo'},[{kind:'conds',rows:[row]}]);
   const conditions=doc.entry.filter(e=>e.resource.resourceType==='Condition');
   assert.equal(conditions.length,1);
   assert.equal(conditions[0].resource.recordedDate,'2026-03-12');
   const problems=doc.entry[0].resource.section.find(s=>s.title==='Problems');
   assert.equal(problems.entry.length,1);
   assert.equal(problems.entry[0].reference,conditions[0].fullUrl);
   assert.match(problems.text.div,/Type 2 diabetes/);
   assert.equal(updates.length,4);
 }finally{w.close();}
});

test('Riverbend reconnects from a fresh read on reload, restores the warning and stays removed after removal',async()=>{
 const resources=require('../assets/cases/eleanor.json').entry.map(e=>e.resource);
 const patientRecord=resources[0],data={MedicationRequest:resources.filter(r=>r.resourceType==='MedicationRequest')};
 let reads=0;
 const readRiverbend=()=>{reads++;return structuredClone(require('../assets/cases/riverbend.json'));};
 const reload=storedChoices=>open({patientRecord,data,serverUrl:'https://r4.smarthealthit.org',readRiverbend,storedChoices});
 let {w}=await reload();
 const sources=async()=>{
   const el=w.document.querySelector('#sidecard select');
   el.value='sources';el.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
 };
 try{
   const key='htt-views:'+w.HTT_RECORD.storageId+':riverbend';
   await sources();
   button(w,'Add Riverbend Clinic (sample)').click();await settle();
   assert.equal(w.sessionStorage.getItem(key),null);
   button(w,'Connect Riverbend Clinic').click();await settle();
   assert.equal(w.sessionStorage.getItem(key),'1');
   const saved={...w.sessionStorage};
   assert.doesNotMatch(JSON.stringify(saved),/riverbend-884|Atorvastatin|MedicationRequest/);
   const before=reads;
   w.close();({w}=await reload(saved));
   assert.equal(reads,before+1);
   assert.match(w.document.querySelector('#sidecard').textContent,/Medication records differ[\s\S]*Riverbend Clinic — Stopped/);
   await sources();
   button(w,'Remove Riverbend Clinic').click();await settle();
   assert.equal(w.sessionStorage.getItem(key),null);
   const removed={...w.sessionStorage};
   w.close();({w}=await reload(removed));
   assert.equal(reads,before+1);
   await sources();assert(button(w,'Add Riverbend Clinic (sample)'));
 }finally{w.close();}
});

test('Riverbend is scoped to the selected patient and rechecks identity before restoring',async()=>{
 const patientRecord=require('../assets/cases/eleanor.json').entry[0].resource;
 const serverUrl='https://r4.smarthealthit.org';
 const key='htt-views:'+encodeURIComponent(serverUrl+'|'+patientRecord.id)+':riverbend';
 const storedChoices={[key]:'1'};
 let reads=0;
 const readRiverbend=()=>{
   reads++;
   const clinic=structuredClone(require('../assets/cases/riverbend.json'));
   clinic.entry[0].resource.birthDate='1958-01-01';
   return clinic;
 };
 for(const same of [false,true]){
   const record=same?patientRecord:{...patientRecord,id:'htt-complex-care-patient'};
   const {w}=await open({data:{},patientRecord:record,serverUrl,storedChoices,readRiverbend});
   try{
     assert(w.HTT_RECORD.loadExample);
     assert.equal(reads,same?1:0);
     assert.equal(w.sessionStorage.getItem(key),same?null:'1');
     const el=w.document.querySelector('#sidecard select');
     el.value='sources';el.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
     assert(!button(w,'View Riverbend Clinic (sample)'));
     if(same)assert.match(w.document.querySelector('#sidecard').textContent,/don’t match/);
   }finally{w.close();}
 }
});

test('historical orders are absent from the share picker and IPS',async()=>{
 const rx=input.MedicationRequest[0];
 const past=(id,name,status)=>({...rx,id,status,medicationCodeableConcept:{text:name},
   dosageInstruction:[{text:'1 tablet daily',timing:{repeat:{boundsPeriod:{end:'2024-06-01'}}}}]});
 const records=[rx,past('rx-old','Older medicine 20 mg','completed'),past('rx-private','Private medicine 5 mg','cancelled')];
 const before=JSON.stringify(records);
 const {w,errors}=await open({data:{MedicationRequest:records}});
 try{
   const d=w.document,click=async el=>{assert(el);el.click();await settle();};
   const docs=[];
   w.HTT_RECORD.shareIdentity={synthetic:true,name:'Example'};
   w.HTT_HEALTH_LINK.create=async(id,sections)=>{
     docs.push(w.HTT_HEALTH_LINK.bundle(id,sections));
     return 'https://example.org/preview';
   };
   await click(button(w,'Share my health information'));
   assert(!d.querySelector('[data-pick="pastMeds"],[data-share-kind="pastMeds"]'));
   await click(button(w,'Create my link'));
   assert.doesNotMatch(JSON.stringify(docs[0]),/Older medicine|Private medicine|Past medications|2024-06-01/);
   assert.equal(docs[0].entry.filter(e=>e.resource.resourceType==='MedicationRequest').length,1);
   assert.equal(JSON.stringify(records),before);assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('Riverbend stopped order flags only the shared current order',async()=>{
 const patientRecord=require('../assets/cases/eleanor.json').entry[0].resource;
 const rx={...input.MedicationRequest[0],subject:{reference:'Patient/'+patientRecord.id},
   medicationCodeableConcept:{text:'Atorvastatin 40 MG Oral Tablet'}};
 const readRiverbend=()=>structuredClone(require('../assets/cases/riverbend.json'));
 const {w,errors}=await open({patientRecord,serverUrl:'https://r4.smarthealthit.org',data:{MedicationRequest:[rx]},readRiverbend});
 try{
   const d=w.document,click=async el=>{assert(el);el.click();await settle();};
   const select=d.querySelector('#sidecard select');
   select.value='sources';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
   await click(button(w,'Add Riverbend Clinic (sample)'));await click(button(w,'Connect Riverbend Clinic'));
   let doc;
   w.HTT_HEALTH_LINK.create=async(id,sections)=>{
     doc=w.HTT_HEALTH_LINK.bundle(id,sections);return 'https://example.org/test';
   };
   await click(button(w,'Share my health information'));
   assert(!d.querySelector('[data-pick="pastMeds"]'));
   assert.match(d.querySelector('.htt-share-preview').textContent,/Another record lists a different prescription status/);
   await click(button(w,'Create my link'));
   const section=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary');
   assert.match(section.text.div,/Atorvastatin.*Confirm if patient should have stopped/);
   assert.doesNotMatch(section.text.div,/Past medications|Please confirm what you currently take/);
   const meds=doc.entry.filter(e=>e.resource.resourceType==='MedicationRequest');
   assert.equal(meds.length,1);
   assert.equal(meds[0].resource.status,'active');
   assert.doesNotMatch(JSON.stringify(doc),/Metformin|riverbend-884|eds-complex-care-patient|access_token/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('IPS medication answers, origins and clinician actions are concise and prioritized',async()=>{
 const {w}=await open();
 try{
   const active={status:'active'};
   const rows=[
     {name:'A',patientEntered:true,directions:'1 & 2',answer:active},
     {name:'B',answer:{status:'not-taken'},differentDose:true},
     {name:'C',answer:{status:'unknown'},duplicateMedicine:'c'},
     {name:'D',multipleStrengths:true,duplicateMedicine:'d'},
     {name:'E'},
     {name:'F',answer:active,fills:[{gap:true,date:'2025-01-01',days:30}]}
   ];
   const sections=[{kind:'meds',rows,clinic:'North',retrievedAt:'2026-01-01T10:00:00Z'},
     {kind:'meds',rows:[{name:'G'}],clinic:'South',retrievedAt:'2026-01-02T10:00:00Z'}];
   const doc=w.HTT_HEALTH_LINK.bundle({name:'Example'},sections);
   const html=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
   assert.doesNotMatch(html,/Listed in alphabetical order|Retrieved|#fde2dc|#a3261b/);
   const xml=new w.DOMParser().parseFromString(html,'application/xhtml+xml');
   const cells=name=>[...xml.querySelectorAll('tbody tr')].find(tr=>tr.querySelector('b').textContent===name).children;
   assert.equal(cells('A').length,4);
   assert.match(cells('A')[0].innerHTML,/<b[^>]*>A<\/b><br[^>]*>1 &amp; 2/);
   assert.equal(cells('A')[1].textContent,'✓ Yes');
   assert.equal(cells('A')[2].textContent,'Fill data unavailable');
   assert.equal(cells('A')[3].textContent,'Patient entered');
   assert.equal(cells('B')[1].querySelector('b').textContent,'No');
   assert.equal(cells('B')[4].textContent,'Confirm if patient should have stopped');
   assert.equal(cells('C')[1].querySelector('b').textContent,'Unsure');
   assert.equal(cells('C')[4].textContent,'Confirm which c order is current');
   assert.equal(cells('D')[4].textContent,'Confirm the total dose with patient');
   assert.equal(cells('E')[1].querySelector('span').textContent,'Not answered');
   assert.equal(cells('E')[4].textContent,'Confirm with patient');
   assert.equal(cells('F')[4].textContent,'Overdue refill');
   assert.match(cells('F')[2].innerHTML,/#c62828;font-weight:bold">Jan 1, 2025/);
   assert.doesNotMatch(JSON.stringify(doc),/Needs review by clinician|Please confirm what you currently take|Confirm which d order/);
 }finally{w.close();}
});

test('brand and generic review stays visible and counted after medication answers, with offline fallback',async()=>{
 const {generic,brand,order,rxnav}=require('./rxnav-fixture.js');
 for(const online of [true,false]){
   const data={MedicationRequest:[order(generic),order(brand)]};
   const {w,errors}=await open({data,readRxNav:url=>{if(!online)throw Error('offline');return rxnav(url);}});
   try{
     const d=w.document;
     const cards=()=>[...d.querySelectorAll('#sidecard .medication-card')];
     assert.equal(cards().length,2);
     for(const card of cards())assert.equal(card.textContent.includes('Possibly the same medicine (brand and generic)'),online);
     cards()[0].querySelector('.medication-card-button').click();await settle();
     button(w,'✕ No').click();await settle();await saveMedAnswer(w);
     assert(d.body.textContent.includes(online?'2 medications to confirm':'1 medication to confirm'));
     assert.deepEqual(errors,[]);
   }finally{w.close();}
 }
});

test('a connected clinic with stopped Lipitor flags active atorvastatin on the sidebar and preview',async()=>{
 const {generic,brand,order,rxnav}=require('./rxnav-fixture.js');
 const patientRecord=require('../assets/cases/eleanor.json').entry[0].resource;
 const data={MedicationRequest:[{...order(generic),subject:{reference:'Patient/'+patientRecord.id}}]};
 const readRiverbend=()=>{
   const sample=structuredClone(require('../assets/cases/riverbend.json'));
   const stopped=sample.entry.find(e=>e.resource.resourceType==='MedicationRequest'&&e.resource.status==='stopped');
   stopped.resource.medicationCodeableConcept=order(brand).medicationCodeableConcept;
   return sample;
 };
 const {w,errors}=await open({data,patientRecord,serverUrl:'https://r4.smarthealthit.org',readRiverbend,readRxNav:rxnav});
 try{
   const d=w.document,click=async name=>{button(w,name).click();await settle();};
   const topic=async value=>{
     const select=d.querySelector('#sidecard select');
     select.value=value;select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
   };
   await topic('sources');await click('Add Riverbend Clinic (sample)');await click('Connect Riverbend Clinic');
   await topic('meds');
   const side=d.querySelector('#sidecard').textContent;
   assert.match(side,/Medication records differ[\s\S]*SMART FHIR sandbox — Active[\s\S]*Riverbend Clinic — Stopped/);
   assert(side.includes('Possibly the same medicine (brand and generic)'));
   await click('Share my health information');
   const preview=d.querySelector('.htt-share-preview').textContent;
   assert.match(preview,/Another record lists a different prescription status for this medicine/);assert.doesNotMatch(preview,/Lipitor/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('release durations and dosage forms leave all ingredients visible from timeline to IPS', async()=>{
  const products=[
    ['24 HR Donepezil hydrochloride 10 MG / Memantine hydrochloride 28 MG Extended Release Oral Capsule','Donepezil / memantine'],
    ['12 HR Cetirizine hydrochloride 5 MG / Pseudoephedrine hydrochloride 120 MG Extended Release Oral Tablet','Cetirizine / pseudoephedrine']
  ];
  const MedicationRequest=products.map(([text],i)=>({...input.MedicationRequest[0],id:'combo-'+i,
    authoredOn:'2025-02-01',medicationCodeableConcept:{text}}));
  const {w,errors}=await open({data:{...input,MedicationRequest}});
  try {
    const d=w.document;
    for(const [original,label] of products){
      const card=d.querySelector('[data-medication-name="'+original+'"]');
      assert.equal(card.querySelector('.medication-name').textContent,label);
      const [duration,first,second,form]=original.match(/^\d+ HR|\d+ MG|Tablet|Capsule/g);
      for(const part of [duration,first,second,form])assert.ok(card.textContent.toLowerCase().includes(part.toLowerCase()));
      assert.ok([...d.querySelectorAll('.tlrow')].some(row=>row.textContent.includes(label)));
    }
    let doc;
    w.HTT_RECORD.shareIdentity={synthetic:true,name:'Example'};
    w.HTT_HEALTH_LINK.create=async(id,sections)=>{
      doc=w.HTT_HEALTH_LINK.bundle(id,sections);
      return 'https://example.org/test';
    };
    button(w,'Share my health information').click();
    await settle();
    const preview=d.querySelector('[data-share-kind="meds"]');
    for(const [,label] of products) assert.ok([...preview.querySelectorAll('strong')].some(el=>el.textContent===label));
    button(w,'Create my link').click();
    await settle();
    const narrative=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
    for(const [original] of products){
      assert.ok(narrative.includes('<b>'+original.replaceAll(' MG',' mg').replace('Oral Tablet','tablet').replace('Oral Capsule','capsule')+'</b>'));
      assert.ok(doc.entry.some(e=>e.resource.medicationCodeableConcept?.text===original));
    }
    assert.deepEqual(errors,[]);
  } finally { w.close(); }
});

test('patient record controls share one notice and only show relevant details',async()=>{
  for(const options of [{},{fail:['Condition']},{fixtureOnly:true}]){
    const {w}=await open(options);
    try {
      const d=w.document, notice=()=>d.querySelector('.htt-patient-notice');
      assert.equal(d.querySelector('.htt-tight-header .htt-inline-records'),null);
      assert.equal(!!notice().querySelector('.refresh-now'),!options.fixtureOnly);
      if(!options.fixtureOnly) {
        assert.match(notice().querySelector('.htt-record-retrieved').textContent,/Records retrieved: [A-Z][a-z]{2} [1-9]\d?, \d{4} at /);
        assert.ok(notice().querySelector('.refresh-now + [role="status"]'));
      } else assert.equal(notice().querySelector('.htt-record-retrieved'),null);
      const toggle=notice().querySelector('.htt-notice-toggle');
      assert.equal(toggle.textContent,'About your records');
      assert.equal(toggle.getAttribute('aria-controls'),'htt-notice-details');
      toggle.click(); await settle();
      assert.match(notice().textContent,/See connected records/);
      assert.doesNotMatch(notice().textContent,/Forget my saved answers/);
      assert.doesNotMatch(d.body.textContent,/Medication bars estimate supply|Some information may be missing or incorrect/);
      assert.equal(notice().textContent.includes('Some record sections are unavailable'),!!options.fail);
    } finally { w.close(); }
  }
});

test('patient header aligns the name with the actions and emphasizes only reminders',async()=>{
  const {w}=await open();
  try{
    const d=w.document, css=d.createElement('style');
    css.textContent=fs.readFileSync(path.join(root,'assets/app.css'),'utf8');
    d.head.append(css);
    const style=selector=>w.getComputedStyle(d.querySelector(selector));
    const header=d.querySelector('.htt-tight-header .htt-compact-header');
    assert(header.querySelector(':scope > .htt-header-identity + .htt-compact-header-bottom'));
    assert(header.querySelector('.htt-compact-share-cell + .htt-patient-notice'));
    assert.equal(style('.htt-header-identity').alignSelf,'flex-start');
    assert(header.querySelector('.htt-header-identity > :first-child > h1'));
    assert.equal(header.querySelector('.htt-header-identity > span[aria-hidden=true]'),null);
    assert.equal(style('.htt-compact-header-bottom').gap,'10px');
    assert.equal(style('.htt-patient-notice').gap,'6px');
    assert.equal(style('.htt-notice-message').fontWeight,'500');
    assert.equal(style('.htt-attention-line strong').fontWeight,'700');
    assert.equal(style('.htt-header-identity h1 + div > span').fontWeight,'500');
    // jsdom does not evaluate viewport queries. Exercise the phone rules explicitly.
    const mobile=d.createElement('style');
    mobile.textContent=Array.from(css.sheet.cssRules)
      .filter(rule=>rule.media&&/max-width:\s*760px/.test(rule.conditionText))
      .flatMap(rule=>Array.from(rule.cssRules,r=>r.cssText)).join('\n');
    d.head.append(mobile);
    assert.equal(style('.htt-tight-header .htt-compact-header').flexWrap,'wrap');
    assert.equal(style('.htt-compact-header-bottom').alignItems,'flex-start');
    assert.equal(style('.htt-patient-notice').justifyItems,'start');
    assert.equal(style('.htt-notice-line').justifyContent,'flex-start');
  }finally{w.close();}
});

test('medication review appears under the patient name while other reminders follow the controls',async()=>{
  for(const options of [{data:{}},{},{fixtureOnly:true}]){
    const {w}=await open(options);
    try {
      const d=w.document, stack=d.querySelector('.htt-patient-notice');
      assert.equal(d.querySelector('.htt-notice-icon,.htt-review-attention-banner'),null);
      assert(d.querySelector('.htt-header-share-button').compareDocumentPosition(stack)&4);
      if(!options.fixtureOnly)assert(stack.firstElementChild.matches('.htt-record-retrieved'));
      assert.match(stack.querySelector('.htt-notice-line').textContent,/Some of your health information may not appear\.About your records/);
      const actions=()=>[...stack.querySelectorAll('.htt-notice-line ~ .htt-attention-line button')].map(b=>b.textContent);
      assert.deepEqual(actions(),options.fixtureOnly?['Answer →','Sign in →']:[]);
      const reminder=d.querySelector('.htt-header-identity > .htt-attention-line');
      assert.equal(!!reminder,!options.data);
      if(reminder){
        assert(reminder.previousElementSibling.querySelector('h1'));
        assert.match(reminder.textContent,/medications? to confirm/);
        assert.equal(reminder.querySelector('button').textContent,'Review →');
      }
      if(options.fixtureOnly){
        stack.querySelector('.htt-attention-line:last-child button').click();await settle();
        assert.match(d.querySelector('#sidecard').textContent,/Westside Pharmacy/);
      }
    } finally {w.close();}
  }
  const css=fs.readFileSync(path.join(root,'assets/app.css'),'utf8');
  assert.match(css,/\.htt-attention-line button\s*\{\s*background: var\(--review-bg\)/);
});

test('record details float over the page and restore focus on dismissal',async()=>{
  const {w}=await open();
  try {
    const d=w.document,toggle=d.querySelector('.htt-notice-toggle'),details=d.querySelector('#htt-notice-details');
    const css=d.createElement('style');
    css.textContent=fs.readFileSync(path.join(root,'assets/app.css'),'utf8');
    d.head.append(css);
    for(const close of [
      ()=>details.querySelector('[aria-label="Close"]').click(),
      ()=>toggle.click(),()=>d.body.click(),
      ()=>d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}))
    ]){
      toggle.click();await settle();
      assert.equal(w.getComputedStyle(details).position,'absolute');
      assert.match(details.textContent,/What you add won't change your medical records.*This app can only show.*Your answers and notes.*See connected records/);
      details.querySelector('button').focus();
      close();await settle();
      assert.equal(toggle.getAttribute('aria-expanded'),'false');
      assert.equal(details.textContent,'');
      assert.equal(d.activeElement,toggle);
    }
  } finally {w.close();}
});

test('clinician header keeps its original records row and explanation',async()=>{
  const {w}=await open({clinician:true});
  try {
    const d=w.document;
    assert.equal(d.querySelector('.htt-patient-notice'),null);
    assert.ok(d.querySelector('.htt-review-attention-banner'));
    assert.ok(d.querySelector('.htt-tight-header .htt-inline-records .refresh-now'));
    d.querySelector('.htt-record-toggle').click(); await settle();
    const text=d.querySelector('#htt-record-explanation-body').textContent;
    assert.match(text,/Sandbox records · Medication bars estimate supply/);
    assert.match(text,/Data exchange limitations may result in incomplete or inaccurate information/);
  } finally { w.close(); }
});

test('one header divider remains with or without medications to confirm', async () => {
  for (const data of [input, {}]) {
    const {w} = await open({data});
    try {
      const d = w.document;
      assert.equal(d.querySelectorAll('.htt-top-divider').length, 1);
      assert.equal(/medications? to confirm/i.test(d.body.textContent), data === input);
    } finally { w.close(); }
  }
});

for(const [field,expected] of [
  [{deceasedDateTime:'2019-07-01'},'Passed away 07/01/2019 · age 94'],
  [{deceasedBoolean:true},'Deceased']
]){
  test(Object.keys(field)[0]+' shows medication records without asking about current use',async()=>{
    const patientRecord={...patient,birthDate:'1924-07-02',...field};
    const {w,errors}=await open({patientRecord});
    try{
      const d=w.document;
      assert.ok(d.body.textContent.includes(expected));
      assert.equal(d.querySelector('.htt-attention-line,.htt-review-attention-banner,.htt-sidebar-add-med,.htt-add-button'),null);
      assert.equal(d.querySelectorAll('.htt-top-divider').length, 1);
      assert.ok(d.querySelector('#sidecard').textContent.includes("These are the medication records on file. This person's record shows they have passed away."));
      assert.ok([...d.querySelectorAll('.tlrow')].some(row=>row.textContent.includes('Example medicine A')));
      const card=d.querySelector('#sidecard .medication-card-button');
      assert.match(card.textContent,/Active order/);
      card.click();
      await settle();
      assert.match(d.querySelector('#sidecard').textContent,/Where this came from.*Prescription/s);
      assert.doesNotMatch(d.body.textContent,/medications? to confirm|Are you taking|Do you take|Confirmed by you\?/i);
      assert.deepEqual(errors,[]);
    } finally { w.close(); }
  });
}

test('deceasedBoolean false keeps the usual medication review',async()=>{
  const {w}=await open({patientRecord:{...patient,deceasedBoolean:false}});
  try{
    assert.match(w.document.body.textContent,/1 medication to confirm/);
    assert.doesNotMatch(w.document.body.textContent,/Deceased|shows they have passed away/);
  } finally { w.close(); }
});

test('IPS names medication and lab records not shared at sign-in',async()=>{
  const {w,errors}=await open({data:input,beforeStart(win){
    const ready=win.FHIR.oauth2.ready;
    win.FHIR.oauth2.ready=async()=>{
      const client=await ready();
      client.state.tokenResponse={scope:'patient/Patient.read patient/MedicationRequest.read patient/Observation.read'};
      return client;
    };
  }});
  try{
    w.HTT_RECORD.shareIdentity={synthetic:true,name:'Demo patient'};
    let doc;
    w.HTT_HEALTH_LINK.create=async(id,sections)=>{
      doc=w.HTT_HEALTH_LINK.bundle(id,sections);return 'https://example.org/test';
    };
    button(w,'Share my health information').click();await settle();
    w.document.querySelector('[data-pick="tests"] button[role="checkbox"]').click();await settle();
    button(w,'Create my link').click();await settle();
    const meds=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary');
    assert(meds.text.div.includes('<b>SMART FHIR sandbox:</b> Pharmacy fills and doses given in the clinic weren&apos;t shared, so some may be missing. This doesn&apos;t mean there are none.'));
    const labs=doc.entry[0].resource.section.find(s=>s.title==='Lab results');
    assert(labs.text.div.includes('<b>SMART FHIR sandbox:</b> Test reports (such as imaging and heart test reports) weren&apos;t shared'));
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('Record availability separates skipped searches, failed requests and empty results',async()=>{
  const {w,requests,errors}=await open({data:{Condition:input.Condition},fail:['Encounter'],beforeStart(win){
    const ready=win.FHIR.oauth2.ready;
    win.FHIR.oauth2.ready=async()=>{
      const client=await ready();
      client.state.tokenResponse={scope:'launch/patient patient/Patient.read patient/Condition.read user/Encounter.rs patient/Immunization.r'};
      return client;
    };
  }});
  try {
    const expected=['Condition','Encounter','Immunization'];
    assert.deepEqual(requests.map(r=>r.url.split('?')[0]).sort(),expected);
    const snapshot=w.HTT_RECORD;
    assert(snapshot.unavailable.includes('Observation'));
    assert(snapshot.unavailable.includes('Encounter'));
    assert(!snapshot.unavailable.includes('Immunization'));
    assert(snapshot.availabilityMessages.includes("Lab results and vital signs (Observation): not shared with this app. Access wasn't granted at sign-in."));
    assert(snapshot.availabilityMessages.includes("Visits (Encounter): couldn't load. The request failed. Try Refresh."));
    assert(snapshot.availabilityMessages.includes('Health conditions (Condition): 1 record returned.'));
    assert(snapshot.availabilityMessages.includes('Vaccines (Immunization): 0 records returned.'));
    button(w,'Refresh').click();await settle();
    assert.deepEqual(requests.slice(3).map(r=>r.url.split('?')[0]).sort(),expected);
    assert.deepEqual(errors,[]);
  } finally {w.close();}
});

test('failed searches name missing data above the timeline, on the cards and in the source pill',async()=>{
  const fail=['Observation'];
  const {w,errors}=await open({fail});
  try {
    const d=w.document;
    assert.equal(d.querySelector('.htt-load-notice').textContent,"We couldn't load your lab results and vital signs. What you see may be incomplete. Select Refresh to try again.");
    assert.equal(d.querySelector('.htt-floating-sources-warning').textContent,'1 record type unavailable');
    assert.equal(d.querySelector('[id^="card-"] .htt-load-error').textContent,"Couldn't load lab results and vital signs");
    assert.match(d.body.textContent,/medication to confirm/);
    assert.match(d.body.textContent,/Add a note under any card/);
    fail.length=0;
    button(w,'Refresh').click();await settle();
    assert.equal(d.querySelector('.htt-load-notice,.htt-floating-sources-warning,.htt-load-error'),null);
    assert.deepEqual(errors,[]);
  } finally {w.close();}
});

test('multiple failed searches use a plural count and successful empty searches have no warning',async()=>{
  for(const fail of [['Observation','Encounter'],[]]){
    const {w,errors}=await open({data:{Condition:input.Condition},fail});
    try{
      const d=w.document;
      if(fail.length){
        assert.equal(d.querySelector('.htt-floating-sources-warning').textContent,'2 record types unavailable');
        assert.match(d.querySelector('.htt-load-notice').textContent,/visits/);
        assert.equal(d.querySelectorAll('.htt-load-error').length,2);
      }else assert.equal(d.querySelector('.htt-load-notice,.htt-floating-sources-warning,.htt-load-error'),null);
      assert.deepEqual(errors,[]);
    } finally {w.close();}
  }
});

test('no condition cards offers the existing note form and saves an unassigned note',async()=>{
  const {w,errors}=await open({data:{}});
  try{
    const d=w.document;
    w.scrollBy=()=>{};
    assert.match(d.body.textContent,/Think a health condition is missing\? Add it here so your care team can review it\./);
    assert.doesNotMatch(d.body.textContent,/Add a note under any card/);
    button(w,'Add a note').click();await settle();
    const form=d.querySelector('#standalone-note .htt-contribution-form');
    const name=form.querySelector('input[type=text]');
    name.value='Example missing condition';
    name.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
    form.querySelector('.htt-date-trigger').click();await settle();
    form.querySelector('.htt-date-calendar button[aria-pressed]').click();await settle();
    button(w,'Save information').click();await settle();
    assert.equal(d.querySelector('.htt-contribution-form'),null);
    const select=d.querySelector('option[value=patientNotes]').parentElement;
    select.value='patientNotes';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
    assert.match(d.querySelector('#sidecard').textContent,/Example missing condition/);
    assert.deepEqual(errors,[]);
  } finally {w.close();}
});

test('timeline label ends today for the current month and at month end otherwise',async()=>{
  const today=new Date(), year=today.getFullYear()+1;
  for(const [data,end] of [[{},today],[{Observation:[{...input.Observation[0],effectiveDateTime:year+'-12-01'}]},new Date(year,11,31)]]){
    const {w}=await open({data});
    try{
      const period=w.document.querySelector('#app').textContent.split('Timeline period:')[1];
      assert.ok(period.trim().split(' – ')[1].startsWith(end.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})));
    } finally {w.close();}
  }
});

test('401 during Refresh offers same-tab SMART sign-in and restores work only for the matching patient and server',async()=>{
  const base='htt-views:'+encodeURIComponent('https://example.org/fhir|'+patient.id);
  const {w,errors}=await open();
  let storedChoices;
  try{
    const work={
      [base]:JSON.stringify({dol:[{id:'saved',name:'My saved view',sel:['cond:condition-diabetes'],from:2020*12,to:2026*12}]}),
      [base+':visit:dol']:JSON.stringify({question:'Question before expiry'}),
      [base+':meds:dol']:JSON.stringify({version:1,conf:{'Example medicine A':{status:'yes'}},
        pedit:{'Example medicine A':{dose:'2 tablets daily',status:'active'}},added:[],
        allergyReviews:{[w.HTT_RECORD.allergies[0].id]:{allergen:'yes',reaction:'yes'}}})
    };
    for(const [key,value] of Object.entries(work))w.sessionStorage.setItem(key,value);
    const client=await w.FHIR.oauth2.ready();
    // Use the client that backs the mounted snapshot.
    const request=client.request;
    let attempts=0;
    client.request=async(options,opts)=>{
      if(options.url.startsWith('MedicationRequest?')){
        attempts++;
        throw Object.assign(Error('Unauthorized'),{status:401});
      }
      return request(options,opts);
    };
    let settings;
    w.FHIR.oauth2.authorize=async options=>{settings=options;};
    button(w,'Refresh').click();await settle();
    assert.equal(attempts,1);
    const dialog=w.document.querySelector('dialog');
    assert.equal(dialog.querySelector('h2').textContent,'Your sign-in expired');
    assert.equal(dialog.querySelector('p').textContent,'For your security, sign-ins last a limited time. Your answers and questions are still saved in this tab.');
    assert.deepEqual([...dialog.querySelectorAll('button')].map(b=>b.textContent),['Sign in again','Sign out and clear']);
    assert.equal(w.HTT_PRIVACY.ended,false);
    for(const [key,value] of Object.entries(work))assert.equal(w.sessionStorage.getItem(key),value);
    dialog.querySelector('button').click();await settle();
    assert.equal(settings.redirectUri,'index.html');
    assert.equal(JSON.parse(Buffer.from(settings.iss.split('/sim/')[1].split('/')[0],'base64url'))[1],patient.id);
    storedChoices={...w.sessionStorage};
    assert.deepEqual(errors,[]);
  }finally{w.close();}
  const callback={query:'?code=again&state=return',storedChoices};
  const same=await open(callback);
  try{
    const win=same.w,d=win.document;
    assert.equal(win.sessionStorage.getItem('htt:reauth'),null);
    assert.match(d.querySelector('#sidecard').textContent,/2 tablets/);
    const select=d.querySelector('#sidecard select');
    select.value='allergies';select.dispatchEvent(new win.Event('change',{bubbles:true}));await settle();
    assert.match(d.querySelector('#sidecard').textContent,/Confirmed by you/);
    win.document.querySelector('#htt-visit-trigger').click();await settle();
    assert.equal(d.querySelector('#htt-visit-note').value,'Question before expiry');
    button(win,'Build my own timeline').click();await settle();
    assert.match(d.body.textContent,/My saved view/);
    assert.deepEqual(same.errors,[]);
  }finally{same.w.close();}
  for(const change of [{patientRecord:{...patient,id:'other'}},{serverUrl:'https://other.example.org/fhir'}]){
    const other=await open({...callback,...change,data:{}});
    try{
      assert(other.w.HTT_RECORD);
      assert(!Object.keys(other.w.sessionStorage).some(k=>k.startsWith(base)));
      assert.doesNotMatch(other.w.document.body.textContent,/Question before expiry|My saved view|2 tablets/);
    }finally{other.w.close();}
  }
});

test('401 reading the patient keeps the Riverbend choice through loss of SMART state and reauthorization',async()=>{
  const resources=require('../assets/cases/eleanor.json').entry.map(e=>e.resource);
  const patientRecord=resources[0],serverUrl='https://r4.smarthealthit.org';
  const base='htt-views:'+encodeURIComponent(serverUrl+'|'+patientRecord.id);
  let reads=0;
  const opts={patientRecord,serverUrl,data:{MedicationRequest:resources.filter(r=>r.resourceType==='MedicationRequest')},
    readRiverbend:()=>{reads++;return structuredClone(require('../assets/cases/riverbend.json'));}};
  let state=await open({...opts,storedChoices:{[base+':riverbend']:'1'}});
  try{
    assert.equal(reads,1);
    const client=await state.w.FHIR.oauth2.ready();
    client.patient.read=async()=>{throw Object.assign(Error('Unauthorized'),{response:{status:401}});};
    button(state.w,'Refresh').click();await settle();
    assert(state.w.document.querySelector('#htt-expiry-title'));
    let saved={...state.w.sessionStorage};
    state.w.close();
    state=await open({signedIn:false,storedChoices:saved});
    assert(state.w.document.querySelector('#htt-expiry-title'));
    assert.equal(state.w.document.querySelector('#app').hidden,true);
    state.w.FHIR.oauth2.authorize=async()=>{};
    state.w.document.querySelector('dialog button').click();await settle();
    saved={...state.w.sessionStorage};
    state.w.close();
    state=await open({...opts,storedChoices:saved,query:'?code=again&state=return'});
    assert.equal(reads,2);
    assert.match(state.w.document.querySelector('#sidecard').textContent,/Medication records differ[\s\S]*Riverbend Clinic — Stopped/);
    assert.deepEqual(state.errors,[]);
  }finally{state.w.close();}
});

test('SMART return hides the welcome link while authorization and individual record searches finish',async()=>{
  let resume,finish;
  const waiting=new Promise(resolve=>{resume=resolve;});
  const observation=new Promise(resolve=>{finish=resolve;});
  const {w,errors}=await open({query:'?code=demo&state=test',beforeStart(win){
    const ready=win.FHIR.oauth2.ready;
    win.FHIR.oauth2.ready=async()=>{
      await waiting;
      const client=await ready(),request=client.request;
      client.request=(options,opts)=>options.url.startsWith('Observation?')?observation:request(options,opts);
      return client;
    };
  }});
  try{
    const d=w.document,loading=d.querySelector('#htt-loading');
    assert(d.querySelector('.welcome-signin').closest('[hidden]'));
    assert(!loading.hidden);
    assert.match(loading.querySelector('[aria-live="polite"]').textContent,/Loading your health records…/);
    resume();await settle();
    assert.match(loading.textContent,/Medications ✓/);
    assert.match(loading.textContent,/Lab results and vital signs…/);
    assert.match(loading.textContent,/This can take up to a minute on a slow connection./);
    assert(d.querySelector('#htt-retry').hidden);
    finish(input.Observation);await settle();
    assert(!loading.isConnected && d.querySelector('#welcome').hidden);
    assert(!d.querySelector('#app').hidden);
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('slow load retries records with the same SMART client and ignores late results',async()=>{
  let signIns=0,reads=0,timeout,release,firstSignal;
  const slow=new Promise(resolve=>{release=resolve;});
  const {w,errors}=await open({beforeStart(win){
    const schedule=win.setTimeout.bind(win);
    win.setTimeout=(fn,ms,...args)=>{
      if(ms===60000)timeout=fn;
      return schedule(fn,ms,...args);
    };
    const ready=win.FHIR.oauth2.ready;
    win.FHIR.oauth2.ready=async()=>{
      signIns++;
      const client=await ready();
      client.patient.read=({signal})=>{
        if(++reads===1){firstSignal=signal;return slow;}
        return patient;
      };
      return client;
    };
  }});
  try{
    const d=w.document;
    assert(d.querySelector('#htt-slow-load').hidden);
    timeout();
    assert.equal(d.querySelector('#htt-slow-load').textContent,'Still loading. Check your connection.');
    const retry=d.querySelector('#htt-retry');
    assert(!retry.hidden);
    retry.click();await settle();
    assert(firstSignal.aborted);
    assert.equal(reads,2);
    assert.equal(signIns,1);
    assert(!d.querySelector('#app').hidden);
    const snapshot=w.HTT_RECORD;
    release({...patient,name:[{text:'Obsolete result'}]});await settle();
    assert.equal(w.HTT_RECORD,snapshot);
    assert.doesNotMatch(d.body.textContent,/Obsolete result/);
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('print uses only selected IPS narratives, adding the actual QR and expiry only after publishing',async()=>{
  const patientRecord={...patient,identifier:[{system:'https://health-through-time.example/synthetic',value:'demo'}]};
  const serverUrl='https://r4.smarthealthit.org';
  const base='htt-views:'+encodeURIComponent(serverUrl+'|'+patient.id);
  const storedChoices={
    [base+':visit:dol']:JSON.stringify({question:'Ask about <test> results'}),
    [base+':meds:dol']:JSON.stringify({version:1,conf:{'Example medicine A':{status:'yes'}},
      pedit:{'Example medicine A':{dose:'2 tablets daily',status:'active'}},added:[],allergyReviews:{}})
  };
  const order=input.MedicationRequest[0];
  const past={...order,id:'past',status:'stopped',statusReason:{text:'Changed directions'},
    medicationCodeableConcept:{text:'Past product'},note:[{text:'Private chart note'}]};
  const data={...input,MedicationRequest:[order,past,{...past,id:'other',medicationCodeableConcept:{text:'Private product'}}]};
  const {w,errors}=await open({data,patientRecord,storedChoices,serverUrl,simulateHosting:true});
  try{
    const d=w.document,click=async el=>{assert(el);el.click();await settle();};
    let paper,doc,exp,uploads=0;
    w.print=()=>{
      w.dispatchEvent(new w.Event('beforeprint'));
      paper=d.querySelector('#htt-print-summary');
      assert.equal(d.querySelectorAll('#htt-print-summary').length,1);
      w.dispatchEvent(new w.Event('afterprint'));
    };
    w.mockJose={CompactEncrypt:class{
      constructor(bytes){doc=JSON.parse(new TextDecoder().decode(bytes));}
      setProtectedHeader(){return this;}
      async encrypt(){return 'opaque';}
    }};
    w.fetch=async(url,opts)=>{
      uploads++;
      if(url.endsWith('/file'))return {ok:true};
      exp=JSON.parse(opts.body).exp;
      return {ok:true,json:async()=>({id:'demo',managementToken:'private-credential'})};
    };
    w.QRCode=function(holder){
      const image=d.createElement('img');
      image.src='data:image/png;base64,QUJD';
      holder.append(image);
    };
    w.QRCode.CorrectLevel={M:0};
    await click(button(w,'Share my health information'));
    const print=()=>button(w,'Print summary');
    assert(print().closest('.flow-stage').querySelector('#share-step-1'));
    await click(d.querySelector('[data-pick=allergies] button'));
    await click(print());
    assert.equal(uploads,0);
    assert.equal(paper.querySelector('h1').textContent,'Health Through Time™ – Selected health information');
    assert.match(paper.textContent,/Class Demo · Date of birth: 03\/15\/1960/);
    assert.match(paper.textContent,/Shared by the patient on .*UTCA snapshot of what the patient chose to share/);
    assert.match(paper.textContent,/Example medicine A.*Clarify correct dose/s);
    assert.doesNotMatch(paper.textContent,/Past product|Past medications/);
    assert.match(paper.textContent,/Patient reports taking.*2 tablets daily/s);
    assert.doesNotMatch(paper.textContent,/Reported medication use/);
    assert.match(paper.textContent,/Example allergy/);
    assert.match(paper.textContent,/Type 2 diabetes/);
    assert.doesNotMatch(paper.textContent,/Ask about|Private product|Private chart note|Scan to view|Link expires/);
    assert(!paper.querySelector('button,dialog,.chip,figure,canvas,img'));
    assert.equal(paper.querySelector('h1 + p + h2').textContent,'About this summary');
    assert.equal(paper.lastElementChild.tagName,'FOOTER');
    assert(!d.querySelector('#htt-print-summary'));
    await click(d.querySelector('[data-pick=visitPrep] input'));
    await click(button(w,'Create my link'));
    assert(print().closest('.htt-share-ready'));
    await click(print());
    assert.equal(uploads,2);
    const printedCode=d.querySelector('htt-link-code strong').textContent.split(': ')[1];
    assert(!paper.textContent.includes(printedCode));
    assert(!paper.innerHTML.includes(printedCode.replace(' ','')));
    assert.match(paper.textContent,/A 6-digit passcode is required. The patient will tell you the code./);
    const qr=paper.querySelector('h1 + p + figure');
    assert.equal(paper.querySelectorAll('figure').length,1);
    assert.equal(qr.previousElementSibling.textContent,'Class Demo · Date of birth: 03/15/1960');
    assert.equal(qr.nextElementSibling.textContent,'About this summary');
    assert.equal(qr.querySelector('img').src,d.querySelector('#htt-health-qr img').src);
    assert.equal(qr.querySelector('figcaption').textContent,'Scan to view this summary');
    assert.equal(qr.querySelector('p:last-child').textContent,'Link expires '+w.HTT_HEALTH_LINK.displayTime(exp*1000));
    assert.equal(paper.lastChild.textContent,"Printed copies can't be withdrawn. Synthetic demonstration only.");
    assert(paper.textContent.includes('Ask about <test> results'));
    assert(!paper.querySelector('test'));
    assert.doesNotMatch(paper.textContent,/private-credential|Private product|Private chart note/);
    for(const section of doc.entry[0].resource.section.slice(1)){
      const el=d.createElement('div');el.innerHTML=section.text.div;
      assert(paper.textContent.includes(section.title+el.textContent),section.title);
    }
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('browser print uses one selected summary and hides the repeated timeline controls',async()=>{
  const {w,errors}=await open();
  try{
    const d=w.document;
    // jsdom has no print media mode. Apply the same media rules directly.
    const css=fs.readFileSync(path.join(root,'assets/print.css'),'utf8');
    const style=d.createElement('style');
    style.textContent=css.replace('@media print {','').trim().slice(0,-1);
    d.head.append(style);
    const display=selector=>w.getComputedStyle(d.querySelector(selector)).display;
    assert.equal(display('.htt-floating-sources'),'none');
    assert.equal(display('.htt-compact-share-cell:has(.htt-header-share-button)'),'none');
    assert.notEqual(display('.tlrow .bar'),'none');
    assert.notEqual(display('#app'),'none');
    button(w,'Share my health information').click();await settle();
    w.dispatchEvent(new w.Event('beforeprint'));
    assert.equal(display('#app'),'none');
    assert.equal(display('#htt-print-summary'),'block');
    assert.equal(d.querySelectorAll('#htt-print-summary h1').length,1);
    assert.equal(w.getComputedStyle(d.querySelector('#htt-print-summary li')).breakInside,'avoid');
    w.dispatchEvent(new w.Event('afterprint'));
    assert(!d.querySelector('#htt-print-summary'));
    await unselectAll(w);
    assert(button(w,'Print summary').disabled);
    w.dispatchEvent(new w.Event('beforeprint'));
    assert(!d.querySelector('#htt-print-summary'));
    assert.equal(display('#app'),'none');
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

const {opsynvi,macitentan,overlapOrders,overlapRxnav}=require('./rxnav-fixture.js');
const groupClick=async el=>{assert(el);el.click();await settle();};
const groupDialog=w=>w.document.querySelector('.htt-ingredient-dialog');
const groupButton=(w,name)=>[...groupDialog(w).querySelectorAll('button')].find(b=>b.textContent===name);
const medicationAnswers=w=>JSON.parse(w.sessionStorage.getItem('htt-views:'+w.HTT_RECORD.storageId+':meds:dol')||'{}').conf;

test('Opsynvi and macitentan open one review from either card and save no draft choices',async()=>{
 const data={MedicationRequest:overlapOrders()};
 data.MedicationRequest[0].requester={display:'Dr. Example'};
 const {w,errors}=await open({data,readRxNav:overlapRxnav});
 try{
   const d=w.document;
   assert.equal(d.querySelectorAll('.ingredient-item').length,1);
   assert.equal(d.querySelector('.ingredient-item strong').textContent,'Same ingredient in more than one medicine');
   assert.equal(d.querySelectorAll('.ingredient-item.answered,.ingredient-badge.answered').length,0);
   assert.match(d.body.textContent,/1 medication to confirm/);
   assert.equal(d.querySelectorAll('.ingredient-badge').length,2);
   for(const card of d.querySelectorAll('.medication-card-button')){
     await groupClick(card);
     const box=groupDialog(w);
     assert.equal(box.querySelector('h2').textContent,'Same ingredient in more than one medicine');
     assert.equal(box.querySelectorAll('section').length,2);
     for(const value of ['Dr. Example','Prescriber not listed','Written Mar 1, 2022','SMART FHIR sandbox',
       'macitentan 10 mg','tadalafil 40 mg','double dose of macitentan','Which one are you taking now?'])assert(box.textContent.includes(value),value);
     await groupClick(groupButton(w,'macitentan 10 MG'));
     assert.match(box.textContent,/Opsynvi also contained tadalafil/);
     await groupClick(groupButton(w,'Change my answer'));
     await groupClick(groupButton(w,'Opsynvi'));
     assert.doesNotMatch(box.textContent,/also contained|should still take/);
     await groupClick(groupButton(w,'Close'));
     assert.equal(medicationAnswers(w),undefined);
   }
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

for(const [choice,expected,review,report] of [
 ['macitentan 10 MG',['no','yes'],'Answered','Patient reports taking macitentan 10 MG instead of Opsynvi. Opsynvi also contained tadalafil.'],
 ['Opsynvi',['yes','no'],'Answered','Patient reports taking Opsynvi instead of macitentan 10 MG.'],
 ['Both',['yes','yes'],'Needs review','Patient reports taking both'],
 ['Neither',['no','no'],'Answered','Patient reports taking neither'],
 ['Not sure',['unsure','unsure'],'Needs your answer','Patient is not sure']
])test('Opsynvi group confirmation, summary and IPS: '+choice,async()=>{
 const data={MedicationRequest:overlapOrders()},before=structuredClone(data);
 const {w,errors}=await open({data,readRxNav:overlapRxnav,serverUrl:'https://r4.smarthealthit.org'});
 try{
   const d=w.document;
   await groupClick(d.querySelector('.ingredient-item'));
   await groupClick(groupButton(w,choice));
   assert.equal(medicationAnswers(w),undefined);
   assert.equal(groupDialog(w).textContent.includes('should still take tadalafil'),choice==='macitentan 10 MG');
   await groupClick(groupButton(w,'Confirm'));
   assert(!groupDialog(w));
   const saved=medicationAnswers(w);
   assert.deepEqual([saved[opsynvi].status,saved[macitentan].status],expected);
   assert.equal(saved[opsynvi].replacedBy,choice==='macitentan 10 MG'?macitentan:undefined);
   assert.equal(saved[macitentan].replacedBy,choice==='Opsynvi'?opsynvi:undefined);
   assert(d.querySelector('.ingredient-item').textContent.includes(review));
   assert.equal(d.querySelectorAll('.ingredient-item.answered').length,review==='Answered'?1:0);
   assert.equal(d.querySelectorAll('.ingredient-badge.answered').length,review==='Answered'?2:0);
   assert.equal(d.body.textContent.includes('1 medication to confirm'),choice==='Not sure');
   if(choice==='macitentan 10 MG'){
     assert.deepEqual([...d.querySelectorAll('.ingredient-report')].map(el=>el.textContent).sort(),
       ['You reported: Replaced Opsynvi','You reported: Replaced by macitentan 10 MG']);
   }
   w.HTT_RECORD.shareIdentity={synthetic:true,name:'Test patient',birthDate:patient.birthDate};
   let bundle,paper;
   w.HTT_HEALTH_LINK.create=async(identity,sections)=>{
     bundle=w.HTT_HEALTH_LINK.bundle(identity,sections);
     return 'https://example.org/test';
   };
   w.print=()=>{paper=d.querySelector('#htt-print-summary')?.textContent;};
   await groupClick(button(w,'Share my health information'));
   assert(d.querySelector('[data-share-kind="meds"]').textContent.includes(report));
   await groupClick(button(w,'Print summary'));
   if(choice==='Both')assert.match(paper,/Same ingredient: macitentan/);
   else assert(paper.includes(report));
   await groupClick(button(w,'Create my link'));
   const statements=bundle.entry.map(e=>e.resource).filter(r=>r.resourceType==='MedicationStatement');
   const narrative=bundle.entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
   assert.equal((narrative.match(/Confirm if patient should have stopped/g)||[]).length,expected.filter(x=>x==='no').length);
   if(choice==='Both'){
     assert.match(narrative,/rowspan="2"[^>]*>Same ingredient: macitentan/);
     assert.doesNotMatch(narrative,/Confirm with patient|Patient reports taking both/);
   }
   if(choice==='Not sure')assert.equal((narrative.match(/Confirm with patient/g)||[]).length,2);
   assert.doesNotMatch(narrative,/Needs review by patient/);
   assert.equal(statements.length,2);
   for(const [i,name] of [opsynvi,macitentan].entries()){
     const statement=statements.find(s=>s.medicationCodeableConcept.text===name);
     assert.equal(statement.status,({yes:'active',no:'not-taken',unsure:'unknown'})[expected[i]]);
     assert(statement.note[0].text.includes(report));
   }
   assert.deepEqual(data,before);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('Opsynvi answer reloads, can be changed, and clears on an individual answer',async()=>{
 const options={data:{MedicationRequest:overlapOrders()},readRxNav:overlapRxnav};
 const initial=await open(options);
 try{
   await groupClick(initial.w.document.querySelector('.ingredient-item'));
   await groupClick(groupButton(initial.w,'Both'));
   await groupClick(groupButton(initial.w,'Confirm'));
   const {w,errors}=await open({...options,storedChoices:{...initial.w.sessionStorage}});
   try{
     const d=w.document;
     await groupClick(d.querySelector('.ingredient-item'));
     assert.match(groupDialog(w).textContent,/You take both/);
     await groupClick(groupButton(w,'Change my answer'));
     await groupClick(groupButton(w,'macitentan 10 MG'));
     assert.equal(medicationAnswers(w)[opsynvi].status,'yes');
     await groupClick(groupButton(w,'Confirm'));
     await groupClick(d.querySelector('.ingredient-single'));
     await groupClick(button(w,'? Not sure'));await saveMedAnswer(w);
     assert.equal(medicationAnswers(w)[opsynvi].groupId,undefined);
     assert.equal(medicationAnswers(w)[macitentan].groupId,undefined);
     assert.doesNotMatch(d.body.textContent,/You reported: Replaced/);
     await groupClick(d.querySelector('.ingredient-item'));
     assert.match(groupDialog(w).textContent,/Which one are you taking now/);
     assert.deepEqual(errors,[]);
   }finally{w.close();}
 }finally{initial.w.close();}
});

test('Sharing only one group member keeps the other medicine out of the preview and IPS',async()=>{
 const {w,errors}=await open({data:{MedicationRequest:overlapOrders()},readRxNav:overlapRxnav});
 try{
   const d=w.document;
   await groupClick(d.querySelector('.ingredient-item'));
   await groupClick(groupButton(w,'macitentan 10 MG'));
   await groupClick(groupButton(w,'Confirm'));
   w.HTT_RECORD.shareIdentity={synthetic:true,name:'Test patient',birthDate:patient.birthDate};
   let bundle;
   w.HTT_HEALTH_LINK.create=async(identity,sections)=>{
     bundle=w.HTT_HEALTH_LINK.bundle(identity,sections);
     return 'https://example.org/test';
   };
   await groupClick(button(w,'Share my health information'));
   await groupClick(d.querySelector('[data-pick="meds"] summary'));
   await groupClick([...d.querySelectorAll('[data-pick="meds"] label')].find(l=>l.textContent.includes('Opsynvi')).querySelector('input'));
   const preview=d.querySelector('[data-share-kind="meds"]').textContent;
   assert.match(preview,/macitentan/);
   assert.doesNotMatch(preview,/Opsynvi|tadalafil/);
   await groupClick(button(w,'Create my link'));
   assert(bundle);
   assert.doesNotMatch(JSON.stringify(bundle),/Opsynvi|tadalafil/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('Individual stopped orders outside a detected group retain the replacement dropdown',async()=>{
 const data={MedicationRequest:overlapOrders()},before=structuredClone(data);
 const options={data,readRxNav:async()=>{throw Error("offline");}};
 const openCombo=async w=>{
   w.document.querySelector('.medication-card-button[data-medication-name="'+opsynvi+'"]').click();
   await settle();
 };
 const select=w=>w.document.querySelector('#sidecard [data-review-reason] select');
 const save=async(w,name)=>{
   select(w).value=name;
   select(w).dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
   w.document.querySelector('#sidecard [data-review-reason] button').click();await settle();
 };
 const {w,errors}=await open(options);
 try{
   const cards=[...w.document.querySelectorAll('#sidecard .medication-card')];
   assert.equal(cards.length,2);
   assert(!w.document.querySelector('.ingredient-item'));
   assert.doesNotMatch(w.document.body.textContent,/You reported: Replaced/);
   await openCombo(w);
   button(w,'✕ No').click();await settle();
   assert.equal(select(w).value,'');
   assert.deepEqual([...select(w).options].map(o=>o.value),['',macitentan]);
   await save(w,macitentan);
   assert.deepEqual([...w.document.querySelectorAll('.ingredient-report')].map(el=>el.textContent).sort(),
     ['You reported: Replaced Opsynvi','You reported: Replaced by macitentan 10 MG']);
   assert.equal(medicationAnswers(w)[opsynvi].replacedBy,macitentan);
   const restored=await open({...options,storedChoices:{...w.sessionStorage}});
   try{
     await openCombo(restored.w);
     assert.equal(select(restored.w).value,macitentan);
     await save(restored.w,'');
     assert.doesNotMatch(restored.w.document.body.textContent,/You reported: Replaced/);
     assert.deepEqual(restored.errors,[]);
   }finally{restored.w.close();}
   assert.deepEqual(data,before);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('Milestones show changed values, keep accessible names and leave other flags unlabeled',async()=>{
 for(const [file,expected] of [['eleanor','Class IIImore limits'],['specialty-ra','Moderate activity'],['oncology-crc','Stage IVB']]){
   const data={};
   for(const {resource:r} of require('../assets/cases/'+file+'.json').entry)(data[r.resourceType]??=[]).push(r);
   const {w,errors}=await open({data,patientRecord:data.Patient[0]});
   try{
     const d=w.document;
     button(w,'All time').click();await settle();
     const row=d.querySelector('[data-event-row="milestone"]');
     const labels=[...row.querySelectorAll('.milestone-dot-label')];
     assert(labels.some(el=>el.textContent===expected),file);
     assert(!labels.some(el=>/CHF|Colon cancer|Rheumatoid|class [1-4]/i.test(el.textContent)));
     const flags=[...row.querySelectorAll('[data-event-marker="milestone"]')];
     assert(flags.every(el=>el.getAttribute('aria-label')));
     if(file==='eleanor'){
       assert(flags.length>labels.length);
       const flag=labels.find(el=>el.textContent===expected).nextElementSibling;
       assert.match(flag.getAttribute('aria-label'),/NYHA class III/i);
       flag.click();await settle();
       assert.match(d.querySelector('#sidecard').textContent,/Heart failure class II → III/);
     }
     if(file==='specialty-ra'){
       const track=flags[0].parentElement;
       Object.defineProperty(track,'clientWidth',{value:688});
       for(const label of labels)Object.defineProperty(label,'scrollWidth',{value:88});
       w.layoutMilestones(track);
       const centers=flags.map(el=>parseFloat(el.style.left)*6.88+parseFloat(el.style.translate));
       assert(centers.every((x,i)=>!i || x-centers[i-1]>=23.99));
       const shown=labels.filter(el=>el.style.visibility==='visible').map(el=>parseFloat(el.style.left));
       assert(shown.length>0 && shown.length<labels.length);
       assert(shown.every((x,i)=>!i || x-shown[i-1]>=88));
       const skipped=labels.find(el=>el.style.visibility==='hidden').nextElementSibling;
       skipped.click();await settle();
       assert.match(d.querySelector('#sidecard').textContent,/disease activity/i);
     }
     assert.deepEqual(errors,[]);
   }finally{w.close();}
 }
});

test('Prescription cards use plain missing details and drop the pending prompt after an answer',async()=>{
 const {w,errors}=await open({data:{MedicationRequest:[input.MedicationRequest[0]]}});
 try{
   const panel=w.document.querySelector('#sidecard');
   assert.doesNotMatch(panel.textContent,/Prescriber not listed/);
   assert.doesNotMatch(panel.textContent,/Route not recorded|How it's taken: not listed/);
   const openCard=()=>groupClick(panel.querySelector('.medication-card-button'));
   await openCard();
   assert.match(panel.textContent,/Not listed in your records/);
   assert.doesNotMatch(panel.textContent,/you haven't confirmed yet/);
   await groupClick(button(w,'? Not sure'));await saveMedAnswer(w);
   await openCard();
   assert.doesNotMatch(panel.textContent,/you haven't confirmed yet|use unconfirmed/);
   assert.match(panel.textContent,/You said you’re not sure/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('Mixed routes keep the recorded route and label the missing route separately',async()=>{
 const orders=overlapOrders();
 orders[0].dosageInstruction=[{text:'One tablet daily',route:{text:'Oral'}}];
 const {w,errors}=await open({data:{MedicationRequest:orders}});
 try{
   const panel=w.document.querySelector('#sidecard');
   assert.match(panel.textContent,/Oral medications \(1\)/);
   assert.match(panel.textContent,/How it's taken: not listed \(1\)/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('Refill lines distinguish unavailable pharmacy data from an empty search',async()=>{
 for(const failed of [true,false]){
   const {w,errors}=await open({fail:failed?['MedicationDispense']:[]});
   try{
     const card=w.document.querySelector('[data-medication-name="Example medicine A"]');
     const line=card.querySelector('.refill-line');
     assert.equal(line,null);
     await groupClick(card);
     assert(w.document.querySelector('.med-confirm-prompt').textContent.includes(failed?'Pharmacy fills not available from this clinic.':'No pharmacy fills found for this order.'));
     assert.deepEqual(errors,[]);
   }finally{w.close();}
 }
});

test('Teaching example shows ezetimibe gap on the card and in IPS, without sharing dispense records',async()=>{
 const data={};
 for(const {resource:r} of require('../assets/cases/eleanor.json').entry)(data[r.resourceType]??=[]).push(r);
 const {w,errors}=await open({data,patientRecord:data.Patient[0],serverUrl:'https://r4.smarthealthit.org',beforeStart:w=>{
   const today=new Date(2026,11,17,12);
   w.Date=class extends w.Date{constructor(...args){super(...(args.length?args:[today.getTime()]));}static now(){return today.getTime();}};
 }});
 try{
   const d=w.document;
   const card=name=>d.querySelector('[data-medication-name^="'+name+'"]');
   const line=card('Ezetimibe').querySelector('.refill-line');
   assert.equal(line.textContent,'Last filled May 4, 2026');
   assert.equal(line.dataset.gap,'true');
   assert.equal(card('Atorvastatin').querySelector('.refill-line').textContent,'Last filled Nov 14, 2026');
   assert.equal(card('Insulin').querySelector('.refill-line').textContent,'Last filled Dec 6, 2026');
   d.querySelector('.tlrow .bar[aria-label^="Carvedilol 25"]').click();await settle();
   assert.match(d.querySelector('#sidecard .refill-line').textContent,/Last filled Nov 18, 2026/);
   const detail=d.querySelector('#sidecard details.refill-note');
   assert.equal(detail.open,false);
   detail.querySelector('summary').click();
   assert.equal(detail.open,true);
   assert.equal(detail.querySelectorAll('li').length,4);
   const select=d.querySelector('#sidecard select');
   select.value='meds';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
   card('Ezetimibe').click();await settle();
   assert.match(d.querySelector('.med-confirm-prompt').textContent,/90-day supply · may have run out around Aug 2, 2026/);
   const note=d.querySelector('[data-med-review="confirm"] .refill-note');
   const toggle=note.querySelector('summary');
   assert.equal(toggle.textContent,'Why fill dates may be missing');
   assert.equal(note.open,false);
   toggle.click();
   assert.equal(note.open,true);
   toggle.click();
   assert.equal(note.open,false);
   const reasons=["The clinic doesn't share pharmacy fill records",'Filled at another pharmacy or by mail order',
     'Paid in cash or with a discount card','Samples, or doses given in the clinic'];
   assert.deepEqual([...note.querySelectorAll('li')].map(el=>el.textContent),reasons);
   let doc;
   w.HTT_HEALTH_LINK.create=async(id,sections)=>{
     doc=w.HTT_HEALTH_LINK.bundle(id,sections);return 'https://example.org/test';
   };
   button(w,'Share my health information').click();await settle();
   button(w,'Create my link').click();await settle();
   assert(!doc.entry.some(e=>e.resource.resourceType==='MedicationDispense'));
   const html=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
   const xml=new w.DOMParser().parseFromString(html,'application/xhtml+xml');
   const row=[...xml.querySelectorAll('tbody tr')].find(r=>r.textContent.includes('Ezetimibe'));
   assert.equal(row.children[2].textContent,'May 4, 202690-day supply');
   assert.match(row.children[2].querySelector('span').getAttribute('style'),/#c62828;font-weight:bold/);
   assert.equal(row.children[4].textContent,'Confirm with patient');
   assert.equal(html.split('Why fill dates may be missing').length,2);
   assert.deepEqual([...xml.querySelectorAll('table + div ul li')].map(el=>el.textContent),reasons);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

const rememberBox=w=>w.document.querySelector('.remember-answers input');
async function waitForCheckbox(w,selector){
  for(let i=0;i<100;i++){
    const box=w.document.querySelector(selector);
    if(box)return box;
    await settle();
  }
  assert.fail('Checkbox did not render: '+selector);
}
const rememberOpen=async(stored={},options={})=>{
 const ctx=await open({...options,virtualConsole:new (require('jsdom').VirtualConsole)(),beforeStart:w=>{
  Object.defineProperty(w.crypto,'subtle',{value:require('node:crypto').webcrypto.subtle});
  w.TextEncoder=TextEncoder;
  for(const [key,value] of Object.entries(stored))w.localStorage.setItem(key,value);
}});
 await waitForCheckbox(ctx.w,'.remember-answers input');
 return ctx;
};
const rememberClick=async el=>{assert(el);el.click();await settle();};
test('Remember answers lives only beside Sign out and reflects the chart setting',async()=>{
 const {w}=await rememberOpen();
 try{
  const doc=w.document,menu=doc.querySelector('.banner-actions .remember-menu');
  assert.match(menu.nextElementSibling.textContent,/Sign out/);
  assert.equal(doc.querySelectorAll('.remember-answers').length,1);
  assert(menu.contains(rememberBox(w)));
  const trigger=menu.querySelector('.remember-trigger');
  await rememberClick(trigger);
  for(const state of ['Off','On']){
   assert.equal(menu.dataset.state,state);
   assert.equal(trigger.getAttribute('aria-label'),'Remember my answers: '+state);
   assert.equal(trigger.querySelector('strong').textContent,state);
   assert.equal(menu.querySelectorAll('.remember-dot').length,2);
   if(state==='Off')await rememberClick(rememberBox(w));
  }
  const css=fs.readFileSync(path.join(root,'assets/app.css'),'utf8');
  assert.match(css,/\.remember-menu\{[^}]*--remember-color:#ae424f/);
  assert.match(css,/\.remember-menu\[data-state=On\]\{--remember-color:#2e7d5b/);
 }finally{w.close();}
});
test('Remember answers closes by toggle, Escape or outside click',async()=>{
 const {w}=await rememberOpen();
 try{
  const doc=w.document,trigger=doc.querySelector('.remember-trigger');
  const card=doc.getElementById(trigger.getAttribute('aria-controls'));
  for(const action of ['toggle','escape','outside']){
   assert(card.hidden);
   await rememberClick(trigger);
   assert(!card.hidden);
   assert.equal(trigger.getAttribute('aria-expanded'),'true');
   await rememberClick(card.querySelector('.remember-info'));
   assert(!card.hidden);
   if(action==='toggle')await rememberClick(trigger);
   if(action==='outside')await rememberClick(doc.body);
   if(action==='escape'){
    rememberBox(w).focus();
    rememberBox(w).dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await settle();
    assert.equal(doc.activeElement,trigger);
   }
   assert.equal(trigger.getAttribute('aria-expanded'),'false');
   assert(card.hidden);
  }
 }finally{w.close();}
});
const reviewCard=w=>w.document.querySelector('[data-medication-name="Example medicine A"]');
async function saveExample(w){
  assert.equal(rememberBox(w).checked,false);
  await rememberClick(reviewCard(w));
  await rememberClick(button(w,'? Not sure'));await saveMedAnswer(w);
  assert.equal(w.localStorage.length,0);
  await rememberClick(rememberBox(w));
  assert.equal(rememberBox(w).checked,true);
  assert.match(w.document.querySelector('.remember-answers').textContent,/Saved on this device/);
  const stored={...w.localStorage};
  assert.equal(Object.keys(stored).length,1);
  assert.match(Object.keys(stored)[0],/^htt-remember:[a-f0-9]{64}$/);
  assert.doesNotMatch(JSON.stringify(stored),/class-demo|rx-a|Class Demo|1960-03-15|Example medicine|One tablet daily|example.org/);
  return stored;
}
test('Remember answers shows the current storage status and shared-computer warning',async()=>{
 const {w}=await rememberOpen();
 try{
  const group=w.document.querySelector('.remember-answers');
  const status=group.querySelector('[aria-live="polite"]');
  assert.equal(status.textContent,'Right now: saved in this tab only');
  for(const checked of [false,true]){
   if(checked)await rememberClick(rememberBox(w));
   assert.equal(rememberBox(w).checked,checked);
   assert.match(group.querySelector('#remember-warning').textContent,/Leave unchecked on shared computers/);
  }
  assert.equal(status.textContent,'Saved on this device until you delete it');
 }finally{w.close();}
});
test('What gets saved opens and closes four details without enabling device storage',async()=>{
 const {w}=await rememberOpen();
 try{
  const group=w.document.querySelector('.remember-answers');
  const toggle=group.querySelector('.remember-info');
  assert.match(toggle.textContent,/What gets saved/);
  assert.equal(toggle.getAttribute('aria-expanded'),'false');
  assert(!group.querySelector('ul'));
  await rememberClick(toggle);
  assert.equal(toggle.getAttribute('aria-expanded'),'true');
  assert.deepEqual([...group.querySelectorAll('li')].map(el=>el.textContent),[
   'Your entries, reviews, questions, and saved timelines','Anyone using this browser can open them',
   'Never changes your records or gets shared','Signing out keeps them. Clear them with Reset demo on the patient picker'
  ]);
  await rememberClick(toggle);
  assert(!group.querySelector('ul'));
  assert.equal(rememberBox(w).checked,false);
  assert.equal(w.localStorage.length,0);
 }finally{w.close();}
});
test('Device memory is opt-in, scoped to the server and persists after 120 days until turned off',async()=>{
  const {w}=await rememberOpen();
  const stored=await saveExample(w);
  w.close();
  const next=await rememberOpen(stored);
  assert(rememberBox(next.w).checked);
  assert.equal(medicationAnswers(next.w)['Example medicine A'].status,'unsure');
  next.w.close();
  const other=await rememberOpen(stored,{serverUrl:'https://other.example.org/fhir'});
  assert(!rememberBox(other.w).checked);
  assert(!medicationAnswers(other.w));
  other.w.close();
  const [key]=Object.keys(stored);
  stored[key]=JSON.stringify({...JSON.parse(stored[key]),visited:Date.now()-120*86400000});
  const {w:later}=await rememberOpen(stored);
  assert(rememberBox(later).checked);
  assert.equal(medicationAnswers(later)['Example medicine A'].status,'unsure');
  later.confirm=()=>true;
  await rememberClick(rememberBox(later));
  assert.equal(later.localStorage.length,0);
  later.close();
});
test('Only matching prescriptions restore, changed orders explain the reset and missing orders are dropped',async()=>{
  const {w}=await rememberOpen();
  const stored=await saveExample(w);
  w.close();
  for(const change of [{meta:{versionId:'2'}},{meta:{lastUpdated:'2026-12-01T10:00:00Z'}},{status:'stopped'},{dosageInstruction:[{text:'changed dose'}]},null]){
    const data=structuredClone(input);
    if(change)Object.assign(data.MedicationRequest[0],change);
    else data.MedicationRequest.shift();
    const {w:next}=await rememberOpen(stored,{data});
    assert(!medicationAnswers(next)?.['Example medicine A']);
    if(change)assert.match(reviewCard(next).textContent,/Your answer from .* was cleared because this prescription was updated/);
    assert.equal(JSON.parse(next.localStorage.getItem(Object.keys(stored)[0])).meds.length,0);
    next.close();
  }
});
test('Forgetting by checkbox, About your records or sign-out removes only saved device answers',async()=>{
  for(const mode of ['uncheck','about','forget','keep','idle']){
    const {w}=await rememberOpen();
    try{
      const stored=await saveExample(w),d=w.document;
      if(mode==='uncheck'){
        w.confirm=()=>false;
        await rememberClick(rememberBox(w));
        assert(rememberBox(w).checked);
        w.confirm=()=>true;
        await rememberClick(rememberBox(w));
      }else if(mode==='about'){
        const toggle = () => d.querySelector('.htt-notice-toggle');
        assert.equal(toggle().getAttribute('aria-expanded'),'false');
        assert.doesNotMatch(d.querySelector('.htt-patient-notice').textContent,/Your answers and notes/);
        await rememberClick(toggle());
        assert.match(d.querySelector('.htt-patient-notice').textContent,/Your answers and notes/);
        assert.equal(toggle().getAttribute('aria-expanded'),'true');
        assert.ok(d.querySelector('#htt-notice-details').contains(button(w,'Forget my saved answers on this device')));
        await rememberClick(button(w,'Forget my saved answers on this device'));
        assert.match(d.querySelector('#htt-notice-details').textContent,/Saved answers removed from this device/);
        assert.doesNotMatch(d.querySelector('#htt-notice-details').textContent,/Forget my saved answers/);
      }else if(mode==='idle'){
        w.Date.now=()=>Date.now()+16*60000;
        w.dispatchEvent(new w.Event('focus'));
      }else{
        await rememberClick([...d.querySelectorAll("#app button")].find(b=>b.textContent.trim()==="Sign out"));
        const box=await waitForCheckbox(w,'dialog[aria-labelledby="htt-signout-title"] input[type="checkbox"]');
        assert(!box.checked);
        if(mode==='forget')box.click();
        await rememberClick(d.querySelector('dialog button'));
      }
      if(['keep','idle'].includes(mode))assert.deepEqual({...w.localStorage},stored);
      else assert.equal(w.localStorage.length,0);
      if(['keep','idle','forget'].includes(mode))assert.equal(w.sessionStorage.length,0);
      else assert(medicationAnswers(w));
    }finally{w.close();}
  }
});

test('Remembered dose, optional reason, patient addition and allergy correction restore without chart details',async()=>{
  const {w}=await rememberOpen();
  const record=w.HTT_RECORD;
  const when='Dec 17, 2026 · 2:00 PM';
  const added={name:'Personal supplement',by:'Patient',at:when,sec:'condition-diabetes',id:'pt1',listStatus:'active',start:'2026-01-01',dose:'1 tablet daily'};
  const reviews={
    conf:{'Example medicine A':{status:'yes',by:patient.name[0].family,when},
      'Undated example medicine':{status:'no',detail:'Too expensive',when,replacedBy:'Example medicine A'}},
    pedit:{'Example medicine A':{dose:'2 tablets daily',status:'active',by:'Class Demo',when,
      dosage:{amount:'2',unit:'tablet',frequency:'daily'}}},
    allergyReviews:{allergy1:{allergen:'yes',reaction:'no',reactionText:'Hives',when}},added:[added]
  };
  w.HTT_REMEMBER.save(record,reviews,true);
  const stored={...w.localStorage};
  assert.doesNotMatch(JSON.stringify(stored),/Class Demo|1960-03-15|Example medicine|rx-undated|condition-diabetes|allergy1|Example allergy|Rash/);
  w.close();
  const {w:next}=await rememberOpen(stored);
  try{
    const saved=JSON.parse(next.sessionStorage.getItem('htt-views:'+next.HTT_RECORD.storageId+':meds:dol'));
    assert.equal(saved.conf['Undated example medicine'].detail,'Too expensive');
    assert.equal(saved.conf['Undated example medicine'].replacedBy,'Example medicine A');
    assert.equal(saved.pedit['Example medicine A'].when,when);
    assert.equal(saved.pedit['Example medicine A'].dosage.amount,'2');
    assert.equal(saved.allergyReviews.allergy1.reactionText,'Hives');
    assert.match(next.document.querySelector('#sidecard').textContent,/Personal supplement/);
    button(next,'Emergency wallet card').click();
    const wallet=next.document.querySelector('.wc-paper').textContent;
    assert.match(wallet,/Personal supplement/);
    assert.match(wallet,/2 tablets daily/);
    assert.match(wallet,/correction/i);
    assert.doesNotMatch(wallet,/Too expensive|Undated example medicine/);
    next.HTT_REMEMBER.save(next.HTT_RECORD,{...saved,added:[]});
    assert(!JSON.stringify(next.localStorage).includes('Personal supplement'));
  }finally{next.close();}
});

test('About this summary omits repeated minutes and keeps each clinic warning as escaped XHTML',async()=>{
  const {w}=await open();
  try{
    const sections=['North & West','South','East'].map(clinic=>({clinic,matchedSources:true,
      retrievedAt:'2026-12-17T22:23:01Z',refreshWarning:'Could not refresh <records>.'}));
    const shared='2026-12-17T22:23:59Z';
    const about=w.HTT_HEALTH_LINK.freshnessSection(shared,'by-source',sections,Date.parse('2026-12-18T22:23:00Z')/1000);
    const xml=new w.DOMParser().parseFromString(about.text.div,'application/xhtml+xml');
    assert.equal(xml.querySelector('p').textContent,'Shared by the patient on Dec 17, 2026 at 10:23 PM UTC · Link expires Dec 18, 2026 at 10:23 PM UTC');
    const list=Array.from(xml.querySelectorAll('li'),li=>li.textContent);
    assert(list.includes('Records from 3 clinics, matched by name, birth date, and sample ID.'));
    assert.deepEqual(list.slice(-3),sections.map(s=>s.clinic+': '+s.refreshWarning));
    assert.doesNotMatch(about.text.div,/Records retrieved|See each source|The name, birth date|<records>/);
    assert.doesNotMatch(w.HTT_HEALTH_LINK.freshnessSection(shared,sections[0].retrievedAt,[sections[0]]).text.div,/Records retrieved|matched by|Link expires/);
  }finally{w.close();}
});

test('Oncology summary distinguishes recent clinic doses, as-needed fills and scheduled home medicines',async()=>{
 const data={};
 for(const {resource:r} of require('../assets/cases/oncology-crc.json').entry)(data[r.resourceType]??=[]).push(r);
 const {w,errors}=await open({data,patientRecord:data.Patient[0],serverUrl:'https://r4.smarthealthit.org',beforeStart:w=>{
   const today=new Date(2026,11,17,12);
   w.Date=class extends w.Date{constructor(...args){super(...(args.length?args:[today.getTime()]));}static now(){return today.getTime();}};
 }});
 try{
   const d=w.document;
   const line=d.querySelector('[data-medication-name^="Bevacizumab"] .refill-line');
   assert.equal(line.textContent,'Last dose given Nov 24, 2026');
   let doc;
   w.HTT_HEALTH_LINK.create=async(id,sections)=>{
     doc=w.HTT_HEALTH_LINK.bundle(id,sections);return 'https://example.org/test';
   };
   button(w,'Share my health information').click();await settle();
   button(w,'Create my link').click();await settle();
   const html=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
   const xml=new w.DOMParser().parseFromString(html,'application/xhtml+xml');
   const rows=[...xml.querySelectorAll('tbody tr')];
   const row=name=>rows.find(r=>r.children[0].textContent.startsWith(name));
   const clinic=row('Bevacizumab');
   assert.equal(clinic.children[2].textContent,'Given in clinicNov 24, 2026');
   assert.doesNotMatch(clinic.children[2].innerHTML,/#a3261b/);
   assert.equal(clinic.children[4].textContent,'Confirm with patient');
   for(const [name,date] of [['Loperamide','Mar 3, 2025'],['Ondansetron','Jun 1, 2026']]){
     assert.equal(data.MedicationRequest.find(r=>r.medicationCodeableConcept.text.startsWith(name)).dosageInstruction[0].asNeededBoolean,true);
     assert.equal(row(name).children[2].textContent,date);
     assert.doesNotMatch(row(name).textContent,/Confirm if patient is still taking/);
   }
   assert.equal(row('Trifluridine').children[2].textContent,'Oct 27, 202628-day supply');
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('IPS patient reports from prescriptions and statements stay in the medication table with app answers first',async()=>{
 const {w}=await open();
 try{
   const subject={reference:'Patient/demo'};
   const rows=[{reportedBoolean:true},{reportedReference:subject},{requester:subject},{reportedBoolean:true}].map((fields,i)=>{
     const name='Medicine '+i;
     const resource={resourceType:'MedicationRequest',id:'rx-'+i,subject,authoredOn:'2026-12-11',
       status:['active','on-hold','stopped','active'][i],medicationCodeableConcept:{text:name},...fields};
     return {name,sources:()=>[{resource}],duplicateMedicine:i===0?'medicine':'',answer:i===3?{status:'not-taken',when:'Dec 17, 2026 · 3:00 PM'}:null};
   });
   const doc=w.HTT_HEALTH_LINK.bundle({name:'Demo'},[{kind:'meds',clinic:'Clinic A',rows}]);
   const sec=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary');
   const xml=new w.DOMParser().parseFromString(sec.text.div,'application/xhtml+xml');
   const body=[...xml.querySelectorAll('tbody tr')].filter(tr=>tr.children.length>1).sort((a,b)=>a.textContent.localeCompare(b.textContent));
   assert.deepEqual(body.map(tr=>tr.children[1].textContent),['Yes','Paused','No'].map(x=>x+'Told Clinic A, Dec 11, 2026').concat('No'));
   assert.equal(body[0].children[1].querySelector('b').getAttribute('style'),null);
   assert.match(sec.text.div,/Patient reviewed this list on <b>Dec 17, 2026/);
   assert.equal(body[0].children[4].textContent,'Confirm which medicine order is current');
   assert.equal(body[1].children[2].textContent,'Fill data unavailablePaused');
   assert.equal(sec.entry.length,5);
 }finally{w.close();}
});

test('IPS allergy table separates source risk, verification, patient review and clinic conflicts',async()=>{
 const {w}=await open();
 try{
   const coding=code=>({coding:[{code}]});
   const row=(name,type,review,fields={})=>{
     const resource={resourceType:'AllergyIntolerance',id:name,code:{text:name},type,category:['medication'],
       clinicalStatus:coding('active'),verificationStatus:coding('unconfirmed'),recordedDate:'2021-06-03',...fields};
     return {name,review,sources:()=>[{resource}]};
   };
   const yes={allergen:'yes',reaction:'yes',when:'Dec 17, 2026'};
   const rows=[row('A','allergy',yes,{criticality:'high',reaction:[{manifestation:[{text:'Rash'}],severity:'moderate'}]}),
     row('B','intolerance',{allergen:'no',reaction:'no',correction:'A & B',reactionText:'No rash',when:yes.when},{criticality:'low'}),
     row('C',undefined,{allergen:'unsure',reaction:'yes'},{asserter:{reference:'Patient/demo'}}),
     row('D','allergy',null,{criticality:'unable-to-assess',verificationStatus:coding('presumed')}),
     {name:'Latex',added:true,recorded:yes.when,reaction:'Itching'}];
   const history=['A','B'].map(text=>({code:{text},clinicalStatus:coding('inactive')}));
   const sections=[{kind:'allergies',clinic:'North',rows},{kind:'allergies',clinic:'South',rows:[],source:()=>({allergyHistory:history})}];
   const html=w.HTT_HEALTH_LINK.bundle({name:'Demo'},sections).entry[0].resource.section.find(s=>s.title==='Allergies and Intolerances').text.div;
   const xml=new w.DOMParser().parseFromString(html,'application/xhtml+xml');
   assert.equal(xml.querySelectorAll('table').length,3);
   const cells=name=>[...xml.querySelectorAll('tbody tr')].find(tr=>tr.querySelector('b').textContent===name).children;
   assert.deepEqual([...xml.querySelectorAll('table:first-of-type th')].map(x=>x.textContent),
     ['Substance','Reaction','Reaction severity','Record status','Source / recorded date','Patient review','Needs review']);
   assert.match(cells('A')[0].innerHTML,/#555">Medication.*#fde2dc;color:#a3261b">Risk: High/);
   assert.equal(cells('A')[3].textContent,'Clinical: ActiveVerification: Unconfirmed');
   assert.equal(cells('A')[5].textContent,'AgreesDec 17, 2026');
   assert.equal(cells('A')[6].textContent,'');
   assert.match(cells('B')[5].textContent,/Disagrees"A & B""No rash"/);
   assert.match(cells('B')[6].textContent,/Patient disagrees with record.*Patient reports a different reaction.*Records differ: South lists this as inactive/);
   assert.match(cells('B')[0].textContent,/Risk: Low/);
   assert.equal(xml.querySelectorAll('[style*="background"]').length,1);
   assert.equal(xml.querySelectorAll('td:last-child span').length,0);
   assert.doesNotMatch(cells('C')[0].textContent,/Risk/);
   assert.equal(cells('C')[1].textContent,'Not recorded');
   assert.equal(cells('C')[2].textContent,'Not recorded');
   assert.equal(cells('C')[4].textContent,'North (patient stated)Recorded: Jun 3, 2021');
   assert.equal(cells('C')[5].textContent,'Unsure');
   assert.match(cells('C')[6].textContent,/Obtain reaction.*Discuss with patient/);
   assert.match(cells('D')[0].textContent,/Risk: Unable to assess/);
   assert.equal(cells('D')[5].textContent,'Not reviewed');
   assert.equal(cells('D')[6].textContent,'Obtain reaction');
   assert.equal(cells('Latex')[6].textContent,'Only reported by patient');
 }finally{w.close();}
});

test('IPS sorts and groups encounters, procedures and problems, with source-specific missing allergy records',async()=>{
 const {w}=await open();
 try{
   const row=(name,resource)=>({name,sources:()=>[{resource}]});
   const group=(kind,rows)=>({kind,rows,clinic:'North',label:kind});
   const encounter=(id,code,start,end)=>row(id,{resourceType:'Encounter',id,class:{code},period:{start,end}});
   const procedure=(id,date)=>row(id,{resourceType:'Procedure',id,performedDateTime:date,status:'completed'});
   const sections=[group('vax',[]),group('visits',[encounter('One','AMB','2023-01-01'),encounter('Two','VR','2024-01-01'),
     encounter('Stay','OBSENC','2024-05-01','2024-05-05')]),group('procs',[procedure('Later','2025-01-01'),procedure('First','2023-01-01')]),
     group('tests',[]),group('conds',[row('Z',{resourceType:'Condition',id:'z',recordedDate:'2020-02-01',asserter:{display:'Author'}}),
       row('A',{resourceType:'Condition',id:'a',onsetDateTime:'2019-02-05',recorder:{display:'Recorder'},verificationStatus:{coding:[{code:'provisional'}]}}),
       row('Z',{resourceType:'Condition',id:'z2'})]),group('allergies',[{name:'Latex',added:true}]),
     {kind:'allergies',clinic:'South',wholeUnavailable:true,missing:[{type:'AllergyIntolerance',notShared:false}],rows:[]},
     group('medEvents',[]),group('visitPrep',[])];
   const result=w.HTT_HEALTH_LINK.bundle({name:'Demo'},sections).entry[0].resource.section;
   assert.deepEqual(Array.from(result,s=>s.title),['About this summary','visitPrep','Medication Summary','Infusions and injections given',
     'Allergies and Intolerances','Problems','tests','Procedures','Hospital stays and visits','Immunizations']);
   const text=i=>new w.DOMParser().parseFromString(result[i].text.div,'application/xhtml+xml').documentElement.textContent;
   assert.match(text(4),/South: Allergy records couldn't be retrieved.*No intolerances found in the shared records/);
   assert.match(text(5),/ProblemSinceRecorded byAProvisionalFeb 2019RecorderZFeb 2020Author, North/);
   assert.equal(text(7),'DateProcedureOriginJan 1, 2023FirstNorthJan 1, 2025LaterNorth');
   assert.match(text(8),/Hospital stays.*May 1 – 5, 2024Stay.*Emergency and urgent careNone recorded.*Office visits.*Two \(virtual\).*One/);
 }finally{w.close();}
});

test('Teaching prescriptions confirm as written and a combined IPS notes unavailable Riverbend sections',async()=>{
 const [patientEntry,...entries]=require('../assets/cases/eleanor.json').entry;
 const data={};
 for(const {resource:r} of entries)(data[r.resourceType]??=[]).push(r);
 const {w,errors}=await open({patientRecord:patientEntry.resource,serverUrl:'https://r4.smarthealthit.org',data,
   readRiverbend:()=>structuredClone(require('../assets/cases/riverbend.json'))});
 try{
   const d=w.document,click=async el=>{assert(el);el.click();await settle();};
   const names=['Insulin glargine','Spironolactone'];
   for(const name of names){
     const card=()=>d.querySelector('.medication-card-button[data-medication-name^="'+name+'"]');
     await click(card());
     await click(button(w,'✓ Yes'));await saveMedAnswer(w);
     assert.equal(d.querySelector('#sidecard .dose-entry'),null);
     assert.match(card().textContent,/Confirmed/);
   }
   const select=d.querySelector('#sidecard select');
   select.value='sources';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
   await click(button(w,'Add Riverbend Clinic (sample)'));await click(button(w,'Connect Riverbend Clinic'));
   let sections;
   w.HTT_HEALTH_LINK.create=async(id,chosen)=>{
     sections=w.HTT_HEALTH_LINK.bundle(id,chosen).entry[0].resource.section;
     return 'https://example.org/test';
   };
   await click(button(w,'Share my health information'));
   const kinds=['allergies','conds','procs','visits'];
   for(const kind of kinds){
     const toggle=d.querySelector('[data-pick="'+kind+'"] button[role="checkbox"]');
     if(toggle.getAttribute('aria-checked')!=='true')await click(toggle);
   }
   await click(d.querySelector('[aria-label="Optional second source"] [data-pick="meds"] button[role="checkbox"]'));
   await click(button(w,'Create my link'));
   const xml=title=>new w.DOMParser().parseFromString(sections.find(s=>s.title===title).text.div,'application/xhtml+xml');
   for(const [title,label] of [['Allergies and Intolerances','Allergy'],['Problems','Problem'],['Procedures','Procedure'],['Hospital stays and visits','Visit']]){
     const doc=xml(title);
     assert.equal(doc.querySelectorAll('ul li').length,1);
     assert.equal(doc.querySelector('ul li').textContent,"Riverbend Clinic (sample): "+label+" records couldn't be retrieved, so some may be missing. This doesn't mean there are none.");
     assert(doc.querySelector('tbody tr'));
   }
   assert.match(xml('Allergies and Intolerances').documentElement.textContent,/No intolerances found in the shared records/);
   const meds=[...xml('Medication Summary').querySelectorAll('tbody tr')];
   for(const name of names){
     const cell=meds.find(tr=>tr.children[0].textContent.startsWith(name)).children[1];
     assert.equal(cell.querySelector('b').textContent,'✓ Yes');
     assert.equal(cell.querySelector('span'),null);
   }
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('Denied scopes identify the clinic and do not imply an empty allergy search',async()=>{
 const {w}=await open();
 try{
   const groups=[['allergies','AllergyIntolerance','Allergy'],['conds','Condition','Problem'],
     ['procs','Procedure','Procedure'],['visits','Encounter','Visit']];
   const selected=groups.map(([kind,type])=>({kind,clinic:'Clinic A',rows:[],wholeUnavailable:true,missing:[{type,notShared:true}]}));
   const sections=w.HTT_HEALTH_LINK.bundle({name:'Demo'},selected).entry[0].resource.section;
   for(const [,,label] of groups){
     const html=sections.find(s=>s.text.div.includes(label+' records')).text.div;
     assert(html.includes('<ul><li><b>Clinic A:</b> '+label+' records weren&apos;t shared'));
     assert.doesNotMatch(html,/No (allergies|intolerances) found/);
   }
 }finally{w.close();}
});

test('IPS groups review actions, combines duplicate cells and dates only exceptions to the common review day',async()=>{
 const {w}=await open();
 try{
   const yes={status:'active',when:'2026-12-15'};
   const brand='Norvasc 5 MG Oral Tablet',generic='Amlodipine 5 MG Oral Tablet';
   const rows=[
     {name:brand,brandWarning:true,brandPartner:generic},
     {name:generic,brandWarning:true,brandPartner:brand,directions:'Take 1 daily'},
     {name:'Metformin 1000 MG Oral Tablet',duplicateMedicine:'metformin'},
     {name:'Metformin 500 MG Oral Tablet',duplicateMedicine:'metformin'},
     {name:'Dose',differentDose:true,fills:[{gap:true}]},
     {name:'Stopped',statusConflict:true},
     {name:'Late',fills:[{gap:true}]},
     {name:'Unknown',answer:{status:'unknown',when:'Dec 10, 2026 · 12:00 PM'}},
     {name:'Regular 2 MCG Oral Capsule',clinicianReview:true,multipleStrengths:true}
   ].map(row=>({answer:yes,...row}));
   const render=items=>w.HTT_HEALTH_LINK.bundle({name:'Demo'},[{kind:'meds',clinic:'North',rows:items}])
     .entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
   const html=render(rows);
   assert.equal(html.split('Dec 15, 2026').length,2);
   assert.match(html,/Patient reviewed this list on <b>Dec 15, 2026/);
   assert.match(html,/&#9888;&#65038;.*Needs clinician review \(8\)/);
   const xml=new w.DOMParser().parseFromString(html,'application/xhtml+xml');
   const [review,clear]=xml.querySelectorAll('table');
   assert.equal(clear.previousElementSibling.textContent,'✓ No discrepancies found (1)');
   assert.equal(clear.previousElementSibling.querySelector('span').getAttribute('style'),'color:#1b7a3a');
   assert.deepEqual([...review.querySelectorAll('[colspan="5"]')].map(x=>x.textContent),[
     'Possible duplicates (4)','Dose or directions differ (1)','Patient may have stopped (1)',
     'Overdue refill (1)','Patient unsure or didn’t answer (1)']);
   assert.deepEqual([...review.querySelectorAll('[rowspan="2"]')].map(x=>x.textContent),
     ['Possible duplicate: brand and generic','Confirm which metformin order is current']);
   assert.deepEqual([...review.querySelectorAll('td:first-child:not([colspan]) b')].map(x=>x.textContent),
     ['Amlodipine 5 mg tablet','Norvasc 5 mg tablet','Metformin 500 mg tablet','Metformin 1000 mg tablet','Dose','Stopped','Late','Unknown']);
   assert.equal(review.querySelector('tr:last-child td:nth-child(2)').textContent,'UnsureDec 10, 2026');
   assert.equal(html.split('Confirm with patient').length,2);
   assert.equal(clear.querySelectorAll('th').length,4);
   assert.equal(clear.querySelector('td').textContent,'Regular 2 mcg capsule');
   assert.match(render([rows[1]]),/Possible duplicate: Norvasc<\/td>/);
 }finally{w.close();}
});

test('IPS standalone patient reports use clinic labels and flag only non-Yes answers',async()=>{
 const {w}=await open();
 try{
   const rows=['active','completed','unknown','not-taken','on-hold'].map(status=>({
     name:status,fromPatient:true,sources:()=>[{resource:{resourceType:'MedicationStatement',id:status,status,
       medicationCodeableConcept:{text:status},dateAsserted:'2026-11-03'}}]
   }));
   const doc=w.HTT_HEALTH_LINK.bundle({name:'Demo'},[{kind:'medUse',clinic:'Riverbend Clinic (sample)',rows}]);
   const html=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
   const xml=new w.DOMParser().parseFromString(html,'application/xhtml+xml');
   const reports=[...xml.querySelectorAll('tbody tr')].filter(tr=>tr.children.length>1);
   assert.deepEqual(reports.map(r=>r.children[1].textContent),
     ['Finished','No','Paused','Unsure','Yes'].map(x=>x+'Told Riverbend Clinic, Nov 3, 2026'));
   for(const tr of reports.slice(0,4))assert.equal(tr.lastElementChild.textContent,'Confirm with patient');
   assert.equal(reports.at(-1).children.length,4);
   assert.doesNotMatch(html,/&#10003; Yes|Patient reviewed this list/);
 }finally{w.close();}
});

test('IPS immunizations are oldest first with patient doses, source warnings and undated entries last',async()=>{
 const {w}=await open();
 try{
   const vaccine=(name,date)=>({name,sources:()=>[{resource:{resourceType:'Immunization',id:name,status:'completed',
     vaccineCode:{text:name},occurrenceDateTime:date}}]});
   const rows=[{name:'Unknown date',added:true},vaccine('Flu','2026-10-06T12:00:00Z'),vaccine('Tdap','2021-05-20'),
     {name:'Shingles',dose:'Dose 2 of 2',date:'2024-02-03',added:true,right:'Added by you'}];
   const doc=w.HTT_HEALTH_LINK.bundle({name:'Demo'},[{kind:'vax',clinic:'North',rows},
     {kind:'vax',clinic:'South',rows:[],missing:[{type:'Immunization',notShared:false}],wholeUnavailable:true}]);
   const html=doc.entry[0].resource.section.find(s=>s.title==='Immunizations').text.div;
   const xml=new w.DOMParser().parseFromString(html,'application/xhtml+xml');
   assert.match(xml.querySelector('li').textContent,/South: Vaccination records couldn't be retrieved/);
   assert.deepEqual([...xml.querySelectorAll('tr')].map(tr=>[...tr.children].map(td=>td.textContent)),[
     ['Date','Vaccine','Origin'],['May 20, 2021','Tdap','North'],['Feb 3, 2024','ShinglesDose 2 of 2','Patient stated in app'],
     ['Oct 6, 2026','Flu','North'],['—','Unknown date','Patient stated in app']]);
   assert.match(html,/#555">Dose 2 of 2/);
   assert.doesNotMatch(html,/Added by you/);
 }finally{w.close();}
});

test('IPS pairs a paused metformin report with an unanswered order and keeps both answers visible',async()=>{
 const {w}=await open();
 try{
   const sections=[
     {kind:'meds',clinic:'North',rows:[{name:'Metformin 500 MG Oral Tablet',duplicateMedicine:'metformin'}]},
     {kind:'meds',clinic:'Riverbend Clinic',rows:[{name:'Metformin 1000 MG Oral Tablet',duplicateMedicine:'metformin'}]},
     {kind:'medUse',clinic:'Riverbend Clinic',rows:[{name:'Metformin 1000 MG Oral Tablet',fromPatient:true,
       sources:()=>[{resource:{resourceType:'MedicationStatement',id:'paused',status:'on-hold',dateAsserted:'2026-12-11',
         medicationCodeableConcept:{text:'Metformin 1000 MG Oral Tablet'}}}]}]}
   ];
   const doc=w.HTT_HEALTH_LINK.bundle({name:'Demo'},sections);
   const html=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
   const xml=new w.DOMParser().parseFromString(html,'application/xhtml+xml');
   const [group,first,second]=xml.querySelectorAll('tbody tr');
   assert.equal(group.textContent,'Possible duplicates (2)');
   assert.equal(first.children[1].textContent,'Not answered');
   assert.equal(second.children[1].textContent,'PausedTold Riverbend Clinic, Dec 11, 2026');
   assert.equal(first.querySelector('[rowspan="2"]').textContent,'Confirm which metformin order is current');
   assert.equal(second.children.length,4);
   assert.doesNotMatch(html,/Confirm with patient/);
 }finally{w.close();}
});

test('IPS keeps a brand and generic together when only one has a Yes answer',async()=>{
 const {w}=await open();
 try{
   const {brand,generic}=require('./rxnav-fixture.js');
   const rows=[{name:brand,brandWarning:true,brandPartner:generic,answer:{status:'active'}},
     {name:generic,brandWarning:true,brandPartner:brand}];
   const doc=w.HTT_HEALTH_LINK.bundle({name:'Demo'},[{kind:'meds',clinic:'North',rows}]);
   const html=doc.entry[0].resource.section.find(s=>s.title==='Medication Summary').text.div;
   const xml=new w.DOMParser().parseFromString(html,'application/xhtml+xml');
   const [group,first,second]=xml.querySelectorAll('tbody tr');
   assert.equal(group.textContent,'Possible duplicates (2)');
   assert.equal(first.children[1].textContent,'Not answered');
   assert.equal(second.children[1].textContent,'✓ Yes');
   assert.equal(first.querySelector('[rowspan="2"]').textContent,'Possible duplicate: brand and generic');
   assert.equal(second.children.length,4);
   assert.doesNotMatch(html,/Confirm with patient/);
 }finally{w.close();}
});

async function medicationChanges(w) {
  const menu=w.document.querySelector('#sidecard select');
  menu.value='changed';
  menu.dispatchEvent(new w.Event('change',{bubbles:true}));
  await settle();
  return w.document.querySelector('#sidecard .sidescroll');
}

function monthStartAgo(months) {
  const now=new Date();
  return new Date(Date.UTC(now.getFullYear(),now.getMonth()-months,1)).toISOString().slice(0,10);
}

async function changeEndpoint(w,side,year,month,day) {
  const trigger=w.document.querySelector('.htt-date-trigger[aria-label^="'+side+':"]');
  trigger.click(); await settle();
  const picker=trigger.closest('.htt-date-picker');
  for(const [name,value] of [['Year',year],['Month',month-1]]){
    const menu=picker.querySelector('select[aria-label="'+name+'"]');
    menu.value=String(value);
    menu.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  }
  [...picker.querySelectorAll('.htt-date-calendar button')].find(b=>b.textContent===String(day)).click();
  await settle();
}

test('Patient navigation hides review topics and redundant footers for all three samples',async()=>{
  for(const sample of ['eleanor','specialty-ra','oncology-crc']){
    const {w,errors}=await storyCase(sample);
    try{
      const d=w.document,menu=d.querySelector('#topicSel');
      assert(button(w,'Custom dates'));
      assert(!button(w,'What changed'));
      assert.doesNotMatch(menu.textContent,/What changed|Completed reviews/);
      assert(!menu.querySelector('[value=changed],[value=done]'));
      assert.doesNotMatch(d.body.textContent,/How items are linked to your conditions|Records may be incomplete or incorrect|Read-only FHIR sandbox connection/);
      assert(button(w,'See where my records come from →'));
      assert(button(w,'About your records'));
      assert.deepEqual(errors,[]);
    }finally{w.close();}
  }
});

test('Clinicians retain clinical updates, completed reviews and record explanations',async()=>{
  const {w,errors}=await storyCase('eleanor',true);
  try{
    const d=w.document;
    assert.match(d.querySelector('#topicSel').textContent,/Clinical updates.*Completed reviews/);
    assert.match(d.body.textContent,/How items are grouped under conditions/);
    assert.match(d.body.textContent,/Read-only FHIR sandbox connection/);
    await recordTopic(w,'done');
    assert.match(d.querySelector('#revpanel').textContent,/Completed reviews/);
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('What changed shortcut opens the sidebar for the selected dates and keeps the menu in sync',async()=>{
  const {dom,w,errors}=await open({enableReviewTopics:true});
  try {
    const shortcut=button(w,'What changed');
    assert.equal(shortcut.previousElementSibling,button(w,'Custom dates'));
    button(w,'Last year').click();
    await settle();
    shortcut.click();
    await settle();
    const menu=w.document.querySelector('#sidecard select');
    assert.equal(menu.value,'changed');
    assert.equal(w.document.activeElement,menu);
    assert.match(w.document.querySelector('.change-period').textContent,/Last year/);
    menu.value='meds';
    menu.dispatchEvent(new w.Event('change',{bubbles:true}));
    await settle();
    assert.equal(w.document.querySelector('.change-list'),null);
    assert.deepEqual(errors,[]);
  }finally{dom.window.close();}
});

test('What changed ranks relative changes before single, zero-baseline and noncomparable results',async()=>{
  const Observation=[];
  function series(name,days,values,comparable=true){
    days.forEach((day,i)=>Observation.push({...input.Observation[0],id:'obs'+Observation.length,
      effectiveDateTime:'2024-05-'+day,code:{text:name,coding:[{system:'https://example.org',code:name}]},
      valueQuantity:{value:values[i],unit:'mg/dL'},method:comparable?{text:'Standard'}:undefined,
      performer:[{display:'Clinic'}],referenceRange:[{high:{value:100}}]}));
  }
  series('Small',['10','20'],[1000,1010]);
  series('Large',['10','11','12','13'],[4,2,2,2]);
  series('Tie',['10','14'],[10,15]);
  series('Single',['25'],[2]);
  series('Zero',['10','24'],[0,20]);
  series('Uncertain',['10','26'],[1,100],false);
  const {dom,w,errors}=await open({enableReviewTopics:true,data:{Observation}});
  try{
    button(w,'All time').click();await settle();
    const side=await medicationChanges(w);
    assert.deepEqual([...side.querySelectorAll('.labs .change-entry b')].map(b=>b.textContent),
      ['Tie','Large','Small','Uncertain','Single','Zero']);
    assert.deepEqual(errors,[]);
  }finally{dom.window.close();}
});

test('What changed shows the first reading only for ranked series with more than three results',async()=>{
  const Observation=[];
  for(const [name,values] of Object.entries({
    Ranked:[8.4,8,7.9,7.4], Three:[9,8,7], Single:[1], Zero:[0,1,2,3], Incomparable:[10,20,30,40]
  })){
    values.forEach((value,i)=>Observation.push({...input.Observation[0],id:name+i,
      effectiveDateTime:'2024-05-'+(10+i),code:{text:name,coding:[{system:'https://example.org',code:name}]},
      valueQuantity:{value,unit:'mg/dL'},method:name==='Incomparable'?undefined:{text:'Standard'},
      performer:[{display:'Clinic'}],referenceRange:[{high:{value:100}}]}));
  }
  const {dom,w,errors}=await open({enableReviewTopics:true,data:{Observation}});
  try{
    button(w,'All time').click();await settle();
    const side=await medicationChanges(w);
    assert.deepEqual([...side.querySelectorAll('.change-since')].map(e=>e.textContent),
      ['8.4 → 7.4 mg/dL since May 10, 2024']);
    button(w,'Custom dates').click();await settle();
    await changeEndpoint(w,'From',2024,5,11);
    assert.equal(side.querySelector('.change-since'),null);
    assert.deepEqual(errors,[]);
  }finally{dom.window.close();}
});

test('What changed ranks Eleanor’s selected dates and explains collapsed-only sections',async()=>{
  const data={};
  for(const {resource:r} of require('../assets/cases/eleanor.json').entry)(data[r.resourceType]??=[]).push(r);
  const {dom,w,errors}=await open({enableReviewTopics:true,data,patientRecord:data.Patient[0],beforeStart:w=>{
    const clock=new Date(2026,11,21,12).getTime();
    w.Date=class extends w.Date{constructor(...args){super(...(args.length?args:[clock]));}static now(){return clock;}};
  }});
  try{
    const side=await medicationChanges(w);
    const top=()=>[...side.querySelectorAll('.labs > .change-entry b')].map(b=>b.textContent);
    assert.deepEqual(top(),['NT-proBNP','LDL cholesterol']);
    assert.deepEqual([...side.querySelectorAll('.labs > .change-entry .change-since')].map(e=>e.textContent),
      ['1,450 → 310 pg/mL since May 10, 2022','120 → 60 mg/dL since May 10, 2022']);
    const headline=side.querySelector('.labs .change-since');
    assert.equal(headline.previousElementSibling.textContent,'Last 3 results');
    assert.equal(headline.nextElementSibling.textContent,'410 · 360 · 310 pg/mL');
    assert.match(side.querySelector('.labs .change-more b').textContent,/ejection fraction/i);
    assert.match(side.querySelector('.labs').textContent,/Sample results may not be directly comparable/);
    assert.equal(side.querySelectorAll('.change-empty').length,0);
    button(w,'Last year').click();await settle();
    assert.deepEqual(top(),['NT-proBNP','A1c']);
    assert.equal(side.querySelectorAll('.change-since').length,0);
    assert.deepEqual([...side.querySelectorAll('summary + .change-empty')].map(e=>e.textContent),[
      'No hospital stays, emergency or urgent care visits, or condition changes in these dates.',
      'No medication changes in these dates.']);
    assert.equal(side.querySelectorAll('.change-empty + .change-more:not([open])').length,2);
    button(w,'Custom dates').click();await settle();
    await changeEndpoint(w,'From',2024,5,1);
    await changeEndpoint(w,'To',2024,5,5);
    assert.deepEqual(top(),['Glucose','Heart rate']);
    assert.deepEqual(errors,[]);
  }finally{dom.window.close();}
});

test('What changed follows all presets, includes both selected days, and resets custom dates',async()=>{
  const rx=input.MedicationRequest[0];
  const year=new Date().getFullYear()-2;
  const date=day=>year+'-05-'+String(day).padStart(2,'0');
  const common={subject:rx.subject,medicationCodeableConcept:rx.medicationCodeableConcept,status:'completed'};
  const data={
    MedicationRequest:[4,5,10,11].map(day=>({...rx,id:'order'+day,authoredOn:date(day),dosageInstruction:[{text:'Instruction '+day}]})),
    MedicationDispense:[3,9,17].map(day=>({...common,resourceType:'MedicationDispense',id:'fill'+day,whenHandedOver:date(day),daysSupply:{value:30,unit:'days'}})),
    Procedure:[4,5,10,11].map(day=>({resourceType:'Procedure',id:'p'+day,subject:rx.subject,status:'completed',performedDateTime:date(day),code:{text:'Procedure '+day}}))
  };
  const {dom,w,errors}=await open({enableReviewTopics:true,data});
  try {
    await medicationChanges(w);
    const side=()=>w.document.querySelector('.change-list');
    const period=()=>side().querySelector('.change-period').textContent;
    assert.match(period(),/Last 5 years/);
    assert.equal(side().querySelectorAll('.rx .change-entry').length,5);
    for(const name of ['Last year','Last 10 years','All time','Last 5 years']){
      button(w,name).click();await settle();
      assert(period().startsWith(name),period());
      assert.equal(side().querySelectorAll('.rx .change-entry').length,name==='Last year'?0:5);
    }
    button(w,'Custom dates').click();await settle();
    await changeEndpoint(w,'From',year,5,5);
    await changeEndpoint(w,'To',year,5,10);
    assert.equal(period(),'Custom datesMay 5–10, '+year);
    assert.equal(side().querySelectorAll('.labs .change-entry').length,2);
    assert.equal(side().querySelector('.labs .change-empty').textContent,'No lab or vital sign results in these dates.');
    const dates=()=>[...side().querySelectorAll('.rx .change-entry small')].map(x=>x.textContent);
    assert.deepEqual(dates(),[10,5,9].map(day=>'May '+day+', '+year));
    await changeEndpoint(w,'From',year,5,10);
    assert.deepEqual(dates(),['May 10, '+year]);
    button(w,'Last 5 years').click();await settle();
    assert.match(period(),/Last 5 years/);
    assert.equal(side().querySelectorAll('.rx .change-entry').length,5);
    assert.deepEqual(errors,[]);
  }finally{dom.window.close();}
});

for(const file of ['eleanor','specialty-ra','oncology-crc','riverbend']){
  test('What changed groups dated events, medicines, and results for '+file,async()=>{
    const data={};
    for(const {resource:r} of require('../assets/cases/'+file+'.json').entry)(data[r.resourceType]??=[]).push(r);
    const {dom,w,errors}=await open({enableReviewTopics:true,data,patientRecord:data.Patient?.[0]||patient});
    try{
      button(w,'All time').click();await settle();
      const side=await medicationChanges(w);
      assert.deepEqual([...side.querySelectorAll('.change-block>summary')].map(e=>e.textContent),
        ['Key health events','Medications','Health records']);
      assert(side.querySelector('.rx .change-entry'));
      if(file==='eleanor'){
        assert.match(side.querySelector('.events').textContent,/Hospital stay/);
        assert.match(side.querySelector('.rx').textContent,/Carvedilol.*12.5 MG → 25 MG/i);
        assert.match(side.querySelector('.rx').textContent,/Furosemide.*Directions changed/);
        assert.match(side.querySelector('.labs').textContent,/Potassium/);
        button(w,'Custom dates').click();await settle();
        await changeEndpoint(w,'From',2024,5,8);
        await changeEndpoint(w,'To',2024,5,21);
        assert.doesNotMatch(side.querySelector('.events').textContent,/Hospital stay/);
        const k=[...side.querySelectorAll('.labs button')].find(b=>b.textContent.includes('Potassium'));
        assert(k);
        k.click();await settle();
        assert.match(side.textContent,/5\.7 mmol/);
        assert.doesNotMatch(side.textContent,/2025|2026/);
      }
      assert.deepEqual(errors,[]);
    }finally{dom.window.close();}
  });
}

test('What changed shows connected orders and changed directions newest first, with original details',async()=>{
  const rx=input.MedicationRequest[0];
  const data={MedicationRequest:[
    {...rx,id:'new',authoredOn:monthStartAgo(1),dosageInstruction:[{text:'Two tablets daily'}]},
    {...rx,id:'prior',authoredOn:monthStartAgo(11),status:'stopped'},
    {...rx,id:'old',authoredOn:monthStartAgo(12)},
    {...rx,id:'future',authoredOn:monthStartAgo(-1)},
    input.MedicationRequest[1]
  ]};
  const {dom,w,errors}=await open({enableReviewTopics:true,data});
  try {
    const side=await medicationChanges(w);
    const rows=side.querySelectorAll('button');
    // The default five-year range includes the order just outside the former 12-month cutoff.
    assert.equal(rows.length,3);
    assert.match(rows[2].textContent,/Order recorded/);
    assert.match(rows[0].textContent,/Directions changed.*One tablet daily → Two tablets daily/);
    assert.match(rows[1].textContent,/Order recorded.*Order status: Stopped/);
    assert.doesNotMatch(side.textContent,/Started|Restarted|Last one|Undated example/);
    rows[0].click();await settle();
    assert.match(w.document.querySelector('#sidecard').textContent,/Previous recorded directions/);
    assert.deepEqual(errors,[]);
  } finally {dom.window.close();}
});

test('What changed uses the latest completed fill and administration without inferring medication use',async()=>{
  const {subject,medicationCodeableConcept}=input.MedicationRequest[0];
  const common={subject,medicationCodeableConcept,status:'completed'};
  const data={
    MedicationDispense:[3,2].map(i=>({...common,resourceType:'MedicationDispense',id:'fill'+i,whenHandedOver:monthStartAgo(i),daysSupply:{value:90,unit:'days'}})),
    MedicationAdministration:[4,1].map(i=>({...common,resourceType:'MedicationAdministration',id:'dose'+i,effectiveDateTime:monthStartAgo(i),dosage:{text:'Dose '+i}}))
  };
  const {dom,w,errors}=await open({enableReviewTopics:true,data});
  try {
    const side=await medicationChanges(w);
    const rows=side.querySelectorAll('button');
    assert.equal(rows.length,2);
    assert.match(rows[0].textContent,/Last dose given.*Dose 1/);
    assert.match(rows[1].textContent,/Last recorded fill/);
    assert.doesNotMatch(side.textContent,/Started|Restarted|Stopped|Order recorded/);
    rows[1].click();await settle();
    assert.match(w.document.querySelector('#sidecard').textContent,/Fill .*Pharmacy fill record/);
    assert.deepEqual(errors,[]);
  } finally {dom.window.close();}
});

test('What changed limits the empty message to available records',async()=>{
  const {dom,w,errors}=await open({enableReviewTopics:true,data:{MedicationRequest:[input.MedicationRequest[1]]}});
  try {
    const side=await medicationChanges(w);
    assert.match(side.textContent,/No medication updates found in the available records/);
    assert.deepEqual(errors,[]);
  } finally {dom.window.close();}
});

test('What changed opens a dated patient update even when the connected order has no date',async()=>{
  const {dom,w,errors}=await open({enableReviewTopics:true,data:{MedicationRequest:[{...input.MedicationRequest[0],authoredOn:undefined}]}});
  try {
    w.document.querySelector('#sidecard .medication-card-button').click();await settle();
    button(w,'? Not sure').click();await settle();await saveMedAnswer(w);
    const side=await medicationChanges(w);
    const row=side.querySelector('button');
    assert.match(row.textContent,/Your update.*not sure/);
    row.click();await settle();
    assert.match(w.document.querySelector('#sidecard').textContent,/Reported.*not sure|not sure.*Reported/);
    assert.deepEqual(errors,[]);
  } finally {dom.window.close();}
});

test('sharing explains the passcode and the attempt limit',()=>{
 const template=fs.readFileSync(path.join(root,'assets/app-template.json'),'utf8');
 assert.equal(template.split('Opening this link requires the 6-digit passcode. After 5 wrong tries, the link stops working. Expiration and revocation are not verified.').length,2);
 assert.match(template,/Your link will be protected/);
 assert.doesNotMatch(template,/Anyone with (this|the) link can decrypt/i);
});

for(const mode of ['manual','idle']){
 test('active passcodes are cleared on '+mode+' sign-out',async()=>{
   const patientRecord={...patient,identifier:[{system:'https://health-through-time.example/synthetic',value:'test'}]};
   const {w}=await rememberOpen({},{simulateHosting:true,patientRecord,serverUrl:'https://r4.smarthealthit.org'});
   try{
     const d=w.document;
     const saved=await saveExample(w);
     w.mockJose={CompactEncrypt:class{setProtectedHeader(){return this;}async encrypt(){return 'opaque';}}};
     w.fetch=async()=>({ok:true,json:async()=>({id:'demo',managementToken:'credential'})});
     button(w,'Share my health information').click();await settle();
     button(w,'Create my link').click();await settle();
     assert(d.querySelector('htt-link-code strong'));
     assert(JSON.stringify(w.sessionStorage).includes('passcode'));
     assert.deepEqual({...w.localStorage},saved);
     if(mode==='manual'){
       w.HTT_PRIVACY.confirmSignOut();
       d.querySelector('dialog[aria-labelledby="htt-signout-title"] button').click();
     }else{
       w.Date.now=()=>Date.now()+16*60000;
       w.dispatchEvent(new w.Event('focus'));
     }
     assert(w.HTT_PRIVACY.ended);
     assert(!JSON.stringify(w.sessionStorage).includes('passcode'));
     assert(!d.querySelector('.htt-passcode'));
     assert.equal(w.HTT_HEALTH_LINK.list().length,0);
   }finally{w.close();}
 });
}

test('Check lists all chosen records by clinic and returns to the selected category',async()=>{
 const [person,...entries]=require('../assets/cases/eleanor.json').entry;
 const data={};
 for(const {resource:r} of entries)(data[r.resourceType]??=[]).push(r);
 const {w}=await open({patientRecord:person.resource,data,serverUrl:'https://r4.smarthealthit.org',
   readRiverbend:()=>structuredClone(require('../assets/cases/riverbend.json'))});
 try{
   const d=w.document,click=async el=>{assert(el);el.click();await settle();};
   const select=d.querySelector('#sidecard select');
   select.value='sources';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
   await click(button(w,'Add Riverbend Clinic (sample)'));await click(button(w,'Connect Riverbend Clinic'));
   await click(button(w,'Share my health information'));
   const panel=d.querySelector('#htt-sharing-dialog');
   assert.doesNotMatch(panel.textContent,/Refresh records|Clear selections|Edit choices|Jump to preview/);
   assert.equal(panel.querySelectorAll('.flow-steps li').length,3);
   assert(panel.querySelector('[data-pick=vax] .flow-toggle').disabled);
   assert.match(panel.querySelector('[data-pick=vax]').textContent,/Your clinic sent none/);
   await click(panel.querySelector('[aria-label="Optional second source"] [data-pick=medUse] .flow-toggle'));
   await nextStep(w);
   const check=d.getElementById('share-step-2').parentNode;
   assert.match(check.textContent,/SMART FHIR sandbox.*Riverbend Clinic.*Reported medication use/s);
   assert.equal(check.querySelector('.sheet-section').querySelectorAll('li').length,10);
   assert.match(check.textContent,/Aspirin 81 mg tablet/);
   assert.doesNotMatch(check.textContent,/and 2 more|Good to know|See it the way they will|Print summary/);
   const omitted=check.querySelector('.sheet-omitted').textContent;
   assert.match(omitted,/Allergies.*Lab results.*Procedures and devices.*Hospital stays and visits/);
   assert.doesNotMatch(omitted,/Vaccinations|Health conditions/);
   const questions=panel.querySelector('.visit-choice');
   assert(!questions.closest('[role=group]'));
   assert.equal(questions.previousElementSibling.textContent,'Your questions');
   assert(panel.querySelector('[aria-label="Optional second source"]').compareDocumentPosition(questions)&4);
   let target;
   w.HTMLElement.prototype.scrollIntoView=function(){target=this;};
   await click(check.querySelector('.sheet-section:last-of-type button'));
   assert.equal(target,panel.querySelector('[aria-label="Optional second source"] [data-pick=medUse]'));
   assert.equal(d.activeElement,target.querySelector('button'));
   assert.equal(target.closest(".clinic-list").hidden,false);
   await nextStep(w);
   await click(button(w,'Change'));
   const row=panel.querySelector('[data-pick=meds]');
   assert.equal(target,row);
   await click(row.querySelector('button'));await click(row.querySelector('summary'));
   for(const el of [...row.querySelectorAll('input')].slice(0,4))await click(el);
   assert.match(row.textContent,/4 of 10 chosen/);
   await nextStep(w);
   assert.equal(check.querySelector('.sheet-section').querySelectorAll('li').length,4);
 }finally{w.close();}
});

test('share questions sync with the visit draft and leave existing snapshots unchanged',async()=>{
 const {w}=await open({virtualConsole:new (require('jsdom').VirtualConsole)()});
 try{
   const d=w.document,click=async el=>{assert(el);el.click();await settle();};
   const share=()=>click(button(w,'Share my health information'));
   w.HTT_RECORD.shareIdentity={synthetic:true,name:'Demo'};
   let snapshot;
   w.HTT_HEALTH_LINK.create=async(id,sections)=>{
     snapshot=w.HTT_HEALTH_LINK.bundle(id,sections);
     return 'https://example.org/test';
   };
   await share();
   const add=async text=>{d.getElementById('share-new-question').value=text;await click(button(w,'+ Add'));};
   await add('First question?');
   assert(d.querySelector('.question-line input').checked);
   assert.equal(d.querySelector('.visit-choice .flow-toggle').getAttribute('aria-checked'),'true');
   await click(button(w,'Edit'));
   d.getElementById('share-edit-question').value='Updated question?';
   await click(d.querySelector('#share-edit-question + button'));
   await nextStep(w);
   assert.match(d.querySelector('.sheet-section:last-of-type').textContent,/My questions \(1\).*Updated question\?/);
   await nextStep(w);await nextStep(w);
   assert.match(JSON.stringify(snapshot),/Updated question/);
   await share();await share();await add('Later question?');
   assert.doesNotMatch(JSON.stringify(snapshot),/Later question/);
   await click(button(w,'Remove'));
   await share();await click(d.querySelector('#htt-visit-trigger'));
   assert.equal(d.getElementById('htt-visit-note').value,'Later question?');
   w.Date.now=()=>Date.now()+16*60000;w.dispatchEvent(new w.Event('focus'));
   assert(!JSON.stringify(w.sessionStorage).includes('Later question'));
 }finally{w.close();}
});
test('wallet removes only the final period from directions and preserves the source',async()=>{
  const text='Take 0.5 mg in the a.m. with food.';
  const order={...input.MedicationRequest[0],dosageInstruction:[{text}]};
  const {dom,w,errors}=await open({data:{MedicationRequest:[order]}});
  try{
    button(w,'Emergency wallet card').click();
    assert.equal(w.document.querySelector('.wc-med span').textContent,'Take 0.5 mg in the a.m. with food');
    assert.equal(order.dosageInstruction[0].text,text);
    assert.deepEqual(errors,[]);
  }finally{dom.window.close();}
});

test('wallet reflects yes, unsure and not taking without changing the prescription',async()=>{
  const {dom,w,errors}=await open();
  const d=w.document;
  const card=()=>d.querySelector('#sidecard .medication-card-button');
  const preview=()=>{
    button(w,'Emergency wallet card').click();
    return d.querySelector('#htt-wallet');
  };
  const close=()=>d.querySelector('#htt-wallet .wc-controls button').click();
  const answer=async label=>{card().click();await settle();button(w,label).click();await settle();await saveMedAnswer(w);};
  try{
    const initial=preview();
    const drug=initial.querySelector('.wc-med b').textContent;
    assert.match(initial.textContent,/Unconfirmed orders/);
    let prints=0;
    w.print=()=>prints++;
    button(w,'Print wallet card').click();
    assert.equal(prints,1);
    close();
    assert(!d.querySelector('#htt-wallet'));
    await answer('✓ Yes');
    assert.match(preview().textContent,/Reported taking/);
    assert.equal(d.querySelector('.wc-med b').textContent,drug);
    close();
    await answer('? Not sure');
    assert.match(preview().textContent,/Unsure/);
    assert.doesNotMatch(d.querySelector('.wc-paper').textContent,/Reported taking/);
    close();
    await answer('✕ No');
    assert(!preview().textContent.includes(drug));
    close();
    assert.deepEqual(errors,[]);
  }finally{dom.window.close();}
});

test('wallet distinguishes unavailable, empty and documented allergies and safely prints only chart text',async()=>{
  for(const fail of [[],['AllergyIntolerance','MedicationRequest','Condition']]){
    const {dom,w,errors}=await open({data:{},fail});
    try{
      button(w,'Emergency wallet card').click();
      const paper=w.document.querySelector('.wc-paper');
      assert.match(paper.textContent,fail.length?/Allergy records could not load/:/No current entries returned/);
      assert.doesNotMatch(paper.textContent,/No known allergies/);
      if(fail.length)assert.match(paper.textContent,/Prescription records could not load/);
      assert.deepEqual(errors,[]);
    }finally{dom.window.close();}
  }
  const {dom,w}=await open({patientRecord:{...patient,deceasedBoolean:true}});
  try{assert(!button(w,'Emergency wallet card'));}finally{dom.window.close();}
});

for(const file of ['eleanor','specialty-ra','oncology-crc','riverbend']){
  test('wallet uses only the current patient and chart for '+file,async()=>{
    const data={};
    for(const {resource:r} of require('../assets/cases/'+file+'.json').entry)(data[r.resourceType]??=[]).push(r);
    const {dom,w,errors}=await open({data,patientRecord:data.Patient[0]});
    try{
      button(w,'Emergency wallet card').click();
      const paper=w.document.querySelector('.wc-paper');
      assert(paper.textContent.includes(data.Patient[0].name[0].family));
      assert.equal(paper.querySelector('img, a, canvas, script'),null);
      if(file==='eleanor'){
        assert.match(paper.textContent,/Penicillin · Hives \(moderate\)/);
        assert.equal(paper.querySelectorAll('.wc-med').length,10);
        const insulin=[...paper.querySelectorAll('.wc-med')].find(row=>row.textContent.includes('Insulin glargine'));
        assert.equal(insulin.querySelector('span').textContent,'10 units under the skin at bedtime');
        assert.match(paper.textContent,/49 mg \/ 51 mg twice daily/);
        assert.doesNotMatch(paper.textContent,/Lisinopril/i);
      }
      assert.deepEqual(errors,[]);
    }finally{dom.window.close();}
  });
}

test('30-minute link uses the same deadline for hosting, QR, countdown, tab resume and expiry',async()=>{
  const patientRecord={...patient,identifier:[{system:'https://health-through-time.example/synthetic',value:'test'}]};
  const {w,dom,errors}=await open({simulateHosting:true,patientRecord,serverUrl:'https://r4.smarthealthit.org'});
  try{
    const d=w.document;
    let now=Math.floor(Date.now()/1000)*1000,expiry;
    w.Date.now=()=>now;
    w.mockJose={CompactEncrypt:class{setProtectedHeader(){return this;}async encrypt(){return 'mock';}}};
    w.fetch=async(url,opts)=>{
      if(url.endsWith('/file'))return {ok:true};
      expiry=JSON.parse(opts.body).exp;
      return {ok:true,json:async()=>({id:'front-desk',managementToken:'mock-token'})};
    };
    const share=async()=>{button(w,'Share my health information').click();await settle();};
    await share();await nextStep(w);await nextStep(w);
    assert.equal(button(w,'30 minutes').getAttribute('aria-pressed'),'true');
    button(w,'24 hours').click();await settle();
    button(w,'30 minutes').click();await settle();
    await nextStep(w);
    assert.equal(expiry,now/1000+1800);
    const url=d.querySelector('.htt-share-ready a').href;
    assert.equal(JSON.parse(Buffer.from(url.split('shlink:/')[1],'base64url')).exp,expiry);
    const clock=d.querySelector('htt-link-code htt-countdown');
    const time=()=>clock.querySelector('time').textContent;
    assert.equal(time(),'30:00');
    const advance=async seconds=>{
      now+=seconds*1000;
      d.dispatchEvent(new w.Event('visibilitychange'));
      await settle();
    };
    // Keep the 15-minute privacy timeout independent of the link deadline.
    await advance(850);
    button(w,'Stay signed in').click();
    await advance(50);
    assert.equal(time(),'15:00');
    assert.equal(clock.querySelector('progress').position,0.5);
    await advance(800);
    button(w,'Stay signed in').click();
    await advance(40);
    assert.equal(time(),'01:00');
    assert.match(clock.textContent,/Sharing ends soon/);
    assert(clock.classList.contains('ending'));
    await share();await advance(50);await share();
    assert.equal(d.querySelector('htt-link-manager time').textContent,'00:10');
    await advance(10);
    assert.match(d.querySelector('htt-link-manager').textContent,/Expired/);
    assert(!d.querySelector('htt-countdown, .htt-passcode, #htt-health-qr'));
    assert.deepEqual(errors,[]);
  }finally{dom.window.close();}
});

test('Opt-in restores patient entries and questions after sign-out without restoring unsaved forms',async t=>{
  const options={serverUrl:'https://r4.smarthealthit.org'};
  const {w}=await rememberOpen({},options);
  t.after(()=>w.close());
  const topic=async(win,value)=>{
    const select=win.document.querySelector('#sidecard select');
    select.value=value;
    select.dispatchEvent(new win.Event('change',{bubbles:true}));
    await settle();
  };
  const d=w.document;
  const examples={vax:'Flu',allergies:'Kiwi',tests:'Copper',visits:'Urgent care visit',procs:'Surgery',conds:'Asthma'};
  for(const [value,name] of Object.entries(examples)){
    await topic(w,value);
    await rememberClick([...d.querySelectorAll('#sidecard button')].find(el=>el.matches('.record-add')));
    if(value==='visits')await rememberClick(d.querySelector('.visit-dialog input[value="Urgent care"]'));
    const field=value==='visits'?d.querySelector('.visit-dialog input[name=reason]'):d.querySelector('#sidecard input[list^="sg-"]');
    assert(field,value);
    field.value=name;
    field.dispatchEvent(new w.Event('input',{bubbles:true}));
    field.dispatchEvent(new w.Event('change',{bubbles:true}));
    await settle();
    if(value==='visits'){
      await rememberClick(d.querySelector('.visit-dialog [name=dxUnknown]'));
      const date=d.querySelector('.visit-dialog [name=date]');
      date.value='2023-02-15';
      date.dispatchEvent(new w.Event('input',{bubbles:true}));
    }
    await rememberClick(d.querySelector(value==='visits'?'.visit-dialog .save':'#sidecard .sidebar-save-actions button'));
    assert(d.querySelector('#sidecard').textContent.includes(name),value);
    if(value==='vax'){
      assert.equal(w.localStorage.length,0);
      await topic(w,'meds');
      await rememberClick(rememberBox(w));
    }
  }
  await rememberClick(d.querySelector('#htt-visit-trigger'));
  const note=d.querySelector('#htt-visit-note');
  note.value='Check my vaccine date';
  note.dispatchEvent(new w.Event('input',{bubbles:true}));
  await settle();
  await topic(w,'meds');
  await rememberClick(reviewCard(w));
  await rememberClick(button(w,'? Not sure'));
  await rememberClick([...d.querySelectorAll('#app button')].find(b=>b.textContent.trim()==='Sign out'));
  await rememberClick(d.querySelector('dialog button'));
  const stored={...w.localStorage};
  assert.equal(JSON.parse(Object.values(stored)[0]).demo,true);
  const {w:next}=await rememberOpen(stored,options);
  t.after(()=>next.close());
  assert(rememberBox(next).checked);
  assert(!medicationAnswers(next)?.['Example medicine A']);
  for(const [value,name] of Object.entries(examples)){
    await topic(next,value);
    if(value==='visits')assert.match(next.document.querySelector('.personal-visit').textContent,/No diagnosis given/);
    assert(next.document.querySelector('#sidecard').textContent.includes(name),value);
  }
  await rememberClick(next.document.querySelector('#htt-visit-trigger'));
  assert.equal(next.document.querySelector('#htt-visit-note').value,'Check my vaccine date');
  await rememberClick(next.document.querySelector('.htt-visit-done'));
  await topic(next,'patientNotes');
  const area=next.document.querySelector('.additions');
  assert.deepEqual([...area.querySelectorAll('summary img')].map(img=>img.src.split('/').pop()),
    ['memo','sneezing_face','anatomical_heart','stethoscope','test_tube'].map(icon=>icon+'_3d.png'));
  assert.match(area.textContent,/stays on this device until you delete it/);
  await rememberClick(area.querySelector('[aria-label="Delete Copper"]'));
  assert(area.textContent.includes('Copper'));
  await rememberClick(next.document.querySelector('.visit-check .remove'));
  assert(!area.textContent.includes('Copper'));
  assert(area.textContent.includes('Flu'));
  await rememberClick(area.querySelector('.clear-added'));
  await rememberClick(area.querySelector('.addition-actions button:last-child'));
  assert(area.textContent.includes('Flu'));
  await rememberClick(area.querySelector('.clear-added'));
  await rememberClick(area.querySelector('.addition-actions button'));
  assert.match(area.textContent,/haven’t added/);
  next.HTT_REMEMBER.resetDemo();
  assert.equal(next.localStorage.length,0);
  const {w:fresh}=await rememberOpen({...next.localStorage},options);
  t.after(()=>fresh.close());
  assert(!rememberBox(fresh).checked);
  await topic(fresh,'vax');
  assert(!fresh.document.querySelector('#sidecard').textContent.includes('Flu'));
});

test('topic menu reveals the selected option on every open, including Connected records',async()=>{
  const {dom,w,errors}=await open({beforeStart(win){
    // jsdom has no native popover or layout. Simulate its open event.
    win.HTMLElement.prototype.showPopover=function(){
      this.dispatchEvent(Object.assign(new win.Event('toggle'),{newState:'open'}));
    };
    win.HTMLElement.prototype.hidePopover=function(){};
  }});
  try {
    const d=w.document, trigger=d.getElementById('topicSel');
    const menu=d.getElementById(trigger.getAttribute('popovertarget'));
    const items=menu.querySelectorAll('[role=menuitemradio]');
    assert.equal(items.length,10);
    assert(!menu.querySelector("[value=changed],[value=done]"));
    const revealed=[];
    for(const item of items)item.scrollIntoView=()=>revealed.push(item.value);
    menu.showPopover();
    assert.equal(d.activeElement,items[0]);
    items[0].dispatchEvent(new w.KeyboardEvent('keydown',{key:'End',bubbles:true}));
    assert.equal(d.activeElement,items[items.length-1]);
    items[items.length-1].click();
    await settle();
    assert.match(trigger.textContent,/Connected records/);
    menu.showPopover();
    assert.equal(d.activeElement,items[items.length-1]);
    assert.deepEqual(revealed,['meds','sources']);
    assert.deepEqual(errors,[]);
  } finally {dom.window.close();}
});

async function sharingTopics(t){
  const [person,...entries]=require('../assets/cases/eleanor.json').entry;
  const data={};
  for(const {resource:r} of entries)(data[r.resourceType]??=[]).push(r);
  const {w,errors}=await open({patientRecord:person.resource,data,serverUrl:'https://r4.smarthealthit.org',
    readRiverbend:()=>structuredClone(require('../assets/cases/riverbend.json'))});
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  const d=w.document,click=async el=>{assert(el);el.click();await settle();};
  const select=d.querySelector('#sidecard select');
  select.value='sources';select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
  await click(button(w,'Add Riverbend Clinic (sample)'));await click(button(w,'Connect Riverbend Clinic'));
  await click(button(w,'Share my health information'));
  const panel=d.getElementById('htt-sharing-dialog');
  return {w,panel,click,topic:key=>panel.querySelector('[data-topic="'+key+'"]'),
    total:()=>panel.querySelector('.flow-nav span').textContent};
}

test('sharing topics follow the timeline once and disclose only participating clinics',async t=>{
  const {panel,topic,click}=await sharingTopics(t);
  const groups=[...panel.querySelectorAll('.topic-group')];
  assert.deepEqual(groups.map(g=>g.querySelector('h4').textContent),['Key health events','Medications','Health records']);
  assert.deepEqual(groups.map(g=>[...g.querySelectorAll('[data-topic]')].map(r=>r.dataset.topic)),
    [['visits','conds'],['meds','medUse','medEvents'],['tests','procs','vax','allergies']]);
  assert.equal(topic('medUse').querySelectorAll('.share-clinic').length,1);
  assert.match(topic('medUse').textContent,/Riverbend/);
  assert.match(topic('tests').textContent,/97 items/);
  const expand=panel.querySelector('.topic-intro button');
  const toggles=[...panel.querySelectorAll('.clinic-toggle')];
  const check=(b,shown)=>{
    assert.equal(b.getAttribute('aria-expanded'),String(shown));
    assert.equal(b.textContent,shown?'Hide clinics':'Show clinics');
    assert.equal(panel.querySelector('#'+b.getAttribute('aria-controls')).hidden,!shown);
  };
  toggles.forEach(b=>check(b,false));
  await click(toggles[0]);check(toggles[0],true);check(toggles[1],false);
  await click(expand);toggles.forEach(b=>check(b,true));
  assert.equal(expand.textContent,'Collapse all');
  await click(expand);toggles.forEach(b=>check(b,false));
  assert.equal(expand.textContent,'Expand all');
});

test('topic checkbox includes both clinics, supports a partial picker and clears both',async t=>{
  const {topic,click,total}=await sharingTopics(t);
  const group=topic('meds'), master=group.querySelector('.topic-check');
  const state=()=>master.getAttribute('aria-checked');
  assert.equal(total(),'15 items selected');
  assert.equal(state(),'mixed');assert.equal(group.querySelector('.topic-count').textContent,'11 items');
  await click(group.querySelector('.clinic-toggle'));
  const clinics=[...group.querySelectorAll('.flow-toggle')];
  const states=()=>clinics.map(b=>b.getAttribute('aria-checked'));
  assert.deepEqual(states(),['true','false']);
  await click(master);assert.deepEqual(states(),['true','true']);assert.equal(state(),'true');
  assert.equal(group.querySelector('.topic-count').textContent,'11 items');
  assert.equal(total(),'16 items selected');
  await click(group.querySelector('summary'));
  await click(group.querySelector('input'));
  assert.deepEqual(states(),['mixed','true']);assert.equal(state(),'mixed');
  await click(master);await click(master);
  assert.equal(state(),'false');assert.deepEqual(states(),['false','false']);
  assert.equal(group.querySelector('.topic-count').textContent,'11 items');
  assert.equal(total(),'5 items selected');
});

test('missing record notices remain separate from topic selection and can be removed',async t=>{
  const {topic,click,total}=await sharingTopics(t);
  const vax=topic('vax');
  assert(vax.querySelector('.topic-check').disabled);
  assert.match(vax.textContent,/No records.*Your clinic sent none.*Couldn’t load from this clinic/);
  const allergies=topic('allergies');
  await click(allergies.querySelector('.clinic-toggle'));
  const notice=allergies.querySelector('.share-notice');
  assert(notice.closest('.share-pick').querySelector('.flow-toggle').disabled);
  await click(allergies.querySelector('.topic-check'));
  assert.equal(notice.textContent,'Include notice');
  await click(notice);assert.equal(notice.textContent,'Remove notice');assert.equal(total(),'17 items selected');
  await click(allergies.querySelector('.topic-check'));assert.equal(notice.textContent,'Remove notice');
  await click(notice);assert.equal(total(),'15 items selected');
});

test('sharing actions remain outside the scrolling pane on all three steps',async t=>{
  const {panel,w}=await sharingTopics(t);
  const footer=panel.querySelector('.flow-footer');
  assert.equal(footer.parentElement,panel);
  assert.equal(footer.previousElementSibling,panel.querySelector('.flow-body'));
  for(let stage=1;stage<=3;stage++){
    const nav=footer.querySelectorAll('.flow-nav:not([hidden])');
    assert.equal(nav.length,1);assert(nav[0].querySelector('.flow-primary'));
    assert(!panel.querySelector('#share-step-'+stage).closest('[hidden]'));
    if(stage<3)await nextStep(w);
  }
  const css=fs.readFileSync(path.join(root,'assets/app.css'),'utf8');
  assert.match(css,/#htt-sharing-dialog \.flow-footer\s*\{flex:0 0 auto/);
  assert.match(css,/#htt-sharing-dialog \.flow-body\s*\{[^}]*overflow:auto/);
  assert.match(css,/#htt-sharing-dialog \.flow-primary\s*\{background:#B23A48/);
});

test('Condition check-in opens from the timeline, keeps details collapsed and returns to conditions',async()=>{
 const data={};
 for(const {resource:r} of require('../assets/cases/eleanor.json').entry)(data[r.resourceType]??=[]).push(r);
 const {w,errors}=await open({data,patientRecord:data.Patient[0]});
 try{
   const d=w.document;
   const flag=d.querySelector('[data-event-marker="milestone"][aria-label*="May 13, 2025"]');
   flag.click();await settle();
   const panel=d.querySelector('.ms-panel');
   assert.equal(d.querySelector('#topicSel').value,'conds');
   assert.equal(panel.querySelector('h2').textContent,'Chronic systolic heart failure');
   assert.match(panel.textContent,/May 13, 2025Office visit.*Chronic disease follow-up.*Review of nausea and blood sugar.*SMART FHIR sandbox.*DoctorNot listed in this record.*Symptoms at this visit.*What your care team advised.*How it changed since May 2024.*What led to these changes.*More details/);
   assert.match(panel.textContent,/Symptoms show up with everyday activity/);
   assert.match(panel.querySelector('.ms-icon.stop').parentNode.textContent,/Nausea made meals difficult/);
   assert.match(panel.textContent,/Stop semaglutide injection pen Stopped.*You and your clinician decided together/);
   assert.match(panel.textContent,/Keep checking your heart failure.*“Continue monitoring.”/);
   assert.match(panel.textContent,/ImprovedHeart failure class III → II/);
   assert.match(panel.textContent,/Normal: 50–70%.*30%.*42% ✓.*Normal: under 125 pg.mL.*2,100.*540 ✓/);
   assert.equal(panel.querySelectorAll('td.ms-old').length,2);
   assert.equal(panel.querySelectorAll('td strong.good').length,2);
   assert.match(panel.textContent,/Carvedilol raised from 12.5 mg to 25 mg · Jun 2024.*Stopped because of ongoing nausea/);
   assert.doesNotMatch(d.querySelector('#sidecard').textContent,/Save[d]? for my visit|Visit reason/);
   panel.querySelector('.ms-term').click();await settle();
   assert.match(panel.textContent,/Adjusting a medicine/);
   assert.equal(panel.querySelector('details').open,false);
   panel.querySelector('summary').click();await settle();
   assert.equal(panel.querySelector('summary').getAttribute('aria-expanded'),'true');
   assert.match(panel.textContent,/124.72 mmHgNo range listed/);
   assert.match(panel.textContent,/7.6%Above range/);
   assert.match(panel.textContent,/4.5 mmol.LIn range/);
   button(w,'← Back to health conditions').click();await settle();
   assert(d.querySelector('#topicSel'));
   assert(!d.querySelector('.ms-panel'));
   assert.match(d.querySelector('#sidecard').textContent,/Chronic systolic heart failure/);
   flag.click();await settle();
   d.querySelector('.ms-panel summary').click();
   button(w,'Open the Echocardiogram report').click();
   await settle();
   assert.match(d.querySelector('#sidecard').textContent,/Heart ultrasound.*42%/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

for(const [file,marker,expected] of [['specialty-ra','Moderate activity','Improved'],['oncology-crc','Stage IVB','Stage IVA → Stage IVB']]){
 test('Condition check-in uses the recorded scale and hides empty sections for '+file,async()=>{
   const data={};
   for(const {resource:r} of require('../assets/cases/'+file+'.json').entry)(data[r.resourceType]??=[]).push(r);
   const {w,errors}=await open({data,patientRecord:data.Patient[0]});
   try{
     const d=w.document;
     button(w,'All time').click();await settle();
     const label=[...d.querySelectorAll('.milestone-dot-label')].find(x=>x.textContent===marker);
     label.nextElementSibling.click();await settle();
     const panel=d.querySelector('.ms-panel');
     assert(panel.textContent.includes(expected),panel.textContent);
     assert(!panel.textContent.includes('Heart strain test'));
     for(const title of panel.querySelectorAll('h4'))assert(title.nextElementSibling && title.nextElementSibling.tagName!=='H4');
     if(file==='oncology-crc')assert(!panel.querySelector('.ms-banner'));
     assert.deepEqual(errors,[]);
   }finally{w.close();}
 });
}

test('Patient list keeps the medication, directions and action together and reveals order details on demand',async()=>{
 const rx={...input.MedicationRequest[0],medicationCodeableConcept:{text:'Aspirin 81 MG Oral Tablet'}};
 const {w,errors}=await open({data:{MedicationRequest:[rx]}});
 try{
  const d=w.document, card=d.querySelector('.medication-card');
  const action=()=>card.querySelector('.medication-action');
  assert.equal(card.querySelector('.medication-name').textContent,'Aspirin');
  assert.equal(card.querySelector('.medication-product').textContent,'81 mg tablet');
  assert.equal(card.querySelector('.medication-dose').textContent,'One tablet daily');
  assert.equal(card.querySelector('.rx-origin').textContent,'From your records');
  assert.doesNotMatch(card.textContent,/Prescriber|Order:|Written|supply/);
  assert.equal(action(),null);
  await groupClick(card.querySelector('button'));
  assert.match(card.textContent,/From your records.*Prescribed by.*Written: Mar 1, 2022/s);
  await groupClick(button(w,'✓ Yes'));await saveMedAnswer(w);
  assert.equal(action(),null);
  assert.deepEqual(errors,[]);
 }finally{w.close();}
});
test('Patient list highlights the medicine box while the outer border stays neutral',()=>{
 const css=fs.readFileSync(path.join(root,'assets/app.css'),'utf8');
 assert(css.includes('.medication-list[data-patient=true] .rx-box{background:#e6ecf1;border:1.5px solid #4a6378}'));
 assert.match(css,/\.medication-list\[data-patient=true\] \.medication-card\{[^}]*border-color:#ddd7cc/);
 assert.doesNotMatch(css,/\.medication-card:has\(\[data-med-review\]\)\{[^}]*border/);
});
test('Clinician list retains origin, prescriber and order lines and opens verification',async()=>{
 const {w}=await open({clinician:true});
 try{
  const card=w.document.querySelector('.medication-card-button');
  assert(card.querySelector('.htt-medication-origin'));
  assert.match(card.textContent,/Prescriber not listed.*Order: Active · Written 03\/01\/2022/s);
  assert(!card.querySelector('.medication-foot'));
  await groupClick(card);
  assert.match(w.document.querySelector('.med-confirm-prompt').textContent,/Med rec:/);
 }finally{w.close();}
});

test('Condition check-in leaves missing visit data and undocumented actions empty',async()=>{
 const data={};
 for(const {resource:r} of require('../assets/cases/oncology-crc.json').entry)(data[r.resourceType]??=[]).push(r);
 data.Encounter=[];
 const {w,errors}=await open({data,patientRecord:data.Patient[0]});
 try{
   button(w,'All time').click();await settle();
   w.document.querySelector('[data-event-marker="milestone"]').click();await settle();
   const panel=w.document.querySelector('.ms-panel');
   assert.equal(panel.querySelectorAll('.ms-fields i').length,3);
   assert.match(panel.textContent,/No symptoms were written in this record.*No advice was written in this record/);
   assert.doesNotMatch(panel.textContent,/How it changed|What led to these changes/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('Acute panel shows Eleanor’s two linked symptoms, diagnoses and only the discharge direction',async()=>{
 const data={};
 for(const {resource:r} of require('../assets/cases/eleanor.json').entry)(data[r.resourceType]??=[]).push(r);
 const {w,errors}=await open({data,patientRecord:data.Patient[0]});
 try{
   const d=w.document;
   button(w,'All time').click();await settle();
   d.querySelector('[data-event-marker="visit"]').click();await settle();
   const panel=d.querySelector('.acute-panel');
   assert.equal(d.querySelector('#topicSel').value,'visits');
   assert.equal(panel.querySelector('h2').textContent,'+Hospital stay');
   assert.equal(panel.querySelector('.ms-date').textContent,'May 1–5, 20244 nights');
   assert.match(panel.textContent,/ReasonAcute decompensated heart failure.*Diabetes.*Admitted fromNot listed in this recordHospitalSMART FHIR sandboxDoctorNot listed in this record/);
   assert.equal(panel.querySelectorAll('.ms-icon.stop').length,2);
   assert.equal(panel.querySelectorAll('.ms-item').length,2);
   assert.match(panel.textContent,/From your care team’s note · May 1, 2024/);
   assert.match(panel.textContent,/You gained eight pounds, your ankles swelled, and you had to sleep sitting up.*You went to the hospital for trouble breathing and fluid buildup/);
   assert.match(panel.textContent,/Chronic systolic heart failureI50.22Type 2 diabetesE11.9/);
   assert.deepEqual([...panel.querySelectorAll('.acute-directions strong')].map(x=>x.textContent),['New furosemide directions: 40 mg twice a day.']);
   assert.doesNotMatch(d.querySelector('#sidecard').textContent,/More details|Save for my visit|Medicine in the same month|blood pressure|through an IV|A1c|Vital signs/);
   button(w,'← Back to hospitalizations and visits').click();await settle();
   assert(!d.querySelector('.acute-panel'));
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});
test('Acute panel opens a linked stay from an emergency visit',async()=>{
 const er=input.Encounter[0];
 const stay={...er,id:'stay',class:{code:'IMP'},partOf:{reference:'Encounter/emergency'},period:{start:'2023-04-02',end:'2023-04-03'}};
 const {w,errors}=await open({data:{...input,Encounter:[er,stay]}});
 try{
   const d=w.document;
   button(w,'All time').click();await settle();
   d.querySelector('[data-event-marker="visit"][aria-label*="ER visit"]').click();await settle();
   const panel=d.querySelector('.acute-panel');
   assert.equal(panel.querySelector('h2').style.color,'var(--review-ink)');
   assert.match(panel.textContent,/ER visitApr 1, 2023Reason/);
   assert.match(panel.textContent,/Directions not available in this record/);
   assert(!panel.querySelector('.acute-directions'));
   assert(!panel.querySelector('.ms-date .ms-pill'));
   button(w,'Admitted to the hospital').click();await settle();
   assert.match(d.querySelector('.acute-panel').textContent,/Hospital stayApr 2–3, 20231 night/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});
test('Acute panel uses the urgent care label, color and clinic field',async()=>{
 const {w,errors}=await open({fixtureOnly:true});
 try{
   const d=w.document;
   button(w,'All time').click();await settle();
   button(w,'Expand all').click();await settle();
   d.querySelector('[data-event-marker="visit"][aria-label*="Urgent care"]').click();await settle();
   const panel=d.querySelector('.acute-panel');
   assert.equal(panel.querySelector('h2').style.color,'var(--review-text)');
   assert.match(panel.textContent,/Urgent care.*ReasonAcute bronchitisWhat happened next.*ClinicNot listed in this record/);
   assert.equal(panel.querySelectorAll('h3').length,3);
   assert.doesNotMatch(panel.textContent,/Admitted from|nights/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

function labCase(){
 const data={};
 for(const {resource} of require('../assets/cases/eleanor.json').entry)(data[resource.resourceType]??=[]).push(structuredClone(resource));
 return data;
}
test('Lab history uses each result’s range and linked visit, without mixing units',async()=>{
 const data=labCase();
 const points=data.Observation.filter(o=>o.code?.coding?.[0].code==='33762-6');
 points[0].referenceRange[0].high.value=1500;
 points[1].valueQuantity.unit=points[1].valueQuantity.code='mg/L';
 data.Encounter.find(e=>'Encounter/'+e.id===points[0].encounter.reference).serviceProvider={display:'West Clinic'};
 const {w,errors}=await open({data,patientRecord:data.Patient[0]});
 try{
   const d=w.document;
   button(w,'All time').click();await settle();
   d.querySelector('[aria-label^="NT-proBNP · 1,450"]').click();await settle();
   const panel=d.querySelector('.lab-panel');
   assert.match(panel.querySelector('.ms-visit').textContent,/✓ NormalDone atWest Clinic/);
   assert.equal(panel.querySelectorAll('tbody tr').length,9);
   assert.match(panel.querySelector('tbody').textContent,/1,450 ✓ NormalNormal: 1,500 pg.mL or lower.*Above normalNormal: 125 pg.mL or lower/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});
test('Lab panel names the performer without assuming a range and lists only matching conditions',async()=>{
 const data=labCase();
 const point=data.Observation.find(o=>o.code?.coding?.[0].code==='2823-3');
 delete point.referenceRange;
 point.performer=[{display:'North Lab'}];
 point.valueQuantity.value=3;
 const {w,errors}=await open({data,patientRecord:data.Patient[0]});
 try{
   const d=w.document;
   button(w,'All time').click();await settle();
   d.querySelector('[aria-label^="Potassium · 3 mmol"]').click();await settle();
   const panel=d.querySelector('.lab-panel');
   assert.match(panel.textContent,/Done atNorth Lab.*May be used to check your conditions/);
   assert(panel.querySelectorAll('.lab-condition').length>=2);
   assert.match(panel.textContent,/No range listed/);assert(!panel.querySelector('.result-flag,.ms-visit .ms-pill'));
   assert.equal(panel.querySelectorAll('tbody tr').length,1);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});
test('No range means no badge or history flags, and no linked conditions means no section',async()=>{
 const data=labCase();
 for(const o of data.Observation.filter(o=>o.code?.coding?.[0].code==='33762-6'))delete o.referenceRange;
 data.Patient[0].identifier=[];
 const {w,errors}=await open({data,patientRecord:data.Patient[0]});
 try{
   const d=w.document;
   const mark=d.querySelector('[aria-label^="NT-proBNP · 840"]');
   for(const c of w.HTT_RECORD.patientData.conds)c.suggestedLabKeys=[];
   mark.click();await settle();
   const panel=d.querySelector('.lab-panel');
   assert.match(panel.textContent,/No range listed/);
   assert(!panel.querySelector('.ms-visit .ms-pill,.result-flag,.lab-condition'));
   assert.doesNotMatch(panel.textContent,/May be used/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});
test('Clinician result markers retain the original detail rows',async()=>{
 const data=labCase();
 const {w,errors}=await open({data,patientRecord:data.Patient[0],clinician:true});
 try{
   const d=w.document;
   d.querySelector('[aria-label^="NT-proBNP · 840"]').click();await settle();
   assert(!d.querySelector('.lab-panel'));
   assert.match(d.querySelector('#sidecard').textContent,/Your result.*840.*Previous result.*2,100/);
   assert.deepEqual(errors,[]);
 }finally{w.close();}
});

test('Patient report history uses linked readings, dates and separate sidebar categories',async()=>{
  const {w,errors}=await storyCase();
  try{
    const d=w.document,topic=d.querySelector('#topicSel');
    assert.match(topic.textContent,/Labs and vitals.*Tests and procedures/);
    assert.doesNotMatch(topic.textContent,/Lab results|Procedures and devices/);
    button(w,'All time').click();await settle();
    d.querySelector('[aria-label^="Heart ultrasound (echo) · Nov 12, 2024"]').click();await settle();
    assert.equal(d.querySelector('#topicSel').value,'procs');
    const panel=d.querySelector('.lab-panel');
    assert.match(panel.textContent,/Your report · Nov 12, 2024Pumping strength38%▼ Below normal/);
    assert.match(panel.textContent,/What the report saysThe main pumping chamber.*38%.*Done atSMART FHIR sandbox/);
    assert.match(panel.textContent,/Chronic systolic heart failure.*Normal pumping strength: 50–70%/);
    const rows=panel.querySelectorAll('tbody tr');
    assert.equal(rows.length,10);
    assert.match(rows[0].textContent,/May 10, 2022.*32%/);
    assert.equal(rows[5],panel.querySelector('tr[aria-current]'));
    assert.equal(panel.querySelectorAll('td .low').length,10);
    rows[9].querySelector('button').click();await settle();
    assert.match(d.querySelector('.ms-visit').textContent,/Nov 10, 2026.*46%/);
    button(w,'← Back to tests and procedures').click();await settle();
    const card=d.querySelector('#sidecard');
    assert.match(card.textContent,/Heart ultrasound/);
    assert.doesNotMatch(card.textContent,/NT-proBNP/);
    d.querySelector('[aria-label^="Chest X-ray ·"]').click();await settle();
    assert.equal(d.querySelector('#topicSel').value,'procs');
    assert.match(card.textContent,/What the report says/);
    assert(!card.querySelector('table'));
    d.querySelector('[aria-label^="NT-proBNP · 840"]').click();await settle();
    assert.equal(d.querySelector('#topicSel').value,'tests');
    button(w,'← Back to labs and vitals').click();await settle();
    assert.doesNotMatch(card.textContent,/Chest X-ray|Heart ultrasound/);
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('Patient CT and procedure views show only available narrative and reason',async()=>{
  const data={};
  for(const {resource:r} of require('../assets/cases/oncology-crc.json').entry)(data[r.resourceType]??=[]).push(structuredClone(r));
  data.Procedure.find(r=>r.code.text==='Right hemicolectomy').reasonCode=[{text:'Recorded reason'}];
  const {w,errors}=await open({data,patientRecord:data.Patient[0]});
  try{
    const d=w.document;
    button(w,'All time').click();await settle();
    d.querySelector('[aria-label^="Abdominal or pelvic CT ·"]').click();await settle();
    assert.equal(d.querySelector('#topicSel').value,'procs');
    assert.match(d.querySelector('.lab-panel').textContent,/What the report says.*Other times you had this test/);
    assert.equal(d.querySelectorAll('.lab-panel tbody tr').length,9);
    d.querySelector('[aria-label^="Colonoscopy ·"]').click();await settle();
    assert.equal(d.querySelector('#topicSel').value,'procs');
    button(w,'← Back to tests and procedures').click();await settle();
    [...d.querySelectorAll('[data-sidebar-entry]')].find(e=>e.textContent.includes('Right hemicolectomy')).click();await settle();
    const panel=d.querySelector('.lab-panel');
    assert.match(panel.textContent,/Your procedure.*ReasonRecorded reasonDone at/);
    assert.doesNotMatch(panel.textContent,/What the report says|No result|Completed/);
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('Clinician sidebar retains diagnostic reports with laboratory results',async()=>{
  const {w,errors}=await storyCase('eleanor',true);
  try{
    const topic=w.document.querySelector('#topicSel');
    assert.match(topic.textContent,/Laboratory and diagnostic results.*Procedures and devices/);
    topic.value='tests';topic.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
    assert.match(w.document.querySelector('#sidecard').textContent,/Heart ultrasound|Echocardiogram/);
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('Report flags use each linked range, with no flag for an absent range',async()=>{
  const data=labCase();
  const echoes=data.DiagnosticReport.filter(r=>r.code.text==='Echocardiogram');
  const reading=i=>data.Observation.find(o=>'Observation/'+o.id===echoes[i].result[0].reference);
  reading(0).valueQuantity.value=50;
  reading(1).valueQuantity.value=1234.5;
  delete reading(2).referenceRange;
  const {w,errors}=await open({data,patientRecord:data.Patient[0]});
  try{
    const d=w.document;
    button(w,'All time').click();await settle();
    d.querySelector('[aria-label^="Heart ultrasound (echo) · May 10, 2022"]').click();await settle();
    assert.equal(d.querySelector('.ms-visit .normal').textContent,'✓ Normal');
    const rows=d.querySelectorAll('.lab-panel tbody tr');
    assert.match(rows[1].textContent,/1,234\.5%/);
    assert.equal(rows[1].querySelector('.high').textContent,'▲ Above normal');
    assert(!rows[2].querySelector('.result-flag'));
    assert.match(rows[2].textContent,/No range listed/);
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

async function recordTopic(w,value){
  const select=w.document.querySelector('#topicSel');
  select.value=value;
  select.dispatchEvent(new w.Event('change',{bubbles:true}));
  await settle();
  return w.document.querySelector('#sidecard');
}
test('Patient cards group complete lab and study histories independently of timeline dates',async()=>{
  const {w,errors}=await storyCase();
  try{
    const card=await recordTopic(w,'tests');
    const names=()=>[...card.querySelectorAll('.record-heading strong')].map(e=>e.textContent);
    assert.deepEqual(names(),['A1c','Blood pressure','Body weight','Ejection fraction (LVEF)','Glucose','HDL cholesterol','Heart rate','LDL cholesterol','NT-proBNP','Potassium','Total cholesterol','Triglycerides']);
    assert.match(card.textContent,/A1c▲ Above normalAverage blood sugar7.4% · Nov 10, 202612 results ›/);
    assert.match(card.textContent,/Glucose▲ Above normal152 mg.dL · May 5, 2024/);
    assert.equal(card.textContent.split('Some test details are missing').length,2);
    card.querySelectorAll('.record-card')[1].click();await settle();
    assert.match(card.textContent,/Blood pressure.*120.70 mmHg/);
    button(w,'Show earlier results').click();await settle();
    assert.equal(card.querySelectorAll('tbody tr').length,19);
    await recordTopic(w,'procs');
    assert.deepEqual(names(),['Chest X-ray','Diabetic foot examination','Dilated retinal eye examination','ECG study','Echocardiogram']);
    assert.match(card.textContent,/Heart ultrasound.*10 reports ›/);
    [...card.querySelectorAll('.record-card')].at(-1).click();await settle();
    assert.match(card.querySelector('.ms-visit').textContent,/Nov 10, 2026.*46%/);
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});
test('Patient entry forms share question banners, validation, choice states and privacy wording',async()=>{
  const {w,errors}=await storyCase();
  try{
    for(const [key,title] of Object.entries({allergies:'an allergy',conds:'a health condition',vax:'a vaccine',tests:'a lab or vital',procs:'a test or procedure',visits:'a visit'})){
      const card=await recordTopic(w,key);
      const add=card.querySelector('.record-add');
      assert.equal(add.textContent,(key==='tests'?'Add ':'+ Add ')+title);
      add.click();await settle();
      if(key==='visits'){
        const modal=w.document.querySelector('.visit-dialog');
        assert.equal(modal.querySelector('h2').textContent,'Add a visit');
        assert.match(modal.textContent,/This won't change your records/);
        assert.equal(modal.querySelectorAll('input:checked').length,0);
        assert.equal(modal.querySelector('.save').disabled,true);
        modal.querySelector('footer button').click();
        assert(!modal.isConnected);
        continue;
      }
      const form=card.querySelector('.record-form');
      assert.equal(form.querySelector('.am-title').textContent,'Add '+title);
      assert.equal(form.querySelector('.am-heading span').textContent,'1');
      assert.match(form.textContent,/What you add won't change your medical records\.To save:/);
      assert.doesNotMatch(form.textContent,/Saved as:/);
      if(['allergies','visits'].includes(key))assert.match(form.querySelector('[aria-pressed=true]').textContent,/✓/);
      form.querySelector('.am-actions button').click();await settle();
      assert(form.querySelector('.am-actions button').disabled);
      assert.match(form.querySelector('[role=status]').textContent,/To save/);
      const input=form.querySelector('#record-name');
      input.value='example with iPhone';input.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
      assert.equal(input.value,'Example with iPhone');
      assert(!form.querySelector('.am-actions button').disabled);
      form.querySelector('.am-actions button:last-child').click();await settle();
      assert.match(w.document.querySelector('.visit-check').textContent,/Discard this/);
      await rememberClick(w.document.querySelector('.visit-check .remove'));
    }
    const card=await recordTopic(w,'meds');
    card.querySelector('.htt-sidebar-add-med').click();await settle();
    assert.equal(card.querySelector('.entry-disclaimer').textContent,"What you add won't change your medical records.");
    assert(!card.querySelector(".htt-sidebar-add-med"));
    await rememberClick(card.querySelector(".htt-sidebar-med-form .am-actions button:last-child"));
    assert(card.querySelector(".htt-sidebar-add-med"));
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});
test('Patient details keep allergy review, condition stories and office visits accessible',async()=>{
  const {w,errors}=await storyCase();
  try{
    const card=await recordTopic(w,'allergies');
    const first=async()=>{card.querySelector('.record-card').click();await settle();};
    await first();
    assert.match(card.textContent,/PenicillinAllergy.*Hives.*Jan 15, 2019.*Is this correct/);
    assert.doesNotMatch(card.textContent,/FHIR AllergyIntolerance/);
    assert.equal(card.querySelectorAll('.answer.yes,.answer.no,.answer.unsure').length,6);
    for(const yes of card.querySelectorAll('.answer.yes')){yes.click();await settle();}
    button(w,'Save review').click();await settle();
    assert.match(card.textContent,/Confirmed by you/);
    await recordTopic(w,'conds');await first();
    assert.doesNotMatch(card.textContent,/Source entry|2021-03-15/);
    assert.match(card.textContent,/Mar 2021.*Active.*What it is.*Medications for this condition/);
    button(w,'Read my story ›').click();await settle();
    assert.equal(card.querySelector('#topicSel').value,'story');
    assert(card.querySelector('.rs-story'));
    await recordTopic(w,'visits');
    assert.match(card.querySelector('.record-card').textContent,/^Office visitNov 10, 2026/);
    assert.match(card.textContent,/Hospital stayMay 1–5, 2024.*4 nights/);
    await first();
    assert.match(card.querySelector('.acute-panel h2').textContent,/Doctor visit/);
    assert.match(card.querySelector('.acute-panel').textContent,/No symptoms were written in this record/);
    assert.deepEqual([...card.querySelectorAll('.acute-panel h3')].map(x=>x.textContent),['Symptoms','Diagnoses','Directions from this visit']);
    assert.doesNotMatch(card.textContent,/nights|Visit dates|What happened next/);
    assert.deepEqual(errors,[]);
  }finally{w.close();}
});

test('Patient timeline builder keeps the six categories, selected studies and steps in order',async t=>{
  const {w,errors}=await storyCase();
  t.after(()=>w.close());
  const d=w.document;
  await rememberClick(button(w,'Build my own timeline'));
  const groups=[...d.querySelectorAll('#timeline-builder-options button[aria-expanded]')];
  assert.deepEqual(groups.map(g=>g.firstChild.textContent),['Health conditions','Medications','Labs and vitals','Tests and procedures','Hospital stays and visits','Notes']);
  await rememberClick(groups[3]);
  const items=[...d.querySelectorAll('.build-options .pick')];
  assert(items.some(el=>el.textContent.includes('All scans')));
  const echo=items.find(el=>el.textContent.includes('Echocardiogram'));
  await rememberClick(echo);
  assert.equal(echo.getAttribute('aria-checked'),'true');
  assert.match(echo.style.borderColor,/74, 99, 120|#4a6378/i);
  assert(button(w,'Done choosing').classList.contains('patient-primary'));
  await rememberClick(button(w,'Done choosing'));
  assert(button(w,'Save my timeline').classList.contains('patient-primary'));
  assert.match(d.querySelector('.tblmin').textContent,/Echocardiogram|Heart ultrasound/);
  assert.deepEqual([...d.querySelectorAll('.htt-prompt-number')].map(n=>n.textContent),['1','2','3']);
  assert.match(d.querySelector('.build-header').textContent,/My custom timeline/);
  assert.deepEqual(errors,[]);
});

test('Remember and wallet close controls and patient action styles',async t=>{
  const {w}=await rememberOpen();
  t.after(()=>w.close());
  const d=w.document;
  await rememberClick(d.querySelector('.remember-trigger'));
  await rememberClick(d.querySelector('#remember-card [aria-label=Close]'));
  assert(d.querySelector('#remember-card').hidden);
  await rememberClick(d.querySelector('.wallet-shortcut'));
  const wallet=d.querySelector('#htt-wallet');
  assert.match(wallet.querySelector('.wc-controls').textContent,/Emergency wallet card/);
  assert(wallet.querySelector('.wc-paper').compareDocumentPosition(wallet.querySelector('.wc-print'))&4);
  await rememberClick(wallet.querySelector('[aria-label=Close]'));
  assert(!d.querySelector('#htt-wallet'));
  const styles=file=>fs.readFileSync(path.join(root,'assets',file+'.css'),'utf8');
  assert.match(styles('wallet'),/\.wc-controls\s*\{[^}]*background:#0F3B3A/);
  assert.match(styles('wallet'),/\.wc-print\s*\{[^}]*background:#0F3B3A/);
  assert.match(styles('app'),/\.build-header,\.patient-primary[^}]*background:#0F3B3A/);
  assert.match(styles('app'),/\.ms-panel:not\(\.lab-panel\) \.ms-fields\s*\{grid-template-columns:minmax\(0,1fr\)/);
});

test('Patient sidebar uses lowercase returns, white source cards and formatted lab histories',async t=>{
  const data=labCase();
  const points=data.Observation.filter(o=>o.code?.coding?.[0].code==='33762-6');
  points.at(-1).valueQuantity.value=1234.5;
  const {w,errors}=await open({data,patientRecord:data.Patient[0]});
  t.after(()=>w.close());
  const card=await recordTopic(w,'sources');
  assert(card.querySelector('.connected-card'));
  assert.match(card.textContent,/Original FHIR summary and health link/);
  for(const topic of ['allergies','conds','vax','tests','procs','visits']){
    await recordTopic(w,topic);
    const list=[...card.querySelectorAll('.record-card')];
    if(topic==='tests')assert.match(card.textContent,/1,234\.5 pg.mL/);
    if(!list.length&&topic==='vax')continue;
    await rememberClick(topic==='tests'?list.find(x=>x.textContent.includes('NT-proBNP')):list[0]);
    assert.match(card.textContent,/← Back to [a-z]/);
    if(topic==='tests')assert.match(card.querySelector('tbody').textContent,/1,450.*2,100/);
    if(topic==='allergies'){
      assert.match(card.textContent,/What you add won't change your medical records/);
      assert(button(w,'Save review').classList.contains('patient-primary'));
    }
  }
  assert.deepEqual(errors,[]);
});

test('IPS omissions have independent live notices, review actions and withheld sections',async t=>{
  const {w,topic,click,panel}=await sharingTopics(t);
  const check=k=>topic(k).querySelector('.topic-check');
  const notice=k=>topic(k).querySelector('.ips-notice');
  const labels={conds:'health conditions',meds:'medications',allergies:'allergies'};
  await click(check('visits'));
  for(const [k,label] of Object.entries(labels)){
    assert(!notice(k));
    if(check(k).getAttribute('aria-checked')!=='true')await click(check(k));
    await click(check(k));
    assert(notice(k).closest('[aria-live="polite"]'));
    assert(notice(k).textContent.includes('You chose not to share your '+label+'.'));
  }
  const messages=Object.keys(labels).map(k=>notice(k).querySelector('p').textContent);
  await click(notice('meds').querySelector('button'));
  assert.equal(check('meds').getAttribute('aria-checked'),'true');
  assert(!notice('meds'));assert(notice('conds')&&notice('allergies'));
  await click(check('meds'));
  await click(notice('meds').querySelector('button:last-child'));
  assert.equal(check('meds').getAttribute('aria-checked'),'false');assert(!notice('meds'));
  await nextStep(w);
  const review=panel.querySelector('#share-step-2').parentNode;
  assert.deepEqual([...review.querySelectorAll('.ips-notice p')].map(p=>p.textContent),messages);
  await click(review.querySelector('.ips-actions button:last-child'));
  assert.equal(review.querySelectorAll('.ips-notice').length,2);
  let result;
  w.HTT_HEALTH_LINK.create=async(id,secs)=>{
    result=w.HTT_HEALTH_LINK.bundle(id,secs).entry[0].resource.section;
    return 'https://example.org/test';
  };
  await nextStep(w);await click(button(w,'Create my link'));
  for(const name of ['Medication Summary','Allergies and Intolerances','Problems']){
    const sec=result.find(s=>s.title===name);
    assert(!sec.entry);
    assert.deepEqual(JSON.parse(JSON.stringify(sec.emptyReason.coding[0])),{
      system:'http://terminology.hl7.org/CodeSystem/list-empty-reason',code:'withheld',display:'Information Withheld'});
    assert.match(sec.text.div,/Patient chose not to share this section\./);
  }
});

test('IPS partial medication selections retain entries and explain omissions across clinics',async t=>{
  const {w,topic,click}=await sharingTopics(t);
  const meds=topic('meds');
  await click(meds.querySelector('.clinic-toggle'));
  await click(meds.querySelector('summary'));
  await click(meds.querySelector('input'));
  assert(!meds.querySelector('.ips-notice'));
  let result;
  w.HTT_HEALTH_LINK.create=async(id,secs)=>{
    result=w.HTT_HEALTH_LINK.bundle(id,secs).entry[0].resource.section;
    return 'https://example.org/test';
  };
  await nextStep(w);await nextStep(w);await click(button(w,'Create my link'));
  const sec=result.find(s=>s.title==='Medication Summary');
  assert(sec.entry.length);assert(!sec.emptyReason);
  assert.match(sec.text.div,/Patient chose to share some, but not all, of these records\./);
});

test('clearing medications clears reported use and review restores only the chosen topic',async t=>{
  const {w,topic,click,panel}=await sharingTopics(t);
  const master=k=>topic(k).querySelector('.topic-check');
  await click(master('medUse'));
  await click(master('meds')); // include both clinics
  await click(master('meds'));
  assert.equal(master('medUse').getAttribute('aria-checked'),'false');
  assert(topic('meds').querySelector('.ips-notice'));
  await nextStep(w);
  const review=panel.querySelector('#share-step-2').parentNode;
  await click(review.querySelector('[aria-label="Add it back (Medications)"]'));
  assert.equal(master('meds').getAttribute('aria-checked'),'true');
  assert.equal(master('medUse').getAttribute('aria-checked'),'false');
  assert(!review.textContent.includes('You chose not to share your medications.'));
  assert(review.textContent.includes('You chose not to share your allergies.'));
});

test('Personal visits stay separate from clinic encounters and require a new opt-in to share',async t=>{
  const data=labCase(),patientRecord=data.Patient[0];
  const {w,errors}=await open({patientRecord,data,serverUrl:'https://r4.smarthealthit.org'});
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const d=w.document,click=async el=>{assert(el);el.click();await settle()};
  const visits=await recordTopic(w,'visits');
  const count=visits.querySelectorAll('.record-card').length;
  await click(visits.querySelector('.record-add'));
  const form=d.querySelector('.visit-dialog');
  const set=(k,v)=>{
    const input=form.querySelector('[name="'+k+'"]');
    input.value=v;input.dispatchEvent(new w.Event('input',{bubbles:true}));
  };
  set('reason','private reason');
  assert(form.querySelector('.save').disabled);
  await click(form.querySelector('[value="Doctor visit"]'));
  set('date','2026-08-16');
  set('other','private symptom');
  await click(form.querySelector('.save'));
  assert.match(d.querySelector('.visit-check').textContent,/Is this the same visit/);
  await click(d.querySelector('.visit-check .save'));
  assert.equal(visits.querySelectorAll('.record-card').length,count+1);
  assert.match(visits.querySelector('.personal-visit').textContent,/Notes linked.*Private symptom/);
  assert(!d.querySelector('.dot[data-added=yes]'));
  const share=()=>click(button(w,'Share my health information'));
  const toggle=k=>d.querySelector('[data-topic="'+k+'"] .topic-check');
  const docs=[];
  w.HTT_HEALTH_LINK.create=async(id,sections)=>{
    docs.push(w.HTT_HEALTH_LINK.bundle(id,sections));
    return 'https://example.org/synthetic';
  };
  await share();
  assert.equal(toggle('patientVisits').getAttribute('aria-checked'),'false');
  await click(toggle('visits'));
  await click(button(w,'Create my link'));
  assert(!JSON.stringify(docs[0]).includes('Private symptom'));
  await share();await share();
  if(toggle('visits').getAttribute('aria-checked')==='true')await click(toggle('visits'));
  await click(toggle('patientVisits'));
  await click(button(w,'Create my link'));
  const personal=docs[1].entry[0].resource.section.find(s=>s.title==='Visits you added');
  assert.match(personal.text.div,/Private reason.*Private symptom.*Reported by the patient. Not from a clinic record./);
  assert(!personal.entry);
  assert(!docs[1].entry.some(e=>e.resource.resourceType==='Encounter'));
  await share();await share();
  assert.equal(toggle('patientVisits').getAttribute('aria-checked'),'false');
});

test('An incoming visit within three days offers to link local notes, editing and removal leave the record intact',async t=>{
  const data=labCase(),patientRecord=data.Patient[0];
  const {w,errors}=await open({patientRecord,data,serverUrl:'https://r4.smarthealthit.org'});
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const d=w.document,click=async selector=>{const b=d.querySelector(selector);assert(b,selector);b.click();await settle()};
  const record={...data.Encounter.find(r=>r.class.code==='AMB'),id:'new-office',period:{start:'2026-10-17'}};
  const rows=[{date:'2026-10-17',kind:'Doctor visit'}];
  for(const [date,kind,n] of [['2026-10','Doctor visit',0],['2026-10-13','Doctor visit',0],['2026-10-17','ER visit',0],['2026-10-14','Doctor visit',1]])
    assert.equal(w.HTT_VISITS.matches({date,kind},rows).length,n);
  await click('.add-visit-inline');
  await click('.visit-dialog [value="Doctor visit"]');
  const set=(key,value)=>{
    const el=d.querySelector('.visit-dialog [name="'+key+'"]');
    el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}));
  };
  set('reason','local notes');set('date','2026-10-14');
  await click('.visit-dialog footer .save');
  assert(d.querySelector('.dot[data-added=yes]'));
  data.Encounter.push(record);
  button(w,'Refresh').click();await settle();
  assert.match(d.querySelector('.visit-check')?.textContent||'',/Keep your notes with it/);
  await click('.visit-check .save');
  assert(!d.querySelector('.dot[data-added=yes]'));
  await recordTopic(w,'visits');
  await click('.personal-visit .visit-options button');
  set('reason','updated notes');
  await click('.visit-dialog .save');
  assert.match(d.querySelector('.personal-visit').textContent,/Updated notes/);
  await click('.personal-visit .visit-options button:last-child');
  assert.match(d.querySelector('.visit-check').textContent,/Your records won't change/);
  await click('.visit-check .remove');
  assert(!d.querySelector('.personal-visit'));
  assert(w.HTT_RECORD.patientData.otherVisits.some(e=>e.id==='Encounter/new-office'));
});

test('Personal record entries are editable, stay out of clinic selections and opt in separately',async t=>{
  const data=labCase(),patientRecord=data.Patient[0];
  const {w,errors}=await open({patientRecord,data,serverUrl:'https://r4.smarthealthit.org'});
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const d=w.document, click=async el=>{assert(el);el.click();await settle()};
  const set=async text=>{
    const el=d.querySelector('#record-name');el.value=text;el.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  };
  const kinds=['allergies','vax','conds','tests','procs'];
  for(const k of kinds){
    const panel=await recordTopic(w,k);
    await click(panel.querySelector('.record-add'));
    await set('Private '+k);
    await click(panel.querySelector('.sidebar-save-actions button'));
    const mine=panel.querySelector('.personal-visit');
    assert(mine,k);assert.equal(mine.dataset.glow,'yes');
    await click(mine.querySelector('.visit-options button'));
    assert.equal(d.querySelector('#record-name').value,'Private '+k);
    await set('Updated '+k);
    await click(panel.querySelector('.sidebar-save-actions button'));
    assert(panel.querySelector('.personal-visit').textContent.includes('Updated '+k),k);
    assert(!panel.textContent.includes('Private '+k));
  }
  const share=()=>click(button(w,'Share my health information'));
  const toggle=k=>d.querySelector('[data-topic="'+k+'"] .topic-check');
  const docs=[];
  w.HTT_HEALTH_LINK.create=async(id,sections)=>{
    docs.push(JSON.stringify(w.HTT_HEALTH_LINK.bundle(id,sections)));
    return 'https://example.org/synthetic';
  };
  await share();
  for(const k of kinds){
    assert.equal(toggle('personal-'+k).getAttribute('aria-checked'),'false');
    if(toggle(k).getAttribute('aria-checked')==='false'&&!toggle(k).disabled)await click(toggle(k));
  }
  await click(button(w,'Create my link'));
  for(const k of kinds)assert(!docs[0].includes('Updated '+k));
  await share();await share();
  await click(toggle('personal-tests'));
  await click(button(w,'Create my link'));
  assert.match(docs[1],/Updated tests.*Reported by the patient/);
  assert(!docs[1].includes('Updated allergies'));
  await share();await share();
  assert.equal(toggle('personal-tests').getAttribute('aria-checked'),'false');
  await share();
  const panel=await recordTopic(w,'tests');
  await click(panel.querySelector('.personal-visit .visit-options button:last-child'));
  assert.match(d.querySelector('.visit-check').textContent,/won't change your records/);
  await click(d.querySelector('.visit-check .remove'));
  assert(!panel.textContent.includes('Updated tests'));
});

test('Personal duplicate checks compare RxNorm ingredients, substances and seven-day vaccine dates',async t=>{
  const {generic,order,rxnav}=require('./rxnav-fixture.js');
  const data={...input,MedicationRequest:[order(generic)]};
  const {w,errors}=await open({data,readRxNav:rxnav});
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const d=w.document, api=w.HTT_ADDITIONS;
  let linked;
  await api.check(w.HTT_RECORD,'meds',{name:'Lipitor',medicationCoding:{code:'617320'}},id=>linked=id,()=>true);
  assert.match(d.querySelector('.visit-check h2').textContent,/atorvastatin 40 MG/);
  d.querySelector('.visit-check .save').click();
  assert.equal(linked,'order-617311');
  const panel=await recordTopic(w,'allergies');
  await rememberClick(panel.querySelector('.record-add'));
  const field=d.querySelector('#record-name');field.value='example allergy';
  field.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  await rememberClick(panel.querySelector('.sidebar-save-actions button'));
  assert.match(d.querySelector('.visit-check').textContent,/Example allergy/);
  await rememberClick(d.querySelector('.visit-check .save'));
  assert.match(panel.querySelector('.personal-visit').textContent,/Notes linked/);
  assert.equal(data.AllergyIntolerance.length,1);
  const v={name:'Flu',date:'2025-02-01'};
  for(const [date,result] of [['2025-02-08',true],['2025-02-09',false],['2025-01-25',true],['',false]])
    assert.equal(api.matches('vax',v,{name:'Influenza (Flu)',date}),result);
  assert(!api.matches('vax',v,{name:'Shingles',date:v.date}));
  assert(!api.matches('tests',v,{...v,date:'2025-02-02'}));
});

test('Personal condition refresh links only on approval and preserves local notes',async t=>{
  const data=structuredClone(input);
  const {w,errors}=await open({data});
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const d=w.document,panel=await recordTopic(w,'conds');
  await rememberClick(panel.querySelector('.record-add'));
  for(const [selector,text] of [['#record-name','Asthma'],['#record-field-2','My notes']]){
    const field=d.querySelector(selector);
    field.value=text;field.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
  }
  await rememberClick(panel.querySelector('.sidebar-save-actions button'));
  data.Condition.push({...data.Condition[0],id:'asthma',code:{text:'Asthma'}});
  await rememberClick(button(w,'Refresh'));
  assert.match(d.querySelector('.visit-check')?.textContent||'',/Asthma.*\n.*My notes/);
  await rememberClick(d.querySelector('.visit-check .save'));
  assert.match(panel.querySelector('.personal-visit').textContent,/My notes.*Notes linked/);
  assert(!JSON.stringify(data.Condition).includes('My notes'));
});

test('Key health events has distinct patient and clinician keys on condition and custom timelines',async t=>{
  const key='htt-views:'+encodeURIComponent('https://example.org/fhir|'+patient.id);
  const storedChoices={[key]:JSON.stringify({dol:[{id:'events',name:'Saved events',sel:['cond:condition-diabetes','enc:er'],from:2020*12,to:2026*12+11}]})};
  for(const clinician of [false,true]){
    const {w,errors}=await open({clinician,storedChoices});
    t.after(()=>w.close());
    const d=w.document;
    function check(custom=false){
      const label=clinician?(custom?'Dx records':'Diagnosis records'):'Changes in your condition';
      const rows=[...d.querySelectorAll('[data-event-row="milestone"] .rowlbl')];
      assert(rows.some(row=>row.textContent.includes(label+(custom?' · Type 2 diabetes':''))),label);
      assert.doesNotMatch(d.body.textContent,/condition milestones?/i);
      const legends=[...d.querySelectorAll('[data-section-legend="events"]')];
      assert(!d.querySelector('[data-legend-kind="event-visit"]'));
      if(!clinician){
        assert(legends.length);
        for(const legend of legends)assert.deepEqual([...legend.children].map(el=>el.textContent.trim()),
          ['Hospital stay','ER visit','Urgent care','Doctor visit','Number of visits','Change in your condition (diagnosed, better, worse, or ended)']);
        return;
      }
      assert(legends.length);
      for(const legend of legends){
        assert.deepEqual([...legend.children].map(el=>el.textContent.trim()),
          ['Hospital stay','ER visit','Urgent care','Doctor visit','Diagnosis record']);
        assert.deepEqual([...legend.querySelectorAll('.visit-icon')].map(el=>el.dataset.vkind),['hosp','er','uc','doctor']);
        assert(legend.querySelector('[data-legend-kind="event-milestone"]'));
      }
    }
    check();
    await rememberClick(button(w,clinician?'Build custom view':'Build my own timeline'));
    await rememberClick([...d.querySelectorAll('button')].find(b=>b.textContent.includes('Saved events')));
    check(true);
    assert.deepEqual(errors,[]);
  }
});

test('Condition timeline add buttons use shared controls and keep patient records on the selected card',async t=>{
  const {w,errors}=await storyCase();
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const d=w.document,card=d.querySelector('.htt-timeline-card');
  const click=async el=>{assert(el);el.click();await settle()};
  const labels=[
    ['Add a visit',"Care you got that isn't in your records"],
    ['Add a medication','Including vitamins and over-the-counter medicines'],
    ['Add a lab or vital','A result from another lab, or a reading you took at home'],
    ['Add a test or procedure','A scan, heart test, or procedure done somewhere else'],
    ['Add something missing','A symptom, care you got elsewhere, or anything else']
  ];
  const ids=[...d.querySelectorAll('.htt-add-button')].map(b=>b.getAttribute('aria-describedby'));
  assert.equal(new Set(ids).size,ids.length);
  const buttons=[...card.querySelectorAll('.htt-add-button')];
  assert.equal(buttons.length,labels.length);
  buttons.forEach((b,i)=>{
    const [label,help]=labels[i];
    assert.equal(b.querySelector('strong').textContent,label);
    assert.equal(b.title,help);
    assert(!b.textContent.includes(help));
    const description=d.getElementById(b.getAttribute('aria-describedby'));
    assert(description.classList.contains('htt-add-help'));
    assert.equal(description.textContent,help);
    assert.equal(b.querySelector('[aria-hidden=true]').textContent,'+');
    assert(!b.hasAttribute('aria-label'));
  });
  for(const section of card.querySelectorAll('.timeline-section')){
    const toggle=section.querySelector('.dated-section-title');
    const before=[...section.querySelectorAll('.htt-add-button')].map(b=>b.title);
    assert(before.length);
    await click(toggle);
    assert.equal(toggle.getAttribute('aria-expanded'),'false');
    assert(!section.querySelector('.timeline-track'));
    assert.deepEqual([...section.querySelectorAll('.htt-add-button')].map(b=>b.title),before);
    await click(toggle);
  }
  for(const [kind,i,name] of [['lab',2,'Home reading'],['procedure',3,'Outside scan']]){
    await click(card.querySelector('.add-'+kind+'-inline'));
    const form=d.querySelector('.record-form');
    assert.equal(form.getAttribute('aria-label'),labels[i][0]);
    const input=form.querySelector('#record-name');
    if(kind==='lab'){
      const choices=[...input.list.options].map(o=>o.value);
      for(const vital of ['Blood pressure','Heart rate','Weight','Temperature','Oxygen level','Blood sugar (home check)'])assert(choices.includes(vital),vital);
    }
    input.value=name;
    input.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
    await click(form.querySelector('.am-actions button'));
    const record=[...card.querySelectorAll('.htt-own-record')].find(r=>r.textContent.includes(name));
    assert.equal(record.querySelector('strong').textContent,name);
    assert.equal(record.querySelector('.visit-tag').textContent,'Added by you');
    assert.equal([...d.querySelectorAll('.htt-own-record')].filter(r=>r.textContent.includes(name)).length,1);
    const remove=record.querySelector('.row-remove-view');
    assert.equal(remove.getAttribute('aria-label'),'Remove '+name+' from this view');
    await click(remove);
    assert(![...card.querySelectorAll('.htt-own-record')].some(r=>r.textContent.includes(name)));
    // The saved entry must still be available in the opt-in sharing topics below.
  }
  await click(button(w,'Share my health information'));
  for(const topic of ['personal-tests','personal-procs']){
    assert.equal(d.querySelector('[data-topic="'+topic+'"] .topic-check').getAttribute('aria-checked'),'false');
  }
});

test('Timeline years center on clipped bands while guides stay at January and the directions marker aligns with its bars',async t=>{
  const {w,errors}=await eleanorStoryAt('2027-01-15T12:00:00Z');
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const card=w.document.querySelector('.htt-timeline-card');
  const axes=card.querySelectorAll('.dated-section-years');
  assert.equal(axes.length,1);
  assert.equal(card.querySelector('.calendar-label').textContent,'Timeline · Last 5 years');
  const sections=[...card.querySelectorAll('.timeline-section')];
  assert.equal(card.querySelector('.calendar-heading').previousElementSibling.textContent,'3 Choose what to show, then tap anything for details');
  assert(!card.querySelector('.section-hint,.timeline-footer .htt-add-button'));
  assert.deepEqual(sections.map(s=>s.querySelectorAll('.timeline-footer').length),[1,1,2]);
  const actions=['.compact-heading .add-visit-inline','.compact-heading .add-medication-inline',
    '[data-record-subkind=labs] .add-lab-inline','[data-record-subkind=procedures] .add-procedure-inline'];
  for(const selector of actions){
    const add=card.querySelector(selector);
    assert(add.title);
    assert.equal(w.document.getElementById(add.getAttribute('aria-describedby')).textContent,add.title);
  }
  for(const axis of axes){
    const labels=[...axis.querySelectorAll('.axis-band')];
    assert.deepEqual(labels.map(e=>e.textContent),['2022','2023','2024','2025','2026','2027']);
    assert.equal(parseFloat(labels[0].style.left),18.3/2);
    assert(Math.abs(parseFloat(labels[1].style.left)-28.3)<0.001);
    assert.equal(parseFloat(labels.at(-1).style.left),(98.3+100)/2);
  }
  const bar=card.querySelector('.bar[aria-label^="Furosemide"]');
  const plot=bar.parentElement.parentElement;
  assert.equal(plot.firstElementChild.style.left,'18.3%');
  const diamond=[...plot.querySelectorAll('.bar')].find(b=>b.style.transform.includes('rotate'));
  assert(diamond);
  assert.equal(parseFloat(diamond.style.top)+6.5,parseFloat(bar.style.top)+14);
  assert.equal(bar.parentElement.style.height,'40px');
  assert.match(diamond.getAttribute('aria-label'),/^Furosemide 40 mg twice a day .*Directions changed/);
  assert.equal(diamond.style.zIndex,'4');
  const next=plot.querySelector('[data-after-change=true]');
  assert.equal(diamond.style.left,next.style.left);
  assert.equal(next.style.top,bar.style.top);
  assert.equal(bar.querySelector('.dose-text').textContent,'40 mg once a day');
  assert.equal(next.querySelector('.dose-text').textContent,'40 mg twice a day');
  diamond.click();await settle();
  assert.match(w.document.querySelector('#sidecard').textContent,/Previous recorded directions +Take 1 tablet daily/);
  assert.match(bar.getAttribute('aria-label'),/^Furosemide 40 mg once a day · Filled/);
  const short=card.querySelector('.bar[aria-label^="Spironolactone"]');
  short.click();await settle();
  const panel=w.document.querySelector('#sidecard').textContent;
  assert.match(panel,/Dose +12\.5 mg/);
  assert.match(panel,/Take half a tablet daily/);
  button(w,'Last year').click();await settle();
  assert.equal(card.querySelectorAll('.dated-section-years')[0].querySelectorAll('.axis-month').length,12);
});

test('Long timelines center labels within five-year groups',async t=>{
  const data={Condition:[{...input.Condition[0],recordedDate:'2000-01-01'}],
    Observation:[{...input.Observation[0],effectiveDateTime:'2024-12-01'}]};
  const {w,errors}=await open({data,beforeStart:w=>{
    w.Date=class extends w.Date {constructor(...args){super(...(args.length?args:[Date.UTC(2024,11,15)]))}};
  }});
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  button(w,'All time').click();await settle();
  const labels=[...w.document.querySelector('.dated-section-years').querySelectorAll('.axis-band')];
  assert.deepEqual(labels.map(l=>[l.textContent,l.style.left]),[
    ['2000','10%'],['2005','30%'],['2010','50%'],['2015','70%'],['2020','90%']]);
});

test('Medication timeline distinguishes a restart, a strength change and a gap in recorded fills',async t=>{
  const data=labCase();
  const beforeStart=w=>{
    w.Date=class extends w.Date {constructor(...args){super(...(args.length?args:[Date.UTC(2026,11,20)]))}};
  };
  const {w,errors}=await open({data,patientRecord:data.Patient[0],beforeStart});
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const card=w.document.querySelector('.htt-timeline-card');
  const labels=name=>[...card.querySelectorAll('.bar[aria-label^="'+name+'"] .dose-text')].map(el=>el.textContent);
  assert.deepEqual(labels('Spironolactone'),['12.5 mg','Restarted 12.5 mg']);
  assert.deepEqual(labels('Carvedilol'),['12.5 mg','25 mg']);
  assert(!card.querySelector('.rowlbl .htt-medication-origin'));
  assert(card.querySelector('.row-title wbr'));
  const legend=card.querySelector('[data-section-legend=medicines]');
  assert.match(legend.textContent,/Taking.*Stopped.*Needs your review.*Directions changed/);
  // A missing intermediate fill leaves an actual space between two same-dose supply bars.
  const gapData={...data,MedicationDispense:data.MedicationDispense.filter(r=>r.id!=='eds-complex-care-185')};
  const gap=await open({data:gapData,patientRecord:data.Patient[0],beforeStart});
  t.after(()=>gap.w.close());
  assert([...gap.w.document.querySelectorAll('.dose-text')].some(el=>el.textContent.startsWith('Restarted 40 mg')));
});

test('Calendar selection links all sections, visits, monthly results and stay details',async t=>{
  const data=labCase();
  const {w,errors}=await open({data,patientRecord:data.Patient[0],beforeStart:w=>{
    w.Date=class extends w.Date {constructor(...args){super(...(args.length?args:[Date.UTC(2026,11,20)]))}};
  }});
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const d=w.document,card=d.querySelector('.htt-timeline-card');
  const click=async el=>{assert(el);el.click();await settle()};
  const tick=card.querySelector('.month-ticks [aria-label="May 2024"]');
  const hospital=card.querySelector('.dot[data-vkind=hosp]');
  const group=card.querySelector('.dot[aria-label="5 doctor visits in May 2024"]');
  assert.equal(group.dataset.count,'5');
  assert(card.querySelector('.dot[aria-label="2 doctor visits, May–Jun 2023"]'));
  assert.equal(card.querySelectorAll('.dot[data-event-marker=milestone]').length,3);
  assert.match(card.querySelector('.prior-date').textContent,/Diagnosed Mar 2021/);
  await click(group);
  assert.equal(d.querySelectorAll('.period-item').length,5);
  await click(tick);
  const chips=()=>[...card.querySelectorAll('.period-chip')].map(x=>x.textContent);
  assert.deepEqual(chips(),Array(3).fill('May 2024 ×'));
  const panel=()=>d.querySelector('.period-panel');
  assert.match(panel().textContent,/1 hospital stay, 5 doctor visits, and changes to 2 medicines/);
  assert.match(panel().textContent,/ER visits: None this month.*Urgent care: None this month/);
  assert.match(panel().textContent,/Furosemide changed to 40 mg twice a day.*Spironolactone restarted at 12.5 mg/);
  assert.match(panel().textContent,/Potassium 5.7 mmol.L · May 8.*Chest X-ray/);
  await click([...panel().querySelectorAll('.period-item')].find(b=>b.textContent.startsWith('Potassium')));
  assert(d.querySelector('.lab-panel'));
  await click(d.querySelector('.period-back'));
  await click(panel().querySelector('.period-item'));
  assert.deepEqual(chips(),Array(3).fill('Hospital stay · May 1–5, 2024 ×'));
  assert(!panel()&&d.querySelector('.stay-panel'));
  await click(d.querySelector('.period-back'));
  assert(panel());
  await click(hospital);
  assert.equal(card.querySelectorAll('.period-chip.hospital').length,3);
  assert(!panel());
  await click(tick);
  assert(!card.querySelector('.hospital')&&!d.querySelector('.stay-panel'));
  tick.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await settle();
  assert.deepEqual(chips(),Array(3).fill('Jun 2024 ×'));
  await click(card.querySelector('.period-chip'));
  assert(!panel()&&!card.querySelector('.period-band'));
});

test('Patient timeline dates, labels, detail headers and date filters stay consistent',async t=>{
  const data=labCase();
  const {w,errors}=await open({data,patientRecord:data.Patient[0],beforeStart:w=>{
    w.Date=class extends w.Date {
      constructor(...args){super(...(args.length?args:[new Date(2026,11,20,12).getTime()]));}
    };
  }});
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  const date=w.HTT_patientDate;
  assert.equal(date('2022-05-10'),'May 10, 2022');
  assert.equal(date('2022-05'),'May 2022');
  assert.equal(date('2024-05-01','2024-05-05'),'May 1–5, 2024');
  assert.equal(date('2024-04-28','2024-05-03'),'Apr 28 – May 3, 2024');
  assert.equal(date('2023-12-30','2024-01-02'),'Dec 30, 2023 – Jan 2, 2024');
  const card=()=>w.document.querySelector('.htt-timeline-card');
  const click=async el=>{assert(el);el.click();await settle();};
  const count=()=>Number(card().querySelector('.dated-section-title').getAttribute('aria-label').match(/\((\d+)\)/)[1]);
  const today=()=>card().querySelectorAll('.calendar-heading .today-line').length;
  assert.equal(today(),1);
  for(const [selector,tone,pattern] of [
    ['.dot[title^="NT-proBNP · 2,100"]','records',/^NT-proBNP · 2,100 pg.mL · May 14, 2024 · Above normal$/],
    ['.dot[data-vkind=hosp]','events',/^Hospital stay · .* · May 1–5, 2024$/],
    ['.bar[aria-label^="Furosemide"]','medicines',/^Furosemide 40 mg once a day · Filled Jan 1, 2022/]
  ]){
    const el=card().querySelector(selector);
    assert(el,selector);
    assert.match(el.title,pattern);
    assert.match(el.getAttribute('aria-label'),pattern);
    await click(el);
    if(tone==='events')assert(w.document.querySelector('.acute-panel'));
    else assert.equal(w.document.querySelector('.detail-heading').dataset.tone,tone);
  }
  const initial=count();
  await click(button(w,'Last year'));
  assert.equal(card().querySelector('.calendar-label').textContent,'Timeline · Last year');
  assert(count()<initial);
  await click(button(w,'Custom dates'));
  await changeEndpoint(w,'From',2026,12,1);
  await changeEndpoint(w,'To',2026,12,2);
  assert.equal(today(),0);
  assert.equal(count(),0);
  assert.match(card().querySelector('.empty-period').textContent,/Nothing recorded in this time frame\.\s*Show all time/);
  await click(card().querySelector('.empty-period button'));
  assert(count()>=initial);
  assert.equal(today(),1);
});

test('Patient panels show one heading after Back and review a current medication only in the desktop sidebar',async t=>{
  const data=labCase();
  const {w,errors}=await open({data,patientRecord:data.Patient[0]});
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  const d=w.document,side=d.querySelector('#sidecard'),timeline=d.querySelector('.htt-timeline-card');
  assert.match(side.textContent,/Your medications \(10\)/);
  assert.match(side.querySelector('.medication-card').textContent,/! Needs your review.*81 mg tablet.*Take 1 tablet daily/s);
  assert(side.querySelector('.htt-sidebar-add-med .htt-add-circle'));
  for(const [selector,label] of [
    ['.dot[data-vkind=hosp]','Hospital stay'],
    ['.dot[title*="Cardiology follow-up"]','Doctor visit'],
    ['[data-event-marker=milestone]','Condition change'],
    ['.dot[title^="NT-proBNP"]','Lab result'],
    ['.dot[title^="Heart ultrasound"]','Test'],
    ['.bar[title^="Furosemide 40 mg twice"][title*="Filled"]','Medication']
  ]){
    const item=d.querySelector(selector);
    assert(item,selector);
    item.click();await settle();
    assert.equal(side.querySelectorAll('h2').length,1,label);
    if(['Lab result','Medication'].includes(label)){
      assert.equal(side.querySelector('.sidebar-back + .detail-heading small').textContent,label);
      assert(!side.querySelector('.ms-panel h2'));
    }else{
      assert(!side.querySelector('.detail-heading'));
      assert(side.querySelector('.ms-panel h2'));
    }
    if(label==='Doctor visit')assert.match(side.textContent,/Doctor visitAug 15, 2023/);
  }
  assert.match(side.textContent,/40 mg tablet · twice a day/);
  assert.match(side.textContent,/Where this came from.*Pharmacy fill record/s);
  assert.doesNotMatch(side.textContent,/MedicationDispense|MedicationRequest|Timeline dose|Indication not supplied|exclusive|\bMG\b/);
  assert(!timeline.querySelector('.med-confirm-prompt'));
  assert.match(side.querySelector('.med-confirm-prompt').textContent,/Are you still taking this/);
  await groupClick(button(w,'✓ Yes'));
  await saveMedAnswer(w);
  assert(!side.querySelector('.med-confirm-prompt'));
});

test('Patient medication source labels keep raw resources unchanged',async t=>{
  const {w}=await open();
  t.after(()=>w.close());
  for(const [type,label] of Object.entries({
    MedicationRequest:'Prescription',MedicationDispense:'Pharmacy fill record',
    MedicationAdministration:'Given at a clinic or hospital',MedicationStatement:'Medication list'
  })){
    const source=[['Source',type+'/example']];
    assert.equal(w.patientMedicationLines(source,type)[0][1],label);
    assert.equal(w.patientMedicationLines([],type)[0][1],label);
    assert.equal(source[0][1],type+'/example');
  }
});

test('All four visit types and a patient-added visit use the original colored visit panel',async t=>{
  const data=labCase();
  for(const code of ['EMER','UC'])data.Encounter.push({
    resourceType:'Encounter',id:'panel-'+code,subject:{reference:'Patient/'+data.Patient[0].id},status:'finished',class:{code},
    period:{start:'2025-09-12'},reasonCode:[{text:'Cough'}]
  });
  const {w,errors}=await open({data,patientRecord:data.Patient[0]});
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  const d=w.document,side=await recordTopic(w,'visits');
  const click=async el=>{assert(el);el.click();await settle();};
  const check=(title,color,fields,added=false)=>{
    const panel=side.querySelector('.acute-panel');
    assert(panel,title);
    assert(!side.querySelector('.detail-heading'));
    assert.equal(side.querySelector('.sidebar-back button').textContent.trim(),'← Back to hospitalizations and visits');
    assert.equal(side.querySelectorAll('h2').length,1);
    assert.equal(panel.querySelector('h2').textContent,'+'+title);
    assert.equal(panel.querySelector('h2').style.color,color);
    assert.equal(panel.querySelector('h2 span').style.background,color);
    assert.deepEqual([...panel.querySelectorAll('.ms-fields>b')].map(el=>el.textContent),fields);
    assert.deepEqual([...panel.querySelectorAll('h3')].map(el=>el.textContent),
      ['Symptoms','Diagnoses',title==='Doctor visit'?'Directions from this visit':'Directions when you went home']);
    const pills=[...panel.querySelectorAll('.ms-date .ms-pill')].map(el=>el.textContent);
    assert.equal(pills.includes('Added by you'),added);
    assert.equal(pills.some(label=>label.includes('night')),title==='Hospital stay');
    return panel;
  };
  const cases=[
    ['hosp','Hospital stay','var(--visit)',['Reason','Admitted from','Hospital','Doctor']],
    ['er','ER visit','var(--review-ink)',['Reason','What happened next','Hospital','Doctor']],
    ['uc','Urgent care','var(--review-text)',['Reason','What happened next','Clinic','Doctor']],
    ['doctor','Doctor visit','var(--records)',['Reason','Clinic','Doctor']]
  ];
  for(const [key,...args] of cases){
    const icon=side.querySelector('.record-card [data-vkind="'+key+'"]');
    assert(icon,key+' '+side.textContent.slice(-230));
    await click(icon.closest('button'));
    check(...args);
    await click(side.querySelector('.sidebar-back button'));
  }
  await click(side.querySelector('.record-add'));
  const form=d.querySelector('.visit-dialog');
  await click(form.querySelector('[value="Urgent care"]'));
  for(const [key,value] of Object.entries({date:'2025-02-06',place:'Outside clinic',reason:'Sprained ankle',other:'Ankle pain'})){
    const field=form.querySelector('[name="'+key+'"]');
    field.value=value;
    field.dispatchEvent(new w.Event('input',{bubbles:true}));
  }
  await click(form.querySelector('.save'));
  await click(side.querySelector('.personal-visit .record-card'));
  const panel=check(...cases[2].slice(1),true);
  assert.match(panel.textContent,/Feb 6, 2025Added by you.*ClinicOutside clinicDoctorNot listed in this record/);
  assert.match(panel.textContent,/Ankle pain.*DiagnosesSprained ankle.*Directions when you went homeNot listed in this record/i);
  assert.doesNotMatch(panel.textContent,/care team’s note/);
});

test('Medication start can be saved before answering and edited to an exact day',async t=>{
  const {w,errors}=await open({data:{...input,MedicationRequest:[input.MedicationRequest[0]]}});
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const find=selector=>w.document.querySelector('#sidecard '+selector);
  const click=selector=>groupClick(find(selector));
  await click('.medication-card-button');
  await click('.rx-add-start');
  assert.ok(find('.rx-save').disabled);
  for(const [field,value] of [['month','04'],['year','2021']]){
    const select=find('[aria-label="Start '+field+'"]');
    select.value=value;
    select.dispatchEvent(new w.Event('change',{bubbles:true}));
    await settle();
  }
  await click('.rx-save');
  assert.match(find('.rx-start').textContent,/About April 2021/);
  await click('.rx-close');
  assert.match(find('.medication-foot').textContent,/about Apr 2021/);
  assert.ok(find('.rx-pending'));
  await click('.medication-card-button');
  await click('.rx-start .linkbtn');
  await click('.rx-editor .htt-date-trigger');
  await click('[aria-label="April 12, 2021"]');
  await click('.rx-save');
  assert.match(find('.rx-start').textContent,/April 12, 2021/);
  await groupClick(button(w,'Taking it differently? Tell us'));
  assert.match(find('.med-review-editor').textContent,/04\/12\/2021/);
});

test('Medication cards and panels use only the latest fill’s own directions, otherwise the order',async t=>{
  const rx={...input.MedicationRequest[0],dosageInstruction:[{text:'Take 1 tablet daily'}]};
  const fill={resourceType:'MedicationDispense',status:'completed',subject:rx.subject,medicationCodeableConcept:rx.medicationCodeableConcept,
    authorizingPrescription:[{reference:'MedicationRequest/'+rx.id}]};
  for(const text of ['1 tab PO BID','']){
    const {w,errors}=await open({data:{...input,MedicationRequest:[rx],MedicationDispense:[
      {...fill,id:'recent',whenHandedOver:'2024-04-01',dosageInstruction:text?[{text}]:[]},
      {...fill,id:'older',whenHandedOver:'2024-03-01',dosageInstruction:[{text:'Old directions'}]}]}});
    t.after(()=>{w.close();assert.deepEqual(errors,[])});
    const card=w.document.querySelector('#sidecard .medication-card');
    const expected=text?'1 tab PO BID · twice a day':'Take 1 tablet daily';
    assert.equal(card.querySelector('.medication-dose').textContent,expected);
    await groupClick(card.querySelector('.medication-card-button'));
    assert.equal(card.querySelector('.rx-box').lastElementChild.textContent,expected);
  }
});

test('Past medications retain stopped and cancelled order labels',async t=>{
  const orders=['stopped','cancelled'].map(status=>({...input.MedicationRequest[0],id:status,status,medicationCodeableConcept:{text:status+' medicine'}}));
  const {w,errors}=await open({data:{...input,MedicationRequest:[input.MedicationRequest[0],...orders]}});
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const d=w.document;
  const history=()=>[...d.querySelectorAll('#sidecard button')].find(b=>b.textContent.includes('Past medications'));
  assert.match(history().textContent,/▸ Past medications \(2\)/);
  await groupClick(history());
  assert.match(history().textContent,/▾ Past medications \(2\)/);
  for(const label of ['Stopped','Cancelled before starting']){
    const name=label.split(' ')[0].toLowerCase()+' medicine';
    await groupClick([...d.querySelectorAll('.medication-card-button')].find(b=>b.textContent.toLowerCase().includes(name)));
    assert.equal(d.querySelector('.rx-detail[data-order]').dataset.order,label);
    await groupClick(d.querySelector('.rx-close'));
  }
});
