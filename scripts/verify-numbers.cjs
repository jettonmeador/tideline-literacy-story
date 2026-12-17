#!/usr/bin/env node
/*
  Number audit: every number on every page must come from data/literacy.csv.

  Pages: index.html (the story and the For teachers section),
  worksheet.html (student and answer-key versions) and pilot.html (the
  pilot plan; its lesson minutes are listed as page-only non-data numbers).

  1. Written numbers. Every <span class="num"> must name CSV rows, and its
     text must match:
       data-entity + data-year  -> the row's value, rounded as on the page
       data-year-of             -> the row's year
       data-diff="E1|Y1|E2|Y2"  -> the change in points between two rows,
                                   from the whole-number values a reader sees
     Any other digit in the page text must be on the short list of
     non-data numbers below (step labels, the age definition, and so on),
     or the audit fails.
  2. The story in Chromium: for each chart state (steps 1 to 5, plus a
     shared link), every percentage and year in the chart labels, notes and
     summary must match a CSV row for a series shown, and every dot's
     hover readout (stepped through with the arrow keys) must show its row's
     exact value. The explore list's year ranges and the data table are
     checked too.
  3. The worksheet in Chromium, both versions: after the script runs, every
     number span still matches, the table matches the CSV, and the chart's
     axis labels are only scale values and years with a world estimate.
  4. Writes docs/number-sources.md: each number shown and the CSV line(s)
     it came from (line 1 is the header).

  Usage: node scripts/verify-numbers.cjs
*/
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const csvLines = fs.readFileSync(path.join(root, 'data/literacy.csv'), 'utf8').trim().split('\n');
const rows = [];
csvLines.slice(1).forEach((l, i) => {
  const m = l.match(/^("(?:[^"]|"")*"|[^,]*),(\d+),([^,]+),/);
  rows.push({ entity: m[1].replace(/^"|"$/g, '').replace(/""/g, '"'), year: +m[2], value: +m[3], raw: m[3], line: i + 2 });
});
const find = (e, y) => rows.find(r => r.entity === e && r.year === +y);
const fmt = (v, dp = 0) => { if (dp === 0 && v >= 99.5 && v < 100) dp = 1; return v.toFixed(dp); };
const diffOf = (a, b) => Math.round(+fmt(b.value)) - Math.round(+fmt(a.value));
const worldYears = new Set(rows.filter(r => r.entity === 'World').map(r => String(r.year)));

// Numbers in page text that are not data, and why. Anything else outside a span fails.
const NOT_DATA = {
  '1': 'step labels ("Step 1 of 5")', '2': 'step labels', '3': 'step labels and the 3-country limit',
  '4': 'step labels, 4 worksheet parts and 4 activity groups', '5': 'step labels ("of 5")',
  '15': 'the age definition, adults 15 and over (from the source description)',
  '20': 'the rule for dashed lines: estimates more than 20 years apart',
  '1800s': 'decade name in a step heading', '1900s': 'decade name in a step heading',
  '2026': 'the dataset’s update date, May 2026 (from the source metadata)',
  '4.0': 'the license name, CC BY 4.0',
  '1947': 'a date in history, not data: the end of British rule in India (teacher note on the India, Sri Lanka and Pakistan link)'
};

let failures = 0;
const fail = m => { failures++; console.log('  FAIL ' + m); };
const used = new Map();   // CSV line -> { row, shown:Set, where:Set }
const derived = new Map(); // spec -> { shown, where:Set, a, b }
function note(row, shown, where) {
  if (!used.has(row.line)) used.set(row.line, { row, shown: new Set(), where: new Set() });
  used.get(row.line).shown.add(shown); used.get(row.line).where.add(where);
}
const attr = (a, n) => (a.match(new RegExp(n + '="([^"]+)"')) || [])[1];

