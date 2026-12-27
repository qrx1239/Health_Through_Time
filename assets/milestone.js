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
        const uncertain=/\b(no|not|never|none|negative|absent|free of|no longer|denies|denied|without|less|better|decreased|gone|relieved|settled|resolved|improved|eased|discussed|possible|if|risk|may|might|family|mother|father|history|monitor|watch|prevent)\b/i.test(sentence);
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
          const statusReason=r.statusReason?.text||r.statusReason?.coding?.[0]?.display;
          const reason=(statusReason||note.text).replace(/^\d{4}-\d\d-\d\d:\s*/,'');
          rows.push({name,condition,reason,statusReason,label:{stopped:'Stopped',cancelled:'Cancelled',completed:'Completed'}[r.status],tone:'stop'});
        }else if(day(r.authoredOn)===date){
          const changed=med.segs?.some(seg=>seg[5]?.directionsChange && r.id && seg[5].sourceOrderId===r.id);
          const reason=(r.note||[]).find(n=>!n.time||day(n.time)===date)?.text?.split(/(?<=[.!?])\s+/).find(t=>!/^Synthetic scenario:|\b(last dose|replaced|discontinued|stopped)\b/i.test(t));
          rows.push({name,condition,reason,label:changed?'Directions changed':'Prescribed',tone:changed?'change':'start'});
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
          const range=hasRange?(l.lo==null?'under '+l.hi:l.hi==null?'at least '+l.lo:l.lo+'–'+l.hi):'';
          comparisons.push({name:ef?'Pumping strength':nt||bnp?'Heart strain test':l.name,
            range:range && range+(unit==='%'?'':' ')+unit,ref:'Observation/'+resource?.id,
            old:hasRange && unit!=='%'?number(prior):format(prior),value:hasRange && unit!=='%'?number(v):format(v),
            direction:direction(l,prior,v),warning:l.noTrend,ef});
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
  const month=date=>date && new Date(date.slice(0,7)+'-01T12:00:00Z').toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
  const conditionName=name=>/^(chronic )?(systolic |diastolic )?heart failure$/i.test(name)?'heart failure':(name||'condition').toLowerCase();
  function instructions(notes,medications){
    const out=[],seen=new Set();
    const lines=notes.flatMap(n=>(n.text||'').split(/(?<=[.!?])\s+/).map(text=>({text,condition:n.condition})));
    for(const med of medications){
      const drug=med.name.split(' ')[0].toLowerCase();
      const decision=lines.find(x=>x.text.toLowerCase().includes(drug) && /^(?:You and your|[A-Z][a-z]+ and (?:her|his|their)) clinician decided to stop /i.test(x.text));
      if(decision && med.label==='Stopped')med.decision='You and your clinician decided together.';
    }
    for(const {text,condition} of lines){
      const match=/^(?:Plan to )?(continue|monitor|recheck|follow[- ]up|start|stop|increase|decrease|hold)\b/i.exec(text);
      if(!match || /\b(not|never|unless|if)\b/i.test(text) || /^follow[- ]up (visit|for|notes?|documents?)\b/i.test(text))continue;
      const verb=match[1].toLowerCase();
      if(medications.some(m=>text.toLowerCase().includes(m.name.split(' ')[0].toLowerCase()) &&
         (verb==='stop'&&m.tone==='stop'||verb==='start'&&m.tone==='start')))continue;
      const monitor=/^continue monitoring[.;]/i.test(text);
      const quote=monitor?text.split(';')[0].replace(/\.?$/,'.'):text;
      const label=/^Plan to /i.test(text)?'Next step':monitor?'Keep checking your '+conditionName(condition):
        ({continue:'Continue care',monitor:'Keep checking',recheck:'Check again',start:'Start treatment',stop:'Stop treatment',
          increase:'Increase',decrease:'Decrease',hold:'Pause treatment'})[verb]||'Follow up';
      if(seen.has(quote))continue;
      seen.add(quote);
      out.push({label,quote});
    }
    return out;
  }
  function evidenceList(refs,meds,pt,origin,comparisons){
    const rows=[...pt.acute,...pt.otherVisits,...pt.dated.tests,...pt.labs.flatMap(l=>l.vals)];
    const items=[],tests=comparisons.filter(x=>refs.has(x.ref)).map(x=>x.name);
    const orders=meds.flatMap(m=>(m.sourceOrders||[]).map(o=>o.resource))
      .filter(r=>r.intent==='order'&&!r.reportedBoolean&&!r.reportedReference&&!['draft','entered-in-error'].includes(r.status));
    const nameOf=r=>r.medicationCodeableConcept?.text||r.medicationReference?.display||'Medication';
    const add=(text,date)=>items.push(text+(day(date)?' · '+month(date):''));
    for(const ref of refs){
      if(comparisons.some(x=>x.ref===ref))continue;
      const order=orders.find(r=>ref==='MedicationRequest/'+r.id);
      if(order){
        const name=nameOf(order);
        // Only describe a dose increase/decrease explicitly documented in a note,
        // with matching earlier and later orders for the same product.
        const change=order.note?.filter(n=>!/\b(not|never|if|may|consider)\b/i.test(n.text)).map(n=>/\b(?:increased|raised|decreased|lowered) ([\w -]+?) from ([\d.]+) mg to ([\d.]+) mg\b/i.exec(n.text)).find(Boolean);
        const prior=change && Number(change[2])!==Number(change[3]) && orders.find(r=>r.authoredOn<order.authoredOn &&
          nameOf(r).toLowerCase().startsWith(change[1].toLowerCase()+' '+change[2]+' mg '));
        if(prior && name.toLowerCase().startsWith(change[1].toLowerCase()+' '+change[3]+' mg ')){
          add(name.slice(0,change[1].length)+(Number(change[3])>Number(change[2])?' raised':' lowered')+
            ' from '+change[2]+' mg to '+change[3]+' mg',order.authoredOn);
        }else{
          const changed=meds.some(m=>m.segs?.some(s=>s[5]?.directionsChange && s[5].sourceOrderId===order.id));
          add((changed?'Dose changed: ':'Prescribed: ')+name,order.authoredOn);
        }
        continue;
      }
      const row=rows.find(x=>{const r=origin(x)?.resource;return r && ref===r.resourceType+'/'+r.id;});
      if(row){
        const r=origin(row).resource;
        add(row.name||r.code?.text||r.type?.[0]?.text||r.resourceType,row.date||r.effectiveDateTime||r.period?.start);
      }
    }
    if(tests.length)items.push(tests.map((v,i)=>i?v.toLowerCase():v).join(' and ')+' results above.');
    return items;
  }
  function explanations(notes,name,status,medications,evidence,meds,pt,origin,comparisons){
    const why=[];
    const text=notes.flatMap(n=>n.split(/(?<=[.!?])\s+/)).find(s=>
      /\b(improved|worsened|changed|increased|decreased|response|progression|symptoms returned|rose|fell)\b/i.test(s) &&
      /\b(after|because|due to|response to)\b/i.test(s));
    if(text){
      const verb=status?.tone==='improved'||(!status&&/\bimproved\b/i.test(text)&&!/\b(not|never)\b/i.test(text))?'improved':
        status?.tone==='worse'?'got worse':'changed';
      why.push({title:'Why your '+name+' '+verb,quote:text,items:evidenceList(evidence,meds,pt,origin,comparisons)});
    }
    for(const m of medications){
      if(!m.reason || m.tone==='start')continue;
      if(!m.statusReason && !/because|due to|reason|after|for |owing to/i.test(m.reason))continue;
      why.push({title:'Why '+m.name.split(' ')[0].toLowerCase()+' was '+(m.tone==='change'?'changed':m.label.toLowerCase()),
        quote:m.reason,stop:m.tone==='stop',items:[]});
      m.explained=true;
    }
    return why;
  }

  function build({condition,entries,updates,record,meds,date,displayDate,openReport,plainNote=text=>text}){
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
    const clinic=visit && (visit.serviceProvider?.display||visit.location?.find(l=>l.location?.display)?.location.display||record.sourceName);
    const clinician=visit?.participant?.map(p=>p.individual).filter(x=>x?.display && !/Patient|RelatedPerson/.test(x.reference||'')).map(x=>x.display).join(', ');
    const reasons=[...(visit?.reasonCode||[]).map(r=>r.text||r.coding?.[0]?.display),...(visit?.reasonReference||[]).map(r=>r.display)].filter(Boolean);
    const visitType={AMB:'Office visit',IMP:'Hospital stay',EMER:'Emergency visit',VR:'Virtual visit',HH:'Home visit'}[visit?.class?.code];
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

    const rated=selected.some(r=>r.stage?.length)?'stage':selected.some(r=>r.severity)?'severity':null;
    const previous=records.map(s=>s.resource).filter(r=>rated==='stage'?r.stage?.length:rated==='severity'?r.severity:true)
      .map(r=>day(r.recordedDate)).filter(x=>x && x<exact).sort().at(-1);
    const reports=pt.dated.tests.filter(x=>x.kind==='DiagnosticReport' && exact && day(x.date)===exact && belongs(origin(x)?.resource))
      .map(x=>({name:x.name,open:()=>openReport(x.id)}));
    const ratings=updates.filter(x=>x.status);
    const status=ratings.length===1?ratings[0]:null;
    const labs=results({labs:pt.labs,origin,date:exact,previous,belongs,notes:notes.map(x=>x.value).join(' '),evidence});
    const medications=exact?medicationChanges(meds,exact,belongs,pt.conds):[];
    const shortName=conditionName(condition.name);
    const advice=instructions(symptomNotes,medications);
    const why=explanations(notes.map(n=>plainNote(n.value)),shortName,status,medications,evidence,meds,pt,origin,labs.comparisons);
    const changes=updates.filter(x=>!x.terms&&x!==status&&!/^NYHA class (IV|III|II|I)$/i.test(x.value));
    const stage=selected.find(r=>day(r.recordedDate)===exact && r.stage?.length)?.stage[0].summary?.text;
    const level=stage?.match(/^NYHA class (IV|III|II|I)$/i)?.[1]?.toUpperCase() ||
      status?.comparison?.match(/Class (IV|III|II|I)$/)?.[1];
    const symptoms=excerpts(symptomNotes.map(n=>{
      const plain=plainNote(n.text);
      const text=plain===n.text?plain:plain.replace(/^Your A1c fell to [\d.]+%, but (nausea)\b/i,'Nausea');
      return {...n,text};
    }));
    return {date:displayDate,exact,clinic,clinician,visitType,reasons,status,previous,notes,reports,changes,level,
      symptoms,medications,advice,why,...labs};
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
  class Gloss extends preact.Component{
    render({term,word},{open=false}){
      return h(preact.Fragment,null,h('button',{type:'button',class:'ms-term','aria-expanded':open,onClick:()=>this.setState({open:!open})},word),
        open&&el('span','ms-definition',' ('+term.meaning+')'));
    }
  }
  function explain(text,terms){
    const pieces=[];
    while(text){
      const first=terms.map(term=>({term,match:term.terms.exec(text)})).filter(x=>x.match?.[0]).sort((a,b)=>a.match.index-b.match.index)[0];
      if(!first)return [...pieces,text];
      const {term,match}=first;
      pieces.push(text.slice(0,match.index),h(Gloss,{term,word:match[0]}));
      text=text.slice(match.index+match[0].length);
    }
    return pieces;
  }
  function comparison(m){
    const sameMonth=m.previous.slice(0,7)===m.exact.slice(0,7);
    const month=date=>new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{
      month:'short',day:sameMonth?'numeric':undefined,year:'numeric',timeZone:'UTC'});
    const s=m.status;
    return h(preact.Fragment,null,
      el('h3','ms-section','How it changed since '+month(m.previous)),
      s&&box('ms-status',el('b','ms-pill '+s.tone,({improved:'▲ ',worse:'▼ '})[s.tone]||'',s.status),
        s.label==='Disease activity'?s.value:el('span','','Heart failure class ',el('strong','',s.comparison.replace(/Class /g,'')))),
      m.changes.map(x=>box('ms-change',el('strong','',x.label+' '),x.value)),
      m.comparisons.length>0&&h('table',{},h('thead',{},h('tr',{},h('th',{},'Test'),h('th',{},month(m.previous)),h('th',{},month(m.exact)))),
        h('tbody',{},m.comparisons.map(x=>{
          const tone=x.direction==='Closer to range'?'good':x.direction==='Farther from range'?'bad':'';
          return h('tr',{},h('th',{scope:'row'},x.name,x.range&&el('small','','Normal: '+x.range)),el('td','ms-old',x.old),
            h('td',{},el('strong',tone,x.value,tone&&h('span',{role:'img','aria-label':x.direction},tone==='good'?' ✓':' ▲'))));
        }))),
      m.comparisons.some(x=>x.warning)&&el('small','','Some test details are missing, so these results may not be directly comparable.'));
  }
  function checkIn(m,name){
    const terms=[...new Map(m.notes.flatMap(x=>x.terms).map(t=>[t.name,t])).values()];
    const heading=text=>el('h4','',text);
    const field=(label,values)=>h(preact.Fragment,null,el('b','',label),box('',values.length?values.map(x=>box('',x)):el('i','','Not listed in this record')));
    const item=(icon,tone,body,source)=>box('ms-item',h('span',{class:'ms-icon '+tone,'aria-hidden':true},icon),
      box('',body,source&&el('small','',source)));
    const level={I:'normal activity',II:'everyday activity',III:'lighter activity',IV:'even at rest'}[m.level];
    const compare=m.previous&&!!(m.status||m.changes.length||m.comparisons.length);
    return h('article',{class:'ms-panel',key:name+m.date},
      el('h2','',name),
      box('ms-visit',box('ms-date',m.date,m.visitType&&el('b','ms-pill',m.visitType)),
        box('ms-fields',field('Reason',m.reasons),field('Clinic',[m.clinic].filter(Boolean)),field('Doctor',[m.clinician].filter(Boolean)))),
      !compare&&m.changes.map(x=>box('ms-change',el('strong','',x.label+' '),x.value)),
      el('h3','ms-section','Symptoms at this visit'),
      level&&item('♥','',el('span','',m.level==='I'?'No symptoms with ':m.level==='IV'?'Symptoms show up ':'Symptoms show up with ',
        el('strong','',level),'.'),'Heart failure class '+m.level),
      m.symptoms.map(x=>item(x.alert?'!':'•',x.alert?'stop':'',
        x.sentence.split(window.HTTMilestones.symptoms).map((s,i)=>i%2?el('strong','',s):s),'From your care team’s note · '+x.condition)),
      !level&&!m.symptoms.length&&box('ms-muted','No symptoms were written in this record.'),
      el('h3','ms-section','What your care team advised'),
      m.medications.map(x=>{
        const action={Stopped:'Stop ',Prescribed:'Start ','Directions changed':'Change directions for '}[x.label];
        const title=action?action+x.name.replace(/^[A-Z](?=[a-z])/,c=>c.toLowerCase()):x.name;
        return item(x.tone==='stop'?'×':'◉',x.tone==='stop'?'stop':'',el('strong','',title,' ',el('b','ms-pill '+x.tone,x.label)),
          x.decision||(!x.explained&&x.reason));
      }),
      m.advice.map(x=>item('◉','',el('strong','',x.label),'Care team note: “'+x.quote+'”')),
      !m.advice.length&&!m.medications.length&&box('ms-muted','No advice was written in this record.'),
      compare&&comparison(m),
      m.why.length>0&&el('h3','ms-section','What led to these changes'),
      m.why.map(x=>box('ms-why'+(x.stop?' stop':''),el('strong','',x.title),box('','“',explain(x.quote,terms),'”'),
        x.items.length>0&&el('ul','',x.items.map(t=>el('li','',t))))),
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
  window.HTTMilestonePanel=({model})=>h(preact.Fragment,null,model.items.map(m=>checkIn(m,model.name)));
}
