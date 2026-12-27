// The selected source's patient-filtered records are the only inputs to a check-in.
(function(root){
  const day=x=>/^\d{4}-\d\d-\d\d/.exec(x||'')?.[0];
  const encounterId=x=>/(?:^|\/)Encounter\/([^/]+)(?:\/_history\/[^/]+)?$/.exec(x?.reference||'')?.[1];
  const symptoms=/\b(nausea|vomiting|swelling|swollen|short of breath|breathless|trouble breathing|dizzy|dizziness|shaky|tired|fatigue|thirsty|chest pain|cough|pain|rash)\b/i;
  function excerpts(notes){
    const seen=new Set(),out=[];
    for(const {text,condition} of notes){
      for(const line of (text||'').split(/(?<=[.!?])\s+/)){
        const sentence=line.trim();
        if(!symptoms.test(sentence)||seen.has(sentence))continue;
        seen.add(sentence);
        const uncertain=/\b(no|not|denies|denied|without|less|settled|resolved|improved|eased|discussed|possible|if|risk|may|might|family|mother|father|history|monitor|watch|prevent)\b/i.test(sentence);
        out.push({sentence,condition,alert:!uncertain && /\b(reports?|reported|had|felt|made|trouble|left|were|was|because|with|swelled|worsening)\b/i.test(sentence)});
      }
    }
    return out;
  }
  function activity(name,detail){
    if(!/rheumatoid arthritis/i.test(name))return;
    const scale=['low','moderate','high'];
    const pair=detail.split(' → ').map(x=>scale.indexOf(x.toLowerCase().replace(/ disease activity$/,'')));
    if(pair.length!==2||pair.includes(-1))return;
    const [a,b]=pair;
    return {label:'Disease activity',comparison:detail,value:'Your recorded disease activity '+(a===b?'stayed '+scale[b]:'went from '+scale[a]+' to '+scale[b])+'.',
      status:a===b?'No change':a>b?'Improved':'Worse',tone:a===b?'same':a>b?'improved':'worse'};
  }
  function medicationChanges(meds,date,belongs,conditions){
    const rows=[];
    for(const med of meds){
      for(const {resource:r} of med.sourceOrders||[]){
        if(r.status==='entered-in-error'||r.status==='draft'||r.reportedBoolean||r.reportedReference||r.intent!=='order'||!belongs(r))continue;
        const name=r.medicationCodeableConcept?.text||r.medicationReference?.display||med.name;
        const condition=conditions.find(c=>c.sourceRecords?.some(s=>r.reasonReference?.some(ref=>ref.reference===s.id)))?.name;
        const note=[...(r.note||[]),r.statusReason].find(n=>n?.text && (day(n.text)||day(n.time))===date && /\b(stopped|discontinued|cancelled|canceled|completed)\b/i.test(n.text) && !/\b(not|never|if)\b/i.test(n.text));
        if(['stopped','cancelled','completed'].includes(r.status)&&note){
          const reason=(r.statusReason?.text||note.text).replace(/^\d{4}-\d\d-\d\d:\s*/,'').replace(/^Stopped because/,'Because');
          rows.push({name,condition,reason,label:{stopped:'Stopped',cancelled:'Cancelled',completed:'Completed'}[r.status],tone:'stop'});
        }else if(day(r.authoredOn)===date){
          const changed=med.segs?.some(seg=>seg[5]?.directionsChange && r.id && seg[5].sourceOrderId===r.id);
          rows.push({name,condition,label:changed?'Directions changed':'Prescribed',tone:changed?'change':'start'});
        }
      }
    }
    return rows;
  }
  const number=n=>Number.isInteger(n)?n.toLocaleString('en-US'):String(n);
  function direction(l,old,value){
    if(!Number.isFinite(l.lo)&&!Number.isFinite(l.hi))return '';
    const distance=x=>Math.max(0,(l.lo??-Infinity)-x,x-(l.hi??Infinity));
    const diff=distance(value)-distance(old);
    return diff<0?'Closer to range':diff>0?'Farther from range':value===old?'Same value':'';
  }
  function results({labs,origin,date,previous,belongs,notes,evidence}){
    const comparisons=[],other=[],pressures=new Map();
    for(const l of labs){
      if(!date)continue;
      const current=l.vals.filter(x=>day(x[4])===date && belongs(origin(x)?.resource));
      if(!current.length)continue;
      const before=previous?l.vals.filter(x=>day(x[4])===previous):[];
      const ef=['10230-1','8807-0'].includes(l.code)||/ejection fraction/i.test(l.name);
      const nt=/NT[- ]?proBNP/i.test(l.name);
      const bnp=!nt && /\bBNP\b/i.test(l.name);
      const cited=ef?/ejection fraction|LVEF|\bEF\b/i.test(notes):nt?/NT[- ]?proBNP/i.test(notes):bnp && /\bBNP\b/i.test(notes.replace(/NT[- ]?proBNP/ig,''));
      const unit=l.unit||'';
      const format=v=>number(v)+(unit==='%'?'%':unit?' '+unit:'');
      const hasRange=Number.isFinite(l.lo)||Number.isFinite(l.hi);
      for(const x of current){
        const resource=origin(x)?.resource, v=x[2];
        if(['8480-6','8462-4'].includes(l.code)&&resource?.component &&
           ['8480-6','8462-4'].every(code=>resource.component.some(c=>c.code?.coding?.some(x=>x.code===code)&&Number.isFinite(c.valueQuantity?.value)&&['mm[Hg]','mmHg'].includes(c.valueQuantity.unit)))){
          if(!pressures.has(resource))pressures.set(resource,{});
          pressures.get(resource)[l.code]=v;
          continue;
        }
        const linked=resource?.id && evidence.has('Observation/'+resource.id);
        if((cited||linked) && before.length===1 && current.length===1 && !l.isolated && (!l.noTrend||l.demoLine)){
          const prior=before[0][2];
          const range=hasRange?(l.lo==null?'≤ '+l.hi:l.hi==null?'≥ '+l.lo:l.lo+'–'+l.hi):'';
          comparisons.push({name:ef?'Pumping strength':nt||bnp?'Heart strain test':l.name,
            range:range && range+(unit==='%'?'':' ')+unit,old:format(prior),value:format(v),
            direction:l.noTrend?'':direction(l,prior,v),warning:l.noTrend,ef});
        }else{
          const flag=l.rangeIssue?'Range unavailable':!hasRange?'No range listed':v<l.lo?'Below range':v>l.hi?'Above range':'In range';
          other.push({name:l.name,value:format(v),flag});
        }
      }
    }
    for(const parts of pressures.values()){
      const a=parts['8480-6'],b=parts['8462-4'];
      if(a!=null && b!=null){
        other.push({name:'Blood pressure',value:a+'/'+b+' mmHg',flag:'No range listed'});
      }
    }
    return {comparisons:comparisons.sort((a,b)=>Number(b.ef)-Number(a.ef)),other};
  }
  function build({condition,entries,updates,record,meds,date,displayDate,openReport}){
    const pt=record.patientData, origin=record.shareSource.origin;
    const records=condition.sourceRecords||[];
    const selected=records.filter(s=>entries.some(e=>e.source===s.id)).map(s=>s.resource);
    const evidence=new Set(entries.flatMap(e=>e.evidence||[]));
    const visits=[...pt.acute,...pt.otherVisits].map(x=>origin(x)?.resource).filter(Boolean);
    const refs=new Set([...selected.map(x=>encounterId(x.encounter)),...[...evidence].map(reference=>encounterId({reference}))].filter(Boolean));
    const exact=day(date);
    const matches=visits.filter(x=>refs.size?refs.has(x.id):exact && day(x.period?.start)===exact);
    const visit=matches.length===1?matches[0]:null;
    const belongs=r=>!!exact && (r?.encounter?.reference?!!visit?.id && encounterId(r.encounter)===visit.id:matches.length<=1 && (!refs.size||!!visit));
    const clinic=visit?.serviceProvider?.display||record.sourceName;
    const clinician=visit?.participant?.find(p=>p.individual?.display && !/RelatedPerson|Patient/.test(p.individual.reference||''))?.individual.display ||
      selected.flatMap(x=>[x.asserter,x.recorder]).find(ref=>ref?.display && !/Patient|RelatedPerson|Organization/.test(ref.reference||''))?.display;
    const notes=updates.filter(x=>x.terms);
    for(const r of selected){
      if(!exact || day(r.recordedDate)!==exact)continue;
      for(const n of r.note||[]){
        if(n.text && !notes.some(item=>item.value.trim()===n.text.trim()))notes.push({value:n.text,terms:[],links:[]});
      }
    }
    const symptomNotes=[];
    for(const c of pt.conds)for(const {resource:r} of c.sourceRecords||[]){
      if(!exact || day(r.recordedDate)!==exact || !belongs(r))continue;
      for(const n of r.note||[])if(!n.time || day(n.time)===exact)symptomNotes.push({text:n.text,condition:c.name});
    }
    for(const reason of visit?.reasonCode||[])symptomNotes.push({text:reason.text,condition:'Visit reason'});
    const rated=selected.some(r=>r.stage?.length)?'stage':selected.some(r=>r.severity)?'severity':null;
    const previous=records.map(s=>s.resource).filter(r=>rated==='stage'?r.stage?.length:rated==='severity' && r.severity)
      .map(r=>day(r.recordedDate)).filter(x=>x && x<exact).sort().at(-1);
    const reports=pt.dated.tests.filter(x=>x.kind==='DiagnosticReport' && exact && day(x.date)===exact && belongs(origin(x)?.resource))
      .map(x=>({name:x.name,open:()=>openReport(x.id)}));
    const ratings=updates.filter(x=>x.status);
    const status=ratings.length===1?ratings[0]:null;
    return {date:displayDate,clinic,clinician,status,previous,notes,reports,
      active:selected.some(x=>x.clinicalStatus?.coding?.some(c=>c.code==='active')),
      changes:updates.filter(x=>!x.terms),symptoms:excerpts(symptomNotes),
      medications:exact?medicationChanges(meds,exact,belongs,pt.conds):[],
      ...results({labs:pt.labs,origin,date:exact,previous,belongs,notes:notes.map(x=>x.value).join(' '),evidence})};
  }
  root.HTTMilestones={build,activity,excerpts,direction,medicationChanges,results,symptoms};
})(typeof window==='undefined'?module.exports:window);

