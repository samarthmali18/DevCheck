// PatchLens | MIT | shared by the browser and Node CLI
function compare(diff, lcov) {
  const paths = new Map(), coverage = new Map();
  const clean = s => s.trim().replace(/\\/g, '/').replace(/^\.\//, '');
  let path, old = 0, left = 0, line = 0, headers = 0;
  for (const row of diff.split(/\r?\n/)) {
    if (row.startsWith('\\ No newline')) continue;
    if (old || left) {
      if (row.startsWith('+')) {
        paths.get(path).push({line:line++, text:row.slice(1)});
        left--;
      } else if (row.startsWith('-')) old--;
      else if (row.startsWith(' ')) { old--; left--; line++; }
      else throw Error('Incomplete hunk. Export a fresh unified Git diff.');
      if (old < 0 || left < 0) throw Error('Hunk size mismatch.');
      continue;
    }
    if (row.startsWith('diff --git ')) path = undefined;
    if (row.startsWith('+++ ')) {
      const file = row.slice(4).split('\t')[0];
      if (file.startsWith('"')) throw Error('Quoted path. Use git -c core.quotePath=false diff and check filenames.');
      path = clean(file.replace(/^b\//,''));
      if (!paths.has(path)) paths.set(path, []);
      headers++;
    } else if (row.startsWith('@@')) {
      const m = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(row);
      if (!m || !path) throw Error('Expected a standard unified diff with +++ file headers.');
      old = Number(m[1] ?? 1);
      line = Number(m[2]);
      left = Number(m[3] ?? 1);
    }
  }
  if (old || left) throw Error('Truncated patch. Check the last hunk.');
  if (!headers) throw Error('No text patch found. Choose a Git diff with file headers.');
  let records = 0, mapped;
  for (const row of lcov.split(/\r?\n/)) {
    if (row.startsWith('SF:')) {
      const name = clean(row.slice(3));
      if (!name) throw Error('Empty LCOV source path.');
      if (!coverage.has(name)) coverage.set(name,new Map());
      mapped = coverage.get(name);
    } else if (row === 'end_of_record') mapped = undefined;
    else if (row.startsWith('DA:')) {
      const m = /^DA:([1-9]\d*),(\d+)(?:,.*)?$/.exec(row);
      if (!m || !mapped) throw Error('Expected LCOV SF: paths followed by DA:line,count records.');
      const n = Number(m[1]);
      mapped.set(n, (mapped.get(n) || 0) + Number(m[2]));
      records++;
    }
  }
  if (!records) throw Error('No line counts found. Use an LCOV report with DA: entries.');
  const files = [];
  const totals = {hit:0, miss:0, unknown:0};
  for (const [name, added] of paths) {
    if (!added.length) continue;
    const sources = coverage.has(name) ? [name] :
      [...coverage.keys()].filter(key => key.endsWith('/'+name));
    const counts = sources.length === 1 ? coverage.get(sources[0]) : undefined;
    const match = !sources.length ? 'No matching source' :
      sources.length > 1 ? 'Ambiguous source' : 'Matched';
    const lines = added.map(item => {
      const hits = counts?.get(item.line) ?? null;
      const status = hits === null ? 'unknown' : hits ? 'hit' : 'miss';
      totals[status]++;
      return {...item, hits, status};
    });
    files.push({name, match, lines});
  }
  const measured = totals.hit + totals.miss;
  return {totals, percent: measured ? 100*totals.hit/measured : null, files};
}

function markdown({totals:t,percent,files}) {
  const safe = s => s.replace(/[^a-zA-Z0-9_./ -]/g,c=>'&#'+c.charCodeAt(0)+';');
  const score = percent === null ? 'No measured additions' : percent.toFixed(1)+'% of measured additions covered';
  const rows = ['## PatchLens','',score,'',t.hit+' covered · '+t.miss+' missed · '+t.unknown+' unmeasured','',
    '| File | Missed lines | Unmeasured | Source |','|---|---|---:|---|'];
  for (const f of files) {
    const missed = f.lines.filter(l=>l.status==='miss').map(l=>l.line);
    rows.push('| '+safe(f.name)+' | '+(missed.join(', ')||'—')+' | '+
      f.lines.filter(l=>l.status==='unknown').length+' | '+f.match+' |');
  }
  rows.push('', 'Unmeasured lines are excluded. Check the report came from the same revision.');
  return rows.join('\n');
}
if (typeof module !== 'undefined') module.exports = {compare,markdown};
