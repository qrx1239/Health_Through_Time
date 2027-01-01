(function (root) {
  'use strict';
  const endpoint = 'https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search';
  const clean = value => String(value ?? '').trim().replace(/\s+/g, ' ');
  const units = ['Tablet(s)', 'Capsule(s)', 'mL', 'Injection(s)', 'Drop(s)', 'Puff(s)', 'Unit(s)', 'Patch(es)', 'Application(s)', 'Packet(s)', 'Scoop(s)', 'Spray(s)', 'Suppository', 'Lozenge(s)', 'Other'];
  const frequencies = ['Once daily', 'Twice daily', 'Three times daily', 'Four times daily', 'Every 4 hours', 'Every 6 hours', 'Every 8 hours', 'Every 12 hours', 'Once weekly', 'Every other day', 'At bedtime', 'Every morning', 'Every evening', 'With meals', 'Other'];
  function parseResults(data) {
    if (!Array.isArray(data) || !Array.isArray(data[1]) || !Array.isArray(data[3])) throw new Error('Invalid medicine search response');
    if (!data[1].length) return [];
    if (!data[2] || typeof data[2] !== 'object') throw new Error('Invalid medicine search response');
    const seen = new Set(), out = [];
    data[3].forEach((display, index) => {
      const name = clean(Array.isArray(display) ? display[0] : display);
      if (!name || seen.has(name)) return;
      seen.add(name);
      const strengths = data[2].STRENGTHS_AND_FORMS?.[index] || [];
      const codes = data[2].RXCUIS?.[index] || [];
      const variants = new Map();
      if (Array.isArray(strengths)) strengths.forEach((value, i) => {
        const label = clean(value);
        if (label && !variants.has(label)) variants.set(label, {label, code: /^\d+$/.test(String(codes[i] || '')) ? String(codes[i]) : ''});
      });
      out.push({name, variants: [...variants.values()]});
    });
    return out;
  }
  async function search(query, {signal, fetchImpl = root.fetch?.bind(root)} = {}) {
    const terms = clean(query);
    if (terms.length < 2) return [];
    if (!fetchImpl) throw new Error('Medicine search is unavailable');
    const url = endpoint + '?' + new URLSearchParams({terms, ef: 'STRENGTHS_AND_FORMS,RXCUIS', count: '15'});
    // This lookup sends only the medicine search text, without SMART credentials,
    // patient identifiers, cookies, or the app URL/referrer.
    const response = await fetchImpl(url, {signal, credentials: 'omit', referrerPolicy: 'no-referrer'});
    if (!response.ok) throw new Error('Medicine search is unavailable');
    return parseResults(await response.json());
  }
  function selectionPatch(medicine) {
    return {name: medicine.name, medicineProduct: medicine, strength: '', strengthMode: '', medicationCoding: null};
  }
  function strengthPatch(product, value) {
    if (value === '__manual__') return {strength: '', strengthMode: 'manual', medicationCoding: null};
    const variant = product?.variants?.find(item => item.label === value);
    return {strength: variant?.label || '', strengthMode: '', medicationCoding: variant?.code ? {
      system: 'http://www.nlm.nih.gov/research/umls/rxnorm', code: variant.code, display: product.name + ' ' + variant.label
    } : null};
  }
  const api = {search, parseResults, selectionPatch, strengthPatch, units, frequencies};
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.HTT_MEDICATION_ENTRY = api;
  const {h, Component} = root.preact;
  const capital = s => s.charAt(0).toUpperCase()+s.slice(1);
  const kinds = ['tablet','capsule','gummy','mL','injection','drop','puff','unit','patch','application','packet','scoop','spray','suppository','lozenge','Other'];
  const frequencyLabels = {'Once daily':'Once a day','Twice daily':'2 times a day','Three times daily':'3 times a day',
    'Four times daily':'4 times a day','Once weekly':'Once a week',unsure:"I'm not sure",Other:'✎ Something else (type it)'};
  const forms = [
    [/\b(MDI|DPI|puffs?)\b/i,'puff'],[/\bdrops?\b/i,'drop'],[/\bsprays?\b/i,'spray'],
    [/\b(tab|tablet)s?\b/i,'tablet'],[/\b(cap|capsule)s?\b/i,'capsule'],[/\bpatch(es)?\b/i,'patch'],
    [/\bsupp(ository)?\b/i,'suppository'],[/\blozenges?\b/i,'lozenge'],[/\bpackets?\b/i,'packet']
  ];
  function kindFor(name,strength){
    if(/\b(pens?|kits?)\b/i.test(name+' '+strength))return '';
    const kind=forms.find(([pattern])=>pattern.test(strength));
    if(kind)return kind[1];
    if(!/\b(inj|injection|topical|ophthalmic|otic|IV|nebulizer|inhalation)\b/i.test(name+' '+strength) &&
       /\b(sol|solution|susp|suspension|syrup|liquid|elixir)\b/i.test(strength))return 'mL';
    return '';
  }
  function stepAmount(raw,delta){
    const n=Number(root.HTT_DOSE_ENTRY.amount(raw));
    if(!Number.isFinite(n)||n<=0)return '¼';
    const scale=n<1 || (n===1 && delta<0)?4:2;
    const next=Math.max(.25,((delta>0?Math.floor(n*scale):Math.ceil(n*scale))+delta)/scale);
    const fraction=['','¼','½','¾'][next%1*4];
    return (Math.floor(next)||'')+fraction;
  }
  const strengthLabel=s=>s.replace(/\bTab\b/gi,'tablet').replace(/\bCap\b/gi,'capsule');
  function patientForm(component){
    const {value:f,id,DatePicker,conditions,condition,onCancel,onSave,error}=component.props;
    const {options,active,loading,message,submitted}=component.state;
    const update=patch=>component.update(patch);
    const product=f.medicineProduct, variants=product?.variants||[], typed=f.typedName, picked=typed||product;
    const manual=typed || !variants.length || f.strengthMode==='manual';
    const automatic=manual?'':kindFor(f.name,f.strength);
    const stopped=f.listStatus==='stopped', liquid=f.unit==='mL';
    const qty=root.HTT_DOSE_ENTRY.amount(f.qty);
    const errors={};
    const required='Please answer this question.';
    if(!picked)errors[1]=required;
    const today=root.HTT_ADDITIONS.today();
    if(f.unknownInstructions && f.qty.trim() && root.HTT_DOSE_ENTRY.validate({amount:qty,unit:'tablet',frequency:'once daily',status:'active'}))errors[3]='Check the amount.';
    if(!f.unknownInstructions&&f.qty.trim()){
      const unit=f.unit==='Other'?f.customUnit.trim():f.unit;
      if(!qty||!unit)errors[3]=required;
      else if(root.HTT_DOSE_ENTRY.validate({amount:qty,unit,frequency:'once daily',status:'active'}))
        errors[3]='Check the amount and what it comes as.';
      if(f.frequency==='Other'?!f.customFrequency.trim():!f.frequency&&!f.prn)errors[4]=required;
    }
    if(!f.listStatus)errors[5]=required;
    if(!f.start || stopped&&!f.listStop)errors[6]=required;
    else if(f.start>today||stopped&&f.listStop>today)errors[6]="Dates in the future can't be picked.";
    else if(stopped && f.listStop.slice(0,f.start.length)<f.start.slice(0,f.listStop.length))errors[6]='Check that you stopped on or after the start date.';
    const problem=Object.keys(errors)[0];
    const missing={1:'choose a medication or add the name you typed',3:'check the amount and unit or leave the amount blank',4:'choose how often or select “I’m not sure”',5:'tell us if you take it now',6:errors[6]===required?'choose the dates':errors[6]};
    const save=()=>{
      const first=Object.keys(errors)[0];
      if(!first)return onSave();
      component.setState({submitted:true},()=>{
        const section=root.document.getElementById(id+'-q'+first);
        section?.focus({preventScroll:true});
        section?.scrollIntoView({block:'center',inline:'nearest'});
      });
    };
    const button=(text,fn,props={})=>h('button',{type:'button',onClick:fn,...props},text);
    const input=(key,label,props={})=>h('input',{id:id+'-'+key,type:'text',autocapitalize:'sentences','aria-label':label,value:f[key]||'',
      onInput:e=>update({[key]:key==='customUnit'?capital(e.target.value):e.target.value,...(key==='strength'?{medicationCoding:null}:{})}),...props});
    const option=(value,text)=>h('option',{key:value,value},text);
    const select=(key,label,items,props={})=>h('select',{id:id+'-'+key,'aria-label':label,value:f[key]||'',
      onChange:e=>update({[key]:e.target.value}),...props},items);
    const check=(key,text,fn=value=>update({[key]:value}))=>h('label',{class:'am-check'},
      h('input',{type:'checkbox',checked:!!f[key],onChange:e=>fn(e.target.checked)}),text);
    const question=(num,text,...body)=>h('section',{key:num,id:id+'-q'+num,tabIndex:-1,'aria-label':text},
      h('div',{class:'am-heading'},h('span',{},num),text),h('div',{class:'am-body'},...body,
        submitted&&errors[num]&&h('div',{class:'am-error',role:'alert'},errors[num])));
    const hint=text=>h('small',{},text);
    const reset={strength:'',strengthMode:'',medicationCoding:null,unknownStrength:false,unit:'',qty:'1',customUnit:''};
    const chooseTyped=()=>{
      component.cancelSearch();
      update({...reset,name:capital(f.name.trim()),typedName:true,medicineProduct:null});
      component.setState({options:[],loading:false,active:-1,open:false,message:''});
    };
    const change=()=>{
      update({...reset,typedName:false,medicineProduct:null,amountEntered:false,frequency:'',customFrequency:'',
        unknownInstructions:false,prn:false,listStatus:'',start:'',listStop:'',approx:true,note:''});
      component.lookup(f.name);
      component.setState({active:-1},()=>root.document.getElementById(id+'-name')?.focus());
    };
    const visible=!!f.name.trim()&&!picked&&!component.state.dismissed;
    const choices=options.concat([{name:'＋ Add “'+f.name.trim()+'” as I typed it',typed:true}]);
    const choose=item=>item.typed?chooseTyped():component.choose(item);
    const keys=e=>{
      if(e.key==='Escape'&&visible){e.stopPropagation();component.setState({dismissed:true,active:-1});return;}
      if(!f.name.trim())return;
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();
        const i=e.key==='ArrowDown'?(active+1)%choices.length:active<=0?choices.length-1:active-1;
        component.setState({active:i,dismissed:false},()=>root.document.getElementById(id+'-option-'+i)?.scrollIntoView({block:'nearest'}));
      }
      if(e.key==='Enter' && visible && active>=0 && choices[active]){e.preventDefault();choose(choices[active]);}
    };
    const name=picked?h('div',{class:'am-picked'},h('strong',{},f.name),button('Change',change,{class:'am-link'})):
      h('div',{},input('name','Medication name',{role:'combobox',autoComplete:'off',autocapitalize:'sentences',spellCheck:false,
        placeholder:'Start typing a medication name','aria-autocomplete':'list','aria-expanded':visible,'aria-controls':id+'-results',
        'aria-activedescendant':active>=0?id+'-option-'+active:undefined,onKeyDown:keys,
        onFocus:()=>component.setState({dismissed:false}),
        onInput:e=>{component.setState({dismissed:false});component.inputName(e);}}),
      visible&&h('div',{id:id+'-results',role:'listbox',class:'am-results','aria-label':'Matching medications'},
        choices.map((item,i)=>h('div',{role:'option',id:id+'-option-'+i,'aria-selected':i===active,class:item.typed?'am-typed':'',
          onMouseDown:e=>e.preventDefault(),onClick:()=>choose(item)},item.name))),
      h('small',{role:'status'},loading?'Looking for medications…':!visible?'':options.length?'Can’t find it? Keep typing, or enter it yourself.':
        message.startsWith('Suggestions')?'Suggestions are unavailable. You can still add it.':f.name.trim().length>=2?"Not on the medication list. That's OK, you can still add it.":'Type at least 2 letters to search.'));
    const strength=value=>update({...strengthPatch(product,value),unit:kindFor(f.name,value),qty:f.unknownInstructions?'':'1',amountEntered:false,customUnit:''});
    const strengths=variants.map(v=>[v.label,strengthLabel(v.label)]).concat([['__manual__','Other']]);
    const selected=f.strengthMode==='manual'?'__manual__':f.strength;
    const pickStrength=!variants.length?null:variants.length>6?
      select('strength-choice','Which strength?',[option('','Choose a strength'),...strengths.map(([v,t])=>option(v,t))],
        {value:selected,onChange:e=>strength(e.target.value)}):
      h('div',{class:'am-strengths'},strengths.map(([v,t])=>button((v===selected?'✓ ':'')+t,()=>strength(v),{'aria-pressed':v===selected})));
    const plural=Number(qty)>1?({patch:'patches',suppository:'suppositories'}[automatic]||automatic+'s'):automatic;
    const amount=input('qty','How many each time?',{onInput:e=>update({qty:e.target.value,amountEntered:true}),onFocus:e=>e.target.select(),inputMode:liquid?'decimal':'text'});
    const date=(key,label)=>h(DatePicker,{key,value:f[key],pastOnly:true,monthOnly:true,placeholder:'Pick a date','aria-label':label,onInput:e=>update({[key]:e.target.value})});
    const optional=(label,control)=>h('details',{},h('summary',{},label,h('span',{},' (optional)')),h('div',{class:'am-body'},control));
    return h('div',{class:'am-form',onKeyDown:e=>{if(e.key==='Escape')onCancel()}},

      h('div',{class:'am-title'},f.editId?'Edit medication':'Add a medication'),
      question(1,'Medication name',name,typed&&!f.editId&&h('div',{class:'am-tip'},"Added as you typed it. It isn't on the medication list, so fill in the rest from the bottle.")),
      question(2,typed?'What strength is on the label?':'Which strength?',!picked?hint('Pick a medication first.'):pickStrength,
        picked&&manual&&input('strength','Strength',{placeholder:'e.g. 500 mg',disabled:f.unknownStrength}),
        typed&&check('unknownStrength',"I don't know",v=>update({unknownStrength:v,strength:'',medicationCoding:null}))),
      picked&&question(3,'How many each time?',
        hint('Not sure of the dose? You can leave it blank.'),
        h('div',{class:'am-count'},liquid?amount:h('div',{class:'am-step'},
          button('−',()=>update({qty:stepAmount(f.qty,-1),amountEntered:true}),{'aria-label':'Decrease amount'}),amount,
          button('+',()=>update({qty:stepAmount(f.qty,1),amountEntered:true}),{'aria-label':'Increase amount'})),
          automatic?h('strong',{},liquid?'mL':plural):select('unit','What it comes as',[option('','Choose'),...kinds.map(v=>option(v,v==='Other'?'other':v))])),
        f.unit==='Other'&&input('customUnit','What it comes as',{placeholder:'Tell us what it comes as'}),
        hint(automatic?'“'+automatic+'” comes from the strength you picked.':'Pick what it comes as: tablet, capsule, gummy, mL, and more.')),
      picked&&question(4,'How often?',
        select('frequency','How often?',[option('','Choose how often'),...frequencies.slice(0,-1).concat('unsure','Other').map(v=>option(v,frequencyLabels[v]||v))],
          {value:f.unknownInstructions?'unsure':f.frequency,onChange:e=>{
            const value=e.target.value,unknown=value==='unsure';
            update({frequency:unknown?'':value,unknownInstructions:unknown,...(!f.amountEntered?{qty:unknown?'':'1'}:{})});
          }}),
        f.frequency==='Other'&&h('label',{},'Tell us how often',input('customFrequency','Tell us how often',{autocapitalize:'sentences',onInput:e=>update({customFrequency:capital(e.target.value)})})),
        check('prn','Only as needed')),
      picked&&question(5,'Are you taking it now?',h('div',{class:'am-status'},
        [['active','✓ Yes'],['stopped','✕ I stopped'],['unknown','? Not sure']].map(([v,t])=>button(t,()=>update({listStatus:v}),{'aria-pressed':f.listStatus===v})))),
      picked&&question(6,stopped?'When did you take it?':'When did you start?',stopped&&h('strong',{},'Started'),date('start','Started'),
        stopped&&h('strong',{},'Stopped'),stopped&&date('listStop','Stopped'),
        check('approx',stopped?"I'm not sure of the exact dates":"I'm not sure of the exact date")),
      picked&&optional('What is it for?',select('listCondition','Related health condition',conditions.map(o=>option(o.v,o.label)),{
        value:f.conditionChanged?f.listCondition:condition,onChange:e=>update({listCondition:e.target.value,conditionChanged:true})})),
      picked&&optional('Add a note',h('textarea',{'aria-label':'Add a note',autocapitalize:'sentences',value:f.note,onInput:e=>update({note:capital(e.target.value)})})),
      error&&h('div',{role:'alert',class:'am-error'},error),
      h('div',{class:'entry-disclaimer'},"What you add won't change your medical records."),
      problem&&h('div',{class:'entry-hint',role:'status'},'To save: '+missing[problem]+(missing[problem].endsWith('.')?'':'.')),
      h('div',{class:'am-actions'},button('Save',save,{disabled:!!problem}),button('Cancel',onCancel)));
  }
  class MedicationEntry extends Component {
    constructor(props) {
      super(props);
      this.state = {options: [], open: false, active: -1, message: '', loading: false};
      this.generation = 0;
      this.focused = false;
      this.cache = new Map();
    }
    cancelSearch() {
      this.generation++;
      clearTimeout(this.debounce);
      clearTimeout(this.timeout);
      this.controller?.abort();
    }
    componentWillUnmount() { this.cancelSearch(); }
    update(patch) { this.props.onUpdate(patch); }
    inputName(event) {
      const name = event.target.value;
      this.update({name, medicineProduct: null, strength: '', strengthMode: '', medicationCoding: null});
      this.lookup(name);
    }
    lookup(name) {
      this.cancelSearch();
      const query = clean(name), generation = this.generation;
      if (query.length < 2) { this.setState({options: [], open: false, active: -1, loading: false, message: 'Type at least 2 letters, or enter the name yourself.'}); return; }
      this.setState({options: [], open: false, active: -1, loading: true, message: 'Looking for medications…'});
      this.debounce = setTimeout(async () => {
        this.controller = new AbortController();
        this.timeout = setTimeout(() => this.controller.abort(), 8000);
        try {
          const options = this.cache.has(query.toLowerCase()) ? this.cache.get(query.toLowerCase()) : await search(query, {signal: this.controller.signal});
          if (generation !== this.generation) return;
          if (this.cache.size >= 40) this.cache.delete(this.cache.keys().next().value);
          this.cache.set(query.toLowerCase(), options);
          this.setState({options, open: this.focused && options.length > 0, active: -1, loading: false,
            message: options.length ? options.length + ' matches. Choose one or keep your own entry.' : 'No matches found. You can enter the medicine and strength yourself.'});
        } catch (_) {
          if (generation === this.generation) this.setState({options: [], open: false, active: -1, loading: false, message: 'Suggestions are unavailable. You can still enter the medicine and strength yourself.'});
        } finally {
          if (generation === this.generation) clearTimeout(this.timeout);
        }
      }, 250);
    }
    choose(medicine) {
      this.cancelSearch();
      this.update({...selectionPatch(medicine),...(this.props.patient?{qty:'1',unit:'',typedName:false,unknownStrength:false}:{})});
      this.setState({options: [], open: false, active: -1, loading: false,
        message: medicine.variants.length ? 'Medicine selected. Choose its strength below.' : 'Medicine selected. Enter its strength below.'});
    }
    keyDown(event) {
      const {options, open, active} = this.state;
      if (event.key === 'Escape') { this.setState({open: false, active: -1}); return; }
      if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length) {
        event.preventDefault();
        const next = event.key === 'ArrowDown' ? (open ? (active + 1) % options.length : 0) : (active <= 0 ? options.length - 1 : active - 1);
        this.setState({open: true, active: next}, () => root.document.getElementById(this.props.id + '-option-' + next)?.scrollIntoView({block: 'nearest'}));
      }
      if (event.key === 'Enter' && open && active >= 0) { event.preventDefault(); this.choose(options[active]); }
    }
    render() {
      if(this.props.patient)return patientForm(this);
      const f = this.props.value, id = this.props.id, {options, open, active, message, loading} = this.state;
      const required = this.props.required || {}, product = f.medicineProduct, variants = product?.variants || [];
      const manualStrength = f.strengthMode === 'manual' || !variants.length;
      const update = field => event => this.update({[field]: event.target.value});
      const label = (field, title, control, full = false) => h('div', {class: 'fld' + (full ? ' medication-field-full' : '')}, h('label', {htmlFor: id + '-' + field}, title), control);
      const input = (field, extra = {}) => h('input', {id: id + '-' + field, type: 'text', value: f[field] || '', onInput: update(field), 'data-needs-info': !!required[field], ...extra});
      const select = (field, placeholder, values) => h('select', {id: id + '-' + field, value: f[field] || '', onChange: update(field), 'data-needs-info': !!required[field]},
        h('option', {value: ''}, placeholder), values.map(value => h('option', {key: value, value}, value)));
      return h('div', {class: 'medication-entry'},
        h('div', {class: 'medication-name-control', onBlur: event => {
          if (!event.currentTarget.contains(event.relatedTarget)) { this.focused = false; this.setState({open: false, active: -1}); }
        }}, label('name', 'Medicine name', h('input', {
          id: id + '-name', class: 'medication-name-input', type: 'text', value: f.name || '', placeholder: 'Start typing a medicine name',
          autoComplete: 'off', spellCheck: false, role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': open,
          'aria-controls': id + '-results', 'aria-describedby': id + '-search-status', 'aria-busy': loading,
          'aria-activedescendant': open && active >= 0 ? id + '-option-' + active : undefined,
          'data-needs-info': !!required.name, onInput: event => this.inputName(event), onKeyDown: event => this.keyDown(event),
          onFocus: () => { this.focused = true; if (options.length) this.setState({open: true}); }
        })),
        h('div', {id: id + '-results', role: 'listbox', 'aria-label': 'Matching medications', class: 'medication-suggestions', hidden: !open}, options.map((medicine, i) =>
          h('div', {id: id + '-option-' + i, key: medicine.name, role: 'option', 'aria-selected': active === i,
            class: 'medication-suggestion' + (active === i ? ' is-active' : ''),
            onMouseDown: event => event.preventDefault(), onClick: () => this.choose(medicine)}, medicine.name)))),
        h('p', {id: id + '-search-status', class: 'medication-search-status', role: 'status', 'aria-live': 'polite'}, message || 'Choose a match, or type a medicine that is not listed.'),
        h('div', {class: 'medication-entry-fields'},
          variants.length > 0 && label('strength-choice', 'Strength and form', h('select', {
            id: id + '-strength-choice', class: 'medication-strength-select', value: manualStrength ? '__manual__' : f.strength || '',
            'data-needs-info': !!required.strength, onChange: event => this.update(strengthPatch(product, event.target.value))
          }, h('option', {value: ''}, 'Select strength and form'), variants.map(variant => h('option', {key: variant.label, value: variant.label}, variant.label)), h('option', {value: '__manual__'}, 'Other / enter manually')), true),
          manualStrength && label('strength', variants.length ? 'Enter strength and form' : 'Strength and form', input('strength', {placeholder: 'e.g. 200 mg tablet', onInput: event => this.update({strength: event.target.value, medicationCoding: null})}), true),
          label('qty', 'How much per dose?', input('qty', {placeholder: 'e.g. 1 or 1/2', list: id + '-quantities'})),
          h('datalist', {id: id + '-quantities'}, ['1/4', '1/2', '1', '1.5', '2'].map(value => h('option', {value}))),
          label('unit', 'Unit', select('unit', 'Choose a unit', units)),
          f.unit === 'Other' && label('customUnit', 'Other unit', input('customUnit', {placeholder: 'Enter unit'}), true),
          label('frequency', 'How often?', select('frequency', 'Choose how often', frequencies), true),
          f.frequency === 'Other' && label('customFrequency', 'Other schedule', input('customFrequency', {placeholder: 'Enter your schedule'}), true)),
        h('div', {class: 'htt-med-entry-checks'},
          h('label', {class: 'htt-contribution-checkbox'}, h('input', {type: 'checkbox', checked: !!f.prn, onChange: event => this.update({prn: event.target.checked})}), 'As needed'),
          h('label', {class: 'htt-contribution-checkbox'}, h('input', {type: 'checkbox', checked: !!f.unknownInstructions, onChange: event => this.update({unknownInstructions: event.target.checked})}), 'I’m not sure of all the instructions')));
    }
  }
  root.HTT_MedicationEntry = MedicationEntry;
})(typeof window !== 'undefined' ? window : globalThis);