if(typeof window!=='undefined'){
  const h=preact.h;
  const el=(tag,cls,...children)=>h(tag,{class:cls},...children);
  const box=(cls,...children)=>el('div',cls,...children);
  const link=(label,onClick)=>h('button',{type:'button',class:'linkbtn',onClick},label);
  function Fold({label,children}){
    return h('details',{class:'ms-fold',onToggle:e=>e.currentTarget.querySelector('summary').setAttribute('aria-expanded',String(e.currentTarget.open))},
      h('summary',{'aria-expanded':'false'},label,el('span','ms-show','Show ⌄'),el('span','ms-hide','Hide ⌃')),children);
  }
  function checkIn(m,name){
    const status=m.status, changes=m.changes;
    const terms=[...new Map(m.notes.flatMap(x=>x.terms).map(t=>[t.name,t])).values()];
    const heading=text=>el('h4','',text);
    const month=date=>new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
    return h('article',{class:'ms-panel',key:name+m.date},
      el('h2','','Check-in · '+m.date),box('ms-name',name),
      box('ms-clinic',el('b','','Clinic'),m.clinic||'Not listed in this record',el('b','','Clinician'),m.clinician||el('i','','Not listed in this record')),
      status && box('ms-card ms-banner '+status.tone,el('b','',({improved:'▲ Improved',worse:'▼ Worse',same:'No change'})[status.tone]),
        box('',status.label==='Disease activity'?'Your recorded disease activity '+({improved:'decreased',worse:'increased',same:'stayed the same'})[status.tone]+'.':
        'Your recorded symptom class for '+name.toLowerCase()+' '+({improved:'improved',worse:'got worse',same:'stayed the same'})[status.tone]+'.')),
      (changes.length>0||m.symptoms.length>0)&&heading(status?.label==='How symptoms limit activity'?'Symptoms at this visit':'Condition update'),
      changes.map(x=>box('ms-card '+(x.tone||''),x.status?el('b','ms-symbol',x.tone==='improved'?'✓ ':x.tone==='worse'?'! ':'= '):el('b','',x.label),el(x.status?'span':'div','',x.value),x.comparison&&el('small','',x.label+' · '+x.comparison))),
      m.symptoms.map(x=>box('ms-card '+(x.alert?'attention':''),x.alert&&el('b','ms-icon','! '),'“',
        x.sentence.split(window.HTTMilestones.symptoms).map((s,i)=>i%2?el('strong','',s):s),'”',el('small','',x.condition))),
      m.medications.length>0&&heading('Medication changes on this date'),
      m.medications.map(x=>box('ms-row',box('',el('strong','',x.name),x.reason&&el('small','',x.reason),x.condition&&el('small','',x.condition)),el('b','ms-pill '+x.tone,x.label))),
      m.comparisons.length>0&&heading('Compared with '+month(m.previous)),
      m.comparisons.length>0&&h('table',{},h('thead',{},h('tr',{},h('th',{},'Test'),h('th',{},month(m.previous)),h('th',{},m.date.replace(/ \d+,/,'')))),
        h('tbody',{},m.comparisons.map(x=>h('tr',{},h('th',{scope:'row'},x.name,x.range&&el('small','','Lab range '+x.range)),h('td',{},x.old),
          h('td',{},el('strong','',x.value),x.direction&&el('small',x.direction.startsWith('Closer')?'good':x.direction.startsWith('Farther')?'bad':'',({'Closer to range':'✓ ','Farther from range':'! ','Same value':'= '})[x.direction]+x.direction)))))),
      m.comparisons.some(x=>x.warning)&&el('small','','Some test details are missing. These results may not be directly comparable.'),
      m.active&&el('p','ms-muted','Your record lists this condition as active at this check-in.'),
      (m.other.length>0||m.reports.length>0||m.notes.length>0)&&h(Fold,{label:'More details'},
        m.other.length>0&&heading('Other results on this date'),
        m.other.map(x=>box('ms-row',box('',x.name,box('',el('strong','',x.value))),el('b','ms-pill '+(x.flag==='In range'?'start':/Above|Below/.test(x.flag)?'stop':''),x.flag))),
        m.reports.map(x=>link('Open the '+x.name+' report',x.open)),
        m.notes.length>0&&heading('In your care team’s words'),
        m.notes.map(n=>el('p','',el('i','','“'+n.value+'”'))),
        terms.length>0&&h(Fold,{label:'What these terms mean'},terms.map(t=>el('p','',el('strong','',t.name+' '),t.meaning))),
        m.notes.flatMap(n=>n.links.map(l=>link(l.text,l.go))))
    );
  }
  window.HTTMilestonePanel=({model})=>h(preact.Fragment,null,
    model.items.map(m=>checkIn(m,model.name)),
    h('div',{class:'sidebar-save-actions'},h('button',{type:'button',class:'chip ms-save',onClick:model.save},model.saved?'Saved for my visit':'Save for my visit')),
    model.error&&h('div',{role:'alert'},model.error));
}
