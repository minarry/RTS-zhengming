// node tools/build-fengdu.cjs  (FFMPEG may point to an installed ffmpeg).
// Only reads game data and artwork. The resulting book works away from the project.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p), 'utf8');
const localFF = path.join(root,'check/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe');
const ff = process.env.FFMPEG || (fs.existsSync(localFF) ? localFF : 'ffmpeg');
const titles = ['九州水土','酆都夜市','十二行人物谱','头一个白天'];
const docs = titles.map((name, i) => read('九州志/'+'一二三四'[i]+'·'+name+'.md').replace(/\r/g,'').trim());
require('../src/data.js');
const defs = Object.values(globalThis.DATA.races[3].defs);
const assets = {}, labels = {};
// The web reader loads the plates on demand. The standalone reader embeds the same WebP bytes.
const plateDir=path.join(root,'docs','fengdu');
fs.mkdirSync(plateDir,{recursive:true});
function plate(id,file,name) {
  const target=path.join(plateDir,id+'.webp');
  const original=path.join(root,file);
  const bytes = !fs.existsSync(original) ? fs.readFileSync(target) : execFileSync(ff, ['-v','error','-i',original,'-frames:v','1','-vf',
    "scale=w='min(1536,iw)':h='min(1440,ih)':force_original_aspect_ratio=decrease",
    '-c:v','libwebp','-quality','81','-f','webp','pipe:1'],{windowsHide:true,maxBuffer:12*1024*1024});
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  if(fs.existsSync(original))fs.writeFileSync(target,bytes);
  assets[id]='data:image/webp;base64,'+bytes.toString('base64');
  labels[id]=name;
}
const buildings = ['鬼门关','纸人坊','阴兵冢','孽镜台','奈何桥','寄魂栈','招魂幡','白骨戏台','引魂渡','轮回井'];
const people = docs[2].split(/^## /m).slice(1).map((s,i)=>{
  const [heading,...lines]=s.split('\n');
  const [name,unit,hero]=heading.split(/ · | → /);
  const d=defs.find(x=>x.name===unit);
  assert.equal(d.heroTitle,hero,heading);
  const house=d.advanced.branch==='forge'?'冥契':'灯渡';
  const from=globalThis.DATA.races[3].defs[d.from].name;
  assert(s.includes(from+' · '+house+' · 3-'+i+' / 3-'+(i+22)),heading);
  for(const key of [d.skill.name,d.advanced.name,d.advanced.signature.name])assert(s.includes('「'+key+'」'),key);
  return {name,unit,hero,house,from,body:lines.join('\n').trim(),i};
});
assert.equal(new Set(people.map(p=>p.unit)).size,12);
const acts=Array.from(docs[3].matchAll(/^## (.*)$/gm),m=>m[1]);
const cast=[[2,4],[6,5,9],[7,10],[3,0,1],[8,11]];
assert.equal(new Set(cast.flat()).size,12);
cast.forEach((group,i)=>{
  assert(acts[i+2].startsWith('第'+'一二三四五'[i]+'折'));
  group.forEach(j=>people[j].act=i+2);
});
const names=[...people.map(p=>p.unit),...buildings,...people.map(p=>p.hero)];
for (const [i,name] of names.entries()){
  if(i>=12&&i<22)assert(docs[1].includes(name+'（3-'+i+'）') && defs.some(d=>d.name===name));
  const revised=i===7;
  plate(i, revised?'JiuzhouUE/ArtSource/ModelReview/3-7/v05/Player.png':'JiuzhouUE/Gallery/Atlas/Plates/3-'+i+'.png',
    name+'　·　3-'+i+(revised?'　修订稿 v05':''));
}
plate('river','JiuzhouUE/Gallery/Atlas/Plates/map-0.png','长风渡　·　地标原画');
for(const key of ['cover','beast','spirit','ghost','ghost-ferry']){
  assets[key]='data:image/webp;base64,'+fs.readFileSync(path.join(root,'assets',key+'.webp')).toString('base64');
}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const inline=s=>escape(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
// The manuscript uses headings, paragraphs, emphasis, quotes and simple tables.
function prose(s,chapter){
  let sub=0;
  return s.trim().split(/\n{2,}/).map(block=>{
    if(block.startsWith('### ')){
      const title=block.slice(4);
      const race=['天衡王朝','大荒兽庭','昆仑悬圃','酆都夜市'].findIndex(t=>title.startsWith(t));
      const pic=chapter===1&&race>=0?'<img class="banner" data-img="'+['cover','beast','spirit','ghost'][race]+'" alt="'+title+'">':'';
      return '<h3>'+inline(title)+'</h3>'+pic;
    }
    if(block.startsWith('## ')){
      const id='c'+chapter+'-'+(++sub);
      const group=chapter===4&&cast[sub-3];
      const links=group?'<div class="cast">本折人物　'+group.map(j=>'<a href="#p'+j+'">'+people[j].name+' ↗</a>').join('')+'</div>':'';
      return '<h2 id="'+id+'">'+inline(block.slice(3))+'</h2>'+links;
    }
    if(block.startsWith('>'))return '<blockquote>'+block.split('\n').filter(l=>l!=='>').map(l=>'<p>'+inline(l.replace(/^> ?/,''))+'</p>').join('')+'</blockquote>';
    if(block.startsWith('|')){
      const [headers,divider,...rows]=block.split('\n').map(l=>l.slice(1,-1).split('|').map(x=>x.trim()));
      assert(divider.every(x=>x==='---'));
      const cells=rows.map(row=>{
        assert.equal(row.length,headers.length);
        return '<tr>'+row.map((txt,j)=>{
          const match=txt.match(/（3-(\d+)）/);
          let value=inline(txt);
          if(match)value='<button class="building" data-zoom="'+match[1]+'"><img data-img="'+match[1]+'" alt="">'+value.split('（')[0]+' <small>看原画 ↗</small></button>';
          return '<td data-label="'+headers[j]+'">'+value+'</td>';
        }).join('')+'</tr>';
      });
      return '<table><thead><tr>'+headers.map(t=>'<th>'+inline(t)+'</th>').join('')+'</tr></thead><tbody>'+cells.join('')+'</tbody></table>';
    }
    assert(!block.startsWith('#')&&!block.includes('\n'),block);
    return '<p>'+inline(block)+'</p>';
  }).join('\n');
}
const chapters=[1,2,4].map(n=>{
  const doc=docs[n-1].split('\n').slice(1).join('\n');
  const toc=Array.from(doc.matchAll(/^## (.*)$/gm),([,t],i)=>'<a href="#c'+n+'-'+(i+1)+'">'+t+'</a>').join('');
  const next=n===4?'home':'c'+(n+1);
  const pic={1:'ghost-ferry',2:20,4:'river'}[n];
  const intro=n===1?'<img class="landscape" data-img="'+pic+'" alt="灯渡">':
    '<button data-zoom="'+pic+'" class="landscape scene"><img data-img="'+pic+'" alt="'+labels[pic]+'"><span>原画 ↗</span></button>';
  return '<section id="c'+n+'" class="reader wrap" hidden><aside><a class="folio" href="#c'+n+'">卷'+('〇一二三四'[n])+'</a><div class="contents">'+toc+'</div><a class="top" href="#c'+n+'">↑ 回到卷首</a></aside><article class="prose"><div class="kicker">'+['','四族总纲','城志与风俗','','鬼族列传 · 续篇提案'][n]+'</div><h1>'+titles[n-1]+'</h1>'+intro+prose(doc,n)+'<a class="turn" href="#'+next+'">'+(n===4?'回到封面':'下一卷　'+titles[n])+'　→</a></article></section>';
}).join('\n');
const cards=people.map(({name,unit,hero,house,i})=>'<a class="card" href="#p'+i+'"><div class="crop"><img data-img="'+i+'" alt=""></div><div class="cardtext"><small>'+unit+'　·　'+house+'</small><h3>'+name+'</h3><span>'+hero+'　↗</span></div></a>').join('');
const entries=people.map(({name,unit,hero,house,i,body})=>{
  const prev=(i+11)%12, next=(i+1)%12;
  const bio=body.replace(/\*\*.+? · 3-\d+ \/ 3-\d+\*\*　/,'**当值**　');
  return '<article id="p'+i+'" class="profile" hidden><div class="art">'+
  '<div class="switch"><button data-form="'+i+'" aria-pressed="true">'+unit+'</button><button data-form="'+(i+22)+'" aria-pressed="false">'+hero+'</button></div>'+
  '<button class="portrait crop" data-zoom="'+i+'"><img data-img="'+i+'" alt="'+unit+'"><span>看全图 ↗</span></button><div class="caption">'+labels[i]+'</div></div>'+
  '<div class="prose"><div class="kicker">'+house+'　／　'+people[i].from+'</div><h1>'+name+'</h1><div class="job">'+unit+'　→　'+hero+'</div>'+
  prose(bio,3)+'<a class="scene-link" href="#c4-'+(people[i].act+1)+'">《头一个白天》'+acts[people[i].act]+' ↗</a><div class="adjacent"><a href="#p'+prev+'">←　'+people[prev].name+'</a><a href="#c3">全谱</a><a href="#p'+next+'">'+people[next].name+'　→</a></div></div></article>';
}).join('\n');
const template=read('tools/fengdu-reader.html');
const slots={chapters,entries,cards,intro:docs[2].split('## ')[0].split('\n').slice(1).map(t=>t.trim()).filter(Boolean).join(''),labels:JSON.stringify(labels)};
function render(images){
  const data={...slots,assets:JSON.stringify(images)};
  return template.replace(/@@(\w+)@@/g,(_,key)=>{assert(data[key],key);return data[key]});
}
const web=Object.fromEntries(Object.keys(assets).map(id=>[
  id, (/^\d+$|^river$/.test(id)?'fengdu/':'../assets/')+id+'.webp'
]));
const html=render(assets);
fs.writeFileSync(path.join(root,'九州志·酆都夜市.html'),html);
fs.writeFileSync(path.join(root,'docs','九州志·酆都夜市.html'),render(web));
console.log('四卷 / '+people.length+' 行 / '+names.length+' 份鬼族原画 / '+(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB');
