const test=require('node:test');
const assert=require('node:assert/strict');
const {excerpts,activity,medicationChanges,direction,results}=require('../assets/milestone.js').HTTMilestones;

test('Quoted symptom sentences keep decimals and avoid alerting for negative or improved symptoms',()=>{
 const text='She reported no dizziness. Her swelling had settled. She felt less thirsty. No more shaky spells. Her A1c fell to 7.6%, but nausea made meals difficult.';
 const items=excerpts([{text},{text}]);
 assert.deepEqual(items.map(x=>x.alert),[false,false,false,false,true]);
 assert.equal(items.at(-1).sentence,'Her A1c fell to 7.6%, but nausea made meals difficult.');
});
test('Activity interpretation applies only to an identified scale',()=>{
 for(const [next,tone] of [['High','worse'],['Low','improved'],['Moderate','same']]){
   const pair='Moderate disease activity → '+next+' disease activity';
   assert.equal(activity('Rheumatoid arthritis',pair).tone,tone);
   assert.equal(activity('Another condition',pair),undefined);
 }
});
test('Orders distinguish prescribing from use, changed directions and dated stops',()=>{
 const date='2025-05-13';
 const meds=[{name:'Example',sourceOrders:[
   {id:'one',status:'active',authoredOn:date},{id:'two',status:'active',authoredOn:date},
   {status:'stopped',note:[{text:date+': Stopped because of nausea.'}]},
   {status:'stopped',note:[{text:'Stopped.'}]},{status:'active',reportedBoolean:true,authoredOn:date}
 ].map(resource=>({resource:{intent:'order',...resource}})),segs:[[null,null,null,null,null,{sourceOrderId:'two',directionsChange:true}]]}];
 assert.deepEqual(medicationChanges(meds,date,()=>true,[]).map(x=>x.label),['Prescribed','Directions changed','Stopped']);
});
test('Lab direction respects both bounds and missing ranges',()=>{
 assert.equal(direction({hi:5},8,6),'Closer to range');
 assert.equal(direction({lo:5},4,3),'Farther from range');
 assert.equal(direction({lo:5,hi:7},6,6),'Same value');
 assert.equal(direction({lo:5,hi:7},4,10),'Farther from range');
 assert.equal(direction({},4,10),'');
});
test('Comparison requires one matching result on each date',()=>{
 const previous='2024-05-14',date='2025-05-13';
 const lab={name:'Ejection fraction',unit:'%',lo:50,hi:70,vals:[[2025,5,42,null,date]]};
 const read=()=>results({labs:[lab],origin:()=>null,date,previous,belongs:()=>true,notes:'LVEF',evidence:new Set()});
 assert.equal(read().comparisons.length,0);
 lab.vals.push([2024,5,30,null,previous]);
 assert.equal(read().comparisons[0].range,'50–70%');
 lab.vals.push([2024,5,31,null,previous]);
 assert.equal(read().comparisons.length,0);
});

test('A linked encounter takes precedence and two same-day visits cannot be merged',()=>{
 const date='2025-01-02',resource={recordedDate:date,encounter:{reference:'Encounter/b'}};
 const condition={sourceRecords:[{id:'Condition/c',resource}]};
 const visits=['a','b'].map(id=>({id,period:{start:date},serviceProvider:{display:id},participant:[{individual:{display:'Clinician '+id}}]}));
 const args={condition,entries:[{source:'Condition/c'}],updates:[],record:{sourceName:'Record',
   patientData:{acute:[],otherVisits:visits,conds:[condition],labs:[],dated:{tests:[]}},shareSource:{origin:resource=>({resource})}},meds:[],date};
 const build=require('../assets/milestone.js').HTTMilestones.build;
 assert.equal(build(args).clinic,'b');
 assert.equal(build(args).clinician,'Clinician b');
 delete resource.encounter;
 assert.equal(build(args).clinic,null);
 assert.equal(build(args).clinician,undefined);
});

