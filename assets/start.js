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
    const response = await fetch('./assets/app-template.json?v=instructions-before-banners');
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
  async function start() {
    try {
      if (params.get('demo') === '1') { await mount(); return; }
      if (!window.FHIR?.oauth2) throw new Error('The sign-in service could not load. Refresh to try again, or use the sample preview.');
      let client;
      try { client = await FHIR.oauth2.ready(); }
      catch (error) {
        if (['code','error','state'].some(key => params.has(key))) throw new Error('Sign-in could not be completed. Please select Sign in to try again.');
        status('Classroom sandbox · Sign in or preview a fictional patient.');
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
      status('Choose Sign in to try again, or open the sample preview.');
      node('session-error').textContent = error.message || 'The timeline could not be loaded.';
      node('session-error').hidden = false;
      node('app').hidden = true;
      node('welcome').hidden = false;
    }
  }
  // Convert a single-patient FHIR export to the existing timeline model in browser memory.
  function importBundle(bundle) {
    if (bundle?.resourceType !== 'Bundle' || !Array.isArray(bundle.entry)) {
      throw new Error('Choose a FHIR JSON Bundle.');
    }
    const resources = bundle.entry.map(entry => entry?.resource).filter(Boolean);
    const patients = resources.filter(resource => resource.resourceType === 'Patient');
    if (patients.length !== 1 || !patients[0].id) {
      throw new Error('The export must contain exactly one patient with an ID.');
    }
    const [patient] = patients;
    const records = Object.fromEntries(types.map(type => [
      type, resources.filter(resource => resource.resourceType === type && HTT_FHIR.belongs(resource, patient.id))
    ]));
    const record = HTT_FHIR.mapRecord(patient, records, 'local-export');
    record.shareIdentity = { name: record.patientData.label, birthDate: patient.birthDate || '', synthetic: false };
    record.retrievedAt = new Date().toISOString();
    record.availabilityMessages = types.map(type => type + ': ' + records[type].length + ' records in the local export.');
    return record;
  }

  // Read the selected file after a click. No FHIR writes or uploads are used.
  node('local-record-open').addEventListener('click', async () => {
    const button = node('local-record-open');
    const file = node('local-record-file').files[0];
    const error = node('session-error');
    error.hidden = true;
    if (!file) {
      error.textContent = 'Choose a FHIR JSON file first.';
      error.hidden = false;
      return;
    }
    button.disabled = true;
    const priorRecord = window.HTT_RECORD;
    try {
      window.HTT_RECORD = importBundle(JSON.parse(await file.text()));
      await mount();
      node('record-tools').querySelector('a').hidden = true;
      node('record-signout').textContent = 'Close saved record';
      node('record-signout').addEventListener('click', event => {
        event.stopImmediatePropagation();
        location.href = './';
      }, { capture: true, once: true });
    } catch (failure) {
      window.HTT_RECORD = priorRecord;
      error.textContent = failure instanceof SyntaxError ? 'The selected file is not valid JSON.' : failure.message;
      error.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
  start();
})();

