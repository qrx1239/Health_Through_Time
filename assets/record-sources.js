// Each source has a separate patient context and resource namespace.
// The packaged example is available only for the designated teaching case.
(function(root) {
  'use strict';
  const system='https://health-through-time.example/synthetic';
  const types=['Condition','MedicationRequest','MedicationStatement','MedicationDispense','MedicationAdministration','AllergyIntolerance','Observation','Encounter','Immunization','Procedure','DiagnosticReport'];
  // A conservative classroom match, limited to the shared synthetic namespace.
  // Never compare local chart IDs across institutions.
  const fingerprints=new WeakMap();
  const normalize=value=>typeof value==='string'?value.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase():'';
  function identity(patient) {
    if(patient?.resourceType!=='Patient'||patient.active===false||patient.deceasedBoolean===true||
      patient.deceasedDateTime||!patient.id||!Array.isArray(patient.identifier)||!Array.isArray(patient.name))return null;
    const ids=patient.identifier.filter(i=>i?.system===system);
    const official=patient.name.filter(n=>n?.use==='official');
    const name=official[0],dob=patient.birthDate;
    if(ids.length!==1||typeof ids[0].value!=='string'||!ids[0].value.trim()||ids[0].use==='old'||
       official.length!==1||!normalize(name.family)||!Array.isArray(name.given)||!name.given.length||
       name.given.some(n=>!normalize(n))||!/^\d{4}-\d{2}-\d{2}$/.test(dob)||
       !Number.isFinite(Date.parse(dob))||new Date(dob).toISOString().slice(0,10)!==dob||Date.parse(dob)>Date.now())return null;
    const full=[...name.given,name.family].map(normalize).join(' ');
    if(name.text && normalize(name.text)!==full)return null;
    if(name.suffix!=null&&!Array.isArray(name.suffix))return null;
    return {id:ids[0].value,birthDate:dob,name:JSON.stringify([name.given.map(normalize),normalize(name.family),(name.suffix||[]).map(normalize)])};
  }
  function matches(a,b) {
    const x=identity(a),y=identity(b);
    return !!x && !!y && x.id===y.id && x.birthDate===y.birthDate && x.name===y.name;
  }
  function mismatch(message='We couldn’t match these records. Check your details with the clinic.'){
    return Object.assign(new Error(message),{identityMismatch:true});
  }
  function requireMatch(a,b){
    if(!identity(a)||!identity(b))throw mismatch('We couldn’t check all the patient details. Ask the clinic to check your name, birth date, and patient information.');
    if(!matches(a,b))throw mismatch('The patient details don’t match. Check with the clinic before trying again.');
  }
  function remember(record,patient){
    const x=identity(patient);
    if(x)fingerprints.set(record,{key:JSON.stringify(x),local:patient.id,display:record.shareIdentity.name,dob:x.birthDate});
  }
  function paired(a,b){
    const x=fingerprints.get(a),y=fingerprints.get(b);
    return !!x&&!!y&&x.key===y.key&&[a,b].every(r=>{
      const f=fingerprints.get(r);
      return r.shareIdentity?.synthetic && r.shareIdentity.name===f.display && r.shareIdentity.birthDate===f.dob;
    });
  }
  function unchanged(a,b){
    return paired(a,b)&&a.storageId===b.storageId&&fingerprints.get(a).local===fingerprints.get(b).local;
  }
  function checkCurrent(record,patient){
    const x=fingerprints.get(record);
    if(!x||x.local!==patient?.id||x.key!==JSON.stringify(identity(patient)))throw mismatch();
  }
  // A second SMART client must already have its own authorization.
  // A patient ID alone is local to its server and cannot link two charts.
  async function read(primary,client,name) {
    const server=client.state.serverUrl;
    const patient=await client.patient.read();
    if(server!==client.state.serverUrl || !matches(primary,patient) || !root.HTT_PRIVACY.canShare(client,patient))
      throw Error('The second record could not be matched to this sample patient.');
    const records={},unavailable=[],included=new Map();
    await Promise.all(types.map(async type=>{
      const params=new URLSearchParams({patient:patient.id,_count:'100'});
      if(/^Medication/.test(type))params.set('_include',type+':medication');
      const request=()=>client.request(type+'?'+params,{flat:true,pageLimit:0});
      try{
        let rows;
        try{rows=await request();}catch(e){
          if(!params.has('_include'))throw e;
          params.delete('_include');rows=await request();
        }
        if(!Array.isArray(rows))throw Error('Unexpected response');
        records[type]=rows.filter(r=>{
          const ref=(r.subject||r.patient)?.reference;
          return r.resourceType===type && (ref==='Patient/'+patient.id || ref===server.replace(/\/$/,'')+'/Patient/'+patient.id);
        });
        for(const r of rows)if(r.resourceType==='Medication'&&r.id)included.set(r.id,r);
      }catch(_){unavailable.push(type);records[type]=[];}
    }));
    if(server!==client.state.serverUrl||!root.HTT_PRIVACY.canShare(client,patient)||root.HTT_PRIVACY.ended)throw mismatch();
    if(unavailable.length===types.length)throw Error('The second system did not return any accessible sections.');
    records.Medication=Array.from(included.values());
    return makeRecord(patient,records,name,client.state.serverUrl,unavailable);
  }
  function makeRecord(patient,records,name,server,unavailable) {
    const record=root.HTT_FHIR.mapRecord(patient,records,server);
    record.sourceName=name;
    record.retrievedAt=new Date().toISOString();
    record.unavailable=unavailable;
    record.availabilityMessages=types.map(type=>root.HTT_FHIR.availabilityMessage(type,
      unavailable.includes(type)?"couldn't load. The request failed. Try Refresh.":(records[type]?.length||0)));
    record.shareIdentity={name:record.patientData.label,birthDate:patient.birthDate,synthetic:true};
    remember(record,patient);
    return record;
  }
  function teachingCase(patient) {
    const i=identity(patient);
    return i?.id==='complex-care' && i.birthDate==='1958-04-12' &&
      ['eds-complex-care-patient','htt-complex-care-patient'].includes(patient.id);
  }
  async function example(primary) {
    if(!teachingCase(primary))throw Error('The sample clinic is only available for the teaching case.');
    const response=await fetch('./assets/cases/riverbend.json?v=4',{cache:'no-store'});
    if(!response.ok)throw Error('The sample clinic could not be loaded.');
    const bundle=await response.json();
    if(bundle?.resourceType!=='Bundle'||bundle.type!=='collection')throw Error('Invalid sample record.');
    const resources=bundle.entry.map(e=>e.resource),patients=resources.filter(r=>r.resourceType==='Patient');
    if(patients.length!==1)throw mismatch();
    requireMatch(primary,patients[0]);
    const patient=patients[0], records={};
    if(patient.id!=='riverbend-884')throw mismatch();
    for(const r of resources){
      if(r.resourceType==='Patient')continue;
      if(!types.includes(r.resourceType)||(r.subject||r.patient)?.reference!=='Patient/'+patient.id)throw mismatch();
      (records[r.resourceType] ||= []).push(r);
    }
    return makeRecord(patient,records,'Riverbend Clinic (sample)','urn:htt:riverbend',types.filter(t=>!records[t]));
  }
  function stamp(record){
    return record.sourceName+' · Retrieved '+root.HTT_HEALTH_LINK.displayTime(record.retrievedAt);
  }
  // Cache only public drug metadata. No patient context, free text or SMART client
  // is involved in a lookup. The existing sign-out path clears htt-views: keys.
  const products=new Map(), pending=new Map();
  const rxCode=order=>/^rx:(\d+)\|/.exec(order.matchKey)?.[1];
  const brandWarning='Possibly the same medicine (brand and generic)';
  function product(history,code){
    const attrs=history?.attributes, parts=history?.definitionalFeatures?.ingredientAndStrength;
    if(attrs?.rxcui!==code || !['SBD','SCD'].includes(attrs.tty) ||
       history.metaData?.status!=='Active' || !Array.isArray(parts) || !parts.length)return;
    // Compare the entire set, including the denominator for concentrations.
    const strengths=[],ingredients=[];
    for(const part of parts){
      const {baseRxcui,bossRxcui,numeratorValue,numeratorUnit,denominatorValue,denominatorUnit}=part;
      if(!/^\d+$/.test(baseRxcui) || !/^\d+$/.test(bossRxcui) ||
         !numeratorUnit || !denominatorUnit ||
         ![+numeratorValue,+denominatorValue].every(n=>Number.isFinite(n)&&n>0))return;
      ingredients.push({id:baseRxcui,name:typeof part.baseName==='string'?part.baseName.trim():''});
      strengths.push(JSON.stringify([baseRxcui,bossRxcui,+numeratorValue,numeratorUnit,+denominatorValue,denominatorUnit]));
    }
    return {type:attrs.tty,ingredients,key:JSON.stringify(strengths.sort())};
  }
  async function lookup(code){
    const key='htt-views:rxnav:v2:'+code;
    try{
      const cached=JSON.parse(root.sessionStorage.getItem(key));
      if(['SBD','SCD'].includes(cached?.type) && typeof cached.key==='string' && cached.key &&
         Array.isArray(cached.ingredients) && cached.ingredients.every(i=>i?.id && typeof i.name==='string'))return cached;
    }catch(_){ /* Storage may be blocked. */ }
    try{
      const response=await root.fetch('https://rxnav.nlm.nih.gov/REST/rxcui/'+code+'/historystatus.json',{
        credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:root.AbortSignal.timeout(5000)
      });
      if(!response.ok)return;
      const value=product((await response.json()).rxcuiStatusHistory,code);
      if(!value || root.HTT_PRIVACY?.ended)return;
      try{root.sessionStorage.setItem(key,JSON.stringify(value));}catch(_){}
      return value;
    }catch(_){ /* Keep the existing code and name comparisons available offline. */ }
  }
  const orders=source=>source.patientData.conds.flatMap(c=>c.meds.filter(m=>!m.ref)
    .flatMap(m=>(m.sourceOrders||[]).map(o=>({source,resource:o.resource,name:m.name,key:o.matchKey,status:o.resource.status,current:o.resource.status==='active' && o.context?.currentEligible,code:rxCode(o)}))));
  async function resolveCode(code){
    if(!/^\d+$/.test(code||'')||products.has(code))return;
    if(!pending.has(code))pending.set(code,lookup(code).finally(()=>pending.delete(code)));
    const value=await pending.get(code);
    if(value && !root.HTT_PRIVACY?.ended)products.set(code,value);
  }
  async function resolveProducts(record){
    const codes=new Set(orders(record).map(o=>o.code).filter(Boolean));
    await Promise.all([...codes].map(resolveCode));
    return codes.size>0;
  }
  function brandPair(a,b){
    const x=products.get(a.code),y=products.get(b.code);
    return !!x && !!y && x.type!==y.type && x.key===y.key;
  }
  // A combination and another current product can share a base ingredient
  // even when the strengths differ. Full product matches use existing checks.
  function ingredientOverlaps(local,opposite){
    const byIngredient=new Map(), groups=new Set(), membership=new Map();
    for(const order of [...local,...opposite]){
      if(!order.current)continue;
      const ingredients=products.get(order.code)?.ingredients || [];
      for(const {id} of ingredients){
        if(!byIngredient.has(id))byIngredient.set(id,[]);
        byIngredient.get(id).push({order,ingredients});
      }
    }
    // Keep one review per connected set of cards, including orders from either clinic.
    const key=o=>JSON.stringify([o.source.sourceName,o.name]);
    function join(a,b,ingredient){
      const first=membership.get(key(a)),second=membership.get(key(b));
      const group=first || second || {members:new Map(),shared:new Set()};
      if(first && second && first!==second){
        for(const [id,o] of second.members){first.members.set(id,o);membership.set(id,first);}
        for(const name of second.shared)first.shared.add(name);
        groups.delete(second);
      }
      groups.add(group);
      group.shared.add(ingredient);
      for(const order of [a,b]){
        const id=key(order),previous=group.members.get(id);
        if(!previous || (order.resource.authoredOn||'')>(previous.resource.authoredOn||''))
          group.members.set(id,order);
        membership.set(id,group);
      }
    }
    for(const a of [...local,...opposite]){
      if(!a.current)continue;
      const parts=products.get(a.code)?.ingredients || [];
      for(const {id,name} of parts){
        if(!name)continue;
        for(const {order:b,ingredients} of byIngredient.get(id)){
          if(a.name===b.name || (parts.length===ingredients.length &&
             parts.every(p=>ingredients.some(q=>q.id===p.id))))continue;
          join(a,b,name);
        }
      }
    }
    return [...groups].map(group=>{
      const members=[...group.members.values()].sort((a,b)=>key(a).localeCompare(key(b)));
      return {shared:[...group.shared].sort(),members:members.map(o=>{
        const product=products.get(o.code);
        // Its cached comparison key already contains the complete RxNav strengths.
        let strengths=[];
        try{strengths=JSON.parse(product.key).map(part=>JSON.parse(part));}
        catch(_){ /* Older or incomplete session data can still provide ingredient names. */ }
        const ingredients=product.ingredients.map(({id,name})=>{
          const strength=strengths.find(s=>Array.isArray(s) && s[0]===id);
          if(!strength || typeof strength[3]!=='string')return {id,name,text:name};
          const [,,value,unit,amount,denominator]=strength;
          const per=denominator==='EACH' && amount===1 ? '' : '/'+(amount===1?'':amount+' ')+denominator;
          return {id,name,text:name+' '+value+' '+unit.toLowerCase()+per};
        });
        return {...o,ingredients};
      })};
    });
  }
  // Compare source orders independently of the current list and patient answers.
  function medicationReview(record,other){
    const conflicts=new Map(),brands=new Map(),brandPartners=new Map(),conflictPairs=[];
    function markBrand(a,b){
      brands.set(a.name,brandWarning);
      brandPartners.set(a.name,b.name);
      brandPartners.set(b.name,a.name);
    }
    const local=orders(record),opposite=other && other!==record?orders(other):[];
    const relevant=new Set(['active','stopped','completed','cancelled','on-hold']);
    const matches=(a,b)=>a.key?.startsWith('rx:') && b.key?.startsWith('rx:')
      ? a.key===b.key : normalize(a.name)===normalize(b.name);
    for(const a of local){
      if(!relevant.has(a.status) || /^(?:medication|medication name not supplied|unknown)$/i.test(a.name))continue;
      const partner=products.has(a.code) && local.find(b=>b.name!==a.name && relevant.has(b.status) && brandPair(a,b));
      if(partner)markBrand(a,partner);
      for(const b of opposite){
        if(!relevant.has(b.status))continue;
        const pair=brandPair(a,b);
        if(pair)markBrand(a,b);
        if((a.status==='active')===(b.status==='active') || !(pair||matches(a,b)))continue;
        const label=(source,status)=>source.sourceName.replace(' (sample)','')+' — '+root.HTT_FHIR.orderStatusText(status);
        const lines=conflicts.get(a.name)||new Set();
        lines.add(label(record,a.status));
        lines.add(label(other,b.status));
        conflicts.set(a.name,lines);
        conflictPairs.push(a.status==='active'?[a,b]:[b,a]);
      }
    }
    return {conflicts,brands,brandPartners,conflictPairs,overlaps:ingredientOverlaps(local,opposite)};
  }
  const medicationConflicts=(record,other)=>medicationReview(record,other).conflicts;
  function markOverlap(sections) {
    const medications=sections.filter(s=>s.kind==='meds');
    if(medications.length<2)return;
    const key=name=>name.toLowerCase().replace(/\s+\d+(?:\.\d+)?\s*(?:mg|mcg|g|units?)\b.*$/i,'').trim();
    for(const s of medications)for(const row of s.rows){
      const drug=key(row.name);
      if(drug && !['medication','medication name not supplied','unknown'].includes(drug) &&
        medications.some(other=>other!==s && other.rows.some(r=>key(r.name)===drug))){
        row.duplicateMedicine=drug;
        row.reviewReason=[row.reviewReason,'Listed by both sources. Review the orders together.'].filter(Boolean).join(' ');
      }
    }
  }
  root.HTT_SOURCES={remember,paired,unchanged,checkCurrent,mismatch,read,example,teachingCase,matches,stamp,markOverlap,medicationConflicts,medicationReview,resolveProducts,resolveCode,rxCode,ingredients:code=>products.get(code)?.ingredients||[]};
})(window);
