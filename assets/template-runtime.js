
(function(){
  var h = preact.h, render = preact.render, PComponent = preact.Component;
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g, WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  function lookup(p, sc){
    if (p === 'true') return true; if (p === 'false') return false; if (p === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(p)) return +p;
    var q = p.match(/^(['"])(.*)\1$/); if (q) return q[2];
    var parts = p.split('.'), v = sc[parts[0]];
    for (var i = 1; i < parts.length && v != null; i++) v = v[parts[i]];
    return v;
  }
  function interp(s, sc){ return s.replace(HOLE, function(_, p){ var v = lookup(p, sc); return v == null ? '' : String(v); }); }
  function isTextInput(n){ var t = (n.a.type || 'text').toLowerCase(); return n.t === 'textarea' || (n.t === 'input' && ['checkbox','radio','file','submit','button','reset','range','color'].indexOf(t) < 0); }
  function props(n, sc){
    var o = {};
    for (var k in n.a){
      var raw = n.a[k], w = raw.match(WHOLE), v = w ? lookup(w[1], sc) : (raw.indexOf('{{') >= 0 ? interp(raw, sc) : raw);
      if (k.slice(0,2) === 'on' && k.length > 2){ if (typeof v !== 'function') continue; var ev = k; if (/^onchange$/i.test(k) && isTextInput(n)) ev = 'onInput'; o[ev] = v; continue; }
      if (k === 'className') k = 'class'; if (k === 'htmlFor') k = 'for';
      if (/^hint-/.test(k)) continue;
      if (k === 'value' && v == null) v = '';
      if(sc.patientProduct&&typeof v==='string'&&(k==='aria-label'||k==='title'))v=sc.patientProduct(v);
      o[k] = v;
    }
    return o;
  }
  function kids(list, sc){ var out = []; for (var i = 0; i < list.length; i++){ var r = node(list[i], sc); if (Array.isArray(r)) out.push.apply(out, r); else if (r != null) out.push(r); } return out; }

  class DatePicker extends PComponent {
    constructor(p){super(p);this.state={open:false,y:2026,m:0};this.outside=e=>{if(this.root&&!this.root.contains(e.target))this.setState({open:false});};}
    componentDidMount(){document.addEventListener('pointerdown',this.outside);}
    componentWillUnmount(){document.removeEventListener('pointerdown',this.outside);}
    toggle(){if(this.state.open){this.setState({open:false});return;}var date=this.props.value||'';var d=date?new Date(date+(date.length===7?'-01':'')+'T12:00:00'):new Date();this.setState({open:true,y:d.getFullYear(),m:d.getMonth()},()=>this.revealCalendar());}
    // Size the calendar to the actual scroll area and leave room for pinned actions.
    revealCalendar() {
      const calendar=this.root?.querySelector('.htt-date-calendar');
      if (!calendar) return;
      const pane=this.root.closest('.sidescroll,.htt-contribution-form:not(.htt-sidebar-med-form)');
      const footer=pane?.querySelector('.htt-sidebar-med-actions,.htt-contribution-actions');
      const available=(pane?.clientHeight || window.innerHeight)-(footer?.offsetHeight || 0);
      calendar.style.maxHeight=Math.max(140,available-24)+'px';
      calendar.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});
    }
    choose(value,event){if(event){event.preventDefault();event.stopPropagation();}var fn=this.props.onInput||this.props.onChange;this.setState({open:false},()=>{this.button?.focus({preventScroll:true});});if(fn)fn({target:{value:value},currentTarget:{value:value}});}
    shift(n){var d=new Date(this.state.y,this.state.m+n,1);this.setState({y:d.getFullYear(),m:d.getMonth()});}
    render(p,s){
      var now=new Date(), years=[], months=['January','February','March','April','May','June','July','August','September','October','November','December'], days=[], first=new Date(s.y,s.m,1).getDay(), count=new Date(s.y,s.m+1,0).getDate();
      const max=p.pastOnly?window.HTT_ADDITIONS.today():null;
      for(var y=max?now.getFullYear():Math.max(now.getFullYear()+10,s.y);y>=Math.min(1900,s.y);y--)years.push(h('option',{value:y},y));
      for(var i=0;i<first;i++)days.push(h('span',{}));
      for(let day=1;day<=count;day++){let val=String(s.y).padStart(4,'0')+'-'+String(s.m+1).padStart(2,'0')+'-'+String(day).padStart(2,'0');days.push(h('button',{type:'button',disabled:!!max&&val>max,class:val===p.value?'selected':'','aria-label':months[s.m]+' '+day+', '+s.y,'aria-pressed':val===p.value,onClick:e=>this.choose(val,e)},day));}
      var display=p.value&&/^\d{4}-\d{2}-\d{2}$/.test(p.value)?p.value.slice(5,7)+'/'+p.value.slice(8,10)+'/'+p.value.slice(0,4):p.monthOnly && p.value ? months[Number(p.value.slice(5,7))-1].slice(0,3)+' '+p.value.slice(0,4) : p.placeholder||'Choose date';
      return h('div',{class:'htt-date-picker',ref:el=>this.root=el,style:p.style,onKeyDown:e=>{if(e.key==='Escape'&&s.open){e.stopPropagation();this.setState({open:false});this.button?.focus();}}},
        h('button',{type:'button',class:'htt-date-trigger',ref:el=>this.button=el,'aria-label':(p['aria-label']||'Choose date')+': '+display,'aria-expanded':s.open,'data-needs-info':p['data-needs-info'],disabled:p.disabled,onClick:e=>{e.preventDefault();e.stopPropagation();this.toggle();}},display,h('span',{'aria-hidden':'true'},'▦')),
        s.open&&h('div',{class:'htt-date-calendar',role:'group','aria-label':'Calendar'},
          h('div',{class:'htt-date-nav'},h('button',{type:'button','aria-label':'Previous month',onClick:()=>this.shift(-1)},'‹'),h('select',{'aria-label':'Month',value:s.m,onChange:e=>this.setState({m:Number(e.target.value)})},months.map((m,i)=>h('option',{value:i},m))),h('select',{'aria-label':'Year',value:s.y,onChange:e=>this.setState({y:Number(e.target.value)})},years),h('button',{type:'button','aria-label':'Next month',disabled:!!max&&new Date(s.y,s.m+1,1)>now,onClick:()=>this.shift(1)},'›')),
          h('div',{class:'htt-date-grid'},['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=>h('span',{class:'htt-date-weekday'},d)),days),
          h('div',{class:'htt-date-footer'},p.monthOnly&&h('button',{type:'button',disabled:!!max&&new Date(s.y,s.m,1)>now,onClick:e=>this.choose(s.y+'-'+String(s.m+1).padStart(2,'0'),e)},'Use month only'),h('button',{type:'button',onClick:e=>this.choose('',e)},'Clear'),h('button',{type:'button',onClick:e=>this.choose(now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0'),e)},'Today'))));
    }
  }
  const monthNames='January February March April May June July August September October November December'.split(' ');
  function startLabel(date){
    const [year,month,day]=date.split('-');
    return (day?'':'About ')+monthNames[Number(month)-1]+(day?' '+Number(day)+',':'')+' '+year;
  }
  class MedicationStart extends PComponent {
    render({detail},{editing,date}){
      const today=window.HTT_ADDITIONS.today(),year=Number(today.slice(0,4));
      const begin=()=>this.setState({editing:true,date:detail.start||''});
      const [y='',m='']=(date||'').split('-');
      const update=(yr,mo)=>this.setState({date:yr+'-'+(yr+'-'+mo>today?'':mo)});
      const valid=/^\d{4}-\d\d(-\d\d)?$/.test(date)&&date<=today;
      const first=Math.min(year-40,Number(detail.start?.slice(0,4))||year);
      return h('div',{class:'rx-detail rx-start'},
        h('div',{class:'rx-label'},'When you started'),
        editing?h('div',{class:'rx-editor',role:'group','aria-label':'About when did you start taking it?'},
          h('strong',{},'About when did you start taking it?'),
          h('div',{class:'rx-month'},
            h('select',{'aria-label':'Start month',value:m,onChange:e=>update(y,e.target.value)},
              h('option',{value:''},'Month'),monthNames.map((label,i)=>{
                const value=String(i+1).padStart(2,'0');
                return h('option',{value,disabled:y+'-'+value>today},label);
              })),
            h('select',{'aria-label':'Start year',value:y,onChange:e=>update(e.target.value,m)},
              h('option',{value:''},'Year'),Array.from({length:year-first+1},(_,i)=>h('option',{value:year-i},year-i)))),
          h(DatePicker,{value:valid?date:'',pastOnly:true,placeholder:'+ I know the exact day','aria-label':'I know the exact day',
            onInput:e=>this.setState({date:e.target.value||y+'-'+m})}),
          h('div',{},h('button',{type:'button',class:'rx-save',disabled:!valid,onClick:()=>{detail.saveStart(date);this.setState({editing:false})}},'Save'),
            h('button',{type:'button',class:'rx-cancel',onClick:()=>this.setState({editing:false})},'Cancel'))):
        detail.start?h('div',{},startLabel(detail.start),h('div',{class:'rx-note'},'Added by you · ',h('button',{type:'button',class:'linkbtn',onClick:begin},'Edit'))):
        h('div',{},h('div',{'data-missing':'true'},"You haven't added this yet"),
          h('button',{type:'button',class:'rx-add-start',onClick:begin},'✎ Add when you started'),
          h('div',{class:'rx-note'},'Your prescription date and the day you started can be different.')));
    }
  }
  function sourceTag(own){
    return h('span',{class:'rx-origin','data-personal':String(own)},own?'You entered this':'From your records');
  }
  function reviewBadge(banner){
    return h('span',{class:banner?'rx-banner':'tag medication-status rx-pending'},
      h('span',{class:'review-exclamation','aria-hidden':true},'!'),' Needs your review');
  }
  function patientCard(m){
    return [
      m.needsReview?reviewBadge(false):!m.addedByPatient&&m.statusText&&!/Needs (your )?review/.test(m.statusText)?
        h('span',{class:'tag medication-status',style:m.statusStyle},m.statusText):null,
      h('strong',{class:'medication-name'},m.displayName),
      m.hasProduct&&h('span',{class:'medication-product'},m.productText),
      m.reviewReason&&h('span',{class:'order-review'},m.reviewReason),
      h('span',{class:'medication-dose'},m.dose),
      m.reportedDose&&h('span',{class:'reported-dose'},'You reported: '+m.reportedDose),
      m.clearedNote&&h('span',{class:'med-cleared-note'},m.clearedNote),
      m.ingredientBadge&&h('span',{class:m.ingredientBadgeClass},m.ingredientBadge),
      m.replacementNote&&h('span',{class:'ingredient-report'},m.replacementNote),
      sourceTag(m.addedByPatient),
      h('span',{class:'medication-foot'},
        h('span',{},'Started ',h('span',{'data-empty':String(!m.started)},m.started||'—')),
        m.lastFill&&h('span',{class:'refill-line','data-gap':m.fillGap},m.fillLabel+' ',h('span',{},m.lastFill)))
    ];
  }
  // Native pickers can pin the last selection to the trigger and clip the first
  // options above the screen. Keep both topic groups in one top-layer menu.
  function TopicMenu({field, groups}) {
    const options = groups.flatMap(g => g.items);
    const active = options.find(o => o.v === field.value);
    const menuId = field.id + '-menu';
    function open(e) {
      const menu = document.getElementById(menuId);
      const rect = e.currentTarget.getBoundingClientRect();
      menu.style.setProperty('--topic-center', (rect.left + rect.width / 2) + 'px');
    }
    function navigate(e) {
      const buttons = Array.from(e.currentTarget.querySelectorAll('button'));
      const i = buttons.indexOf(e.target);
      let next;
      if (e.key === 'ArrowDown') next = (i + 1) % buttons.length;
      else if (e.key === 'ArrowUp') next = (i + buttons.length - 1) % buttons.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = buttons.length - 1;
      else if (e.key === 'Tab') { e.currentTarget.hidePopover(); return; }
      else if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const match = buttons.slice(i+1).concat(buttons.slice(0,i+1))
          .find(b => b.textContent.toLowerCase().startsWith(e.key.toLowerCase()));
        if (!match) return;
        next = buttons.indexOf(match);
      } else return;
      e.preventDefault();
      buttons[next].focus();
    }
    function choose(e) {
      const button = e.currentTarget;
      button.closest('[popover]').hidePopover();
      document.getElementById(field.id).focus({preventScroll:true});
      if (button.value !== field.value) field.onChange(e);
    }
    return h(preact.Fragment,null,
      h('button',{id:field.id, type:'button', style:field.style, class:'topic-trigger',
        popovertarget:menuId, 'aria-haspopup':'menu', onClick:open,
        onKeyDown:e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();e.currentTarget.click();}}},
        h('span',null,active?.label),h('span',{'aria-hidden':'true'},'▾')),
      h('div',{id:menuId, class:'topic-menu', popover:'auto', role:'menu',
        'aria-label':'Choose a topic', onKeyDown:navigate,
        onToggle:e=>{
          if(e.newState!=='open') return;
          const selected=e.currentTarget.querySelector('[aria-checked="true"]');
          selected?.focus({preventScroll:true});
          selected?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
        }},
        groups.map(group=>h('div',{role:'group','aria-label':group.label},
          h('div',{class:'topic-heading','aria-hidden':'true'},group.label),
          group.items.map(o=>h('button',{type:'button',role:'menuitemradio',tabIndex:-1,
            value:o.v,'aria-checked':o.sel,onClick:choose},o.label))))));
  }
  // A band can fit its label but still be partly off the scrollable phone viewport.
  const yearEdges=window.IntersectionObserver && new IntersectionObserver(entries=>{
    for(const {target,intersectionRect,boundingClientRect} of entries){
      const clipped=intersectionRect.width>0 && intersectionRect.width<boundingClientRect.width-0.5;
      target.style.visibility=clipped?'hidden':'';
    }
  },{threshold:[0,0.99,1]});
  class YearLabel extends PComponent {
    componentDidMount(){yearEdges?.observe(this.base)}
    componentWillUnmount(){yearEdges?.unobserve(this.base)}
    render({label}){return h('span',{},label)}
  }
  // Each condition card repeats the same controls. Keep descriptions unique across cards.
  let nextAddHelp=0;
  class AddButton extends PComponent {
    constructor(props){super(props);this.helpId='htt-add-help-'+(++nextAddHelp)}
    render({kind,label,help,sidebar,...attrs}){
      return h(preact.Fragment,null,
        h('button',{...attrs,type:'button',class:'htt-add-button add-'+kind+'-inline'+(sidebar?' htt-sidebar-add-med':''),
          title:help,'aria-describedby':this.helpId},
          h('span',{class:'htt-add-circle','aria-hidden':'true'},'+'),
          h('strong',{},label)),
        h('span',{id:this.helpId,class:'htt-add-help'},help));
    }
  }
  // The sideways scroller is the sticky containing block, so express the
  // viewport top in its coordinates. The whole stack bounds the shared date bar.
  class TimelineScroll extends PComponent {
    componentDidMount(){
      this.sync=()=>{
        const box=this.base.getBoundingClientRect();
        const offset=Math.max(0,Math.min(box.height,-box.top));
        this.base.style.setProperty('--pin',offset+'px');
        for(const title of this.base.querySelectorAll('.calendar-heading')){
          const stuck=offset>0&&Math.abs(title.getBoundingClientRect().top)<1;
          title.classList.toggle('pinned',stuck);
        }
      };
      window.addEventListener('scroll',this.sync,{passive:true});
      window.addEventListener('resize',this.sync);
      this.sync();
    }
    componentDidUpdate(){this.sync()}
    componentWillUnmount(){
      window.removeEventListener('scroll',this.sync);
      window.removeEventListener('resize',this.sync);
    }
    render({attrs,children}){return h('div',attrs,children)}
  }
  function detailHeading({tone,label,title,subtitle}){
    const icon={events:'stethoscope',medicines:'pill',records:'memo'}[tone];
    return h('header',{class:'detail-heading','data-tone':tone},
      h('small',{},label),h('h2',{},h('img',{src:'./assets/icons/'+icon+'_3d.png',alt:'',width:20,height:20}),title),subtitle&&h('div',{class:'detail-subtitle'},subtitle));
  }
  function todayLine(today,header=false){
    if(!today)return null;
    return h('span',{class:'today-line','aria-hidden':true,style:{left:today.left+'%'}},
      header&&h('span',{title:'Today, '+today.label},'Today'));
  }
  class CalendarHeader extends PComponent {
    fitToday(){
      const cap=this.track.querySelector('.today-line span')?.getBoundingClientRect();
      const overlap=cap&&Array.from(this.track.querySelectorAll('.axis-band > span,.axis-month')).some(label=>{
        const box=label.getBoundingClientRect();
        return box.width && box.left<cap.right+2 && box.right>cap.left-2;
      });
      this.track.classList.toggle('today-overlap',!!overlap);
    }
    componentDidUpdate(){this.fitToday()}
    componentDidMount(){
      this.fitToday();
      if(window.ResizeObserver){
        this.observer=new ResizeObserver(()=>{
          this.fitToday();
          this.props.cal.resize(this.track.clientWidth);
        });
        this.observer.observe(this.track);
      }
    }
    componentWillUnmount(){this.observer?.disconnect()}
    render({cal,card,labels,period}){
      const {ticks}=cal;
      const highlight=(i,on)=>{
        const root=this.track.closest('.pv');
        root.style.setProperty('--hover-start',100*i/ticks.length+'%');
        root.style.setProperty('--hover-width',on?100/ticks.length+'%':'0%');
      };
      return h('div',{class:'calendar-heading'},
        h('div',{class:'calendar-label'},'Timeline · '+period),
        h('div',{class:'dated-section-years',ref:el=>this.track=el},labels,
          h('div',{class:'month-ticks','data-card':card},ticks.map(({m,label},i)=>h('button',{type:'button',key:m,'aria-label':label,'data-month':m,
            style:{'--tick':(m%12?14-m%12:18)+'px'},'data-jan':m%12===0?'yes':null,
            onMouseEnter:()=>highlight(i,true),onMouseLeave:()=>highlight(i,false),onFocus:()=>highlight(i,true),onBlur:()=>highlight(i,false),
            onClick:()=>cal.selectMonth(m,card)},h('span',{'aria-hidden':true,style:{left:i<3?'0':i>=ticks.length-3?'auto':'50%',right:i>=ticks.length-3?'0':'auto',transform:i<3||i>=ticks.length-3?'none':'translateX(-50%)'}},label)))),
          todayLine(cal.today,true)));
    }
  }
  function sectionHeading(row,attrs,cal){
    const tone=attrs['data-section-tone'],icon={events:'stethoscope',medicines:'pill',records:'memo'}[tone];
    const title=row.label.replace('Health Records','Health records'),s=cal.selection;
    return h('div',{class:attrs.class+' compact-heading','data-section-tone':tone,'data-section-heading':tone},
      h('button',{type:'button',class:'dated-section-title','aria-expanded':row.sectionExpanded,'aria-label':title,onClick:row.toggleSection},
        h('span',{'aria-hidden':true},row.sectionCaret),h('img',{src:'./assets/icons/'+icon+'_3d.png',width:18,height:18,alt:''}),
        h('span',{class:'section-name'},title)),
      s&&h('button',{type:'button',class:'period-chip'+(s.stay?' hospital':''),onClick:cal.clearPeriod,'aria-label':'Clear '+s.label},s.label+' ×'));
  }
  function sectionRows(children){
    const rows=[];
    let heading=-1;
    for(const child of children){
      if(typeof child==='string'&&!child.trim())continue;
      const attrs=child?.props;
      if(attrs?.['data-section-heading'])heading=rows.length;
      if(attrs?.class==='htt-add-row'&&heading>=0){
        const bar=rows[heading];
        rows[heading]=preact.cloneElement(bar,null,bar.props.children,child);
      }else if(attrs?.['data-section-legend']){
        rows.push(h('div',{class:'timeline-footer','data-section-accent':attrs['data-section-legend']},child));
      }else rows.push(child);
    }
    return rows;
  }
  function periodPanel(panel){
    const {title,group,visits,conditions,meds,results}=panel;
    const kinds=[['hosp','Hospital stays','hospital stay'],['er','ER visits','ER visit'],['uc','Urgent care','urgent care visit'],['doctor','Doctor visits','doctor visit']];
    const counts=kinds.map(([k,,name])=>{
      const n=visits.filter(v=>v.kind===k).length;
      return n?n+' '+name+(n>1?'s':''):'';
    }).filter(Boolean);
    const total=new Set(meds.map(m=>m.name)).size;
    if(total)counts.push('changes to '+total+' medicine'+(total===1?'':'s'));
    if(!counts.length&&conditions.length)counts.push('Condition updates');
    if(!counts.length&&results.length)counts.push('Tests or lab results');
    const summary=counts.length?new Intl.ListFormat('en').format(counts)+'.':'Nothing was recorded this month.';
    const entries=items=>items.map(x=>h('button',{type:'button',class:'period-item',onClick:x.open},h('strong',{},x.name),x.text&&((x.kind?' · ':' ')+x.text)));
    const heading=(text,tone)=>h('h3',{class:tone},text);
    return h('section',{class:'period-panel'},
      h('header',{},h('button',{type:'button',class:'period-close','aria-label':'Close summary',onClick:panel.close},'×'),
        !group&&h('b',{},'WHAT HAPPENED IN'),h('h2',{tabIndex:-1,'aria-live':'polite','aria-label':group?title:'What happened in '+title},title),
        [-1,1].map(i=>panel[i]&&h('button',{type:'button',onClick:panel[i].go},i<0?'← '+panel[i].name:panel[i].name+' →'))),
      group?entries(visits):h(preact.Fragment,null,
        h('p',{},h('strong',{style:{color:'var(--records)'}},'Quick summary: '),summary),
        heading('Key health events','events'),
        kinds.map(([kind,name])=>{
          const items=visits.filter(v=>v.kind===kind);
          return h('div',{class:'period-visits'},h('span',{class:'visit-icon','data-vkind':kind,'aria-hidden':true}),
            h('strong',{},name),items.length?h('span',{class:'period-count'},items.length):h('span',{style:{color:'var(--text-muted)'}},': None this month'),entries(items));
        }),
        conditions.length>0&&h('div',{class:'period-visits'},h('span',{'data-legend-kind':'event-milestone','aria-hidden':true}),h('strong',{},conditions.every(x=>x.name==='Follow-up notes')?'Condition notes':'Changes in your condition'),entries(conditions)),
        heading('Medications','medicines'),meds.length?entries(meds):'No changes recorded this month.',
        heading('Tests and lab results','records'),results.length?entries(results):'None this month.'));
  }
  class CalendarKeys extends PComponent {
    componentDidMount(){
      this.key=e=>{
        const c=this.props.cal;
        if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,[role=dialog],[contenteditable]'))return;
        if(e.key==='Escape'&&(c.period||c.selection)){e.preventDefault();c.clearPeriod();return}
        const tick=e.target.closest?.('[data-month]');
        if(c.period?.detail||!['ArrowLeft','ArrowRight'].includes(e.key)||(!tick&&c.period?.month==null))return;
        e.preventDefault();
        const next=(tick?Number(tick.dataset.month):c.period.month)+(e.key==='ArrowLeft'?-1:1);
        if(tick)tick.parentElement.querySelector('[data-month="'+next+'"]')?.focus();
        c.selectMonth(next,tick?.parentElement.dataset.card||c.period?.card);
      };
      document.addEventListener('keydown',this.key);
    }
    componentWillUnmount(){document.removeEventListener('keydown',this.key)}
    render({cal}){return h('span',{class:'period-status',role:'status'},cal.selection?.label||'')}
  }
  function node(n, sc){
    if (n.t==='select' && n.a.id==='topicSel' && typeof HTMLElement.prototype.showPopover==='function') {
      const groups=n.c.filter(c=>c.t==='optgroup').map(g=>({
        label:props(g,sc).label, items:props(g.c.find(c=>c.t==='sc-for'),sc).list
      }));
      return h(TopicMenu,{field:props(n,sc),groups});
    }
    if (typeof n === 'string'){
      if(sc.isPatient&&n==='Select a result for details.')return null;
      if (n.indexOf('{{') < 0) return n;
      var out = [], last = 0, m; HOLE.lastIndex = 0;
      while ((m = HOLE.exec(n))){ if (m.index > last) out.push(n.slice(last, m.index)); var v = lookup(m[1], sc); if (v != null && v !== false) out.push(String(v)); last = HOLE.lastIndex; }
      if (last < n.length) out.push(n.slice(last));
      return out;
    }
    if(sc.detailReview&&n.a?.list==='{{row.cpop.card.details}}'){
      const detail=sc.row.cpop.card.details.find(d=>d.saveStart);
      return detail&&h(MedicationStart,{key:detail.name,detail});
    }
    if (n.t === 'sc-if'){ var w = (n.a.value || '').match(WHOLE); var c = w ? lookup(w[1], sc) : n.a.value; return c ? kids(n.c, sc) : null; }
    if(n.t==='sc-for'&&sc.calendar&&n.a.as==='row'&&n.a.list==='{{sec.rows}}'){
      const groups=[],axis={};
      for(const row of sc.sec.rows){
        if(!groups.length||row.isEventSec||row.isSec||row.isRecSec)groups.push([]);
        const children=groups.at(-1);
        if(row.emptyPeriod){
          children.push(h('div',{class:'empty-period','data-section-accent':row.sectionAccent},
            'Nothing recorded in this time frame. ',h('button',{type:'button',class:'linkbtn',onClick:sc.calendar.allTime},'Show all time')));
        }else children.push(...kids(n.c,Object.assign(Object.create(sc),{row,axis})));
      }
      return h('div',{class:'timeline-stack'},
        axis.bar&&sc.sec.ckey!=='build'&&h('p',{class:'htt-action-hint htt-numbered-prompt timeline-hint'},
          h('span',{class:'htt-prompt-number'},'3'),' Choose what to show, then tap anything for details'),
        axis.bar,groups.map(children=>h('div',{class:'timeline-section'},sectionRows(children))));
    }
    if (n.t === 'sc-for'){ var lw = (n.a.list || '').match(WHOLE), list = lw ? lookup(lw[1], sc) : null, as = n.a.as || 'item', out2 = [];
      if (list && list.length) for (var i = 0; i < list.length; i++){ var s2 = Object.create(sc); s2[as] = list[i]; s2.$index = i; out2.push.apply(out2, kids(n.c, s2)); }
      return out2; }
    if (n.t === 'helmet') return null;
    // Resolve dynamic field types (such as fl.type) before selecting a control.
    var isDate = c => c && typeof c==='object' && c.t==='input' && props(c,sc).type==='date';
    var type = n.t==='htt-milestone' ? window.HTTMilestonePanel : n.t==='htt-changes' ? window.HTTChanges : n.t==='htt-ingredient-review' ? window.HTT_IngredientReview : isDate(n) ? DatePicker : n.t === 'htt-medication-entry' ? window.HTT_MedicationEntry : n.t;
    // A native label must not wrap a multi-control calendar: its default
    // activation can forward a click to the trigger when a day disappears.
    if(n.t==='label' && n.c.some(isDate)){
      var labelText=n.c.filter(c=>typeof c==='object' && c.t==='span').map(c=>c.c.filter(x=>typeof x==='string').map(x=>interp(x,sc)).join('')).join(' ').trim();
      var children=n.c.map(c=>isDate(c) ? node(Object.assign({},c,{a:Object.assign({},c.a,{'aria-label':c.a['aria-label']||labelText||'Choose date'})}),sc):node(c,sc));
      return h('div',props(n,sc),children);
    }
    const cal=sc.calendar;
    if(cal){
      const cls=n.a?.class;
      if(cls==='tlscroll')return h(TimelineScroll,{attrs:props(n,sc)},kids(n.c,sc));
      if(cls==='sidebar-back'&&cal.header){
        const review=cal.review;
        const scope=review&&Object.assign(Object.create(sc),{row:review,detailReview:true});
        return h(preact.Fragment,null,cal.period?.detail?null:h('div',props(n,sc),kids(n.c,sc)),
          detailHeading(cal.header),review&&kids(sc.reviewTemplates,scope));
      }
      if(cal.header && (n.c?.includes('{{dTitle}}')||n.c?.includes('{{sdTitle}}')))return null;
      if(cls==='review-med-name'&&sc.isPatient&&sc.m?.addedByPatient)
        return h('div',{class:'rx-box'},h('div',{class:'rx-name'},h('strong',{},sc.m.displayName),sourceTag(true)));
      if(cls==='medication-card-button'&&sc.isPatient){
        return h('button',props(n,sc),sc.m.showSummary&&patientCard(sc.m));
      }
      if(cls==='rx-top'){
        const pop=(sc.row?.cpop?.show?sc.row:sc.m).cpop;
        return h('div',{class:cls},pop.card.status==='! Needs your review'&&reviewBadge(true),
          h('button',{type:'button',class:'rx-close','aria-label':'Close',onClick:pop.close},'✕'));
      }
      if(cls==='rx-box'&&!sc.detailReview){
        const card=(sc.row?.cpop?.show?sc.row:sc.m).cpop.card;
        return h('div',{class:cls},h('div',{class:'rx-name'},h('strong',{},card.displayName),sourceTag(card.origin==='You added')),
          card.productText&&h('div',{class:'rx-strength'},card.productText),
          h('div',{'data-missing':String(card.missingDose)},card.directions));
      }
      if(cls==='rx-detail'){
        if(sc.detail.saveStart)return h(MedicationStart,{key:sc.detail.name,detail:sc.detail});
        const order=sc.detail.label==='Order'?sc.detail.value:null;
        return h('div',{class:cls,'data-order':order},kids(n.c,sc));
      }
      if(n.a?.value==='{{pe.start}}'&&sc.isPatient)return h(DatePicker,{...props(n,sc),monthOnly:true,pastOnly:true});
      if(sc.detailReview&&cls==='rx-box')return null;
      if(cls==='htt-sidebar-add-med')return h(AddButton,{...props(n,sc),kind:'medication',sidebar:true,label:'Add a medication',help:'Including vitamins and over-the-counter medicines'});
      if(cls==='dot'){
        const attrs=props(n,sc);
        attrs.style+=';--dot-left:'+sc.dt.left+'%';
        return h('button',attrs,kids(n.c,sc),sc.dt.count&&h('span',{class:'cluster-target','aria-hidden':true}));
      }
      if(sc.axis&&cls==='htt-category-horizontal-divider')return null;
      if(sc.axis&&/^htt-action-hint htt-(event|med|test)-hint/.test(cls))return null;
      if(cls?.includes('dated-section-heading')){
        if(!sc.axis.bar){
          const period=sc.ptSpanBtns.find(b=>b.pressed==='true')?.label||'Custom dates';
          sc.axis.bar=h(CalendarHeader,{cal,card:sc.sec.ckey,labels:kids(n.c[1].c,sc),period});
        }
        return sectionHeading(sc.row,props(n,sc),cal);
      }
      if(cls==='timeline-track'){
        const s=cal.selection;
        return h('div',{...props(n,sc),onClick:e=>{
          if(e.target.closest('button,a,input,[role=button]'))return;
          const box=e.currentTarget.getBoundingClientRect();
          const i=Math.floor((e.clientX-box.left)*cal.ticks.length/box.width);
          if(cal.ticks[i])cal.selectMonth(cal.ticks[i].m,sc.sec.ckey);
        }},kids(n.c,sc),s&&h('span',{'aria-hidden':true,class:'period-band'+(s.stay?' hospital':''),style:{left:s.left+'%',width:s.width+'%'}}),
        todayLine(cal.today),sc.row.prior&&h('button',{type:'button',class:'prior-date',onClick:sc.row.prior.pick},sc.row.prior.label));
      }
      if(n.a?.id==='sidecard'){
        const back=cal.period?.detail, visit=sc.milestone?.visit;
        return h('div',{...props(n,sc),'data-calendar-panel':cal.period||visit?'yes':null},
          h(CalendarKeys,{cal}),back&&h('button',{type:'button',class:'period-back',onClick:()=>cal.showPeriod({...cal.period,detail:false})},
            '← Back to '+(cal.period.title||cal.selection?.label)),
          cal.panel?h('div',{class:'sidescroll'},periodPanel(cal.panel)):kids(n.c,sc));
      }
    }
    if(n.t==='htt-side-list')return recordList(sc);
    if(n.t==='htt-side-facts')return recordFacts(sc.sideFacts,sc.calendar?.header);
    if(n.t==='htt-row-name'){
      const {label,medSourceName}=sc.row;
      if(!medSourceName||!label.includes('/'))return label;
      return label.split('/').flatMap((part,i)=>i?['/',h('wbr'),part]:[part]);
    }
    if(n.t==='htt-axis-label'){
      const {left,label,band}=sc.yl;
      const style={left:left+'%'};
      if(!band)return h('span',{class:'axis-month',style},label);
      return h('span',{class:'axis-band',style:{...style,width:band+'%'}},h(YearLabel,{label}));
    }
    if(n.t==='htt-add-button')return h(AddButton,props(n,sc));
    if(n.t==='htt-add-record')return addRecord(sc);
    if(n.t==='htt-story')return h(window.HTTStory,{...props(n,sc),DatePicker});
    if(n.t==='htt-medication-entry')return h(type,{...props(n,sc),DatePicker});
    return h(type, props(n, sc), kids(n.c, sc));
  }
  function recordList({sideList:{cards,hint,caution},panelNote}){
    return h('div',{class:'record-list'},
      cards.length>0&&hint&&h('small',{},hint),
      !cards.length&&!panelNote&&h('div',{class:'record-card neutral'},'No information available'),
      cards.map(c=>{const card=h('button',{type:'button',class:'record-card '+(c.tone||''),style:c.color?{'--stripe':c.color}:null,
        'data-sidebar-entry':'true',onClick:c.open},
        c.type&&h('b',{class:'record-type'},c.visitKind&&h('span',{'aria-hidden':'true',class:'visit-icon','data-vkind':c.visitKind,'data-added':c.edit?'yes':''}),c.type),
        h('span',{class:'record-heading'},h('strong',{},c.name),c.pill&&h('b',{class:'record-pill'},c.pill)),
        c.sub&&h('span',{},c.sub),c.detail&&h('span',{},c.detail),
        h('span',{class:'record-bottom'},h('span',{},c.value&&h('strong',{},c.value),c.value&&c.meta?' · ':'',c.meta),
          h('b',{},(c.action||'Details')+' ›')));
        return !c.edit?card:h('div',{class:'personal-visit','data-glow':c.glow},card,c.linked&&h('small',{class:'entry-hint'},c.linked),
          h('div',{class:'visit-options'},h('button',{type:'button',onClick:c.edit},'Edit'),h('button',{type:'button',onClick:c.remove},'Remove')));
      }),
      caution&&h('small',{},'Some test details are missing, so some results may not be directly comparable.'));
  }
  function recordFacts(m,header){
    const heading=text=>h('h3',{class:'ms-section'},text);
    const orders=list=>list.map(n=>h('div',{class:'ms-row'},h('strong',{},n)));
    return h('article',{class:'ms-panel record-facts'},
      !header&&h('h2',{},m.title),m.sub&&h('small',{},m.sub),m.pill&&h('b',{class:'record-pill good'},m.pill),
      h('div',{class:'ms-visit'},m.facts.map(([k,v])=>h('div',{class:'record-field'},h('b',{},k),v||h('i',{},'Not listed in this record')))),
      m.explanation&&heading('What it is'),m.explanation,
      m.active&&(m.active.length||m.past.length)>0&&heading('Medications for this condition'),
      m.active&&orders(m.active),m.past?.length>0&&h('details',{},h('summary',{},'Past medications'),orders(m.past)),
      m.story&&h('button',{type:'button',class:'linkbtn',onClick:m.story},'Read my story ›'));
  }
  function addRecord(m){
    if(!m.addIsOpen)return h('button',{type:'button',class:'htt-sidebar-add-med record-add',onClick:m.addOpen},m.addBtn);
    const heading=(num,label,id)=>h(id?'label':'div',{class:'am-heading',for:id},h('span',{'aria-hidden':true},num),
      label.replace(' (optional)',''),label.endsWith('(optional)')&&h('small',{},'(optional)'));
    return h('div',{class:'am-form record-form',onKeyDown:e=>{if(e.key==='Escape')m.addCancel()},'data-reveal':'add',role:'group','aria-label':m.addTitle},
      h('div',{class:'am-title'},m.addTitle),
      m.addHasToggle&&heading(1,m.addToggleLabel),
      m.addHasToggle&&h('div',{class:'record-options',role:'group','aria-label':m.addToggleLabel},
        m.addToggle.map(o=>h('button',{type:'button','aria-pressed':o.pressed,onClick:o.pick},(o.pressed==='true'?'✓ ':'')+o.label))),
      m.addHasToggle&&h('p',{class:'entry-hint'},"Not sure? An allergy is when your body reacts, like hives or swelling. An intolerance is a side effect, like an upset stomach."),
      m.addFields.map((f,i)=>{
        const id=i?'record-field-'+i:'record-name',date=f.type==='date',err=!i&&m.addErr;
        return h('section',{},heading(i+(m.addHasToggle?2:1),f.label,date?null:id),
          h('div',{class:'am-body'},h(date?DatePicker:'input',{id,pastOnly:date||undefined,type:f.type,list:f.list||undefined,value:f.val,placeholder:f.ph,
            'aria-label':f.label,autocomplete:'off',autocapitalize:f.field==='unit'?'off':'sentences','aria-invalid':!!err,'aria-describedby':err?'record-error':undefined,
            ...(date?{onChange:f.on}:{onInput:f.on})}),err&&h('div',{id:'record-error',role:'alert',class:'am-error'},err)));
      }),
      h('div',{class:'entry-disclaimer'},"What you add won't change your medical records."),
      m.addMissing&&h('div',{class:'entry-hint',role:'status'},m.addMissing),
      h('div',{class:'am-actions sidebar-save-actions'},h('button',{type:'button',disabled:!!m.addMissing,onClick:m.addSave},'Save'),h('button',{type:'button',onClick:m.addCancel},'Cancel')));
  }
  window.DCLogic = function DCLogic(props){ this.props = props || {}; this.state = {}; };
  DCLogic.prototype.setState = function(u, cb){ var p = typeof u === 'function' ? u(this.state, this.props) : u; if (p) this.state = Object.assign({}, this.state, p); if (this.__host) this.__host.forceUpdate(cb); };
  DCLogic.prototype.forceUpdate = function(cb){ if (this.__host) this.__host.forceUpdate(cb); };
  window.__dcMount = function(Comp, tree, el){
    // Reuse the timeline confirmation and edit controls in the wide detail pane.
    const reviewTemplates=[];
    function collectReview(nodes){
      for(const child of nodes){
        if(child.t==='sc-if'&&['{{row.cpop.show}}','{{row.epop.show}}'].includes(child.a.value))reviewTemplates.push(child);
        else if(child.c)collectReview(child.c);
      }
    }
    collectReview(tree);
    function Host(){ PComponent.call(this); this.inst = new Comp({}); this.inst.__host = this; }
    Host.prototype = Object.create(PComponent.prototype); Host.prototype.constructor = Host;
    Host.prototype.componentDidMount = function(){ if (this.inst.componentDidMount) this.inst.componentDidMount(); };
    Host.prototype.componentWillUnmount = function(){ if (this.inst.componentWillUnmount) this.inst.componentWillUnmount(); };
    Host.prototype.componentDidUpdate = function(){ if (this.inst.componentDidUpdate) this.inst.componentDidUpdate(); };
    Host.prototype.render = function(){ var vals = this.inst.renderVals() || {}; vals.reviewTemplates=reviewTemplates; return h(preact.Fragment, null, kids(tree, vals)); };
    render(h(Host), el);
  };
})();

