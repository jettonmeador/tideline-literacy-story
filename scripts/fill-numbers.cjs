#!/usr/bin/env node
/*
  Write the value of every <span class="num"> in index.html from
  data/literacy.csv, so the page reads correctly even before its script
  runs. Run after changing the data or the prose:

    node scripts/fill-numbers.cjs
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

const file = path.join(root, 'index.html');
let missing = 0, n = 0;
const html = fs.readFileSync(file, 'utf8').replace(/<span class="num" ([^>]*)>([^<]*)<\/span>/g, (all, attrs) => {
  const ent = (attrs.match(/data-entity="([^"]+)"/) || [])[1];
  const yr = (attrs.match(/data-year="([^"]+)"/) || [])[1];
  const dp = +((attrs.match(/data-dp="(\d)"/) || [])[1] || 0);
  const yof = (attrs.match(/data-year-of="([^"]+)"/) || [])[1];
  const key = ent ? ent + '|' + yr : yof;
  if (!rows.has(key)) { console.log('  no CSV row for ' + key); missing++; return all; }
  n++;
  return `<span class="num" ${attrs}>${ent ? fmt(rows.get(key), dp) : key.split('|')[1]}</span>`;
});
fs.writeFileSync(file, html);
console.log(`Filled ${n} numbers in index.html.` + (missing ? ` ${missing} had no CSV row.` : ''));
process.exit(missing ? 1 : 0);
