const {input}=require('./fixtures.js');
// Product codes and ingredient strengths from NLM RxNav rxcui/{code}/historystatus.json.
const generic='atorvastatin 40 MG Oral Tablet', brand='Lipitor 40 MG Oral Tablet';
function order(text,status='active'){
 const code=text===generic?'617311':'617320';
 return {...input.MedicationRequest[0],id:'order-'+code,status,
   medicationCodeableConcept:{text,coding:[{system:'http://www.nlm.nih.gov/research/umls/rxnorm',code}]}};
}

// Reduced history responses keep the tests independent of network availability.
function rxnav(url){
 const code=url.split('/').at(-2);
 const part={baseRxcui:'83367',bossRxcui:'83367',numeratorValue:code==='617310'?'20':'40',
   numeratorUnit:'MG',denominatorValue:'1',denominatorUnit:'EACH'};
 return {rxcuiStatusHistory:{attributes:{rxcui:code,tty:code==='617320'?'SBD':'SCD'},
   metaData:{status:'Active'},definitionalFeatures:{ingredientAndStrength:[part]}}};
}
module.exports={generic,brand,order,rxnav};

// Fictional orders. Product and base ingredient IDs from RxNav history status.
const opsynvi='Opsynvi 10 MG / 40 MG Oral Tablet', macitentan='macitentan 10 MG Oral Tablet';
function overlapOrders(){
  return [opsynvi,macitentan].map((text,i)=>{
    const med=order(text);
    med.id='test-'+i;
    med.medicationCodeableConcept.coding[0].code=i?'1442137':'2677775';
    return med;
  });
}
function overlapRxnav(url){
  const code=url.split('/').at(-2),combo=code==='2677775';
  const part=(id,name,n)=>({baseRxcui:id,baseName:name,bossRxcui:id,numeratorValue:n,
    numeratorUnit:'MG',denominatorValue:'1',denominatorUnit:'EACH'});
  const parts=[part('1442132','macitentan','10')];
  if(combo)parts.push(part('358263','tadalafil','40'));
  return {rxcuiStatusHistory:{attributes:{rxcui:code,tty:combo?'SBD':'SCD'},
    metaData:{status:'Active'},definitionalFeatures:{ingredientAndStrength:parts}}};
}
Object.assign(module.exports,{opsynvi,macitentan,overlapOrders,overlapRxnav});
