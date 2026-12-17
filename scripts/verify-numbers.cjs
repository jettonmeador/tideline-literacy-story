#!/usr/bin/env node
/*
  Number check: every number on the page must come from data/literacy.csv.

  1. Every <span class="num"> in index.html (the prose) must name a CSV row,
     and its written text must equal that row's rounded value or year.
  2. The page is opened in Chromium for each of the 5 chart states. Every
     percentage and year in the chart labels, notes and summary must match a
     CSV row for a series shown in that state. Axis scale labels
     (0%, 25%, 50%, 75%, 100% and the year ticks) are the only exceptions.
  3. Writes docs/number-sources.md: each number shown and the CSV line it
     came from (line 1 is the header).

  Usage: node scripts/verify-numbers.cjs
*/
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const lines = fs.readFileSync(path.join(root, 'data/literacy.csv'), 'utf8').trim().split('\n');
const rows = [];
lines.slice(1).forEach((l, i) => {
  const m = l.match(/^("(?:[^"]|"")*"|[^,]*),(\d+),([^,]+),/);
  rows.push({ entity: m[1].replace(/^"|"$/g, '').replace(/""/g, '"'), year: +m[2], value: +m[3], raw: m[3], line: i + 2 });
});
const find = (e, y) => rows.find(r => r.entity === e && r.year === +y);
const fmt = (v, dp = 0) => { if (dp === 0 && v >= 99.5 && v < 100) dp = 1; return v.toFixed(dp); };

let failures = 0;
const fail = m => { failures++; console.log('  FAIL ' + m); };
const used = new Map(); // key -> { shown:Set, where:Set, row }
function note(row, shown, where) {
  const k = row.line;
  if (!used.has(k)) used.set(k, { row, shown: new Set(), where: new Set() });
  used.get(k).shown.add(shown); used.get(k).where.add(where);
}

// ---------- 1. Prose ----------
console.log('Prose numbers (index.html)');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sectionOf = idx => {
  const before = html.slice(0, idx);
  const step = [...before.matchAll(/data-step="(\d)"/g)].pop();
  if (before.lastIndexOf('id="about"') > -1) return 'About the data / Talk about it';
  return step ? 'Step ' + step[1] + ' text' : 'Chart summary before the script runs';
};
let prose = 0;
for (const m of html.matchAll(/<span class="num" ([^>]*)>([^<]*)<\/span>/g)) {
  const attrs = m[1], text = m[2], where = sectionOf(m.index);
  const ent = (attrs.match(/data-entity="([^"]+)"/) || [])[1];
  const yr = (attrs.match(/data-year="([^"]+)"/) || [])[1];
  const dp = +((attrs.match(/data-dp="(\d)"/) || [])[1] || 0);
  const yof = (attrs.match(/data-year-of="([^"]+)"/) || [])[1];
  prose++;
  if (ent) {
    const r = find(ent, yr);
    if (!r) { fail(`no CSV row for ${ent} ${yr}`); continue; }
    if (fmt(r.value, dp) !== text) fail(`${ent} ${yr}: page says ${text}, CSV gives ${fmt(r.value, dp)}`);
    note(r, text + '%', where);
  } else if (yof) {
    const [e, y] = yof.split('|');
    const r = find(e, y);
    if (!r) { fail(`no CSV row for year ${yof}`); continue; }
    if (String(r.year) !== text) fail(`year ${yof}: page says ${text}`);
    note(r, text + ' (year)', where);
  }
}
// Any digit in visible prose outside a .num span?
const stripped = html
  .replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<head>[\s\S]*?<\/head>/, '')
  .replace(/<span class="num"[^>]*>[^<]*<\/span>/g, '').replace(/<[^>]+>/g, ' ');
const loose = [...stripped.matchAll(/[^\s]*\d[^\s]*/g)].map(m => m[0]);
console.log(`  ${prose} numbers checked. Digits outside data spans: ${[...new Set(loose)].join(' ') || 'none'}`);

// ---------- 2. Chart states ----------
const STATES = {
  1: ['World'], 2: ['World'], 3: ['World'],
  4: ['World', 'Russia', 'Sweden', 'United Kingdom', 'Haiti'],
  5: ['World', 'India']
};
const AXIS = new Set(['0%', '25%', '50%', '75%', '100%', '1820', '1870', '1900', '1950', '2000']);

