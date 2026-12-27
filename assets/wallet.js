// Local print preview. Use text nodes for all chart data and never create a share link.
(function () {
  'use strict';
  function add(parent,tag,cls,text) {
    const el=document.createElement(tag);
    el.className=cls;
    if(text!=null) el.textContent=text;
    parent.appendChild(el);
    return el;
  }

  function medicineRow(m) {
    let name=m.name, directions=m.directions || 'Directions not recorded';
    // Only shorten an explicit single-tablet order. Never infer a dose from strength.
    const tablet=name.match(/^([^0-9/+]+) (\d+(?:\.\d+)?) MG Oral Tablet$/i);
    const pair=name.match(/^([^0-9/+]+) (\d+(?:\.\d+)?) MG \/ ([^0-9/+]+) (\d+(?:\.\d+)?) MG Oral Tablet$/i);
    const one=directions.match(/^Take 1 tablet ((?:twice )?daily)\.?$/i);
    if(pair && one) {
      name=pair[1]+' / '+pair[3];
      directions=pair[2]+' mg / '+pair[4]+' mg '+one[1];
    } else if(tablet && one) {
      name=tablet[1];
      directions=tablet[2]+' mg '+one[1];
    } else if(tablet && /^Take half a tablet daily\.?$/i.test(directions)) {
      name=tablet[1];
      directions='½ of a '+tablet[2]+' mg tablet daily';
    } else if(/^Insulin glargine 100 units\/mL injection pen$/i.test(name)) {
      name='Insulin glargine 100 units/mL pen';
    }
    return [name,directions.replace(/\.$/,'')];
  }

  function layout(paper,data) {
    const {name,birthDate,source,synthetic,unavailable,allergies,negatives,conditions,medicines}=data;
    const stamp=new Date().toLocaleDateString('en-US');
    const missing=type=>unavailable.includes(type);
    const faces=[];
    let body;
    function face(title,front=false) {
      const card=add(paper,'section','wc-face');
      faces.push(card);
      const band=add(card,'div','wc-band');
      if(front) add(band,'span','wc-cross','+');
      add(band,'b','',title);
      add(band,'small','',front?(synthetic?'FICTIONAL PATIENT':'HEALTH THROUGH TIME™'):(synthetic?'DEMO · ':'')+name);
      body=add(card,'div','wc-body');
      const foot=add(card,'div','wc-foot');
      add(foot,'strong','',source || 'Health Through Time™');
      add(foot,'span','','Printed '+stamp);
      add(foot,'b','wc-page','1/2');
      if(card.clientHeight && body.clientHeight<48)throw Error('Patient label too long');
    }
    function fits(){return body.scrollHeight<=body.clientHeight;}
    // Measure wrapped text at actual print size. Repeat the category on overflow.
    function row(label,style,left,right) {
      function append(){
        const entry=add(body,'div','wc-line '+style);
        add(entry,'b','',left);
        if(right) add(entry,'span','',right);
        return entry;
      }
      let entry=append();
      if(fits())return;
      entry.remove();
      face(label);
      entry=append();
      if(fits())return;
      // A single unusually long instruction may itself need multiple faces.
      entry.remove();
      let remaining=[left,right].filter(Boolean).join(' — ');
      while(remaining){
        const block=add(body,'div','wc-line '+style,remaining);
        if(fits())break;
        let lo=0,hi=remaining.length;
        while(hi-lo>1){
          const mid=Math.floor((lo+hi)/2);
          block.textContent=remaining.slice(0,mid);
          if(fits())lo=mid;else hi=mid;
        }
        if(!lo)throw Error('Card text does not fit');
        const cut=remaining.lastIndexOf(' ',lo)>0?remaining.lastIndexOf(' ',lo):lo;
        block.textContent=remaining.slice(0,cut);
        remaining=remaining.slice(cut).trimStart();
        face(label);
      }
    }
    face('Emergency health card',true);
    row('Patient','wc-id',name,birthDate?'Born '+birthDate:'Birth date unavailable');
    if(missing('AllergyIntolerance'))row('Allergies','wc-alert','Allergy records could not load');
    for(const item of allergies)row('Allergies','wc-alert',item.label,item.text);
    if(!allergies.length && !missing('AllergyIntolerance'))
      row('Allergies','wc-alert','ALLERGIES',negatives.join(' · ') || 'No current entries returned');
    if(missing('Condition'))row('Conditions','wc-alert','Conditions could not load');
    else if(!conditions.length)row('Conditions','wc-info','No ongoing diagnoses returned');
    else {
      const group=add(body,'div','wc-group');
      add(group,'b','wc-label','Health conditions');
      const list=add(group,'div','wc-grid');
      for(const condition of conditions)add(list,'div','','• '+condition);
      if(!fits()){
        group.remove();
        for(const condition of conditions)row('Conditions','wc-info','Condition',condition);
      }
    }
    row('Emergency contact','wc-contact','Emergency contact','Name __________________   Phone ______________');
    const taking=medicines.filter(m=>m.confirmed);
    const pending=medicines.filter(m=>!m.confirmed);
    face(taking.length?'Reported taking':'Medication orders');
    if(missing('MedicationRequest'))row('Medication records','wc-alert','Prescription records could not load');
    if(!medicines.length)row('Medication records','wc-info','No current medicines listed here. Verify use.');
    for(const m of taking)row('Reported taking','wc-med',...medicineRow(m));
    if(pending.length){
      const title='Unconfirmed orders';
      const note=add(body,'div','wc-pending','Unconfirmed orders · Verify use');
      pending.forEach((m,i)=>{
        const current=body;
        const [drug,dose]=medicineRow(m);
        row(title,'wc-med',(m.unsure?'Unsure · ':'')+drug,dose);
        if(i===0 && body!==current)note.remove();
      });
    }
    if(faces.length%2) {
      face('Emergency information');
      add(body,'p','wc-info','Additional notes');
      for(let i=0;i<5;i++)add(body,'div','wc-rule');
    }
    faces.forEach((card,i)=>{
      card.querySelector('.wc-page').textContent=(i+1)+'/'+faces.length;
      if(i%2===0)add(paper,'div','wc-pair').append(card,faces[i+1]);
    });
    for(const card of faces){
      const content=card.querySelector('.wc-body');
      if(content.scrollHeight>content.clientHeight || card.scrollWidth>card.clientWidth)
        throw Error('Card overflow');
    }
  }

  function open(data) {
    const blocked=()=>window.HTT_PRIVACY.ended || window.HTT_PRIVACY.expired;
    if(blocked() || document.querySelector('dialog[open]'))return;
    const trigger=document.activeElement;
    const dialog=add(document.body,'dialog','wallet-preview');
    dialog.id='htt-wallet';
    dialog.setAttribute('aria-labelledby','wallet-title');
    const controls=add(dialog,'div','wc-controls');
    add(controls,'h2','','Emergency wallet card').id='wallet-title';
    const close=add(controls,'button','wc-close','✕');
    close.setAttribute('aria-label','Close');
    const remove=()=>{dialog.remove();trigger?.focus?.({preventScroll:true});};
    dialog.addEventListener('close',remove);
    close.onclick=()=>dialog.close?dialog.close():remove();
    add(dialog,'p','wc-help','Only this chart is included. Check your medicines and allergies before printing. Close this preview to update your answers.');
    const paper=add(dialog,'div','wc-paper');
    const instructions=add(dialog,'p','wc-guide');
    const print=add(dialog,'button','wc-print','Print wallet card');
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog)return;
      const rect=dialog.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close.click();
    });
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
    try{
      layout(paper,data);
      const count=paper.children.length;
      instructions.textContent='Print one-sided at 100% (actual size). Cut around '+(count===1?'the pair':'each pair')+
        ' and fold along the dashed line with the blank sides together. '+(count>1?'Keep all '+count+' cards together. ':'')+
        'Write in your emergency contact. Keep this private.';
    }catch{
      paper.replaceChildren();
      instructions.textContent='The full record could not fit on the card. Use Print summary instead.';
      print.disabled=true;
    }
    print.onclick=()=>{if(!blocked() && dialog.isConnected)window.print();};
  }
  window.HTT_WALLET={open};
})();
