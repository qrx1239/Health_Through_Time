/* Synthetic-only SMART Health Link document. No access token or raw patient identifiers leave the app. */
(function(root){
'use strict';

const fillNote={title:'Why fill dates may be missing',reasons:[
 "The clinic doesn't share pharmacy fill records",
 'Filled at another pharmacy or by mail order',
 'Paid in cash or with a discount card',
 'Samples, or doses given in the clinic'
]};
const medicationNote='Medication information is based on available health records and patient-reported updates. An active prescription does not necessarily indicate current use. Please review any discrepancies with your healthcare provider.';
const API='https://api.vaxx.link/api/shl';
const base64url=value=>{const bytes=typeof value==='string'?new TextEncoder().encode(value):value;let binary='';for(const b of bytes)binary+=String.fromCharCode(b);return btoa(binary).replace(/=+$/g,'').replace(/\+/g,'-').replace(/\//g,'_');};
const escapeXml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const entry=resource=>({fullUrl:'urn:uuid:'+crypto.randomUUID(),resource});
const codes={meds:'10160-0',conds:'11450-4',allergies:'48765-2',tests:'30954-2',procs:'47519-4',vax:'11369-6',visits:'46240-8'};
// Viewer section navigation reads the first coding, including for custom sections.
function sectionCode(kind,title){
 return {coding:[codes[kind]?{system:'http://loinc.org',code:codes[kind]}:
   {system:'https://qrx1239.github.io/Health_Through_Time/sections',code:kind,display:title}]};
}
function displayTime(value){
 const date=new Date(value);
 return date.toLocaleDateString('en-US',{month:'2-digit',day:'2-digit',year:'numeric'})+' at '+
   date.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZoneName:'short'});
}
function summaryTime(value){
 const date=new Date(value);
 if(!Number.isFinite(date.getTime()))return '';
 return date.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})+' at '+
   date.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'UTC'})+' UTC';
}
function freshness(generatedAt,retrievedAt,sections=[],exp){
 const time=summaryTime(generatedAt||Date.now());
 const generated=(generatedAt?'Shared by the patient on ':'Preview · ')+time;
 const expiry=generatedAt && exp?' · Link expires '+summaryTime(exp*1000):'';
 const bullets=[
   "A snapshot of what the patient chose to share. It won't update, and some information may be missing.",
   "Shown as each clinic sent it, not independently checked. Missing doesn't mean it didn't happen."
 ];
 const clinic=s=>s.clinic||s.sourceStamp?.split(' · ')[0];
 const clinics=new Set(sections.map(clinic).filter(Boolean));
 if(clinics.size>1 && sections.some(s=>s.matchedSources))
   bullets.push('Records from '+clinics.size+' clinics, matched by name, birth date and sample ID.');
 if(expiry)bullets.push('The patient can stop sharing early. Saved copies may remain.');
 const dates=new Map();
 if(retrievedAt==='by-source'){
   for(const s of sections)if(s.retrievedAt)dates.set(clinic(s),summaryTime(s.retrievedAt));
 }else if(retrievedAt)dates.set('',summaryTime(retrievedAt));
 const differentTimes=new Set(dates.values()).size>1;
 for(const [name,date] of dates){
   if(!date||date===time)continue;
   bullets.push((differentTimes && name?name+': ':'')+'Records retrieved '+date+'.');
   if(!differentTimes)break;
 }
 for(const s of sections)if(s.refreshWarning){
   const warning=(clinic(s)||'Clinic')+': '+s.refreshWarning;
   if(!bullets.includes(warning))bullets.push(warning);
 }
 return {generated,expiry,bullets};
}
function freshnessSection(generatedAt,retrievedAt,sections,exp){
 const {generated,expiry,bullets}=freshness(generatedAt,retrievedAt,sections,exp);
 const div='<div xmlns="http://www.w3.org/1999/xhtml"><p><b>'+escapeXml(generated)+'</b>'+escapeXml(expiry)+
   '</p><ul>'+bullets.map(item=>'<li>'+escapeXml(item)+'</li>').join('')+'</ul></div>';
 return {title:'About this summary',text:{status:'generated',div}};
}
const actionColors={
 taking:'background:#fde2dc;color:#a3261b', dose:'background:#ede4fb;color:#5b21b6',
 duplicate:'background:#fdf0c4;color:#7a4b00', ask:'background:#eceff3;color:#374151'
};
function clinicianTag(row){
 const tag=(type,text)=>'<span style="display:inline-block;padding:2px 6px;border-radius:4px;font-weight:600;'+
   actionColors[type]+'">'+escapeXml(text)+'</span>';
 const status=row.answer?.status;
 if(row.statusConflict||status==='not-taken')return tag('taking','Confirm if patient should have stopped');
 if(status==='unknown')return tag('taking','Confirm if patient should be taking this');
 if(row.fills?.some(f=>f.gap))return tag('taking','Confirm if patient is still taking');
 if(row.differentDose||row.competingDirections)return tag('dose','Confirm the correct dose');
 if(row.multipleStrengths)return tag('dose','Confirm the total dose');
 if(row.duplicateMedicine)return tag('duplicate','Confirm which '+row.duplicateMedicine+' order is current');
 if(row.brandWarning||/Possible duplicate|Multiple orders/.test(row.reviewReason))return tag('duplicate','Confirm which order is current');
 if(row.clinicianReview)return tag('taking','Confirm if patient should be taking this');
 return status||row.fills?.some(f=>f.recentClinicDose)?'':tag('ask','Ask patient if taking');
}
function reviewHtml(row){
 return row.clinicianReview?'<b>Clinician:</b> '+clinicianTag(row):escapeXml(row.reviewReason).replace(/\n/g,'<br/>');
}
function takingHtml(row){
 switch(row.answer?.status){
   case 'active':return '<b style="color:#1b7a3a">Yes</b>'+(row.differentDose?
     '<br/><span style="background:#dbeafe;color:#1d4ed8;font-weight:600">'+escapeXml(row.answer.dose)+'</span>':'');
   case 'not-taken':return 'No';
   case 'unknown':return 'Unsure';
   default:return '<span style="color:#555">Not answered</span>';
 }
}
function orderHtml(row){
 if(row.patientEntered)return '—';
 return escapeXml(row.orderStatus||'—')+(row.fills||[]).map(f=>
   '<br/><span style="font-size:smaller;color:'+(f.gap?'#a3261b':'#555')+'">'+escapeXml(f.short)+'</span>').join('');
}
function medicationTable(sections){
 const notes=sections.map(sectionNote).join('');
 const rows=sections.flatMap(s=>s.rows.map(row=>({row,clinic:s.clinic})));
 if(!rows.length)return notes;
 const compare=new Intl.Collator('en',{sensitivity:'base',numeric:true}).compare;
 rows.sort(({row:a},{row:b})=>compare(a.sortName||a.name,b.sortName||b.name)||compare(a.name,b.name));
 const headers=['Medication','Directions (original prescription)','Origin','Order status','Patient taking?','Clinician to confirm'];
 const body=rows.map(({row,clinic})=>{
   const cells=['<b>'+escapeXml(row.name)+'</b>',escapeXml(row.directions||'—').replace(/\n/g,'<br/>'),
     row.patientEntered?'<b>Patient entered</b>':escapeXml(clinic||'—'),
     orderHtml(row),takingHtml(row),clinicianTag(row)];
   return '<tr><td>'+cells.join('</td><td>')+'</td></tr>';
 });
 const footer=rows.some(({row})=>row.fills?.some(f=>!f.clinicDose))?
   '<div style="font-size:smaller;color:#555"><b>'+fillNote.title+'</b><ul>'+
   fillNote.reasons.map(reason=>'<li>'+escapeXml(reason)+'</li>').join('')+'</ul></div>':'';
 return '<p>'+retrievalStamp(sections)+'. Listed in alphabetical order.</p>'+notes+'<p>'+escapeXml(medicationNote)+'</p>'+
   '<table><thead><tr>'+headers.map(h=>'<th style="text-align:left">'+h+'</th>').join('')+
   '</tr></thead><tbody>'+body.join('')+'</tbody></table>'+footer;
}
function clinicDoseTable(sections){
 const rows=sections.flatMap(s=>s.rows.map(row=>({row,clinic:s.clinic})));
 const compare=new Intl.Collator('en',{sensitivity:'base',numeric:true}).compare;
 rows.sort((a,b)=>compare(a.row.name,b.row.name));
 const headers=['Medication','Last dose given','Dose given','First dose given','Origin'];
 const body=rows.map(({row,clinic})=>{
   const cells=['<b>'+escapeXml(row.name)+'</b>','<b>'+escapeXml(row.lastDose)+'</b>',
     escapeXml(row.doseGiven),escapeXml(row.firstDose),escapeXml(clinic||'—')];
   return '<tr><td>'+cells.join('</td><td>')+'</td></tr>';
 });
 const footer=rows.some(({row})=>row.hasEarlier)?
   `<p style="font-size:smaller;color:#555">Earlier doses are not shown in this table but are included in this summary's data.</p>`:'';
 return '<p>'+retrievalStamp(sections)+'. Listed in alphabetical order. Each row shows the most recent dose of each medicine.</p>'+
   '<table><thead><tr>'+headers.map(h=>'<th style="text-align:left">'+h+'</th>').join('')+
   '</tr></thead><tbody>'+body.join('')+'</tbody></table>'+footer;
}
function useSection(rows,sourceStamp){
 const title='Reported medication use';
 const lines=rows.map(r=>'<li><b>'+escapeXml(r.heading || r.name)+'</b> — '+[reviewHtml(r),escapeXml(r.sub||''),escapeXml(r.extra||'')].filter(Boolean).join(' — ')+'</li>');
 const source=sourceLine(sourceStamp);
 return {title,code:{text:title},text:{status:'generated',div:'<div xmlns="http://www.w3.org/1999/xhtml">'+source+
   '<p>These reports describe medication use at the time. They may differ from current use.</p><ul>'+lines.join('')+'</ul></div>'}};
}
const required={meds:'Medication Summary',allergies:'Allergies and Intolerances',conds:'Problems'};
const emptyText={
 unavailable:'Not available. These records could not be retrieved.',
 withheld:'Not included in this summary.',
 nilknown:'None recorded.'
};
const allowedTypes=new Set(['MedicationRequest','MedicationStatement','MedicationDispense','MedicationAdministration',
 'Medication','Condition','AllergyIntolerance','Observation','Immunization','Procedure','DiagnosticReport','Encounter']);
