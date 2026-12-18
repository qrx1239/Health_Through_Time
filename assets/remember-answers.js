// Browser-only answer storage. Hash record identifiers before they ever reach localStorage.
(function(root){
  'use strict';
  const prefix='htt-remember:', lifetime=90*86400000;
  const indexes=new WeakMap();
  async function hash(value){
    const bytes=new TextEncoder().encode(JSON.stringify(value));
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  }
  // Property order can change between FHIR responses without a clinical change.
  function stable(value){
    return JSON.stringify(value,(_,v)=>v && typeof v==='object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
  }
  function orders(med){
    const all=med.sourceOrders||[];
    const active=all.filter(o=>o.resource.status==='active');
    return active.length?active:all;
  }
  function signature(med){
    return JSON.stringify(orders(med).map(({resource:r,instructions})=>stable([
      r.resourceType,r.id,r.meta?.versionId||r.meta?.lastUpdated,r.status,instructions,r.dosageInstruction,
      r.medicationCodeableConcept,r.medicationReference
    ])).sort());
  }
  async function prepare(record){
    if(!record?.storageId || !root.crypto?.subtle)return;
    try{
      const key=prefix+await hash(record.storageId);
      const meds=new Map(), allergies=new Map(), conditions=new Map();
      const tasks=[];
      for(const c of record.patientData.conds){
        tasks.push(hash(c.key).then(id=>conditions.set(c.key,id)));
        for(const m of c.meds){
          if(m.ref||!m.sourceOrders?.length||m.sourceOrders.some(o=>!o.resource.id))continue;
          tasks.push(Promise.all([hash(signature(m)),...m.sourceOrders.map(o=>hash(['MedicationRequest',o.resource.id]))])
            .then(([fingerprint,...ids])=>meds.set(m.name,{fingerprint,ids})));
        }
      }
      for(const a of record.allergies){
        const r=record.shareSource.origin(a)?.resource;
        if(!a.id||!r)continue;
        tasks.push(hash(stable([r.resourceType,r.id,r.meta?.versionId||r.meta?.lastUpdated,r.clinicalStatus,
          r.verificationStatus,r.code,r.reaction])).then(id=>allergies.set(a.id,id)));
      }
      await Promise.all(tasks);
      indexes.set(record,{key,meds,allergies,conditions});
    }catch(_){ /* A browser without hashing support can still use the tab. */ }
  }
  function read(key){
    const raw=localStorage.getItem(key);
    if(!raw)return;
    let saved;
    try{saved=JSON.parse(raw);}catch(_){}
    if(saved?.remember===true && Number.isFinite(saved.visited) && Date.now()-saved.visited<lifetime &&
       Array.isArray(saved.meds)&&Array.isArray(saved.allergies)&&Array.isArray(saved.added))return saved;
    localStorage.removeItem(key);
  }
  const fields=(obj,names)=>Object.fromEntries(names.filter(k=>typeof obj?.[k]==='string').map(k=>[k,obj[k]]));
  function answer(c,edit,replace){
    const result={};
    if(['yes','no','unsure'].includes(c?.status)){
      result.conf=fields(c,['status','when','via','reason','detail']);
      if(c.replacedBy && replace)result.conf.replacedBy=replace;
      if(/^[a-f0-9]{64}(?:\.[a-f0-9]{64})+$/.test(c.groupId)){
        result.conf.groupId=c.groupId;
        result.conf.groupChoice=c.groupChoice;
      }
    }
    if(edit){
      result.edit=fields(edit,['dose','status','start','stop','when']);
      if(edit.dosage)result.edit.dosage=fields(edit.dosage,['amount','unit','frequency','directions']);
    }
    return result;
  }
  function patientMedicine(a,sec){
    return {...fields(a,['id','name','dose','strength','source','start','stop','listStatus','note','at']),
      sec,approx:!!a.approx,dosage:a.dosage&&fields(a.dosage,['amount','unit','frequency','directions']),
      medicationCoding:a.medicationCoding&&fields(a.medicationCoding,['system','code','display'])};
  }
  function save(record,reviews,optIn=false){
    const {key,meds,conditions,allergies}=indexes.get(record);
    // Another tab may already have forgotten the answers.
    const prior=read(key);
    if(!optIn&&!prior)return false;
    const data={remember:true,visited:Date.now(),meds:[],allergies:[],added:[]};
    const {conf,pedit,allergyReviews}=reviews;
    const encode=name=>answer(conf[name],pedit[name],meds.get(conf[name]?.replacedBy)?.fingerprint);
    for(const [name,order] of meds){
      if(conf[name]||pedit[name])data.meds.push({...order,...encode(name)});
    }
    for(const [id,fingerprint] of allergies){
      if(allergyReviews[id])data.allergies.push({fingerprint,...fields(allergyReviews[id],
        ['allergen','reaction','correction','reactionText','when'])});
    }
    for(const a of reviews.added){
      if(a.by!=='Patient'||a.link)continue;
      data.added.push({item:patientMedicine(a,conditions.get(a.sec)),...encode(a.name)});
    }
    // A failed search is not evidence that a prescription or allergy disappeared.
    if(record.unavailable?.includes('MedicationRequest'))data.meds=prior?.meds||[];
    if(record.unavailable?.includes('AllergyIntolerance'))data.allergies=prior?.allergies||[];
    localStorage.setItem(key,JSON.stringify(data));
    return true;
  }
  function restore(record){
    const index=indexes.get(record);
    if(!index)return;
    const {key,meds,conditions,allergies}=index;
    for(const k of Object.keys(localStorage))if(k.startsWith(prefix))read(k);
    const saved=read(key);
    if(!saved)return;
    const conf=Object.create(null),pedit=Object.create(null),allergyReviews=Object.create(null),added=[],cleared=new Map();
    const names=new Map(Array.from(meds,([name,m])=>[m.fingerprint,name]));
    const by=record.patientData.label;
    function apply(name,entry){
      const decoded=answer(entry.conf,entry.edit,names.get(entry.conf?.replacedBy));
      if(decoded.conf)conf[name]={...decoded.conf,by};
      if(decoded.edit)pedit[name]={...decoded.edit,by};
    }
    for(const entry of saved.meds){
      const name=names.get(entry.fingerprint);
      if(name)apply(name,entry);
      else for(const [n,order] of meds){
        const when=entry.conf?.when||entry.edit?.when;
        if(typeof when==='string'&&order.ids.some(id=>entry.ids.includes(id)))cleared.set(n,when);
      }
    }
    for(const [id,fp] of allergies){
      const review=saved.allergies.find(a=>a.fingerprint===fp);
      if(review)allergyReviews[id]=fields(review,['allergen','reaction','correction','reactionText','when']);
    }
    for(const entry of saved.added){
      const a=entry.item;
      if(!a?.name||typeof a.name!=='string'||['__proto__','constructor','prototype'].includes(a.name))continue;
      const sec=[...conditions].find(([,hash])=>hash===a.sec)?.[0]||'';
      added.push({...patientMedicine(a,sec),link:'',by:'Patient',addToHistory:true,off:false});
      if(!meds.has(a.name))apply(a.name,entry);
    }
    const reviews={conf,pedit,allergyReviews,added};
    save(record,reviews);
    return {reviews,cleared};
  }
  root.HTT_REMEMBER={prepare,save,restore,signature,index:record=>indexes.get(record),
    forget:record=>localStorage.removeItem(indexes.get(record).key)};
})(window);
