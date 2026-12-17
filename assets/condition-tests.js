/* Condition-specific starter display suggestions, NOT orders, recommendations,
 * documented indications, or a completeness assessment. Match only actual
 * patient resources with recognized coding systems. Keep original names,
 * dates, values, statuses and source records. No external runtime calls.
 * Sources for the examples are maintained with each condition rule below. */
(function(root) {
  'use strict';
  const L='http://loinc.org', S='http://snomed.info/sct', I='http://hl7.org/fhir/sid/icd-10-cm';
  const norm=s=>(s||'').replace(/^https:/,'http:').replace(/\/$/,'');
  const split=s=>s?s.split(' '):[];
  const lab=(label,loinc)=>({label,loinc:split(loinc),snomed:[]});
  const study=(label,snomed='',loinc='',pattern)=>({label,snomed:split(snomed),loinc:split(loinc),pattern});
  const tests={
    a1c:lab('A1c','4548-4 17856-6 59261-8'),
    glucose:lab('Blood glucose','2339-0 2345-7 1558-6 14771-0'),
    egfr:lab('Kidney function (eGFR)','33914-3 48642-3 48643-1 62238-1 98979-8 98980-6 77147-7'),
    creat:lab('Creatinine','2160-0 38483-4'),
    uacr:lab('Urine albumin/creatinine ratio','14959-1 9318-7'),
    potassium:lab('Potassium','2823-3 6298-4'),
    bp:lab('Blood pressure','8480-6 8462-4'),
    lipids:lab('Cholesterol panel','2093-3 2085-9 2089-1 18262-6 13457-7 2571-8 43396-1'),
    bnp:lab('BNP / NT-proBNP','30934-4 33762-6 71425-3'),
    lvef:lab('Heart pumping (ejection fraction)','10230-1 8807-0'),
    tsh:lab('TSH','3016-3 11579-0'),
    ft4:lab('Free T4','3024-7'),
    oxygen:lab('Oxygen saturation','59408-5 2708-6'),
    lung:lab('Lung function (FEV1, FVC, peak flow)','20150-9 19870-5 19926-5 33452-4'),
    inflammation:lab('Inflammation (CRP, ESR)','1988-5 30522-7 4537-7 30341-2'),
    anemia:lab('Blood counts (hemoglobin, hematocrit, MCV)','718-7 4544-3 787-2'),
    bloodCount:lab('Blood counts (white cells and platelets)','6690-2 777-3 26515-7'),
    liver:lab('Liver enzymes (ALT, AST)','1742-6 1920-8'),
    ferritin:lab('Ferritin','2276-4'),
    phq:lab('Depression score (PHQ-9)','44261-6 89204-2'),
    cea:lab('CEA','2039-6'),
    psa:lab('PSA','2857-1'),
    retinal:study('Diabetic retinal examination','722161008','','\\bdiabetic retinal (?:eye )?exam'),
    ecg:study('Electrocardiogram (ECG)','29303009 164847006','11524-6','\\belectrocardiogra(?:m|ph)'),
    echo:study('Echocardiogram','40701008 433236007','34552-0','\\bechocardiogra(?:m|ph)'),
    coronary:study('Coronary angiography / intervention','33367005 415070008','','(?:angiograph(?:y|ic) of coronary|coronary angiogra|percutaneous coronary intervention)'),
    stress:study('Cardiac stress test','','','\\b(?:cardiac|exercise) stress test\\b'),
    spirometry:study('Spirometry / lung function testing','23426006','','\\b(?:spirometry|measurement of respiratory function|pulmonary function test)\\b'),
    chest:study('Chest X-ray','399208008','','\\b(?:plain )?x-ray of chest\\b|\\bchest (?:x-ray|radiograph)\\b'),
    renal:study('Kidney imaging','','','\\b(?:renal|kidney) ultrasound\\b|\\bultrasound of (?:the )?kidneys?\\b'),
    dialysis:study('Dialysis','265764009','','\\b(?:renal dialysis|hemodialysis|peritoneal dialysis)\\b'),
    transplant:study('Kidney transplant','70536003','','\\b(?:transplant of kidney|kidney transplantation)\\b'),
    colonoscopy:study('Colonoscopy','73761001 446745002','','\\bcolonoscopy\\b'),
    chemo:study('Chemotherapy / radiation treatment','703423002','','\\bcombined chemotherapy and radiation therapy\\b'),
    colonImaging:study('Abdominal or pelvic CT','','72254-6','\\b(?:ct|computed tomography) (?:scan )?(?:of )?(?:the )?(?:abdomen|abdominal|pelvis)\\b|\\b(?:abdomen|abdominal|pelvic) (?:ct|computed tomography)\\b'),
    dxa:study('Bone density scan (DXA)','','','\\b(?:bone (?:mineral )?density|bone densitometry|dual.energy x.ray absorptiometry|dexa|dxa)\\b'),
    knee:study('Knee imaging','','','\\b(?:x-ray|radiograph|mri|magnetic resonance imaging) of (?:the )?(?:left |right )?knee\\b|\\bknee (?:x-ray|radiograph|mri)\\b'),
    hip:study('Hip imaging','','','\\b(?:x-ray|radiograph|mri|magnetic resonance imaging) of (?:the )?(?:left |right )?hip\\b|\\bhip (?:x-ray|radiograph|mri)\\b'),
    hand:study('Hand imaging','','','\\b(?:x-ray|radiograph|mri|magnetic resonance imaging) of (?:the )?(?:left |right )?hand\\b|\\bhand (?:x-ray|radiograph|mri)\\b')
  };
  const ada='https://diabetesjournals.org/care/article/49/Supplement_1/S246/163914/11-Chronic-Kidney-Disease-and-Risk-Management';
  const adaGeneral='https://diabetesjournals.org/care/article/49/Supplement_1/S77/163931/5-Facilitating-Positive-Health-Behaviors-and';
  const bp='https://www.ahajournals.org/doi/10.1161/CIR.0000000000001356';
  const hf='https://www.acc.org/latest-in-cardiology/ten-points-to-remember/2021/08/29/18/05/2021-esc-guidelines-for-hf-esc-2021';
  const renal='https://www.kidney.org/kidney-failure-risk-factor-estimated-glomerular-filtration-rate-egfr';
  const coronary='https://www.heart.org/en/health-topics/heart-attack/diagnosing-a-heart-attack';
  const oa='https://www.arthritis.org/diseases/osteoarthritis';
  const rules=[
    {sct:'44054006 46635009',icd:/^E(?:10|11)(?:\.|$)/,labs:'a1c glucose egfr uacr creat',studies:'retinal',sources:[ada,adaGeneral]},
    {sct:'15777000 714628002',icd:/^R73\.03$/,labs:'a1c glucose',sources:[adaGeneral]},
    {sct:'38341003 59621000',icd:/^I10(?:\.|$)/,labs:'bp creat potassium egfr uacr',studies:'ecg',sources:[bp]},
    {sct:'53741008 414545008 22298006 401303003 401314000',icd:/^I(?:20|21|22|25)(?:\.|$)/,labs:'lipids',studies:'ecg echo coronary stress',sources:[coronary,'https://www.heart.org/en/health-topics/heart-attack/diagnosing-a-heart-attack/exercise-stress-test','https://www.heart.org/en/health-topics/cholesterol/how-to-get-your-cholesterol-tested']},
    {sct:'88805009 84114007',icd:/^I50(?:\.|$)/,labs:'bnp lvef creat potassium egfr',studies:'echo ecg chest',sources:[hf]},
    {sct:'431855005 431856006 433144002 431857002 433146009 127013003 90781000119102 157141000119108',icd:/^N18(?:\.|$)/,labs:'egfr creat uacr potassium',studies:'renal',sources:[renal,ada]},
    {sct:'431857002 433146009',icd:/^N18\.(?:4|5|6)$/,labs:'',studies:'dialysis transplant',onlyRecordedStudies:true,sources:['https://www.kidney.org/kidney-topics/choosing-treatment-kidney-failure']},
    {sct:'195967001 233678006',icd:/^J45(?:\.|$)/,labs:'lung',studies:'spirometry',sources:['https://www.lung.org/lung-health-diseases/lung-disease-lookup/asthma/symptoms-diagnosis/how-is-asthma-diagnosed']},
    {sct:'185086009 13645005',icd:/^J44(?:\.|$)/,labs:'lung oxygen',studies:'spirometry chest',sources:['https://www.lung.org/lung-health-diseases/lung-disease-lookup/copd/symptoms-diagnosis/diagnosing']},
    {sct:'55822004 302870006',icd:/^E78(?:\.|$)/,labs:'lipids',sources:['https://www.heart.org/en/health-topics/cholesterol/how-to-get-your-cholesterol-tested']},
    {sct:'83664006',icd:/^E03(?:\.|$)/,labs:'tsh ft4',sources:['https://www.thyroid.org/hypothyroidism/']},
    {sct:'49436004',icd:/^I48(?:\.|$)/,labs:'tsh',studies:'ecg echo',sources:['https://www.heart.org/en/health-topics/atrial-fibrillation/treatment-and-prevention-of-atrial-fibrillation/afib-diagnosis']},
    {sct:'69896004',icd:/^M0[56](?:\.|$)/,labs:'inflammation liver anemia bloodCount',sources:['https://www.arthritis.org/diseases/rheumatoid-arthritis']},
    {sct:'64859006',icd:/^M8[01](?:\.|$)/,studies:'dxa',sources:['https://www.bonehealthandosteoporosis.org/patients/diagnosis-information/']},
    {sct:'239873007',icd:/^M17(?:\.|$)/,studies:'knee',sources:[oa]},
    {sct:'239872002',icd:/^M16(?:\.|$)/,studies:'hip',sources:[oa]},
    {sct:'201834006',icd:/^M18(?:\.|$)/,studies:'hand',sources:[oa]},
    {sct:'370143000',icd:/^F3[23](?:\.|$)/,labs:'phq',sources:['https://www.healthquality.va.gov/guidelines/MH/mdd/']},
    {sct:'271737000',icd:/^D(?:50|63|64)(?:\.|$)/,labs:'anemia ferritin',sources:['https://www.niddk.nih.gov/health-information/blood-diseases/anemia-inflammation-chronic-disease']},
    {sct:'94260004',icd:/^C(?:18|19|20|78\.5)(?:\.|$)/,labs:'cea',studies:'colonoscopy colonImaging chemo',sources:['https://www.cancer.org/cancer/types/colon-rectal-cancer/after-treatment/living.html','https://www.cancer.gov/types/colorectal/patient/colon-treatment-pdq']},
    {sct:'126906006',icd:/^C61(?:\.|$)/,labs:'psa',sources:['https://www.cancer.org/cancer/types/prostate-cancer/after-treatment.html']}
  ];
  function matchesCondition(rule,records) {
    return records.some(r=>(r?.code?.coding||[]).some(c=>c.code && ((norm(c.system)===S && split(rule.sct).includes(c.code)) || (norm(c.system)===I && rule.icd.test(c.code.toUpperCase())))));
  }
  function matchesTest(test,concept,allowDisplay=false) {
    return (concept?.coding||[]).some(c=>{
      if(!c.code) return false;
      const sys=norm(c.system);
      if(sys!==L && sys!==S) return false;
      if((sys===L?test.loinc:test.snomed).includes(c.code)) return true;
      return !!(allowDisplay && test.pattern && new RegExp(test.pattern,'i').test(c.display||concept.text||''));
    });
  }
  function suggestions(records,labs,entries) {
    const matched=rules.filter(r=>matchesCondition(r,records));
    const labIds=[...new Set(matched.flatMap(r=>split(r.labs)))];
    const studyIds=[...new Set(matched.flatMap(r=>split(r.studies)))];
    const keys=[], names=[], groups=[];
    for(const id of labIds) {
      const t=tests[id]; if(!t) continue;
      names.push(t.label);
      for(const l of labs) if(matchesTest(t,l.concept)) keys.push(l.key);
    }
    for(const id of studyIds) {
      const t=tests[id];if(!t) continue;
      const related=[...new Map(entries.filter(e=>(e.kind==='Procedure'?e.sourceStatus==='completed':e.kind==='DiagnosticReport'&&['final','amended','corrected','appended'].includes(e.sourceStatus)) && (matchesTest(t,e.concept,true) || (!(e.concept?.coding||[]).some(c=>c.code) && ((id==='echo' && /^echocardiogram$/i.test((e.concept?.text||e.name||'').trim())) || (id==='chest' && /^chest x-ray$/i.test((e.concept?.text||e.name||'').trim())))))).map(e=>[e.id,e])).values()];
      if(related.length || matched.some(r=>!r.onlyRecordedStudies && split(r.studies).includes(id))) names.push(t.label);
      if(related.length) groups.push({key:id,label:t.label,entries:related});
    }
    return {labKeys:[...new Set(keys)],groups,guide:[...new Set(names)],sources:[...new Set(matched.flatMap(r=>r.sources))]};
  }
  const api={suggestions};
  if(typeof module!=='undefined' && module.exports) module.exports=api; else root.HTT_CONDITION_TESTS=api;
})(typeof window==='undefined'?globalThis:window);