const referenceTo=item=>({reference:item.fullUrl});
const resourceKey=r=>r.resourceType+'/'+r.id;
// Absolute references must have the same FHIR base, not just the same trailing ID.
function relative(ref,source){
 const path=ref.replace(/\/_history\/[^/]+$/,'');
 const base=source.base || source.uri;
 const local=base && path.startsWith(base+'/') ? path.slice(base.length+1) : path;
 return /^[A-Za-z]+\/[A-Za-z0-9.-]+$/.test(local)?local:null;
}
const narrative=html=>({status:'additional',div:'<div xmlns="http://www.w3.org/1999/xhtml">'+html+'</div>'});

function selectedRecords(section,row){
 const records=row.sources?.()||[];
 if(section.kind!=='conds' || records.length<2)return records;
 // A diagnosis row groups milestone updates. Prefer dated records and keep
 // source order for ties, without sorting or changing the timeline history.
 const recorded=({resource})=>{
   const time=Date.parse(resource.recordedDate);
   return Number.isFinite(time)?time:-Infinity;
 };
 return [records.reduce((latest,next)=>recorded(next)>recorded(latest)?next:latest)];
}

// Two passes: allocate only selected entries, then resolve references in the
// originating server's namespace. Never traverse into unselected chart data.
function selectedEntries(sections,patient){
 const scopes=new Map(), entries=[], refs=new Map(), reports=[], identifiers=new Set();
 const addRef=(section,item)=>{
   if(!refs.has(section))refs.set(section,new Set());
   refs.get(section).add(item);
 };
 for(const section of sections){
   if(section.kind==='visitPrep')continue;
   const source=section.source?.() || {};
   for(const value of source.identifiers||[])identifiers.add(value);
   if(!scopes.has(source))scopes.set(source,new Map());
   const index=scopes.get(source);
   const origin=source.uri||'urn:htt:smart-sandbox';
   function include(resource,component,owner){
     if(!resource || !allowedTypes.has(resource.resourceType))return;
     const key=owner || (resource.id?resourceKey(resource):resource);
     let item=index.get(key);
     if(!item){
       item={...entry({}),original:resource,parts:new Set(),origin};
       index.set(key,item);
       const ref=resource.medicationReference?.reference;
       if(ref){
         const contained=ref.startsWith('#');
         const med=contained ? resource.contained?.find(r=>r.resourceType==='Medication'&&'#'+r.id===ref)
           : source.medications?.find(r=>resourceKey(r)===relative(ref,source));
         if(med)item.med=include(med,null,contained?med:null);
       }
     }
     if(component)item.parts.add(component);
     return item;
   }
   for(const row of section.rows){
     const orders=[];
     for(const {resource,component} of selectedRecords(section,row)){
       const item=include(resource,component);
       if(!item)continue;
       addRef(section,item);
       if(resource.resourceType==='MedicationRequest')orders.push(item);
     }
     if(section.kind==='meds' && row.answer){
       const statement=entry({resourceType:'MedicationStatement',meta:{source:'urn:htt:patient-report'},
         status:row.answer.status,subject:referenceTo(patient),informationSource:referenceTo(patient),
         medicationCodeableConcept:{text:row.name},
         ...(row.answer.note?{note:[{text:row.answer.note}]}:{}),
         ...(row.answer.dose?{dosage:[{text:row.answer.dose}]}:{}),
         ...(orders.length?{derivedFrom:orders.map(referenceTo)}:{})});
       entries.push(statement);
       addRef(section,statement);
       reports.push({statement,row});
     }
   }
 }
 for(const [source,index] of scopes)for(const item of index.values()){
   const {original,parts,origin}=item;
   // Exclude source identifiers, generated XHTML, attachments, extensions
   // and transport metadata. Dosage.text and CodeableConcept.text are clinical.
   function copy(value,key){
     if(Array.isArray(value)){
       const values=value.map(v=>copy(v,key)).filter(v=>v!==undefined);
       return values.length?values:undefined;
     }
     if(!value || typeof value!=='object')return value;
     if(typeof value.reference==='string'){
       const ref=relative(value.reference,source);
       if(ref && ref==='Patient/'+source.patientId)return referenceTo(patient);
       const target=key==='medicationReference'?item.med:index.get(ref);
       return target?referenceTo(target):undefined;
     }
     // An identifier-only or display-only Reference has no selected target.
     if(key!=='coding' && !value.resourceType && (value.identifier || value.display) &&
        Object.keys(value).every(k=>['identifier','type','display','extension','id'].includes(k)))return;
     if(value.resourceType && value!==original)return;
     const out={};
     for(const [k,v] of Object.entries(value)){
       if(['id','identifier','contained','meta','extension','modifierExtension','implicitRules','presentedForm',
           'photo','note','valueAttachment','access_token','accessToken','token','authorization'].includes(k) ||
           /Identifier$/.test(k) || k.startsWith('_') || (value===original&&k==='text'))continue;
       if(value===original && (k==='subject'||k==='patient')){out[k]=referenceTo(patient);continue;}
       if(value===original && parts.size){
         if(k==='component'){
           // Preserve the required missing half of a blood pressure panel, never an unselected value.
           const bp=original.code?.coding?.some(c=>c.system==='http://loinc.org' && c.code==='85354-9');
           const chosen=copy(v.filter(c=>parts.has(c) || (bp && c.dataAbsentReason &&
             c.code?.coding?.some(x=>x.system==='http://loinc.org' && ['8480-6','8462-4'].includes(x.code)) &&
             !Object.keys(c).some(key=>key.startsWith('value')))),k);
           if(chosen)out[k]=chosen;
           continue;
         }
         if(!parts.has(original) && (/^value[A-Z]/.test(k)||k==='dataAbsentReason'))continue;
       }
       // Keep the lab name shown in the IPS, never the source reference or identifier.
       if(value===original && original.resourceType==='Observation' && k==='performer' && Array.isArray(v)){
         const performers=v.map(p=>copy(p,k) || (typeof p?.display==='string' && p.display.trim()
           ? {display:p.display.trim()} : undefined)).filter(Boolean);
         if(performers.length)out.performer=performers;
         continue;
       }
       const child=copy(v,k);
       if(child!==undefined)out[k]=child;
     }
     return Object.keys(out).length?out:undefined;
   }
   const resource=copy(original);
   resource.meta={source:origin};
   entries.push({fullUrl:item.fullUrl,resource});
 }
 return {entries,refs,reports,identifiers};
}
const labDateFormat=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
function labReading(row,section){
 const {resource,component}=row.sources?.()[0]||{};
 const {date,value,unit,flag,low,high}=row.ipsLab||{};
 const day=date?.split('T')[0]||'';
 const time=Date.parse(date);
 const label=/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(time)?labDateFormat.format(new Date(day)):day;
 const status=resource?.status;
 const clinic=section.clinic||'Source not listed';
 const performers=resource?.performer?.map(p=>p.display).filter(name=>name&&name!==clinic)||[];
 const result=unit?value+(unit==='%'?'':' ')+unit:value;
 // Use only the source component's interpretation and validated bounds.
 const hasLow=Number.isFinite(low),hasHigh=Number.isFinite(high);
 let interpretation=({normal:'Normal',high:'High',low:'Low'})[flag];
 if(!interpretation && !(component||resource)?.interpretation?.length && Number.isFinite(value)){
   if(hasLow && value<low)interpretation='Low';
   else if(hasHigh && value>high)interpretation='High';
   else if(hasLow || hasHigh)interpretation='Normal';
 }
 return {name:row.name,day,label:label||'Date not listed',time:Number.isFinite(time)?time:-Infinity,
   result:result??row.sub,interpretation,clinic,performers,
   status:status&&status!=='final'?status[0].toUpperCase()+status.slice(1):''};
}
function sourceLine(stamp){
 return stamp?'<p><b>From '+escapeXml(stamp)+'</b></p>':'';
}
const missingNames={
 MedicationRequest:'prescription orders',MedicationDispense:'pharmacy fills',
 MedicationAdministration:'doses given in the clinic',Observation:'test results',
 DiagnosticReport:'test reports (such as imaging and heart test reports)'
};
function sectionNote(sec){
 if(sec.wholeUnavailable)return '<p>'+emptyText.unavailable+'</p>';
 if(!sec.missing?.length)return sec.note?'<p><b>'+escapeXml(sec.note.title)+'</b><br/>'+escapeXml(sec.note.detail)+'</p>':'';
 const clauses=[];
 for(const denied of [true,false]){
   const names=sec.missing.filter(m=>m.notShared===denied).map(m=>missingNames[m.type]);
   if(names.length)clauses.push(names.join(' and ')+(denied?" weren't shared":" couldn't be retrieved"));
 }
 const detail=clauses.join(', and ');
 return '<p><b>'+escapeXml(sec.clinic)+':</b> '+escapeXml(detail[0].toUpperCase()+detail.slice(1)+
   ", so some may be missing. This doesn't mean there are none.")+'</p>';
}
function retrievalStamp(sections){
 const times=sections.map(s=>s.retrievedAt?displayTime(s.retrievedAt):'time unavailable');
 const stamp=new Set(times).size===1?'Retrieved '+times[0]:
   'Retrieved: '+sections.map((s,i)=>s.clinic+' '+times[i]).join('; ');
 return escapeXml(stamp);
}
function labIntro(sections){
 return '<p>Most recent result for each test from each clinic, newest first. '+retrievalStamp(sections)+'.</p>';
}
const flagColors={Normal:'#1b7a3a',High:'#b3261e',Low:'#1f5fa8'};
function labTable(sections){
 const latest=new Map();
 let count=0;
 for(const section of sections){
   for(const row of section.rows){
     const reading=labReading(row,section);
     const key=JSON.stringify([reading.clinic,reading.name]);
     if(!latest.has(key)||reading.time>latest.get(key).time)latest.set(key,reading);
     count++;
   }
 }
 const notes=sections.map(sectionNote).join('');
 if(!count)return notes;
 const ordered=[...latest.values()].sort((a,b)=>b.day.localeCompare(a.day)||a.name.localeCompare(b.name,'en'));
 const dates=new Map();
 for(const r of ordered)dates.set(r.day,(dates.get(r.day)||0)+1);
 const rows=ordered.map((r,i)=>{
   const span=dates.get(r.day);
   const date=r.day===ordered[i-1]?.day?'':'<td style="vertical-align: top; background-color: #f0f0f0"'+(span>1?' rowspan="'+span+'"':'')+'><b>'+escapeXml(r.label)+'</b></td>';
   const flag=r.interpretation?'<td><b style="color: '+flagColors[r.interpretation]+'">'+r.interpretation+'</b></td>':
     '<td style="text-align: center; color: #888">—</td>';
   const result=escapeXml(r.result)+(r.status?'<br/>'+escapeXml(r.status):'');
   const source=[r.clinic,...r.performers].map(escapeXml).join('<br/>');
   return '<tr>'+date+'<td><b>'+escapeXml(r.name)+'</b></td><td>'+result+'</td>'+flag+'<td>'+source+'</td></tr>';
 });
 const headers=[['Date',17],['Test',25],['Result',19],['High / Low',13],['Source',26]];
 return labIntro(sections)+notes+'<table><thead><tr>'+
   headers.map(([name,width])=>'<th style="text-align: left; width: '+width+'%">'+name+'</th>').join('')+
   '</tr></thead><tbody>'+
   rows.join('')+'</tbody></table>'+
   (count>latest.size?"<p>Older results are not shown in this table but are included in this summary's data.</p>":'');
}
function renderSection(sec){
 const source=sourceLine(sec.sourceStamp);
 const note=sectionNote(sec);
 if(sec.kind==='medUse'&&sec.rows.length)return useSection(sec.rows,sec.sourceStamp).text.div
   .replace(/^<div[^>]*>|<\/div>$/g,'');
 const items=sec.rows.map(r=>{
   const details=[r.sub,r.right,r.extra].filter(Boolean)
     .map(v=>escapeXml(v).replace(/\n/g,'<br/>'));
   if(r.reviewReason)details.unshift(reviewHtml(r));
   return '<li>'+['<b>'+escapeXml(r.heading || r.name)+'</b>',...details].join(' — ')+'</li>';
 });
 return source+note+(items.length?'<ul>'+items.join('')+'</ul>':'');
}
function bundle(identity,sections,now=new Date().toISOString(),retrievedAt){
 const patient=entry({resourceType:'Patient',name:[{text:identity.name}],...(identity.birthDate?{birthDate:identity.birthDate}:{})});
 const author=entry({resourceType:'Organization',name:'Health Through Time™ (synthetic demonstration)'});
 const selected=selectedEntries(sections,patient);
 const about=freshnessSection(now,retrievedAt,sections);
 about.code=sectionCode('summary-info',about.title);
 const content=[about];
 // A required section occurs exactly once, even with two selected sources.
 const groups=new Map();
 for(const sec of sections){
   const kind=sec.kind;
   if(!groups.has(kind))groups.set(kind,[]);
   groups.get(kind).push(sec);
 }
 for(const kind of Object.keys(required))if(!groups.has(kind))groups.set(kind,[]);
 for(const [kind,group] of groups){
   const title=required[kind]||group[0].label;
   const sec={title,code:sectionCode(kind,title)};
   const included=new Set(group.flatMap(s=>Array.from(selected.refs.get(s)||[])));
   if(kind==='meds')for(const s of groups.get('medUse')||[])for(const item of selected.refs.get(s)||[])included.add(item);
   if(included.size)sec.entry=Array.from(included,referenceTo);
   let html=kind==='meds'?medicationTable(group):kind==='tests'?labTable(group):
     kind==='medEvents'?clinicDoseTable(group):group.map(renderSection).join('');
   if(required[kind]&&!included.size){
     const reason=sections.emptyReasons?.[kind]||'withheld';
     sec.emptyReason={coding:[{system:'http://terminology.hl7.org/CodeSystem/list-empty-reason',code:reason}]};
     if(!group.some(s=>s.wholeUnavailable))html='<p>'+emptyText[reason]+'</p>'+html;
   }
   if(kind==='meds'&&!group.length&&included.size)html='<p>See reported medication use.</p>';
   sec.text=narrative(html);
   content.push(sec);
 }
 if(selected.reports.length){
   let sec=content.find(s=>s.title==='Reported medication use');
   if(!sec){
     sec={title:'Reported medication use',code:sectionCode('medUse','Reported medication use'),text:narrative('')};
     content.push(sec);
   }
   sec.entry=(sec.entry||[]).concat(selected.reports.map(r=>referenceTo(r.statement)));
   const lines=selected.reports.map(({row})=>'<li>'+escapeXml(row.heading || row.name)+' — '+
     escapeXml(row.answer.dose||({'not-taken':'Patient reports not taking',unknown:'Patient unsure',active:'Patient confirmed'})[row.answer.status])+
     (row.answer.note?'<br/>'+escapeXml(row.answer.note):'')+'</li>');
   sec.text.div=sec.text.div.replace('</div>','<p>Patient reported</p><ul>'+lines.join('')+'</ul></div>');
 }
 const composition=entry({resourceType:'Composition',status:'final',type:{coding:[{system:'http://loinc.org',code:'60591-5'}]},
   subject:referenceTo(patient),date:now,author:[referenceTo(author)],title:'Selected health information — synthetic demonstration',section:content});
 const document={resourceType:'Bundle',identifier:{system:'urn:ietf:rfc:3986',value:'urn:uuid:'+crypto.randomUUID()},
   type:'document',timestamp:now,entry:[composition,patient,author,...selected.entries]};
 // Never transmit source patient IDs embedded in narrative, URL or free text.
 const serialized=JSON.stringify(document);
 for(const id of selected.identifiers)if(id.length>=6 && serialized.includes(id))throw Error('Patient identifier in selected content');
 if(/(?:access_token=|Bearer [A-Za-z0-9._~-]{12,})/i.test(serialized))throw Error('Credential in selected content');
 return document;
}
// Keep only the host's management credential in this signed-in tab.
// The recipient URL, its decryption key and the record are never stored here.
const periods={'24 hours':86400,'7 days':604800,'30 days':2592000};
let storageKey,links=[],timer,temporary=false;
const pending=new Set();
function save(){
 if(root.HTT_PRIVACY?.ended)return;
 try{sessionStorage.setItem(storageKey,JSON.stringify(links));temporary=false;}catch(_){temporary=true;}
}
function notify(){
 root.dispatchEvent(new CustomEvent('htt-links-changed'));
}
function check(){
 clearTimeout(timer);
 let changed=false,wait=Infinity;
 for(const link of links){
   if(link.status!=='Active')continue;
   const remaining=link.exp*1000-Date.now();
   if(remaining<=0){
     link.status='Expired';delete link.token;changed=true;
   }else wait=Math.min(wait,remaining);
 }
 if(changed){save();notify();}
 if(Number.isFinite(wait))timer=setTimeout(check,Math.min(wait,2147483647));
}
function begin(patientKey){
 storageKey=patientKey+':links';
 links=[];
 try{
   const items=JSON.parse(sessionStorage.getItem(storageKey)||'[]');
   if(Array.isArray(items))links=items.filter(l=>l && typeof l.id==='string' && Number.isSafeInteger(l.exp) && Number.isSafeInteger(l.number) &&
     ['Active','Expired','Sharing stopped'].includes(l.status) && (l.status!=='Active'||typeof l.token==='string'));
 }catch(_){temporary=true;}
 check();
}
function clear(){
 clearTimeout(timer);links=[];storageKey=null;
}
function list(){
 return links.map(({id,number,exp,status})=>({id,number,exp,status,until:displayTime(exp*1000)}));
}
const endpoint=id=>API+'/'+encodeURIComponent(id);
async function disable(id,token){
 const result=await fetch(endpoint(id),{method:'DELETE',headers:{authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!result.ok || await result.json()!==true)throw Error('Stop not confirmed');
}
async function stop(id){
 check();
 const link=links.find(l=>l.id===id);
 if(!link || link.status!=='Active'||pending.has(id)||root.HTT_PRIVACY?.ended)throw Error('Link unavailable');
 pending.add(id);
 try{
   await disable(id,link.token);
   if(!links.includes(link)||root.HTT_PRIVACY?.ended)return;
   link.status='Sharing stopped';delete link.token;
   save();check();notify();
 }finally{pending.delete(id);}
}
async function publish(documentBundle,duration,onProgress,retrievedAt,sections){
 if(!storageKey||root.HTT_PRIVACY?.ended||!Object.hasOwn(periods,duration))throw Error('No active session or invalid duration');
 const session=storageKey;
 const exp=Math.floor(Date.now()/1000)+periods[duration];
 documentBundle.entry[0].resource.section[0].text=freshnessSection(documentBundle.timestamp,retrievedAt,sections,exp).text;
 onProgress('Encrypting selected information…');
 const jose=await import('https://cdn.jsdelivr.net/npm/jose@4.15.5/+esm');
 const key=crypto.getRandomValues(new Uint8Array(32));
 const bytes=new TextEncoder().encode(JSON.stringify(documentBundle));
 const token=await new jose.CompactEncrypt(bytes).setProtectedHeader({alg:'dir',enc:'A256GCM',cty:'application/fhir+json'}).encrypt(key);
 const valid=()=>session===storageKey && !root.HTT_PRIVACY?.ended && Date.now()<exp*1000;
 if(!valid())throw Error('Session ended');
 onProgress('Creating your demo health link…');
 const created=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({exp}),redirect:'error'});
 if(!created.ok)throw Error('Could not create the link');
 const {id,managementToken}=await created.json();
 if(typeof id!=='string'||!id||id==='.'||id==='..'||typeof managementToken!=='string'||!managementToken)throw Error('Unexpected demo service response');
 try{
   const manifest=endpoint(id);
   if(!valid()||manifest.length>128)throw Error('Invalid link');
   const uploaded=await fetch(manifest+'/file',{method:'POST',headers:{'content-type':'application/fhir+json',authorization:'Bearer '+managementToken},body:token,redirect:'error'});
   if(uploaded.status===413)throw Error('Summary too large');
   if(!uploaded.ok||!valid())throw Error('Could not host the summary');
   const url='https://viewer.tcpdev.org/shlink.html#shlink:/'+base64url(JSON.stringify({url:manifest,key:base64url(key),exp,label:'Health Through Time™ demo summary'}));
   const number=(links[0]?.number||0)+1;
   links.unshift({id,exp,number,token:managementToken,status:'Active'});
   save();check();notify();
   return {url,id,number,exp};
 }catch(e){await disable(id,managementToken).catch(()=>{});throw e;}
}
async function create(identity,sections,onProgress=()=>{},generatedAt=new Date().toISOString(),retrievedAt,duration='24 hours'){
 if(!identity?.synthetic||!Array.isArray(sections)||!sections.length)throw Error('Sharing requires a synthetic patient and selected records.');
 const document=bundle(identity,sections,generatedAt,retrievedAt);
 // Keep the exact selected narrative in memory. Print expiry separately next to the QR.
 const printSections=document.entry[0].resource.section.map(({title,text})=>({title,text:{div:text.div}}));
 const result=await publish(document,duration,onProgress,retrievedAt,sections);
 return {...result,printSections};
}
function createOriginal(data,documentBundle,duration,onProgress){
 if(!data.authorized || !data.patient?.id || !(data.patient.identifier||[]).some(i=>i.system==='https://health-through-time.example/synthetic'))throw Error('Sample patients only');
 return publish(documentBundle,duration,onProgress,data.retrievedAt);
}
root.addEventListener('focus',check);
document.addEventListener('visibilitychange',check);
root.HTT_HEALTH_LINK={displayTime,useSection,create,createOriginal,bundle,medicationNote,fillNote,freshness,freshnessSection,begin,clear,list,stop};
if(root.customElements)customElements.define('htt-link-manager',class extends HTMLElement{
 connectedCallback(){
   this.update=()=>this.draw();
   root.addEventListener('htt-links-changed',this.update);
   check();this.draw();
 }
 disconnectedCallback(){root.removeEventListener('htt-links-changed',this.update);}
 draw(){
   this.replaceChildren();
   const records=list();
   this.hidden=!records.length;
   if(!records.length)return;
   const details=document.createElement('details');
   const heading=document.createElement('summary');
   heading.textContent='Manage links ('+records.filter(l=>l.status==='Active').length+' active)';
   details.open=this.expanded??true;
   details.ontoggle=()=>{this.expanded=details.open;};
   details.append(heading);
   for(const l of records){
     const row=document.createElement('div'),label=document.createElement('span');
     label.textContent='Link '+l.number+' · '+l.status+(l.status==='Active'?' · Expires '+l.until:'');
     row.append(label);
     if(l.status==='Active'){
       const button=document.createElement('button');
       button.type='button';button.textContent='Stop sharing';
       button.setAttribute('aria-label','Stop sharing link '+l.number);
       button.onclick=async()=>{
         if(!root.confirm('Stop sharing link '+l.number+'? New scans will no longer open this summary. Copies already saved will remain.'))return;
         button.disabled=true;button.textContent='Stopping…';
         try{await stop(l.id);}catch(_){
           button.disabled=false;button.textContent='Try again';
           label.textContent='Link '+l.number+' · Couldn’t confirm. The link may still work.';
           label.setAttribute('role','alert');
         }
       };
       row.append(button);
     }
     details.append(row);
   }
   const note=document.createElement('p');
   note.textContent=(temporary?'Management is available only until this page reloads. ':'')+'Stop sharing in this tab before signing out or closing it. Links can still work until they expire. Saved copies remain.';
   details.append(note);this.append(details);
 }
});
})(window);