(async () => {
  console.log('Chart labels, notes and summaries');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await page.goto('file://' + path.join(root, 'index.html'), { waitUntil: 'networkidle' });
  for (const s of [1, 2, 3, 4, 5]) {
    await page.evaluate(s => { const el = document.querySelector(`.step[data-step="${s}"]`); scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.3); }, s);
    await page.waitForTimeout(250);
    const got = await page.evaluate(() => ({
      svg: [...document.querySelectorAll('#chart-svg text')].map(t => t.children.length ? [...t.children].map(c => c.textContent).join(' ') : t.textContent),
      summary: document.getElementById('chart-summary').textContent
    }));
    const ents = STATES[s];
    const check = (str, where) => {
      // Pairs written as "N% in YYYY" or "YYYY: N%" or "Name, YYYY" + "N%".
      for (const m of str.matchAll(/(\d+(?:\.\d)?)%/g)) {
        const shown = m[0];
        if (where === 'chart' && AXIS.has(str.trim())) continue;
        const hit = rows.filter(r => ents.includes(r.entity) && (fmt(r.value) === m[1] || r.value.toFixed(1) === m[1]));
        if (!hit.length) { fail(`state ${s} ${where}: ${shown} not found for ${ents.join(', ')}`); continue; }
        // The year written right after the value ("86% in 2016"), else right before ("1950: 56%", "World, 1900 21%").
        const after = (str.slice(m.index + shown.length, m.index + shown.length + 12).match(/\b(1[89]\d\d|20\d\d)\b/) || [])[1];
        const beforeYears = str.slice(Math.max(0, m.index - 16), m.index).match(/\b(1[89]\d\d|20\d\d)\b/g);
        const yr = after || (beforeYears && beforeYears.pop());
        let best = yr ? hit.filter(r => r.year === +yr) : [];
        // In chart labels, the name sits right before the value.
        const named = best.filter(r => str.includes(r.entity));
        if (named.length) best = named;
        if (!best.length) best = hit.length === 1 ? hit : [];
        if (!best.length) { fail(`state ${s} ${where}: can't tell which row "${shown}" in "${str}" comes from`); continue; }
        best.forEach(r => note(r, shown, `Step ${s} ${where}`));
      }
      for (const m of str.matchAll(/\b(1[89]\d\d|20\d\d)\b/g)) {
        if (where === 'chart' && AXIS.has(str.trim())) continue;
        if (!rows.some(r => ents.includes(r.entity) && r.year === +m[1])) fail(`state ${s} ${where}: year ${m[1]} has no row`);
      }
    };
    got.svg.forEach(t => check(t, 'chart'));
    check(got.summary, 'summary');
    console.log(`  ok   state ${s}: ${got.svg.length} chart texts, summary checked`);
  }
  // Table: every cell must equal a CSV row rounded to one decimal.
  await page.click('#table-toggle');
  const cells = await page.$$eval('#data-table tbody tr', trs => trs.map(tr => [...tr.children].map(c => c.textContent)));
  cells.forEach(([e, y, v]) => { const r = find(e, y); if (!r || r.value.toFixed(1) !== v) fail(`table ${e} ${y} ${v}`); });
  console.log(`  ok   table: ${cells.length} rows match the CSV`);
  await browser.close();

  // ---------- 3. Report ----------
  const out = ['# Where every number on the page comes from', '',
    'Generated by `node scripts/verify-numbers.cjs`. "CSV line" is the line in `data/literacy.csv` (line 1 is the header).',
    'Prose and chart labels round to whole percentages (one decimal for values between 99.5 and 100); tables show one decimal place.',
    'Not from the CSV, by design: the axis scale (0% to 100%, year ticks 1820, 1870, 1900, 1950, 2000, which are also world data years), step numbers ("Step 1 of 5"), the 3-country limit, decade names in step headings ("The 1800s", "The 1900s to today"), the age definition "15 and over" (from the source description, not a data row), the 20-year gap rule for dashed lines, and citation text in About the data (dataset title "since 1800", OECD (2014), Broadberry and O’Rourke (2010), CC BY 4.0).', '',
    '| Shown on page | Where | Entity | Year | Exact CSV value | CSV line |', '| --- | --- | --- | --- | --- | --- |'];
  [...used.values()].sort((a, b) => a.row.line - b.row.line).forEach(u => {
    out.push(`| ${[...u.shown].join(', ')} | ${[...u.where].join('; ')} | ${u.row.entity} | ${u.row.year} | ${u.row.raw} | ${u.row.line} |`);
  });
  out.push('', 'Explore mode (step 5) can show any country in the CSV. Its labels, summary and table are built from the rows at runtime and are checked the same way for the default pick (India).');
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs/number-sources.md'), out.join('\n') + '\n');
  console.log(`\nWrote docs/number-sources.md (${used.size} CSV rows used).`);
  console.log(failures ? `${failures} problem(s) found.` : 'All numbers match the CSV.');
  process.exit(failures ? 1 : 0);
})();
