const test = require('node:test');
const assert = require('node:assert/strict');
const {mapRecord, dosageText, scopeGranted} = require('../assets/fhir-data.js');
const {patient, input, subject, concept} = require('./fixtures.js');
const now = new Date('2026-12-08T12:00:00Z');
const convert = data => mapRecord(patient, data, 'https://example.org/fhir', now);
test('scopeGranted recognizes SMART v1 and v2 read grants for a type or wildcard', () => {
  for (const prefix of ['patient', 'user']) {
    for (const grant of ['Observation.read', '*.read', 'Observation.r', 'Observation.rs', '*.rs', 'Observation.*', '*.*', 'Observation.cruds']) {
      assert.equal(scopeGranted('openid '+prefix+'/'+grant+' fhirUser', 'Observation'), true, grant);
    }
  }
});

test('scopeGranted rejects missing types and grants without read access', () => {
  for (const scope of ['patient/Condition.read', 'patient/Observation.write', 'user/Observation.s', 'openid fhirUser']) {
    assert.equal(scopeGranted(scope, 'Observation'), false, scope);
  }
});

test('scopeGranted preserves searches when no scope list is returned', () => {
  for (const scope of [undefined, null, '', '  ']) assert.equal(scopeGranted(scope, 'Observation'), true);
});

