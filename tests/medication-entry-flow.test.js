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
async function openApp(){
 const dom=new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'),{url:'https://example.org/Health_Through_Time/',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,errors=[],requests=[];let app;
 w.addEventListener('error',event=>errors.push(event.error||event.message));
 w.matchMedia=()=>({matches:false});w.scrollBy=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
 w.fetch=async(url,options)=>{requests.push({url:String(url),options});return {ok:true,json:async()=>String(url).includes('clinicaltables.nlm.nih.gov')?reply:JSON.parse(fs.readFileSync(path.join(root,'assets/app-template.json'),'utf8'))};};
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
 await waitFor(()=>scope.querySelector('[role="option"]'));
 scope.querySelector('[role="option"]').click();await settle();
 await p.change(scope.querySelector('.medication-strength-select'),'50 mg Tab','change');
}

test('sidebar medication addition keeps catalog identity, fractional use, and original FHIR records separate',async()=>{
 const before=JSON.stringify(input),p=await openApp();
 try{
   p.w.document.querySelector('.htt-sidebar-add-med').click();await settle();
   const form=p.w.document.querySelector('.htt-sidebar-med-form');assert(form);
   await chooseProduct(p,form);
   assert.equal(p.app.state.f.qty,'');assert.equal(p.app.state.f.frequency,'');
   await p.change(form.querySelector('[id$="-qty"]'),'1/2');
   await p.change(form.querySelector('[id$="-unit"]'),'Tablet(s)','change');
   await p.change(form.querySelector('[id$="-frequency"]'),'Twice daily','change');
   await chooseStartDate(p,form);
   const status=[...form.querySelectorAll('select')].find(el=>el.querySelector('option[value="active"]'));
   await p.change(status,'active','change');
   p.button(form,'Save medication').click();await settle();
   assert.equal(p.w.document.querySelector('.htt-sidebar-med-form'),null);
   const added=p.app.state.added.dol.at(-1);
   const reloaded=new p.app.constructor({record:p.w.HTT_RECORD});
   assert.equal(reloaded.state.added.dol.at(-1).name,added.name);
   assert.equal(reloaded.state.pedit.dol[added.name].dose,p.app.state.pedit.dol[added.name].dose);
   assert.equal(added.name,'Example catalog medicine (Oral Pill)');
   assert.equal(added.strength,'50 mg Tab');assert.equal(added.medicationCoding.code,'5678');
   assert.match(added.dose,/^0\.5 Tablet\(s\) · Twice daily/);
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
   const unsure=[...form.querySelectorAll('label')].find(l=>l.textContent.includes('not sure of all')).querySelector('input');
   unsure.click();await settle();
   await chooseStartDate(p,form);
   p.app.renderVals().savePat();await settle();
   const added=p.app.state.added.dol.at(-1);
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
   await p.change(form.querySelector('[id$="-strength"]'),'Patient-entered strength');
   await chooseStartDate(p,form);
   const status=[...form.querySelectorAll('select')].find(el=>el.querySelector('option[value="active"]'));
   await p.change(status,'active','change');
   p.button(form,'Save medication').click();await settle();
   assert(form.querySelector('[role="alert"]'));assert.equal(p.app.state.added.dol.length,0);
   const unsure=[...form.querySelectorAll('label')].find(l=>l.textContent.includes('not sure of all')).querySelector('input');
   unsure.click();await settle();p.button(form,'Save medication').click();await settle();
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
