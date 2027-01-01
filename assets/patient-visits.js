(() => {
  const types = [
    ['doctor','🩺','Doctor visit','Regular or specialist appointment'],
    ['uc','🩹','Urgent care','Walk-in clinic'],
    ['er','🚑','ER visit','Emergency room, went home after'],
    ['hosp','🏥','Hospital stay','Stayed overnight or longer']
  ];
  const key = kind => types.find(t=>t[2]===kind)?.[0] || 'doctor';
  const records = pt => [...pt.acute,...pt.otherVisits||[]].map(e=>({
    id:e.id, kind:types.find(t=>t[0]===(e.type||e.visitType||'doctor'))?.[2],
    name:e.name, date:(e.visitStart||e.date||(e.at?e.at[0]+'-'+String(e.at[1]).padStart(2,'0'):'')).slice(0,10), place:e.place, end:e.visitEnd?.slice(0,10)
  }));
  const matches = (v,rows) => rows.filter(r=>r.kind===v.kind && r.date.length===10 && v.date?.length===10 &&
    Math.abs(Date.parse(v.date)-Date.parse(r.date))<=3*86400000);
  const visitTitle = (v,separator=' · ') => v.name ? [v.kind,v.name].filter(Boolean).join(separator)
    : v.kind==='Urgent care'?'Urgent care visit':v.kind||'Visit';
  const describe = v => [visitTitle(v),v.dxUnknown==='yes'?'No diagnosis given':'',v.date||'Date not given',v.end&&v.end!==v.date?'Through '+v.end:'',
    v.place,v.nights && v.nights+(v.nights==='1'?' night':' nights'),v.condition,v.symptoms,v.other,v.note].filter(Boolean).join(' · ');

  function dialog(title,markup) {
    const d=document.createElement('dialog');
    d.className='visit-dialog';
    d.setAttribute('aria-label',title);
    d.innerHTML=markup; // Static layout only. Patient and record values use textContent or value.
    document.body.append(d);
    d.addEventListener('click',e=>{
      if(e.target!==d)return;
      const b=d.getBoundingClientRect();
      if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.dispatchEvent(new Event('cancel',{cancelable:true}));
    });
    d.addEventListener('keydown',e=>{
      if(e.key==='Escape')e.stopPropagation();
      if(e.key==='Tab'){
        const items=[...d.querySelectorAll('button:enabled,input:enabled,select:enabled')].filter(el=>
          el.getClientRects().length&&(el.type!=='radio'||el.checked||(!el.form.elements.kind.value&&el===el.form.elements.kind[0])));
        const first=items[0],last=items.at(-1);
        if(e.shiftKey&&e.target===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus()}
      }
    });
    return d;
  }
  function close(d){ d.close?.(); d.remove(); }
  function show(d){ if(d.showModal)d.showModal(); else d.setAttribute('open',''); }
  function ask(title,text,yes,no,accept,decline=()=>{},destructive=false){
    const d=dialog(title,'<h2></h2><p></p><div class="visit-options"><button></button><button></button></div>');
    d.classList.add('visit-check');
    d.querySelector('h2').textContent=title;
    d.querySelector('p').textContent=text;
    const [first,last]=d.querySelectorAll('button');
    const ok=destructive?last:first, back=destructive?first:last;
    ok.textContent=yes; back.textContent=no;
    ok.className=destructive?'remove':'save';
    ok.onclick=()=>{close(d);accept()};
    back.onclick=()=>{close(d);decline()};
    d.oncancel=e=>{e.preventDefault();close(d)};
    show(d);
  }
  function remove(done){
    ask('Remove this visit?', "This only removes the visit you added. Your records won't change.",'Remove','Keep it',done,undefined,true);
  }
  function reconcile(oldPT,newPT,added,attach){
    const known=new Set(records(oldPT).map(r=>r.id));
    const incoming=records(newPT).filter(r=>!known.has(r.id));
    const queue=added.filter(u=>u.topic==='visits'&&u.src==='pt'&&!u.vals.link)
      .flatMap(u=>matches(u.vals,incoming).map(r=>({u,r})));
    const next=()=>{
      if(!queue.length)return;
      const {u,r}=queue.shift();
      ask('This visit is now in your records. Keep your notes with it?',describe(r)+'\nYour notes — '+describe(u.vals),
        'Yes, keep my notes',"No, they're different visits",()=>{
          attach(u,r.id);
          for(let i=queue.length-1;i>=0;i--)if(queue[i].u===u)queue.splice(i,1);
          next();
        },next);
    };
    next();
  }
  function open({conditions,rows,initial,save}){
    const title=initial?'Edit visit':'Add a visit';
    const d=dialog(title,`
      <header><div><h2>${title}</h2><span>Add a visit that isn't in your records. </span>This won't change your records.</div><button aria-label="Close">×</button></header>
      <form>
        <fieldset><legend>What kind of visit was it?</legend>
          <div class="visit-tiles">${types.map(([id,emoji,label,hint])=>`<label data-vkind="${id}"><input type="radio" name="kind" value="${label}" required><span aria-hidden="true">${emoji}</span><div>${label}<small>${hint}</small></div></label>`).join('')}</div>
          <div class="visit-help"><b>Not sure?</b> If you stayed overnight, pick Hospital stay.</div>
        </fieldset>
        <div class="visit-cols">
          <div>
            <label>Were you diagnosed with anything? <span>(optional)</span>
              <input name="reason" placeholder="What the doctor said, like Pneumonia">
            </label>
            <small class="visit-linked" role="status" hidden>Also picked as your health condition.</small>
            <label class="visit-approx"><input type="checkbox" name="dxUnknown"> I wasn't told or don't remember</label>
            <label>When was it?<input name="date" type="date" required></label>
            <small>Dates in the future can't be picked.</small>
            <label class="visit-approx"><input type="checkbox" name="approx"> I don't remember the exact day</label>
            <label hidden>Nights you stayed <span>(optional)</span><input name="nights" type="number" min="0" step="1"></label>
            <label>Where? <span>(optional)</span><input name="place" placeholder="e.g. Del Sol Medical Center" autocomplete="off"></label>
          </div>
          <div>
            <label>Was it for one of your health conditions? <span>(optional)</span>
              <small>Pick one only if you know. The app will never guess for you.</small>
              <select name="condition"><option value="">Choose a condition</option></select>
            </label>
            <label hidden>Health condition<input name="custom"></label>
          </div>
          <div>
            <fieldset><legend>What symptoms did you have? <span>(optional)</span></legend>
              <div class="visit-symptoms" aria-live="polite"></div>
            </fieldset>
            <div class="visit-symptoms visit-chips" aria-live="polite"></div>
            <label>Something else?<input name="other" placeholder="Start typing, like Constipation"></label>
          </div>
        </div>
      </form>
      <footer><div role="status"></div><button>Cancel</button><button class="save" disabled>Save visit</button></footer>`);
    const form=d.querySelector('form'), f=form.elements, $=s=>d.querySelector(s);
    const v=initial||{}, now=new Date();
    const today=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
    let dirty=false;
    const cancel=()=>dirty?ask('Discard this visit?','What you typed will not be saved.','Discard','Keep editing',()=>close(d),undefined,true):close(d);
    $('header button').onclick=$('footer button').onclick=cancel;
    d.oncancel=e=>{e.preventDefault();cancel()};
    for(const name of [...new Set(conditions)].sort((a,b)=>a.localeCompare(b)))f.condition.add(new Option(name,name));
    f.condition.add(new Option('Not sure','Not sure'));
    f.condition.add(new Option("Not listed, I'll type it",'custom'));
    f.condition.value=v.condition||'';
    if(v.condition&&(!f.condition.value||v.custom)){f.condition.value='custom';f.custom.value=v.condition}
    f.reason.value=v.name||''; f.kind.value=v.kind||'';
    for(const k of ['place','other','nights'])f[k].value=v[k]||'';
    const options=()=>window.HTT_VISIT_SYMPTOMS.find(([pattern])=>pattern.test(f.condition.value))?.[1]?.slice(0,5);
    // Only condition-specific buttons reset when switching conditions.
    const picked=new Set(), chips=new Set();
    for(const label of v.symptoms?.split(', ').filter(Boolean)||[]){
      (options()?.includes(label)?picked:chips).add(label);
    }
    function symptoms(){
      const name=f.condition.value, box=$('.visit-symptoms'), extras=$('.visit-chips');
      f.custom.parentElement.hidden=name!=='custom';
      box.replaceChildren();
      extras.replaceChildren();
      const choices=options();
      if(!name||choices?.length===0){
        const hint=document.createElement('small');
        hint.textContent=name?'This condition often has no symptoms. Type any you noticed below.':'Pick a health condition to see common symptoms, or type your own below.';
        box.append(hint);
      }
      for(const label of choices||[]){
        if(chips.has(label))continue;
        const btn=document.createElement('button');
        btn.type='button';btn.textContent=label;btn.setAttribute('aria-pressed',picked.has(label));
        btn.onclick=()=>{
          dirty=true;
          if(picked.has(label))picked.delete(label);else picked.add(label);
          btn.setAttribute('aria-pressed',picked.has(label));
        };
        box.append(btn);
      }
      for(const label of chips){
        const btn=document.createElement('button');
        btn.type='button';btn.textContent=label+' ×';
        btn.setAttribute('aria-pressed','true');
        btn.setAttribute('aria-label','Remove '+label);
        btn.onclick=()=>{dirty=true;chips.delete(label);symptoms();f.other.focus()};
        extras.append(btn);
      }
    }
    symptoms();
    const linked=$('.visit-linked');
    f.condition.onchange=()=>{linked.hidden=true;picked.clear();symptoms()};
    function diagnosis(){
      f.reason.hidden=f.dxUnknown.checked;
      if(f.reason.hidden){f.reason.value='';linked.hidden=true}
    }
    f.dxUnknown.checked=v.dxUnknown==='yes';
    f.dxUnknown.onchange=diagnosis;
    diagnosis();
    function precision(){
      const month=f.approx.checked, date=f.date.value;
      f.date.type=month?'month':'date';
      f.date.setAttribute('aria-label',month?'When was it? Month and year':'When was it?');
      f.date.max=month?today.slice(0,7):today;
      f.date.placeholder=month?'YYYY-MM':'YYYY-MM-DD';
      f.date.pattern=month?'[0-9]{4}-(0[1-9]|1[0-2])':'[0-9]{4}-(0[1-9]|1[0-2])-([0-2][0-9]|3[01])';
      f.date.value=month?date.slice(0,7):'';
    }
    f.approx.checked=v.date?.length===7;precision();f.date.value=v.date||'';
    f.approx.onchange=precision;
    const words=window.HTT_VISIT_WORDS;
    let activeList;
    function dismiss(){
      if(!activeList)return;
      activeList.hidden=true;
      activeList=null;
    }
    d.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&activeList){
        e.preventDefault();
        const input=activeList.previousElementSibling.querySelector('input');
        dismiss();
        input.focus();
      }
    });
    function suggest(field,label,values,select,exclude=()=>false){
      const list=document.createElement('div');
      list.className='visit-places';
      list.hidden=true;
      list.setAttribute('role','listbox');
      list.setAttribute('aria-label',label+' suggestions');
      field.parentElement.after(list);
      field.autocomplete='off';
      field.setAttribute('autocapitalize','sentences');
      function leave(e){
        if(e.relatedTarget!==field&&!list.contains(e.relatedTarget)&&activeList===list)dismiss();
      }
      field.onblur=list.onfocusout=leave;
      // Keep focus on the field through a pointer click, including on Safari.
      list.onmousedown=e=>e.preventDefault();
      field.oninput=()=>{
        dismiss();
        if(field===f.reason)linked.hidden=true;
        const pos=field.selectionStart;
        field.value=field.value.replace(/^(\s*)(\p{L})/u,(_,s,l)=>s+l.toUpperCase());
        field.setSelectionRange(pos,pos);
        const q=field.value.trim().toLowerCase();
        if(!/\p{L}/u.test(q))return;
        list.replaceChildren();
        const seen=new Set([q]);
        for(const value of values){
          const key=value.toLowerCase();
          if(!key.includes(q)||seen.has(key)||exclude(value))continue;
          seen.add(key);
          const btn=document.createElement('button');
          btn.type='button';btn.textContent=value;
          btn.setAttribute('role','option');
          if(field===f.reason&&conditions.includes(value)){
            const tag=document.createElement('small');
            tag.textContent='Your condition';
            btn.append(tag);
          }
          btn.onclick=()=>{
            dirty=true;dismiss();field.value=value;
            select?.(value);
            field.focus();
          };
          list.append(btn);
          if(list.childElementCount===4)break;
        }
        if(list.childElementCount){list.hidden=false;activeList=list}
      };
    }
    suggest(f.reason,'Diagnosis',[...conditions,...words.diagnoses],value=>{
      if(!conditions.includes(value))return;
      if(f.condition.value!==value){f.condition.value=value;f.condition.onchange()}
      linked.hidden=false;
    });
    suggest(f.place,'Location from your records',rows.map(r=>r.place).filter(Boolean));
    suggest(f.custom,'Health condition',words.conditions);
    suggest(f.other,'Symptom',words.symptoms,value=>{
      chips.add(value);f.other.value='';symptoms();
    },value=>picked.has(value)||chips.has(value));
    function validDate(){
      const date=f.date.value;
      return date.length===f.date.max.length&&date<=f.date.max&&f.date.validity.valid&&
        Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,date.length)===date;
    }
    function update(){
      f.nights.parentElement.hidden=f.kind.value!=='Hospital stay';
      f.nights.disabled=f.nights.parentElement.hidden;
      const missing=[];
      if(!f.kind.value)missing.push('pick the kind of visit');
      if(!validDate())missing.push('add when it was');
      $('.save').disabled=!!missing.length;
      const message=$('footer div');
      message.textContent=missing.length?'To save: '+missing.join(' and ')+'.':'Saved as "Added by you" so your care team knows it came from you.';
      message.className=missing.length?'missing':'';
    }
    form.oninput=form.onchange=()=>{dirty=true;update()};
    update();
    $('.save').onclick=()=>form.requestSubmit();
    form.onsubmit=e=>{
      e.preventDefault();
      if($('.save').disabled)return;
      const date=f.date.value;
      if(!validDate())return;
      const vals={...v,kind:f.kind.value,name:f.reason.value.trim(),dxUnknown:f.dxUnknown.checked?'yes':'',
        date,place:f.place.value.trim(),
        nights:f.nights.disabled?'':f.nights.value,custom:f.condition.value==='custom'?'yes':'',
        condition:f.condition.value==='custom'?f.custom.value.trim():f.condition.value,
        symptoms:[...picked,...chips].join(', '),other:f.other.value.trim()};
      const finish=link=>{close(d);save({...vals,link})};
      if(v.link&&rows.some(r=>r.id===v.link)&&date===v.date&&vals.kind===v.kind)return finish(v.link);
      const candidates=matches(vals,rows);
      const check=()=>{
        const r=candidates.shift();
        if(!r)return finish('');
        ask('Is this the same visit?',describe(r),'Yes, add my notes to it',"No, it's a different visit",()=>finish(r.id),check);
      };
      check();
    };
    show(d);
  }
  window.HTT_VISITS={ask,open,remove,reconcile,records,describe,visitTitle,key,matches};
})();
