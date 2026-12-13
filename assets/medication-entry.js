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
      this.update(selectionPatch(medicine));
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
