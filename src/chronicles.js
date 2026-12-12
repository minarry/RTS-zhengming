// 离线成长簿、四卷战役与战场目标。原始兵种、建筑、技能和画面从当前游戏读取。
(() => {
'use strict';
const {S,$,storage,show:screen,esc,pic,renderPics,set,modal,hide}=UI;
const host=$('chronicles'),panel=$('missionHUD'),races=DATA.races,V=Annals.volumes,P=StoryMission.plans;
const tones=['#ffd18c','#ffab74','#85e3e2','#edb7ea'],num='一二三四',focus=['并盾反击','追击禁法','借盾破阵','牵魂回生'];
const practiceIds=['beacon','venom','cross','ferry'],roman=['壹','贰','叁','肆'];
const stars=n=>'<span class="jrStars" aria-label="'+n+' 星">'+'★'.repeat(n)+'<i>'+'☆'.repeat(3-n)+'</i></span>';
const button=(action,label,cls='',ext='')=>'<button type="button" class="'+cls+'" data-jr="'+action+'" '+ext+'>'+label+'</button>';
const stamp=t=>[Math.floor(t/60),Math.floor(t%60)].map(v=>('0'+v).slice(-2)).join(':');
const key=Journey.format,lessonIds=Drill.lessons.map(l=>l.id);
const data=Journey.merge(storage.get(key,null),null,lessonIds);
function exportProgress(){
 const a=document.createElement('a');
 a.download='Jiuzhou-Progress.json';
 a.href=URL.createObjectURL(new Blob([Journey.serialize(data)],{type:'application/json'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
async function importProgress(input){
 const f=input.files?.[0];if(!f)return;
 try{
  if(f.size>64000)throw Error();
  const raw=await f.text();
  if(!input.isConnected||S.screen!=='chronicles')return;
  Object.assign(data,Journey.upload(data,raw,lessonIds));
 }catch{
  input.value='';UI.toast('未能读取。请选择从新版成长簿导出的 JSON 文件。');return;
 }
 UI.toast('已合并记录，保留了更高星级、最快用时和两路结局');
 saved();show('record',r);
}
const saved=()=>{if(!storage.put(key,data))UI.toast('浏览器不允许保存，进度只在本次打开期间保留')};
let page='home',r=0,index=0,route='forge',prior=null,paintFrame=0;
const id=(x,j)=>x+'-'+j;
const rank=(x,j)=>data.wins[id(x,j)]?.stars||0;
const cleared=x=>V[x].chapters.filter((_,j)=>rank(x,j)).length;
const complete=()=>V.every((_,i)=>cleared(i)===4);
const count=obj=>Object.keys(obj).length;
function award(type,a,b){
 if(type==='practice')data.practice[a]=Math.max(data.practice[a]||0,b);
 else if(type==='drill')data.drill[a]=true;
 else if(type==='squad')data.squad[a+'-'+b]=true;
 saved();
}
// Short windows can only show part of the story. Keep a visible way to turn
// the page even with overlay scrollbars or a mouse with no wheel.
let pageWatch;
function paging(body,footer){
 if(!body||!footer||typeof ResizeObserver==='undefined')return;
 const turn=document.createElement('button');
 turn.className='jrScroll';turn.hidden=true;
 footer.insertBefore(turn,footer.querySelector('.jrResultLine .jrSoft,.jrGold'));
 const bottom=()=>body.scrollHeight-body.clientHeight-body.scrollTop<2;
 const sync=()=>{
  turn.hidden=body.scrollHeight<=body.clientHeight+1;
  turn.textContent=bottom()?'回到开头 ↑':'向下阅读 ↓';
 };
 turn.onclick=()=>{body.scrollTop=bottom()?0:body.scrollTop+Math.max(1,body.clientHeight-24);sync()};
 body.addEventListener('scroll',sync,{passive:true});
 pageWatch=new ResizeObserver(sync);
 pageWatch.observe(body);
 for(const row of body.children)pageWatch.observe(row);
 sync();
}
function pageReset(){
 Sound.stopPreview();
 pageWatch?.disconnect();pageWatch=null;
 cancelAnimationFrame(paintFrame);Drill.close();host.onclick=null;host.innerHTML='';host.scrollTop=0;
}
function artwork(el,idx){
 const art=$('artscape').children[idx];
 const raw=getComputedStyle(art).backgroundImage;
 el.style.backgroundImage=raw.slice(raw.lastIndexOf('url('));
}
function music(){return button('sound',icon(S.sound?'sound':'mute'),'jrMute','aria-label="声音设置" title="声音设置 · 右键切换静音" aria-haspopup="dialog" aria-expanded="false"')}
function heading(action,label){
 return '<header class="jrTop">'+button(action,'‹　'+label,'jrBack')+'<div class="jrNav">'+
  button('hub','四族列传',page==='hub'||page==='volume'?'active':'')+
  button('drill','演武场')+button('squad','流派研习')+button('train','随军实战',page==='train'?'active':'')+
  '</div>'+button('record','成长簿','jrLedger')+music()+'</header>';
}
function render(body){
 host.innerHTML='<div class="jrPage">'+body+'</div>';
 host.className='jrScreen jr-'+page;
 host.style.setProperty('--sigil',tones[r]);host.scrollTop=0;
 host.querySelectorAll('[data-plate]').forEach(el=>artwork(el,+el.dataset.plate));
 renderPics(host);
 paging(host.querySelector('.jrText,.jrLeaves'),host.querySelector('.jrGo,.jrResultLine'));
 const art=$('jrHero');
 const recall=host.querySelector('.jrRecall');
 if(recall)recall.ontoggle=()=>{
  const text=recall.parentElement;
  if(recall.open&&text.scrollHeight>text.clientHeight)text.scrollTop=text.scrollHeight;
  else if(!recall.open)text.scrollTop=0;
 };
 if(art){
  const sample=document.createElement('button');
  sample.type='button';sample.className='jrListen';sample.innerHTML=icon('sound')+' 试听';
  sample.title='依次试听主角选中、移动、攻击和英雄技';
  let next=0;
  sample.onclick=()=>{
    const key=['select','move','attack','e'][next++%4];
    Sound.reply(r,V[r].unit,key,{story:true,hero:key==='e',preview:true});
  };
  art.parentElement.append(sample);
  const e={id:1,portrait:true,race:r,team:0,type:V[r].unit,face:1,hp:120,maxHp:120,level:[1,2,4,4][index],hero:index===3,progress:1,order:{type:'idle'},lastStrike:-10,lastHurt:-10};
  const ctx=art.getContext('2d'),[w,h,b]=Art.extent(e.type,false,e.hero);
  const z=Math.min(390/(w*2),330/(h+b+20));
  const tick=t=>{
   if(!art.isConnected||host.hidden)return;
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,480,390);ctx.translate(240,350-b*z);ctx.scale(z,z);
   Art.draw(ctx,e,t/1000,true);paintFrame=requestAnimationFrame(tick)
  };
  tick(performance.now());
 }
 host.onclick=async e=>{
  const b=e.target.closest('[data-jr]');if(!b||b.disabled)return;
  const [a,v]=b.dataset.jr.split(':');
  if(a==='step')return milestones()[+v][4]();
  if(a==='home'){pageReset();page='home';screen('home');UI.chooseRace(r);$('chronicleOpen').focus();return}
  if(a==='export')return exportProgress();
  if(a==='import')return $('jrFile').click();
  if(a==='sound')return UI.Mixer.open(b,r);
  if(a==='vol')return show('volume',+v);
  if(a==='chapter')return show('volume',r,+v);
  if(a==='record'||a==='hub'||a==='train')return show(a,r);
  if(a==='learn')return show('drill',r,v);
  if(a==='squad'||a==='drill')return show(a,r,v||undefined);
  if(a==='assist'){data.assist=!data.assist;saved();return show('volume',r,index)}
  if(a==='start')return launch(r,index);
  if(a==='branch')return show('decision',r);
  if(a==='decide'){data.branch[r]=+v;saved();return show('volume',r,3)}
  if(a==='team')return show('train',+v,route);
  if(a==='path')return show('train',r,v);
  if(a==='play')return show('practice',r,route);
  if(a==='story')return show('epilogue',r);
 };
}
// Each suggestion is derived from a real outcome. All schools remain optional.
function milestones(){
 const lesson=Drill.lessons.find(l=>l.race<0&&!data.drill[l.id]);
 const main=Object.keys(data.squad)[0]?.split('-'),f=main?+main[0]:r,k=main?.[1]||'forge';
 const lane=races[f].paths[k].name;
 const started=V.findIndex((v,i)=>cleared(i)>0&&cleared(i)<4);
 const selected=cleared(r)<4?r:started<0?0:started;
 const anyBook=V.some((v,i)=>cleared(i)===4);
 const best=Math.max(0,...Object.values(data.practice));
 return [
  ['初试身手',!!count(data.drill),'完成一场演武','试一招「巧破城机」',()=>show('drill',r,'armor')],
  ['领兵入阵',!!count(data.wins),'任一列传过一关','读'+V[r].hero+'的第一关',()=>show('volume',r,0)],
  ['通晓战法',!lesson,'完成六场基础演武',lesson?'练习「'+lesson.title+'」':'重温基础演武',()=>show('drill',r,lesson?.id||'armor')],
  ['熟习连携',practiceIds.some(id=>data.drill[id]),'完成一场本族连携','练'+races[r].name+'连携',()=>show('drill',r,practiceIds[r])],
  ['排兵布阵',!!main,'在研习中记下阵容','记下一套'+races[f].name+'阵容',()=>show('squad',f,k)],
  ['独当一面',best>=2,'随军实战获两星','用「'+lane+'」打到两星',()=>show('train',f,k)],
  ['传主成名',anyBook,'打通一卷列传','继续《'+V[selected].name+'》',()=>show('volume',selected)],
  ['出师',best>=3,'三星击败入门电脑','挑战三星实战',()=>show('train',f,k)]
 ];
}
function suggestion(){
 const steps=milestones(),next=steps.findIndex(s=>!s[1]);
 return next<0?button('record','已出师　·　查看成长簿　›','jrSuggest'):
  button('step:'+next,'下一步　'+steps[next][3]+'　›','jrSuggest');
}
function trail(){
 const steps=milestones();
 return '<div class="jrTrail">'+steps.map(([name,done,tip],i)=>button('step:'+i,'<b>'+(done?'✓ ':i+1+'　')+name+'</b><span>'+tip+'</span>',done?'acquired':'')).join('')+'</div>';
}
const exercises=[['counter','armor','beacon','hero'],['mixed','mind','venom','hero'],['mind','cross','marks','hero'],['mind','armor','ferry','hero']];
function hub(){
 const total=count(data.wins),done=count(data.drill);
 const tasks=[['drill','rank','先练一招','10 场短练 · 伤害与连携',done+' / 10'],['squad','lan','学会配兵','八条路线 · 看阵容与转型',count(data.squad)+' / 8'],['train','swords','带队实战','入门 AI · 逐步引导',Object.values(data.practice).reduce((s,x)=>s+x,0)+' / 12 ★']];
 render(heading('home','游戏主界面')+
 '<div class="jrTitle"><div><div class="jrOver">九州·争鸣　 /　四族列传</div><h1>'+Annals.title+'</h1><p>'+Annals.prologue+'</p></div>'+
 '<div class="jrCount">'+(complete()?button('story','读共同尾声　→','jrGold'):'<b>'+('0'+total).slice(-2)+'</b><span> / 16　已过关</span>')+'</div></div>'+
 '<div class="jrCovers">'+V.map((v,j)=>button('vol:'+j,
  '<div class="jrPlate" data-plate="'+j*2+'"></div>'+
  '<div class="jrSeal">'+crest(j)+'<span>'+races[j].title+'</span><i>卷'+roman[j]+'</i></div>'+
  '<div class="jrLabel"><small>'+races[j].name+'　/　'+v.hero+'</small><h2>'+v.name+'</h2><p>'+focus[j]+'　·　'+(cleared(j)===4?'已得'+v.relic:cleared(j)?'续读第'+num[cleared(j)]+'关':j===0?'新手推荐':'从序章开始')+'</p>'+
  '<div class="jrPips">'+v.chapters.map((ch,k)=>'<i class="'+(rank(j,k)?'lit':'')+'"></i>').join('')+'<b>'+cleared(j)+'/4　→</b></div></div>',
  'jrCover','style="--vol:'+tones[j]+'"')).join('')+'</div>'+
 '<div class="jrBreak"><b>初阵学堂</b><span>任选一卷开战，也可按成长簿逐项练习。</span>'+suggestion()+'</div>'+
 '<div class="jrLessons">'+tasks.map(([go,ico,name,info,measure])=>button(go,icon(ico)+'<div><b>'+name+'</b><p>'+info+'</p></div><small>'+measure+'　›</small>','jrTile')).join('')+'</div>');
}
function teamTabs(){
 return '<div class="jrTeams">'+races.map((v,j)=>button('team:'+j,crest(j)+v.name,r===j?'active':'')).join('')+'</div>';
}
function training(){
 const faction=races[r],keys=['forge','shrine'];
 render(heading('hub','回到列传')+'<div class="jrTitle"><div><div class="jrOver">初阵学堂　/　随军实战</div><h1>从第一座兵营开始</h1><p>玉带川 · 入门电脑 · 无迷雾逐鹿。随军指引跟着操作推进，选定路线只影响教学建议。</p></div></div>'+teamTabs()+
 '<div class="jrPractice">'+keys.map((k,j)=>button('path:'+k,'<div class="jrPlate" data-plate="'+(r*2+j)+'"></div><div><small>'+faction.defs[k].name+'</small><h2>'+faction.paths[k].name+'</h2><p>'+faction.paths[k].desc+'</p></div>','jrRoute '+(k===route?'active':''))).join('')+'</div>'+
 '<div class="jrResultLine">'+stars(data.practice[r]||0)+'<p>训练战兵并占点得一星，再施放战技、晋升选天赋、升级主城并完成所选初阶得二星，随后获胜得三星。</p>'+button('squad:'+route,'查看搭配','jrSoft')+button('play','带队出征　→','jrGold')+'</div>');
}
function troopLine(types,x){
 const freq=types.reduce((out,k)=>{out[k]=(out[k]||0)+1;return out},{});
 return '<div class="jrUnits">'+Object.entries(freq).map(([k,q])=>'<div title="'+esc(races[x].defs[k].desc)+'">'+pic(x,k)+'<span>'+races[x].defs[k].name+(q>1?'<em>×'+q+'</em>':'')+'</span></div>').join('')+'</div>';
}
function detail(){
 const v=V[r],c=v.chapters[index],p=P[r][index],state=data.wins[id(r,index)];
 const j=(index===2||index===3&&data.branch[r])?1:0;
 const exercise=Drill.lessons.find(l=>l.id===exercises[r][index]);
 const call=races[r].paths[races[r].defs[v.unit].advanced.branch].call;
 const intro=['一级主城 · 主角 1 级','二级主城 · '+races[r].paths.forge.name+'初阶','二级主城 · 主角 4 级，按 I 晋升','三级主城 · '+races[r].paths[j?'shrine':'forge'].name+'专精'];
 const line=[v.unit,...p.army,...(index===3?data.branch[r]?['seeker','avatar']:['warden','titan']:[]),...(data.assist?['ranged','ranged','mage']:[])];
 render(heading('hub','四卷总览')+
 '<div class="jrVol"><aside class="jrPerson"><div data-plate="'+(r*2+j)+'" class="jrPlate"></div><div class="jrHistory"><small>卷'+roman[r]+'　·　'+v.name+'</small><h1>'+v.hero+'</h1><p>'+races[r].title+'　/　'+races[r].defs[v.unit].name+'</p></div><canvas id="jrHero" width="480" height="390"></canvas><div class="jrBio"><b>“'+v.quote+'”</b><p>'+v.bio+'</p><div class="jrStudy">'+
 button('learn:'+exercise.id,icon('advanced')+' 练习 · '+exercise.title)+button('squad:'+(j?'shrine':'forge'),icon('lan')+' 研习流派')+'</div></div></aside>'+
 '<div class="jrQuest"><div class="jrTabs">'+v.chapters.map((ch,k)=>{
  const lock=k>0&&!rank(r,k-1);
  return button('chapter:'+k,'<small>第'+num[k]+'关</small><b>'+ch.title+'</b>'+(lock?'<span>待解锁</span>':stars(rank(r,k))),index===k?'active':'',lock?'disabled':'');
 }).join('')+'</div>'+
 '<div class="jrText"><div class="jrSub">'+S.builtin[p.map].name+'　·　限时 '+stamp(p.sec+(data.assist?65:0))+'　·　'+intro[index]+'</div>'+
 '<h2>'+c.title+'</h2><p>'+c.intro+'</p><blockquote><b>'+c.speaker+'</b>　“'+c.line+'”</blockquote>'+
 '<div class="jrTactic"><b>主目标　'+p.objective+'</b><p>'+p.hint+'</p><span>加星　'+v.hero+'存活　 /　'+p.bonus+'</span></div>'+
 troopLine(line,r)+
 (index>=2?'<div class="jrCall">'+(index===2?'I 确认晋升 → L 选天赋':'主角已晋升，按 L 选天赋')+'　·　E 施展「'+races[r].defs[v.unit].advanced.name+'」并发出「'+call.name+'」号令</div>':'')+
 (index===3?'<div class="jrFork">援军　'+(data.branch[r]?v.choice.b:v.choice.a)+'　'+button('branch','重选援军')+'</div>':'')+
 (state?'<details class="jrRecall"><summary>重读过关故事　·　最佳用时 '+stamp(state.time)+'</summary><p>'+c.turn+'</p><p>'+c.ending+'</p></details>':'')+
 '</div><div class="jrGo">'+button('assist',data.assist?'✓　援护开启':'开启援护','jrSoft')+'<small>增派三人<br>延长 65 秒</small>'+button('start',state?'重新挑战　→':'进入战场　→','jrGold')+'</div></div></div>');
}
function decision(){
 const v=V[r],q=v.choice;
 render(heading('chapter:2','回到本卷')+'<div class="jrTitle"><div><div class="jrOver">卷'+roman[r]+'　/　最后的援军</div><h1>渡铃将响</h1><p>'+q.ask+'</p></div></div>'+
 '<div class="jrPractice decision">'+['forge','shrine'].map((k,j)=>button('decide:'+j,'<div class="jrPlate" data-plate="'+(2*r+j)+'"></div><div><small>'+races[r].paths[k].name+'专精　/　终关援军</small><h2>'+(j?q.b:q.a)+'</h2><p>'+races[r].defs[k].trains.map(t=>races[r].defs[t].name).join(' ＋ ')+'　→</p><p>'+races[r].paths[k].levels[1].desc+'</p></div>','jrRoute')).join('')+'</div>'+
 '<p class="jrNote">选择决定末关的同行者、专精方向与战后故事。重玩时可以重新选择。</p>');
}
function ledger(final=false){
 const all=complete();
 render(heading('hub','四卷总览')+'<div class="jrTitle"><div><div class="jrOver">九州·争鸣　 /　'+(final?'尾声':'成长簿')+'</div><h1>'+(final?'下一次开渡':'归雁留痕')+'</h1><p>'+(final?Annals.epilogue:'集齐四件信物，解锁共同尾声。进度保存在当前浏览器。换设备、文件或浏览器前可导出，合并时保留最佳成绩。')+'</p></div>'+(final?'':'<div class="jrFiles">'+button('export','导出进度','jrSoft')+button('import','合并进度','jrSoft')+'<input type="file" accept=".json,application/json" id="jrFile" hidden></div>')+'</div>'+
 (final?'':trail())+'<div class="jrLeaves">'+V.map((v,j)=>{
  const end=data.wins[id(j,3)],branches=end?.choices||[];
  return '<article style="--vol:'+tones[j]+'"><div>'+crest(j)+'<h2>'+v.hero+'　·　'+(end?v.relic:'未得信物')+'</h2>'+button('vol:'+j,'本卷　→')+'</div>'+
   '<small>列传 '+cleared(j)+'/4　·　流派 '+['forge','shrine'].filter(k=>data.squad[j+'-'+k]).length+'/2　·　实战 '+stars(data.practice[j]||0)+'</small>'+
   '<p>'+(end?v.truth:v.bio)+'</p>'+branches.map(c=>'<p class="jrEcho">'+(c?v.choice.afterB:v.choice.afterA)+'</p>').join('')+'</article>';
 }).join('')+'</div><div class="jrResultLine"><b>演武 '+count(data.drill)+' / 10　　列传 '+Object.values(data.wins).reduce((n,o)=>n+o.stars,0)+' / 48 ★</b>'+button('drill','练一招','jrSoft')+(all&&!final?button('story','共同尾声　→','jrGold'):button('hub','回到四卷','jrGold'))+'</div>');
 if(!final)$('jrFile').onchange=e=>importProgress(e.target);
}
function launch(x,i){
 if(i===3&&data.branch[x]===undefined)return show('decision',x);
 pageReset();page='battle';data.last=x;saved();
 Battle.start(StoryMission.config(x,i,data.branch[x]||0,data.assist),0);
}
function show(to='hub',race=r,arg){
 pageReset();screen('chronicles');page=to;r=Number.isInteger(race)&&V[race]?race:0;
 if(to!=='practice')Sound.scene('menu',r);
 const exit=()=>prior==='volume'?show('volume',r,index):prior==='train'?show('train',r,route):show(prior==='record'?'record':'hub',r);
 if(to==='drill'||to==='squad'){
  host.className='jrScreen module';
  if(to==='drill')return Drill.open(host,{race:r,id:arg,done:Object.keys(data.drill),onExit:exit,onWin:k=>award('drill',k)});
  return Squad.open(host,{race:r,route:arg||'forge',done:Object.keys(data.squad),onExit:exit,onPractice:(j,k)=>show('practice',j,k),onRead:(j,k)=>award('squad',j,k)});
 }
 prior=to;
 if(to==='practice'){
  page='battle';
  return Battle.start({races:[r,(r+1)%4],map:S.builtin[0],conquest:true,fog:false,difficulty:4,personality:'auto',mentor:{route:arg==='shrine'?'shrine':'forge'}},0);
 }
 if(to==='train'){route=arg==='shrine'?'shrine':'forge';return training()}
 if(to==='decision'&&rank(r,2))return decision();
 if(to==='volume'){
  index=Math.min(3,cleared(r),Number.isInteger(arg)?Math.max(0,arg):3);
  if(index===3&&data.branch[r]===undefined)return decision();
  return detail();
 }
 if(to==='record'||to==='epilogue'&&complete())return ledger(to==='epilogue');
 hub();
}
function start(g,actions){
 const m=g.mission;

 $('arena').classList.add('storyBattle');panel.hidden=false;
 const canSplit=m.kind==='split';
 const row=(action,label)=>'<button data-field="'+action+'">'+label+'</button>';
 panel.innerHTML='<header><b>'+m.book.hero+' · '+m.chapter.title+'</b><time></time></header>'+
 '<div class="jrBrief"><strong>'+m.plan.objective+'</strong><p id="jrState"></p><p id="jrTip"></p><button type="button" id="jrAdvance" data-field="advance" hidden></button><div id="jrExtra"></div></div>'+
 '<div class="jrCmd">'+row('actor','选主角')+row('look','看目标')+row('go','进攻目标')+(m.cart?row('escort','护送'):canSplit?row('wing','分兵'):'')+'</div>'+
 '<footer>'+row('help','任务与操作')+row('toggle','收起')+'</footer>';
 panel.onclick=e=>{
  const a=e.target.closest('button')?.dataset.field;
  if(!a||!g.active())return;
  const {choose,notify,resetInput,resume}=actions,d=m.focus;
  if(a==='advance'){
   if(m.hero.hp<=0)return;
   choose([m.hero],false,true);
   return m.hero.hero?actions.talents():actions.appointments();
  }
  if(a==='toggle'){
   const folded=panel.classList.toggle('folded');e.target.textContent=folded?'展开':'收起';return;
  }
  if(a==='help'){g.paused=true;resetInput();manual(g,resume);return}
  if(a==='look'){g.scene.center(d);return}
  if(a==='actor'){
   if(!g.sim.get(m.hero.id))return notify('主角已撤离本关。其余战兵仍可完成任务。');
   return choose([m.hero],true);
  }
  const army=g.sim.entities.filter(o=>o.team===0&&!o.building&&o.type!=='worker'&&o.hp>0);
  if(a==='escort'){
   m.follow=!m.follow;
   if(!m.follow)m.order(0,[m.cart],'stop',m.cart);
   notify(m.follow?'护送开启　先清敌，再让地面部队带路':'停止护送　可单独选中工人移动');
   refresh(g);return;
  }
  if(!army.length)return notify('请回到兵营训练战兵');
  if(a==='wing'){
   const rear=army.filter(u=>!u.air&&Math.hypot(u.x-m.anchor.x,u.y-m.anchor.y)<3.6);
   if(rear.length<3||m.anchor.owner!==0)return notify('先让至少三名地面战兵占住中央坛。');
   const detachment=army.filter(u=>!rear.slice(0,Math.min(4,Math.floor(rear.length/2))).includes(u));
   choose(detachment,true);
  }else{
   const ids=new Set(g.ids),sel=army.filter(e=>ids.has(e.id));
   choose(sel.length?sel:army,false,true);
  }
  const attack=d.team===1||d.wild;
  actions.target({x:d.x,y:d.y},attack?d:null,false,attack?'attack':'attackMove');
  g.scene.center(d);
 };
 if(m.i===2)actions.notify('主角达到 4 级，按 I 确认晋升，再按 L 选天赋');
 if(m.i===3)actions.notify('主角已晋升　按 L 选天赋，E 施展英雄技和号令');
 actions.notify('已选中小队　右键移动或攻击，D 开关自动战技');
}
function advice(m){
 const s=m.s;
 if(m.depleted)return '前军失守！按空格回主城，点兵营按 Q 补兵。';
 if(m.cart&&m.follow)return '工人会在危险处停下。清掉追兵，前后相距别超过 9 格。落队时可关掉护送，单选工人右键移动。';
 if(m.kind==='split'&&m.anchor.owner===0&&s.war.count(0)<2)return '点「分兵」保留一队守坛，其他人将赶赴灵泉。';
 if(m.kind==='bridge'){
  if(!m.wave)return '点下方「进攻目标」带全队上桥。也可按 A 再左击坛心。等地面兵占住玉带坛。';
  if(!m.bonus){
   if(m.party.some(u=>u.hp>0&&s.canCounter(u)))return '可反击！立即按 F2 选全军，点「进攻目标」，打出反击。';
   return '按 F2 选全军，再按 H 驻守。站稳 2 秒并受伤后，头顶会亮起「可反击」。';
  }
  return '反击成功。把地面兵留在坛心，Q 开盾，敌人进圈会暂停计时。';
 }
 if(m.kind==='hunt'&&m.recover)return '信使已倒下。点「进攻目标」追击守鼓残影，直到抢回夔鼓。';
 if(m.kind==='dragon'&&m.dragon.hp<=0)return '蛟已退去。按 F2 选全军，点「进攻目标」回坛，再守住 8 秒。';
 if((m.kind==='last'||m.kind==='sky')&&!m.onDuty)return '按 F2 选全军，点「进攻目标」前往前哨。空军先到时记得等地面战兵。';
 return m.plan.hint;
}
function refresh(g){
 if(!g.mission||g.ended||panel.hidden)return;
 const m=g.mission,clock=panel.querySelector('time'),left=Math.ceil(m.deadline-m.s.time);
 clock.textContent=stamp(Math.max(0,left));clock.classList.toggle('warn',left<25);
 $('jrState').textContent=m.status;
 $('jrTip').textContent=advice(m);
 const promote=$('jrAdvance'),u=m.hero;
 promote.hidden=u.hp<=0||(u.hero?!!u.talent:!!m.s.promoteError(u));
 if(!promote.hidden)promote.textContent=m.book.hero+(u.hero?'　选天赋　L':'　确认晋升　I');
 $('jrExtra').textContent=(m.bonus?'★ ':'☆ ')+m.plan.bonus;
 if(m.cart)panel.querySelector('[data-field="escort"]').textContent=m.follow?'停护送':'护送';
}
function manual(g,back){
 const m=g.mission;
 modal('本关军令','<section class="jrHelp readingPane"><h3>'+m.chapter.title+'　·　'+m.plan.objective+'</h3>'+
 '<p>'+m.plan.hint+'</p><p>F2 选全军。按 A 后左击地面，沿途自动迎敌。右键指定目标。点「进攻目标」会向当前任务目标派出选中的战兵，未选战兵时派全军。</p>'+
 '<p>按 Q 或 E 用技能，D / F 分别切换自动战技与自动英雄技。按 K 试算伤害。按 R 撤回半血伤兵。</p><p>到 4 级按 I 确认晋升，L 选天赋，E 发动绝技和流派号令。选主城按 U 升级，每级开放一个英雄名额。同一兵种每局限一次。英雄阵亡 30 秒后可用其他兵种补位。</p>'+
 '<p>右上角「看目标」定位，点击屏幕边缘箭头也能跳转。Tab 查全图，P 暂停。可用后方基地补兵，失去全部战兵 25 秒后失败。</p>'+
 '<p>列传按关卡目标判胜，不积威望。关卡可预派高阶援军，后续训练仍需满足科技要求。过关一星，主角生还再得一星，'+m.plan.bonus+'再得一星。</p></section><div class="actions"><button id="jrContinue" class="primary">继续</button></div>',back,true);
 $('jrContinue').onclick=()=>{hide();back()};
}
function clear(){
 panel.hidden=true;panel.innerHTML='';panel.onclick=null;panel.classList.toggle('folded',false);
 $('arena').classList.toggle('storyBattle',false);
}
function finish(g,leave){
 const m=g.mission,{r:x,i:j,chapter:c,book:v,s}=m,win=s.winner===0;
 if(win){
  const k=id(x,j),old=data.wins[k]||{};
  const choices=new Set(old.choices||[]);if(j===3)choices.add(m.choice);
  data.wins[k]={time:Math.min(old.time??Infinity,s.time),stars:Math.max(m.stars,old.stars||0),choices:[...choices]};
  saved();
 }
 const note=win?c.ending:c.retry,foe=win?(j===3?'本卷完':'过关'):(m.failed||'本关未成');
 clear();
 const award=win&&(j===3)?'<div class="jrTreasure"><b>信物　'+v.relic+'</b><p>'+v.truth+'</p><p>'+(m.choice?v.choice.afterB:v.choice.afterA)+'</p></div>':'';
 const list='<div class="jrFeat"><span>'+(win?'★':'☆')+' '+m.plan.objective+'</span><span>'+(win&&m.hero.hp>0?'★':'☆')+' '+v.hero+'存活</span><span>'+(win&&m.bonus?'★':'☆')+' '+m.plan.bonus+'</span></div>';
 const recovery=Drill.lessons.find(l=>l.id===exercises[x][j]);
 const main=win?j===3?complete()?'阅读尾声':'再读一卷':j===2?'选择援军':'下一关':'再试一次';
 const body='<div class="jrDebrief"><div class="jrMast">'+pic(x,v.unit)+'<div><h3>'+v.name+' · '+c.title+'</h3><small>'+stamp(s.time)+'　击破 '+g.p.kills+'　战损 '+g.p.lost+'　'+stars(m.stars)+'</small></div></div>'+
 '<p>'+note+'</p>'+award+list+
 (!win?'<p>'+m.plan.hint+'</p><button class="jrSoft" id="jrRecover">先练一招　·　'+recovery.title+'　→</button>':'')+
 '</div>';
 const actions='<button class="minor" id="jrReturn">返回本卷</button><button class="minor" id="jrReplay">'+(win?'重打本关':m.assist?'普通重试':'援护重试')+'</button><button id="jrNext" class="primary">'+main+'</button>';
 function bind(){
  if(!win)$('jrRecover').onclick=()=>{
   leave();
   // Exiting this lesson should return to the failed chapter, even on replays.
   prior='volume';index=j;show('drill',x,recovery.id);
  };
  $('jrReturn').onclick=()=>{leave();show('volume',x,j)};
  $('jrReplay').onclick=()=>{if(!win)data.assist=!m.assist;leave();launch(x,j)};
  $('jrNext').onclick=()=>{
   leave();
   if(!win)return launch(x,j);
   if(j===3)return show(complete()?'epilogue':'hub',x);
   if(j===2)return show('decision',x);
   show('volume',x,j+1);
  };
 }
 return {caption:foe,body,actions,bind};
}
$('chronicleOpen').onclick=()=>show('hub',S.race);
globalThis.addEventListener('keydown',e=>{
 if(S.screen!=='chronicles'||page==='drill'||!$('shade').hidden||e.key!=='Escape')return;
 e.preventDefault();e.stopImmediatePropagation();
 if(page==='hub')host.querySelector('[data-jr="home"]').click();
 else if(page==='decision')show('volume',r,2);
 else if(page==='squad')host.querySelector('[data-sq="back"]').click();
 else show('hub',r);
},true);
globalThis.Chronicles={show,award,start,refresh,finish,manual,clear};
if(document.body?.dataset?.chronicles==='start')show('hub',data.last);
})();
