// Each source has a separate patient context and resource namespace.
// The packaged example is available only for the designated teaching case.
(function(root) {
  'use strict';
  const system='https://health-through-time.example/synthetic';
  const types=['Condition','MedicationRequest','MedicationDispense','MedicationAdministration','AllergyIntolerance','Observation','Encounter','Immunization','Procedure','DiagnosticReport'];
  function identity(patient) {
    const ids=(patient?.identifier||[]).filter(i=>i.system===system && i.value);
    if(ids.length!==1 || !patient.birthDate || !patient.id)return null;
    return {id:ids[0].value,birthDate:patient.birthDate};
  }
  function matches(a,b) {
    const x=identity(a),y=identity(b);
    return !!x && !!y && x.id===y.id && x.birthDate===y.birthDate;
  }
  // A second SMART client must already have its own authorization.
  // A patient ID alone is local to its server and cannot link two charts.
  async function read(primary,client,name) {
    const patient=await client.patient.read();
    if(!matches(primary,patient) || !root.HTT_PRIVACY.canShare(client,patient))
      throw Error('The second record could not be matched to this sample patient.');
    const records={},unavailable=[],included=new Map();
    await Promise.all(types.map(async type=>{
      const params=new URLSearchParams({patient:patient.id,_count:'100'});
      if(/^Medication/.test(type))params.set('_include',type+':medication');
      const request=()=>client.request(type+'?'+params,{flat:true,pageLimit:0});
      try{
        let rows;
        try{rows=await request();}catch(e){
          if(!params.has('_include'))throw e;
          params.delete('_include');rows=await request();
        }
        if(!Array.isArray(rows))throw Error('Unexpected response');
        records[type]=rows.filter(r=>r.resourceType===type && root.HTT_FHIR.belongs(r,patient.id));
        for(const r of rows)if(r.resourceType==='Medication'&&r.id)included.set(r.id,r);
      }catch(_){unavailable.push(type);records[type]=[];}
    }));
    if(unavailable.length===types.length)throw Error('The second system did not return any accessible sections.');
    records.Medication=Array.from(included.values());
    return makeRecord(patient,records,name,client.state.serverUrl,unavailable);
  }
  function makeRecord(patient,records,name,server,unavailable) {
    const record=root.HTT_FHIR.mapRecord(patient,records,server);
    record.sourceName=name;
    record.retrievedAt=new Date().toISOString();
    record.unavailable=unavailable;
    record.availabilityMessages=types.map(type=>unavailable.includes(type)?type+': unavailable.':type+': '+(records[type]?.length||0)+' records returned.');
    record.shareIdentity={name:record.patientData.label,birthDate:patient.birthDate,synthetic:true};
    return record;
  }
  function teachingCase(patient) {
    const i=identity(patient);
    return i?.id==='complex-care' && i.birthDate==='1958-04-12' &&
      ['eds-complex-care-patient','htt-complex-care-patient'].includes(patient.id);
  }
  async function example(primary) {
    if(!teachingCase(primary))throw Error('The sample clinic is only available for the teaching case.');
    const response=await fetch('./assets/cases/riverbend.json?v=1');
    if(!response.ok)throw Error('The sample clinic could not be loaded.');
    const bundle=await response.json();
    if(bundle?.resourceType!=='Bundle'||bundle.type!=='collection')throw Error('Invalid sample record.');
    const resources=bundle.entry.map(e=>e.resource),patients=resources.filter(r=>r.resourceType==='Patient');
    if(patients.length!==1||!matches(primary,patients[0]))throw Error('The sample patients do not match.');
    const patient=patients[0], records={};
    for(const r of resources){
      if(r.resourceType==='Patient')continue;
      if(!types.includes(r.resourceType)||(r.subject||r.patient)?.reference!=='Patient/'+patient.id)throw Error('Unexpected patient reference.');
      (records[r.resourceType] ||= []).push(r);
    }
    return makeRecord(patient,records,'Riverbend Clinic (sample)','urn:htt:riverbend',types.filter(t=>!records[t]));
  }
  function stamp(record){
    return record.sourceName+' · Retrieved '+new Date(record.retrievedAt).toLocaleDateString('en-US',{month:'2-digit',day:'2-digit',year:'numeric'});
  }
  function markOverlap(sections) {
    const medications=sections.filter(s=>s.kind==='meds');
    if(medications.length<2)return;
    const key=name=>name.toLowerCase().replace(/\s+\d+(?:\.\d+)?\s*(?:mg|mcg|g|units?)\b.*$/i,'').trim();
    for(const s of medications)for(const row of s.rows){
      const drug=key(row.name);
      if(drug && !['medication','medication name not supplied','unknown'].includes(drug) &&
        medications.some(other=>other!==s && other.rows.some(r=>key(r.name)===drug)))
        row.reviewReason=[row.reviewReason,'Listed by both sources. Review the orders together.'].filter(Boolean).join(' ');
    }
  }
  root.HTT_SOURCES={read,example,teachingCase,matches,stamp,markOverlap};
})(window);
