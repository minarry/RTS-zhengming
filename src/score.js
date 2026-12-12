// Eight eighth notes per bar. Each row starts with the bass MIDI note, followed
// by a melody. Zero lets the preceding note ring. Short rows end in a fermata.
(() => {
  'use strict';

  // 归雁号 · opening phrase from the original title, answered across the water.
  const ferry = [
    [50,62,65,69,0,72,69,0,67], [48,64,0,0,62,60],
    [46,58,62,65,0,69,0,0,72], [45,69,67,0,64,62],
    [50,62,0,69,0,74,0,72,69], [53,65,0,0,67,69],
    [48,67,0,72,0,69,67,0,64], [50,62,0,57,0,62],

    [53,69,0,72,0,77,0,76,72], [48,67,0,0,64,67,0,69],
    [46,65,0,62,0,65,67,0,69], [50,74,0,0,72,69],
    [43,67,0,70,0,69,0,65,62], [45,64,0,67,0,69,0,72],
    [50,65,0,69,0,62,0,60], [50,62]
  ];

  // 天衡 · 九鼎。对称的四拍，筝和弦乐轮流接过同一支曲子。
  const court = [
    [50,62,0,64,66,69,0,71,69], [45,64,0,0,62,61,0,57],
    [47,59,62,66,0,71,69,0,66], [43,67,0,66,64,62],
    [50,69,0,0,71,74,0,76,74], [43,71,0,67,0,62,0,64],
    [45,69,64,66,0,64,0,61,57], [50,62,0,69,0,62],

    [47,66,0,71,0,74,73,0,71], [42,69,0,66,64,66],
    [43,62,0,67,69,71,0,74], [45,73,0,71,69,64],
    [47,59,0,62,66,71,0,69,66], [40,64,0,67,71,76,0,74],
    [43,71,0,0,69,67,0,66], [45,64,0,61,0,57],

    [43,67,0,0,71,74,0,71,69], [50,66,0,62,0,57,0,62],
    [40,64,66,67,0,71,0,69,67], [47,66,0,0,62,59],
    [43,62,0,67,0,71,0,74,76], [45,73,0,76,0,81,0,76],
    [45,69,0,71,73,76,0,73,69], [50,74,0,69,0,62]
  ];

  // 大荒 · 追日。长短不齐的呼喊，句尾夔鼓三短一长。
  const hunt = [
    [45,69,0,0,64,67,0,69], [45,60,62,64,0,0,60,57],
    [43,55,0,62,0,0,67,0,64], [45,69,0,0,72,69],
    [41,65,0,0,60,65,0,69,72], [43,67,0,62,64,0,62,55],
    [40,64,0,0,62,64,0,67,64], [45,57],

    [48,72,0,0,67,72,0,76], [43,74,0,67,0,0,62,67],
    [45,69,0,0,72,69,0,64,60], [40,64,0,62,0,59],
    [41,65,0,0,69,72,0,69], [43,67,69,67,0,0,62,55],
    [45,60,0,0,64,67,0,64,60], [45,57,0,64,0,57],

    [45,57,57,0,64,0,60,57], [48,60,0,0,67,0,64,67],
    [50,69,0,0,74,72,0,69], [45,64,0,60,57],
    [41,60,65,0,69,0,65,60], [40,59,64,0,67,0,64,62],
    [40,64,0,0,71,0,67,64], [45,69]
  ];

  // 悬圃 · 镜月。每次回照，玉磬或琴迟一拍应箫声。
  const moon = [
    [48,76,0,0,79,81,0,79], [43,74,0,0,0,67,0,69],
    [45,72,0,0,76,74,0,72,69], [40,67,0,0,64],
    [41,69,0,0,72,76,0,79], [48,76,0,0,0,72,0,67],
    [43,69,0,74,0,79,0,74], [48,72],

    [45,69,0,0,72,76,0,81], [40,79,0,0,76,71],
    [41,72,0,0,0,69,0,67], [48,64,0,67,0,72],
    [50,74,0,0,77,76,0,74], [45,72,0,0,69,64],
    [41,65,0,69,0,72,0,76], [43,74,0,0,0,67],

    [41,77,0,0,81,79,0,76], [48,79,0,0,0,72,0,76],
    [45,81,0,0,79,76,0,72], [43,74,0,0,69,67],
    [50,65,0,0,69,74,0,76], [45,72,0,0,69,67,0,64],
    [43,67,0,0,74,79,0,74], [48,76,0,0,72]
  ];

  // 酆都 · 夜市。戏台上的上行倚音与收摊后的低回下句。
  const lantern = [
    [43,67,0,0,69,70,0,74,72], [50,69,0,0,0,66,67,69],
    [39,70,0,0,67,63,0,62], [43,58,0,62,0,67],
    [48,72,0,0,74,75,0,72,70], [43,67,0,0,62,58],
    [50,62,0,63,62,60,0,57,54], [43,55,0,0,62,67],

    [46,70,0,0,72,74,0,77,74], [41,72,0,69,0,65],
    [39,67,0,70,72,75,0,74,70], [46,65,0,0,62,58],
    [48,60,0,63,0,67,0,72,70], [43,67,0,0,69,70,0,67],
    [45,63,62,60,0,57,0,60], [50,62,0,0,57,54],

    [43,55,0,0,58,62,0,67], [41,65,0,0,60,57,0,60],
    [39,58,0,0,63,67,0,70,67], [50,66,0,0,69,62],
    [48,63,0,0,67,72,0,75], [43,74,0,0,70,67,0,62],
    [50,63,0,62,60,57,0,54], [43,55]
  ];

  const parts = [
    // Melody, alternate, bass, drum accents (zero-based eighths), tempo.
    {bars:court,   solo:'silk',  reply:'bow',  bed:'cloud', accents:[0,4],   bpm:88},
    {bars:hunt,    solo:'reed',  reply:'flute',bed:'choir', accents:[0,3,6], bpm:104},
    {bars:moon,    solo:'flute', reply:'silk', bed:'cloud', accents:[0,5],   bpm:80},
    {bars:lantern, solo:'bow',   reply:'reed', bed:'choir', accents:[0,3,7], bpm:90},
    {bars:ferry,   solo:'silk',  reply:'flute',bed:'cloud', accents:[],      bpm:70}
  ];
  const roots = {silk:62, bow:62, flute:69, reed:69, cloud:50, choir:57, jade:74, bronze:62, gong:50};
  // Avoid an eight-bar loop. Reprise, bridge and thinning of the orchestration
  // are deliberately out of phase. The game owns the clock and bar boundaries.
  const form = [0,1,0,2,1,2,0,1,2,0,2,1,0,2,1,2];
  const part = (mode,race) => parts[mode === 'menu' ? 4 : race] || parts[0];
  const beat = (mode,race) => 30 / part(mode,race).bpm;

  function step(mode, race, stage, index, at, beat, emit) {
    const menu = mode === 'menu';
    const {bars, solo, reply, bed, accents} = part(mode, race);
    const section = Math.floor(index / 64), bar = (index >> 3) % 8, tick = index % 8;
    const phrase = menu ? [0,1,1,0][section % 4] : form[section % form.length];
    const row = bars[phrase * 8 + bar], bass = row[0], key = row[tick + 1];
    const level = menu ? 0 : stage;
    const cadence = bar === 7, quiet = section % 5 === 3 && bar >= 4 && level < 3;
    const answer = (section + (bar >> 2)) % 3 === 1;
    const swell = [1,.93,.95,1.02,1.05,.98,.96,.87][bar];
    const note = (name,midi,vol,beats,side=0,delay=0) =>
      emit(name, at + delay, 2 ** ((midi - roots[name]) / 12), vol * swell, beats * beat, side);

    if (!tick && !(quiet && cadence)) {
      note(bed, bass, bed === 'choir' ? .076 : .089, 8.6, -.12);
      if (level >= 3 && !cadence)
        note(race === 2 ? 'choir' : 'bow', bass + 7, .054, 6.5, .21);
    }
    // Leave a bar for the accompaniment to speak between statements.
    if (key && !(quiet && bar % 2) && !(level <= 1 && section % 3 === 2 && bar === 3)) {
      const name = answer ? reply : solo;
      let span = 1;
      while (row[tick + 1 + span] === 0) span++;
      if (tick + span + 1 === row.length) span = Math.min(5, 8 - tick);
      const pluck = name === 'silk';
      const vol = (pluck ? .085 : name === 'reed' ? .059 : .069) * (tick % 2 ? .81 : 1);
      note(name, key, vol, pluck ? 3.6 : span + .32, pluck ? -.28 : .18, tick % 2 ? .014 : 0);
    }
    if (menu) {
      if (!answer && tick === 2 && bar % 2 === 0) note('flute', row[1] + 7, .041, 3.8, .32);
      if (answer && tick === 4 && !cadence) note('silk', bass + 12, .059, 3, -.29);
      // The ferry's two nearby strokes and the solitary, later answer.
      if ((bar === 0 && (tick === 0 || tick === 3)) || (cadence && tick === 5))
        note('jade', tick === 3 ? 69 : 74, tick === 5 ? .074 : .055, 5, tick === 5 ? .28 : -.19);
      return;
    }

    if (race === 0) {
      if ((tick === 0 && bar % 4 === 0) || (tick === 4 && cadence))
        note('bronze', bass + 12, .066, 4, -.27);
      if (!quiet && tick === 4 && !cadence && (level >= 1 || bar % 2 === 0))
        note(answer ? 'silk' : 'bow', bass + 12, .049, 3.5, answer ? -.21 : .22);
    } else if (race === 1) {
      if (cadence && (tick <= 2 || tick === 4))
        emit('drum', at, tick === 4 ? .81 : 1.37, tick === 4 ? .101 : .069,
          beat * (tick === 4 ? 3.8 : .78), tick === 4 ? 0 : -.13);
      if (!quiet && bar % 2 === 0 && tick === 5)
        note('choir', bass + 12, .058, 3.7, .24);
    } else if (race === 2) {
      if (tick === 2 && (!quiet || cadence))
        note(bar % 2 ? 'silk' : 'jade', row[1], .038, 4.2, -.32);
      if (bar % 2 === 0 && tick === 4 && !quiet) note('choir', bass + (level >= 3 ? 12 : 7), .047, 5, .29);
    } else if (race === 3) {
      if (!tick && bar % 4 === 0) note('gong', bass + 7, .055, 6, -.23);
      if (tick === 5 && bar % 2 === 1) {
        emit('paper', at, .86, .069, .46, .31);
        note('jade', bass + 19, .041, 3, .24, .054);
      }
      if (tick === 6 && level >= 1 && !quiet && !cadence)
        emit('wood', at, 1.27, .052, .17, -.18);
    }
    if (quiet || cadence) return;

    // Development brings in an off-beat pulse. Contact adds skins. During a
    // large battle the pulse doubles, leaving the melody's register clear.
    if (level >= 1 && (tick === 2 || (level >= 3 && tick === 6))) {
      note(race === 1 ? 'bow' : 'silk', bass + (tick === 2 ? 7 : 12), .052, 1.8, -.21);
    }
    if ((level >= 2 || (race === 1 && bar % 2 === 0)) && accents.includes(tick)) {
      const strength = [ .047,.06,.081,.094,.105 ][level] * (race === 2 ? .76 : 1);
      emit('drum', at, !tick ? .93 : 1.36, !tick ? strength : strength * .72, .73, .06);
    }
    if (level === 4) {
      if (tick === 0 && bar % 2 === 0 && !(race === 3 && bar % 4 === 0))
        note(race === 0 ? 'bronze' : race === 2 ? 'jade' : 'gong', bass + (race === 2 ? 24 : 7), .061, 5.2, .21);
      if (tick === 4 || (tick === 7 && bar % 2 === 1))
        emit('drum', at + beat * .5, 1.59, .065, .32, -.14);
    }
  }
  globalThis.JZScore = {step,beat};
})();
