// The selected source's patient-filtered records are the only inputs to a check-in.
(function(root){
  const day=x=>/^\d{4}-\d\d-\d\d/.exec(x||'')?.[0];
  const encounterId=x=>/(?:^|\/)Encounter\/([^/]+)(?:\/_history\/[^/]+)?$/.exec(x?.reference||'')?.[1];
  const symptomWords='nausea|vomiting|swelling|swollen|short of breath|breathless|trouble breathing|dizzy|dizziness|shaky|tired|fatigue|thirsty|chest pain|cough|pain|rash';
  const symptoms=new RegExp('\\b('+symptomWords+')\\b','i');
  const extraSymptoms='gained (?:\\d+(?:\\.\\d+)?|[a-z-]+) pounds?|ankles swelled|sleep sitting up|fluid buildup|fever|diarrhea';
  const visitSymptoms=new RegExp('\\b('+symptomWords+'|'+extraSymptoms+')\\b','i');
  function excerpts(notes,pattern=symptoms){
    const seen=new Set(),out=[];
    for(const {text,condition} of notes){
      for(const line of (text||'').split(/(?<=[.!?])\s+/)){
        const sentence=line.trim();
        if(!pattern.test(sentence)||seen.has(sentence))continue;
        seen.add(sentence);
        const uncertain=/\b(no|not|never|none|negative|absent|free of|no longer|didn.t|doesn.t|wasn.t|hasn.t|isn.t|deny|denies|denied|without|less|better|decreased|gone|relieved|settled|resolved|improved|eased|discussed|possible|if|risk|may|might|family|mother|father|history|monitor|watch|prevent)\b/i.test(sentence);
        out.push({sentence,condition,alert:!uncertain && /\b(reports?|reported|had|felt|made|trouble|left|were|was|because|with|swelled|worsening)\b/i.test(sentence)});
      }
    }
    return out;
  }
  // Adapt only patient-facing text. Keep references to relatives and other people intact.
  function patientText(text,first){
    if(!text)return text;
    const name=first && /^[\p{L}’'-]{2,}$/u.test(first)?new RegExp('\\b'+first+"(['’]s)?\\b",'g'):null;
    return text.split(/(?<=[.!?])(?=\s)/).map(line=>{
      if(/^(?:the |a )?(?:doctor|clinician|nurse|provider|specialist|dr\.)\b.*\b(?:she|he|his|her)\b/i.test(line.trim()))return line;
      if(/\b(mother|father|parent|partner|husband|wife|sister|brother|daughter|son|family|caregiver|friend|grandmother|grandfather)\b/i.test(line))return line;
      const pronoun=(word,possessive,i)=>!line.slice(0,i).trim()?(possessive?'Your':'You'):(possessive?'your':'you');
      if(name)line=line.replace(name,(word,possessive,i)=>{
        // A name can also be a date or a verb in a clinical note.
        if(!possessive && /^(May|Will|Rose|Bill|Mark|Hope|Summer|Fall)$/i.test(word) &&
          !/^ (?:was|has|is|had|felt|reported|went|took)\b/.test(line.slice(i+word.length)))return word;
        return pronoun(word,possessive,i);
      });
      return line.replace(/\b(she|he|her|his|him)\b/gi,(word,_,i)=>{
        if(/\b(doctor|nurse|clinician|specialist|team|provider|pharmacist)\b/i.test(line.slice(0,i)) && /^(she|he)$/i.test(word))return word;
        const object=/^her$/i.test(word)&&(/(?:told|gave|asked|saw|helped|advised)\s+$/i.test(line.slice(0,i))||/^[.,;!?]|^$/.test(line.slice(i+word.length)));
        return pronoun(word,/^(her|his)$/i.test(word)&&!object,i);
      }).replace(/\b(you) (was|has|is|feels|reports|takes|needs|denies|does)\b/gi,(_,who,verb)=>
        who+' '+({was:'were',has:'have',is:'are',feels:'feel',reports:'report',takes:'take',needs:'need',denies:'deny',does:'do'})[verb.toLowerCase()]);
    }).join('');
  }
  const admissions={emd:'Through the emergency room',gp:'Sent by your doctor',mp:'Sent by your doctor',outp:'From a clinic visit',
    'hosp-trans':'Transferred from another hospital',nursing:'From a nursing home',rehab:'From a rehab center',
    psych:'From a mental health facility',born:'Born in this hospital',other:'Other'};
  const dispositions={home:'Went home',alt_home:'Went to another home',other_hcf:'Transferred to another care facility',
    hosp:'Went to hospice care',long:'Went to long-term care',aad:'Left against medical advice',exp:'Died during the visit',
    psy:'Went to a mental health facility',rehab:'Went to a rehab center',snf:'Went to a skilled nursing facility',oth:'Other'};
  function describe(concept,labels){
    const code=concept?.coding?.find(c=>Object.hasOwn(labels,c.code))?.code;
    return (code&&labels[code])||concept?.text||concept?.coding?.[0]?.display;
  }
  const daysBetween=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
  function admission(visit,stays){
    const linked=stays.filter(s=>visit.id && encounterId(s.partOf)===visit.id);
    if(linked.length)return linked.length===1?linked[0]:null;
    const date=day(visit.period?.start);
    const candidates=stays.filter(s=>!s.partOf && s.hospitalization?.admitSource?.coding?.some(c=>c.code==='emd') &&
      [0,1].includes(daysBetween(date,day(s.period?.start))));
    return candidates.length===1?candidates[0]:null;
  }
  function directions(text){
    const out=[];
    for(const sentence of text.split(/(?<=[.!?])\s+|\n+/)){
      // Keep complete instructions, including qualifications. Never strip a negative or a condition.
      const line=sentence.trim().replace(/^[•*-]\s*/,'');
      if(/^(?:(?:please|you should|you were told to) )?(?:start|stop|take|limit|avoid)\b/i.test(line) ||
         /^new (?:[\w-]+ ){0,5}directions:/i.test(line))out.push(line);
      else{
        const match=/^You went home with (new (?:[\w-]+ ){0,5}directions: .+)$/i.exec(line);
        if(match)out.push('N'+match[1].slice(1));
      }
    }
    return out;
  }
  function visitDetails({event,patient,record,plainNote=text=>text,patientDate,fallbackDate}){
    const origin=row=>record?.shareSource.origin(row)?.resource;
    const raw=origin(event)||{},hospital=event.type==='hosp';
    const office=event.kind==='Encounter';
    const start=day(office?event.date:event.visitStart),end=office?start:day(event.visitEnd);
    const nights=daysBetween(start,end);
    const format=(date,opts)=>new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',...opts});
    let dates=start?format(start,{year:'numeric'}):fallbackDate;
    if(nights>0){
      dates=(start.slice(0,7)===end.slice(0,7)?format(start)+'–'+Number(end.slice(8))+', '+end.slice(0,4):
        format(start,{year:start.slice(0,4)===end.slice(0,4)?undefined:'numeric'})+' – '+format(end,{year:'numeric'}));
    }
    if(patientDate&&start)dates=patientDate(start,end);
    const reasons=[...(raw.reasonCode||[]).map(r=>r.text||r.coding?.[0]?.display),...(raw.reasonReference||[]).map(r=>r.display)].filter(Boolean);
    if(!record&&event.name)reasons.push(event.name);
    const stays=hospital?[]:patient.acute.filter(e=>e.type==='hosp'&&origin(e));
    const next=hospital?null:admission(raw,stays.map(origin));
    const diagnoses=[],notes=[...(event.careNotes||[])];
    const refs=(raw.diagnosis||[]).map(d=>d.condition?.reference?.split('Condition/')[1]?.split('/')[0]).filter(Boolean);
    for(const c of patient.conds){
      const sources=(c.sourceRecords||[]).map(s=>s.resource);
      const linked=sources.filter(r=>raw.id && encounterId(r.encounter)===raw.id);
      const direct=sources.filter(r=>refs.includes(r.id));
      if(direct.length||linked.length||event.rel?.[c.key]?.[0]==='doc'){
        const data=direct.length?direct:linked.length?linked:sources;
        const code=data.flatMap(r=>r.code?.coding||[]).find(x=>/\/icd-10(?:-cm)?$/i.test(x.system))?.code;
        diagnoses.push({name:c.name,code,rank:direct.length?refs.indexOf(direct[0].id):Infinity});
      }
      for(const r of sources){
        if(!raw.id || !(r.encounter?linked.includes(r):r.evidence?.some(e=>e.detail?.some(d=>encounterId(d)===raw.id))))continue;
        for(const note of r.note||[])if(note.text)notes.push([note.time||r.recordedDate,note.text]);
      }
    }
    const symptoms=[],instructions=new Set(),seen=new Set();
    for(const [when,text] of notes){
      const date=day(when);
      if(!start||!date||date<start||date>(end||start))continue;
      const plain=plainNote(text);
      for(const item of excerpts([{text:plain}],visitSymptoms)){
        if(seen.has(item.sentence))continue;
        seen.add(item.sentence);
        symptoms.push({...item,date:patientDate?patientDate(date):format(date)});
      }
      if(date===end)for(const line of directions(plain))instructions.add(line);
    }
    return {office,type:event.type,title:office?(event.result==='AMB'?'Office visit':'Visit'):{hosp:'Hospital stay',er:'Emergency visit',uc:'Urgent care visit'}[event.type],
      dates,nights:hospital&&nights>0?nights:null,reasons,
      route:hospital?describe(raw.hospitalization?.admitSource,admissions):describe(raw.hospitalization?.dischargeDisposition,dispositions),
      next:next&&stays.find(e=>origin(e).id===next.id)?.id,
      place:raw.serviceProvider?.display||raw.location?.find(x=>x.location?.display)?.location.display||record?.sourceName||event.place,
      doctors:(raw.participant||[]).map(x=>x.individual).filter(x=>x?.display&&!/Patient|RelatedPerson/.test(x.reference||'')).map(x=>x.display),
      diagnoses:diagnoses.sort((a,b)=>a.rank-b.rank),symptoms,instructions:[...instructions],discharge:end&&(patientDate?patientDate(end):format(end))};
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
  const number=n=>String(n).replace(/^-?\d+/,digits=>digits.replace(/\B(?=(\d{3})+(?!\d))/g,','));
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
    for(const row of advice)row.quote=plainNote(row.quote);
    for(const med of medications)if(med.reason)med.reason=plainNote(med.reason);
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
    return {date:displayDate,exact,clinic,clinician,visitType,reasons,status,previous,notes:notes.map(n=>({...n,value:plainNote(n.value)})),reports,changes,level,
      symptoms,medications,advice,why,...labs};
  }
  root.HTTMilestones={patientText,visitSymptoms,visitDetails,admission,directions,build,activity,excerpts,direction,medicationChanges,results,symptoms};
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
  function visitPanel({visit:v,color,open}){
    const field=(label,...values)=>h(preact.Fragment,null,el('b','',label),box('',values.some(Boolean)?
      values.map(x=>box('',x)):el('i','','Not listed in this record')));
    const section=title=>el('h3','ms-section',title);
    const missing=text=>box('ms-muted',text);
    if(v.type==='hosp'){
      const [reason,...others]=v.reasons;
      const plain=reason?.replace(/^acute decompensated heart failure$/i,'Your heart failure got worse suddenly');
      const missingFields=[!reason&&'why you were there',!v.place&&'hospital name',!v.route&&'where you were admitted from',!v.doctors.length&&'your doctor’s name'].filter(Boolean);
      const sources=[...new Set(v.symptoms.map(x=>x.date))];
      return h('article',{class:'ms-panel acute-panel stay-panel'},
        h('h2',{tabIndex:-1},h('span',{class:'visit-icon','data-vkind':'hosp','aria-hidden':true}),v.title),
        box('ms-date',v.dates,v.nights?' · '+v.nights+(v.nights===1?' night':' nights'):''),
        plain&&box('stay-reason',el('b','','Why you were there'),el('strong','',plain),
          plain!==reason&&el('small','','Your record says: '+reason),
          others.length>0&&box('','Also listed: '+others.join(', '))),
        v.place&&box('stay-fact',el('small','','Hospital'),v.place),
        v.route&&box('stay-fact',el('small','','Admitted from'),v.route),
        v.doctors.length>0&&box('stay-fact',el('small','','Doctor'),v.doctors.join(', ')),
        missingFields.length>0&&missing('Not in your record: '+new Intl.ListFormat('en').format(missingFields)+'.'),
        section('What you were feeling'),
        v.symptoms.length?box('',el('ul','',v.symptoms.map(x=>el('li','',x.sentence.split(window.HTTMilestones.visitSymptoms).map((word,i)=>i%2?el('strong','',word):word)))),
          el('small','','From your care team’s note · '+sources.join(', '))):missing('No symptoms were written in this record.'),
        section('Diagnoses'),
        v.diagnoses.length?v.diagnoses.map(x=>box('ms-row',x.name,x.code&&el('code','ms-pill',x.code))):missing('No diagnoses listed for this visit.'),
        section('Directions when you went home'),
        v.instructions.length?box('acute-directions',v.instructions.map(line=>el('strong','',line)),
          el('small','','From your care team’s discharge note · '+v.discharge)):missing('Directions not available in this record'));
    }
    return h('article',{class:'ms-panel acute-panel',key:v.type+v.dates},
      h('h2',{style:{color}},h('span',{'aria-hidden':true,style:{background:color}},'+'),v.title),
      box('ms-visit',box('ms-date',v.dates,v.nights&&el('b','ms-pill',v.nights+(v.nights===1?' night':' nights'))),
        box('ms-fields',field('Reason',...v.reasons),
          !v.office&&field(v.type==='hosp'?'Admitted from':'What happened next',v.next?link('Admitted to the hospital',()=>open(v.next)):v.route),
          field(v.office||v.type==='uc'?'Clinic':'Hospital',v.place),field('Doctor',...v.doctors))),
      section('Symptoms'),
      v.symptoms.length?v.symptoms.map(x=>box('ms-item',
        h('span',{class:'ms-icon'+(x.alert?' stop':''),'aria-hidden':true},x.alert?'!':'•'),
        box('',x.sentence.split(window.HTTMilestones.visitSymptoms).map((word,i)=>i%2?el('strong','',word):word),
          el('small','','From your care team’s note · '+x.date)))):missing('No symptoms were written in this record.'),
      section('Diagnoses'),
      v.diagnoses.length?v.diagnoses.map(x=>box('ms-row',el('strong','',x.name),x.code&&el('code','ms-pill',x.code))):
        missing('No diagnoses listed for this visit.'),
      section(v.office?'Directions from this visit':'Directions when you went home'),
      v.instructions.length?box('acute-directions',v.instructions.map(line=>el('strong','',line)),
        el('small','',(v.office?'From your care team’s note · ':'From your care team’s discharge note · ')+v.discharge)):missing('Directions not available in this record'));
  }
  class LabHistory extends preact.Component{
    render({lab},{expanded=false}){
      const {title,plain,unit,place,rows,education,conditions,details,guidance,caution}=lab;
      const current=rows.find(r=>r.selected);
      const varying=rows.some(r=>r.range!==current.range);
      const {study,labels}=lab;
      const type=study?.procedure?'procedure':study?'report':'result';
      const numeric=!study||!!study.metric;
      const flag=(row,top=false)=>labels[row.flag]&&el('b',(top?'ms-pill ':'result-flag ')+row.flag,labels[row.flag]);
      const heading=text=>el('h3','ms-section',text);
      const visible=expanded||!numeric?rows:rows.slice(-10);
      const source=education?.source;
      return el('article','ms-panel lab-panel',
        el('h2','',title),plain&&box('lab-plain',plain),
        box('ms-visit',box('result-label','Your '+type+' · '+current.date),study?.status&&el('small','','Status: '+study.status),details&&el('small','',details),
          study?.metric&&box('report-metric',study.metric),
          numeric&&box('result-value',el('strong','',[current.value,unit].filter(Boolean).join(' ')),flag(current,true)),
          study?.report&&box('report-text',box('result-label','What the report says'),study.report),
          study?.reason&&box('report-text',box('result-label','Reason'),study.reason),
          box('ms-fields',el('b','','Done at'),place||el('i','','Not listed in this record'))),
        education&&heading(study?(study.procedure?'What this procedure is':'What this test is'):'What this test measures'),
        education&&box('',education.text),
        source&&h('a',{href:source,target:'_blank',rel:'noopener noreferrer',referrerPolicy:'no-referrer'},
          'Learn more on '+(source.includes('heart.org/')?'American Heart Association':'MedlinePlus')+' ↗'),
        education&&guidance&&el('p','',guidance),
        conditions.length>0&&heading('May be used to check your condition'+(conditions.length>1?'s':'')),
        conditions.map(name=>el('b','ms-pill lab-condition',name)),
        (numeric||rows.length>1)&&h(preact.Fragment,null,
          heading(numeric?'Your results over time':'Other times you had this '+(study.procedure?'procedure':'test')),
          numeric&&!varying&&el('b','ms-pill '+(current.range?'normal':'no-range'),current.range||'No range listed'),
          numeric&&rows.length>10&&h('button',{class:'linkbtn',type:'button','aria-expanded':expanded,onClick:()=>this.setState({expanded:!expanded})},
            expanded?'Show 10 most recent results':'Show earlier results'),
          h('table',{'aria-label':title+' history'},
            h('thead',{},h('tr',{},h('th',{scope:'col'},'Date'),numeric&&h('th',{scope:'col'},study?.metric||(unit?'Result ('+unit+')':'Result')))),
            h('tbody',{},visible.map(row=>h('tr',{'aria-current':row.selected?'true':undefined},
              h('th',{scope:'row'},row.open&&!row.selected?h('button',{class:'linkbtn',type:'button',onClick:row.open},row.date):row.date,
                row.selected&&el('span','',' · this '+type)),
              numeric&&h('td',{},el('strong','',row.value||'—'),' ',flag(row),varying&&el('small','',row.range||'No range listed')))))),
          study&&el('small','lab-caution','Tap a date to open that '+type+'.')),
        caution&&el('small','lab-caution',caution));
    }
  }
  window.HTTMilestonePanel=({model})=>model.lab?h(LabHistory,{key:model.key,lab:model.lab}):model.visit?visitPanel(model):h(preact.Fragment,null,model.items.map(m=>checkIn(m,model.name)));
}