test('uses sandbox identity and only documented medication-condition links', () => {
  const {patientData: d} = convert(input);
  assert.equal(d.name, 'Class Demo · 66');
  assert.equal(d.conds[0].meds[0].name, 'Example medicine A');
  assert.equal(d.conds.find(c => c.unassigned).meds[0].name, 'Undated example medicine');
  assert.deepEqual(d.reviews, []);
  assert.deepEqual(d.conf, {});
});
test('order date is a point, not an invented treatment interval', () => {
  const d = convert(input).patientData;
  const segment = d.conds[0].meds[0].segs[0];
  assert.deepEqual(segment[1], [2022, 3]);
  assert.deepEqual(segment[2], [2022, 3]);
  assert.match(segment[5].n, /does not establish/);
});
test('undated medications stay visible without fabricated timeline dates', () => {
  const d = convert(input);
  assert.deepEqual(d.patientData.conds.find(c => c.unassigned).meds[0].segs, []);
  assert(d.warnings.some(x => x.includes('rx-undated')));
});
test('rejects records for another patient and erroneous/refuted conditions', () => {
  const d = convert({Condition: [...input.Condition,
    {...input.Condition[0], id:'wrong-patient', subject:{reference:'Patient/another'}},
    {...input.Condition[0], id:'refuted', verificationStatus:{coding:[{code:'refuted'}]}}
  ]});
  assert.equal(d.patientData.conds.filter(c => !c.unassigned).length, 1);
  assert.equal(d.patientData.conds[0].sourceRecords[0].id, 'Condition/diabetes');
});
test('does not combine different result units or manufacture reference ranges', () => {
  const d = convert({Observation:[...input.Observation,
    {...input.Observation[0], id:'different-unit', valueQuantity:{value:6,unit:'mmol/L'}},
    {...input.Observation[0], id:'with-range', referenceRange:[{high:{value:100,unit:'mg/dL'}}]}
  ]}).patientData;
  assert.equal(d.labs.length,3);
  assert.equal(d.labs[0].vals.length,2);
  assert.equal(d.labs[0].hi,undefined);
  assert.equal(d.labs[0].ref,'Not supplied');
  assert.equal(d.dated.tests[0].result,'Negative');
});
test('does not convert outpatient visits into emergency/urgent care events', () => {
  const d = convert(input).patientData;
  assert.equal(d.acute.length,1);
  assert.equal(d.acute[0].type,'er');
  assert.equal(d.otherVisits[0].name,'Example office visit');
});
test('retains record sources for allergies, completed vaccinations and procedures', () => {
  const d = convert(input);
  assert.equal(d.allergies[0].src,'fhir');
  assert.equal(d.allergies[0].reaction,'Rash');
  assert.equal(d.patientData.dated.vax[0].name,'Example vaccine');
  assert.equal(d.patientData.dated.procs[0].name,'Example procedure');
});
test('empty records remain empty, with no sample patients or invented history', () => {
  const d = convert({});
  assert.equal(d.patientData.conds.length,1);
  assert.equal(d.patientData.labs.length,0);
  assert.equal(d.patientData.acute.length,0);
  assert.equal(d.patientData.conds[0].meds.length,0);
  assert.equal(d.maxMonth,2026*12+11);
});
test('excludes medication proposals, do-not-perform orders and erroneous results', () => {
  const d = convert({MedicationRequest: [
    {...input.MedicationRequest[0], intent:'proposal'},
    {...input.MedicationRequest[0], doNotPerform:true}
  ], Observation:[{...input.Observation[0],status:'entered-in-error'}]}).patientData;
  assert.equal(d.conds[0].meds.length,0);
  assert.equal(d.labs.length,0);
});
test('shows the once-daily structured schedule used by sandbox medication records', () => {
  const text = dosageText({timing:{repeat:{frequency:1,period:1,periodUnit:'d'}},doseAndRate:[{doseQuantity:{value:1}}]});
  assert.match(text,/once a day/);
  assert.match(text,/unit not supplied/);
  assert.doesNotMatch(text,/tablet|mg/);
});
test('keeps the original free-text SIG intact', () => {
  assert.equal(dosageText({text:'Follow the taper instructions supplied.',timing:{repeat:{frequency:1,period:1,periodUnit:'d'}}}), 'Follow the taper instructions supplied.');
});
test('preserves ranges, as-needed use, route and supplied dose units', () => {
  const text=dosageText({timing:{repeat:{frequency:1,frequencyMax:2,period:1,periodUnit:'d'}},asNeededBoolean:true,route:concept('Oral'),doseAndRate:[{doseQuantity:{value:5,unit:'mg'}}]});
  assert.match(text,/1–2 times a day/);assert.match(text,/as needed/);assert.match(text,/Route: Oral/);assert.match(text,/5 mg/);
});
test('does not assume a frequency when it is absent', () => {
  assert.equal(dosageText({timing:{repeat:{period:6,periodUnit:'h'}}}), '');
});
test('mapping uses structured frequency in the medication list and order detail', () => {
  const r={...input.MedicationRequest[0],dosageInstruction:[{timing:{repeat:{frequency:2,period:1,periodUnit:'d'}},doseAndRate:[{doseQuantity:{value:10,unit:'mg'}}]}]};
  const med=convert({Condition:input.Condition,MedicationRequest:[r]}).patientData.conds[0].meds[0];
  assert.match(med.sub,/10 mg.*twice a day/);
  assert.match(med.segs[0][5].l.find(([name])=>name==='Directions')[1],/twice a day/);
});
test('active prescription comparisons exclude ended and inpatient orders, retain undated orders and match RxNorm aliases',()=>{
  const rx=(id,text,extra={})=>({...input.MedicationRequest[0],id,medicationCodeableConcept:{text,coding:[{system:'http://www.nlm.nih.gov/research/umls/rxnorm',code:'123456'}]},...extra});
  const meds=orders=>convert({MedicationRequest:orders}).patientData.conds.flatMap(c=>c.meds).filter(m=>!m.ref);
  const first=rx('first','Example');
  const excluded=[rx('old','Example',{dosageInstruction:[{timing:{repeat:{boundsPeriod:{end:'2020-01-01'}}}}]}),rx('hospital','Example',{category:[{coding:[{system:'http://terminology.hl7.org/CodeSystem/medicationrequest-category',code:'inpatient'}]}]})];
  assert(!meds([first,...excluded])[0].reviewReason);
  const [multiple]=meds([first,rx('other','Example',{authoredOn:null,dosageInstruction:[]})]);
  assert.match(multiple.orderList,/Date not recorded — Directions not supplied/);
  assert.equal(multiple.currentDirections,'');
  assert(meds([first,rx('alias','Alternate name')]).every(m=>m.reviewReason.includes('Possible duplicate')));
});
test('invalid and ambiguous ranges never create derived high or low flags',()=>{
  for(const referenceRange of [[{high:{value:8,unit:'mmol/L'}}],[{low:{value:120},high:{value:90}}],[{high:{value:105}},{high:{value:130}}]]){
    const [lab]=convert({Observation:[{...input.Observation[0],referenceRange}]}).patientData.labs;
    assert.equal(lab.lo,undefined);assert.equal(lab.hi,undefined);
    assert(lab.suppressFallback && lab.noTrend && lab.rangeIssue);
  }
});
test('incomplete lab context suppresses trends and same-month results use full dates',()=>{
  const obs=input.Observation[0];
  const [lab]=convert({Observation:['2026-04-30','2026-04-01'].map((effectiveDateTime,i)=>({...obs,id:'day'+i,effectiveDateTime}))}).patientData.labs;
  assert.equal(lab.vals.at(-1)[4],'2026-04-30');
  assert(lab.noTrend);
  assert.match(lab.comparisonNote,/Some test details are missing/);
});

