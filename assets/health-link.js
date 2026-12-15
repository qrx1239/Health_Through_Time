/* Synthetic-only SMART Health Link document. No access token or raw patient identifiers leave the app. */
(function(root){
'use strict';
const medicationNote='Medication information is based on available health records and patient-reported updates. An active prescription does not necessarily indicate current use. Please review any discrepancies with your healthcare provider.';
const API='https://api.vaxx.link/api/shl';
const base64url=value=>{const bytes=typeof value==='string'?new TextEncoder().encode(value):value;let binary='';for(const b of bytes)binary+=String.fromCharCode(b);return btoa(binary).replace(/=+$/g,'').replace(/\+/g,'-').replace(/\//g,'_');};
const escapeXml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const entry=resource=>({fullUrl:'urn:uuid:'+crypto.randomUUID(),resource});
const codes={meds:'10160-0',conds:'11450-4',allergies:'48765-2',tests:'30954-2',procs:'47519-4',vax:'11369-6',visits:'46240-8'};
const warning='This summary does not update automatically. Check for changes with the patient or care team.';
function displayTime(value){
 const date=new Date(value);
 return date.toLocaleDateString('en-US',{month:'2-digit',day:'2-digit',year:'numeric'})+' at '+
   date.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZoneName:'short'});
}
function freshness(generatedAt,retrievedAt,sections=[]) {
 const display=displayTime;
 const generated=generatedAt?'Generated '+display(generatedAt):'Preview · '+display(Date.now());
 const records=retrievedAt==='by-source'?'See each source for its retrieval date.':retrievedAt && Number.isFinite(Date.parse(retrievedAt))?'Records retrieved '+display(retrievedAt):'Retrieval date unavailable';
 const caution=sections.filter(s=>s.refreshWarning).map(s=>(s.sourceStamp?s.sourceStamp.split(' · ')[0]+' — ':'')+s.refreshWarning).join(' ');
 return {generated,records,warning:caution?caution+' '+warning:warning};
}
function freshnessSection(generatedAt,retrievedAt,sections) {
 const info=freshness(generatedAt,retrievedAt,sections);
 return {title:'About this summary',text:{status:'generated',div:'<div xmlns="http://www.w3.org/1999/xhtml"><p><b>'+escapeXml(info.generated)+'</b><br/>'+escapeXml(info.records)+'</p><p>'+escapeXml(info.warning)+'</p></div>'}};
}
function bundle(identity,sections,now=new Date().toISOString(),retrievedAt){
 const patient=entry({resourceType:'Patient',name:[{text:identity.name}],...(identity.birthDate?{birthDate:identity.birthDate}:{})});
 const author=entry({resourceType:'Organization',name:'Health Through Time (synthetic demonstration)'});
 const composition=entry({resourceType:'Composition',status:'final',type:{coding:[{system:'http://loinc.org',code:'60591-5',display:'Patient summary Document'}]},subject:{reference:patient.fullUrl},date:now,author:[{reference:author.fullUrl}],title:'Selected health information — synthetic demonstration',section:sections.map(sec=>({title:sec.label,code:codes[sec.kind]?{coding:[{system:'http://loinc.org',code:codes[sec.kind],display:sec.label}]}:{text:sec.label},text:{status:'generated',div:'<div xmlns="http://www.w3.org/1999/xhtml">'+(sec.sourceStamp?'<p><b>'+escapeXml(sec.sourceStamp)+'</b></p>':'')+'<p>Selected patient summary. Not independently verified; missing information is not evidence of absence.</p>'+(sec.note?'<p><b>'+escapeXml(sec.note.title)+'</b><br/>'+escapeXml(sec.note.detail)+'</p>':'')+(sec.kind==='meds'&&sec.rows.length?'<p>'+escapeXml(medicationNote)+'</p>':'')+(sec.rows.length?'<ul>'+sec.rows.map(r=>'<li><b>'+escapeXml(r.name)+'</b>'+[r.reviewReason,r.sub,r.right,r.extra].filter(Boolean).map(v=>' — '+escapeXml(v).replace(/\n/g,'<br/>')).join('')+'</li>').join('')+'</ul>':'')+'</div>'}}))});
 composition.resource.section.unshift(freshnessSection(now,retrievedAt,sections));
 return {resourceType:'Bundle',identifier:{system:'urn:ietf:rfc:3986',value:'urn:uuid:'+crypto.randomUUID()},type:'document',timestamp:now,entry:[composition,patient,author]};
}
async function create(identity,sections,onProgress=()=>{},generatedAt=new Date().toISOString(),retrievedAt){
 if(!identity?.synthetic||!Array.isArray(sections)||!sections.length)throw Error('Sharing is restricted to explicitly marked synthetic patients with selected records.');
 onProgress('Encrypting selected information…');
 const jose=await import('https://cdn.jsdelivr.net/npm/jose@4.15.5/+esm');
 const key=crypto.getRandomValues(new Uint8Array(32));
 const token=await new jose.CompactEncrypt(new TextEncoder().encode(JSON.stringify(bundle(identity,sections,generatedAt,retrievedAt)))).setProtectedHeader({alg:'dir',enc:'A256GCM',cty:'application/fhir+json'}).encrypt(key);
 onProgress('Creating your demo health link…');
 const created=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
 if(!created.ok)throw Error('Demo hosting service could not create the link.');
 const shl=await created.json();
 if(typeof shl.id!=='string'||!shl.id||typeof shl.managementToken!=='string')throw Error('Unexpected demo service response.');
 const manifest=API+'/'+encodeURIComponent(shl.id);
 if(manifest.length>128)throw Error('Manifest URL exceeds the SMART Health Link limit.');
 const uploaded=await fetch(manifest+'/file',{method:'POST',headers:{'content-type':'application/fhir+json',authorization:'Bearer '+shl.managementToken},body:token});
 if(!uploaded.ok)throw Error('Encrypted summary could not be uploaded.');
 return 'https://viewer.tcpdev.org/shlink.html#shlink:/'+base64url(JSON.stringify({url:manifest,key:base64url(key),label:'Health Through Time demo summary'}));
}
root.HTT_HEALTH_LINK={displayTime,create,bundle,medicationNote,freshness,freshnessSection};
})(window);
