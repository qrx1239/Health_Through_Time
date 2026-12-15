(function(root){
'use strict';
// General adult comparison ranges, not patient-specific treatment targets.
// Sources checked 2026-12-10; clinical validation required before production.
const cmp='https://medlineplus.gov/ency/article/003468.htm';
const rules=[
{codes:['2823-3'],units:['mmol/l','meq/l'],lo:3.7,hi:5.2,source:'MedlinePlus potassium test',url:'https://www.medlineplus.gov/ency/article/003484.htm'},
{codes:['2951-2'],units:['mmol/l','meq/l'],lo:135,hi:145,source:'MedlinePlus sodium blood test',url:'https://medlineplus.gov/ency/article/003481.htm'},
{codes:['2075-0'],units:['mmol/l','meq/l'],lo:96,hi:106,source:'MedlinePlus CMP',url:cmp},
{codes:['2028-9'],units:['mmol/l','meq/l'],lo:23,hi:29,source:'MedlinePlus CMP',url:cmp},
{codes:['3094-0'],units:['mg/dl'],lo:6,hi:20,source:'MedlinePlus CMP',url:cmp},
{codes:['17861-6'],units:['mg/dl'],lo:8.5,hi:10.2,source:'MedlinePlus CMP',url:cmp},
{codes:['1751-7'],units:['g/dl'],lo:3.4,hi:5.4,source:'MedlinePlus CMP',url:cmp},
{codes:['2885-2'],units:['g/dl'],lo:6,hi:8.3,source:'MedlinePlus CMP',url:cmp},
{codes:['1975-2'],units:['mg/dl'],lo:0.1,hi:1.2,source:'MedlinePlus CMP',url:cmp},
{codes:['33914-3','62238-1','98979-8'],units:['ml/min/{1.73_m2}','ml/min/1.73m2','ml/min/1.73m²'],lo:90,source:'National Kidney Foundation: general adult eGFR threshold; declines with age',url:'https://www.kidney.org/kidney-topics/estimated-glomerular-filtration-rate-egfr?page=1'},
{codes:['10230-1','8807-0','18043-0'],units:['%'],lo:55,hi:70,source:'American Heart Association: typical left ventricular ejection fraction',url:'https://www.heart.org/en/health-topics/heart-failure/diagnosing-heart-failure/ejection-fraction-heart-failure-measurement'}
];
function lookup(l,age){
 if(!Number.isFinite(age)||age<18)return null;
 const codes=(l.concept?.coding||[]).filter(x=>x.system==='http://loinc.org').map(x=>x.code);
 const unit=String(l.unit||'').toLowerCase().replace(/\s+/g,'');
 return rules.find(r=>r.codes.some(c=>codes.includes(c))&&r.units.includes(unit))||null;
}
function classify(l,value,recordedFlag,age){
 const valid=Number.isFinite(value),low=Number.isFinite(l.lo),high=Number.isFinite(l.hi);
 const from=(r)=>value<r.lo?'low':value>r.hi?'high':'normal';
 if(!valid)return {flag:'unknown',basis:'No usable numeric result'};
 if(['high','low','normal'].includes(recordedFlag))return {flag:recordedFlag,basis:'Recorded laboratory interpretation'};
 if(low||high)return {flag:from(l),basis:'Recorded numeric reference limit(s)'};
 if(l.suppressFallback)return {flag:'unknown',basis:'No applicable laboratory range'};
 const fallback=lookup(l,age);
 if(!fallback)return {flag:'unknown',basis:'No applicable reference range'};
 return {flag:from(fallback),basis:'General adult reference (not supplied by laboratory)',reference:[Number.isFinite(fallback.lo)?'≥ '+fallback.lo:'',Number.isFinite(fallback.hi)?'≤ '+fallback.hi:''].filter(Boolean).join('; '),source:fallback.source,url:fallback.url};
}
// Education only. These values never determine a timeline marker or a personal goal.
const cholesterolGuide = [
 {codes:['2089-1','18262-6','13457-7','43396-1'],names:['ldl','ldl cholesterol'],text:'Below 100 mg/dL is a general benchmark. Your LDL goal may be lower based on your heart risk.'},
 {codes:['2093-3'],names:['total cholesterol','cholesterol total','cholesterol'],text:'Below 200 mg/dL is a general benchmark.'},
 {codes:['2085-9'],names:['hdl','hdl cholesterol'],text:'60 mg/dL or higher is considered best. Below 40 mg/dL in men or 50 mg/dL in women is considered low.'},
 {codes:['2571-8','14927-8'],names:['triglycerides','triglyceride'],text:'Below 150 mg/dL is the general benchmark.',triglycerides:true}
];
function lipidGuidance(lab){
 const codes=(lab.concept?.coding||[]).filter(c=>c.system==='http://loinc.org').map(c=>c.code);
 const name=String(lab.name||'').trim().toLowerCase();
 const item=cholesterolGuide.find(entry=>codes.length
   ? entry.codes.some(code=>codes.includes(code))
   : entry.names.includes(name));
 if(!item)return [];
 return [
   ['General adult guidance',item.text],
   ['About this guidance','These are general benchmarks. Your lab’s range or your personal goal may differ.'],
   ['Guidance source',item.triglycerides?'https://medlineplus.gov/triglycerides.html':'https://medlineplus.gov/lab-tests/cholesterol-levels/']
 ];
}
root.HTT_CLINICAL_REFERENCE={lookup,classify,rules,lipidGuidance};
})(window);
