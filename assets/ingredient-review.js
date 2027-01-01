// Patient reports for current orders with overlapping RxNorm ingredients.
(function(root){
  'use strict';
  const h=root.preact.h;
  const title='Same ingredient in more than one medicine';
  const list=items=>new Intl.ListFormat('en').format(items);
  const shortLabel=name=>name.match(/\[([^\]]+)\]$/)?.[1] ||
    name.replace(/\s+oral (?:tablet|capsule)s?$/i,'').replace(/\s+\d+(?:\.\d+)?\s*mg\s*\/\s*\d+(?:\.\d+)?\s*mg$/i,'');
  function describe(group,choice){
    const {members,shared}=group;
    const many=members.length>2;
    const names=list(members.map(m=>m.label));
    const summary=[],extras=[];
    let note;
    if(choice==='both'){
      summary.push('You take '+(many?'all of these medicines':'both')+'. Your pharmacist or care team should check this.');
      note='Patient reports taking '+(many?'all of these medicines':'both')+' ('+names+'). Review shared '+list(shared)+' with the care team.';
    }else if(choice==='neither'){
      summary.push(many?"You don't take any of these medicines.":"You don't take either one.");
      note='Patient reports taking '+(many?'none of these medicines':'neither medicine')+' ('+names+').';
    }else if(choice==='unsure'){
      summary.push("You're not sure. Your care team will check this with you.");
      note='Patient is not sure which medicine they take ('+names+'). Review with the care team.';
    }else{
      const kept=members[choice],stopped=members.filter(m=>m!==kept);
      const others=list(stopped.map(m=>m.label));
      summary.push('You take ',h('strong',null,kept.label),' and no longer take ',h('strong',null,others),'.');
      note='Patient reports taking '+kept.label+' instead of '+others+'.';
      for(const m of stopped){
        const missing=m.ingredients.filter(p=>!kept.ingredients.some(q=>q.id===p.id));
        if(!missing.length)continue;
        const drugs=list(missing.map(p=>p.name));
        extras.push(h('p',null,h('strong',null,m.label),' also contained ',h('strong',null,drugs),'. ',
          h('strong',null,kept.label)," doesn't. Ask your care team whether you should still take "+drugs+'.'));
        note+=' '+m.label+' also contained '+drugs+'.';
      }
    }
    return {summary,extras,note};
  }

  // Keep the draft in the dialog. Only Confirm updates the existing per-patient answers.
  function build(groups,page,stamp,writtenDate){
    return groups.filter(g=>g.members.some(m=>m.source===page.record)).map(g=>{
      const members=g.members.map(m=>{
        const owner=m.source===page.record?page:page.peer;
        const label=shortLabel(m.name);
        return {...m,label,owner,date:writtenDate(m.resource),answer:owner.state.conf[owner.state.pid]?.[m.name]};
      });
      for(const m of members)if(members.some(x=>x!==m && x.label===m.label))m.label=m.name+' · '+m.source.sourceName;
      const fingerprints=members.map(m=>root.HTT_REMEMBER?.index(m.source)?.meds.get(m.name)?.fingerprint);
      const id=fingerprints.every(Boolean)?fingerprints.join('.'):JSON.stringify(members.map(m=>[m.source.sourceName,m.name,m.code,m.resource.id]));
      const choice=members[0].answer?.groupChoice;
      const saved=members.every(m=>m.answer?.groupId===id && m.answer.groupChoice===choice) &&
        (['both','neither','unsure'].includes(choice) || (Number.isInteger(choice) && !!members[choice]));
      const group={members,id,shared:g.shared,choice:saved?choice:null};
      group.needsAnswer=!saved || choice==='unsure';
      group.status=group.needsAnswer?'Needs your answer':choice==='both'?'Needs review':'Answered';
      group.open=()=>page.setState({ingredientGroup:id,mTab:"meds",confPop:null,editPop:null});
      group.confirm=value=>{
        const when=stamp(),kept=members[value];
        for(const owner of new Set(members.map(m=>m.owner))){
          const {pid,conf}=owner.state,answers={...conf[pid]};
          for(const member of members.filter(m=>m.owner===owner)){
            const status=value==='unsure'?'unsure':value==='both'||member===kept?'yes':'no';
            answers[member.name]={status,via:'ingredient',by:'Patient',when,groupId:id,groupChoice:value,
              ...(kept && member!==kept?{replacedBy:kept.name}:{})};
          }
          owner.setState({conf:{...conf,[pid]:answers},ingredientGroup:null});
        }
      };
      return group;
    });
  }

  // Attach the comparison only after individual and clinic selections are known.
  function addReports(groups,sections){
    const selected=new Map();
    for(const section of sections)if(section.kind==='meds'){
      for(const row of section.rows)for(const {resource} of row.sources?.()||[])selected.set(resource,row);
    }
    for(const group of groups){
      if(group.choice===null)continue;
      const rows=group.members.map(m=>selected.get(m.resource));
      const complete=rows.every(Boolean);
      for(const row of rows){
        if(!row?.answer)continue;
        // A partial selection may disclose only the answer for the selected order.
        let note;
        if(complete&&group.choice==='both')row.sharedIngredient=group.shared.join(' and ').toLowerCase();
        if(complete)note=describe(group,group.choice).note;
        else if(group.choice==='both')note='Patient reports taking this medicine. Review possible ingredient overlap.';
        else if(group.choice==='unsure')note='Patient is not sure whether they take this medicine. Review with the care team.';
        else continue;
        row.reviewReason=[row.reviewReason,'Review note — '+note].filter(Boolean).join('\n');
        if(group.choice==='both'||group.choice==='unsure')row.clinicianReview=true;
        row.answer={...row.answer,note};
      }
    }
  }

  class Dialog extends root.preact.Component {
    constructor(props){
      super(props);
      this.state={draft:null};
    }
    componentDidMount(){
      if(this.box.showModal)this.box.showModal();
      else this.box.setAttribute('open','');
      this.heading.focus();
    }
    componentDidUpdate(_,previous){if(previous.draft!==this.state.draft)this.heading.focus();}
    componentWillUnmount(){this.box?.close?.();}
    render({group,close},{draft}){
      const {members,choice,shared}=group;
      const answer=draft??choice;
      const asking=answer===null || draft==='change';
      const result=asking?null:describe(group,answer);
      const button=(text,click,primary=false)=>h('button',{type:'button',onClick:click,class:primary?'primary':''},text);
      const pick=(label,value)=>button(label,()=>this.setState({draft:value}));
      return h('dialog',{class:'htt-ingredient-dialog','aria-labelledby':'ingredient-title',ref:el=>this.box=el,
        onCancel:e=>{e.preventDefault();close();}},
        h('header',null,h('h2',{id:'ingredient-title'},title),button('Close',close)),
        h('div',{class:'ingredient-details'},
          h('div',{class:'ingredient-products'},members.map(m=>h('section',null,
            h('strong',null,m.name),
            h('div',null,list(m.ingredients.map(i=>i.text))),
            h('div',null,m.source.sourceName),
            h('div',null,m.resource.requester?.display || 'Prescriber not listed'),
            h('div',null,m.date?'Written '+m.date:'Order date not listed')))),
          h('p',null,members.map(m=>(m.ingredients.length===1?m.name:m.label)+' contains '+list(m.ingredients.map(i=>i.text))+'. ').join(''),
            'Taking '+(members.length===2?'both':'these together')+' could mean a double dose of '+list(shared)+'.'),
          h('h3',{tabIndex:-1,ref:el=>this.heading=el},asking?'Which one are you taking now?':draft===null?'Your answer':'Check your answer'),
          !asking&&h('div',{'aria-live':'polite'},h('p',null,result.summary),result.extras)),
        asking?h('div',{class:'ingredient-actions'},members.map((m,i)=>pick(m.label,i)),
          pick(members.length===2?'Both':'All of them','both'),pick(members.length===2?'Neither':'None of them','neither'),pick('Not sure','unsure')):
          h('div',{class:'ingredient-actions'},draft!==null&&button('Confirm',()=>group.confirm(draft),true),
              button('Change my answer',()=>this.setState({draft:'change'}))));
    }
  }
  function Review({groups,active,close}){
    if(!groups?.length)return null;
    const selected=groups.find(g=>g.id===active);
    return h('div',{class:'htt-ingredient-list'},h('h3',null,'Review my health information'),groups.map(group=>
      h('button',{type:'button',key:group.id,onClick:group.open,'aria-haspopup':'dialog',class:group.status==='Answered'?'ingredient-item answered':'ingredient-item'},
        h('strong',null,title),h('span',null,list(group.members.map(m=>m.label))),
        h('span',{class:group.status==='Answered'?'':'order-review'},group.status))),
      selected&&h(Dialog,{key:selected.id,group:selected,close}));
  }
  // Compare base ingredients even when the strengths or brand names differ.
  function sameIngredient(entry,order){
    const code=entry.medicationCoding?.code;
    if(code&&order.code===code)return true;
    const left=root.HTT_SOURCES.ingredients(code),right=root.HTT_SOURCES.ingredients(order.code);
    if(left.length&&right.length)return left.some(l=>right.some(r=>l.id===r.id));
    const names=(s,parts)=>[s,s.match(/\[([^\]]+)\]$/)?.[1],
      s.replace(/\s*\([^)]*\)$/, '').split(/\s+\d+(?:\.\d+)?\s*(?:mg|g|mcg|units?|%)\b/i)[0],
      ...parts.map(p=>p.name)].filter(Boolean).map(x=>x.trim().toLowerCase());
    const known=names(order.name,right);
    return names(entry.name,left).some(n=>known.includes(n));
  }
  root.HTT_IngredientReview=Object.assign(Review,{sameIngredient,build,addReports,shortLabel});
})(window);
