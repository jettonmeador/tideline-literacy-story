/* =====================================================================
   Two centuries of learning to read · worksheet script
   Fills every number from data/literacy.csv (through literacy-core.js),
   draws the world chart, and switches between the student and the
   answer-key versions (?answers=1).
   ===================================================================== */
(function () {
  'use strict';
  const L = window.Literacy;
  L.fillNumbers(document);

  // ---------- Answer key version ----------
  const showAnswers = new URLSearchParams(location.search).get('answers') === '1';
  document.body.classList.toggle('show-answers', showAnswers);
  const toggle = document.getElementById('answers-toggle');
  toggle.textContent = showAnswers ? 'Hide answers' : 'Show answers';
  toggle.href = showAnswers ? 'worksheet.html' : 'worksheet.html?answers=1';
  document.getElementById('print-btn').textContent = showAnswers ? 'Print answer key' : 'Print worksheet';
  if (showAnswers) {
    document.getElementById('ws-kind').textContent = 'Answer key';
    document.title = 'Answer key · ' + document.title.replace('Student worksheet · ', '');
  }
  document.getElementById('print-btn').addEventListener('click', () => window.print());

  // ---------- Chart ----------
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('ws-chart');
  const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const world = L.world;
  const first = world[0].year, last = world[world.length - 1].year;
  const GAP_YEARS = 20; // same rule as the story: estimates further apart are joined with a dashed line
  const PRINT_WIDTH = 660; // about the width of a printed page's text column, in CSS pixels
  const PRINT_HEIGHT = 200; // short enough that the chart and Part A fit on page 1

  function draw(W, fixedH) {
    const H = fixedH || Math.round(Math.min(320, Math.max(220, W * 0.48)));
    const m = { top: 12, right: 16, bottom: 30, left: 40 };
    const pw = W - m.left - m.right, ph = H - m.top - m.bottom;
    const x = yr => m.left + (yr - first) / (last - first) * pw;
    const y = v => m.top + (1 - v / 100) * ph;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.aspectRatio = `${W} / ${H}`;
    svg.textContent = '';

    // Light gridlines every 10%, labels every 20%, to make reading values easier.
    for (let v = 0; v <= 100; v += 10) {
      el('line', { x1: m.left, x2: m.left + pw, y1: y(v), y2: y(v), class: v === 0 ? 'ws-chart__base' : 'ws-chart__grid' }, svg);
      if (v % 20 === 0) el('text', { x: m.left - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'ws-chart__tick' }, svg).textContent = v + '%';
    }
    // Year ticks are all years with a world estimate.
    const ticks = pw >= 420 ? [1820, 1870, 1900, 1950, 2000, last] : [1820, 1900, 1950, 2000];
    ticks.forEach(yr => {
      el('line', { x1: x(yr), x2: x(yr), y1: m.top, y2: y(0), class: 'ws-chart__grid' }, svg);
      el('text', { x: x(yr), y: y(0) + 18, 'text-anchor': yr === last ? 'end' : 'middle', class: 'ws-chart__tick' }, svg).textContent = String(yr);
    });
    let solid = '', dashed = '';
    for (let i = 1; i < world.length; i++) {
      const a = world[i - 1], b = world[i];
      const seg = `M${x(a.year)},${y(a.value)}L${x(b.year)},${y(b.value)}`;
      if (b.year - a.year > GAP_YEARS) dashed += seg; else solid += seg;
    }
    el('path', { d: solid, class: 'ws-chart__line' }, svg);
    el('path', { d: dashed, class: 'ws-chart__line ws-chart__line--gap' }, svg);
    world.forEach((p, i) => {
      const dense = i > 0 && i < world.length - 1 && p.year - world[i - 1].year <= 2 && world[i + 1].year - p.year <= 2;
      if (!dense) el('circle', { cx: x(p.year), cy: y(p.value), r: 3.5, class: 'ws-chart__dot' }, svg);
    });
  }

  let printing = false;
  const fit = () => { if (!printing) draw(Math.max(300, Math.round(svg.parentElement.clientWidth))); };
  new ResizeObserver(fit).observe(svg.parentElement);
  // Draw at page width for printing, then back to screen width.
  const toPrint = () => { printing = true; draw(PRINT_WIDTH, PRINT_HEIGHT); };
  const toScreen = () => { printing = false; fit(); };
  window.addEventListener('beforeprint', toPrint);
  window.addEventListener('afterprint', toScreen);
  const mq = window.matchMedia('print');
  if (mq.addEventListener) mq.addEventListener('change', e => (e.matches ? toPrint() : toScreen()));
  fit();
})();
