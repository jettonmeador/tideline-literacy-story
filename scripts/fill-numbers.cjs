#!/usr/bin/env node
/*
  Write the value of every <span class="num"> in the pages from
  data/literacy.csv, so each page reads correctly even before its script
  runs (and when printed). Run after changing the data or the prose:

    node scripts/fill-numbers.cjs                 # index.html, worksheet.html and pilot.html
    node scripts/fill-numbers.cjs some-page.html

  Span types (the same rules as literacy-core.js):
    data-entity + data-year [+ data-dp]  -> the rounded value
    data-year-of="Entity|Year"           -> that row's year
    data-diff="E1|Y1|E2|Y2"              -> change in points from row 1 to row 2,
                                            worked out from the whole-number values shown
*/
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const rows = new Map();
fs.readFileSync(path.join(root, 'data/literacy.csv'), 'utf8').trim().split('\n').slice(1).forEach(l => {
  const m = l.match(/^("(?:[^"]|"")*"|[^,]*),(\d+),([^,]+),/);
  rows.set(m[1].replace(/^"|"$/g, '').replace(/""/g, '"') + '|' + m[2], +m[3]);
});
const fmt = (v, dp = 0) => { if (dp === 0 && v >= 99.5 && v < 100) dp = 1; return v.toFixed(dp); };
const attr = (a, n) => (a.match(new RegExp(n + '="([^"]+)"')) || [])[1];

function valueFor(attrs) {
  const ent = attr(attrs, 'data-entity'), yr = attr(attrs, 'data-year');
  const yof = attr(attrs, 'data-year-of'), dif = attr(attrs, 'data-diff');
  if (ent) { const v = rows.get(ent + '|' + yr); return v == null ? { miss: ent + '|' + yr } : { text: fmt(v, +(attr(attrs, 'data-dp') || 0)) }; }
  if (yof) return rows.has(yof) ? { text: yof.split('|')[1] } : { miss: yof };
  if (dif) {
    const [e1, y1, e2, y2] = dif.split('|');
    const a = rows.get(e1 + '|' + y1), b = rows.get(e2 + '|' + y2);
    if (a == null || b == null) return { miss: dif };
    return { text: String(Math.round(+fmt(b)) - Math.round(+fmt(a))) };
  }
  return { miss: 'span with no data attribute: ' + attrs };
}

const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['index.html', 'worksheet.html', 'pilot.html'];
let missing = 0;
for (const rel of pages) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) continue;
  let n = 0;
  const html = fs.readFileSync(file, 'utf8').replace(/<span class="num" ([^>]*)>([^<]*)<\/span>/g, (all, attrs) => {
    const r = valueFor(attrs);
    if (r.miss) { console.log(`  ${rel}: no CSV row for ${r.miss}`); missing++; return all; }
    n++;
    return `<span class="num" ${attrs}>${r.text}</span>`;
  });
  fs.writeFileSync(file, html);
  console.log(`Filled ${n} numbers in ${rel}.`);
}
if (missing) console.log(`${missing} span(s) had no CSV row.`);
process.exit(missing ? 1 : 0);
