/* =====================================================================
   Two centuries of learning to read · shared data helpers
   Used by the story (index.html) and the worksheet (worksheet.html), so
   both read every number from the same file: data/literacy.csv, loaded
   as data/literacy.js. Exposes window.Literacy.
   ===================================================================== */
(function () {
  'use strict';

  const csv = window.LITERACY_CSV || '';
  const series = new Map(); // entity -> [{ year, value, row }]
  csv.split('\n').forEach((line, i) => {
    if (i === 0 || !line.trim()) return;
    const f = []; let cur = '', q = false;
    for (let k = 0; k < line.length; k++) {
      const c = line[k];
      if (q) { if (c === '"' && line[k + 1] === '"') { cur += '"'; k++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { f.push(cur); cur = ''; } else cur += c;
    }
    f.push(cur);
    const [entity, year, value] = f;
    if (!series.has(entity)) series.set(entity, []);
    series.get(entity).push({ year: +year, value: +value, row: i + 1 }); // row = line number in the CSV file
  });
  series.forEach(pts => pts.sort((a, b) => a.year - b.year));

  const WORLD = 'World';
  const world = series.get(WORLD) || [];
  const countries = [...series.keys()].filter(k => k !== WORLD).sort((a, b) => a.localeCompare(b));

  function point(entity, year) {
    const p = (series.get(entity) || []).find(d => d.year === +year);
    if (!p) console.error(`No CSV row for ${entity} ${year}`);
    return p;
  }
  // Round for display. A value just under 100 keeps one decimal, so 99.7 never shows as 100.
  function fmt(v, dp = 0) {
    v = Number(v);
    if (dp === 0 && v >= 99.5 && v < 100) dp = 1;
    return v.toFixed(dp);
  }
  const pct = (entity, year, dp = 0) => fmt(point(entity, year).value, dp) + '%';

  // A change in percentage points between two rows, worked out from the
  // whole-number values a reader sees (so students' arithmetic matches).
  function diff(spec) {
    const [e1, y1, e2, y2] = spec.split('|');
    const a = point(e1, y1), b = point(e2, y2);
    if (!a || !b) return null;
    return Math.round(+fmt(b.value)) - Math.round(+fmt(a.value));
  }

  // Fill every number span in a page from the data, so text can't drift from the CSV.
  //   data-entity + data-year [+ data-dp]  -> the rounded value
  //   data-year-of="Entity|Year"           -> that row's year
  //   data-diff="E1|Y1|E2|Y2"              -> the change from row 1 to row 2, in points
  function fillNumbers(root) {
    (root || document).querySelectorAll('.num').forEach(el => {
      const d = el.dataset;
      if (d.entity) { const p = point(d.entity, d.year); if (p) el.textContent = fmt(p.value, +(d.dp || 0)); }
      else if (d.yearOf) { const [e, y] = d.yearOf.split('|'); const p = point(e, y); if (p) el.textContent = String(p.year); }
      else if (d.diff) { const v = diff(d.diff); if (v != null) el.textContent = String(v); }
    });
  }

  window.Literacy = { series, world, countries, WORLD, point, fmt, pct, diff, fillNumbers };
})();
