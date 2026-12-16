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
