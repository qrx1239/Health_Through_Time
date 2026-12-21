// Read-only highlights from the same patient, dates, and grouped records as the chart.
(function(root) {
  'use strict';
  const h = root.preact.h;
  const tags = {
    order:'Order recorded', directions:'Directions changed', fill:'Last recorded fill',
    given:'Last dose given', pt:'Your update', add:'Added', restart:'Restarted',
    dose:'Dose changed', stop:'Stopped'
  };
  const kinds = {onset:'Onset', firstRecorded:'First recorded', ended:'End recorded',
    status:'Condition status', severity:'Severity', stage:'Stage or class',
    verification:'Diagnosis status', assessment:'Care team note'};
  const icons = {
    period:'M3 6h18v15H3zM3 11h18M8 3v5m8-5v5',
    events:'M4 21V3m0 1c7-5 9 5 16 0v11c-7 5-9-5-16 0',
    rx:'M5 12l7-7a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7ZM8 9l7 7',
    labs:'M3 3v18h18M6 14l5-5 4 4 6-8'
  };
  const icon = key => h('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
    'stroke-width':1.9,'aria-hidden':true},h('path',{d:icons[key]}));
  const reading = new Intl.NumberFormat('en-US',{maximumSignificantDigits:21});
  const newest = (a,b) => b.day.localeCompare(a.day);
  const date = s => (s || '').slice(0,10);

  const noHighlights = {
    events:'No hospital stays, emergency or urgent care visits, or condition changes in these dates.',
    rx:'No medication changes in these dates.',
    labs:'No lab or vital sign results in these dates.'
  };

  function groups(m) {
    const {MI,ML,fmtD,recent,inR} = m;
    const events=[], notes=[], visits=[], meds=[], orders=[], fills=[], labs=[], tests=[];
    for(const visit of m.ACUTE) {
      if(visit.visitStart ? !recent(visit.visitStart) : !inR(visit.m)) continue;
      events.push({title:m.ENC[visit.type][0],text:m.visitReason(visit.name).split(';')[0],
        when:m.visitDates(visit.visitStart,visit.visitEnd)||ML(visit.m),
        day:visit.visitStart||'',detail:visit.id,row:'-acute-visits'});
    }
    for(const visit of m.otherVisits || []) {
      if(recent(visit.date)) visits.push({title:m.visitReason(visit.name),text:'Visit',
        when:m.visitDates(visit.date,visit.visitEnd),day:visit.date,fallback:['fhir',visit.id]});
    }
    const milestones=[];
    for(const c of m.CONDS) {
      const stages=[];
      const history=c.history || [];
      for(const change of history) {
        for(const entry of change.entries) {
          if(!recent(entry.date)) continue;
          if(change.kind==='firstRecorded' && entry.detail===entry.diagnosis &&
            history.some(x=>x.kind==='onset' && x.entries.some(e=>e.date===entry.date))) continue;
          const detail=entry.detail && entry.detail!==entry.diagnosis ? entry.detail : '';
          const item={title:c.name,day:entry.date,when:fmtD(date(entry.date)),
            text:[kinds[change.kind],detail].filter(Boolean).join(' · '),
            row:'-dx-'+c.key,detail:c.key+'-history-'+MI(...change.at),fallback:['cond',c.key]};
          if(change.kind==='assessment') notes.push(item);
          else if(change.kind==='stage') stages.push({...item,value:detail.split(' → ').pop()});
          else milestones.push(item);
        }
      }
      if(stages.length) {
        const latest=stages.at(-1);
        const selected=stages.slice(-3);
        notes.push(...stages.slice(0,-1));
        milestones.push({...latest,stage:true,
          text:selected.map(x=>x.value).join(' → '),
          when:selected.map(x=>x.when.replace(/ [0-9]+,/, '')).join(' · ')});
      }
    }
    // Surface a visit and a condition change before routine notes, without dropping older entries.
    events.sort(newest);
    milestones.sort((a,b)=>Number(!!b.stage)-Number(!!a.stage)||newest(a,b));
    if(milestones.length) events.splice(1,0,milestones.shift());
    events.push(...milestones);
    const strengths=new Map();
    for(const c of m.orders) {
      const item={title:c.n,ids:m.medicationRows.get(c.n),tag:tags[c.kind],text:c.text,when:c.day?fmtD(c.day):ML(c.m),
        day:c.day||String(c.m),detail:c.id,row:'-'+c.n.replace(/[^A-Za-z0-9]/g,'')};
      if(['given','fill'].includes(c.kind)) fills.push(item);
      else if(c.kind==='order') {
        orders.push(item);
        const product=m.medicineParts(c.n);
        if(product.strength && product.formulation) {
          const key=JSON.stringify([product.name,product.formulation]).toLowerCase();
          if(!strengths.has(key)) strengths.set(key,[]);
          strengths.get(key).push({product,item});
        }
      }
      else meds.push(item);
    }
    // Compare order strengths only within a matching product and formulation.
    // Each source order remains separate. Different strengths need not be a dose change.
    for(const list of strengths.values()){
      list.sort((a,b)=>newest(a.item,b.item));
      const [last]=list;
      const previous=list.find(x=>x.item.day<last.item.day && x.product.strength!==last.product.strength);
      if(!previous) continue;
      meds.push({...last.item,title:last.product.name,tag:'Ordered strengths',
        text:(previous.product.strength+' → '+last.product.strength).replace(/\bMG\b/g,'mg'),
        when:previous.item.when+' · '+last.item.when});
    }
    meds.sort(newest);
    orders.sort(newest);
    if(!meds.length) meds.push(...orders.splice(0,2));
    for(const lab of m.LABS) {
      const points=lab.vals.filter(x=>x[4]?recent(x[4]):inR(MI(x[0],x[1])));
      if(!points.length) continue;
      const last=points.at(-1);
      const compare=points.length>1 && !lab.noTrend;
      // Rank the full date range, even when the card shows only three readings.
      // demoLine is reserved for the synthetic series with a comparison warning.
      const first=points[0][2];
      const change=(compare || lab.demoLine) && points.length>1 && first!==0 &&
        points.every(p=>Number.isFinite(p[2])) ? Math.abs((last[2]-first)/first) : -1;
      const show=compare || lab.demoLine ? points.slice(-3) : [last];
      const values=show.map(x=>String(x[2])).join(compare?' → ':' · ');
      const resultDate=x=>x[4]?fmtD(date(x[4])):ML(MI(x[0],x[1]));
      const when=show.map(resultDate).join(' · ');
      const since=change>=0 && points.length>show.length
        ? [reading.format(first),'→',reading.format(last[2]),lab.unit,'since',resultDate(points[0])].filter(Boolean).join(' ')
        : '';
      const title=[lab.name,lab.seriesLabel].filter(Boolean).join(' · ');
      const item={title,when,change,since,text:[values,lab.unit].filter(Boolean).join(' '),
        tag:show.length>1 ? (points.length>3?'Last 3 results':'Results') : 'Latest result',
        note:lab.demoLine && show.length>1?'Sample results may not be directly comparable.':
          lab.noTrend ? lab.comparisonNote : '',
        points:compare || lab.demoLine ? points : null,day:last[4]||'',row:'-lab-'+lab.key,fallback:['rangeLab',lab.key]};
      labs.push(item);
    }
    const studyRows=new Map();
    for(const g of Object.values(m.STUDIES)) for(const entry of g.entries) studyRows.set(entry.id,'-study-'+g.key);
    for(const entry of [...(m.dated?.procs||[]),...(m.dated?.tests||[])]) {
      if(!recent(entry.date)) continue;
      tests.push({title:m.patientTestName(entry.name),when:fmtD(date(entry.date)),day:entry.date,
        text:[entry.kind==='Procedure'?'Procedure':entry.kind==='Observation'?entry.result:'Test report',entry.sourceStatus].filter(Boolean).join(' · '),
        row:studyRows.get(entry.id),fallback:['fhir',entry.id]});
    }
    return [
      ['events','Key health events',events,['Other visits',visits.sort(newest)],['Notes and earlier stages',notes.sort(newest)]],
      ['rx','Medications',meds,['Other orders',orders],['Fills and doses given',fills.sort(newest)]],
      ['labs','Health records',labs.sort((a,b)=>b.change-a.change || newest(a,b)),['Other tests and procedures',tests.sort(newest)]]
    ];
  }

  // Use the chart's existing comparison rules, including its synthetic-only illustration.
  function sparkline(points){
    if(!points || points.length<2)return null;
    const times=points.map(x=>Date.parse(x[4]));
    const span=times.at(-1)-times[0];
    if(!(span>0) || !times.every(Number.isFinite))return null;
    let low=Infinity,high=-Infinity;
    for(const point of points){low=Math.min(low,point[2]);high=Math.max(high,point[2]);}
    const coords=points.map((point,i)=>[
      4+212*(times[i]-times[0])/span,high===low?18:32-28*(point[2]-low)/(high-low)
    ]);
    return h('svg',{class:'change-trend',viewBox:'0 0 220 36','aria-hidden':true,fill:'none',
      stroke:'currentColor','stroke-width':2},
      h('polyline',{points:coords.map(pair=>pair.join(',')).join(' ')}),
      h('circle',{cx:216,cy:coords.at(-1)[1],r:3,fill:'white'}));
  }

  // Only scroll to a rendered row. For hidden rows the original record remains accessible.
  function targetFor(item) {
    if(!item.row) return null;
    return Array.from(document.querySelectorAll('.lcol .tlrow[id]')).find(el=>
      (item.ids?.includes(el.id) || el.id.endsWith(item.row)) && el.getClientRects().length);
  }
  class Changes extends root.preact.Component {
    clearMark(){
      this.mark?.removeAttribute('data-change-highlight');
      this.mark=null;
    }
    componentWillUnmount(){this.clearMark()}
    componentDidUpdate(prev){
      if(prev.model.range!==this.props.model.range){
        this.clearMark();
        this.setState({selected:null});
        this.base.parentElement.scrollTop=0;
      }
    }
    pick(item,event){
      const m=this.props.model;
      this.clearMark();
      const el=targetFor(item);
      if(!el) {m.open(item,event);return}
      this.mark=el;
      this.mark.setAttribute('data-change-highlight','');
      this.mark.scrollIntoView({block:'center',inline:'nearest',behavior:root.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      this.setState({selected:item.key});
    }
    render({model:m},state){
      const groupsNow=groups(m);
      const row=item=>{
        item.key=JSON.stringify([item.detail,item.fallback,item.day,item.title,item.tag,item.text]);
        const selected=state.selected===item.key;
        return h('div',{class:'change-entry',key:item.key},
          h('button',{type:'button','data-sidebar-entry':'','aria-pressed':selected,onClick:e=>this.pick(item,e)},
            h('b',null,item.title),item.tag && h('strong',null,item.tag),
            item.since && h('strong',{class:'change-since',style:{textWrap:'balance'}},item.since),h('span',null,item.text),
            h('small',null,item.when),sparkline(item.points),item.note && h('small',null,item.note)),
          selected && h('button',{type:'button',class:'change-open',onClick:e=>m.open(item,e)},'View record details'));
      };
      const more=([title,items])=>items.length>0 && h('details',{class:'change-more',key:title},
        h('summary',null,title+' ('+items.length+')'),items.map(row));
      return h('div',{class:'change-list'},
        h('div',{class:'change-period','aria-live':'polite'},icon('period'),
          h('div',null,h('b',null,m.label),h('span',null,m.range))),
        h('span',null,'Select a change to explore it.'),
        m.custom && h('small',null,'This list uses your exact dates. The timeline shows whole months.'),
        groupsNow.map(([key,title,items,...extra])=>{
          const emptyText=extra.some(([,entries])=>entries.length) ? noHighlights[key] :
            'No '+({rx:'medication updates',events:'health events',labs:'results or procedures'})[key]+' found in the available records for these dates.';
          return h('details',{key,class:'change-block '+key,open:true},
            h('summary',null,icon(key),title),
            !items.length && h('div',{class:'change-empty'},emptyText),
            items.slice(0,2).map(row),more(['More '+title.toLowerCase(),items.slice(2)]),extra.map(more));
        }),
        h('small',null,'Order dates and fills do not show when you started or stopped taking a medicine. Only dated records are shown.'));
    }
  }
  root.HTTChanges=Changes;
})(window);
