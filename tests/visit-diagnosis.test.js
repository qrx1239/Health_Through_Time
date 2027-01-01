const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');

function setup(t){
  const {window:w}=new JSDOM('',{runScripts:'outside-only'});
  t.after(()=>w.close());
  for(const file of ['visit-symptoms','patient-visits']){
    w.eval(fs.readFileSync(require.resolve('../assets/'+file+'.js'),'utf8'));
  }
  const visits=w.HTT_VISITS;
  function open(initial){
    let saved;
    visits.open({conditions:['Heart failure','Hypertension','Pneumonia'],rows:[],initial,save:v=>saved=v});
    const d=w.document.querySelector('dialog'),f=d.querySelector('form').elements;
    const input=(key,value)=>{
      f[key].value=value;
      f[key].dispatchEvent(new w.Event(key==='condition'?'change':'input',{bubbles:true}));
    };
    return {d,f,input,save:()=>{d.querySelector('.save').click();return saved},
      options:()=>[...d.querySelectorAll('[role=listbox]:not([hidden]) button')]};
  }
  return {open,visits};
}

test('A visit needs a kind and a valid day or month, with a fallback title for blank diagnoses',t=>{
  const {open,visits}=setup(t);
  const {d,f,input,save}=open();
  const button=d.querySelector('.save');
  assert.equal(d.querySelector('[role=status]:not([hidden])').textContent,'To save: pick the kind of visit and add when it was.');
  input('date','2024-01-01');
  assert(button.disabled);
  input('date','');
  f.kind[1].click();
  assert(button.disabled);
  input('date','2999-01-01');
  assert(button.disabled);
  f.approx.click();
  input('date','2024-01');
  assert(!button.disabled);
  const v=save();
  assert.equal(v.name,'');
  assert.equal(v.date,'2024-01');
  assert.equal(visits.visitTitle(v),'Urgent care visit');
  assert.equal(visits.describe(v),'Urgent care visit · 2024-01');
  for(const kind of ['Hospital stay','Doctor visit','ER visit'])assert.equal(visits.visitTitle({kind}),kind);
});

test('Unknown diagnosis clears old text and survives saving and editing',t=>{
  const {open,visits}=setup(t);
  const {f,save}=open({name:'Prior entry',kind:'Doctor visit',date:'2024-03-01'});
  assert.equal(f.reason.value,'Prior entry');
  f.dxUnknown.click();
  assert(f.reason.hidden);
  const v=save();
  assert.equal(v.name,'');
  assert.equal(v.dxUnknown,'yes');
  assert.match(visits.describe(v),/No diagnosis given/);
  const edit=open(v);
  assert(edit.f.dxUnknown.checked&&edit.f.reason.hidden);
  edit.f.dxUnknown.click();
  assert(!edit.f.reason.hidden);
  assert.equal(edit.f.reason.value,'');
  assert.equal(edit.save().dxUnknown,'');
});

test('Suggestions prioritize patient conditions, link only on selection and respect Escape',t=>{
  const {open}=setup(t);
  const {f,d,input,options}=open();
  input('reason','a');
  assert.equal(options().length,4);
  input('reason','NEu');
  assert.equal(options().length,1);
  assert.equal(options()[0].querySelector('small').textContent,'Your condition');
  assert.equal(f.condition.value,'');
  options()[0].click();
  assert.equal(f.condition.value,'Pneumonia');
  assert.equal(f.reason.value,'Pneumonia');
  assert(!d.querySelector('.visit-linked').hidden);
  input('condition','custom');
  assert(d.querySelector('.visit-linked').hidden);
  input('custom','mac');
  assert.equal(options()[0].textContent,'Macular degeneration');
  f.custom.dispatchEvent(new d.ownerDocument.defaultView.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(options().length,0);
  assert(d.isConnected);
  input('custom','macular degeneration');
  assert.equal(options().length,0);
});

test('Extra chips survive condition changes and edits, with free text and no duplicate symptoms',t=>{
  const {open}=setup(t);
  const {d,input,options,f,save}=open({kind:'ER visit',date:'2024-03-01'});
  input('condition','Hypertension');
  d.querySelector('.visit-symptoms button').click();
  input('other','head');
  assert.equal(options().length,0);
  input('other','const');
  options()[0].click();
  assert.equal(f.other.value,'');
  input('other','const');
  assert.equal(options().length,0);
  input('condition','Heart failure');
  d.querySelector('.visit-symptoms button').click();
  input('other','my own words');
  const v=save();
  assert.equal(v.symptoms,'Shortness of breath, Constipation');
  assert.equal(v.other,'My own words');
  const edit=open(v);
  assert.equal(edit.d.querySelector('.visit-symptoms [aria-pressed=true]').textContent,'Shortness of breath');
  edit.d.querySelector('[aria-label="Remove Constipation"]').click();
  assert.equal(edit.save().symptoms,'Shortness of breath');
});
