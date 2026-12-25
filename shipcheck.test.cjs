const test=require('node:test');
const assert=require('node:assert/strict');
const {imports}=require('./shipcheck.cjs');
const {execFileSync,spawnSync}=require('node:child_process');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');

test('literal references, comments, strings and line numbers',()=>{
  const code=["// require('./bad')","/* import './bad' */","const x=\"require('./bad')\"",
    "import {"," a } from './one'","export * from '../two'","import('./three')","import 'react'"].join('\n');
  assert.deepEqual(imports(code),[{line:4,spec:'./one'},{line:6,spec:'../two'},{line:7,spec:'./three'}]);
});

test('real index, working tree and ignore rules',t=>{
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'shipcheck-'));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd,stdio:'pipe'});
  const write=(file,body='')=>fs.writeFileSync(path.join(cwd,file),body);
  const check=()=>spawnSync(process.execPath,[path.join(__dirname,'shipcheck.cjs'),'--json'],{cwd,encoding:'utf8'});
  git('init','-q');
  write('.gitignore','local.js\n');
  write('Card.js');write('theme.js');write('local.js');write('model.ts');
  fs.mkdirSync(path.join(cwd,'views'));
  write('views/index.tsx');
  write('app.ts',["import './card.js'","import './theme'","import './local.js'",
    "import './absent'","import './views'","import './model.js'"].join('\n'));
  git('add','.gitignore','Card.js','model.ts','app.ts','views/index.tsx');
  const before=git('ls-files','--stage');
  const bad=check();
  assert.equal(bad.status,1,bad.stderr);
  assert.deepEqual(JSON.parse(bad.stdout).issues.map(i=>i.kind),['case','untracked','ignored','missing']);
  assert.deepEqual(git('ls-files','--stage'),before);
  write('app.ts',"import './Card.js'\nimport './theme'\nimport './views'\nimport './model.js'");
  git('add','app.ts','theme.js');
  write('app.ts',"import './unstaged-edit'");
  const good=check();
  assert.equal(good.status,0,good.stderr);
  assert.deepEqual(JSON.parse(good.stdout),{scanned:5,checked:4,issues:[]});
});
