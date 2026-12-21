(() => {
  'use strict';
  const panel = document.querySelector('.welcome-picture');
  const image = panel.querySelector('object');
  const caption = panel.querySelector('span');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 899px)');
  const duration = 13.5;

  function setup() {
    const svg = image.contentDocument?.querySelector('svg#timeline');
    if (!svg || panel.hasAttribute('tabindex')) return;
    const all = selector => Array.from(svg.querySelectorAll(selector));
    const events = all('use[href="#visit"], use[href="#flag"]');
    const bars = all('.current, .stopped').map(el => [el, Number(el.getAttribute('width'))]);
    const lines = all('#paths path');
    const points = all('use[href="#dot"], use[href="#triangle"]');
    const cards = all('use[href="#sidebar-card"]');
    const details = [['dose', 2.8], ['note', 2.95], ['guide', 6.4]]
      .map(([id, start]) => [svg.querySelector('#' + id), start]);
    let elapsed = 0, previous, frame, visible = false, paused = false;

    function resize() {
      svg.setAttribute('viewBox', narrow.matches ? '0 0 652 580' : '0 0 918 696');
      svg.querySelector('#side').style.display = narrow.matches ? 'none' : '';
    }

    function draw(t) {
      function ease(start, length) {
        const v = Math.max(0, Math.min(1, (t - start) / length));
        return v * v * (3 - 2 * v);
      }
      // Fade only the animated data before restarting, keeping the chart in place.
      const opacity = 1 - ease(duration - 0.55, 0.55);
      events.forEach((el, i) => {
        const progress = ease([0.25, 0.04, 0.55, 0.88][i], 0.48);
        el.style.opacity = progress * opacity;
        el.setAttribute('transform', 'translate(0 ' + (-9 * (1 - progress)) + ')');
      });
      bars.forEach(([el, width], i) => {
        el.style.opacity = opacity;
        el.setAttribute('width', width * ease([1.65, 2.55, 1.86, 2, 2.18][i], 1.05));
      });
      details.forEach(([el, start]) => { el.style.opacity = opacity * ease(start, 0.55); });
      cards.forEach((el, i) => { el.style.opacity = 0.25 + 0.75 * opacity * ease(2.45 + i * 0.18, 0.6); });
      lines.forEach(el => {
        el.style.opacity = opacity;
        el.style.strokeDasharray = '430';
        el.style.strokeDashoffset = 430 * (1 - ease(4.05, 2.08));
      });
      points.forEach((el, i) => {
        el.style.opacity = opacity * ease(4.03 + (i % 7) * 0.298 + (i > 6 ? 0.17 : 0), 0.25);
      });
      const text = t < 1.65 ? 'A hospital stay' : t < 4 ? 'A change in medication' :
        t < 6.45 ? 'Test results over time' : 'See what changed around that visit';
      if (caption.textContent !== text) caption.textContent = text;
    }

    function tick(now) {
      const delta = Math.max(0, Math.min(0.1, (now - previous) / 1000));
      previous = now;
      elapsed = (elapsed + delta) % duration;
      draw(elapsed);
      frame = requestAnimationFrame(tick);
    }

    function updatePlayback() {
      cancelAnimationFrame(frame);
      const action = paused ? 'Resume' : 'Pause';
      panel.setAttribute('aria-label', action + ' sample heart failure timeline animation');
      panel.title = action + ' animation';
      if (visible && !paused) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    function reset() {
      paused = motion.matches;
      elapsed = paused ? 7 : 0;
      draw(elapsed);
      updatePlayback();
    }

    resize();
    narrow.addEventListener('change', resize);
    motion.addEventListener('change', reset);
    panel.setAttribute('role', 'button');
    panel.tabIndex = 0;
    panel.addEventListener('click', () => {
      paused = !paused;
      updatePlayback();
    });
    panel.addEventListener('keydown', event => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) panel.click();
      }
    });
    reset();
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.35;
      updatePlayback();
    }, {threshold: 0.35});
    observer.observe(panel);
  }

  if ('IntersectionObserver' in window) {
    image.addEventListener('load', setup);
    setup();
  }
})();
