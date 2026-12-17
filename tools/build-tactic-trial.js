// node tools/build-tactic-trial.js
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {map,...scenes}=require('./tactic-duels');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const scripts=['data','affinity','lands','sim'].map(f=>read('src/'+f+'.js'));
const trial='const map='+JSON.stringify(map)+';\n'+Object.values(scenes).map(fn=>fn.toString()).join('\n');
const cover=fs.readFileSync(path.join(root,'assets/cover-sky.webp')).toString('base64');
const html=read('tools/tactic-trial.html').replace('/*ART*/',()=>cover)
  .replace('/*SIM*/',()=>scripts.join('\n;\n').replace(/<\/script/ig,'<\\/script'))
  .replace('/*TRIAL*/',()=>trial);
fs.writeFileSync(path.join(root,'英雄阵法试演.html'),html);