test('Visit details use the matched encounter and fall back to location then source',()=>{
 const date='2025-03-01',visit={period:{start:date},class:{code:'VR'},reasonCode:[{text:'Review'}],
   reasonReference:[{display:'Follow-up'}],participant:[{individual:{display:'Dr Smith'}}],location:[{location:{display:'Clinic'}}]};
 const read=()=>require('../assets/milestone.js').HTTMilestones.build({date,condition:{},entries:[],updates:[],meds:[],
   record:{sourceName:'Source',patientData:{acute:[visit],otherVisits:[],dated:{tests:[]},labs:[],conds:[]},shareSource:{origin:resource=>({resource})}}});
 assert.equal(read().visitType,'Virtual visit');
 assert.deepEqual(read().reasons,['Review','Follow-up']);
 assert.equal(read().clinician,'Dr Smith');
 assert.equal(read().clinic,'Clinic');
 delete visit.location;
 assert.equal(read().clinic,'Source');
 visit.class.code='unknown';
 assert.equal(read().visitType,undefined);
});
test('Negative or improving symptoms never receive problem icons',()=>{
 const text='She never had nausea. She was without pain. She denies trouble breathing. Her cough was gone. Her rash had improved. She felt less tired.';
 assert.deepEqual(excerpts([{text}]).map(x=>x.alert),Array(6).fill(false));
});

const {visitDetails,patientText,admission}=require('../assets/milestone.js').HTTMilestones;
function readVisit(raw,careNotes=[],type='hosp'){
 const event={type,careNotes,visitStart:'2024-02-28',visitEnd:'2024-03-01'};
 return visitDetails({event,patient:{acute:[event],conds:[]},plainNote:t=>patientText(t,'Elle'),
   record:{sourceName:'Source',shareSource:{origin:()=>({resource:raw})}}});
}
test('Visit box translates admit sources and uses the encounter displays',()=>{
 const labels={emd:'Through the emergency room',gp:'Sent by your doctor',mp:'Sent by your doctor',outp:'From a clinic visit',
   'hosp-trans':'Transferred from another hospital',nursing:'From a nursing home',rehab:'From a rehab center',
   psych:'From a mental health facility',born:'Born in this hospital',other:'Other'};
 for(const [code,label] of Object.entries(labels)){
   const v=readVisit({hospitalization:{admitSource:{coding:[{code}]}},participant:[{individual:{display:'Dr Lee'}}],
     location:[{location:{display:'Ward'}}],serviceProvider:{display:'Hospital'},reasonReference:[{display:'A reason'}]});
   assert.equal(v.route,label);
   assert.equal(v.nights,2);
   assert.equal(v.place,'Hospital');
   assert.deepEqual(v.reasons,['A reason']);
   assert.deepEqual(v.doctors,['Dr Lee']);
 }
 assert.equal(readVisit({}).route,undefined);
 assert.equal(readVisit({}).place,'Source');
 const uc=readVisit({hospitalization:{dischargeDisposition:{coding:[{code:'home'}]}},location:[{location:{display:'Center'}}]},[],'uc');
 assert.equal(uc.place,'Center');
 assert.equal(uc.route,'Went home');
 assert.equal(uc.nights,null);
});
test('Only the discharge day supplies instructions and only current symptoms get alerts',()=>{
 const v=readVisit({},[['2024-02-28','Elle had no nausea. She denies trouble breathing. Start old directions.'],['2024-02-29','She had chest pain.'],
   ['2024-03-01','She felt better. Start A. Stop B. Take C. Limit D. Avoid E. Do not stop F.'],['2024-03-02','Stop G.']]);
 assert.deepEqual(v.instructions,['Start A.','Stop B.','Take C.','Limit D.','Avoid E.']);
 assert.deepEqual(v.symptoms.map(s=>s.alert),[false,false,true]);
});
test('Patient wording leaves family and other people alone',()=>{
 assert.equal(patientText('Elle was tired. She has pain in her hand. Her mother had diabetes.','Elle'),
   'You were tired. You have pain in your hand. Her mother had diabetes.');
 assert.equal(patientText('Sam is dizzy. He was at his visit. His brother had nausea.','Sam'),
   'You are dizzy. You were at your visit. His brother had nausea.');
});
test('Admissions prefer explicit references and avoid ambiguous or distant matches',()=>{
 const er={id:'er',period:{start:'2025-02-01'}}, stay=n=>({period:{start:'2025-02-0'+n},hospitalization:{admitSource:{coding:[{code:'emd'}]}}});
 const a=stay(1),b=stay(2),c=stay(3);
 assert.equal(admission(er,[a]),a);
 assert.equal(admission(er,[b]),b);
 assert.equal(admission(er,[c]),null);
 assert.equal(admission(er,[a,b]),null);
 c.partOf={reference:'Encounter/er'};
 assert.equal(admission(er,[a,b,c]),c);
});
