const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const {compare,markdown} = require('./core.cjs');
const read = file => fs.readFileSync(__dirname+'/'+file,'utf8');
const diff = read('sample.diff'), info = read('sample.info');
const run = (...args) => spawnSync(process.execPath,['cli.cjs','sample.diff','sample.info',...args],{cwd:__dirname,encoding:'utf8'});
test('sample separates unmeasured lines',()=>{
  const data = compare(diff,info);
  assert.deepEqual(data.totals,{hit:4,miss:2,unknown:1});
  assert.equal(data.percent,100*4/6);
  assert.match(markdown(data),/3, 5/);
});
test('CRLF and absolute Windows paths',()=>{
  assert.deepEqual(compare(diff.replace(/\r?\n/g,'\r\n'),info.replaceAll('SF:','SF:C:\\work\\')),compare(diff,info));
});
test('duplicate records add hits',()=>{
  assert.equal(compare(diff,info+info).files[0].lines[0].hits,24);
});
test('two possible suffixes never pick a random match',()=>{
  assert.equal(compare(diff,info.replaceAll('SF:','SF:/x/')+info.replaceAll('SF:','SF:/y/')).percent,null);
});
test('new files and content beginning with ++',()=>{
  const data=compare('--- /dev/null\n+++ b/a\n@@ -0,0 +1 @@\n+++i','SF:a\nDA:1,0');
  assert.equal(data.files[0].lines[0].text,'++i');
  assert.equal(data.percent,0);
});
test('replacement and later hunk use new line numbers',()=>{
  const result=compare('--- a/x\n+++ b/x\n@@ -1 +1 @@\n-old\n+new\n@@ -7,0 +8 @@\n+last','SF:x\nDA:8,1');
  assert.deepEqual(result.files[0].lines.map(x=>x.line),[1,8]);
});
test('malformed inputs fail clearly',()=>{
  assert.throws(()=>compare(diff.slice(0,-5),info));
  assert.throws(()=>compare(diff,'DA:1,9'));
  assert.throws(()=>compare('',info));
});
test('markdown does not include source text',()=>assert.doesNotMatch(markdown(compare(diff,info)),/Invalid quantity/));
test('threshold uses raw percentage',()=>{
  assert.equal(run('--min=66').status,0);
  assert.equal(run('--min=67').status,1);
  assert.equal(run('--min=110').status,2);
});
test('strict mode fails on unknowns',()=>assert.equal(run('--strict').status,1));
test('JSON excludes code',()=>{
  const r = run('--json');
  assert.equal(JSON.parse(r.stdout).files[0].lines[0].text,undefined);
});
