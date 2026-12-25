#!/usr/bin/env node
const fs = require('node:fs');
const {compare,markdown} = require('./core.cjs');
const args = process.argv.slice(2);
function run() {
  if (args.includes('--help')) {
    console.log('node cli.cjs changes.diff lcov.info [--json] [--min=90] [--strict]');
    return;
  }
  const [patch,report,...options] = args;
  if (!patch || !report || options.some(x=> !/^--(json|strict|min=\d+(\.\d+)?)$/.test(x)))
    throw Error('Check arguments with --help.');
  const min = Number(options.find(x=>x.startsWith('--min='))?.slice(6) ?? 0);
  if (min>100) throw Error('Use a percentage from 0 to 100.');
  const data = compare(fs.readFileSync(patch,'utf8'),fs.readFileSync(report,'utf8'));
  if (options.includes('--json')) {
    for (const file of data.files) for (const line of file.lines) delete line.text;
    console.log(JSON.stringify(data,null,2));
  } else console.log(markdown(data));
  if ((min>0 && (data.percent===null || data.percent<min)) ||
      (options.includes('--strict') && data.totals.unknown)) process.exitCode = 1;
}
try { run(); } catch(e) { console.error('PatchLens:',e.message); process.exitCode=2; }