test('MedicationStatement distinguishes reported use from orders, preserves dates and ignores other patients and errors',()=>{
 const base={resourceType:'MedicationStatement',subject,informationSource:subject,status:'active'};
 const reports=[
   {...base,id:'A',dateAsserted:'2026-03-12T23:59:00-08:00',effectivePeriod:{start:'2026-02-01',end:'2026-03-09'},medicationReference:{reference:'Medication/x'},dosage:[{text:'One tablet daily'}]},
   {...base,id:'A'},
   {...base,id:'B',status:'not-taken',informationSource:{reference:'Practitioner/abc'},medicationReference:{reference:'#m'},contained:[{resourceType:'Medication',id:'m',code:{text:'Medicine B'}}]},
   {...base,id:'C',status:'completed',informationSource:null,effectiveDateTime:'2025-04',medicationCodeableConcept:{text:'Medicine C'}},
   {...base,id:'D',status:'entered-in-error'},
   {...base,id:'E',subject:{reference:'Patient/other'}},
   {...base,id:'F',subject:{reference:'Group/'+patient.id}}
 ];
 const result=convert({MedicationStatement:reports,Medication:[{resourceType:'Medication',id:'x',code:{text:'Medicine A'}}]});
 const rows=result.medicationStatements;
 assert.equal(rows.length,3);
 assert.equal(rows[0].name,'Medicine A');
 assert.equal(rows[0].sub,'Reported as taking · Source: patient');
 assert.match(rows[0].extra,/Reported 03\/12\/2026 · Start 02\/01\/2026 · End 03\/09\/2026 · Recorded directions: One tablet daily/);
 assert.equal(rows[1].name,'Medicine B');
 assert.equal(rows[1].sub,'Not taken · Source: clinician');
 assert.equal(rows[1].extra,'Report date not recorded');
 assert.match(rows[2].sub,/Finished · Source not recorded/);
 assert.match(rows[2].extra,/Use date 04\/2025/);
 assert(!result.patientData.conds.some(c=>c.meds.length));
});

const aspirinName = 'Aspirin 81 MG Oral Tablet';
function aspirinOrder(id, status, text = aspirinName, rxCode) {
  const coding = rxCode ? [{system:'http://www.nlm.nih.gov/research/umls/rxnorm', code:rxCode}] : [];
  return {...input.MedicationRequest[0], id, status, medicationCodeableConcept:{text, coding}};
}
const medicationRows = data => data.conds.flatMap(c => c.meds).filter(m => !m.ref);