// ---------- 1. Written numbers ----------
function sectionNamer(html, marks) {
  return idx => {
    let name = marks[0][1];
    for (const [needle, label] of marks) { const at = html.lastIndexOf(needle, idx); if (at > -1 && at < idx) name = label; }
    if (typeof name === 'function') return name(html.slice(0, idx));
    return name;
  };
}
const PAGES = [
  {
    file: 'index.html',
    marks: [['<body', 'Chart summary'], ['data-step="1"', 'Step 1 text'], ['data-step="2"', 'Step 2 text'], ['data-step="3"', 'Step 3 text'],
      ['data-step="4"', 'Step 4 text'], ['data-step="5"', 'Step 5 text'], ['id="teachers"', 'For teachers'],
      ['class="teachers__links"', 'For teachers: activity links'], ['id="about"', 'About the data']]
  },
  {
    file: 'worksheet.html',
    marks: [['<body', 'Worksheet intro'], ['id="part-a"', 'Worksheet Part A'], ['id="part-b"', 'Worksheet Part B'],
      ['id="part-c"', 'Worksheet Part C'], ['id="part-d"', 'Worksheet Part D']]
  },
  {
    file: 'pilot.html',
    marks: [['<body', 'Pilot plan'], ['id="lesson"', 'Pilot plan: lesson outline'], ['id="watch"', 'Pilot plan: what to watch for']],
    // Lesson timing and counts, not data.
    notData: {
      '10': 'pilot plan: minutes for a lesson segment', '50': 'pilot plan: total lesson minutes',
      '100': 'pilot plan warm-up: “out of every 100 adults”'
    }
  }
];

for (const pg of PAGES) {
  console.log(`Written numbers (${pg.file})`);
  const html = fs.readFileSync(path.join(root, pg.file), 'utf8');
  const name = sectionNamer(html, pg.marks);
  let n = 0;
  for (const m of html.matchAll(/<span class="num" ([^>]*)>([^<]*)<\/span>/g)) {
    const a = m[1], text = m[2];
    let where = name(m.index);
    if (pg.file === 'worksheet.html' && html.lastIndexOf('class="ws-answer"', m.index) > html.lastIndexOf('</p>', m.index)) where += ' (answer key)';
    n++;
    const ent = attr(a, 'data-entity'), yof = attr(a, 'data-year-of'), dif = attr(a, 'data-diff');
    if (ent) {
      const r = find(ent, attr(a, 'data-year'));
      if (!r) { fail(`${pg.file}: no CSV row for ${ent} ${attr(a, 'data-year')}`); continue; }
      const want = fmt(r.value, +(attr(a, 'data-dp') || 0));
      if (want !== text) fail(`${pg.file}: ${ent} ${r.year} says ${text}, CSV gives ${want}`);
      note(r, want + '%', where);
    } else if (yof) {
      const [e, y] = yof.split('|'); const r = find(e, y);
      if (!r) { fail(`${pg.file}: no CSV row for year ${yof}`); continue; }
      if (String(r.year) !== text) fail(`${pg.file}: year ${yof} says ${text}`);
      note(r, text + ' (year)', where);
    } else if (dif) {
      const [e1, y1, e2, y2] = dif.split('|'); const ra = find(e1, y1), rb = find(e2, y2);
      if (!ra || !rb) { fail(`${pg.file}: no CSV rows for change ${dif}`); continue; }
      const want = String(diffOf(ra, rb));
      if (want !== text) fail(`${pg.file}: change ${dif} says ${text}, CSV gives ${want}`);
      if (!derived.has(dif)) derived.set(dif, { shown: want, where: new Set(), a: ra, b: rb });
      derived.get(dif).where.add(where);
    } else fail(`${pg.file}: number span with no data attribute`);
  }
  // Digits outside spans.
  const text = html
    .replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<head>[\s\S]*?<\/head>/, '')
    .replace(/<span class="num"[^>]*>[^<]*<\/span>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');
  const loose = [...new Set([...text.matchAll(/\d+(?:\.\d+)?s?/g)].map(m => m[0]))];
  const allowed = { ...NOT_DATA, ...(pg.notData || {}) };
  const bad = loose.filter(t => !(t in allowed));
  bad.forEach(t => fail(`${pg.file}: "${t}" is written outside a data span and isn't on the non-data list`));
  console.log(`  ${n} number spans checked. Non-data numbers in text: ${loose.filter(t => t in allowed).join(', ') || 'none'}`);
}

