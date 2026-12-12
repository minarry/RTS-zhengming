// Exercise the Web Audio scheduling API with a controllable clock, no devices required.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function setup(){
  const started=[],speech=[],events={},tasks=[];
  const param=()=>({value:1,setValueAtTime(x){this.value=x},setTargetAtTime(x){this.previous=this.target;this.target=x},linearRampToValueAtTime(){},cancelScheduledValues(){}});
  function part(){
    return {gain:param(),threshold:param(),ratio:param(),attack:param(),release:param(),knee:param(),frequency:param(),
      pan:param(),delayTime:param(),playbackRate:param(),connect(n){this.out=n},disconnect(){},start(t){this.startAt=t;started.push(this)},stop(t){this.stopAt=t}};
  }
  let clock;
  class AudioContext{
    constructor(){clock=this;this.currentTime=1;this.state='running';this.destination={}}
    createBuffer(_,n,hz){const data=new Float32Array(n);return {duration:n/hz,getChannelData:()=>data}}
    resume(){this.state='running';return Promise.resolve()}
    suspend(){this.state='suspended';return Promise.resolve()}
  }
  for(const s of ['Gain','DynamicsCompressor','Delay','BiquadFilter','StereoPanner','BufferSource'])AudioContext.prototype['create'+s]=part;
  const host={AudioContext,document:{hidden:false,addEventListener(k,f){events[k]=f}},
    setInterval(f){tasks.push(f);return tasks.length},clearInterval(id){if(id)tasks[id-1]=null},setTimeout(){},clearTimeout(){},
    SpeechSynthesisUtterance:class {constructor(t){this.text=t}},
    speechSynthesis:{getVoices:()=>[{name:'remote',lang:'zh-CN',localService:false}],speak:u=>speech.push(u),cancel(){speech.push('cancel')}}};
  vm.createContext(host);
  for(const file of ['data','score','combat-sound','lines','calls','ambience','landscape-sound','work-sound','audio']){
    vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../src/'+file+'.js'),'utf8'),host);
  }
  const sound=host.Sound;sound.unlock();sound.scene('battle',0,true);started.length=0;
  return {host,sound,started,clock,speech,events,advance(){clock.currentTime+=.1;tasks.forEach(f=>f?.())}}
}
test('Distinct Q and E casts in a single frame retain their own cues. A repeated automatic cast coalesces.',()=>{
  const {sound:s,started:a}=setup();
  for(const [kind,unit] of [['aegis','melee'],['fury','sage']])s.cast(kind,0,true,{unit});
  assert.equal(a.length,10);
  s.cast('fury',0,true,{unit:'sage'});assert.equal(a.length,10);
  s.cast('guard',0,false,{unit:'melee'});s.cast('guard',0,false,{unit:'warden'});
  assert.equal(a.length,18);
  s.cast('guard',0,false,{unit:'melee',manual:true});assert.equal(a.length,22);
});
test('Dense low priority sounds leave space for manual ultimates and danger signals',()=>{
  const {sound:s,started:a}=setup();
  for(let i=0;i<100;i++)s.effect('hit',{material:'机械',preview:true});
  assert.ok(a.length<=31);const old=a.length;
  s.cast('aegis',0,true,{unit:'melee',manual:true});
  s.alert({cue:'baseAttack'},0,0);assert.equal(a.length-old,9);
  assert.ok(a.every(n=>Number.isFinite(n.startAt)&&n.stopAt>n.startAt&&n.playbackRate.value>0));
  assert.ok(a.every(n=>n.buffer.getChannelData(0).some(x=>Math.abs(x)>.01)));
});
test('Panning follows projection. Alert, music, voice, and effects respect separate gains.',()=>{
  const {sound:s,started:a,advance}=setup();
  s.strike('hammer',0,false,false,{pan:-.72});assert.ok(a[0].out.pan.value<-.5);
  s.strike('claw',1,false,false,{pan:.72});assert.ok(a[2].out.pan.value>.5);
  s.mix({fx:0,voice:0,music:0});a.length=0;
  s.reply(1,'worker','select');s.play('order');s.cast('blast',0,true,{unit:'heavy'});advance();
  assert.equal(a.length,0);
  s.alert({cue:'baseAttack'},0,0);assert.equal(a.length,4);
  s.mix({alert:0});s.alert({cue:'heroDeath'},0,0);assert.equal(a.length,4);
});
test('Local speech only, nonverbal fallback, cancellation on mute and hidden page',()=>{
  const {sound:s,host,speech,events,clock,started}=setup();
  assert.equal(s.hasVoice(),false);
  s.reply(0,'worker','select',{id:1});assert.ok(started.length>0);assert.equal(speech.length,0);
  host.speechSynthesis.getVoices=()=>[{lang:'zh-CN',name:'local',localService:true}];
  assert.equal(s.hasVoice(),true);clock.currentTime++;
  s.reply(0,'worker','gather',{id:1});assert.equal(speech.at(-1).voice.name,'local');
  s.alert({cue:'baseAttack'},0,0);assert.equal(speech[1],'cancel');assert.match(speech.at(-1).text,/遇袭/);
  s.enable(false);assert.equal(speech.at(-1),'cancel');
  s.enable(true);s.reply(0,'sage','select',{preview:true});assert.ok(speech.at(-1).text);
  host.document.hidden=true;events.visibilitychange();assert.equal(speech.at(-1),'cancel');assert.equal(clock.state,'suspended');
});
test('Voice cooldowns use the same clock after unmuting, and urgent calls interrupt alert previews',()=>{
  const {host,sound:s,speech}=setup();
  let wall=90000;
  host.performance={now:()=>wall};
  host.speechSynthesis.getVoices=()=>[{lang:'zh-CN',name:'local',localService:true}];
  s.enable(false);s.reply(0,'melee','select');
  wall+=1000;s.enable(true);s.reply(0,'worker','select');
  assert.ok(speech.at(-1)?.text);
  s.preview('alert',0);assert.match(speech.at(-1).text,/遇袭/);
  s.alert({cue:'heroDeath',side:0},0,0);assert.match(speech.at(-1).text,/阵亡/);
});
test('Five stages at bar boundaries, then no battle music on the result page or stale restart',()=>{
  const {host,sound:s,started:a,advance}=setup(),stages=[];
  const play=host.JZScore.step;host.JZScore.step=(...args)=>{stages.push(args[2]);play(...args)};
  for(const [time,heat,danger] of [[0,0,false],[59,0,false],[61,4,false],[65,16,false],[70,9,true]]){
    s.field(time,heat,danger);for(let i=0;i<35;i++)advance();
  }
  assert.deepEqual([...new Set(stages)],[0,1,2,3,4]);
  s.finish('defeat');const n=a.length;for(let i=0;i<100;i++)advance();assert.equal(a.length,n);
  s.scene('battle',1,true);advance();assert.ok(a.length>n);
});
test('Both finales land on the title and finish in 3.3s with independent music and impact controls',()=>{
  const {sound:s,started:a,clock}=setup();
  const signatures=new Set();
  function cue(outcome,music,fx){
    s.mix({music,fx});a.length=0;s.finish(outcome);
    assert.ok(a.every(n=>n.startAt>=clock.currentTime&&n.stopAt>n.startAt&&
      n.stopAt<=clock.currentTime+3.3&&Number.isFinite(n.playbackRate.value)));
    return a.map(n=>[n.startAt-clock.currentTime,n.buffer.duration,n.playbackRate.value]);
  }
  for(const outcome of ['victory','defeat']){
    for(let race=0;race<4;race++){
      s.scene('battle',race,true);
      const phrase=cue(outcome,1,0),effects=cue(outcome,0,1);
      assert.ok(phrase.some(([at])=>at===.8)&&phrase.some(([at])=>at>2));
      assert.ok(effects.filter(([at])=>at===.8).length>=2);
      signatures.add(JSON.stringify(phrase));
      assert.equal(cue(outcome,1,1).length,phrase.length+effects.length);
      assert.equal(cue(outcome,0,0).length,0);
    }
  }
  assert.equal(signatures.size,8);
});
test('Skipping, returning to the menu or restarting stops even future notes; disconnection stays quiet',()=>{
  const {sound:s,started:a,clock}=setup();
  for(const next of [()=>s.finish(null),()=>s.scene('menu'),()=>s.scene('battle')]){
    a.length=0;s.finish('victory');clock.currentTime+=.16;
    assert.ok(a.some(n=>n.startAt>clock.currentTime));
    const count=a.length;
    next();
    assert.equal(a.length,count);
    assert.ok(a.every(n=>n.stopAt<=clock.currentTime+.02));
  }
  a.length=0;s.enable(false);s.finish('defeat');assert.equal(a.length,0);
});
test('Terrain blends in place. Combat, warnings, pause, silence and the result screen control it independently',()=>{
  const {sound:s,host,clock,started:a,events}=setup();
  const map={tiles:Array(1024).fill(1),w:32,h:32};
  const g={sim:{time:0,map,effects:[]},scene:{ox:620,oy:328,top:50,z:1,world:()=>({x:16,y:16}),visible:[]},team:0};
  host.Terrain={seasonOf:()=>3};
  s.mix({music:0,fx:0});s.ambience(g);
  const loops=()=>a.filter(n=>n.loop&&n.stopAt==null);
  assert.ok(loops().length>=2);
  const water=loops().find(n=>n.buffer.duration===5.77);
  const amp=water.out.out, world=amp.out, channel=world.out;
  assert.ok(amp.gain.target>.1);
  function step(){g.sim.time+=.25;clock.currentTime+=.25;s.ambience(g)}
  const n=a.length;
  step();assert.equal(a.length,n);
  s.field(71,17,false);step();assert.equal(world.gain.target,.25);
  s.alert({cue:'baseAttack',side:0},0,0);assert.equal(channel.gain.target,1);
  assert.equal(channel.gain.previous,.19);
  map.tiles.fill(3);step();assert.equal(amp.gain.target,0);
  assert.ok(loops().some(n=>n.buffer.duration===6.31));
  for(let i=0;i<6;i++)step();
  assert.ok(water.stopAt);
  s.pause(true);step();assert.equal(loops().length,0);
  s.pause(false);step();assert.ok(loops().length);
  s.mix({ambient:0});step();assert.equal(loops().length,0);
  s.mix({ambient:.35});step();assert.ok(loops().length);
  host.document.hidden=true;events.visibilitychange();step();assert.equal(loops().length,0);
  host.document.hidden=false;events.visibilitychange();step();assert.ok(loops().length);
  s.enable(false);step();assert.equal(loops().length,0);
  s.enable(true);step();assert.ok(loops().length);
  s.finish('victory');step();assert.equal(loops().length,0);
  s.scene('menu');step();assert.equal(loops().length,0);
});
test('Environment preview has an independent fader. A local hero death does not double its global signal.',()=>{
  const {sound:s,started:a,clock}=setup();
  s.mix({music:0,fx:0,voice:0});s.preview('ambient');
  assert.equal(a.length,9);s.stopPreview();
  assert.ok(a.every(n=>n.stopAt<clock.currentTime+.04));
  a.length=0;s.mix({ambient:0});s.preview('ambient');assert.equal(a.length,0);
  s.mix({fx:.74});s.effect('death',{hero:true,local:true});
  assert.equal(a.length,1);
  s.effect('death',{hero:true,local:false});assert.equal(a.length,3);
  s.mix({alert:0});s.effect('death',{hero:true,local:true});assert.equal(a.length,5);
});
test('Ambient textures are finite, bounded and have quiet seams or smooth end fades',()=>{
  const {host,clock}=setup();
  for(const name of ['wind','water','gorge','leaves','bird','cricket','drop','creak','pick','chop','essence','cargo','wheel','bellows','mallet']){
    const sample=host.JZAmbience.make(clock,name),a=sample.getChannelData(0);
    let energy=0,d=0;
    for(let i=1;i<a.length;i++){energy+=a[i]**2;d+=(a[i]-a[i-1])**2}
    assert.ok(energy/a.length>.0002&&a.every(x=>Math.abs(x)<1),name);
    if(sample.duration>4){
      assert.ok(Math.abs(a[0]-a.at(-1))<2*Math.sqrt(d/a.length),name);
      assert.ok(Math.abs(Math.sqrt(energy/a.length)-.19)<.002,name);
    }else assert.ok(a[0]===0&&a.at(-1)===0,name);
  }
});