test('paused and finished orders use plain words and keep the codes in details', () => {
  const orders = [aspirinOrder('a','on-hold'), aspirinOrder('b','completed')];
  for (const inpatient of [false,true]) {
    const MedicationRequest = inpatient ? orders.map(r => ({...r,category:[{coding:[
      {system:'http://terminology.hl7.org/CodeSystem/medicationrequest-category',code:'inpatient'}
    ]}]})) : orders;
    const [med] = medicationRows(convert({MedicationRequest}).patientData);
    assert.equal(med.historyOnly,inpatient);
    assert.equal(med.routineActive,false);
    for (const display of [med.sub,med.recordText]) {
      assert.match(display,/Order status: Paused, Finished/);
      assert.doesNotMatch(display,/on-hold|completed|source status/);
    }
    assert.deepEqual(med.segs.map(s => s[5].l.find(([k]) => k==='Order status')[1]),
      ['Paused (on-hold)','Finished (completed)']);
    assert.deepEqual(med.segs.map(s => s[5].orderStatus),['on-hold','completed']);
  }
});

test('draft orders create no medication, prescriber, timeline entry or counted order', () => {
  const draft = aspirinOrder('draft','draft');
  const {patientData,counts} = convert({MedicationRequest:[draft]});
  assert.equal(counts.MedicationRequest,0);
  assert.deepEqual(medicationRows(patientData),[]);
  assert.deepEqual(patientData.presc,{});
  assert.deepEqual(patientData.q2.meds,[]);
  const [med] = medicationRows(convert({MedicationRequest:[draft,aspirinOrder('signed','active')]}).patientData);
  assert.deepEqual(med.sourceOrders.map(x => x.resource.id),['signed']);
  assert.equal(med.reviewReason,undefined);
});

test('RxNorm groups spelling variants under the first display name and preserves lookups', () => {
  const a = aspirinOrder('a','active',aspirinName,'243670');
  const b = aspirinOrder('b','active',aspirinName.toLowerCase(),'243670');
  b.requester = {display:'Example prescriber'};
  const alias = aspirinOrder('c','completed','ASA 81 mg tablet','243670');
  const data = convert({MedicationRequest:[a,b,alias],Condition:input.Condition}).patientData;
  const rows = medicationRows(data);
  assert.equal(rows.length,1);
  assert.equal(rows[0].name,aspirinName);
  assert.equal(rows[0].sourceOrders.length,3);
  assert.equal(rows[0].routineActive,true);
  assert.equal(data.presc[aspirinName],'Example prescriber');
  assert.deepEqual(data.q2.meds,[aspirinName]);
  assert.match(rows[0].reviewReason,/Possible duplicate/);
});

test('different aspirin strengths stay separate even with a shared ingredient code', () => {
  for (const code of [undefined,'1191']) {
    const orders = [aspirinOrder('a','active',aspirinName,code),
      aspirinOrder('b','active','Aspirin 325 mg Oral Tablet',code)];
    const rows = medicationRows(convert({MedicationRequest:orders}).patientData);
    assert.deepEqual(rows.map(m => m.name),[aspirinName,'Aspirin 325 mg Oral Tablet']);
    for (const med of rows) assert.match(med.reviewReason,/Multiple strengths/);
  }
});

test('without RxNorm the grouping key ignores capitalization and extra spaces', () => {
  const orders = [aspirinOrder('a','active'),aspirinOrder('b','completed','  aspirin  81 mg oral   tablet ')];
  const rows = medicationRows(convert({MedicationRequest:orders}).patientData);
  assert.equal(rows.length,1);
  assert.equal(rows[0].name,aspirinName);
  assert.equal(rows[0].sourceOrders.length,2);
});

