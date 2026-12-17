/* =====================================================================
   Two centuries of learning to read · story script
   Plain SVG, no libraries. Every number shown comes from
   data/literacy.csv (loaded as data/literacy.js, read by literacy-core.js).
   ===================================================================== */
(function () {
  'use strict';

  // ---------- Data (shared with the worksheet: literacy-core.js) ----------
  const { series, world, countries, WORLD, point, fmt, pct } = window.Literacy;
  window.Literacy.fillNumbers(document);

  // ---------- Motion ----------
  const cssMs = name => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const n = parseFloat(v);
    if (!isFinite(n)) return 0;
    return v.endsWith('ms') ? n : n * 1000;
  };

  // ---------- Story states ----------
  const GAP_YEARS = 20; // estimates further apart than this are joined with a dashed line
  const firstYear = world[0].year, lastYear = world[world.length - 1].year;
  // A country's estimates are "old" when the latest is more than 20 years before the world's latest:
  // the same gap that makes a dashed line.
  const OLD_GAP = 20;
  function coverage(c) {
    const pts = series.get(c), first = pts[0].year, last = pts[pts.length - 1].year;
    return { n: pts.length, first, last, one: pts.length === 1, old: last < lastYear - OLD_GAP };
  }

  const COMPARE = { highlight: 'India', others: ['Italy', 'Mexico'] };
  const explore = { picked: ['Brazil'], highlight: 'Brazil' };

  function stateFor(step) {
    switch (step) {
      case 1: return { step, extent: firstYear, worldLabel: 'point', notes: false, highlight: null, others: [] };
      case 2: return { step, extent: 1900, worldLabel: 'point', notes: false, highlight: null, others: [] };
      case 3: return { step, extent: lastYear, worldLabel: 'gutter', notes: true, highlight: null, others: [] };
      case 4: return { step, extent: lastYear, worldLabel: 'gutter', notes: false, highlight: COMPARE.highlight, others: COMPARE.others };
      default: {
        const hl = explore.picked.includes(explore.highlight) ? explore.highlight : (explore.picked[0] || null);
        return { step: 5, extent: lastYear, worldLabel: 'gutter', notes: false, highlight: hl, others: explore.picked.filter(c => c !== hl) };
      }
    }
  }

  const NOTES = [
    // below: the note hangs under the point and reads to the right (used where the line above is busy).
    { year: 1930, lines: ['1920 to 1930', 'A pause: ' + pct(WORLD, 1920) + ' to ' + pct(WORLD, 1930)] },
    { year: 1950, below: true, lines: ['1950: ' + pct(WORLD, 1950), 'A dip to question'] },
    { year: 1975, lines: ['1975: ' + pct(WORLD, 1975), 'A clear majority'] }
  ];

  function rangeText(entity) {
    const pts = series.get(entity);
    const a = pts[0], b = pts[pts.length - 1];
    if (pts.length === 1) return `${fmt(a.value)}% in ${a.year}`;
    return `from ${fmt(a.value)}% in ${a.year} to ${fmt(b.value)}% in ${b.year}`;
  }

  function summaryFor(s) {
    switch (s.step) {
      case 1: return `In ${firstYear}, an estimated ${pct(WORLD, firstYear)} of the world’s adults could read and write.`;
      case 2: return `World adult literacy rose slowly, from ${pct(WORLD, firstYear)} in ${firstYear} to ${pct(WORLD, 1900)} in 1900.`;
      case 3: return `World adult literacy climbed from ${pct(WORLD, 1900)} in 1900 to ${pct(WORLD, lastYear)} in ${lastYear}, with a pause between 1920 and 1930, a dip from ${pct(WORLD, 1940)} in 1940 to ${pct(WORLD, 1950)} in 1950 that may reflect changes in counting, and ${pct(WORLD, 1975)} by 1975.`;
      case 4: return `India (highlighted) rose from ${pct('India', 1901)} in 1901 to ${pct('India', 2024)} in 2024, Mexico from ${pct('Mexico', 1900)} in 1900 to ${pct('Mexico', 2024)} in 2024 and Italy from ${pct('Italy', 1901)} in 1901 to ${pct('Italy', 2019)} in 2019, while the world reached ${pct(WORLD, lastYear)} in ${lastYear}.`;
      default: {
        const parts = [];
        const caveat = c => { const k = coverage(c); return k.one ? ' (its only estimate)' : k.old ? ' (its latest estimate)' : ''; };
        if (s.highlight) parts.push(`${s.highlight} (highlighted) ${rangeText(s.highlight)}${caveat(s.highlight)}`);
        s.others.forEach(c => parts.push(`${c} ${rangeText(c)}${caveat(c)}`));
        const w = `the world line, ${rangeText(WORLD)}`;
        if (!parts.length) return `The chart shows ${w}. Pick a country to compare.`;
        return `The chart shows ${w}, with ${parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]}.`;
      }
    }
  }

  // ---------- SVG helpers ----------
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('chart-svg');
  const chartBox = document.getElementById('chart');
  function el(name, attrs, parent) {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function wrap(text, max) {
    const words = text.split(' '), lines = [];
    let cur = '';
    words.forEach(w => {
      if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w; }
      else cur = cur ? cur + ' ' + w : w;
    });
    if (cur) lines.push(cur);
    return lines;
  }

  let current = null;     // current state
  let drawnExtent = null; // year the world line is drawn to
  let anim = null;

  function render(s, animate) {
    const W = chartBox.clientWidth, H = chartBox.clientHeight;
    if (W < 10 || H < 10) return;
    const narrow = W < 520;
    const m = { top: 18, right: narrow ? 104 : 136, bottom: 30, left: narrow ? 38 : 44 };
    const pw = W - m.left - m.right, ph = H - m.top - m.bottom;
    const x = yr => m.left + (yr - firstYear) / (lastYear - firstYear) * pw;
    const y = v => m.top + (1 - v / 100) * ph;
    const lineH = narrow ? 14 : 16;

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.textContent = '';

    // Axes
    const axes = el('g', {}, svg);
    [0, 25, 50, 75, 100].forEach(v => {
      el('line', { x1: m.left, x2: m.left + pw, y1: y(v), y2: y(v), class: v === 0 ? 'chart-baseline' : 'chart-grid' }, axes);
      const t = el('text', { x: m.left - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'chart-tick' }, axes);
      t.textContent = v + '%';
    });
    (pw < 260 ? [1820, 1900, 1950, 2000] : [1820, 1870, 1900, 1950, 2000]).forEach(yr => {
      el('line', { x1: x(yr), x2: x(yr), y1: y(0), y2: y(0) + 5, class: 'chart-baseline' }, axes);
      const t = el('text', { x: x(yr), y: y(0) + 20, 'text-anchor': 'middle', class: 'chart-tick' }, axes);
      t.textContent = String(yr);
    });

    // Draw one series: solid and dashed paths, a dot at every estimate.
    function drawSeries(pts, kind, parent) {
      const g = el('g', { class: 'chart-layer' }, parent);
      let solid = '', dashed = '';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const seg = `M${x(a.year)},${y(a.value)}L${x(b.year)},${y(b.value)}`;
        if (b.year - a.year > GAP_YEARS) dashed += seg; else solid += seg;
      }
      const cls = kind === 'main' ? 'chart-main' : kind === 'highlight' ? 'chart-highlight' : 'chart-other';
      if (solid) el('path', { d: solid, class: cls }, g);
      if (dashed) el('path', { d: dashed, class: cls + ' chart-gap' }, g);
      const r = kind === 'main' ? 3.5 : kind === 'highlight' ? 3 : 2.5;
      // A dot marks each estimate, except inside runs of yearly estimates, where dots would blur into the line.
      pts.forEach((p, i) => {
        const dense = i > 0 && i < pts.length - 1 && p.year - pts[i - 1].year <= 2 && pts[i + 1].year - p.year <= 2;
        const c = el('circle', { cx: x(p.year), cy: y(p.value), r, class: 'chart-dot--' + kind }, g);
        if (dense) c.setAttribute('visibility', 'hidden');
      });
      return g;
    }

    const plot = el('g', {}, svg);
    const labels = []; // gutter labels: { name, value, year, kind, px, py }

    // Comparison series (behind the world line), then highlight (on top).
    s.others.forEach(c => {
      const pts = series.get(c);
      drawSeries(pts, 'other', plot);
      const last = pts[pts.length - 1];
      labels.push({ name: c, p: last, kind: 'other' });
    });

    // World line, revealed with a clip so it can draw itself forward.
    const clipId = 'world-clip';
    const defs = el('defs', {}, svg);
    const clip = el('clipPath', { id: clipId }, defs);
    const clipRect = el('rect', { x: 0, y: 0, height: H, width: 0 }, clip);
    // Only the line is clipped; dots show once the line reaches their year.
    const worldG = el('g', {}, plot);
    drawSeries(world, 'main', worldG);
    const worldLines = [...worldG.querySelectorAll('path')];
    const worldDots = [...worldG.querySelectorAll('circle')];
    worldLines.forEach(pth => pth.setAttribute('clip-path', `url(#${clipId})`));
    const setClip = yr => {
      clipRect.setAttribute('width', Math.max(0, x(yr)));
      worldDots.forEach((d, i) => { d.style.display = world[i].year <= yr + 1e-6 ? '' : 'none'; });
    };

    if (s.highlight) {
      const pts = series.get(s.highlight);
      const g = drawSeries(pts, 'highlight', plot);
      const last = pts[pts.length - 1];
      el('circle', { cx: x(last.year), cy: y(last.value), r: 6.5, class: 'chart-marker' }, g);
      labels.push({ name: s.highlight, p: last, kind: 'highlight' });
    }

    // Labels and notes appear once the line has finished drawing.
    const over = el('g', { class: 'chart-layer' }, svg);

    if (s.worldLabel === 'point') {
      const p = world.find(d => d.year === s.extent);
      const tx = x(p.year) + 12, ty = y(p.value) - 6;
      const t = el('text', { x: tx, y: ty, class: 'chart-label chart-label--main chart-halo' }, over);
      el('tspan', { x: tx }, t).textContent = `World, ${p.year}`;
      const v = el('tspan', { x: tx, dy: lineH + 2, class: 'chart-label__value' }, t);
      v.textContent = fmt(p.value) + '%';
    } else {
      const last = world.filter(d => d.year <= s.extent).pop();
      labels.push({ name: WORLD, p: last, kind: 'main' });
    }

    if (s.notes) {
      NOTES.forEach(n => {
        const p = world.find(d => d.year === n.year);
        const px = x(p.year), py = y(p.value);
        const lift = narrow ? 14 : 22;
        const end = n.below ? py + lift : py - lift;
        el('line', { x1: px, x2: px, y1: n.below ? py + 6 : py - 6, y2: end, class: 'chart-note-line' }, over);
        el('circle', { cx: px, cy: py, r: 6, class: 'chart-note-dot' }, over);
        const ty = n.below ? end + lineH : end - 4 - (n.lines.length - 1) * (lineH - 1);
        const t = el('text', { x: px, y: ty, 'text-anchor': n.below ? 'start' : 'end', class: 'chart-note chart-halo' }, over);
        n.lines.forEach((ln, i) => {
          const sp = el('tspan', { x: px, dy: i ? lineH - 1 : 0, class: i ? '' : 'chart-note__year' }, t);
          sp.textContent = ln;
        });
        // Keep the note clear of the y-axis labels on narrow charts: slide it right if it would cross them.
        const over_ = x(firstYear) + 4 - t.getBBox().x;
        if (over_ > 0) [t, ...t.children].forEach(node => node.setAttribute('x', px + over_));
      });
    }

    // Gutter labels: name and latest value, nudged apart, joined by leader lines.
    if (labels.length) {
      const maxChars = narrow ? 13 : 16;
      labels.forEach(l => {
        l.lines = wrap(l.name, maxChars);
        l.h = (l.lines.length + 1) * lineH;
        l.want = y(l.p.value) - lineH / 2; // centre first line on the point
      });
      labels.sort((a, b) => a.want - b.want);
      const gapPx = 6;
      let cursor = -Infinity;
      labels.forEach(l => { l.top = Math.max(l.want, cursor); cursor = l.top + l.h + gapPx; });
      const maxBottom = m.top + ph + 4;
      for (let i = labels.length - 1; i >= 0; i--) {
        const limit = i === labels.length - 1 ? maxBottom : labels[i + 1].top - gapPx;
        if (labels[i].top + labels[i].h > limit) labels[i].top = limit - labels[i].h;
      }
      const gx = m.left + pw + 14;
      labels.forEach(l => {
        const px = x(l.p.year), py = y(l.p.value);
        const ly = l.top + lineH / 2;
        el('path', { d: `M${px + 6},${py}L${gx - 10},${py}L${gx - 4},${ly}`, class: 'chart-leader', fill: 'none' }, over);
        const t = el('text', { x: gx, y: l.top + lineH - 3, class: 'chart-label chart-label--' + l.kind }, over);
        l.lines.forEach((ln, i) => { el('tspan', { x: gx, dy: i ? lineH : 0 }, t).textContent = ln; });
        const v = el('tspan', { x: gx, dy: lineH, class: 'chart-label__value' }, t);
        v.textContent = `${fmt(l.p.value)}% in ${l.p.year}`;
      });
    }

    // Points the reader can hover, tap or step through with the arrow keys.
    const hitSeries = [{ name: WORLD, kind: 'main', pts: world.filter(d => d.year <= s.extent) }];
    if (s.highlight) hitSeries.push({ name: s.highlight, kind: 'highlight', pts: series.get(s.highlight) });
    s.others.forEach(c => hitSeries.push({ name: c, kind: 'other', pts: series.get(c) }));
    readout.setScene(hitSeries.map(h => ({ ...h, pts: h.pts.map(p => ({ year: p.year, value: p.value, cx: x(p.year), cy: y(p.value) })) })), W, H);

    // The running animation (if any) always draws into the latest SVG.
    live.setClip = setClip;
    live.over = over;
    fadeIn(plot, true);

    // A redraw without animation (a resize, say) lets a running animation finish.
    if (!animate && anim) {
      setClip(drawnExtent);
      over.style.opacity = '0';
      return;
    }
    // Animate the world line from where it was to where it should be.
    if (anim) { cancelAnimationFrame(anim); anim = null; }
    const from = drawnExtent == null ? s.extent : drawnExtent;
    const dur = animate ? cssMs('--tl-duration-scene') : 0;
    if (!dur || from === s.extent) {
      setClip(s.extent);
      drawnExtent = s.extent;
      over.style.opacity = '1';
      return;
    }
    over.style.opacity = '0';
    const t0 = performance.now();
    const ease = t => 1 - Math.pow(1 - t, 3);
    const tick = now => {
      const t = Math.min(1, (now - t0) / dur);
      drawnExtent = from + (s.extent - from) * ease(t);
      live.setClip(drawnExtent);
      if (t < 1) anim = requestAnimationFrame(tick);
      else { drawnExtent = s.extent; anim = null; live.over.style.opacity = '1'; }
    };
    anim = requestAnimationFrame(tick);
  }
  const live = { setClip: null, over: null };

  // New comparison layers fade in (a fade is kept under reduced motion).
  let lastLayerKey = '';
  function fadeIn(g) {
    const key = current ? [current.highlight, ...current.others].join('|') : '';
    if (key === lastLayerKey) return;
    lastLayerKey = key;
    g.querySelectorAll(':scope > .chart-layer').forEach(layer => {
      layer.style.opacity = '0';
      requestAnimationFrame(() => requestAnimationFrame(() => { layer.style.opacity = '1'; }));
    });
  }

  // ---------- Exact values: hover, tap or arrow keys ----------
  const readout = (function () {
    const tip = document.getElementById('chart-tip');
    const live = document.getElementById('chart-readout');
    let scene = [], size = [0, 0], active = null; // active = { si, pi }

    const find = (name, year) => {
      for (let si = 0; si < scene.length; si++) {
        if (scene[si].name !== name) continue;
        const pi = scene[si].pts.findIndex(p => p.year === year);
        if (pi > -1) return { si, pi };
      }
      return null;
    };
    function textFor(a) {
      const sr = scene[a.si], p = sr.pts[a.pi];
      return { title: `${sr.name}, ${p.year}`, body: `${fmt(p.value, 1)}% of adults could read and write` };
    }
    function draw(announce) {
      svg.querySelectorAll('.chart-focus').forEach(n => n.remove());
      if (!active) { tip.hidden = true; return; }
      const sr = scene[active.si], p = sr.pts[active.pi];
      el('circle', { cx: p.cx, cy: p.cy, r: 8, class: 'chart-focus' }, svg);
      const t = textFor(active);
      tip.textContent = '';
      const b = document.createElement('strong'); b.textContent = t.title;
      const v = document.createElement('span'); v.textContent = t.body;
      tip.append(b, v);
      tip.hidden = false;
      // Sit above the point; flip below near the top and to the left near the right edge.
      const tw = tip.offsetWidth, th = tip.offsetHeight, gap = 14;
      let left = p.cx - tw / 2, top = p.cy - th - gap;
      if (top < 0) top = p.cy + gap;
      left = Math.max(0, Math.min(size[0] - tw, left));
      tip.style.left = left + 'px'; tip.style.top = top + 'px';
      if (announce) live.textContent = `${t.title}: ${t.body}.`;
    }
    function nearest(px, py, reach) {
      let best = null, bd = reach * reach;
      scene.forEach((sr, si) => sr.pts.forEach((p, pi) => {
        const d = (p.cx - px) ** 2 + (p.cy - py) ** 2;
        if (d <= bd) { bd = d; best = { si, pi }; }
      }));
      return best;
    }
    function fromPointer(e) {
      const r = chartBox.getBoundingClientRect();
      const hit = nearest(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'mouse' ? 24 : 36);
      active = hit;
      draw(false);
    }
    chartBox.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') fromPointer(e); });
    chartBox.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') fromPointer(e); });
    chartBox.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && document.activeElement !== chartBox) { active = null; draw(false); } });
    document.addEventListener('pointerdown', e => { if (!chartBox.contains(e.target) && active) { active = null; draw(false); } });

    chartBox.addEventListener('focus', () => {
      if (!active && scene.length) active = { si: 0, pi: scene[0].pts.length - 1 };
      draw(true);
    });
    chartBox.addEventListener('blur', () => { active = null; draw(false); });
    chartBox.addEventListener('keydown', e => {
      if (!scene.length) return;
      if (!active) active = { si: 0, pi: scene[0].pts.length - 1 };
      let { si, pi } = active;
      const sr = scene[si];
      switch (e.key) {
        case 'ArrowLeft': pi = Math.max(0, pi - 1); break;
        case 'ArrowRight': pi = Math.min(sr.pts.length - 1, pi + 1); break;
        case 'Home': pi = 0; break;
        case 'End': pi = sr.pts.length - 1; break;
        case 'ArrowUp': case 'ArrowDown': {
          // Move to another line, keeping the nearest year.
          si = (si + (e.key === 'ArrowDown' ? 1 : scene.length - 1)) % scene.length;
          const yr = sr.pts[pi].year, pts = scene[si].pts;
          pi = pts.reduce((b, p, i) => Math.abs(p.year - yr) < Math.abs(pts[b].year - yr) ? i : b, 0);
          break;
        }
        case 'Escape': active = null; draw(false); return;
        default: return;
      }
      e.preventDefault();
      active = { si, pi };
      draw(true);
    });

    return {
      setScene(next, W, H) {
        // Keep the chosen dot through a resize, but not when the lines on the chart change.
        const names = list => list.map(sr => sr.name).join('|');
        const same = names(scene) === names(next.filter(sr => sr.pts.length));
        const keep = same && active && scene[active.si] ? { name: scene[active.si].name, year: scene[active.si].pts[active.pi].year } : null;
        scene = next.filter(sr => sr.pts.length); size = [W, H];
        active = keep ? find(keep.name, keep.year) : null;
        draw(false);
      }
    };
  })();

  // ---------- Summary and table ----------
  const summaryEl = document.getElementById('chart-summary');
  const tableEl = document.getElementById('data-table');
  const tableBtn = document.getElementById('table-toggle');
  const tablePanel = document.getElementById('table-panel');

  function renderTable(s) {
    const rows = [];
    const add = (name, pts) => pts.forEach(p => rows.push([name, p.year, p.value]));
    add(WORLD, world.filter(d => d.year <= s.extent));
    if (s.highlight) add(s.highlight, series.get(s.highlight));
    s.others.forEach(c => add(c, series.get(c)));
    tableEl.textContent = '';
    const cap = tableEl.createCaption();
    cap.textContent = 'Data in this view: share of adults who can read and write (%), rounded to one decimal place';
    const thead = tableEl.createTHead().insertRow();
    ['Country or region', 'Year', 'Share (%)'].forEach((h, i) => {
      const th = document.createElement('th'); th.scope = 'col'; th.textContent = h;
      if (i) th.className = 'is-num';
      thead.appendChild(th);
    });
    const tb = tableEl.createTBody();
    rows.forEach(([n, yr, v]) => {
      const tr = tb.insertRow();
      const th = document.createElement('th'); th.scope = 'row'; th.textContent = n; tr.appendChild(th);
      const c1 = tr.insertCell(); c1.textContent = yr; c1.className = 'is-num';
      const c2 = tr.insertCell(); c2.textContent = fmt(v, 1); c2.className = 'is-num';
    });
  }

  tableBtn.addEventListener('click', () => {
    const open = tableBtn.getAttribute('aria-expanded') === 'true';
    tableBtn.setAttribute('aria-expanded', String(!open));
    tableBtn.textContent = open ? 'Show table' : 'Hide table';
    tablePanel.hidden = open;
    tableBtn.closest('figure').classList.toggle('is-table-open', !open);
    if (!open) tablePanel.setAttribute('tabindex', '0');
  });

  function apply(step, animate) {
    const s = stateFor(step);
    current = s;
    render(s, animate);
    const text = summaryFor(s);
    if (summaryEl.textContent !== text) summaryEl.textContent = text;
    renderTable(s);
    document.querySelectorAll('.step').forEach(st => st.classList.toggle('is-active', +st.dataset.step === step));
  }

  // ---------- Scroll steps ----------
  const steps = [...document.querySelectorAll('.step')];
  let activeStep = 1;
  function setStep(n) {
    if (n === activeStep) return;
    activeStep = n;
    apply(n, true);
  }
  function onScroll() {
    const phone = window.matchMedia('(max-width: 900px)').matches;
    const line = window.innerHeight * (phone ? 0.8 : 0.55);
    let n = 1;
    steps.forEach(st => { if (st.getBoundingClientRect().top < line) n = +st.dataset.step; });
    setStep(n);
  }
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; onScroll(); });
  }, { passive: true });
  // Keyboard users: moving focus into a step activates it.
  steps.forEach(st => st.addEventListener('focusin', () => setStep(+st.dataset.step)));

  new ResizeObserver(() => { if (current) render(current, false); }).observe(chartBox);

  // ---------- Explore ----------
  const MAX = 3;
  const search = document.getElementById('country-search');
  const list = document.getElementById('country-list');
  const pickedList = document.getElementById('picked');
  const pickedEmpty = document.getElementById('picked-empty');
  const status = document.getElementById('picker-status');
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const options = countries.map(c => {
    const pts = series.get(c);
    const li = document.createElement('li');
    const label = document.createElement('label');
    label.className = 'picker__option';
    const box = document.createElement('input');
    box.type = 'checkbox'; box.value = c;
    const name = document.createElement('span'); name.textContent = c;
    const meta = document.createElement('span'); meta.className = 'picker__meta';
    const k = coverage(c);
    meta.textContent = k.one ? `${k.last} only` : `${k.first}–${k.last}${k.old ? ', none since' : ''}`;
    label.append(box, name, meta);
    li.appendChild(label);
    box.addEventListener('change', () => {
      if (box.checked) {
        if (explore.picked.length >= MAX) { box.checked = false; return; }
        explore.picked.push(c);
        if (!explore.highlight || !explore.picked.includes(explore.highlight)) explore.highlight = c;
        status.textContent = `Added ${c}.`;
        linkTouched = true;
      } else {
        removeCountry(c, false);
        linkTouched = true;
        status.textContent = `Removed ${c}.`;
      }
      syncExplore();
    });
    return { c, key: norm(c), li, box, label };
  });
  options.forEach(o => list.appendChild(o.li));
  const none = document.createElement('li');
  none.className = 'picker__none'; none.hidden = true;
  list.appendChild(none);

  function filter() {
    const q = norm(search.value.trim());
    let shown = 0;
    options.forEach(o => { const hit = !q || o.key.includes(q); o.li.hidden = !hit; if (hit) shown++; });
    none.hidden = shown > 0;
    none.textContent = `No countries match “${search.value.trim()}”. Try another spelling.`;
  }
  search.addEventListener('input', filter);
  // On phones the chart shrinks while the search box has focus (see story.css). Once it has,
  // bring the box up under it, so it stays visible above the on-screen keyboard.
  const phone = window.matchMedia('(max-width: 900px)');
  search.addEventListener('focus', () => {
    if (!phone.matches) return;
    requestAnimationFrame(() => requestAnimationFrame(() => search.scrollIntoView({ block: 'start' })));
  });

  function removeCountry(c) {
    explore.picked = explore.picked.filter(x => x !== c);
    if (explore.highlight === c) explore.highlight = explore.picked[0] || null;
  }

  // A titled note when a picked country has 1 estimate or only old ones, so a short line isn't read as "no change".
  const covBox = document.getElementById('coverage-note');
  const covText = document.getElementById('coverage-text');
  const list3 = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
  function coverageNote() {
    const one = explore.picked.filter(c => coverage(c).one);
    const old = explore.picked.filter(c => !coverage(c).one && coverage(c).old);
    covBox.hidden = !one.length && !old.length;
    if (covBox.hidden) return;
    const parts = [];
    if (one.length) parts.push(one.length === 1
      ? `${one[0]} has only 1 estimate, from ${coverage(one[0]).last}, so it shows as a single dot.`
      : `${list3(one)} each have only 1 estimate, so they show as single dots.`);
    if (old.length) parts.push(old.length === 1
      ? `${old[0]}: the estimates stop in ${coverage(old[0]).last}.`
      : `The estimates stop early: ${list3(old.map(c => `${c} in ${coverage(c).last}`))}.`);
    if (explore.picked.some(c => coverage(c).old)) parts.push('When a line stops, the data stops, not the change. Many wealthier countries stopped measuring basic literacy once nearly every adult could read. For others, there are no recent surveys in this dataset.');
    else parts.push('With 1 estimate there’s no line, so we can’t see how the share changed.');
    covText.textContent = parts.join(' ');
  }

  function syncExplore(quiet) {
    const full = explore.picked.length >= MAX;
    options.forEach(o => {
      const on = explore.picked.includes(o.c);
      o.box.checked = on;
      o.box.disabled = full && !on;
      o.label.classList.toggle('is-disabled', full && !on);
    });
    if (full && !quiet) status.textContent = `${status.textContent} You’ve picked ${MAX} countries, the most the chart can show. Remove one to add another.`.trim();

    pickedList.textContent = '';
    pickedEmpty.hidden = explore.picked.length > 0;
    explore.picked.forEach(c => {
      const li = document.createElement('li');
      const isHl = c === explore.highlight;
      li.className = 'picked__item' + (isHl ? ' is-highlight' : '');
      const name = document.createElement('span'); name.className = 'picked__name';
      const sw = document.createElement('span'); sw.className = 'picked__swatch'; sw.setAttribute('aria-hidden', 'true');
      const txt = document.createElement('span'); txt.textContent = c;
      name.append(sw, txt);
      if (isHl) {
        const tag = document.createElement('span'); tag.className = 'tl-tag tl-tag--gold'; tag.textContent = 'Highlighted';
        name.appendChild(tag);
      }
      const k = coverage(c);
      const note = (k.one || k.old) ? document.createElement('span') : null;
      if (note) {
        note.className = 'picked__note';
        note.textContent = k.one ? `Only 1 estimate, from ${k.last}: a single dot, not a line.` : `The latest estimate is from ${k.last}.`;
      }
      const actions = document.createElement('span'); actions.className = 'picked__actions';
      if (!isHl) {
        const hb = document.createElement('button');
        hb.type = 'button'; hb.className = 'tl-btn tl-btn--quiet tl-btn--sm';
        hb.textContent = 'Highlight'; hb.setAttribute('aria-label', `Highlight ${c}`);
        hb.addEventListener('click', () => {
          explore.highlight = c; linkTouched = true; status.textContent = `${c} is now highlighted.`;
          syncExplore();
          const again = [...pickedList.querySelectorAll('button')].find(b => b.dataset.remove === c);
          if (again) again.focus();
        });
        actions.appendChild(hb);
      }
      const rb = document.createElement('button');
      rb.type = 'button'; rb.className = 'tl-btn tl-btn--secondary tl-btn--sm';
      rb.textContent = 'Remove'; rb.dataset.remove = c; rb.setAttribute('aria-label', `Remove ${c}`);
      rb.addEventListener('click', () => {
        removeCountry(c);
        linkTouched = true;
        status.textContent = `Removed ${c}.`;
        syncExplore();
        search.focus();
      });
      actions.appendChild(rb);
      li.append(name, actions);
      if (note) li.appendChild(note);
      pickedList.appendChild(li);
    });
    coverageNote();
    updateShare();
    if (activeStep === 5) apply(5, false);
  }

  // ---------- Share link: ?countries=A,B,C#explore (the first one is highlighted) ----------
  const shareUrl = document.getElementById('share-url');
  const shareCopy = document.getElementById('share-copy');
  const shareStatus = document.getElementById('share-status');
  let linkTouched = false; // only rewrite the address bar once someone changes the picks or arrives by link

  function linkFor() {
    const order = explore.picked.includes(explore.highlight)
      ? [explore.highlight, ...explore.picked.filter(c => c !== explore.highlight)] : explore.picked.slice();
    const base = location.href.split('#')[0].split('?')[0];
    const q = order.length ? '?countries=' + order.map(encodeURIComponent).join(',') : '';
    return base + q + '#explore';
  }
  function updateShare() {
    const url = linkFor();
    shareUrl.value = url;
    shareStatus.textContent = '';
    if (linkTouched && history.replaceState) {
      try { history.replaceState(null, '', url.slice(url.indexOf('?') > -1 ? url.indexOf('?') : url.indexOf('#'))); } catch (e) { /* file:// in some browsers */ }
    }
  }
  shareUrl.addEventListener('focus', () => shareUrl.select());
  shareCopy.addEventListener('click', async () => {
    const url = shareUrl.value;
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {
      shareUrl.focus(); shareUrl.select();
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    }
    shareStatus.textContent = ok ? 'Link copied. Paste it into a message or your class page.' : 'Your browser blocked copying. The link is selected above: copy it with Ctrl+C or Cmd+C.';
  });

  // Read picks from the address, if any.
  function readLink() {
    const raw = new URLSearchParams(location.search).get('countries');
    if (raw == null) return false;
    const byKey = new Map(countries.map(c => [norm(c), c]));
    const found = [], missing = [];
    raw.split(',').map(t => t.trim()).filter(Boolean).forEach(t => {
      const c = byKey.get(norm(t));
      if (c && !found.includes(c)) found.push(c); else if (!c) missing.push(t);
    });
    explore.picked = found.slice(0, MAX);
    explore.highlight = explore.picked[0] || null;
    linkTouched = true;
    const parts = [];
    if (explore.picked.length) parts.push(`Showing the comparison from your link: ${explore.picked.join(', ')}.`);
    if (found.length > MAX) parts.push(`The chart shows up to ${MAX} countries, so the rest were left out.`);
    if (missing.length) parts.push(`We couldn’t find ${missing.map(m => '“' + m + '”').join(', ')} in the data.`);
    status.textContent = parts.join(' ');
    return true;
  }

  // ---------- Start ----------
  const fromLink = readLink();
  syncExplore(true); // no "remove one" hint on arrival: the reader didn't pick these
  apply(1, false);
  if (fromLink) {
    // Arriving from a shared link: go straight to explore mode.
    document.getElementById('explore').scrollIntoView();
    activeStep = 5; apply(5, false);
    document.fonts && document.fonts.ready.then(() => { if (activeStep === 5) document.getElementById('explore').scrollIntoView(); });
  }
  onScroll();
})();
