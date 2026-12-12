// Reproduce the school pivot comparisons under the current combat rules.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const file=path.resolve(__dirname,'../src/squad.js');
require(file);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'jiuzhou-trials-'));
const output=path.join(tmp,'comparison.json');
try{
 execFileSync(process.execPath,[path.resolve(__dirname,'playstyles.js'),path.resolve(__dirname,'../src'),output],{stdio:'inherit'});
 const {manifest,games,stages}=JSON.parse(fs.readFileSync(output,'utf8'));
 assert.equal(manifest.length,8);
 const wins=manifest.map(({squads},i)=>{
  for(const [j,expected] of squads.entries()){
   const current=Squad.formation(i,Math.min(j,3),j===4);
   for(const key of ['units','race','tech'])assert.deepEqual(current[key],expected[key]);
  }
  return ['转型','混编转型'].map(stage=>{
   const results=games.filter(g=>stages[g.stage]===stage&&g.pair[0]===i);
   assert.equal(results.length,48);
   return results.filter(g=>g.won===0).length;
  });
 });
 if(process.argv.includes('--write')){
  const source=fs.readFileSync(file,'utf8');
  const old='const pivotWins='+JSON.stringify(Squad.pivotWins)+';';
  assert(source.includes(old),'Unexpected representation of pivotWins');
  fs.writeFileSync(file,source.replace(old,'const pivotWins='+JSON.stringify(wins)+';'));
 }else assert.deepEqual(wins,Squad.pivotWins,'Run node tools/sync-squad.js --write before building.');
 console.log('Verified all 40 lineups and 768 pivot trials.');
}finally{
 if(fs.existsSync(output))fs.unlinkSync(output);
 fs.rmdirSync(tmp);
}
