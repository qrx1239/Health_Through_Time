/* Synthetic-only SMART Health Link document. No access token or raw patient identifiers leave the app. */
(function(root){
'use strict';
const medicationNote='Medication information is based on available health records and patient-reported updates. An active prescription does not necessarily indicate current use. Please review any discrepancies with your healthcare provider.';
const API='https://api.vaxx.link/api/shl';
const base64url=value=>{const bytes=typeof value==='string'?new TextEncoder().encode(value):value;let binary='';for(const b of bytes)binary+=String.fromCharCode(b);return btoa(binary).replace(/=+$/g,'').replace(/\+/g,'-').replace(/\//g,'_');};
const escapeXml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const entry=resource=>({fullUrl:'urn:uuid:'+crypto.randomUUID(),resource});
const codes={meds:'10160-0',conds:'11450-4',allergies:'48765-2',tests:'30954-2',procs:'47519-4',vax:'11369-6',visits:'46240-8'};
const matchNotice='The name, birth date and shared sample ID matched across both records. The person using the app chose to connect the records.';
const warning='This is a selection. Other health information may be missing. This summary does not update automatically. Check for changes with the patient or care team.';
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
 return {title:'About this summary',text:{status:'generated',div:'<div xmlns="http://www.w3.org/1999/xhtml"><p><b>'+escapeXml(info.generated)+'</b><br/>'+escapeXml(info.records)+'</p><p>'+escapeXml(info.warning)+'</p>'+(sections?.some(s=>s.matchedSources)?'<p>'+escapeXml(matchNotice)+'</p>':'')+'</div>'}};
}
function useSection(rows,sourceStamp){
 const title='Reported medication use';
 const lines=rows.map(r=>'<li><b>'+escapeXml(r.name)+'</b> — '+[r.sub,r.extra,r.reviewReason].filter(Boolean).map(escapeXml).join(' — ')+'</li>');
 const source=sourceStamp?'<p><b>From '+escapeXml(sourceStamp)+'</b></p>':'';
 return {title,code:{text:title},text:{status:'generated',div:'<div xmlns="http://www.w3.org/1999/xhtml">'+source+
   '<p>These reports describe medication use at the time. They may differ from current use.</p><ul>'+lines.join('')+'</ul></div>'}};
}
function bundle(identity,sections,now=new Date().toISOString(),retrievedAt){
 const patient=entry({resourceType:'Patient',name:[{text:identity.name}],...(identity.birthDate?{birthDate:identity.birthDate}:{})});
 const author=entry({resourceType:'Organization',name:'Health Through Time™ (synthetic demonstration)'});
 const composition=entry({resourceType:'Composition',status:'final',type:{coding:[{system:'http://loinc.org',code:'60591-5',display:'Patient summary Document'}]},subject:{reference:patient.fullUrl},date:now,author:[{reference:author.fullUrl}],title:'Selected health information — synthetic demonstration',section:sections.map(sec=>sec.kind==='medUse'&&sec.rows.length?useSection(sec.rows,sec.sourceStamp):({title:sec.label,code:codes[sec.kind]?{coding:[{system:'http://loinc.org',code:codes[sec.kind],display:sec.label}]}:{text:sec.label},text:{status:'generated',div:'<div xmlns="http://www.w3.org/1999/xhtml">'+(sec.sourceStamp?'<p><b>From '+escapeXml(sec.sourceStamp)+'</b></p>':'')+'<p>Selected patient summary. Not independently verified; missing information is not evidence of absence.</p>'+(sec.note?'<p><b>'+escapeXml(sec.note.title)+'</b><br/>'+escapeXml(sec.note.detail)+'</p>':'')+(sec.kind==='meds'&&sec.rows.length?'<p>'+escapeXml(medicationNote)+'</p>':'')+(sec.rows.length?'<ul>'+sec.rows.map(r=>'<li><b>'+escapeXml(r.name)+'</b>'+[r.reviewReason,r.sub,r.right,r.extra].filter(Boolean).map(v=>' — '+escapeXml(v).replace(/\n/g,'<br/>')).join('')+'</li>').join('')+'</ul>':'')+'</div>'}}))});
 composition.resource.section.unshift(freshnessSection(now,retrievedAt,sections));
 return {resourceType:'Bundle',identifier:{system:'urn:ietf:rfc:3986',value:'urn:uuid:'+crypto.randomUUID()},type:'document',timestamp:now,entry:[composition,patient,author]};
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
async function publish(documentBundle,duration,onProgress){
 if(!storageKey||root.HTT_PRIVACY?.ended||!Object.hasOwn(periods,duration))throw Error('No active session or invalid duration');
 const session=storageKey;
 const exp=Math.floor(Date.now()/1000)+periods[duration];
 const section=documentBundle.entry[0].resource.section[0].text;
 section.div=section.div.replace('</div>','<p>Link expires '+escapeXml(displayTime(exp*1000))+'. The sender can stop sharing earlier. Saved copies may remain.</p></div>');
 onProgress('Encrypting selected information…');
 const jose=await import('https://cdn.jsdelivr.net/npm/jose@4.15.5/+esm');
 const key=crypto.getRandomValues(new Uint8Array(32));
 const token=await new jose.CompactEncrypt(new TextEncoder().encode(JSON.stringify(documentBundle))).setProtectedHeader({alg:'dir',enc:'A256GCM',cty:'application/fhir+json'}).encrypt(key);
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
 return publish(bundle(identity,sections,generatedAt,retrievedAt),duration,onProgress);
}
function createOriginal(data,documentBundle,duration,onProgress){
 if(!data.authorized || !data.patient?.id || !(data.patient.identifier||[]).some(i=>i.system==='https://health-through-time.example/synthetic'))throw Error('Sample patients only');
 return publish(documentBundle,duration,onProgress);
}
root.addEventListener('focus',check);
document.addEventListener('visibilitychange',check);
root.HTT_HEALTH_LINK={matchNotice,displayTime,useSection,create,createOriginal,bundle,medicationNote,freshness,freshnessSection,begin,clear,list,stop};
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
