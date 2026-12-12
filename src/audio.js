// Original chamber score and sound palette. All instruments are synthesized locally.
(() => {
  'use strict';

  const hz = 24000;
  const pitch = midi => 440 * Math.pow(2, (midi - 69) / 12);
  const tau = Math.PI * 2;
  // A private random stream keeps sound variation independent from gameplay.
  let seed = 0x5761;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  let ctx, master, dry, music, fx, ambient, world, room, timer;
  let enabled = true, mode = 'menu', next = 0, index = 0;
  const live = new Map(), samples = new Map(), last = new Map();
  const hidden = () => Boolean(globalThis.document?.hidden);

  // One-shot mono samples, created only when first played. The frequency of
  // pitched instruments is adjusted at playback, preserving their overtones.
  function sample(name) {
    if (samples.has(name)) return samples.get(name);
    let buffer, data;
    function begin(seconds) {
      buffer = ctx.createBuffer(1, Math.ceil(hz * seconds), hz);
      data = buffer.getChannelData(0);
    }
    function partial(freq, level, seconds, phase = 0) {
      const fall = Math.exp(-1 / (hz * seconds)), step = tau * freq / hz;
      // Recurrence for a damped sinusoid.
      const a = 2 * fall * Math.cos(step), b = fall * fall;
      let x = level * Math.sin(phase), y = level * Math.sin(phase - step) / fall;
      for (let i = 0; i < data.length; ++i) {
        data[i] += x;
        const z = a * x - b * y;
        y = x;
        x = z;
      }
    }
    function air(frequency, level, attack, decay) {
      // Two one-pole filters shape the transient, with no persistent noise nodes.
      let lo = 0, hi = 0;
      const f = 1 - Math.exp(-tau * frequency / hz);
      const k = 1 - Math.exp(-tau * frequency * .23 / hz);
      const fall = Math.exp(-1 / (hz * decay));
      for (let i = 0; i < data.length; ++i) {
        lo += f * (random() * 2 - 1 - lo);
        hi += k * (lo - hi);
        data[i] += (lo - hi) * level * Math.min(1, i / (hz * attack));
        level *= fall;
      }
    }
    switch (name) {
      case 'silk':
        begin(2.65);
        partial(293.66, .42, .55);
        partial(294.7, .19, .42);
        partial(588.1, .19, .31);
        partial(883.4, .10, .20);
        partial(1181, .055, .12);
        partial(1788, .045, .052);
        air(3000, .33, .001, .012);
        break;
      case 'flute':
        begin(4.25);
        air(4500, .087, .12, 1.15);
        for (let i = 0; i < data.length; ++i) {
          const t = i / hz;
          const vibrato = Math.sin(tau * (4.6 * t + .26 * t * t));
          const phase = tau * 440 * t + 2.6 * Math.exp(-23 * t) + .25 * vibrato * Math.min(1, t * 2);
          data[i] += (.56 * Math.sin(phase) + .09 * Math.sin(phase * 2) + .044 * Math.sin(phase * 3))
            * Math.min(1, t / .18) * (1 + .04 * vibrato) * Math.exp(-.55 * t);
        }
        break;
      case 'cloud':
        begin(6);
        partial(146.83, .36, 2.7);
        partial(147.21, .30, 2.3);
        partial(293.7, .15, 1.9);
        partial(441.4, .069, 2.2);
        air(850, .085, .8, 2);
        for (let i = 0; i < data.length; ++i) data[i] *= Math.min(1, i / (hz * .63));
        break;
      case 'jade':
        begin(2.35);
        partial(587.33, .48, .49);
        partial(589.9, .18, .52);
        partial(1549, .123, .22);
        partial(2379, .036, .11);
        break;
      case 'wood':
        begin(.29);
        partial(435, .51, .038);
        partial(697, .25, .027);
        partial(1132, .11, .021);
        air(3450, .5, .0005, .014);
        break;
      case 'drum':
        begin(1.15);
        air(1300, .80, .003, .024);
        partial(146.6, .23, .091);
        for (let i = 0; i < data.length; ++i) {
          const t = i / hz;
          data[i] += .65 * Math.exp(-5.6 * t) * Math.sin(tau * 75 * t - 9 * Math.exp(-46 * t));
        }
        break;
      case 'rush':
        begin(.75);
        air(2250, 1.7, .104, .112);
        air(720, 1.1, .082, .138);
        break;
      case 'clash':
        begin(.58);
        air(3900, 1.2, .002, .032);
        partial(286, .32, .061);
        partial(1093, .15, .101);
        partial(1710, .13, .078);
        partial(3288, .053, .050);
        break;
      case 'bronze':
        // A short asymmetric bell with inharmonic partials.
        begin(1.62);
        partial(218, .27, .31);
        partial(293.66, .40, .42);
        partial(298, .14, .36);
        partial(734, .08, .27);
        partial(1413, .07, .1);
        air(3400, .85, .001, .025);
        break;
      case 'growl':
        begin(.64);
        air(1200, 1.1, .018, .14);
        for (let i = 0; i < data.length; ++i) {
          const t = i / hz, vibrato = .33 * Math.sin(tau * 21 * t);
          const a = tau * (137 * t - 61 * t * t) + vibrato;
          data[i] += Math.min(1,t * 48) * Math.exp(-6 * t)
            * (.41 * Math.sin(a) + .2 * Math.sin(a * 2.04) + .095 * Math.sin(a * 4));
        }
        break;
      case 'rill':
        // Rising droplets answer the pluck at the end of a projectile.
        begin(.51);
        air(2200, .72, .034, .137);
        for (let j = 0; j < 3; ++j) {
          const start = Math.floor(j * hz * .083);
          for (let i = start; i < data.length; ++i) {
            const t = (i - start) / hz;
            data[i] += Math.min(1, t * 200) * .28 * Math.exp(-21 * t)
              * Math.sin(tau * ((294 + j * 113) * t + 1210 * t * t));
          }
        }
        break;
      case 'splinter':
        begin(.37);
        air(3100, 1.1, .003, .052);
        air(6600, .84, .026, .063);
        for (let i = 0; i < data.length; ++i) {
          const t = i / hz;
          data[i] *= .24 + .76 * Math.pow(Math.cos(tau * (25 * t - 34 * t * t)), 6);
        }
        partial(478, .29, .039);
        partial(913, .16, .034);
        break;
      case 'twang':
        begin(.52);
        air(3800, .53, .001, .016);
        partial(1280, .13, .035);
        for (let i = 0; i < data.length; ++i) {
          const t = i / hz;
          const a = tau * (201 * t - 2.4 * Math.exp(-58 * t));
          data[i] += Math.exp(-12 * t) * (.49 * Math.sin(a) + .16 * Math.sin(a * 3.03));
        }
        break;
      case 'claws':
        begin(.54);
        air(2100, 1.4, .036, .133);
        air(5300, .63, .012, .073);
        for (let i = 0; i < data.length; ++i) {
          const t = i / hz;
          data[i] *= .6 + .4 * Math.sin(tau * 22 * t);
          const a = tau * (93 * t - 3.6 * Math.exp(-20 * t));
          data[i] += (.46 * Math.sin(a) + .16 * Math.sin(2.08 * a)) * Math.exp(-10 * t);
        }
        break;
      case 'arc':
        begin(.39);
        air(5200, 1, .002, .13);
        partial(880, .28, .06);
        partial(1318.51, .16, .1);
        for (let i = 0; i < data.length; ++i) {
          const t = i / hz;
          data[i] *= .2 + .8 * Math.pow(.5 + .5 * Math.cos(tau * (46 * t - 54 * t * t)), 3);
        }
        break;
      case 'paper':
        begin(.43);
        air(6800, .92, .014, .1);
        air(2100, 1.1, .061, .096);
        for (let i = 0; i < data.length; ++i) {
          const t = i / hz;
          data[i] *= .32 + .68 * Math.pow(Math.sin(t * 41 + Math.sin(t * 70)), 2);
        }
        break;
      case 'reed':
      case 'bow':
      case 'choir': {
        const pad=name==='choir', reed=name==='reed';
        const f=pad?220:reed?440:293.66;
        begin(pad?5:3.8);
        air(reed?3600:1800,reed?.14:.065,reed?.02:.13,.7);
        const cycles=tau*f/hz;
        for(let i=0;i<data.length;++i){
          const t=i/hz, a=i*cycles;
          const phi=a+Math.min(1,t*3)*Math.sin(tau*(reed?5.6:4.8)*t)*.19-(reed?.91:.5)*Math.exp(-32*t);
          // Unison pairs and staggered overtones for the bowed and choral beds.
          const z=pad?
            .21*Math.sin(phi)+.15*Math.sin(a*1.006)+.16*Math.sin(a*.994)
            +.112*Math.sin(3*phi)+.072*Math.sin(a*4.012)+.049*Math.sin(5*phi):
            reed?.34*Math.sin(phi)+.19*Math.sin(phi*2)+.14*Math.sin(phi*3)+.08*Math.sin(phi*5)+.031*Math.sin(7*phi):
            .32*Math.sin(phi)+.13*Math.sin(2*phi)+.092*Math.sin(3*phi)+.084*Math.sin(a*1.004)+.048*Math.sin(5*phi);
          data[i]+=z*Math.min(1,t/(pad?.39:reed?.045:.156))*Math.exp(-t*(pad?.32:reed?.71:.54));
        }
        break;
      }
      case 'gong':
        begin(3.25);
        air(3200,.73,.002,.035);
        partial(146.83,.33,.86);
        partial(149.35,.16,.69);
        partial(228.8,.15,.51);
        partial(363.3,.19,.46);
        partial(610,.11,.24);
        partial(1043,.09,.15);
        partial(1484,.051,.073);
        break;
      case 'call':
        // Voiced, falling syllable. Character replies layer this with their own timbre.
        begin(.56);
        air(1160,.18,.026,.105);
        for(let i=0;i<data.length;i++){
          const t=i/hz, a=tau*(172*t+14*t*t-72*t*t*t)+.12*Math.sin(t*51);
          data[i]+=(.35*Math.sin(a)+.18*Math.sin(a*2)+.11*Math.sin(a*4)+.04*Math.sin(a*8))
            *Math.min(1,t*26)*Math.exp(-t*5.4);
        }
        break;
      case 'wail':
        begin(1.12);
        air(900, .86, .046, .25);
        for (let i = 0; i < data.length; ++i) {
          const t = i / hz;
          const a = tau * (331 * t - 55 * t * t) + .6 * Math.sin(34 * t);
          data[i] += Math.min(1, t * 16) * Math.exp(-3.8 * t)
            * (.46 * Math.sin(a) + .29 * Math.sin(1.012 * a) + .1 * Math.sin(a * 2));
        }
        break;
      default:
        buffer=JZAmbience.make(ctx,name);
        samples.set(name,buffer);return buffer;
    }
    // Gentle end fades keep low pitches clean even when shifted by an octave.
    for (let i = 0; i < data.length; ++i) {
      data[i] *= Math.min(1, i / 27, (data.length - 1 - i) / 1900);
    }
    samples.set(name, buffer);
    return buffer;
  }

  function gain(value, destination) {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(destination);
    return node;
  }

  const levels={music:.68,fx:.82,ambient:.64,voice:.90,alert:1,speech:true};
  const buses={}, volumeKeys=['music','fx','ambient','voice','alert'];
  let race=0,stage=0,wish=0,releaseAt=0,duckUntil=0,previewUntil=0,paused=false;
  let calls,bank;
  const ready=()=>!!ctx&&enabled&&!hidden();
  function setup(){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return;
    ctx=new Audio();
    master=gain(0,ctx.destination);
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-16;limiter.ratio.value=4;limiter.attack.value=.005;
    limiter.release.value=.24;limiter.knee.value=12;limiter.connect(master);
    dry=gain(1,limiter);room=gain(.21,limiter);
    // Outdoors already has its own diffuse field. Keep it out of the common echo
    // so muting this fader cannot leave a delayed tail in another channel.
    for(const channel of volumeKeys)buses[channel]=gain(levels[channel],channel==='ambient'?limiter:dry);
    music=gain(1,buses.music);fx=gain(1,buses.fx);
    ambient=gain(1,buses.ambient);world=gain(1,ambient);
    // Amortize cold synthesis across idle frames when the browser permits.
    if(globalThis.requestIdleCallback){
      const pending=['wind','pick','chop','leaves','wheel','water','cargo','essence','bellows','gorge'];
      let budget=36;
      const warm=deadline=>{
        if(!ready()||!levels.ambient)return;
        if(deadline.timeRemaining()>7)sample(pending.shift());
        if(pending.length&&--budget>0)requestIdleCallback(warm);
      };
      requestIdleCallback(warm);
    }
    // A single compressed stream keeps a Mandarin core available without an OS voice.
    // Decode at 16 kHz, independent of the output device, to bound memory on phones.
    if(globalThis.JZBank&&ctx.decodeAudioData){
      try{
        const Decoder=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
        const decoder=Decoder?new Decoder(1,1,16000):ctx;
        const bytes=Uint8Array.from(atob(JZBank.opus),c=>c.charCodeAt(0));
        decoder.decodeAudioData(bytes.buffer,b=>{bank=b},()=>{})?.catch(()=>{});
      }catch{} // Unsupported codecs leave device speech and cues available.
    }
    for(const side of [-1,1]){
      const echo=ctx.createDelay(.5),filter=ctx.createBiquadFilter();
      echo.delayTime.value=side<0?.189:.279;
      filter.type='lowpass';filter.frequency.value=2300;
      dry.connect(echo);echo.connect(filter);filter.connect(gain(.27,echo));
      if(ctx.createStereoPanner){
        const pan=ctx.createStereoPanner();pan.pan.value=side*.61;
        filter.connect(pan);pan.connect(room);
      }else filter.connect(room);
    }
  }
  // Short ramps also apply to stolen voices, avoiding a click on a busy frame.
  function end(src,info,fade=.014){
    live.delete(src);
    const t=ctx.currentTime,a=info.amp.gain;
    if(a.cancelAndHoldAtTime)a.cancelAndHoldAtTime(t);
    else{const value=a.value;a.cancelScheduledValues(t);a.setValueAtTime(value,t)}
    a.linearRampToValueAtTime(0,t+fade);
    try{src.stop(t+fade+.001)}catch{}
  }
  function clear(filter){
    for(const [src,meta] of live)if(!filter||filter(meta))end(src,meta);
  }
  // Keep room for commands and warnings. A hero onset can displace a low-value tail.
  function voice(bus,name,start,rate,volume,length=12,side=0,rank=1,preview=false,offset=0){
    if(!ready()||!volume||!(rate>0)||!bus)return;
    const channel=bus===music?'music':bus===fx?'fx':bus===world||bus===buses.ambient?'ambient':bus===buses.alert?'alert':'voice';
    if(!levels[channel])return;
    const limit=rank>=4?64:rank>=3?58:rank>=2?49:rank===1?38:31;
    if(live.size>=limit){
      let victim;
      for(const [src,meta] of live){
        if(meta.rank<rank&&(!victim||meta.rank<victim[1].rank))victim=[src,meta];
        if(victim?.[1].rank===0)break;
      }
      if(!victim)return;
      end(...victim);
    }
    const buffer=name==='clip'?bank:sample(name);
    const src=ctx.createBufferSource();
    src.buffer=buffer;src.playbackRate.value=rate;
    const duration=Math.min(length,buffer.duration/rate);
    const amp=gain(volume,bus);
    if(channel==='ambient'&&preview&&buffer.duration>4){
      amp.gain.setValueAtTime(0,start);amp.gain.linearRampToValueAtTime(volume,start+.24);
    }else amp.gain.setValueAtTime(volume,start);
    amp.gain.setValueAtTime(volume,start+duration-Math.min(name==='clip'?.034:.21,duration*.46));
    amp.gain.linearRampToValueAtTime(0,start+duration);
    let pan;
    if(side&&ctx.createStereoPanner){
      pan=ctx.createStereoPanner();pan.pan.value=Math.max(-1,Math.min(1,side));
      src.connect(pan);pan.connect(amp);
    }else src.connect(amp);
    src.onended=()=>{live.delete(src);src.disconnect();pan?.disconnect();amp.disconnect()};
    live.set(src,{amp,rank,channel,preview,clip:name==='clip'});
    src.start(start,offset);src.stop(start+duration+.01);return true;
  }
  // Four persistent terrain layers share the existing voice budget with one-shots.
  // Their positions and levels move gradually instead of restarting on camera pans.
  const beds=new Map();
  let landscape,work,nextLand=0,nextWork=0,pressure=-1;
  function resetWorld(){
    landscape=work=null;
    nextLand=nextWork=0;pressure=-1;
    beds.clear();
    clear(m=>m.channel==='ambient'&&!m.preview);
  }
  function bed(name,amount,side=0){
    const t=ctx.currentTime;
    let layer=beds.get(name);
    if(layer&&!live.has(layer.src)){beds.delete(name);layer=null}
    if(amount<.002){
      if(layer){
        layer.amp.gain.setTargetAtTime(0,t,.23);
        if((layer.zero??=t)+1.3<t){end(layer.src,layer);beds.delete(name)}
      }
      return;
    }
    if(!layer){
      if(live.size>=26)return;
      const src=ctx.createBufferSource(),amp=gain(0,world);
      src.buffer=sample(name);src.loop=true;
      const pan=ctx.createStereoPanner?.();
      if(pan){src.connect(pan);pan.connect(amp)}else src.connect(amp);
      layer={src,amp,pan,rank:0,channel:'ambient'};
      src.onended=()=>{
        if(beds.get(name)===layer)beds.delete(name);
        live.delete(src);src.disconnect();amp.disconnect();pan?.disconnect();
      };
      beds.set(name,layer);live.set(src,layer);
      src.start(t,t%src.buffer.duration);
    }
    layer.zero=null;
    layer.amp.gain.setTargetAtTime(amount,t,.28);
    layer.pan?.pan.setTargetAtTime(Math.max(-.78,Math.min(.78,side)),t,.19);
  }
  function nearby(name,delay,rate,volume,length,pan){
    if(volume>.004)voice(world,name,ctx.currentTime+delay,rate,volume,length,pan,0);
  }
  function ambience(g){
    if(!ready()||mode!=='battle'||paused||g.paused||g.ended||!levels.ambient||ctx.state!=='running')return;
    const t=ctx.currentTime;
    // A low-priority layer, independent of the sliders for combat and music.
    if(t>=nextLand){
      nextLand=t+.24;
      const factor=wish>=3?.25:wish>=2?.56:1;
      if(factor!==pressure){
        world.gain.setTargetAtTime(factor,t,factor<pressure?.105:.61);
        pressure=factor;
      }
      (landscape??=JZLandscape.create())(g,bed,nearby);
    }
    if(g.sim.time>=nextWork){
      nextWork=g.sim.time+.075;
      (work??=JZWork.create())(g,nearby);
    }
  }
  function previewEnvironment(){
    const demo=(name,at,rate,vol,len,pan)=>voice(buses.ambient,name,ctx.currentTime+at,rate,vol,len,pan,3,true);
    demo('wind',0,.92,.092,3.45,0);
    demo('water',0,1,.14,1.95,-.42);
    demo('bird',.23,.97,.12,.72,.34);
    demo('pick',.91,1,.24,.48,-.46);
    demo('chop',1.38,.91,.21,.44,-.14);
    demo('essence',1.83,1,.2,.78,.12);
    demo('wheel',2.38,.91,.21,1.21,.48);
    demo('mallet',2.76,.92,.18,.41,.42);
    demo('mallet',3.11,1.1,.126,.35,.42);
  }
  function duck(seconds,strong=false){
    if(!ready()||mode==='result')return;
    const at=ctx.currentTime;
    duckUntil=Math.max(duckUntil,at+seconds);
    for(const bus of [music,fx,ambient]){
      const param=bus.gain;
      param.cancelScheduledValues(at);
      param.setTargetAtTime(bus===ambient?(strong?.19:.41):bus===music?(strong?.28:.52):(strong?.47:.72),at,.035);
      param.setTargetAtTime(1,duckUntil,.18);
    }
  }
  function once(key,seconds){
    if(!ready())return false;
    const t=ctx.currentTime;
    if(t-(last.get(key)??-10)<seconds)return false;
    last.set(key,t);return true;
  }
  function schedule(){
    if(!ready()||ctx.state!=='running'||mode==='result')return;
    const now=ctx.currentTime, beat=JZScore.beat(mode,race);
    if(next<now)next=now+.025;
    while(next<now+.2){
      if(!(index%8))stage=paused?0:wish;
      if(levels.music&&next>=previewUntil)JZScore.step(mode,race,stage,index,next,beat,
        (name,at,rate,vol,len,side)=>voice(music,name,at,rate,vol,len,side,2));
      index++;next+=beat;
    }
  }
  function sync(){
    if(!enabled||hidden()){
      clearInterval(timer);timer=null;
      calls?.silence();last.clear();resetWorld();
      if(!ctx)return;
      clear();master.gain.setTargetAtTime(0,ctx.currentTime,.015);
      ctx.suspend()?.catch(()=>{});
      return;
    }
    if(!ctx)return;
    master.gain.setTargetAtTime(.73,ctx.currentTime,.025);
    if(ctx.state!=='running')ctx.resume()?.then(schedule).catch(()=>{});
    if(!timer)timer=setInterval(schedule,80);
    schedule();
  }
  function unlock(){
    if(!enabled||hidden()||(ctx?.state==='running'&&timer))return;
    try{if(!ctx)setup();sync()}catch{enabled=false}
  }
  function scene(key,r=race,force=false){
    if(!['battle','menu','result'].includes(key))return;
    if(!force&&key===mode&&r===race)return;
    mode=key;race=r>=0&&r<4?r:0;stage=wish=index=releaseAt=duckUntil=previewUntil=0;paused=false;
    calls?.reset();last.clear();resetWorld();
    if(!ctx)return;
    clear();
    const now=ctx.currentTime;
    for(const b of [music,fx,ambient,world]){
      b.gain.cancelScheduledValues(now);
      b.gain.setTargetAtTime(1,now,.1);
    }
    next=now+.12;
  }
  // Only public score and locally known events enter the music state.
  function field(time,heat,critical){
    if(mode!=='battle')return;
    const desired=critical?4:heat>=11?3:heat>=1?2:time>=55?1:0;
    if(desired>=wish){
      wish=desired;releaseAt=time+(desired>=2?5:0);
    }else if(time>=releaseAt){wish=desired;releaseAt=time+2}
  }
  function mix(values){
    for(const k of volumeKeys){
      if(!Number.isFinite(values[k]))continue;
      levels[k]=Math.max(0,Math.min(1,values[k]));
      if(buses[k])buses[k].gain.setTargetAtTime(levels[k],ctx.currentTime,.016);
      if(!levels[k]){
        if(k==='ambient')resetWorld();
        clear(m=>m.channel===k);
      }
    }
    if(typeof values.speech==='boolean')levels.speech=values.speech;
    calls?.settings();
  }
  function spatial(opt,advanced=false){
    const base=ctx.currentTime+(opt.delay||0);
    const spread=opt.pan||0,attenuation=opt.gain??1;
    return (name,delay,speed,vol,length,offset=0,priority=1)=>{
      const rank=advanced&&priority>=2?3:opt.manual&&priority>=1?Math.max(priority,2):priority;
      voice(fx,name,base+delay,speed,vol*attenuation,length,spread+offset,rank,opt.preview);
    };
  }
  function strike(attack,r,secondary=false,empowered=false,opt={}){
    if(!ready()||!levels.fx)return;
    if(!opt.preview&&!once((secondary?'splash:':'strike:')+attack+':'+(opt.team??r),secondary?.24:.13))return;
    JZCombat.strike(attack,r,secondary,empowered,opt,spatial(opt));
  }
  function cast(kind,r,advanced=false,opt={}){
    if(!ready()||!levels.fx)return;
    const key=[advanced?'E':'Q',r,opt.team,opt.unit,kind,!!opt.manual].join(':');
    if(!opt.preview&&!once(key,opt.manual?.07:advanced?.12:.17))return;
    JZCombat.cast(kind,r,advanced,opt,spatial(opt,advanced));
  }
  function effect(type,opt={}){
    if(!ready()||!levels.fx)return;
    const id=opt.reaction||opt.action||opt.label||opt.material||'';
    const wait=({hit:.095,heal:.4,death:.17,combo:.24,signature:.20,reaction:.18})[type];
    if(!wait||(!opt.preview&&!(type==='death'&&opt.hero)&&!once(type+':'+id,wait)))return;
    // Own hero loss already has a global gong. Keep just the local impact in the stereo field.
    if(type==='death'&&opt.hero&&opt.local&&levels.alert){
      spatial(opt)('splinter',0,.66,.11,.39,0,2);
    }else JZCombat.effect(type,opt,spatial(opt));
  }
  function event(e,opt={}){
    const args={...e,...opt};
    if(e.type==='strike')strike(e.attack,e.race,e.secondary,e.empowered,args);
    else if(e.type==='skill'||e.type==='advanced')cast(e.shattered?'shattered':e.kind,e.race,e.type==='advanced',args);
    else if(e.type==='level')play('level',args);
    else if(e.type==='build'&&opt.demo)play('build',args);
    else effect(e.type,args);
  }
  function demo(list){
    for(const e of list||[])event(e,{demo:true,manual:e.type==='advanced'||e.type==='skill'});
  }
  // One pickup and a six-beat response at 150 bpm. Both endings land on
  // the title at .80s. Sound effects and the melodic phrase mix separately.
  function finale(win,now,level){
    const roots={silk:62,reed:69,flute:69,bow:62,choir:57,cloud:50,jade:74};
    const cue=(bus,name,at,speed,vol,len,pan=0)=>
      voice(bus,name,now+at,speed,vol*level,Math.min(len,3.28-at),pan,4);
    const note=(name,at,midi,vol,len,pan)=>
      cue(music,name,at,2**((midi-roots[name])/12),vol,len,pan);
    const hit=(name,at,speed,vol,len,pan)=>cue(fx,name,at,speed,vol,len,pan);
    hit('drum',0,win?.98:.71,.19,1);
    hit('rush',win?.64:.42,win?.92:.43,.17,1.2,win?.29:-.33);
    hit('drum',.8,win?.98:.69,.29,1.34);
    hit('gong',.8,win?1:.75,win?.18:.23,2.46,-.14);
    note('cloud',0,50,.15,3.28,-.18);
    note('choir',.64,57,.122,2.58,.31);
    if(win){
      // Rising silk strings lead into the faction's solo voice, doubled
      // by the court bells on the two strongest notes.
      [50,57,62,64,66,69,71].forEach((n,i)=>note('silk',i*.11,n,.107,.88,-.51+i*.13));
      for(const t of [.4,.6,.7,1.6,2.2,2.4])hit('drum',t,t===2.4?.97:1.32,t===2.4?.2:.108,.78);
      const solo=['silk','reed','flute','bow'][race];
      for(const [t,n,len] of [[.8,74,.7],[1.4,69,.28],[1.6,71,.33],[1.8,66,.28],[2,69,.5],[2.4,74,.88]]){
        note(solo,t,n,solo==='silk'?.195:.146,len,.15);
        note('silk',t,n-12,.125,len+.18,-.32);
      }
      note('bow',.8,66,.102,1.32,-.22);
      note('jade',.8,74,.128,1.35,.43);
      note('choir',2.1,62,.12,1.16,-.18);
      note('jade',2.4,81,.119,.88,.32);
    }else{
      // A broken descending answer. Let the last low pluck ring alone.
      hit('splinter',.81,.62,.122,.54,.31);
      hit('rush',1.24,.38,.098,1.91,.28);
      note('jade',0,69,.097,1.14,-.31);
      note('flute',.03,72,.117,.89,.19);
      note('bow',.75,53,.137,1.32,-.27);
      const solo=['flute','reed','jade','bow'][race];
      for(const [t,n,len] of [[.8,69,.82],[1.51,67,.36],[1.78,65,.62],[2.29,62,.84]]){
        note(solo,t,n,.139,len,.19);
        note('silk',t,n-12,.161,1.18,-.31);
      }
    }
  }
  const limits = {click: .05, select: .09, order: .10, build: .22, train: .23, error: .35, level: .55, victory: 3, defeat: 3};
  function play(key,opt={}) {
    if (!ready() || !Object.hasOwn(limits,key)) return;
    const now = ctx.currentTime;
    if (now - (last.get(key) ?? -10) < limits[key]) return;
    last.set(key, now);
    if(key==='victory'||key==='defeat')return finale(key==='victory',now,opt.gain??1);
    const rate = .94 + random() * .12;
    const side = opt.pan||0;
    const hit = (name, speed, vol, delay = 0, length = 10, pan = 0) =>
      voice(fx, name, now + delay, speed, vol*(opt.gain??1), length, pan || side, 1,opt.preview);
    const notes = (name, keys, spacing, vol, length = 2) =>
      keys.forEach((n, i) => hit(name, pitch(n) / (name === 'jade' ? 587.33 : 293.66),
        vol, i * spacing, length, i % 2 ? .13 : -.13));
    switch (key) {
      case 'click':
        hit('wood', rate * 1.58, .145);
        hit('jade', 1.5, .052, 0, .17);
        break;
      case 'select':
        hit('wood', rate * .85, .16);
        hit('silk', 1.5, .087, .028, .36);
        break;
      case 'order':
        hit('wood', rate * .73, .16);
        hit('wood', rate, .093, .062);
        break;
      case 'build':
        hit('wood', .61, .18);
        hit('wood', .82, .14, .118);
        hit('silk', 1, .13, .122, .79);
        break;
      case 'train':
        notes('silk', [62, 69], .09, .127, .86);
        break;
      case 'error':
        hit('wood', .51, .16);
        hit('wood', .41, .17, .104);
        break;
      case 'level':
        notes('jade', [69, 74, 81], .096, .113);
        break;
    }
  }


  function stopPreview(){
    previewUntil=0;
    clear(m=>m.preview);calls.stopPreview();
  }
  function preview(channel,r=0){
    unlock();stopPreview();
    if(!ready()||!levels[channel])return;
    if(channel==='ambient')return previewEnvironment();
    if(channel==='music'){
      const beat=JZScore.beat('battle',r);
      clear(m=>m.channel==='music');
      previewUntil=ctx.currentTime+beat*8;
      for(let i=0;i<8;i++)JZScore.step('battle',r,2,i,ctx.currentTime+.04+i*beat,beat,
        (name,at,speed,level,len,pan)=>voice(music,name,at,speed,level,Math.min(len,1.32),pan,3,true));
    }else if(channel==='fx'){
      cast(DATA.races[r].defs.ranged.skill.kind,r,false,{preview:true,unit:'ranged'});
    }else if(channel==='voice'){
      calls.reply(r,['melee','melee','ranged','melee'][r],'select',{story:true,preview:true});
    }else if(channel==='alert')calls.alert({cue:'baseAttack',preview:true},0,r);
  }
  calls=JZCalls.create({
    // Use a consistent clock for voice cooldowns even while the mixer is suspended.
    levels,ready,duck,once,now:()=>globalThis.performance?.now?performance.now()/1000:(ctx?.currentTime||0),
    clip(text,channel,rank,preview,rate){
      const range=bank&&JZBank.offsets[text];
      if(!range||!levels[channel])return false;
      clear(m=>m.clip);
      return voice(buses[channel],'clip',ctx.currentTime,rate,.64,range[1]/16000/rate,0,
        Math.max(3,rank),preview,range[0]/16000);
    },
    stopClip:()=>clear(m=>m.clip),
    emit:(channel,rank,preview)=>(name,delay,rate,vol,len,side=0)=>
      voice(buses[channel],name,ctx.currentTime+delay,rate,vol,len,side,rank,preview),
    quiet:channel=>clear(m=>m.channel===channel)
  });
  globalThis.document?.addEventListener('visibilitychange',sync);
  globalThis.Sound={
    unlock,play,scene,strike,cast,effect,event,demo,field,ambience,preview,stopPreview,mix,
    alert:calls.alert,reply:calls.reply,hasVoice:calls.hasVoice,hasBank:()=>!!bank,
    enable(on){enabled=!!on;if(ctx||!enabled)sync()},
    pause(on){paused=!!on;if(paused)resetWorld()},
    finish(outcome){
      scene('result',race,true);
      if(outcome)play(outcome);
    }
  };
})();
