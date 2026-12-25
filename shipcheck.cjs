#!/usr/bin/env node
// Inspect the Git index rather than importing or building project code.
const {execFileSync} = require('node:child_process');
const path = require('node:path').posix;
const fs = require('node:fs');

function git(args,input) {
  return execFileSync('git',args,{input,maxBuffer:128*1024*1024,stdio:['pipe','pipe','pipe']});
}
function inventory() {
  const files = new Map();
  for (const entry of git(['ls-files','--stage','-z']).toString().split('\0')) {
    if (!entry) continue;
    const tab = entry.indexOf('\t');
    const [mode,sha,stage] = entry.slice(0,tab).split(' ');
    if (stage !== '0') throw Error('Resolve Git conflicts before checking imports.');
    files.set(entry.slice(tab+1),{mode,sha});
  }
  return files;
}
function* sources(files) {
  const list = [...files].filter(([name,x]) =>
    x.mode.startsWith('100') && /\.(?:[cm]?[jt]sx?|vue|svelte)$/i.test(name)
    && !name.split('/').includes('node_modules'));
  for(let i=0;i<list.length;i+=64) {
    const batch=list.slice(i,i+64);
    const buf=git(['cat-file','--batch'],batch.map(([,x])=>x.sha+'\n').join(''));
    let start=0;
    for (const [name,x] of batch) {
      const end=buf.indexOf(10,start);
      const [sha,type,size]=buf.toString('ascii',start,end).split(' ');
      if(sha!==x.sha || type!=='blob') throw Error('Cannot read staged source '+name);
      start=end+1;
      yield [name,buf.toString('utf8',start,start+Number(size))];
      start+=Number(size)+1;
    }
  }
}
function imports(code) {
  // Keep newlines so findings point to the staged line, even after comments.
  const tokens = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60/g;
  const clean=code.replace(tokens,s=>s[0]==='/'?s.replace(/[^\n]/g,' '):s);
  const refs=[];
  const re=/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60|\b(?:import\s*(?:\(\s*|(?:[\w$*,{}\s]+?\bfrom\s*)?)|export\s+[\w$*,{}\s]+?\bfrom\s*|require\s*\(\s*)["'](\.{1,2}\/[^'"\r\n]+)["']/g;
  let line=1, last=0;
  for(const m of clean.matchAll(re)){
    if(!m[1])continue;
    line+=clean.slice(last,m.index).split('\n').length-1;
    last=m.index;
    refs.push({line,spec:m[1]});
  }
  return refs;
}
function candidates(base,source) {
  const ext=['.js','.jsx','.ts','.tsx','.mjs','.cjs','.mts','.cts','.json'];
  const names=[base];
  if(/\.[cm]?tsx?$/.test(source) && /\.[cm]?js$/.test(base)){
    names.push(base.replace(/js$/,'ts'));
    if(base.endsWith('.js')) names.push(base.slice(0,-3)+'.tsx');
  }
  return names.concat(ext.map(e=>base+e),ext.map(e=>path.join(base,'index'+e)));
}
function ignored(name) {
  try { git(['check-ignore','-z','--stdin'],name+'\0'); return true; }
  catch(e){ if(e.status===1)return false; throw e; }
}
function audit(){
  const files=inventory(), folded=new Map(), issues=[];
  for(const name of files.keys()){
    const key=name.toLowerCase();
    if(!folded.has(key))folded.set(key,[]);
    folded.get(key).push(name);
  }
  for(const group of folded.values()) if(group.length>1)
    issues.push({file:group[0],line:1,kind:'collision',spec:group.join(' / '),hint:'Give these tracked files distinct names.'});
  let scanned=0, checked=0;
  for(const [file,code] of sources(files)){
    scanned++;
    for(const {line,spec} of imports(code)){
      const [plain]=spec.split(/[?#]/);
      const base=path.join(path.dirname(file),plain);
      if(base==='..'||base.startsWith('../')||base.includes('\\'))continue;
      checked++;
      const names=candidates(base,file);
      if(names.some(name=>files.has(name)))continue;
      const matches=names.flatMap(name=>folded.get(name.toLowerCase())||[]);
      let kind,hint;
      if(matches.length){
        kind='case';
        hint='Match the spelling in Git: '+matches.join(' or ');
      }else{
        const disk=names.find(name=>fs.statSync(name,{throwIfNoEntry:false})?.isFile());
        if(!disk){
          kind='missing';
          hint='Check the path or confirm the build generates this file.';
        }else if(ignored(disk)){
          kind='ignored';
          hint='Check ignore rules for '+disk+'. Keep secrets out of Git.';
        }else{
          kind='untracked';
          hint='Review '+disk+' and stage it only if intended.';
        }
      }
      issues.push({file,line,spec,kind,hint});
    }
  }
  return {scanned,checked,issues};
}
function run(){
  const flags=process.argv.slice(2);
  if(flags.includes('--help'))return console.log('node shipcheck.cjs [--json]   Run from the Git root after staging changes.');
  if(flags.some(f=>f!=='--json'))throw Error('Unknown option. Try --help.');
  if(git(['rev-parse','--show-prefix']).toString().trim())throw Error('Run from the Git repository root.');
  const result=audit();
  if(flags.includes('--json'))console.log(JSON.stringify(result,null,2));
  else{
    for(const {file,line,spec,kind,hint} of result.issues)
      console.log((file+':'+line+' ['+kind+'] '+spec+'  '+hint).replace(/[\x00-\x1f\x7f]/g,'?'));
    console.log(result.scanned+' staged source files | '+result.checked+' relative imports | '+result.issues.length+' findings');
  }
  process.exitCode=result.issues.length?1:0;
}
if(require.main===module){
  try{run();}catch(e){console.error('ShipCheck:',e.stderr?.toString().trim()||e.message);process.exitCode=2;}
}
module.exports={imports,candidates};
