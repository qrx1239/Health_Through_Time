// Display only. Keep the calendar day supplied by the source, independent of time zone.
function patientDate(start,end){
  const parse=value=>{
    const m=/^(\d{4})-(0[1-9]|1[0-2])(?:-(\d\d))?(?:T.*)?$/.exec(value||'');
    if(!m)return null;
    const month='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[+m[2]-1];
    const day=Number(m[3]);
    return {month,day,year:m[1],label:month+(day?' '+day+', ':' ')+m[1]};
  };
  const a=parse(start),b=parse(end);
  if(!a)return b?'Ended '+b.label:start||'';
  if(!b||a.label===b.label)return a.label;
  if(a.year!==b.year||!a.day||!b.day)return a.label+' – '+b.label;
  if(a.month===b.month)return a.month+' '+a.day+'–'+b.day+', '+a.year;
  return a.month+' '+a.day+' – '+b.label;
}
window.HTT_patientDate=patientDate;

function patientProduct(text){
  return String(text??'').replace(/\bMG\b/g,'mg').replace(/(\d)MG\b/g,'$1mg')
    .replace(/\bOral (Tablets?|Capsules?)\b/gi,(_,form)=>form.toLowerCase()).replace(/(\d) +%/g,'$1%');
}
const medicationSources={
  MedicationRequest:'Prescription',MedicationDispense:'Pharmacy fill record',
  MedicationAdministration:'Given at a clinic or hospital',MedicationStatement:'Medication list'
};
function patientMedicationLines(lines,type){
  const rows=lines.slice();
  if(medicationSources[type]&&!rows.some(([k])=>k==='Source'))rows.unshift(['Source',type]);
  return rows.map(([key,value,...rest])=>{
    const text=patientProduct(value).replace(/\b(MedicationRequest|MedicationDispense|MedicationAdministration|MedicationStatement)(?:\/[\w.-]+)?\b/g,(_,resource)=>medicationSources[resource])
      .replace(/Indication not supplied/g,'Not listed in your record')
      .replace(/^([a-z]+) \(\1\)$/i,'$1');
    return [key,text,...rest];
  });
}



// Patient-facing versions of the teaching cases. Require an exact match so
// unfamiliar notes (including references to other people) stay verbatim.
const teachingStoryNotes = new Map([
  ["Eleanor had been thirsty and tired. Repeat testing confirmed type 2 diabetes. Her A1c was 8.6%. She started metformin and chose a short walk after dinner as her first goal.",
   "You had been thirsty and tired. Repeat testing confirmed type 2 diabetes. Your A1c was 8.6%. You started metformin and chose a short walk after dinner as your first goal."],
  ["Heart failure symptoms improved; NYHA class II at follow-up. Ejection fraction 38%; NT-proBNP 650 pg/mL after heart-failure medication adjustments in 2023.",
   "Your heart failure symptoms improved; NYHA class II at follow-up. Ejection fraction 38%; NT-proBNP 650 pg/mL after heart-failure medication adjustments in 2023."],
  ["Potassium fell to 4.8 mmol/L. Her clinician restarted spironolactone and planned another blood test. Eleanor confirmed she was now following the discharge directions for furosemide.",
   "Your potassium fell to 4.8 mmol/L. Your clinician restarted spironolactone and planned another blood test. You confirmed you were now following the discharge directions for furosemide."],
  ["Heart failure clinically improved after the hospitalization and medication titration. NYHA class II; ejection fraction 42% and NT-proBNP 540 pg/mL. Continue monitoring; chronic heart failure remains present.",
   "Your heart failure improved after the hospitalization and medication titration. NYHA class II; ejection fraction 42% and NT-proBNP 540 pg/mL. Your care team planned to continue monitoring your chronic heart failure."],
  ["Blood pressure improved to 132/76 mmHg after the 2023 medication changes, compared with 152/88 in May 2022.",
   "Your blood pressure improved to 132/76 mmHg after the 2023 medication changes, compared with 152/88 in May 2022."],
  ["Blood pressure elevated again at 146/84 mmHg at post-hospital follow-up; reassess after recovery and heart-failure treatment adjustments.",
   "Your blood pressure was elevated again at 146/84 mmHg at post-hospital follow-up; your care team planned to reassess it after recovery and heart-failure treatment adjustments."],
  ["Blood pressure improved to 120/70 mmHg. Hypertension remains an active diagnosis; continue monitoring.",
   "Your blood pressure improved to 120/70 mmHg. Hypertension remains an active diagnosis; your care team planned to continue monitoring it."],
  ["Coronary disease remains without angina at follow-up; LDL 73 mg/dL, improved from 120 in May 2022 while atorvastatin was prescribed.",
   "Your records show coronary disease without angina at follow-up; LDL 73 mg/dL, improved from 120 in May 2022 while atorvastatin was prescribed."],
  ["Coronary risk-factor review after heart-failure hospitalization: LDL 78 mg/dL; ECG report notes no acute ischemic changes. Ezetimibe added to atorvastatin for further LDL lowering.",
   "Your coronary risk factors were reviewed after heart-failure hospitalization: LDL 78 mg/dL; ECG report notes no acute ischemic changes. Ezetimibe added to atorvastatin for further LDL lowering."],
  ["Coronary disease follow-up documents no angina; LDL 60 mg/dL. Ongoing secondary-prevention treatment remains documented.",
   "Your coronary disease follow-up showed no angina; LDL 60 mg/dL. Ongoing secondary-prevention treatment remains documented."],
  ["LDL improved from 120 mg/dL in May 2022 to 73 mg/dL with atorvastatin prescribed; continued risk-factor monitoring.",
   "Your LDL improved from 120 mg/dL in May 2022 to 73 mg/dL with atorvastatin prescribed; continued risk-factor monitoring."],
  ["LDL increased to 78 mg/dL; clinician added ezetimibe 10 mg daily to ongoing atorvastatin for additional lipid lowering in the setting of coronary disease.",
   "Your LDL increased to 78 mg/dL. Your clinician added ezetimibe 10 mg daily to ongoing atorvastatin for additional lipid lowering in the setting of coronary disease."],
  ["LDL improved to 60 mg/dL, compared with 78 in May 2024; ongoing atorvastatin and ezetimibe prescriptions are documented.",
   "Your LDL improved to 60 mg/dL, compared with 78 in May 2024; ongoing atorvastatin and ezetimibe prescriptions are documented."],
  ["Her A1c fell to 7.2%. She felt less thirsty. Metformin was her only diabetes medicine.",
   "Your A1c fell to 7.2%. You felt less thirsty. Metformin was your only diabetes medicine."],
  ["Her A1c rose to 8.4%. She wanted an affordable pill, so her team added glipizide to metformin.",
   "Your A1c rose to 8.4%. You wanted an affordable pill, so your care team added glipizide to metformin."],
  ["Eleanor felt shaky when lunch was late. One home reading was 61 mg/dL. Her team stopped glipizide and prescribed sitagliptin instead.",
   "You felt shaky when lunch was late. One home reading was 61 mg/dL. Your care team stopped glipizide and prescribed sitagliptin instead."],
  ["Her A1c rose to 8.1%. Her team added empagliflozin for diabetes and heart failure.",
   "Your A1c rose to 8.1%. Your care team added empagliflozin for diabetes and heart failure."],
  ["Her A1c was 7.5%. She reported no more shaky spells.",
   "Your A1c was 7.5%. You reported no more shaky spells."],
  ["Eleanor went to the hospital for trouble breathing and fluid buildup from heart failure. Her team also checked her blood sugar. Her A1c was 8.3%.",
   "You went to the hospital for trouble breathing and fluid buildup from heart failure. Your care team also checked your blood sugar. Your A1c was 8.3%."],
  ["At her follow-up, Eleanor brought her medicine bottles and glucose log. Her team reviewed which medicines to take at home after discharge.",
   "At your follow-up, you brought your medicine bottles and glucose log. Your care team reviewed which medicines to take at home after discharge."],
  ["Her A1c was 8.8%. Her team replaced sitagliptin with weekly semaglutide. Eleanor practiced using the pen in the office.",
   "Your A1c was 8.8%. Your care team replaced sitagliptin with weekly semaglutide. You practiced using the pen in the office."],
  ["Her A1c fell to 7.6%, but nausea made meals difficult. Eleanor and her clinician decided to stop semaglutide.",
   "Your A1c fell to 7.6%, but nausea made meals difficult. You and your clinician decided to stop semaglutide."],
  ["Her A1c rose to 9.4%, and her morning sugars were often above 200 mg/dL. She started long-acting insulin glargine. A nurse helped her practice a bedtime injection and review what to do for a low reading.",
   "Your A1c rose to 9.4%, and your morning sugars were often above 200 mg/dL. You started long-acting insulin glargine. A nurse helped you practice a bedtime injection and review what to do for a low reading."],
  ["Eleanor brought her morning readings and showed the nurse how she used her pen. Her A1c was down to 8.2%.",
   "You brought your morning readings and showed the nurse how you used your pen. Your A1c was down to 8.2%."],
  ["Her A1c was 7.4%. She reported taking metformin, empagliflozin and bedtime insulin. She wanted to keep her routine simple and avoid low blood sugar.",
   "Your A1c was 7.4%. You reported taking metformin, empagliflozin and bedtime insulin. You wanted to keep your routine simple and avoid low blood sugar."],
  ["Eleanor needed to stop halfway up the stairs to catch her breath. Her clinician diagnosed heart failure and started lisinopril to ease the workload on her heart.",
   "You needed to stop halfway up the stairs to catch your breath. Your clinician diagnosed heart failure and started you on lisinopril to ease the workload on your heart."],
  ["Her ankles were swollen. Her team prescribed furosemide to help her body get rid of extra fluid and carvedilol to protect her heart over time.",
   "Your ankles were swollen. Your care team prescribed furosemide to help your body get rid of extra fluid and carvedilol to protect your heart over time."],
  ["Stairs still left her breathless. Her cardiologist stopped lisinopril and waited more than 36 hours before starting sacubitril/valsartan in its place.",
   "Stairs still left you breathless. Your cardiologist stopped lisinopril and waited more than 36 hours before starting sacubitril/valsartan in its place."],
  ["Her team added spironolactone for heart failure and planned blood tests to watch her potassium.",
   "Your care team added spironolactone for heart failure and planned blood tests to watch your potassium."],
  ["Her team added empagliflozin for both heart failure and diabetes. The same prescription appears under both conditions.",
   "Your care team added empagliflozin for both heart failure and diabetes. The same prescription appears under both conditions."],
  ["Eleanor gained eight pounds, her ankles swelled, and she had to sleep sitting up. She went to the hospital. The team gave furosemide through an IV to help remove extra fluid.",
   "You gained eight pounds, your ankles swelled, and you had to sleep sitting up. You went to the hospital. Your care team gave you furosemide through an IV to help remove extra fluid."],
  ["She could breathe more easily. She went home with new furosemide directions: 40 mg twice a day. This replaced the once-a-day plan on her old bottle.",
   "You could breathe more easily. You went home with new furosemide directions: 40 mg twice a day. This replaced the once-a-day plan on your old bottle."],
  ["Her breathing was easier, but her potassium had risen to 5.7 mmol/L. Her clinician asked her to pause spironolactone and arranged another blood test.",
   "Your breathing was easier, but your potassium had risen to 5.7 mmol/L. Your clinician asked you to pause spironolactone and arranged another blood test."],
  ["The pharmacist asked Eleanor to read the labels on her bottles. She was still taking furosemide once a day. Together they checked the discharge list, updated her pill schedule to twice a day, and confirmed that spironolactone was still on hold.",
   "The pharmacist asked you to read the labels on your bottles. You were still taking furosemide once a day. Together, you and the pharmacist checked the discharge list, updated your pill schedule to twice a day, and confirmed that spironolactone was still on hold."],
  ["Potassium fell to 5.2 mmol/L. Her clinician kept spironolactone on hold until the next blood test.",
   "Your potassium fell to 5.2 mmol/L. Your clinician kept spironolactone on hold until the next blood test."],
  ["A week after restarting spironolactone, potassium was 4.7 mmol/L. Her clinician continued the current plan.",
   "A week after you restarted spironolactone, your potassium was 4.7 mmol/L. Your clinician continued the current plan."],
  ["Her swelling had settled and she reported no dizziness. Her cardiologist increased carvedilol to its new strength.",
   "Your swelling had settled and you reported no dizziness. Your cardiologist increased carvedilol to its new strength."],
  ["Stage IIIB colon cancer (pT3 N1b M0) after right hemicolectomy. KRAS G12D mutation, microsatellite stable. Plan adjuvant chemotherapy with capecitabine and oxaliplatin (CAPOX).",
   "Your records show stage IIIB colon cancer (pT3 N1b M0) after right hemicolectomy. KRAS G12D mutation, microsatellite stable. Your care team planned adjuvant chemotherapy with capecitabine and oxaliplatin (CAPOX)."],
  ["Grade 2 sensory neuropathy from oxaliplatin. Oxaliplatin stopped; capecitabine continued at a lower dose.",
   "You had grade 2 sensory neuropathy from oxaliplatin. Oxaliplatin stopped; capecitabine continued at a lower dose."],
  ["Grade 2 hand-foot syndrome and grade 2 neuropathy after cycle 4. Capecitabine reduced by 25% to 1,500 mg twice daily. Oxaliplatin stopped. Urea cream for hands and feet.",
   "You had grade 2 hand-foot syndrome and grade 2 neuropathy after cycle 4. Capecitabine reduced by 25% to 1,500 mg twice daily. Oxaliplatin stopped. Urea cream for hands and feet."],
  ["Completed adjuvant chemotherapy. CT shows no evidence of disease and CEA is normal. Begin surveillance every 6 months.",
   "You completed adjuvant chemotherapy. CT shows no evidence of disease and CEA is normal. Your care team planned surveillance every 6 months."],
  ["Colon cancer has spread to the liver. Not a candidate for surgery because of the number and location of lesions.",
   "Your colon cancer has spread to the liver. Your records say you were not a candidate for surgery because of the number and location of lesions."],
  ["Recurrence with liver metastases (stage IVA). KRAS-mutant, so EGFR antibody treatments are not expected to work. Plan FOLFIRI plus bevacizumab every 14 days.",
   "Your cancer returned with liver metastases (stage IVA). KRAS-mutant, so EGFR antibody treatments are not expected to work. Your care team planned FOLFIRI plus bevacizumab every 14 days."],
  ["Hospitalized for febrile neutropenia and grade 3 diarrhea after cycle 2. Irinotecan reduced from 180 to 150 mg/m² and next cycle delayed one week. Loperamide reviewed.",
   "You were hospitalized for febrile neutropenia and grade 3 diarrhea after cycle 2. Irinotecan reduced from 180 to 150 mg/m² and next cycle delayed one week. Loperamide reviewed."],
  ["New lung metastases on CT.",
   "Your CT scan showed new lung metastases."],
  ["Progression on FOLFIRI plus bevacizumab with new lung metastases (stage IVB). Stop FOLFIRI. Start trifluridine/tipiracil with bevacizumab.",
   "Your cancer progressed on FOLFIRI plus bevacizumab with new lung metastases (stage IVB). Your care team planned to stop FOLFIRI and start trifluridine/tipiracil with bevacizumab."],
  ["Grade 3 neutropenia (ANC 0.8) during cycle 2 of trifluridine/tipiracil. Day 1 of cycle 3 delayed one week and dose reduced from 35 to 30 mg/m² (55 mg per dose).",
   "You had grade 3 neutropenia (ANC 0.8) during cycle 2 of trifluridine/tipiracil. Day 1 of cycle 3 delayed one week and dose reduced from 35 to 30 mg/m² (55 mg per dose)."],
  ["Slow growth in the liver after 14 months of trifluridine/tipiracil with bevacizumab. CEA rising. Discussed next options, including fruquintinib, a clinical trial, or focusing on comfort and quality of life. Patient wants time to talk with family.",
   "Your records show slow growth in the liver after 14 months of trifluridine/tipiracil with bevacizumab. CEA rising. You discussed next options, including fruquintinib, a clinical trial, or focusing on comfort and quality of life. You want time to talk with family."],
  ["New rheumatoid arthritis diagnosis with swollen, painful joints. CRP 28 mg/L. Started methotrexate with daily folic acid.",
   "You had swollen, painful joints when you were diagnosed with rheumatoid arthritis. CRP 28 mg/L. You started methotrexate with daily folic acid."],
  ["Methotrexate stopped because of nausea and an ALT of 82 U/L. Joint symptoms only partly improved. Plan to start adalimumab.",
   "Your care team stopped methotrexate because of nausea and an ALT of 82 U/L. Joint symptoms only partly improved. Your care team planned to start adalimumab."],
  ["Good response to adalimumab. CRP back within range at 5 mg/L.",
   "You responded well to adalimumab. CRP back within range at 5 mg/L."],
  ["Symptoms returned on adalimumab (secondary loss of response). CRP 26 mg/L. Changing to etanercept.",
   "Your symptoms returned on adalimumab (secondary loss of response). CRP 26 mg/L. Your care team planned to switch you to etanercept."],
  ["Partial response to abatacept with recurring flares. CRP 25 mg/L. Starting tocilizumab.",
   "You had a partial response to abatacept with recurring flares. CRP 25 mg/L. Your care team planned to start tocilizumab."],
  ["Sustained improvement on tocilizumab. CRP 4 mg/L. Continue current treatment and routine lab monitoring.",
   "Your improvement continued on tocilizumab. CRP 4 mg/L. Your care team planned to continue your current treatment and routine lab monitoring."],
]);

// Keep dates in the model untouched. Move only the displayed flags and labels.
function layoutMilestones(track) {
  const width=track.clientWidth;
  if(!width)return;
  const gap=24, perRow=Math.max(1,Math.floor(width/gap));
  const flags=[...track.querySelectorAll('[data-event-marker="milestone"]')].map(button=>{
    const label=button.previousElementSibling?.matches('.milestone-dot-label')?button.previousElementSibling:null;
    return {button,label,labelWidth:label?.scrollWidth||0,dateX:parseFloat(button.style.left)*width/100};
  }).sort((a,b)=>a.dateX-b.dateX);
  // Reserve space at the right edge for later flags. Wrap only if the row is full.
  const rows=Math.ceil(flags.length/perRow);
  track.style.minHeight=48+Math.max(0,rows-1)*gap+'px';
  let lastX, labelEnd=0;
  flags.forEach(({button,label,labelWidth,dateX},i)=>{
    const col=i%perRow;
    const remaining=Math.min(perRow-col,flags.length-i);
    const right=width-gap/2-(remaining-1)*gap;
    const x=Math.min(right,Math.max(dateX,col?lastX+gap:gap/2));
    const row=Math.floor(i/perRow);
    button.style.translate=(x-dateX)+'px '+row*gap+'px';
    lastX=x;
    if(!label)return;
    const patient=track.closest('[data-patient-view="true"]');
    const next=flags[i+1]?.dateX??width+17;
    const left=patient?(x+17+labelWidth<=next-17?x+17:x-labelWidth-17):Math.max(0,Math.min(x-labelWidth/2,width-labelWidth));
    const fits=!row && left>=labelEnd && labelWidth<=width && (!patient||left>=(flags[i-1]?.dateX??-17)+17);
    label.style.visibility=fits?'visible':'hidden';
    label.style.left=(fits?left:0)+'px';
    if(fits)labelEnd=left+labelWidth+6;
  });
}

// Measure on activation so zoom, rotation and time range changes need no cached layout.
function withLabPicker(row) {
  if (!row.isLab) return row;
  // Touch browsers synthesize mouse events before click. Redrawing a tooltip
  // during that sequence can swallow the tap in WebKit. Keep keyboard focus cues.
  const hoverHandler = action => event => {
    if (event.type.startsWith('mouse') && window.matchMedia('(hover: none)').matches) return;
    action(event);
  };
  const dots = row.dots.map((dot, index) => ({
    ...dot,
    enter: hoverHandler(dot.enter),
    leave: hoverHandler(dot.leave),
    pick(event) {
      const target = event?.currentTarget;
      const markers = target?.closest('.tlrow')?.querySelectorAll('button.dot[data-lab-flag]');
      if (!target || markers?.length !== row.dots.length || markers[index] !== target) return dot.pick(event);
      const origin = target.getBoundingClientRect();
      if (!origin.width) return dot.pick(event);
      const size = parseFloat(getComputedStyle(target).getPropertyValue('--lab-target')) || 24;
      const nearby = row.dots.filter((_, i) => {
        const rect = markers[i].getBoundingClientRect();
        return Math.abs(rect.left + rect.width/2 - origin.left - origin.width/2) < size &&
               Math.abs(rect.top + rect.height/2 - origin.top - origin.height/2) < size;
      });
      if (nearby.length < 2) return dot.pick(event);
      showLabPicker(row.label, nearby, target);
    }
  }));
  return {...row, dots};
}

function showLabPicker(label, results, target) {
  const dialog = document.createElement('dialog');
  dialog.className = 'lab-picker';
  dialog.setAttribute('aria-labelledby', 'lab-picker-title');
  const title = document.createElement('h2');
  title.id = 'lab-picker-title';
  title.textContent = label;
  const prompt = document.createElement('p');
  prompt.textContent = 'Choose a result to see its details.';
  dialog.append(title, prompt);
  for (const result of results) {
    const button = document.createElement('button');
    button.type = 'button';
    const value = document.createElement('strong');
    value.textContent = result.resultValue;
    button.append(result.resultDate, value);
    button.onclick = () => {
      dialog.close();
      result.pick({currentTarget:target});
    };
    dialog.append(button);
  }
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  cancel.onclick = () => dialog.close();
  dialog.append(cancel);
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

const personalGroups=['uAdds','allergies','onsetEd','dxAns','visitDrafts','conditionPrefs',
  'saved','reports','rev','hidden','extra','manualTests'];
const reviewGroups=['conf','pedit','added','allergyReviews'];

const ipsNotices={
  conds:"You chose not to share your health conditions. Your summary will show that this section was left out on purpose, but it won't show any details. Your care team uses this to understand your health history. You can still continue sharing.",
  allergies:"You chose not to share your allergies. Your summary will show that this section was left out on purpose, but it won't show any details. Your care team uses this to help avoid medicines that could cause a reaction. You can still continue sharing.",
  meds:"You chose not to share your medications. Your summary will show that this section was left out on purpose, but it won't show any details. Your care team uses this to help avoid duplicate medicines and harmful drug interactions. You can still continue sharing."
};
const ipsKind=k=>k==='medUse'?'meds':k;

class Component extends DCLogic {
  constructor(props) {
    super(props);
    const recordSource=this.record=props?.record || window.HTT_RECORD;
    this.D = this.buildData();
    this.storageKey = recordSource ? 'htt-views:' + recordSource.storageId : 'medstory-views-v1';
    const rev = {}, labsBy = {}, open = {}, sel = {}, saved = {}, mk = (v) => { const o = {}; Object.keys(this.D).forEach((k) => { o[k] = v(); }); return o; };
    const visitDrafts = {}, visitErrors = {};
    for (const pid of Object.keys(this.D)) {
      try {
        const draft = JSON.parse(window.sessionStorage.getItem(this.storageKey + ':visit:' + pid) || 'null');
        if (draft && typeof draft === 'object' && !Array.isArray(draft)) visitDrafts[pid] = draft;
      } catch (_) { visitErrors[pid] = 'This browser could not open the saved visit draft.'; }
    }
    let local = {};
    try { local = JSON.parse(window.sessionStorage.getItem(this.storageKey) || '{}') || {}; } catch (e) { local = {}; }
    Object.keys(this.D).forEach((k) => {
      rev[k] = this.D[k].reviews.map((r) => Object.assign({}, r, { history: r.history.slice() }));
      labsBy[k] = Object.assign({}, this.D[k].labsBy); open[k] = {}; this.D[k].conds.forEach((c) => { open[k][c.key] = true; }); sel[k] = [];
      saved[k] = this.D[k].views.map((v) => Object.assign({ builtin: true }, v)).concat(Array.isArray(local[k]) ? local[k] : []);
      const aliases = this.D[k].conditionAliases || {};
      saved[k] = saved[k].map(v => Array.isArray(v.sel) ? Object.assign({}, v, { sel: [...new Set(v.sel.map(ref => ref.startsWith('cond:') && aliases[ref.slice(5)] ? 'cond:' + aliases[ref.slice(5)] : ref))] }) : v);
    });
    const NOW = recordSource ? recordSource.maxMonth : 2026 * 12 + 11;
    const conf = {}; Object.keys(this.D).forEach((k) => { conf[k] = Object.assign({}, this.D[k].conf || {}); });
    let conditionPrefs = {};
    try { const parsed = JSON.parse(window.sessionStorage.getItem(this.storageKey + ':conditions') || '{}'); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) conditionPrefs = parsed; } catch (_) {}
    this.state = { visitDrafts, visitErrors, testPicker: {}, manualTests: {}, conditionMode: 'main', conditionChooser: false, conditionQuery: '', conditionPrefs, dxAns: {}, dxOpen: '', medQ: '', medAll: false, custDates: false, openPt: {}, chipOpen: {}, connSt: {}, connAdd: false, howTo: false, caFlags: {}, caNotes: {}, caUI: { mode: '', key: '', reason: '', comment: '', text: '' }, caErr: '', shareExp: '30 minutes', allergies: {}, uAdds: {}, addForm: { open: false, vals: {}, kind: '' }, addErr: '', sTopic: 'meds', sDet: null, shareSel: { meds: true, conds: true, allergies: false, tests: false, procs: false, vax: false, visits: false }, mTab: 'timeline', rq: {}, rqEdit: null, rTab: 'meds', showPast: false, shareOpen: false, onsetEd: { dol: {}, bc: {}, mm: {}, pc: {} }, onsetOpen: null, onsetVal: '', pedit: { dol: {}, bc: {}, mm: {}, pc: {} }, editPop: null, pe: { amount: '', unit: '', frequency: '', directions: '', status: 'active', start: '', stop: '' }, peErr: '', conf, confPop: null, cf: { ans: '', reason: '', detail: '' }, cfErr: '', shlDone: {}, pid: 'dol', view: 'pat', mode: 'cond', customRange:null, rFrom: NOW - 59, rTo: NOW, focus: null, changed: false, notes: true, open, labsBy, rev,
      picked: null, hover: null, added: mk(() => []), conds: mk(() => []), reports: mk(() => []), hidden: mk(() => ({})), extra: mk(() => ({})),
      imgOn: mk(() => ({})), moreLabs: mk(() => ({})), histOpen: null, histQ: '', flash: null, revPop: null, rdErr: '', bAdded: mk(() => []), cust: null, addPick: '', sel, saved, savedOn: null, saveName: '', bSearch: '', bPanel: true,
      formFor: null, fErr: '', f: this.blank(), revOpen: false, revFilter: 'open', revExp: null, rd: { response: '', outcome: 'Confirmed, no change needed' },
      resp: { choice: '', comment: '' }, respSent: null };
    if (recordSource) {
      // Presentation mode only: the SMART token still belongs to the original authenticated user.
      this.state.view = 'pat';
      this.state.medAll = true;
      this.state.rTo = recordSource.maxMonth;
      this.state.allergies.dol = recordSource.allergies;
      this.D.dol.conds.forEach(c => { this.state.open.dol[c.key] = c.displayPolicy?.main === true || c.unassigned; });
    }
    for (const pid of Object.keys(this.D)) this.restoreReviews(pid);
    if(recordSource && !props?.refresh && !recordSource.patientData.death){
      try{
        const saved=window.HTT_REMEMBER?.restore(recordSource);
        if(saved){
          this.state.remember=true;
          this.state.cleared=saved.cleared;
          if(saved.cleared.size)this.state.showPast=true;
          for(const [group,value] of Object.entries(saved.reviews)){
            this.state[group] ||= {};
            this.state[group].dol=value;
          }
          if(saved.entries)this.restorePersonal('dol',saved.entries);
          this.saveTab('dol',saved.reviews);
        }
      }catch(_){this.state.rememberMessage='Saved answers could not be opened on this device.';}
    }
  }
  personalEntries(pid){
    const s=this.state;
    const entries=Object.fromEntries(personalGroups.map(k=>[k,s[k]?.[pid]]));
    entries.allergies=(entries.allergies||[]).filter(a=>a.src==='pt').map(a=>({
      ...a,review:s.allergyReviews?.[pid]?.[a.id]
    }));
    entries.rev=entries.rev.map(r=>({...r,history:r.history.map(h=>
      h.who===this.record.patientData.label?{...h,who:'Patient'}:h)}));
    return entries;
  }
  restorePersonal(pid,entries){
    const s=this.state;
    for(const key of personalGroups){
      if(key==='allergies'||key==='saved')continue;
      s[key][pid]=entries[key];
    }
    s.saved[pid]=s.saved[pid].filter(v=>v.builtin).concat(entries.saved);
    for(const {review,...item} of entries.allergies){
      s.allergies[pid]=s.allergies[pid].concat(item);
      if(review.when)s.allergyReviews[pid][item.id]=review;
    }
    for(const value of Object.values(entries.onsetEd))value.by=this.record.patientData.label;
    for(const [key,tests] of Object.entries(entries.manualTests)){
      const labs=new Set(s.labsBy[pid][key]||[]);
      for(const test of Object.keys(tests)){
        if(entries.hidden[key]?.includes('lab:'+test))labs.delete(test);
        else labs.add(test);
      }
      s.labsBy[pid][key]=[...labs];
    }
  }
  restoreReviews(pid) {
    try {
      const saved=JSON.parse(window.sessionStorage.getItem(this.storageKey+':meds:'+pid));
      if (!saved || saved.version!==1) return;
      const validMap=value=>value && typeof value==='object' && !Array.isArray(value) &&
        Object.values(value).every(item=>item && typeof item==='object');
      if (![saved.conf,saved.pedit,saved.allergyReviews].every(validMap) ||
          !Array.isArray(saved.added) || !saved.added.every(a=>a?.by==='Patient' && typeof a.name==='string')) return;
      this.state.conf[pid]=saved.conf;
      this.state.pedit[pid]=saved.pedit;
      this.state.added[pid]=saved.added;
      this.state.allergyReviews ||= {};
      this.state.allergyReviews[pid]=saved.allergyReviews;
    } catch (_) { /* Storage can be blocked or invalid. Keep the in-memory defaults. */ }
  }
  setState(update,callback) {
    const before=this.state;
    if(before.period && update && typeof update==='object' && !('period' in update) &&
        ['pid','mode','rFrom','rTo','picked','sDet','sTopic','mTab'].some(key=>key in update)){
      update={...update,period:null};
    }
    super.setState(update,callback);
    // Editing one medicine invalidates the comparison on every affected card.
    const previous=before.conf?.[before.pid], next=this.state.conf?.[before.pid];
    if(previous && next && previous!==next){
      const cleared=new Set(Object.entries(previous).filter(([name,c])=>
        c.groupId && next[name]?.groupId!==c.groupId).map(([,c])=>c.groupId));
      if(cleared.size)for(const page of [this,this.peer]){
        if(!page)continue;
        const {pid,conf}=page.state;
        const entries=Object.entries(conf[pid]).filter(([,c])=>cleared.has(c.groupId));
        if(!entries.length)continue;
        const answers={...conf[pid]};
        for(const [name,{groupId,groupChoice,replacedBy,...answer}] of entries)answers[name]=answer;
        if(page===this)this.state.conf={...conf,[pid]:answers};
        else page.setState({conf:{...conf,[pid]:answers}});
      }
    }
    if (window.HTT_PRIVACY?.ended) return;
    const state=this.state, pid=state.pid;
    const changed=k=>state[k]?.[pid]!==before[k]?.[pid];
    const reviewed=reviewGroups.some(changed);
    if(!reviewed && !(state.remember && personalGroups.some(changed)))return;
    const reviews=this.reviewAnswers(pid);
    if(reviewed)this.saveTab(pid,reviews);
    if(state.remember){
      try{
        if(!window.HTT_REMEMBER.save(this.record,reviews,false,this.personalEntries(pid))){
          this.setState({remember:false,rememberMessage:'Saved answers removed from this device.'});
        }else if(state.rememberMessage)this.setState({rememberMessage:''});
      }catch(_){this.setState({rememberMessage:'Could not save these changes on this device. They are still in this tab.'});}
    }
  }
  reviewAnswers(pid){
    const state=this.state;
    return {conf:state.conf[pid],pedit:state.pedit[pid],
      added:state.added[pid].filter(a=>a.by==='Patient' && !a.link),allergyReviews:state.allergyReviews?.[pid]||{}};
  }
  toggleRemember(checked){
    if(!checked && !window.confirm('Remove saved answers from this device? Your answers will stay in this tab until sign-out.')){
      this.setState({});
      return;
    }
    try{
      if(checked)window.HTT_REMEMBER.save(this.record,this.reviewAnswers(this.state.pid),true,this.personalEntries(this.state.pid));
      else return this.forgetAnswers();
      this.setState({remember:true,rememberMessage:''});
    }catch(_){this.setState({remember:false,rememberMessage:'Could not save answers on this device. They are still in this tab.'});}
  }
  forgetAnswers(){
    try{
      window.HTT_REMEMBER.forget(this.record);
      this.setState({remember:false,rememberMessage:'Saved answers removed from this device.'});
    }catch(_){this.setState({rememberMessage:'Could not remove saved answers. Check your browser settings.'});}
  }
  saveTab(pid,reviews){
    const key=this.storageKey+':meds:'+pid;
    try {
      if (Object.values(reviews).some(group=>Object.keys(group).length))
        window.sessionStorage.setItem(key,JSON.stringify({version:1,...reviews}));
      else window.sessionStorage.removeItem(key);
    } catch (_) { /* The current session remains usable without storage. */ }
  }
  // Called by the template runtime after mounting/updating the actual DOM.
  // Identify the visible medication prompt, not the card that opened it.
  layoutFlags(){
    const tracks=new Set([...document.querySelectorAll('#app [data-event-marker="milestone"]')].map(flag=>flag.parentElement));
    for(const track of this.flagTracks||[])if(!tracks.has(track))this.flagObserver?.unobserve(track);
    for(const track of tracks){
      if(!this.flagTracks?.has(track))this.flagObserver?.observe(track);
      layoutMilestones(track);
    }
    this.flagTracks=tracks;
  }
  closeNotice(){
    document.querySelector('.htt-notice-toggle')?.focus({preventScroll:true});
    this.setState({noticeOpen:false});
  }
  positionQuestions(){
    const panel=document.getElementById('htt-questions');
    if(!panel)return;
    const anchor=document.getElementById('htt-visit-trigger').getBoundingClientRect();
    // A question can also be opened from the sidebar with the header off screen.
    const top=Math.max(12,Math.min(anchor.bottom+10,window.innerHeight-340));
    panel.style.setProperty('--question-top',top+'px');
    panel.style.setProperty('--question-right',Math.max(12,Math.min(window.innerWidth-anchor.right,window.innerWidth-432))+'px');
  }
  closeQuestions(saved=false){
    this.setState({visitDraftOpen:false,confirmClearVisit:false,visitSaved:saved},()=>{
      document.getElementById('htt-visit-trigger')?.focus({preventScroll:true});
    });
  }
  componentWillUnmount(){
    clearTimeout(this.visitTimer);
    document.removeEventListener('click',this.dismissQuestions,true);
    document.removeEventListener('keydown',this.dismissQuestions,true);
    window.removeEventListener('resize',this.alignQuestions);
    window.removeEventListener('scroll',this.alignQuestions);
    document.removeEventListener('click',this.dismissNotice,true);
    document.removeEventListener('keydown',this.dismissNotice,true);
    document.removeEventListener('click',this.dismissRemember,true);
    document.removeEventListener('keydown',this.dismissRemember,true);
    this.sourcesObserver?.disconnect();
    this.flagObserver?.disconnect();
    this.shortLandscape?.removeEventListener?.('change',this.onQrRotation);
    window.removeEventListener('beforeprint',this.beforePrint);
    window.removeEventListener('htt-links-changed',this.onLinks);
    document.getElementById('app')?.removeEventListener('focusin',this.onReviewFocus);
    document.getElementById('app')?.removeEventListener('click',this.onDisclosure,true);
    clearTimeout(this.visitSavedTimer);
    clearTimeout(this.reviewGuideScrollTimer);
  }
  async checkProducts(){
    const record=this.record,host=this.owner||this;
    if(!record || !window.HTT_SOURCES?.resolveProducts)return;
    const checked=await window.HTT_SOURCES.resolveProducts(record);
    if(checked && !window.HTT_PRIVACY?.ended && this.record===record && (!this.owner||host.peer===this))
      host.setState({});
  }
  componentDidMount() {
    this.alignQuestions=()=>this.positionQuestions();
    this.dismissQuestions=e=>{
      const page=this.showOther?this.peer:this;
      if(!page?.state.visitDraftOpen)return;
      if(e.type==='keydown'?e.key!=='Escape':e.target.closest?.('#htt-questions,#htt-visit-trigger'))return;
      page.closeQuestions();
    };
    document.addEventListener('click',this.dismissQuestions,true);
    document.addEventListener('keydown',this.dismissQuestions,true);
    window.addEventListener('resize',this.alignQuestions);
    window.addEventListener('scroll',this.alignQuestions);
    this.dismissNotice=e=>{
      if(!this.state.noticeOpen)return;
      if(e.type==='keydown'){
        if(e.key!=='Escape')return;
      }else if(e.target.closest?.('#htt-notice-details, .htt-notice-toggle'))return;
      this.closeNotice();
    };
    document.addEventListener('click',this.dismissNotice,true);
    document.addEventListener('keydown',this.dismissNotice,true);
    this.dismissRemember=e=>{
      if(!this.state.rememberOpen)return;
      if(e.type==='keydown'){
        if(e.key!=='Escape')return;
        document.querySelector('.remember-trigger')?.focus();
      }else if(e.target.closest?.('.remember-menu'))return;
      this.setState({rememberOpen:false,rememberInfo:false});
    };
    document.addEventListener('click',this.dismissRemember,true);
    document.addEventListener('keydown',this.dismissRemember,true);
    this.fitSidebarActions();
    if(window.ResizeObserver)this.flagObserver=new ResizeObserver(entries=>entries.forEach(e=>layoutMilestones(e.target)));
    this.layoutFlags();
    this.shortLandscape=window.matchMedia?.('screen and (orientation:landscape) and (max-height:500px)');
    this.onQrRotation=()=>{
      if(document.getElementById('htt-health-qr')?.firstChild)
        requestAnimationFrame(()=>this.reveal(document.getElementById('htt-health-qr')));
    };
    this.shortLandscape?.addEventListener?.('change',this.onQrRotation);
    this.beforePrint=()=>{
      const page=this.showOther ? this.peer : this;
      if(!this.printing && page?.state.shareOpen)page.renderVals().preparePrint();
    };
    window.addEventListener('beforeprint',this.beforePrint);
    this.checkProducts();
    // Only expand a disclosure in response to its own trigger. Programmatic
    // changes to an open attribute while editing must not move the page.
    // Keep the review actions in view when keyboard focus moves inside nested scrollers.
    this.onReviewFocus=({target})=>{
      const review=target.closest?.('[data-med-review]');
      if(!review || !target.matches(':focus-visible'))return;
      requestAnimationFrame(()=>{
        if(!review.isConnected || document.activeElement!==target)return;
        const pane=review.closest('.sidescroll')?.getBoundingClientRect();
        const rect=review.getBoundingClientRect();
        const bottom=window.innerHeight-this.sourcesInset(this.sourcesBar);
        if(rect.top<Math.max(0,pane?.top??0) || rect.bottom>Math.min(bottom,pane?.bottom??bottom))
          review.scrollIntoView({behavior:'instant',block:'start',inline:'nearest'});
      });
    };
    document.getElementById('app')?.addEventListener('focusin',this.onReviewFocus);
    this.onDisclosure=({target})=>{
      const panel=target.closest?.('summary')?.parentElement;
      if(panel?.closest("#htt-questions,.additions"))return;
      if(panel?.matches('details:not([open])')){
        const fields=panel.closest('.review-editor-fields');
        requestAnimationFrame(()=>{
          if(!panel.open)return;
          if(!fields)return this.reveal(panel);
          // Scroll only the fields, leaving the header and Save in place.
          const box=fields.getBoundingClientRect(), section=panel.getBoundingClientRect();
          if(section.bottom>box.bottom)fields.scrollTop+=Math.min(section.top-box.top,section.bottom-box.bottom);
        });
      }
    };
    document.getElementById('app')?.addEventListener('click',this.onDisclosure,true);
    this.onLinks=()=>{
      for(const page of [this,this.peer]){
        if(!page?.state.healthLink || !page.state.linkId)continue;
        const link=window.HTT_HEALTH_LINK.list().find(l=>l.id===page.state.linkId);
        if(link && link.status!=='Active')page.setState({
          shareStep:1,healthLink:'',healthLinkManual:false,linkId:null,
          ...(link.status==='Sharing stopped' ? {shareOpen:false,printSections:null,healthLinkMessage:''}
            : {healthLinkMessage:'Link '+link.number+' · '+link.status})
        });
      }
    };
    window.addEventListener('htt-links-changed',this.onLinks);
    if(this.record?.loadExample){
      try{
        if(window.sessionStorage.getItem(this.storageKey+':riverbend')==='1')this.connectExample('restore');
      }catch(_){ /* The clinic can still be connected manually. */ }
    }
    this.scrollToReviewPrompt(); this.scrollToAddMedication(); this.scrollSidebarSelection(); this.scrollOpenedPanel(); }
  sourcesInset(bar) {
    return bar && window.getComputedStyle(bar).position === 'fixed'
      ? Math.max(0,window.innerHeight - bar.getBoundingClientRect().top) : 0;
  }
  fitSidebarActions() {
    const app = document.getElementById?.('app');
    const bar = app?.querySelector('.htt-floating-sources');
    if (bar === this.sourcesBar) return;
    this.sourcesObserver?.disconnect();
    this.sourcesBar = bar;
    const measure = () => app?.style.setProperty('--sources-inset',this.sourcesInset(bar)+'px');
    measure();
    if (bar && window.ResizeObserver) {
      this.sourcesObserver = new ResizeObserver(measure);
      this.sourcesObserver.observe(bar);
    }
  }
  componentDidUpdate() {
    if(!this.owner){this.layoutFlags();this.fitSidebarActions();}
    if(this.showOther)return this.peer.componentDidUpdate();
    if(this.state.visitDraftOpen){this.positionQuestions();return;}
    this.scrollSidebarSelection();
    this.scrollOpenedPanel();
    this.scrollToAddMedication();
    this.scrollToReviewPrompt();
  }
  openMedicationReviewGuide() {
    if (this.D[this.state.pid].death) return;
    this.setState({sTopic:'meds',sDet:null,rTab:'meds',revOpen:false,mTab:'meds',medQ:'',medAll:true,showPast:this.state.showPast||!!this.peer&&window.HTT_SOURCES.medicationConflicts(this.record,this.peer.record).size>0,confPop:null,editPop:null,formFor:null,medReviewGuide:true});
    // Schedule independently of the template host's optional render callback.
    clearTimeout(this.reviewGuideScrollTimer);
    this.reviewGuideScrollTimer=setTimeout(()=>{
      if(!this.state.medReviewGuide||this.state.sTopic!=='meds'||this.state.shareOpen||this.state.sDet||this.state.confPop||this.state.editPop)return;
      const panel=document.getElementById('sidecard');
      if(!panel)return;
      const banner=panel.querySelector('.htt-review-note-active');
      const pane=panel.querySelector('.sidescroll');
      const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const behavior=reduced?'auto':'smooth';
      const column=document.getElementById('rcol-top');
      if(pane&&banner){
        // Scroll the actual inner list to put the guide at its visible top,
        // leaving the medication cards immediately below it.
        const offset=banner.getBoundingClientRect().top-pane.getBoundingClientRect().top+pane.scrollTop;
        pane.scrollTop=Math.max(0,offset-12);
      }
      if(column){
        // The desktop column is sticky: scrolling its child into view alone
        // can be a no-op. Explicitly move the page to its normal-flow position.
        const sticky=window.getComputedStyle(column).position==='sticky';
        if(sticky){
          const prior=column.style.position;
          column.style.position='relative';
          const pageTop=column.getBoundingClientRect().top+window.scrollY;
          column.style.position=prior;
          window.scrollTo({top:Math.max(0,pageTop-12),behavior});
        }else{
          (banner||pane||column).scrollIntoView({behavior,block:'center',inline:'nearest'});
        }
      }else (banner||pane||panel).scrollIntoView({behavior,block:'center',inline:'nearest'});
      panel.classList.add('htt-review-highlight');
      clearTimeout(this._reviewHighlightTimer);
      this._reviewHighlightTimer=setTimeout(()=>panel.classList.remove('htt-review-highlight'),2200);
    },180);
  }
  // Let the browser scroll the nearest pane and the page together. A long
  // form should open at its heading, with its first controls in view.
  reveal(target, focus=false) {
    if (!target || target.isConnected===false || target.matches?.('[inert], [inert] *')) return;
    if(focus) target.focus({preventScroll:true});
    if (target.getClientRects && !target.getClientRects().length) return;
    const viewport=window.visualViewport?.height || window.innerHeight || Infinity;
    const pane=target.parentElement?.closest('.sidescroll,.flow-body,.htt-sharing-dialog,.rcol,.htt-contribution-form');
    const sticky=target.closest?.('.htt-sharing-dialog')?.querySelector?.('.htt-sharing-header');
    const reserved=sticky && window.getComputedStyle(sticky).position==='sticky'?sticky.offsetHeight:0;
    const available=Math.min(viewport,pane?.clientHeight || Infinity)-reserved;
    const height=target.getBoundingClientRect?.().height;
    const block=height && height+32<=available ? 'center' : 'start';
    const behavior=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?'instant':'smooth';
    target.scrollIntoView?.({behavior,block,inline:'nearest'});
  }
  scrollSidebarSelection() {
    if (typeof document==='undefined' || !document.querySelector) return;
    const s=this.state, detail=s.sDet;
    const key=JSON.stringify([s.pid,s.period?.title,s.period?.month,s.period?.detail,s.mTab,s.sTopic,s.rTab,s.rTab==='details'?s.picked:null,
      detail?.kind,detail?.id,detail?.index,!!s.revOpen,s.revExp,!!s.addForm?.open,!!(this.owner||this).pendingSample]);
    if(this.lastSidebarSelection===key)return;
    const initial=!this.lastSidebarSelection;
    this.lastSidebarSelection=key;
    if(initial || s.shareOpen)return;
    if(s.rTab!=='details' && !detail && s.sTopic==='meds' &&
       (s.editPop || s.confPop || s.formFor==='__medication_list__' || s.medReviewGuide))return;
    const pane=document.querySelector('#sidecard .sidescroll');
    if(!pane || !pane.getClientRects().length)return;
    if(pane.querySelector('.period-panel,.acute-panel')||s.period?.detail){
      pane.scrollTop=0;
      const side=pane.closest('#sidecard');
      if(window.matchMedia?.('(max-width: 900px)').matches)side.scrollIntoView?.({block:'start'});
      if(!document.activeElement?.closest('.month-ticks,.period-panel header')){
        side.querySelector('.period-back,.period-panel h2,.sidebar-back button')?.focus({preventScroll:true});
      }
      return;
    }
    if(this.returnToEntry){
      const origin=this.returnToEntry;
      this.returnToEntry=null;
      const entry=pane.querySelectorAll('[data-sidebar-entry]')[origin.index];
      if(entry && origin.topic===s.sTopic){this.reveal(entry,true);return;}
    }
    if(pane.querySelector('.record-form,.acute-panel,.htt-allergy-review') || ((s.rTab==='details'||pane.querySelector('.lab-panel,.record-facts')) && window.matchMedia?.('(max-width: 900px)').matches)){
      pane.scrollTop=0;
      this.reveal(document.getElementById('sidecard'));
      return;
    }
    const showResult=s.rTab==='details'||pane.querySelector('.lab-panel');
    const target=showResult?pane.querySelector('[data-reveal="result"]'):
      detail?pane.querySelector(detail.kind==='allergy'?'.htt-allergy-review':'.htt-sidebar-record-detail') || pane.querySelector('.htt-sidebar-record-detail'):
      s.addForm?.open && s.addForm.topic===s.sTopic?pane.querySelector('[data-reveal="add"]'):
      s.revExp && pane.querySelector('#revpanel')?document.getElementById('rvbox-'+s.revExp):
      pane.querySelector('.source-comparison');
    if(target) {
      const body=target.querySelector?.('.record-detail-body');
      if(body) body.scrollTop=0;
      this.reveal(target);
    }
    else {
      pane.scrollTop=0;
      this.reveal(document.getElementById('sidecard'));
    }
  }
  scrollOpenedPanel() {
    if(typeof document==='undefined' || !document.querySelector)return;
    const s=this.state;
    const panels=[
      [s.histOpen,()=>document.getElementById('med-picker-'+s.histOpen)],
      [s.connAdd,'[data-reveal="connection"]'],[s.dxOpen,'[data-reveal="diagnosis"]'],
      [s.onsetOpen,'[data-reveal="onset"]'],[s.revPop,'[data-reveal="review"]'],
      [s.bCategory,()=>document.querySelector('#timeline-builder-options button[aria-expanded=true]')?.parentElement],
      [s.custDates,'[data-reveal="dates"]'],[s.conditionChooser,'#condition-chooser'],
      [s.saveTimelineOpen,'[data-reveal="save"]'],[s.recordExplanationOpen,'#htt-record-explanation-body'],
      [s.formFor==='cond','[data-reveal="condition"]'],[s.formFor,'[data-reveal="medicine"]']
    ];
    const previous=this.openPanels;
    this.openPanels=panels.map(([value])=>value);
    if(!previous || s.shareOpen)return;
    for(const [i,[value,selector]] of panels.entries()){
      if(value && value!==previous[i]){
        const target=typeof selector==='function'?selector():document.querySelector(selector);
        if(target){this.reveal(target);return;}
      }
    }
  }
  scrollToAddMedication() {
    if (typeof document === 'undefined') return;
    const visibleForm = () => Array.from(document.querySelectorAll('.htt-sidebar-med-form')).find(el => el.getClientRects().length > 0);
    const form = visibleForm();
    if (!form) { this.lastAddMedicationForm = null; return; }
    if (this.lastAddMedicationForm === form) return;
    this.lastAddMedicationForm = form;
    this.reveal(form);
  }
  rememberMedicationPosition(button) {
    const pane = button?.closest('.sidescroll');
    if (!pane || !button.getClientRects().length) return;
    const top = button.getBoundingClientRect().top - pane.getBoundingClientRect().top;
    this.medicationPosition = {
      pane, name: button.dataset.medicationName, pid: this.state.pid,
      offset: Math.max(0, top), pageY: window.scrollY
    };
  }
  restoreMedicationPosition() {
    const saved = this.medicationPosition;
    this.medicationPosition = null;
    if (!saved || saved.pid !== this.state.pid || !saved.pane.isConnected) return;
    const {pane, name, offset, pageY} = saved;
    const card = Array.from(pane.querySelectorAll('.medication-card-button'))
      .find(button => button.dataset.medicationName === name);
    if (!card?.getClientRects().length) return;

    // The review form can scroll both the sidebar and the surrounding page.
    // Recalculate from the card in case the rows above it changed height.
    const bounds = card.getBoundingClientRect();
    const target = Math.min(offset, Math.max(0, pane.clientHeight - bounds.height));
    pane.scrollTop += bounds.top - pane.getBoundingClientRect().top - target;
    if (window.scrollY !== pageY) window.scrollTo({top:pageY, behavior:'instant'});
    card.focus({preventScroll:true});
  }
  scrollToReviewPrompt() {
    if (typeof document === 'undefined') return;
    const visible = kind => Array.from(document.querySelectorAll('[data-med-review="'+kind+'"]')).find(el=>el.getClientRects().length>0);
    const prompt = visible('edit') || visible('confirm');
    if (!prompt) {
      this.lastReviewPromptKey = null;
      if (!this.state.confPop && !this.state.editPop) this.restoreMedicationPosition();
      else this.medicationPosition = null;
      return;
    }
    const key = prompt.getAttribute('data-review-key');
    if (!key || key===this.lastReviewPromptKey) return;
    const previous = this.lastReviewPromptKey;
    this.lastReviewPromptKey = key;
    // Bound the form to the real scrolling sidebar when it is narrower/shorter
    // than the window. Native scrollIntoView also handles the mobile page and
    // any outer scrolling ancestor, without changing the horizontal date range.
    const pane = prompt.closest('.sidescroll');
    const reason = prompt.querySelector('[data-review-reason]');
    const bar = document.querySelector?.('.htt-floating-sources');
    const inset = this.sourcesInset(bar);
    if (pane && pane.clientHeight>0) {
      prompt.style.setProperty('--review-pane-height',Math.max(120,pane.clientHeight-20-inset)+'px');
    }
    const reasonOpened = reason && previous && key.endsWith('|reason') && previous===key.slice(0,-7);
    if (!pane) prompt.style.setProperty('--review-inset',inset+'px');
    if (reasonOpened) reason.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
    prompt.scrollIntoView({behavior:'instant',block:'start',inline:'nearest'});
  }
  blank() { return { link: '', name: '', dose: '', source: 'Samples', start: '', stop: '', off: false, note: '', code: '', kind: 'Missing medicine', stopMed: '', approx: true, strength:'', strengthMode:'', medicineProduct:null, medicationCoding:null, qty:'', unit:'', customUnit:'', frequency:'', customFrequency:'', prn:false, unknownInstructions:false, addToHistory:false, listCondition:'', listStatus:'', listStop:'' }; }

  buildData() {
    const recordSource=this.record;
    if (recordSource) return { dol: recordSource.patientData };
    const R = 'var(--text-2)', G = 'var(--confirmed-text)', GR = 'var(--text-2)';
    const MI = (y, m) => y * 12 + (m - 1);
    const sys = (when, text) => ({ who: 'System check', when, act: 'flag', text });
    const pat = (when, text) => ({ who: 'Patient', when, act: 'comment', text });
    const rvw = (who, when, text, outcome) => ({ who, when, act: 'review', text, outcome });
    const start = (who, when, text) => ({ who, when, act: 'start', text });
    const q3w = (y, m, d, n, skip) => { const out = []; let t = new Date(y, m - 1, d); for (let i = 0; i < n; i++) { if (!(skip && skip.indexOf(i) >= 0)) out.push([t.getFullYear(), t.getMonth() + 1, t.getDate(), i + 1]); t = new Date(t.getTime() + 21 * 864e5); } return out; };
    const weekly = (y, m, d, n) => { const out = []; let t = new Date(y, m - 1, d); for (let i = 0; i < n; i++) { out.push([t.getFullYear(), t.getMonth() + 1, t.getDate(), i + 1]); t = new Date(t.getTime() + 7 * 864e5); } return out; };

    const dol = {
      name: 'Dolores M. · 67', label: 'Dolores M. (heart, diabetes)', since: 1996,
      chips: ['6 chronic conditions', '21 active meds · 28 in history', 'Records back to 1998'],
      open: { dm: true, hf: true }, labsBy: { dm: ['a1c'], hf: ['lvef', 'bnp'], ckd: ['egfr'], pso: ['crp'], lip: ['ldl'], dep: ['phq'], oth: [] },
      q2: { meds: ['Ozempic', 'Jardiance'], labs: ['a1c', 'egfr'], from: MI(2023, 7) },
      views: [
        { id: 'v-d1', name: 'Changes around hospitalization', sel: ['enc:hosp', 'enc:er', 'enc:uc', 'med:Furosemide', 'med:Spironolactone', 'med:Entresto', 'lab:bnp', 'lab:k', 'lab:lvef', 'img:all', 'rep:all', 'note:all'], from: MI(2025, 7), to: MI(2026, 6) },
        { id: 'v-d2', name: 'Diabetes and kidney function', sel: ['cond:dm', 'cond:ckd', 'enc:hosp', 'med:Metformin', 'med:Jardiance', 'med:Ozempic', 'med:Glipizide', 'lab:a1c', 'lab:egfr'], from: MI(2022, 1), to: MI(2026, 12) }
      ],
      acute: [
        { id: 'ev-pna', type: 'hosp', name: 'Pneumonia', code: 'J18.9', at: [2008, 11], stay: '3 days', more: 'IV antibiotics', rel: {} },
        { id: 'ev-hfnew', type: 'hosp', name: 'New heart failure', code: 'I50.21, I10', at: [2019, 4], stay: '5 days', more: 'EF 30%. HF first diagnosed', rel: { hf: ['doc', 'Discharge diagnosis acute systolic heart failure'] } },
        { id: 'ev-mi', type: 'hosp', name: 'Heart attack (NSTEMI)', code: 'I21.4, I50.22', at: [2023, 6], stay: '4 days', more: 'Troponin peak 2.8', rel: { hf: ['doc', 'Discharge diagnoses include chronic systolic heart failure'] } },
        { id: 'ev-aki', type: 'hosp', name: 'Acute kidney injury', code: 'N17.9, E86.0, E87.5', at: [2024, 4], stay: '3 days', more: 'Creatinine 1.1 → 2.3, K 5.6', rel: { ckd: ['doc', 'Discharge summary lists CKD 3a'], dm: ['sug', 'App suggestion: Jardiance started 1 month before. Not documented as the cause.'] } },
        { id: 'ev-sep', type: 'hosp', name: 'Sepsis (urinary source)', code: 'A41.51, N39.0', at: [2024, 9], stay: '6 days (2 in ICU)', more: 'E. coli in urine and blood', rel: {} },
        { id: 'ev-hf', type: 'hosp', name: 'Heart failure flare', code: 'I50.23', at: [2026, 1], stay: '5 days', more: 'BNP 1,840, up 9 lbs', rel: { hf: ['doc', 'Discharge diagnosis acute on chronic systolic heart failure'] } },
        { id: 'uc-bron', type: 'uc', name: 'Acute bronchitis', code: 'J20.9', at: [2023, 2], stay: 'Urgent care', more: 'Prednisone 5-day burst', rel: {} },
        { id: 'uc-gi', type: 'uc', name: 'Stomach bug, dehydrated', code: 'A08.4, E86.0', at: [2024, 3], stay: 'Urgent care', more: 'IV fluids. AKI admission 3 weeks later', rel: { ckd: ['sug', 'App suggestion: 3 weeks before the AKI admission'] } },
        { id: 'uc-uti', type: 'uc', name: 'UTI', code: 'N39.0', at: [2024, 8], stay: 'Urgent care', more: 'Nitrofurantoin. Sepsis admission 4 weeks later', rel: {} },
        { id: 'uc-sob', type: 'er', name: 'Short of breath, leg swelling', code: 'R06.02, R60.0', at: [2025, 11], stay: 'ER', more: 'Sent home. HF admission 7 weeks later', rel: { hf: ['sug', 'App suggestion: symptoms match HF; ER visit had no HF code'] } }
      ],
      conds: [
        { key: 'dm', name: 'Type 2 diabetes mellitus', code: 'E11.9', summary: 'Since 2008 · 4 meds · last change Mar 2026', plain: 'Your body has trouble using sugar. 4 medications, last changed March 2026.',
          flags: ['A1c above goal'], who: 'Primary care · Dr. Ruiz', status: { v: 'confirmed', from: 'Problem list', by: 'Dr. Ruiz', date: 'Mar 2012' }, onset: 'About 2007 (patient report)', docLabs: ['a1c'],
          dx: [[[2008, 9], 'E11.9', 'Diabetes first diagnosed · metformin started', 'enc', true], [[2012, 3], 'E11.9', 'A1c 8.4 · add glipizide', 'prob'], [[2018, 5], 'E11.9', 'Routine', 'claim'],
               [[2022, 1], 'E11.9', 'A1c 8.9', 'claim'], [[2023, 1], 'E11.9', 'A1c 8.8', 'claim'], [[2024, 2], 'E11.65', 'A1c 9.0 · stop glipizide, start Jardiance', 'enc'],
               [[2024, 12], 'E11.9', 'A1c 7.9 · Ozempic ordered', 'enc'], [[2025, 6], 'E11.9', 'A1c 7.0', 'claim'], [[2026, 5], 'E11.9', 'A1c 7.6 after Ozempic gap', 'enc'], [[2026, 10], 'E11.9', 'A1c 7.2', 'claim']],
          img: [],
          meds: [
            { name: 'Glipizide', active: false, sub: 'stopped Mar 2024', why: 'Lowers blood sugar', relWhy: 'e-Prescription lists type 2 diabetes', segs: [['glip', [2012, 3], [2024, 3], '10mg daily', 'on', { t: 'Glipizide', c: R, l: [['Dates', 'Mar 2012 – Mar 2024'], ['Documented reason stopped', 'Switched to Jardiance (visit note, Feb 2024)']], n: '' }]] },
            { name: 'Jardiance', active: true, sub: '10mg daily', why: 'Lowers blood sugar; also protects kidneys and heart', relWhy: 'e-Prescription lists type 2 diabetes with high blood sugar', segs: [['jard', [2024, 3], null, '10mg daily', 'on', { t: 'Jardiance', c: G, l: [['Start', 'Mar 2024'], ['PDC (12 mo)', '97%']], n: '' }]] },
            { name: 'Ozempic', active: true, sub: '1mg weekly', changed: true, why: 'Lowers blood sugar and weight', route: 'Injection', relWhy: 'e-Prescription lists type 2 diabetes',
              segs: [['oz1', [2025, 1], [2026, 3], '0.5mg → 1mg weekly', 'on', { t: 'Ozempic', c: G, l: [['Start', 'Jan 2025'], ['PDC (12 mo)', '88%']], n: '' }],
                     ['ozgap', [2026, 3], [2026, 4], '', 'gap', { t: 'No pharmacy record for these dates', c: GR, l: [['Dates', 'Mar 9 – Apr 14, 2026'], ['Length', '36 days']], n: '' }],
                     ['oz2', [2026, 4], null, '1mg weekly', 'on', { t: 'Ozempic · after gap', c: G, l: [['Restarted', 'Apr 2026']], n: '' }]] }
          ],
          stable: [['Metformin', '1000mg BID', [2008, 9], 'Lowers blood sugar', '', 'doc', 'e-Prescription lists type 2 diabetes']] },
        { key: 'hf', name: 'Chronic systolic (congestive) heart failure', code: 'I50.22', summary: 'Since 2019 · 5 meds · last change Feb 2026', plain: 'Your heart doesn’t pump as strongly as it should. 5 medications, last changed February 2026.',
          flags: [], who: 'Cardiology · Dr. Okafor', status: { v: 'confirmed', from: 'Problem list', by: 'Dr. Okafor', date: 'Apr 2019' }, onset: 'Apr 2019 (hospital stay)', docLabs: ['bnp', 'lvef'],
          dx: [[[2019, 4], 'I50.21', 'HF first diagnosed in hospital', 'enc', true], [[2019, 6], 'I50.22', 'Follow-up after admission', 'claim'], [[2021, 2], 'I50.22', 'Add carvedilol', 'enc'],
               [[2022, 3], 'I50.22', 'Stable', 'claim'], [[2023, 7], 'I50.22, I25.2', 'After heart attack · lisinopril → Entresto', 'enc'], [[2024, 2], 'I50.22', 'Start spironolactone 25mg', 'enc'],
               [[2026, 2], 'I50.22', 'After HF admission · restart spironolactone 12.5mg', 'enc'], [[2026, 9], 'I50.22', 'Stable · K 4.9', 'claim']],
          img: [['im-echo1', [2019, 4], 'Echocardiogram', 'LVEF 30%, dilated left ventricle', 'Heart pumping at 30% (normal is 50% or more)'],
                ['im-echo2', [2023, 6], 'Echocardiogram', 'LVEF 35%, new wall-motion abnormality', 'Heart pumping at 35% after the heart attack'],
                ['im-cxr', [2026, 1], 'Chest X-ray', 'Pulmonary edema, small effusions', 'Fluid in the lungs'],
                ['im-echo3', [2026, 2], 'Echocardiogram', 'LVEF 40%', 'Heart pumping a little better, at 40%']],
          meds: [
            { name: 'Lisinopril', active: false, sub: 'stopped Jun 2023', why: 'Blood pressure and heart', rel: 'sug', relWhy: 'App suggestion: prescribed by cardiology. The prescription has no indication, and lisinopril is also used for blood pressure, so this is not assumed.', segs: [['lis', [2019, 5], [2023, 6], '20mg daily', 'on', { t: 'Lisinopril', c: R, l: [['Dates', 'May 2019 – Jun 2023'], ['Documented reason stopped', 'Switched to Entresto (cardiology note)']], n: '' }]] },
            { name: 'Entresto', active: true, sub: '49/51mg BID', why: 'Helps the heart pump', relWhy: 'Prior authorization lists chronic systolic heart failure', segs: [['ent', [2023, 7], null, '49/51mg BID', 'on', { t: 'Entresto', c: G, l: [['Start', 'Jul 2023']], n: '' }]] },
            { name: 'Furosemide', active: true, sub: '80mg since Jan 2026', changed: true, why: 'Water pill, removes extra fluid', relWhy: 'Discharge med list: “for heart failure”',
              segs: [['furo1', [2019, 5], [2026, 1], '40mg daily', 'on', { t: 'Furosemide 40mg', c: G, l: [['Dates', 'May 2019 – Jan 2026']], n: '' }],
                     ['furo2', [2026, 1], null, '80mg', 'on', { t: 'Furosemide 80mg', c: G, l: [['Start', 'Jan 2026'], ['Documented reason', 'Dose doubled at discharge (discharge summary)']], n: '' }]] },
            { name: 'Spironolactone', active: true, sub: 'restarted 12.5mg', changed: true, why: 'Helps the heart; can raise potassium', relWhy: 'Cardiology note lists HFrEF',
              segs: [['spi1', [2024, 2], [2024, 4], '', 'on', { t: 'Spironolactone · first try', c: G, l: [['Dates', 'Feb – Apr 2024'], ['Documented reason stopped', 'Potassium 5.6 during AKI (discharge summary)']], n: '' }],
                     ['spi2', [2026, 2], null, '12.5mg', 'on', { t: 'Spironolactone · restarted', c: G, l: [['Start', 'Feb 2026'], ['Documented reason', 'Restarted at half dose after HF admission']], n: '' }]],
              marks: [['spinote', [2024, 4], { t: 'Clinician note', c: 'var(--text)', l: [['Added by', 'Anita Patel, PharmD'], ['Added', 'Apr 22, 2024 · 10:05 AM CT']], n: '"Spironolactone held for K 5.6 during AKI admission. Recheck BMP in 1 week."' }]] }
          ],
          stable: [['Carvedilol', '25mg BID', [2021, 2], 'Slows the heart rate and protects the heart', '', 'sug', 'App suggestion: started at a cardiology visit for heart failure. Indication isn’t on the prescription.']] },
        { key: 'ckd', name: 'Chronic kidney disease, stage 3a', code: 'N18.31', summary: 'Since Jan 2024 · 2 meds (one shared with Diabetes)', plain: 'Your kidneys filter a little less than normal. 2 medications.',
          flags: ['eGFR dropping'], who: 'Nephrology · Dr. Shah', status: { v: 'provisional', from: 'Problem list', by: 'Dr. Shah', date: 'Jan 2024' }, onset: 'Not recorded', docLabs: ['egfr'],
          dx: [[[2024, 1], 'N18.31', 'eGFR 58 · CKD 3a first coded', 'claim', true], [[2024, 5], 'N18.31, N17.9', 'After AKI · keep spironolactone off', 'enc'], [[2026, 5], 'N18.31, E87.2', 'Low bicarb · start sodium bicarbonate', 'prob']],
          img: [['im-rus', [2024, 4], 'Renal ultrasound', 'Normal size kidneys, no hydronephrosis', 'Kidneys look normal in size, no blockage']],
          meds: [
            { name: 'Jardiance', ref: true, rel: 'sug', relWhy: 'App suggestion: nephrology notes mention it for kidney protection, but the prescription lists diabetes only.' },
            { name: 'Sodium bicarbonate', active: true, sub: '650mg BID', changed: true, why: 'Balances acid in the blood', relWhy: 'Nephrology order lists metabolic acidosis with chronic kidney disease, stage 3a', segs: [['bicarb', [2026, 5], null, '', 'on', { t: 'Sodium bicarbonate', c: G, l: [['Start', 'May 2026']], n: '' }]] }
          ], stable: [] },
        { key: 'pso', name: 'Psoriatic arthritis', code: 'L40.50', summary: 'Psoriasis since 1998 · PsA added 2025 · on Skyrizi', plain: 'A skin and joint condition. On Skyrizi shots.',
          flags: [], who: 'Dermatology & rheumatology', status: { v: null, from: 'Medical claims only' }, onset: 'Teens (patient report)', docLabs: [],
          dx: [[[1998, 6], 'L40.0', 'Plaque psoriasis first diagnosed', 'claim', true], [[2005, 4], 'L40.0', 'Topicals only', 'claim'], [[2016, 4], 'L40.0', 'Worse · start methotrexate', 'claim'],
               [[2023, 2], 'L40.0, R74.01', 'ALT 3x normal · stop methotrexate, start Skyrizi', 'claim'], [[2025, 2], 'L40.50', 'Joint pain · PsA added · switch to Tremfya', 'claim', true],
               [[2025, 7], 'L40.50', 'CRP still high · back to Skyrizi', 'claim'], [[2026, 6], 'L40.50', 'Doing well', 'claim']],
          img: [['im-hand', [2025, 2], 'Hand X-rays', 'Erosive changes, DIP joints', 'Some joint wear in the fingers']],
          meds: [
            { name: 'Methotrexate', active: false, sub: 'stopped Feb 2023', why: 'Calms the immune system', relWhy: 'Medical claim with psoriasis', segs: [['mtx', [2016, 4], [2023, 2], '15mg weekly', 'on', { t: 'Methotrexate', c: R, l: [['Dates', 'Apr 2016 – Feb 2023'], ['Documented reason stopped', 'ALT 3x normal']], n: '' }]] },
            { name: 'Skyrizi', active: true, sub: '150mg every 12 wks', why: 'Calms the immune system', route: 'Injection', relWhy: 'Prior authorization lists psoriasis, then psoriatic arthritis',
              segs: [['sky1', [2023, 3], [2024, 9], '150mg q12 wks', 'on', { t: 'Skyrizi · first course', c: G, l: [['Dates', 'Mar 2023 – Sep 2024']], n: '' }],
                     ['skyhold', [2024, 9], [2024, 10], '', 'gap', { t: 'Skyrizi held', c: GR, l: [['Dates', 'Sep 3 – Oct 14, 2024'], ['Documented reason', 'Active infection (sepsis), rheumatology note']], n: '' }],
                     ['sky1b', [2024, 10], [2025, 3], '150mg q12 wks', 'on', { t: 'Skyrizi · after hold', c: G, l: [['Restarted', 'Oct 2024']], n: '' }],
                     ['sky2', [2025, 8], null, '150mg q12 wks', 'on', { t: 'Skyrizi · restarted', c: G, l: [['Start', 'Aug 2025']], n: '' }]],
              marks: [['skynote', [2024, 9], { t: 'Clinician note', c: 'var(--text)', l: [['Added by', 'Maria Torres, PharmD'], ['Added', 'Sep 10, 2024 · 3:40 PM CT']], n: '"Skyrizi held per rheumatology while inpatient for sepsis. Resume once antibiotics are done."' }]] },
            { name: 'Tremfya', active: false, sub: 'stopped Aug 2025', why: 'Calms the immune system', route: 'Injection', relWhy: 'Prior authorization lists psoriatic arthritis', segs: [['trem', [2025, 3], [2025, 8], '', 'on', { t: 'Tremfya', c: R, l: [['Dates', 'Mar – Aug 2025'], ['CRP during', '22 → 16'], ['Documented reason stopped', 'Not enough response (rheumatology note)']], n: '' }]] }
          ], stable: [] },
        { key: 'lip', name: 'Hyperlipidemia', code: 'E78.5', summary: 'Since 2004 · 2 meds · last change Aug 2024', plain: 'High cholesterol. 2 medications.',
          flags: [], who: 'Primary care · Dr. Ruiz', status: { v: 'confirmed', from: 'Problem list', by: 'Dr. Ruiz', date: 'Mar 2004' }, onset: 'Not recorded', docLabs: ['ldl'],
          dx: [[[2004, 3], 'E78.5', 'High cholesterol first coded', 'prob', true], [[2010, 6], 'E78.5', 'Diet and exercise', 'claim'], [[2020, 2], 'E78.5', 'Start atorvastatin', 'enc'], [[2024, 6], 'E78.5', 'LDL 118 · add ezetimibe', 'enc']],
          img: [],
          meds: [{ name: 'Ezetimibe', active: true, sub: '10mg daily', why: 'Lowers cholesterol', relWhy: 'e-Prescription lists hyperlipidemia', segs: [['eze', [2024, 8], null, '10mg daily', 'on', { t: 'Ezetimibe', c: G, l: [['Start', 'Aug 2024']], n: '' }]] }],
          stable: [['Atorvastatin', '40mg daily', [2020, 2], 'Lowers cholesterol', '', 'doc', 'e-Prescription lists hyperlipidemia']] },
        { key: 'dep', name: 'Depression', code: 'F32.A', summary: 'Coded since 2009 · 3 meds · last change Aug 2026', plain: 'Mood. 3 medications.',
          flags: [], who: 'Primary care · Dr. Ruiz', status: { v: 'unconfirmed', from: 'Problem list', by: 'Dr. Ruiz', date: 'Oct 2009' }, onset: 'Not recorded', docLabs: ['phq'],
          dx: [[[2009, 10], 'F32.A', 'Depression first coded', 'claim', true], [[2015, 1], 'F32.A', 'Counseling', 'claim'], [[2021, 3], 'F32.A', 'Start sertraline', 'enc'], [[2023, 10], 'F32.A, G47.00', 'Trouble sleeping · add trazodone', 'enc'], [[2026, 7], 'F32.A', 'PHQ-9 12 · add bupropion', 'enc']],
          img: [],
          meds: [
            { name: 'Trazodone', active: true, sub: '50mg at bedtime', why: 'Sleep', rel: 'sug', relWhy: 'App suggestion: added at a visit coded depression and insomnia. The note says “for sleep,” so it may belong to insomnia instead.', segs: [['traz', [2023, 10], null, '50mg at bedtime', 'on', { t: 'Trazodone', c: G, l: [['Start', 'Oct 2023'], ['Documented reason', '“For sleep” (visit note)']], n: '' }]] },
            { name: 'Bupropion XL', active: true, sub: '150mg daily', changed: true, why: 'Mood', relWhy: 'e-Prescription lists depression', segs: [['bup', [2026, 8], null, '', 'on', { t: 'Bupropion XL', c: G, l: [['Start', 'Aug 2026'], ['Documented reason', 'PHQ-9 12 (visit note)']], n: '' }]] }
          ], stable: [['Sertraline', '100mg daily', [2021, 3], 'Mood (patient says: hot flashes)', '', 'unk', 'Relationship unknown: claims list depression, but the patient reports taking it for hot flashes. Not resolved.']] },
        { key: 'oth', name: 'Not assigned to a condition', code: '', summary: 'Kept here so nothing disappears: meds with no documented condition and short courses', plain: 'Medications we couldn’t match to one condition.',
          flags: ['Gabapentin: no diagnosis'], who: '', status: { v: 'none' }, onset: '', docLabs: [], unassigned: true,
          dx: [], img: [],
          meds: [
            { name: 'Gabapentin', active: true, sub: '300mg TID · no diagnosis', why: 'Indication not documented', rel: 'unk', relWhy: 'Relationship unknown: no diagnosis on any claim or prescription. Gabapentin has many uses, so the app does not guess.', segs: [['gaba', [2023, 1], null, '300mg TID', 'on', { t: 'Gabapentin', c: G, l: [['Start', 'Jan 2023'], ['Diagnosis on file', 'None found']], n: 'Check the dose for kidney function.' }]] },
            { name: 'Prednisone', active: false, sub: '5-day burst, Feb 2023', why: 'Short steroid course', rel: 'doc', relWhy: 'Urgent care visit for bronchitis prescribed it. Not tied to a chronic condition.', segs: [['pred', [2023, 2], [2023, 3], '', 'on', { t: 'Prednisone burst', c: R, l: [['From', 'Urgent care (bronchitis)']], n: '' }]] },
            { name: 'Nitrofurantoin', active: false, sub: '5 days, Aug 2024', why: 'Antibiotic for UTI', rel: 'doc', relWhy: 'Urgent care visit for UTI prescribed it.', segs: [['nitro', [2024, 8], [2024, 9], '', 'on', { t: 'Nitrofurantoin', c: R, l: [['From', 'Urgent care (UTI)']], n: '' }]] },
            { name: 'Cefpodoxime', active: false, sub: 'after sepsis stay', why: 'Antibiotic', rel: 'doc', relWhy: 'Discharge med list after sepsis admission.', segs: [['cef', [2024, 9], [2024, 10], '', 'on', { t: 'Cefpodoxime', c: R, l: [['Days supply', '7']], n: '' }]] }
          ],
          stable: [['Aspirin', '81mg daily', [2019, 6], 'Indication not documented', '', 'unk', 'Relationship unknown: could be for the heart or another reason. Not documented.'], ['Pantoprazole', '40mg daily', [2017, 3], 'Indication not documented', '', 'unk', 'Relationship unknown: no indication on file.'], ['Montelukast', '10mg daily', [2014, 4], 'Indication not documented', '', 'unk', 'Relationship unknown: no indication on file.']] }
      ],
      labs: [
        { key: 'a1c', name: 'A1c', unit: '%', hi: 7, ref: 'goal under 7', vals: [[2008,9,9.4],[2012,3,8.4],[2018,5,7.8],[2022,1,8.9],[2022,7,8.6],[2023,1,8.8],[2023,7,9.1],[2024,1,9.0],[2024,6,8.1],[2025,1,7.9],[2025,6,7.0],[2026,1,6.9],[2026,5,7.6],[2026,10,7.2]] },
        { key: 'egfr', name: 'eGFR', unit: 'mL/min/1.73m²', lo: 60, ref: '60 or higher', vals: [[2015,5,82],[2019,4,74],[2022,1,68],[2022,10,64],[2023,8,61],[2024,1,58],[2024,4,38],[2024,6,55],[2025,6,54],[2026,2,52],[2026,9,51]] },
        { key: 'k', name: 'Potassium', unit: 'mmol/L', lo: 3.5, hi: 5.0, ref: '3.5–5.0', vals: [[2019,4,4.6],[2022,1,4.3],[2022,9,4.5],[2023,6,4.4],[2024,1,4.8],[2024,4,5.6],[2024,7,4.7],[2025,3,4.5],[2026,1,5.1],[2026,3,4.6],[2026,9,4.9]] },
        { key: 'lvef', name: 'Echo LVEF', unit: '%', lo: 50, ref: '50 or higher', vals: [[2019,4,30],[2023,6,35],[2026,2,40]] },
        { key: 'bnp', name: 'BNP', unit: 'pg/mL', hi: 100, ref: 'under 100', vals: [[2019,4,1620],[2019,6,480],[2023,6,940],[2023,9,310],[2026,1,1840],[2026,2,620],[2026,9,280]] },
        { key: 'crp', name: 'CRP', unit: 'mg/L', hi: 5, ref: 'under 5', vals: [[2016,4,9],[2022,1,6],[2022,8,5],[2023,3,4],[2024,1,3],[2024,9,14],[2024,11,5],[2025,1,18],[2025,3,22],[2025,7,16],[2025,11,5],[2026,5,3],[2026,10,3]] },
        { key: 'ldl', name: 'LDL', unit: 'mg/dL', hi: 70, ref: 'goal under 70', vals: [[2004,3,168],[2010,6,151],[2020,2,146],[2022,3,132],[2023,3,125],[2024,6,118],[2024,12,84],[2025,9,72],[2026,6,68]] },
        { key: 'alt', name: 'ALT', unit: 'U/L', hi: 40, ref: 'under 40', vals: [[2016,4,22],[2018,6,31],[2020,8,38],[2022,1,44],[2022,10,79],[2023,1,118],[2023,4,35],[2024,6,26],[2026,3,24]] },
        { key: 'phq', name: 'PHQ-9', unit: 'score', hi: 9, ref: 'under 10', vals: [[2009,10,18],[2015,1,13],[2021,3,15],[2022,4,14],[2023,4,12],[2024,4,9],[2025,4,11],[2026,4,12],[2026,11,7]] }
      ],
      rel: { dm: ['a1c', 'egfr'], hf: ['lvef', 'bnp', 'k', 'egfr'], ckd: ['egfr', 'k'], pso: ['crp', 'alt'], lip: ['ldl', 'alt'], dep: ['phq'], oth: [] },
      reports: [['rp-d1', 'hf', [2025, 10], 'Symptom', 'Feet swelling and short of breath for about 2 weeks before the ER visit.', true],
                ['rp-d2', 'oth', [2023, 1], 'Outside care', 'Gabapentin is from a foot doctor I see. My feet burn at night.', true]],
      reviews: [
        { id: 'rv-gaba', ref: 'med:Gabapentin', title: 'Gabapentin has no matching diagnosis', ptitle: 'We don’t see why gabapentin was prescribed', conds: ['oth'], source: 'Pharmacy claims since Jan 2023; no diagnosis on any claim', status: 'open',
          pChoice: '', pComment: 'From a foot doctor. My feet burn at night.', history: [sys('Feb 2, 2023', 'Active med with no matching diagnosis code on any claim.'), pat('Nov 12, 2026 · 6:40 PM', 'Gabapentin is from a foot doctor I see. My feet burn at night.')] },
        { id: 'rv-dep', ref: 'dx:dep', title: 'Depression is marked unconfirmed in the problem list', ptitle: 'Your records list depression as not confirmed', conds: ['dep'], source: 'Problem list (Dr. Ruiz, Oct 2009): unconfirmed. Encounter diagnoses of depression since 2009', status: 'open',
          pChoice: '“I don’t remember being told this.”', pComment: 'I was never told I had depression. I take sertraline for hot flashes.', history: [sys('Oct 3, 2009', 'Diagnosis billed on claims but marked unconfirmed in the problem list.'), pat('Nov 30, 2026 · 9:15 AM', '“I don’t remember being told this.” I was never told I had depression. I take sertraline for hot flashes.')] },
        { id: 'rv-jard', ref: 'med:Jardiance', title: 'Jardiance with eGFR 51 and a past AKI: confirm it’s still right', ptitle: 'Checking that Jardiance is still right for your kidneys', conds: ['dm', 'ckd'], source: 'Pharmacy claims + lab results (eGFR 51, Sep 2026)', status: 'open',
          pChoice: '', pComment: '', history: [sys('Sep 20, 2026', 'eGFR has dropped in the last 12 months on an SGLT2 inhibitor with a prior AKI.')] },
        { id: 'rv-oz', ref: 'med:Ozempic', title: 'Ozempic gap, Mar–Apr 2026', ptitle: 'A month with no Ozempic fills', conds: ['dm'], source: 'Pharmacy claims (no fill Mar 9 – Apr 14, 2026)', status: 'inrev',
          pChoice: '“I stopped taking this.”', pComment: 'My pharmacy couldn’t get it for about a month.', history: [sys('Mar 20, 2026', 'No Ozempic claim for 36 days.'), pat('Mar 20, 2026 · 7:12 PM', '“I stopped taking this.” My pharmacy couldn’t get it for about a month.'), start('Anita Patel, PharmD', 'Mar 23, 2026 · 11:02 AM', 'Review started. Called pharmacy to confirm the shortage.')] },
        { id: 'rv-spi', ref: 'med:Spironolactone', title: 'Spironolactone restarted after high potassium', ptitle: 'Spironolactone restarted after high potassium', conds: ['hf'], source: 'Pharmacy claims + potassium results', status: 'done',
          pChoice: '', pComment: '', history: [sys('Feb 12, 2026', 'Restarted after a stop for K 5.6.'), rvw('Anita Patel, PharmD', 'Mar 6, 2026 · 2:20 PM', 'Reviewed spironolactone entry: K 4.6 on 12.5mg. OK to continue; recheck in 3 months.', 'Confirmed, no change needed'),
            sys('Sep 15, 2026', 'New information: K 4.9. Earlier review kept.'), rvw('Maria Torres, PharmD', 'Sep 16, 2026 · 9:45 AM', 'Reviewed spironolactone entry with new K 4.9. Still in range. Continue; recheck in 3 months.', 'Confirmed, no change needed')] }
      ]
    };

    const mm = {
      name: 'Raymond T. · 71', label: 'Raymond T. (myeloma)', since: 2015,
      chips: ['3 conditions', '9 active meds · 16 in history', 'Records back to 2015'],
      open: { mm: true }, labsBy: { mm: ['mspike'], dvt: [], htn: [] },
      q2: { meds: ['Darzalex Faspro (daratumumab)', 'Revlimid (lenalidomide)'], labs: ['mspike', 'plt'], from: MI(2025, 6) },
      views: [{ id: 'v-m1', name: 'Lenalidomide safety: clots, bone, infection', sel: ['med:Revlimid (lenalidomide)', 'med:Apixaban (Eliquis)', 'med:Aspirin', 'med:Zometa (zoledronic acid)', 'med:Acyclovir', 'med:Bactrim DS', 'lab:plt', 'lab:anc', 'enc:hosp', 'enc:er', 'enc:uc', 'rep:all', 'note:all'], from: MI(2023, 1), to: MI(2026, 12) }],
      acute: [
        { id: 'ev-dvt', type: 'er', name: 'Left leg swelling: blood clot (DVT)', code: 'I82.412', at: [2023, 9], stay: 'ER', more: 'Ultrasound showed DVT. Apixaban started', rel: { dvt: ['doc', 'ER diagnosis acute DVT, left leg'], mm: ['sug', 'App suggestion: on lenalidomide + dexamethasone at the time. Not documented as the cause.'] } },
        { id: 'ev-asct', type: 'hosp', name: 'Stem cell transplant (autologous)', code: 'C90.00, Z52.011', at: [2023, 11], stay: '18 days', more: 'Melphalan 200 mg/m² IV', rel: { mm: ['doc', 'Admission diagnosis multiple myeloma'] } },
        { id: 'ev-zos', type: 'uc', name: 'Shingles', code: 'B02.9', at: [2024, 10], stay: 'Urgent care', more: 'During a gap in acyclovir', rel: { mm: ['sug', 'App suggestion: happened during an acyclovir gap'] } },
        { id: 'ev-tooth', type: 'uc', name: 'Tooth infection', code: 'K04.7', at: [2025, 1], stay: 'Urgent care', more: 'Sent to dentist. Zometa held for extraction', rel: { mm: ['doc', 'Oncology note: Zometa held for this'] } },
        { id: 'ev-pna2', type: 'hosp', name: 'Pneumonia', code: 'J18.9, D70.1', at: [2026, 3], stay: '4 days', more: 'Low white count. Lenalidomide held 4 weeks', rel: { mm: ['doc', 'Discharge summary: neutropenia on myeloma treatment'] } }
      ],
      conds: [
        { key: 'mm', name: 'Multiple myeloma, in relapse', code: 'C90.02', summary: 'Diagnosed Mar 2023 · transplant Nov 2023 · relapse Jun 2026 · on DRd', plain: 'A cancer of plasma cells in the bone marrow. On 3 cancer medications plus bone, clot, and infection protection.',
          flags: ['M-spike rising'], who: 'Oncology · Dr. Nguyen', status: { v: 'confirmed', from: 'Problem list', by: 'Dr. Nguyen', date: 'Mar 2023' }, onset: 'Back pain from about Dec 2022 (patient report)', docLabs: ['mspike'],
          groups: ['Cancer treatment', 'Bone health', 'Clot prevention', 'Infection prevention', 'Supportive'],
          dx: [[[2023, 3], 'C90.00', 'Bone marrow biopsy, 40% plasma cells · first diagnosed', 'enc', true], [[2023, 4], 'C90.00', 'Start VRd induction', 'enc'], [[2023, 11], 'C90.00, Z52.011', 'Transplant admission', 'claim'],
               [[2024, 2], 'C90.01', 'Remission · start lenalidomide maintenance', 'prob'], [[2025, 1], 'C90.01, K04.7', 'Hold Zometa for extraction', 'enc'], [[2026, 6], 'C90.02', 'Relapse (rising M-spike, new rib lesion) · add Darzalex + dex', 'enc'], [[2026, 10], 'C90.02', 'Follow-up', 'claim']],
          img: [['im-pet1', [2023, 3], 'PET/CT', 'Multiple lytic lesions (spine, pelvis, ribs)', 'Several spots of bone damage from the myeloma'],
                ['im-mri', [2023, 3], 'MRI spine', 'T8 compression fracture', 'A collapsed bone in the mid back'],
                ['im-pet2', [2024, 2], 'PET/CT', 'No FDG-avid disease (complete response)', 'No active myeloma seen'],
                ['im-pano', [2025, 1], 'Dental panoramic X-ray', 'Periapical abscess, lower left molar', 'Infected tooth, before it was pulled'],
                ['im-pet3', [2026, 6], 'PET/CT', 'New FDG-avid lesion, left 7th rib', 'A new active spot on a rib']],
          meds: [
            { name: 'Velcade (bortezomib)', group: 'Cancer treatment', route: 'Injection · clinic', src: 'med', active: false, sub: 'stopped Sep 2023', why: 'Cancer treatment, given at the clinic', relWhy: 'Medical claim J9041 with multiple myeloma',
              segs: [['vel', [2023, 4], [2023, 9], '1.3 mg/m²', 'on', { t: 'Velcade (bortezomib)', c: R, l: [['Dates', 'Apr – Sep 2023'], ['Cycles', '6 (VRd)'], ['Documented reason stopped', 'Planned end of induction']], n: '' }]] },
            { name: 'Revlimid (lenalidomide)', group: 'Cancer treatment', route: 'Oral', active: true, changed: true, sub: '10mg daily · maintenance', why: 'Cancer treatment pill; raises blood clot risk', relWhy: 'REMS prescription lists multiple myeloma in remission',
              segs: [['len1', [2023, 4], [2023, 9], '25mg days 1–21', 'on', { t: 'Lenalidomide · induction', c: G, l: [['Dates', 'Apr – Sep 2023'], ['Dose', '25mg days 1–21 of 28']], n: '' }],
                     ['len2', [2024, 2], [2026, 3], '10mg daily', 'on', { t: 'Lenalidomide · maintenance', c: G, l: [['Dates', 'Feb 2024 – Mar 2026'], ['PDC (12 mo)', '94%']], n: '' }],
                     ['lenhold', [2026, 3], [2026, 4], '', 'gap', { t: 'Lenalidomide held', c: GR, l: [['Dates', 'Mar 4 – Apr 2, 2026'], ['Documented reason', 'Pneumonia, ANC 0.8 (discharge summary)']], n: '' }],
                     ['len3', [2026, 4], null, '10mg daily (DRd)', 'on', { t: 'Lenalidomide · restarted', c: G, l: [['Restarted', 'Apr 2026']], n: '' }]] },
            { name: 'Dexamethasone', group: 'Cancer treatment', route: 'Oral', active: true, changed: true, sub: '20mg weekly', why: 'Steroid that works with the cancer medications', relWhy: 'Part of the documented VRd / DRd regimen',
              segs: [['dex1', [2023, 4], [2023, 9], '40mg weekly', 'on', { t: 'Dexamethasone · induction', c: G, l: [['Dates', 'Apr – Sep 2023']], n: '' }], ['dex2', [2026, 7], null, '20mg weekly', 'on', { t: 'Dexamethasone · DRd', c: G, l: [['Start', 'Jul 2026']], n: '' }]] },
            { name: 'Darzalex Faspro (daratumumab)', group: 'Cancer treatment', route: 'Injection · clinic', src: 'med', active: true, changed: true, sub: 'since Jul 2026', why: 'Cancer treatment shot, given at the clinic', relWhy: 'Medical claim J9144 with multiple myeloma in relapse',
              adm: weekly(2026, 7, 6, 8).concat([[2026, 9, 14, 9], [2026, 9, 28, 10], [2026, 10, 12, 11], [2026, 10, 26, 12], [2026, 11, 9, 13], [2026, 11, 23, 14]]).map((a) => [a[0], a[1], a[2], 'Dose ' + a[3] + ' · 1,800mg SC']),
              segs: [['dara', [2026, 7], null, '1,800mg SC', 'on', { t: 'Darzalex Faspro', c: G, l: [['Start', 'Jul 6, 2026'], ['Given', '14 doses (weekly × 8, then every 2 weeks)']], n: 'Each tick is one dose given in clinic (from the administration record).' }]] },
            { name: 'Melphalan (transplant)', group: 'Cancer treatment', route: 'IV · hospital', src: 'hosp', active: false, sub: 'one dose, Nov 2023', why: 'High-dose chemo before the stem cell transplant', relWhy: 'Transplant admission for multiple myeloma',
              adm: [[2023, 11, 6, 'Melphalan 200 mg/m² IV (inpatient)']],
              segs: [['mel', [2023, 11], [2023, 12], '', 'on', { t: 'Melphalan 200 mg/m² IV', c: R, l: [['Given', 'Nov 6, 2023, inpatient']], n: 'Shows only on the hospital claim, not as a pharmacy fill.' }]] },
            { name: 'Zometa (zoledronic acid)', group: 'Bone health', route: 'IV · clinic', src: 'med', active: true, sub: '4mg IV every 12 wks', why: 'Strengthens bones damaged by myeloma', relWhy: 'Medical claim J3489 with multiple myeloma',
              adm: [[2025, 4, 21, 'Dose after hold'], [2025, 7, 14, 'Every 12 weeks'], [2025, 10, 6, 'Every 12 weeks'], [2025, 12, 29, 'Every 12 weeks'], [2026, 3, 23, 'Every 12 weeks'], [2026, 6, 15, 'Every 12 weeks'], [2026, 9, 30, 'Every 12 weeks (delayed 3 weeks)']],
              segs: [['zom1', [2023, 4], [2025, 1], '4mg IV every 4 wks', 'on', { t: 'Zometa every 4 weeks', c: G, l: [['Dates', 'Apr 2023 – Jan 2025'], ['Doses', '20']], n: '' }],
                     ['zomhold', [2025, 1], [2025, 4], '', 'gap', { t: 'Zometa held', c: GR, l: [['Dates', 'Jan – Apr 2025'], ['Documented reason', 'Tooth extraction; jaw bone risk (oncology note)']], n: '' }],
                     ['zom2', [2025, 4], null, '4mg every 12 wks', 'on', { t: 'Zometa every 12 weeks', c: G, l: [['Restarted', 'Apr 2025 after dental clearance'], ['Last dose', 'Sep 30, 2026'], ['Next due', 'Dec 23, 2026']], n: '' }]],
              marks: [['zomnote', [2025, 1], { t: 'Clinician note', c: 'var(--text)', l: [['Added by', 'Maria Torres, PharmD'], ['Added', 'Jan 14, 2025 · 9:20 AM CT']], n: '"Zometa held per oncology until 8 weeks after extraction and dental clearance."' }]] },
            { name: 'Calcium + vitamin D', group: 'Bone health', route: 'Oral · OTC', active: true, sub: '600mg/800 units BID · OTC', why: 'Supports bones', rel: 'sug', relWhy: 'App suggestion: patient-reported. The patient didn’t say which condition it’s for.',
              man: { by: 'Patient' }, segs: [['cald', [2023, 4], null, '600mg / 800 units BID', 'man', { t: 'Calcium + vitamin D (patient-reported)', c: G, l: [['Source', 'Over the counter'], ['Added by', 'Patient'], ['Added', 'Apr 10, 2023 · 4:30 PM']], n: 'Not in claims. Reported by patient.' }]] },
            { name: 'Apixaban (Eliquis)', group: 'Clot prevention', route: 'Oral', active: false, sub: 'no fills since Jun 2025', why: 'Blood thinner', rel: 'sug', relWhy: 'App suggestion: shown here because lenalidomide raises clot risk. The prescription lists DVT, not myeloma.',
              segs: [['apx1', [2023, 9], [2024, 3], '5mg BID', 'on', { t: 'Apixaban 5mg BID', c: R, l: [['Dates', 'Sep 2023 – Mar 2024'], ['Documented reason', 'DVT, Sep 2023']], n: '' }],
                     ['apx2', [2024, 3], [2025, 6], '2.5mg BID', 'on', { t: 'Apixaban 2.5mg BID', c: R, l: [['Dates', 'Mar 2024 – Jun 2025'], ['Last fill', 'Jun 2, 2025 · 30 days'], ['Documented reason stopped', 'None found']], n: '' }]] },
            { name: 'Aspirin', group: 'Clot prevention', route: 'Oral · OTC', active: true, sub: '81mg daily · OTC', why: 'Mild blood thinner', rel: 'unk', relWhy: 'Relationship unknown: patient-reported. No prescriber has documented why.',
              man: { by: 'Patient' }, segs: [['asa', [2025, 7], null, '81mg daily', 'man', { t: 'Aspirin 81mg (patient-reported)', c: G, l: [['Source', 'Over the counter'], ['Started', 'About Jul 2025 (approximate)'], ['Added by', 'Patient'], ['Added', 'Sep 18, 2025 · 8:02 PM']], n: 'Patient says: “I take a baby aspirin every day instead. My sister told me to.”' }]] },
            { name: 'Acyclovir', group: 'Infection prevention', route: 'Oral', active: true, sub: '400mg BID', why: 'Prevents shingles and other virus flares', relWhy: 'Oncology order set: “antiviral prophylaxis with bortezomib/daratumumab”',
              segs: [['acy1', [2023, 4], [2024, 9], '400mg BID', 'on', { t: 'Acyclovir', c: G, l: [['Dates', 'Apr 2023 – Sep 2024']], n: '' }],
                     ['acygap', [2024, 9], [2024, 11], '', 'gap', { t: 'No pharmacy record for these dates', c: GR, l: [['Dates', 'Sep 3 – Nov 1, 2024'], ['Length', '59 days']], n: '' }],
                     ['acy2', [2024, 11], null, '400mg BID', 'on', { t: 'Acyclovir · restarted', c: G, l: [['Restarted', 'Nov 2024']], n: '' }]] },
            { name: 'Levofloxacin', group: 'Infection prevention', route: 'Oral', active: false, sub: '12 wks with induction', why: 'Antibiotic to prevent infection', relWhy: 'Oncology order set (induction)', segs: [['levo', [2023, 4], [2023, 7], '500mg daily', 'on', { t: 'Levofloxacin', c: R, l: [['Dates', 'Apr – Jul 2023']], n: '' }]] },
            { name: 'Bactrim DS', group: 'Infection prevention', route: 'Oral', active: false, sub: 'M/W/F after transplant', why: 'Antibiotic to prevent pneumonia (PJP)', relWhy: 'Transplant discharge med list', segs: [['smx', [2023, 11], [2024, 5], '1 tab M/W/F', 'on', { t: 'Bactrim DS', c: R, l: [['Dates', 'Nov 2023 – May 2024']], n: '' }]] }
          ],
          stable: [['Ondansetron', '8mg as needed', [2023, 4], 'For nausea', 'Supportive', 'sug', 'App suggestion: started with chemo. The prescription has no indication.']] },
        { key: 'dvt', name: 'Personal history of deep vein thrombosis (DVT)', code: 'Z86.718', summary: 'Clot Sep 2023 · apixaban Sep 2023 – Jun 2025', plain: 'You had a blood clot in your left leg in 2023.',
          flags: [], who: 'ER, then oncology', status: { v: null, from: 'Medical claims only' }, onset: 'Sep 2023 (ER visit)', docLabs: [],
          dx: [[[2023, 9], 'I82.412', 'ER: left popliteal DVT', 'claim', true], [[2024, 3], 'Z86.718', 'History of DVT · apixaban lowered to 2.5mg', 'claim']],
          img: [['im-dop', [2023, 9], 'Leg ultrasound (Doppler)', 'Occlusive thrombus, left popliteal vein', 'A clot in the vein behind the left knee']],
          meds: [{ name: 'Apixaban (Eliquis)', ref: true, rel: 'doc', relWhy: 'Prescription lists acute DVT, left leg' }], stable: [] },
        { key: 'htn', name: 'Essential hypertension', code: 'I10', summary: 'Since 2016 · 1 med, no changes', plain: 'High blood pressure. 1 medication.',
          flags: [], who: 'Primary care · Dr. Fox', status: { v: 'confirmed', from: 'Problem list', by: 'Dr. Fox', date: 'Jun 2016' }, onset: 'Not recorded', docLabs: [],
          dx: [[[2016, 6], 'I10', 'High blood pressure first coded', 'prob', true], [[2024, 6], 'I10', 'Annual visit', 'claim']], img: [], meds: [],
          stable: [['Amlodipine', '5mg daily', [2016, 6], 'Lowers blood pressure', '', 'doc', 'e-Prescription lists essential hypertension']] }
      ],
      labs: [
        { key: 'mspike', name: 'M-spike', unit: 'g/dL', hi: 0, ref: 'none detected', vals: [[2023,3,3.2],[2023,6,1.4],[2023,9,0.6],[2024,2,0],[2024,8,0],[2025,2,0],[2025,8,0.1],[2026,2,0.3],[2026,5,0.6],[2026,8,0.4],[2026,11,0.2]] },
        { key: 'ca', name: 'Calcium', unit: 'mg/dL', lo: 8.5, hi: 10.2, ref: '8.5–10.2', vals: [[2023,3,11.4],[2023,4,10.1],[2023,9,9.4],[2024,6,9.3],[2025,1,8.3],[2025,6,9.1],[2026,6,9.6],[2026,11,9.4]] },
        { key: 'cr', name: 'Creatinine', unit: 'mg/dL', hi: 1.3, ref: '0.7–1.3', vals: [[2023,3,1.6],[2023,6,1.2],[2023,11,1.4],[2024,6,1.1],[2025,6,1.1],[2026,3,1.5],[2026,6,1.2],[2026,11,1.1]] },
        { key: 'plt', name: 'Platelets', unit: 'K/µL', lo: 150, ref: '150–400', vals: [[2023,3,168],[2023,11,22],[2024,1,98],[2024,6,141],[2025,6,152],[2026,3,118],[2026,8,104],[2026,11,112]] },
        { key: 'anc', name: 'ANC', unit: 'K/µL', lo: 1.5, ref: '1.5–8.0', vals: [[2023,3,2.8],[2023,11,0.1],[2024,1,1.2],[2024,6,1.9],[2025,6,2.1],[2026,3,0.8],[2026,8,1.4],[2026,11,1.6]] }
      ],
      rel: { mm: ['mspike', 'ca', 'cr', 'plt', 'anc'], dvt: ['plt'], htn: ['cr'] },
      reports: [['rp-m1', 'mm', [2022, 12], 'Symptom', 'Back pain for months before I was diagnosed.', true],
                ['rp-m2', 'mm', [2025, 1], 'Outside care', 'Tooth pulled at my own dentist in January 2025.', false]],
      reviews: [
        { id: 'rv-len', ref: 'med:Revlimid (lenalidomide)', title: 'On lenalidomide with no prescribed anticoagulant since Jun 2025', ptitle: 'You take lenalidomide, which raises clot risk. We don’t see a prescribed blood thinner since June 2025', conds: ['mm', 'dvt'], source: 'Pharmacy claims (apixaban last fill Jun 2, 2025); patient reports OTC aspirin', status: 'open',
          pChoice: '“I’m taking this differently.”', pComment: 'I take a baby aspirin every day instead. My sister told me to.', history: [sys('Jul 3, 2025', 'No anticoagulant claim for 30 days while lenalidomide is active. History of DVT.'), pat('Sep 18, 2025 · 8:02 PM', '“I’m taking this differently.” I take a baby aspirin every day instead. My sister told me to.')] },
        { id: 'rv-dvt', ref: 'dx:dvt', title: 'DVT history: no confirmation status from source', ptitle: 'Checking your blood clot history with your oncologist', conds: ['dvt'], source: 'Medical claims only (no problem list shared)', status: 'inrev',
          pChoice: '', pComment: '', history: [sys('Mar 10, 2024', 'Diagnosis appears on claims only. Source sent no problem-list status.'), start('Anita Patel, PharmD', 'Nov 20, 2026 · 1:10 PM', 'Review started. Requested problem list from oncology.')] },
        { id: 'rv-acy', ref: 'med:Acyclovir', title: 'Acyclovir gap Sep–Nov 2024, shingles during gap', ptitle: 'A gap in acyclovir in 2024', conds: ['mm'], source: 'Pharmacy claims + urgent care claim', status: 'done',
          pChoice: '“I stopped taking this.”', pComment: 'I ran out while I was traveling.', history: [sys('Oct 3, 2024', 'No acyclovir claim for 30 days during myeloma treatment.'), pat('Oct 20, 2024 · 5:00 PM', '“I stopped taking this.” I ran out while I was traveling.'), rvw('Maria Torres, PharmD', 'Nov 4, 2024 · 2:15 PM', 'Reviewed acyclovir entry. Restarted Nov 1. Set up auto-refill and 90-day supply.', 'Explained to patient, resolved')] }
      ]
    };

    const pc = {
      name: 'Gerald W. · 74', label: 'Gerald W. (prostate cancer)', since: 2012,
      chips: ['3 conditions', '4 active meds · 14 in history', 'Records back to 2012'],
      open: { pc: true }, labsBy: { pc: ['psa', 'testo'], bone: [], htn: [] },
      q2: { meds: ['Docetaxel', 'Pluvicto (lutetium-177)', 'Lupron Depot (leuprolide)'], labs: ['psa', 'testo'], from: MI(2024, 9) },
      views: [{ id: 'v-p1', name: 'ADT and bone health', sel: ['cond:bone', 'med:Lupron Depot (leuprolide)', 'med:Eligard (leuprolide)', 'med:Xgeva (denosumab)', 'med:Calcium + vitamin D', 'lab:testo', 'lab:cap', 'img:im-dexa1', 'img:im-dexa2', 'enc:uc', 'rep:all'], from: MI(2021, 6), to: MI(2026, 12) }],
      acute: [
        { id: 'uc-uti2', type: 'uc', name: 'UTI', code: 'N39.0', at: [2022, 6], stay: 'Urgent care', more: 'Cephalexin 7 days', rel: {} },
        { id: 'uc-fall', type: 'uc', name: 'Fall, right hip pain', code: 'W19.XXXA, M25.551', at: [2024, 8], stay: 'Urgent care', more: 'X-ray: no fracture', rel: { bone: ['sug', 'App suggestion: fall with osteoporosis on file. Not documented as related.'] } },
        { id: 'ev-fn', type: 'hosp', name: 'Fever with low white count (neutropenic fever)', code: 'D70.1, R50.81', at: [2025, 2], stay: '4 days', more: 'During docetaxel cycle 2. Dose reduced 20%, Neulasta added', rel: { pc: ['doc', 'Discharge summary: neutropenia from docetaxel'] } }
      ],
      conds: [
        { key: 'pc', name: 'Prostate cancer with bone metastases', code: 'C61, C79.51', summary: 'Diagnosed Aug 2021 · castration-resistant since Nov 2024 · on Lupron', plain: 'Prostate cancer that has spread to the bones. On hormone shots (Lupron).',
          flags: ['PSA rising', 'Testosterone 138'], who: 'Oncology · Dr. Haddad', status: { v: 'confirmed', from: 'Problem list', by: 'Dr. Haddad', date: 'Aug 2021' }, onset: 'Urinary symptoms from about early 2021 (patient report)', docLabs: ['psa', 'testo'],
          groups: ['Hormone therapy (ADT)', 'Other cancer treatment', 'Bone health', 'Supportive'],
          dx: [[[2021, 8], 'C61', 'Biopsy Gleason 4+4 · first diagnosed', 'enc', true], [[2021, 9], 'C61, C79.51', 'Bone scan: spine and pelvis spread', 'prob'], [[2024, 11], 'C61, C79.51, Z19.2', 'Rising PSA on abiraterone · castration-resistant', 'enc'],
               [[2025, 7], 'C61, C79.51', 'PSMA PET positive · start Pluvicto', 'claim'], [[2026, 6], 'C61, C79.51', 'Follow-up', 'claim']],
          img: [['im-bs1', [2021, 9], 'Bone scan', 'Metastases: T-L spine, pelvis', 'Cancer spots in the spine and pelvis'], ['im-ct1', [2021, 9], 'CT chest/abdomen/pelvis', 'Pelvic lymphadenopathy', 'Some swollen lymph nodes in the pelvis'],
                ['im-bs2', [2024, 11], 'Bone scan', 'New lesions: right 6th rib, left femur', 'New cancer spots in a rib and the thigh bone'],
                ['im-psma1', [2025, 7], 'PSMA PET/CT', 'PSMA-avid bone and nodal disease', 'Scan shows the cancer should respond to Pluvicto'], ['im-psma2', [2026, 2], 'PSMA PET/CT', 'Partial response', 'The cancer spots shrank']],
          meds: [
            { name: 'Bicalutamide', group: 'Hormone therapy (ADT)', route: 'Oral', active: false, sub: '4 wks to block flare', why: 'Blocks testosterone surge when Eligard started', relWhy: 'e-Prescription lists prostate cancer', segs: [['bic', [2021, 9], [2021, 10], '50mg daily', 'on', { t: 'Bicalutamide', c: R, l: [['Dates', 'Sep – Oct 2021']], n: '' }]] },
            { name: 'Eligard (leuprolide)', group: 'Hormone therapy (ADT)', route: 'Injection · clinic', src: 'med', active: false, sub: 'switched Mar 2024', why: 'Hormone shot that lowers testosterone', relWhy: 'Medical claim J9217 with prostate cancer',
              adm: [[2021, 9, 20, 'Injection 1'], [2022, 3, 21, 'Injection 2'], [2022, 9, 19, 'Injection 3'], [2023, 3, 20, 'Injection 4'], [2023, 9, 18, 'Injection 5']].map((a) => [a[0], a[1], a[2], a[3] + ' · 45mg']),
              segs: [['elig', [2021, 9], [2024, 3], '45mg every 6 mo', 'on', { t: 'Eligard', c: R, l: [['Dates', 'Sep 2021 – Mar 2024'], ['Injections', '5'], ['Documented reason stopped', 'Formulary switch to Lupron Depot']], n: '' }]] },
            { name: 'Lupron Depot (leuprolide)', group: 'Hormone therapy (ADT)', route: 'Injection · clinic', src: 'med', active: true, changed: true, sub: 'last shot Jun 2026 · overdue', why: 'Hormone shot that lowers testosterone', relWhy: 'Medical claim J1950 with prostate cancer',
              adm: [[2024, 3, 18], [2024, 6, 17], [2024, 9, 16], [2024, 12, 16], [2025, 3, 17], [2025, 6, 16], [2025, 9, 15], [2025, 12, 15], [2026, 3, 16], [2026, 6, 10]].map((a, i) => [a[0], a[1], a[2], 'Injection ' + (i + 1) + ' · 22.5mg']),
              segs: [['lup', [2024, 3], [2026, 9], '22.5mg every 3 mo', 'on', { t: 'Lupron Depot', c: G, l: [['Start', 'Mar 2024'], ['Last injection claim', 'Jun 10, 2026'], ['Next was due', 'Sep 10, 2026']], n: '' }],
                     ['lupgap', [2026, 9], null, '', 'gap', { t: 'No injection claim since Jun 2026', c: GR, l: [['Was due', 'Sep 10, 2026'], ['Overdue by', 'about 3 months']], n: 'Could be given somewhere else or billed differently. Confirm with the patient.' }]] },
            { name: 'Abiraterone + prednisone', group: 'Other cancer treatment', route: 'Oral', active: false, sub: 'stopped Nov 2024 (progression)', why: 'Cancer pill that blocks hormone production', relWhy: 'Prior authorization lists prostate cancer with bone metastases',
              segs: [['abi', [2021, 10], [2024, 11], '1000mg + pred 5mg', 'on', { t: 'Abiraterone + prednisone', c: R, l: [['Dates', 'Oct 2021 – Nov 2024'], ['Documented reason stopped', 'Rising PSA, new bone lesions (oncology note)']], n: '' }]] },
            { name: 'Docetaxel', group: 'Other cancer treatment', route: 'IV · clinic', src: 'med', active: false, sub: '6 cycles, Jan–May 2025', why: 'IV chemotherapy', relWhy: 'Medical claim J9171 with prostate cancer',
              adm: [[2025, 1, 6, 'Cycle 1 · 75 mg/m²'], [2025, 1, 27, 'Cycle 2 · 75 mg/m²'], [2025, 2, 24, 'Cycle 3 · 60 mg/m² (−20%, delayed 1 wk)'], [2025, 3, 17, 'Cycle 4 · 60 mg/m²'], [2025, 4, 7, 'Cycle 5 · 60 mg/m²'], [2025, 4, 28, 'Cycle 6 · 60 mg/m²']],
              segs: [['doc', [2025, 1], [2025, 6], '75 → 60 mg/m²', 'on', { t: 'Docetaxel', c: R, l: [['Cycles', '6 (Jan 6 – Apr 28, 2025)'], ['Documented dose change', 'Reduced 20% after neutropenic fever']], n: 'Each tick is one infusion (from the administration record).' }]] },
            { name: 'Pluvicto (lutetium-177)', group: 'Other cancer treatment', route: 'IV · clinic', src: 'med', active: false, sub: '6 doses, Aug 2025 – Jan 2026', why: 'Targeted radiation medicine by IV', relWhy: 'Medical claim A9607 with prostate cancer',
              adm: [[2025, 8, 4], [2025, 9, 15], [2025, 10, 27], [2025, 12, 8], [2026, 1, 19]].map((a, i) => [a[0], a[1], a[2], 'Dose ' + (i + 1) + ' · 7.4 GBq']),
              segs: [['plu', [2025, 8], [2026, 2], '7.4 GBq every 6 wks', 'on', { t: 'Pluvicto', c: R, l: [['Doses given', '5 of 6 planned'], ['Documented reason stopped early', 'Platelets low (oncology note)']], n: '' }]] },
            { name: 'Xgeva (denosumab)', group: 'Bone health', route: 'Injection · clinic', src: 'med', active: false, sub: 'stopped Feb 2024', why: 'Protects bones from cancer damage', relWhy: 'Medical claim J0897 with bone metastases',
              segs: [['xg', [2021, 10], [2024, 2], '120mg every 4 wks', 'on', { t: 'Xgeva', c: R, l: [['Dates', 'Oct 2021 – Feb 2024'], ['Documented reason stopped', 'None found']], n: 'No bone agent claims after Feb 2024.' }]] },
            { name: 'Calcium + vitamin D', group: 'Bone health', route: 'Oral · OTC', active: true, sub: 'daily · OTC', why: 'Supports bones', rel: 'unk', relWhy: 'Relationship unknown: patient-reported, no condition given.',
              man: { by: 'Patient' }, segs: [['cald2', [2021, 10], null, '1 tab daily', 'man', { t: 'Calcium + vitamin D (patient-reported)', c: G, l: [['Source', 'Over the counter'], ['Added by', 'Patient'], ['Added', 'Oct 30, 2021 · 10:12 AM']], n: 'Not in claims. Reported by patient.' }]] },
            { name: 'Neulasta (pegfilgrastim)', group: 'Supportive', route: 'Injection · clinic', src: 'med', active: false, sub: 'cycles 3–6 of docetaxel', why: 'Boosts white blood cells after chemo', relWhy: 'Medical claim with prostate cancer and a history of neutropenia from chemo', segs: [['neu', [2025, 2], [2025, 5], '6mg after each cycle', 'on', { t: 'Neulasta', c: R, l: [['Dates', 'Feb – Apr 2025']], n: '' }]] }
          ], stable: [] },
        { key: 'bone', name: 'Age-related osteoporosis', code: 'M81.0', summary: 'Osteopenia 2022 → osteoporosis 2024 · no bone medicine since Feb 2024', plain: 'Thinning bones, which hormone shots can cause.',
          flags: [], who: 'Primary care · Dr. Lee', status: { v: 'confirmed', from: 'Problem list', by: 'Dr. Lee', date: 'Jan 2024' }, onset: 'Not recorded', docLabs: [],
          dx: [[[2022, 1], 'M85.80', 'DEXA: osteopenia (T −2.1)', 'enc', true], [[2024, 1], 'M81.0', 'DEXA: osteoporosis (T −2.6)', 'prob']],
          img: [['im-dexa1', [2022, 1], 'DEXA scan', 'Osteopenia, lowest T-score −2.1 (hip)', 'Bones a little thin'], ['im-dexa2', [2024, 1], 'DEXA scan', 'Osteoporosis, lowest T-score −2.6 (hip)', 'Bones thin enough to break more easily'], ['im-hipx', [2024, 8], 'Hip X-ray (urgent care)', 'No fracture', 'No broken bone']],
          meds: [{ name: 'Xgeva (denosumab)', ref: true, rel: 'sug', relWhy: 'App suggestion: denosumab also treats osteoporosis, but these claims list bone metastases, not osteoporosis.' }], stable: [] },
        { key: 'htn', name: 'Essential hypertension', code: 'I10', summary: 'Since 2012 · 1 med, no changes', plain: 'High blood pressure. 1 medication.',
          flags: [], who: 'Primary care · Dr. Lee', status: { v: 'confirmed', from: 'Problem list', by: 'Dr. Lee', date: 'May 2012' }, onset: 'Not recorded', docLabs: [],
          dx: [[[2012, 5], 'I10', 'First coded', 'prob', true], [[2025, 9], 'I10', 'Annual visit', 'claim']], img: [], meds: [],
          stable: [['Amlodipine', '10mg daily', [2016, 3], 'Lowers blood pressure', '', 'doc', 'e-Prescription lists essential hypertension']] }
      ],
      labs: [
        { key: 'psa', name: 'PSA', unit: 'ng/mL', hi: 4, ref: 'under 4', vals: [[2021,8,148],[2021,12,12.4],[2022,6,0.8],[2023,1,0.4],[2023,9,0.6],[2024,5,2.1],[2024,9,6.8],[2024,11,14.2],[2025,3,9.1],[2025,6,4.4],[2025,10,2.9],[2026,1,1.2],[2026,6,1.8],[2026,11,5.6]] },
        { key: 'testo', name: 'Testosterone', unit: 'ng/dL', hi: 50, ref: 'castrate: under 50', vals: [[2021,8,412],[2021,12,22],[2022,6,14],[2023,6,18],[2024,6,24],[2025,6,19],[2026,6,21],[2026,11,138]] },
        { key: 'alp', name: 'Alk phos', unit: 'U/L', hi: 120, ref: '40–120', vals: [[2021,9,310],[2022,6,98],[2023,6,104],[2024,11,188],[2025,6,140],[2026,1,112],[2026,11,160]] },
        { key: 'cap', name: 'Calcium', unit: 'mg/dL', lo: 8.5, hi: 10.2, ref: '8.5–10.2', vals: [[2021,9,9.6],[2022,6,9.2],[2023,6,8.9],[2024,1,8.1],[2024,6,9.0],[2025,6,9.3],[2026,6,9.4]] },
        { key: 'hgb', name: 'Hemoglobin', unit: 'g/dL', lo: 13.5, ref: '13.5–17.5', vals: [[2021,9,13.1],[2023,6,12.4],[2025,2,9.8],[2025,6,10.9],[2026,6,11.8]] }
      ],
      rel: { pc: ['psa', 'testo', 'alp', 'hgb'], bone: ['cap', 'alp'], htn: [] },
      reports: [['rp-p1', 'pc', [2026, 8], 'Outside care', 'Moved to my daughter’s in Austin in August. Haven’t found a new urologist yet.', true]],
      reviews: [
        { id: 'rv-lup', ref: 'med:Lupron Depot (leuprolide)', title: 'ADT overdue: no Lupron claim since Jun 2026; testosterone 138', ptitle: 'Your Lupron shot looks overdue. The last one we see is June 2026', conds: ['pc'], source: 'Medical claims (last injection Jun 10, 2026); testosterone 138 ng/dL (Nov 2026)', status: 'open',
          pChoice: '', pComment: 'Moved to Austin in August, haven’t found a new urologist.', history: [sys('Oct 10, 2026', 'No ADT injection claim 30 days after due date.'), pat('Oct 22, 2026 · 7:30 PM', 'Moved to my daughter’s in Austin in August. Haven’t found a new urologist yet.')] },
        { id: 'rv-xg', ref: 'med:Xgeva (denosumab)', title: 'Bone metastases + osteoporosis on ADT, no bone agent since Feb 2024', ptitle: 'Your bone-protecting shots stopped in February 2024', conds: ['pc', 'bone'], source: 'Medical claims (last Xgeva Feb 2024); DEXA Jan 2024 T −2.6', status: 'open',
          pChoice: '“I don’t remember being told this.”', pComment: 'Nobody told me why the shots stopped.', history: [sys('Mar 15, 2024', 'Bone agent stopped with bone metastases and osteoporosis on file.'), pat('Nov 2, 2026 · 3:05 PM', '“I don’t remember being told this.” Nobody told me why the shots stopped.')] },
        { id: 'rv-abi', ref: 'med:Abiraterone + prednisone', title: 'Taking abiraterone with breakfast', ptitle: 'How you take abiraterone', conds: ['pc'], source: 'Patient report', status: 'done',
          pChoice: '“I’m taking this differently.”', pComment: 'I take it with breakfast so it doesn’t upset my stomach.', history: [pat('Jun 3, 2022 · 8:10 AM', '“I’m taking this differently.” I take it with breakfast so it doesn’t upset my stomach.'),
            rvw('Maria Torres, PharmD', 'Jun 6, 2022 · 10:30 AM', 'Reviewed abiraterone entry. Counseled: take on an empty stomach (1 hour before or 2 hours after food). Patient agreed.', 'Explained to patient, resolved')] }
      ]
    };

    const traAdm = q3w(2025, 3, 10, 18, [9, 10]).map((a) => [a[0], a[1], a[2], 'Dose ' + a[3] + ' · ' + (a[3] === 1 ? '8 mg/kg load' : '6 mg/kg')]);
    const bc = {
      name: 'Linda K. · 58', label: 'Linda K. (breast cancer, chemo + LVEF)', since: 2014,
      chips: ['2 conditions + unassigned', '4 active meds · 12 in history', 'Records back to 2014'],
      open: { bc: true, cardio: true }, labsBy: { bc: [], cardio: ['lvef'], ua: [] },
      q2: { meds: ['Trastuzumab (Herceptin)', 'Carvedilol'], labs: ['lvef'], from: MI(2024, 12) },
      views: [{ id: 'v-b1', name: 'Chemotherapy and cardiac monitoring', sel: ['med:Doxorubicin (AC)', 'med:Cyclophosphamide (AC)', 'med:Paclitaxel', 'med:Trastuzumab (Herceptin)', 'med:Pertuzumab (Perjeta)', 'med:Carvedilol', 'med:Lisinopril', 'lab:lvef', 'lab:trop', 'img:all', 'enc:hosp', 'enc:er', 'enc:uc', 'note:all', 'rep:all'], from: MI(2024, 11), to: MI(2026, 12) }],
      acute: [
        { id: 'er-fn', type: 'er', name: 'Fever after chemo (low white count)', code: 'D70.1, R50.81', at: [2025, 2], stay: 'ER', more: 'Antibiotics, sent home. AC dose 3 delayed 1 week', rel: { bc: ['doc', 'ER note: neutropenia after AC chemo'] } },
        { id: 'hs-lump', type: 'hosp', name: 'Lumpectomy + sentinel node', code: 'C50.412', at: [2025, 7], stay: '1 day', more: 'No residual cancer (pathologic complete response)', rel: { bc: ['doc', 'Surgery claim left breast cancer'] } },
        { id: 'uc-sob2', type: 'uc', name: 'Short of breath on stairs, ankle swelling', code: 'R06.02, R60.0', at: [2025, 8], stay: 'Urgent care', more: 'Referred for echo', rel: { cardio: ['sug', 'App suggestion: symptoms came 1 month before the LVEF drop. Visit had no heart code.'] } }
      ],
      conds: [
        { key: 'bc', name: 'Breast cancer, left, estrogen receptor positive', code: 'C50.412, Z17.0', summary: 'Diagnosed Nov 2024 · AC → paclitaxel + HER2 therapy · surgery Jul 2025 · on letrozole', plain: 'Breast cancer treated with chemo, targeted therapy, and surgery. Now on a hormone pill.',
          flags: ['Doxorubicin total 240 mg/m²'], who: 'Oncology · Dr. Alvarez', status: { v: 'confirmed', from: 'Problem list', by: 'Dr. Alvarez', date: 'Nov 2024' }, onset: 'Lump found about Oct 2024 (patient report)', docLabs: [],
          groups: ['Chemotherapy (IV)', 'HER2-targeted', 'Hormone therapy', 'Supportive'],
          dx: [[[2024, 11], 'C50.412, Z17.0', 'Core biopsy: invasive ductal, HER2 3+ · first diagnosed', 'enc', true], [[2025, 1], 'C50.412', 'Start AC (dose-dense)', 'enc'], [[2025, 7], 'C50.412', 'Lumpectomy · complete response', 'claim'], [[2026, 3], 'C50.412', 'Trastuzumab complete', 'enc'], [[2026, 4], 'Z17.0', 'Start letrozole', 'prob']],
          img: [['im-mammo1', [2024, 11], 'Mammogram + ultrasound', 'Left breast 2.4 cm mass, BI-RADS 5', 'A 2.4 cm lump that looked like cancer'], ['im-mri1', [2024, 12], 'Breast MRI', 'Single 2.6 cm lesion, no other disease', 'One tumor, nothing else seen'],
                ['im-ct2', [2024, 12], 'CT chest/abdomen/pelvis', 'No metastatic disease', 'No spread seen'], ['im-mri2', [2025, 6], 'Breast MRI', 'No residual enhancement', 'Tumor no longer seen after chemo'], ['im-mammo2', [2026, 6], 'Mammogram', 'Post-surgical changes, no evidence of disease', 'No sign of cancer']],
          meds: [
            { name: 'Doxorubicin (AC)', group: 'Chemotherapy (IV)', route: 'IV · clinic', src: 'med', active: false, sub: '4 doses · total 240 mg/m²', why: 'IV chemotherapy (can affect the heart)', relWhy: 'Medical claim J9000 with left breast cancer',
              adm: [[2025, 1, 6, 'Dose 1 · 60 mg/m² · running total 60'], [2025, 1, 20, 'Dose 2 · 60 mg/m² · running total 120'], [2025, 2, 10, 'Dose 3 · 60 mg/m² · running total 180 (delayed 1 wk)'], [2025, 2, 24, 'Dose 4 · 60 mg/m² · running total 240']],
              segs: [['dox', [2025, 1], [2025, 3], '60 mg/m² every 2 wks', 'on', { t: 'Doxorubicin', c: R, l: [['Doses', '4 (Jan 6 – Feb 24, 2025)'], ['Cumulative dose', '240 mg/m²'], ['Documented delay', 'Dose 3 delayed 1 week after ER visit for fever']], n: 'Each tick is one infusion from the administration record.' }]] },
            { name: 'Cyclophosphamide (AC)', group: 'Chemotherapy (IV)', route: 'IV · clinic', src: 'med', active: false, sub: '4 doses with doxorubicin', why: 'IV chemotherapy', relWhy: 'Medical claim J9070 with left breast cancer',
              adm: [[2025, 1, 6, 'Dose 1 · 600 mg/m²'], [2025, 1, 20, 'Dose 2 · 600 mg/m²'], [2025, 2, 10, 'Dose 3 · 600 mg/m² (delayed 1 wk)'], [2025, 2, 24, 'Dose 4 · 600 mg/m²']],
              segs: [['cyc', [2025, 1], [2025, 3], '600 mg/m² every 2 wks', 'on', { t: 'Cyclophosphamide', c: R, l: [['Doses', '4']], n: '' }]] },
            { name: 'Paclitaxel', group: 'Chemotherapy (IV)', route: 'IV · clinic', src: 'med', active: false, sub: 'weekly × 12', why: 'IV chemotherapy', relWhy: 'Medical claim J9267 with left breast cancer',
              adm: weekly(2025, 3, 10, 12).map((a) => [a[0], a[1], a[2], 'Week ' + a[3] + ' · 80 mg/m²']),
              segs: [['pac', [2025, 3], [2025, 6], '80 mg/m² weekly', 'on', { t: 'Paclitaxel', c: R, l: [['Doses', '12 (Mar 10 – May 26, 2025)']], n: '' }]] },
            { name: 'Trastuzumab (Herceptin)', group: 'HER2-targeted', route: 'IV · clinic', src: 'med', active: false, changed: false, sub: '16 doses · held Sep–Oct 2025', why: 'Targeted treatment for HER2+ cancer (can affect the heart)', relWhy: 'Medical claim J9355 with left breast cancer',
              adm: traAdm,
              segs: [['tra1', [2025, 3], [2025, 9], 'every 3 wks', 'on', { t: 'Trastuzumab', c: R, l: [['Dates', 'Mar 10 – Aug 25, 2025'], ['Doses', '9']], n: '' }],
                     ['trahold', [2025, 9], [2025, 11], '', 'gap', { t: 'Trastuzumab held', c: GR, l: [['Dates', 'Sep 15 – Oct 27, 2025 (2 doses held)'], ['Documented reason', 'LVEF 62% → 48% (cardio-oncology note)'], ['Resumed after', 'LVEF 55% on Nov echo']], n: '' }],
                     ['tra2', [2025, 11], [2026, 3], 'every 3 wks', 'on', { t: 'Trastuzumab · resumed', c: R, l: [['Dates', 'Oct 27, 2025 – Mar 2, 2026'], ['Doses', '7'], ['Completed', '1 year of HER2 therapy']], n: '' }]],
              marks: [['tranote', [2025, 9], { t: 'Clinician note', c: 'var(--text)', l: [['Added by', 'Maria Torres, PharmD'], ['Added', 'Sep 12, 2025 · 4:15 PM CT']], n: '"Trastuzumab held per cardio-oncology for LVEF 48%. Carvedilol + lisinopril started. Repeat echo in 6 weeks."' }]] },
            { name: 'Pertuzumab (Perjeta)', group: 'HER2-targeted', route: 'IV · clinic', src: 'med', active: false, sub: '4 doses before surgery', why: 'Targeted treatment for HER2+ cancer', relWhy: 'Medical claim J9306 with left breast cancer',
              adm: traAdm.slice(0, 4).map((a, i) => [a[0], a[1], a[2], 'Dose ' + (i + 1) + ' · ' + (i === 0 ? '840mg load' : '420mg')]),
              segs: [['per', [2025, 3], [2025, 6], 'every 3 wks', 'on', { t: 'Pertuzumab', c: R, l: [['Doses', '4 (before surgery)']], n: '' }]] },
            { name: 'Letrozole', group: 'Hormone therapy', route: 'Oral', active: true, changed: true, sub: '2.5mg daily', why: 'Hormone pill to lower the chance the cancer comes back', relWhy: 'e-Prescription lists estrogen receptor positive left breast cancer', segs: [['let', [2026, 4], null, '2.5mg daily', 'on', { t: 'Letrozole', c: G, l: [['Start', 'Apr 2026']], n: '' }]] },
            { name: 'Neulasta (pegfilgrastim)', group: 'Supportive', route: 'Injection · clinic', src: 'med', active: false, sub: 'after each AC dose', why: 'Boosts white blood cells after chemo', relWhy: 'Medical claim with left breast cancer',
              adm: [[2025, 1, 7, 'After AC dose 1'], [2025, 1, 21, 'After AC dose 2'], [2025, 2, 11, 'After AC dose 3'], [2025, 2, 25, 'After AC dose 4']],
              segs: [['neu2', [2025, 1], [2025, 3], '6mg', 'on', { t: 'Neulasta', c: R, l: [['Doses', '4']], n: '' }]] }
          ], stable: [] },
        { key: 'cardio', name: 'Cardiomyopathy due to drug (cancer treatment)', code: 'I42.7', summary: 'LVEF 62% → 48% Sep 2025 · recovered to 58% · on carvedilol + lisinopril', plain: 'Your heart’s pumping dropped during treatment and has mostly recovered.',
          flags: [], who: 'Cardio-oncology · Dr. Brooks', status: { v: 'provisional', from: 'Problem list', by: 'Dr. Brooks', date: 'Sep 2025' }, onset: 'Sep 2025 (echo)', docLabs: ['lvef'],
          dx: [[[2025, 9], 'I42.7', 'LVEF 48% · hold trastuzumab, start carvedilol + lisinopril', 'enc', true], [[2025, 11], 'I42.7', 'LVEF 55% · OK to resume trastuzumab', 'enc'], [[2026, 6], 'I42.7', 'LVEF 58%', 'claim']],
          img: [['im-e1', [2024, 12], 'Echocardiogram (baseline)', 'LVEF 62%, GLS −20%', 'Heart pumping normally (62%)'], ['im-e2', [2025, 4], 'Echocardiogram', 'LVEF 60%', 'Heart pumping normally (60%)'],
                ['im-e3', [2025, 7], 'Echocardiogram', 'LVEF 57%, GLS −17%', 'Heart pumping a little lower (57%)'], ['im-e4', [2025, 9], 'Echocardiogram', 'LVEF 48%, GLS −14%', 'Heart pumping dropped to 48%'],
                ['im-e5', [2025, 11], 'Echocardiogram', 'LVEF 55%', 'Heart pumping improved to 55%'], ['im-e6', [2026, 2], 'Echocardiogram', 'LVEF 56%', 'Heart pumping 56%'], ['im-e7', [2026, 6], 'Echocardiogram', 'LVEF 58%', 'Heart pumping 58%']],
          meds: [
            { name: 'Trastuzumab (Herceptin)', ref: true, rel: 'sug', relWhy: 'App suggestion: shown here because it was held for the LVEF drop. It is prescribed for breast cancer, not this condition.' },
            { name: 'Carvedilol', active: true, sub: '6.25mg BID', why: 'Protects the heart', relWhy: 'Cardio-oncology note lists cardiomyopathy due to drug', segs: [['carv', [2025, 9], null, '6.25mg BID', 'on', { t: 'Carvedilol', c: G, l: [['Start', 'Sep 2025'], ['Documented reason', 'LVEF drop on trastuzumab']], n: '' }]] },
            { name: 'Lisinopril', active: true, sub: '5mg daily', why: 'Protects the heart', relWhy: 'Cardio-oncology note lists cardiomyopathy due to drug', segs: [['lisb', [2025, 9], null, '5mg daily', 'on', { t: 'Lisinopril', c: G, l: [['Start', 'Sep 2025']], n: '' }]] }
          ], stable: [] },
        { key: 'ua', name: 'Not assigned to a condition', code: '', summary: 'Kept here so nothing disappears', plain: 'Medications we couldn’t match to one condition.', flags: [], who: '', status: { v: 'none' }, onset: '', docLabs: [], unassigned: true, dx: [], img: [],
          meds: [{ name: 'Lorazepam', active: true, sub: '0.5mg as needed', why: 'Indication not documented', rel: 'unk', relWhy: 'Relationship unknown: lorazepam can be used for nausea, anxiety, or sleep. The prescription doesn’t say, so the app doesn’t guess.', segs: [['lor', [2025, 1], null, '0.5mg as needed', 'on', { t: 'Lorazepam', c: G, l: [['Start', 'Jan 2025'], ['Indication on file', 'None']], n: '' }]] }], stable: [] }
      ],
      labs: [
        { key: 'lvef', name: 'Echo LVEF', unit: '%', lo: 50, ref: '50 or higher; watch a drop of 10+ points', vals: [[2024,12,62],[2025,4,60],[2025,7,57],[2025,9,48],[2025,11,55],[2026,2,56],[2026,6,58]] },
        { key: 'trop', name: 'hs-Troponin T', unit: 'ng/L', hi: 14, ref: 'under 14', vals: [[2024,12,6],[2025,3,9],[2025,7,13],[2025,9,21],[2025,11,12],[2026,2,9]] },
        { key: 'anc2', name: 'ANC', unit: 'K/µL', lo: 1.5, ref: '1.5–8.0', vals: [[2024,12,4.2],[2025,1,2.1],[2025,2,0.4],[2025,3,3.8],[2025,5,1.9],[2025,9,3.1],[2026,6,3.6]] }
      ],
      rel: { bc: ['anc2', 'lvef'], cardio: ['lvef', 'trop'], ua: [] },
      reports: [['rp-b1', 'cardio', [2025, 8], 'Symptom', 'Out of breath climbing stairs for a few weeks.', true], ['rp-b2', 'bc', [2025, 2], 'Outside care', 'Went to the ER near my sister’s house after chemo 2.', false]],
      reviews: [
        { id: 'rv-tra', ref: 'med:Trastuzumab (Herceptin)', title: 'Trastuzumab resumed after LVEF drop: cardiology clearance documented?', ptitle: 'Checking the plan for restarting Herceptin', conds: ['bc', 'cardio'], source: 'Medical claims + echo reports', status: 'done',
          pChoice: '', pComment: '', history: [sys('Oct 30, 2025', 'HER2 therapy restarted after a 14-point LVEF drop.'), rvw('Maria Torres, PharmD', 'Nov 3, 2025 · 10:00 AM', 'Reviewed trastuzumab entry. Cardio-oncology note (Oct 24) clears resumption at LVEF 55% with echo every 3 months.', 'Confirmed, no change needed')] },
        { id: 'rv-cm', ref: 'dx:cardio', title: 'Treatment-related cardiomyopathy is provisional in the source', ptitle: 'Your heart condition is listed as “still being checked”', conds: ['cardio'], source: 'Problem list (Dr. Brooks, Sep 2025): provisional', status: 'open', pChoice: '', pComment: '', history: [sys('Jun 20, 2026', 'LVEF recovered to 58%. Problem-list status still provisional.')] },
        { id: 'rv-lor', ref: 'med:Lorazepam', title: 'Lorazepam has no documented indication', ptitle: 'We don’t know what lorazepam is for', conds: ['ua'], source: 'Pharmacy claims since Jan 2025', status: 'open',
          pChoice: '“I have a question.”', pComment: 'I take it for nausea before chemo, and sometimes to sleep. Should I still take it?', history: [sys('Feb 1, 2025', 'Active med with no indication on file.'), pat('Jun 14, 2026 · 9:30 PM', '“I have a question.” I take it for nausea before chemo, and sometimes to sleep. Should I still take it?')] }
      ]
    };
    const tap = (by, when) => ({ status: 'yes', by, when, via: 'tap' });
    const shlv = (src, when) => ({ status: 'yes', by: 'Patient-shared record', when, via: 'shl', src });
    dol.conf = { Metformin: tap('Dolores M.', 'Nov 12, 2026'), Entresto: shlv('SMART Health Link · MyChart (Providence Cardiology)', 'Nov 30, 2026'), Furosemide: shlv('SMART Health Link · MyChart (Providence Cardiology)', 'Nov 30, 2026'), Atorvastatin: tap('Dolores M.', 'Nov 12, 2026') };
    dol.shl = { src: 'SMART Health Link · MyChart (Providence Primary Care)', meds: ['Jardiance', 'Ozempic', 'Carvedilol', 'Spironolactone', 'Ezetimibe', 'Sertraline', 'Trazodone'] };
    mm.conf = { 'Revlimid (lenalidomide)': tap('Raymond T.', 'Nov 2, 2026'), Acyclovir: shlv('SMART Health Link · Texas Oncology portal', 'Oct 28, 2026') };
    mm.shl = { src: 'SMART Health Link · Texas Oncology portal', meds: ['Dexamethasone', 'Amlodipine', 'Ondansetron'] };
    pc.conf = { Amlodipine: tap('Gerald W.', 'Sep 3, 2026') };
    pc.shl = { src: 'SMART Health Link · Austin primary care (new)', meds: ['Amlodipine', 'Calcium + vitamin D'] };
    bc.conf = { Letrozole: tap('Linda K.', 'Oct 15, 2026'), Carvedilol: shlv('SMART Health Link · Cardio-oncology clinic', 'Oct 15, 2026') };
    bc.shl = { src: 'SMART Health Link · Cardio-oncology clinic', meds: ['Lisinopril', 'Lorazepam'] };
    const OTC = 'None · over the counter (patient-reported)';
    // prescriber per med (FHIR MedicationRequest.requester); 'name|segId' overrides one segment
    dol.presc = { Metformin: 'Dr. Ruiz · Primary care', Glipizide: 'Dr. Ruiz · Primary care', Jardiance: 'Dr. Ruiz · Primary care', Ozempic: 'Dr. Kim · Endocrinology', 'Ozempic|oz2': 'Dr. Ruiz · Primary care (refills)',
      Lisinopril: 'Dr. Okafor · Cardiology', Entresto: 'Dr. Okafor · Cardiology', Furosemide: 'Dr. Okafor · Cardiology', Spironolactone: 'Dr. Okafor · Cardiology', Carvedilol: 'Dr. Okafor · Cardiology',
      'Sodium bicarbonate': 'Dr. Shah · Nephrology', Methotrexate: 'Dr. Bennett · Dermatology', Skyrizi: 'Dr. Bennett · Dermatology', Tremfya: 'Dr. Morales · Rheumatology',
      Atorvastatin: 'Dr. Ruiz · Primary care', Ezetimibe: 'Dr. Ruiz · Primary care', Sertraline: 'Dr. Ruiz · Primary care', Trazodone: 'Dr. Ruiz · Primary care', 'Bupropion XL': 'Dr. Ruiz · Primary care',
      Gabapentin: 'Dr. Lin · Podiatry', Prednisone: 'J. Reyes, PA-C · Urgent care', Nitrofurantoin: 'J. Reyes, PA-C · Urgent care', Cefpodoxime: 'Dr. Grant · Hospital medicine', Aspirin: 'Dr. Okafor · Cardiology', Pantoprazole: 'Dr. Ruiz · Primary care' };
    mm.presc = { 'Velcade (bortezomib)': 'Dr. Nguyen · Oncology', 'Revlimid (lenalidomide)': 'Dr. Nguyen · Oncology', Dexamethasone: 'Dr. Nguyen · Oncology', 'Darzalex Faspro (daratumumab)': 'Dr. Nguyen · Oncology',
      'Melphalan (transplant)': 'Dr. Iyer · Stem cell transplant', 'Zometa (zoledronic acid)': 'Dr. Nguyen · Oncology', 'Calcium + vitamin D': OTC, 'Apixaban (Eliquis)': 'Dr. Nguyen · Oncology', Aspirin: OTC,
      Acyclovir: 'Dr. Nguyen · Oncology', 'Acyclovir|acy2': 'Dr. Iyer · Stem cell transplant', Levofloxacin: 'Dr. Nguyen · Oncology', 'Bactrim DS': 'Dr. Iyer · Stem cell transplant', Ondansetron: 'Dr. Nguyen · Oncology', Amlodipine: 'Dr. Fox · Primary care' };
    pc.presc = { Bicalutamide: 'Dr. Price · Urology', 'Eligard (leuprolide)': 'Dr. Price · Urology', 'Lupron Depot (leuprolide)': 'Dr. Haddad · Oncology', 'Abiraterone + prednisone': 'Dr. Haddad · Oncology', Docetaxel: 'Dr. Haddad · Oncology',
      'Pluvicto (lutetium-177)': 'Dr. Sato · Nuclear medicine', 'Xgeva (denosumab)': 'Dr. Haddad · Oncology', 'Calcium + vitamin D': OTC, 'Neulasta (pegfilgrastim)': 'Dr. Haddad · Oncology', Amlodipine: 'Dr. Lee · Primary care' };
    bc.presc = { 'Doxorubicin (AC)': 'Dr. Alvarez · Oncology', 'Cyclophosphamide (AC)': 'Dr. Alvarez · Oncology', Paclitaxel: 'Dr. Alvarez · Oncology', 'Trastuzumab (Herceptin)': 'Dr. Alvarez · Oncology', 'Pertuzumab (Perjeta)': 'Dr. Alvarez · Oncology',
      Letrozole: 'Dr. Alvarez · Oncology', 'Neulasta (pegfilgrastim)': 'Dr. Alvarez · Oncology', Carvedilol: 'Dr. Brooks · Cardio-oncology', Lisinopril: 'Dr. Brooks · Cardio-oncology', Lorazepam: 'Dr. Alvarez · Oncology' };
    return { dol, bc, mm, pc };
  }

  rememberRiverbend(connected){
    const key=this.storageKey+':riverbend';
    try{
      if(connected)window.sessionStorage.setItem(key,'1');
      else window.sessionStorage.removeItem(key);
    }catch(_){ /* Keep the current connection usable if storage is blocked. */ }
  }
  async connectExample(action){
    const record=this.record;
    if(action==='confirm'&&!this.pendingSample)return;
    if(this.state.refreshing || this.state.sourceBusy || this.peer || !record?.loadExample)return;
    this.setState({sourceBusy:true,sourceError:''});
    try{
      // A saved choice still requires a fresh read and a matching patient.
      const sample=await record.loadExample();
      if(window.HTT_PRIVACY.ended || this.record!==record)return;
      if(!window.HTT_SOURCES.paired(record,sample))throw window.HTT_SOURCES.mismatch();
      if(action==='preview'){
        this.pendingSample=sample;
        this.setState({sourceBusy:false});
        return;
      }
      if(action==='confirm'&&!window.HTT_SOURCES.unchanged(this.pendingSample,sample))throw window.HTT_SOURCES.mismatch();
      this.pendingSample=null;
      await window.HTT_REMEMBER?.prepare(sample);
      if(window.HTT_PRIVACY.ended || this.record!==record)return;
      this.peer=new Component({record:sample});
      this.peer.owner=this;
      this.peer.peer=this;
      this.peer.__host=this.__host;
      this.peer.checkProducts();
      this.rememberRiverbend(true);
      this.setState({sourceBusy:false,otherSel:{}});
    }catch(e){
      this.pendingSample=null;
      if(e.identityMismatch)this.rememberRiverbend(false);
      if(!window.HTT_PRIVACY.ended)this.setState({sourceBusy:false,sourceError:(e.identityMismatch?e.message:'We couldn’t check the clinic’s records. Please try again.')+' Riverbend Clinic was not connected.'});
    }
  }
  unlinkForIdentity(message){
    const host=this.owner||this;
    host.rememberRiverbend(false);
    host.peer=null;
    host.showOther=false;
    host.pendingSample=null;
    host.setState({sTopic:'sources',sDet:null,shareOpen:false,healthLink:'',healthLinkBusy:false,
      otherSel:{},sourceBusy:false,refreshing:false,sourceError:message+' Riverbend Clinic is disconnected. No new link was created.'});
  }
  async refreshRecords() {
    const previous=this.record;
    if(!previous?.reload || this.state.refreshing || this.state.healthLinkBusy || this.state.sourceBusy || this.state.healthLink)return;
    this.setState({refreshing:true,refreshMessage:''});
    let timer;
    try {
      const next=await Promise.race([previous.reload(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Refresh timed out')),30000);
      })]);
      if(window.HTT_PRIVACY.ended || this.record!==previous)return;
      if((this.peer || previous.verifyPatient) && !window.HTT_SOURCES.unchanged(previous,next))
        throw window.HTT_SOURCES.mismatch();
      this.pendingSample=null;
      // Replace a snapshot atomically. Never date a mixture of old and new sections as fresh.
      if(next.storageId!==previous.storageId || next.shareIdentity.birthDate!==previous.shareIdentity.birthDate ||
        next.shareIdentity.synthetic!==previous.shareIdentity.synthetic || !!next.loadExample!==!!previous.loadExample ||
        next.noSections || next.unavailable.some(t=>!previous.unavailable.includes(t)))throw Error('Incomplete update');
      await window.HTT_REMEMBER?.prepare(next);
      if(window.HTT_PRIVACY.ended || this.record!==previous)return;
      const state=this.state, fresh=new Component({record:next,refresh:true});
      const meds=record=>new Map(record.patientData.conds.flatMap(c=>c.meds.filter(m=>!m.ref).map(m=>[m.name,window.HTT_REMEMBER.signature(m)])));
      const before=meds(previous),after=meds(next);
      const unchanged=name=>before.get(name)===after.get(name);
      const keep=obj=>Object.fromEntries(Object.entries(obj).filter(([name])=>unchanged(name)));
      const conf=keep(state.conf.dol),pedit=keep(state.pedit.dol);
      const localAllergies=state.allergies.dol.filter(a=>!previous.allergies.some(old=>old.id===a.id));
      const allergies=next.allergies.concat(localAllergies);
      const reviews=Object.entries(state.allergyReviews?.dol||{});
      const oldAllergies=window.HTT_REMEMBER.index(previous)?.allergies;
      const newAllergies=window.HTT_REMEMBER.index(next)?.allergies;
      const keptReviews=reviews.filter(([id])=>oldAllergies?.get(id)===newAllergies?.get(id) && allergies.some(a=>a.id===id &&
        state.allergies.dol.some(old=>old.id===id && JSON.stringify(old)===JSON.stringify(a))));
      let replacementChanged=false;
      for(const [name,answer] of Object.entries(conf)){
        if(answer.replacedBy && !unchanged(answer.replacedBy)){
          conf[name]={...answer,replacedBy:''};
          replacementChanged=true;
        }
      }
      const changed=replacementChanged || Object.keys(conf).length!==Object.keys(state.conf.dol).length ||
        Object.keys(pedit).length!==Object.keys(state.pedit.dol).length || keptReviews.length!==reviews.length;
      if(changed && !window.confirm('Some reviewed medications or allergies changed. Refreshing will clear your answers and dose edits for those changed entries. Keep a copy of anything you need first. Continue?')){
        previous.refreshWarning='Refresh canceled. Showing earlier records. Newer changes may be missing.';
        this.setState({refreshing:false});
        return;
      }
      const cleared=new Map(state.cleared);
      for(const [name,answer] of Object.entries(state.conf.dol)){
        if(!unchanged(name)&&after.has(name))cleared.set(name,answer.when);
      }
      const open={...fresh.state.open.dol};
      for(const key of Object.keys(open))if(key in state.open.dol)open[key]=state.open.dol[key];
      const patch={
        cleared,showPast:state.showPast||!!cleared.size,refreshing:false,refreshMessage:changed?'Records updated. Review changed medications or allergies again.':'Records refreshed.',
        allergies:{...state.allergies,dol:allergies},allergyReviews:{...state.allergyReviews,dol:Object.fromEntries(keptReviews)},
        conf:{...state.conf,dol:conf},pedit:{...state.pedit,dol:pedit},labsBy:fresh.state.labsBy,open:{...state.open,dol:open},
        picked:null,sDet:null,hover:null,healthLink:'',healthLinkMessage:'',generatedAt:null,
        ...(!state.customRange && state.rTo===previous.maxMonth?{rTo:next.maxMonth,rFrom:state.rFrom+next.maxMonth-previous.maxMonth}:{})
      };
      this.record=next;
      this.D=fresh.D;
      if(!this.owner)window.HTT_RECORD=next;
      this.setState(patch);
      if(state.pid==='dol' && !next.patientData.death){
        window.HTT_VISITS.reconcile(previous.patientData,next.patientData,this.state.uAdds.dol||[],(u,link)=>{
          if(this.record!==next || window.HTT_PRIVACY.ended)return;
          const all=this.state.uAdds;
          this.setState({uAdds:{...all,dol:all.dol.map(a=>a.id===u.id?{...a,vals:{...a.vals,link}}:a)}});
        });
      }
      window.HTT_ADDITIONS.reconcile(this,previous,next);
      this.checkProducts();
    }catch(error){
      if(window.HTT_PRIVACY.ended || this.record!==previous)return;
      if(error.identityMismatch){
        if(this.owner)return this.unlinkForIdentity(error.message);
        return window.HTT_SIGN_OUT();
      }
      previous.refreshWarning='Couldn’t refresh. Showing earlier records. Newer changes may be missing.';
      this.setState({refreshing:false,refreshMessage:''});
    }finally{clearTimeout(timer);}
  }
  renderVals(sourceOnly=false) {
    if(this.showOther && !sourceOnly)return this.peer.renderVals();
    const recordSource=this.record;
    const host=this.owner || this, peer=this.peer;
    const sourceInfo=host.pendingSample?'You can choose which records to connect to Health Through Time™.':peer?'Each timeline shows one source. Switch to see the other record. Both are fictional.':'';
    const resetSource={spanChoice:null,sDet:null,shareOpen:false,otherSel:{},healthLink:'',healthLinkMessage:'',visitDraftOpen:false,confirmClearVisit:false,visitSaved:false,revOpen:false};
    const pid = this.state.pid, PT = this.D[pid], deceased = !!PT.death;
    const P = true, T = (c, p) => (P ? p : c);
    const showReviewTopics = !P;
    const topicAvailable = key => showReviewTopics || !['changed','done'].includes(key);
    // Fall back without rewriting saved answers or the original view preference.
    const view = topicAvailable(this.state.sTopic) ? this.state : {
      ...this.state, sTopic:'meds', sDet:null, rTab:'meds', revOpen:false, changed:false, revFilter:'all'
    };
    // A start date alone is not a dose edit or an answer about current use.
    const savedEdits=view.pedit[pid]||{};
    const doseEdits=Object.fromEntries(Object.entries(savedEdits).filter(([,edit])=>edit.status));
    // Display only the source medicines, without modifying saved reviews.
    const st = deceased ? {...view, conf:{}, pedit:{}, added:{[pid]:[]},
      confPop:null, editPop:null, medReviewGuide:false} : {...view,pedit:{...view.pedit,[pid]:doseEdits}};
    const MI = (y, m) => y * 12 + (m - 1);
    const MD = (y, m, d) => MI(y, m) + ((d || 1) - 1) / 31;
    const MN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const ML = (m) => { const mi = Math.floor(m); return MN[((mi % 12) + 12) % 12] + ' ' + Math.floor(mi / 12); };
    const toStr = (m) => Math.floor(m / 12) + '-' + String((m % 12) + 1).padStart(2, '0');
    const parseM = (s) => (s && /^\d{4}-\d{2}(-\d{2})?$/.test(s) ? [parseInt(s.slice(0, 4), 10), parseInt(s.slice(5, 7), 10)] : null);
    const NOWM = recordSource ? recordSource.maxMonth : MI(2026, 12);
    const rFrom = st.rFrom, rTo = Math.max(st.rTo, rFrom), SPAN = rTo - rFrom + 1;
    const pos = (m) => Math.round((m - rFrom) / SPAN * 1000) / 10;
    const inR = (m) => m >= rFrom && m < rTo + 1;
    const inDayRange=date=>!P||!st.customRange||!date||date.length<10||
      (date.slice(0,10)>=st.customRange.from&&date.slice(0,10)<=st.customRange.to);
    const hv = st.hover, det = {}, refFirst = {};
    const BLANK = this.blank();
    const narrowNow = () => { try { return window.matchMedia('(max-width: 900px)').matches; } catch (e) { return false; } };
    const pick = (id, hid) => event => {
      const mobile=narrowNow();
      const detail=det[id],kind=detail?.ref?.split(':')[0];
      const targetTopic=detail?.topic||({lab:'tests',img:'procs',med:'meds',dx:'conds',ev:'visits',
        vax:'vax',allergy:'allergies',visit:'visits',proc:'procs'})[kind];
      const close=this.state.picked===id && this.state.rTab==='details' && !mobile;
      if(mobile) this.timelineOrigin=(event?.currentTarget || document.activeElement)?.closest('.tlrow')?.id;
      this.setState({
        ...(mobile?{mTab:P&&ACUTE.some(e=>e.type==='hosp'&&e.id===id)?'timeline':'meds'}:{}), ...(P&&targetTopic?{sTopic:targetTopic,sDet:null,revOpen:false}:{}),
        medReviewGuide:false, picked:close?null:id, selectedGrouping:null,
        hover:hid || id,respSent:null,resp:{choice:'',comment:''},rTab:'details'
      });
    };
    const hover = (id, left, tip, aria) => ({ hovered: hv === id, tip, aria: aria || tip.replace(/\n/g, ', '),
      shift: left < 14 ? '0%' : left > 86 ? '-100%' : '-50%', enter: () => this.setState({ hover: id }), leave: () => this.setState({ hover: null }) });
    const putDet = (id, d, ref) => { det[id] = Object.assign({ ref }, d); if (ref && !refFirst[ref]) refFirst[ref] = id; };
    const BRICK = 'var(--visit)', UCC = 'var(--review-text)', ERC = 'var(--review-ink)';
    const on = 'background:var(--text);color:#fff;border-color:var(--text)', off = 'background:#fff;color:var(--text)';
    const stamp = () => { const d = new Date(); let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
      return MN[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + ' · ' + h + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + ap; };
    const byLabel = P ? 'Patient' : (recordSource ? 'Clinician preview' : 'Anita Patel, PharmD');
    const reviews = st.rev[pid];
    const SRC = recordSource ? {rx: 'Medication order (MedicationRequest)', med: 'Medication order (MedicationRequest)', hosp: 'Medication order (MedicationRequest)'} : { rx: 'Pharmacy claims', med: 'Medical claims (given in clinic)', hosp: 'Hospital claim (given inpatient)' };
    const DXSRC = { claim: 'Medical claim', enc: 'Encounter diagnosis (visit note)', prob: 'Problem-list entry' };
    const ENC = { hosp: ['Hospital stay', BRICK], er: ['ER visit', ERC], uc: ['Urgent care', UCC] };
    const isBuild = st.mode === 'build';

    // reviews
    const RVS = { open: { text: '⚑ Needs review', style: 'background:var(--review-bg);color:var(--review-ink);border:1.5px solid var(--review-text)', edge: 'var(--review-text)' },
      inrev: { text: '◔ In review', style: 'background:#fff;color:var(--review-ink);border:1.5px dashed var(--review-text)', edge: 'var(--review-text)' },
      done: { text: '✓ Reviewed', style: 'background:var(--page-bg);color:var(--text-2);border:1px solid var(--border)', edge: 'var(--border)' } };
    const revFor = (ref) => { const rs = reviews.filter((r) => r.ref === ref); return rs.find((r) => r.status === 'open') || rs.find((r) => r.status === 'inrev') || rs[0] || null; };
    const openRev = (id) => { this.setState({ revOpen: true, rTab: 'meds', sDet: null, mTab: 'meds', revFilter: 'all', revExp: id, rd: { response: '', outcome: 'Confirmed, no change needed' } });
    };
    const badgeFor = (ref, ctx) => { const r = revFor(ref); const key = (ctx || 'x') + '|' + ref; return r ? { show: true, text: RVS[r.status].text, style: RVS[r.status].style, aria: RVS[r.status].text.slice(2) + ': ' + r.title + '. Open the review here.',
      pick: () => this.setState({ revPop: this.state.revPop === key ? null : key, rd: { response: '', outcome: '' }, rdErr: '' }) } : { show: false, text: '', style: '', aria: '', pick: null }; };
    const CONF = st.conf[pid] || {};
    const {conflicts,brands,brandPartners=new Map(),overlaps,conflictPairs=[]}=recordSource && window.HTT_SOURCES?.medicationReview
      ? window.HTT_SOURCES.medicationReview(recordSource,peer?.record)
      : {conflicts:new Map(),brands:new Map(),overlaps:[]};
    const ingredientNames=new Set(overlaps.flatMap(g=>g.members.filter(m=>m.source===recordSource).map(m=>m.name)));
    const pname = PT.name.split(' · ')[0];
    const confText = (name) => { const c = CONF[name]; if (!c) return T('Medication use not reconciled', 'You haven’t confirmed this yet');
      if (c.status === 'yes' && needsDoseDetails(name)) return 'Quantity details needed before confirmation';
      if (c.status === 'unsure') return T('Patient not sure', 'You said you’re not sure') + ' · ' + (c.by || pname) + ' · ' + c.when;
      if (c.status === 'no') return T('Patient says not taking', 'You said you’re not taking this') + (c.detail ? ' (“' + c.detail + '”)' : '') + ' · ' + (c.by || pname) + ' · ' + c.when;
      return /\(verified at med rec\)/.test(c.by||'') ? T('Verified in clinician preview', 'Verified in clinician preview') + ' · ' + c.when : c.via === 'shl' ? T('Confirmed by patient-shared record', 'On the list you shared') + ' (' + c.src + ') · ' + c.when : T('Patient confirmed', 'You confirmed') + ' · ' + c.by + ' · ' + c.when; };
    const reviewDraft = name => ({ans:'',reason:'',detail:CONF[name]?.detail || '',replacedBy:CONF[name]?.replacedBy || ''});
    const confPopFor = (name, ctx) => {
      if (st.confPop !== ctx + '|' + name || (P && isPatientEnteredMed(name))) return { show: false };
      const who = P ? pname : byLabel + ' (verified at med rec)';
      const M = MEDS[name], c = CONF[name];
      const cur = st.cf.ans || (c && !(c.status === 'yes' && needsDoseDetails(name)) ? c.status : '');
      const saveAnswer = () => {
        if(!cur)return;
        const entry={status:cur,by:who,when:stamp(),via:'tap'};
        if(cur==='no'){
          const {detail,replacedBy}=this.state.cf;
          entry.reason='';
          entry.detail=detail.trim();
          entry.replacedBy=replacements.includes(replacedBy)?replacedBy:'';
        }
        const conf=this.state.conf;
        this.setState({conf:{...conf,[pid]:{...conf[pid],[name]:entry}},confPop:null});
      };
      const replacements=P && cur==='no' && !ingredientNames.has(name) ? MEDORDER.filter(n=>n!==name && inMedicationHistory(n)).sort() : [];
      // Timeline rows are built before fill and conflict data. Resolve once at render.
      let card;
      const answers = (P ? [['yes', '✓ Yes'], ['no', '✕ No'], ['unsure', '? Not sure']] : [['yes', '✓ Verified, taking'], ['no', '✕ Not taking'], ['unsure', '? Unable to verify']]).map(([v, label]) => ({ label, pressed: String(cur === v),
        style: cur === v ? (v === 'yes' ? 'background:var(--confirmed-text);color:#fff;border-color:var(--confirmed-text)' : v === 'no' ? 'background:var(--text-2);color:#fff;border-color:var(--text-2)' : 'background:var(--review-ink);color:#fff;border-color:var(--review-ink)') : (v === 'yes' ? 'background:#fff;color:var(--confirmed-text);border-color:var(--confirmed-text)' : v === 'no' ? 'background:#fff;color:var(--text-2);border-color:var(--med-stopped-border)' : 'background:#fff;color:var(--review-ink);border-color:var(--review-text)'),
        pick: () => this.setState({cf:{...this.state.cf,ans:v}}) }));
      return { show: true, scrollKey:'confirm|'+pid+'|'+ctx+'|'+name+(cur==='no'?'|reason':cur?'|answer':''), aria: 'Confirm ' + name, name, patient:P, clinician:!P, get card(){return card ??= reviewDetails(name);}, q: P ? 'Are you still taking this?' : 'Med rec: is the patient taking ' + name + '? Verify with the patient, caregiver, or fill history.', pname: who, editLbl: P ? 'Taking it differently? Tell us' : 'Different dose or dates? Update med history', recLbl: T('From the record:', 'From your records:'), recordSays: origOf(M), presLbl: 'Prescribed by:', presSays: presNow(name), ...(() => { const pi = peInfo(name); return { peHas: pi.has && pi.differs, peLbl: T('Patient reported', 'You reported') + (pi.when ? ' (' + pi.when + ')' : '') + ':', peSays: pi.has ? pi.youFull : '' }; })(), hasPrev: !!c, prev: c ? 'Last answer: ' + confText(name) : '',
        showReplacements:replacements.length>0, replacements,
        replacedBy:replacements.includes(st.cf.replacedBy)?st.cf.replacedBy:'',
        chooseReplacement:e=>this.setState({cf:{...this.state.cf,replacedBy:e.target.value}}),
        answers, canSave:!!cur, askReason: cur === 'no', openEdit: () => this.setState({ editPop: ctx + '|' + name, confPop: null, peErr: '', pe: peInit(name) }),
        close: () => this.setState({ confPop: null }),
        saveAnswer };
    };
    const pfd = (x) => { if (!P || !x) return x;
      let t = x.replace(/\bBID\b/g, 'twice a day').replace(/\bTID\b/g, 'three times a day').replace(/\bQID\b/g, 'four times a day').replace(/\bQHS\b/gi, 'at bedtime').replace(/\bPRN\b/g, 'as needed')
        .replace(/\bq\s?(\d+)\s?wks?\b/gi, 'every $1 weeks').replace(/\bq\s?(\d+)\s?h\b/gi, 'every $1 hours').replace(/\bq\s?(\d+)\s?d\b/gi, 'every $1 days').replace(/\bM\/W\/F\b/g, 'Mon, Wed, Fri').replace(/\bwks\b/g, 'weeks').replace(/\bSC\b/g, 'shot under the skin');
      if (!/(day|daily|week|month|hour|bedtime|needed|every|night|morning|cycle|once|twice|times|stopped|Mon, Wed)/i.test(t)) t += ' · How often: not listed';
      return t; };
    const orderText = text => P && text ? text.replace(/^(\d\d)\/(\d\d)\/(\d{4})(?= — )/gm,(_,m,d,y)=>patientDate(y+'-'+m+'-'+d)) : text;
    const origOf = (M) => { if (recordSource && M.recordText) {
        return orderText(M.recordText) + (M.sourceOrders?.length && !M.orderList && !deceased && P && !CONF[M.name] ? " · you haven't confirmed yet" : '');
      } const sg = M.segs.filter((g2) => g2[4] !== 'gap'); if (!sg.length) return pfd(M.sub); const f0 = sg[0], l0 = sg[sg.length - 1];
      return pfd(l0[3] || M.sub) + ', ' + ML(MI(f0[1][0], f0[1][1])) + ' – ' + (l0[2] ? ML(MI(l0[2][0], l0[2][1])) : 'now'); };
    const peInfo = (name) => { const M = MEDS[name], PE0 = (st.pedit[pid] || {})[name]; if (!M || !PE0) return { has: false };
      const sg = M.segs.filter((g2) => g2[4] !== 'gap'), l0 = sg[sg.length - 1], recDose = M.orderList || (l0 && l0[3]) || M.sub;
      const you = (pfd(PE0.dose) || 'Dose not given') + (PE0.status === 'stopped' ? ', not taking' + (PE0.stop ? ' (stopped ' + fmtD(PE0.stop) + ')' : '') : '') + (PE0.start ? ' · started ' + (PE0.start.length===7?'about ':'') + fmtD(PE0.start) : '');
      const differs = (PE0.dose || '') !== recDose || (PE0.status === 'active') !== !!M.active;
      return { has: true, differs, recDose: orderText(M.orderList) || pfd(recDose), recFull: origOf(M), youDose: pfd(PE0.dose) || 'Dose not given', youFull: you, when: (PE0.when || '').split(' · ')[0], by: PE0.by }; };
    const fmtD = v=>patientDate(v)||'unknown';
    const startFor=name=>deceased?'':savedEdits[name]?.start ?? MEDS[name].reportedStart ?? '';
    const saveStart=(name,start)=>{
      if(!start||start>window.HTT_ADDITIONS.today())return;
      const edits=this.state.pedit, current=edits[pid]?.[name];
      this.setState({healthLink:'',healthLinkMessage:'',
        pedit:{...edits,[pid]:{...edits[pid],[name]:{...current,start}}}});
    };
    const peInit = (name) => { const M = MEDS[name], PE0 = (st.pedit[pid] || {})[name];
      const doseEntry = window.HTT_DOSE_ENTRY;
      if (PE0) return Object.assign({}, PE0.dosage || doseEntry.parse(PE0.dose), {status: PE0.status, start: PE0.start, stop: PE0.stop});
      const sg = M.segs.filter((g2) => g2[4] !== 'gap'), f0 = sg[0], l0 = sg[sg.length - 1];
      const fields = M.reportedDosage ? Object.assign({}, M.reportedDosage) : doseEntry.parse(M.orderList ? '' : M.currentDirections || (l0 && l0[3]) || M.sub);
      if (M.orderList && !M.reportedDosage) {
        const frequencies = M.sourceOrders.filter(o=>o.context.currentEligible && o.resource.status==='active')
          .map(o=>doseEntry.parse(o.instructions).frequency);
        if (frequencies[0] && frequencies.every(f=>f===frequencies[0])) fields.frequency=frequencies[0];
      }
      // Unparsed source SIGs stay in the read-only record introduction. Do not
      // copy them into a new patient update alongside a newly entered dose.
      if (!fields.amount && !fields.frequency) fields.directions = '';
      return Object.assign({}, fields, { status: M.reportedStatus || (M.active ? 'active' : 'stopped'), start: startFor(name) || (recordSource ? '' : f0 ? toStr(MI(f0[1][0], f0[1][1])) + '-01' : ''), stop: M.reportedStop || (recordSource ? '' : l0 && l0[2] ? toStr(MI(l0[2][0], l0[2][1])) + '-01' : '') }); };
    const hasCompleteDose = name => !!MEDS[name] && !window.HTT_DOSE_ENTRY.validate(Object.assign({},peInit(name),{status:'active'}));
    // An explicit answer confirms the prescription even when its directions are free text.
    const needsDoseDetails = name => CONF[name]?.via!=='tap' && !hasCompleteDose(name);
    const editPopFor = (name, ctx) => {
      if (st.editPop !== ctx + '|' + name) return { show: false };
      const who = P ? pname : byLabel + ' (verified at med rec)';
      const M = MEDS[name], pe = st.pe, has = !!(st.pedit[pid] || {})[name];
      const doseEntry = window.HTT_DOSE_ENTRY, doseOptions = doseEntry.optionsFor(M);
      const id = 'dose-entry-' + (ctx + '-' + name).replace(/[^A-Za-z0-9_-]/g, '-');
      const update = patch => this.setState({pe:Object.assign({},this.state.pe,patch),peErr:''});
      const normalize = () => update(doseEntry.normalize(this.state.pe));
      const original = origOf(M);
      return { show: true, scrollKey:'edit|'+pid+'|'+ctx+'|'+name, aria: 'Review ' + name, name, pname: who, original,
        recordPreview:original.split(' · ')[0], statusRadioName:id+'-current-use',
        needsDoseInfo:pe.status === 'active' && !!doseEntry.validate(pe), requireDose:pe.status === 'active',
        saveLabel:'Save & complete review',
        doseOptions, hasDoseOptions: doseOptions.length > 0,
        amountListId: id + '-amounts', unitListId: id + '-units', frequencyListId: id + '-frequencies',
        amountOptions:[...new Set(doseOptions.map(x=>x.amount))].map(value=>({value})),
        unitOptions:doseEntry.unitOptionsFor(M), frequencyOptions:[...new Set([pe.frequency,...doseEntry.frequencyOptions].filter(Boolean))].map(value=>({value})),
        preview:pe.amount && !pe.unit ? 'Choose a unit, such as tablet or mL.' : pe.unit && !pe.amount ? 'Enter the quantity per dose.' : doseEntry.format(pe) || 'Enter a quantity and how often.', hasDirections:!!pe.directions,
        chooseDose:e=>{const option=doseOptions.find(x=>x.value===e.target.value);if(option) update({amount:option.amount,unit:option.unit});},
        onAmount:e=>update({amount:e.target.value}), onUnit:e=>update({unit:e.target.value}),
        onFrequency:e=>update({frequency:e.target.value}), onDirections:e=>update({directions:e.target.value}), normalize,
        title: P ? 'Review medication' : 'Review medication history',
        intro: st.remember ? 'Updates are saved on this device.' : recordSource ? 'Updates stay in this session only.' : 'Updates do not change the original record.',
        statusQ: P ? 'Are you taking it?' : 'Is the patient taking it?', undoLbl: P ? 'Remove my update' : 'Remove this update',
        statusBtns: [['active', 'Taking'], ['stopped', 'Not taking']].map(([v, label]) => ({ value:v,label,checked:pe.status===v,pressed:String(pe.status===v),pick:()=>this.setState({pe:Object.assign({},this.state.pe,{status:v}),peErr:''}) })),
        showStop: pe.status === 'stopped', hasErr: !!st.peErr, err: st.peErr, canUndo: has,
        close: () => this.setState({ editPop: null, peErr: '' }),
        undo: () => { const np = Object.assign({}, this.state.pedit[pid]); delete np[name]; this.setState({ healthLink:'',healthLinkMessage:'',pedit: Object.assign({}, this.state.pedit, { [pid]: np }), editPop: null }); },
        save: () => { const E = this.state.pe;
          if(P&&E.start>window.HTT_ADDITIONS.today()){this.setState({peErr:'Choose a start date no later than today.'});return;}
          const error = doseEntry.validate(E);
          if (error) { this.setState({peErr:error}); return; }
          if (E.start && E.stop && E.status === 'stopped' && E.stop < E.start) { this.setState({ peErr: 'The stop date is before the start date.' }); return; }
          const dosage = doseEntry.normalize(E);
          const when = stamp(), entry = { dose: doseEntry.format(dosage), dosage, status: E.status, start: E.start, stop: E.status === 'stopped' ? E.stop : '', by: who, when };
          this.setState({ healthLink:'',healthLinkMessage:'',pedit: Object.assign({}, this.state.pedit, { [pid]: Object.assign({}, this.state.pedit[pid], { [name]: entry }) }),
            conf: Object.assign({}, this.state.conf, { [pid]: Object.assign({}, this.state.conf[pid], { [name]: E.status === 'active' ? { status: 'yes', by: who, when, via: 'tap' } : { status: 'no', by: who, when, via: 'tap', detail: '' } }) }),
            editPop: null, confPop:null, peErr: '' }); } };
    };
    const OUTC = [['Confirmed, no change needed', 'Looks right, no change needed'], ['Corrected in this app only', 'Fixed it in this app only'], ['Correction sent to the original record', 'Sent a correction to the original record'], ['Explained to patient, resolved', 'Talked with the patient, resolved'], ['Still open, needs follow-up', 'Still needs follow-up']];
    const recordReview = (rid, response, outcome) => { const stillOpen = outcome.indexOf('Still open') === 0;
      const list = this.state.rev[pid].map((x) => (x.id === rid ? Object.assign({}, x, { status: stillOpen ? 'inrev' : 'done', history: x.history.concat([{ who: byLabel, when: stamp(), act: 'review', text: 'Reviewed ' + x.ref.replace(/^\w+:/, '') + ' entry: ' + response, outcome }]) }) : x));
      this.setState({ rev: Object.assign({}, this.state.rev, { [pid]: list }), rd: { response: '', outcome: '' }, rdErr: '' }); };
    const popFor = (ref, ctx) => {
      const key = (ctx || 'x') + '|' + ref; if (st.revPop !== key) return { show: false };
      const r = revFor(ref); if (!r) return { show: false };
      const flag = r.history.find((h) => h.act === 'flag');
      const lrv = r.history.filter((h) => h.act === 'review').pop();
      const done = r.status === 'done';
      return { show: true, aria: 'Review: ' + r.title, badgeText: RVS[r.status].text, badgeStyle: RVS[r.status].style, title: P ? (r.ptitle || r.title) : r.title,
        whyLbl: T('Why it was flagged:', 'Why we’re checking:'), why: (flag ? flag.text + ' ' : '') + T('Source: ' + r.source, ''),
        hasP: !!(r.pChoice || r.pComment), pLbl: T('Patient said:', 'You said:'), pText: ((r.pChoice || '') + ' ' + (r.pComment || '')).trim(),
        hasLatest: !!lrv, latestLbl: 'Last reviewed by', latestBy: lrv ? lrv.who + ' · ' + lrv.when : '', latestText: lrv ? lrv.text : '', latestOutcome: lrv ? (OUTC.find((o) => o[0] === lrv.outcome) || [0, lrv.outcome])[1] : '',
        canAct: !P && !done, isPatient: P, canReopen: !P && done,
        outcomes: OUTC.map(([v, label]) => ({ label, pressed: String(st.rd.outcome === v), mark: st.rd.outcome === v ? '●' : '○', style: st.rd.outcome === v ? 'background:var(--text);color:#fff;border-color:var(--text)' : 'background:#fff;color:var(--text)', pick: () => this.setState({ rd: Object.assign({}, this.state.rd, { outcome: v }), rdErr: '' }) })),
        hasErr: !!st.rdErr, err: st.rdErr,
        save: () => { const rd = this.state.rd; if (!rd.outcome) { this.setState({ rdErr: 'Pick what you found first.' }); return; } if (!rd.response.trim()) { this.setState({ rdErr: 'Add a short note so others know what you checked.' }); return; } recordReview(r.id, rd.response.trim(), rd.outcome); },
        close: () => this.setState({ revPop: null, rdErr: '' }),
        reopen: () => this.setState({ rev: Object.assign({}, this.state.rev, { [pid]: this.state.rev[pid].map((x) => (x.id === r.id ? Object.assign({}, x, { status: 'open', history: x.history.concat([{ who: byLabel, when: stamp(), act: 'reopen', text: 'Reopened. Earlier reviews kept.' }]) }) : x)) }) }),
        histN: r.history.length, hist: r.history.map((h) => ({ when: h.when, who: h.who, text: h.text + (h.outcome ? ' → ' + ((OUTC.find((o) => o[0] === h.outcome) || [0, h.outcome])[1]) : '') })) };
    };
    const REL = { doc: ['● Documented', 'background:var(--selected-bg);color:var(--link);border:1px solid var(--border)'], sug: ['ⓘ Suggested association', 'background:#fff;color:var(--link);border:1px dashed var(--link)'],
      unk: ['○ Relationship unknown', 'background:#fff;color:var(--text-2);border:1px dashed var(--med-stopped-border)'], added: ['✎ Added to this table', 'background:var(--page-bg);color:var(--text-2);border:1px solid var(--border)'] };
    const RELP = { doc: 'Linked in the record', sug: 'Suggested association', unk: 'No direct link recorded', added: 'You added this here' };

    // axis
    // Clip each calendar year to the visible month range, including partial years.
    const yearStops = [];
    for (let year = Math.floor(rFrom / 12); year <= Math.floor(rTo / 12); year++) {
      const start = pos(Math.max(rFrom, year * 12));
      const end = pos(Math.min(rTo + 1, (year + 1) * 12));
      const color = year % 2 ? '#FAFAFA' : '#FFFFFF';
      yearStops.push(color + ' ' + start + '%', color + ' ' + end + '%');
    }
    const yearBackground = 'linear-gradient(to right, ' + yearStops.join(', ') + ')';
    const axisLines = [], axisLabels = [];
    if (SPAN <= 30) {
      const every = SPAN <= 13 ? 1 : 3;
      for (let m = Math.ceil(rFrom); m <= rTo; m++) { const left = pos(m); if (m > rFrom) axisLines.push({ left, bg: m % 12 === 0 ? 'var(--grid-line)' : 'var(--page-bg)' }); if (m % every === 0) axisLabels.push({ left: Math.max(3, Math.min(97, left + 50 / SPAN)), label: MN[m % 12] + (m % 12 === 0 || m === rFrom ? ' ' + String(Math.floor(m / 12)).slice(2) : '') }); }
    } else {
      const step = SPAN > 140 ? 5 : 1;
      const firstYear = Math.floor(rFrom / 12);
      for (let y = firstYear - firstYear % step; y * 12 <= rTo; y += step) {
        // Keep guides at calendar boundaries. Clip the label band to the displayed months.
        if (y * 12 >= rFrom) axisLines.push({ left:pos(y * 12), bg:'var(--grid-line)' });
        const start = pos(Math.max(rFrom, y * 12));
        const end = pos(Math.min(rTo + 1, (y + step) * 12));
        axisLabels.push({ left:(start + end) / 2, band:end - start, label:String(Math.max(y,firstYear)) });
      }
    }

    // encounters
    const ACUTE = PT.acute.map((e) => Object.assign({}, e, { m: MI(e.at[0], e.at[1]) }));
    const selEv = ACUTE.find((e) => e.id === st.picked) || null;
    const selLine = { show: !!selEv && inR(selEv.m), left: selEv ? pos(selEv.m) : 0 };

    // med change list
    const changes = [], seen = {};
    PT.conds.forEach((s) => s.meds.filter((m) => !m.ref).forEach((m) => {
      m.segs.forEach((g, i) => {
        const a = g[1], b = g[2], label = g[3], kind = g[4];
        const sm = MI(a[0], a[1]), em = b ? MI(b[0], b[1]) : null;
        const prev = m.segs[i - 1], next = m.segs[i + 1];
        const prevEnd = prev && prev[2] ? MI(prev[2][0], prev[2][1]) : null;
        const add = (mm, txt) => { const k = mm + txt; if (!seen[k]) { seen[k] = 1; changes.push({ m: mm, med: m.name, txt: txt + ' · ' + ML(mm) }); } };
        if (recordSource && kind !== 'gap') add(sm, 'Prescription order: ' + m.name);
        else if (kind === 'gap') add(sm, m.name + ' · No pharmacy record for these dates');
        else if (!prev) add(sm, (recordSource ? 'Order recorded: ' : 'Started ') + m.name);
        else if (prev[4] === 'gap' || prevEnd !== sm) add(sm, 'Restarted ' + m.name);
        else add(sm, m.name + ' changed to ' + label);
        if (!recordSource && em !== null && kind !== 'gap' && !(next && MI(next[1][0], next[1][1]) === em)) add(em, 'Stopped ' + m.name);
      });
    }));
    const visitReason = name => String(name || 'Visit')
      .replace(/acute decompensated heart failure/gi, 'Heart failure that got worse suddenly')
      .replace(/^Encounter$/, 'Visit');
    const visitDay=patientDate, visitDates=patientDate;
    const plainNote=text=>(PT.syntheticDemo && teachingStoryNotes.get(text)) ||
      window.HTTMilestones.patientText(text,PT.name.split(' ')[0]);
    for(const event of PT.acute){
      putDet(event.id,{t:ENC[event.type][0]+' · '+visitReason(event.name),c:ENC[event.type][1],isEvent:true,l:[],
        visit:()=>window.HTTMilestones.visitDetails({event,patient:PT,record:recordSource,plainNote,patientDate,
          fallbackDate:ML(MI(...event.at))})},'ev:'+event.id);
    }

    // unified records
    const added = st.added[pid], conds = st.conds[pid], reports = st.reports[pid];
    const CUST = conds.map((c) => ({ key: c.key, name: c.name, code: c.code, custom: true, by: c.by, at: c.at, docLabs: [],
      summary: (c.since ? 'Since ' + ML(MI(c.since[0], c.since[1])) + ' · ' : '') + 'Not from claims' + (c.note ? ' · ' + c.note : ''), plain: 'Added by your care team.',
      flags: [], who: '', status: { v: 'manual' }, onset: c.since ? ML(MI(c.since[0], c.since[1])) + ' (entered by hand)' : 'Not recorded', dx: [], img: [], meds: [], stable: [] }));
    const isUA = (c) => !!(c.unassigned || c.key === 'oth' || c.key === 'ua');
    const featuredCondition = recordSource?.featuredCondition;
    const orderedKeys = recordSource?.conditionOrder || [];
    const conditionRank = c => orderedKeys.includes(c.key) ? orderedKeys.indexOf(c.key) : orderedKeys.length;
    const ALL = PT.conds.slice().sort((a, b) => conditionRank(a) - conditionRank(b) || (isUA(a) - isUA(b)) || a.name.localeCompare(b.name)).concat(CUST);
    const conditionPrefs = (st.conditionPrefs || {})[pid] || {};
    const chosenCondition = (c) => c.unassigned || (Object.prototype.hasOwnProperty.call(conditionPrefs, c.key) ? conditionPrefs[c.key] === true : c.displayPolicy ? c.displayPolicy.main : true);
    const persistConditionPrefs = (prefs) => { try { window.sessionStorage.setItem(this.storageKey + ':conditions', JSON.stringify(prefs)); } catch (_) {} };
    const chooseCondition = (key, checked) => {
      const prefs = Object.assign({}, this.state.conditionPrefs, { [pid]: Object.assign({}, (this.state.conditionPrefs || {})[pid], { [key]: checked }) });
      persistConditionPrefs(prefs); this.setState({ conditionPrefs: prefs, conditionMode: 'main' });
    };
    const revealCondition = (key) => {
      chooseCondition(key, true);
      const field = 'openPt';
      this.setState({ [field]: Object.assign({}, this.state[field], { [pid]: Object.assign({}, (this.state[field] || {})[pid], { [key]: true }) }), mode: 'cond', mTab: 'timeline' },()=>this.reveal(document.getElementById('card-'+key)));
    };
    const condName = (k) => { const c = ALL.find((x) => x.key === k); return c ? c.name : k; };
    const FLG = (st.caFlags || {})[pid] || {}, CAN = (st.caNotes || {})[pid] || {};
    const PRESC = PT.presc || {};
    const presOf = (n, segId) => { if (segId && PRESC[n + '|' + segId]) return PRESC[n + '|' + segId]; if (PRESC[n]) return PRESC[n]; const M = MEDS[n]; if (M && M.segs.length && M.segs[0][4] === 'man') return M.man && M.man.by === 'Patient' ? PRESC[n] || 'Not listed (added by hand)' : 'Not listed (added by hand)'; return 'Prescriber not listed'; };
    const presNow = (n) => { const M = MEDS[n]; const sg = M ? M.segs.filter((g) => g[4] !== 'gap') : []; return presOf(n, sg.length ? sg[sg.length - 1][0] : null); };
    const MEDS = {}, MEDORDER = [];
    const addLink = (name, key, rel, why, extra) => { if (!MEDS[name]) return; if (!MEDS[name].links.find((l) => l.key === key)) MEDS[name].links.push(Object.assign({ key, rel, why }, extra || {})); };
    ALL.forEach((s) => {
      (s.meds || []).forEach((m) => { if (!m.ref && !MEDS[m.name]) { MEDS[m.name] = Object.assign({ src: 'rx' }, m, { links: [] }); MEDORDER.push(m.name); } });
      (s.stable || []).forEach(([n, dose, at, why, group, rel, relWhy]) => { if (!MEDS[n]) { MEDS[n] = { name: n, active: true, sub: dose + ' · no changes', why, group: group || '', src: 'rx', links: [], segs: [[s.key + '-' + n, at, null, dose, 'on', { t: n, c: 'var(--confirmed-text)', l: [['Start', ML(MI(at[0], at[1]))], ['Dose', dose], ['Changes', 'None']], n: 'Steady the whole time.' }]] }; MEDORDER.push(n); } });
    });
    ALL.forEach((s) => {
      (s.meds || []).forEach((m) => addLink(m.name, s.key, m.rel || 'doc', m.relWhy || 'The prescription or order in the source lists this condition.'));
      (s.stable || []).forEach((x) => addLink(x[0], s.key, x[5] || 'doc', x[6] || 'The prescription lists this condition.'));
    });
    const recordedMedNames = new Set(MEDORDER);
    const noteOnly=a=>a.by==='Patient'&&!a.link&&(a.linkedTo||recordedMedNames.has(a.name));
    added.forEach((a) => {
      if(noteOnly(a))return;
      const when = a.at, who = a.by;
      if (a.link) { addLink(a.link, a.sec, 'doc', 'Linked to this condition by ' + who + ' on ' + when + ' (in this app only).' + (a.off ? ' Marked off-label.' : ''), { off: a.off, linkedBy: who, note: a.note, rm: a.id }); return; }
      const s0 = parseM(a.start) || [2026, 12], sp = parseM(a.stop);
      const activeNow = a.listStatus ? a.listStatus==='active' : a.by === 'Patient' && a.addToHistory !== undefined ? false : !sp || MI(sp[0], sp[1]) > NOWM;
      if (!MEDS[a.name]) { MEDORDER.push(a.name); MEDS[a.name] = { name: a.name, active: activeNow, sub: (a.dose || 'dose not given') + ' · ' + a.source, why: a.note || 'Added by hand', src: 'rx', manBy: who, reportedDosage:a.dosage, reportedStatus:a.listStatus, reportedStart:a.start, reportedStop:a.stop, reportedApprox:a.approx, reportedStrength:a.strength, off: a.off, links: [],
        segs: [[a.id, s0, sp, a.dose, 'man', { t: a.name + ' · added by hand', c: activeNow ? 'var(--confirmed-text)' : 'var(--text-2)', l: [['Dose', a.dose || 'Not given'], ['Source', a.source], ['Dates', (a.approx ? 'About ' : '') + ML(MI(s0[0], s0[1])) + ' – ' + (sp ? ML(MI(sp[0], sp[1])) : 'now')], ['Added by', who], ['Added', when]].concat(a.off ? [['Off-label', 'Yes']] : []), n: a.note ? (who === 'Patient' ? 'Patient says: “' + a.note + '”' : a.note) : 'Not in the claims. Entered by hand.', rm: a.id }]] }; }
      if(a.sec) addLink(a.name, a.sec, who === 'Patient' ? 'sug' : 'doc', who === 'Patient' ? 'Patient added it under this condition. Not yet confirmed by a clinician.' : 'Added under this condition by ' + who + ' (in this app only).');
    });
    // A medication the patient entered is already reported in this app.
    const isPatientEnteredMed = n => MEDS[n]?.manBy === 'Patient' && !recordedMedNames.has(n);
    const medicationOrigin = n => isPatientEnteredMed(n) ? 'You added'
      : recordedMedNames.has(n) ? 'From your records' : 'Manually added';
    const inMedicationHistory = n => recordedMedNames.has(n) || added.some(a=>!a.link && a.name===n && (a.by!=='Patient' || a.addToHistory!==false));
    const IMGS = {}, IMGORDER = [];
    ALL.forEach((s) => (s.img || []).forEach(([id, at, name, res, plain]) => { if (!IMGS[id]) { IMGS[id] = { id, at, m: MI(at[0], at[1]), name, res, plain, cond: s.key }; IMGORDER.push(id); } }));
    const imgType = (I) => I.name.replace(/\s*\((baseline|urgent care)\)/i, '');
    const IMGTYPES = []; IMGORDER.forEach((id) => { const t = imgType(IMGS[id]); if (IMGTYPES.indexOf(t) < 0) IMGTYPES.push(t); });
    const idsOfType = (t) => IMGORDER.filter((id) => imgType(IMGS[id]) === t);
    const LABS = PT.labs, lb = st.labsBy[pid];
    const STUDIES = {};
    ALL.forEach(s=>(s.suggestedStudies||[]).forEach(g=>{if(!STUDIES[g.key]) STUDIES[g.key]=g;}));
    const REPS = PT.reports.map((r) => ({ id: r[0], sec: r[1], at: r[2], kind: r[3], text: r[4], approx: r[5], when: '' })).concat(reports);
    const NOTES = [];
    MEDORDER.forEach((n) => (MEDS[n].marks || []).forEach(([id, at, d]) => NOTES.push({ id, at, d, med: n })));

    // det for meds / imaging / labs / reports / notes (one record each)
    const showIn = (name) => MEDS[name].links.map((l) => condName(l.key));
    const addedViewIn = (name) => Object.keys(st.extra[pid] || {}).filter((k) => (st.extra[pid][k] || []).indexOf('med:' + name) >= 0).map(condName);
    MEDORDER.forEach((n) => {
      const M = MEDS[n];
      [...new Map(M.segs.concat(M.supplySegments || [],M.administrationSegments || []).map(g=>[g[0],g])).values()].forEach((g) => { const d = g[5]; putDet(g[0], Object.assign({}, d, { l: (P && M.why ? [['What it’s for', M.why]] : []).concat(d.l).concat([['Prescribed by', presOf(n, g[0])]]).concat(g[4] === 'man' || g[4] === 'gap' || d.sourceType ? [] : [['Source', SRC[M.src || 'rx']]]).concat(M.links.length ? M.links.map((l) => [T('Grouped under ', 'Shown under ') + condName(l.key), T(REL[l.rel][0].slice(2) + ': ' + l.why, RELP[l.rel])]) : [['Grouped under', 'Not assigned to a condition']]).concat(deceased ? [] : [[T('Patient confirmation', 'Confirmed by you?'), confText(n)]]).concat((st.pedit[pid] || {})[n] ? [[T('Patient update', 'Your update'), (st.pedit[pid][n].dose || '') + ' · ' + (st.pedit[pid][n].status === 'active' ? 'taking' : 'not taking') + ' · ' + st.pedit[pid][n].by + ', ' + st.pedit[pid][n].when]] : []).concat(addedViewIn(n).length ? [['Added to view in', addedViewIn(n).join(', ') + ' (display only; source, indication, and review status unchanged)']] : []) }), 'med:' + n); });
      if (recordSource && (CONF[n] || st.pedit[pid]?.[n])) {
        const answer = CONF[n];
        const edit = peInfo(n);
        const report = answer?.status === 'no' ? 'You reported not taking this medicine' :
          answer?.status === 'unsure' ? 'You’re not sure whether you take this medicine' :
          edit.has ? edit.youFull : 'You reported taking this medicine';
        const when = answer?.when || edit.when;
        putDet(n + '-pe', { t: n + ' · Your update', c: 'var(--link)', reportedWhen: when, report,
          l: [['Your update', report], ['Reported', when]], n: answer?.detail || '' }, 'med:' + n);
      }
      (M.adm || []).forEach((a, i) => putDet(n + '-adm' + i, { t: n + ' · given', c: 'var(--selected-text)', l: [['Date', MN[a[1] - 1] + ' ' + a[2] + ', ' + a[0]], ['Administration', a[3]], ['Source', 'Administration record (MedicationAdministration)']], n: '' }, 'med:' + n));
    });
    NOTES.forEach((x) => putDet(x.id, x.d, 'med:' + x.med));
    IMGORDER.forEach((id) => { const I = IMGS[id]; putDet(id, { study:P&&PT.dated?.tests.find(e=>e.id==='DiagnosticReport/'+id.slice(7)), t: I.name, c: 'var(--text-2)', isStudyDetail:true, l: [['Date', ML(I.m)], ['What the report says', patientReport(I.plain || I.res) || 'No result is listed in this record.']], n: '' }, 'img:' + id); });
    REPS.forEach((r) => { const mm = MI(r.at[0], r.at[1]); putDet(r.id, { t: 'Patient report · ' + r.kind, c: 'var(--link)', l: [['About when', (r.approx ? 'About ' : '') + ML(mm)], ['Type', r.kind], ['Added by', 'Patient']].concat(r.when ? [['Added', r.when]] : []).concat(r.sec ? [['Under', condName(r.sec)]] : []), n: 'Patient says: “' + r.text + '”', rm: r.rm }, 'rep:' + r.id); });

    // row builders
    const relInfo = (type, why, also, ctx, ref) => {
      if (!type) return { hasRel: false };
      const id = 'rel:' + ctx + ':' + ref;
      putDet(id, { t: T('Why this is shown under ', 'Why this is shown under ') + condName(ctx), c: 'var(--link)',
        l: [['Grouping', RELP[type]], ['Why it is shown', why]].concat(also.length ? [['Also shown under', also.join(', ')]] : []),
        n: T('Grouping changes the display only. It doesn’t confirm a diagnosis, reconcile a med, or close a review. The app never assigns a med to a condition from its drug class alone.', 'This only changes how things are organized on this page. It doesn’t change your medical record.') });
      return { hasRel: true, relDetailId:id, relReason:why, relType:type, relText: P ? RELP[type] : REL[type][0], relStyle: REL[type][1], relAria: 'Why this is under ' + condName(ctx) + ': ' + REL[type][0].slice(2), relPick: pick(id),
        hasAlso: also.length > 0, also: T('Also in: ', 'Also under: ') + also.join(', ') };
    };
    const PLAB = { egfr: 'Kidney function (eGFR)', a1c: 'Blood sugar (A1c)', bnp: 'Heart strain (BNP)', lvef: 'Heart pumping (Echo LVEF)', ldl: 'Cholesterol (LDL)', k: 'Potassium', crp: 'Inflammation (CRP)', phq: 'Depression score (PHQ-9)', alt: 'Liver (ALT)', psa: 'PSA', testo: 'Testosterone', cap: 'Calcium', plt: 'Platelets', anc: 'Infection-fighting cells (ANC)', mspike: 'Myeloma protein (M-spike)', hgb: 'Hemoglobin', cr: 'Creatinine' };
    const blankRow = { axRec: false, isAxis: false, isGrp: false, isSec: false, isRecSec: false, isEventSec: false, isLine: true, isLab: false, hasSub: false, hasTags: false, tags: [], badge: { show: false }, hasRel: false, showGroupingInfo:false, showRelBadge:false, showRelDetails:false, canHide: false, segs: [], ticks: [], dots: [], refLines: [], encLines: [], pts: '', bg: 'transparent', h: 40, color: 'var(--text)', sub: '', subColor: 'var(--text-2)', domId: '', ring: 'none', lblBg: 'transparent', lblBorder: '3px solid transparent', isOutside: false, canRemoveView: false, pop: { show: false }, cpop: { show: false }, epop: { show: false }, subEdit: false, subPlain: true };
    const R = (o) => { const r = Object.assign({}, blankRow, o);
      if(P&&r.canRemoveView&&(r.isStudy||r.isLab))r.removeAria='Remove '+r.label+' from this view';
      if (r.ptEncSub) { r.hasSub = true; r.sub = P ? 'Hospital stays and visits' : 'Inpatient, ED & urgent care'; if (!P) r.label = 'Encounters'; r.subColor = r.subColor || 'var(--text-2)'; } r.notAxRec = !r.axRec; r.notLab = !r.isLab; r.compactName = !!(r.isLab || r.isStudy); r.notCompactName = !r.compactName; r.labLabelClass = r.isLab ? 'compact-lab' : r.isStudy ? 'compact-study' : ''; r.axBox = r.axRec ? 'margin: 0 16px; padding: 6px 0 6px; border-top: 1px solid var(--page-bg); border-bottom: 2px solid var(--text-2)' : 'padding: 6px 16px 0; border-top: 1px solid var(--page-bg)'; return r; };
    const dotBase = (id, left, size, bg, tip, extra) => Object.assign({ rot: '0deg', left, top: 20 - size / 2 - 2, size, ml: -(size / 2) - 2, bg, border: '2px solid #fff', radius: '50%', op: 1, txt: '', showVal: false, valTop: 0, tipTop: 20 - size / 2 - 4, pick: pick(id) }, hover(id, left, tip), extra || {});

    const additions=window.HTT_ADDITIONS;
    const localEntries=k=>additions.personal(st,pid,k);
    const sourceRecord=recordSource||{patientData:PT,allergies:(st.allergies?.[pid]||[]).filter(a=>a.src!=='pt')};
    const savedEntry=(topic,id,editing)=>{
      clearTimeout(this.visitTimer);
      this.visitTimer=setTimeout(()=>this.setState({entryGlow:null,visitMessage:''}),3100);
      return {entryGlow:id,visitMessage:additions.labels[topic]+(editing?' updated.':' added.'),
        shareSel:{...this.state.shareSel,[additions.key(topic)]:false},healthLink:'',printSections:null};
    };
    const visits=window.HTT_VISITS;
    const personalVisits=(st.uAdds?.[pid]||[]).filter(u=>u.topic==='visits'&&u.src==='pt');
    const clinicVisits=visits.records(PT);
    const attachedTo=id=>personalVisits.filter(u=>u.vals.link===id);
    const standaloneVisits=personalVisits.filter(u=>!clinicVisits.some(r=>r.id===u.vals.link));
    const openVisitNote=u=>event=>{
      this.setState({sTopic:'visits',picked:null});
      openSD('uadd',u.id)(event);
    };
    // Keep undated notes discoverable without assigning them a point on the axis.
    const undated=standaloneVisits.filter(u=>!parseM(u.vals.date)).map(u=>({
      name:visits.visitTitle(u.vals), kind:visits.key(u.vals.kind), pick:openVisitNote(u),
      tip:'Added by you · Not from your records · '+visits.describe(u.vals), glow:st.glowingVisit===u.id?'yes':''
    }));
    const saveVisit=(original,vals)=>{
      if(this.state.pid!==pid || window.HTT_PRIVACY.ended)return;
      const all=this.state.uAdds, current=all[pid]||[];
      const entry={...(original||{id:'u-'+Date.now(),by:'You',src:'pt',topic:'visits'}),when:stamp(),vals};
      const list=original?current.flatMap(u=>u.id!==original.id?[u]:vals?[entry]:[]):current.concat(entry);
      const patch={uAdds:{...all,[pid]:list},shareSel:{...this.state.shareSel,patientVisits:false},healthLink:'',printSections:null};
      patch.visitMessage='';
      patch.glowingVisit=null;
      if(vals){
        patch.glowingVisit=vals.link||entry.id;
        patch.visitMessage=original?'Visit updated.':'Visit added to your timeline';
      }
      this.setState(patch);
      clearTimeout(this.visitTimer);
      this.visitTimer=setTimeout(()=>this.setState({glowingVisit:null,visitMessage:''}),3100);
    };
    const editPatientVisit=original=>visits.open({
      conditions:ALL.filter(c=>!isUA(c)).map(c=>c.name), rows:clinicVisits,
      initial:original?.vals, save:vals=>saveVisit(original,vals)
    });
    const periodVisits=new Map();
    const visitRow=(ctx,doctor)=>{
      const dots=[], lanes=[];
      const add=(v,id,personal)=>{
        if((visits.key(v.kind)==='doctor')!==doctor)return;
        const parts=parseM(v.date);
        if(!parts)return;
        if(st.customRange&&v.date.length===10&&((v.end||v.date)<st.customRange.from||v.date>st.customRange.to))return;
        const month=MD(...parts,Number(v.date.slice(8)));
        if(!inR(month))return;
        const left=pos(month), notes=personal?[personal]:attachedTo(id);
        const describeVisit=x=>[x.kind,x.name&&visitReason(x.name),x.dxUnknown==='yes'?'No diagnosis given':'',
          x.place,x.condition,x.symptoms,x.other,x.note,patientDate(x.date,x.end)].filter(Boolean).join(' · ');
        const tip=[!personal&&describeVisit(v),...notes.map(u=>describeVisit(u.vals)+' · Added by you · Not from your records')].filter(Boolean).join('\n');
        let lane=doctor?0:lanes.findIndex(l=>l.every(x=>Math.abs(x-left)*(st.trackWidth||660)/100>=30));
        if(doctor&&!lanes.length)lanes.push([]);
        if(lane<0){lane=lanes.length;lanes.push([])}
        lanes[lane].push(left);
        const acute=ACUTE.find(e=>e.id===id);
        const target=personal||(acute?.type!=='hosp'&&notes[0]);
        dots.push(dotBase(ctx+'-'+id,left,24,'white',tip,{
          visitId:id,visit:v,month,staySelected:acute?.type==="hosp"&&selEv?.id===id?"yes":null,visitKind:visits.key(v.kind),addedVisit:personal?'yes':'',glowVisit:st.glowingVisit===id?'yes':'',lane,
          pick:target?openVisitNote(target):id.startsWith('Encounter/') ? event=>{
            this.setState({sTopic:'visits',picked:null});
            openSD('fhir',id)(event);
          }:pick(id,ctx+'-'+id)
        }));
      };
      for(const v of clinicVisits)add(v,v.id);
      for(const u of standaloneVisits)add(u.vals,u.id,u);
      dots.sort((a,b)=>a.month-b.month);
      if(P)for(const dot of dots)periodVisits.set(dot.visitId,dot);
      if(P&&doctor){
        const clusters=[];
        for(const dot of dots){
          const group=clusters.at(-1);
          if(group&&(dot.left-group[0].left)*(st.trackWidth||660)/100<32)group.push(dot);
          else clusters.push([dot]);
        }
        dots.length=0;
        for(const group of clusters){
          const first=group[0],last=group.at(-1);
          if(group.length===1){dots.push(first);continue}
          const a=Math.floor(first.month),b=Math.floor(last.month);
          const title=group.length+' doctor visits'+(a===b?' in '+ML(a):', '+(Math.floor(a/12)===Math.floor(b/12)?MN[a%12]:ML(a))+'–'+ML(b));
          const left=(first.left+last.left)/2;
          dots.push({...first,...hover(ctx+'-group-'+a+'-'+left,left,title),left,count:group.length,
            addedVisit:group.some(d=>d.addedVisit)?'yes':'',glowVisit:group.some(d=>d.glowVisit==='yes')?'yes':'',
            pick:()=>showPeriod({title,group:group.map(d=>d.visitId)})});
        }
      }
      return R({domId:'row-'+ctx+(doctor?'-doctor-visits':'-acute-visits'),
        label:doctor?'Doctor visits':'Hospital, ER & urgent care',visitLine:true,lanes:lanes.length,dots});
    };
    const encRow = (ctx, types, fadeUnlinked) => {
      const dots = ACUTE.filter((e) => types.indexOf(e.type) >= 0 && inR(e.m)).map((e) => {
        const link = fadeUnlinked ? (e.rel || {})[ctx] : ['doc'];
        const hosp = e.type === 'hosp', sel = selEv && selEv.id === e.id, left = pos(e.m), hid = ctx + '-' + e.id;
        const tip = ENC[e.type][0] + ' · ' + ML(e.m) + '\n' + e.name + '' + (hosp ? '\nLength: ' + e.stay : '') + (fadeUnlinked ? (link ? '\n' + (link[0] === 'doc' ? 'Linked to this condition in the record' : 'Suggested link (not documented)') : '\nNot linked to this condition') : '');
        return Object.assign(dotBase(e.id, left, hosp ? 12 : 8, ENC[e.type][1], tip), { visitKind:e.type, op: link ? (link[0] === 'sug' ? 0.7 : 1) : 0.3, border: sel ? '2px solid var(--text)' : '1.5px solid #fff', pick: pick(e.id, hid) }, hover(hid, left, tip));
      });
      return R({ domId:'row-'+ctx+'-acute-visits', label: T('Hospital, ER & urgent care', 'Visits'), ptEncSub: true, color: 'var(--text)', bg: '#FFFFFF', hasSub: false, sub: '', dots });
    };
    // Use structured changes only. Keep the original tooltip and accessible name.
    const milestoneValue = events => {
      for (const kind of ['stage','severity','status','verification','firstRecorded']) {
        const entries=events.filter(e=>e.kind===kind).flatMap(e=>e.entries);
        const entry=entries.filter(x=>x.detail && x.detail!==x.diagnosis).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
        if (!entry) continue;
        const value=entry.detail.split(' → ').pop().trim();
        if(!value)continue;
        const nyha=/^NYHA class (IV|III|II|I|[1-4])$/i.exec(value);
        if (nyha) return 'Class '+(['','I','II','III','IV'][nyha[1]] || nyha[1].toUpperCase());
        return value[0].toUpperCase()+value.slice(1).replace(/ disease activity$/i,' activity');
      }
      return '';
    };
    const conditionChanges = 'Changes in your condition';
    const diagnosisLabel = T('Diagnosis records', conditionChanges);
    const dxRow = (s, label, ctx0) => { const ctx = ctx0 || s.key;
      if (recordSource && !s.custom && !s.unassigned) {
        const history = s.history || [];
        const names = {onset:'When it started', firstRecorded:'First mention in your chart', stage:'Change in stage', severity:'Change in how serious it is', status:'How your condition is doing', verification:'Update on your diagnosis', assessment:'A note about your condition', ended:'When it ended'};
        const glossary = [
          {terms: /\b(?:ejection fraction|LVEF|EF)\b/i, name:'Ejection fraction (EF)', meaning:'How much blood your heart pumps out with each beat.', trend:'ef'},
          {terms: /\b(?:NT[- ]?proBNP|BNP)\b/i, name:'NT-proBNP / BNP', meaning:'A blood test that goes up when the heart is under strain.', trend:'bnp'},
          {terms: /\bNYHA\b/i, name:'NYHA', meaning:'A scale from I to IV that describes how much heart failure symptoms limit daily activity.'},
          {terms: /\btitration\b/i, name:'Titration', meaning:"Adjusting a medicine's dose step by step."},
          {terms: /\bpg\/mL\b/i, name:'pg/mL', meaning:'The unit used to measure some blood tests.'}
        ];
        function showTrend(key) {
          const ref = 'lab:' + key;
          const build = st.mode === 'build';
          const patch = {mTab:'timeline'};
          if (build) {
            patch.sel = setPid('sel', [...new Set(st.sel[pid].concat(ref))]);
          } else {
            patch.labsBy = setPid('labsBy', {...lb, [s.key]:[...new Set((lb[s.key] || []).concat(key))]});
            patch.hidden = setPid('hidden', {...hiddenAll, [s.key]:(hiddenAll[s.key] || []).filter(item=>item!==ref)});
            patch[openKey] = setPid(openKey, {...open, [s.key]:true});
          }
          this.setState(patch, () => {
            const row = document.getElementById('row-' + (build ? 'build' : s.key) + '-lab-' + key);
            if (!row) return;
            row.tabIndex = -1;
            this.reveal(row,true);
          });
        }
        function patientUpdate(kind, entry) {
          const detail = entry.detail || '';
          if (kind === 'assessment') {
            const source = (s.sourceRecords || []).find(record=>record.id === entry.source);
            const note = source?.resource?.note?.find(n=>typeof n.text==='string' && n.text.trim()===detail.trim())?.text ?? detail;
            const terms = glossary.filter(term=>term.terms.test(note));
            const nt = /\bNT[- ]?proBNP\b/i;
            const bnpOnly = value => /\bBNP\b/i.test(value.replace(/\bNT[- ]?proBNP\b/gi,''));
            const links = LABS.filter(lab=>{
              const name = [lab.name,lab.sourceName].filter(Boolean).join(' ');
              return lab.vals?.length && terms.some(term=> term.trend==='ef' ? term.terms.test(name) :
                term.trend==='bnp' && ((nt.test(name) && nt.test(note)) || (bnpOnly(name) && bnpOnly(note))));
            }).map(lab=>({text:'See your '+lab.name+' over time',go:()=>showTrend.call(this,lab.key)}));
            return {label:"In your care team's words",value:note,terms,hasTerms:terms.length>0,links};
          }
          if(kind==='severity'||kind==='stage'){
            const activity=window.HTTMilestones.activity(s.name,detail);
            if(activity)return activity;
          }
          const [old,next] = detail.split(' → ');
          const classes = ['I','II','III','IV'];
          const levels = ['No symptoms with normal activity','Symptoms with everyday activity','Symptoms with lighter activity','Symptoms even at rest'];
          const level = v => {
            const match = /^(?:NYHA\s+)?class\s+(IV|III|II|I|[1-4])$/i.exec(v || '');
            return match ? (Number(match[1]) || classes.indexOf(match[1].toUpperCase())+1) : 0;
          };
          const a=level(old), b=level(next);
          if (a && b && /\bNYHA\b/i.test(detail)) {
            const status = b<a?'Improved':b>a?'Worse':'No change';
            const situation = ['','with normal activity','with everyday activity','with lighter activity','even at rest'];
            const value = a===b || b===1 ? levels[b-1]+'.' : a===1 ? levels[b-1]+'. Previously, normal activity caused no symptoms.' :
              'Symptoms now show up '+situation[b]+', instead of '+situation[a]+'.';
            return {label:'How symptoms limit activity',status,tone:b<a?'improved':b>a?'worse':'same',value,comparison:'Class '+classes[a-1]+' → Class '+classes[b-1]};
          }
          if (kind==='status' && next) {
            const flare=v=>['recurrence','relapse','exacerbation'].includes(v.toLowerCase());
            const value = flare(old) && next==='active' ? "The flare-up has settled. This is still a long-term condition that's being managed." :
              old==='active' && next==='remission' ? 'Your condition has calmed down (in remission).' :
              old==='active' && next==='resolved' ? 'This condition is now marked as resolved.' :
              flare(next) ? 'Your condition has flared up again.' : 'Status changed from '+old+' to '+next+'.';
            return {label:'How your condition is doing',value};
          }
          const messages={onset:'Your chart lists this as the time the condition began.',ended:'Your chart lists this as the time the condition ended.',firstRecorded:'This is the first mention in the available records. It may have started earlier.'};
          return {label:names[kind] || 'Condition update',value:[messages[kind],detail].filter(Boolean).join(' ')};
        }
        const showDate=patientDate;
        const first=history.find(e=>e.kind==='onset')||history.find(e=>e.kind==='firstRecorded');
        const diagnosed=first&&MI(...first.at);
        const visible = history.filter(e=>inR(MI(e.at[0],e.at[1])) || (P&&e===first&&diagnosed<rFrom));
        // Combine same-month milestones in one marker so all remain accessible without overlap.
        const grouped = new Map();
        for(const e of visible) {const mm=MI(e.at[0],e.at[1]); if(!grouped.has(mm))grouped.set(mm,[]); grouped.get(mm).push(e);}
        let prior;
        const dots = [...grouped].map(([mm,events])=>{
          const id=s.key+'-history-'+mm, left=pos(mm);
          const lines=events.flatMap(e=>e.entries.flatMap(x=>[[names[e.kind],(x.detail ? x.detail+' · ' : '')+x.date+' · '+x.source+' · '+x.field],...(x.evidence?.length?[['Supporting record references',x.evidence.join(', ')]]:[])]));
          const concise = events.filter(e=>e.kind==='stage'||e.kind==='firstRecorded').flatMap(e=>e.entries.map(x=>String(x.detail||'').split(' → ').pop().trim())).filter(Boolean);
          const diagnoses=events.flatMap(e=>e.entries.map(x=>x.diagnosis)).filter(Boolean);
          const milestoneLabels=[...new Set(concise.length?concise:diagnoses.length?diagnoses:[s.name])];
          const days=events.flatMap(e=>e.entries.map(x=>x.date)).filter(Boolean).sort();
          const tip=milestoneLabels.slice(0,2).join(' / ')+' · '+(patientDate(days[0],days.at(-1))||ML(mm));
          const byDate = new Map();
          for (const event of events) {
            for (const entry of event.entries) {
              const date = entry.date || '';
              if (!byDate.has(date)) byDate.set(date, []);
              byDate.get(date).push(patientUpdate.call(this,event.kind,entry));
            }
          }
          const updates = [];
          for (const date of [...byDate.keys()].sort()) {
            updates.push({label:'Recorded',value:showDate(date) || 'Date unavailable'});
            updates.push(...byDate.get(date));
          }
          const milestones=()=>[...byDate.keys()].sort().map(date=>window.HTTMilestones.build({
            condition:s,plainNote,
            entries:events.flatMap(e=>e.entries).filter(e=>(e.date||'')===date),
            updates:byDate.get(date),record:recordSource,meds:Object.values(MEDS),date,
            displayDate:showDate(date)||'Date unavailable',openReport:reportId=>{this.setState({sTopic:P?'procs':'tests'});openSD('fhir',reportId)();}
          }));
          putDet(id,{milestones,t:s.name,c:'var(--link)',l:[], conditionUpdates:updates, sourceLines:lines, n:''},'dx:'+s.key);
          const changed=events.some(e=>e===first||['stage','severity','ended'].includes(e.kind)||
            e.kind==='status'&&e.entries.some(x=>x.detail?.includes('→')));
          if(P&&mm<rFrom){prior={label:(first.kind==='onset'?'← Diagnosed ':'← First recorded ')+ML(mm),pick:pick(id)};return null}
          const onsetOnly=events.every(e=>e.kind==='onset'), endedOnly=events.every(e=>e.kind==='ended');
          return Object.assign(dotBase(id,left,10,onsetOnly?'#fff':endedOnly?'var(--text-muted)':'var(--link)',tip),{month:mm,notesOnly:P&&!changed,conditionName:s.name,
            explanation:P?({'Class I':'no limits','Class II':'mild limits','Class III':'more limits','Class IV':'limits even at rest'})[milestoneValue(events)]:'',
            milestoneName:milestoneValue(events),radius:'1px',rot:'45deg',border:onsetOnly?'2px solid var(--link)':'1.5px solid #fff'});
        }).filter(Boolean);
        const months=history.map(e=>MI(e.at[0],e.at[1]));
        const sub=!months.length?'Date not available in your records':months.every(m=>m<rFrom)?'Changes before selected date range':months.every(m=>m>rTo)?'Changes after selected date range':'No changes in selected date range';
        return R({prior,isDiagnosisRow:true,label:label||diagnosisLabel,color:'var(--text)',bg:'#FFFFFF',domId:'row-'+ctx+'-dx-'+s.key,dots,badge:badgeFor('dx:'+s.key,ctx),pop:popFor('dx:'+s.key,ctx),hasSub:!dots.length,sub:!dots.length?sub:''});
      }
      const dots = s.dx.map(([at, codes, what, src, first], i) => {
        const mm = MI(at[0], at[1]), id = s.key + '-dx' + i, left = pos(mm);
        putDet(id, { t: (first ? 'First recorded · ' : 'Recorded · ') + ML(mm), c: 'var(--link)',
          l: [['Condition', s.name]].concat([['Source', DXSRC[src]], ['Provider', s.who || 'Not listed'], ['What happened', what]]).concat(first ? [['Actual onset', s.onset || 'Not recorded']] : []),
          n: first ? T('“First recorded” is the first time it appears in these records. It may not be the diagnosis or onset date.', 'This is the first time it shows up in your records. It may have started earlier.') : '' }, 'dx:' + s.key);
        if (!inR(mm)) return null;
        return Object.assign(dotBase(id, left, first ? 10 : 8, P ? 'var(--link)' : 'var(--link)', s.name + '\n' + ML(mm)), { radius: P ? '1px' : (src === 'prob' ? '2px' : '50%'), rot: P ? '45deg' : '0deg', txt: '', border: '1.5px solid #fff' });
      }).filter(Boolean);
      return R({ isDiagnosisRow:true, label: label || diagnosisLabel, color: 'var(--text)', bg: '#FFFFFF', domId: 'row-' + ctx + '-dx-' + s.key, dots, badge: badgeFor('dx:' + s.key, ctx), pop: popFor('dx:' + s.key, ctx), hasSub: dots.length === 0, sub: dots.length === 0 ? 'Nothing in this date range' : '' });
    };
    const imgRow = (ids, label, rel) => {
      const dots = ids.map((id) => IMGS[id]).filter((I) => I && inR(I.m)).map((I) => dotBase(I.id, pos(I.m), 24, 'var(--text-muted)', I.name + ' · ' + ML(I.m) + '\n' + (P ? I.plain : I.res), {studyMarker:String(I.id).startsWith('report-') ? 'test-report' : 'test-no-report'}));
      const name=label || T('Imaging', 'Tests and procedures');
      const summaryId='imaging-summary:'+name+':'+ids.join(',');

      const education=P&&window.HTT_TEST_EDUCATION?window.HTT_TEST_EDUCATION.lookup({name}):null;
      putDet(summaryId,{t:name,c:'var(--text-2)',l:[['Recorded studies',String(ids.length)],['In selected dates',String(dots.length)],['Outside selected dates',String(ids.length-dots.length)]].concat(education?[['About this test or procedure',education.text]]:[]),n:'Select a marker on the timeline for its individual study details. Change the date range to see earlier studies.'},'img:'+ (ids.length===1?ids[0]:'all'));
      return R(Object.assign({isStudy:true,label:name,fullLabel:name,labNamePick:pick(summaryId),labNameAria:(P?'View details for ':'View study details for ')+name,hasEducation:!!education,educationText:education?.text||'',educationId:'education-'+summaryId,educationSource:education?.source||'',color:'var(--text-2)',bg:'var(--card-bg)',dots,hasSub:true,sub:'Test'},rel||{}));
    };
    // Keep the source wording in details and use familiar names on the patient timeline.
    const patientTestName = name => {
      if (/^echocardiogram(?:\s*\(echo\))?$/i.test(name)) return 'Heart ultrasound (echo)';
      if (/^(?:electrocardiogram(?:\s*\((?:ECG|EKG)\))?|ECG(?: study)?|EKG)$/i.test(name)) return 'Heart rhythm test (ECG)';
      return name;
    };
    // Test groups stay tests even when the source stores the test as a FHIR Procedure.
    const diagnosticStudyGroups = new Set(['retinal','ecg','echo','stress','spirometry','chest','renal','colonImaging','dxa','knee','hip','hand']);
    const studyMarkerKind = (group, entries) => {
      if (diagnosticStudyGroups.has(group.key)) return 'test';
      if (group.key === 'coronary') return entries.some(entry =>
        entry.concept?.coding?.some(code=>code.code==='415070008')
        || /\b(?:intervention|angioplasty|stent)\b/i.test(entry.name||'')) ? 'procedure' : 'test';
      return 'procedure';
    };
    const studyStatus = {
      preliminary:'Early report', partial:'Report is partly complete', corrected:'Report corrected',
      amended:'Report updated', appended:'Details added to report', completed:'Completed',
      'in-progress':'In progress', 'on-hold':'On hold', stopped:'Stopped', 'not-done':'Not done',
      cancelled:'Canceled', 'entered-in-error':'Marked as an error'
    };
    function patientReport(text) {
      const echo = /^(?:Synthetic echo:\s*)?LVEF\s*[:=]?\s*(\d+(?:\.\d+)?)%\.?$/i.exec((text || '').trim());
      if (echo) return 'The main pumping chamber of your heart pumped out ' + echo[1] + '% of the blood it held with each beat.';
      return text === 'Narrative result not supplied' ? '' : text || '';
    }
    function studyDetails(entry, title) {
      const rows = [['Date', visitDay(entry.date) || 'Date not listed']];
      const name = patientTestName(entry.name);
      if (name && name !== title) rows.push(['Test or procedure', name]);
      const status = studyStatus[entry.sourceStatus];
      if (status) rows.push(['Status',status]);
      if (entry.result && entry.result !== entry.sourceStatus && entry.result !== 'Status not supplied')
        rows.push(['Your result',entry.result]);
      const report = patientReport(entry.report);
      if (report) rows.push(['What the report says',report]);
      else if (!entry.result || entry.result === entry.sourceStatus || entry.result === 'Status not supplied')
        rows.push(['Results','No result is listed in this record.']);
      return rows;
    }
    const studyRow = (group,ctx,rel) => {
      const studyTopic=entries=>P||entries.every(e=>e.kind==='Procedure')?'procs':'tests';
      const displayName = P ? patientTestName(group.label) : group.label;
      const education=P&&window.HTT_TEST_EDUCATION?window.HTT_TEST_EDUCATION.lookup({name:group.label}):null;
      const byMonth = new Map();
      for (const entry of group.entries) {
        const at=parseM(String(entry.date || '').slice(0,10));
        if(!at) continue;
        const m=MI(at[0],at[1]);
        if(!inR(m)||!inDayRange(entry.date)) continue;
        if(!byMonth.has(m)) byMonth.set(m,[]);
        byMonth.get(m).push(entry);
      }
      const dots=[...byMonth.entries()].sort((a,b)=>a[0]-b[0]).map(([m,entries])=>{
        const id='study-'+group.key+'-'+m;
        const rows = entries.slice().sort((a,b)=>a.date.localeCompare(b.date))
          .flatMap(entry=>studyDetails(entry,displayName));
        if (education) rows.push(['About this test or procedure',education.text]);
        putDet(id,{topic:studyTopic(entries),study:P&&entries[0],t:displayName,c:'var(--text-2)',isStudyDetail:true,l:rows,n:''},'study:'+group.key);
        const kind = studyMarkerKind(group,entries);
        const hasReport = entries.some(entry=>entry.kind==='DiagnosticReport');
        const studyMarker = kind === 'procedure' ? kind : hasReport ? 'test-report' : 'test-no-report';
        return dotBase(id,pos(m),24,'var(--text-muted)',[displayName,entries.length>1?entries.length+' records':'',[...new Set(entries.map(e=>patientDate(e.date)))].join(', ')].filter(Boolean).join(' · '),{studyMarker,month:m});
      });
      const rowType = group.key === 'coronary' ? 'Test or procedure'
        : studyMarkerKind(group,group.entries) === 'test' ? 'Test' : 'Procedure';
      const shown=[...byMonth.values()].reduce((n,es)=>n+es.length,0);
      const summaryId='study-summary:'+ctx+':'+group.key;
      putDet(summaryId,{topic:studyTopic(group.entries),study:P&&[...byMonth.values()].flat().sort((a,b)=>b.date.localeCompare(a.date))[0],t:displayName,c:'var(--text-2)',isStudyDetail:true,l:[['In selected dates',String(shown)],['Outside selected dates or undated',String(group.entries.length-shown)]].concat(education?[['About this test or procedure',education.text]]:[]),n:'Select a dot for details. Change the dates to see earlier records.'},'study:'+group.key);
      return R(Object.assign({isStudy:true,label:displayName,fullLabel:group.label,labNamePick:pick(summaryId),labNameAria:P?'View details for '+displayName:'View study details for '+group.label,hasEducation:!!education,educationText:education?.text||'',educationId:'education-'+summaryId,educationSource:education?.source||'',color:'var(--text-2)',bg:'var(--card-bg)',dots,hasSub:true,sub:rowType,domId:'row-'+ctx+'-study-'+group.key},rel||{}));
    };
    const repRow = (list, label) => {
      const dots = list.map((r) => { const mm = MI(r.at[0], r.at[1]); return inR(mm) ? Object.assign(dotBase(r.id, pos(mm), 18, 'var(--link)', 'Patient report · ' + r.kind + '\n' + (r.approx ? 'About ' : '') + ML(mm) + '\n' + r.text), { txt: 'P' }) : null; }).filter(Boolean);
      return R({ isContribution:true, label: label || T('Patient contributions', 'What you told us'), color: 'var(--link)', bg: 'var(--selected-bg)', dots, hasSub: true, sub: list.length + ' total' + (dots.length < list.length ? ' · ' + (list.length - dots.length) + ' outside dates' : '') });
    };
    const noteRow = () => {
      const dots = NOTES.map((x) => { const mm = MI(x.at[0], x.at[1]); return inR(mm) ? Object.assign(dotBase(x.id, pos(mm), 18, 'var(--text)', x.d.t + ' · ' + ML(mm) + '\n' + x.d.l[0][1] + ' · ' + x.med), { radius: '6px', txt: 'N' }) : null; }).filter(Boolean);
      return R({ label: T('Clinical notes', 'Care team notes'), color: 'var(--text)', dots, hasSub: true, sub: NOTES.length + ' total' });
    };
    const resultDay=x=>{
      if (!x[4]) return ML(MI(x[0],x[1]));
      if(P)return patientDate(x[4]);
      const [y,m,d]=x[4].split('T')[0].split('-');
      return [m,d,y].filter(Boolean).join('/');
    };
    const labContext=(l,x,includeRange=true)=>{
      const state=x[5] && x[5]!=='final'?x[5][0].toUpperCase()+x[5].slice(1):'';
      const numeric=Number.isFinite(l.lo)&&Number.isFinite(l.hi)&&l.ref==='≥ '+l.lo+'; ≤ '+l.hi?l.lo+'–'+l.hi:l.ref;
      const range=l.rangeIssue?'Range not applied':l.ref && l.ref!=='Not supplied'?'Lab range: '+numeric:'Range not supplied';
      return [state==='Preliminary' && includeRange?'':state,includeRange && range,l.source,l.method,l.specimen].filter(Boolean).join(' · ');
    };
    const labTitle=l=>(P ? (PLAB[l.key] || l.name) : l.name).replace(/\s*\((?:serum(?:\s*(?:\/|or|and)\s*plasma)?|plasma(?:\s*(?:\/|or|and)\s*serum)?|(?:whole\s+|venous\s+|arterial\s+|capillary\s+)?blood|urine|saliva|csf|cerebrospinal fluid)\)\s*/gi,' ').trim();
    // A change of reference range can split a test into separate timeline series.
    // Keep incompatible units, methods, specimens, sources and isolated results apart.
    const doneAt=obs=>{
      const encounter=obs?.encounter?.reference?.match(/(?:^|\/)Encounter\/([^/]+)(?:\/_history\/[^/]+)?$/)?.[1];
      const visit=encounter && PT.acute.concat(PT.otherVisits||[]).map(e=>recordSource.shareSource.origin(e)?.resource).find(r=>r?.id===encounter);
      return obs?.performer?.map(p=>p.display||p.actor?.display).find(Boolean)||visit?.serviceProvider?.display||recordSource?.sourceName;
    };
    const labPlain=lab=>{
      const codes=lab.concept?.coding?.filter(c=>c.system==='http://loinc.org').map(c=>c.code)||[];
      return codes.some(c=>['33762-6','30934-4','71425-3'].includes(c))?'Heart strain test':
        codes.some(c=>['10230-1','8807-0','18043-0'].includes(c))?'Pumping strength':codes.includes('4548-4')?'Average blood sugar':'';
    };
    // Group only the integer part. Keep the recorded precision and the raw values for comparisons.
    const resultText=value=>P&&value!=null?String(value).replace(/^-?\d+/,digits=>digits.replace(/\B(?=(\d{3})+(?!\d))/g,',')):value;
    const panelLabels={high:'▲ Above normal',low:'▼ Below normal',normal:'✓ Normal'};
    const panelFlag=({lo,hi,rangeIssue},[, ,value])=>{
      if(rangeIssue || (lo==null && hi==null))return 'unknown';
      return lo!=null && value<lo?'low':hi!=null && value>hi?'high':'normal';
    };
    const panelRange=({ref,rangeIssue},unit)=>{
      if(rangeIssue || !ref || ref==='Not supplied')return '';
      const limits=/^(?:≥ (-?[\d.]+)(?:; )?)?(?:≤ (-?[\d.]+))?$/.exec(ref);
      if(!limits)return ref;
      const [,lo,hi]=limits;
      const value=lo&&hi?resultText(lo)+'–'+resultText(hi):resultText(lo||hi||'');
      return value+(unit==='%'?'':unit?' ':'')+unit+(lo&&hi?'':lo?' or higher':' or lower');
    };
    const labHistory=(lab,selected)=>{
      const title=labTitle(lab),unit=String(lab.unit||'').replace(/\{1\.73_m2\}/g,'1.73 m²');
      const education=window.HTT_TEST_EDUCATION?.lookup({...lab,displayName:title});
      const guidance=window.HTT_CLINICAL_REFERENCE.lipidGuidance(lab);
      const lineNote=lab.comparisonNote;
      const sameTest=other=>other===lab || (lab.historyGroup!=null && lab.historyGroup===other.historyGroup);
      const rows=LABS.filter(sameTest).flatMap(series=>series.vals.map(x=>{
        const flag=panelFlag(series,x);
        const range=panelRange(series,unit);
        return {selected:x===selected,date:x[4]?visitDay(x[4]):resultDay(x),
          time:Date.parse(x[4])||Date.UTC(x[0],x[1]-1),value:resultText(x[2]),
          range:range?'Normal: '+range:'',flag:range?flag:'unknown'};
      })).sort((a,b)=>a.time-b.time);
      const place=doneAt(recordSource?.shareSource.origin(selected)?.resource);
      const plain=labPlain(lab);
      const codes=lab.concept?.coding?.filter(c=>c.system==='http://loinc.org')||[];
      const conditions=codes.length?PT.conds.filter(c=>c.suggestedLabKeys?.includes(lab.key)).map(c=>c.name):[];
      return {title,plain,unit,place,rows,conditions,labels:panelLabels,education,guidance:guidance[0]?.[1],
        details:[labContext(lab,selected,false),lab.rangeIssue].filter(Boolean).join(' · '),
        caution:lab.demoLine?'Some test details are missing, so these results may not be directly comparable.':
          rows.length>lab.vals.length && lineNote?.includes('Shown separately')?'Reference ranges differ. These results may not be directly comparable.':lineNote};
    };
    const labRow = (k, ctx, rel) => {
      const l = LABS.find((x) => x.key === k); if (!l) return null;
      const fullLabName = l.sourceName || l.name;
      // Only remove explicit specimen qualifiers; retain method and other clinically distinct qualifiers.
      const shortLabName=labTitle(l);
      const last = l.vals[l.vals.length - 1][2];
      const vis = l.vals.filter(([y,m,,,date])=>inR(MI(y,m))&&inDayRange(date));
      const nums = vis.map((x) => x[2]);
      if (!nums.length) nums.push(last);
      let lo = Math.min.apply(null, nums), hi = Math.max.apply(null, nums);
      if (hi === lo) { hi += 1; lo -= 1; }
      // Center the range in each row, with room above the highest point for its value.
      const H = P?40:56, halfRange = 6;
      const yOf = v => Math.round((H / 2 + halfRange * (1 - 2 * (v - lo) / (hi - lo))) * 10) / 10;
      const lipidGuidance = window.HTT_CLINICAL_REFERENCE.lipidGuidance(l);
      const education = P && window.HTT_TEST_EDUCATION ? window.HTT_TEST_EDUCATION.lookup({...l,displayName:shortLabName}) : null;
      const unit = String(l.unit || '').replace(/\{1\.73_m2\}/g, '1.73 m²');
      const withUnit = value => [value, unit].filter(part => part !== '').join(P&&unit==='%'?'':' ');
      const lineNote=l.demoLine?'The line connects sample results by date. Some test details are missing, so the results may not be directly comparable.':l.comparisonNote;
      const dots = vis.map(([y, m, v, recordedFlag], i) => {
        const mm = MI(y, m), id = 'lab-' + k + '-' + i, cy = yOf(v);
        // Separate results in the same month along the time axis, keeping
        // markers and polyline vertices at exactly the same coordinates.
        const repeated=[vis[i-1],vis[i+1]].some(x=>x && x[0]===y && x[1]===m);
        const day=Number(vis[i][4]?.slice(8,10));
        const offset=repeated && day ? (day-1)/new Date(y,m,0).getDate() : 0;
        const left=pos(Math.min(rTo,mm+offset));
        const assessment=window.HTT_CLINICAL_REFERENCE.classify(l,v,recordedFlag,Number.isInteger(PT.birthYear)?y-PT.birthYear-1:NaN);
        const guide=assessment.flag==='unknown' && l.demoGuide;
        // General references for this adult teaching case only.
        // https://my.clevelandclinic.org/health/diagnostics/22629-b-type-natriuretic-peptide
        const resultFlag=guide==='nt' ? (v>=125?'high':'normal') : assessment.flag;
        const flagText={high:'Above normal',low:'Below normal',normal:'Normal',unknown:'Range varies'}[resultFlag];
        const resultColor={high:'var(--alert-red)',low:'var(--lab-low)',normal:'var(--lab-normal)',unknown:'#FFFFFF'}[resultFlag];
        // Use the full series, including results just outside the displayed date window.
        const point=vis[i], prior=l.vals[l.vals.indexOf(point)-1];
        const displayValue=value=>withUnit(P?resultText(value):Number.isInteger(value)?value.toLocaleString('en-US'):value);
        const displayDay=x=>x[4]?visitDay(x[4]):resultDay(x);
        const rows=[['Your result',displayValue(v),'current',displayDay(point)]];
        if(!P){
          if(prior && !l.isolated && (!l.noTrend || l.demoLine) &&
            (prior[4] && point[4] ? Date.parse(prior[4])<Date.parse(point[4]) : MI(prior[0],prior[1])<mm)){
            rows.push(['Previous result',displayValue(prior[2]),'previous',displayDay(prior)]);
          }
          const context=labContext(l,point,false);
          if(context)rows.push(['Result details',context]);
          const comparison = {low:'below', high:'above', normal:'within'}[resultFlag];
          if (guide) {
            rows.push(['How it compares',flagText+' for this example. The lab did not supply a range.'],
              ['General reference',guide==='ef'?'55–70% (American Heart Association)':'Below 125 pg/mL for adults under 75 (Cleveland Clinic)']);
          } else if (assessment.reference) {
            const range = assessment.reference.split('; ').map(limit => {
              const [,sign,number] = limit.split(/^(≥|≤) /);
              return withUnit(number) + (sign === '≥' ? ' or higher' : ' or lower');
            }).join(' and ');
            rows.push(['How it compares', 'Your result is ' + comparison + ' the general adult range.'],
              ['General adult range', range + '. Your lab did not give a range for this result.']);
          } else {
            const hasRange=!l.rangeIssue && l.ref && l.ref!=='Not supplied';
            const badge={high:'Above range',low:'Below range',normal:'Within range'}[resultFlag];
            if(hasRange){
              const range=String(l.ref).replace(/\{1\.73_m2\}/g,'1.73 m²');
              const numeric=/^[≥≤] -?[\d.]+(?:; ≤ -?[\d.]+)?$/.test(range);
              rows.push(['Range from your lab',numeric?withUnit(range.replace(/^≥ (.+); ≤ (.+)$/,'$1–$2')):range,'range',badge,resultFlag]);
            }else if(l.rangeIssue)rows.push(['Reference range',l.rangeIssue,'range']);
            if(comparison)rows.push(['How it compares',assessment.basis==='Recorded laboratory interpretation' || !hasRange
              ? 'Your lab marked this result as '+({low:'low',high:'high',normal:'normal'}[resultFlag])+'.'
              : 'Your result is '+comparison+' the range listed by your lab.','meaning']);
            else if(!hasRange && !l.rangeIssue)rows.push(['How it compares','There is no range listed for comparison.']);
          }
          if(education)rows.push(['What this test measures',education.text,'education']);
          if(lineNote)rows.push(['Comparing these results',l.demoLine?'Some test details are missing, so these results may not be directly comparable.':lineNote,'caution']);
          if (lipidGuidance.length) rows.push(['About this test', lipidGuidance[0][1]]);
        }
        putDet(id, {t:shortLabName, c:'var(--text)',
          isLabPoint:true, lab:P?()=>labHistory(l,point):null, l:rows, n:''}, 'lab:' + k);
        const tip=[shortLabName,withUnit(resultText(v)),resultDay(point),flagText,guide?'general reference for this example':''].filter(Boolean).join(' · ');
        return Object.assign(dotBase(id, left, 14, resultColor,tip),
          { month:mm,size:P?11:8, top: cy, ml: 0, cy, tipTop: cy - 8, valTop: P?cy:cy - 20, v: String(resultText(v)), showVal: i === vis.length - 1, labFlag:resultFlag, resultDate:resultDay(point), resultValue:withUnit(resultText(v)), aria:tip, radius:'50%', rot:'0deg', border:resultFlag==='unknown'?'1.5px solid var(--lab-neutral)':'1.5px solid #fff' });
      });

      const summaryId = 'lab-summary:' + ctx + ':' + k;
      const lastDate = l.vals[l.vals.length - 1];
      putDet(summaryId, {t:l.name,c:'var(--records)',l:[['Latest result',withUnit(resultText(last))],['Latest recorded',resultDay(lastDate)],['Result details',labContext(l,lastDate)],...(lineNote?[['Comparison',lineNote]]:[]),['Reference range',l.ref || 'Not supplied'],...lipidGuidance].concat(education ? [['What is this test?',education.text],['Education source',education.source]] : []).concat(l.sourceName && l.sourceName!==l.name ? [['Original test name',l.sourceName]] : []).concat(l.code ? [['Test code',l.code]] : []),n:'Select a result on the timeline for its individual details.'}, 'lab:'+k);
      return R(Object.assign({ isLab: true, h: H, bg: '#FFFFFF', label: shortLabName+(l.seriesLabel?' · '+l.seriesLabel:''), fullLabel: l.name === fullLabName ? fullLabName : l.name + ' — ' + fullLabName, labNamePick:pick(summaryId), labNameAria:P?'View details for '+shortLabName:'View test details for '+(l.sourceName || l.name), hasEducation:!!education, educationText:education?.text||'', educationId:'education-'+ctx+'-'+k, educationSource:education?.source||'', color: 'var(--text)',
        dots, pts: dots.length<2 || (l.noTrend && !l.demoLine)?'':dots.map((d) => d.left + ',' + d.cy).join(' '), refLines: [], encLines: ACUTE.filter((e) => inR(e.m)).map((e) => ({ left: pos(e.m), color: ENC[e.type][1] })), badge: badgeFor('lab:' + k, ctx), pop: popFor('lab:' + k, ctx), domId: 'row-' + ctx + '-lab-' + k }, rel || {}));
    };
    const TAG = { off: ['Off-label', 'background:var(--selected-bg);color:var(--link)'], hand: ['Added by hand', 'background:var(--page-bg);color:var(--text-2)'], linked: ['Linked here', 'background:var(--selected-bg);color:var(--link)'], pat: ['Patient-reported', 'background:var(--selected-bg);color:var(--link)'] };
    // Display only: retain original medication identity and source orders.
    const medicineParts = name => {
      const clean = name.replace(/^\s*\d+(?:[.,]\d+)?\s*(?:hr|hours?|days?|weeks?)\b\s*/i,'').trim();
      // Recognize the two ingredients explicitly, retaining both strengths and their order.
      const combo = clean.match(/^(sacubitril|valsartan)(?:\s+(\d+(?:\.\d+)?\s*mg))?\s*(?:\/|and|with|\+)\s*(sacubitril|valsartan)\s+(\d+(?:\.\d+)?\s*mg)(?:\s*\/\s*(\d+(?:\.\d+)?\s*mg))?\s*((?:oral\s+)?tablets?(?:\s*\[[^\]]+\])?)?$/i);
      if (combo && combo[1].toLowerCase() !== combo[3].toLowerCase() && Boolean(combo[2]) !== Boolean(combo[5])) {
        const first = combo[1].toLowerCase(), second = combo[3].toLowerCase();
        const firstDose = combo[2] || combo[4], secondDose = combo[2] ? combo[4] : combo[5];
        return {combination:true,name:first.charAt(0).toUpperCase()+first.slice(1)+'/'+second,strength:firstDose+' / '+secondDose,formulation:combo[6] || ''};
      }
      // Require a strength for each ingredient so concentrations like MG/ML stay intact.
      const parts = clean.split(/\s*\/\s*(?=[a-z])/i);
      if (parts.length > 1) {
        const ingredients = parts.map(part => part.match(/^(.+?)\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|µg|ug|g|units?|iu|meq|mmol|%))(?=\s|$)(.*)$/i));
        if (ingredients.every(Boolean) && ingredients.slice(0,-1).every(m => !m[3].trim())) {
          const label = ingredients.map(m => m[1].replace(/\s+hydrochloride$/i,'').trim().toLowerCase()).join(' / ');
          return {combination:true, name:label.charAt(0).toUpperCase()+label.slice(1),
            strength:ingredients.map(m => m[2]).join(' / '),
            formulation:[name.slice(0,name.indexOf(clean)).trim(), ingredients.at(-1)[3].trim()].filter(Boolean).join(' ')};
        }
      }
      const strength = clean.match(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|µg|ug|g|units?|iu|meq|mmol)\b|\b\d+(?:\.\d+)?\s*%/i);
      if (!strength || strength.index < 1) return {name, strength:'', formulation:''};
      const prefix=clean.slice(0,strength.index).trim();
      const tail=clean.slice(strength.index);
      // Keep ambiguous or multi-ingredient product names intact rather than dropping ingredients.
      if (!prefix || /\b(?:and|with)\s*$/i.test(prefix) || /\b(?:and|with)\b/i.test(tail) || /\d/.test(prefix)) return {name,strength:'',formulation:''};
      const dose=tail.match(/^\d+(?:\.\d+)?\s*(?:mg|mcg|µg|ug|g|units?|iu|meq|mmol|%)(?:\s*\/\s*(?:\d+(?:\.\d+)?\s*)?(?:actuations?|actuat|act|doses?|mg|mcg|g|ml|l|units?))?/i);
      if(!dose) return {name,strength:'',formulation:''};
      const rest=tail.slice(dose[0].length).trim();
      const formulation=rest.replace(/\[[^\]]+\]/g,'').trim();
      const allowed=/^(?:(?:oral|extended|delayed|release|immediate|film|coated|chewable|disintegrating|sublingual|buccal|mucosal|topical|inhalation|nasal|ophthalmic|otic|rectal|vaginal|injectable|injection|solution|suspension|tablets?|capsules?|cream|ointment|patch|spray|powder|gel|pill|liquid|prefilled|syringes?|pens?|autoinjectors?|auto|injectors?|for|enteric|24|12|hour|hr|er|xr|sr|dr|[ -])+)?$/i;
      if(!allowed.test(formulation)) return {name,strength:'',formulation:''};
      const release=/\b(?:extended release|delayed release|immediate release|ER|XR|SR|DR)\b/i.exec(formulation);
      const short=prefix.charAt(0).toUpperCase()+prefix.slice(1)+(release ? ' '+({'extended release':'ER','delayed release':'DR','immediate release':'IR'}[release[0].toLowerCase()] || release[0].toUpperCase()) : '');
      return {name:short,strength:dose[0],formulation:rest};
    };
    // Shorten only unambiguous, uncomplicated recorded SIGs; retain the complete source in details.
    const conciseSig = (product, raw) => {
      const sig=String(raw||'').trim();
      if(!sig || /^Directions not supplied$/i.test(sig)) return product.strength ? product.strength.replace(/\bMG\b/gi,'mg')+' · Directions not recorded' : 'Directions not recorded';
      const plainStrength=String(product.strength||'').replace(/\bMG\b/gi,'mg').replace(/\bMCG\b/gi,'mcg').replace(/\bML\b/gi,'mL').replace(/\s*\/\s*/g,'/');
      const simple=sig.match(/^(?:Take\s+)?(\d+(?:\.\d+)?|one|two|half|1\/2)\s*(?:a\s+)?(?:tablets?|capsules?)\s+(daily|once daily|once a day|twice daily|twice a day|three times daily|three times a day|every other day|at bedtime|as needed|once weekly|once a week|weekly|every \d+ days?)\.?$/i);
      if(simple){
        const q=({one:1,two:2,half:0.5,'1/2':0.5})[simple[1].toLowerCase()] ?? Number(simple[1]);
        const freq=simple[2].toLowerCase();
        const single=plainStrength.match(/^(\d+(?:\.\d+)?)\s*(mg|mcg|g)$/i);
        const solid=/\b(?:tablet|capsule)s?\b/i.test(product.formulation||'');
        if(solid && single && Number.isFinite(q) && q>0){
          const amount=Number((q*Number(single[1])).toPrecision(12));
          return amount+' '+single[2].toLowerCase()+' '+freq;
        }
        if(solid && q===1 && /^\d+(?:\.\d+)?\s*mg\/\d+(?:\.\d+)?\s*mg$/i.test(plainStrength))return plainStrength+' '+freq;
      }
      const injection=sig.match(/^Inject\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|units?))\s+(under the skin|subcutaneously)\s+(once weekly|once a week|weekly|daily|every \d+ days?)\.?$/i);
      if(injection)return injection[1]+' under the skin '+injection[3];
      return pfd(sig);
    };
    // Keep the dose separate from the display-only frequency and restart labels.
    const timelineDose = (product, raw) => {
      const sig=String(raw||'').trim();
      const normalized=conciseSig(product,sig);
      if(!sig || /^(?:Directions|Administration dose) not (?:supplied|recorded)/i.test(sig))return '';
      const dose=normalized.match(/^(?:Qty:\s*|Take\s+|Inject\s+|Apply\s+|Give\s+|Infuse\s+)?(\d[\d,]*(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?(?:\s*(?:–|to|-)\s*\d[\d,]*(?:\.\d+)?)?\s*(?:mg|mcg|µg|μg|g|mL|L|units?|IU|mEq|mmol|tablets?|capsules?|puffs?|drops?|sprays?|patch(?:es)?)(?:\s*\/\s*(?:m2|m²|kg|mL|L|hr|h|day|d|(?:\d+(?:\.\d+)?\s*)?(?:mg|mcg|g|units?)))?)(?=\s|[·,;.]|$)/i);
      if(dose)return dose[1].replace(/\s*\/\s*/g,'/').replace(/\/m2\b/g,'/m²');
      return '';
    };
    const changeFill='color-mix(in srgb, var(--records) 35%, var(--card-bg))';
    const changeBorder='var(--records)';
    function plainFrequency(sig){
      // Only shorten simple schedules. Leave compound or unclear directions in the details.
      if(/;|\b(?:then|or|except|alternat\w*|taper|up to)\b/i.test(sig))return '';
      const schedules=[
        [/\b(?:as needed|prn)\b/i,'as needed'],
        [/\b(?:every other day|every 2 days)\b/i,'every other day'],
        [/\b(?:once a week|weekly)\b/i,'once a week'],
        [/\bat bedtime\b/i,'at bedtime'],
        [/\b(?:three times (?:a day|daily)|tid)\b/i,'three times a day'],
        [/\b(?:twice (?:a day|daily)|bid)\b/i,'twice a day'],
        [/\b(?:once a day|once daily|every day|daily)\b/i,'once a day']
      ];
      for(const [pattern,label] of schedules){
        if(pattern.test(sig)){
          if(label==='once a week' && /\b(?:times|twice|biweekly)\b/i.test(sig))return '';
          if(label==='once a day' && /\b(?:times|twice|weekly|every \d+|hours?)\b/i.test(sig))return '';
          return label;
        }
      }
      return '';
    }
    // Compare the full history before clipping so zooming never changes a label.
    function regimenLabels(segments,product){
      const labels=new Map();
      let previous;
      for(const segment of segments){
        const [,start,end,sig,kind,d]=segment;
        if(kind==='gap'||kind==='administration'||d?.sourceType==='MedicationRequest'||(kind==='dispense'&&!d?.hasSupply))continue;
        const dose=timelineDose(product,sig);
        const from=d?.startMonth??MI(...start);
        const to=d?.endMonth??(end?MI(...end):Infinity);
        const current={dose,frequency:plainFrequency(sig),to,order:d?.sourceOrderId,status:d?.orderStatus};
        if(dose && previous?.dose===dose && previous.to<=from){
          if(previous.frequency!==current.frequency){
            for(const item of [previous,current])if(item.frequency)item.showFrequency=true;
          }
          const resumed=previous.status==='stopped' && previous.order!==current.order &&
            (/^\s*(restarted|resumed)\b/i.test(d?.orderNote||'') || previous.frequency===current.frequency);
          current.restart=from>previous.to||resumed;
          current.supplyGap=kind==='dispense' && from>previous.to && !resumed;
        }
        labels.set(segment,current);
        previous=current;
      }
      return labels;
    }
    const medRow = (name, ctx, rel, extraSub, view) => {
      const M = MEDS[name]; if (!M) return null;
      const displayMed = medicineParts(name);
      const PE = (st.pedit[pid] || {})[name];
      const origTxt = origOf(M);
      const peSeg = PE && !recordSource ? [name + '-pe', parseM(PE.start) || (M.segs[0] && M.segs[0][1]) || [Math.floor(NOWM / 12), NOWM % 12 + 1], PE.status === 'stopped' ? (parseM(PE.stop) || [2026, 12]) : null, PE.dose, 'pe', { t: name + ' · updated by patient', c: 'var(--link)', l: [['Dose (patient)', PE.dose || 'Not given'], ['Taking it?', PE.status === 'active' ? 'Yes' : 'No'], ['Dates (patient)', fmtD(PE.start) + ' – ' + (PE.status === 'stopped' ? fmtD(PE.stop) : 'now')], ['Changed by', PE.by], ['Changed on', PE.when], ['Original record', origTxt]], n: 'The original record is kept. Both appear in this session only.' }] : null;
      if (peSeg) putDet(peSeg[0], peSeg[5], 'med:' + name);
      const supplied=(M.supplySegments || []).concat(M.administrationSegments || []);
      const filledOrderIds=new Set(supplied.map(g=>g[5].sourceOrderId).filter(Boolean));
      // Show dispensing history in preference to redundant order dots. All original orders remain available in details.
      const SEGS = peSeg ? [peSeg] : recordSource && supplied.length
        ? supplied.concat(M.segs.filter(g=>g[4]!=='dispense' && (!filledOrderIds.has(g[5]?.sourceOrderId) || g[5]?.directionsChange))).sort((a,b)=>(a[5]?.startMonth ?? MI(a[1][0],a[1][1]))-(b[5]?.startMonth ?? MI(b[1][0],b[1][1])))
        : M.segs;
      const medActive = PE && !recordSource ? PE.status === 'active' : M.active;
      const lastSeg = SEGS.filter((g2) => g2[4] !== 'gap').pop();
      // Review the current product once, including its latest linked dispensing interval.
      const reviewSeg = recordSource && (M.routineActive ?? M.active) && !M.historyOnly ? SEGS.filter(g => g[4] !== 'gap' && g[4] !== 'administration' && (g[5]?.orderStatus === 'active' || g[4] === 'man' || g[4] === 'pe')).pop() : null;
      const AV = view && view.added;
      const regimens=regimenLabels(SEGS,displayMed);
      const segs = SEGS.map((s) => {
        const [id, a, b, label, kind, d] = s;
        const regimen=regimens.get(s);
        const displaySig = kind === 'gap' ? '' : regimen?.dose ?? timelineDose(displayMed,label);
        const barLabel=(regimen?.restart?'Restarted ':'')+displaySig+(regimen?.showFrequency?' '+regimen.frequency:'');
        const change=d?.sourceType==='MedicationRequest' && !!d.directionsChange;
        // Keep the full timeline dose beside the original directions, even on narrow bars.
        const detail = det[id];
        if(id===st.picked && displaySig && detail && !detail.l.some(([key])=>key==='Dose'||key==='Timeline dose')){
          detail.l=[['Timeline dose',displaySig],...detail.l];
        }
        const orderDay=change && d.orderDate?.match(/^(\d{4})-(\d{2})-(\d{2})/);
        const sm = orderDay ? MI(+orderDay[1],+orderDay[2])+(+orderDay[3]-1)/new Date(Date.UTC(+orderDay[1],+orderDay[2],0)).getUTCDate()
          : d?.startMonth ?? MI(a[0], a[1]);
        const em = change ? sm : d?.endMonth ?? (b ? MI(b[0], b[1]) : NOWM + 1);
        if (em < rFrom || (em===rFrom && sm<rFrom) || sm >= rTo + 1) return null;
        const left = Math.max(0, pos(sm)), right = Math.min(100, pos(em));
        const width = Math.max(0.6, Math.round((right - left) * 10) / 10);
        const cst0 = CONF[name] && !(CONF[name].status === 'yes' && needsDoseDetails(name)) ? CONF[name].status : null;
        const gap = kind === 'gap', man = kind === 'man', pe = kind === 'pe';
        const disp=kind==='dispense', admin=kind==='administration', orderMark=recordSource && d?.sourceType==='MedicationRequest', sourceStatus=d?.orderStatus || '';
        const neutral=!!recordSource && !['active','stopped','cancelled'].includes(sourceStatus) && !man && !pe;
        const active = recordSource && !man && !pe ? sourceStatus==='active' : (!PE && cst0 === 'no' && s === lastSeg) ? false : medActive;
        const near = (x) => selEv && x > rFrom && x - selEv.m >= -2 && x - selEv.m <= 1;
        // A quick glance, not a duplicate of the full source detail panel.
        const fullSig=String(label||'').trim();
        const sigParts=fullSig.split(/\s+·\s+/);
        // Administration labels may contain a dose, a route, and a second full SIG.
        // Prefer the complete supplied SIG when present rather than repeat its dose and route.
        let quickSig=admin&&sigParts.length>2?sigParts.slice(2).join(' · '):fullSig;
        quickSig=quickSig.replace(/\b1\s+time(?:\(s\)|s)?\s+every\s+/gi,'every ').replace(/\b(\d+)\s+day\(s\)/gi,(_,n)=>n+' day'+(n==='1'?'':'s'));
        const dosePrefix=quickSig.match(/^(?:Qty:\s*|Take\s+|Inject\s+|Apply\s+|Give\s+|Infuse\s+)?(\d[\d,]*(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?(?:\s*(?:–|to|-)\s*\d[\d,]*(?:\.\d+)?)?\s*(?:mg|mcg|µg|μg|g|mL|L|units?|IU|mEq|mmol|tablets?|capsules?|puffs?|drops?|sprays?|patch(?:es)?)(?:\s*\/\s*(?:m2|m²|kg|mL|L|hr|h|day|d|(?:\d+(?:\.\d+)?\s*)?(?:mg|mcg|g|units?)))?)(?=\s|[·,;.]|$)/i);
        // Only remove a duplicate prefix when it is the same dose shown separately.
        if(displaySig&&dosePrefix&&dosePrefix[1].replace(/\s*\/\s*/g,'/').replace(/\/m2\b/g,'/m²').toLowerCase()===displaySig.toLowerCase())quickSig=quickSig.slice(dosePrefix[0].length).replace(/^[\s·,;]+/,'');
        const oldTip=gap?name+'\nTreatment gap':(change?'Directions changed · ':'')+name+'\nDose: '+(displaySig||'Not recorded')+'\nDirections: '+(quickSig||'Not recorded')+
          (regimen?.supplyGap?'\nRestarted refers to a gap in recorded supply. Actual use is unconfirmed.':'');
        const cst = CONF[name] && !(CONF[name].status === 'yes' && needsDoseDetails(name)) ? CONF[name].status : null;
        const canReview = !deceased && P && !isPatientEnteredMed(name) && !gap && !admin && (recordSource ? s === reviewSeg : !disp);
        const needConf = recordSource ? canReview && (!cst || cst === 'unsure') : canReview && s === lastSeg && ((!cst && medActive && !b) || cst === 'unsure');
        const eventDate=patientDate(d?.fillStart||d?.orderDate||d?.administrationDate)||ML(sm);
        const action=disp?'Filled':orderMark?'Prescribed':admin?'Given':gap?'Supply gap':'Started';
        const frequency=plainFrequency(label);
        const tip=P?[[displayMed.name,displaySig,frequency].filter(Boolean).join(' '),
          !frequency&&quickSig&&!gap?quickSig:'',action+' '+eventDate,change?'Directions changed':'',
          regimen?.supplyGap?'Gap in recorded supply. Actual use is unconfirmed.':'',needConf?'Needs your review':''].filter(Boolean).join(' · '):oldTip;
        const dotBg = 'var(--review-bg)', dotBorder = 'var(--review-text)';
        const stoppedSupply = ['stopped','cancelled'].includes(sourceStatus) || (s===reviewSeg && (cst==='no' || PE?.status==='stopped'));
        const supplyColor = stoppedSupply ? 'var(--med-stopped)' : 'var(--med-bar)';
        const supplyInk = stoppedSupply ? 'var(--text-muted)' : 'var(--med-bar-text)';
        const supplyBorder = stoppedSupply ? '1px solid var(--med-stopped-border)' : '1px solid var(--med-bar-border)';
        return Object.assign({ left, width, mid: Math.round((left + width / 2) * 10) / 10, needConf, dotBg, dotBorder, reviewMarkStyle: orderMark ? 'left:50%;transform:translate(-50%,-50%)'+(d.directionsChange?' rotate(-45deg)':'') : '', aria: tip.replace(/\n/g, ', ') + (needConf ? ', Needs your review' : ''),
          pick: event => { pick(id)(event); if (canReview) this.setState({ confPop: (narrowNow()?ctx:'detail') + '|' + name, editPop: null, cf: reviewDraft(name), cfErr: '', mTab: 'timeline' }); }, label: orderMark ? '' : barLabel, orderId:d?.sourceOrderId, orderCaption: false, caption: displaySig, sourceName:name, sourceId:id, isSupply:(disp && !!d.hasSupply)||admin, isOrderMarker:orderMark, isDoseChange:change, isAdministration:admin, statusNotRecorded:neutral && !orderMark && !admin && !(disp && d.hasSupply) && !gap, markerStyle:orderMark ? (needConf && !d.directionsChange ? 'width:16px;height:16px;border-radius:50%;transform:translate(-50%,0);padding:0;min-width:0;overflow:visible' : d.directionsChange?'width:13px;height:13px;border-radius:2px;transform:translate(-50%,0) rotate(45deg);padding:0;min-width:0;overflow:visible;z-index:4':'width:12px;height:12px;border-radius:50%;transform:translate(-50%,1px);padding:0;min-width:0') : '', actualRight:right, captionAlign: left > 65 ? 'right: ' + (100-left) + '%; transform: translateX(-6px)' : 'left: ' + left + '%; transform: translateX(6px)', barDisplay:'block',captionTop:8,
          shadow: (near(sm) || (b && near(em))) ? '0 0 0 2px #fff, 0 0 0 5px ' + BRICK : 'none',
          bg: orderMark && needConf && !d.directionsChange ? 'var(--review-bg)' : change ? changeFill : admin ? 'var(--med-bar)' : disp&&d.hasSupply ? supplyColor : orderMark ? 'var(--page-bg)' : gap ? 'repeating-linear-gradient(45deg,var(--border) 0 4px,#fff 4px 8px)' : neutral ? 'var(--border)' : man ? (active ? 'var(--med-bar)' : 'var(--med-stopped)') : active ? 'var(--med-bar)' : 'var(--med-stopped)',
          fg: orderMark&&d.directionsChange ? 'var(--review-ink)' : admin ? 'var(--selected-text)' : disp&&d.hasSupply ? supplyInk : orderMark ? 'var(--text-2)' : neutral ? 'var(--text-2)' : active ? 'var(--med-bar-text)' : 'var(--text-muted)', border: orderMark && needConf && !d.directionsChange ? '1px solid var(--review-text)' : change ? '2px solid '+changeBorder : admin ? '1px solid var(--med-bar-border)' : disp&&d.hasSupply ? supplyBorder : orderMark ? '1px solid var(--text-muted)' : gap ? (AV ? '2px solid var(--link)' : '1px solid var(--med-stopped-border)') : AV ? '2px solid var(--link)' : pe ? '2px solid var(--link)' : neutral ? '1px solid var(--med-stopped-border)' : man ? (active ? '2px dashed var(--med-bar-border)' : '2px dashed var(--med-stopped-border)') : active ? '1px solid var(--med-bar-border)' : '1px solid var(--med-stopped-border)' }, hover(ctx + '-' + id, left + width / 2, tip));
      }).filter(Boolean);
      // Source orders remain discrete dated markers. Show a single caption per row,
      // with the reconciled regimen clearly identified rather than overwriting past orders.
      if (recordSource && (segs.length || PE)) {
        const latest = segs.length ? segs.reduce((a,b)=>a.left>=b.left?a:b) : null;
        if (!PE) {
          if(latest)latest.orderCaption = !latest.isSupply && !!latest.caption; for(const seg of segs)if(seg.isDoseChange && seg.caption)seg.orderCaption=true;
        } else {
          const reported = PE.status === 'stopped' ? T('Patient reports stopped','You reported stopping') : T('Patient reported: ','You reported: ') + pfd(PE.dose || 'Directions not supplied');
          const id = 'reported-regimen:' + ctx + ':' + name;
          putDet(id,{t:name+' · '+T('Reported regimen','Your reported regimen'),c:PE.status==='stopped'?'var(--text-2)':'var(--confirmed-text)',l:[['Reported directions',PE.dose || 'Not supplied'],['Reported status',PE.status],['Reported on',PE.when || 'Not supplied'],['Reported by',PE.by || 'Not supplied'],['Original record',origTxt]],n:'This update does not change historical prescription orders or establish treatment duration.'},'med:'+name);
          const left = pos(NOWM);
          if(left>=0 && left<=100) {
            const tip = name+'\nDose: '+(timelineDose(displayMed,PE.dose)||'Not recorded')+'\nDirections: '+(PE.dose||'Not recorded');
            segs.push(Object.assign({left,width:0,mid:left,needConf:false,label:'',orderCaption:true,caption:PE.status==='stopped'?'Stopped':(timelineDose(displayMed,PE.dose)||'Updated'),reportedCaption:true,captionAlign:'right: '+(100-left)+'%; transform: translateX(-6px)',bg:PE.status==='stopped'?'var(--med-stopped)':'var(--confirmed-bg)',fg:PE.status==='stopped'?'var(--text-2)':'var(--confirmed-text)',border:PE.status==='stopped'?'1px solid var(--med-stopped-border)':'1px solid var(--confirmed-text)',shadow:'none',pick:pick(id),hideBar:true,barDisplay:'none',captionTop:8},hover(id,left,tip)));
          } else if(latest)latest.orderCaption=!!latest.caption;
        }
      }
      const ticks = (M.adm || []).map((a, i) => { const m = MD(a[0], a[1], a[2]); if (!inR(m)) return null; const left = pos(m), id = name + '-adm' + i;
        return Object.assign({ left, pick: pick(id) }, hover(ctx + '-' + id, left, name + ' · given ' + MN[a[1] - 1] + ' ' + a[2] + ', ' + a[0] + '\n' + a[3])); }).filter(Boolean);
      const marks = st.notes ? (M.marks || []).map(([id, at, d]) => { const mm = MI(at[0], at[1]); if (!inR(mm)) return null; return Object.assign(dotBase(id, pos(mm), 18, 'var(--text)', d.t + ' · ' + ML(mm) + '\n' + d.l[0][1]), { radius: '6px', txt: 'N' }); }).filter(Boolean) : [];
      const link = ctx !== 'build' ? M.links.find((l) => l.key === ctx) : null;
      const tags = [];
      const tg = [].concat(M.man || M.manBy ? ['hand'] : [], (M.man && M.man.by === 'Patient') || M.manBy === 'Patient' ? ['pat'] : [], M.off || (link && link.off) ? ['off'] : [], link && link.linkedBy ? ['linked'] : []);
      if (AV) tags.unshift({ label: 'Added to view', style: 'background:#fff;color:var(--link);border:1px solid var(--border)' });
      tg.forEach((t) => tags.push({ label: TAG[t][0], style: TAG[t][1] }));
      if (PE) tags.push({ label: T('Patient-updated', 'Updated by you'), style: 'background:var(--selected-bg);color:var(--link)' });
      const allM = M.segs.concat(M.supplySegments || [], M.administrationSegments || []).map((g2) => [MI(g2[1][0], g2[1][1]), g2[2] ? MI(g2[2][0], g2[2][1]) : NOWM]);
      const spanLo = Math.min.apply(null, allM.map((x) => x[0])), spanHi = Math.max.apply(null, allM.map((x) => x[1]));
      const fl = view && view.flash;
      const rowObj = R(Object.assign({ label: displayMed.name, fullLabel: name, color: AV ? 'var(--link)' : 'var(--text)', hasSub: true, sub: extraSub || (P && M.why ? M.why : M.sub), subColor: medActive ? 'var(--confirmed-text)' : 'var(--text-2)',
        hasTags: tags.length > 0, tags, badge: badgeFor('med:' + name, ctx), pop: popFor('med:' + name, ctx), cpop: confPopFor(name, ctx), segs, ticks, dots: marks, h: 40,
        domId: 'row-' + ctx + '-' + name.replace(/[^A-Za-z0-9]/g, ''),
        lblBg: AV ? 'var(--selected-bg)' : 'var(--page-bg)', lblBorder: AV ? '3px solid var(--link)' : '3px solid var(--page-bg)',
        bg: fl ? 'var(--review-bg)' : 'transparent', ring: fl ? 'inset 0 0 0 2px var(--review-text)' : 'none',
        isOutside: !!AV && segs.length === 0,
        fitDates: () => allM.length && this.setState({ customRange:null, rFrom: Math.max(MI(PT.since, 1), spanLo - 2), rTo: Math.min(NOWM, spanHi + 2), focus: null }),
        canRemoveView: typeof (view && view.remove)==='function', removeView: (view && view.remove) || null, removeAria: 'Remove ' + (P?displayMed.name:name) + ' from this view' }, rel || {}));
      const outR = Object.assign({}, rowObj);
      outR.isMedSuggestion = !!(recordSource && M.links.some(l=>l.key===ctx && l.rel==='sug'));
      outR.medSourceName=name;
      outR.medicationOrigin=recordedMedNames.has(name)?'':medicationOrigin(name);
      outR.medicationOriginManual=!recordedMedNames.has(name);
      outR.medGroupKey=displayMed.strength && displayMed.formulation ? JSON.stringify([displayMed.name.toLowerCase(),displayMed.formulation.toLowerCase()]) : 'exact:'+name;
      outR.medHasSupply=!!(M.supplySegments || []).some(g=>g[5]?.hasSupply);
      // All medication rows use the same display-only remove control.
      if(outR.canRemoveView) outR.canHide=false;
      if (PE) { outR.sub = (PE.dose || 'dose not given') + ' · ' + (PE.status === 'active' ? T('taking (patient-updated)', 'taking (updated by you)') : T('not taking (patient-updated)', 'not taking (updated by you)')); outR.subColor = medActive ? 'var(--confirmed-text)' : 'var(--text-2)'; }
      if (!PE && ctx !== 'build') outR.sub = M.sub + (P ? '' : (rel && rel.sub && rel.sub.indexOf(' · also under ') >= 0 ? rel.sub.slice(rel.sub.indexOf(' · also under ')) : ''));
      { outR.subEdit = true; outR.subPlain = false; outR.editAria = 'Change dose, status, or dates for ' + name; outR.editDose = () => this.setState({ editPop: ctx + '|' + name, confPop: null, peErr: '', pe: peInit(name) }); }
      outR.epop = editPopFor(name, ctx);
      outR.hasSub = false; outR.subEdit = false; outR.subPlain = false; outR.hasTags = false; outR.tags = [];
      return outR;
    };

    // Grouped records and Build my view use the same dose and marker layout.
    function layoutMedicine(group){
      const segments=group.segs.slice().sort((a,b)=>a.left-b.left || b.width-a.width);
      const lanes=[], markers=[], changes=[];
      const height=28, pitch=height+6;
      for(const seg of segments){
        if(seg.hideBar)continue;
        if(seg.isDoseChange){changes.push(seg);continue}
        if(seg.isOrderMarker){markers.push(seg);continue}
        let lane=lanes.findIndex(right=>right<=seg.left+0.01);
        if(lane<0)lane=lanes.length;
        lanes[lane]=seg.actualRight ?? seg.left+seg.width;
        seg.barTop=(P?6:12)+lane*pitch;
      }
      for(const change of changes){
        const next=segments.find(b=>b.isSupply && b.orderId===change.orderId && b.left>=change.left-0.1);
        change.barTop=(next?.barTop??(P?6:12))+(height-13)/2;
        if(next && Math.abs(next.left-change.left)<3){
          next.afterChange=true;
          if(next.needConf)next.reviewMarkStyle='left:18px';
        }
      }
      const markerTop=(P?6:12)+lanes.length*pitch;
      for(const seg of markers)seg.barTop=markerTop+2;
      const notesTop=markerTop+(markers.length?26:0);
      for(const dot of group.dots)dot.top=notesTop;
      const captionTop=notesTop+(group.dots.length?26:0);
      // Retain only one order/report callout for a row, with supply SIGs printed inside sufficiently wide bars.
      // A visible dose label in a nearby documented span makes a second change caption redundant.
      for(const seg of segments){if(seg.isDoseChange && segments.some(other=>other!==seg && other.isSupply && other.label && other.caption===seg.caption && other.left>=seg.left-0.6 && other.left<=seg.left+3))seg.orderCaption=false;}
      const captions=segments.filter(x=>x.orderCaption);
      const keep=captions.filter(x=>x.reportedCaption).pop() || captions[captions.length-1];
      captions.forEach(x=>{x.orderCaption=x===keep;});
      if(keep && group.medHasSupply && !keep.reportedCaption && !keep.isDoseChange)keep.orderCaption=false;
      for(const seg of segments)seg.captionTop=captionTop;
      group.segs=segments;
      group.h=Math.max(P?40:52,captionTop+(keep?.orderCaption?26:0)+(P?0:6));
    }

    // condition tables
    const openKey = P ? 'openPt' : 'open';
    const firstCondition = ALL.find(c => !c.unassigned && (st.conditionMode === 'all' || chosenCondition(c))) || ALL.find(c => c.unassigned);
    const defaultPatientOpen = recordSource ? Object.fromEntries(ALL.filter(c=>!c.unassigned && chosenCondition(c)).slice(0,featuredCondition ? 1 : 3).map(c=>[c.key,true])) : (firstCondition ? { [firstCondition.key]: true } : {});
    const open = P ? ((st.openPt || {})[pid] || defaultPatientOpen) : st.open[pid], formFor = st.formFor, hiddenAll = st.hidden[pid], extraAll = st.extra[pid];
    const DXA = (st.dxAns || {})[pid] || {};
    const statusOf = (s) => {
      const v = s.status.v;
      if (P && v === 'provisional') { const a = (DXA[s.key] || {}).a;
        if (a === 'yes') return { icon: '✓', label: 'Confirmed by you', style: 'background:var(--confirmed-bg);color:var(--confirmed-text);border:1px solid var(--confirmed-bg)', text: 'You told us your care team has diagnosed this condition.' };
        if (a === 'no') return { icon: '✕', label: 'You said no', style: 'background:#fff;color:var(--text-2);border:1px solid var(--med-stopped-border)', text: 'You told us your care team hasn’t told you about this condition. Your care team will take a look.' };
        if (a === 'unsure') return { icon: '?', label: 'You’re not sure', style: 'background:var(--review-bg);color:var(--review-ink);border:1px solid var(--border)', text: 'You told us you’re not sure. Your care team can go over this with you.' };
        return { icon: '', label: 'Needs your review', style: 'background:var(--review-bg);color:var(--review-ink);border:1px solid var(--review-text);font-weight:700', text: 'Tell us whether this condition matches what your care team has told you.' }; }
      if (v === 'mixed') return { icon: '?', label: 'Source statuses differ', style: 'background:var(--review-bg);color:var(--review-ink);border:1px solid var(--border)', text: 'The source entries have different verification statuses. Select this condition in Health conditions to review its source history.' };
      if (v === 'confirmed') return { icon: '✓', label: 'Confirmed', style: 'background:var(--confirmed-bg);color:var(--confirmed-text);border:1px solid var(--confirmed-bg)', text: T(s.status.from + ' · ' + s.status.by + ', ' + s.status.date, 'Your doctor’s records list this as confirmed.') };
      if (v === 'provisional') return { icon: '?', label: 'Provisional', style: 'background:#fff;color:var(--link);border:1px dashed var(--link)', text: T('Marked provisional in source · ' + s.status.from + ' · ' + s.status.by + ', ' + s.status.date, 'Your doctor listed this as possible. It’s still being checked.') };
      if (v === 'unconfirmed') return { icon: '✕', label: T('Marked unconfirmed', 'Not confirmed'), style: 'background:#fff;color:var(--text-2);border:1px solid var(--text-muted)', text: T('Source says unconfirmed · ' + s.status.from + ' · ' + s.status.by + ', ' + s.status.date, 'Your records list this as not confirmed.') };
      if (v === 'manual') return { icon: '✎', label: 'Entered by hand', style: 'background:var(--page-bg);color:var(--text-2);border:1px solid var(--border)', text: T('Not from any source system', 'Added by your care team') };
      if (v === 'none') return { icon: '–', label: T('Unassigned items', 'Other'), style: 'background:#fff;color:var(--text-2);border:1px dashed var(--border)', text: T('Items the app can’t confidently assign stay here so they don’t disappear', 'Things we couldn’t match to one condition') };
      return { icon: '–', label: T('No status from source', 'Not stated'), style: 'background:#fff;color:var(--text-2);border:1px dashed var(--med-stopped-border)', text: T('Source didn’t send a confirmation status (' + s.status.from + '). This is not the same as unconfirmed.', 'Your records don’t include a confirmation status.') };
    };
    const testPickerFor = (key) => {
      const current=((st.testPicker || {})[pid] || {})[key] || {};
      const hidden=hiddenAll[key] || [];
      const studies=(ALL.find(s=>s.key===key)?.suggestedStudies || []).map(g=>({
        key:'study:'+g.key,name:g.label,category:'procedures',kind:'study',entries:g.entries,
        sourceName:g.entries.map(e=>e.name).join(' '),code:g.entries.flatMap(e=>(e.concept?.coding || []).map(c=>c.code)).join(' ')
      }));
      const imaging=IMGTYPES.map(t=>({key:'imaging:'+t,name:t,category:'procedures',kind:'imaging',entries:idsOfType(t),imageType:t}));
      const chosen=[...new Set((lb[key] || []).concat((extraAll[key]||[]).filter(k=>k.startsWith('lab:')).map(k=>k.slice(4))))].filter(k=>!hidden.includes('lab:'+k))
        .concat(studies.filter(g=>!hidden.includes(g.key)).map(g=>g.key))
        .concat(imaging.filter(g=>(st.imgOn[pid] || {})[key+'|'+g.imageType] && !hidden.includes('imgt:'+g.imageType)).map(g=>g.key));
      const chosenSet=new Set(chosen);
      const model=window.HTT_TESTS.model(LABS.concat(studies,imaging),chosen,current);
      const update=patch=>this.setState({testPicker:Object.assign({},this.state.testPicker,{[pid]:Object.assign({},(this.state.testPicker || {})[pid],{[key]:Object.assign({},current,patch)})})});
      const row=l=>l.category==='procedures'?{name:l.name,checked:chosenSet.has(l.key),aria:l.name+' — '+l.entries.length+' recorded '+(l.kind==='imaging'?(l.entries.length===1?'study':'studies'):(l.entries.length===1?'entry':'entries')),
        detail:l.entries.length+' recorded '+(l.kind==='imaging'?(l.entries.length===1?'study':'studies'):(l.entries.length===1?'entry':'entries')),
        toggle:e=>{
          const on=e.target.checked,ref=l.kind==='imaging'?'imgt:'+l.imageType:l.key;
          const currentHidden=this.state.hidden[pid] || {},prev=currentHidden[key] || [];
          const patch={hidden:setPid('hidden',Object.assign({},currentHidden,{[key]:on || l.kind==='imaging'?prev.filter(k=>k!==ref):[...new Set(prev.concat(ref))]}))};
          if(l.kind==='imaging') patch.imgOn=setPid('imgOn',Object.assign({},this.state.imgOn[pid],{[key+'|'+l.imageType]:on}));
          this.setState(patch);
        }
      }:({name:l.name,checked:chosenSet.has(l.key),aria:(l.sourceName || l.name)+' — '+(l.unit || 'unit not supplied')+' — '+(l.ref || 'range not supplied'),
        detail:[l.unit,l.ref && l.ref!=='Not supplied'?'Range: '+l.ref:'',l.vals.length?l.vals.length+' recorded result'+(l.vals.length===1?'':'s'):''].filter(Boolean).join(' · '),
        toggle:e=>{
          const prev=this.state.labsBy[pid][key] || [], on=e.target.checked;
          this.setState({labsBy:Object.assign({},this.state.labsBy,{[pid]:Object.assign({},this.state.labsBy[pid],{[key]:on?[...new Set(prev.concat([l.key]))]:prev.filter(k=>k!==l.key)})}),
            hidden:setPid('hidden',Object.assign({},this.state.hidden[pid],{[key]:on?(this.state.hidden[pid][key] || []).filter(k=>k!=='lab:'+l.key):[...new Set((this.state.hidden[pid][key]||[]).concat('lab:'+l.key))]})),
            manualTests:Object.assign({},this.state.manualTests,{[pid]:Object.assign({},(this.state.manualTests || {})[pid],{[key]:Object.assign({},((this.state.manualTests || {})[pid] || {})[key],{[l.key]:true})})})});
        }});
      return {query:current.query || '',group:current.group || 'all',categories:model.categories,
        selected:model.selected.map(row),hasSelected:true,
        selectedTitle:model.selectedTitle,groups:model.sections.map(g=>({name:g.name,items:g.items.map(row)})),
        summary:model.availableTitle,empty:model.empty,
        emptyText:!current.query && model.selected.length>0?'No more available items in this category. Uncheck a selected item to remove it from this view.':'No available items match. Try another name or category.',
        onQuery:e=>update({query:e.target.value}),onGroup:e=>update({group:e.target.value}),
        close:()=>this.setState({chipOpen:Object.assign({},this.state.chipOpen,{[pid]:Object.assign({},(this.state.chipOpen || {})[pid],{[key]:false})})})};
    };
    const setPid = (field, val) => Object.assign({}, this.state[field], { [pid]: val });
    const itemLabel = (key) => { const [t, ...r] = key.split(':'); const v = r.join(':');
      if (t === 'cond') return condName(v); if (t === 'med') return v; if (t === 'lab') { const l = LABS.find((x) => x.key === v); return l ? l.name : v; }
      if (t === 'personal') return st.uAdds?.[pid]?.find(a=>a.id===v)?.vals.name || 'Added by you';
      if (t === 'study') return STUDIES[v]?.label || v;
       if (t === 'img') return v === 'all' ? T('All imaging', 'All scans') : (IMGS[v] ? IMGS[v].name + ' · ' + ML(IMGS[v].m) : v);
      if (t === 'enc') return ({ hosp: 'Hospital stays', er: 'ER visits', uc: 'Urgent care visits' })[v] || v; if (t === 'rep') return T('Patient contributions', 'What you told us'); if (t === 'note') return T('Clinical notes', 'Care team notes'); return key; };
    const allKeys = [];
    ALL.forEach((s) => allKeys.push('cond:' + s.key)); MEDORDER.forEach((n) => allKeys.push('med:' + n)); LABS.forEach((l) => allKeys.push('lab:' + l.key));
    IMGORDER.forEach((id) => allKeys.push('img:' + id));

    // Use the same name ordering in condition tables and medication lists.
    const medicineSortName=n=>n.replace(/^\s*\d+(?:[.,]\d+)?\s*(?:hr|hours?|days?|weeks?)\b\s*/i,'').trim();
    const alphabeticMedicines=(a,b)=>medicineSortName(a).localeCompare(medicineSortName(b),'en',{sensitivity:'base',numeric:true}) || a.localeCompare(b,'en',{sensitivity:'base',numeric:true});
    // Section headings render their own dates; an unsectioned view keeps its standalone axis.
    const sectionKind = row => row.isEventSec ? 'events' : row.isSec ? 'medications' : row.isRecSec ? 'records' : '';
    const timelineRows=new Map();
    const withSectionAxes = (rows, cardKey) => {
      if(P)timelineRows.set(cardKey,rows);
      if (!rows.some(sectionKind)) return rows;
      const counts={events:rows.reduce((n,row)=>n+(row.visitLine||row.ptEncSub?row.dots.reduce((sum,d)=>sum+(d.count||1),0):0),0),
        records:rows.filter(r=>r.isLab||r.isStudy).length,medications:rows.filter(r=>r.medSourceName).length};
      const hasDates=row=>row.dots?.some(dot=>!dot.notesOnly)||row.segs?.length||row.ticks?.length||row.personalRecord||row.loadError;
      const empty=kind=>({emptyPeriod:true,sectionAccent:kind});
      let collapsed = false;
      let sectionAccent = '';
      return rows.flatMap((row,index) => {
        const kind = sectionKind(row);
        if (kind) {
          sectionAccent = kind === 'medications' ? 'medicines' : kind;
          const key = JSON.stringify([pid,cardKey,kind]);
          collapsed = !!st.collapsedTimelineSections?.[key];
          const toggleSection = event => { const heading=event?.currentTarget; this.setState(previous => ({
            collapsedTimelineSections: {...previous.collapsedTimelineSections,
              [key]: !previous.collapsedTimelineSections?.[key]}
          }),()=>{if(collapsed)this.reveal(heading);}); };
          const label=P?({events:'Key health events',medications:'Medications',records:'Health records'})[kind]+' ('+counts[kind]+')':row.label;
          const header={...row,label,sectionAccent,sectionOpen:!collapsed,sectionExpanded:String(!collapsed),
            sectionCaret:collapsed?'▸':'▾',toggleSection};
          const missing=P&&!collapsed&&kind!=='records'&&!rows.some(r=>hasDates(r)&&(r.loadError||(
            kind==='events'?r.visitLine||r.ptEncSub||r.isDiagnosisRow:r.medSourceName)));
          return missing?[header,empty(sectionAccent)]:[header];
        }
        // Keep actions available without revealing the collapsed clinical rows.
        if(P&&collapsed){
          if(row.isVisitEnd)return [{...row,undated:[]}];
          if(row.isMedicationEnd||row.addRecord)return [row];
          if(row.isRecordSubhead&&rows.some(r=>r.addRecord&&r.addKind===recordActions[row.recordSubkind]?.kind))return [{...row,sectionAccent}];
          return [];
        }
        if(collapsed||row.isAxis)return [];
        if(P&&row.isRecordSubhead){
          const next=rows.findIndex((r,i)=>i>index&&r.isRecordSubhead);
          if(!rows.slice(index+1,next<0?undefined:next).some(hasDates))return [{...row,sectionAccent},empty(sectionAccent)];
        }
        if(P&&(row.isLab||row.isStudy||row.isDiagnosisRow))return [{...row,sectionAccent,hasSub:row.isStudy&&row.hasSub,
          h:row.isDiagnosisRow?48:40,dots:row.dots.filter(d=>!d.notesOnly)}];
        return [{...row,sectionAccent}];
      });
    };
    const {legendRow,eventLegend,medicationLegend,labLegend,studyLegend,contributionLegend}=(()=>{
      const legendRow = entries => ({isLocalLegend:true,isLine:false,legendEntries:entries});
      const item = (label,style,mark='')=>({label,style,mark,notVisit:true});
      const swatch=(bg,border,w=24,h=10)=>'width:'+w+'px;height:'+h+'px;border-radius:4px;background:'+bg+';border:1px solid '+border;
      const circle=(bg,border,size=12)=>'width:'+size+'px;height:'+size+'px;border-radius:50%;background:'+bg+';border:1px solid '+border;
      const diamond=(bg,border)=>'width:18px;height:18px;border-radius:2px;transform:rotate(45deg);background:'+bg+';border:2px solid '+border;
      const eventLegend = [{...legendRow([
        ...['hosp','er','uc','doctor'].map(visitKind=>({
          visitKind,label:visitKind==='doctor'?'Doctor visit':ENC[visitKind][0]
        })),
        ...(P?[{visitKind:'doctor',count:2,label:'Number of visits'}]:[]),
        {...item(T('Diagnosis record','Change in your condition (diagnosed, better, worse, or ended)'),'width:24px;height:24px'),kind:'event-milestone'}
      ]),sectionAccent:'events'}];
      const medicationLegendEntries = [
        item(T('Recorded supply / taking reported','Taking'),swatch('var(--med-bar)','var(--med-bar-border)',32,14)),
        item(T('Discontinued / no longer taking','Stopped'),swatch('var(--med-stopped)','var(--med-stopped-border)',32,14)),
        item('Needs your review',circle('var(--review-bg)','var(--review-text)',18)+';color:var(--review-ink);font-weight:800','!'),
        item('Directions changed',diamond(changeFill,changeBorder)),
        item('Medication order',circle('var(--page-bg)','var(--text-muted)')),
        item('Recorded administration',swatch('var(--med-bar)','var(--med-bar-border)')),
        item('Status not recorded',swatch('var(--border)','var(--med-stopped-border)')),
        item('Treatment gap',swatch('var(--page-bg)','var(--med-stopped-border)'))
      ];
      // Keep the core key visible and add specialized symbols only when displayed.
      const medicationLegend = rows => {
        const bars = rows.filter(row=>row.medSourceName)
          .flatMap(row=>row.segs||[]).filter(bar=>!bar.hideBar&&bar.barDisplay!=='none');
        const used = [
          bar=>bar.isOrderMarker&&!bar.isDoseChange&&!bar.needConf,
          bar=>bar.isAdministration,
          bar=>bar.statusNotRecorded,
          bar=>String(bar.bg).includes('repeating-linear-gradient')
        ];
        return medicationLegendEntries.filter((_, index)=>index<4||bars.some(used[index-4])).map((entry, index)=>
          index===2 && !bars.some(bar=>bar.needConf) ? {...entry,style:circle('var(--card-bg)','var(--text-muted)',18)+';color:var(--text-muted);font-weight:800'} : entry
        );
      };
      const labLegend = [
        item('Above normal','display:inline-block;width:16px;height:16px;background:var(--alert-red);clip-path:polygon(50% 0,100% 100%,0 100%)'),
        item('Normal',circle('var(--lab-normal)','var(--lab-normal)',16)),
        item('Below normal','display:inline-block;width:16px;height:16px;background:var(--lab-low-icon) center / contain no-repeat'),
        item('Range varies',circle('#FFFFFF','var(--lab-neutral)',16)),
        item('Results over time','width:24px;height:2px;background:var(--lab-neutral)')
      ];
      const studyLegend = [
        {...item('Test with a report','width:22px;height:22px'),kind:'test-report'},
        {...item('Test done, no report found','width:22px;height:22px'),kind:'test-no-report'},
        {...item('Procedure','width:22px;height:22px'),kind:'procedure'}
      ];
      const contributionLegend = [item('Patient-reported information',circle('var(--link)','var(--link)'))];
      return {legendRow,eventLegend,medicationLegend,labLegend,studyLegend,contributionLegend};
    })();
    // Group legends with their own Health Records rows, even when those rows have no dated markers.
    // Keep the card association local. It is not a clinical link or part of the shared narrative.
    const recordActions={
      labs:{topic:'tests',kind:'lab',help:'A result from another lab, or a reading you took at home'},
      procedures:{topic:'procs',kind:'procedure',help:'A scan, heart test, or procedure done somewhere else'}
    };
    const cardRecords=(kind,cardKey,removable)=>{
      const action=recordActions[kind];
      if(!P||!cardKey||!action)return [];
      const {topic,help}=action;
      const hidden=hiddenAll[cardKey]||[];
      const own=localEntries(topic).filter(a=>a.vals.timelineCard===cardKey&&!hidden.includes('personal:'+a.id))
        .map(a=>({...removable('personal:'+a.id,a.vals.name),personalRecord:true,recordText:additions.describe({...a,vals:{...a.vals,date:patientDate(a.vals.date)}})}));
      if(!deceased){
        own.push({addRecord:()=>openRecordForm(topic,cardKey),addKind:action.kind,
          addTitle:topic==='tests'?'Add a lab or vital':'Add a test or procedure',addHelp:help});
      }
      return own;
    };
    const withRecordLegends = (rows, conditionCard, removable) => {
      const records = rows.map(withLabPicker);
      const groups = [
        ['Labs and vitals','labs',records.filter(r=>r.isLab).concat(conditionCard ? loadErrors(['Observation']) : []),labLegend],
        ['Tests and procedures','procedures',records.filter(r=>r.isStudy).concat(conditionCard ? loadErrors(['DiagnosticReport','Procedure']) : []),studyLegend],
        ['Patient contributions','contributions',records.filter(r=>r.isContribution),contributionLegend]
      ];
      for(const [,kind,items] of groups)items.push(...cardRecords(kind,conditionCard,removable));
      const assigned = new Set(groups.flatMap(group=>group[2]));
      return [
        ...groups.flatMap(([label,recordSubkind,items,entries]) => items.length || (!records.length && recordSubkind==='labs')
          ? [{isRecordSubhead:true,isLine:false,label,recordSubkind},...items,{...legendRow(entries),sectionAccent:'records'}]
          : []),
        ...records.filter(row=>!assigned.has(row))
      ];
    };
    const eventRow = row => Object.assign({}, row, {
      eventRowKind:row.ptEncSub||row.visitLine?'visit':'milestone',
      bg:'#FFFFFF', lblBg:'#FFFFFF', lblBorder:'4px solid var(--link)', color:'var(--text-2)', h:row.visitLine?Math.max(40,row.lanes*32+8):48,
      dots:(row.dots||[]).map(d=>{
        if(row.visitLine){const size=d.visitKind==='hosp'?26:24;return {...d,size,top:20-size/2+32*d.lane,ml:-size/2,eventMarker:'visit'}}
        if (row.ptEncSub) {
          const size=P?(d.visitKind==='hosp'?26:24):20;
          return {...d,size,top:24-size/2,ml:-size/2,tipTop:22-size/2,
            eventMarker:'visit',rot:'0deg',txt:'',op:1};
        }
        const size = P?24:20;
        return {...d,size,top:(P?24:31)-size/2,ml:-size/2,tipTop:27-size/2,eventMarker:'milestone',rot:'0deg',
          milestoneLabel:d.milestoneName};
      })
    });
    const noCardKey = '__no_condition__';
    const openContribution = key => this.setState({ formFor: key, histOpen:null, fErr: '', f: Object.assign({}, BLANK, key===noCardKey ? {kind:'Missing condition'} : {}) }, () => { requestAnimationFrame(() => { const card = document.getElementById(key===noCardKey ? 'standalone-note' : 'card-'+key); const form = card && card.querySelector('.htt-contribution-form, .form'); if (!form) return; const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; const rect = form.getBoundingClientRect(); const banner = document.querySelector('.htt-floating-sources'); const viewport = window.visualViewport; const top = viewport ? viewport.offsetTop : 0; const bottom = top + (viewport ? viewport.height : window.innerHeight); const bannerRect = banner && banner.getBoundingClientRect(); const visibleBottom = bannerRect && bannerRect.height > 0 && bannerRect.top < bottom ? Math.max(top, bannerRect.top) : bottom; const safeTop = top + 12; const safeBottom = visibleBottom - 16; const available = Math.max(0, safeBottom - safeTop); if (P) form.style.setProperty('--contribution-height', Math.max(220, available) + 'px'); const targetTop = safeTop + Math.max(0, (available - form.getBoundingClientRect().height) / 2); window.scrollBy({top:rect.top-targetTop,behavior:reduced?'auto':'smooth'}); if (P) form.focus({preventScroll:true}); }); });
    const unavailable = recordSource?.unavailable || [];
    const typeLabels = {
      Condition:'health conditions', MedicationRequest:'prescription orders',
      MedicationStatement:'reported medication use', MedicationDispense:'pharmacy fills',
      MedicationAdministration:'medication doses given', AllergyIntolerance:'allergies',
      Observation:'lab results and vital signs', Encounter:'visits', Immunization:'vaccinations',
      Procedure:'procedures', DiagnosticReport:'test reports'
    };
    const missingNames = types => new Intl.ListFormat('en').format(types.map(type => typeLabels[type]));
    const loadErrors = types => types.filter(type => unavailable.includes(type))
      .map(type => ({loadError:typeLabels[type], isLine:false}));
    const medicationRows = new Map();
    const tablesCond = ALL.map((s) => {
      const hid = hiddenAll[s.key] || [], ext = extraAll[s.key] || [];
      const custOn = st.cust === s.key && !P;
      const canHide = custOn;
      const hideFn = (ref) => () => { const current=this.state.hidden[pid] || {}; this.setState({hidden:setPid('hidden',Object.assign({},current,{[s.key]:[...new Set((current[s.key]||[]).concat(ref))]}))}); };
      const removable=(ref,label)=>({canRemoveView:true,removeView:hideFn(ref),removeAria:'Remove '+label+' from this view',canHide:false});
      const eventRows=[R({isEventSec:true,isLine:false,label:'Key health events'}),...loadErrors(['Encounter'])];
      if(P)eventRows.push(eventRow(visitRow(s.key,false)),eventRow(visitRow(s.key,true)));
      else if(!unavailable.includes('Encounter'))eventRows.push(eventRow(encRow(s.key,['hosp','er','uc'],true)));
      if (s.dx.length || (recordSource && !s.custom && !s.unassigned)) eventRows.push(eventRow(dxRow(s)));
      if(P&&!deceased)eventRows.push({isVisitEnd:true,undated,addVisit:()=>editPatientVisit()});
      const rows = [R({ isAxis: true, isLine: false, label: 'Timeline', axRec: false })];
      const ownImg = (s.img || []).map((x) => x[0]);
      const imgIds = IMGORDER.slice();
      const imgOnT = (t) => !!(st.imgOn[pid] || {})[s.key + '|' + t];
      IMGTYPES.forEach((t) => { const ref = 'imgt:' + t; if (!imgOnT(t) || hid.indexOf(ref) >= 0) return; const ids = idsOfType(t), own = ids.filter((id) => ownImg.indexOf(id) >= 0).length;
        rows.push(Object.assign(imgRow(ids, t), relInfo(own ? 'doc' : 'unk', own ? own + ' of ' + ids.length + ' studies list this condition on the order.' : 'None of these studies list this condition on the order. Shown for consistency.', [], s.key, ref), removable(ref,t))); });
      const conditionStudies = s.suggestedStudies || [];
       const studyRefs = conditionStudies.filter(g=>!hid.includes('study:'+g.key)).map(g=>'study:'+g.key);
       for(const g of conditionStudies) {
         const ref='study:'+g.key;if(hid.includes(ref)) continue;
         rows.push(studyRow(g,s.key,Object.assign(relInfo('sug','This test may be related to this condition. Your record doesn’t say why it was ordered.',[],s.key,ref),{isSuggestedTest:true,...removable(ref,g.label)})));
       }
       const reps = REPS.filter((r) => r.sec === s.key);
      if (reps.length && hid.indexOf('rep:row') < 0) rows.push(Object.assign(repRow(reps), removable('rep:row','patient contributions')));
      const expanded = !!open[s.key];
      {
        (lb[s.key] || []).concat(ext.filter((k) => k.indexOf('lab:') === 0).map((k) => k.slice(4))).filter((k, i, a) => a.indexOf(k) === i).forEach((k) => {
          if (hid.indexOf('lab:' + k) >= 0) return;
          const isExt = ext.indexOf('lab:' + k) >= 0 && (lb[s.key] || []).indexOf(k) < 0;
          const manual=((((st.manualTests || {})[pid] || {})[s.key] || {})[k]);
          const suggested = (s.suggestedLabKeys || []).includes(k);
           const type = (s.docLabs || []).indexOf(k) >= 0 ? 'doc' : isExt || manual ? 'added' : recordSource && !suggested ? 'unk' : 'sug';
          const why = type === 'doc' ? 'The lab order lists this condition.' : type === 'added' ? 'You added this to the table (display only).' : type === 'unk' ? 'Shown for comparison; the source did not link this test to the condition.' : 'This test is commonly monitored for this condition. The record does not explicitly link the test to this condition.';
          const r = labRow(k, s.key, Object.assign(relInfo(type, why, [], s.key, 'lab:' + k), suggested && type==='sug' && recordSource ? {isSuggestedTest:true} : {}, removable('lab:'+k,LABS.find(l=>l.key===k)?.name||k)));
          if (r) rows.push(r);
        });
      }
      if (expanded) {
        const groups = (s.groups || []).concat(['Other']);
        const medNames = MEDORDER.filter((n) => !MEDS[n].historyOnly && MEDS[n].links.some((l) => l.key === s.key));
        const extMeds = ext.filter((k) => k.indexOf('med:') === 0).map((k) => k.slice(4)).filter((n) => MEDS[n] && medNames.indexOf(n) < 0);
        let list = medNames.concat(extMeds).filter((n) => hid.indexOf('med:' + n) < 0).sort(alphabeticMedicines);
        if (s.groups) list = list.map((n) => ({ n, g: groups.indexOf(MEDS[n].group) >= 0 ? groups.indexOf(MEDS[n].group) : groups.length - 1 })).sort((a, b) => a.g - b.g || alphabeticMedicines(a.n,b.n)).map((x) => x.n);
        let lastG = null;
        rows.push(R({ isSec: true, isLine: false, label: 'Medications (' + list.length + ')' }));
        list.forEach((n) => {
          const M = MEDS[n], link = M.links.find((l) => l.key === s.key);
          if (s.groups) { const g = groups.indexOf(M.group) >= 0 ? M.group : 'Other'; if (g !== lastG) { rows.push(R({ isGrp: true, isLine: false, label: g })); lastG = g; } }
          const also = M.links.filter((l) => l.key !== s.key).map((l) => { const c = ALL.find((x) => x.key === l.key); return c && c.unassigned ? 'the Not assigned list' : condName(l.key); });
          const relx = link ? relInfo(link.rel, link.why, also, s.key, 'med:' + n) : { hasRel: false };
          const isExtra = !link;
          const view = { added: isExtra, flash: st.flash === s.key + '|' + n, remove: hideFn('med:' + n) };
          const r = medRow(n, s.key, Object.assign(relx, { sub: (P && M.why ? M.why : M.sub) + (also.length ? ' · also under ' + also.join(', ') : '') + (isExtra && !also.length && !M.links.length ? ' · not assigned to a condition' : ''), canHide: canHide && !isExtra, hide: () => hideFn('med:' + n)(), hideAria: 'Hide ' + n + ' from ' + s.name }), null, view);
          if (r) rows.push(r);
        });
      }
      const histOn = st.histOpen === s.key;
      const hq = st.histQ.trim().toLowerCase();
      const linkedHere = MEDORDER.filter((n) => !MEDS[n].historyOnly && MEDS[n].links.some((l) => l.key === s.key));
      const shownLinkedHere = linkedHere.filter(n=>hid.indexOf('med:'+n)<0);
      const hiddenMatches = hid.filter(ref=>ref.startsWith('med:')).map(ref=>ref.slice(4));
      const extHere = ext.filter((k) => k.indexOf('med:') === 0).map((k) => k.slice(4));
      const histItems = !histOn ? [] : MEDORDER.slice().sort(alphabeticMedicines).map((n) => {
        const M = MEDS[n], segsM = M.segs.filter((g2) => g2[4] !== 'gap');
        const first = segsM.length ? MI(segsM[0][1][0], segsM[0][1][1]) : null, lastSeg = segsM[segsM.length - 1];
        const status = recordSource ? (M.historyOnly ? M.sub : 'Order status: ' + [...new Set((M.sourceOrders || []).map(x=>x.statusText))].join(', ')) + (first !== null ? ' · first recorded ' + ML(first) : '') : M.active ? 'Active' + (first !== null ? ' · since ' + ML(first) : '') : 'Stopped' + (lastSeg && lastSeg[2] ? ' ' + ML(MI(lastSeg[2][0], lastSeg[2][1])) : '') + (first !== null ? ' · started ' + ML(first) : '');
        const under = M.links.length ? 'Under: ' + M.links.map((l) => condName(l.key)).join(', ') : 'Not assigned to a condition';
        const assigned = linkedHere.indexOf(n) >= 0 || extHere.indexOf(n) >= 0;
        const present=assigned && !hid.includes('med:'+n);
        return { name: n, status, statusColor: M.active ? 'var(--confirmed-text)' : 'var(--text-2)', under, present, action: present ? 'Already here · show it' : '+ Add to this view', actionColor: present ? 'var(--text-2)' : 'var(--link)',
          aria: present ? n + ' is already in this table. Show it.' : 'Add ' + n + ' to this view', match: !hq || (n + ' ' + status + ' ' + under).toLowerCase().indexOf(hq) >= 0,
          pick: () => {
            const flashKey = s.key + '|' + n;
            const patch = { histOpen: null, histQ: '', flash: flashKey, [openKey]: Object.assign({}, this.state[openKey], { [pid]: Object.assign({}, open, { [s.key]: true }) }) };
            if (!assigned) patch.extra = setPid('extra', Object.assign({}, this.state.extra[pid], { [s.key]: (this.state.extra[pid][s.key] || []).concat(['med:' + n]) }));
            const hidNow = (this.state.hidden[pid][s.key] || []);
            if (hidNow.indexOf('med:' + n) >= 0) patch.hidden = setPid('hidden', Object.assign({}, this.state.hidden[pid], { [s.key]: hidNow.filter((x) => x !== 'med:' + n) }));
            if (this.state.changed) patch.changed = false;
            const domId = 'row-' + s.key + '-' + n.replace(/[^A-Za-z0-9]/g, '');
            this.setState(patch,()=>this.reveal(document.getElementById(domId)));
            setTimeout(() => { if (this.state.flash === flashKey) this.setState({ flash: null }); }, 2600);
          } };
      }).filter((h) => h.match).sort((a, b) => (a.present - b.present) || a.name.localeCompare(b.name));
      const myRevs = reviews.filter((r) => r.conds.indexOf(s.key) >= 0);
      const openN = myRevs.filter((r) => r.status === 'open').length, inrevN = myRevs.filter((r) => r.status === 'inrev').length;
      const sts = statusOf(s);
      const firstDx = s.dx.length ? s.dx.reduce((a, b) => (MI(b[0][0], b[0][1]) < MI(a[0][0], a[0][1]) ? b : a)) : null;
      const present = rows.map(() => 0);
      const presentKeys = ['cond:' + s.key].concat(MEDORDER.filter((n) => MEDS[n].links.some((l) => l.key === s.key)).map((n) => 'med:' + n)).concat((lb[s.key] || []).map((k) => 'lab:' + k)).concat(imgIds.map((id) => 'img:' + id)).concat(ext);
      const addOpts = [{ v: '', label: 'Choose an item…' }].concat(allKeys.filter((k) => k.indexOf('cond:') !== 0 && presentKeys.indexOf(k) < 0).map((k) => ({ v: k, label: (k.indexOf('med:') === 0 ? 'Med: ' : k.indexOf('lab:') === 0 ? 'Result: ' : 'Imaging: ') + itemLabel(k) })));
      const hiddenList = hid.map((ref) => ({ label: ref === 'img:row' ? 'Imaging' : ref.indexOf('imgt:') === 0 ? ref.slice(5) : ref === 'rep:row' ? 'Patient contributions' : itemLabel(ref), restore: () => this.setState({ hidden: setPid('hidden', Object.assign({}, hiddenAll, { [s.key]: hid.filter((x) => x !== ref) })) }) }));
      const buildSel = presentKeys.filter((k) => hid.indexOf(k) < 0).concat(studyRefs).concat(['enc:hosp', 'enc:er', 'enc:uc']).concat(reps.length ? ['rep:all'] : []).filter((k, i, a) => a.indexOf(k) === i);
      // Keep date axis first; medication rows and their add control precede other records.
      const medStart=rows.findIndex(r=>r.isSec);
      const orderedRows=medStart>=0 ? [rows[0],...eventRows,...rows.slice(medStart),{isMedicationEnd:true},R({isRecSec:true,isLine:false,label:'Health Records'}),...rows.slice(1,medStart)] : [rows[0],...eventRows,{isMedicationEnd:true},R({isRecSec:true,isLine:false,label:'Health Records'}),...rows.slice(1)];
      const ungroupedDisplayRows=orderedRows.map(r=>{
        // Preserve condition-specific grouping information in existing hover and detail actions.
        if (!r.relType) return r;
        const grouping = RELP[r.relType] || r.relType;
        const suffix = '\n' + grouping + (r.relReason ? ': ' + r.relReason : '');
        const contextualPick = action => typeof action !== 'function' ? action : event => {
          action(event);
          const selected = this.state.picked;
          if (selected && det[selected]) this.setState({selectedGrouping:{id:selected,condition:s.name,label:grouping,reason:r.relReason || ''}});
        };
        const compactLink = {doc:P?'Linked to this condition in your records.':'✓ Documented connection',sug:'Suggested connection',added:'Added by you',unk:'No direct link recorded'}[r.relType] || grouping;
        const annotate = (items, compact=false) => (items || []).map(item=>Object.assign({},item,{tip:(item.tip || '')+(compact?'':suffix),tipLink:compact?compactLink:'',aria:(item.aria || item.tip || '')+(compact?', '+compactLink:suffix.replace(/\n/g,', ')),pick:contextualPick(item.pick)}));
        return Object.assign({},r,{showGroupingInfo:false,showRelBadge:false,showRelDetails:false,
          fullLabel:(r.fullLabel || r.label || '')+suffix, labNamePick:contextualPick(r.labNamePick),
          segs:annotate(r.segs,true), dots:r.isLab || (P && r.isStudy) ? (r.dots||[]).map(item=>Object.assign({},item,{pick:contextualPick(item.pick)})) : annotate(r.dots), ticks:annotate(r.ticks,true)});
      });
      // Merge display rows only for the same recognized ingredient(s), route, form and release type.
      // Confirmation and edit keys continue to identify the exact original product.
      const displayRows=[], grouped=new Map();
      for(const row of ungroupedDisplayRows){
        if(!recordSource || !row.medSourceName){displayRows.push(row);continue;}
        const groupKey=JSON.stringify([row.medGroupKey,row.medicationOrigin]);
        let group=grouped.get(groupKey);
        if(!group){group={...row,medMembers:[row.medSourceName],segs:[...(row.segs||[])],ticks:[...(row.ticks||[])],dots:[...(row.dots||[])]};grouped.set(groupKey,group);displayRows.push(group);}
        else{
          group.medMembers.push(row.medSourceName);
          group.fullLabel=[group.fullLabel,row.fullLabel].filter(Boolean).join('\n');
          group.segs.push(...(row.segs||[]));group.ticks.push(...(row.ticks||[]));group.dots.push(...(row.dots||[]));
          if(row.cpop?.show)group.cpop=row.cpop;if(row.epop?.show)group.epop=row.epop;
          group.medHasSupply ||= row.medHasSupply;group.isOutside &&= row.isOutside;
        }
      }
      for(const group of grouped.values()){
        const names=group.medMembers;
        if(st.sTopic==='changed') for(const name of names){
          if(!medicationRows.has(name)) medicationRows.set(name,[]);
          medicationRows.get(name).push(group.domId);
        }
        if(names.length>1){
          group.removeView=()=>{const current=this.state.hidden[pid] || {};this.setState({hidden:setPid('hidden',Object.assign({},current,{[s.key]:[...new Set((current[s.key]||[]).concat(names.map(n=>'med:'+n)))]}))});};
          group.removeAria='Remove '+group.label+' from this view';
        }
      }
      displayRows.filter(row=>row.medSourceName).forEach(layoutMedicine);
      const eventEnd=displayRows.findIndex(r=>r.isSec||r.isMedicationEnd||r.isRecSec);
      if(eventEnd>=0)displayRows.splice(eventEnd,0,...eventLegend);
      const missingMeds = loadErrors(['MedicationRequest','MedicationDispense','MedicationAdministration']);
      if (missingMeds.length) {
        const index = displayRows.findIndex(row=>row.isSec);
        if (index >= 0) displayRows.splice(index+1,0,...missingMeds);
        else displayRows.splice(displayRows.findIndex(row=>row.isMedicationEnd),0,
          R({isSec:true,isLine:false,label:'Medications'}),...missingMeds);
      }
      const medEnd=displayRows.findIndex(r=>r.isMedicationEnd);
      if(medEnd>=0&&displayRows.some(r=>r.isSec))displayRows.splice(medEnd+1,0,legendRow(medicationLegend(displayRows)));
      const recStart=displayRows.findIndex(r=>r.isRecSec);
      if(recStart>=0)displayRows.push(...withRecordLegends(displayRows.splice(recStart+1),s.key,removable));
      const medHeader=displayRows.find(r=>r.isSec);
      if(medHeader && recordSource && !missingMeds.length)medHeader.label='Medications (' + grouped.size + ')';
      return {
        isCond: true, isBuildCard: false, name: s.name, code: '',
        hasMedicineSummary: !s.unassigned && shownLinkedHere.length>0, medicineSummary: [shownLinkedHere.filter(n=>MEDS[n].links.some(l=>l.key===s.key && l.rel!=='sug')).length+' medications linked in your record',shownLinkedHere.filter(n=>MEDS[n].links.some(l=>l.key===s.key && l.rel==='sug')).length+' suggested associations'].filter(x=>!x.startsWith('0 ')).join(' · '),
        hasHiddenMedicineMatches: hiddenMatches.length>0, restoreMedicineMatches: ()=>{const current=this.state.hidden[pid]||{};this.setState({hidden:setPid('hidden',Object.assign({},current,{[s.key]:(current[s.key]||[]).filter(ref=>!ref.startsWith('med:'))}))});},
        hasGroupingSuggestions: displayRows.some(r=>r.showGroupingInfo), summary: P ? (s.plain || s.summary) : s.summary, flags: P ? [] : s.flags,
        statusIcon: sts.icon, statusLabel: sts.label, statusStyle: sts.style, statusText: sts.text,
        canOpenConditionSource: !P && !s.custom && !s.unassigned && !!(s.sourceRecords?.length || s.dx?.length), noConditionSourceAction: P || !!s.custom || !!s.unassigned || !(s.sourceRecords?.length || s.dx?.length),
        openConditionSource: () => { this.setState({ sTopic: 'conds', revOpen: false, sDet: {kind:'cond', id:s.key}, rTab:'meds', mTab:'meds' }); },
        dxRev: P && s.status.v === 'provisional', dxRevNot: !(P && s.status.v === 'provisional'), ptAnsShow: !P && !!(DXA[s.key] || {}).a, ptAnsTxt: (DXA[s.key] || {}).a ? 'Patient says: ' + ({ yes: 'Yes, told by care team', no: 'No, not told', unsure: 'Not sure' })[DXA[s.key].a] + ' · ' + DXA[s.key].when : '', dxRevOpenStr: String(P && st.dxOpen === s.key), dxCaret: st.dxOpen === s.key ? '▴' : '▾', dxRevOpen: P && st.dxOpen === s.key, dxRevIdle: P && s.status.v === 'provisional' && st.dxOpen !== s.key,
        dxRevBtn: (DXA[s.key] || {}).a ? 'Change answer' : 'Review', dxRevBtnStyle: (DXA[s.key] || {}).a ? 'min-height: 28px; font-size: 13px; font-weight: 600; padding: 0; border: 0; background: transparent; color: var(--link); text-decoration: underline' : 'min-height: 34px; font-size: 14px; font-weight: 700; padding: 0 14px; border-radius: 8px; background: #fff; color: var(--review-ink); border: 1.5px solid var(--review-text)', dxRevMeta: (DXA[s.key] || {}).when ? 'You answered ' + DXA[s.key].when : '',
        dxRevToggle: () => this.setState({ dxOpen: this.state.dxOpen === s.key ? '' : s.key }),
        dxOpts: [['yes', 'Yes'], ['no', 'No'], ['unsure', 'I’m not sure']].map(([k, l]) => ({ label: l, pressed: String((DXA[s.key] || {}).a === k),
          style: (DXA[s.key] || {}).a === k ? 'background:var(--link);color:#fff;border-color:var(--link)' : 'background:#fff;color:var(--text);border-color:var(--border)',
          pick: () => this.setState({ dxOpen: '', dxAns: Object.assign({}, this.state.dxAns, { [pid]: Object.assign({}, DXA, { [s.key]: { a: k, when: stamp() } }) }) }) })),
        hasDate: !!firstDx || !!s.custom,
        ckey: s.key, hasStory: !s.unassigned && s.key !== 'ua' && !s.custom, storyLabel: P ? 'Read my story' : 'Read their story', storyAria: (P ? 'Read my story for ' : 'Read their story for ') + s.name, openStory: () => { this.setState({ sTopic: 'story', revOpen: false, sDet: { kind: 'story', id: s.key }, rTab: 'meds', mTab: 'meds' }); }, dateLine: (() => { const oe = (st.onsetEd[pid] || {})[s.key]; const rec = firstDx ? T('From record: ', 'From your records: ') + ML(MI(firstDx[0][0], firstDx[0][1])) : '';
          const patSaid = oe ? T('Patient stated: ', 'You said: ') + fmtD(oe.date) : (s.onset && s.onset.indexOf('(patient report)') >= 0 ? T('Patient stated: ', 'You said: ') + s.onset.replace(' (patient report)', '').replace(/^About/, 'about') : '');
          return [rec, patSaid].filter(Boolean).join(' · ') || (s.custom ? 'Onset: ' + s.onset : ''); })(),
        canEditOnset: P && st.onsetOpen !== s.key && !s.unassigned, onsetBtn: (st.onsetEd[pid] || {})[s.key] ? 'Change' : 'Add when it started', onsetOpen: st.onsetOpen === s.key,
        editOnset: () => this.setState({ onsetOpen: s.key, onsetVal: ((st.onsetEd[pid] || {})[s.key] || {}).date || '' }),
        cancelOnset: () => this.setState({ onsetOpen: null }),
        saveOnset: () => { const v = this.state.onsetVal; if (!v) { this.setState({ onsetOpen: null }); return; } this.setState({ onsetEd: Object.assign({}, this.state.onsetEd, { [pid]: Object.assign({}, this.state.onsetEd[pid], { [s.key]: { date: v, by: pname, when: stamp() } }) }), onsetOpen: null }); },
        revPill: 'ⓘ ' + openN + (P ? (openN === 1 ? ' item to review' : ' items to review') : (openN === 1 ? ' item needs review' : ' items need review')), ptLegend: true, hasOpen: openN > 0, openN, hasInrev: inrevN > 0, inrevN, caFlagged: !P && !!(FLG['cond:' + s.key] || FLG['dx:' + s.key]),
        expanded, showCardBody: expanded, collapsedCard: !expanded, headerBottomRadius: expanded ? '0' : '12px', expandedStr: String(expanded), chev: expanded ? '▾' : '▸',
        toggle: () => this.setState({ [openKey]: Object.assign({}, this.state[openKey], { [pid]: Object.assign({}, open, { [s.key]: !expanded }) }) },()=>{if(!expanded)this.reveal(document.getElementById('card-'+s.key));}),
        chipKey: s.key, showLabChips: true, showPatientTestGuide:P && expanded && !!s.testGuide?.length, testGuideText:(s.testGuide||[]).join(' · '), testPicker: testPickerFor(s.key), rows: withSectionAxes(displayRows,s.key),
        emptyNote: { show: false, text: '' },
        isAdded: !!s.custom, addedTag: s.custom ? s.by + ' · ' + s.at : '', cardBorder: s.custom ? '2px dashed var(--text-muted)' : s.unassigned ? '1.5px dashed var(--med-stopped-border)' : '1px solid var(--border)',
        showFooter: !deceased || (!!s.custom && !P), canOpen: !deceased && formFor !== s.key, medFormOpen: formFor === s.key && !P, patFormOpen: formFor === s.key && P, canRemove: !!s.custom && !P, showManualMedEntry:!P,
        canCustomize: !P, custOpen: custOn, custStr: String(custOn), custLabel: custOn ? 'Done customizing' : 'Customize table',
        toggleCust: () => this.setState({ cust: custOn ? null : s.key, addPick: '' }),
        addPick: st.cust === s.key ? st.addPick : '', addOpts, onAddPick: (e) => this.setState({ addPick: e.target.value }),
        addItem: () => { const k = this.state.addPick; if (!k) return; this.setState({ extra: setPid('extra', Object.assign({}, extraAll, { [s.key]: ext.concat([k]) })), addPick: '' }); },
        hasHidden: hid.length > 0, hiddenList, hasHiddenContributions:hid.includes('rep:row'), restoreContributions:()=>{const current=this.state.hidden[pid]||{};this.setState({hidden:setPid('hidden',Object.assign({},current,{[s.key]:(current[s.key]||[]).filter(ref=>ref!=='rep:row')}))});},
        openInBuild: () => this.setState({ mode: 'build', sel: setPid('sel', buildSel), bAdded: setPid('bAdded', extHere.slice()), savedOn: null, bPanel: false }),
        histOpen: histOn, histStr: String(histOn), histItems, histEmpty: histOn && histItems.length === 0,
        showAddMedicationRow:!deceased && displayRows.some(r=>r.medSourceName),
        histLabel: 'Add a medication',
        toggleHist: () => this.setState({ histOpen: histOn ? null : s.key, histQ: '', [openKey]:Object.assign({},this.state[openKey],{[pid]:Object.assign({},open,{[s.key]:true})}) }),
        addLabel: P ? 'Add something missing' : 'Add a med to ' + s.name,
        addHelp: P ? 'A symptom, care you got elsewhere, or anything else' : 'Including vitamins and over-the-counter medicines',
        openForm: () => openContribution(s.key),
        remove: () => this.setState({ conds: setPid('conds', conds.filter((c) => c.key !== s.key)), added: setPid('added', added.filter((a) => a.sec !== s.key)), formFor: null })
      };
    });

    // build my view
    const sel = st.sel[pid];
    const has = (k) => sel.indexOf(k) >= 0;
    const toggleKey = (k) => () => { const cur = this.state.sel[pid]; this.setState({ sel: setPid('sel', cur.indexOf(k) >= 0 ? cur.filter((x) => x !== k) : cur.concat([k])), savedOn: null }); };
    const removeBuild=(refs)=>()=>this.setState({sel:setPid('sel',this.state.sel[pid].filter(k=>!refs.includes(k))),savedOn:null});
    const optionalBuild=(row,refs)=>Object.assign(row,{canRemoveView:true,removeView:removeBuild(refs),removeAria:'Remove '+row.label+' from this view'});
    const bRows = [R({ isAxis: true, isLine: false, label: 'Timeline' })];
    const encTypes = ['hosp', 'er', 'uc'].filter((t) => has('enc:' + t));
    if (encTypes.length) bRows.push(optionalBuild(encRow('build', encTypes, false),encTypes.map(t=>'enc:'+t)));
    sel.filter((k) => k.indexOf('cond:') === 0).forEach((k) => { const s = ALL.find((x) => x.key === k.slice(5)); if (s) bRows.push(optionalBuild(dxRow(s, T('Dx records', conditionChanges) + ' · ' + s.name, 'build'),[k])); });
    const bImg = has('img:all') ? IMGORDER : sel.filter((k) => k.indexOf('img:') === 0).map((k) => k.slice(4));
    if (bImg.length) bRows.push(optionalBuild(imgRow(bImg),sel.filter(k=>k.startsWith('img:'))));
    sel.filter(k=>k.startsWith('study:')).forEach(k=>{const g=STUDIES[k.slice(6)];if(g)bRows.push(optionalBuild(studyRow(g,'build'),[k]));});
    sel.filter((k) => k.indexOf('lab:') === 0).forEach((k) => { const r = labRow(k.slice(4), 'build'); if (r) bRows.push(optionalBuild(r,[k])); });
    if (has('rep:all')) bRows.push(optionalBuild(repRow(REPS),['rep:all']));
    if (has('note:all')) bRows.push(optionalBuild(noteRow(),['note:all']));
    sel.filter((k) => k.indexOf('med:') === 0).forEach((k) => { const n = k.slice(4); if (!MEDS[n]) return; const under = MEDS[n].links.map((l) => condName(l.key) + (l.rel === 'sug' ? ' (suggested)' : l.rel === 'unk' ? ' (unknown)' : ''));
      const isAdd = (st.bAdded[pid] || []).indexOf(n) >= 0;
      const r = medRow(n, 'build', {}, (under.length ? T('Under: ', 'Part of: ') + under.join(', ') : 'Not assigned') + ' · ' + (P && MEDS[n].why ? MEDS[n].why : MEDS[n].sub), { added: isAdd, remove: () => this.setState({ sel: setPid('sel', this.state.sel[pid].filter((x) => x !== 'med:' + n)), bAdded: setPid('bAdded', (this.state.bAdded[pid] || []).filter((x) => x !== n)), savedOn:null }) }); if (r) bRows.push(r); });

    const eventRows=bRows.filter(r=>r.ptEncSub || r.isDiagnosisRow);
    const medicineRows=bRows.filter(r=>r.medSourceName).sort((a,b)=>alphabeticMedicines(a.medSourceName,b.medSourceName));
    medicineRows.forEach(layoutMedicine);
    const recordRows=bRows.slice(1).filter(r=>!eventRows.includes(r)&&!medicineRows.includes(r));
    const customRows=[bRows[0],...(eventRows.length?[R({isEventSec:true,isLine:false,label:'Key health events'}),...eventRows.map(eventRow),...eventLegend]:[]),...(medicineRows.length?[R({isSec:true,isLine:false,label:'Medications (' + medicineRows.length + ')'}),...medicineRows,{...legendRow(medicationLegend(medicineRows)),sectionAccent:'medicines'}]:[]),...(recordRows.length?[R({isRecSec:true,isLine:false,label:'Health Records'}),...withRecordLegends(recordRows)]:[])];
    const buildTable = { isCond: false, isBuildCard: true, showCardBody: true, name: st.savedOn ? (st.saved[pid].find((v) => v.id === st.savedOn) || {}).name || T('Your view', 'My custom timeline') : T('Your view', 'My custom timeline'),
      summary: T('Everything below shares one timeline. Items keep their own source, review status, and patient comments wherever they appear.', 'Everything below is on the same timeline, so you can see what happened before, during, and after.'),
      ckey:'build',showAddMedicationRow:false,histLabel:'Add a medication',histOpen:st.histOpen==='build',histStr:String(st.histOpen==='build'),histEmpty:st.histOpen==='build'&&!MEDORDER.some(n=>n.toLowerCase().includes(st.histQ.trim().toLowerCase())),histItems:st.histOpen==='build'?MEDORDER.slice().sort(alphabeticMedicines).filter(n=>n.toLowerCase().includes(st.histQ.trim().toLowerCase())).map(n=>({name:n,status:MEDS[n].sub,statusColor:'var(--text-2)',under:MEDS[n].links.map(l=>condName(l.key)).join(' · '),action:has('med:'+n)?'Already here':'+ Add to this view',actionColor:has('med:'+n)?'var(--text-2)':'var(--link)',aria:'Add '+n+' to this view',pick:()=>{this.setState({sel:setPid('sel',[...new Set(this.state.sel[pid].concat('med:'+n))]),histOpen:null,histQ:'',savedOn:null})}})):[],toggleHist:()=>this.setState({histOpen:st.histOpen==='build'?null:'build',histQ:''}),rows: withSectionAxes(customRows,'build'), cardBorder: '0', showLabChips: false, chipGroups: [], showFooter: false, emptyNote: { show: sel.length === 0, text: T('Pick items above to build your timeline.', 'Choose information above to begin building your timeline.') }, flags: [] };

    const q = st.bSearch.trim().toLowerCase();
    const pickedColor=T('var(--text)','#4A6378');
    const pickItem = (k, label, sub, searchAlias = '') => { const c = has(k); return { label, sub, checked: String(c), mark: c ? '✓' : '', box: c ? pickedColor : 'var(--med-stopped-border)', boxBg: c ? pickedColor : '#fff', style: c ? 'background:var(--page-bg);border-color:'+pickedColor : '', toggle: toggleKey(k), match: !q || (label + ' ' + sub + ' ' + searchAlias).toLowerCase().indexOf(q) >= 0 }; };
    const grp = (label, items) => { const f2 = items.filter((x) => x.match); const opened=st.bCategory===label; return { label, items:f2, empty:!f2.length, opened, expanded:String(opened), count:items.filter(x=>x.checked==='true').length+' selected', toggle:()=>this.setState({bCategory:opened?'':label,bSearch:''}) }; };
    const imagingChoices = [pickItem('img:all', T('All imaging', 'All scans'), IMGORDER.length + ' studies · search to pick one')].concat(IMGORDER.map((id) => pickItem('img:' + id, IMGS[id].name, ML(IMGS[id].m))));
    const procedureChoices = Object.values(STUDIES).map(g=>pickItem('study:'+g.key,g.label,g.entries.length+' recorded entries'));
    const pickGroups = [
      grp(T('Conditions', 'Health conditions'), ALL.filter((s) => !s.unassigned).map((s) => pickItem('cond:' + s.key, s.name, P ? conditionChanges : (s.custom ? 'Entered by hand · diagnosis records' : 'Diagnosis records')))),
      grp('Medications', MEDORDER.map((n) => pickItem('med:' + n, n, MEDS[n].links.length ? MEDS[n].links.map((l) => condName(l.key)).join(', ') : 'Not assigned'))),
      grp(T('Labs & measurements', 'Labs and vitals'), LABS.map((l) => pickItem('lab:' + l.key, l.name, l.unit + ' · ref ' + l.ref, (l.sourceName || '') + ' ' + (l.code || '')))),
      ...(P ? [grp('Tests and procedures',[...imagingChoices,...procedureChoices])] :
        [grp('Imaging',imagingChoices),grp('Procedures & studies',procedureChoices)]),
      grp(T('Encounters', 'Hospital stays and visits'), [pickItem('enc:hosp', 'Hospital stays', ACUTE.filter((e) => e.type === 'hosp').length + ' total'), pickItem('enc:er', 'ER visits', ACUTE.filter((e) => e.type === 'er').length + ' total'), pickItem('enc:uc', 'Urgent care visits', ACUTE.filter((e) => e.type === 'uc').length + ' total')]),
      grp(T('Contributions & notes', 'Notes'), [pickItem('rep:all', T('Patient contributions', 'What you told us'), REPS.length + ' total'), pickItem('note:all', T('Clinical notes', 'Care team notes'), NOTES.length + ' total')])
    ];
    const chipColor = (k) => (k.indexOf('med:') === 0 ? ['var(--confirmed-bg)', 'var(--selected-text)'] : k.indexOf('lab:') === 0 ? ['var(--review-bg)', 'var(--review-ink)'] : (k.indexOf('img:') === 0 || k.indexOf('study:') === 0) ? ['var(--page-bg)', 'var(--text-2)'] : k.indexOf('enc:') === 0 ? ['var(--med-stopped)', 'var(--text-2)'] : k.indexOf('cond:') === 0 ? ['var(--selected-bg)', 'var(--link)'] : ['var(--selected-bg)', 'var(--link)']);
    const selChips = sel.map((k) => ({ label: itemLabel(k), bg: chipColor(k)[0], fg: chipColor(k)[1], remove: toggleKey(k), aria: 'Remove ' + itemLabel(k) }));
    const selConds = sel.filter((k) => k.indexOf('cond:') === 0).map((k) => k.slice(5));
    const addRelated = () => {
      const more = [];
      selConds.forEach((ck) => { const s = ALL.find((x) => x.key === ck); if (!s) return;
        MEDORDER.filter((n) => MEDS[n].links.some((l) => l.key === ck)).forEach((n) => more.push('med:' + n));
        (PT.rel[ck] || []).forEach((k) => more.push('lab:' + k)); (s.img || []).forEach((x) => more.push('img:' + x[0])); (s.suggestedStudies||[]).forEach(g=>more.push('study:'+g.key)); });
      more.push('enc:hosp', 'enc:er', 'enc:uc');
      const cur = this.state.sel[pid]; this.setState({ sel: setPid('sel', cur.concat(more.filter((k) => cur.indexOf(k) < 0 && more.indexOf(k) >= 0)).filter((k, i, a) => a.indexOf(k) === i)) });
    };
    const persist = (savedPid) => { try { const out = {}; Object.keys(savedPid).forEach((k) => { out[k] = savedPid[k].filter((v) => !v.builtin); }); window.sessionStorage.setItem(this.storageKey, JSON.stringify(out)); } catch (e) { /* storage unavailable */ } };
    const savedList = st.saved[pid];
    const savedBtns = savedList.map((v) => ({ label: v.name, pressed: String(st.savedOn === v.id), bg: st.savedOn === v.id ? 'var(--text)' : '#fff', fg: st.savedOn === v.id ? '#fff' : 'var(--text)',
      load: () => this.setState({ sel: setPid('sel', v.sel.slice()), bAdded: setPid('bAdded', (v.added || []).slice()), customRange:v.customRange || null, rFrom: v.from, rTo: v.to, savedOn: v.id, focus: null, mode: 'build', bPanel: false }),
      canDelete: !v.builtin, delAria: 'Delete saved view ' + v.name,
      del: () => { const ns = Object.assign({}, this.state.saved, { [pid]: savedList.filter((x) => x.id !== v.id) }); persist(ns); this.setState({ saved: ns, savedOn: null }); } }));
    const saveView = () => { const nm = this.state.saveName.trim(); if (!nm || !sel.length) return; const v = { id: 'u' + Date.now(), name: nm, sel: sel.slice(), added: (st.bAdded[pid] || []).filter((n) => sel.indexOf('med:' + n) >= 0), from: rFrom, to: rTo, customRange:st.customRange };
      const ns = Object.assign({}, this.state.saved, { [pid]: savedList.concat([v]) }); persist(ns); this.setState({ saved: ns, savedOn: v.id, saveName: '', saveTimelineOpen:false }); };

    // focusing around an encounter
    const aroundSel = (e) => {
      const near = (m, w) => Math.abs(m - e.m) <= w;
      const meds = changes.filter((c) => c.m - e.m >= -2 && c.m - e.m <= 1).map((c) => 'med:' + c.med);
      const labs = LABS.filter((l) => l.vals.some(([y, m]) => near(MI(y, m), 2))).map((l) => 'lab:' + l.key);
      const imgs = IMGORDER.filter((id) => near(IMGS[id].m, 3)).map((id) => 'img:' + id);
      return ['enc:hosp', 'enc:er', 'enc:uc'].concat(meds, labs, imgs, ['rep:all', 'note:all']).filter((k, i, a) => a.indexOf(k) === i);
    };
    const focusOn = (e, toBuild) => { const patch = { customRange:null, rFrom: e.m - 3, rTo: Math.min(NOWM, e.m + 3), focus: e.id, picked: e.id };
      if (toBuild) Object.assign(patch, { mode: 'build', sel: setPid('sel', aroundSel(e)), savedOn: null, bPanel: false }); this.setState(patch); };
    const lastEv = ACUTE.filter((e) => e.type !== 'uc').sort((a, b) => b.m - a.m)[0] || ACUTE[ACUTE.length - 1];
    const q2 = PT.q2;
    const quickBtns = (P ? [
      { label: 'What changed around my last hospital or ER visit?', pick: () => lastEv && focusOn(lastEv, true) },
      { label: 'What happened to my results after a treatment change?', pick: () => this.setState({ sel: setPid('sel', q2.meds.map((n) => 'med:' + n).concat(q2.labs.map((k) => 'lab:' + k)).concat(['enc:hosp', 'enc:er', 'rep:all'])), customRange:null, rFrom: q2.from, rTo: NOWM, focus: null, savedOn: null, bPanel: false }) }
    ] : [
      { label: 'Around the last hospital or ER visit', pick: () => lastEv && focusOn(lastEv, true) },
      { label: 'Treatment changes and results', pick: () => this.setState({ sel: setPid('sel', q2.meds.map((n) => 'med:' + n).concat(q2.labs.map((k) => 'lab:' + k)).concat(['enc:hosp', 'enc:er', 'enc:uc', 'note:all'])), customRange:null, rFrom: q2.from, rTo: NOWM, focus: null, savedOn: null, bPanel: false }) }
    ]);

    // forms
    const setF = (k, chk) => (e) => this.setState({ f: Object.assign({}, this.state.f, k === 'name' ? {medicineProduct:null,strength:'',strengthMode:'',medicationCoding:null} : {}, { [k]: chk ? e.target.checked : e.target.value }), fErr: '' });
    const f = st.f, secKey = formFor === noCardKey ? '' : formFor;
    const inSec = secKey ? MEDORDER.filter((n) => MEDS[n].links.some((l) => l.key === secKey)) : [];
    const linkOpts = [{ v: '', label: 'No, it’s not in the claims (enter it by hand)' }].concat(MEDORDER.filter((n) => inSec.indexOf(n) < 0).map((n) => ({ v: n, label: 'Yes: ' + n + (MEDS[n].links.length ? ' (now under ' + MEDS[n].links.map((l) => condName(l.key)).join(', ') + ')' : '') })));
    const stopOpts = [{ v: '', label: 'Choose a medication' }].concat(inSec.map((n) => ({ v: n, label: n })));
    const medicineDetails = F => {
      const entry = window.HTT_DOSE_ENTRY;
      const quantity = entry.amount(F.qty), unit = F.unit === 'Other' ? F.customUnit.trim() : F.unit;
      const frequency = F.frequency === 'Other' ? F.customFrequency.trim() : F.frequency;
      const quantityValid = !!quantity && !entry.validate({amount:quantity, unit:'tablet', frequency:'once a day', status:'active'});
      const incomplete = (!F.unknownStrength && !F.strength.trim()) || !quantityValid || !unit || (!frequency && !F.prn);
      const error = F.qty.trim() && !quantityValid ? 'Enter a quantity greater than zero, such as 1, 0.5, or 1/2.'
        : !F.unknownInstructions && incomplete ? 'Complete the highlighted medication fields, or select that you are not sure of the instructions.' : '';
      // Product strength is kept explicitly separate from the reported amount taken.
      const dose = [quantityValid && unit ? quantity + ' ' + unit : '', frequency, F.prn ? 'as needed' : '',
        F.strength.trim() ? 'Strength and form: ' + F.strength.trim() : '', F.unknownInstructions ? 'Instructions incomplete — needs review' : ''].filter(Boolean).join(' · ');
      return {error, dose, quantityValid, dosage: entry.normalize({amount:quantityValid ? quantity : '', unit, frequency: [frequency, F.prn && !/\bas needed\b/i.test(frequency) ? 'as needed' : ''].filter(Boolean).join(' '), directions:''})};
    };
    const saveMed = () => {
      const F = this.state.f;
      if (!F.link && !F.name.trim()) { this.setState({ fErr: 'Add the med name, or pick one that’s already in the claims.' }); return; }
      if (!F.link && F.start && F.stop && F.stop < F.start) { this.setState({ fErr: 'The stop date is before the start date.' }); return; }
      const details = medicineDetails(F);
      if (!F.link && details.error) { this.setState({fErr:details.error}); return; }
      const a = { id: 'add' + Date.now(), sec: secKey, link: F.link, name: F.name.trim(), dose: F.link ? F.dose.trim() : details.dose, dosage:F.link ? null : details.dosage, strength:F.strength.trim(), medicationCoding:F.medicationCoding, source: F.source, start: F.start, stop: F.stop, off: !!F.off, note: F.note.trim(), by: byLabel, at: stamp() };
      this.setState({ added: setPid('added', added.concat([a])), formFor: null, picked: a.link ? null : a.id });
    };
    const savePat = (linkedTo=null) => {
      const F = this.state.f, when = stamp(), isMed = F.kind === 'Missing medicine' || F.kind === 'Samples';
      const selectedCondition=isMed && F.conditionChanged ? F.listCondition : secKey;
      const targetCondition=ALL.some(x=>x.key===selectedCondition&&!x.unassigned)?selectedCondition:'';
      if (isMed && added.some(a=>a.id!==F.editId&&!a.link&&a.name.trim().toLowerCase()===F.name.trim().toLowerCase())) {
        this.setState({fErr:'This medication is already listed. Open its existing entry to review it.'}); return;
      }
      if(isMed){
        if(!['active','stopped','unknown'].includes(F.listStatus)){
          this.setState({fErr:'Choose whether you currently take this medication.'});return;
        }
        // Compare only the precision common to both dates.
        const precision=Math.min(F.start.length,F.listStop.length);
        if(F.listStatus==='stopped' && (!parseM(F.listStop) || F.listStop.slice(0,precision)<F.start.slice(0,precision))){
          this.setState({fErr:'Enter a stop date on or after the start date.'});return;
        }
      }
      if (F.kind === 'Why I stopped' && !F.stopMed) { this.setState({ fErr: 'Choose which medication you stopped.' }); return; }
      if (!F.name.trim() && F.kind !== 'Why I stopped') { this.setState({ fErr: 'Tell us what you’re adding.' }); return; }
      if(isMed&&typeof linkedTo!=='string'){
        if(F.start>additions.today()||F.listStatus==='stopped'&&F.listStop>additions.today())return;
        if(this.checkingMedication===F)return;
        const old=added.find(a=>a.id===F.editId);
        if(old&&old.name===F.name&&old.strength===F.strength)return savePat(old.linkedTo||'');
        this.checkingMedication=F;
        const checked=additions.check(sourceRecord,'meds',F,savePat,()=>this.state.f===F&&this.state.formFor===st.formFor&&this.record===recordSource&&!window.HTT_PRIVACY?.ended);
        Promise.resolve(checked).finally(()=>{if(this.checkingMedication===F)this.checkingMedication=null});
        return checked;
      }
      const at = parseM(F.start), id = F.editId||'pt' + Date.now();
      if (!at) { this.setState({fErr:'Choose an approximate or exact date.'}); return; }
      const incomplete=isMed&&(!F.qty.trim()||!F.strength.trim());
      const details = medicineDetails(incomplete?{...F,unknownInstructions:true}:F);
      if (isMed && details.error) { this.setState({fErr:details.error}); return; }
      const reportedDose = details.dose;
      const listStatus = F.listStatus;
      const completePatientEntry = isMed && (listStatus==='stopped' || (listStatus==='active' && !incomplete && !F.unknownInstructions && !window.HTT_DOSE_ENTRY.validate(Object.assign({},details.dosage,{status:'active'}))));
      const patientEntry = completePatientEntry ? {dose:window.HTT_DOSE_ENTRY.format(details.dosage),dosage:details.dosage,status:listStatus,start:F.start,stop:listStatus==='stopped'?F.listStop:'',by:pname,when} : null;

      let newAdded = added, newReports = reports, ref, title;
      if (isMed) { newAdded = added.filter(a=>a.id!==id).concat([{ id, linkedTo, sec: targetCondition, link: '', name: F.name.trim(), dose: reportedDose, dosage:details.dosage, strength:F.strength.trim(), medicationCoding:F.medicationCoding, source: F.kind === 'Samples' ? 'Samples' : 'Patient-reported medication', prn:!!F.prn, start: F.start, stop: F.listStatus==='stopped'?F.listStop:'', listStatus, off: false, note: F.note.trim(), by: 'Patient', at: when, approx: !!F.approx, addToHistory: true }]); ref = 'med:' + F.name.trim(); title = 'Patient added a medication: ' + F.name.trim(); }
      else { const text = F.kind === 'Why I stopped' ? 'Stopped ' + F.stopMed + ': ' + (F.name.trim() || F.note.trim() || 'no reason given') : F.name.trim() + (F.note.trim() ? '. ' + F.note.trim() : '');
        newReports = reports.concat([{ id, sec: secKey, at, kind: F.kind, text, approx: !!F.approx, when, rm: id }]); ref = F.kind === 'Why I stopped' ? 'med:' + F.stopMed : 'rep:' + id; title = 'Patient added: ' + F.kind.toLowerCase(); }
      const h = { who: 'Patient', when, act: 'comment', text: F.kind + ': ' + (F.name.trim() || F.stopMed) + (F.note.trim() ? ' · ' + F.note.trim() : '') + (F.approx ? ' (date approximate)' : '') };
      const existing = reviews.find((r) => r.ref === ref && r.status !== 'done');
      let list = existing ? reviews.map((r) => (r === existing ? Object.assign({}, r, { pComment: (F.name.trim() + ' ' + F.note.trim()).trim(), history: r.history.concat([h]) }) : r))
        : reviews.concat([{ id: 'rv' + id, ref, title, ptitle: 'You added: ' + F.kind.toLowerCase(), conds: targetCondition?[targetCondition]:[], source: 'Patient report', status: 'open', pChoice: '', pComment: (F.name.trim() + ' ' + F.note.trim()).trim(), history: [h] }]);
      const newPatientMedication = isMed && !recordedMedNames.has(F.name.trim());
      if(newPatientMedication) list=list.map(r=>r.ref===ref && r.status!=='done'
        ? Object.assign({},r,{status:'done',history:r.history.concat([{who:'Patient',when,act:'review',
          text:'Patient entered medication information in this app.',outcome:'Added by patient in this app only'}])}) : r);
      const confirmationPatch=patientEntry&&newPatientMedication&&!linkedTo?{pedit:setPid('pedit',Object.assign({},this.state.pedit[pid],{[F.name.trim()]:patientEntry})),conf:setPid('conf',Object.assign({},this.state.conf[pid],{[F.name.trim()]:{status:listStatus==='active'?'yes':'no',by:pname,when,via:'tap'}}))}:{};
      if(isMed){
        const old=added.find(a=>a.id===id);
        if(old&&!recordedMedNames.has(old.name)){
          for(const field of ['conf','pedit']){
            const map={...(confirmationPatch[field]||st[field])[pid]};
            if(old.name!==F.name.trim()||!confirmationPatch[field])delete map[old.name];
            confirmationPatch[field]=setPid(field,map);
          }
        }
        if(old)list=list.filter(r=>r.id!=='rv'+id||r.ref===ref).filter((r,i,all)=>all.findLastIndex(x=>x.id===r.id)===i);
        if(linkedTo||!newPatientMedication)list=reviews.filter(r=>r.id!=='rv'+id);
      }
      this.setState({ ...(isMed?savedEntry('meds',id,!!F.editId):{}),...confirmationPatch, added: setPid('added', newAdded), reports: setPid('reports', newReports), rev: setPid('rev', list), formFor: null, picked: id, ...(isMed?{showPast:listStatus!=='active'||st.showPast,medQ:'',sTopic:'meds',rTab:'meds',sDet:null,revOpen:false}: {}) });
    };
    const saveCond = () => {
      const F = this.state.f; if (!F.name.trim()) { this.setState({ fErr: 'Add the condition name.' }); return; }
      const key = 'c' + Date.now();
      this.setState({ conds: setPid('conds', conds.concat([{ key, name: F.name.trim(), code: F.code.trim(), since: parseM(F.start), note: F.note.trim(), by: byLabel, at: stamp() }])), formFor: null,
        [openKey]: Object.assign({}, this.state[openKey], { [pid]: Object.assign({}, open, { [key]: true }) }), labsBy: setPid('labsBy', Object.assign({}, lb, { [key]: [] })) });
    };
    // Include this patient’s restored entries alongside new ones.
    const noteDate = (value, approx) => {
      const date = Array.isArray(value) ? value : parseM(value || '');
      return date ? (approx ? 'About ' : '') + ML(MI(date[0],date[1])) : '';
    };
    const kindLbl = { 'Missing condition':['Condition name','Enter the missing health condition'], 'Missing medicine': ['Medication name', 'e.g. Turmeric, ibuprofen'], 'Samples': ['Medication name', 'e.g. Ozempic samples'], 'Outside care': ['Where and what care', 'e.g. Foot doctor, Dr. Lin, for nerve pain'], 'Symptom': ['What you noticed', 'e.g. Dizzy when standing'], 'Why I stopped': ['Why did you stop?', 'e.g. Made me dizzy / too expensive'] };

    // details
    const selectedDetail = det[st.picked] || { t: 'Nothing selected', c: 'var(--text-2)', l: [], n: T('Click, tap, or press Enter on any dot, bar, or tick to see its details here. Click a hospital or ER visit to focus on the period around it.', 'Tap any dot or bar to see what it means. You can tell your care team if something looks wrong or is missing.') };
    const groupingDetail = st.selectedGrouping;
    const d = !selectedDetail.isLabPoint && !selectedDetail.isStudyDetail && groupingDetail && groupingDetail.id === st.picked ? Object.assign({},selectedDetail,{l:(selectedDetail.l || []).concat([['Condition grouping',groupingDetail.condition+' — '+groupingDetail.label],['Why it is shown',groupingDetail.reason]])}) : selectedDetail;
    const dRef = d.ref || '';
    const fillsUnavailable=unavailable.includes('MedicationDispense') || recordSource?.notShared?.includes('MedicationDispense');
    const fillLines=(med,orderId)=>{
      const orders=(med?.sourceOrders||[]).filter(o=>o.resource.status==='active' && o.context.currentEligible &&
        (!orderId || o.resource.id===orderId));
      return orders.map((order,i)=>{
        const fill=window.HTT_FHIR.fillInfo(order,fillsUnavailable);
        const recorded=order.lastClinicDose || (!fillsUnavailable && order.lastFill);
        if(recorded){
          fill.date=new Date(recorded.time).toISOString().slice(0,10);
          fill.days=recorded.days;
          fill.coversToday=recorded.coversToday;
        }
        if(orders.length===1)return fill;
        const prefix='Order '+(order.resource.authoredOn?.slice(0,10)||i+1)+': ';
        return {...fill,text:prefix+fill.text,short:prefix+fill.short};
      });
    };
    const displayFill=fill=>{
      if(!P)return fill;
      const format=text=>text?.replace(/^Order (\d{4}-\d\d-\d\d):/,(_,date)=>'Order '+patientDate(date)+':');
      return {...fill,text:format(fill.text),short:format(fill.short)};
    };
    const detailFills=dRef.startsWith('med:') && (!d.orderStatus || d.orderStatus==='active') ?
      fillLines(MEDS[dRef.slice(4)],d.sourceOrderId).map(displayFill):[];
    const fillAfter=d.l.some(([key])=>key==='Order date')?'Order date':
      d.l.some(([key])=>key==='Order')?'Order':'First fill';
    const dRev = dRef && dRef.indexOf('rel:') !== 0 ? revFor(dRef) : null;
    const SCOPE = { 'Corrected in this app only': 'This correction shows only in this app. The original medical record has not changed.', 'Correction sent to the original record': 'A correction request was sent to the source system. The original record changes only if that office updates it.' };
    const latestReview = (r) => { const hs = r.history.filter((h) => h.act === 'review'); return hs.length ? hs[hs.length - 1] : null; };
    const scopeOf = (r) => { const lr = latestReview(r); return lr && SCOPE[lr.outcome] ? SCOPE[lr.outcome] : 'Nothing here changes the original medical record. Patient notes and reviews are shown next to it.'; };
    const RESP = ['“I don’t remember being told this.”', '“I think this may be incorrect.”', ...(dRef.startsWith('med:') ? ['“I’m taking this differently.”', '“I stopped taking this.”'] : []), '“I have a question.”'];
    const respOpts = RESP.map((r) => ({ label: r, pressed: String(st.resp.choice === r), mark: st.resp.choice === r ? '●' : '○', style: st.resp.choice === r ? 'background:var(--selected-bg);color:var(--link);border-color:var(--link)' : 'background:#fff;color:var(--text)', pick: () => this.setState({ resp: Object.assign({}, this.state.resp, { choice: r }), respSent: null }) }));
    const condsWithRef = (ref) => { if (ref.indexOf('med:') === 0) { const M = MEDS[ref.slice(4)]; return M ? M.links.map((l) => l.key) : []; } if (ref.indexOf('dx:') === 0) return [ref.slice(3)]; if (ref.indexOf('ev:') === 0) { const e = ACUTE.find((x) => 'ev:' + x.id === ref); return e ? Object.keys(e.rel || {}) : []; } return []; };
    const visitDraft = st.visitDrafts?.[pid] || {};
    const showVisitDraft = (opening,index=0) => {
      if(!opening)return this.closeQuestions();
      this.setState({visitDraftOpen:true,confirmClearVisit:false,visitSaved:false},()=>{
        this.positionQuestions();
        const field=document.getElementById('htt-visit-note');
        field?.focus({preventScroll:true});
        if(!field)return;
        const line=[...field.value.matchAll(/^.*\S.*$/gm)][index];
        if(line)field.setSelectionRange(line.index,line.index);
      });
    };
    const splitQuestions=text=>(text||'').split(/\r?\n/).map(q=>q.trim()).filter(Boolean);
    const questions=splitQuestions(visitDraft.question);
    // Keep creation dates with unchanged lines, including duplicate questions.
    const questionPatch=text=>{
      const remaining=questions.map((q,i)=>({q,date:visitDraft.dates?.[i]||''}));
      const dates=splitQuestions(text).map(q=>{
        const index=remaining.findIndex(item=>item.q===q);
        return index<0?new Date().toISOString():remaining.splice(index,1)[0].date;
      });
      return {question:text,dates};
    };
    const persistVisit = draft => {
      let error = '';
      const key = this.storageKey + ':visit:' + pid;
      try {
        if (draft) window.sessionStorage.setItem(key, JSON.stringify(draft));
        else window.sessionStorage.removeItem(key);
      } catch (_) {
        error = draft ? 'Could not save on this device. Keep this page open to keep your changes.' :
          'Could not clear the saved copy. Try again in this browser.';
      }
      return {visitDrafts:setPid('visitDrafts',draft || (error ? visitDraft : {})),visitErrors:setPid('visitErrors',error)};
    };
    const editVisit = patch => {
      if (this.state.healthLinkBusy) return;
      this.setState({...persistVisit({...this.state.visitDrafts[pid],...patch}),healthLink:'',healthLinkMessage:''});
    };
    const saveVisitConcern = (key,name,text) => {
      const draft = this.state.visitDrafts[pid] || {};
      const notes = {...draft.notes,[JSON.stringify([key,text])]:{name,sub:text,when:new Date().toISOString()}};
      return persistVisit({...draft,notes});
    };
    // Edits already persist on input. Closing the editor never selects a note for sharing.
    const saveVisitNote = () => {
      if (this.state.visitErrors[pid] || this.state.healthLinkBusy) return;
      clearTimeout(this.visitSavedTimer);
      this.closeQuestions(true);
      this.visitSavedTimer=setTimeout(()=>this.setState({visitSaved:false}),3000);
    };
    const focusClear = () => document.getElementById('htt-clear-visit')?.focus();
    const clearVisit = () => {
      if (this.state.healthLinkBusy || !this.state.confirmClearVisit) return;
      this.setState({...persistVisit(null),confirmClearVisit:false,respSent:null,healthLink:'',healthLinkMessage:''}, focusClear);
    };
    const sendResp = () => {
      const R0 = this.state.resp; if (!R0.choice && !R0.comment.trim()) return;
      const when = stamp(), h = { who: 'Patient', when, act: 'comment', text: ((R0.choice ? R0.choice + ' ' : '') + R0.comment.trim()).trim() };
      const cur = revFor(dRef);
      let list;
      if (cur && cur.status !== 'done') list = reviews.map((r) => (r === cur ? Object.assign({}, r, { pChoice: R0.choice, pComment: R0.comment.trim(), history: r.history.concat([h]) }) : r));
      else if (cur) list = reviews.map((r) => (r === cur ? Object.assign({}, r, { status: 'open', pChoice: R0.choice, pComment: R0.comment.trim(), history: r.history.concat([{ who: 'System', when, act: 'reopen', text: 'Patient added new information. Earlier reviews kept.' }, h]) }) : r));
      else list = reviews.concat([{ id: 'rv' + Date.now(), ref: dRef, title: 'Patient response: ' + d.t, ptitle: 'Your note about ' + d.t, conds: condsWithRef(dRef), source: 'Patient response on this entry', status: 'open', pChoice: R0.choice, pComment: R0.comment.trim(), history: [h] }]);
      this.setState({ ...saveVisitConcern(st.picked || dRef,d.t,h.text), rev: setPid('rev', list), respSent: dRef, resp: { choice: '', comment: '' } });
    };

    // review panel
    const ptAnsTxt = (r) => r.ptAns || ((r.pChoice || '') + ' ' + (r.pComment || '')).trim();
    const ptS = (r) => (r.status === 'done' ? 'done' : (ptAnsTxt(r) ? 'wait' : 'need'));
    const pcounts = { all: reviews.length, need: reviews.filter((r) => ptS(r) === 'need').length, wait: reviews.filter((r) => ptS(r) === 'wait').length, done: reviews.filter((r) => ptS(r) === 'done').length };
    const fv = st.sTopic === 'done' && !st.revOpen ? 'done' : P ? ({ open: 'need', inrev: 'wait' }[st.revFilter] || st.revFilter) : ({ need: 'open', wait: 'inrev' }[st.revFilter] || st.revFilter);
    const PBADGE = { need: ['⚑ Needs your answer', 'background:var(--review-bg);color:var(--review-ink);border:1.5px solid var(--review-text)', 'var(--review-text)'], wait: ['◔ Saved for my visit', 'background:var(--selected-bg);color:var(--link);border:1.5px solid var(--link)', 'var(--link)'], done: ['✓ Reviewed', 'background:var(--confirmed-bg);color:var(--confirmed-text);border:1.5px solid var(--confirmed-text)', 'var(--confirmed-text)'] };
    const counts = { all: reviews.length, open: reviews.filter((r) => r.status === 'open').length, inrev: reviews.filter((r) => r.status === 'inrev').length, done: reviews.filter((r) => r.status === 'done').length };
    const FCOL = { all: ['var(--page-bg)', 'var(--text-2)', 'var(--text-2)'], open: ['var(--review-bg)', 'var(--review-ink)', 'var(--review-ink)'], inrev: ['var(--selected-bg)', 'var(--link)', 'var(--link)'], done: ['var(--confirmed-bg)', 'var(--confirmed-text)', 'var(--confirmed-text)'] }; FCOL.need = FCOL.open; FCOL.wait = FCOL.inrev;
    const CNT = P ? pcounts : counts;
    const revFilters = (P ? [['all', 'All'], ['need', 'Needs your answer'], ['wait', 'Saved for my visit'], ['done', 'Reviewed']] : [['all', 'All'], ['open', 'Needs review'], ['inrev', 'In review'], ['done', 'Reviewed']]).filter(([key])=>topicAvailable(key)).map(([v, label]) => ({ label: label + ' (' + CNT[v] + ')', pressed: String(fv === v), style: 'background:' + FCOL[v][0] + ';color:' + FCOL[v][1] + ';' + (fv === v ? 'border:2px solid ' + FCOL[v][2] + ';font-weight:700;box-shadow:0 0 0 2px #fff, 0 0 0 3px color-mix(in srgb, ' + FCOL[v][2] + ' 20%, transparent)' : 'border:2px solid ' + FCOL[v][0] + ';font-weight:500'), pick: () => this.setState({ revFilter: v }) }));

    const PQ = {
      'rv-gaba': { q: 'What do you take gabapentin for?', info: 'No reason is listed on your prescriptions.', opts: ['I’m not sure'], field: 'e.g. Nerve pain in my feet' },
      'rv-dep': { q: 'Has a doctor told you that you have depression?', info: 'Your records list it as not confirmed.', opts: ['Yes', 'No', 'Not sure'] },
      'rv-jard': { q: 'Has your doctor talked with you about Jardiance and your kidneys?', info: 'Your latest kidney test (eGFR) was 51 in Sep 2026.', opts: ['Yes', 'No', 'Not sure'] },
      'rv-oz': { q: 'Did you go without Ozempic in March or April 2026?', info: 'We see no fills from Mar 9 to Apr 14, 2026.', opts: ['Yes, I went without it', 'No, I had it', 'Not sure'] },
      'rv-spi': { q: 'Is your potassium being checked while you take spironolactone?', info: 'It was restarted after a high potassium result.', opts: ['Yes', 'No', 'Not sure'] },
      'rv-len': { q: 'Are you taking anything to prevent blood clots?', info: 'Lenalidomide raises clot risk. We see no prescribed blood thinner since June 2025.', opts: ['Yes, a prescription', 'Yes, aspirin', 'No', 'Not sure'] },
      'rv-dvt': { q: 'Have you had a blood clot (DVT) in your leg?', info: 'Your records show one in Sep 2023.', opts: ['Yes', 'No', 'Not sure'] },
      'rv-acy': { q: 'Are you taking acyclovir every day now?', info: 'There was a gap in 2024.', opts: ['Yes', 'No', 'Not sure'] },
      'rv-lup': { q: 'When was your last Lupron shot?', info: 'The last one we see is June 10, 2026.', opts: ['None since June', 'Not sure'], field: 'e.g. September 2026 at the cancer center' },
      'rv-xg': { q: 'Did a doctor tell you why your bone shots (Xgeva) stopped?', info: 'Your last shot was in February 2024.', opts: ['Yes', 'No', 'Not sure'] },
      'rv-abi': { q: 'How do you take abiraterone?', info: '', opts: ['On an empty stomach', 'With food', 'Not sure'] },
      'rv-tra': { q: 'Did your heart doctor clear you to restart Herceptin?', info: '', opts: ['Yes', 'No', 'Not sure'] },
      'rv-cm': { q: 'Has your heart doctor told you if your heart condition is confirmed?', info: 'It’s listed as “still being checked.”', opts: ['Yes, it’s confirmed', 'They said it’s better now', 'No', 'Not sure'] },
      'rv-lor': { q: 'What do you take lorazepam for?', info: 'No reason is listed on your prescriptions.', opts: ['I’m not sure'], field: 'e.g. Anxiety, trouble sleeping' } };
    const ptAnswer = (r, text) => { const when = stamp(), h = { who: pname, when, act: 'comment', text: 'Answered “' + ((PQ[r.id] || {}).q || r.ptitle) + '”: ' + text };
      const list = this.state.rev[pid].map((x) => (x.id === r.id ? Object.assign({}, x, { pChoice: '', pComment: text, ptAns: text, ptWhen: when, status: x.status === 'done' ? 'open' : x.status,
        history: x.history.concat(x.status === 'done' ? [{ who: 'System', when, act: 'reopen', text: 'Patient added new information. Earlier reviews kept.' }, h] : [h]) }) : x));
      this.setState({ ...saveVisitConcern(r.ref || r.id,r.ptitle || r.title,text), rev: setPid('rev', list), rqEdit: null, rq: Object.assign({}, this.state.rq, { [r.id]: '' }) }); };
    const revItems = reviews.filter((r) => fv === 'all' || (P ? ptS(r) === fv : r.status === fv)).map((r) => {
      const lr = latestReview(r), exp = st.revExp === r.id;
      const upd = (patch, h) => this.setState({ rev: setPid('rev', this.state.rev[pid].map((x) => (x.id === r.id ? Object.assign({}, x, patch, { history: x.history.concat([h]) }) : x))) });
      return { domId: 'rvbox-' + r.id, ring: exp ? '0 0 0 2px var(--review-text)' : 'none', title: P ? (r.ptitle || r.title) : r.title, where: r.conds.length ? 'Under: ' + r.conds.map(condName).join(', ') : 'Not tied to one condition',
        source: r.source, badgeText: P ? PBADGE[ptS(r)][0] : RVS[r.status].text, badgeStyle: P ? PBADGE[ptS(r)][1] : RVS[r.status].style, edge: P ? PBADGE[ptS(r)][2] : RVS[r.status].edge,
        ...(() => { const pq = PQ[r.id] || { q: r.ptitle || r.title, info: '', opts: [], field: 'Type a short answer' };
          const prevTxt = r.ptAns || ((r.pChoice || '') + ' ' + (r.pComment || '')).trim(), lastP = r.history.filter((h) => h.who === 'Patient' || h.who === pname).pop();
          const answered = !!prevTxt && st.rqEdit !== r.id;
          return { pq: pq.q, pInfo: pq.info, hasInfo: !!pq.info, answered, asking: !answered, ansText: prevTxt, ansWhen: r.ptWhen || (lastP ? lastP.when : ''), ansNote: r.ptWhen ? 'Saved in Health Through Time™ · ' + r.ptWhen + '. This session shows it here; it doesn’t change your medical record. (Prototype: saved on this page only.)' : 'Your earlier answer' + (lastP ? ' · ' + lastP.when : '') + ' (from the sample record).',
            pOpts: pq.opts.map((o) => ({ label: o, pick: () => ptAnswer(r, o) })), hasField: !!pq.field, fieldPh: pq.field || '', fieldVal: (st.rq || {})[r.id] || '',
            onField: (e) => this.setState({ rq: Object.assign({}, this.state.rq, { [r.id]: e.target.value }) }),
            sendField: () => { const t = ((this.state.rq || {})[r.id] || '').trim(); if (t) ptAnswer(r, t); },
            change: () => this.setState({ rqEdit: r.id }), detLabel: exp ? '▾ Hide details' : '▸ View details' }; })(),
        hasP: !!(r.pChoice || r.pComment), pChoice: r.pChoice, pComment: r.pComment,
        hasLatest: !!lr, reviewer: lr ? lr.who + ' · ' + lr.when : '', response: lr ? lr.text : '', outcome: lr ? lr.outcome : '',
        expanded: exp, expStr: String(exp), chev: exp ? '▾' : '▸',
        toggle: () => this.setState({ revExp: exp ? null : r.id, rd: { response: '', outcome: 'Confirmed, no change needed' } }),
        hist: r.history.map((h) => ({ when: h.when, who: h.who, text: h.text + (h.outcome ? ' → Outcome: ' + h.outcome : '') })), scope: scopeOf(r),
        show: () => this.setState({ picked: refFirst[r.ref] || null }),
        goLabel: r.status === 'done' ? 'Open it next to the entry ›' : (P ? 'See it next to the entry ›' : 'Review it next to the entry ›'),
        goTo: () => {
          const ref = r.ref; let ctx = null, rowId = null; const patch = { mode: 'cond', rd: { response: '', outcome: '' }, rdErr: '', mTab: 'timeline' };
          if (ref.indexOf('med:') === 0) { const M = MEDS[ref.slice(4)]; ctx = M && M.links.length ? M.links[0].key : (r.conds[0] || null); if (ctx && M) rowId = 'row-' + ctx + '-' + M.name.replace(/[^A-Za-z0-9]/g, ''); }
          else if (ref.indexOf('dx:') === 0) { ctx = ref.slice(3); rowId = 'row-' + ctx + '-dx-' + ctx; }
          else if (ref.indexOf('lab:') === 0) { const k = ref.slice(4); ctx = r.conds[0] || Object.keys(PT.rel).find((c) => (PT.rel[c] || []).indexOf(k) >= 0) || null;
            if (ctx) { rowId = 'row-' + ctx + '-lab-' + k; if ((lb[ctx] || []).indexOf(k) < 0) patch.labsBy = Object.assign({}, this.state.labsBy, { [pid]: Object.assign({}, lb, { [ctx]: (lb[ctx] || []).concat([k]) }) }); } }
          if (!ctx || !rowId) { this.setState({ picked: refFirst[ref] || null }); return; }
          patch.revPop = ctx + '|' + ref; patch.open = Object.assign({}, this.state.open, { [pid]: Object.assign({}, this.state.open[pid], { [ctx]: true }) });
          this.setState(patch,()=>{
            if(!document.querySelector('[data-reveal="review"]'))this.reveal(document.getElementById(rowId));
          });
        },
        canStart: !P && r.status === 'open', canRecord: !P && r.status !== 'done', canReopen: !P && r.status === 'done',
        start: () => upd({ status: 'inrev' }, { who: byLabel, when: stamp(), act: 'start', text: 'Review started.' }),
        record: () => { const rd = this.state.rd; if (!rd.response.trim()) return; const stillOpen = rd.outcome.indexOf('Still open') === 0;
          upd({ status: stillOpen ? 'inrev' : 'done' }, { who: byLabel, when: stamp(), act: 'review', text: 'Reviewed ' + r.ref.replace(/^\w+:/, '') + ' entry: ' + rd.response.trim(), outcome: rd.outcome });
          this.setState({ rd: { response: '', outcome: 'Confirmed, no change needed' } }); },
        reopen: () => upd({ status: 'open' }, { who: byLabel, when: stamp(), act: 'reopen', text: 'Reopened. Earlier reviews kept.' }) };
    });


    // The chart uses month columns. Keep the precise endpoints for the change list.
    const localDay = d => toStr(MI(d.getFullYear(), d.getMonth()+1)) + '-' + String(d.getDate()).padStart(2,'0');
    const todayISO = localDay(new Date());
    const fromDay = st.customRange?.from || toStr(rFrom) + '-01';
    const toDay = st.customRange?.to || (toStr(rTo) === todayISO.slice(0,7) ? todayISO :
      localDay(new Date(Math.floor(rTo/12),rTo%12+1,0)));
    const ptRange = patientDate(fromDay,toDay);
    const recent = value => {
      const day = value?.slice(0,10);
      return !!day && day <= todayISO && day <= toDay &&
        (day.length===7 ? day >= fromDay.slice(0,7) : day >= fromDay);
    };
    const leaveChangeDetail = st.sTopic==='changed' ? {picked:null,hover:null,sDet:null,rTab:'meds'} : {};
    const setEndpoint = (side, value) => {
      if (!parseM(value)) return;
      const from = side === 'from' ? value : value < fromDay ? value : fromDay;
      const to = side === 'to' ? value : value > toDay ? value : toDay;
      this.setState({...leaveChangeDetail,rFrom:MI(...parseM(from)),rTo:MI(...parseM(to)),customRange:{from,to},focus:null,spanChoice:null});
    };
    const chgList = [];
    if (recordSource && st.sTopic === 'changed') {
      for (const n of MEDORDER) {
        const med = MEDS[n];
        const addEvent = (id, day, kind, text) => {
          if (recent(day)) chgList.push({ n, id, day:day.slice(0,10), kind, text });
        };
        for (const [id, , , directions, , details] of med.segs) {
          if (details.sourceType !== 'MedicationRequest') continue;
          const changed = details.directionsChange;
          const sig = changed ? details.previousDirections + ' → ' + directions : directions;
          addEvent(id, details.orderDate.slice(0, 10), changed ? 'directions' : 'order',
            sig + ' · Order status: ' + window.HTT_FHIR.orderStatusText(details.orderStatus));
        }
        // Keep routine refills and repeated doses from crowding out order changes.
        const latest = (segments, field, kind) => {
          let last;
          for (const segment of segments || []) {
            for (const day of segment[5][field] || []) {
              if (recent(day) && (!last || day > last.day)) last = {day,segment};
            }
          }
          if (last) addEvent(last.segment[0], last.day, kind, last.segment[3]);
        };
        latest(med.supplySegments, 'fillDates', 'fill');
        latest(med.administrationSegments, 'adminDates', 'given');
        const update = det[n + '-pe'];
        if (update?.reportedWhen) {
          const updated = new Date(update.reportedWhen.split(' · ')[0]);
          if (!Number.isNaN(updated.getTime())) addEvent(n + '-pe', localDay(updated), 'pt', update.report);
        } else if (med.manBy && med.reportedStart) {
          addEvent(med.segs[0][0], med.reportedStart, 'pt', med.sub);
        }
      }
    } else if (!recordSource && st.sTopic === 'changed') {
      MEDORDER.forEach((n) => { const M = MEDS[n]; const sg = M.segs.filter((g2) => g2[4] !== 'gap' && g2[4] !== 'pe');
        const doseOf2 = (g2) => pfd(g2[3] || M.sub.split(' · ')[0]);
        sg.forEach((g2, i) => { const sm = MI(g2[1][0], g2[1][1]); if (!inR(sm)) return;
          const prev = sg[i - 1], prevEnd = prev && prev[2] ? MI(prev[2][0], prev[2][1]) : null, raw = M.segs.indexOf(g2), afterGap = raw > 0 && M.segs[raw - 1][4] === 'gap';
          const endDose = (g3) => { const d = doseOf2(g3); return d.indexOf('→') >= 0 ? d.split('→').pop().trim() : d; };
          if (!prev) chgList.push({ m: sm, kind: 'add', n, id: g2[0], text: doseOf2(g2) + (g2[4] === 'man' ? ' · added by hand' : '') });
          else if (afterGap || (prevEnd !== null && sm - prevEnd > 1)) chgList.push({ m: sm, kind: 'restart', n, id: g2[0], text: doseOf2(g2) });
          else if (endDose(prev) !== doseOf2(g2)) chgList.push({ m: sm, kind: 'dose', n, id: g2[0], text: endDose(prev) + ' → ' + doseOf2(g2) }); });
        const last = sg[sg.length - 1];
        if (last && last[2]) { const em = MI(last[2][0], last[2][1]); if (inR(em) && !M.active) chgList.push({ m: em, kind: 'stop', n, id: last[0], text: T('Last fill/dose ', 'Last one ') + ML(em) }); }
        const PE0 = (st.pedit[pid] || {})[n]; if (PE0 && inR(NOWM)) chgList.push({ m: NOWM, kind: 'pt', n, id: n + '-pe', text: (PE0.status === 'stopped' ? T('Patient says stopped', 'You said you stopped') : T('Patient reported ', 'You reported ') + pfd(PE0.dose)) + ' · ' + (PE0.when || '').split(' · ')[0] }); });
    }
    const spans = [[NOWM - 11, 'Last 1 yr'], [NOWM - 59, 'Last 5 yrs'], [NOWM - 119, 'Last 10 yrs'], [MI(PT.since, 1), 'All (since ' + PT.since + ')']];
    // All time can match a fixed range. Prefer the clicked preset, then the first matching range.
    const activeSpan = st.customRange || st.focus || rTo !== NOWM ? -1 :
      spans[st.spanChoice]?.[0] === rFrom ? st.spanChoice : spans.findIndex(([from]) => from === rFrom);
    const spanBtns = spans.map(([from, label], index) => ({
      label, pressed: String(index === activeSpan), style: index === activeSpan ? on : off,
      pick: () => this.setState({ ...leaveChangeDetail, spanChoice:index, customRange:null, rFrom:from, rTo:NOWM, focus:null })
    }));
    const condTables = tablesCond.filter(t => {
      const condition = ALL.find(c => c.key === t.ckey);
      return !!condition && !condition.unassigned && (st.conditionMode === 'all' || chosenCondition(condition));
    });
    const displayedTables = isBuild ? [buildTable] : condTables;
    const firstExpandedTable = displayedTables.find(table => table.showCardBody);
    if (firstExpandedTable) firstExpandedTable.showTimelineInstructions = true;

    const conditionOptions = ALL.filter(c => !c.unassigned).map(c => ({
      key: c.key, name: c.name, checked: chosenCondition(c), description: c.displayPolicy ? c.displayPolicy.label : 'Main health condition',
      toggle: e => chooseCondition(c.key, e.target.checked),
      match: !st.conditionQuery || (c.name + ' ' + (c.sourceName || '') + ' ' + c.code).toLowerCase().includes(st.conditionQuery.toLowerCase())
    }));
    const conditionGroups = ['Main health condition','Past or inactive condition','Other recorded information'].map(label => ({
      label, options: conditionOptions.filter(o => o.description === label && o.match)
    })).filter(g => g.options.length);
    const visibleConditions = condTables.filter(t => !ALL.find(c => c.key === t.ckey)?.unassigned);

    const CHO = (st.chipOpen || {})[pid] || {};
    condTables.forEach((t) => { const onN = t.rows.filter(row => row.isLab || row.isStudy).length, opened = !!CHO[t.chipKey];
      t.chipsShown = opened; t.chipPatBtn = true; if (!t.expanded) t.showLabChips = false; t.chipBtnLbl = ''; t.chipCaret = opened ? '▴' : '▾'; t.chipCount = onN + (onN === 1 ? ' item shown' : ' items shown'); t.chipOpenStr = String(opened);
      t.chipToggle = () => this.setState({
        chipOpen: Object.assign({}, this.state.chipOpen, { [pid]: Object.assign({}, CHO, { [t.chipKey]: !opened }) })
      }, () => {
        if (opened) return;
        const picker = document.getElementById('test-picker-' + t.chipKey);
        this.reveal(picker);
      }); });
    const allOpen = condTables.length > 0 && condTables.every(t => open[t.ckey]);
    const pidBtns = Object.keys(this.D).map((k) => ({ label: this.D[k].label, pressed: String(pid === k), style: pid === k ? 'background:var(--link);color:#fff;border:1.5px solid var(--link);font-weight:700' : 'background:#fff;color:var(--link);border:1.5px solid var(--border)',
      pick: () => this.setState({ pid: k, medReviewGuide:false, picked: null, hover: null, formFor: null, revExp: null, respSent: null, cust: null, savedOn: null, focus: null, spanChoice:null, customRange:null, rFrom: NOWM - 59, rTo: NOWM }) }));
    const viewBtns = [];
    const modeTabs = [['cond', 'Auto-built by condition'], ['build', 'Build my view']].map(([v, label]) => ({ label, pressed: String(st.mode === v), style: st.mode === v ? 'background:#fff;color:var(--text);box-shadow:0 1px 3px rgba(16,24,40,0.15)' : 'background:transparent;color:var(--text-2)', pick: () => this.setState({ mode: v }) }));
    const focusEv = ACUTE.find((e) => e.id === st.focus);

    const logicLines = [
      { tag: REL.doc[0], style: REL.doc[1], text: T('Documented: the source record links the item to the condition (an order, prescription indication, prior authorization, discharge diagnosis, or note).', 'Linked in the record: your care team’s records connect it to this condition.') },
      { tag: REL.sug[0], style: REL.sug[1], text: T('Suggested: the app proposes the link from timing or context (for example, held for an event). It’s open to change and never treated as confirmed.', 'Suggested association: the app organizes items using clinical context or related information. The source does not explicitly establish the association.') },
      { tag: REL.unk[0], style: REL.unk[1], text: T('Relationship unknown: not enough information. The item stays visible (often under “Not assigned”) so it never drops out of the history.', 'No direct link recorded: we keep the item visible so nothing is lost.') },
      { tag: 'Also in: …', style: 'background:var(--page-bg);color:var(--text-2)', text: T('Shown under more than one condition. That’s separate from how the link was made, and it’s still one record: source details, patient comments, and review status stay the same everywhere.', 'This shows up under more than one condition. It’s the same item each time.') },
      { tag: '✎ Added to this table', style: REL.added[1], text: T('Added or hidden by a user to customize the display. This never deletes a record, confirms a diagnosis, reconciles a med, or closes a review.', 'Changing what you see doesn’t change your medical record.') },
      { tag: 'Not inferred', style: 'background:#fff;color:var(--text-2);border:1px solid var(--border)', text: T('The app never assigns a med to a condition from its drug class alone, and every visit is shown in every table but faded unless the record links it to that condition.', 'We don’t guess what a medication is for from the type of medicine. Visits that aren’t linked to a condition are shown faded.') }
    ];

    // patient medication list (all meds, independent of filters)
    const statusOf2 = (n) => { const c = CONF[n];
      if (P && isPatientEnteredMed(n)) return {text:'Confirmed by you',style:'background:var(--confirmed-bg);color:var(--confirmed-text);border:1px solid var(--confirmed-bg)',edge:'var(--meds)',color:'var(--confirmed-text)'};
      if (deceased || (!P && recordSource && (!c || (c.status==='yes' && needsDoseDetails(n))))) {
        const M=MEDS[n], active=(M.routineActive ?? M.active) && !M.historyOnly;
        return {text:active?'Active order':M.manBy?'Manually entered':'Order history',style:'background:var(--page-bg);color:var(--text-2);border:1px solid var(--border)',edge:'var(--med-stopped-border)',color:'var(--text-2)'};
      }
      if ((!c || c.status === 'yes') && needsDoseDetails(n)) return {text:'○ Needs review',style:'background:var(--review-bg);color:var(--review-ink);border:1px solid var(--border)',edge:'var(--review-text)',color:'var(--review-ink)'};
      if (!c) return P ? { text: '○ Needs your review', style: 'background:var(--review-bg);color:var(--review-ink);border:1px solid var(--border)', edge: 'var(--review-text)', color: 'var(--review-ink)' } : { text: '○ Not yet verified', style: 'background:var(--page-bg);color:var(--text-2);border:1px solid var(--border)', edge: 'var(--med-stopped-border)', color: 'var(--text-2)' };
      const byClin = !!(c.by && (c.by.indexOf('(verified at med rec)') >= 0 || c.by.indexOf('(checked with patient)') >= 0));
      if (byClin && c.status === 'no') return { text: T('✕ Not taking (verified by clinician)', '✕ Care team: not taking'), style: 'background:var(--med-stopped);color:var(--text-2);border:1px solid var(--med-stopped-border)', edge: 'var(--text-2)', color: 'var(--text-2)' };
      if (byClin && c.status === 'unsure') return { text: T('? Unable to verify', '? Care team couldn’t verify'), style: 'background:#fff;color:var(--text-2);border:1.5px dashed var(--med-stopped-border)', edge: 'var(--med-stopped-border)', color: 'var(--text-2)' };
      if (c.status === 'unsure') return { text: T('? Patient not sure', '? Not sure'), style: 'background:#fff;color:var(--review-ink);border:1.5px dashed var(--review-text)', edge: 'var(--review-text)', color: 'var(--review-ink)' };
      if (c.status === 'no') return { text: T('✕ Patient says not taking', '✕ You said not taking'), style: 'background:var(--med-stopped);color:var(--text-2);border:1px solid var(--med-stopped-border)', edge: 'var(--text-2)', color: 'var(--text-2)' };
      if (c.via === 'shl') return { text: T('✓ Patient confirmed', '✓ Confirmed by you'), style: 'background:var(--confirmed-bg);color:var(--confirmed-text);border:1px solid var(--confirmed-bg)', edge: 'var(--confirmed-text)', color: 'var(--confirmed-text)' };
      if (byClin) return { text: T('✓ Verified by clinician', '✓ Care team checked'), style: 'background:var(--confirmed-bg);color:var(--confirmed-text);border:1px solid var(--confirmed-bg)', edge: 'var(--meds)', color: 'var(--confirmed-text)' };
      return { text: T('✓ Patient confirmed', '✓ Confirmed by you'), style: 'background:var(--confirmed-bg);color:var(--confirmed-text);border:1px solid var(--confirmed-bg)', edge: 'var(--confirmed-text)', color: 'var(--confirmed-text)' }; };
    const doseOf = (n) => { const M = MEDS[n], PE0 = (st.pedit[pid] || {})[n]; if (PE0) return (M.orderList ? 'Patient reported: ' : '') + (pfd(PE0.dose) || 'Dose not given'); if (M.orderList) return orderText(M.orderList); const sg = M.segs.filter((g2) => g2[4] !== 'gap'); const l0 = sg[sg.length - 1]; const original=M.currentDirections || (l0 && l0[3]) || M.sub; return !P && /^Directions not supplied/i.test(original) ? 'Directions not documented' : pfd(original); };
    const isCurrent = (n) => { const M=MEDS[n], PE0 = (st.pedit[pid] || {})[n]; return !M.historyOnly && (!P && recordSource ? (M.routineActive ?? M.active) : PE0 ? PE0.status === 'active' : (M.routineActive ?? M.active)); };
    // Keep the source name as the identity; separate its product strength/form for typography only.
    const patientDirections = text => {
      if(!P || !text)return text;
      const sig=text.replace(/\b(?:q\.o\.d|q\.d|b\.i\.d|t\.i\.d|q\.i\.d|q\.h\.s|p\.r\.n|p\.o|h\.s)\b\.?/gi,code=>code.replace(/\./g,''));
      if(/[;\n]|\b(?:then|or|except|alternat\w*|taper|up to)\b/i.test(sig))return text;
      const shorthand={qd:'once a day',bid:'twice a day',tid:'three times a day',qid:'four times a day',
        qhs:'at bedtime',hs:'at bedtime',prn:'as needed',qod:'every other day',q24h:'every 24 hours',q12h:'every 12 hours'};
      const codes=sig.toLowerCase().match(/\b(?:qd|bid|tid|qid|qhs|hs|prn|qod|q24h|q12h)\b/g)||[];
      const words=codes.length===1?shorthand[codes[0]]:!codes.length&&/\bpo\b/i.test(sig)&&!/\bby mouth\b/i.test(sig)?'by mouth':'';
      return words&&!sig.toLowerCase().includes(words)&&!plainFrequency(sig.replace(/\b(?:bid|tid|prn)\b/ig,''))?text+' · '+words:text;
    };
    function labelDirections(med,fallback){
      if(!P)return fallback;
      const latest=(med.sourceDispenses||[]).filter(f=>f.handedOver&&Number.isFinite(Date.parse(f.handedOver)))
        .sort((a,b)=>Date.parse(b.handedOver)-Date.parse(a.handedOver))[0];
      return patientDirections(latest?.ownDirections||fallback);
    }
    const medicationHeading = (source) => {
      if(P)source=patientProduct(source);
      const product = medicineParts(source);
      if(P && product.combination)return {displayName:product.name,productText:[product.strength,product.formulation].filter(Boolean).join(' ')};
      if (product.combination) return {displayName:product.name, productText:source};
      const duration=source.match(/^\s*\d+(?:[.,]\d+)?\s*(?:hr|hours?|days?|weeks?)\b\s*/i);
      const name=duration ? source.slice(duration[0].length) : source;
      const at=name.search(/\s+(?=\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?\s*(?:mcg|mg|g|meq|mmol|units?|unt|iu|%)(?=\s|\/|$))/i);
      return {displayName:(at>0 ? name.slice(0,at) : name).trim() || source,
        productText:[at>0 ? name.slice(at).trim() : '',duration ? duration[0].trim() : ''].filter(Boolean).join(' · ')};
    };
    const writtenDate = order => {
      const [year, month, day] = (order.authoredOn || '').split('T')[0].split('-');
      return [month, day, year].filter(Boolean).join('/');
    };
    const orderForDisplay = med => {
      // Match the order used for current directions, even when a later order was stopped.
      const orders = med.sourceOrders || [];
      const current = orders.filter(x => x.resource.status === 'active' && x.context.currentEligible);
      const candidates = current.length ? current : orders;
      return candidates.slice().sort((a,b) =>
        String(a.resource.authoredOn || '').localeCompare(String(b.resource.authoredOn || ''))).pop();
    };
    const orderSummary = (med,display=P) => {
      if (med.orderList) return med.sourceOrders.filter(x=>x.resource.status==='active' && x.context.currentEligible).length+' active orders';
      const selected=orderForDisplay(med);
      if(!selected)return '';
      const {resource:order,statusText:status}=selected;
      const date = display ? patientDate(order.authoredOn) : writtenDate(order);
      return 'Order: ' + status + ' · ' +
        (date ? 'Written ' + date : 'Date not recorded');
    };
    const ingredientGroups=deceased || !overlaps.length ? [] :
      window.HTT_IngredientReview.build(overlaps,this,stamp,P ? order=>patientDate(order.authoredOn) : writtenDate);
    const groupByName=new Map();
    for(const group of ingredientGroups)for(const member of group.members)
      if(member.source===recordSource)groupByName.set(member.name,group);
    const conflictText=name=>conflicts.has(name) ? ['Medication records differ',name,...conflicts.get(name),
      'These records disagree. Please confirm what you currently take with your care team.'].join('\n') : '';
    // Keep the patient’s report separate from the order.
    const replacementNotes=new Map();
    for(const name of MEDORDER){
      const target=CONF[name]?.replacedBy;
      if(CONF[name]?.groupId || CONF[name]?.status!=='no' || !target || !MEDORDER.includes(target))continue;
      for(const [key,text] of [[name,'Replaced by '+window.HTT_IngredientReview.shortLabel(target)],[target,'Replaced '+window.HTT_IngredientReview.shortLabel(name)]]){
        const note=T('Patient reported: ','You reported: ')+text;
        replacementNotes.set(key,[replacementNotes.get(key),note].filter(Boolean).join('\n'));
      }
    }
    for(const group of ingredientGroups){
      if(!Number.isInteger(group.choice))continue;
      const kept=group.members[group.choice];
      for(const m of group.members)if(m.source===recordSource){
        const text=m===kept?'Replaced '+group.members.filter(other=>other!==kept).map(other=>other.label).join(', '):'Replaced by '+kept.label;
        replacementNotes.set(m.name,'You reported: '+text);
      }
    }
    const reviewReason=name=>deceased ? '' : [conflictText(name),brands.get(name),
      MEDS[name].reviewReason].filter(Boolean).join('\n');
    function reviewDetails(n){
      const med=MEDS[n], status=statusOf2(n), pres=presNow(n), order=orderForDisplay(med);
      const missing='Directions not listed in your records';
      const directions=order ? order.instructions : med.segs.filter(s=>s[4]!=='gap').at(-1)?.[3] || med.sub;
      const details=[];
      const add=(label,value,note='',muted=false,gap=false)=>details.push({label,value,note,muted,gap});
      const absent=pres==='Prescriber not listed';
      add('Prescribed by',absent?'Not listed in your records':pres,'',absent);
      const fills=fillLines(med).map(displayFill);
      if(med.orderList)add('Order',orderSummary(med));
      else if(order){
        const date=order.resource.authoredOn?.split('T')[0];
        add('Order',order.statusText,date?'Written: '+fmtD(date):'Date not recorded');
      }
      if(P)details.push({label:'When you started',start:startFor(n),saveStart:value=>saveStart(n,value),name:n});
      for(const fill of fills){
        const [value,...note]=fill.text.split(' · ');
        add(fills.length>1?'Fill history':fill.clinicDose?'Last dose given':'Last filled',
          value.replace(/^(Last filled|Last dose given) /,''),note.join(' · '),!fill.date,!!fill.gap);
      }
      if(fills.length)details.at(-1).fillHelp=true;
      const pi=peInfo(n);
      if(pi.has && pi.differs)add('You reported',pi.youFull,pi.when);
      if(CONF[n])add('Last answer',confText(n));
      else if(st.cleared?.has(n))add('Previous answer','Your answer from '+st.cleared.get(n).split(' · ')[0]+' was cleared because this prescription was updated.');
      if(replacementNotes.has(n))add('Replacement',replacementNotes.get(n));
      if(reviewReason(n))add('Review',reviewReason(n));
      const displayDirections=labelDirections(med,orderText(med.orderList) || directions || '');
      const missingDose=!displayDirections || displayDirections==='Directions not supplied';
      return {...medicationHeading(n), origin:medicationOrigin(n), statusStyle:status.style,
        status:status.text.replace(/^○ Needs (your )?review/,'! Needs your review').replace('Confirmed by you','Confirmed'),
        missingDose,directions:missingDose?missing:displayDirections,details};
    }
    const mkItem = (n) => {
      const open = st.confPop === 'list|' + n, stx = statusOf2(n);
      const editing = st.editPop === 'list|' + n, ep = editing ? editPopFor(n, 'list') : null;
      const cpop = confPopFor(n, 'list'), epop = editPopFor(n, 'list'), cp=open?cpop:null;
      const pi = peInfo(n), heading = medicationHeading(n);
      const ref = 'med:' + n;
      if (deceased && !refFirst[ref]) {
        putDet('undated-'+ref, {t:n, c:'var(--text)', l:[['Order',orderSummary(MEDS[n])],['Directions',doseOf(n)]]}, ref);
      }
      const group=groupByName.get(n);
      const fills=fillLines(MEDS[n]).map(displayFill);
      const cleared=!CONF[n] && st.cleared?.get(n);
      const clearedNote=cleared?'Your answer from '+cleared.split(' · ')[0]+' was cleared because this prescription was updated.':'';
      return { showSummary:!(P && cpop.show), hideSummary:P && cpop.show, clearedNote, fills, hasFills:!!fills.length, ingredientBadge:group && 'Same ingredient · '+group.status, openIngredient:group?.open,
        ingredientBadgeClass:group?.status==='Answered'?'ingredient-badge answered':'ingredient-badge',
        replacementNote:replacementNotes.get(n), reviewReason:reviewReason(n), orderSummary:orderSummary(MEDS[n]), displayName:heading.displayName, productText:heading.productText, hasProduct:!!heading.productText, medicationOrigin:stx.text==='Added by you' ? '' : medicationOrigin(n), medicationOriginManual:!recordedMedNames.has(n), isMed: true, isHead: false, isToggle: false, name: n, caFlagged: !P && !!FLG['med:' + n], caNoted: !P && !!(CAN['med:' + n] || []).length, dose: (MEDS[n].historyOnly ? MEDS[n].sub + ' · ' : '') + patientDirections(doseOf(n)), pres: MEDS[n].orderList ? '' : (() => { const pv = presNow(n); return /not listed/i.test(pv) ? pv : 'Prescribed by ' + pv; })(), peHas: pi.has && pi.differs, peNote: pi.has ? (/\(verified at med rec\)/.test(pi.by||'') ? 'Clinician-preview update' : T('Patient reported', 'You reported')) + (pi.when ? ' ' + pi.when : '') : '', recNote: pi.has ? T('From the record: ', 'From your records: ') + pi.recDose : '', statusText: stx.text, statusStyle: group && !CONF[n] ? 'display:none' : stx.style, edge: stx.edge, bg: open || editing ? 'var(--page-bg)' : '#fff', cpop, epop,
        open: open || editing, openStr: String(open || editing),
        toggle: deceased ? pick(refFirst[ref]) : () => this.setState(open || editing ? { confPop: null, editPop: null }
          : P && isPatientEnteredMed(n) ? {confPop:null,editPop:'list|' + n,peErr:'',pe:peInit(n)}
          : { confPop: 'list|' + n, editPop: null, cf: reviewDraft(n), cfErr: '' }),
        q: P ? 'Do you take ' + n + '?' : 'Is the patient taking ' + n + '?', answers: cp ? cp.answers : [], askReason: !!(cp && cp.askReason), saveAnswer: cp ? cp.saveAnswer : null, close: () => this.setState({ confPop: null, editPop: null }),
        openEdit: () => this.setState({ editPop: 'list|' + n, confPop: 'list|' + n, peErr: '', pe: peInit(n) }), editing, notEditing: !editing,
        statusBtns: ep ? ep.statusBtns : [], showStop: !!(ep && ep.showStop), saveEdit: ep ? () => { ep.save(); this.setState({ confPop: null }); } : null, cancelEdit: () => this.setState({ editPop: null }), canUndo: !!(ep && ep.canUndo), undo: ep ? ep.undo : null,
        who: P ? pname : byLabel + ' (verified at med rec)' };
    };
    const curNames = MEDORDER.filter(n=>inMedicationHistory(n)&&isCurrent(n)).sort(alphabeticMedicines);
    const pastNames = MEDORDER.filter((n) => inMedicationHistory(n)&&!isCurrent(n)).sort(alphabeticMedicines);
    // Categorize from recorded route, never from a drug name or presumed care setting.
    const routeCategory = (n, current) => {
      const M=MEDS[n], bucket=(v)=>{
        const x=String(v||'').trim().toLowerCase();
        if(!x)return '';
        if(/\b(?:intravenous|iv|infusion)\b/.test(x)||x==='47625008')return 'Intravenous medications';
        if(/\b(?:subcutaneous|intramuscular|intradermal|injection|injectable|sc|sq|im)\b/.test(x)||['34206005','78421000','372464004'].includes(x))return 'Injections';
        if(/\b(?:oral|orally|by mouth|po)\b/.test(x)||x==='26643006')return 'Oral medications';
        if(/\b(?:topical|cutaneous|transdermal|on skin)\b/.test(x)||['6064005','45890007'].includes(x))return 'Topical medications';
        if(/\b(?:inhalation|inhaled|inhalational|nebulized|nebulised)\b/.test(x)||x==='18679011000001101')return 'Inhaled medications';
        if(/\b(?:ophthalmic|ocular|otic|nasal|rectal|vaginal|sublingual|buccal|enteral)\b/.test(x))return 'Other routes';
        return '';
      };
      const routes=d=>{
        const r=d.route||{};
        const found=[bucket(r.text),...(r.coding||[]).flatMap(c=>[bucket(c.display),c.system==='http://snomed.info/sct'?bucket(c.code):''])].filter(Boolean);
        if(found.length)return [...new Set(found)];
        // A supplied SIG may explicitly state the route even when structured route is absent.
        const sig=String(d.text||'');
        if(/\b(?:oral|orally|by mouth|intravenous|subcutaneous|intramuscular|topical|inhaled|inhalation|transdermal|ophthalmic|otic|nasal|rectal|vaginal|sublingual|buccal)\b/i.test(sig))return [bucket(sig)].filter(Boolean);
        return [];
      };
      const orders=(M.sourceOrders||[]).map(x=>x.resource).filter(Boolean);
      const active=orders.filter(r=>r.status==='active');
      const chosen=current&&active.length?active:orders;
      const found=[...new Set(chosen.flatMap(r=>(r.dosageInstruction||[]).flatMap(routes)))];
      if(!found.length && !chosen.length)found.push(...new Set((M.sourceDispenses||[]).flatMap(x=>(x.resource?.dosageInstruction||[]).flatMap(routes))));
      if(!found.length && !recordSource){const v=bucket(M.route);if(v)found.push(v);}
      return found.length>1?'Multiple recorded routes':found[0];
    };
    const routeGroups=['Oral medications','Topical medications','Inhaled medications','Injections','Intravenous medications','Other routes','Multiple recorded routes',undefined];
    const groupedMedItems=(names,current,make)=>{
      const routes=new Map(names.map(n=>[n,routeCategory(n,current)]));
      if(!names.some(n=>routes.get(n)))return names.map(make);
      return routeGroups.flatMap(route=>{
        const members=names.filter(n=>routes.get(n)===route);
        const label=route || "How it's taken: not listed";
        return members.length?[{isRouteHead:true,label:label+' ('+members.length+')'},...members.map(make)]:[];
      });
    };
    const MQ = (st.medQ || '').trim().toLowerCase(), curHit = MQ ? curNames.filter(n=>n.toLowerCase().includes(MQ)) : curNames;
    const useReports=recordSource?.medicationStatements||[];
    const useUnavailable=!!recordSource?.unavailable?.includes('MedicationStatement');
    const reportCaution=report=>{
      const message={'on-hold':'you paused this medicine',stopped:'you stopped taking this medicine',
        completed:'you finished taking this medicine','not-taken':'you did not take this medicine'}[report.status];
      const source=peer && recordSource?.sourceName?' from '+recordSource.sourceName:'';
      const who=report.fromPatient?'you reported that ':'the medication report says ';
      return 'Your prescription'+source+' is still listed as active, but '+who+message+'. Please confirm with your healthcare team whether you should be taking it.';
    };
    const orderIndex=new Map();
    for(const n of curNames){
      const active=(MEDS[n].sourceOrders||[]).filter(o=>o.resource.status==='active'&&o.context.currentEligible);
      if(active.length)orderIndex.set(n,new Set(active.flatMap(o=>(o.resource.medicationCodeableConcept?.coding||[])
        .filter(c=>c.system&&c.code).map(c=>c.system+'|'+c.code))));
    }
    const reportMismatch=(report,orderNames)=>['stopped','not-taken','completed','on-hold'].includes(report.status)&&
      orderNames.some(n=>orderIndex.has(n)&&(
        (report.name!=='Medication name not supplied'&&n.trim().toLowerCase()===report.name.trim().toLowerCase())||
        report.codes.some(code=>orderIndex.get(n).has(code))));
    const visibleReports=useReports.filter(r=>!MQ||r.name.toLowerCase().includes(MQ)).map(r=>({
      ...r,reviewReason:!deceased && reportMismatch(r,curNames)?reportCaution(r):''
    }));
    const needsConfirmation=n=>(!CONF[n]&&st.cleared?.has(n)) || conflicts.has(n) || brands.has(n) || (!groupByName.has(n) && !isPatientEnteredMed(n) && isCurrent(n) &&
      (!CONF[n] || CONF[n].status==='unsure' || (CONF[n].status==='yes' && needsDoseDetails(n))));
    const pendingGroups=ingredientGroups.filter(g=>g.needsAnswer).length;
    const confirmCount=deceased ? 0 : pendingGroups+MEDORDER.filter(n=>inMedicationHistory(n)&&needsConfirmation(n)).length;
    const pastHit=MQ?pastNames.filter(n=>n.toLowerCase().includes(MQ)):pastNames;
    const activeItem=n=>{const x=mkItem(n);return Object.assign({},x,{statusText:P?x.statusText.replace(/^○ Needs (your )?review/,'! Needs your review').replace('Confirmed by you','Confirmed'):x.statusText,pres:MEDS[n].orderList?'':presNow(n),chev:'›'});};
    const medItems=[{isHead:true,isMed:false,isToggle:false,label:deceased || !curNames.length && recordSource?'Medication records':P?'Your medications ('+curNames.length+')':(recordSource?(curNames.some(n=>MEDS[n].orderList || MEDS[n].manBy==='Patient')?'Current medication records (':'Active medication orders ('):(P?'Current medications (':'Current medications ('))+curNames.length+')'}]
      .concat(groupedMedItems(curHit,true,activeItem))
      .concat(pastHit.length?[{isToggle:true,isMed:false,isHead:false}]:[])
      .concat(st.showPast?groupedMedItems(pastHit,false,n=>Object.assign({},mkItem(n),{chev:'›'})):[]);

    for(const item of medItems)if(item.isMed){
      if(P){
        const name=item.name, med=MEDS[name];
        const latest=item.fills.reduce((last,fill)=>!last || (fill.date||'')>(last.date||'') ? fill : last,null);
        item.lastFill=latest?.date?fmtD(latest.date):'';
        item.fillLabel=latest?.clinicDose?'Last dose given':'Last filled';
        const start=startFor(name);
        const approximate=start&&(start.length===7||med.reportedApprox&&start===med.reportedStart);
        item.started=start?(approximate?'about '+fmtD(start.slice(0,7)):fmtD(start)):'';
        const order=orderForDisplay(med);
        if(recordedMedNames.has(name)){
          const original=orderText(med.orderList)||order?.instructions||med.currentDirections;
          item.dose=(med.historyOnly?med.sub+' · ':'')+labelDirections(med,original||doseOf(name));
        }
        item.fillGap=latest?.gap;
        item.addedByPatient=isPatientEnteredMed(name);
        if(item.addedByPatient){
          if(med.reportedStrength && !item.hasProduct && !item.dose.includes(med.reportedStrength)){
            item.productText=patientProduct(med.reportedStrength);
            item.hasProduct=true;
          }
        }
        item.needsReview=!deceased&&!item.addedByPatient&&/Needs (your )?review/.test(item.statusText);
        if(!item.addedByPatient&&doseEdits[name]?.dose&&item.dose!==doseEdits[name].dose)
          item.reportedDose=doseEdits[name].dose;
        item.edge=item.needsReview?'var(--review-text)':'var(--meds)';
      }
      item.cardClick=item.openIngredient || (event => {
        if (!deceased && !item.open) this.rememberMedicationPosition(event?.currentTarget);
        item.toggle(event);
      });
      item.hasDialog=item.openIngredient?'dialog':undefined;
      item.cardExpanded=item.openIngredient?undefined:item.openStr;
    }
    const tabSel = 'background:#fff;color:var(--text);box-shadow:0 1px 3px rgba(16,24,40,0.12)', tabOff = 'background:transparent;color:var(--text-2)';
    const showTabs = P, showRTabs = true, medTab = st.rTab === 'meds';
    // Build recipient text separately. Never replace strings inside source directions.
    const sharedNames=curNames.concat(pastNames.filter(name=>CONF[name]?.status==='no' &&
      MEDS[name].sourceOrders?.some(o=>o.resource.status==='active'&&o.context.currentEligible)));
    const previewOrder = text => P && text ? orderText(text.replace(/^(Original prescription — |Order status — .*? · Written )(\d\d)\/(\d\d)\/(\d{4})/gm,
      (_,prefix,m,d,y)=>prefix+patientDate(y+'-'+m+'-'+d))) : text;
    const shareItems = sharedNames.map(name=>{
      const med=MEDS[name], answer=CONF[name], edit=st.pedit[pid]?.[name];
      const orders=(med.sourceOrders||[]).filter(o=>o.resource.status==='active'&&o.context.currentEligible);
      const original=med.orderList || med.currentDirections || orders.at(-1)?.instructions;
      const status=answer?.status==='yes' ? 'active' : answer?.status==='no' ? 'not-taken' :
        answer?.status==='unsure' ? 'unknown' : isPatientEnteredMed(name) ? 'active' : '';
      const dose=status==='active' ? edit?.dose || (isPatientEnteredMed(name)?doseOf(name):med.currentDirections) : '';
      const addedMed=isPatientEnteredMed(name) && added.find(a=>a.name===name && !a.link && a.by==='Patient');
      const reported=status==='not-taken'?'Patient reports not taking':status==='unknown'?'Patient unsure':
        status==='active' ? dose : '';
      const normalizedDose=text=>window.HTT_DOSE_ENTRY.format(window.HTT_DOSE_ENTRY.parse(text)).toLowerCase();
      const different=edit?.dose && original && status==='active' && !med.orderList &&
        original!=='Directions not supplied' && normalizedDose(edit.dose)!==normalizedDose(original);
      const lines=[
        original && 'Original prescription — '+original,
        orders.length && orderSummary(med,false).replace(/^Order: /,'Order status — ').replace(/^(\d+ active orders)/,'Order status — $1'),
        reported && 'Patient-reported use — '+reported
      ].filter(Boolean);
      const discrepancy=different ? 'Patient-reported dose differs from prescription.' :
        status==='not-taken' && orders.length ? 'Active prescription, patient reports not taking.' :
        status==='unknown' ? 'Patient is unsure whether they take this medicine.' : '';
      const right=status==='active' ? (edit?'Patient reported'+(edit.when?' · '+edit.when.split(' · ')[0]:''):'Patient confirmed') :
        status || deceased?'':'Needs review';
      return {name,sub:lines.join('\n'),right,color:statusOf2(name).color,
        fills:fillLines(med), sortName:medicineSortName(name), patientEntered:isPatientEnteredMed(name), directions:isPatientEnteredMed(name)?dose:original,
        orderStatus:med.orderList?orders.length+' active orders':orders.at(-1)?.statusText,
        differentDose:!!different, multipleStrengths:med.reviewReason?.startsWith('Multiple strengths'),
        competingDirections:med.reviewReason?.startsWith('Different directions'),
        reviewReason:med.reviewReason, discrepancy, brandWarning:brands.get(name), brandPartner:brandPartners.get(name),
        sources:()=>orders.map(o=>({resource:o.resource})),
        answer:status?{status,dose,when:answer?.when||edit?.when,...(addedMed && {
          medicationCoding:addedMed.medicationCoding, start:edit?.start || addedMed.start,
          stop:edit ? (edit.status==='stopped'?edit.stop:'') : addedMed.stop, approx:addedMed.approx,
          prn:edit ? /\bas needed\b/i.test(edit.dosage?.frequency || '') : addedMed.prn
        })}:null};
    });
    // ---- sidebar topics
    const TOPICS = [['meds', 'Medications'], ['allergies', 'Allergies'], ['conds', T('Diagnoses / problem list','Health conditions')], ['vax', T('Immunizations','Vaccinations')], ['tests', T('Laboratory and diagnostic results','Labs and vitals')], ['procs', T('Procedures and devices','Tests and procedures')], ['visits', T('Encounters','Hospitalizations and visits')], ['story', T('Condition summaries','Read My Story')], ['changed', T('Clinical updates','What changed')], ['done', 'Completed reviews']].concat(P ? [['patientNotes', 'What I added']] : [], [['sources', P ? 'Connected records' : 'Data sources']]).filter(([key])=>topicAvailable(key));
    const TOPIC_INFO = ['meds', 'allergies', 'conds', 'vax', 'tests', 'procs', 'visits'];
    const TCOL = { done: ['var(--confirmed-bg)', 'var(--confirmed-text)', 'var(--confirmed-text)', 'var(--confirmed-bg)'], story: ['var(--page-bg)', 'var(--text)', 'var(--text)', 'var(--border)'], meds: ['var(--confirmed-bg)', 'var(--confirmed-text)', 'var(--confirmed-text)', 'var(--confirmed-bg)'], conds: ['var(--page-bg)', 'var(--text)', 'var(--text)', 'var(--border)'], allergies: ['var(--med-stopped)', 'var(--text-2)', 'var(--text-2)', 'var(--med-stopped-border)'], tests: ['var(--review-bg)', 'var(--review-text)', 'var(--review-ink)', 'var(--review-bg)'],
      procs: ['var(--page-bg)', 'var(--text-2)', 'var(--text)', 'var(--border)'], vax: ['var(--selected-bg)', 'var(--med-bar-border)', 'var(--selected-text)', 'var(--border)'], visits: ['var(--med-stopped)', 'var(--text-2)', 'var(--text-2)', 'var(--med-stopped-border)'], changed: ['var(--selected-bg)', 'var(--link)', 'var(--link)', 'var(--border)'] };
    const topic = TOPICS.some((t) => t[0] === st.sTopic) ? st.sTopic : 'meds', tc = TCOL[topic] || TCOL.conds, topicLabel0 = TOPICS.find((t) => t[0] === topic)[1];
    const CONDS = ALL.filter((c) => !c.unassigned && c.key !== 'ua');
    const CHRONIC_CONDS=CONDS.filter(c=>recordSource ? c.chronicDiagnosis===true : !c.custom && window.HTT_CONDITIONS.chronicDiagnosis([{resourceType:'Condition',code:{coding:[{system:'http://hl7.org/fhir/sid/icd-10-cm',code:c.code}]}}]));
    const firstOf = (c) => { const ms = (c.dx || []).map((d) => MI(d[0][0], d[0][1])).sort((a, b) => a - b); return ms.length ? ms[0] : null; };
    const labFlag = (L, point) => {
      const v=point[2];
      if(point[3])return ({high:'High',low:'Low',normal:''})[point[3]];
      return (L.hi != null && v > L.hi ? 'High' : L.lo != null && v < L.lo ? 'Low' : '');
    };
    const lastVal = (L) => L.vals[L.vals.length - 1];
    const openSD = (kind, id, index) => event => {
      const origin=event?.currentTarget;
      const entries=origin?.closest('.sidescroll')?.querySelectorAll('[data-sidebar-entry]');
      this.sidebarOrigin=entries?{topic:this.state.sTopic,index:Array.from(entries).indexOf(origin)}:null;
      const study=P && kind==='fhir' && /^(DiagnosticReport|Procedure)\//.test(id);
      this.setState({...(study?{sTopic:'procs'}:{}),sDet:{kind,id,index},rTab:'meds',medReviewGuide:false});
    };
    const labStatusInk = flag => ({High:'var(--alert-red)', Low:'var(--lab-low)'})[flag] || 'var(--text-muted)';
    const labStatusStyle = flag => 'background:var(--card-bg);color:' + labStatusInk(flag) + ';border:1px solid var(--border)';
    const TAGS = { warn: 'background:var(--review-bg);color:var(--review-ink);border:1px solid var(--border)' };
    const head = (label) => ({ isHead: true, isItem: false, label });
    const item = (o) => Object.assign({ isHead: false, isItem: true, hasTag: !!o.tag, tag: o.tag || '', tagStyle: o.tagStyle || '', edge: o.edge || 'var(--border)' }, o);
    // ---- condition stories (prototype: built from the record by rules; a real version would use AI)
    const storyOf = (c) => {
      if (recordSource) {
        const codes=(c.sourceRecords||[]).flatMap(r=>(r.resource?.code?.coding||[]).map(x=>x.code||''));
        const name=c.name, lower=name.toLowerCase();
        const kind=/kidney|\bckd\b/.test(lower)||codes.some(x=>/^N18/.test(x))?'kidney':/heart failure|cardiomyopathy/.test(lower)?'heart':/diabetes/.test(lower)?'diabetes':/cholesterol|lipid/.test(lower)?'lipids':/hypertension|high blood pressure/.test(lower)?'bp':/coronary|ischemic heart/.test(lower)?'coronary':'other';
        const education={
          kidney:['Your kidneys filter waste and extra fluid from your blood. Kidney disease can reduce how well they do this.','Blood pressure, blood sugar, and kidney health are connected. Compare your kidney tests with your medication history.','How has my kidney function changed? What can I do to help protect it?'],
          heart:['Heart failure means the heart has difficulty pumping or filling with blood.','Compare heart function, visits, and medication changes on your timeline.','What changes should I watch for? What can I do to support my heart health?'],
          diabetes:['Diabetes affects how your body manages blood sugar. A1c reflects average blood sugar over about three months.','Compare your blood sugar tests with treatment changes and visits.','What blood sugar goals are right for me? What habits could help me reach them?'],
          lipids:['Cholesterol is a type of fat in your blood. LDL cholesterol can contribute to plaque in arteries.','Compare your cholesterol results with medication changes.','What cholesterol goals are appropriate for me?'],
          bp:['Blood pressure measures the force of blood against artery walls. High blood pressure can affect your heart and kidneys.','Compare blood pressure readings with medication changes and visits.','What blood pressure goal is right for me? How should I track it at home?'],
          coronary:['Coronary heart disease affects the arteries that supply blood to the heart.','Compare cholesterol tests, heart-related visits, and medications.','What can I do to lower my risk of future heart problems?'],
          other:['Explore how this condition has appeared in your available health records.','Look for changes in your results, visits, and medications over time.','What changes in my records matter most? What can I do to support my health?']
        }[kind];
        if(P){
          const intro=kind==='heart'&&/heart failure/i.test(name)?'Heart failure means your heart has a hard time pumping or filling with blood.':
            kind==='other'||kind==='heart'?'':education[0];
          return {intro,teaser:intro||c.summary};
        }
        const sections=[], section=(title,icon,color,items)=>sections.push({title,icon,color,items:items.map(t=>({t}))});
        const prescriptionMonth=value=>{
          const match=/^(\d{4})-(0[1-9]|1[0-2])(?:-|$)/.exec(value || '');
          return match ? ML(MI(+match[1],+match[2])) : '';
        };
        const history=(c.history||[]).slice().sort((a,b)=>MI(a.at[0],a.at[1])-MI(b.at[0],b.at[1]));
        const storyNote = detail => P && PT.syntheticDemo ? teachingStoryNotes.get(detail) ?? detail : detail;
        const milestones=[];
        for(const h of history){
          for(const e of h.entries||[]){
            const date=ML(MI(h.at[0],h.at[1]));
            if(h.kind==='onset')milestones.push(date+': Your records say the condition began around this time.');
            else if(h.kind==='firstRecorded')milestones.push(date+': The condition first appears in your available records'+(e.detail?' ('+e.detail+')':'')+'.');
            else if(h.kind==='stage')milestones.push(date+': Your care team documented a change in stage or class: '+e.detail.replace(' → ',' to ')+'.');
            else if(h.kind==='severity')milestones.push(date+': Your records describe a change in severity: '+e.detail.replace(' → ',' to ')+'.');
            else if(h.kind==='assessment'&&e.detail)milestones.push(date+': Your care team noted: '+storyNote(e.detail));
            else if(h.kind==='ended')milestones.push(date+': An end or resolution date was recorded.');
            else if(h.kind==='status'||h.kind==='verification')milestones.push(date+': The recorded condition status changed: '+e.detail.replace(' → ',' to ')+'.');
          }
        }
        if (orderedKeys.includes(c.key)) {
          section(kind === 'heart' ? 'Your heart failure visits and medicine changes' : 'Your diabetes visits and treatment changes','◷','var(--records)',history
            .filter(event=>event.kind === 'assessment')
            .flatMap(event=>event.entries.map(entry=>visitDay(entry.date)+' · '+storyNote(entry.detail))));
        } else section('Where your journey began','◷','var(--records)',milestones.length?milestones.slice(0,5):['Your records don’t show dates for changes in your condition.']);
        const events=[];
        for(const n of MEDORDER.filter(n=>MEDS[n].links.some(l=>l.key===c.key))){
          const M=MEDS[n], link=M.links.find(l=>l.key===c.key), product=medicineParts(n);
          const orders=(M.sourceOrders||[]).slice().sort((a,b)=>String(a.resource.authoredOn||'').localeCompare(String(b.resource.authoredOn||'')));
          let previous='';
          for(const x of orders){
            const r=x.resource,sig=(r.dosageInstruction||[]).map(window.HTT_FHIR.dosageText).filter(Boolean).join('; ');
            const directions=sig?conciseSig(product,sig):'Directions not recorded';
            const key=directions+'|'+r.status;
            if(key===previous)continue;
            previous=key;
            const action='Your records show a prescription for ';
            const month=prescriptionMonth(r.authoredOn);
            events.push({when:r.authoredOn||'',month,body:(month||'Date not recorded')+': '+action+product.name+' ('+directions+'). Order status: '+x.statusText+'.'+(link.rel==='sug'?' (Possible connection.)':'')});
          }
          const PE0=(st.pedit[pid]||{})[n];if(PE0)events.push({when:'9999',body:'You reported '+product.name+': '+(PE0.status==='stopped'?'not taking':PE0.dose||'directions not supplied')+'.'});
        }
        events.sort((a,b)=>a.when.localeCompare(b.when));
        section('How your treatment changed','✚','var(--confirmed-text)',events.length?events.slice(-5).map(e=>e.body):['No related prescriptions were returned.']);
        const keys=[...new Set([...(c.docLabs||[]),...(c.suggestedLabKeys||[]),...(PT.rel[c.key]||[])])];
        // Use recognized test concepts, not arbitrary result direction, for patient education.
        const rules=[
          {codes:['33914-3','48642-3','48643-1','62238-1','98979-8','98980-6','77147-7'],label:'Kidney filtering ability (eGFR)',explain:'This estimates how well your kidneys filter blood.',direction:1,kinds:['kidney','diabetes','heart']},
          {codes:['14959-1','9318-7'],label:'Protein in your urine',explain:'Less albumin in urine can be an encouraging sign for kidney health.',direction:-1,kinds:['kidney','diabetes']},
          {codes:['10230-1','8807-0'],label:'Heart pumping ability',explain:'This is the percentage of blood pumped out with each beat.',direction:0,kinds:['heart','coronary']},
          {codes:['30934-4','33762-6','71425-3'],label:'Heart strain marker',explain:'This blood test can help your care team assess strain on your heart.',direction:0,kinds:['heart']},
          {codes:['4548-4','17856-6','59261-8'],label:'Average blood sugar (A1c)',explain:'A1c reflects your average blood sugar over about three months. Your personal goal may differ.',direction:0,kinds:['diabetes']},
          {codes:['2089-1','18262-6','13457-7','43396-1'],label:'LDL cholesterol',explain:'Lower LDL can help reduce the risk of artery disease.',direction:-1,kinds:['lipids','coronary']},
          {codes:['8480-6'],label:'Blood pressure (top number)',explain:'Your care team can help you understand your personal blood pressure goal.',direction:0,kinds:['bp']},
          {codes:['8462-4'],label:'Blood pressure (bottom number)',explain:'Your care team can help you understand your personal blood pressure goal.',direction:0,kinds:['bp']}
        ];
        const ruleFor=L=>rules.find(r=>r.kinds.includes(kind)&&(L.concept?.coding||[]).some(c=>/^https?:\/\/loinc\.org\/?$/.test(c.system||'')&&r.codes.includes(c.code)));
        const labs=keys.map(k=>LABS.find(l=>l.key===k)).filter(l=>l&&l.vals?.length);
        const primary=labs.filter(l=>ruleFor(l)).sort((a,b)=>rules.indexOf(ruleFor(a))-rules.indexOf(ruleFor(b))).slice(0,2);
        const featured=primary.length?primary:labs.slice(0,2);
        const trends=[], comparisons=[];
        for(const L of featured){
          const values=L.vals.filter(v=>Number.isFinite(v[2])).slice().sort((a,b)=>MI(a[0],a[1])-MI(b[0],b[1]));
          if(!values.length)continue;
          if(L.noTrend){trends.push(L.name+': '+(L.comparisonNote || 'Not enough information to compare results.'));continue;}
          const first=values[0],last=values[values.length-1],date=v=>ML(MI(v[0],v[1])),rule=ruleFor(L);
          const sameMonth=MI(first[0],first[1])===MI(last[0],last[1]);
          const worst=rule?.direction===1?values.reduce((a,b)=>b[2]<a[2]?b:a):rule?.direction===-1?values.reduce((a,b)=>b[2]>a[2]?b:a):null;
          let line;
          if(sameMonth)line='Your records include a result from '+date(last)+'.';
          else if(rule?.direction===1&&last[2]<first[2])line='Your kidneys filtered less well at the latest test than at the first test.'+(worst&&worst[2]<last[2]?' The latest result is higher than the lowest recorded result.':'');
          else if(rule?.direction===1&&last[2]>first[2])line='Your latest kidney filtering result is higher than your first recorded result.';
          else if(rule?.direction===-1&&last[2]<first[2])line='Your latest result is lower than your first recorded result. This can be an encouraging change.';
          else if(rule?.direction===-1&&last[2]>first[2])line='Your latest result is higher than your first recorded result. Ask your care team what this means for you.';
          else line='Your latest result is '+(last[2]>first[2]?'higher than':last[2]<first[2]?'lower than':'the same as')+' your first recorded result.';
          const points=sameMonth?[last]:[first,...(worst&&worst!==first&&worst!==last&&MI(worst[0],worst[1])!==MI(first[0],first[1])&&MI(worst[0],worst[1])!==MI(last[0],last[1])?[worst]:[]),last];
          comparisons.push({label:rule?.label||L.name,meaning:line,explain:rule?.explain||'Ask your care team what this result means for you.',points:points.map(v=>({date:date(v),value:resultText(v[2])})),unit:L.unit&&L.unit!=='Not supplied'?L.unit.replace('{1.73_m2}','1.73 m²'):'',suggested:!(c.docLabs||[]).includes(L.key)});
        }
        const remaining=labs.filter(l=>!featured.includes(l)).map(l=>l.name).slice(0,4);
        if(remaining.length)trends.push('Other tests in your records include '+remaining.join(', ')+'. You can explore these on your timeline.');
        const visits=ACUTE.filter(e=>e.rel?.[c.key]?.[0]==='doc');
        for(const e of visits.slice(-3))trends.push(ML(e.m)+': '+ENC[e.type][0]+' linked to this condition in your records: '+e.name+'.');
        section('How your health has changed','↗','var(--records)',trends.length?trends:comparisons.length?[]:['No related dated test results or visits were returned.']); sections[sections.length-1].comparisons=comparisons;
        const firstDated=events.find(e=>e.month);
        section('Connections worth exploring','✧','var(--review-ink)',[education[1],...(firstDated?['Look at your timeline around '+firstDated.month+' to see how your test results changed around a recorded prescription.']:[])]);
        section('Looking ahead','✓','var(--confirmed-text)',[education[2],'Bring your questions and timeline to your healthcare provider.']);
        return {sections,intro:education[0],lines:[],teaser:education[0],head:c.summary,rows:[],checks:[]};
      }

      const ev = [], f = firstOf(c), oe = (st.onsetEd[pid] || {})[c.key], so = statusOf(c);
      const meds = MEDORDER.filter((n) => MEDS[n].links.some((l) => l.key === c.key));
      meds.forEach((n) => { const M = MEDS[n], PE0 = (st.pedit[pid] || {})[n];
        const dz = (g2) => pfd((g2[3] || M.sub.split(' · ')[0]).replace(/^(restarted|resumed|since \w+ \d{4})\s*/i, '').replace(/\s*·?\s*stopped \w+ \d{4}$/i, '')).replace(' · How often: not listed', ''), endD = (g2) => { const d = dz(g2); return d.indexOf('→') >= 0 ? d.split('→').pop().trim() : d; };
        const sg = M.segs.filter((g2) => g2[4] !== 'pe');
        sg.forEach((g2, i) => { const sm = MI(g2[1][0], g2[1][1]);
          if (g2[4] === 'gap') { ev.push({ m: sm, t: T('Gap in ' + n + ' (no fills/claims)', 'Gap in ' + n + ' — no refills or doses on record'), k: 'gap', n }); return; }
          const prev = sg.slice(0, i).reverse().find((x) => x[4] !== 'gap'), afterGap = i > 0 && sg[i - 1][4] === 'gap';
          if (!prev) ev.push({ m: sm, t: T('Started ', 'Started ') + n + ' ' + dz(g2), k: 'start' });
          else if (afterGap || (prev[2] && sm - MI(prev[2][0], prev[2][1]) > 1)) ev.push({ m: sm, t: T('Restarted ', 'Restarted ') + n + ' ' + dz(g2), k: 'start' });
          else if (endD(prev) !== dz(g2)) ev.push({ m: sm, t: n + T(' dose changed: ', ' dose changed from ') + endD(prev) + (P ? ' to ' : ' → ') + dz(g2), k: 'dose' }); });
        const last = sg.filter((x) => x[4] !== 'gap').pop();
        if (last && last[2] && !M.active) ev.push({ m: MI(last[2][0], last[2][1]), t: T('Stopped ', 'Stopped ') + n, k: 'stop' });
        if (PE0) ev.push({ m: NOWM, t: T('Patient reported ', 'You reported ') + n + ' ' + (PE0.status === 'stopped' ? T('stopped', 'stopped') : (pfd(PE0.dose) || '').replace(' · How often: not listed', '')), k: 'pt' }); });
      ACUTE.filter((e) => e.rel && e.rel[c.key] && e.rel[c.key][0] === 'doc').forEach((e) => ev.push({ m: e.m, t: ENC[e.type][0] + ': ' + e.name, k: 'enc' }));
      const labKeys = (c.docLabs || []).concat((PT.rel[c.key] || []).filter((k) => (c.docLabs || []).indexOf(k) < 0));
      const labLines = labKeys.map((k) => LABS.find((L) => L.key === k)).filter(Boolean).map((L) => { const v = lastVal(L), v0 = L.vals[0], fl = labFlag(L, v);
        ev.push({ m: MI(v[0], v[1]), t: T('Latest ', 'Latest ') + L.name + ' ' + resultText(v[2]) + ' ' + L.unit + (fl ? ' (' + fl + ')' : ''), k: 'lab' });
        return { L, v, v0, fl }; });
      const revs = reviews.filter((r) => (r.conds || []).indexOf(c.key) >= 0);
      ev.sort((a, b) => a.m - b.m);
      const cur = meds.filter(isCurrent), past = meds.filter((n) => !isCurrent(n));
      const recent = ev.filter((e) => e.m >= NOWM - 11 && e.k !== 'lab');
      // patient paragraph
      const pp = [];
      const onsetTxt = (() => { if (oe) return 'you said it started ' + oe; const o = c.onset || ''; if (!o || /not recorded/i.test(o)) return '';
        const isPt = /patient report/i.test(o), v = o.replace(/\s*\(.*\)$/, ''), where = (o.match(/\(([^)]*)\)/) || [])[1];
        if (f != null && v === ML(f)) return '';
        if (isPt) return /^teens$/i.test(v) ? 'you said it started in your teens' : /^about /i.test(v) ? 'you said it started ' + v.charAt(0).toLowerCase() + v.slice(1) : 'you said: ' + v.charAt(0).toLowerCase() + v.slice(1);
        return 'it was first noted in ' + v + (where ? ' (' + where + ')' : ''); })();
      pp.push('Your records first list ' + c.name.toLowerCase() + (f != null ? ' in ' + ML(f) : '') + (onsetTxt ? ', and ' + onsetTxt : '') + '.');
      if (cur.length) pp.push('You’re taking ' + cur.length + (cur.length === 1 ? ' medication' : ' medications') + ' for it now: ' + cur.join(', ') + '.');
      if (past.length) pp.push('Past medications: ' + past.join(', ') + '.');
      if (recent.length) { pp.push('{H}In the last 12 months'); recent.slice().reverse().forEach((e) => pp.push('{B}' + ML(e.m) + ': ' + e.t)); }
      if (labLines.length) pp.push('{H}Lab results');
      labLines.forEach((x) => pp.push('{B}Your latest ' + x.L.name + ' was ' + resultText(x.v[2]) + ' ' + x.L.unit + ' in ' + ML(MI(x.v[0], x.v[1])) + (x.L.ref && x.L.ref !== 'Not supplied' ? ' (your lab’s range: ' + x.L.ref + ')' : '') + (x.v0 !== x.v && !x.L.noTrend ? ', compared with ' + x.v0[2] + ' in ' + ML(MI(x.v0[0], x.v0[1])) : '') + '.'));
      const encs = ev.filter((e) => e.k === 'enc'); if (encs.length) pp.push('Your records link ' + encs.length + (encs.length === 1 ? ' hospital or ER visit' : ' hospital or ER visits') + ' to this condition.');
      const needP = revs.filter((r) => ptS(r) === 'need').length; if (needP) pp.push(needP === 1 ? 'There is 1 question waiting for your answer about this condition.' : 'There are ' + needP + ' questions waiting for your answer about this condition.');
      // clinician
      const head = c.name + ' · ' + so.label + (f != null ? ' · first recorded ' + ML(f) : '') + ' · ' + cur.length + ' current med' + (cur.length === 1 ? '' : 's') + '.';
      const rows = ev.slice(-14).reverse().map((e) => ({ when: ML(e.m), what: e.t }));
      const checks = revs.filter((r) => r.status !== 'done').map((r) => r.title).concat(ev.filter((e) => e.k === 'gap' && e.m >= NOWM - 23 && !revs.some((r) => r.status !== 'done' && r.title.toLowerCase().indexOf(e.n.split(' ')[0].toLowerCase()) >= 0)).map((e) => e.t + ' · ' + ML(e.m)));
      return { lines: pp.map((t) => ({ isH: t.indexOf('{H}') === 0, isB: t.indexOf('{B}') === 0, isP: t.indexOf('{') !== 0, t: t.replace(/^\{[HB]\}/, '') })), teaser: pp.filter((t) => t.indexOf('{') !== 0).slice(0, 2).join(' '), head, rows, checks };
    };

    const SMALLW = ['of', 'and', 'or', 'in', 'on', 'the', 'to', 'a', 'an', 'for', 'with', 'at', 'by'];
    const capW = (v) => (v || '').replace(/(^|[\s(\/-])([A-Za-z]+)/g, (m0, a, b, off) => a + (off > 0 && SMALLW.indexOf(b.toLowerCase()) >= 0 ? b.toLowerCase() : b.charAt(0).toUpperCase() + b.slice(1)));
    const storageNote=st.remember?(st.rememberMessage||'Saved on this device.'):'Saved in this tab until you sign out.';
    const ADDCFG = {
      allergies: { btn:T('+ Add an allergy or intolerance','+ Add an allergy'), title:T('Add an allergy or intolerance','Add an allergy'), toggle: { label: 'Type', opts: ['Allergy', 'Intolerance'] }, fields: [{ k: 'name', label: 'Allergy or intolerance (medication, food, or other)', req: true, list: 'sg-allergies', ph: 'e.g. Penicillin', cap: true }, { k: 'reaction', label: 'Reaction (optional)', list: 'sg-react', ph: 'e.g. Rash, Hives, Upset stomach', cap: true }] },
      conds: { btn: '+ Add a health condition', title: 'Add a health condition', fields: [{ k: 'name', label: 'Condition', req: true, list: 'sg-conds', ph: 'e.g. Asthma', cap: true }, { k: 'date', label: 'When it started (optional)', type: 'date' }, { k: 'note', label: 'Notes (optional)', ph: 'e.g. Diagnosed at urgent care', cap: true }] },
      vax: { btn: '+ Add a vaccine', title: 'Add a vaccine', fields: [{ k: 'name', label: 'Vaccine', req: true, list: 'sg-vax', ph: 'e.g. Influenza (Flu)', cap: true }, { k: 'date', label: 'Date given (optional)', type: 'date' }, { k: 'dose', label: 'Dose (optional)', list: 'sg-dose', ph: 'e.g. Dose 2 of 2, Booster', cap: true }] },
      tests: { btn: 'Add a lab or vital', title:'Add a lab or vital', fields: [{ k: 'name', label: 'Lab test', req: true, list: 'sg-tests', ph: 'e.g. A1c', cap: true }, { k: 'value', label: 'Result (optional)', ph: 'e.g. 7.1' }, { k: 'unit', label: 'Units (optional)', list: 'sg-units', ph: 'e.g. %, mg/dL' }, { k: 'date', label: 'Date of test (optional)', type: 'date' }] },
      procs: { btn: T('+ Add a procedure or device','+ Add a test or procedure'), title: T('Add a procedure or device','Add a test or procedure'), fields: [{ k: 'name', label: T('Procedure or device','Test, procedure or device'), req: true, list: 'sg-procs', ph: 'e.g. Colonoscopy', cap: true }, { k: 'date', label: 'Date (optional)', type: 'date' }, { k: 'detail', label: 'Details or outcome (optional)', ph: 'e.g. Normal, Repeat in 10 Years', cap: true }] },
      visits: { btn:T('+ Add a hospitalization or visit','+ Add a visit'), title:T('Add a hospitalization or urgent care visit','Add a visit'), toggle: { label: 'Type of visit', opts: ['Hospital stay', 'ER visit', 'Urgent care'] }, fields: [{ k: 'name', label: 'Reason for the visit', req: true, list: 'sg-visits', ph: 'e.g. Pneumonia', cap: true }, { k: 'date', label: 'Date (optional)', type: 'date' }, { k: 'place', label: 'Where (optional)', ph: 'e.g. Del Sol Medical Center', cap: true }] } };
    const SUGG = {
      'sg-allergies': ['Penicillin', 'Amoxicillin', 'Cephalexin', 'Sulfa Drugs (Sulfonamides)', 'Codeine', 'Morphine', 'Aspirin', 'Ibuprofen', 'Naproxen', 'Iodinated Contrast', 'Latex', 'Peanuts', 'Tree Nuts', 'Shellfish', 'Fish', 'Eggs', 'Milk', 'Lactose', 'Gluten', 'Soy', 'Bee Stings', 'Adhesive Tape', 'Metformin', 'Lisinopril', 'Statins', 'Vancomycin'],
      'sg-react': ['Rash', 'Hives', 'Itching', 'Swelling', 'Trouble Breathing', 'Anaphylaxis', 'Nausea', 'Vomiting', 'Diarrhea', 'Upset Stomach', 'Dizziness', 'Headache', 'Cough', 'Muscle Aches'],
      'sg-conds': ['Asthma', 'COPD', 'Anxiety', 'Depression', 'Migraine', 'Hypothyroidism', 'Hyperthyroidism', 'Gout', 'GERD (Acid Reflux)', 'Osteoarthritis', 'Rheumatoid Arthritis', 'Sleep Apnea', 'Atrial Fibrillation', 'Glaucoma', 'Kidney Stones', 'Anemia', 'Obesity', 'Prediabetes', 'High Blood Pressure', 'High Cholesterol', 'Type 2 Diabetes', 'Heart Failure', 'Chronic Kidney Disease'],
      'sg-vax': ['Influenza (Flu)', 'COVID-19', 'Tdap (Tetanus, Diphtheria, Pertussis)', 'Td (Tetanus, Diphtheria)', 'Shingrix (Shingles)', 'Pneumococcal (PCV20)', 'Pneumococcal (PCV21)', 'RSV', 'Hepatitis A', 'Hepatitis B', 'HPV', 'MMR (Measles, Mumps, Rubella)', 'Varicella (Chickenpox)', 'Meningococcal'],
      'sg-dose': ['Dose 1 of 2', 'Dose 2 of 2', 'Dose 1 of 3', 'Dose 2 of 3', 'Dose 3 of 3', 'Single Dose', 'Booster', 'Annual Dose'],
      'sg-tests': LABS.map((L) => L.name).concat(['Blood pressure', 'Heart rate', 'Weight', 'Temperature', 'Oxygen level', 'Blood sugar (home check)', 'A1c', 'Glucose', 'eGFR', 'Creatinine', 'Potassium', 'Sodium', 'LDL', 'HDL', 'Total Cholesterol', 'Triglycerides', 'Hemoglobin', 'Platelets', 'White Blood Cells', 'TSH', 'Vitamin D', 'Vitamin B12', 'INR', 'PSA', 'ALT', 'AST', 'Magnesium', 'Urine Albumin']).filter((v, i, a) => a.indexOf(v) === i),
      'sg-units': ['%', 'mg/dL', 'mmol/L', 'g/dL', 'K/µL', 'U/L', 'ng/mL', 'pg/mL', 'mL/min/1.73m²', 'mIU/L', 'seconds'],
      'sg-procs': ['Colonoscopy', 'Upper Endoscopy (EGD)', 'Cataract Surgery', 'Knee Replacement', 'Hip Replacement', 'Heart Stent', 'Cardiac Catheterization', 'Pacemaker', 'Implantable Defibrillator (ICD)', 'Port Placement', 'Insulin Pump', 'Continuous Glucose Monitor (CGM)', 'CPAP Machine', 'Hernia Repair', 'Gallbladder Removal', 'Appendectomy', 'Hysterectomy', 'C-Section', 'Biopsy', 'Mammogram', 'Bone Density Scan (DEXA)', 'Dialysis Access (Fistula)'],
      'sg-visits': window.HTT_VISIT_WORDS?.diagnoses || [] };
    const allergyEntries = (st.allergies || {})[pid] || [];
    const ALG = allergyEntries.filter(a=>!a.negative);
    const negativeAllergies = allergyEntries.filter(a=>a.negative && !a.past);
    const allergyReviews = (st.allergyReviews || {})[pid] || {};
    const allergyReviewLabel = a => {const v=allergyReviews[a.id];return !v?'Needs review':v.allergen==='yes'&&v.reaction==='yes'?'Confirmed by you':v.allergen==='unsure'||v.reaction==='unsure'?'Not sure — needs review':'Correction reported';};
    const shareableAllergies = ALG.filter(a => !a.past);
    const allergySource = a => a.src === 'pt' ? 'Patient reported' : a.src === 'clin' ? 'Clinician entered' : a.certainty;
    const allergyDescription = a => [a.kind, a.status, allergySource(a),
      a.reaction ? 'Reaction: '+a.reaction : 'Reaction not recorded'].filter(Boolean).join(' · ');
    const reviewForSharing = a => {
      const review=allergyReviews[a.id];
      if (!review) return '';
      if (review.allergen==='no' || review.reaction==='no') return 'Patient reported a correction · Needs review';
      return review.allergen==='yes' && review.reaction==='yes' ? 'Patient agrees with record' : 'Patient unsure · Needs review';
    };
    const allergyReviewStyle = a => allergyReviewLabel(a)==='Confirmed by you'?'background:var(--confirmed-bg);color:var(--confirmed-text);border:1px solid var(--confirmed-bg)':TAGS.warn;


    // ---- user-added records (not from the record)
    const UADD = (st.uAdds || {})[pid] || [];
    const uOf = (tp) => UADD.filter((u) => u.topic === tp);
    const fullD=patientDate;
    const uTag = (u) => (u.src === 'pt' ? T('Patient reported', 'Added by you') : T('Clinician entered', 'Added by care team'));
    const uTagStyle = (u) => (u.src === 'pt' ? 'background:var(--selected-bg);color:var(--link);border:1px solid var(--border)' : 'background:var(--page-bg);color:var(--text);border:1px solid var(--border)');
    const uM = (u) => { const d = u.vals.date; if (!d) return null; const pp2 = d.split('-'); return MI(+pp2[0], +pp2[1]); };
    const allergyRows = [];
    for (const [heading,entries] of [
      ['Active',shareableAllergies.filter(a=>a.status==='Active')],
      ['Status not recorded',shareableAllergies.filter(a=>a.status!=='Active')],
      ['History · Not shared',ALG.filter(a=>a.past)]
    ]) {
      if (!entries.length) continue;
      allergyRows.push(head(heading));
      for (const a of entries) allergyRows.push(item({
        name:a.name, sub:allergyDescription(a), tag:a.past?'':P?allergyReviewLabel(a):reviewForSharing(a),
        tagStyle:P?allergyReviewStyle(a):TAGS.warn, edge:a.past?'var(--border)':'var(--link)',open:openSD('allergy',a.id)
      }));
    }
    const DATA = {
      conds: CHRONIC_CONDS.map((c) => { const so = statusOf(c), f = firstOf(c); return item({ name: c.name, sub: f != null ? T('From record: ', 'From your records: ') + ML(f) : T('No date in record', 'No date listed'), tag: so.icon + ' ' + so.label, tagStyle: so.style, edge: 'var(--text)', open: openSD('cond', c.key) }); }),
      tests: (LABS.length ? [head('Lab results')] : []).concat(LABS.map((L) => { const v = lastVal(L), fl = labFlag(L, v); return item({ name: L.name, sub: resultText(v[2]) + ' ' + L.unit + ' · ' + ML(MI(v[0], v[1])) + (L.ref && L.ref !== 'Not supplied' ? ' · Your lab’s range: ' + L.ref : ''), tag: fl, tagStyle: labStatusStyle(fl), edge: 'var(--records)', open: openSD('lab', L.key) }); }))
        .concat(IMGORDER.length ? [head(T('Imaging', 'Tests and procedures'))] : []).concat(IMGORDER.slice().sort((a, b) => IMGS[b].m - IMGS[a].m).map((id) => { const I = IMGS[id]; return item({ name: I.name, sub: ML(I.m) + (I.res ? ' · ' + (P && I.plain ? I.plain : I.res) : ''), edge: 'var(--text-muted)', open: openSD('img', id) }); })),
      visits: uOf('visits').map((u) => item({ name: visits.visitTitle(u.vals, ': '), sub: (u.vals.date ? fullD(u.vals.date) : 'Date not given') + (u.vals.place ? ' · ' + u.vals.place : ''), tag: uTag(u), tagStyle: uTagStyle(u), edge: 'var(--link)', open: openSD('uadd', u.id) })).concat(ACUTE.slice().sort((a, b) => b.m - a.m).map((e) => item({ name: visitReason(e.name), sub: ENC[e.type][0] + ' · ' + (visitDates(e.visitStart,e.visitEnd) || ML(e.m)), edge: ENC[e.type][1], open: () => this.setState({ picked: e.id, hover: e.id, rTab: 'details', sDet: null }) }))),
      allergies: allergyRows, procs: [], vax: [],
      story: CONDS.map((c) => item({ name: c.name, sub: P ? storyOf(c).teaser : storyOf(c).head, tag: P?'':'✦ Story', tagStyle: 'background:var(--page-bg);color:var(--text);border:1px solid var(--border)', edge: 'var(--text)', open: openSD('story', c.key) })) };
    for(const u of uOf('conds')){
      DATA.conds.push(item({name:u.vals.name,sub:[fullD(u.vals.date),u.vals.note].filter(Boolean).join(' · '),
        tag:uTag(u),tagStyle:uTagStyle(u),edge:'var(--link)',open:openSD('uadd',u.id)}));
    }
    const tItems = DATA[topic] || [];
    if (recordSource && topic === 'visits') (PT.otherVisits || []).forEach(e => tItems.push(item({name: visitReason(e.name), sub: visitDates(e.date,e.visitEnd) || 'Date not listed', edge: 'var(--text-2)', open: openSD('fhir', e.id)})));

    const tNotes = { allergies: recordSource ? 'Your review does not change the medical record.' : T('Allergies entered in this app. Each shows who added it and when.', 'Allergies you or your care team added. Each shows who added it and when.'), story: T('A short summary for each condition, built from the record.', 'A short summary of each health condition, in plain words. Tap one to read it.'), conds: 'This list shows long-term health conditions in your chart. Choose “Show all recorded conditions” to see the full list.', tests: T('All lab and imaging results, newest first. Click a name for its history or details.', 'Your labs and vitals, newest first. Tap a name for more.'), visits: T('Hospital stays, ER, and urgent care visits.', 'Your hospital stays, ER, and urgent care visits.') };

    // ---- date-grouped records (tests, procedures, vaccinations)
    const DATED = topic === 'tests' || topic === 'procs' || topic === 'vax';
    const datedEntries = [];
    const studies=(PT.dated?.procs||[]).concat((PT.dated?.tests||[]).filter(e=>e.kind==='DiagnosticReport'));
    const studyHistory=entry=>{
      const source=recordSource.shareSource;
      const resource=e=>source.origin(e)?.resource;
      const raw=resource(entry);
      const procedure=entry.kind==='Procedure';
      const name=patientTestName(entry.name);
      const groups=c=>c.suggestedStudies?.find(g=>g.entries.some(e=>e.id===entry.id));
      const matches=PT.conds.filter(groups);
      const education=window.HTT_TEST_EDUCATION?.lookup({name:entry.name,concept:entry.concept})
        || (matches.length?window.HTT_TEST_EDUCATION?.lookup({name:groups(matches[0]).label}):null);
      const same=e=>studyKey(e)===studyKey(entry);
      // Only use observations explicitly referenced by this report on this server.
      const points=new Map();
      if(!procedure)for(const lab of LABS)for(const point of lab.vals){
        const obs=resource(point);
        if(obs?.id && Number.isFinite(obs.valueQuantity?.value))points.set('Observation/'+obs.id,{lab,point});
      }
      const linked=e=>(resource(e)?.result||[]).map(({reference=''})=>{
        const ref=reference.startsWith(source.base+'/')?reference.slice(source.base.length+1):reference;
        return points.get(ref.split('/_history/')[0]);
      }).filter(Boolean);
      const key=linked(entry)[0]?.lab;
      const metric=key && (labPlain(key)||labTitle(key));
      const rows=studies.filter(same).sort((a,b)=>a.date.localeCompare(b.date)).map(e=>{
        const row={date:visitDay(e.date)||'Date not listed',selected:e.id===entry.id,
          open:()=>this.setState({sDet:{kind:'fhir',id:e.id},rTab:'meds',picked:null,hover:null})};
        const match=key && linked(e).find(({lab})=>lab===key || (lab.unit===key.unit &&
          (lab.dimensions?.identity||lab.name)===(key.dimensions?.identity||key.name)));
        if(!match)return row;
        const {lab,point}=match;
        const value=resultText(point[2]);
        const range=panelRange(lab,lab.unit);
        return {...row,value:value+(lab.unit==='%'?'':' ')+lab.unit,flag:panelFlag(lab,point),
          range:range?'Normal '+metric.toLowerCase()+': '+range:''};
      });
      const reason=procedure && [...(raw?.reasonCode||[]).map(c=>c.text||c.coding?.[0]?.display),
        ...(raw?.reasonReference||[]).map(r=>r.display)].filter(Boolean).join(' · ');
      const status=entry.sourceStatus;
      return {title:entry.name,plain:name!==entry.name?name:'',place:doneAt(raw),education,rows,labels:panelLabels,
        conditions:matches.map(c=>c.name),study:{procedure,metric,reason,report:!procedure&&patientReport(entry.report),
          status:status&&!['completed','final'].includes(status)&&(studyStatus[status]||status)}};
    };
    const panelEntries=P && topic==='procs'?studies:P && topic==='tests'?PT.dated?.tests.filter(e=>e.kind==='Observation'):PT.dated?.[topic];
    if (!P && recordSource && panelEntries) panelEntries.forEach((entry) => {
      const at = parseM(entry.date);
      datedEntries.push({m: at ? MI(at[0], at[1]) : null, id: entry.id, kind: ({DiagnosticReport:'Test report',Observation:'Test result',Procedure:'Procedure'})[entry.kind] || entry.kind, kindColor: 'var(--text-2)', name: patientTestName(entry.name), result: entry.kind === 'Procedure' ? (studyStatus[entry.sourceStatus] || '') : entry.result, ref: visitDay(entry.date) || 'Date not listed', flag: '', report: patientReport(entry.report), open: openSD('fhir', entry.id)});
    });

    if (!P && DATED) uOf(topic).forEach((u) => datedEntries.push({ m: uM(u), id: u.id, kind: uTag(u), kindColor: u.src === 'pt' ? 'var(--link)' : 'var(--text)', name: u.vals.name,
      result: topic === 'tests' ? [u.vals.value, u.vals.unit].filter(Boolean).join(' ') : topic === 'vax' ? (u.vals.dose || '') : '', ref: u.vals.date ? fullD(u.vals.date) : '', flag: '', report: topic === 'procs' ? (u.vals.detail || '') : '', open: openSD('uadd', u.id) }));
    if (!P && topic === 'tests') {
      LABS.forEach((L) => L.vals.forEach((x, i) => { const fl=labFlag(L,x); datedEntries.push({ m: MI(x[0], x[1]), id: L.key + ':' + i, kind: T('Lab', 'Lab result'), kindColor: 'var(--records)', name: L.name, result: [x[2],L.unit,'·',resultDay(x)].filter(x=>x!==''&&x!=null).join(' '), ref: labContext(L,x), comparisonNote:L.comparisonNote, sortDate:Date.parse(x[4]), flag: fl, report: '', open: openSD('lab', L.key,i) }); }));
    }
    if (!P && topic==='tests') {
      IMGORDER.forEach((id) => { const I = IMGS[id]; datedEntries.push({ m: I.at ? I.m : null, id, kind: T('Imaging', 'Scan'), kindColor: 'var(--text-2)', name: I.name, result: '', ref: '', flag: '', report: (P && I.plain ? I.plain : I.res) || '', open: openSD('img', id) }); });
    }
    const RO = st.rptOpen || {};
    const dGroups = []; const gIdx = {};
    datedEntries.sort((a, b) => (b.m == null ? -1e9 : b.m) - (a.m == null ? -1e9 : a.m) || (b.sortDate || 0)-(a.sortDate || 0) || a.name.localeCompare(b.name)).forEach((e) => {
      const key = e.m == null ? 'na' : String(e.m), long = e.report.length > 110, exp = !!RO[e.id];
      const ent = { comparisonNote:e.comparisonNote,kind: e.kind, kindColor: e.kindColor, name: e.name, open: e.open, hasFlag: !!e.flag, flag: e.flag, flagStyle:'white-space: nowrap; background:var(--review-bg);color:var(--review-ink);border:1px solid var(--border)', hasResult: !!e.result, result: e.result, hasRef: !!e.ref, ref: e.ref,
        hasReport: !!e.report, isLong: long, report: long && !exp ? e.report.slice(0, 110).replace(/\s+\S*$/, '') + '…' : e.report, expStr: String(exp), expLabel: exp ? 'Show less' : 'Show full report',
        toggle: event => {
          const report=event?.currentTarget?.parentElement;
          this.setState({rptOpen:{...this.state.rptOpen,[e.id]:!exp}},()=>this.reveal(report));
        } };
      if (!gIdx[key]) { gIdx[key] = { date: e.m == null ? 'Date not available' : ML(e.m), entries: [] }; dGroups.push(gIdx[key]); }
      gIdx[key].entries.push(ent); });

    const monthLabel=date=>date?.match(/^\d{4}-\d\d/)?ML(MI(...date.slice(0,7).split('-').map(Number))):date;
    const mentioned=c=>{
      const date=c.sourceRecords?.flatMap(r=>[r.date,r.resource?.onsetDateTime,r.resource?.onsetPeriod?.start]).filter(Boolean).sort()[0];
      return date?monthLabel(date):firstOf(c)!=null?ML(firstOf(c)):'Date not listed';
    };
    const confirmed=c=>c.sourceRecords?.length&&c.sourceRecords.every(r=>r.verification==='confirmed')?'✓ Confirmed':'';
    const officeDetails=event=>window.HTTMilestones.visitDetails({event,patient:PT,record:recordSource,plainNote,patientDate,fallbackDate:'Date not listed'});
    const latestFirst=(a,b)=>String(b.date||'').localeCompare(String(a.date||''));
    const alphabetical=(a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'});
    const studyKey=e=>{
      const codes=(e.concept?.coding||[]).filter(c=>c.system&&c.code).map(c=>c.system+'|'+c.code).sort();
      return e.kind+'|'+(codes.join(',')||e.name);
    };
    const sideSeries=new Map();
    // Pair blood pressure components only within the same source Observation.
    if(P && topic==='tests' && (st.rTab!=='details')){
      const pressure=new Map();
      for(const lab of LABS)lab.vals.forEach((point,index)=>{
        const bp=lab.concept?.coding?.some(c=>c.system==='http://loinc.org'&&['8480-6','8462-4'].includes(c.code));
        const key=JSON.stringify([bp?'bp':lab.dimensions?.identity||lab.code||lab.name,lab.dimensions?.unitKey||lab.unit]);
        if(!sideSeries.has(key))sideSeries.set(key,[]);
        const group=sideSeries.get(key),obs=bp&&recordSource?.shareSource.origin(point)?.resource;
        const row={lab,point,index,date:point[4]||[point[0],String(point[1]).padStart(2,'0')].join('-')};
        if(obs){
          const pair=pressure.get(obs);
          if(pair && pair.lab.unit===lab.unit && pair.lab.code!==lab.code){
            const [sys,dia]=lab.code==='8480-6'?[row,pair]:[pair,row];
            Object.assign(pair,sys,{reading:sys.point[2]+'/'+dia.point[2]});
            return;
          }
          pressure.set(obs,row);
        }
        group.push(row);
      });
    }
    const seriesHistory=group=>{
      const latest=group[0],history=labHistory(latest.lab,latest.point);
      const bp=group.some(r=>r.reading);
      if(bp){history.title='Blood pressure';history.education=null;}
      history.rows=group.slice().reverse().map(r=>{
        const {lab,point,reading}=r,range=!reading&&panelRange(lab,history.unit);
        return {selected:r===latest,date:point[4]?visitDay(point[4]):resultDay(point),
          value:reading||((bp?lab.name+' ':'')+resultText(point[2])),range:range?'Normal: '+range:'',flag:reading?'unknown':panelFlag(lab,point)};
      });
      return history;
    };
    const openRecordForm=(topic,timelineCard)=>{
      if(P&&topic==='visits')return editPatientVisit();
      const start=()=>this.setState({
        ...(timelineCard?{sTopic:topic,sDet:null,rTab:'meds',mTab:'meds',revOpen:false,histOpen:null,formFor:null}:{}),
        addForm:{open:true,topic,vals:timelineCard?{timelineCard}:{},kind:ADDCFG[topic]?.toggle?.opts[0]||''},addErr:''
      },()=>{if(timelineCard)document.getElementById('record-name')?.focus()});
      if(timelineCard&&(st.addForm?.dirty||st.formFor&&st.f.dirty))additions.discard(start);
      else start();
    };
    const editLocal=(k,a)=>{
      if(k==='meds'){
        const dose=a.dosage||{}, freq=(dose.frequency||'').replace(/\s*as needed$/i,'');
        const standard=window.HTT_MEDICATION_ENTRY.frequencies;
        this.setState({formFor:'__medication_list__',sTopic:'meds',sDet:null,rTab:'meds',confPop:null,editPop:null,fErr:'',
          f:{...BLANK,editId:a.id,name:a.name,typedName:true,strength:a.strength||'',medicationCoding:a.medicationCoding,
            kind:a.source==='Samples'?'Samples':'Missing medicine',qty:dose.amount||'',unit:dose.unit||'',
            frequency:standard.includes(freq)?freq:freq?'Other':'',customFrequency:freq,amountEntered:true,
            unknownInstructions:!freq&&!a.prn,prn:a.prn,listStatus:a.listStatus,start:a.start,listStop:a.stop||'',
            note:a.note||'',approx:a.approx,conditionChanged:true,listCondition:a.sec||''}});
        return;
      }
      this.setState({sTopic:k,sDet:null,rTab:'meds',addErr:'',addForm:{open:true,topic:k,editId:a.id,
        vals:a.vals||{name:a.name,reaction:a.reaction||''},kind:a.kind||''}});
    };
    const localActions=(k,a)=>({edit:()=>{
      const start=()=>editLocal(k,a);
      if(st.addForm?.dirty||st.formFor&&st.f.dirty)additions.discard(start);else start();
    },remove:()=>additions.remove(()=>removeAddition(a)),
      glow:st.entryGlow===a.id?'yes':'',pill:'Added by you',linked:(a.vals||a).linkedTo?'Notes linked to your record':''});
    const personalMeds=localEntries('meds');
    for(const item of medItems){
      const a=item.isMed&&personalMeds.find(a=>a.name===item.name&&!noteOnly(a));
      if(a)Object.assign(item,localActions('meds',a));
    }
    const medNotes=personalMeds.filter(noteOnly).map(a=>({...localActions('meds',a),text:additions.describe(a)}));
    const sideList=()=>{
      const cards=[],join=(...values)=>values.filter(Boolean).join(' · ');
      const hint={tests:'A to Z · latest result shown. Tap one to see all results.',procs:'A to Z · tap one to see every time you had it.',
        visits:'Newest first.',conds:'Long-term health conditions in your records.'}[topic];
      if(topic==='tests')for(const [key,group] of sideSeries){
        const {lab,point,reading}=group.sort(latestFirst)[0],level=reading?'unknown':panelFlag(lab,point);
        cards.push({name:group.some(r=>r.reading)?'Blood pressure':labTitle(lab),sub:labPlain(lab),
          pill:panelLabels[level],tone:level==='unknown'?'neutral':level==='normal'?'good':'alert',
          value:(reading||resultText(point[2]))+(lab.unit==='%'?'':' ')+(lab.unit||''),meta:point[4]?visitDay(point[4]):resultDay(point),
          action:group.length+(group.length===1?' result':' results'),open:openSD('series',key)});
      }
      if(topic==='procs'||topic==='tests'){
        const grouped=new Map();
        for(const e of panelEntries||[]){
          const key=studyKey(e);
          if(!grouped.has(key))grouped.set(key,[]);
          grouped.get(key).push(e);
        }
        for(const group of grouped.values()){
          const e=group.sort(latestFirst)[0],proc=e.kind==='Procedure',plain=patientTestName(e.name);
          const noun=proc?'time':topic==='tests'?'result':'report';
          cards.push({name:e.name,sub:plain!==e.name?plain:'',value:e.result&&topic==='tests'?e.result:'',
            meta:join(proc?'Procedure':'Latest',visitDay(e.date)),action:group.length+' '+noun+(group.length===1?'':'s'),
            open:openSD('fhir',e.id)});
        }
        if(!recordSource&&topic==='procs')for(const id of IMGORDER)cards.push({name:IMGS[id].name,meta:ML(IMGS[id].m),open:openSD('img',id)});
      }
      if(topic==='vax')for(const e of panelEntries||[])cards.push({name:e.name,date:e.date,meta:visitDay(e.date),sub:e.result,open:openSD('fhir',e.id)});
      if(topic==='visits'){
        for(const e of [...PT.acute,...PT.otherVisits||[]]){
          const acute=!!e.type,v=acute?det[e.id].visit():officeDetails(e);
          cards.push({visitKind:e.type||e.visitType||'doctor',type:e.visitType?ENC[e.visitType][0]:v.title,date:e.visitStart||e.date,name:v.dates,sub:visitReason(e.name),color:acute?ENC[e.type][1]:'#4a6378',
            meta:join(v.nights&&v.nights+(v.nights===1?' night':' nights'),v.place)||'Not listed in this record',
            open:acute?()=>this.setState({picked:e.id,hover:e.id,rTab:'details',sDet:null}):openSD('fhir',e.id)});
        }
      }
      if(topic==='allergies')for(const a of [...shareableAllergies,...ALG.filter(a=>a.past)]){
        const label=allergyReviewLabel(a),good=label==='Confirmed by you';
        cards.push({name:a.name,sub:join(a.kind,a.past?'History · Not shared':'',a.status==='Active'?'':a.status,allergySource(a)),
          detail:a.reaction?'Reaction: '+a.reaction:'Reaction not recorded',pill:a.past?'':(good?'✓ ':'○ ')+label,
          tone:a.past?'neutral':good?'good':'review',action:!a.past&&!good?'Review':'Details',
          meta:a.src==='fhir'&&a.when?'In your records since '+monthLabel(a.when):a.src==='pt'?'':a.by,...(a.src==='pt'?localActions(topic,a):{}),open:openSD('allergy',a.id)});
      }
      if(topic==='conds')for(const c of CHRONIC_CONDS)cards.push({name:c.name,pill:confirmed(c),tone:confirmed(c)?'good':'neutral',
        meta:'First mentioned: '+mentioned(c),open:openSD('cond',c.key)});
      if(topic==='story')for(const c of CONDS)cards.push({name:c.name,sub:storyOf(c).teaser,meta:mentioned(c),action:'Read my story',open:openSD('story',c.key)});
      for(const u of uOf(topic)){
        const v=u.vals,open=openSD('uadd',u.id);
        if(topic==='visits'){
          const color={'Hospital stay':BRICK,'ER visit':ERC,'Urgent care':UCC}[v.kind];
          cards.push({visitKind:visits.key(v.kind),...(u.src==='pt'?{
            edit:()=>editPatientVisit(u),remove:()=>visits.remove(()=>saveVisit(u,null)),pill:'Added by you',
            detail:[v.link&&clinicVisits.some(r=>r.id===v.link)&&'Notes linked to a visit in your records',v.condition,v.symptoms,v.other].filter(Boolean).join(' · ')
          }:{}),name:fullD(v.date)||'Date not given',type:v.name?v.kind:visits.visitTitle(v),date:v.date,color,sub:v.dxUnknown==='yes'?'No diagnosis given':v.name,meta:u.src==='pt'?v.place:join(v.place,uTag(u)),open});
        }else cards.push({...(u.src==='pt'?localActions(topic,u):{}),name:v.name,date:v.date,sub:join(v.note,v.detail,v.dose),value:[resultText(v.value),v.unit].filter(Boolean).join(' '),
          meta:join(fullD(v.date),u.src!=='pt'&&uTag(u)),tone:topic==='tests'?'neutral':'',open});
      }
      if(['tests','procs','conds'].includes(topic))cards.sort(alphabetical);
      if(['vax','visits'].includes(topic))cards.sort(latestFirst);
      return {cards,hint,caution:topic==='tests'&&LABS.some(l=>l.comparisonNote||l.demoLine||l.missingContext)};
    };

    // side details
    let sd = null; const SD = st.sDet;
    if (SD && SD.kind === 'fhir' && PT.dated) {
      const entry = Object.values(PT.dated).flat().concat(PT.otherVisits || []).find(e => e.id === SD.id);
      if (entry?.kind === 'Encounter') {
        sd = {visit:true,title:visitReason(entry.name), color:'var(--text)', lines:[['Visit dates', visitDates(entry.date,entry.visitEnd) || 'Date not listed']]};
        for (const [day,text] of entry.careNotes || []) sd.lines.push([visitDay(day),text]);
        if (entry.place) sd.lines.push(['Where you went', entry.place]);
      } else if (P && ['Procedure','DiagnosticReport'].includes(entry?.kind)) {
        sd={study:entry,title:entry.name,lines:[]};
      } else if (entry && ['Procedure','DiagnosticReport','Observation'].includes(entry.kind)) {
        const title = patientTestName(entry.name);
        const lines = studyDetails(entry,title);
        const education = window.HTT_TEST_EDUCATION?.lookup({name:entry.name,concept:entry.concept});
        if (education) lines.push(['About this test or procedure',education.text]);
        sd = {title,color:'var(--text)',lines};
      } else if (entry) sd = {title: entry.name, color: 'var(--text-2)', tag: 'From sandbox record', tagStyle: '', lines: [['Source', entry.id], ['Date', entry.date || 'Not supplied'], ['Result', entry.result || entry.report || 'Not supplied']].concat(entry.sourceName && entry.sourceName!==entry.name ? [['Original test name',entry.sourceName]] : []), goLabel: '', go: null};
    }
    if (SD && SD.kind === 'cond') { const c = ALL.find((x) => x.key === SD.id); if (c) { const so = statusOf(c), f = firstOf(c), oe = (st.onsetEd[pid] || {})[c.key];
      const meds = MEDORDER.filter((n) => MEDS[n].links.some((l) => l.key === c.key));
      sd = { title: c.name, color: 'var(--text)', tag: so.icon + ' ' + so.label, tagStyle: so.style, lines: [[T('Status', 'Status'), so.label], [T('First recorded', 'First in your records'), f != null ? ML(f) : '—'], [(recordSource ? 'Onset from source' : T('Patient-stated onset', 'You said it started')), oe || c.onset || '—'], [P?'Your medications':recordSource ? 'Active medication orders' : T('Current meds', 'Current medications'), meds.filter(isCurrent).join(', ') || '—'], [recordSource ? 'Other medication orders' : T('Past meds', 'Past medications'), meds.filter((n) => !isCurrent(n)).join(', ') || '—']].concat((c.sourceRecords || []).flatMap(r => [['Source entry', r.id], ['Original record wording', r.name], ['Recorded', r.date], ['Clinical status', r.clinical], ['Verification status', r.verification], ['Onset from source', r.onset]].concat(r.stage ? [['Stage from source',r.stage]] : []).concat(r.notes ? [['Source notes',r.notes]] : []))),
        goLabel: 'Show on timeline', go: () => revealCondition(c.key) }; } }
    if (SD && SD.kind === 'story') { const c = ALL.find((x) => x.key === SD.id); if (c) { const so = storyOf(c);
      if(P)sd={title:c.name,lines:[],patientStory:{
        condition:c,intro:so.intro,from:fromDay,to:toDay,active:activeSpan,custom:!!st.customRange,
        period:st.customRange?ptRange:ML(rFrom)+' – '+ML(rTo),ML,buttons:spanBtns,setEndpoint,
        meds:Object.values(MEDS),parts:medicineParts,synthetic:PT.syntheticDemo,visits:ACUTE,labs:LABS,labTitle,
        open:id=>this.setState({picked:id,hover:null,rTab:'details',selectedGrouping:null})
      }};
      else sd = { title: c.name, color: 'var(--text)', tag: '✦ Story', tagStyle: 'background:var(--page-bg);color:var(--text);border:1px solid var(--border)', lines: [], story: so, goLabel: '', go: null }; } }
    if (SD && SD.kind === 'uadd') { const u = UADD.find((x) => x.id === SD.id); if (u) { const cfg = ADDCFG[u.topic];
      sd = { visit:u.topic === 'visits', title: u.topic==='visits'?visits.visitTitle(u.vals, ': '):u.vals.name, color: 'var(--text)', tag: uTag(u), tagStyle: uTagStyle(u), lines: cfg.fields.filter((f0) => f0.k !== 'name' && (u.topic !== 'visits' || u.vals[f0.k])).map((f0) => [f0.label.replace(/ \(optional\)$/, ''), f0.type === 'date' ? (fullD(u.vals[f0.k]) || 'Not given') : ((f0.k==='value'?resultText(u.vals[f0.k]):u.vals[f0.k]) || 'Not given')]).concat(u.topic === 'visits' ? [
        ['Nights',u.vals.nights],['Health condition',u.vals.condition],['Symptoms',[u.vals.symptoms,u.vals.other].filter(Boolean).join(', ')],
        ['Diagnosis',u.vals.dxUnknown==='yes'?'No diagnosis given':''],['Source','Added by you · Not from your records'],['Linked visit',u.vals.link&&clinicVisits.filter(r=>r.id===u.vals.link).map(visits.describe).join('')]
      ].filter(pair=>pair[1]) : [[T('Entered by', 'Added by'), u.by], [T('Date entered', 'Date added'), u.when], ['Source', T('Entered in this app, not from the record', 'Added in this app, not from your records')]]), goLabel: '', go: null }; } }
    if (SD && SD.kind === 'allergy') { const a = ALG.find((x) => x.id === SD.id); if (a) sd = { title: a.name, color: 'var(--text-2)', tag: a.kind || 'Allergy', tagStyle: 'background:var(--med-stopped);color:var(--text-2);border:1px solid var(--med-stopped-border)', lines: [['Type', a.kind || 'Type not recorded'], ['Clinical status',a.status || 'Not recorded'], ['Verification',allergySource(a) || 'Not recorded'], [T('Reaction', 'Reaction'), a.reaction || 'Not recorded'], [T('Entered by', 'Added by'), a.by], [T('Date entered', 'Date added'), a.when], [T('Source', 'Source'), a.src === 'fhir' ? 'FHIR AllergyIntolerance' : a.src === 'pt' ? 'Patient reported' : 'Clinician entered']], goLabel: '', go: null }; }
    if (SD?.kind==='rangeLab') {
      const lab=LABS.find(l=>l.key===SD.id);
      if(lab) sd={title:lab.name,color:'var(--records)',tag:ptRange,
        lines:lab.vals.filter(x=>x[4]?recent(x[4]):inR(MI(x[0],x[1]))).reverse()
          .map(x=>[resultDay(x),[resultText(x[2]),lab.unit,x[5] && x[5]!=='final'?x[5]:''].filter(s=>s!==''&&s!=null).join(' ')])
          .concat(lab.comparisonNote?[['Comparison',lab.comparisonNote]]:[])};
    }
    const series=SD?.kind==='series'?sideSeries.get(SD.id):null;
    if(series)series.sort(latestFirst);

    // Keep calendar selection separate from the underlying records and detail IDs.
    const period=P&&st.period;
    const showPeriod=value=>this.setState({period:value,picked:null,hover:null,sDet:null,
      mTab:'timeline',rTab:'meds',revOpen:false,confPop:null,medReviewGuide:false});
    const clearPeriod=()=>{
      const origin=this.calendarOrigin;
      this.calendarOrigin=null;
      showPeriod(null);
      if(origin?.isConnected)origin.focus();
    };
    const selectMonth=(month,card)=>{
      if(!inR(month))return;
      const active=document.activeElement;
      if(active?.matches?.('[data-month]'))this.calendarOrigin=active;
      showPeriod({month,card});
    };
    const fullMonth=m=>new Date(Date.UTC(Math.floor(m/12),m%12,1)).toLocaleDateString('en-US',{month:'long',timeZone:'UTC'});
    const dates=v=>patientDate(v.date,v.end);
    const stay=P&&selEv?.type==='hosp'&&inR(selEv.m)&&clinicVisits.find(v=>v.id===selEv.id);
    const month=period?.month;
    const ticks=Array.from({length:SPAN},(_,i)=>({m:rFrom+i,label:ML(rFrom+i)}));
    let selection;
    if(stay){
      const day=(date,extra)=>{const [y,m,d]=date.split('-').map(Number);
        return MI(y,m)+((d||1)-1+extra)/new Date(Date.UTC(y,m,0)).getUTCDate()};
      const start=day(stay.date,0),end=day(stay.end||stay.date,1);
      selection={stay:true,label:'Hospital stay · '+dates(stay),left:pos(start),width:Math.max(0,pos(end)-pos(start))};
    }else if(month!=null&&inR(month))selection={label:ML(month),left:pos(month),width:100/SPAN};
    const now=new Date();
    const current=MI(now.getFullYear(),now.getMonth()+1);
    const today=inR(current)&&todayISO>=fromDay&&todayISO<=toDay?{label:patientDate(toStr(current)+'-'+String(now.getDate()).padStart(2,'0')),
      left:(current-rFrom+(now.getDate()-1)/new Date(now.getFullYear(),now.getMonth()+1,0).getDate())*100/SPAN}:null;
    const calendar={selection,ticks,today,allTime:spanBtns[3].pick,selectMonth,clearPeriod,period,showPeriod,
      resize:width=>{if(width&&this.state.trackWidth!==width)this.setState({trackWidth:width})}};
    if(period&&!period.detail){
      const title=period.title||fullMonth(month)+' '+Math.floor(month/12);
      const panel=calendar.panel={title,close:clearPeriod,group:period.group,visits:[],conditions:[],meds:[],results:[]};
      const openItem=action=>event=>{
        action(event);
        this.setState({period:{...period,detail:true},mTab:'timeline',hover:null});
      };
      const visitList=period.group?period.group.map(id=>periodVisits.get(id)).filter(Boolean):[...periodVisits.values()]
        .filter(d=>Math.floor(d.month)===month).sort((a,b)=>a.month-b.month);
      panel.visits=visitList.map(d=>({kind:d.visitKind,name:dates(d.visit),text:visitReason(d.visit.name||d.visit.diagnosis||d.visit.kind)+(d.addedVisit?' · Added by you':''),open:openItem(d.pick)}));
      if(!period.group){
        for(const step of [-1,1])if(inR(month+step))panel[step]={name:fullMonth(month+step),go:()=>selectMonth(month+step,period.card)};
        const rows=timelineRows.get(period.card)||[];
        const names=new Set();
        for(const row of rows){
          if(row.medSourceName)names.add(row.medSourceName);
          for(const name of row.medMembers||[])names.add(name);
          for(const seg of row.segs||[])if(seg.sourceName)names.add(seg.sourceName);
          for(const dot of row.dots||[]){
            if(dot.month!==month)continue;
            const open=openItem(dot.pick);
            if(row.isDiagnosisRow)panel.conditions.push({name:dot.notesOnly?'Follow-up notes':dot.conditionName,
              text:[dot.milestoneName||dot.tip.split('\n')[0],dot.explanation].filter(Boolean).join(' · '),open});
            if(row.isLab)panel.results.push({name:row.label,text:dot.resultValue+' · '+dot.resultDate+
              ({high:' · above normal',low:' · below normal',normal:' · normal'}[dot.labFlag]||''),open});
            if(row.isStudy)panel.results.push({name:row.label,text:'',open});
          }
        }
        const dateMonth=date=>{const parts=parseM(date?.slice(0,7));return parts&&MI(...parts)};
        for(const name of names){
          const med=MEDS[name],product=medicineParts(name);
          const orders=(med?.segs||[]).filter(s=>s[5]?.sourceType==='MedicationRequest');
          for(const [id,start,end,sig,kind,info] of med?.segs||[]){
            if(!start||kind==='gap'||!det[id])continue;
            const order=info?.sourceType==='MedicationRequest';
            if(!order&&orders.length)continue;
            const add=text=>panel.meds.push({name:product.name,text,open:openItem(pick(id))});
            if(MI(...start)===month){
              const dose=[timelineDose(product,sig),plainFrequency(sig)].filter(Boolean).join(' ');
              const restart=/^(restarted|resumed)\b/i.test(info?.orderNote||'');
              const action=restart?(dose?'restarted at':'restarted'):info?.directionsChange?(dose?'changed to':'directions changed'):order?'prescribed':kind==='dispense'?'filled':'started';
              add([action,dose].filter(Boolean).join(' '));
            }
            // Never use the prescription date or a supply end as a stop date.
            const source=med.sourceOrders?.find(o=>o.resource.id===info?.sourceOrderId)?.resource;
            if(order&&source?.status==='stopped'&&[...source.note||[],source.statusReason].some(n=>
              dateMonth(n?.time||n?.text)===month&&/^(?:\d{4}-\d\d-\d\d: )?(?:stopped|discontinued)\b/i.test(n?.text)))add('stopped');
            if(!recordSource&&end&&MI(...end)===month&&!med.segs.some(s=>MI(...s[1])===month))add('stopped');
          }
        }
      }
    }

    const listLab=series?.[0].lab || P && SD?.kind==='lab' && st.rTab!=='details' && LABS.find(l=>l.key===SD.id);
    if(listLab)sd={title:listLab.name,lines:[]};
    else if (SD && SD.kind === 'lab') { const L = LABS.find((x) => x.key === SD.id); if (L) { const v = lastVal(L);
      sd = { title: L.name + (L.unit?' ('+L.unit+')':''), color: 'var(--records)', tag: labFlag(L,v), tagStyle: labStatusStyle(labFlag(L,v)), lines: [[T('Latest', 'Latest'), resultText(v[2]) + ' ' + L.unit + ' · ' + resultDay(v)], ['Result details',labContext(L,v)],...(L.comparisonNote?[['Comparison',L.comparisonNote]]:[])].concat(L.sourceName && L.sourceName!==L.name ? [['Original test name',L.sourceName],['Test code',L.code || 'Not supplied']] : []).concat(L.vals.slice().reverse().slice(0, 12).map((x) => [resultDay(x), resultText(x[2]) + ' ' + L.unit + (labFlag(L, x) ? ' · ' + labFlag(L, x) : '')])),
        goLabel: '', go: null }; } }
    if (SD && SD.kind === 'img') { const I = IMGS[SD.id]; if (I) sd = { title: I.name, color: 'var(--text-2)', tag: '', tagStyle: '', lines: [['Date', ML(I.m)], [T('Result', 'What it showed'), (P && I.plain ? I.plain : I.res) || '—'], [T('Linked condition', 'Listed under'), condName(I.cond)]], goLabel: '', go: null }; }
    const inDet = st.rTab === 'details', inSD = !inDet && !!sd, inRev = !inDet && !inSD && !!st.revOpen, inList = !inDet && !inSD && !inRev;
    const study=P && (inDet?d.study:sd?.study);
    const office=P&&inSD&&SD?.kind==='fhir'&&PT.otherVisits?.find(e=>e.id===SD.id);
    const personal=P&&inSD&&SD.kind==='uadd'&&personalVisits.find(u=>u.id===SD.id);
    const patientVisitDetails=v=>{
      const type=visits.key(v.kind),linked=clinicVisits.find(r=>r.id===v.link);
      return {type,office:type==='doctor',added:true,dates:patientDate(v.date,v.end)||'Not listed in this record',
        nights:type==='hosp'&&v.nights!==''&&v.nights!=null?Number(v.nights):null,
        place:v.place,doctors:[],reasons:[v.condition].filter(Boolean),note:v.note,
        linked:linked&&[linked.kind,patientDate(linked.date,linked.end)].filter(Boolean).join(' · '),
        symptoms:[v.symptoms,v.other].filter(Boolean).map(sentence=>({sentence})),
        diagnoses:v.dxUnknown==='yes'?[{name:'No diagnosis given'}]:v.name?[{name:v.name}]:[],instructions:[]};
    };
    const visit=personal?patientVisitDetails(personal.vals):office?officeDetails(office):P&&inDet&&d.visit?d.visit():null;
    const milestone=visit?{
      visit:{...visit,title:visit.office?'Doctor visit':ENC[visit.type][0]},
      color:visit.office?'var(--records)':ENC[visit.type][1],
      backLabel:SD?.kind==='story'?'← Back to your story':'← Back to hospitalizations and visits',
      back:()=>{
        if(SD?.kind==='story'){
          this.setState({picked:null,hover:null,rTab:'meds',sTopic:'story',revOpen:false});
          return;
        }
        if(inSD)this.returnToEntry=this.sidebarOrigin;
        this.sidebarOrigin=null;
        this.setState({sDet:null,sTopic:'visits',picked:null,hover:null,rTab:'meds',mTab:'meds',revOpen:false});
      },
      open:id=>this.setState({picked:id,hover:id,rTab:'details',sDet:null},()=>{
        const panel=document.querySelector('.acute-panel');
        panel?.closest('.sidescroll')?.scrollTo?.(0,0);
        panel?.parentElement.querySelector('.sidebar-back button')?.focus();
      })
    }:study ? {
      lab:studyHistory(study),key:study.id,backLabel:'← Back to tests and procedures',
      back:()=>{
        if(!inDet)this.returnToEntry=this.sidebarOrigin;
        this.sidebarOrigin=null;
        this.setState({sDet:null,picked:null,hover:null,rTab:'meds',revOpen:false});
      }
    }:listLab ? {
      lab:series?seriesHistory(series):labHistory(listLab,listLab.vals[SD.index]||lastVal(listLab)),key:SD.id+':'+SD.index,
      backLabel:'← Back to labs and vitals',
      back:()=>{
        this.returnToEntry=this.sidebarOrigin;
        this.sidebarOrigin=null;
        this.setState({sDet:null});
      }
    }:P && inDet && (d.milestones||d.lab) ? {
      backLabel:'← Back to '+topicLabel0.toLowerCase(),
      back:()=>this.setState({rTab:'meds',picked:null,hover:null,sDet:SD?.kind==='story'?SD:null,revOpen:false}),
      ...(d.lab?{lab:d.lab(),key:st.picked}:{name:d.t,items:d.milestones()})
    }:null;
    if(P&&!calendar.panel){
      if(milestone?.lab&&!milestone.lab.study){
        const lab=milestone.lab;
        calendar.header={tone:'records',label:'Lab result',title:lab.title,subtitle:lab.plain!==lab.title&&lab.plain};
      }else if(inDet&&dRef.startsWith('lab:')){
        const lab=LABS.find(l=>l.key===dRef.slice(4));
        const title=lab?labTitle(lab):d.t;
        calendar.header={tone:'records',label:'Lab result',title,subtitle:title!==d.t&&d.t};
      }else if(inDet&&dRef.startsWith('med:')){
        const name=dRef.slice(4),product=medicationHeading(name);
        const sig=d.l.find(([key])=>key==='Directions')?.[1];
        calendar.header={tone:'medicines',label:'Medication',title:product.displayName,
          subtitle:[product.productText,plainFrequency(sig||'')].filter(Boolean).join(' · ')};
        if(MEDS[name])calendar.review={cpop:confPopFor(name,'detail'),epop:editPopFor(name,'detail')};
      }
    }
    let sideFacts;
    if(P&&inSD&&SD?.kind==='cond'){
      const c=ALL.find(x=>x.key===SD.id),records=c.sourceRecords||[];
      const orders=MEDORDER.filter(n=>MEDS[n].links.some(l=>l.key===c.key));
      const status=records.slice().sort(latestFirst).find(r=>r.clinical&&r.clinical!=='Not supplied')?.clinical;
      sideFacts={title:c.name,pill:confirmed(c),facts:[
        ['First mentioned in your records',mentioned(c)],['Status',status?.replace(/^./,x=>x.toUpperCase())],
        ['From',recordSource?.sourceName],...records.filter(r=>r.name&&r.name!==c.name).map(r=>['Original record wording',r.name])],
        explanation:storyOf(c).intro,active:orders.filter(isCurrent).map(patientProduct),past:orders.filter(n=>!isCurrent(n)).map(patientProduct),
        story:()=>this.setState({sTopic:'story',sDet:{kind:'story',id:c.key}})};
    }
    if(P&&inSD&&SD?.kind==='allergy'){
      const a=ALG.find(x=>x.id===SD.id);
      sideFacts={title:a.name,sub:a.kind,facts:[['Reaction',a.reaction],
        ['Status',[a.status,a.certainty==='Confirmed in record'?'Confirmed in your records':a.certainty].filter(Boolean).join(' · ')],
        ['In your records since',visitDay(a.when)],['From',a.src==='fhir'?recordSource?.sourceName:allergySource(a)]]};
    }
    if(P&&inSD&&SD?.kind==='fhir'&&SD.id.startsWith('Observation/')){
      const selected=PT.dated.tests.find(e=>e.id===SD.id);
      const rows=PT.dated.tests.filter(e=>studyKey(e)===studyKey(selected)).sort(latestFirst);
      sideFacts={title:sd.title,facts:rows.map(e=>[visitDay(e.date)||'Date not listed',e.result])};
    }else if(P&&inSD&&!personal&&(SD?.kind==='uadd'||(SD?.kind==='fhir'&&!study&&!office))){
      sideFacts={title:sd.title,sub:sd.tag,facts:sd.lines.filter(([label])=>label!=='Source')};
    }
    const backTo = P && inDet ? topicLabel0.toLowerCase() : (inDet || inSD) && st.revOpen ? T('Reviews', 'Review') : topic === 'story' ? 'all stories' : topic === 'visits' ? 'hospitalizations and visits' : topicLabel0;
    // Sharing uses confirmed diagnoses, independently of timeline display preferences.
    const shareDiagnoses = CHRONIC_CONDS.filter(c => recordSource ? c.shareDiagnosis === true : !c.custom && c.status.v === 'confirmed');
    const fromRecord=row=>()=>[recordSource?.shareSource?.origin(row)].filter(Boolean);
    const SHARE_CATS = [['meds', 'Medications', shareItems.filter(r=>!r.patientEntered)],
      ['conds', 'Health conditions', shareDiagnoses.map(c => ({sources:()=>(c.sourceRecords||[]).map(x=>({resource:x.resource})),name:c.name,sub:(c.sourceRecords || []).length && c.sourceRecords.every(r=>['resolved','inactive','remission'].includes(r.clinical)) ? 'Past diagnosis' : '',right:'Confirmed in record',color:'var(--text-2)'}))], ['allergies', 'Allergies', shareableAllergies.filter(a=>a.src!=='pt').map(a => ({ sources:fromRecord(a),name:a.name,review:allergyReviews[a.id],added:a.src==='pt',recorded:a.when,reaction:a.reaction,sub:allergyDescription(a), right:reviewForSharing(a), color:'var(--text-2)' }))],
      ['tests', 'Lab results', uOf('tests').filter(a=>a.src!=='pt').map((u) => ({ name: u.vals.name, ipsLab:{date:u.vals.date,value:u.vals.value,unit:u.vals.unit}, sub: [[resultText(u.vals.value), u.vals.unit].filter(Boolean).join(' '), fullD(u.vals.date)].filter(Boolean).join(' · '), right: uTag(u), color: 'var(--link)' })).concat(LABS.flatMap(L=>(L.noTrend?L.vals.slice().reverse():[lastVal(L)]).map(v=>({
        sources:fromRecord(v),name:L.name, sub:[resultText(v[2]),L.unit,'·',resultDay(v)].filter(x=>x!==''&&x!=null).join(' '), reviewReason:L.comparisonNote,
        ipsLab:{date:v[4],value:v[2],unit:L.unit,flag:v[3],low:L.lo,high:L.hi},
        extra:labContext(L,v),right:labFlag(L,v),color:labStatusInk(labFlag(L,v))
      }))))],
      ['procs', 'Procedures and devices', uOf('procs').filter(a=>a.src!=='pt').map((u) => ({ date:u.vals.date,added:true,name: u.vals.name, sub: [fullD(u.vals.date), u.vals.detail].filter(Boolean).join(' · '), right: uTag(u), color: 'var(--link)' }))], ['vax', 'Vaccinations', uOf('vax').filter(a=>a.src!=='pt').map((u) => ({ date:u.vals.date,dose:u.vals.dose,added:true,name: u.vals.name, sub: [fullD(u.vals.date), u.vals.dose].filter(Boolean).join(' · '), right: uTag(u), color: 'var(--link)' }))],
      ['visits', 'Hospital stays and visits', uOf('visits').filter(u=>u.src!=='pt').map((u) => ({ date:u.vals.date,added:true,name: visits.visitTitle(u.vals, ': '), sub: fullD(u.vals.date), right: uTag(u), color: 'var(--link)' })).concat(ACUTE.slice().sort((a, b) => b.m - a.m).map((e) => ({ sources:fromRecord(PT.acute.find(row=>row.id===e.id)),name: e.name, sub: ENC[e.type][0] + ' · ' + ML(e.m), right: '', color: 'var(--text-2)' })))]];
    if(useReports.length||useUnavailable)SHARE_CATS.push(['medUse','Reported medication use',useReports.map(r=>({name:r.name,sub:r.sub,extra:r.extra,fromPatient:r.fromPatient,codes:r.codes,sources:fromRecord(r)}))]);
    // Imported non-numeric results and documented events have their own
    // selection rows. A prescription never implicitly selects its fills.
    for(const [kind,,rows] of SHARE_CATS){
      const dated=kind==='visits' ? PT.otherVisits : PT.dated?.[kind];
      for(const item of dated||[]) rows.push({name:item.name,
        ...(kind==='tests'?{ipsLab:{date:item.date,value:item.result||item.report}}:{}),
        sub:[item.date,item.result,item.report].filter(Boolean).join(' · '),sources:fromRecord(item)});
    }
    const doseDate=r=>r.effectiveDateTime||r.effectivePeriod?.start;
    const events=MEDORDER.slice().sort(alphabeticMedicines).flatMap(name=>{
      const doses=MEDS[name].administrationEvents;
      if(!doses?.length)return [];
      const ordered=doses.slice().sort((a,b)=>Date.parse(doseDate(b.r))-Date.parse(doseDate(a.r)));
      const {r,sig}=ordered[0];
      const lastDose=fullD(doseDate(r).slice(0,10));
      const firstDose=fullD(doseDate(ordered[ordered.length-1].r).slice(0,10));
      const doseGiven=r.dosage?.text?.trim()||sig;
      return [{name,lastDose,firstDose,doseGiven,hasEarlier:ordered.length>1,
        sub:'Last dose given '+lastDose+' · '+doseGiven+' · First dose given '+firstDose,
        sources:()=>ordered.map(({r})=>({resource:r}))}];
    });
    if(events.length) SHARE_CATS.push(['medEvents','Infusions and injections given',events]);
    const sharingOrder=['meds','medUse','medEvents',...TOPIC_INFO.slice(1)];
    SHARE_CATS.sort((a,b)=>sharingOrder.indexOf(a[0])-sharingOrder.indexOf(b[0]));
    // Keep query failures, empty searches and filtered results distinct. Do not turn
    // a missing resource into a clinical assertion or an item in visit preparation.
    const sources = {
      meds:['MedicationRequest','MedicationDispense','MedicationAdministration'],
      allergies:['AllergyIntolerance'], conds:['Condition'], tests:['Observation','DiagnosticReport'],
      procs:['Procedure'], vax:['Immunization'], visits:['Encounter']
    };
    const panelSources=P?{...sources,tests:['Observation'],procs:['Procedure','DiagnosticReport']}:sources;
    const sourceNames = {Procedure:'procedures',MedicationRequest:'prescription orders',MedicationDispense:'pharmacy fills',
      MedicationAdministration:'administered doses',Observation:'observations',DiagnosticReport:'test reports'};
    const description = {meds:'medication',allergies:'allergy',conds:'condition',tests:'test',procs:'procedure',vax:'vaccination',visits:'visit'};
    const statusFor = (key,shown,sharing) => {
      if(key==='medUse'&&useUnavailable)return {title:'Reports unavailable',detail:'We couldn’t load reports of medication use. We don’t know whether any were recorded.',tone:'warning'};
      const record=recordSource, types=(sharing?sources:panelSources)[key];
      if(!types || !record) return null;
      const missing=types.filter(t=>record.unavailable?.includes(t));
      const found=types.some(t=>record.counts?.[t]>0);
      const note=(title,detail,tone='neutral')=>({title,detail,tone});
      if(missing.length){
        const part=missing.length<types.length;
        const why=part ? 'Could not load '+missing.map(t=>sourceNames[t]).join(' or ')+'.' :
          'The '+description[key]+' records could not be loaded.';
        return note(part?'Some records unavailable':'Records unavailable',why+(shown?' Only available entries are shown.':''),'warning');
      }
      if(key==='allergies' && negativeAllergies.length){
        const statements=[...new Set(negativeAllergies.map(a=>a.negative))];
        const details=negativeAllergies.map(a=>a.negative+' · '+a.status+' · '+a.certainty).join('. ')+'.';
        if(sharing?shown:shareableAllergies.length) return note('Check allergy records',
          details+' Review this information alongside the listed entries.','warning');
        const confirmed=negativeAllergies.every(a=>a.certainty==='Confirmed in record' && a.status==='Active');
        if(!confirmed)return note('Allergy statement needs review',details,'warning');
        return note(statements.join(' · '),'Explicitly documented in the medical record.','recorded');
      }
      if(shown) {
        if(!found)return note('No source records returned','The entries shown were added in the app.');
        return null;
      }
      if(key==='allergies' && ALG.some(a=>a.past))return note('History only','Only past allergies or intolerances are listed. History is excluded from sharing.');
      if(key==='meds' && pastNames.length && !curNames.length)return note('History only','No current orders are shown.');
      if(found)return note(sharing?'No matching entries to share':'No matching entries','Records were returned, but none match this section.');
      if(key==='meds'&&useReports.length)return note('No medication orders returned','Reported use is listed separately.');
      return note('No records returned',key==='allergies'?'The search returned no allergy entries. Allergy status is unknown.':
        'The search returned no '+description[key]+' entries. This does not rule out a history.');
    };
    const visibleCount = topic==='meds'?curNames.length:topic==='allergies'?shareableAllergies.length:DATED?dGroups.length:tItems.length;
    const listView=P&&inList&&['tests','procs','vax','allergies','conds','story','visits'].includes(topic)?sideList():null;
    const panelNote = inList ? statusFor(topic,listView&&DATED?listView.cards.length:visibleCount,false) : null;
    const sharing = SHARE_CATS.map(([k,label,rows])=>{
      const note=statusFor(k,rows.length,true);
      const selection=rows.length?k:'status-'+k;
      return {k,label,rows,note,selection,enabled:!!(rows.length||note)};
    });
    const isPersonal=k=>k==='patientVisits'||k.startsWith('personal-');
    const personalLabels={meds:'Medications',conds:'Health conditions',allergies:'Allergies',tests:'Lab results',vax:'Vaccinations',procs:'Tests and procedures'};
    for(const [topic,label] of Object.entries(personalLabels)){
      const items=localEntries(topic);
      if(!items.length)continue;
      const k=additions.key(topic);
      sharing.push({k,selection:k,label:label+' you added',enabled:true,rows:items.map(a=>{
        const edit=topic==='meds'&&!noteOnly(a)&&st.pedit[pid]?.[a.name];
        const value=edit?{...a,listStatus:edit.status,dose:edit.dose||a.dose,start:edit.start||a.start,stop:edit.stop}:a;
        const sub='Reported by the patient. Not from a clinic record.';
        const row={name:additions.describe(value),sub};
        if(topic==='meds'){
          row.medicationName=value.name;
          row.answer={status:value.listStatus||'unknown',start:value.start,stop:value.stop,approx:value.approx,
            medicationCoding:value.medicationCoding,prn:value.prn,dose:value.dose,note:[sub,value.note].filter(Boolean).join(' ')};
        }
        return row;
      })});
    }
    if(personalVisits.length)sharing.push({
      k:'patientVisits',selection:'patientVisits',label:'Visits you added',enabled:true,
      rows:personalVisits.map(u=>({name:visits.describe(u.vals),sub:'Reported by the patient. Not from a clinic record.'}))
    });
    const shareExpOpts = [
      ['30 minutes','At the front desk'], ['24 hours','Today’s visit'],
      ['7 days','Upcoming visit'], ['30 days','Ongoing care']
    ].map(([label,hint]) => ({
      label, hint, on:String(st.shareExp===label),
      pick:()=>{if(!this.state.healthLinkBusy)this.setState({shareExp:label});}
    }));
    // Evaluate differences against orders selected from the same source.
    // Keep the comparison function out of the document and the saved choices.
    const reportCategory=sharing.find(c=>c.k==='medUse');
    if(reportCategory)reportCategory.compare=(i,names)=>reportMismatch(useReports[i],names)
      ? 'Active prescription differs from reported medication use.' : '';
    if(sourceOnly)return sharing;
    const secondary=peer ? peer.renderVals(true) : [];
    if(peer)window.HTT_SOURCES.markOverlap([
      {kind:'meds',rows:medItems.filter(r=>r.isMed)},
      {kind:'meds',rows:secondary.find(c=>c.k==='meds').rows.map(r=>({...r}))}
    ]);
    const discussionGroups = [
      ['Saved concerns',Object.values(visitDraft.notes || {})],
      ...SHARE_CATS.filter(([kind])=>!['tests','medEvents'].includes(kind)).map(([kind,label,rows])=>
        [label,kind==='meds'?curNames.map(name=>({name,sub:doseOf(name)})):rows]),
      ['Lab readings',LABS.flatMap(lab=>lab.vals.map(point=>({
        // Draft keys predate the display separators.
        selectionText:[point[2],lab.unit,'·',resultDay(point)].join(' '),
        name:lab.name, sub:[resultText(point[2]),lab.unit,'·',resultDay(point)].join(' '),reviewReason:lab.comparisonNote,extra:labContext(lab,point)
      })))],
      ['Office visits',(PT.otherVisits || []).map(e=>({name:visitReason(e.name),sub:visitDates(e.date,e.visitEnd)}))]
    ];
    const discussed=[];
    const visitRows = [];
    // The visit editor and sharing screen use the same note.
    const questionRow=sub=>({name:'My changes and questions',sub,hasSub:true});
    visitRows.push(...questions.map(questionRow));
    const visitGroups = discussionGroups.filter(([,rows])=>rows.length).map(([label,rows])=>({
      label, items:rows.map(row=>{
        const key=JSON.stringify([label,row.name,row.selectionText ?? row.sub ?? '']);
        const checked=!!visitDraft.selected?.[key];
        if (checked && label!=='Saved concerns') discussed.push(row.name);
        if (checked) visitRows.push({...row,hasSub:!!row.sub});
        return {name:[row.name,row.sub,label==='Lab readings'?row.reviewReason:''].filter(Boolean).join(' · '),checked,
          toggle:e=>editVisit({selected:{...visitDraft.selected,[key]:e.target.checked}})};
      })
    }));
    // Remove patient-created rows only, never the source chart or unrelated review answers.
    const removeAddition=(one=null)=>{
      const matches=row=>!one||row===one;
      const removed=added.filter(a=>matches(a)&&a.by==='Patient'&&!a.link);
      const kept=added.filter(a=>!removed.includes(a));
      const meds=removed.filter(a=>!recordedMedNames.has(a.name)&&!kept.some(k=>k.name===a.name));
      const removedReports=reports.filter(r=>matches(r)&&r.rm===r.id);
      const removedAllergies=allergyEntries.filter(a=>matches(a)&&a.src==='pt');
      const withoutKeys=(group,keys)=>setPid(group,Object.fromEntries(Object.entries(st[group]?.[pid]||{}).filter(([k])=>!keys.includes(k))));
      const ids=new Set([...removed,...removedReports].map(a=>a.id));
      const patch={clearAdded:false,healthLink:'',healthLinkMessage:''};
      if(!one)Object.assign(patch,persistVisit(null),{confirmClearVisit:false});
      if(ids.size){
        patch.added=setPid('added',kept);
        patch.reports=setPid('reports',reports.filter(r=>!removedReports.includes(r)));
        patch.rev=setPid('rev',reviews.filter(r=>!ids.has(r.id.slice(2))&&!meds.some(m=>r.ref==='med:'+m.name)));
        if(ids.has(st.picked))patch.picked=null;
        for(const k of ['conf','pedit'])patch[k]=withoutKeys(k,meds.map(a=>a.name));
      }
      if(removedAllergies.length){
        patch.allergies=setPid('allergies',allergyEntries.filter(a=>!removedAllergies.includes(a)));
        patch.allergyReviews=withoutKeys('allergyReviews',removedAllergies.map(a=>a.id));
      }
      patch.uAdds=setPid('uAdds',UADD.filter(u=>u.src!=='pt'||!matches(u)));
      this.setState(patch);
    };
    const additionGroups=[];
    if(P && topic==='patientNotes'){
      const join=(...parts)=>parts.filter(Boolean).join(' · ');
      const dateText=iso=>iso?'Added '+new Date(iso).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'';
      const group=(label,icon,entries)=>{
        if(entries.length)additionGroups.push({label,icon:'./assets/icons/'+icon+'_3d.png',
          entries:entries.reverse().sort((a,b)=>b.time-a.time)});
      };
      const detail=(sTopic,sDet)=>()=>this.setState({sTopic,sDet,rTab:'meds',revOpen:false,addForm:{open:false,vals:{},kind:''}});
      const row=(item,name,extra,description,meta,open)=>({name,extra,detail:description,meta,open,
        label:name||extra,time:Number(item.id.slice(2))||0,remove:()=>item.topic==='visits'?visits.remove(()=>removeAddition(item)):additions.remove(()=>removeAddition(item))});
      const notes=questions.map((q,i)=>({
        extra:q,label:q,time:Date.parse(visitDraft.dates?.[i])||0,
        meta:join(dateText(visitDraft.dates?.[i]),discussed.length?'About: '+discussed.join(', '):''),
        open:()=>showVisitDraft(true,i),
        remove:()=>{
          const dates=[...(visitDraft.dates||[])];
          dates.splice(i,1);
          editVisit({question:questions.filter((_,j)=>i!==j).join('\n'),dates});
        }
      }));
      for(const [key,n] of Object.entries(visitDraft.notes||{})){
        notes.push({extra:n.sub,label:n.sub,time:Date.parse(n.when)||0,meta:join(dateText(n.when),'About: '+n.name),
          open:()=>showVisitDraft(true),remove:()=>{
            const remaining={...visitDraft.notes},selected={...visitDraft.selected};
            delete remaining[key];
            delete selected[JSON.stringify(['Saved concerns',n.name,n.sub||''])];
            editVisit({notes:remaining,selected});
          }});
      }
      const contributions=reports.filter(r=>r.rm&&r.rm===r.id).map(r=>({
        ...row(r,r.kind,'',r.text,noteDate(r.at,r.approx),()=>this.setState({picked:r.id,rTab:'details',sDet:null})),kind:r.kind
      }));
      group('Questions for my next visit','memo',[...notes,...contributions.filter(r=>!['Missing condition','Why I stopped','Outside care'].includes(r.kind))]);
      const medicines=added.filter(a=>a.by==='Patient'&&!a.link).map(a=>{
        const edit=st.pedit[pid]?.[a.name];
        const status=edit?.status||a.listStatus;
        const start=noteDate(edit?.start||a.start,a.approx);
        const stop=noteDate(edit?.stop||a.stop,a.approx);
        return row(a,a.name,a.strength?' '+a.strength:'',join(edit?.dose||a.dose,a.note),
          join(({active:'Taking',stopped:'Stopped',unknown:'Not sure'})[status],start&&'Started '+start.replace(/^About /,'about '),stop&&'Stopped '+stop),
          ()=>this.setState({sTopic:'meds',sDet:null,rTab:'meds',medQ:'',medAll:true,showPast:true,
            confPop:null,editPop:'list|'+a.name,pe:peInit(a.name),peErr:'',formFor:null,medReviewGuide:false}));
      });
      group('Medications you added','pill',[...medicines,...contributions.filter(r=>r.kind==='Why I stopped')]);
      group('Allergies you added','sneezing_face',ALG.filter(a=>a.src==='pt').map(a=>
        row(a,a.name,' · '+a.kind,a.reaction?'Reaction: '+a.reaction:'',a.when&&'Added '+a.when.split(' · ')[0],detail('allergies',{kind:'allergy',id:a.id}))));
      const entries=topics=>UADD.filter(u=>u.src==='pt'&&topics.includes(u.topic)).map(u=>{
        const v=u.vals,visit=u.topic==='visits';
        return row(u,visit?v.kind:v.name,visit&&v.date?' · '+fullD(v.date):'',
          join(visit&&v.name,[resultText(v.value),v.unit].filter(Boolean).join(' '),v.dose,v.detail,v.note),
          join(!visit&&fullD(v.date),v.place&&'Where: '+v.place),detail(u.topic,{kind:'uadd',id:u.id}));
      });
      group('Health conditions you added','anatomical_heart',[...entries(['conds']),...contributions.filter(r=>r.kind==='Missing condition')]);
      group('Visits you added','stethoscope',[...entries(['visits']),...contributions.filter(r=>r.kind==='Outside care')]);
      group('Labs and tests you added','test_tube',entries(['tests','procs','vax']));
    }
    // A visit draft is private until selected. A chart row in the draft must
    // never provide a second path around the corresponding chart checkbox.
    const rowPair=r=>JSON.stringify([r.name,r.sub||'']);
    const chartPairs=new Set(sharing.flatMap(c=>c.rows.map(rowPair)));
    for(const name of curNames)chartPairs.add(rowPair({name,sub:doseOf(name)}));
    const draftOnly=visitRows.filter((r,i)=>i<questions.length||!chartPairs.has(rowPair(r)));
    const allCategories=[{k:'visitPrep',label:'Questions for my next visit',rows:draftOnly,
      selection:'visitPrep',enabled:!!draftOnly.length},...sharing];
    const missingTypes=(source,key)=>sources[key].filter(type=>source?.unavailable?.includes(type))
      .map(type=>({type,notShared:source.notShared?.includes(type) || false}));
    const shareKeys=rows=>{
      // Explicit item choices use a snapshot allowlist. Reordering cannot
      // expose a different row, and changed rows require a new selection.
      const seen=new Map();
      return rows.map(r=>{
        const key=JSON.stringify([r.name,r.sub,r.extra,r.right,r.reviewReason,r.sources?.().map(x=>x.resource.id)]);
        const occurrence=seen.get(key)||0;
        seen.set(key,occurrence+1);
        return occurrence+'|'+key;
      });
    };
    const shareSecs=[];
    const categoryButtons=(categories,field)=>categories.map(({k,label,rows,note,selection,enabled,compare})=>{
      const choice=st[field]?.[selection];
      const keys=shareKeys(rows);
      const allowed=new Set(choice===true?keys:Array.isArray(choice)?choice:[]);
      const selectedOrders=compare?shareSecs.filter(sec=>sec.kind==='meds' && (field==='otherSel'?!!sec.sourceStamp:!sec.sourceStamp))
        .flatMap(sec=>sec.rows.map(row=>row.name)):[];
      const chosen=rows.flatMap((r,i)=>{
        if(!allowed.has(keys[i]))return [];
        const reason=compare?.(i,selectedOrders);
        return [reason?{...r,reviewReason:reason}:r];
      });
      const selected=enabled && (rows.length?chosen.length>0:choice===true);
      const partial=selected && chosen.length<rows.length;
      const update=value=>{
        if(!enabled||this.state.healthLinkBusy||this.state.refreshing)return;
        this.setState({healthLink:'',healthLinkMessage:'',healthLinkManual:false,
          [field]:{...this.state[field],[selection]:value},
          ...(ipsNotices[ipsKind(k)]?{shareNotices:{...this.state.shareNotices,[ipsKind(k)]:true}}:{})});
      };
      if(selected){
        const source=field==='otherSel'?peer.record:recordSource;
        const section={kind:k,label,note,source:()=>source?.shareSource,isMedication:k==='meds'&&!!chosen.length,
          rows:chosen.map(r=>{
            const product = ['meds','medUse','medEvents'].includes(k) && medicineParts(r.name);
            const heading = product.combination ? product.name : r.name;
            const sub = product.combination ? [r.name,r.sub].filter(Boolean).join('\n') : r.sub;
            return {...r,heading,sub,hasSub:!!sub};
          })};
        if(!isPersonal(k)){
          section.clinic=source?.sourceName;
          section.retrievedAt=source?.retrievedAt;
        }else delete section.source;
        if(k==='medUse' && source?.unavailable?.includes('MedicationStatement') && !chosen.length)section.wholeUnavailable=true;
        if(note && sources[k]){
          section.missing=missingTypes(source,k);
          section.wholeUnavailable=section.missing.length===sources[k].length;
        }
        if(field==='otherSel'&&!isPersonal(k))section.sourceStamp=window.HTT_SOURCES.stamp(peer.record);
        shareSecs.push(section);
      }
      const prep=k==='visitPrep';
      const unavailable=!rows.length&&note?.tone!=='recorded';
      const items=rows.map((r,i)=>({
        name:r.name,detail:[k==='meds'?previewOrder(r.sub):r.sub,r.extra].filter(Boolean).join(' · '),
        checked:allowed.has(keys[i]),toggle:e=>{
          const next=new Set(allowed);
          if(e.target.checked)next.add(keys[i]);else next.delete(keys[i]);
          update(keys.filter(key=>next.has(key)));
        }
      }));
      const reason=note?.title==='No records returned'?'Your clinic sent none':
        ['Records unavailable','Reports unavailable'].includes(note?.title)?'Couldn’t load from this clinic':note?.title;
      const amount=partial?chosen.length+' of '+rows.length+' chosen':rows.length || reason || (prep?'0':'No entries');
      return {
        k,label:prep?'My questions for the visit':label,amount,prep,diagnoses:k==='conds',
        none:!enabled||unavailable||!!st.healthLinkBusy||!!st.refreshing,empty:unavailable&&!prep,
        canSelect:enabled&&!unavailable,recordCount:rows.length||1,chosenCount:chosen.length||Number(selected),
        selectAll:on=>update(on?(rows.length?keys:true):false),
        onStr:partial?'mixed':String(selected),
        mark:partial?'−':selected?'✓':'',toggle:()=>update(selected?false:rows.length?keys:true),
        hasItems:!!rows.length&&!prep,chooseLabel:'Choose individual items in '+label,
        items,notice:unavailable&&!!note,noticeLabel:selected?'Remove notice':'Include notice'
      };
    });
    const [visitChoice,...shareCats]=categoryButtons(allCategories,'shareSel');
    if(shareSecs.length)shareSecs[0].refreshWarning=recordSource?.refreshWarning;
    const firstOther=shareSecs.length;
    const otherCats=categoryButtons(secondary,'otherSel');
    // Group only the picker. The summary still uses the original per-source selections.
    const shareGroups=[];
    const openTopics=st.shareExpanded||{};
    const topicOrder=[
      ['events','Key health events',['visits','patientVisits','conds','personal-conds']],
      ['meds','Medications',['meds','personal-meds','medUse','medEvents']],
      ['records','Health records',['tests','personal-tests','procs','personal-procs','vax','personal-vax','allergies','personal-allergies']]
    ];
    if(st.shareOpen)for(const [theme,title,keys] of topicOrder){
      const topics=[];
      for(const k of keys){
        const clinics=[shareCats,otherCats].flatMap((choices,i)=>{
          const c=choices.find(choice=>choice.k===k);
          if(!c)return [];
          const clinic=(i?peer.record:recordSource)?.sourceName||'My records';
          return [{...c,clinic:isPersonal(k)?'Added by you':clinic,groupLabel:i?'Optional second source':'Choose what to share',
            chooseLabel:isPersonal(k)?c.chooseLabel:c.chooseLabel+' from '+clinic,checkLabel:isPersonal(k)?c.label:c.label+' from '+clinic,
            clinicCount:c.items.length && c.onStr!=='mixed'
              ? c.items.length+(c.items.length===1?' item':' items') : c.amount}];
        });
        if(!clinics.length)continue;
        // Empty-source notices stay independent, even when all records are checked.
        const available=clinics.filter(c=>c.canSelect);
        const total=available.reduce((n,c)=>n+c.recordCount,0);
        const chosen=available.reduce((n,c)=>n+c.chosenCount,0);
        const full=total>0 && total===chosen;
        const expanded=!!openTopics[k];
        topics.push({
          k,clinics,personal:isPersonal(k),label:clinics[0].label,diagnoses:k==='conds',
          count:total?total+(total===1?' item':' items'):'No records',
          checked:full?'true':chosen?'mixed':'false',mark:full?'✓':chosen?'−':'',
          disabled:!total||!!st.healthLinkBusy||!!st.refreshing,
          select:()=>{
            available.forEach(c=>c.selectAll(!full));
            // Clearing the whole medication section also removes reports from
            // that section. Adding prescriptions never opts reports back in.
            if(k==='meds' && full){
              for(const c of [...shareCats,...otherCats])if(c.k==='medUse' && c.chosenCount)c.selectAll(false);
            }
          },
          hidden:!expanded,expanded:String(expanded),panelId:'share-clinics-'+k,
          toggleLabel:k.startsWith('personal-')?(expanded?'Hide entries':'Show entries'):isPersonal(k)?(expanded?'Hide visits':'Show visits'):expanded?'Hide clinics':'Show clinics',
          expand:()=>this.setState({shareExpanded:{...openTopics,[k]:!expanded}})
        });
      }
      if(topics.length)shareGroups.push({theme,title,topics});
    }
    const topicList=shareGroups.flatMap(g=>g.topics);
    // Count the same records as the picker across both clinics. Reported use
    // and prescriptions belong to a single IPS medication section.
    const coverage=new Map();
    for(const topic of topicList){
      const kind=ipsKind(topic.k);
      const counts=coverage.get(kind)||{total:0,chosen:0};
      for(const clinic of topic.clinics)if(clinic.canSelect){
        counts.total+=clinic.recordCount;
        counts.chosen+=clinic.chosenCount;
      }
      coverage.set(kind,counts);
    }
    shareSecs.partialKinds=new Set([...coverage].filter(([,c])=>c.chosen>0 && c.chosen<c.total).map(([kind])=>kind));
    const reviewNotices=[];
    for(const topic of topicList){
      const k=topic.k;
      if(!ipsNotices[k])continue;
      const counts=coverage.get(k);
      if(!counts.total || counts.chosen)continue;
      const focusCheck=()=>document.querySelector('#htt-sharing-dialog [data-topic="'+k+'"] .topic-check')?.focus();
      const restore=focus=>{
        if(this.state.healthLinkBusy||this.state.refreshing)return;
        const target=topic.disabled?topicList.find(t=>t.k==='medUse'):topic;
        target?.select();
        focus();
      };
      topic.notice=st.shareNotices?.[k]?ipsNotices[k]:'';
      topic.restore=()=>restore(focusCheck);
      topic.dismiss=()=>{
        this.setState({shareNotices:{...this.state.shareNotices,[k]:false}},focusCheck);
      };
      reviewNotices.push({message:ipsNotices[k],label:topic.label,
        visible:!st.reviewDismissed?.[k],
        restore:()=>restore(focusReview),
        dismiss:()=>this.setState({reviewDismissed:{...this.state.reviewDismissed,[k]:true}},focusReview)});
    }
    function focusReview(){document.getElementById('share-step-2')?.focus();}
    const allExpanded=topicList.every(t=>!t.hidden);
    const toggleAllTopics=()=>this.setState({shareExpanded:allExpanded?{}:
      Object.fromEntries(topicList.map(t=>[t.k,true]))});
    if(peer){
      for(const section of shareSecs.slice(0,firstOther))if(!isPersonal(section.kind))section.sourceStamp=window.HTT_SOURCES.stamp(recordSource);
      const otherSections=shareSecs.slice(firstOther);
      if(otherSections.length)otherSections[0].refreshWarning=peer.record.refreshWarning;

      for(const sec of shareSecs)sec.sourceClass=sec.sourceStamp===window.HTT_SOURCES.stamp(host.peer.record)?'clinic-source':'original-source';
      window.HTT_SOURCES.markOverlap(shareSecs);
    }
    // Match the exact selected orders, including brand/generic pairs and repeat prescriptions.
    const sharedOrders=new Map();
    const selectedMedicines=new Set(shareSecs.filter(s=>s.kind==='meds').flatMap(s=>s.rows.map(r=>r.name)));
    for(const section of shareSecs)for(const row of section.rows){
      // Keep the warning, but never name a partner the patient left out of the summary.
      if(row.brandPartner&&!selectedMedicines.has(row.brandPartner))delete row.brandPartner;
      if(row.brandWarning)row.reviewReason=[row.brandWarning,row.reviewReason].filter(Boolean).join('\n');
      if(section.kind==='meds'){
        for(const {resource} of row.sources?.()||[])sharedOrders.set(resource,row);
      }
    }
    for(const [active] of conflictPairs){
      const row=sharedOrders.get(active.resource);
      if(!row||row.statusConflict)continue;
      row.statusConflict=true;
      row.reviewReason=['Another record lists a different prescription status for this medicine.',
        'Please confirm what you currently take with your care team.',row.reviewReason].filter(Boolean).join('\n');
    }
    // Label selected discrepancies before adding informational replacement notes.
    for(const section of shareSecs){
      if(!['meds','medUse'].includes(section.kind))continue;
      for(const row of section.rows){
        if(row.right==='Needs review')row.right='Needs review by patient';
        if(row.discrepancy||row.reviewReason){
          row.reviewReason=[row.discrepancy,row.reviewReason].filter(Boolean).join('\n');
          row.clinicianReview=true;
        }
      }
    }
    if(ingredientGroups.length)window.HTT_IngredientReview.addReports(ingredientGroups,shareSecs);
    for(const section of shareSecs)for(const row of section.rows){
      if(row.clinicianReview)row.reviewReason='Needs review by clinician\n'+row.reviewReason;
    }
    const emptyReasons={};
    for(const kind of Object.keys(ipsNotices)){
      const selected=shareSecs.filter(sec=>ipsKind(sec.kind)===kind);
      const knownNone=kind==='allergies' && selected.length && selected.every(sec=>sec.note?.tone==='recorded' && sec.note.title==='No known allergies');
      const counts=coverage.get(kind);
      emptyReasons[kind]=counts?.total && !counts.chosen?'withheld':knownNone?'nilknown':'unavailable';
    }
    shareSecs.emptyReasons=emptyReasons;
    const sharingBoth=!!peer && firstOther>0 && shareSecs.length>firstOther;
    const usesSample=!!peer && (this.owner?firstOther>0:shareSecs.length>firstOther);
    if(sharingBoth){
      shareSecs[0].matchedSources=true;
      // Empty categories have their own checkboxes. Carry just the availability
      // notice when the other clinic contributes records in a different section.
      for(const kind of ['allergies','conds','procs','visits']){
        const selected=shareSecs.filter(s=>s.kind===kind);
        if(selected.length!==1)continue;
        const section=selected[0];
        const other=section.source()===recordSource.shareSource?peer.record:recordSource;
        const missing=missingTypes(other,kind);
        if(missing.length)section.otherMissing={clinic:other.sourceName,missing};
      }
    }
    const sharedDate=peer && shareSecs.some(sec=>sec.sourceStamp===window.HTT_SOURCES.stamp(peer.record))
      ? (shareSecs.some(sec=>sec.sourceStamp===window.HTT_SOURCES.stamp(recordSource)) ? 'by-source' : peer.record.retrievedAt)
      : recordSource?.retrievedAt;
    const sheetName=recordSource?.shareIdentity?.name||'';
    const birthDate=recordSource?.shareIdentity?.birthDate?.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$2/$3/$1');
    const stage=st.healthLink?3:st.shareStep||1;
    const goToStep=(shareStep,target,topicKey)=>{
      if(this.state.healthLinkBusy)return;
      this.setState({shareStep,reviewDismissed:{},healthLinkMessage:'',editingQuestion:null,
        ...(topicKey?{shareExpanded:{...openTopics,[topicKey]:true}}:{})},()=>{
        const pane=document.querySelector('#htt-sharing-dialog .flow-body');
        if(pane)pane.scrollTop=0;
        const row=target && pane?.querySelector(target);
        if(row){
          (row.querySelector('button:enabled, input') || row).focus({preventScroll:true});
          row.scrollIntoView?.({block:'center'});
        }else document.getElementById('share-step-'+shareStep)?.focus({preventScroll:true});
      });
    };
    const saveQuestions=(next,removed=-1)=>{
      // Rebuild the explicit selection after an edit. Only questions added here are selected automatically.
      const flags=visitChoice.items.map(item=>item.checked);
      if(removed>=0)flags.splice(removed,1);
      else if(next.length>questions.length)flags.splice(questions.length,0,true);
      const rows=[...next.map(questionRow),...draftOnly.slice(questions.length)];
      const visitPrep=shareKeys(rows).filter((_,i)=>flags[i]);
      const updated=persistVisit({...visitDraft,...questionPatch(next.join('\n'))});
      this.setState({...updated,editingQuestion:null,shareSel:{...st.shareSel,visitPrep}},()=>{
        document.getElementById('share-new-question')?.focus({preventScroll:true});
      });
    };
    const submitQuestion=index=>event=>{
      event.preventDefault();
      const field=event.currentTarget.elements.namedItem('question');
      const value=field.value.trim();
      if(!value)return;
      const next=questions.slice();
      next[index]=value;
      field.value='';
      saveQuestions(next);
    };
    const visitItems=visitChoice.items.map((item,i)=>({
      ...item,text:item.detail||item.name,editable:i<questions.length,
      editing:i===st.editingQuestion,reading:i!==st.editingQuestion,
      edit:()=>this.setState({editingQuestion:i},()=>document.getElementById('share-edit-question')?.focus()),
      remove:()=>saveQuestions(questions.filter((q,n)=>n!==i),i),
      save:submitQuestion(i)
    }));
    // Group the preview without changing the order or contents of the IPS.
    const cards=[];
    const omitted=[];
    const addGroup=(choices,sections,group,clinic)=>{
      const skipped=choices.filter(c=>!c.none && c.onStr==='false').map(c=>c.prep?'My questions':c.label);
      if(skipped.length)omitted.push((clinic?clinic+' – ':'')+skipped.join(', '));
      sections.forEach((sec,i)=>{
        const items=sec.rows.map(row=>{
          if(isPersonal(sec.kind))return row.heading+' — '+row.sub;
          if(sec.kind==='visitPrep')return row.sub||row.heading;
          if(['meds','medUse','medEvents'].includes(sec.kind))return window.HTT_HEALTH_LINK?.shortName?.(row.name)||row.name;
          return row.heading;
        });
        cards.push({
          title:sec.kind==='visitPrep'?'My questions':sec.label,
          clinic:i===0?clinic:'',count:items.length,notice:sec.note?.title,items,
          listClass:items.length>4?'sheet-columns':'sheet-list',
          change:()=>goToStep(1,group+'[data-pick="'+sec.kind+'"]',sec.kind)
        });
      });
    };
    addGroup(shareCats,shareSecs.slice(0,firstOther).filter(s=>s.kind!=='visitPrep'),
      '[aria-label="Choose what to share"] ',peer && recordSource.sourceName);
    if(peer)addGroup(otherCats,shareSecs.slice(firstOther),'[aria-label="Optional second source"] ',peer.record.sourceName);
    addGroup([visitChoice],shareSecs.filter(s=>s.kind==='visitPrep'),'');
    const totalChosen=shareSecs.reduce((n,c)=>n+Math.max(1,c.rows.length),0);
    const srcOrg = (v) => { if (recordSource) return typeof v === 'string' ? v.replace(/Facility claim/g, 'Encounter record').replace(/Pharmacy claims/g, 'Medication orders') + ' · '+(recordSource.sourceName||'SMART FHIR sandbox') : v; if (typeof v !== 'string') return v; const hosp = CONN0.find((c) => c.id === 'h1').name;
      if (/claim/i.test(v)) return v + ' · ' + PLAN; if (/Encounter diagnosis|Problem-list|Administration|Lab result|Imaging report|Echo report/i.test(v)) return v + ' · ' + hosp; return v; };
    // clinician flag + note (app layer only; the original record never changes)
    const caKey = P ? null : inDet ? (dRef && dRef.indexOf('rel:') !== 0 ? dRef : null) : (inSD && SD && !(sd && sd.story) ? SD.kind + ':' + SD.id : null);
    const CAUI = st.caUI || {}, caMode = caKey && CAUI.key === caKey ? CAUI.mode : '';
    const caF = caKey ? FLG[caKey] : null, caN = caKey ? (CAN[caKey] || []) : [];
    const CA_REASONS = ['Wrong diagnosis or rule-out code', 'Duplicate entry', 'Wrong dates', 'Wrong dose or directions', 'Not this patient', 'Other'];
    const caSet = (k, v) => this.setState({ [k]: Object.assign({}, this.state[k], { [pid]: v }) });
    const caOut = {
      caShow: !!caKey, caIdle: !caMode, caFlagOpen: caMode === 'flag', caNoteOpen: caMode === 'note', caHasFlag: !!caF, caNoFlag: !caF, caUI: CAUI, caHasErr: !!st.caErr, caErr: st.caErr || '',
      caFlagList: caF ? [{ text: caF.reason + (caF.comment ? '. ' + caF.comment : ''), meta: caF.by + ' · ' + caF.when }] : [],
      caNoteList: caN.map((x) => ({ text: x.text, meta: x.by + ' · ' + x.when })),
      caReasons: CA_REASONS.map((r) => ({ label: r, pressed: String(CAUI.reason === r), style: CAUI.reason === r ? 'background:var(--text-2);color:#fff;border-color:var(--text-2)' : 'background:#fff;color:var(--text)', pick: () => this.setState({ caUI: Object.assign({}, this.state.caUI, { reason: r }), caErr: '' }) })),
      caOpenFlag: () => this.setState({ caUI: { mode: 'flag', key: caKey, reason: '', comment: '', text: '' }, caErr: '' }),
      caOpenNote: () => this.setState({ caUI: { mode: 'note', key: caKey, reason: '', comment: '', text: '' }, caErr: '' }),
      caCancel: () => this.setState({ caUI: { mode: '', key: '', reason: '', comment: '', text: '' }, caErr: '' }),
      onCaComment: (e) => this.setState({ caUI: Object.assign({}, this.state.caUI, { comment: e.target.value }) }),
      onCaText: (e) => this.setState({ caUI: Object.assign({}, this.state.caUI, { text: e.target.value }) }),
      caSaveFlag: () => { const U = this.state.caUI; if (!U.reason) { this.setState({ caErr: 'Pick what looks wrong.' }); return; }
        caSet('caFlags', Object.assign({}, FLG, { [caKey]: { reason: U.reason, comment: U.comment.trim(), by: byLabel, when: stamp() } })); this.setState({ caUI: { mode: '', key: '', reason: '', comment: '', text: '' }, caErr: '' }); },
      caClearFlag: () => { const nf = Object.assign({}, FLG); delete nf[caKey]; caSet('caFlags', nf); },
      caSaveNote: () => { const t = this.state.caUI.text.trim(); if (!t) { this.setState({ caErr: 'Type a note first.' }); return; }
        caSet('caNotes', Object.assign({}, CAN, { [caKey]: (CAN[caKey] || []).concat([{ text: t, by: byLabel, when: stamp() }]) })); this.setState({ caUI: { mode: '', key: '', reason: '', comment: '', text: '' }, caErr: '' }); } };

    // patient: where the records come from (SMART on FHIR connections)
    const PLAN = 'Desert Valley Health Plan';
    const CONN = {
      dol: [{ id: 'plan', name: PLAN, type: 'Health plan', gives: 'Claims: medications filled, visits, diagnoses', upd: 'Today' }, { id: 'h1', name: 'Sun City Medical Center', type: 'Patient portal', gives: 'Lab results, scans, problem list, visit notes', upd: 'Today' }, { id: 'h2', name: 'Mesa Heart & Vascular', type: 'Patient portal', gives: 'Heart tests and cardiology visits', upd: 'Dec 2, 2026', expired: true }, { id: 'rx', name: 'Westside Pharmacy', type: 'Pharmacy', gives: 'Fill history', upd: 'Today' }],
      mm: [{ id: 'plan', name: PLAN, type: 'Health plan', gives: 'Claims: medications filled, visits, diagnoses', upd: 'Today' }, { id: 'h1', name: 'Franklin Cancer Center', type: 'Patient portal', gives: 'Treatments given, lab results, scans, visit notes', upd: 'Today' }, { id: 'h2', name: 'Sun City Medical Center', type: 'Patient portal', gives: 'Primary care visits and labs', upd: 'Nov 30, 2026', expired: true }, { id: 'rx', name: 'Westside Specialty Pharmacy', type: 'Pharmacy', gives: 'Fill history', upd: 'Today' }],
      pc: [{ id: 'plan', name: PLAN, type: 'Health plan', gives: 'Claims: medications filled, visits, diagnoses', upd: 'Today' }, { id: 'h1', name: 'Franklin Cancer Center', type: 'Patient portal', gives: 'Treatments given, lab results, scans, visit notes', upd: 'Today' }, { id: 'h2', name: 'Sun City Medical Center', type: 'Patient portal', gives: 'Primary care visits and labs', upd: 'Today' }, { id: 'rx', name: 'Westside Pharmacy', type: 'Pharmacy', gives: 'Fill history', upd: 'Dec 1, 2026', expired: true }],
      bc: [{ id: 'plan', name: PLAN, type: 'Health plan', gives: 'Claims: medications filled, visits, diagnoses', upd: 'Today' }, { id: 'h1', name: 'Franklin Cancer Center', type: 'Patient portal', gives: 'Treatments given, lab results, scans, visit notes', upd: 'Today' }, { id: 'h2', name: 'Mesa Heart & Vascular', type: 'Patient portal', gives: 'Echo results and cardio-oncology visits', upd: 'Dec 3, 2026', expired: true }, { id: 'rx', name: 'Westside Pharmacy', type: 'Pharmacy', gives: 'Fill history', upd: 'Today' }] };
    const CONN0 = peer ? [recordSource,peer.record].map((r,i)=>({
      id:'h'+(i+1),name:r.sourceName,type:i?'Other record':'Viewing now',
      gives:r.loadExample?'Sandbox patient records':'Sample orders and lab results',upd:window.HTT_SOURCES.stamp(r).split('Retrieved ').pop()
    })) : recordSource?.isClassroomFile ? [{id:'h1',name:'Eleanor’s classroom case',type:'Fictional FHIR record',gives:'Sample history',upd:'This session'}] : recordSource ? [{ id: 'h1', name: 'SMART FHIR sandbox', type: 'FHIR test server', gives: 'Authorized patient records', upd: 'This session' }] : (CONN[pid] || CONN.dol), CST = (st.connSt || {})[pid] || {};
    const connOf = (c) => CST[c.id] || (c.expired ? 'expired' : 'ok');

    const printDisabled=!shareSecs.length || !!st.refreshing || !!st.healthLinkBusy;
    const preparePrint=()=>{
      if(!st.shareOpen || printDisabled)return false;
      try{
        return window.HTT_PRINT_SUMMARY(recordSource.shareIdentity,shareSecs,sharedDate,
          st.healthLink && st.printSections,st.healthLink && st.expires);
      }catch(error){
        this.setState({healthLinkMessage:error.message==='QR code unavailable'
          ? 'The QR code is unavailable. Please try again.'
          : 'Could not prepare the selected information for printing. Please check your selection.'});
        return false;
      }
    };
    return Object.assign(caOut, {
      preparePrint, printDisabled, printSummary:()=>{
        if(preparePrint()){
          // The button already prepared the page. Native Ctrl/Cmd+P uses beforeprint.
          host.printing=true;
          try{window.print();}finally{host.printing=false;}
        }
      },
      canRefresh:!!recordSource?.reload,refresh:()=>this.refreshRecords(),
      refreshLabel:st.refreshing?'Checking…':recordSource?.refreshWarning?'Try again':'Refresh',
      refreshSourceLabel:st.refreshing?'Checking…':peer?'Refresh '+recordSource.sourceName:'Refresh records',
      refreshDisabled:!!(st.refreshing||st.sourceBusy||st.healthLinkBusy||st.healthLink),
      refreshStatus:st.refreshing?'Checking for updates…':recordSource?.refreshWarning||st.refreshMessage||'',
      refreshProgress:st.refreshing?'Checking for updates…':st.refreshMessage||'',
      refreshStyle:recordSource?.refreshWarning?'refresh-status refresh-error':'refresh-status',
      linked:!!peer,canConnect:!!recordSource?.loadExample&&!peer&&!host.pendingSample,
      connectExample:()=>host.connectExample('preview'),confirmSource:()=>host.connectExample('confirm'),
      cancelSource:()=>{if(!this.state.sourceBusy){host.pendingSample=null;this.setState({sourceError:'Riverbend Clinic was not connected.'});}},
      checkingSource:!!st.sourceBusy,reviewSource:!!host.pendingSample,
      connectLabel:st.sourceBusy?'Checking sample record…':'Add Riverbend Clinic (sample)',sourceError:st.sourceError,
      viewing:'Viewing '+recordSource?.sourceName+' · Change source',
      activeSourceClass:this.owner?'clinic-source':'original-source',
      otherSourceClass:this.owner?'original-source':'clinic-source',
      activeName:recordSource?.sourceName,otherName:peer?.record.sourceName,otherCats,
      switchLabel:'View '+peer?.record.sourceName,
      switchSource:()=>{
        if(!peer||st.healthLinkBusy||this.state.refreshing)return;
        host.showOther=this===host;
        peer.setState({...resetSource,sTopic:'meds'});
      },
      removeSample:()=>{
        if(st.healthLinkBusy||this.state.refreshing)return;
        host.showOther=false;
        host.rememberRiverbend(false);
        host.peer=null;
        host.setState({...resetSource,sTopic:'sources'});
      },
      isDemo: !recordSource, hasFHIRRecord: !!recordSource, retrievedLabel: recordSource?.retrievedAt ? 'Records retrieved: '+window.HTT_HEALTH_LINK.displayTime(recordSource.retrievedAt,P?patientDate:null) : '', recordAvailability: recordSource?.availabilityMessages || [], recordBrief: recordSource?.isClassroomFile ? 'Fictional classroom case · Eleanor’s heart failure and diabetes history.' : recordSource ? (recordSource.unavailable?.length ? 'Some records unavailable · ' : '')+'Sandbox records · Review with your care team. Sharing is a prototype.' : 'Fictional sample records for demonstration.', recordNotice: recordSource ? (recordSource.unavailable?.length ? 'Some record sections are unavailable; see Record availability. ' : '') + 'Sandbox records · Medication bars estimate supply from recorded fills; markers without days’ supply show recorded dates only. Neither confirms use. Saving answers does not change your clinic’s records or send them to your care team. Sharing uses a public demo service.' : 'Sample preview · Fictional patients. Reviews, edits, connections, and sharing are demonstration features.',
      recordFooter: recordSource ? 'Read-only FHIR sandbox connection. Only retrieved records are shown. Missing data is not proof that an event did not happen.' : 'Fictional sample records for a classroom demonstration.',
      sTopic: topic, topicOpts: TOPICS.map(([v, label]) => ({ v, label, sel: v === topic })), topicOptsInfo: TOPICS.filter((t) => TOPIC_INFO.indexOf(t[0]) >= 0).map(([v, label]) => ({ v, label, sel: v === topic })), topicOptsTools: TOPICS.filter((t) => TOPIC_INFO.indexOf(t[0]) < 0).map(([v, label]) => ({ v, label, sel: v === topic })), optInfoLabel: T('Health information', 'Your health information'), topicLabel: P ? backTo.toLowerCase() : backTo,
      onTopic: (e) => {
        const selected=e.target.value;
        this.sidebarOrigin=null;
        const switchTopic=()=>this.setState({addForm:{open:false,vals:{}},formFor:null, medReviewGuide:false, sTopic:selected, sDet:null, rTab:'meds', revOpen:false, changed:selected==='changed', revFilter:selected==='done'?'done':this.state.revFilter });
        if(st.addForm?.dirty||st.formFor&&st.f.dirty){if(e.target.tagName==='SELECT')e.target.value=topic;additions.discard(switchTopic)}else switchTopic();
      },
      tBg: 'var(--link)', tLine: 'var(--link)', tColor: 'var(--link)', tBorder: 'var(--border)',
      vReview: inRev || (inList && topic === 'done'), revBack: inRev, milestone, standardSide:!milestone, sideList:listView,sideFacts,vDetails:inDet||!!milestone,vSDet:inSD&&!milestone, vMeds: inList && topic === 'meds', vChanged: inList && topic === 'changed', vPatientNotes: inList && topic === 'patientNotes', vGeneric: !listView && inList && topic !== 'patientNotes' && topic !== 'meds' && topic !== 'changed' && topic !== 'done' && topic !== 'sources' && !DATED, vSources: inList && topic === 'sources', vDated: !listView && inList && DATED, dGroups, dEmpty: !panelNote && dGroups.length === 0,
      panelNote, tItems, tEmpty: !panelNote && tItems.length === 0, tHasNote: !panelNote && !!tNotes[topic] && (DATED ? dGroups.length > 0 : tItems.length > 0), tNote: tNotes[topic] || '',
      ...(() => {
        const allergy=SD?.kind==='allergy' ? ALG.find(x=>x.id===SD.id) : null;
        if(!P||!allergy||allergy.past)return {showAllergyReview:false};
        const saved=allergyReviews[allergy.id], key=pid+'|'+allergy.id;
        const draft=st.allergyDraft?.key===key?st.allergyDraft:{key,allergen:saved?.allergen||'',reaction:saved?.reaction||'',correction:saved?.correction||'',reactionText:saved?.reactionText||'',error:''};
        const update=patch=>this.setState({allergyDraft:{...draft,...patch,error:''}});
        const options=(field,labels)=>labels.map(([value,label])=>({value,label:label==='Add reaction'?label:({yes:'✓ Yes',no:'✕ No',unsure:'? Not sure'})[value],selected:String(draft[field]===value),pick:()=>update({[field]:value})}));
        return {showAllergyReview:true,allergyReviewStatus:allergyReviewLabel(allergy),allergyAllergenOptions:options('allergen',[['yes','Yes'],['no','No / incorrect'],['unsure','Not sure']]),allergyReactionOptions:options('reaction',allergy.reaction?[['yes','Yes'],['no','No / incorrect'],['unsure','Not sure']]:[['no','Add reaction'],['unsure','Not sure']]),allergyReactionQuestion:allergy.reaction?'Is the listed reaction correct?':'Do you remember what reaction you had?',allergyCorrectAllergen:draft.allergen==='no',allergyCorrectReaction:draft.reaction==='no',allergyCorrection:draft.correction,allergyReactionText:draft.reactionText,allergyOnCorrection:e=>update({correction:e.target.value}),allergyOnReaction:e=>update({reactionText:e.target.value}),allergyReviewError:draft.error,allergyHasError:!!draft.error,
          allergySave:()=>{if(!draft.allergen||!draft.reaction||(draft.allergen==='no'&&!draft.correction.trim())||(draft.reaction==='no'&&!draft.reactionText.trim())){this.setState({allergyDraft:{...draft,error:'Please answer both questions and enter any corrections.'}});return;}
            const entry={allergen:draft.allergen,reaction:draft.reaction,correction:draft.correction.trim(),reactionText:draft.reactionText.trim(),when:stamp()};
            this.setState({healthLink:'',healthLinkMessage:'',allergyReviews:{...(this.state.allergyReviews||{}),[pid]:{...allergyReviews,[allergy.id]:entry}},allergyDraft:null});
          }};
      })(),
      patientStory:sd?.patientStory, showDetailTitle:!sideFacts&&!sd?.patientStory,
      sdVisitHeading:!!(!sideFacts&&P && sd?.visit), sdTitle: sd ? sd.title : '', sdColor: sd ? sd.color : 'var(--text)', sdHasTag: !!(!sideFacts && sd && sd.tag), sdTag: sd ? sd.tag : '', sdTagStyle: sd ? sd.tagStyle : '', sdLines: !sideFacts && sd ? sd.lines.map(([k, v]) => ({ k, v })) : [], sdIsStory: !!(sd && sd.story), sdStoryP: !!(sd && sd.story) && (P || !!recordSource), sdStoryC: !!(sd && sd.story) && !P && !recordSource, sdPLines: sd && sd.story ? sd.story.lines : [], sdGuidedStory: !!(sd?.story?.sections), sdLegacyStory: !!(sd?.story && !sd.story.sections), sdStoryIntro: sd?.story?.intro || '', sdStorySections: sd?.story?.sections || [], sdHead: sd && sd.story ? sd.story.head : '', sdRows: sd && sd.story ? sd.story.rows : [], sdChecks: sd && sd.story ? sd.story.checks : [], sdHasChecks: !!(sd && sd.story && sd.story.checks.length), sdHasGo: !!(!sideFacts && sd && sd.go), sdGo: sd && sd.go ? sd.go : null, sdGoLabel: sd ? sd.goLabel : '',
      storyNote: recordSource ? 'Summary of returned sandbox records. No causes, treatment use, or missing clinical details are inferred.' : T('Summary built from the record (prototype). In the real app, AI would write this. It describes the record only; check it against the timeline.', 'Summary built from your records (prototype). In the real app, AI would write this. It doesn’t give medical advice; check it against your timeline.'),
      ...(() => { const cfg = ADDCFG[topic], af = st.addForm || { vals: {} }, open0 = !!(cfg && af.open && af.topic === topic), vals = af.vals || {}, kind = af.kind || (cfg && cfg.toggle ? cfg.toggle.opts[0] : '');
        const who = P ? 'You' : byLabel;
          const missing=!vals.name?.trim()?'To save: enter '+({allergies:'what you reacted to',conds:'the condition',vax:'the vaccine',tests:'the lab test',procs:'the test or procedure'}[topic]||'a name')+'.':
            vals.date>additions.today()?'To save: choose today or an earlier date.':'';
        return { clinicalAdd:!P, addNote: P ? storageNote+' This entry won’t change your clinic’s record.' : 'Saved in Health Through Time™ as added by the care team. It isn’t sent to the EHR automatically, so update the chart there too.', addShow: !!cfg && inList, addIsOpen: open0, addClosed: !open0, addBtn: cfg ? cfg.btn : '', addMissing:missing,addTitle: cfg ? (af.editId?cfg.title.replace(/^Add an? /,'Edit '):cfg.title) : '', addWho: who, addHasErr: !!st.addErr, addErr: st.addErr || '',
          addHasToggle: !!(cfg && cfg.toggle), addToggleLabel: cfg && cfg.toggle ? cfg.toggle.label : '',
          addToggle: cfg && cfg.toggle ? cfg.toggle.opts.map((o) => ({ label: o, pressed: String(kind === o), style: kind === o ? 'background:var(--text);color:#fff;border-color:var(--text);font-weight:700' : 'background:#fff;color:var(--text)', pick: () => this.setState({ addForm: Object.assign({}, this.state.addForm, { kind: o,dirty:true }) }) })) : [],
          addFields: cfg ? cfg.fields.map((f0) => ({ label:f0.label, field:f0.k, type: f0.type || 'text', list: f0.list || '', ph: f0.ph || '', val: vals[f0.k] || '',
            on: (e) => { const raw=e.target.value;
              const v=P ? (f0.k!=='unit' ? raw.replace(/^\s*[a-z]/,x=>x.toUpperCase()) : raw) : f0.cap ? capW(raw) : raw; this.setState({ addForm: Object.assign({}, this.state.addForm, { dirty:true,vals: Object.assign({}, (this.state.addForm || {}).vals, { [f0.k]: v }) }), addErr: '' }); } })) : [],
          addOpen: () => openRecordForm(topic),
          addCancel: () => {
            const close=()=>this.setState({addForm:{open:false,vals:{}},addErr:''});
            if(af.dirty)additions.discard(close);else close();
          },
          addSave: () => { const a0 = this.state.addForm || {}, v0 = Object.assign({}, a0.vals || {}); const nm = (v0.name || '').trim();
            if (!nm) { this.setState({ addErr: P?'Please answer this question.':'Enter a name first.' },()=>document.querySelector('#record-name')?.focus()); return; }
            Object.keys(v0).forEach((k) => { if (typeof v0[k] === 'string') v0[k] = v0[k].trim(); });
            if(missing)return;
            const id=a0.editId||'u-'+Date.now();
            const save=linkedTo=>{
              const base={id,by:who,src:P?'pt':'clin',when:stamp()};
              const patch={...savedEntry(topic,id,!!a0.editId),addForm:{open:false,vals:{}},addErr:''};
              if(topic==='allergies'){
                patch.allergies=setPid('allergies',allergyEntries.filter(a=>a.id!==id).concat({...base,name:nm,reaction:v0.reaction||'',kind:a0.kind||'Allergy',linkedTo}));
                patch.allergyReviews=setPid('allergyReviews',Object.fromEntries(Object.entries(allergyReviews).filter(([key])=>key!==id)));
              }else patch.uAdds=setPid('uAdds',UADD.filter(u=>u.id!==id).concat({...base,topic,vals:{...v0,linkedTo}}));
              this.setState(patch);
            };
            const old=localEntries(topic).find(a=>a.id===id),prior=old?.vals||old;
            const unchanged=prior&&prior.name===nm&&prior.date===v0.date;
            if(!P||!['allergies','vax'].includes(topic)||unchanged)return save(unchanged?prior.linkedTo||'':'');
            additions.check(sourceRecord,topic,v0,save,()=>this.state.addForm===a0&&!window.HTT_PRIVACY?.ended);
          } }; })(),
      suggLists: Object.keys(SUGG).map((id) => ({ id, opts: SUGG[id] })),
      sideBack: () => { if (this.state.rTab === 'details') this.setState({ rTab: 'meds' }); else if (this.state.sDet) {
        this.returnToEntry=this.sidebarOrigin;
        this.sidebarOrigin=null;
        this.setState({sDet:null});
      } else this.setState({ revOpen: false }); },
      saveVisitNote, visitStatus:st.visitSaved ? 'Note saved' : '',
      showClearVisit:!st.confirmClearVisit, confirmClearVisit:!!st.confirmClearVisit,
      askClearVisit:() => this.setState({confirmClearVisit:true}, () => document.getElementById('htt-cancel-clear')?.focus()),
      cancelClearVisit:() => this.setState({confirmClearVisit:false}, focusClear),
      clearVisitQuestion: "Clear your note and selected records? This can't be undone.",
      storageNote,clearVisit, visitSaveError:st.visitErrors[pid] || '', visitSaveNotice:st.visitErrors[pid] || storageNote+' Your care team hasn’t received this.', visitGroups, visitQuestion:visitDraft.question || '', editVisitQuestion:e=>{
        const field=e.target;
        const value=field.value.replace(/(^|\n)([ \t]*)(\p{Ll})/gu,m=>m.toUpperCase());
        if(field.value!==value){
          const pos=field.selectionStart;
          field.value=value;
          field.setSelectionRange(pos,pos);
        }
        editVisit(questionPatch(value));
      }, shareCats, shareSecs:shareSecs.map(sec=>sec.kind==='meds' ?
        {...sec,rows:sec.rows.map(row=>({...row,sub:previewOrder(row.sub)}))} : sec), shareNone: shareSecs.length === 0,
      sharingLocked:!!(st.healthLinkBusy||st.refreshing),
      visibleReports,showReports:visibleReports.length>0,useUnavailable,
      reportHeading:'Reported medication use ('+visibleReports.length+')',
      reportAlert:visibleReports.some(r=>r.reviewReason)?'A report differs from your prescription':'',

      shareGroups,reviewNotices,toggleAllTopics,shareExpandLabel:allExpanded?'Collapse all':'Expand all',
      showManage:stage===1,visitChoice,visitItems,addQuestion:submitQuestion(questions.length),cards,
      cancelQuestion:()=>this.setState({editingQuestion:null}),
      shareSteps:['Choose','Check','Share'].map((name,i)=>({name,symbol:i+1<stage?'✓':i+1,
        state:i+1<stage?'done':i+1===stage?'current':'later',current:i+1===stage?'step':null})),
      hideChoose:stage!==1,hideCheck:stage!==2,hideShare:stage!==3,
      chooseStep:()=>goToStep(1),checkStep:()=>goToStep(2),shareStepNext:()=>goToStep(3),
      selectedCount:totalChosen+(totalChosen===1?' item selected':' items selected'),
      stopCurrent:async()=>{
        if(!window.confirm('Stop sharing this link? Saved copies may remain.'))return;
        try{await window.HTT_HEALTH_LINK.stop(st.linkId);}
        catch(_){this.setState({healthLinkMessage:'Couldn’t confirm. The link may still work.'});}
      },
      walletAvailable: !!(P && recordSource && !deceased),
      openWallet: () => {
        if (!P || !recordSource || deceased || st.refreshing) return;
        // Use this chart's review state, independent of sharing choices and timeline filters.
        const medicines=shareItems.filter(item=>item.answer?.status!=='not-taken').map(item=>{
          const active=item.answer?.status==='active';
          const confirmed=active && (item.patientEntered || !needsDoseDetails(item.name) || !!st.pedit[pid]?.[item.name]?.dose);
          return {name:item.name, confirmed, unsure:item.answer?.status==='unknown',
            directions:active ? item.answer.dose : item.directions};
        });
        window.HTT_WALLET.open({
          name:sheetName || pname, birthDate, source:recordSource.sourceName,
          synthetic:PT.syntheticDemo || recordSource.shareIdentity?.synthetic,
          unavailable:recordSource.unavailable || [], medicines,
          allergies:shareableAllergies.map(a=>({
            label:a.kind==='Intolerance'?'INTOLERANCE':'ALLERGY',
            text:[a.name,a.reaction || 'Reaction not recorded',a.certainty==='Unconfirmed' && a.certainty,
              a.src==='pt' && 'Patient reported',reviewForSharing(a)].filter(Boolean).join(' · ')
          })),
          negatives:negativeAllergies.map(a=>a.negative),
          conditions:shareDiagnoses.filter(c=>c.displayPolicy?.group!=='history').map(c=>c.name)
        });
      },
      identitySummary:[sheetName,birthDate].filter(Boolean).join(' · '),
      omitted:omitted.join(' · '),sheetName,sheetBorn:birthDate?'Born '+birthDate+' · ':'',
      healthLinkAllowed: !!(recordSource?.shareIdentity?.synthetic),
      healthLinkNotAllowed: !recordSource?.shareIdentity?.synthetic, healthLinkNoSelection: !shareSecs.length,
      healthLinkDisabled: !recordSource?.shareIdentity?.synthetic || !shareSecs.length || !!st.refreshing || !!st.healthLinkBusy,
      shareDate:window.HTT_HEALTH_LINK?.freshness?.(st.healthLink?st.generatedAt:null,sharedDate,shareSecs,st.healthLink && st.expires),
      qrClass:st.largeQr?'large-qr':'standard-qr',
      qrButton:st.largeQr?'Reduce QR code':'Enlarge QR code',
      resizeQr:()=>this.setState({largeQr:!st.largeQr},()=>this.reveal(document.getElementById('htt-health-qr'))),
      healthLinkBusy: !!st.healthLinkBusy, healthLinkMessage:st.healthLinkMessage||'', healthLinkId:st.linkId, healthLinkUrl:st.healthLink||'', hasHealthLink:!!st.healthLink, healthLinkChoosing:!st.healthLink, healthLinkShowManual:!!st.healthLinkManual, healthLinkTitle:st.healthLink?'Your link is ready':'Share your health information',
      createHealthLink: async () => {
        const identity=recordSource?.shareIdentity;
        if(!identity?.synthetic || !shareSecs.length || this.state.refreshing || this.state.healthLinkBusy)return;
        this.setState({healthLinkBusy:true,healthLink:'',healthLinkManual:false,healthLinkMessage:'Preparing selected information…'});
        try{
          if(usesSample){
            this.setState({healthLinkMessage:'Checking that the records still match…'});
            try{
              const current=await host.record.loadExample();
              if(window.HTT_PRIVACY.ended)return;
              if(!host.peer||!window.HTT_SOURCES.unchanged(host.peer.record,current)||
                !window.HTT_SOURCES.paired(host.record,current))throw window.HTT_SOURCES.mismatch();
            }catch(e){
              if(window.HTT_PRIVACY.ended)return;
              if(e.identityMismatch)return this.unlinkForIdentity(e.message);
              return this.setState({healthLinkBusy:false,healthLinkMessage:'We couldn’t recheck the patient details. No link was created. Try again or leave out the second clinic.'});
            }
          }
          if(!usesSample && host.record?.verifyPatient){
            try{await host.record.verifyPatient();}
            catch(_){
              if(!window.HTT_PRIVACY.ended)this.setState({healthLinkBusy:false,healthLinkMessage:'We couldn’t recheck the patient details. No link was created. Try again.'});
              return;
            }
          }
          if(window.HTT_PRIVACY.ended)return;
          const generatedAt=new Date().toISOString();
          const result=await window.HTT_HEALTH_LINK.create(identity,shareSecs,msg=>this.setState({healthLinkMessage:msg}),generatedAt,sharedDate,st.shareExp);
          if(window.HTT_PRIVACY.ended)return;
          const url=result.url||result;
          this.setState({largeQr:false,healthLink:url,printSections:result.printSections,linkId:result.id,linkNumber:result.number,expires:result.exp,generatedAt,healthLinkBusy:false,healthLinkMessage:''},()=>{
            const holder=document.getElementById('htt-health-qr');const modal=document.getElementById('htt-sharing-dialog');if(modal)modal.scrollTop=0;if(holder&&window.QRCode){holder.textContent='';try{new QRCode(holder,{text:url,width:512,height:512,correctLevel:QRCode.CorrectLevel.M});holder.removeAttribute("title");
              // The dialog first moves focus to the new step heading.
              window.requestAnimationFrame?.(()=>this.reveal(holder));}catch(_){this.setState({healthLinkMessage:'QR code unavailable. Copy or open the link instead.'});}}else this.setState({healthLinkMessage:'QR code unavailable. Copy or open the link instead.'});
          });
        }catch(e){this.setState({healthLinkBusy:false,healthLinkMessage:e.message==='Summary too large'?'This summary is too large. Select fewer records and try again.':'Could not create the demo health link. Try again.'});}
      },
      copyHealthLink: async()=>{try{await navigator.clipboard.writeText(this.state.healthLink);this.setState({healthLinkMessage:'Link copied.'});}catch(_){this.setState({healthLinkManual:true,healthLinkMessage:'Select and copy the link below.'});}},
      rBandTitle: medTab ? 'Medication list' : 'Details', rBandBg: medTab ? 'var(--confirmed-bg)' : 'var(--page-bg)', rBandLine: medTab ? 'var(--confirmed-text)' : 'var(--text-2)', rBandColor: medTab ? 'var(--confirmed-text)' : 'var(--text)', rBandBorder: medTab ? 'var(--confirmed-bg)' : 'var(--border)',
      showTabs, showRTabs, showMedList: medTab, showDetails: !medTab, tabMedsSel: String(medTab), tabDetSel: String(!medTab), tabMedsStyle: medTab ? tabSel : tabOff, tabDetStyle: !medTab ? tabSel : tabOff,
      tabMeds: () => this.setState({ rTab: 'meds' }), tabDet: () => this.setState({ rTab: 'details' }),
      additionGroups,hasPatientNoteItems:!!additionGroups.length,noPatientNoteItems:!additionGroups.length,
      memoryState:st.remember?'On':'Off',memoryDuration:st.remember?'stays on this device until you delete it':'clears when you sign out',
      canClearAdded:!st.clearAdded,confirmClearAdded:!!st.clearAdded,
      askClearAdded:()=>this.setState({clearAdded:true},()=>document.querySelector('.addition-actions button:last-child')?.focus()),
      cancelClearAdded:()=>this.setState({clearAdded:false}),
      deleteAdded:()=>{if(st.clearAdded)removeAddition();},
      medNotes,canEnterMed:P&&!deceased, showAddMedication:P&&!deceased&&formFor!=='__medication_list__', sidebarMedFormOpen:P&&!deceased&&formFor==='__medication_list__', openSidebarMedForm:()=>{
        // Opening a new form supersedes the review's return scroll and focus.
        this.medicationPosition=null;
        this.setState({formFor:'__medication_list__',f:Object.assign({},BLANK,{addToHistory:true}),fErr:'',confPop:null,editPop:null,medReviewGuide:false});
      }, sidebarConditionOptions:[{v:'',label:'No condition selected'},...ALL.filter(x=>!x.unassigned).map(x=>({v:x.key,label:x.name}))], sidebarStatusOptions:[{v:'',label:'Choose current status'},{v:'active',label:'I currently take it'},{v:'stopped',label:'I no longer take it'},{v:'unknown',label:'I am not sure'}], sidebarStopped:f.listStatus==='stopped', sidebarStatusMissing:!f.listStatus, sidebarStopMissing:!f.listStop, onSidebarCondition:setF('listCondition'), onSidebarStatus:setF('listStatus'), onSidebarStop:setF('listStop'),
      ingredientGroups,ingredientGroup:st.ingredientGroup,closeIngredient:()=>this.setState({ingredientGroup:null}),
      medicationNote:window.HTT_HEALTH_LINK?.medicationNote, medItems, showMedReviewNote: deceased || !P || !!st.medReviewGuide, medReviewNoteClass: P && st.medReviewGuide ? 'htt-med-review-note htt-review-note-active' : 'htt-med-review-note', medListNote: deceased ? "These are the medication records on file. This person's record shows they have passed away." : P && st.medReviewGuide ? 'Select a medication below to confirm how you take it.' : T('All medications across every condition (not affected by timeline filters). Select a medication to review its source information or reconcile use when needed.', 'Select a medication to review how you take it.'),
      togglePast: event => {
        const trigger=event?.currentTarget;
        this.setState({showPast:!this.state.showPast},()=>this.reveal(trigger));
      }, pastStr: String(st.showPast), pastLabel: P ? (st.showPast?'▾':'▸')+' Past medications ('+pastNames.length+')' : recordSource ? (st.showPast ? '▾ Hide treatment and medication history' : '▸ Show treatment and medication history (' + pastNames.length + ')') : (st.showPast ? '▾ Hide past medications' : '▸ Show past medications (' + pastNames.length + ')'),
      visitDraftOpen:P && st.visitDraftOpen && !st.shareOpen, visitOpenStr:String(!!st.visitDraftOpen && !st.shareOpen),
      visitButtonLabel:'Questions for my next visit'+(questions.length?' · '+questions.length:''),
      visitPrivacy:st.remember?'Saved on this device until you delete it.':'Saved on this device until you sign out.',
      toggleVisitDraft:() => showVisitDraft(!this.state.visitDraftOpen),
      visitMessage:st.visitMessage,shareOpen: st.shareOpen, shareOpenStr: String(st.shareOpen), toggleShare: () => {if(!this.state.healthLinkBusy)this.setState({ visitDraftOpen:false,confirmClearVisit:false,visitSaved:false, otherSel:{},shareExpanded:{},shareNotices:{},reviewDismissed:{},shareStep:1,editingQuestion:null,shareSel:{...Object.fromEntries(Object.entries(this.state.shareSel).filter(([k])=>!isPersonal(k)))},shareOpen: !this.state.shareOpen,printSections:null,healthLink:'',healthLinkMessage:'',healthLinkManual:false });}, shareItems, shareCount: shareItems.length,
      canRemember:!!(P&&!deceased&&window.HTT_REMEMBER?.index(recordSource)),remember:!!st.remember,
      rememberMessage:st.rememberMessage||'',forgetAnswers:()=>this.forgetAnswers(),
      toggleRemember:e=>this.toggleRemember(e.target.checked),
      rememberStatus:st.remember?'Saved on this device until you delete it':'Right now: saved in this tab only',
      rememberOpenStr:String(!!st.rememberOpen),rememberClosed:!st.rememberOpen,
      rememberState:st.remember?'On':'Off',rememberLabel:'Remember my answers: '+(st.remember?'On':'Off'),
      closeRemember:()=>this.setState({rememberOpen:false,rememberInfo:false},()=>document.querySelector('.remember-trigger')?.focus({preventScroll:true})),
      toggleRememberCard:()=>this.setState({rememberOpen:!this.state.rememberOpen,rememberInfo:false}),
      rememberInfo:!!st.rememberInfo,rememberExpanded:String(!!st.rememberInfo),
      rememberArrow:st.rememberInfo?'⌃':'⌄',
      toggleRememberInfo:()=>this.setState({rememberInfo:!this.state.rememberInfo}),
      allergyStorage:P?"What you add won't change your medical records.":st.remember?'Your answers are saved on this device. They do not change the original allergy record.':'Your answers stay in this session. They do not change the original allergy record.',
      savedWhere:st.remember?"Saved on this device until you delete it or turn this off. Sign-out keeps saved entries. Use Reset demo on the patient picker to clear them.":"Saved in this tab only. This choice won’t change your records or be shared.",
      signedInAs: recordSource ? pname + (recordSource?.isClassroomFile ? ' (fictional case)' : ' (sandbox patient)') : P ? pname : byLabel, signOutNote: false, signOut: () => {
        const pages=[this,this.peer].filter(page=>page?.state.remember);
        if(!pages.length)return window.HTT_SIGN_OUT();
        window.HTT_PRIVACY.confirmSignOut(()=>pages.forEach(page=>window.HTT_REMEMBER.forget(page.record)));
      },
      viewBarBg: P ? 'var(--link)' : 'var(--text)', viewBarFill: '#FFFFFF', viewTitle: P ? 'Patient view' : 'Clinician view', viewIcon: P ? '' : '🩺',
      pidBtns, viewBtns, showRecordViewSwitch:false, modeTabs, ptName: PT.name, ptShort: PT.name.split(' · ')[0], ptAge: PT.ageLabel || 'Age ' + (PT.name.split(' · ')[1] || ''), syntheticDemoPatient: !recordSource || !!PT.syntheticDemo, chips: [ALL.filter((c) => !c.unassigned && c.key !== 'ua').length + ' conditions', deceased ? (curNames.length + pastNames.length) + ' medication records' : curNames.length + ' current meds · ' + pastNames.length + ' past', PT.chips[2]],
      eyebrow: T('Longitudinal clinical history · Synthetic patient', 'Your health timeline · Sample patient (synthetic data)'),
      noticeOpen: !!st.noticeOpen, noticeExpanded: String(!!st.noticeOpen),
      sectionsUnavailable: !!recordSource?.unavailable?.length,
      toggleNotice: () => this.state.noticeOpen ? this.closeNotice() : this.setState({noticeOpen:true}),
      recordExplanationOpen:!!st.recordExplanationOpen, recordExplanationExpanded:String(!!st.recordExplanationOpen), recordExplanationLabel:(st.recordExplanationOpen?'▾ ':'▸ ')+'About your records', toggleRecordExplanation:()=>this.setState({recordExplanationOpen:!this.state.recordExplanationOpen}),
      aboutHead: T('About this data.', 'About this page.'),
      aboutText: T('Data exchange limitations may result in incomplete or inaccurate information; verify relevant details before making clinical decisions.', 'Some information may be missing or incorrect because healthcare systems don’t always share complete records; review it with your care team.'),
      addText: T('Clinicians can add or link meds, add conditions, customize tables, and review entries. Patients can add missing meds, samples, outside care, symptoms, and why they stopped a med, and respond to any entry. Additions have a dashed outline and show who added them and when. Original records are never changed here.',
        'You can add medications we’re missing, samples, care you got somewhere else, symptoms, or why you stopped a medication, and respond to anything on this page. Your notes never erase the original record. Both are shown side by side.'),
      viewNote: T('Codes, sources, grouping logic, and the review workflow are shown.', 'Plain language. Tap anything to see what it means or to tell your care team something.'),
      needsN: counts.open, needsAria: 'Needs review: ' + counts.open + ' items. Opens the review panel.',
      openNeeds: () => this.setState({ revOpen: true, rTab: 'meds', sDet: null, mTab: 'meds', revFilter: 'open' }), toggleRev: () => this.setState({ revOpen: !this.state.revOpen }), revOpenStr: String(st.revOpen),
      showRotationTip: st.mTab === 'timeline' && !st.shareOpen && !host.rotationTipDismissed,
      dismissRotationTip: () => {
        host.rotationTipDismissed = true;
        this.setState({}, () => document.querySelector('.mswitch button')?.focus({preventScroll:true}));
      },
      mTabAttr: st.mTab, mInfoLabel: T('Patient health information', 'My health info'), mMedsSel: String(st.mTab === 'meds'), mTlSel: String(st.mTab === 'timeline'),
      mMedsStyle: st.mTab === 'meds' ? 'background:var(--link);color:#fff;box-shadow:0 1px 3px rgba(15,59,58,0.18)' : 'background:transparent;color:var(--link)',
      mTlStyle: st.mTab === 'timeline' ? 'background:var(--link);color:#fff;box-shadow:0 1px 3px rgba(15,59,58,0.18)' : 'background:transparent;color:var(--link)',
      mToMeds: () => this.setState({ mTab: 'meds' }), mToTl: () => this.setState({ mTab: 'timeline' },()=>{
        this.reveal((this.timelineOrigin && document.getElementById(this.timelineOrigin)) || document.querySelector('.lcol'));
        this.timelineOrigin=null;
      }),
      showRevBtn: !P, showPtRevBtn: P && !deceased, isPatient: P, isClinician: !P,
      ...(() => { const need=pcounts.need+pendingGroups; const k = need ? 'y' : pcounts.wait ? 'b' : pcounts.all ? 'g' : 'n';
        const C = { y: ['var(--review-bg)', 'var(--review-ink)', 'var(--review-text)', need + (need === 1 ? ' needs your answer' : ' need your answer')], b: ['var(--selected-bg)', 'var(--link)', 'var(--link)', pcounts.wait + ' waiting for care team'], g: ['var(--confirmed-bg)', 'var(--confirmed-text)', 'var(--confirmed-text)', 'All reviewed'], n: ['var(--page-bg)', 'var(--text-2)', 'var(--border)', ''] }[k];
        return { ptRevStyle: 'background:' + C[0] + ';color:' + C[1] + ';border:1.5px solid ' + C[2], ptRevHasBadge: k !== 'n', ptRevBadge: C[3], ptRevBadgeStyle: 'background:' + C[2] + ';color:#fff',
          ptRevAria: 'Review my health information' + (C[3] ? ', ' + C[3] : ''),
          ptRevClick: () => this.openMedicationReviewGuide() }; })(), revBtnLabel: st.revOpen ? 'Hide reviews' : T('All reviews', 'My notes and reviews'), revHead: st.sTopic === 'done' && !st.revOpen ? 'Completed reviews' : T('Reviews', 'Review your health information'), revFilters, revItems, revEmpty: revItems.length === 0, revOpen: st.revOpen,
      rd: st.rd, onRdResp: (e) => this.setState({ rd: Object.assign({}, this.state.rd, { response: e.target.value }) }), onRdOut: (e) => this.setState({ rd: Object.assign({}, this.state.rd, { outcome: e.target.value }) }),
      spanBtns, rFromStr:fromDay, rToStr:toDay,
      onFrom:e=>setEndpoint('from',e.target.value),
      onTo:e=>setEndpoint('to',e.target.value),
      isFocused: !!focusEv, focusLabel: focusEv ? ENC[focusEv.type][0].toLowerCase() + ' · ' + focusEv.name + ' (' + ML(focusEv.m) + ')' : '',
      focusNote: T('Showing 3 months before and after. Nearby med changes are outlined; nearby items are timing only, not cause.', 'Showing 3 months before and after. Things nearby happened around the same time; that doesn’t mean one caused the other.'),
      clearFocus: () => this.setState({ focus: null, spanChoice:null, customRange:null, rFrom: NOWM - 59, rTo: NOWM }),
      isByCond: !isBuild, isBuild, byCondNote: T('You’re viewing tables the app built automatically from the record, one per condition. Use Build my view to make your own.', 'These tables were built automatically from your records, one per health condition. Use Build my view to make your own.'),
      mlPressed: String(topic === 'meds'), mlStyle: topic === 'meds' ? on : off, openMedList: () => { this.setState({ sTopic: 'meds', sDet: null, rTab: 'meds', revOpen: false, mTab: 'meds' }); },
      changeModel: topic === 'changed' && inList ? {
        range:ptRange, custom:!!st.customRange, otherVisits:PT.otherVisits, label:activeSpan<0 ? (st.focus?'Around this visit':'Custom dates') :
          ['Last year','Last 5 years','Last 10 years','All time'][activeSpan],
        recent, inR, MI, ML, fmtD, ACUTE, CONDS, LABS, STUDIES, dated:PT.dated,
        orders:chgList, medicationRows, medicineParts, patientTestName, visitReason, visitDates, ENC,
        open:(item,event)=>{
          if(item.detail && det[item.detail]) {
            this.setState({picked:item.detail,hover:null,rTab:'details',sDet:null,selectedGrouping:null});
          } else if(item.fallback) openSD(...item.fallback)(event);
        }
      } : null,
      notePressed: String(st.notes), noteStyle: st.notes ? on : off, toggleNotes: () => this.setState({ notes: !this.state.notes }),
      expandLabel: allOpen ? 'Collapse all' : 'Expand all', toggleAll: () => { const o = Object.assign({}, open); condTables.forEach((t) => { o[t.ckey] = !allOpen; }); this.setState({ [openKey]: Object.assign({}, this.state[openKey], { [pid]: o }) }); },
      conditionDropdownValue: st.conditionChooser ? 'custom' : st.conditionMode==='all' ? 'all' : 'main',
      conditionDropdownOptions: [{v:'main',label:'Conditions: Ongoing ('+(ALL.filter(x=>!x.unassigned&&chosenCondition(x)).length)+')'},{v:'all',label:'Conditions: All recorded ('+conditionOptions.length+')'},{v:'custom',label:'Choose conditions to display'}],
      onConditionDropdown: e=>{const v=e.target.value;if(v==='custom')this.setState({conditionChooser:true,conditionMode:'main',conditionQuery:''});else this.setState({conditionMode:v==='all'?'all':'main',conditionChooser:false});},
      conditionMain: st.conditionMode !== 'all', conditionAll: st.conditionMode === 'all',
      conditionMainStr: String(st.conditionMode !== 'all'), conditionAllStr: String(st.conditionMode === 'all'),
      showMainConditions: () => this.setState({conditionMode:'main'}), showAllConditions: () => this.setState({conditionMode:'all'}),
      conditionTotal: conditionOptions.length, conditionShown: visibleConditions.length,
      conditionHidden: conditionOptions.length - visibleConditions.length,
      conditionSummary: visibleConditions.length + ' of ' + conditionOptions.length + ' recorded conditions shown.',
      conditionChooser: !!st.conditionChooser, conditionChooserStr: String(!!st.conditionChooser),
      toggleConditionChooser: () => this.setState({conditionChooser: !this.state.conditionChooser}),
      closeConditionChooser: () => this.setState({conditionChooser:false}), conditionGroups, conditionQuery: st.conditionQuery,
      onConditionQuery: e => this.setState({conditionQuery:e.target.value}), conditionSearchEmpty: !conditionGroups.length,
      resetConditionChoices: () => { const prefs=Object.assign({},this.state.conditionPrefs,{[pid]:{}}); persistConditionPrefs(prefs); this.setState({conditionPrefs:prefs,conditionMode:'main'}); },
      conditionEmpty: visibleConditions.length === 0,
      hasConditionCards: visibleConditions.length > 0,
      canAddStandaloneNote: !visibleConditions.length && formFor !== noCardKey,
      openStandaloneNote: () => openContribution(noCardKey),
      standaloneNotes: !visibleConditions.length && formFor === noCardKey ? [{name:'Missing health condition'}] : [],
      conditionEmptyText: conditionOptions.length ? 'No ongoing conditions are selected. You can choose conditions to display or use Show all recorded conditions to see other source entries.' : 'No condition records were returned. Check Record availability for details.',
      calendar:P?calendar:null, patientProduct:P?patientProduct:null, tables: displayedTables, yearBackground, axisLines, axisLabels, selLine, howToOpen: !!st.howTo, howToStr: String(!!st.howTo), toggleHowTo: () => this.setState({ howTo: !this.state.howTo }), lblLabChips: T('Add to timeline:', 'Choose what to show'), w: P ? { title: 'Your health at a glance', viewTag: 'Patient view', overTitle: 'My health timeline', overSub: 'Explore your health history', overSub2: 'Select items to see details', overSub3: 'Choose tests to display',
          howBars: recordSource ? 'Colored bars estimate medication supply. Green: active order; red: stopped or cancelled order; gray: other or unknown order status. Markers without supply duration show dates only.' : 'Medication dates recorded in your history.', howDots: 'Visits and test results over time.', howTapK: 'Tap an item:', howTap: 'See its details.', chipHint: 'Tap a test to show or hide it. This only changes your view.', dotHint: 'Select a dot or medication for details.',
          legVisit: 'Visit', legDx: conditionChanges, legLab: 'Test result', legMed: 'Medication', sideTitle: 'Your health information', findMed: 'Find a medication', noMatch: 'No current medication matches',
          footTitle: 'Connected records', footLinked: 'sources linked', footExp: 'needs sign-in', footNote: 'Records may be incomplete or incorrect. Review them with your care team.', footBtn: 'Manage connections',
          srcIntro: sourceInfo || (recordSource ? 'This session reads records from one SMART FHIR test server. Record availability shows which requests succeeded.' : 'Places you connected so Health Through Time™ can read your records. To fix something in your records, contact that office.'), srcOk: '✓ Connected', srcExpLbl: '⚠ Sign-in expired' }
        : { title: 'Patient health summary', viewTag: 'Clinician view', overTitle: 'Patient timeline', overSub: 'Medications, results, and encounters on one timeline.', overSub2: 'Condition-specific tests and studies are preselected from available records. Adjust the timeline for clinical review; the source record remains unchanged.',
          howBars: recordSource ? 'Estimated medication supply from completed dispensing records; other markers show recorded order or fill dates, not confirmed use.' : 'Medication fill and administration periods (sample data).', howDots: 'Encounters, condition records, and lab results over time (Encounter, Condition, Observation).', howTapK: 'Select an item:', howTap: 'See details, source, and provenance.', chipHint: 'Select a lab or scan to add or remove it. Display only; the record isn’t changed.', dotHint: 'Select a dot or medication for details and source.',
          legVisit: 'Encounter', legDx: 'Diagnosis record', legLab: 'Lab result', legMed: 'Medication', sideTitle: 'Patient health information', findMed: 'Find a medication', noMatch: 'No current medication matches',
          footTitle: 'Data sources', footLinked: 'data sources', footExp: 'unavailable', footNote: 'Data exchange limitations may result in incomplete information. Verify relevant details before making clinical decisions.', footBtn: 'View data sources',
          srcIntro: sourceInfo || (recordSource ? 'Authorized records from the SMART FHIR sandbox. Pharmacy dispensing is shown when available; insurer claims are not connected. Review record availability before making clinical decisions.' : 'Illustrative data sources for this synthetic patient. To correct source data, update it in the source system.'), srcOk: '✓ Available', srcExpLbl: '⚠ Unavailable' }, revListLbl: 'Open review list (' + counts.open + ')', nu: true, oldUI: false, isPat: P, notPat: !P, heartFill: 'var(--alert-red)', heartStroke: 'var(--alert-red)', heartLine: '#fff', lcolStyle: 'background:#fff;border:1px solid var(--border);border-radius:16px;padding:18px;box-shadow:0 1px 2px rgba(16,24,40,0.05)', tabsRowStyle: 'display:none',
      hdBg: 'var(--banner)', hdLine: '1px solid var(--banner)', hdTxt: '#FFFFFF', hdSub: 'var(--banner-subtitle)', hdLink: 'var(--banner-subtitle)', hdSize: '20px',
      storyStyle: 'border: 1px solid var(--border); background: #fff; color: var(--banner);', chipPad: '4px 16px 5px',
      showTabsC: false, scMax: '72vh', scRadius: '16px', medHeadStyle: 'text-transform:none;letter-spacing:0;font-size:16px;color:var(--text)',
      medQ: st.medQ || '', onMedQ: (e) => this.setState({ medQ: e.target.value }), medMoreShow: false, medMoreLbl: st.medAll ? 'Show fewer' : 'View all ' + curNames.length + (P ? ' medications →' : ' medications →'), medMore: () => this.setState({ medAll: !this.state.medAll }), medNoMatch: !!(st.medQ || '').trim() && curHit.length === 0,
      ptSpanBtns: spanBtns.map((b) => ({ label: ({ 'Last 1 yr': 'Last year', 'Last 5 yrs': 'Last 5 years', 'Last 10 yrs': 'Last 10 years' })[b.label] || (b.label.indexOf('All') === 0 ? 'All time' : b.label), pressed: b.pressed, pick: b.pick, style: b.pressed === 'true' ? 'background:var(--selected-bg);color:var(--selected-text);border-color:var(--primary);font-weight:700' : 'background:#fff;color:var(--text-2);border-color:var(--border)' })),
      showChangeShortcut:P && showReviewTopics,
      quickChange: () => {
        if(!showReviewTopics)return;
        this.sidebarOrigin=null;
        this.setState({medReviewGuide:false, sTopic:'changed', sDet:null, rTab:'meds', revOpen:false, changed:true, mTab:'meds'}, () => {
          const panel=document.getElementById('sidecard');
          const menu=panel?.querySelector('select');
          const list=panel?.querySelector('.sidescroll');
          if(list) list.scrollTop=0;
          menu?.focus({preventScroll:true});
          menu?.scrollIntoView?.({block:'nearest'});
        });
      },
      custOpen: !!st.custDates, custStr: String(!!st.custDates), toggleCust: () => this.setState({ custDates: !this.state.custDates }), custStyle: st.custDates ? 'background:var(--selected-bg);color:var(--selected-text);border-color:var(--primary)' : 'background:#fff;color:var(--text-2);border-color:var(--border)',
      ptRange, tabsStyle: P ? 'display:none' : '', ptModeLbl: st.mode === 'build' ? (P ? 'Back to my conditions' : 'Back to conditions') : (P ? 'Build my own timeline' : 'Build custom view'), ptModeToggle: () => {
        const opening = this.state.mode !== 'build';
        this.setState({ mode: opening ? 'build' : 'cond', bPanel: false }, () => {
          if (!opening || !P) return;
          const options = document.getElementById('timeline-builder-options');
          this.reveal(options);
        });
      },
      bTitle: 'Build my timeline', bPanelOpen: st.bPanel, bPanelStr: String(st.bPanel), bPanelLabel: st.bPanel ? 'Hide item list' : 'Choose items', togglePanel: () => this.setState({ bPanel: !this.state.bPanel }),
      quickLabel: T('Start from:', 'Questions to explore:'), quickBtns, selCount: sel.length, selEmpty: sel.length === 0, selChips, canClear: sel.length > 0, clearSel: () => this.setState({ sel: setPid('sel', []), bAdded: setPid('bAdded', []), savedOn: null }),
      searchLabel: T('Search items', 'Search'), searchPh: T('e.g. LVEF, Zometa, echo, hospital', 'e.g. heart, sugar, scan'), bSearch: st.bSearch, onSearch: (e) => this.setState({ bSearch: e.target.value }),
      pickGroups, hasSavedTimelines:savedBtns.length>0, saveTimelineOpen:!!st.saveTimelineOpen, toggleSaveTimeline:()=>this.setState({saveTimelineOpen:!this.state.saveTimelineOpen}), canAddRelated: selConds.length > 0, addRelated, savedBtns, saveName: st.saveName, onSaveName: (e) => this.setState({ saveName: e.target.value }), saveView,
      showGroupingExplanation:!P && !isBuild,
      logicHead: T('How items are grouped under conditions', 'How items are linked to your conditions'), logicLines,
      onsetVal: st.onsetVal, onOnsetVal: (e) => this.setState({ onsetVal: e.target.value }),
      pe: st.pe, onPeStart: (e) => this.setState({ pe: Object.assign({}, this.state.pe, { start: e.target.value }) }), onPeStop: (e) => this.setState({ pe: Object.assign({}, this.state.pe, { stop: e.target.value }) }),
      onCfReason: (e) => this.setState({ cf: Object.assign({}, this.state.cf, { reason: e.target.value }), cfErr: '' }), onCfDetail: (e) => this.setState({ cf: Object.assign({}, this.state.cf, { detail: e.target.value }) }), cf: st.cf,
      showShl: P && !!PT.shl, shlDone: !!st.shlDone[pid], shlNotDone: !st.shlDone[pid], shlSrc: PT.shl ? PT.shl.src : '',
      addShl: () => { const sh = PT.shl, when = stamp(), add = {}; sh.meds.forEach((n) => { if (!(this.state.conf[pid] || {})[n] && hasCompleteDose(n)) add[n] = { status: 'yes', by: 'Patient-shared record', when, via: 'shl', src: sh.src }; });
        this.setState({ conf: Object.assign({}, this.state.conf, { [pid]: Object.assign({}, this.state.conf[pid], add) }), shlDone: Object.assign({}, this.state.shlDone, { [pid]: true }) }); },
      needConfN: confirmCount,
      histHead: T('Add from medication history to', 'Show a past medicine in'), histQ: st.histQ, onHistQ: (e) => this.setState({ histQ: e.target.value }),
      histSearchLbl: T('Search current and stopped medications', 'Search your medications'),
      histNote: T('Shows the medication in this table only, for comparison. Its source, indication, dates, and review status stay the same. “Added to view” doesn’t mean it’s wrong, off-label, new, or patient-reported.', 'This only changes what this card shows. It doesn’t change your medical record.'),
      byLabel, f, fManual: !f.link, fErr: st.fErr, hasErr: !!st.fErr, linkOpts, stopOpts,
      defaultMedCondition:ALL.some(x=>x.key===secKey&&!x.unassigned)?secKey:'',
      medicationFormKey:pid+'|'+formFor+'|'+f.kind,
      onMedicationUpdate:patch=>this.setState({f:Object.assign({},this.state.f,patch,{dirty:true}),fErr:''}),
      fNonMedKind:f.kind !== 'Missing medicine' && f.kind !== 'Samples',
      contributionNameSuggestions: (() => {
        const medications = ['Ozempic (semaglutide)','Wegovy (semaglutide)','Mounjaro (tirzepatide)','Zepbound (tirzepatide)','Trulicity (dulaglutide)','Jardiance (empagliflozin)','Farxiga (dapagliflozin)','Metformin','Lisinopril','Losartan','Amlodipine','Atorvastatin','Rosuvastatin','Gabapentin','Levothyroxine','Ibuprofen','Acetaminophen','Aspirin','Omeprazole','Pantoprazole','Furosemide','Hydrochlorothiazide','Insulin glargine','Albuterol','Prednisone','Amoxicillin','Vitamin D','Turmeric'];
        const lists = {
          'Missing medicine': MEDORDER.concat(medications),
          'Samples': MEDORDER.concat(medications),
          'Outside care': ['Primary care visit','Specialist visit','Urgent care visit','Emergency room visit','Hospital stay','Blood test','Urine test','X-ray','CT scan','MRI','Ultrasound','Echocardiogram','Physical therapy','Infusion','Injection','Surgery','Vaccination','Dialysis','Dental visit','Eye exam'],
          'Symptom': ['Pain','Headache','Dizziness','Fatigue','Nausea','Vomiting','Diarrhea','Constipation','Shortness of breath','Cough','Fever','Swelling','Rash','Itching','Chest pain','Palpitations','Numbness','Tingling','Weakness','Loss of appetite','Difficulty sleeping','Joint pain','Back pain','Abdominal pain'],
          'Why I stopped': ['Side effects','Too expensive','Insurance stopped covering it','Medication did not help','Doctor told me to stop','Finished treatment','Ran out','Forgot to take it','Difficulty swallowing','Could not get a refill','Concern about side effects','Symptoms improved','Other reason']
        };
        return [...new Set((lists[f.kind] || []).filter(x=>typeof x==='string' && x.trim()))].sort((a,b)=>a.localeCompare(b));
      })(),
      onContributionAddHistory:setF('addToHistory',true),
      contributionRequired: {
        name:!f.name.trim(), start:!f.start, stopMed:!f.stopMed,
        strength:!f.unknownInstructions&&!f.strength.trim(),
        qty:!f.unknownInstructions&&!medicineDetails(f).quantityValid,
        unit:!f.unknownInstructions&&!f.unit,
        customUnit:!f.unknownInstructions&&f.unit==='Other'&&!f.customUnit.trim(),
        frequency:!f.unknownInstructions&&!f.frequency&&!f.prn,
        customFrequency:!f.unknownInstructions&&f.frequency==='Other'&&!f.customFrequency.trim()&&!f.prn
      },
      contributionCustomUnit:f.unit==='Other', contributionCustomFrequency:f.frequency==='Other',
      contributionUnits:['','Tablet(s)','Capsule(s)','mL','Injection(s)','Drop(s)','Puff(s)','Unit(s)','Patch(es)','Application(s)','Packet(s)','Scoop(s)','Spray(s)','Suppository','Lozenge(s)','Other'].map(v=>({v,label:v||'Select dosage form / unit'})),
      contributionFrequencies:['','Once daily','Twice daily','Three times daily','Four times daily','Every 4 hours','Every 6 hours','Every 8 hours','Every 12 hours','Once weekly','Every other day','At bedtime','Every morning','With meals','Other'].map(v=>({v,label:v||'Select frequency'})),
      onContributionStrength:setF('strength'), onContributionQty:setF('qty'), onContributionUnit:setF('unit'), onContributionCustomUnit:setF('customUnit'), onContributionFrequency:setF('frequency'), onContributionCustomFrequency:setF('customFrequency'), onContributionPrn:setF('prn',true), onContributionUnknown:setF('unknownInstructions',true),
      contributionDoseSuggestions: ['Once daily','Twice daily','Three times daily','Four times daily','Once weekly','Every other day','As needed','At bedtime','Every morning','With meals'],
      contributionNoteOptions: (({'Missing medicine':[],'Samples':['Received samples from my doctor','Not filled at a pharmacy'],'Outside care':['Seen outside my usual health system','Results not available yet'],'Symptom':['Comes and goes','Getting worse','Getting better','Started after a medication change'],'Why I stopped':['Discussed with my doctor','Have not discussed with my doctor yet']})[f.kind] || []).map(label=>({label,pick:()=>this.setState({f:Object.assign({},this.state.f,{note:[this.state.f.note,label].filter(Boolean).join('. ')})})})),
      contributionCategories: [
        ...(formFor===noCardKey ? [['Missing condition','Health condition','care','+']] : []),
        ['Missing medicine','Missing medication','medicine','💊'],
        ['Samples','Doctor samples','samples','🎁'],
        ['Outside care','Outside care','care','🏥'],
        ['Symptom','A symptom','symptom','♥'],
        ['Why I stopped','Stopped medication','stopped','⏸']
      ].map(([value,label,theme,icon])=>({label,icon,theme,selected:String(f.kind===value),pick:()=>this.setState({f:Object.assign({},this.state.f,{kind:value})})})),
      contributionTheme:({'Missing condition':'care','Missing medicine':'medicine','Samples':'samples','Outside care':'care','Symptom':'symptom','Why I stopped':'stopped'})[f.kind]||'medicine',
      fStopKind: f.kind === 'Why I stopped', fMedKind: f.kind === 'Missing medicine' || f.kind === 'Samples', fWhatLabel: kindLbl[f.kind][0], fWhatPh: kindLbl[f.kind][1],
      onLink: setF('link'), onName: setF('name'), onDose: setF('dose'), onSource: setF('source'), onStart: setF('start'), onStop: setF('stop'),
      onOff: setF('off', true), onNote: setF('note'), onCode: setF('code'), onKind: setF('kind'), onStopMed: setF('stopMed'), onApprox: setF('approx', true),
      saveMed, savePat, saveCond, cancelForm: () => {
        const close=()=>this.setState({formFor:null,fErr:''});
        if(this.state.f.dirty)additions.discard(close);else close();
      },
      canAddCond: !P && !isBuild && formFor !== 'cond', showPatCondNote: P && !isBuild, condOpen: formFor === 'cond' && !P && !isBuild,
      openCond: () => this.setState({ formFor: 'cond', fErr: '', f: Object.assign({}, BLANK) }),
      fillNote:window.HTT_HEALTH_LINK?.fillNote,hasDetailFills:!!detailFills.length,
      conditionUpdates:d.conditionUpdates || [], hasConditionSource: !!d.sourceLines?.length, conditionLayout: d.sourceLines || d.isEvent || d.isLabPoint || d.isStudyDetail ? 'display:block; text-align:left; margin:3px 0; line-height:1.5;' : '', conditionRowLayout: d.sourceLines || d.isEvent || d.isLabPoint || d.isStudyDetail ? 'display:block;' : '', conditionSource: (d.sourceLines || []).map(([label,text])=>({label,text})), eventHeading:P && (d.isEvent ? 'Visit' : d.conditionUpdates || String(d.ref || '').startsWith('dx:') ? conditionChanges : ''), dTitle: d.t, dColor: d.c, dNote: d.n, dLines: (P&&dRef.startsWith('med:')?patientMedicationLines(d.l,d.sourceType):d.l).map(([k, v0, kind, meta, tone]) => {
        const v=k==='Source'?srcOrg(v0):P&&typeof v0==='string'?patientDate(v0):v0;
        const labels={'Timeline dose':'Dose','First fill':'First filled','Source':'Where this came from',
          'Estimated supply end (exclusive)':/^\d{4}-/.test(v0)?'Your supply should last until about':'Estimated end of supply'};
        const displayKey=P&&dRef.startsWith('med:')?(labels[k]||patientDate(k)):k;
        return { k:P&&typeof displayKey==='string'?displayKey.replace(/^(Fill|Dose) (\d{4}-\d\d-\d\d)$/,(_,label,date)=>label+' '+patientDate(date)):k,
        labStyle:d.isLabPoint?'lab-field lab-'+(kind||'detail'):'',
        labMeta:d.isLabPoint && meta, labTone:d.isLabPoint && tone || 'date', fills:k===fillAfter ? detailFills:[], v: P&&k==='Directions'&&dRef.startsWith('med:')?patientDirections(v):P && /^Dose|^Doses|^Sig/i.test(k) && typeof v === 'string' ? pfd(v) : v, groupingReason: d.sourceLines && k === 'Recorded' ? 'condition-update-date' : String(st.picked || '').startsWith('rel:') && k==='Why it is shown' ? 'grouping-reason' : '' };
      }),
      dIsEvent: !!d.isEvent, dFocus: () => { const e = ACUTE.find((x) => x.id === this.state.picked); if (e) focusOn(e, false); }, dBuildAround: () => { const e = ACUTE.find((x) => x.id === this.state.picked); if (e) focusOn(e, true); },
      dBuildLabel: T('Open in Build my view with nearby items', 'What changed around this visit?'),
      dHasRev: !!dRev, dRecord: dRev ? dRev.source : '', dHasP: !!(dRev && (dRev.pChoice || dRev.pComment)), dPatient: dRev ? (dRev.pChoice + ' ' + dRev.pComment).trim() : '',
      dRevText: dRev ? RVS[dRev.status].text : '', dRevStyle: dRev ? RVS[dRev.status].style : '', dRevTitle: dRev ? (P ? dRev.ptitle || dRev.title : dRev.title) : '', dScope: dRev ? scopeOf(dRev) : '',
      dOpenRev: () => this.setState({ revOpen: true, rTab: 'meds', sDet: null, mTab: 'meds', revFilter: 'all', revExp: dRev ? dRev.id : null }),
      dCanRespond: P && !(deceased && dRef?.startsWith('med:')) && !d.isLabPoint && !d.isStudyDetail && !!dRef && dRef.indexOf('rep:') !== 0 && dRef.indexOf('rel:') !== 0, respOpts, resp: st.resp, onRespComment: (e) => this.setState({ resp: Object.assign({}, this.state.resp, { comment: e.target.value }) }), sendResp, respSent: st.respSent === dRef && !!dRef,
      dCanRemove: !!d.rm, dRemove: () => this.setState({ added: setPid('added', added.filter((a) => a.id !== d.rm)), reports: setPid('reports', reports.filter((r) => r.id !== d.rm)), picked: null }),
      ...(() => { const nAns = pcounts.need, nConf = confirmCount, nExp = CONN0.filter((c) => connOf(c) === 'expired').length;
        const attentionState = entries => ({
          showReviewBanner: !P && !deceased, patientAttention: P && !deceased ? entries.filter(item=>!item.medication) : [],
          medicationAttention: P && !deceased ? entries.filter(item=>item.medication) : [], attItems: entries, attNone: !entries.length,
          attState: entries.length ? 'flagged' : 'clear',
          attIconPath: entries.length ? 'M12 7.5v6M12 16.5v.5' : 'M7.5 12l3 3 6-6'
        });
        const goTopic = (t) => () => { this.setState({ sTopic: t, sDet: null, rTab: 'meds', revOpen: false, mTab: 'meds' });  };
        const Y = 'background:var(--review-bg);color:var(--review-ink);border-color:var(--review-text)';
        const items = [nAns ? { act: 'Answer', label: nAns + (nAns === 1 ? ' question to answer' : ' questions to answer'), style: Y, go: () => { this.setState({ revOpen: true, rTab: 'meds', sDet: null, mTab: 'meds', revFilter: 'need' });  } } : null,
          nConf ? { medication:true, act: 'Review', label: nConf + (nConf === 1 ? ' medication to confirm' : ' medications to confirm'), style: Y, go: () => this.openMedicationReviewGuide() } : null,
          nExp ? { act: 'Sign in', label: nExp + (nExp === 1 ? ' record source to reconnect' : ' record sources to reconnect'), style: Y, go: goTopic('sources') } : null].filter(Boolean);
        if (!P) { const nRev = counts.open, nPt = Object.keys(DXA).length + Object.values(CONF).filter((c) => c && !/\((verified at med rec|checked with patient)\)/.test(c.by || '')).length + (reports || []).length, cItems = [nRev ? { act: 'Review', label: nRev + (nRev === 1 ? ' item needs review' : ' items need review'), go: () => { this.setState({ revOpen: true, rTab: 'meds', sDet: null, mTab: 'meds', revFilter: 'open' });  } } : null,
            nPt ? { act: 'See changes', label: nPt + (nPt === 1 ? ' patient-reported update' : ' patient-reported updates'), go: goTopic('changed') } : null,
            nExp ? { act: 'Details', label: nExp + (nExp === 1 ? ' data source unavailable' : ' data sources unavailable'), go: goTopic('sources') } : null].filter(Boolean);
          return { ...attentionState(cItems), attTitle: 'Clinical review', attEmptyText:'No review items flagged. Medication use may still require reconciliation.' }; }
        return { ...attentionState(items), attTitle: items.length ? 'Review your records' : 'Nothing needs your review right now', attEmptyText:'' }; })(),
      shareExpOpts, srcShow: true, srcActStyle: P && !recordSource ? 'display:flex' : 'display:none', srcCount: CONN0.length, srcExpN: CONN0.filter((c) => connOf(c) === 'expired').length, srcExpired: CONN0.filter((c) => connOf(c) === 'expired').length > 0,
      srcExpTxt: (() => { const n = CONN0.filter((c) => connOf(c) === 'expired').length; return n ? n + (n === 1 ? ' needs' : ' need') + ' you to sign in again' : ''; })(),
      floatingSourcesCount: peer?'2 connected sources':recordSource ? '1 connected source' : CONN0.length + (CONN0.length===1?' sample source':' sample sources'),
      floatingSourcesNote: peer?'Viewing '+recordSource.sourceName:recordSource?.loadExample?'Add a sample clinic in Connected records.':recordSource ? 'More connected records could give a fuller picture.' : 'Sample sources only. Connecting more records is a demonstration feature.',
      floatingSourcesUnavailable: unavailable.length + (unavailable.length === 1 ? ' record type unavailable' : ' record types unavailable'),
      loadNotice: unavailable.length ? "We couldn't load your " + missingNames(unavailable) + ". What you see may be incomplete. Select Refresh to try again." : '',
      floatingSourcesHasUnavailable: !!(recordSource?.unavailable?.length),
      floatingSourcesOpen: () => this.setState({sTopic:'sources',sDet:null,rTab:'meds',revOpen:false,mTab:'meds',medReviewGuide:false},()=>{
        const panel=document.getElementById('sidecard');
        panel?.querySelector('select')?.focus({preventScroll:true});
      }),
      openSources: () => this.setState({ noticeOpen:false, sTopic: 'sources', sDet: null, rTab: 'meds', revOpen: false, mTab: 'meds' }),
      connAddOpen: !!st.connAdd, toggleConnAdd: () => this.setState({ connAdd: !this.state.connAdd }),
      connList: host.pendingSample?[]:CONN0.map((c) => { const stt = connOf(c), setC = (v) => () => this.setState({ connSt: Object.assign({}, this.state.connSt, { [pid]: Object.assign({}, CST, { [c.id]: v }) }) });
        return { sourceClass:peer&&c.name===host.peer.record.sourceName?'clinic-source':'',name: c.name, type: c.type, gives: c.gives, upd: stt === 'ok' ? (P ? 'Last updated: ' : 'Last sync: ') + (CST[c.id] === 'ok' ? 'Just now' : c.upd) : stt === 'expired' ? (P ? 'Last updated: ' : 'Last successful sync: ') + c.upd : 'Not connected',
          isOk: stt === 'ok', isExp: stt === 'expired', isOff: stt === 'off', reconnect: recordSource ? () => { location.href = './launch.html'; } : setC('ok'), disconnect: recordSource ? window.HTT_SIGN_OUT : setC('off') }; })
    });
  }
}

window.HTT_MOUNT = function(tree) {
  // Reuse the card's contribution fields and actions when there is no card to attach them to.
  const findTemplate = (nodes, value) => {
    for (const node of nodes) {
      if (node.a?.value === value || node.a?.list === value) return node;
      const match = node.c && findTemplate(node.c, value);
      if (match) return match;
    }
  };
  const standalone = findTemplate(tree, '{{standaloneNotes}}');
  if (standalone) standalone.c = findTemplate(tree, '{{sec.patFormOpen}}').c;
  __dcMount(Component, tree, document.getElementById('app'));
};

// Keep keyboard navigation in the active sharing step, including after expiry.
(() => {
  const app = window.document?.getElementById?.('app');
  if (!app || !window.MutationObserver) return;
  let panel, opener, step, overflow;
  const hidden = [];
  function keyboard(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      panel.querySelector('.htt-sharing-header button').click();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = [...panel.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex]')]
      .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') &&
        !el.closest('[hidden],[inert],details:not([open]) > :not(summary)') &&
        getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden');
    const index = items.indexOf(document.activeElement);
    if (index < 0 || (event.shiftKey ? index === 0 : index === items.length - 1)) {
      event.preventDefault();
      items[event.shiftKey ? items.length - 1 : 0]?.focus();
    }
  }
  new MutationObserver(() => {
    if (!window.document) return;
    const next = document.getElementById('htt-sharing-dialog');
    if (panel && next !== panel) {
      panel.removeEventListener('keydown', keyboard);
      hidden.splice(0).forEach(el => el.removeAttribute('inert'));
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus();
      panel = step = null;
    }
    if (!next) return;
    if (!panel) {
      panel = next;
      opener = document.activeElement === document.body ? app.querySelector('.htt-header-share-button') : document.activeElement;
      overflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      for (let node = panel.parentElement; node && node !== document.body; node = node.parentElement) {
        for (const el of node.parentElement.children) {
          if (el !== node && !el.matches('script,style,dialog,[inert]')) {
            hidden.push(el);
            el.setAttribute('inert','');
          }
        }
      }
      panel.addEventListener('keydown', keyboard);
    }
    const title = panel.querySelector('#htt-share-title');
    if (title && title.textContent !== step) {
      step = title.textContent;
      panel.scrollTop = 0;
      (panel.querySelector('.flow-stage:not([hidden]) h3')||title).focus({preventScroll:true});
    }
  }).observe(app,{childList:true,subtree:true,characterData:true});
})();

// Patient stories use the same date interval and detail identifiers as the timeline.
(function(){
  if(typeof preact==="undefined")return;
  const h=preact.h;
  const div=(cls,...content)=>h('div',{class:cls},...content);
  const bold=text=>h('strong',{},text);
  const monthOf=date=>Number(date.slice(0,4))*12+Number(date.slice(5,7))-1;
  const dated=value=>/^\d{4}-(0[1-9]|1[0-2])(?:-|$)/.test(value||'');
  const lower=name=>name[0].toLowerCase()+name.slice(1);
  function prescriptions({condition,meds,parts,synthetic,open},inside,add){
    const orders=[];
    for(const med of meds){
      if(!med.links.some(link=>link.key===condition.key&&link.rel==='doc'))continue;
      for(const {resource:r} of med.sourceOrders||[]){
        const product=parts(r.medicationCodeableConcept?.text||r.medicationReference?.display||med.name);
        if(!dated(r.authoredOn)||r.reportedBoolean||r.reportedReference||['cancelled','entered-in-error','draft'].includes(r.status))continue;
        const segment=med.segs.find(s=>s[5]?.sourceType==='MedicationRequest'&&s[5].sourceOrderId===r.id);
        if(!segment)continue;
        const note=(r.note||[]).map(n=>n.text).join(' ');
        // Only use explicit dates in the teaching notes. Order status alone has no stop date.
        let stop='';
        if(synthetic&&r.status==='stopped'){
          const iso=note.match(/^(\d{4}-\d\d-\d\d): (?:Stopped|Replaced)/i);
          const last=note.match(/Last dose ([A-Z][a-z]+ \d{1,2}, \d{4}), before the planned switch/);
          if(iso)stop=iso[1];
          else if(last&&Number.isFinite(Date.parse(last[1]+' UTC')))stop=new Date(last[1]+' UTC').toISOString().slice(0,10);
        }
        orders.push({...product,r,note,stop,id:segment[0],day:r.authoredOn.slice(0,10),directions:segment[5].directionsChange});
      }
    }
    orders.sort((a,b)=>a.day.localeCompare(b.day));
    const previous=new Map(),starts=[],stops=orders.filter(x=>x.stop);
    for(const x of orders){
      const key=[x.name,x.formulation].join('|').toLowerCase();
      const old=previous.get(key);
      previous.set(key,x);
      if(!old){starts.push(x);continue;}
      const emit=text=>add(x.day,x.id,'medicine',bold(x.name),text);
      const dose=s=>s.match(/^([\d.]+)\s*([a-z]+)$/i);
      const a=dose(old.strength),b=dose(x.strength);
      if(a&&b&&a[2].toLowerCase()===b[2].toLowerCase()&&+a[1]!==+b[1]){
        emit(+a[1]<+b[1]?' dose increased':' dose lowered');
      }else if(x.directions){
        const sig=x.r.dosageInstruction?.[0]?.text||'';
        emit(/^Take 1 tablet twice daily\.?$/i.test(sig)?' changed to twice a day':' directions changed');
      }else if(old.r.status==='stopped'&&(/Restarted|resumed/i.test(x.note)||old.stop)){
        emit(' paused, then restarted');
      }
    }
    const grouped=new Map();
    for(const x of starts){
      const month=x.day.slice(0,7);
      const replaced=stops.find(o=>o.stop.startsWith(month)&&o.stop<=x.day&&inside(o.stop)&&inside(x.day)&&
        (o.note.toLowerCase().includes('switch to '+x.name.toLowerCase())||
         (/Replaced by/i.test(o.note)&&o.note.toLowerCase().includes(lower(x.name).split(' ')[0]))||
         x.r.priorPrescription?.reference==='MedicationRequest/'+o.r.id));
      if(replaced){
        stops.splice(stops.indexOf(replaced),1);
        add(x.day,x.id,'medicine','Switched from ',bold(lower(replaced.name)),' to ',bold(lower(x.name)));
      }else{
        if(!grouped.has(month))grouped.set(month,[]);
        grouped.get(month).push(x);
      }
    }
    for(const x of stops)add(x.stop,x.id,'medicine','Stopped ',bold(lower(x.name)));
    for(const group of grouped.values()){
      const visible=group.filter(x=>inside(x.day));
      if(!visible.length)continue;
      const verb=synthetic?'Started ':'Prescribed ';
      const first=visible[0];
      if(visible.length===1)add(first.day,first.id,'medicine',verb,bold(lower(first.name)));
      else add(first.day,null,'medicine',verb,...visible.flatMap((x,i)=>[
        i===0?'':i===visible.length-1?' and ':', ',
        h('button',{type:'button',class:'rs-drug',onClick:()=>open(x.id)},lower(x.name))
      ]));
    }
  }
  function story(model){
    const {condition:c,from,to,ML,visits,labs,labTitle}=model;
    const inside=d=>dated(d)&&(d.length===7?d>=from.slice(0,7):d.slice(0,10)>=from)&&d.slice(0,10)<=to;
    const events=[],rows=[];
    function add(day,id,kind,...content){
      if(inside(day))events.push({day,id,kind,content});
    }
    const records=(c.sourceRecords||[]).map(s=>s.resource);
    const first=records.flatMap(r=>[r.onsetDateTime,r.onsetPeriod?.start,r.recordedDate]).filter(dated).sort()[0];
    for(const visit of visits){
      if(!['hosp','er'].includes(visit.type)||visit.rel?.[c.key]?.[0]!=='doc')continue;
      const hospital=visit.type==='hosp';
      const nights=(Date.parse(visit.visitEnd?.slice(0,10))-Date.parse(visit.visitStart?.slice(0,10)))/86400000;
      add(visit.visitStart,visit.id,'stay',bold(hospital?'Hospital stay':'Emergency visit'),hospital&&nights>0?' · '+nights+(nights===1?' night':' nights'):'');
    }
    const stages=records.map(r=>{
      const summary=r.stage?.[0]?.summary;
      const text=summary?.text||summary?.coding?.[0]?.display||'';
      const level=text.match(/^NYHA class (IV|III|II|I)$/i)?.[1].toUpperCase();
      return {day:r.recordedDate,text:level?'Class '+level:text,level};
    }).filter(x=>x.text&&inside(x.day)).sort((a,b)=>a.day.localeCompare(b.day));
    const changes=[];
    for(let i=1;i<stages.length;i++){
      const prev=stages[i-1],next=stages[i];
      if(prev.text===next.text)continue;
      const rank=['I','II','III','IV'];
      const rated=prev.level&&next.level;
      const worse=rated&&rank.indexOf(next.level)>rank.indexOf(prev.level);
      const label=!rated?'Stage changed':worse?'Symptoms got worse':'Symptoms improved';
      changes.push((!rated?'Changed':worse?'Worse':'Improved')+' in '+ML(monthOf(next.day))+' ('+next.text+')');
      add(next.day,c.key+'-history-'+monthOf(next.day),!rated?'stage':worse?'bad':'good',label,
        h('span',{class:'rs-muted'},' ('+prev.text+' → '+(next.level||next.text)+')'));
    }
    let caution=false;
    for(const key of c.suggestedLabKeys||[]){
      const l=labs.find(x=>x.key===key);
      if(!l)continue;
      const vals=l.vals.filter(v=>inside(v[4])&&Number.isFinite(v[2])).sort((a,b)=>a[4].localeCompare(b[4]));
      if(!vals.length)continue;
      const last=vals.at(-1),start=vals[0],pair=vals.length>1&&!l.isolated&&(!l.noTrend||l.demoLine);
      if(vals.length>1&&l.noTrend)caution=true;
      const ef=/ejection fraction/i.test(l.name)||['10230-1','8807-0'].includes(l.code);
      const name=ef?'Pumping strength':/\bBNP\b|NT-?proBNP/i.test(l.name)?'Heart strain test':labTitle(l);
      const range=l.rangeIssue?'':l.lo!=null&&l.hi!=null?l.lo+'–'+l.hi:l.hi!=null?'≤ '+l.hi:l.lo!=null?'≥ '+l.lo:'';
      const unit=l.unit==='%'?'%':l.unit?' '+l.unit:'';
      const format=v=>v[2].toLocaleString('en-US',{maximumFractionDigits:15})+(range&&unit!=='%'?'':unit);
      const date=v=>ML(monthOf(v[4]));
      rows.push({label:name,ef,old:pair?format(start):'',value:format(last),
        direction:pair&&range?window.HTTMilestones.direction(l,start[2],last[2]):'',
        note:(pair?date(start)+' → ':'')+date(last)+(range?' · Normal: '+range+unit:'')});
    }
    rows.sort((a,b)=>Number(!!b.ef)-Number(!!a.ef));
    if(stages.length)rows.unshift({label:stages.at(-1).level?'Symptoms':'Stage',value:stages.at(-1).text,note:changes.join(' · ')});
    prescriptions(model,inside,add);
    events.sort((a,b)=>a.day.localeCompare(b.day));
    const years=[];
    if(events.length)for(let year=+from.slice(0,4);year<=+to.slice(0,4);year++)
      years.push({year,items:events.filter(x=>+x.day.slice(0,4)===year)});
    return {first:first?ML(monthOf(first)):'',rows,caution,years};
  }
  class StoryRange extends preact.Component{
    constructor(props){
      super(props);
      this.state={open:false,custom:false};
      this.dismiss=e=>{
        if(!this.state.open)return;
        if(e.type==='keydown'){if(e.key!=='Escape')return;this.trigger.focus();}
        else if(this.root.contains(e.target))return;
        this.setState({open:false});
      };
    }
    componentDidMount(){
      document.addEventListener('click',this.dismiss,true);
      document.addEventListener('keydown',this.dismiss,true);
    }
    componentWillUnmount(){
      document.removeEventListener('click',this.dismiss,true);
      document.removeEventListener('keydown',this.dismiss,true);
    }
    render({model:m,DatePicker},s){
      const labels=['Last year','Last 5 years','Last 10 years','All time','Custom dates…'];
      const current=m.active<0?4:m.active;
      return h('div',{class:'rs-range',ref:e=>this.root=e},
        div('rs-period',h('small',{},'◷ Time frame you picked'),bold(current===4?'Custom dates':labels[current]),' · ',m.period),
        h('button',{type:'button',class:'linkbtn rs-toggle',ref:e=>this.trigger=e,'aria-expanded':s.open,onClick:()=>this.setState({open:!s.open})},'Change'),
        s.open&&div('rs-menu',labels.map((label,i)=>h('button',{type:'button','aria-pressed':i===current,onClick:()=>{
          this.setState({open:false,custom:i===4},()=>this.trigger.focus({preventScroll:true}));
          if(i!==4)m.buttons[i].pick();
        }},label))),
        (s.custom||m.custom)&&div('rs-dates',['from','to'].map(side=>div('',side==='from'?'From':'To',
          h(DatePicker,{value:m[side],'aria-label':side==='from'?'Story from':'Story to',onInput:e=>m.setEndpoint(side,e.target.value)})))));
    }
  }
  window.HTTStory=function({model:m,DatePicker}){
    const {first,rows,caution,years}=story(m);
    const icons={stay:'✚',medicine:'●',good:'✓',bad:'▲',stage:'●'};
    return h('article',{class:'rs-story'},
      div('rs-heading',h('h2',{},m.condition.name),first&&h('small',{},'First mentioned in your records: ',bold(first))),
      m.intro&&div('rs-intro',h('h3',{},'What it is'),m.intro),
      h(StoryRange,{model:m,DatePicker,key:m.condition.key}),
      rows.length>0&&div('rs-summary',h('h3',{},'Where you are today'),rows.map(row=>{
        const tone=row.direction==='Closer to range'?'good':row.direction==='Farther from range'?'bad':'';
        return div('rs-row',div('rs-values',bold(row.label),div(tone,row.old&&h('span',{class:'rs-muted'},row.old,' → '),bold(row.value),
          tone&&h('span',{role:'img','aria-label':row.direction},tone==='good'?' ✓':' ▲'))),row.note&&h('small',{},row.note));
      })),
      caution&&h('small',{},'Some test details are missing, so these results may not be directly comparable.'),
      h('h3',{class:'rs-banner'},'What happened, year by year'),
      years.length?years.map(({year,items})=>div('rs-year',bold(year),div('rs-events',items.length?items.map(x=>
        h(x.id?'button':'div',x.id?{type:'button',class:'rs-event',onClick:()=>m.open(x.id)}:{class:'rs-event'},
          h('small',{},m.ML(monthOf(x.day)).slice(0,3)),
          h('span',{'aria-hidden':'true',class:'rs-icon '+x.kind},icons[x.kind]),h('span',{},x.content))):h('em',{},'No changes recorded')))):
        h('p',{},'Nothing changed for this condition in this time frame.'),
      h('small',{class:'rs-footer'},'Medication changes come from your prescriptions. Talk with your care team to understand how these changes are connected.'));
  };
})();
