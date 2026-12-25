const fs = require('node:fs');
const file = __dirname + '/PatchLens.html';
const html = fs.readFileSync(file,'utf8');
const start = html.indexOf('<script>') + 8;
const end = html.indexOf('</script>', start);
if (start < 8 || end < start) throw Error('Engine block missing');
const engine = fs.readFileSync(__dirname+'/core.cjs','utf8');
if (/<\/script/i.test(engine)) throw Error('Unexpected script terminator');
fs.writeFileSync(file,html.slice(0,start)+'\n'+engine+'\n'+html.slice(end));