test('unrecognized and missing order statuses are unknown, never active', () => {
  for (const status of ['unknown',undefined,'other','constructor']) {
    const [med] = medicationRows(convert({MedicationRequest:[aspirinOrder('a',status)]}).patientData);
    assert.match(med.sub,/Order status: Unknown/);
    assert.equal(med.active,false);
    assert.equal(med.routineActive,false);
  }
});

test('cancelled, stopped and active orders retain the original status only in details and source data', () => {
  for (const [status,words] of [['cancelled','Cancelled before starting'],['stopped','Stopped'],['active','Active']]) {
    const [med] = medicationRows(convert({MedicationRequest:[aspirinOrder('a',status)]}).patientData);
    assert(med.sub.endsWith('Order status: '+words));
    assert.equal(med.segs[0][5].l.find(([k]) => k==='Order status')[1],words+' ('+status+')');
    assert.equal(med.sourceOrders[0].resource.status,status);
    assert.equal(med.routineActive,status==='active');
  }
});

test('fills and administrations still find a grouped prescription under a second spelling', () => {
  const a=aspirinOrder('a','on-hold',aspirinName,'243670');
  const b=aspirinOrder('b','completed','ASA 81 mg tablet','243670');
  const record={subject,status:'completed',medicationCodeableConcept:{text:'ASA 81 mg tablet'}};
  const rows=medicationRows(convert({
    MedicationRequest:[a,b],
    MedicationDispense:[{...record,id:'fill',whenHandedOver:'2026-02-01'}],
    MedicationAdministration:[{...record,id:'dose',effectiveDateTime:'2026-02-02'}]
  }).patientData);
  assert.equal(rows.length,1);
  assert.equal(rows[0].sourceDispenses.length,1);
  assert.equal(rows[0].administrationSegments.length,1);
});

test('age uses local calendar days, weeks and completed months until the second birthday',()=>{
  const age=(birthDate,y,m,d)=>mapRecord({...patient,birthDate},{},'https://example.org',new Date(y,m-1,d,0,5)).patientData.ageLabel;
  assert.equal(age('2026-03-07',2026,3,8),'1 day old');
  assert.equal(age('2026-03-07',2026,4,3),'27 days old');
  assert.equal(age('2026-03-07',2026,4,4),'4 weeks old');
  assert.equal(age('2026-10-13',2026,12,16),'9 weeks old');
  assert.equal(age('2026-10-13',2027,1,13),'3 months old');
  assert.equal(age('2024-08-31',2025,2,28),'6 months old');
  assert.equal(age('2024-10-13',2026,10,12),'23 months old');
  assert.equal(age('2024-10-13',2026,10,13),'Age 2');
});

test('Record availability leads with a plain name for every FHIR search',()=>{
  const {availabilityMessage}=require('../assets/fhir-data.js');
  for(const [type,label] of Object.entries({
    Condition:'Health conditions', MedicationRequest:'Prescriptions', MedicationStatement:'Reported medicine use',
    MedicationDispense:'Pharmacy fills', MedicationAdministration:'Medicines given during care',
    AllergyIntolerance:'Allergies', Observation:'Lab results and vital signs', Encounter:'Visits',
    Immunization:'Vaccines', Procedure:'Procedures', DiagnosticReport:'Test reports'
  })){
    assert.equal(availabilityMessage(type,17),label+' ('+type+'): 17 records returned.');
    assert.equal(availabilityMessage(type,1),label+' ('+type+'): 1 record returned.');
  }
});

test('display units use familiar forms without changing the original Observation',()=>{
  for(const [code,display] of [['mm[Hg]','mmHg'],['/min','/min'],['[in_i]','in'],['[lb_av]','lb'],
    ['Cel','°C'],['[degF]','°F'],['kg/m2','kg/m²'],['mg/dL','mg/dL']]){
    const obs={...input.Observation[0],valueQuantity:{value:70,unit:code,code,system:'http://unitsofmeasure.org'}};
    const before=structuredClone(obs);
    assert.equal(convert({Observation:[obs]}).patientData.labs[0].unit,display);
    assert.deepEqual(obs,before);
  }
  const obs={...input.Observation[0],valueQuantity:{value:70,unit:'mm Hg',code:'mm[Hg]'}};
  assert.equal(convert({Observation:[obs]}).patientData.labs[0].unit,'mm Hg');
});

