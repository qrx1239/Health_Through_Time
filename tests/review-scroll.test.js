const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/app.js'),'utf8');
const template=JSON.parse(fs.readFileSync(require.resolve('../assets/app-template.json'),'utf8'));
function fixture(footerHeight=0){
 let confirmation=null,editor=null;const calls=[];
 const doc={querySelector:()=>({getBoundingClientRect:()=>({top:800-footerHeight})}),querySelectorAll(s){if(!s.includes('data-med-review'))return [];const p=s.includes('"edit"')?editor:confirmation;return p?[p]:[];}};
 const Component=new Function('window','document','DCLogic',source+'\nreturn Component;')({innerHeight:800,getComputedStyle:()=>({position:'fixed'})},doc,class{});
 const app=Object.create(Component.prototype);app.state={};
 const prompt=(key,{hidden=false,reason=false}={})=>{
  const opt={scrollIntoView:o=>calls.push({key:'reason',options:o})};
  return {getClientRects:()=>hidden?[]:[{}],getAttribute:()=>key,
   closest:()=>({clientHeight:480}),style:{setProperty:(k,v)=>calls.push({key:'height',property:k,value:v})},
   querySelector:()=>reason?opt:null,scrollIntoView:o=>calls.push({key,options:o})};
 };
 return {app,prompt,calls,setConfirm:v=>{confirmation=v},setEdit:v=>{editor=v}};
}
test('scrolls on new confirmation and edit, not on each render, and fits the sidebar',()=>{
 const x=fixture(80);
 x.setConfirm(x.prompt('confirm|dol|list|aspirin'));x.app.componentDidUpdate();
 assert.equal(x.calls[0].value,'380px');assert.equal(x.calls[1].options.block,'start');
 x.app.componentDidUpdate();assert.equal(x.calls.length,2);
 x.setEdit(x.prompt('edit|dol|list|aspirin'));x.app.componentDidUpdate();
 assert.equal(x.calls[2].value,'380px');
 assert.equal(x.calls[3].options.behavior,'instant');
 assert.equal(x.calls[3].key,'edit|dol|list|aspirin');
 x.app.componentDidUpdate();assert.equal(x.calls.length,4);
 x.setEdit(null);x.setConfirm(null);x.app.componentDidUpdate();
 x.setConfirm(x.prompt('confirm|dol|list|aspirin'));x.app.componentDidUpdate();
 assert.equal(x.calls.length,6);
});
test('scrolls newly displayed optional reason into view and ignores hidden prompts',()=>{
 const x=fixture(80);
 x.setConfirm(x.prompt('confirm|dol|list|med'));x.app.componentDidUpdate();
 x.setConfirm(x.prompt('confirm|dol|list|med|reason',{reason:true}));
 x.setEdit(x.prompt('edit|dol|list|med',{hidden:true}));
 x.app.componentDidUpdate();
 assert.equal(x.calls[2].value,'380px');
 assert.equal(x.calls[3].key,'reason');assert.equal(x.calls[3].options.block,'nearest');
 assert.equal(x.calls[4].options.block,'start');
 x.app.componentDidUpdate();assert.equal(x.calls.length,5);
});
test('both timeline and medication-list prompts have scroll markers',()=>{
 const found=[];
 function walk(n){if(Array.isArray(n)){n.forEach(walk);return;}if(!n||typeof n!=='object')return;if(n.a?.['data-med-review'])found.push(n.a);if(n.a?.['data-med-review']==='confirm'){
   const [header,fields,question,options,save]=n.c;
   assert.equal(header.c[0].a.class,'rx-top');
   assert.equal(fields.a.class,'med-confirm-fields');
   assert.equal(question.c[0].a.class,'rx-question');
   assert.equal(options.a.class,'med-review-options');
   assert.equal(save.c[0].a.class,'med-confirm-actions');
  }
  if(n.c)walk(n.c)}
 walk(template);
 assert.equal(found.length,4);
 for(const type of ['confirm','edit'])assert.equal(found.filter(x=>x['data-med-review']===type).length,2);
 assert(found.every(x=>/scrollKey/.test(x['data-review-key'])));
});
