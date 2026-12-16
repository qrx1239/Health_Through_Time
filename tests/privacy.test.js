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

test('SMART expiry warns five minutes ahead and never extends inactivity',()=>{
  const {w,d,client,base,advance}=setup();
  try{
    const notice=d.createElement('div');
    notice.id='htt-expiry-notice';d.body.prepend(notice);
    client.state.expiresAt=w.Date.now()/1000+600;
    client.state.tokenResponse={expires_in:3600};
    w.HTT_PRIVACY.begin(client);
    const deadline=w.sessionStorage.getItem('htt:idle-until');
    for(const suffix of ['',':meds:dol',':visit:dol',':riverbend'])w.sessionStorage.setItem(base+suffix,'saved');
    advance(299999);assert(notice.hidden);
    advance(1);assert(!notice.hidden);
    assert.equal(notice.textContent,'Your sign-in will expire soon. Your work stays saved in this tab.');
    advance(300000);
    assert(notice.hidden);
    assert.equal(d.querySelector('dialog h2').textContent,'Your sign-in expired');
    assert.equal(w.sessionStorage.getItem('htt:idle-until'),deadline);
    assert.equal(w.sessionStorage.getItem(base+':meds:dol'),'saved');
    advance(240000);
    assert.equal(d.querySelectorAll('dialog').length,1);
    assert.equal(d.querySelector('dialog h2').textContent,'Still here?');
    advance(60000);
    assert(w.HTT_PRIVACY.ended);
    assert.equal(w.location.search,'?signedout=idle');
    assert.equal(w.sessionStorage.length,0);
  }finally{w.close();}
});

test('extending inactivity cannot bypass expiry, and Sign out and clear removes saved work',()=>{
  const {w,d,client,base,advance}=setup();
  try{
    client.state.tokenResponse={expires_in:850};
    w.HTT_PRIVACY.begin(client);
    w.sessionStorage.setItem(base+':visit:dol','draft');
    advance(850000);
    d.querySelector('dialog button').click();
    assert.equal(d.querySelector('dialog h2').textContent,'Your sign-in expired');
    d.querySelector('dialog button:last-child').click();
    assert.equal(w.sessionStorage.length,0);
    assert.equal(w.location.search,'?signedout=expired');
    assert.equal(d.querySelector('.htt-reason').textContent,'Your sign-in expired.');
  }finally{w.close();}
});

test('a late SMART callback cannot revive work after the inactivity deadline',()=>{
  const {w,client,base}=setup('?code=retry&state=retry');
  try{
    w.sessionStorage.setItem('htt:reauth',JSON.stringify({id:client.patient.id,patientKey:base,retrying:true}));
    w.sessionStorage.setItem('htt:idle-until',String(w.Date.now()-1));
    w.sessionStorage.setItem(base+':meds:dol','answers');
    assert.equal(w.HTT_PRIVACY.begin(client),false);
    assert.equal(w.location.search,'?signedout=idle');
    assert.equal(w.sessionStorage.length,0);
  }finally{w.close();}
});