test('teaching cases use corrected codes, complete blood pressure panels and no empty arrays',()=>{
  const dir=require('node:path').join(__dirname,'../assets/cases');
  const fs=require('node:fs');
  let ef=0,eyes=0;
  for(const file of fs.readdirSync(dir).filter(name=>name.endsWith('.json'))){
    const json=fs.readFileSync(dir+'/'+file,'utf8');
    assert.doesNotMatch(json,/24627-2|26390003|233529009|73761001|86259008|33878-0/,file);
    const bundle=JSON.parse(json,(key,value)=>{
      if(Array.isArray(value))assert(value.length,file+' has an empty '+key);
      return value;
    });
    let panels=0;
    for(const {resource:r,request,fullUrl} of bundle.entry){
      if(bundle.type==='transaction')assert(fullUrl==='https://r4.smarthealthit.org/'+request.url ||
        /^urn:uuid:[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(fullUrl),r.id);
      if(r.resourceType==='Observation' && Number.isFinite(r.valueQuantity?.value) &&
         r.category?.some(c=>c.coding?.some(x=>x.code==='laboratory'))){
        const result=r.valueQuantity;
        const bounds=(r.referenceRange||[]).flatMap(range=>[range.low,range.high]).filter(Boolean);
        const label=file+' '+r.id;
        assert(bounds.length,label);
        assert.equal(result.system,'http://unitsofmeasure.org',label);
        assert(result.code && result.unit,label);
        for(const bound of bounds){
          assert(Number.isFinite(bound.value),label);
          for(const field of ['unit','system','code'])assert.equal(bound[field],result[field],label);
        }
      }
      if(r.resourceType==='Observation' && r.category?.some(c=>c.coding?.some(x=>x.code==='vital-signs'))){
        assert(!r.code.coding.some(c=>['8480-6','8462-4'].includes(c.code)),r.id);
        if(r.code.coding.some(c=>c.code==='85354-9')){
          panels++;
          const [top,bottom]=r.component;
          assert.equal(top.code.coding[0].code,'8480-6');
          assert.equal(bottom.code.coding[0].code,'8462-4');
          assert(Number.isFinite(top.valueQuantity.value));
          if(file==='oncology-crc.json'){
            assert.equal(top.referenceRange[0].high.value,130);
            assert.equal(bottom.dataAbsentReason.coding[0].code,'not-performed');
            assert(!Object.keys(bottom).some(k=>k.startsWith('value')));
          }else assert(Number.isFinite(bottom.valueQuantity.value));
        }
      }
      if(r.resourceType==='Observation' && /left ventricular ejection fraction|LVEF/i.test(r.code.text)){
        assert.equal(r.code.coding[0].code,'10230-1');
        assert.equal(r.code.coding[0].display,'Left ventricular Ejection fraction');
        ef++;
      }
      if(r.resourceType==='Procedure' && r.code.text==='Dilated retinal eye examination'){
        assert.equal(r.code.coding[0].code,'2023F');
        eyes++;
      }
    }
    if(file==='eleanor.json')assert.equal(panels,19);
    if(file==='oncology-crc.json')assert.equal(panels,72);
  }
  assert.equal(ef,10);
  assert.equal(eyes,2);
});

test('Riverbend collection entries have full URLs matching their resource type and ID',()=>{
  const bundle=require('../assets/cases/riverbend.json');
  assert.equal(bundle.entry.length,5);
  for(const {fullUrl,resource} of bundle.entry){
    assert.equal(fullUrl,`https://riverbend.example.org/fhir/${resource.resourceType}/${resource.id}`);
  }
});
