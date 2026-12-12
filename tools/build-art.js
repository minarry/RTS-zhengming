// Build a portable comparison page from the current game renderers.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const list=['data','frontiers','lands','terrain','art','regalia','architecture','human','beast','spirit','ghost','heroes','effects','codex','wildart','warpaint'];
const scripts=list.map(key=>{
  const file='src/'+key+'.js',src=read(file);
  if(/<\/script/i.test(src))throw Error(file);
  return '<script>\n'+src+'\n</script>';
});
scripts.push('<script>\n'+read('tools/scenery.js')+'\n</script>');
const page=read('tools/art-gallery.html').replace('<!-- game art -->',()=>scripts.join('\n'));
const captions=JSON.parse(page.match(/const motions=(\{[\s\S]*?\n\})/)[1]);
require('../src/data');
for(const race of DATA.races)for(const d of Object.values(race.defs)){
  if(d.building&&!captions[d.name])throw Error('Missing structure caption for '+d.name);
}
for(const [,script] of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(script);
fs.writeFileSync(path.join(root,'四族美术与特效.html'),page);
console.log('Art gallery:',Buffer.byteLength(page),'bytes');
const actors=scripts.filter((_,i)=>['data','art','regalia','architecture','human','beast','spirit','ghost','heroes','effects','codex'].includes(list[i]));
const gallery=read('tools/hero-gallery.html').replace('<!-- game art -->',()=>actors.join('\n'));
for(const [,script] of gallery.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(script);
fs.writeFileSync(path.join(root,'九州·争鸣英雄谱.html'),gallery);
console.log('Hero gallery:',Buffer.byteLength(gallery),'bytes');
