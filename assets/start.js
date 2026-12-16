(function () {
  'use strict';
  const node = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const types = ['Condition', 'MedicationRequest', 'MedicationStatement', 'MedicationDispense', 'MedicationAdministration', 'AllergyIntolerance', 'Observation', 'Encounter', 'Immunization', 'Procedure', 'DiagnosticReport'];
  const status = text => { node('session-status').hidden = false; node('session-status').textContent = text; };
  node('record-signout').addEventListener('click', window.HTT_SIGN_OUT);
  async function mount() {
    const response = await fetch('./assets/app-template.json?v=record-gaps1');
    if (!response.ok) throw new Error('The timeline could not be loaded.');
    const tree = await response.json();
    if(window.HTT_PRIVACY.ended || window.HTT_PRIVACY.expired)return;
    window.HTT_MOUNT(tree);
    node('app').hidden = false;
    node('welcome').hidden = true;
    node('record-tools').hidden = true;
  }
  function addTeachingLabGuides(data, patient) {
    if (!data.syntheticDemo) return;
    const complexCare = window.HTT_SOURCES?.teachingCase(patient);
    const sample = patient.identifier.some(id =>
      id.system === 'https://health-through-time.example/synthetic' &&
      ((id.value === 'specialty-ra' && patient.id === 'htt-specialty-ra-patient') ||
       (id.value === 'oncology-crc' && patient.id === 'htt-onc-crc-patient')));
    if (!complexCare && !sample) return;

    // Connect only final points within an existing series. Missing method or
    // performer still rules out clinical comparisons and trend summaries.
    for (const lab of data.labs) {
      if (lab.isolated || !lab.unit || !lab.vals.every(v => v[5] === 'final')) continue;
      lab.demoLine = lab.noTrend && lab.missingContext && lab.vals.length > 1;
      if (!complexCare || lab.suppressFallback || lab.lo != null || lab.hi != null ||
          !lab.vals.every(v => v[0] - data.birthYear > 18 && v[0] - data.birthYear < 75)) continue;
      // This fixture has a mislabeled LOINC code. Never map that code to EF globally.
      if (lab.code==='33878-0' && lab.concept?.text==='Left ventricular ejection fraction' && lab.unit==='%')
        lab.demoGuide = 'ef';
      if (lab.code==='33762-6' && lab.concept?.text==='NT-proBNP' && lab.unit==='pg/mL')
        lab.demoGuide = 'nt';
    }
  }
  function featureEleanorConditions(record, patient) {
    if (!record.patientData.syntheticDemo) return;
    const prefixes = {'eds-complex-care-patient':'eds-complex-care-', 'htt-complex-care-patient':'htt-complex-care-'};
    const prefix = prefixes[patient.id];
    if (!prefix) return;
    const data = record.patientData;
    const preferred = [3,4].map(id => data.conditionAliases['condition-' + prefix + id])
      .map(key => data.conds.find(c => c.key === key)).filter(Boolean);
    record.conditionOrder = preferred.map(c => c.key);
    record.featuredCondition = record.conditionOrder[0];
    const ordersByName = new Map(data.conds.flatMap(c => c.meds).filter(m => !m.ref).map(m => [m.name, m.sourceOrders]));
    const firstOrder = med => (ordersByName.get(med.name) || [])
      .map(order => order.resource.authoredOn).filter(Boolean).sort()[0] || '9999';
    for (const condition of preferred) condition.meds.sort((a,b) => firstOrder(a).localeCompare(firstOrder(b)));
    const heart = preferred.find(c => c.key === data.conditionAliases['condition-' + prefix + '3']);
    if (!heart) return;
    const visits = new Map([...data.acute.map(e=>['Encounter/'+e.id.slice('encounter-'.length),e]), ...data.otherVisits.map(e=>[e.id,e])]);
    for (const event of heart.history.filter(e=>e.kind==='assessment')) {
      for (const entry of event.entries) {
        for (const reference of entry.evidence || []) {
          const visit = visits.get(reference);
          if (!visit) continue;
          const start = visit.visitStart || visit.date, end = visit.visitEnd || start;
          if (entry.date < start || entry.date > end) continue;
          (visit.careNotes ||= []).push([entry.date,entry.detail]);
        }
      }
    }
  }
  // Handle authorization failures before optional includes or partial searches can mask them.
  async function fhirRead(request) {
    const privacy=window.HTT_PRIVACY;
    if(privacy.ended || privacy.expired)throw Error('Session unavailable');
    try {
      const result=await request();
      if(privacy.ended || privacy.expired)throw Error('Session changed');
      return result;
    } catch(error) {
      if(Number(error?.status ?? error?.response?.status)===401)privacy.expire();
      throw error;
    }
  }
  async function readSnapshot(client,expectedId,server) {
      const patient = await fhirRead(()=>client.patient.read());
      if (!patient?.id || patient.id !== client.patient.id) throw new Error('The patient record did not match the selected patient. Please sign in again.');
      if(patient.id!==expectedId || client.state?.serverUrl!==server)throw Error('Record context changed');
      const records = {}, messages = [], medicationIncludes = new Map();
      const results = await Promise.allSettled(types.map(async type => {
        const query = new URLSearchParams({patient: client.patient.id, _count: '100'});
        if (type === 'MedicationRequest' || type === 'MedicationStatement' || type === 'MedicationDispense' || type === 'MedicationAdministration') query.set('_include', type+':medication');
        const search=()=>fhirRead(()=>client.request(type+'?'+query,{flat:true,pageLimit:0}));
        let result;
        try { result=await search(); }
        catch(error){
          if(window.HTT_PRIVACY.expired || !query.has('_include'))throw error;
          query.delete('_include');
          result=await search();
        }
        if (!Array.isArray(result)) throw new Error('Unexpected search response');
        records[type] = result.filter(r => r.resourceType === type && HTT_FHIR.belongs(r, patient.id)
          && (type !== 'MedicationRequest' || r.status !== 'draft'));
        if (type === 'MedicationRequest' || type === 'MedicationStatement' || type === 'MedicationDispense' || type === 'MedicationAdministration') for(const m of result.filter(r=>r.resourceType==='Medication'&&r.id)) medicationIncludes.set(m.id,m);
        return records[type].length;
      }));
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') messages.push(types[i] + ': ' + r.value + ' records returned.');
        else { records[types[i]] = []; messages.push(types[i] + ': unavailable or access not granted.'); }
      });
      if(window.HTT_PRIVACY.ended || window.HTT_PRIVACY.expired || client.patient.id!==expectedId || server!==client.state?.serverUrl)throw Error("Session changed");
      records.Medication=[...medicationIncludes.values()];
      const snapshot = HTT_FHIR.mapRecord(patient, records, client.state?.serverUrl || 'sandbox');
      addTeachingLabGuides(snapshot.patientData, patient);
      featureEleanorConditions(snapshot, patient);
      snapshot.shareIdentity = {name: snapshot.patientData.label, birthDate: patient.birthDate || '', synthetic: window.HTT_PRIVACY.canShare(client,patient)};
      snapshot.sourceName='SMART FHIR sandbox';
      if(snapshot.shareIdentity.synthetic && window.HTT_SOURCES?.teachingCase(patient)){
        const sources=window.HTT_SOURCES;
        sources.remember(snapshot,patient);
        snapshot.verifyPatient=async()=>{
          const current=await fhirRead(()=>client.patient.read());
          if(window.HTT_PRIVACY.ended)throw Error('Session ended');
          try{
            if(client.state?.serverUrl!==server||!window.HTT_PRIVACY.canShare(client,current))throw sources.mismatch();
            sources.checkCurrent(snapshot,current);
          }catch(error){
            window.HTT_SIGN_OUT();
            throw error;
          }
          return current;
        };
        snapshot.loadExample=async()=>{
          const current=await snapshot.verifyPatient();
          if(window.HTT_PRIVACY.ended)throw Error('Session ended');
          const sample=await sources.example(current);
          sample.reload=snapshot.loadExample;
          return sample;
        };
      }
      snapshot.unavailable = types.filter((type, i) => results[i].status === 'rejected');
      snapshot.noSections=snapshot.unavailable.length===types.length;
      messages.push(...snapshot.warnings);
      snapshot.retrievedAt = new Date().toISOString();
      snapshot.availabilityMessages = messages.slice();
      snapshot.reload=async()=>{
        if(snapshot.verifyPatient)await snapshot.verifyPatient();
        return readSnapshot(client,expectedId,server);
      };
      return snapshot;
  }
  async function start() {
    if(window.HTT_PRIVACY.signedOutPage())return;
    node('welcome-privacy').hidden = false;
    try {
      if (!window.FHIR?.oauth2) throw new Error('The sign-in service could not load. Refresh the page and try again.');
      let client;
      try { client = await FHIR.oauth2.ready(); }
      catch (error) {
        window.HTT_PRIVACY.begin(null);
        if(window.HTT_PRIVACY.expired || window.HTT_PRIVACY.ended)return;
        if (['code','error','state'].some(key => params.has(key))) throw new Error('Sign-in could not be completed. Please select Sign in to try again.');
        status('');
        return;
      }
      if (!client.patient?.id) throw new Error('No patient was selected. Start a new sign-in.');
      if(!window.HTT_PRIVACY.begin(client))return;
      status('Loading your sandbox records…');
      const snapshot=await readSnapshot(client,client.patient.id,client.state?.serverUrl);
      if(window.HTT_PRIVACY.ended || window.HTT_PRIVACY.expired)return;
      window.HTT_RECORD=snapshot;
      if(snapshot.unavailable.length)node('load-details').open=true;
      const messages=snapshot.availabilityMessages;
      for (const text of messages) { const li = document.createElement('li'); li.textContent = text; node('load-status').append(li); }
      // Remove the OAuth callback parameters after the client has stored its session.
      if (params.has('code') || params.has('state')) history.replaceState(null, '', location.pathname);
      await mount();
    } catch (error) {
      if(window.HTT_PRIVACY.ended || window.HTT_PRIVACY.expired)return;
      status('');
      node('session-error').textContent = error.message || 'The timeline could not be loaded.';
      node('session-error').hidden = false;
      node('app').hidden = true;
      node('welcome').hidden = false;
    }
  }
  start();
})();
