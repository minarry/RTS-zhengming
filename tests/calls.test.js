'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function setup(){
  let scans=0,t=0,local=false,hold=false,pending,cancels=0;
  const lines=[],tones=[],levels={speech:true,voice:1,alert:1};
  const host=vm.createContext({
    setTimeout(){},clearTimeout(){},
    SpeechSynthesisUtterance:class {constructor(text){this.text=text}},
    speechSynthesis:{
      getVoices(){scans++;return [{name:'Chinese',lang:'zh-CN',localService:local}]},
      speak(u){
        assert.ok(u.voice.localService);lines.push(u.text);
        if(hold)pending=u;else u.onend();
      },
      cancel(){cancels++}
    }
  });
  for(const file of ['data','annals','lines','voice-bank','calls']){
    vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../src/'+file+'.js'),'utf8'),host);
  }
  const calls=host.JZCalls.create({
    levels,ready:()=>true,now:()=>t,emit:()=>name=>tones.push(name),
    once:()=>true,duck(){},quiet(){},stopClip(){cancels++},
    clip(text){
      if(!host.JZBank.offsets[text])return false;
      lines.push(text);return true;
    }
  });
  scans=0;
  return {host,calls,levels,lines,tones,get scans(){return scans},get cancels(){return cancels},
    advance(dt=4){t+=dt},useLocal(wait=false){local=true;hold=wait},end(){pending.onend()}};
}

test('无本机中文语音时，图鉴、工人采建及列传试听重复播放同一动作的内置短句',()=>{
  const {calls,host,lines}=setup();
  const {DATA,Annals,JZLines}=host;
  const check=(r,type,key,story=false)=>{
    const hero=key==='e',first=JZLines.get(r,type,key,hero,story,0);
    for(let i=0;i<5;i++){
      const n=lines.length;
      calls.reply(r,type,key,{story,hero,preview:true});
      assert.equal(lines.length,n+1,first);
      assert.equal(lines.at(-1),first);
    }
  };
  for(const [r,v] of Annals.volumes.entries()){
    for(const [type,d] of Object.entries(DATA.races[r].defs))if(!d.building)check(r,type,'select');
    for(const key of ['move','ready','build','gather'])check(r,'worker',key);
    for(const key of ['select','move','attack','e'])check(r,v.unit,key,true);
  }
  assert.equal(lines.length,80*5);
});

test('未收录的英雄应答保留角色音色，系统声线就绪后试听与对局分别轮换',()=>{
  const s=setup(),{calls,host,lines,tones}=s;
  calls.reply(0,'melee','select',{hero:true,preview:true});
  assert.equal(lines.length,0);assert.ok(tones.length);
  s.useLocal();
  for(const preview of [true,false,true,false]){
    s.advance();
    calls.reply(0,'worker','select',{preview});
  }
  const first=host.JZLines.get(0,'worker','select');
  const next=host.JZLines.get(0,'worker','select',false,false,1);
  assert.deepEqual(lines,[first,first,next,next]);
});

test('每句最多查询一次系统声线，冷却、关闭朗读或静音时跳过查询',()=>{
  const s=setup(),{calls,levels}=s;
  s.useLocal();
  calls.reply(0,'worker','select');
  calls.reply(0,'worker','select');
  assert.equal(s.scans,1);
  calls.alert({cue:'baseAttack',side:0},0,0);
  assert.equal(s.scans,2);
  levels.speech=false;
  calls.reply(0,'worker','move',{preview:true});
  levels.speech=true;levels.voice=0;
  calls.reply(0,'worker','attack',{preview:true});
  assert.equal(s.scans,2);
});

test('真实警报优先于两种试听，较长的系统播报结束前也不会被打断',()=>{
  const s=setup(),{calls,tones,lines}=s;
  s.useLocal(true);
  const preview=()=>{
    calls.stopPreview();calls.reply(0,'worker','select',{preview:true});
    calls.stopPreview();calls.alert({cue:'baseAttack',preview:true},0,1);
  };
  calls.alert({cue:'nearWin',side:1},0,0);
  const count=tones.length;
  preview();s.advance(1.6);preview();
  assert.equal(s.cancels,0);assert.equal(tones.length,count);
  assert.deepEqual(lines,['敌方威望将满，快夺回据点！']);
  s.end();
  preview();preview();
  assert.deepEqual(lines.slice(1),['哪儿要修？','兽窟遇袭！','墨工在','兽窟遇袭！']);
  calls.alert({cue:'baseAttack',side:0},0,0);
  assert.equal(lines.at(-1),'皇城遇袭！');
  s.end();
  const n=tones.length;preview();
  assert.equal(tones.length,n); // The warning chime is still sounding.
  s.advance(1.3);preview();
  assert.equal(lines.at(-1),'兽窟遇袭！');
});

test('内置紧急警报不被试听取消，场景重置允许立即试听',()=>{
  const s=setup(),{calls,lines}=s;
  calls.alert({cue:'heroDeath',side:0},0,0);
  calls.reply(0,'worker','select',{preview:true});
  calls.alert({cue:'baseAttack',preview:true},0,2);
  assert.equal(s.cancels,0);assert.deepEqual(lines,['我方英雄阵亡！']);
  calls.reset();
  calls.reply(0,'worker','select',{preview:true});
  assert.equal(lines.at(-1),'哪儿要修？');
});