// ---------- 2 and 3. In the browser ----------
const AXIS = new Set(['0%', '25%', '50%', '75%', '100%', '1820', '1870', '1900', '1950', '2000']);
const STATES = [
  { step: 1, ents: ['World'] }, { step: 2, ents: ['World'] }, { step: 3, ents: ['World'] },
  { step: 4, ents: ['World', 'India', 'Italy', 'Mexico'] }, { step: 5, ents: ['World', 'Brazil'] },
  { step: 5, ents: ['World', 'India', 'Sri Lanka', 'Pakistan'], query: '?countries=India,Sri%20Lanka,Pakistan', label: 'Step 5 (shared link)' },
  { step: 5, ents: ['World', 'Japan', 'United States', 'India'], query: '?countries=Japan,United%20States,India', label: 'Step 5 (1 estimate and old estimates)' }
];
const YEAR = /\b(1[89]\d\d|20\d\d)\b/g;

(async () => {
  const browser = await chromium.launch();
  let readouts = 0;
  console.log('Story in the browser (index.html)');
  const pages = {};
  for (const st of STATES) {
    const q = st.query || '';
    if (!pages[q]) {
      pages[q] = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
      await pages[q].goto('file://' + path.join(root, 'index.html') + q, { waitUntil: 'networkidle' });
    }
    const page = pages[q];
    const label = st.label || `Step ${st.step}`;
    await page.evaluate(s => { const el = document.querySelector(`.step[data-step="${s}"]`); scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.3); }, st.step);
    await page.waitForTimeout(250);
    const got = await page.evaluate(() => ({
      svg: [...document.querySelectorAll('#chart-svg text')].map(t => t.children.length ? [...t.children].map(c => c.textContent).join(' ') : t.textContent),
      summary: document.getElementById('chart-summary').textContent
    }));
    const check = (str, where) => {
      if (where === 'chart' && AXIS.has(str.trim())) return;
      for (const m of str.matchAll(/(\d+(?:\.\d)?)%/g)) {
        const shown = m[0];
        const hit = rows.filter(r => st.ents.includes(r.entity) && (fmt(r.value) === m[1] || r.value.toFixed(1) === m[1]));
        if (!hit.length) { fail(`${label} ${where}: ${shown} not found for ${st.ents.join(', ')}`); continue; }
        const after = (str.slice(m.index + shown.length, m.index + shown.length + 12).match(/\b(1[89]\d\d|20\d\d)\b/) || [])[1];
        const before = str.slice(Math.max(0, m.index - 16), m.index).match(YEAR);
        const yr = after || (before && before.pop());
        let best = yr ? hit.filter(r => r.year === +yr) : [];
        const named = best.filter(r => str.includes(r.entity));
        if (named.length) best = named;
        if (!best.length) best = hit.length === 1 ? hit : [];
        if (!best.length) { fail(`${label} ${where}: can't tell which row "${shown}" in "${str}" comes from`); continue; }
        best.forEach(r => note(r, shown, `${label} ${where}`));
      }
      for (const m of str.matchAll(YEAR)) if (!rows.some(r => st.ents.includes(r.entity) && r.year === +m[1])) fail(`${label} ${where}: year ${m[1]} has no row`);
    };
    got.svg.forEach(t => check(t, 'chart'));
    check(got.summary, 'summary');
    const gaps = await page.evaluate(() => [...document.querySelectorAll('.picked__note')].map(n => [n.closest('li').querySelector('.picked__name > span:nth-child(2)').textContent, n.textContent])
      .concat(document.getElementById('coverage-note').hidden ? [] : [['', document.getElementById('coverage-text').textContent]]));
    for (const [c, t] of gaps) {
      for (const m of t.matchAll(YEAR)) {
        const pts = rows.filter(r => r.entity !== 'World' && (c ? r.entity === c : st.ents.includes(r.entity)));
        if (!pts.some(r => r.year === +m[1])) fail(`${label} gap note: year ${m[1]} in "${t}" has no row`);
        else if (c && m[1] != Math.max(...pts.map(r => r.year))) fail(`${label} gap note: ${c} latest year should be ${Math.max(...pts.map(r => r.year))}`);
      }
    }

    // Hover readouts: step through every dot of every line with the keyboard.
    await page.focus('#chart');
    const nLines = st.ents.length;
    for (let li = 0; li < nLines; li++) {
      await page.keyboard.press('Home');
      let prev = '';
      for (let guard = 0; guard < 400; guard++) {
        const tip = await page.$eval('#chart-tip', t => t.hidden ? '' : t.textContent);
        if (tip === prev) break;
        prev = tip;
        const m = tip.match(/^(.+), (\d{4})(\d+(?:\.\d)?)% of adults/);
        if (!m) { fail(`${label} readout: can't read "${tip}"`); break; }
        const r = find(m[1], m[2]);
        if (!r || r.value.toFixed(1) !== m[3]) fail(`${label} readout: "${tip}" doesn't match the CSV`);
        else readouts++;
        await page.keyboard.press('ArrowRight');
      }
      await page.keyboard.press('ArrowDown');
    }
    await page.keyboard.press('Escape');
    console.log(`  ok   ${label}: ${got.svg.length} chart texts, summary and readouts checked`);
  }
  const page = pages[''];
  // Explore list: the year range next to each country.
  const metas = await page.$$eval('#country-list label', ls => ls.map(l => [l.querySelector('input').value, l.querySelector('.picker__meta').textContent]));
  metas.forEach(([c, t]) => {
    const pts = rows.filter(r => r.entity === c).sort((a, b) => a.year - b.year);
    const worldLast = Math.max(...rows.filter(r => r.entity === 'World').map(r => r.year));
    const old = pts[pts.length - 1].year < worldLast - 20;
    const want = pts.length === 1 ? `${pts[0].year} only` : `${pts[0].year}–${pts[pts.length - 1].year}${old ? ', none since' : ''}`;
    if (t !== want) fail(`explore list: ${c} shows ${t}, CSV gives ${want}`);
  });
  console.log(`  ok   explore list: ${metas.length} year ranges match`);
  await page.click('#table-toggle');
  const cells = await page.$$eval('#data-table tbody tr', trs => trs.map(tr => [...tr.children].map(c => c.textContent)));
  cells.forEach(([e, y, v]) => { const r = find(e, y); if (!r || r.value.toFixed(1) !== v) fail(`table ${e} ${y} ${v}`); });
  console.log(`  ok   table: ${cells.length} rows match. Readouts checked: ${readouts}`);

  console.log('Worksheet in the browser (worksheet.html)');
  for (const q of ['', '?answers=1']) {
    const ws = await browser.newPage({ viewport: { width: 900, height: 1000 } });
    await ws.goto('file://' + path.join(root, 'worksheet.html') + q, { waitUntil: 'networkidle' });
    const r = await ws.evaluate(() => ({
      spans: [...document.querySelectorAll('.num')].map(s => [s.dataset.entity, s.dataset.year, s.dataset.dp, s.dataset.yearOf, s.dataset.diff, s.textContent]),
      table: [...document.querySelectorAll('.ws-table tbody tr')].map(tr => [...tr.children].map(c => c.textContent)),
      ticks: [...document.querySelectorAll('#ws-chart text')].map(t => t.textContent)
    }));
    r.spans.forEach(([e, y, dp, yof, dif, t]) => {
      let want;
      if (e) { const row = find(e, y); want = row && fmt(row.value, +(dp || 0)); }
      else if (yof) want = yof.split('|')[1];
      else if (dif) { const [a, b, c, d] = dif.split('|'); want = String(diffOf(find(a, b), find(c, d))); }
      if (t !== want) fail(`worksheet${q}: span ${e || yof || dif} shows ${t}, expected ${want}`);
    });
    r.table.forEach(([e, y, v]) => { const row = find(e, y); if (!row || fmt(row.value) + '%' !== v) fail(`worksheet${q} table ${e} ${y} ${v}`); });
    r.ticks.forEach(t => { if (!/^(0|20|40|60|80|100)%$/.test(t) && !worldYears.has(t)) fail(`worksheet${q} chart label "${t}" is neither a scale value nor a world data year`); });
    console.log(`  ok   ${q || 'student version'}: ${r.spans.length} spans, ${r.table.length} table rows, ${r.ticks.length} axis labels`);
    await ws.close();
  }
  await browser.close();

  // ---------- 4. Report ----------
  const out = ['# Where every number comes from', '',
    'Generated by `node scripts/verify-numbers.cjs`. "CSV line" is the line in `data/literacy.csv` (line 1 is the header).',
    'Pages: `index.html` (story and For teachers) and `worksheet.html` (student and answer-key versions).',
    'Text and labels round to whole percentages (one decimal for values between 99.5 and 100). Tables in the story and hover readouts show one decimal.', '',
    '## Values', '',
    '| Shown | Where | Entity | Year | Exact CSV value | CSV line |', '| --- | --- | --- | --- | --- | --- |'];
  [...used.values()].sort((a, b) => a.row.line - b.row.line).forEach(u => {
    out.push(`| ${[...u.shown].join(', ')} | ${[...u.where].join('; ')} | ${u.row.entity} | ${u.row.year} | ${u.row.raw} | ${u.row.line} |`);
  });
  out.push('', '## Changes worked out from two rows', '',
    'Each is the later whole-number value minus the earlier one, as a reader would work it out from the page.', '',
    '| Shown (points) | Where | From | To | Working |', '| --- | --- | --- | --- | --- |');
  [...derived.values()].forEach(d => out.push(`| ${d.shown} | ${[...d.where].join('; ')} | ${d.a.entity} ${d.a.year}, line ${d.a.line} | ${d.b.entity} ${d.b.year}, line ${d.b.line} | ${fmt(d.b.value)} − ${fmt(d.a.value)} |`));
  out.push('', '## Checked in the browser, not listed above', '',
    `- Hover readouts: ${readouts} dots across 7 chart states, each matched to its CSV row at one decimal place.`,
    `- The explore list's year range for each of ${metas.length} countries and territories.`,
    '- Explore mode can show any country in the CSV. Its labels, summary, readouts and table come from the rows at runtime; the default pick (Brazil) and a shared link (India, Sri Lanka, Pakistan) and a link with 1-estimate and old-estimate countries (Japan, United States) are checked, including the notes about gaps.', '',
    '## Numbers that are not data, by design', '',
    '- Axis scale labels: 0% to 100%, and year ticks that are all years with a world estimate.');
  Object.entries(NOT_DATA).forEach(([k, v]) => out.push(`- "${k}": ${v}.`));
  PAGES.filter(pg => pg.notData).forEach(pg => Object.entries(pg.notData).forEach(([k, v]) => out.push(`- "${k}" (${pg.file} only): ${v}.`)));
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs/number-sources.md'), out.join('\n') + '\n');
  console.log(`\nWrote docs/number-sources.md (${used.size} CSV rows, ${derived.size} worked changes).`);
  console.log(failures ? `${failures} problem(s) found.` : 'All numbers match the CSV.');
  process.exit(failures ? 1 : 0);
})();
