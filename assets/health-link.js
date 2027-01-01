/* Synthetic-only SMART Health Link document. No access token or raw patient identifiers leave the app. */
(function(root){
'use strict';

const fillNote={title:'Why fill dates may be missing',reasons:[
 "The clinic doesn't share pharmacy fill records",
 'Filled at another pharmacy or by mail order',
 'Paid in cash or with a discount card',
 'Samples, or doses given in the clinic'
]};
const medicationNotes=['Medication information is based on available health records and patient-reported updates.',
 'An active prescription does not necessarily indicate current use. Please review any discrepancies with your healthcare provider.'];
const medicationNote=medicationNotes.join(' ');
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
function displayTime(value,formatDay){
 const date=new Date(value);
 const day=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
 return (formatDay?formatDay(day):date.toLocaleDateString('en-US',{month:'2-digit',day:'2-digit',year:'numeric'}))+' at '+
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
   sections.some(s=>s.kind==='patientVisits'||s.kind?.startsWith('personal-'))
     ? "Patient entries are labeled separately. Clinic records and patient entries have not been independently checked."
     : "Shown as each clinic sent it, not independently checked. Missing doesn't mean it didn't happen."
 ];
 const clinic=s=>s.clinic||s.sourceStamp?.split(' · ')[0];
 const clinics=new Set(sections.map(clinic).filter(Boolean));
 if(clinics.size>1 && sections.some(s=>s.matchedSources))
   bullets.push('Records from '+clinics.size+' clinics, matched by name, birth date, and sample ID.');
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
const highRisk='<span style="display:inline-block;padding:2px 6px;border-radius:4px;font-weight:600;background:#fde2dc;color:#a3261b">Risk: High</span>';
const small=text=>'<span style="font-size:smaller;color:#555">'+escapeXml(text)+'</span>';
const bold=text=>'<b>'+escapeXml(text)+'</b>';
const lines=(...values)=>values.filter(Boolean).join('<br/>');
const titleCase=s=>s?s[0].toUpperCase()+s.slice(1):'—';
const concept=c=>c?.text||c?.coding?.find(x=>x.display)?.display||c?.coding?.[0]?.code;
const code=c=>c?.coding?.[0]?.code||c?.text;
const patientRef=ref=>/(^|\/)Patient\/[^/]+(\/_history\/[^/]+)?$/.test(ref?.reference||'');
function shortDate(value,monthOnly=false){
 if(!value)return '';
 const day=value.split('T')[0];
 if(!day)return '';
 if(!/^\d{4}-\d\d(-\d\d)?$/.test(day))return value.split(' · ')[0];
 const date=new Date(day);
 if(!Number.isFinite(date.getTime()))return '';
 return monthOnly||day.length===7?date.toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'}):labDateFormat.format(date);
}
function tableHead(headers){
 return '<thead><tr>'+headers.map(h=>'<th style="text-align:left">'+escapeXml(h)+'</th>').join('')+
   '</tr></thead>';
}
function table(headers,rows){
 return '<table>'+tableHead(headers)+'<tbody>'+rows.map(cells=>'<tr><td>'+cells.join('</td><td>')+'</td></tr>').join('')+'</tbody></table>';
}
function bullets(sections){
 const notes=sections.flatMap(s=>s.otherMissing?[s,s.otherMissing]:[s])
   .map(s=>sectionNote(s.wholeUnavailable&&s.missing?.length?{...s,wholeUnavailable:false}:s))
   .filter(Boolean).map(html=>html.replace(/^<p>|<\/p>$/g,''));
 return notes.length?'<ul>'+notes.map(n=>'<li>'+n+'</li>').join('')+'</ul>':'';
}
const byName=(a,b)=>a.name.localeCompare(b.name,'en',{numeric:true,sensitivity:'base'});
const shortName=n=>String(n||'').replace(/\bOral Tablet\b/gi,'tablet').replace(/\bOral Capsule\b/gi,'capsule')
 .replace(/\bMCG\b/g,'mcg').replace(/\bMG\b/g,'mg').replace(/\bML\b/g,'mL');
const reviewGroups={
 duplicate:'Possible duplicates',dose:'Dose or directions differ',stop:'Patient may have stopped',
 refill:'Overdue refill',ask:'Patient unsure or didn’t answer'
};
function clinicianAction(row){
 const status=row.answer?.status||row.report?.status;
 const ask={group:'ask',text:'Confirm with patient'};
 if(row.standalone)return status==='active'?null:ask;
 const active=row.records.some(r=>r.status==='active')||(!row.records.length&&(!row.orderStatus||row.orderStatus==='Active'));
 const stopped=['not-taken','stopped'].includes(status);
 if(row.statusConflict||stopped&&(active||row.fills?.some(f=>f.coversToday)))
   return {group:'stop',text:'Confirm if patient should have stopped'};
 if(row.differentDose)return {group:'dose',text:'Clarify correct dose'};
 if(row.competingDirections){
   const count=row.records.filter(r=>r.status==='active').length;
   const orders=count?count+' active orders':row.orderStatus||'More than one active order';
   return {group:'dose',text:orders+' with different directions'};
 }
 const overdue=row.fills?.some(f=>f.gap);
 if(status!=='active'&&row.multipleStrengths)return {group:'dose',text:'Confirm the total dose with patient'};
 if(status==='active'&&row.sharedIngredient)return {group:'duplicate',key:'ingredient:'+row.sharedIngredient,text:'Same ingredient: '+row.sharedIngredient};
 // Keep duplicate orders together even when only one has a patient answer.
 if(row.brandWarning){
   const partner=shortName(row.brandPartner).replace(/\s+\d.*$/,'');
   const key=[row.name,row.brandPartner].sort().join('|');
   return {group:'duplicate',key:'brand:'+key,text:'Possible duplicate'+(partner?': '+partner:''),paired:'Possible duplicate: brand and generic'};
 }
 if(row.duplicateMedicine)return {group:'duplicate',key:'order:'+row.duplicateMedicine,text:'Confirm which '+row.duplicateMedicine+' order is current'};
 if(status==='active')return overdue?{group:'refill',text:'Overdue refill'}:null;
 return !status||status==='unknown'||overdue||row.clinicianReview||status==='on-hold'?ask:null;
}
function takingHtml(row,reviewDay){
 const answer=row.answer;
 if(answer){
   const yes=answer.status==='active';
   const day=shortDate(answer.when);
   return lines(yes?'<b style="color:#1b7a3a">&#10003; Yes</b>':bold(answer.status==='not-taken'?'No':'Unsure'),
     yes&&row.differentDose&&escapeXml(answer.dose),day&&day!==reviewDay&&small(day),
     !row.sharedIngredient&&answer.note&&small(answer.note));
 }
 const r=row.report;
 if(!r)return small('Not answered');
 const label=({active:'Yes','on-hold':'Paused',stopped:'No','not-taken':'No',completed:'Finished',unknown:'Unsure'})[r.status]||titleCase(r.status);
 return lines(bold(label),small([r.clinic&&'Told '+r.clinic.replace(/ \(sample\)$/,''),shortDate(r.date)].filter(Boolean).join(', ')));
}
function fillHtml(row){
 const fills=row.fills?.length?row.fills:[{}];
 const status=row.orderStatus||({'on-hold':'Paused',stopped:'Stopped',completed:'Finished'})[row.records[0]?.status];
 return lines(...fills.map(f=>f.date?lines(f.clinicDose?'Given in clinic':'',f.gap?'<span style="color:#c62828;font-weight:bold">'+escapeXml(shortDate(f.date))+'</span>':escapeXml(shortDate(f.date)),f.days&&small(f.days+'-day supply')):
   small('Fill data unavailable')),status&&!/^(Active|\d+ active orders)$/i.test(status)&&small(status));
}
function medicationRows(sections){
 const rows=[];
 const reports=[];
 for(const s of sections)for(const row of s.rows){
   const records=(row.sources?.()||[]).map(x=>x.resource);
   const item={...row,clinic:s.clinic,records,source:s.source?.()};
   if(s.kind==='medUse'){reports.push(item);continue;}
   for(const r of records)if(r.reportedBoolean===true||patientRef(r.reportedReference)||patientRef(r.requester)){
     item.report={status:r.status,date:r.authoredOn,clinic:s.clinic};
   }
   rows.push(item);
 }
 for(const item of reports){
   const r=item.records[0]||{};
   const patient=item.fromPatient??patientRef(r.informationSource);
   const keys=item.codes||r.medicationCodeableConcept?.coding?.map(c=>c.system+'|'+c.code)||[];
   const match=patient&&rows.find(o=>!o.standalone&&o.clinic===item.clinic&&o.source===item.source&&!o.patientEntered&&
     ((o.name.toLowerCase()===item.name.toLowerCase()&&item.name!=='Medication name not supplied')||
       o.records.some(rx=>rx.medicationCodeableConcept?.coding?.some(c=>c.system&&c.code&&keys.includes(c.system+'|'+c.code)))));
   const report={status:r.status,date:r.dateAsserted,clinic:item.clinic};
   if(match){
     if(!match.report||(report.date||'')>(match.report.date||''))match.report=report;
   }else rows.push({...item,standalone:true,report:patient?report:null,
     clinic:(item.clinic||'Source not listed')+(patient?' (patient report)':''),
     directions:patient?r.dosage?.map(d=>d.text).filter(Boolean).join(' / '):[item.sub,item.extra].filter(Boolean).join('\n')});
 }
 return rows.sort((a,b)=>byName({name:a.sortName||a.name},{name:b.sortName||b.name})||byName(a,b));
}
function duplicateRows(items){
 // Insert pairs in the order of their first medicine in the alphabetized list.
 const pairs=new Map();
 for(const item of items){
   if(!pairs.has(item.key))pairs.set(item.key,[]);
   pairs.get(item.key).push(item);
 }
 const border='border-top:2px solid #8a8a8a';
 return [...pairs.values()].map(pair=>pair.map(({cells,text,paired},i)=>{
   const style=i?'':' style="'+border+'"';
   const review=i?'':'<td rowspan="'+pair.length+'" style="vertical-align:middle;'+border+'">'+
     escapeXml(pair.length>1&&paired?paired:text)+'</td>';
   return '<tr>'+cells.map(x=>'<td'+style+'>'+x+'</td>').join('')+review+'</tr>';
 }).join('')).join('');
}
function medicationTable(sections,hasMedEvents){
 const rows=medicationRows(sections);
 if(!rows.length)return sections.map(sectionNote).join('');
 const notes=bullets(sections);
 const headers=['Medication','Patient reports taking','Last recorded fill','Origin','Needs clinician review'];
 const counts=new Map();
 for(const row of rows){
   const day=shortDate(row.answer?.when);
   if(day)counts.set(day,(counts.get(day)||0)+1);
 }
 const reviewDay=[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0];
 const intro=reviewDay?'<p>Patient reviewed this list on '+bold(reviewDay)+'.</p>':'';
 const groups=new Map(Object.keys(reviewGroups).map(k=>[k,[]])),clear=[];
 for(const row of rows){
   // Multiple orders are already newest first. Keep multiline instructions for a single order.
   const directions=(row.directions||'').replace(/^(?:\d{2}\/\d{2}\/\d{4}|\d{2}\/\d{4}|\d{4}|Date not recorded) — ([^\n]*)[\s\S]*$/,'$1');
   const cells=[lines(bold(shortName(row.name)),escapeXml(directions).replace(/\n/g,'<br/>')),
     takingHtml(row,reviewDay),fillHtml(row),row.patientEntered?bold('Patient entered'):escapeXml(row.clinic||'—')];
   const action=clinicianAction(row);
   if(action)groups.get(action.group).push({...action,cells});
   else clear.push(cells);
 }
 const groupRows=[...groups].map(([key,items])=>{
   if(!items.length)return '';
   const label=reviewGroups[key]+' ('+items.length+')';
   const heading='<tr><td colspan="5" style="background:#d6d6d6;border-top:3px solid #222;padding:7px 8px;font-size:1.2em;text-align:left">'+bold(label)+'</td></tr>';
   return heading+(key==='duplicate'?duplicateRows(items):items.map(({cells,text})=>
     '<tr><td>'+[...cells,escapeXml(text)].join('</td><td>')+'</td></tr>').join(''));
 }).join('');
 const reviewCount=rows.length-clear.length;
 const tables=(reviewCount?'<p style="font-size:1.25em;margin:14px 0 6px"><b><span style="color:#c62828">&#9888;&#65038;</span> Needs clinician review ('+reviewCount+')</b></p>'+
     '<table>'+tableHead(headers)+'<tbody>'+groupRows+'</tbody></table>':'')+
   (clear.length?'<p style="font-size:1.25em;margin:18px 0 6px"><b><span style="color:#1b7a3a">&#10003;</span> No discrepancies found ('+clear.length+')</b></p>'+
     table(headers.slice(0,4),clear):'');
 const footer=rows.some(row=>row.fills?.some(f=>!f.clinicDose))?
   '<div style="font-size:smaller;color:#555"><b>'+fillNote.title+'</b><ul>'+
   fillNote.reasons.map(reason=>'<li>'+escapeXml(reason)+'</li>').join('')+'</ul></div>':'';
 const description='Prescriptions and what the patient reports taking.'+
   (hasMedEvents?' Infusions and injections given are listed in their own section.':'');
 return notes+'<p>'+small(description)+'</p>'+intro+tables+footer;
}
function recordsFor(sections){
 return sections.flatMap(section=>section.rows.map(row=>({row,section,name:row.name,
   clinic:row.added?'Patient stated in app':section.clinic||'—',
   r:selectedRecords(section,row)[0]?.resource||{}})));
}
function allergyCells({row,name,r,clinic,section},sections){
 const risk={high:'High',low:'Low','unable-to-assess':'Unable to assess'}[r.criticality];
 const categories=r.category?.map(titleCase).join(', ');
 const substance=lines(bold(name),categories&&small(categories),risk&&(r.criticality==='high'?highRisk:escapeXml('Risk: '+risk)));
 const reactions=r.reaction?.length?r.reaction:[{}];
 const signs=reactions.map(e=>row.added?row.reaction:e.manifestation?.map(concept).filter(Boolean).join(', '));
 const missing=small('Not recorded');
 const status=lines(small('Clinical: ')+escapeXml(titleCase(code(r.clinicalStatus))),
   small('Verification: ')+escapeXml(row.added?'Not in a clinic record':titleCase(code(r.verificationStatus))));
 const date=shortDate(r.recordedDate||(row.added&&row.recorded));
 const source=lines(escapeXml(clinic+(patientRef(r.asserter)?' (patient stated)':'')),date&&small('Recorded: '+date));
 const v=row.review||{};
 const disagrees=v.allergen==='no'||v.reaction==='no';
 const unsure=v.allergen==='unsure'||v.reaction==='unsure';
 const agrees=row.added||(v.allergen==='yes'&&v.reaction==='yes');
 const reviewDate=shortDate(v.when||(row.added&&row.recorded));
 const review=lines(agrees?bold('Agrees'):disagrees?bold('Disagrees'):unsure?bold('Unsure'):small('Not reviewed'),
   ...(disagrees?[v.correction,v.reactionText].filter(Boolean).map(t=>small('"'+t+'"')):[]),reviewDate&&small(reviewDate));
 const issues=new Set();
 if(v.allergen==='no')issues.add(escapeXml('Patient disagrees with record'));
 if(v.reaction==='no')issues.add(escapeXml('Patient reports a different reaction'));
 if(!agrees)for(const other of sections){
   if(other===section)continue;
   for(const past of other.source?.()?.allergyHistory||[]){
     const sameCode=past.code?.coding?.some(a=>a.code&&a.system&&r.code?.coding?.some(b=>b.system===a.system&&b.code===a.code));
     if(!sameCode&&concept(past.code)?.toLowerCase()!==name.toLowerCase())continue;
     const state=code(past.verificationStatus)==='refuted'?'refuted':code(past.clinicalStatus);
     issues.add(escapeXml('Records differ: '+other.clinic+' lists this as '+state));
   }
 }
 if(signs.some(s=>!s))issues.add(escapeXml('Obtain reaction'));
 if(unsure)issues.add(escapeXml('Discuss with patient'));
 if(row.added&&!sections.some(s=>s.rows.some(a=>!a.added&&a.name.toLowerCase()===name.toLowerCase())))
   issues.add(escapeXml('Only reported by patient'));
 return [substance,lines(...signs.map(t=>t?escapeXml(t):missing)),
   lines(...reactions.map(e=>e.severity?escapeXml(titleCase(e.severity)):missing)),status,source,review,lines(...issues)];
}
function emptyTableNotes(sections){
 if(!sections.length)return '';
 const notices=bullets(sections);
 return sections.every(s=>s.wholeUnavailable)?notices+'<p>'+emptyText.unavailable+'</p>':notices;
}
function allergyTable(sections){
 if(!sections.length)return '';
 const retrieved=sections.some(s=>!s.wholeUnavailable&&!s.missing?.some(m=>m.type==='AllergyIntolerance'));
 if(!retrieved&&sections.every(s=>!s.rows.length))return emptyTableNotes(sections);
 const rows=recordsFor(sections).filter(({r})=>
   !r.clinicalStatus?.coding?.some(c=>['inactive','resolved'].includes(c.code)) &&
   !r.verificationStatus?.coding?.some(c=>['entered-in-error','refuted'].includes(c.code)));
 const headers=['Substance','Reaction','Reaction severity','Record status','Source / recorded date','Patient review','Needs review'];
 let html=bullets(sections);
 if(!rows.length&&sections.some(s=>s.note?.tone==='recorded'))return html;
 for(const [type,title] of [['allergy','Allergies'],['intolerance','Intolerances'],['','Type not specified']]){
   const group=rows.filter(({r})=>(r.type||'')===type).sort(byName);
   if(!group.length&&(!type||!retrieved))continue;
   html+='<p>'+bold(title)+'</p>'+(group.length?table(headers,group.map(x=>allergyCells(x,sections))):
     '<p>'+small('No '+title.toLowerCase()+' found in the shared records.')+'</p>');
 }
 return html;
}
function problemTable(sections){
 const problems=new Map();
 for(const {name,r,clinic,row} of recordsFor(sections).sort(byName)){
   const key=name.trim().toLowerCase();
   const v=code(r.verificationStatus);
   const since=shortDate(r.onsetDateTime||r.recordedDate,true);
   const who=r.recorder?.display||r.asserter?.display||clinic;
   if(!problems.has(key))problems.set(key,{name,dates:new Set(),people:new Set(),notes:new Set()});
   const item=problems.get(key);
   if(since)item.dates.add(since);
   item.people.add(who);
   if(v&&v!=='confirmed')item.notes.add(small(titleCase(v)));
   if(row.sub)item.notes.add(small(row.sub));
 }
 if(!problems.size)return emptyTableNotes(sections);
 return bullets(sections)+table(['Problem','Since','Recorded by'],
   [...problems.values()].map(x=>[lines(bold(x.name),...x.notes),escapeXml([...x.dates].join(', ')||'—'),escapeXml([...x.people].join(', '))]));
}
function dateRange(start,end){
 const first=shortDate(start),last=shortDate(end);
 if(!last||first===last)return first||'—';
 if(!first)return 'Until '+last;
 if(start.slice(0,7)===end.slice(0,7)&&start.length>=10&&end.length>=10)
   return first.split(',')[0]+' – '+last.slice(4);
 return first+' – '+last;
}
function eventTable(sections,visits){
 const events=recordsFor(sections).map(({r,row,name,clinic})=>({
   name,clinic,kind:r.class?.code,date:row.date||r.period?.start||r.performedDateTime||r.performedPeriod?.start||'',end:r.period?.end
 }));
 if(!events.length)return emptyTableNotes(sections);
 const notes=bullets(sections);
 const chronological=(a,b)=>a.date.localeCompare(b.date);
 if(!visits)return notes+table(['Date','Procedure','Origin'],events.sort(chronological).map(e=>
   [escapeXml(shortDate(e.date)||'—'),bold(e.name),escapeXml(e.clinic)]));
 const groups=[['Hospital stays',['IMP','ACUTE','NONAC','OBSENC']],['Emergency and urgent care',['EMER']],['Office visits',['AMB','VR']]];
 const other=events.filter(e=>!groups.some(([,codes])=>codes.includes(e.kind)));
 if(other.length)groups.push(['Other visits',other.map(e=>e.kind)]);
 return notes+groups.map(([title,codes],i)=>{
   const entries=events.filter(e=>codes.includes(e.kind)).sort((a,b)=>chronological(b,a));
   return '<p>'+bold(title)+'</p>'+(entries.length?table(['Date','Reason','Origin'],entries.map(e=>[
     escapeXml(dateRange(e.date,i===0?e.end:null)),escapeXml(e.name+(e.kind==='VR'?' (virtual)':'')),escapeXml(e.clinic)])):
     '<p>'+small('None recorded.')+'</p>');
 }).join('');
}
function vaccineTable(sections){
 const items=recordsFor(sections).map(({r,row,name,clinic})=>({name,clinic,dose:row.dose,
   date:row.date||r.occurrenceDateTime||''}));
 if(!items.length)return emptyTableNotes(sections);
 return bullets(sections)+table(['Date','Vaccine','Origin'],items.sort((a,b)=>(!a.date)-(!b.date)||a.date.localeCompare(b.date)).map(v=>
   [escapeXml(shortDate(v.date)||'—'),lines(bold(v.name),v.dose&&small(v.dose)),escapeXml(v.clinic)]));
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
 return bullets(sections)+
   '<p>'+small('Given in an office, infusion center, or hospital. These are not prescriptions.')+'</p>'+
   '<table><thead><tr>'+headers.map(h=>'<th style="text-align:left">'+h+'</th>').join('')+
   '</tr></thead><tbody>'+body.join('')+'</tbody></table>'+footer;
}
const required={meds:'Medication Summary',allergies:'Allergies and Intolerances',conds:'Problems'};
const emptyText={
 unavailable:'Not available. These records could not be retrieved.',
 withheld:'Patient chose not to share this section.',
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
 const scopes=new Map(), entries=[], refs=new Map(), identifiers=new Set();
 const addRef=(section,item)=>{
   if(!refs.has(section))refs.set(section,new Set());
   refs.get(section).add(item);
 };
 for(const section of sections){
   // Only medication entries also have structured patient statements.
   if(section.kind==='visitPrep'||section.kind==='patientVisits'||(section.kind?.startsWith('personal-')&&section.kind!=='personal-meds'))continue;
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
     if((section.kind==='meds'||section.kind==='personal-meds') && row.answer){
       const {medicationCoding,start,stop,approx,prn,note,dose}=row.answer;
       const coding=medicationCoding?.system==='http://www.nlm.nih.gov/research/umls/rxnorm' && medicationCoding.code;
       const notes=[note,approx && (start||stop) && 'Dates are approximate.'].filter(Boolean);
       const statement=entry({resourceType:'MedicationStatement',meta:{source:'urn:htt:patient-report'},
         status:row.answer.status,subject:referenceTo(patient),informationSource:referenceTo(patient),
         medicationCodeableConcept:{text:row.medicationName||row.name,...(coding?{coding:[{system:medicationCoding.system,code:coding}]}:{})},
         ...(start||stop?{effectivePeriod:{...(start?{start}:{}),...(stop?{end:stop}:{})}}:{}),
         ...(notes.length?{note:notes.map(text=>({text}))}:{}),
         ...(dose?{dosage:[{text:dose,...(prn?{asNeededBoolean:true}:{})}]}:{}),
         ...(orders.length?{derivedFrom:orders.map(referenceTo)}:{})});
       entries.push(statement);
       addRef(section,statement);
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
 return {entries,refs,identifiers};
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
 AllergyIntolerance:'allergy records',Condition:'problem records',Encounter:'visit records',Procedure:'procedure records',Immunization:'vaccination records',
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
 if(!count)return sections.map(sectionNote).join('');
 const notes=bullets(sections);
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
 return '<p>Most recent result for each test from each clinic, newest first.</p>'+notes+'<table><thead><tr>'+
   headers.map(([name,width])=>'<th style="text-align: left; width: '+width+'%">'+name+'</th>').join('')+
   '</tr></thead><tbody>'+
   rows.join('')+'</tbody></table>'+
   (count>latest.size?"<p>Older results are not shown in this table but are included in this summary's data.</p>":'');
}
function renderSection(sec){
 const source=sourceLine(sec.sourceStamp);
 const note=sectionNote(sec);
 const items=sec.rows.map(r=>{
   const details=[r.sub,r.right,r.extra].filter(Boolean)
     .map(v=>escapeXml(v).replace(/\n/g,'<br/>'));
   if(r.reviewReason)details.unshift(escapeXml(r.reviewReason));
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
   const kind=sec.kind==='medUse'?'meds':sec.kind;
   if(!groups.has(kind))groups.set(kind,[]);
   groups.get(kind).push(sec);
 }
 for(const kind of Object.keys(required))if(!groups.has(kind))groups.set(kind,[]);
 const order=['visitPrep','meds','medEvents','allergies','conds','tests','procs','visits','vax'];
 const titles={visits:'Hospital stays and visits',medEvents:'Infusions and injections given',vax:'Immunizations',procs:'Procedures'};
 const renderers={meds:g=>medicationTable(g,groups.has('medEvents')),tests:labTable,allergies:allergyTable,conds:problemTable,
   medEvents:clinicDoseTable,vax:vaccineTable,procs:g=>eventTable(g,false),visits:g=>eventTable(g,true)};
 for(const kind of new Set([...order,...groups.keys()])){
   const group=groups.get(kind);
   if(!group)continue;
   const title=required[kind]||titles[kind]||group[0].label;
   const sec={title,code:sectionCode(kind,title)};
   const included=new Set(group.flatMap(s=>Array.from(selected.refs.get(s)||[])));
   if(included.size)sec.entry=Array.from(included,referenceTo);
   let html=renderers[kind]?renderers[kind](group):group.map(renderSection).join('');
   if(required[kind]&&!included.size){
     const reason=sections.emptyReasons?.[kind]||(group.length?'unavailable':'withheld');
     sec.emptyReason={coding:[{system:'http://terminology.hl7.org/CodeSystem/list-empty-reason',code:reason,
       ...(reason==='withheld'?{display:'Information Withheld'}:{})}]};
     if(reason==='withheld')html='<p>'+emptyText.withheld+'</p>';
     else if(!group.some(s=>s.wholeUnavailable)&&!(kind==='allergies'&&group.length&&reason!=='nilknown'))html='<p>'+emptyText[reason]+'</p>'+html;
   }

   if(included.size && sections.partialKinds?.has(kind)){
     html='<p>Patient chose to share some, but not all, of these records.</p>'+html;
   }
   sec.text=narrative(html);
   content.push(sec);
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
// Keep the management credential and passcode in this signed-in tab.
// The recipient URL, its decryption key and the record are never stored here.
const periods={'30 minutes':1800,'24 hours':86400,'7 days':604800,'30 days':2592000};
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
     link.status='Expired';delete link.token;delete link.passcode;changed=true;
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
 clearTimeout(timer);
 try{if(storageKey)sessionStorage.removeItem(storageKey);}catch(_){}
 links=[];storageKey=null;notify();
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
   link.status='Sharing stopped';delete link.token;delete link.passcode;
   save();check();notify();
 }finally{pending.delete(id);}
}
function newPasscode(){
 // Reject the incomplete final group of one million possible outcomes.
 const random=new Uint32Array(1);
 const limit=Math.floor(2**32/1000000)*1000000;
 do{crypto.getRandomValues(random);}while(random[0]>=limit);
 return String(random[0]%1000000).padStart(6,'0');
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
 const passcode=newPasscode();
 const created=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({exp,passcode}),redirect:'error'});
 if(!created.ok)throw Error('Could not create the link');
 const {id,managementToken}=await created.json();
 if(typeof id!=='string'||!id||id==='.'||id==='..'||typeof managementToken!=='string'||!managementToken)throw Error('Unexpected demo service response');
 try{
   const manifest=endpoint(id);
   if(!valid()||manifest.length>128)throw Error('Invalid link');
   const uploaded=await fetch(manifest+'/file',{method:'POST',headers:{'content-type':'application/fhir+json',authorization:'Bearer '+managementToken},body:token,redirect:'error'});
   if(uploaded.status===413)throw Error('Summary too large');
   if(!uploaded.ok||!valid())throw Error('Could not host the summary');
   const url='https://viewer.tcpdev.org/shlink.html#shlink:/'+base64url(JSON.stringify({v: 1,url:manifest,key:base64url(key),exp,flag:'P',label:'Health Through Time™ demo summary'}));
   const number=(links[0]?.number||0)+1;
   links.unshift({id,exp,seconds:periods[duration],number,passcode,token:managementToken,status:'Active'});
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
root.HTT_HEALTH_LINK={shortName,displayTime,create,createOriginal,bundle,medicationNote,fillNote,freshness,freshnessSection,begin,clear,list,stop};
// Always read the absolute expiry used in the QR payload, including after tab sleep.
function remainingTime(seconds){
 const pad=n=>String(n).padStart(2,'0');
 const days=Math.floor(seconds/86400);
 return (days?days+'d ':'')+(seconds>=3600?pad(Math.floor(seconds/3600)%24)+':':'')+
   pad(Math.floor(seconds/60)%60)+':'+pad(seconds%60);
}
if(root.customElements)customElements.define('htt-countdown',class extends HTMLElement{
 connectedCallback(){
   const link=links.find(l=>l.id===this.dataset.linkId && l.status==='Active');
   if(!link)return;
   const compact=!!this.closest('htt-link-manager');
   const clock=document.createElement('time');
   clock.setAttribute('role','timer');
   clock.setAttribute('aria-live','off');
   const line=document.createElement('div');
   line.append(clock,' remaining');
   const title=document.createElement('b');
   const meter=document.createElement('progress');
   meter.setAttribute('aria-hidden','true');
   if(compact){
     this.replaceChildren(line);
   }else{
     meter.max=link.seconds || Math.max(1,link.exp-Date.now()/1000);
     const until=document.createElement('small');
     until.textContent='Expires '+new Date(link.exp*1000).toLocaleString('en-US',{
       month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'
     });
     this.replaceChildren(title,line,meter,until);
   }
   this.tick=()=>{
     clearTimeout(this.timer);
     if(!this.isConnected || link.status!=='Active')return;
     const ms=link.exp*1000-Date.now();
     if(ms<=0){check();return;}
     const seconds=Math.ceil(ms/1000);
     clock.textContent=remainingTime(seconds);
     this.classList.toggle('ending',seconds<=60);
     if(!compact){
       title.textContent=seconds<=60?'Sharing ends soon':'Sharing active';
       meter.value=ms/1000;
     }
     this.timer=setTimeout(this.tick,(ms-1)%1000+1);
   };
   document.addEventListener('visibilitychange',this.tick);
   this.tick();
 }
 disconnectedCallback(){
   clearTimeout(this.timer);
   document.removeEventListener('visibilitychange',this.tick);
 }
});
function countdown(id){
 const element=document.createElement('htt-countdown');
 element.dataset.linkId=id;
 return element;
}
function codeLabel(id){
 const link=links.find(l=>l.id===id && l.status==='Active' && l.exp*1000>Date.now());
 const code=link?.passcode;
 if(typeof code!=='string'||!/^\d{6}$/.test(code))return null;
 const label=document.createElement('strong');
 label.className='htt-passcode';
 label.setAttribute('role','group');
 label.setAttribute('aria-label','Passcode: '+code.split('').join(' '));
 const visible=document.createElement('span');
 visible.setAttribute('aria-hidden','true');
 visible.textContent='Passcode: '+code.slice(0,3)+' '+code.slice(3);
 label.append(visible);
 return label;
}
if(root.customElements)customElements.define('htt-link-code',class extends HTMLElement{
 static get observedAttributes(){return ['data-link-id'];}
 connectedCallback(){
   this.update=()=>this.draw();
   root.addEventListener('htt-links-changed',this.update);
   this.draw();
 }
 disconnectedCallback(){root.removeEventListener('htt-links-changed',this.update);}
 attributeChangedCallback(){if(this.isConnected)this.draw();}
 draw(){
   this.replaceChildren();
   const label=codeLabel(this.dataset.linkId);
   if(!label)return;
   const hint=document.createElement('span');
   hint.textContent="Say this code out loud to the person scanning. The link won't open without it. After 5 wrong tries, the link stops working.";
   this.append(countdown(this.dataset.linkId),label,hint);
 }
});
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
   const active=records.filter(l=>l.status==='Active').length;
   const sharing=this.closest('#htt-sharing-dialog');
   this.hidden=sharing?active<=(this.closest('.htt-share-ready')?1:0):!records.length;
   if(!records.length)return;
   const details=document.createElement('details');
   const heading=document.createElement('summary');
   heading.textContent=sharing?'You have '+active+' active '+(active===1?'link':'links')+' · Manage links':'Manage links ('+active+' active)';
   details.open=this.expanded??!sharing;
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
       row.append(countdown(l.id));
       const code=codeLabel(l.id);
       if(code)row.append(code);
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
