(function () {
  'use strict';
  const node = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const groups = [
    ['Health conditions',['Condition']],
    ['Medications',['MedicationRequest','MedicationStatement','MedicationDispense','MedicationAdministration']],
    ['Allergies',['AllergyIntolerance']],
    ['Lab results and vital signs',['Observation']],
    ['Visits',['Encounter']],
    ['Vaccinations',['Immunization']],
    ['Procedures and test reports',['Procedure','DiagnosticReport']]
  ];
  const types = groups.flatMap(([,resources])=>resources);
  function loading(show) {
    document.documentElement.classList.toggle('htt-loading',show);
    node('welcome').hidden=show;
    node('htt-loading').hidden=!show;
  }
  function progressList(){
    const list=node('htt-load-progress');
    list.replaceChildren();
    const updates=new Map();
    for(const [label,resources] of groups){
      const row=document.createElement('li');
      row.textContent=label+'…';
      list.append(row);
      let completed=0, missing=false;
      for(const type of resources)updates.set(type,ok=>{
        completed++;
        if(!ok)missing=true;
        if(completed===resources.length){
          row.dataset.state=missing?'missing':'done';
          row.textContent=label+(missing?" — Couldn't load"+(resources.length>1?' all records':''):' ✓');
        }else row.textContent=label+'… '+completed+' of '+resources.length;
      });
    }
    return (type,ok)=>updates.get(type)(ok);
  }
  const status = text => { node('session-status').hidden = false; node('session-status').textContent = text; };
  node('record-signout').addEventListener('click', window.HTT_SIGN_OUT);
  async function mount(snapshot,signal) {
    const response = await fetch('./assets/app-template.json?v=groups1',{signal});
    if (!response.ok) throw new Error('The timeline could not be loaded.');
    const tree = await response.json();
    if(signal.aborted || window.HTT_PRIVACY.ended || window.HTT_PRIVACY.expired)return;
    window.HTT_RECORD=snapshot;
    node('load-details').open=!!snapshot.unavailable.length;
    node('load-status').replaceChildren(...snapshot.availabilityMessages.map(text=>{
      const li=document.createElement('li');li.textContent=text;return li;
    }));
    window.HTT_MOUNT(tree);
    node('htt-loading').remove();
    document.documentElement.classList.remove('htt-loading');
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
  async function readSnapshot(client,expectedId,server,signal,progress) {
      const patient = await fhirRead(()=>client.patient.read({signal}));
      if(signal?.aborted)return;
      if (!patient?.id || patient.id !== client.patient.id) throw new Error('The patient record did not match the selected patient. Please sign in again.');
      if(patient.id!==expectedId || client.state?.serverUrl!==server)throw Error('Record context changed');
      const records = {}, messages = [], medicationIncludes = new Map();
      const grantedScope = client.state?.tokenResponse?.scope;
      const notGranted = new Error('Scope not granted');
      const searchType = async type => {
        if (!HTT_FHIR.scopeGranted(grantedScope, type)) throw notGranted;
        const query = new URLSearchParams({patient: client.patient.id, _count: '100'});
        if (type === 'MedicationRequest' || type === 'MedicationStatement' || type === 'MedicationDispense' || type === 'MedicationAdministration') query.set('_include', type+':medication');
        const search=()=>fhirRead(()=>client.request({url:type+'?'+query,signal},{flat:true,pageLimit:0}));
        let result;
        try { result=await search(); }
        catch(error){
          if(signal?.aborted || window.HTT_PRIVACY.expired || !query.has('_include'))throw error;
          query.delete('_include');
          result=await search();
        }
        if (!Array.isArray(result)) throw new Error('Unexpected search response');
        records[type] = result.filter(r => r.resourceType === type && HTT_FHIR.belongs(r, patient.id)
          && (type !== 'MedicationRequest' || r.status !== 'draft'));
        if (type === 'MedicationRequest' || type === 'MedicationStatement' || type === 'MedicationDispense' || type === 'MedicationAdministration') for(const m of result.filter(r=>r.resourceType==='Medication'&&r.id)) medicationIncludes.set(m.id,m);
        return records[type].length;
      };
      const results = await Promise.allSettled(types.map(async type=>{
        try {
          const count=await searchType(type);
          progress?.(type,true);
          return count;
        } catch(error) {
          progress?.(type,false);
          throw error;
        }
      }));
      if(signal?.aborted)return;
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') messages.push(types[i] + ': ' + r.value + (r.value === 1 ? ' record returned.' : ' records returned.'));
        else {
          records[types[i]] = [];
          messages.push(types[i] + (r.reason === notGranted
            ? ": not shared with this app. Access wasn't granted at sign-in."
            : ": couldn't load. The request failed. Try Refresh."));
        }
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
  function showError(error){
    if(window.HTT_PRIVACY.ended || window.HTT_PRIVACY.expired)return;
    loading(false);
    status('');
    node('session-error').textContent=error.message || 'The timeline could not be loaded.';
    node('session-error').hidden=false;
    node('app').hidden=true;
  }
  function loadRecords(client){
    const id=client.patient.id,server=client.state?.serverUrl;
    let current;
    async function attempt(){
      current?.abort();
      current=new AbortController();
      const {signal}=current;
      const slow=node('htt-slow-load'),retry=node('htt-retry');
      slow.hidden=retry.hidden=true;
      const update=progressList();
      const timer=setTimeout(()=>{
        if(!signal.aborted && !window.HTT_PRIVACY.ended && !window.HTT_PRIVACY.expired)
          slow.hidden=retry.hidden=false;
      },60000);
      signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
      try {
        const snapshot=await readSnapshot(client,id,server,signal,update);
        if(!signal.aborted && !window.HTT_PRIVACY.ended && !window.HTT_PRIVACY.expired)
          await mount(snapshot,signal);
      }catch(error){
        if(!signal.aborted)showError(error);
      }finally{
        clearTimeout(timer);
        if(!signal.aborted)retry.onclick=null;
      }
    }
    node('htt-retry').onclick=attempt;
    attempt();
  }
  async function start() {
    if(window.HTT_PRIVACY.signedOutPage())return;
    node('welcome-privacy').hidden = false;
    if(params.has('code'))loading(true);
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
      loading(true);
      if (params.has('code') || params.has('state')) history.replaceState(null, '', location.pathname);
      loadRecords(client);
    } catch (error) { showError(error); }
  }
  start();
})();
