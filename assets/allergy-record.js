// Preserve clinical status separately from verification and patient review.
(function(root) {
  function read(r, label) {
    const codes = concept => (concept?.coding || []).map(c => c.code);
    const verification = codes(r.verificationStatus);
    if (verification.some(code => ['entered-in-error','refuted'].includes(code))) return null;
    const clinical = codes(r.clinicalStatus);
    const state = ['resolved','inactive','active'].find(code => clinical.includes(code));
    const past = state === 'resolved' || state === 'inactive';
    const certainty = verification.includes('unconfirmed') ? 'Unconfirmed'
      : verification.includes('confirmed') ? 'Confirmed in record' : 'Verification not recorded';
    const kind = r.type === 'intolerance' ? 'Intolerance' : r.type === 'allergy' ? 'Allergy' : 'Type not recorded';
    const status = state ? state[0].toUpperCase()+state.slice(1) : 'Status not recorded';
    // Negative SNOMED assertions are record statements, never allergens.
    const negatives = {'716186003':'No known allergies','409137002':'No known drug allergies','429625007':'No known food allergies','428607008':'No known environmental allergies'};
    const marker = (r.code?.coding || []).find(c=>c.system==='http://snomed.info/sct' && Object.hasOwn(negatives,c.code));
    const explicit = marker ? negatives[marker.code] : Object.values(negatives).find(text =>
      (r.code?.text || '').trim().toLowerCase()===text.toLowerCase());
    if (explicit) return {negative:explicit,past,status,certainty,when:r.recordedDate};
    const reaction = (r.reaction || []).map(event => {
      const signs = (event.manifestation || []).map(c => label(c)).join(', ');
      return event.severity ? (signs || 'Reaction not recorded')+' ('+event.severity+')' : signs;
    }).filter(Boolean).join('; ');
    return {id:r.id, name:label(r.code) || 'Name not recorded', kind, status, certainty, past,
      reaction, src:'fhir', by:r.recorder?.display || 'Medical record', when:r.recordedDate || 'Date not supplied'};
  }
  if (typeof module !== 'undefined' && module.exports) module.exports=read;
  else root.HTT_ALLERGY=read;
})(globalThis);
