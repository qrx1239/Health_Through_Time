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
 assert.equal(build(args).clinic,'Record');
 assert.equal(build(args).clinician,undefined);
});
