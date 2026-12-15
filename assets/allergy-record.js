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
