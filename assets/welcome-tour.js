(() => {
  'use strict';
  const tour = document.querySelector('#how-it-works'),
    cards = [...tour.querySelectorAll('.step')],
    reduce = matchMedia('(prefers-reduced-motion: reduce)'),
    durations = [5, 5, 8],
    q = document.querySelector('#demo-finalq').textContent;
  tour.querySelector('h2 button').addEventListener('click', () => {
    const bounds = tour.querySelector('.tour-overview').getBoundingClientRect();
    window.scrollTo({
      top: window.scrollY + bounds.top - Math.max(12, (window.innerHeight - bounds.height) / 2),
      behavior: reduce.matches ? 'instant' : 'smooth',
    });
  });
  const pick = (id) => tour.querySelector('#demo-' + id);
  const show = (id, v) => (pick(id).style.opacity = v);
  function paint(i, t) {
    let f = (start, length = 0.5) => {
      let x = Math.max(0, Math.min(1, (t - start) / length));
      return x * x * (3 - 2 * x);
    };
    if (i === 0) {
      show('visitmark', f(0.5));
      let line = pick('trendline');
      line.style.strokeDasharray = '100';
      line.style.strokeDashoffset = 100 * (1 - f(0.6, 3.3));
      for (let id of ['val2', 'dot2']) show(id, f(1.52, 0.32));
      for (let id of ['val3', 'dot3']) show(id, f(3.55, 0.35));
    } else if (i === 1) {
      show('second', f(0.7));
      pick('second').style.transform = 'translateY(' + (1 - f(0.7)) * 8 + 'px)';
      show('flagreview', f(1.8));
      show('diff', f(2.5));
      pick('diff').style.transform = 'translateY(' + (1 - f(2.5)) * 9 + 'px)';
      pick('second').style.background = 'rgba(252,226,167,' + 0.4 * (f(1.4) - f(2.9)) + ')';
    } else {
      let count = Math.max(0, Math.min(q.length, Math.floor(((t - 0.2) / 2.55) * q.length)));
      pick('qtext').textContent = q.slice(0, count) + (count < q.length ? '│' : '');
      show('saved', f(3.4, 0.25));
      pick('save').style.transform = 'scale(' + (1 - 0.05 * (f(3.16, 0.12) - f(3.32, 0.12))) + ')';
      show('review', f(4.5, 0.35));
      pick('qhead').textContent = t < 4.7 ? 'Questions for my next visit' : 'Share my health information';
      pick('include').classList.toggle('off', t < 5.85);
      show('finalq', f(5.9, 0.4));
      show('tap', f(2.9, 0.24) - f(3.35, 0.31) + f(5.36, 0.28) - f(5.9, 0.29));
      pick('tap').style.left = t < 4 ? '35%' : '7%';
      pick('tap').style.top = t < 4 ? '66%' : '54%';
    }
  }
  let active = -1,
    frame,
    last,
    t = 0,
    auto = true,
    playing = false;
  const icons = {
    Play: 'M6 3L21 12 6 21Z',
    Resume: 'M6 3L21 12 6 21Z',
    Pause: 'M5 4h5v16H5zM14 4h5v16h-5z',
    Replay: 'M3 4v8h8L8 9a6 6 0 1 1-1 7H3a10 10 0 1 0 2-10Z',
  };
  function status(i, action) {
    const c = cards[i];
    c.querySelector('.hint').textContent = action;
    c.querySelector('.badge').innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="' + icons[action] + '"/></svg>';
    c.setAttribute(
      'aria-label',
      action + ' · ' + c.querySelector('.title').textContent + '. ' + c.querySelector('.desc').textContent,
    );
  }
  function start(i, resume = false) {
    cancelAnimationFrame(frame);
    if (active !== -1 && i !== active) {
      paint(active, durations[active]);
      status(active, 'Replay');
      cards[active].style.setProperty('--progress', '0%');
    }
    active = i;
    played.add(i);
    if (!resume) t = 0;
    last = performance.now();
    playing = true;
    status(i, 'Pause');
    frame = requestAnimationFrame(tick);
  }
  function pause() {
    cancelAnimationFrame(frame);
    playing = false;
    if (active >= 0) status(active, 'Resume');
  }
  function tick(now) {
    t += Math.min(0.12, Math.max(0, (now - last) / 1000));
    last = now;
    paint(active, t);
    cards[active].style.setProperty('--progress', Math.min(100, (t / durations[active]) * 100) + '%');
    if (t < durations[active]) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const i = active;
    status(i, 'Replay');
    cards[i].style.setProperty('--progress', '0%');
    active = -1;
    playing = false;
    if (auto && i < 2 && visible.has(i + 1) && !played.has(i + 1)) start(i + 1);
  }
  const visible = new Set(),
    played = new Set();
  function init() {
    cancelAnimationFrame(frame);
    active = -1;
    playing = false;
    auto = !reduce.matches;
    played.clear();
    cards.forEach((c, i) => {
      paint(i, i === 2 && !reduce.matches ? 2.9 : durations[i]);
      status(i, 'Play');
      c.style.setProperty('--progress', '0%');
    });
  }
  init();
  reduce.addEventListener?.('change', init);
  cards.forEach(
    (c, i) =>
      (c.onclick = () => {
        auto = false;
        if (active === i && playing) pause();
        else start(i, active === i);
      }),
  );
  if (!window.IntersectionObserver) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const i = cards.indexOf(entry.target);
        if (entry.intersectionRatio >= 0.5) visible.add(i);
        else visible.delete(i);
      }
      if (playing && !visible.has(active)) pause();
      if (auto && !playing && active >= 0 && visible.has(active)) start(active, true);
      else if (auto && !playing) {
        const next = [...visible].sort().find((i) => !played.has(i));
        if (next != null) start(next);
      }
    },
    { threshold: [0, 0.5] },
  );
  cards.forEach((c) => observer.observe(c));
})();
