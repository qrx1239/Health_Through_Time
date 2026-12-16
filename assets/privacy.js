// App-local safeguards. The SMART server controls its own session and tokens.
(function(root){
  'use strict';
  const IDLE=15*60*1000, WARNING=60000, deadlineKey='htt:idle-until';
  let timer,deadline=0,active=false,ended=false,dialog,focusBefore,smartKey;
  const message='Signing out clears medication and allergy reviews, visit drafts and saved views in this tab. It won’t sign you out of your health portal or turn off links you already shared.';
  function scoped(key,base){
    return key===base || key===base+':conditions' || key.startsWith(base+':visit:');
  }
  function migrate(base){
    try {
      for(const key of Object.keys(localStorage).filter(k=>scoped(k,base))){
        const old=localStorage.getItem(key);
        if(sessionStorage.getItem(key)===null && old!==null)sessionStorage.setItem(key,old);
        if(sessionStorage.getItem(key)===old)localStorage.removeItem(key);
      }
    } catch (_) { /* Blocked browser storage must not expose a record. */ }
  }
  function clear(){
    try{
      for(const key of Object.keys(sessionStorage)){
        if(key.startsWith('htt-views:') || scoped(key,'medstory-views-v1') || key.startsWith('medstory-views-v1:meds:') || key===deadlineKey)sessionStorage.removeItem(key);
      }
      let pointer=sessionStorage.getItem('SMART_KEY');
      try {pointer=JSON.parse(pointer);} catch(_){}
      if(typeof smartKey==='string' && smartKey)sessionStorage.removeItem(smartKey);
      if(typeof pointer==='string' && pointer && (!smartKey || smartKey===pointer)){
        sessionStorage.removeItem(pointer);
        sessionStorage.removeItem('SMART_KEY');
      }
    }catch(_){}
  }
  function finish(reason){
    if(ended)return;
    ended=true;active=false;clearTimeout(timer);
    document.documentElement.classList.remove('htt-covered','htt-modal-fallback');
    document.body.replaceChildren();
    root.HTT_HEALTH_LINK?.clear?.();
    root.HTT_RECORD=null;
    clear();
    const main=document.createElement('main');
    main.className='htt-ended';
    main.innerHTML='<section><div class="htt-brand">Health Through Time™</div><h1>You’re signed out</h1><p class="htt-reason"></p><p>Your health portal may still be open. Sign out there too if you’re using a shared device.</p><p>Previously shared links may still work.</p><a href="./launch.html">Sign in again</a></section>';
    main.querySelector('.htt-reason').textContent=reason==='idle'?'For your privacy, we signed you out after 15 minutes without activity.':'This tab’s session has ended.';
    document.body.append(main);
    main.querySelector('h1').tabIndex=-1;main.querySelector('h1').focus();
    document.title='Signed out | Health Through Time™';
    history.replaceState(null,'',location.pathname+'?signedout='+reason);
    // Drop the old JS context, including the SMART client and in-memory drafts.
    location.reload();
  }
  function warning(){
    if(dialog)return;
    focusBefore=document.activeElement;
    dialog=document.createElement('dialog');
    dialog.className='htt-idle';
    dialog.setAttribute('aria-labelledby','htt-timeout-title');
    dialog.setAttribute('aria-describedby','htt-idle-note');
    dialog.innerHTML='<div class="htt-brand">Health Through Time™</div><h2 id="htt-timeout-title">Still here?</h2><p>For your privacy, we’ll sign you out in <strong role="timer"></strong>.</p><p id="htt-idle-note"></p><div><button type="button" autofocus>Stay signed in</button><button type="button">Sign out now</button></div>';
    dialog.querySelector('#htt-idle-note').textContent=message;
    document.body.append(dialog);
    dialog.addEventListener('cancel',e=>e.preventDefault());
    dialog.querySelector('button').onclick=()=>{
      if(Date.now()>=deadline)return finish('idle');
      dialog.close?.();dialog.remove();dialog=null;document.documentElement.classList.remove('htt-modal-fallback');
      renew();focusBefore?.focus();
    };
    dialog.querySelector('button:last-child').onclick=()=>finish('manual');
    if(typeof dialog.showModal==='function')dialog.showModal();
    else {dialog.setAttribute('open','');document.documentElement.classList.add('htt-modal-fallback');}
  }
  function check(){
    if(!active)return;
    clearTimeout(timer);
    const left=deadline-Date.now();
    if(left<=0)return finish('idle');
    if(left<=WARNING){
      warning();
      const seconds=Math.ceil(left/1000);
      dialog.querySelector('strong').textContent=seconds+(seconds===1?' second':' seconds');
    }
    timer=setTimeout(check,left>WARNING?left-WARNING:Math.min(left,1000));
  }
  function renew(){
    deadline=Date.now()+IDLE;
    try{sessionStorage.setItem(deadlineKey,String(deadline));}catch(_){}
    check();
  }
  function activity(e){
    if(!active||dialog||document.hidden||!e.isTrusted)return;
    if(Date.now()>=deadline-WARNING){check();return;}
    renew();
  }
  function begin(client){
    if(ended)return false;
    if(active)return true;
    smartKey=client.state?.key;
    const patientKey='htt-views:'+encodeURIComponent((client.state?.serverUrl||'sandbox')+'|'+client.patient.id);
    active=true;
    // A fresh SMART launch must not inherit a previous patient's draft or deadline.
    const callback=new URLSearchParams(location.search);
    if(callback.has('code') && callback.has('state')){
      try {
        for(const k of Object.keys(sessionStorage))if(k.startsWith('htt-views:')||k===deadlineKey)sessionStorage.removeItem(k);
      }catch(_){}
    }
    try{deadline=Number(sessionStorage.getItem(deadlineKey));}catch(_){}
    if(deadline && Date.now()>=deadline){finish('idle');return false;}
    root.HTT_HEALTH_LINK?.begin?.(patientKey);
    migrate(patientKey);
    if(deadline)check();else renew();
    for(const name of ['pointerdown','keydown','wheel','touchstart','input'])document.addEventListener(name,activity,{capture:true,passive:true});
    document.addEventListener('visibilitychange',()=>{
      if(!active)return;
      if(!document.hidden)check();
      document.documentElement.classList.toggle('htt-covered',active&&document.hidden);
    });
    if(document.hidden)document.documentElement.classList.add('htt-covered');
    root.addEventListener('focus',check);
    root.addEventListener('pagehide',()=>document.documentElement.classList.add('htt-covered'));
    root.addEventListener('pageshow',e=>{
      if(e.persisted){location.reload();return;}
      check();
    });
    return true;
  }
  function signedOutPage(){
    const reason=new URLSearchParams(location.search).get('signedout');
    if(!['manual','idle'].includes(reason))return false;
    const welcome=document.querySelector('#welcome');
    if(!welcome){location.replace('./?signedout='+reason);return true;}
    document.querySelector('#welcome-title').textContent='You’re signed out';
    document.querySelector('.welcome-lead').textContent=(reason==='idle'?'We signed you out after 15 minutes without activity. ':'This tab’s session has ended. ')+'Your health portal may still be open. Sign out there too on a shared device.';
    document.querySelector('.welcome-note').textContent='Previously shared links may still work.';
    document.querySelector('#session-status').hidden=true;
    history.replaceState(null,'',location.pathname);
    return true;
  }
  function canShare(client,patient){
    return !!patient?.id && patient.id===client.patient?.id && (patient.identifier||[]).some(i=>i.system==='https://health-through-time.example/synthetic') &&
      /^https:\/\/(?:r4\.smarthealthit\.org(?:\/|$)|launch\.smarthealthit\.org\/v\/r4\/sim\/[^/?#]+\/fhir\/?$)/i.test(client.state?.serverUrl||'');
  }
  root.HTT_PRIVACY={begin,signedOutPage,canShare,get ended(){return ended;}};
  root.HTT_SIGN_OUT=()=>finish('manual');
})(window);
