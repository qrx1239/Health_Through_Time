/* Convert authorized FHIR R4 records to the timeline's display model.
 * Source links and possible display matches remain distinct. Medication use and missing dates are not inferred.
 * https://hl7.org/fhir/R4/medicationrequest.html
 */
(function (root) {
  'use strict';
  const label = (c, fallback = 'Not recorded') => c?.text || c?.coding?.find(x => x.display)?.display || c?.coding?.[0]?.code || fallback;
  const code = c => c?.coding?.map(x => x.code).filter(Boolean).join(', ') || '';
  const unitLabels = new Map([
    ['mm[Hg]', 'mmHg'], ['[in_i]', 'in'], ['[lb_av]', 'lb'],
    ['Cel', '°C'], ['[degF]', '°F'], ['kg/m2', 'kg/m²']
  ]);
  function resultUnit(quantity) {
    const unit = quantity.unit || quantity.code || '';
    return unitLabels.get(unit) || unit;
  }
  const date = value => {
    const m = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
    if (!m || +m[2] < 1 || +m[2] > 12) return null;
    return [+m[1], +m[2]];
  };
  const month = d => d[0] * 12 + d[1] - 1;
  const status = c => c?.coding?.[0]?.code || '';
  const refId = ref => (ref || '').split('/').filter(Boolean).slice(-1)[0];
  const conditionPolicy = typeof module !== 'undefined' && module.exports
    ? require('./condition-display.js') : root.HTT_CONDITIONS;
  const testPicker = typeof module !== 'undefined' && module.exports ? require('./test-picker.js') : root.HTT_TESTS;
  const medLinks = typeof module !== 'undefined' && module.exports ? require('./medication-links.js') : root.HTT_MED_LINKS;
  const conditionTests = typeof module !== 'undefined' && module.exports ? require('./condition-tests.js') : root.HTT_CONDITION_TESTS;
  const medDisplay = typeof module !== 'undefined' && module.exports ? require('./medication-display.js') : root.HTT_MED_DISPLAY;
  function dosageText(d) {
    // Preserve a supplied SIG; structured fields fill in when no SIG is present.
    if (d.text?.trim()) {
      // Normalize only literal frequency grammar; preserve dose, route, cycle and other source instructions.
      return d.text.trim()
        .replace(/\b1\s+time(?:\(s\)|s)?\s+every\s+1\s+day(?:\(s\)|s)?(?=\s|[.,;)]|$)/gi,'once daily')
        .replace(/\b2\s+time(?:\(s\)|s)?\s+every\s+1\s+day(?:\(s\)|s)?(?=\s|[.,;)]|$)/gi,'twice daily')
        .replace(/\b(\d+)\s+time(?:\(s\)|s)?\s+every\s+1\s+day(?:\(s\)|s)?(?=\s|[.,;)]|$)/gi,'$1 times daily')
        .replace(/\bevery\s+1\s+day(?:\(s\)|s)?(?=\s|[.,;)]|$)/gi,'daily')
        .replace(/\b(\d+)\s+time\(s\)/gi,(_,n)=>n+' '+(n==='1'?'time':'times'))
        .replace(/\b(\d+)\s+(day|hour|week|month|minute)\(s\)/gi,(_,n,u)=>n+' '+u+(n==='1'?'':'s'));
    }
    const quantity = q => Number.isFinite(q?.value)
      ? [q.comparator, q.value, q.unit || q.code || '(unit not supplied)'].filter(x => x != null && x !== '').join(' ')
      : '';
    const doses = (d.doseAndRate || []).map(x => x.doseQuantity ? quantity(x.doseQuantity)
      : x.doseRange ? [quantity(x.doseRange.low), quantity(x.doseRange.high)].filter(Boolean).join(' to ') : '').filter(Boolean);
    const repeat = d.timing?.repeat || {};
    let timing = label(d.timing?.code, '');
    const units = {s:'second',min:'minute',h:'hour',d:'day',wk:'week',mo:'month',a:'year'};
    if (!timing && Number.isFinite(repeat.frequency) && repeat.frequency > 0
        && Number.isFinite(repeat.period) && repeat.period > 0 && units[repeat.periodUnit]) {
      const frequency = repeat.frequencyMax && repeat.frequencyMax !== repeat.frequency
        ? repeat.frequency + '–' + repeat.frequencyMax : String(repeat.frequency);
      const period = repeat.periodMax && repeat.periodMax !== repeat.period
        ? repeat.period + '–' + repeat.periodMax : String(repeat.period);
      const once = frequency === '1', twice = frequency === '2', single = period === '1';
      const unit = units[repeat.periodUnit] + (single ? '' : 's');
      timing = (once ? 'once' : twice ? 'twice' : frequency + ' times') + (single ? ' a ' + unit : ' every ' + period + ' ' + unit);
    }
    const days = {mon:'Monday',tue:'Tuesday',wed:'Wednesday',thu:'Thursday',fri:'Friday',sat:'Saturday',sun:'Sunday'};
    const onDays = repeat.dayOfWeek?.length ? 'on ' + repeat.dayOfWeek.map(x => days[x] || x).join(', ') : '';
    const atTimes = repeat.timeOfDay?.length ? 'at ' + repeat.timeOfDay.join(', ') : '';
    const asNeeded = d.asNeededCodeableConcept ? 'as needed for ' + label(d.asNeededCodeableConcept)
      : d.asNeededBoolean === true ? 'as needed' : '';
    const route = label(d.route, '');
    const extra = (d.additionalInstruction || []).map(x => label(x, '')).filter(Boolean);
    return [doses.length ? 'Qty: ' + doses.join('; ') : '', timing, onDays, atTimes, asNeeded,
      route ? 'Route: ' + route : '', d.patientInstruction, ...extra].filter(Boolean).join(' · ');
  }
  function patientName(p) {
    const n = p.name?.find(n => n.use === 'official') || p.name?.[0];
    return n?.text || [n?.given?.join(' '), n?.family].filter(Boolean).join(' ') || 'Sandbox patient';
  }
  function patientAge(p, today) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.birthDate || '')) return 'not recorded';
    const [y, m, d] = p.birthDate.split('-').map(Number);
    const age = today.getFullYear() - y - Number(today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d));
    if (age < 0) return 'not recorded';
    if (age >= 2) return String(age);
    const year = today.getFullYear(), month = today.getMonth(), day = today.getDate();
    // Subtract local calendar dates on a uniform scale, independent of daylight saving.
    const days = (Date.UTC(year, month, day) - Date.UTC(y, m-1, d)) / 86400000;
    const anniversary = Math.min(d, new Date(year, month+1, 0).getDate());
    const months = (year-y)*12 + month-(m-1) - Number(day < anniversary);
    const [count, unit] = days < 28 ? [days,'day'] : months < 3 ? [Math.floor(days/7),'week'] : [months,'month'];
    return count + ' ' + unit + (count === 1 ? '' : 's') + ' old';
  }
  function deathLabel(patient) {
    const date = /^(\d{4})-(\d{2})-(\d{2})(?:T|$)/.exec(patient.deceasedDateTime || '');
    if (!date) return patient.deceasedBoolean === true || patient.deceasedDateTime ? 'Deceased' : '';
    // Use the recorded calendar day even if the timestamp includes a time zone.
    const [, year, month, day] = date;
    const age = patientAge(patient, new Date(Number(year), Number(month)-1, Number(day)));
    return 'Passed away ' + month + '/' + day + '/' + year + (age === 'not recorded' ? '' : ' · ' + (age.endsWith(' old') ? age : 'age ' + age));
  }
  function belongs(resource, patientId) {
    const ref = resource.subject?.reference || resource.patient?.reference;
    if (ref) return refId(ref) === patientId;
    return false;
  }
  function orderStatusText(status, includeCode = false) {
    const labels = {
      active: 'Active', 'on-hold': 'Paused', completed: 'Finished',
      stopped: 'Stopped', cancelled: 'Cancelled before starting'
    };
    const text = Object.hasOwn(labels, status) ? labels[status] : 'Unknown';
    return includeCode && status ? text + ' (' + status + ')' : text;
  }

  const normalName = name => String(name || '').trim().replace(/\s+/g,' ').toLowerCase();
  function strengthOf(name) {
    const parts = normalName(name).match(/\b\d+(?:\.\d+)?\s*(?:mcg|mg|g|meq|mmol|iu|units?|%|ml)(?:\s*\/\s*ml)?(?=\s|$|\/|[,;)])/g);
    return parts ? parts.join('/').replace(/\s/g,'') : '';
  }
  function medicationKey(concept, name) {
    const rx = concept?.coding?.find(c =>
      c.system === 'http://www.nlm.nih.gov/research/umls/rxnorm' && /^\d+$/.test(c.code));
    // An ingredient code can be shared by products with different strengths.
    return rx ? 'rx:' + rx.code + '|' + strengthOf(name) : 'name:' + normalName(name);
  }

  // A match prompts review only. Preserve source orders and never infer replacement.
  function flagOrders(medications, conceptOf) {
    const groups = new Map();
    for (const med of medications.values()) {
      const active = med.sourceOrders.filter(o => o.resource.status==='active' && o.context.currentEligible);
      if (!active.length) continue;
      const name = normalName(med.name);
      const product = name.replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|meq|mmol|iu|units?|%)(?=\s|$)/g,' ')
        .replace(/\s+(?:oral )?(?:tablets?|capsules?|tabs?|caps?)$/,'').replace(/\s+/g,' ').trim();
      const keys = new Set();
      if (/[a-z]/.test(product) && !/^(medication|unknown|medication name not supplied|not recorded)$/.test(product)) keys.add('name:'+product);
      for (const o of active) for (const c of conceptOf(o.resource)?.coding || []) {
        if (/^https?:\/\/www\.nlm\.nih\.gov\/research\/umls\/rxnorm\/?$/i.test(c.system) && /^\d+$/.test(c.code)) keys.add('rx:'+c.code);
      }
      for (const key of keys) {
        if (!groups.has(key)) groups.set(key,[]);
        groups.get(key).push(med);
      }
      if (active.length<2) continue;
      const rows = active.map(({resource:r,instructions}) => {
        const [year,month,day]=(r.authoredOn || '').split('T')[0].split('-');
        const date=[month,day,year].filter(Boolean).join('/');
        return {date:date || 'Date not recorded',instructions,sort:r.authoredOn || ''};
      }).sort((a,b)=>b.sort.localeCompare(a.sort));
      const missing = rows.some(r=>r.instructions==='Directions not supplied');
      const differs = new Set(rows.map(r=>normalName(r.instructions))).size>1;
      med.reviewReason = !keys.size ? 'Multiple orders · Check medication names' :
        missing ? 'Multiple orders · Directions incomplete' :
        differs ? 'Different directions · Review with your care team' : 'Possible duplicate · Review with your care team';
      med.orderList = rows.map(r=>r.date+' — '+r.instructions).join('\n');
      med.currentDirections = '';
      med.sub = active.length+' active orders · '+med.reviewReason;
      med.recordText = med.sub+'\n'+med.orderList;
    }
    for (const group of groups.values()) {
      if (group.length<2) continue;
      const strengths = group.map(m => strengthOf(m.name));
      for (const med of group) {
        const reason = strengths.every(Boolean) && new Set(strengths).size>1 ?
          'Multiple strengths' : 'Possible duplicate';
        if (!med.reviewReason) med.reviewReason=reason+' · Review with your care team';
      }
    }
  }

  // R4 MedicationStatement records describe reported use, independent of orders,
  // dispensing, administration and the patient's answers in this app.
  // Retain the exact resource behind a displayed result, even when sorted or
  // grouped. Weak keys keep source data out of drafts and serialized UI rows.
  const origins=new WeakMap();
  function linked(row,resource,component) {
    origins.set(row,{resource,component});
    return row;
  }
  function medicationStatements(patient,resources,medications=[]) {
    const statuses={active:'Reported as taking',completed:'Finished',intended:'Planned',
      stopped:'Stopped', 'on-hold':'Paused',unknown:'Use unknown','not-taken':'Not taken'};
    const day=value=>{
      const m=/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?(?:T.*)?$/.exec(value||'');
      return m?[m[2],m[3],m[1]].filter(Boolean).join('/'):'Date not recorded';
    };
    const source=s=>{
      const ref=s?.reference||'';
      const type=ref.match(/(?:^|\/)(Patient|RelatedPerson|PractitionerRole|Practitioner|Organization)\/[^/]+$/)?.[1] || s?.type?.split('/').pop();
      if(type==='Patient' && ref && refId(ref)===patient.id)return 'Source: patient';
      return ({RelatedPerson:'Source: family member or caregiver',Practitioner:'Source: clinician',PractitionerRole:'Source: care team',Organization:'Source: organization'})[type] || (s?.display?'Other source':'Source not recorded');
    };
    const seen=new Set(),out=[];
    for(const r of resources||[]){
      const ref=r?.subject?.reference||'';
      if(r?.resourceType!=='MedicationStatement'||!/(?:^|\/)Patient\/[^/]+$/.test(ref)||refId(ref)!==patient.id||
        r.status==='entered-in-error'||(r.id&&seen.has(r.id)))continue;
      if(r.id)seen.add(r.id);
      const key=r.medicationReference?.reference||'';
      const med=key.startsWith('#')?(r.contained||[]).find(m=>m.resourceType==='Medication'&&'#'+m.id===key):
        /(?:^|\/)Medication\/[^/]+$/.test(key)?medications.find(m=>m.resourceType==='Medication'&&m.id===refId(key)):null;
      const concept=r.medicationCodeableConcept||med?.code;
      const name=label(concept,r.medicationReference?.display||'Medication name not supplied');
      const status=Object.hasOwn(statuses,r.status)?r.status:'unknown';
      const period=r.effectivePeriod||{};
      const timing=r.effectiveDateTime?'Use date '+day(r.effectiveDateTime):
        [period.start?'Start '+day(period.start):'',period.end?'End '+day(period.end):''].filter(Boolean).join(' · ');
      const dosage=(r.dosage||[]).map(dosageText).filter(Boolean).join(' / ');
      const reported=r.dateAsserted?'Reported '+day(r.dateAsserted):'Report date not recorded';
      const sub=statuses[status]+' · '+source(r.informationSource);
      const extra=[reported,timing,dosage?'Recorded directions: '+dosage:''].filter(Boolean).join(' · ');
      out.push(linked({name,sub,extra,status,fromPatient:source(r.informationSource)==='Source: patient',asserted:r.dateAsserted||'',codes:(concept?.coding||[]).filter(c=>c.system&&c.code).map(c=>c.system+'|'+c.code)},r));
    }
    return out.sort((a,b)=>b.asserted.localeCompare(a.asserted));
  }
  const fillDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  function fillInfo(order, unavailable) {
    if(order.lastClinicDose){
      const text='Last dose given '+fillDate.format(order.lastClinicDose.time);
      return {text,short:text,clinicDose:true,recentClinicDose:order.lastClinicDose.recent};
    }
    if(unavailable)return {text:'Pharmacy fills not available from this clinic.',short:'Fills not available'};
    const fill=order.lastFill;
    if(!fill)return {text:'No pharmacy fills found for this order.',short:'No fills found'};
    const last='Last filled '+fillDate.format(fill.time);
    if(fill.end==null)return {text:last,short:last};
    const {days,gap}=fill;
    return {gap,short:last+' ('+days+(days===1?' day':' days')+')',
      text:last+' · '+days+'-day supply · '+(gap?'may have run out around ':'should last until about ')+fillDate.format(fill.end)};
  }

  function variableSupply(product, directions, dosages) {
    return dosages.some(d=>d.asNeededBoolean || d.asNeededCodeableConcept) ||
      /\b(as[\s-]+needed|prn|p\.r\.n)\b/i.test(directions) ||
      /\b(insulin|pens?|pen-injector|flexpen|kwikpen|flextouch|solostar|inhal\w*|aerosol|drops?|ophthalmic|otic|creams?|ointments?|gels?|lotions?|nasal|sprays?|liquids?|syrup|suspension|solution|elixir|liters?)\b/i.test(product) || /(?:^|[^a-z])ml\b/i.test(product) ||
      /\d\s*(?:mL|liters?|teaspoons?|tablespoons?|tsp|tbsp)\b/i.test(directions);
  }

  function mapRecord(patient, input, serverUrl, now = new Date()) {
    const counts = {}, dates = [], warnings = [];
    const lists = {};
    for (const [type, result] of Object.entries(input)) {
      lists[type] = (result || []).filter(r => belongs(r, patient.id));
      counts[type] = lists[type].length;
    }
    const current = now.getFullYear() * 12 + now.getMonth();
    const remember = s => { const d = date(s); if (d) dates.push(month(d)); return d; };
    const unavailable = (type, r) => warnings.push(type + '/' + (r.id || '(no id)') + ': no usable date; available in the information panel.');
    const conditions = [], condIndex = new Map(), presc = {}, conditionGroups = new Map();
    for (const r of lists.Condition || []) {
      const verification = status(r.verificationStatus);
      if (['entered-in-error', 'refuted'].includes(verification)) continue;
      const at = remember(r.recordedDate);
      const identity = conditionPolicy.identity(r);
      // Same coded condition and body site share one card, with every source entry retained.
      let group = identity && conditionGroups.get(identity);
      if (!group) {
        group = {key: identity ? 'condition-' + encodeURIComponent(identity) : 'condition-' + (r.id || conditions.length), records: []};
        if (identity) conditionGroups.set(identity, group);
        conditions.push(group);
      }
      group.records.push(r);
      if (r.id) condIndex.set(r.id, group);
      if (!at) unavailable('Condition', r);
    }
    for (const group of conditions) {
      const records = group.records.slice().sort((a,b) => (a.recordedDate || '').localeCompare(b.recordedDate || '') || (a.id || '').localeCompare(b.id || ''));
      const r = records[records.length - 1];
      const verificationCodes = [...new Set(records.map(x => status(x.verificationStatus) || 'unknown'))];
      const verification = verificationCodes.length === 1 ? verificationCodes[0] : 'mixed';
      const clinical = status(r.clinicalStatus) || 'not specified';
      const from = records.length > 1 ? records.length + ' source entries' : 'Condition/' + (r.id || 'unknown');
      const statuses = [...new Set(records.map(x => status(x.clinicalStatus) || 'not specified'))].join(', ');
      const sourceRecords = records.map(x => ({resource: x, name: label(x.code, 'Unnamed condition'), id: 'Condition/' + (x.id || 'unknown'), date: x.recordedDate || 'Date not supplied',
        clinical: status(x.clinicalStatus) || 'Not supplied', verification: status(x.verificationStatus) || 'Not supplied',
        onset: x.onsetDateTime || x.onsetPeriod?.start || x.onsetString || 'Not supplied',
        stage: (x.stage || []).map(s => label(s.summary, '')).filter(Boolean).join('; '),
        notes: (x.note || []).map(n => n.text).filter(Boolean).join('; ')}));
      const dx = records.filter(x => date(x.recordedDate)).map((x,i) => [date(x.recordedDate), code(x.code),
        'Source: Condition/' + x.id + ' · Recorded: ' + x.recordedDate + ' · Clinical status: ' + (status(x.clinicalStatus) || 'not supplied') + ' · Verification: ' + (status(x.verificationStatus) || 'not supplied'),
        (x.category || []).some(c => c.coding?.some(y => y.code === 'problem-list-item')) ? 'prob' : 'enc', i === 0]);
      // Plot meaningful, explicitly documented milestones, not every duplicate diagnosis.
      // Neither test trends nor medication dates are used to infer a change in diagnosis.
      const historyByMonth = new Map(), noteSeen = new Set();
      const milestone = (kind, value, source, field, detail = '', evidence = []) => {
        const at = remember(value);
        if (!at) return;
        const key = kind + ':' + month(at);
        const item = historyByMonth.get(key) || {kind, at, entries: []};
        const entry={date:value,source:'Condition/' + (source.id || 'unknown'),field,detail,evidence,diagnosis:label(source.code,'')};
        if(!item.entries.some(x=>x.date===entry.date && x.detail===entry.detail)) item.entries.push(entry);
        historyByMonth.set(key,item);
      };
      const onsetRecords=records.filter(x=>date(x.onsetDateTime || x.onsetPeriod?.start)).sort((a,b)=>(a.onsetDateTime||a.onsetPeriod.start).localeCompare(b.onsetDateTime||b.onsetPeriod.start));
      if(onsetRecords.length){
        const x=onsetRecords[0];
        milestone('onset',x.onsetDateTime||x.onsetPeriod.start,x,x.onsetDateTime?'onsetDateTime':'onsetPeriod.start',label(x.code,''));
      }
      const datedRecords=records.filter(x=>date(x.recordedDate));
      const stageOf=x=>[...new Set((x.stage||[]).map(y=>label(y.summary,'')).filter(Boolean))].sort().join('; ');
      if(datedRecords.length){
        const x=datedRecords[0];
        milestone('firstRecorded',x.recordedDate,x,'recordedDate',stageOf(x)||label(x.code,''));
      }
      let priorStage='', priorSeverity='', priorClinical='', priorVerification='';
      for (const x of records) {
        const at=x.recordedDate, stage=stageOf(x), severity=label(x.severity,''), clinical=status(x.clinicalStatus), verification=status(x.verificationStatus);
        // Only dated assessments participate in chronological comparisons.
        if(date(at)){
          if(stage && stage!==priorStage && (priorStage||x!==datedRecords[0])) milestone('stage',at,x,'stage.summary',priorStage?priorStage+' → '+stage:stage);
          if(severity && severity!==priorSeverity && (priorSeverity||x!==datedRecords[0])) milestone('severity',at,x,'severity',priorSeverity?priorSeverity+' → '+severity:severity);
          if(clinical && priorClinical && clinical!==priorClinical) milestone('status',at,x,'clinicalStatus',priorClinical+' → '+clinical);
          if(verification && priorVerification && verification!==priorVerification) milestone('verification',at,x,'verificationStatus',priorVerification+' → '+verification);
          if(stage)priorStage=stage;if(severity)priorSeverity=severity;if(clinical)priorClinical=clinical;if(verification)priorVerification=verification;
          // Source-authored clinical assessments with explicit supporting references,
          // not arbitrary routine note text or model-generated interpretations.
          const evidence=[...new Set((x.evidence||[]).flatMap(e=>(e.detail||[]).map(d=>d.reference).filter(Boolean)))];
          if(evidence.length)for(const n of (x.note||[])){
            const detail=String(n.text||'').trim();
            if(detail && !noteSeen.has(detail)){noteSeen.add(detail);milestone('assessment',at,x,'note / evidence.detail',detail,evidence);}
          }
        }
        milestone('ended', x.abatementDateTime || x.abatementPeriod?.start, x, x.abatementDateTime ? 'abatementDateTime' : 'abatementPeriod.start');
      }
      const history = [...historyByMonth.values()].sort((a,b)=>month(a.at)-month(b.at));
      const sourceName = label(r.code, 'Unnamed condition');
      Object.assign(group, {name: conditionPolicy.patientLabel(r, sourceName), sourceName, code: code(r.code), flags: [], who: r.recorder?.display || 'Not recorded',
        displayPolicy: conditionPolicy.aggregate(records), chronicDiagnosis: conditionPolicy.chronicDiagnosis(records), shareDiagnosis: conditionPolicy.shareableDiagnosis(records), sourceRecords,
        status: {v: ['confirmed','provisional','unconfirmed','differential','mixed'].includes(verification) ? (verification === 'differential' ? 'provisional' : verification) : 'unknown', from, by: r.recorder?.display || 'Recorder not supplied', date: r.recordedDate || 'Date not supplied'},
        summary: 'Source status: ' + statuses + (records.length > 1 ? ' · ' + records.length + ' recorded entries' : '') + (r.recordedDate ? ' · Last recorded ' + r.recordedDate : ''),
        plain: 'Record status: ' + statuses + (records.length > 1 ? ' · ' + records.length + ' recorded entries' : ''),
        onset: r.onsetDateTime || r.onsetPeriod?.start || r.onsetString || 'Not recorded',
        docLabs: [], dx, history, img: [], meds: [], stable: []});
      delete group.records;
    }
    const other = {key: 'ua', name: 'Other recorded information', code: '', summary: 'No condition link supplied by the source', plain: 'These records are not linked to a particular health condition.',
      flags: [], who: '', status: {v: 'none'}, onset: '', docLabs: [], unassigned: true, dx: [], img: [], meds: [], stable: []};
    const explicitConditions = refs => (refs || []).map(r => condIndex.get(refId(r.reference))).filter(Boolean);
    const medications = new Map(), orderIndex = new Map();
    // Keep public lookups keyed by the first display name, including MEDS and presc.
    const orderGroups = new Map();
    const aliases = new Map();
    const findOrder = (concept, name) => orderGroups.get(medicationKey(concept, name))
      || medications.get(name) || aliases.get(normalName(name));
    const medicationResources = input.Medication || [];
    const medicationConcept = r => r.medicationCodeableConcept || (r.contained || []).find(x => '#' + x.id === r.medicationReference?.reference)?.code || medicationResources.find(x => x.id === refId(r.medicationReference?.reference))?.code;
    const notesOf = r => (r.note || []).map(n=>n.text).filter(Boolean).join('; ');
    const reasonOf = r => label(r.statusReason, '') || label(r.statusReasonCodeableConcept, '');
    for (const r of lists.MedicationRequest || []) {
      // A draft has not been signed or sent as a prescription.
      if (r.status === 'draft') {
        counts.MedicationRequest--;
        continue;
      }
      if (r.status === 'entered-in-error' || r.doNotPerform || !['order', 'original-order', 'reflex-order', 'filler-order', 'instance-order'].includes(r.intent || 'order')) continue;
      if (r.id && orderIndex.has(r.id)) continue;
      const concept = medicationConcept(r);
      const name = label(concept, r.medicationReference?.display || 'Medication name not supplied');
      const key = medicationKey(concept, name);
      const instructions = (r.dosageInstruction || []).map(dosageText).filter(Boolean).join('; ') || 'Directions not supplied';
      const at = remember(r.authoredOn);
      const context = medDisplay.classify(r, concept, lists.Encounter || [], now);
      const details = {t: name + ' · medication order', c: '#067647',
        l: [['Source', 'MedicationRequest/' + (r.id || 'unknown')], ['Order status', orderStatusText(r.status, true)], ['Order date', r.authoredOn || 'Not supplied'], ['Directions', instructions]].concat(context.reason ? [['Display context',context.reason]] : []),
        sourceType:'MedicationRequest', sourceOrderId:r.id, orderStatus:r.status, orderDate:r.authoredOn || '', orderNote:notesOf(r), statusReason:reasonOf(r),
        n: 'An order date does not establish when the medicine was taken, dispensed, started, or stopped. Current use has not been confirmed.'};
      if(reasonOf(r)) details.l.push(['Status reason',reasonOf(r)]);
      if(notesOf(r)) details.l.push(['Treatment note from record',notesOf(r)]);
      const segment = at ? ['order-' + (r.id || medications.size), at, at, instructions, 'on', details] : null;
      const active = r.status === 'active';
      let med = orderGroups.get(key) || medications.get(name);
      if (!med) {
        med = {name, active, routineActive: false, historyOnly: true, sourceOrders: [], why: (r.reasonCode || []).map(x => label(x)).join('; ') || 'Indication not supplied',
          rel: 'unk', relWhy: 'The source did not supply a link to a condition.', segs: [], marks: [], conditionKeys: new Set(), conditionReasons: new Map(), hasStatedReason: false, suggestionConcepts: []};
        medications.set(name, med);
      }
      orderGroups.set(key, med);
      // A fill may use another order's spelling without repeating its code.
      const alias = normalName(name);
      if (!aliases.has(alias)) aliases.set(alias, med);
      else if (aliases.get(alias) !== med) aliases.set(alias, null);
      med.active ||= active;
      med.historyOnly &&= !context.routine;
      med.routineActive ||= active && context.currentEligible;
      med.sourceOrders.push({resource:r,matchKey:key,context,instructions,statusText:orderStatusText(r.status)});
      if(r.id) orderIndex.set(r.id,{med,resource:r,concept});
      if (segment) med.segs.push(segment); else unavailable('MedicationRequest', r);
      const linked = explicitConditions(r.reasonReference);
      for (const c of linked) {med.conditionKeys.add(c.key);med.conditionReasons.set(c.key,'Your records link this medication order to the condition.');}
      for (const reason of r.reasonCode || []) {
        const exact = conditions.filter(c=>c.sourceRecords.some(x=>medLinks.sameCode(reason,x.resource.code)));
        // A broad reason code matching multiple distinct cards is ambiguous; do not choose one.
        if(exact.length===1) {med.conditionKeys.add(exact[0].key);med.conditionReasons.set(exact[0].key,'The recorded reason for this medication matches the condition.');}
      }
      med.hasStatedReason ||= !!(r.reasonReference?.length || r.reasonCode?.length);
      if(active && context.currentEligible) med.suggestionConcepts.push(concept);
      presc[med.name] = r.requester?.display || presc[med.name] || 'Prescriber not listed';
    }
    // Dispense periods use actual handover dates and known days' supply, not expected prescription duration.
    const DAY=86400000;
    const dayMs=s=>{
      if(typeof s!=='string' || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(s)) return null;
      const x=s.slice(0,10), t=Date.parse(x+'T00:00:00Z');
      return Number.isFinite(t) && new Date(t).toISOString().slice(0,10)===x ? t : null;
    };
    const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
    const iso=t=>new Date(t).toISOString().slice(0,10);
    const dayParts=t=>{const d=new Date(t);return [d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate()]};
    const preciseMonth=t=>{const [y,m,d]=dayParts(t);return y*12+m-1+(d-1)/new Date(Date.UTC(y,m,0)).getUTCDate()};
    const supplyDays=q=>{
      if(!Number.isSafeInteger(q?.value)||q.value<=0||q.value>3650||q.comparator) return null;
      if(q.system==='http://unitsofmeasure.org' && q.code && q.code!=='d') return null;
      return /^(d|day|days)$/i.test(q.code || q.unit || '') ? q.value : null;
    };
    for(const r of lists.MedicationDispense || []) {
      if(r.status!=='completed') continue;
      const rawConcept=medicationConcept(r), rawName=label(rawConcept,r.medicationReference?.display || '');
      const linked=(r.authorizingPrescription || []).map(x=>orderIndex.get(refId(x.reference))).filter(Boolean);
      const matches=linked.filter(x=>!rawName || normalName(rawName)===normalName(x.med.name) || medLinks.sameCode(rawConcept,x.concept));
      const linkedMed=matches.length && matches.every(x=>x.med===matches[0].med) ? matches[0].med : null;
      const order=matches.length===1 ? matches[0].resource : null;
      const name=linkedMed?.name || rawName;
      if(!name) {warnings.push('MedicationDispense/'+(r.id||'unknown')+': medication identity not available.');continue;}
      let med=linkedMed || findOrder(rawConcept, name);
      const ownSig=(r.dosageInstruction || []).map(dosageText).filter(Boolean).join('; ');
      const orderSig=(order?.dosageInstruction || []).map(dosageText).filter(Boolean).join('; ');
      const sig=ownSig || orderSig || 'Directions not supplied';
      if(!med){
        med={name,active:false,routineActive:false,historyOnly:false,sourceOrders:[],sub:sig,recordText:sig+' · dispensing record only',why:'Indication not supplied',rel:'unk',relWhy:'No condition link supplied.',segs:[],marks:[],conditionKeys:new Set(),conditionReasons:new Map(),hasStatedReason:false,suggestionConcepts:[]};
        medications.set(name,med);
      }
      const t=dayMs(r.whenHandedOver), days=supplyDays(r.daysSupply);
      const id='MedicationDispense/'+(r.id||'unknown');
      med.sourceDispenses ||= [];
      med.sourceDispenses.push({resource:r,orderId:order?.id||'',directions:sig,ownDirections:ownSig,handedOver:r.whenHandedOver||'',days});
      if(t===null){unavailable('MedicationDispense',r);continue;}
      remember(r.whenHandedOver);
      med.fillPeriods ||= [];
      med.fillPeriods.push({id,t,end:days===null?t:t+days*DAY,days,sig,order,resource:r});
    }
    // Actual completed administrations, grouped only when explicitly linked to the same order
    // and identical recorded administration dose. Break the visual span at unusual gaps.
    for(const r of lists.MedicationAdministration || []){
      if(r.status!=='completed')continue;
      const when=r.effectiveDateTime||r.effectivePeriod?.start, time=dayMs(when);
      if(time===null){unavailable('MedicationAdministration',r);continue;}
      const raw=medicationConcept(r), rawName=label(raw,r.medicationReference?.display||'');
      const linked=orderIndex.get(refId(r.request?.reference));
      const order=linked&&(!rawName||normalName(rawName)===normalName(linked.med.name)||medLinks.sameCode(raw,linked.concept))?linked:null;
      const name=order?.med.name||rawName;
      if(!name)continue;
      let med=order?.med || findOrder(raw, name);
      const dose=r.dosage?.dose;
      const sig=[Number.isFinite(dose?.value)?[dose.value,dose.unit||dose.code].filter(Boolean).join(' '):'',label(r.dosage?.route,''),r.dosage?.text].filter(Boolean).join(' · ')||'Administration dose not supplied';
      if(!med){med={name,active:false,routineActive:false,historyOnly:true,sourceOrders:[],sub:'Administration history',recordText:'Recorded administration · no current order established',why:'Indication not supplied',rel:'unk',relWhy:'No condition link supplied.',segs:[],marks:[],conditionKeys:new Set(),conditionReasons:new Map(),hasStatedReason:false,suggestionConcepts:[]};medications.set(name,med);}
      for(const c of explicitConditions(r.reasonReference)){med.conditionKeys.add(c.key);med.conditionReasons.set(c.key,'Your records link this administration to the condition.');}
      remember(when);med.administrationEvents ||= [];
      med.administrationEvents.push({r,time,sig,order:order?.resource||null});
    }
    for(const med of medications.values()){
      const groups=new Map();
      for(const e of med.administrationEvents||[]){
        const key=JSON.stringify([e.order?.id||e.r.id,e.sig]);
        const group=groups.get(key)||[];group.push(e);groups.set(key,group);
      }
      med.administrationSegments=[];
      for(const events of groups.values()){
        events.sort((a,b)=>a.time-b.time);
        const courses=[];
        for(const e of events){
          const p=courses[courses.length-1], repeat=e.order?.dosageInstruction?.[0]?.timing?.repeat;
          const interval=repeat?.periodUnit==='d'&&Number.isFinite(repeat.period)&&repeat.period>0?repeat.period:repeat?.periodUnit==='wk'&&Number.isFinite(repeat.period)&&repeat.period>0?repeat.period*7:null;
          // Without a documented interval do not connect separate events into a course.
          if(p&&interval&&e.time-p[p.length-1].time<=interval*DAY*1.5)p.push(e);else courses.push([e]);
        }
        for(const events of courses){
          const first=events[0],last=events[events.length-1],o=first.order;
          const details={t:med.name+' · '+(events.length>1?'Recorded administrations':'Recorded administration'),c:'#0F766E',sourceType:'MedicationAdministration',sourceOrderId:o?.id||'',orderStatus:o?.status||'',orderDate:o?.authoredOn||'',orderNote:o?notesOf(o):'',statusReason:o?reasonOf(o):'',startMonth:preciseMonth(first.time),endMonth:preciseMonth(last.time),adminStart:iso(first.time),adminEnd:iso(last.time),adminCount:events.length, adminDates:events.map(e=>iso(e.time)),
            l:[['Recorded dose',first.sig],['First administration',iso(first.time)],['Last administration',iso(last.time)],['Completed administrations',String(events.length)],...events.map(e=>[iso(e.time),'MedicationAdministration/'+e.r.id+' · '+e.sig+(notesOf(e.r)?' · '+notesOf(e.r):'')])],
            n:'The span connects recorded completed administrations of the same linked order and dose. It is not continuous exposure or proof of treatment between dates.'};
          if(o&&notesOf(o))details.l.push(['Treatment note from record',notesOf(o)]);
          med.administrationSegments.push(['admin-'+first.r.id,dayParts(first.time),dayParts(last.time),first.sig,'administration',details]);
        }
      }
    }
    for (const med of medications.values()) {
      const groups=new Map();
      const orders=new Map(med.sourceOrders.map(o=>[o.resource,o]));
      const activeOrders=med.sourceOrders.filter(o=>o.resource.status==='active' && o.context.currentEligible);
      for(const event of med.administrationEvents || []){
        // A matched medicine alone cannot distinguish between concurrent orders.
        const order=event.order?orders.get(event.order):activeOrders.length===1?activeOrders[0]:null;
        if(!activeOrders.includes(order) || event.time>today || event.time<=order.lastClinicDose?.time)continue;
        order.lastClinicDose={time:event.time,recent:today-event.time<=60*DAY};
      }
      for(const f of med.fillPeriods || []){
        // A timeline product match can identify an order only if there is one candidate.
        const single=med.sourceOrders.length===1 && !f.resource.authorizingPrescription?.length;
        const order=orders.get(f.order) || (single?med.sourceOrders[0]:null);
        if(order){
          f.order=order.resource;
          if(f.sig==='Directions not supplied')f.sig=order.instructions;
          const rx=order.resource;
          const ref=rx.medicationReference?.reference;
          const form=ref && (ref.startsWith('#')?rx.contained:medicationResources)?.find(m=>m.id===refId(ref.replace(/^#/,'')))?.form;
          const product=[med.name,label(form,''),label(medicationConcept(f.resource),''),
            ...(medicationConcept(rx)?.coding||[]).map(c=>c.display)].join(' ');
          f.variable=variableSupply(product,order.instructions+' '+f.sig,
            [...(rx.dosageInstruction||[]),...(f.resource.dosageInstruction||[])]);
        }
        // Do not assume that identical directions from different prescription orders establish the same regimen.
        const key=JSON.stringify([f.order?.id || '',f.sig,f.days!==null,!!f.variable,f.t>today]);
        const g=groups.get(key)||[];g.push(f);groups.set(key,g);
      }
      med.supplySegments=[];
      for(const fills of groups.values()){
        fills.sort((a,b)=>a.t-b.t||a.end-b.end);
        const periods=[];
        for(const f of fills){
          const prev=periods[periods.length-1];
          if(f.days!==null && prev && prev.hasSupply && f.t<=prev.end){
            // Carry unused days forward only for a matched, scheduled regimen.
            prev.end=f.order&&!f.variable ? prev.end+f.days*DAY : Math.max(prev.end,f.end);
            prev.fills.push(f);
          }else periods.push({start:f.t,end:f.end,hasSupply:f.days!==null,fills:[f]});
        }
        for(const p of periods){
          const first=p.fills[0], o=first.order, orderStatus=o?.status || '', note=o?notesOf(o):'', statusReason=o?reasonOf(o):'';
          const order=orders.get(o);
          const last=p.fills.at(-1);
          if(orderStatus==='active' && order.context.currentEligible && !order.lastClinicDose && last.t<=today &&
              (!order.lastFill || last.t>=order.lastFill.time)){
            order.lastFill={time:last.t};
            if(p.hasSupply && !last.variable){
              const grace=Math.max(14,last.days/2)*DAY;
              Object.assign(order.lastFill,{days:last.days,end:p.end,coversToday:today<p.end,gap:today>p.end+grace});
            }
          }
          const id='supply-'+first.id.replace('/','-');
          const details={t:med.name+(p.hasSupply?' · estimated medication supply':' · recorded fill'),c:'#067647',sourceType:'MedicationDispense',sourceOrderId:o?.id||'',orderStatus,orderDate:o?.authoredOn||'',orderNote:note,statusReason,startMonth:preciseMonth(p.start),endMonth:preciseMonth(p.end),fillStart:iso(p.start),lastFillDate:iso(last.t), fillDates:p.fills.map(f=>iso(f.t)),fillEnd:p.hasSupply?iso(p.end):'',hasSupply:p.hasSupply,
            l:[['Source','MedicationDispense'],['Directions',first.sig],['First fill',iso(p.start)],['Estimated supply end (exclusive)',p.hasSupply?iso(p.end):'Not supplied'],['Recorded fills',String(p.fills.length)]],
            n:'Supply is estimated from recorded handover dates and days of supply. Early refills can extend the estimated supply for a scheduled prescription with the same directions. Dispensing is not proof of taking the medication.'};
          if(o) details.l.push(['Authorizing prescription','MedicationRequest/'+o.id],['Order status',orderStatusText(orderStatus, true)],['Order date',o.authoredOn||'Not supplied']);
          if(statusReason) details.l.push(['Status reason',statusReason]);
          if(note) details.l.push(['Treatment note from record',note]);
          for(const f of p.fills) details.l.push(['Fill '+iso(f.t),f.id+' · '+(f.days===null?'Days supply not supplied':f.days+' days')+ (f.resource.quantity?.value!=null?' · Quantity '+f.resource.quantity.value+' '+(f.resource.quantity.unit||''):'')+(notesOf(f.resource)?' · '+notesOf(f.resource):'')]);
          med.supplySegments.push([id,dayParts(p.start),dayParts(p.end),first.sig,'dispense',details]);
        }
      }
      med.supplySegments.sort((a,b)=>a[5].startMonth-b[5].startMonth);
      delete med.fillPeriods;
      // Preserve medication orders for reconciliation; use dispensing-only history when there is no order.
      if(!med.segs.length && med.supplySegments.length) med.segs=med.supplySegments.slice();
      med.segs.sort((a, b) => month(a[1]) - month(b[1]));
      const ordered=med.segs.filter(g=>g[5]?.sourceType==='MedicationRequest').sort((a,b)=>String(a[5].orderDate).localeCompare(String(b[5].orderDate)));
      for(let i=1;i<ordered.length;i++){const prev=ordered[i-1],next=ordered[i];if(prev[5].orderDate&&next[5].orderDate>prev[5].orderDate&&prev[3]!==next[3]&&prev[3]!=='Directions not supplied'&&next[3]!=='Directions not supplied'){next[5].directionsChange=true;next[5].previousDirections=prev[3];next[5].l.push(['Previous recorded directions',prev[3]]);}}
      const currentOrders=med.sourceOrders.filter(x=>x.resource.status==='active' && x.context.currentEligible).sort((a,b)=>String(a.resource.authoredOn||'').localeCompare(String(b.resource.authoredOn||'')));
      if (med.sourceOrders.length) {
        const first = med.sourceOrders[0];
        const current = currentOrders.at(-1);
        if (current) med.currentDirections = current.instructions;
        const directions = current ? current.instructions : first.instructions;
        const statuses = current ? [current] : med.sourceOrders;
        const words = [...new Set(statuses.map(x => x.statusText))];
        const summary = 'Order status: ' + words.join(', ');
        med.sub = (med.historyOnly ? first.context.reason : directions) + ' · ' + summary;
        med.recordText = directions + ' · ' + summary;
      }
      const linked = conditions.filter(c => med.conditionKeys.has(c.key));
      if (linked.length) {
        med.rel = 'doc'; med.relWhy = med.conditionReasons.get(linked[0].key);
        linked[0].meds.push(med);
        for (const c of linked.slice(1)) c.meds.push({name: med.name, ref: true, rel: 'doc', relWhy: med.conditionReasons.get(c.key)});
      } else {
        other.meds.push(med);
        if(med.routineActive && !med.hasStatedReason) for(const c of conditions) {
          if(!c.displayPolicy.main) continue;
          const sources=medLinks.matches(med.suggestionConcepts,c.sourceRecords.map(x=>x.resource));
          if(sources.length) c.meds.push({name:med.name,ref:true,rel:'sug',relWhy:'This recorded medicine is commonly used for this condition. Its prescription does not explicitly state this indication; review the association with your care team.',matchSources:sources});
        }
      }
      // Explicit source links always take precedence; show only verified, coded display suggestions for other conditions.
      if(linked.length && med.routineActive) for(const c of conditions){
        if(med.conditionKeys.has(c.key)||!c.displayPolicy.main) continue;
        const sources=medLinks.matches(med.suggestionConcepts,c.sourceRecords.map(x=>x.resource));
        if(sources.length) c.meds.push({name:med.name,ref:true,rel:'sug',relWhy:'This medicine may also be relevant to this condition. The source prescription does not explicitly link them; review with your care team.',matchSources:sources});
      }
      delete med.conditionKeys;delete med.conditionReasons;delete med.hasStatedReason;delete med.suggestionConcepts;
    }
    flagOrders(medications, medicationConcept);
    const labs = [], labMap = new Map(), dated = {tests: [], vax: [], procs: []};
    const displayRow = (r, name, at, result = '', report = '') => linked({id: r.resourceType + '/' + r.id, name, date: at || '', result, report, kind: r.resourceType, concept:r.code, sourceStatus:r.status},r);
    // Older sandbox copies of this teaching case mislabeled LVEF. Correct only
    // the display model, keeping the linked source Observation intact.
    const legacyCase=['eds-complex-care-patient','htt-complex-care-patient'].includes(patient.id) &&
      patient.identifier?.some(i=>i.system==='https://health-through-time.example/synthetic' && i.value==='complex-care');
    for (const r of lists.Observation || []) {
      if (['entered-in-error', 'cancelled'].includes(r.status)) continue;
      const when = r.effectiveDateTime || r.effectivePeriod?.start || r.issued;
      const at = remember(when);
      const hasOwnValue = Object.keys(r).some(k => k.startsWith('value'));
      const components = r.component?.length ? (hasOwnValue ? [r, ...r.component] : r.component) : [r];
      for (const c of components) {
        // A panel may document an unmeasured component without reporting a result.
        if (c!==r && c.dataAbsentReason && !Object.keys(c).some(k=>k.startsWith('value'))) continue;
        const name = label(c.code || r.code, 'Unnamed result');
        const q = c.valueQuantity;
        if (!at || !Number.isFinite(q?.value) || q.comparator) {
          const value = q ? [q.comparator, q.value, resultUnit(q)].filter(x => x != null).join(' ') : c.valueString || label(c.valueCodeableConcept, typeof c.valueBoolean === 'boolean' ? String(c.valueBoolean) : 'Result not supplied');
          dated.tests.push(linked(Object.assign(displayRow(r, testPicker.shortName(name,c.code || r.code), when, value), {sourceName:name}),r,c));
          continue;
        }
        // Never borrow the panel reference range for an individual component.
        const ranges=c.referenceRange || [], range=ranges[0] || {};
        const unit=q.unit || q.code || '';
        const method=label(r.method,'');
        const source=(r.performer || []).map(p=>p.display || '').filter(Boolean).join(', ');
        const sourceKey=JSON.stringify((r.performer || []).map(p=>JSON.stringify([p.reference,p.identifier,p.display])).sort());
        const specimen=r.specimen?.display || label((r.contained || []).find(x=>x.resourceType==='Specimen' && '#'+x.id===r.specimen?.reference)?.type,'');
        let test=c.code || (c===r?r.code:null);
        if(legacyCase && test?.text==='Left ventricular ejection fraction' && unit==='%'){
          test={...test,coding:test.coding?.map(x=>x.system==='http://loinc.org' && x.code==='33878-0'
            ? {...x,code:'10230-1',display:'Left ventricular Ejection fraction'} : x)};
        }
        const testKey=(test?.coding||[]).filter(x=>x.code).map(x=>[x.system || '',x.code]).sort();
        const identity=JSON.stringify(testKey.length?testKey:name);
        const unitKey=JSON.stringify([unit,q.system,q.code]);
        const rangeKey=JSON.stringify(ranges);
        const methodKey=JSON.stringify(r.method || null);
        const incompatible=bound=>bound && ((!unit && !q.code) ||
          (bound.system && q.system && bound.system!==q.system) ||
          (bound.code && q.code ? bound.code!==q.code : (bound.unit || bound.code) && (bound.unit || bound.code)!==unit));
        const badUnits=incompatible(range.low)||incompatible(range.high);
        const rangeIssue=ranges.length>1?'Multiple reference ranges':badUnits?'Range units do not match':
          range.low?.value>range.high?.value?'Check reference range':
          range.low?.comparator || range.high?.comparator ? 'Range includes a comparator' :
          range.age || range.appliesTo?.length || range.type ? 'Range has special criteria' : '';
        const lo=!rangeIssue && Number.isFinite(range.low?.value)?range.low.value:undefined;
        const hi=!rangeIssue && Number.isFinite(range.high?.value)?range.high.value:undefined;
        const usable=['final','amended','corrected'].includes(r.status);
        const category=testPicker.category(r);
        const isolation=(!unit || !usable || !testKey.length || rangeIssue || (!specimen && r.specimen))?labs.length:null;
        const signature=JSON.stringify([identity,test?.coding || name,unitKey,rangeKey,sourceKey,methodKey,specimen,category,isolation]);
        let lab = labMap.get(signature);
        if (!lab) {
          lab = {key: 'result-' + labs.length, name, code: code(test), concept:test, category,unit:resultUnit(q),lo,hi,method,source,specimen,rangeIssue,
            dimensions:{identity,unitKey,rangeKey,methodKey,sourceKey,specimen},
            isolated:isolation!==null, suppressFallback:!!rangeIssue || !usable || !unit || !!ranges.length,
            missingContext:['laboratory','other'].includes(category) && (!method || !source || !ranges.length),
            ref: rangeIssue || range.text || [lo != null ? '≥ ' + lo : '', hi != null ? '≤ ' + hi : ''].filter(Boolean).join('; ') || 'Not supplied', vals: []};
          labMap.set(signature, lab); labs.push(lab);
        }
        const interpretationCodes=(c.interpretation || (c===r?r.interpretation:[]) || []).flatMap(x=>x.coding||[]).filter(x=>x.system==='http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation'||x.system==='http://hl7.org/fhir/v3/ObservationInterpretation').map(x=>x.code);
        const flags=[...new Set(interpretationCodes.map(x=>['H','HH','HU','>'].includes(x)?'high':['L','LL','LU','<'].includes(x)?'low':x==='N'?'normal':null).filter(Boolean))];
        lab.vals.push(linked([at[0], at[1], q.value, flags.length===1?flags[0]:null,when,r.status || 'unknown'],r,c));
      }
    }
    testPicker.shortenSeries(labs);
    const historyGroups=new Map();
    const families=new Map();
    for (const l of labs) {
      l.vals.sort((a,b)=>month(a)-month(b) || Date.parse(a[4])-Date.parse(b[4]));
      const key=l.dimensions.identity;
      if (!families.has(key)) families.set(key,[]);
      families.get(key).push(l);
    }
    for (const group of families.values()) {
      const reasons=Object.entries({unitKey:'units',rangeKey:'reference ranges',methodKey:'methods',sourceKey:'sources',specimen:'specimens'})
        .filter(([key])=>new Set(group.map(l=>l.dimensions[key])).size>1).map(([,name])=>name);
      for (const l of group) {
        const state=l.vals[0][5];
        const pending=!['final','amended','corrected'].includes(state);
        l.noTrend=l.isolated || l.missingContext;
        const why=[!l.unit?'Unit missing':'', l.rangeIssue, pending?(state==='preliminary'?'Result may still change':'Result not final'):'',
          !pending && l.unit && !l.rangeIssue && reasons.length?'Different '+(reasons.includes('units')?'units':reasons.join(' and ')):'',
          !reasons.length && group.length>1 && l.isolated && !pending && l.unit && !l.rangeIssue?'Comparison uncertain':'',
          l.vals.length>1 && l.missingContext?'Comparison details incomplete':''].filter(Boolean);
        l.comparisonNote='';
        if (why.length) {
          if (!l.noTrend && group.some(other=>!other.unit)) l.comparisonNote='Another result is missing its unit, so we show this one separately.';
          else if (!l.noTrend) l.comparisonNote=why.join(' · ')+' · Shown separately';
          else if (pending) l.comparisonNote=why.join(' · ')+'. It’s too early to compare this result with past results.';
          else if (!l.unit) l.comparisonNote='The unit is missing, so we can’t compare this number with past results.';
          else if (l.rangeIssue) l.comparisonNote=l.rangeIssue+'. We can’t reliably compare this result with past results.';
          else l.comparisonNote='Some test details are missing, so we can’t tell how your results have changed over time.';
        }
        if(group.length>1)l.seriesLabel=[l.unit,reasons.includes('sources')?l.source:'',reasons.includes('methods')?l.method:'',reasons.includes('specimens')?l.specimen:'',
          reasons.includes('reference ranges')?l.ref:'',pending?state:''].filter(Boolean).join(' · ');
        // A history table may show different ranges side by side. Keep the
        // stricter timeline trend groups and their comparison rules unchanged.
        if(!l.isolated && l.concept?.coding?.some(c=>c.code)){
          const {identity,unitKey,sourceKey,methodKey,specimen}=l.dimensions;
          const key=JSON.stringify([identity,unitKey,sourceKey,methodKey,specimen,l.category]);
          if(!historyGroups.has(key))historyGroups.set(key,historyGroups.size);
          l.historyGroup=historyGroups.get(key);
        }
        delete l.dimensions;
      }
    }
    for (const r of lists.DiagnosticReport || []) {
      if (['entered-in-error','cancelled'].includes(r.status)) continue;
      const when = r.effectiveDateTime || r.effectivePeriod?.start || r.issued;
      const at = remember(when), name = label(r.code, 'Diagnostic report');
      // Do not assume every DiagnosticReport is imaging or turn narrative into numeric results.
      dated.tests.push(displayRow(r, name, when, '', r.conclusion || 'Narrative result not supplied'));
      if (at && (r.category || []).some(x => x.coding?.some(c => ['RAD','imaging'].includes(c.code)))) other.img.push(['report-' + r.id, at, name, r.conclusion || 'Narrative not supplied', r.conclusion || 'Narrative not supplied']);
    }
    // Only use readings explicitly linked to this patient's encounter.
    const vitalsByVisit = new Map();
    for (const obs of lists.Observation || []) {
      if (['entered-in-error','cancelled'].includes(obs.status)) continue;
      const encounter = /(?:^|\/)Encounter\/([^/]+)(?:\/_history\/[^/]+)?$/.exec(obs.encounter?.reference || '');
      if (!encounter) continue;
      const parts = {};
      for (const measurement of [obs, ...(obs.component || [])]) {
        const quantity = measurement.valueQuantity;
        if (!Number.isFinite(quantity?.value)) continue;
        const unit = quantity.code || quantity.unit || '';
        for (const coding of measurement.code?.coding || []) {
          if (coding.system !== 'http://loinc.org') continue;
          const kind = {'8480-6':'top', '8462-4':'bottom', '8867-4':'pulse'}[coding.code];
          if (!kind || !(kind === 'pulse' ? /^(?:\/min|beats?\/min|bpm)$/i : /^(?:mm\[Hg\]|mmHg|mm Hg)$/i).test(unit)) continue;
          parts[kind] = (quantity.comparator || '') + quantity.value;
        }
      }
      const readings = [];
      if (parts.top && parts.bottom) readings.push('Blood pressure: ' + parts.top + '/' + parts.bottom + ' mmHg');
      else if (parts.top || parts.bottom) readings.push('Blood pressure (' + (parts.top ? 'top' : 'bottom') + ' number): ' + (parts.top || parts.bottom) + ' mmHg');
      if (parts.pulse) readings.push('Pulse: ' + parts.pulse + ' beats per minute');
      if (!readings.length) continue;
      if (!vitalsByVisit.has(encounter[1])) vitalsByVisit.set(encounter[1], []);
      const when = obs.effectiveDateTime || obs.effectiveInstant || obs.effectivePeriod?.start || '';
      for (const reading of readings) vitalsByVisit.get(encounter[1]).push({when,reading});
    }
    const acute = [], otherVisits = [];
    for (const r of lists.Encounter || []) {
      if (r.status === 'entered-in-error') continue;
      const when = r.period?.start, at = remember(when);
      const cls = r.class?.code || '', type = ['IMP','ACUTE','NONAC'].includes(cls) ? 'hosp' : cls === 'EMER' ? 'er' :
        cls === 'UC' || r.type?.some(t=>[t.text,...(t.coding||[]).map(c=>c.display)].some(x=>/^urgent care( visit| encounter)?$/i.test(x||''))) ? 'uc' : null;
      const name = (r.reasonCode || []).map(x => label(x)).join('; ') || (r.type || []).map(x => label(x)).join('; ') || 'Encounter';
      const period = [r.period?.start, r.period?.end].filter(Boolean).join(' to ');
      const place = r.location?.map(x => x.location?.display).filter(Boolean).join(', ') || r.serviceProvider?.display || '';
      if (!at || !type) {
        otherVisits.push(linked({...displayRow(r, name, when, cls, period), visitType:type, visitEnd:r.period?.end, place},r));
        continue;
      }
      const rel = {};
      for (const c of explicitConditions((r.diagnosis || []).map(d => d.condition))) rel[c.key] = ['doc', 'Encounter.diagnosis links to this condition.'];
      acute.push(linked({id: 'encounter-' + r.id, type, at, name, vitals:type === 'hosp' ? vitalsByVisit.get(r.id) || [] : [], visitStart:when, visitEnd:r.period?.end, place, code: code(r.type?.[0]), stay: period || 'Not recorded', more: 'Source: Encounter/' + r.id + ' · Status: ' + r.status, rel},r));
    }
    const readAllergy = typeof module !== 'undefined' && module.exports ? require('./allergy-record.js') : root.HTT_ALLERGY;
    const allergies = (lists.AllergyIntolerance || []).map(r => {const row=readAllergy(r,label);return row && linked(row,r);}).filter(Boolean);
    for (const r of lists.Immunization || []) {
      if (r.status !== 'completed') continue;
      const when = r.occurrenceDateTime || r.occurrenceString;
      remember(when); dated.vax.push(displayRow(r, label(r.vaccineCode, 'Vaccine'), when, 'Recorded as completed'));
    }
    for (const r of lists.Procedure || []) {
      if (['entered-in-error','not-done'].includes(r.status)) continue;
      const when = r.performedDateTime || r.performedPeriod?.start || r.performedString;
      remember(when); dated.procs.push(displayRow(r, label(r.code, 'Procedure'), when, r.status || 'Status not supplied', label(r.outcome, '')));
    }
    const minMonth = dates.length ? Math.min(...dates) : current - 59;
    const maxMonth = dates.length ? Math.max(current, ...dates) : current;
    const rel = {}, labsBy = {};
    conditions.push(other);
    for (const c of conditions) {
      const matches=conditionTests && !c.unassigned ? conditionTests.suggestions((c.sourceRecords||[]).map(x=>x.resource),labs,dated.tests.concat(dated.procs)) : {labKeys:[],groups:[],guide:[],sources:[]};
      c.suggestedLabKeys=matches.labKeys;
      c.suggestedStudies=matches.groups;
      c.testGuide=matches.guide;
      c.testSources=matches.sources;
      rel[c.key]=matches.labKeys.slice();
      labsBy[c.key]=matches.labKeys.slice();
    }
    labsBy.ua = labs.slice(0, 3).map(x => x.key);
    const conditionAliases = {};
    for (const c of conditions) for (const r of c.sourceRecords || []) {
      if (r.resource.id) conditionAliases['condition-' + r.resource.id] = c.key;
    }
    const death = deathLabel(patient);
    const age = death || patientAge(patient, now);
    const ageLabel = death || (age.endsWith(' old') ? age : 'Age ' + age);
    const patientData = {death, ageLabel, birthYear:/^\d{4}-\d{2}-\d{2}$/.test(patient.birthDate||'')?Number(patient.birthDate.slice(0,4)):null,syntheticDemo: (patient.identifier || []).some(i => i.system === 'https://health-through-time.example/synthetic'), name: patientName(patient) + ' · ' + age, label: patientName(patient), since: Math.floor(minMonth / 12), conditionAliases,
      chips: ['', '', dates.length ? 'Records back to ' + Math.floor(minMonth / 12) : 'No dated records returned'],
      conds: conditions, labs, labsBy, rel, acute, dated, otherVisits, reviews: [], reports: [], views: [], conf: {}, presc,
      q2: {meds: Array.from(medications.keys()).slice(0, 3), labs: labs.slice(0, 3).map(x => x.key), from: minMonth}};
    const shareSource={
      allergyHistory:(lists.AllergyIntolerance||[]).filter(r=>
        r.clinicalStatus?.coding?.some(c=>['inactive','resolved'].includes(c.code)) ||
        r.verificationStatus?.coding?.some(c=>c.code==='refuted')),
      counts, medications:medicationResources, patientId:patient.id, base:serverUrl?.replace(/\/$/,''),
      uri:serverUrl==='urn:htt:riverbend'?'urn:htt:riverbend':
        (/^https?:\/\//.test(serverUrl)?new URL(serverUrl).origin:'urn:htt:smart-sandbox'),
      identifiers:[patient.id,...(patient.identifier||[]).map(x=>x.value)].filter(Boolean),
      origin:row=>origins.get(row)
    };
    return {patientData, shareSource, medicationStatements:medicationStatements(patient,lists.MedicationStatement,medicationResources), allergies, minMonth, maxMonth, counts, warnings, storageId: encodeURIComponent(serverUrl + '|' + patient.id)};
  }
  function scopeGranted(scope, resourceType) {
    if (!scope?.trim()) return true;
    return scope.split(/\s+/).some(grant => {
      const match = /^(?:patient|user)\/(\*|[A-Za-z0-9]+)\.(?:read|\*|c?ru?d?s?)(?:\?.*)?$/.exec(grant);
      return !!match && (match[1] === '*' || match[1] === resourceType);
    });
  }
  const availabilityNames = {
    Condition:'Health conditions', MedicationRequest:'Prescriptions', MedicationStatement:'Reported medicine use',
    MedicationDispense:'Pharmacy fills', MedicationAdministration:'Medicines given during care',
    AllergyIntolerance:'Allergies', Observation:'Lab results and vital signs', Encounter:'Visits',
    Immunization:'Vaccines', Procedure:'Procedures', DiagnosticReport:'Test reports'
  };
  function availabilityMessage(type, result) {
    const name = availabilityNames[type] ? availabilityNames[type] + ' (' + type + ')' : type;
    const message = typeof result === 'number' ? result + (result === 1 ? ' record returned.' : ' records returned.') : result;
    return name + ': ' + message;
  }
  const api = {fillInfo, availabilityMessage, scopeGranted, mapRecord, origin:row=>origins.get(row), orderStatusText, medicationStatements, belongs, date, patientName, dosageText};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HTT_FHIR = api;
})(typeof window === 'undefined' ? globalThis : window);
