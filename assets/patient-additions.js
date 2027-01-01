// Patient entries are separate, even when a clinic record is linked to their notes.
(() => {
  const labels={meds:'Medication',allergies:'Allergy',conds:'Health condition',vax:'Vaccine',tests:'Lab result',procs:'Test or procedure'};
  const key=k=>'personal-'+k;
  const today=()=>{
    const d=new Date();
    return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
  };
  const norm=s=>String(s||'').toLowerCase().trim().replace(/\s+/g,' ');
  const vaccine=s=>norm(s).replace(/^influenza \(flu\)$|^flu( shot| vaccine)?$|^influenza vaccine$/,'influenza');
  const sameDay=(a,b,days)=>/^\d{4}-\d\d-\d\d$/.test(a)&&/^\d{4}-\d\d-\d\d$/.test(b)&&Math.abs(Date.parse(a)-Date.parse(b))<=days*86400000;
  const values=a=>a.vals||a;
  const group=k=>k==='meds'?'added':k==='allergies'?'allergies':'uAdds';
  const personal=(state,pid,k)=>(state[group(k)]?.[pid]||[]).filter(a=>k==='meds'?a.by==='Patient'&&!a.link:
    a.src==='pt'&&(k==='allergies'||a.topic===k));
  function describe(a){
    const v=values(a);
    return [v.name,v.kind,v.reaction,v.date,v.value,v.unit,v.dose,v.detail,v.note,
      ({active:'Taking',stopped:'Stopped',unknown:'Not sure'})[v.listStatus],
      v.start&&(v.approx?'Started about ':'Started ')+v.start,v.stop&&'Stopped '+v.stop].filter(Boolean).join(' · ');
  }
  function records(record){
    const pt=record.patientData;
    const rows={meds:[],allergies:[],conds:[],tests:[],vax:[],procs:[]};
    for(const c of pt.conds){
      if(!c.unassigned)rows.conds.push({id:c.sourceRecords?.[0]?.resource?.id||c.key,name:c.name});
      for(const m of c.meds.filter(m=>!m.ref)){
        const orders=m.sourceOrders||[];
        if(!orders.length)rows.meds.push({id:m.name,name:m.name,dose:m.currentDirections});
        for(const o of orders)rows.meds.push({id:o.resource.id,name:m.name,dose:o.instructions||m.currentDirections,code:window.HTT_SOURCES?.rxCode(o)});
      }
    }
    rows.allergies=(record.allergies||[]).filter(a=>!a.negative&&!a.past);
    for(const k of ['tests','vax','procs'])for(const item of pt.dated?.[k]||[])
      rows[k].push({name:item.name,date:item.date?.slice(0,10),id:item.id});
    for(const lab of pt.labs||[])for(const v of lab.vals){
      const date=v[4]?.slice?.(0,10);
      rows.tests.push({id:record.shareSource?.origin(v)?.resource?.id||lab.name+'-'+date,name:lab.name,date});
    }
    return rows;
  }
  function matches(k,v,r){
    if(k==='meds')return window.HTT_IngredientReview.sameIngredient(v,r);
    if(k==='vax')return vaccine(v.name)===vaccine(r.name)&&sameDay(v.date,r.date,7);
    if(norm(v.name)!==norm(r.name))return false;
    return !['tests','procs'].includes(k)||sameDay(v.date,r.date,0);
  }
  function discard(done){
    window.HTT_VISITS.ask('Discard this?','What you typed will not be saved.','Discard','Keep editing',done,undefined,true);
  }
  function remove(done){
    window.HTT_VISITS.ask('Remove this entry?', "This only removes what you added. This won't change your records.",'Remove','Keep it',done,undefined,true);
  }
  function check(record,k,v,commit,valid){
    const run=()=>{
      if(!valid())return;
      const candidates=records(record)[k].filter(r=>matches(k,v,r));
      const checkNext=()=>{
        if(!valid())return;
        const r=candidates.shift();
        if(!r)return commit('');
        const text=[r.name,r.dose].filter(Boolean).join(' · ');
        window.HTT_VISITS.ask('Is this the same as '+text+' in your records?',
          [r.date,"You can keep your notes with this entry. This won't change your records."].filter(Boolean).join('\n'),
          "Yes, it's the same","No, it's different",()=>{if(valid())commit(r.id)},checkNext);
      };
      checkNext();
    };
    if(k==='meds'&&v.medicationCoding?.code&&record.patientData.conds.some(c=>c.meds.some(m=>m.sourceOrders?.some(o=>window.HTT_SOURCES.rxCode(o))))){
      return Promise.all([window.HTT_SOURCES.resolveProducts(record),window.HTT_SOURCES.resolveCode(v.medicationCoding.code)]).then(run);
    }
    run();
  }
  async function reconcile(page,before,after){
    const old=records(before),fresh=records(after),pid=page.state.pid;
    const pending=[];
    for(const k of Object.keys(labels)){
      const ids=new Set(old[k].map(r=>r.id));
      const incoming=fresh[k].filter(r=>!ids.has(r.id));
      if(!incoming.length)continue;
      const items=personal(page.state,pid,k);
      if(k==='meds'&&items.length)await Promise.all([window.HTT_SOURCES.resolveProducts(after),
        ...items.map(a=>window.HTT_SOURCES.resolveCode(a.medicationCoding?.code))]);
      for(const a of items)if(!values(a).linkedTo)for(const r of incoming)
        if(matches(k,values(a),r))pending.push({k,a,r});
    }
    function next(){
      if(page.record!==after||page.state.pid!==pid||window.HTT_PRIVACY.ended)return;
      const pair=pending.shift();
      if(!pair)return;
      const {k,a,r}=pair,g=group(k);
      if(!personal(page.state,pid,k).includes(a))return next();
      window.HTT_VISITS.ask('This is now in your records. Keep your notes with it?',
        [r.name,r.dose,r.date].filter(Boolean).join(' · ')+'\nYour entry — '+describe(a),
        'Yes, keep my notes',"No, they're different",()=>{
          if(page.record!==after||window.HTT_PRIVACY.ended)return;
          const all=page.state[g],val={...values(a),linkedTo:r.id};
          page.setState({[g]:{...all,[pid]:all[pid].map(x=>x!==a?x:a.vals?{...x,vals:val}:val)}});
          next();
        },next);
    }
    next();
  }
  window.HTT_ADDITIONS={labels,key,today,personal,describe,records,discard,remove,check,reconcile,matches};
})();
