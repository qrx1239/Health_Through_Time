// Only locally generated Composition narratives are printed. Never copy the
// interactive preview, the underlying chart, or arbitrary source XHTML.
(function () {
  'use strict';
  const clear = () => document.getElementById('htt-print-summary')?.remove();
  window.addEventListener('afterprint', clear);

  function append(parent, tag, text) {
    const child = document.createElement(tag);
    if (text) child.textContent = text;
    parent.append(child);
    return child;
  }

  function addCode(parent, expires) {
    const holder = document.getElementById('htt-health-qr');
    const bitmap = holder?.querySelector('canvas');
    const image = holder?.querySelector('img[src^="data:image/"]');
    if (!bitmap && !image) throw Error('QR code unavailable');
    const figure = append(parent, 'figure');
    if (image) {
      const copy = append(figure, 'img');
      copy.alt = 'SMART Health Link QR code';
      copy.src = image.src;
    } else {
      // cloneNode does not copy the bitmap of a canvas.
      const copy = append(figure, 'canvas');
      copy.width = bitmap.width;
      copy.height = bitmap.height;
      copy.getContext('2d').drawImage(bitmap, 0, 0);
    }
    append(figure, 'figcaption', 'Scan to view this summary');
    append(figure, 'p', 'A 6-digit passcode is required. The patient will tell you the code.');
    append(figure, 'p', 'Link expires ' + window.HTT_HEALTH_LINK.displayTime(expires * 1000));
  }

  window.HTT_PRINT_SUMMARY = function (identity, sections, retrievedAt, linked, expires) {
    clear();
    if (window.HTT_PRIVACY.ended || window.HTT_PRIVACY.expired || document.querySelector('dialog[open]')) return false;
    const paper = document.createElement('article');
    paper.id = 'htt-print-summary';
    append(paper, 'h1', 'Health Through Time™ – Selected health information');
    const birth = identity.birthDate?.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$2/$3/$1');
    append(paper, 'p', [identity.name, birth && 'Date of birth: ' + birth].filter(Boolean).join(' · '));
    if (expires && expires * 1000 > Date.now()) addCode(paper, expires);
    const content = linked || window.HTT_HEALTH_LINK.bundle(identity, sections, new Date().toISOString(), retrievedAt)
      .entry[0].resource.section;
    for (const section of content) {
      append(paper, 'h2', section.title);
      // The bundle generator escapes all patient text before assembling these elements.
      const body = append(paper, 'div');
      body.innerHTML = section.text.div;
    }
    append(paper, 'footer', "Printed copies can't be withdrawn. Synthetic demonstration only.");
    document.body.append(paper);
    return true;
  };
})();
