const {JSDOM,VirtualConsole}=require('jsdom');
const fs=require('node:fs'),test=require('node:test'),assert=require('node:assert/strict');
const script=fs.readFileSync(require.resolve('../assets/privacy.js'),'utf8');
function setup(query=''){
  const dom=new JSDOM('<body><div id="app">Fictional record</div></body>',{url:'https://example.org/app/'+query,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
  const w=dom.window,d=w.document;
  const client={state:{serverUrl:'https://r4.smarthealthit.org',key:'session-id'},patient:{id:'demo'}};
  const base='htt-views:'+encodeURIComponent(client.state.serverUrl+'|demo');
  let now=1000000;
  w.Date.now=()=>now;
  const advance=ms=>{now+=ms;w.dispatchEvent(new w.Event('focus'));};
  w.eval(script);
  return {w,d,client,base,advance};
}
test('manual sign-out clears app and SMART session data but retains unrelated keys',()=>{
  const {w,d,client,base}=setup();
  try{
    const s=w.sessionStorage;
    w.localStorage.setItem(base+':visit:dol','draft');
    w.localStorage.setItem('unrelated','keep');
    s.setItem('SMART_KEY',JSON.stringify('session-id'));s.setItem('session-id','demo');
    s.setItem('other-app','keep');
    w.HTT_PRIVACY.begin(client);
    assert.equal(s.getItem(base+':visit:dol'),'draft');
    assert.equal(w.localStorage.getItem(base+':visit:dol'),null);
    s.setItem(base+':conditions','prefs');
    s.setItem(base+':meds:dol','answers');
    s.setItem(base+':riverbend','1');
    w.HTT_SIGN_OUT();
    assert.deepEqual(Object.keys(s),['other-app']);
    assert.equal(w.localStorage.getItem('unrelated'),'keep');
    assert(!d.body.textContent.includes('Fictional record'));assert(w.location.search.includes('manual'));
  }finally{w.close()}
});
test('idle warning permits extension and enforces sign-out on late return',()=>{
  const {w,d,client,base,advance}=setup();
  try{
    w.HTT_PRIVACY.begin(client);
    w.sessionStorage.setItem(base+':meds:dol','answers');
    w.sessionStorage.setItem(base+':riverbend','1');
    advance(839999);assert(!d.querySelector('dialog'));
    advance(1);assert.equal(d.querySelector('[role=timer]').textContent,'60 seconds');
    d.querySelector('dialog button').click();assert(!d.querySelector('dialog'));
    advance(850000);assert.equal(d.querySelector('[role=timer]').textContent,'50 seconds');
    advance(51000);assert(w.HTT_PRIVACY.ended);assert(w.location.search.includes('idle'));assert(!d.getElementById('app'));
    assert.equal(w.sessionStorage.getItem(base+':meds:dol'),null);
    assert.equal(w.sessionStorage.getItem(base+':riverbend'),null);
  }finally{w.close()}
});
test('reload cannot renew expired session; fresh authorization clears stale draft',()=>{
  for(const query of ['', '?code=demo&state=demo']){
    const {w,client,base}=setup(query);
    try{
      w.sessionStorage.setItem('htt:idle-until','100');
      w.sessionStorage.setItem(base,'old');
      assert.equal(w.HTT_PRIVACY.begin(client),!!query);
      assert.equal(w.sessionStorage.getItem(base),null);
    }finally{w.close()}
  }
});
test('both sharing paths require a matching synthetic patient and sandbox server',()=>{
  const {w,client}=setup();
  try{
    const p={id:'demo',identifier:[{system:'https://health-through-time.example/synthetic'}]};
    assert(w.HTT_PRIVACY.canShare(client,p));assert(!w.HTT_PRIVACY.canShare(client,{...p,id:'other'}));
    assert(!w.HTT_PRIVACY.canShare(client,{id:'demo'}));
    client.state.serverUrl='https://example.org';assert(!w.HTT_PRIVACY.canShare(client,p));
  }finally{w.close()}
});
