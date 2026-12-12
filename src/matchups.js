// Compare public unit definitions only. A preview is a level-one main hit,
// before temporary buffs, low-health bonuses, talents or formation passives.
(() => {
  'use strict';
  const A=Affinity;
  const units=r=>Object.entries(DATA.races[r].defs);
  const innate=d=>d.attack==='shell' ? .75 : 1;
  const canHit=(a,b)=>a.damage && (!b.air||a.antiAir) && !A.immune(a.basic,b);
  function preview(s,b){
    if(!s.parts)return '辅助';
    if(b.building && !['shot','chain','blast','shatter'].includes(s.kind))return '不打建筑';
    if(A.immune(s.parts,b))return '精神免疫';
    const factor=s.kind==='shatter'?(b.building?1:.5):b.building ? .5 : 1;
    const stacks=A.trigger(s.parts,b);
    return '约 '+Math.max(1,Math.round(A.amount(s.parts,b)*factor*innate(b)))+(stacks?' · '+stacks:'');
  }
  function split(s,b){
    if(!s.parts)return '';
    const text=A.describe(s.parts);
    return b.immune&&s.parts.mental?text.replace(/精神 \d+/,part=>'<s class="loss" title="目标免疫精神伤害">'+part+'</s>'):text;
  }
  function open(g,selected,back){
    const {$,modal,pic,renderPics}=UI;
    const left=g.race,right=g.sim.players[1-g.team].race;
    const first=selected.find(e=>e.team>=0);
    const choice=(r,id,team)=>{
      const current=first?.team===team?first.type:'melee';
      const options=['普通','灵体','机械','建筑'].map(group=>{
        const list=units(r).filter(([,d])=>d.category===group);
        return list.length?'<optgroup label="'+group+'">'+list.map(([key,d])=>
          '<option value="'+key+'" '+(key===current?'selected':'')+'>'+d.name+'</option>').join('')+'</optgroup>':'';
      }).join('');
      return '<label>'+DATA.races[r].name+'<select id="'+id+'">'+options+'</select></label>';
    };
    modal('兵种克制',
      '<section id="duel" class="readingPane"><div class="pick">'+choice(left,'duelA',g.team)+'<span>对阵</span>'+choice(right,'duelB',1-g.team)+'</div>'+
      '<div id="comparison"></div><div id="alternatives"></div>'+
      '<div class="rules"><div><h3>防御与免疫</h3>'+
      '<div class="linkRule"><b>普通</b>轻甲防物理，重甲防元素，精神无减免。</div>'+
      '<div class="linkRule"><b>灵体</b>普攻与自身同属性。同属性元素减伤 30% 且不叠层。金土怕精神，木火怕物理。</div>'+
      '<div class="linkRule"><b>机械与建筑</b>免疫精神。机械怕元素，建筑抵抗元素且不叠层。</div>'+
      '<div class="linkRule"><b>精神 · 失神</b>下次普攻延后 0.6 秒，减速 30% 持续 2 秒。</div></div>'+
      '<div><h3>同类命中三次</h3>'+
      '<div class="linkRule">各元素与精神独立累计，可由队友接力。间隔满 4 秒清零，触发后同类 3 秒不叠层。</div>'+
      A.elements.map(el=>{const m=A.marks[el];return '<div class="linkRule"><b style="color:'+m.color+'">'+el+' · '+m.name+'</b>'+m.desc+'，持续 '+m.duration+' 秒。</div>'}).join('')+'</div></div>'+
      '<p>按 1 级满血主目标估算，计入抗性、固定专长和玄龟减伤。混合伤害分算后合并取整。层数按无保护期显示。'+(g.net?'联机中对战仍在继续。':'按 K 或 Esc 返回。')+'</p></section>',back,true);
    const a=$('duelA'),b=$('duelB');
    function card(r,key,foe,team){
      const d=DATA.races[r].defs[key];
      let result='无普攻';
      if(d.basic){
        const n=A.primary(d,foe),value=Math.round(A.amount(d.basic,foe)*(d.damage*(1+A.specialty(d,foe)/100))*innate(foe));
        result=A.immune(d.basic,foe)?'<b class="loss">目标免疫精神</b>':
          !canHit(d,foe)?'<b class="loss">普攻无法对空</b>':
          '普攻约 <b class="'+(n<0?'loss':'gain')+'">'+value+' 点</b>　'+A.trigger(d.basic,foe);
      }
      const skills=d.skill?[d.skill,d.advanced].map((s,i)=>
        '<div class="split"><b>'+(i?'E':'Q')+' '+s.name+'</b><span>'+split(s,foe)+'</span><strong>'+preview(s,foe)+'</strong></div>').join(''):'建筑不使用单位技能';
      return '<article>'+pic(r,key,0,team)+'<div><h3>'+A.label(d)+'</h3>'+result+'<small>'+A.hint(d)+'</small></div><footer>'+skills+'</footer></article>';
    }
    function update(){
      const one=DATA.races[left].defs[a.value],two=DATA.races[right].defs[b.value];
      $('comparison').innerHTML=card(left,a.value,two,g.team)+card(right,b.value,one,1-g.team);
      renderPics($('comparison'));
      const options=units(left).filter(([key,d])=>!d.building&&key!=='worker'&&canHit(d,two))
        .sort((x,y)=>A.primary(y[1],two)-A.primary(x[1],two) || y[1].damage-x[1].damage).slice(0,3);
      $('alternatives').innerHTML='可用兵种　'+options.map(([key,d])=>
        '<button data-pick="'+key+'">'+d.name+' · '+d.attackType+'</button>').join('');
      $('alternatives').querySelectorAll('button').forEach(el=>el.onclick=()=>{a.value=el.dataset.pick;update()});
    }
    a.onchange=b.onchange=update;
    update();
  }
  globalThis.Matchups={open};
})();
