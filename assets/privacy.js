// App-local safeguards. The SMART server controls its own session and tokens.
(function(root){
  'use strict';
  const IDLE=15*60*1000, WARNING=60000, deadlineKey='htt:idle-until';
  const SOON=5*60*1000, retryKey='htt:reauth';
  // The SMART client can remove callback parameters while resolving ready().
  const callback=new URLSearchParams(location.search);
  let expiresAt=Infinity, expired=false, expiryDialog, context;
  let timer,deadline=0,active=false,ended=false,dialog,focusBefore,smartKey;
  const message='Signing out clears this tab. Entries saved with “Remember my answers” stay on this device. It won’t sign you out of your health portal or turn off links you already shared.';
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
        if(key.startsWith('htt-views:') || scoped(key,'medstory-views-v1') || key.startsWith('medstory-views-v1:meds:') || key===deadlineKey || key===retryKey)sessionStorage.removeItem(key);
      }
      let pointer=sessionStorage.getItem('SMART_KEY');
      try {pointer=JSON.parse(pointer);} catch(_){}
      if(typeof smartKey==='string' && smartKey)sessionStorage.removeItem(smartKey);
      if(typeof pointer==='string' && pointer && (!smartKey || smartKey===pointer || expired)){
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
    main.querySelector('.htt-reason').textContent=reason==='idle'?'For your privacy, we signed you out after 15 minutes without activity.':reason==='expired'?'Your sign-in expired.':'This tab’s session has ended.';
    document.body.append(main);
    main.querySelector('h1').tabIndex=-1;main.querySelector('h1').focus();
    document.title='Signed out | Health Through Time™';
    history.replaceState(null,'',location.pathname+'?signedout='+reason);
    // Drop the old JS context, including the SMART client and in-memory drafts.
    location.reload();
  }
  function present(modal){
    document.body.append(modal);
    modal.addEventListener('cancel',e=>e.preventDefault());
    if(typeof modal.showModal==='function')modal.showModal();
    else {
      modal.setAttribute('open','');
      document.documentElement.classList.add('htt-modal-fallback');
      modal.querySelector('button').focus();
    }
  }
  function confirmSignOut(forget){
    const prompt=document.createElement('dialog');
    prompt.className='htt-idle';
    prompt.setAttribute('aria-labelledby','htt-signout-title');
    prompt.innerHTML='<h2 id="htt-signout-title">Sign out?</h2><p>This clears your work in this tab. Remembered entries, answers, questions, and timelines stay on this device unless you choose to forget them.</p><label><input type="checkbox"> Also forget my saved answers on this device</label><p role="alert"></p><div><button type="button">Sign out</button><button type="button">Cancel</button></div>';
    const close=()=>{
      prompt.close?.();prompt.remove();document.documentElement.classList.remove('htt-modal-fallback');
    };
    prompt.querySelector('button:last-child').onclick=close;
    prompt.addEventListener('cancel',close);
    prompt.querySelector('button').onclick=()=>{
      if(prompt.querySelector('input').checked){
        try{forget();}catch(_){prompt.querySelector('[role=alert]').textContent='Could not remove saved answers. Check your browser settings.';return;}
      }
      finish('manual');
    };
    present(prompt);
  }
  function pending(){
    try{return JSON.parse(sessionStorage.getItem(retryKey));}catch(_){return null;}
  }
  function remember(retrying){
    try{sessionStorage.setItem(retryKey,JSON.stringify({...context,retrying}));return true;}
    catch(_){return false;}
  }
  function showExpiry(){
    if(expiryDialog || dialog)return;
    const modal=expiryDialog=document.createElement('dialog');
    modal.className='htt-idle';
    modal.setAttribute('aria-labelledby','htt-expiry-title');
    modal.setAttribute('aria-describedby','htt-expiry-note');
    modal.innerHTML='<div class="htt-brand">Health Through Time™</div><h2 id="htt-expiry-title">Your sign-in expired</h2><p id="htt-expiry-note">For your security, sign-ins last a limited time. Your answers and questions are still saved in this tab.</p><p role="alert" hidden></p><div><button type="button" autofocus>Sign in again</button><button type="button">Sign out and clear</button></div>';
    const retry=modal.querySelector('button');
    retry.onclick=async()=>{
      if(Date.now()>=deadline)return finish('idle');
      retry.disabled=true;
      try{
        if(!remember(true))throw Error('Storage unavailable');
        // The SMART library gives URL launch parameters precedence over settings.
        if(location.search)history.replaceState(null,'',location.pathname);
        await root.authorize(context.id);
      }catch(_){
        if(ended)return;
        remember(false);
        retry.disabled=false;
        const error=modal.querySelector('[role=alert]');
        error.textContent='Sign-in could not start. Please try again.';
        error.hidden=false;
      }
    };
    modal.querySelector('button:last-child').onclick=()=>finish('expired');
    present(modal);
  }
  function expire(){
    if(!active || expired)return;
    expired=true;
    remember(false);
    check();
  }
  function warning(){
    if(dialog)return;
    if(expiryDialog){
      expiryDialog.close?.();
      expiryDialog.remove();
      expiryDialog=null;
    }
    focusBefore=document.activeElement;
    dialog=document.createElement('dialog');
    dialog.className='htt-idle';
    dialog.setAttribute('aria-labelledby','htt-timeout-title');
    dialog.setAttribute('aria-describedby','htt-idle-note');
    dialog.innerHTML='<div class="htt-brand">Health Through Time™</div><h2 id="htt-timeout-title">Still here?</h2><p>For your privacy, we’ll sign you out in <strong role="timer"></strong>.</p><p id="htt-idle-note"></p><div><button type="button" autofocus>Stay signed in</button><button type="button">Sign out now</button></div>';
    dialog.querySelector('#htt-idle-note').textContent=message;
    dialog.querySelector('button').onclick=()=>{
      if(Date.now()>=deadline)return finish('idle');
      dialog.close?.();dialog.remove();dialog=null;document.documentElement.classList.remove('htt-modal-fallback');
      renew();if(!expired)focusBefore?.focus();
    };
    dialog.querySelector('button:last-child').onclick=()=>finish('manual');
    present(dialog);
  }
  function check(){
    if(!active)return;
    clearTimeout(timer);
    const left=deadline-Date.now();
    if(left<=0)return finish('idle');
    const remaining=expiresAt-Date.now();
    if(!expired && remaining<=0)return expire();
    const notice=document.getElementById('htt-expiry-notice');
    if(notice){
      notice.hidden=expired || remaining>SOON;
      if(!notice.hidden && !notice.textContent)notice.textContent='Your sign-in will expire soon. Your work stays saved in this tab.';
    }
    if(left<=WARNING){
      warning();
      const seconds=Math.ceil(left/1000);
      dialog.querySelector('strong').textContent=seconds+(seconds===1?' second':' seconds');
    }else if(expired)showExpiry();
    const nextIdle=left>WARNING?left-WARNING:Math.min(left,1000);
    const nextToken=expired ? Infinity : remaining>SOON ? remaining-SOON : remaining;
    timer=setTimeout(check,Math.min(nextIdle,nextToken));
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
    if(active)return !expired;
    const saved=pending();
    const fresh=callback.has('code') && callback.has('state');
    if(client){
      smartKey=client.state?.key;
      const id=client.patient.id;
      const patientKey='htt-views:'+encodeURIComponent((client.state?.serverUrl||'sandbox')+'|'+id);
      context={id,patientKey};
      // fhirclient stores the absolute expiration in epoch seconds, including on reload.
      const state=client.state || {}, token=state.tokenResponse || {};
      const seconds=Number(state.expiresAt ?? token.expires_at);
      if(Number.isFinite(seconds))expiresAt=seconds*1000;
      else if(Number.isFinite(Number(token.expires_in)))expiresAt=Date.now()+Number(token.expires_in)*1000;
      const matches=saved?.patientKey===patientKey && saved.id===id;
      try{
        if((fresh && !(matches && saved.retrying)) || (saved && !matches)){
          for(const k of Object.keys(sessionStorage))if(k.startsWith('htt-views:')||k===deadlineKey)sessionStorage.removeItem(k);
        }
        sessionStorage.removeItem(retryKey);
      }catch(_){}
      if(matches && !fresh)expiresAt=0;
    }else{
      // A 401 may already have removed the client's SMART state before a reload.
      if(!saved?.id || !saved.patientKey)return false;
      context={id:saved.id,patientKey:saved.patientKey};
      expiresAt=0;
    }
    active=true;
    try{deadline=Number(sessionStorage.getItem(deadlineKey));}catch(_){}
    if(deadline && Date.now()>=deadline){finish('idle');return false;}
    if(client){
      root.HTT_HEALTH_LINK?.begin?.(context.patientKey);
      migrate(context.patientKey);
    }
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
    return !expired;
  }
  function signedOutPage(){
    const reason=new URLSearchParams(location.search).get('signedout');
    if(!['manual','idle','expired'].includes(reason))return false;
    const welcome=document.querySelector('#welcome');
    if(!welcome){location.replace('./?signedout='+reason);return true;}
    document.querySelector('#welcome-title').textContent='You’re signed out';
    document.querySelector('.welcome-lead').textContent=(reason==='idle'?'We signed you out after 15 minutes without activity. ':reason==='expired'?'Your sign-in expired. ':'This tab’s session has ended. ')+'Your health portal may still be open. Sign out there too on a shared device.';
    document.querySelector('.welcome-note').textContent='Previously shared links may still work.';
    document.querySelector('#session-status').hidden=true;
    history.replaceState(null,'',location.pathname);
    return true;
  }
  function canShare(client,patient){
    return !!patient?.id && patient.id===client.patient?.id && (patient.identifier||[]).some(i=>i.system==='https://health-through-time.example/synthetic') &&
      /^https:\/\/(?:r4\.smarthealthit\.org(?:\/|$)|launch\.smarthealthit\.org\/v\/r4\/sim\/[^/?#]+\/fhir\/?$)/i.test(client.state?.serverUrl||'');
  }
  root.HTT_PRIVACY={confirmSignOut,begin,expire,signedOutPage,canShare,get expired(){return expired;},get ended(){return ended;}};
  root.HTT_SIGN_OUT=()=>finish('manual');
})(window);
