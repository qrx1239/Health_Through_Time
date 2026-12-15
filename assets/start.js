(function () {
  'use strict';
  const node = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const types = ['Condition', 'MedicationRequest', 'MedicationDispense', 'MedicationAdministration', 'AllergyIntolerance', 'Observation', 'Encounter', 'Immunization', 'Procedure', 'DiagnosticReport'];
  const status = text => { node('session-status').hidden = false; node('session-status').textContent = text; };
  window.HTT_SIGN_OUT = function () {
    // This clears the local sandbox app session. It does not log out the remote EHR.
    sessionStorage.clear();
    location.href = './';
  };
  node('record-signout').addEventListener('click', window.HTT_SIGN_OUT);
  async function mount() {
    const response = await fetch('./assets/app-template.json?v=visit-milestone-panels');
    if (!response.ok) throw new Error('The timeline could not be loaded.');
    const tree = await response.json();
    window.HTT_MOUNT(tree);
    node('app').hidden = false;
    node('welcome').hidden = true;
    node('record-tools').hidden = true;
    if (!window.HTT_RECORD) {
      node('record-tools').querySelector('a').hidden = true;
      node('load-details').hidden = true;
      node('record-signout').textContent = 'Back to sign-in';
    }
  }
  function featureEleanorConditions(record, patient, records) {
    if (!record.patientData.syntheticDemo) return;
    const prefixes = {'eds-complex-care-patient':'eds-complex-care-', 'htt-complex-care-patient':'htt-complex-care-'};
    const prefix = prefixes[patient.id];
    if (!prefix) return;
    const data = record.patientData;
    const preferred = [3,4].map(id => data.conditionAliases['condition-' + prefix + id])
      .map(key => data.conds.find(c => c.key === key)).filter(Boolean);
    record.conditionOrder = preferred.map(c => c.key);
    record.featuredCondition = record.conditionOrder[0];
    const firstOrder = med => (records.MedicationRequest || []).filter(order => order.medicationCodeableConcept?.text === med.name)
      .map(order => order.authoredOn).filter(Boolean).sort()[0] || '9999';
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
  async function start() {
    try {
      if (params.get('case') === 'eleanor') {
        const response = await fetch('./assets/cases/eleanor.json?v=hf-story');
        if (!response.ok) throw new Error('Eleanor’s sample history could not be loaded.');
        const bundle = await response.json();
        const records = {};
        for (const {resource} of bundle.entry) (records[resource.resourceType] ||= []).push(resource);
        const patient = records.Patient[0];
        const record = HTT_FHIR.mapRecord(patient, records, 'eleanor-classroom', new Date('2026-12-14T12:00:00Z'));
        record.isClassroomFile = true;
        featureEleanorConditions(record, patient, records);
        record.unavailable = [];
        record.availabilityMessages = ['Fictional patient history for this classroom demonstration.'];
        window.HTT_RECORD = record;
        await mount();
        return;
      }
      if (params.get('demo') === '1') { await mount(); return; }
      if (!window.FHIR?.oauth2) throw new Error('The sign-in service could not load. Refresh the page and try again.');
      let client;
      try { client = await FHIR.oauth2.ready(); }
      catch (error) {
        if (['code','error','state'].some(key => params.has(key))) throw new Error('Sign-in could not be completed. Please select Sign in to try again.');
        status('');
        return;
      }
      if (!client.patient?.id) throw new Error('No patient was selected. Start a new sign-in.');
      status('Loading your sandbox records…');
      const patient = await client.patient.read();
      if (!patient?.id || patient.id !== client.patient.id) throw new Error('The patient record did not match the selected patient. Please sign in again.');
      const records = {}, messages = [], medicationIncludes = new Map();
      const results = await Promise.allSettled(types.map(async type => {
        const query = new URLSearchParams({patient: client.patient.id, _count: '100'});
        if (type === 'MedicationRequest' || type === 'MedicationDispense' || type === 'MedicationAdministration') query.set('_include', type+':medication');
        let result;
        try { result=await client.request(type+'?'+query,{flat:true,pageLimit:0}); }
        catch(error){if(!query.has('_include'))throw error;query.delete('_include');result=await client.request(type+'?'+query,{flat:true,pageLimit:0});}
        if (!Array.isArray(result)) throw new Error('Unexpected search response');
        records[type] = result.filter(r => r.resourceType === type && HTT_FHIR.belongs(r, patient.id));
        if (type === 'MedicationRequest' || type === 'MedicationDispense' || type === 'MedicationAdministration') for(const m of result.filter(r=>r.resourceType==='Medication'&&r.id)) medicationIncludes.set(m.id,m);
        return records[type].length;
      }));
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') messages.push(types[i] + ': ' + r.value + ' records returned.');
        else { records[types[i]] = []; messages.push(types[i] + ': unavailable or access not granted.'); }
      });
      records.Medication=[...medicationIncludes.values()];
      window.HTT_RECORD = HTT_FHIR.mapRecord(patient, records, client.state?.serverUrl || 'sandbox');
      featureEleanorConditions(HTT_RECORD, patient, records);
      HTT_RECORD.shareIdentity = {name: HTT_RECORD.patientData.label, birthDate: patient.birthDate || '', synthetic: !!HTT_RECORD.patientData.syntheticDemo && /^https:\/\/(?:r4\.smarthealthit\.org(?:\/|$)|launch\.smarthealthit\.org\/v\/r4\/sim\/[^/?#]+\/fhir\/?$)/i.test(client.state?.serverUrl || '')};
      HTT_RECORD.unavailable = types.filter((type, i) => results[i].status === 'rejected');
      if (HTT_RECORD.unavailable.length) node('load-details').open = true;
      messages.push(...HTT_RECORD.warnings);
      HTT_RECORD.retrievedAt = new Date().toISOString();
      HTT_RECORD.availabilityMessages = messages.slice();
      for (const text of messages) { const li = document.createElement('li'); li.textContent = text; node('load-status').append(li); }
      // Remove the OAuth callback parameters after the client has stored its session.
      if (params.has('code') || params.has('state')) history.replaceState(null, '', location.pathname);
      await mount();
    } catch (error) {
      status('');
      node('session-error').textContent = error.message || 'The timeline could not be loaded.';
      node('session-error').hidden = false;
      node('app').hidden = true;
      node('welcome').hidden = false;
    }
  }
  start();
})();
