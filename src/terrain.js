// Painted battlefield. Maps are plain JSON; only the rendering functions need a browser.
(() => {
  'use strict';
  if (!globalThis.Frontiers && typeof require === 'function') require('./frontiers.js');
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const mix = (a, b, t) => a + (b - a) * t;
  function random(seed) {
    return () => {
      seed = Math.imul(1664525, seed) + 1013904223 | 0;
      return (seed >>> 0) / 4294967296;
    };
  }
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    return c;
  }
  // Short brush primitives used to bake the terrain and its foliage.
  function oval(c, fill, x, y, w, h, angle = 0) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, TAU);
    c.fill();
  }
  function stroke(c, color, width, ...pts) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.stroke();
  }
  function shape(c, color, pts, line = null, width = 1) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    c.fill();
    if (line) {
      c.lineWidth = width;
      c.strokeStyle = line;
      c.stroke();
    }
  }
  function wash(c, x, y, w, h, color) {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(20,45,30,0)');
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  const mapNames = ['玉带川', '丹枫隘', '云镜泽'];
  function makeMap(k) {
    const w = 46, h = w, n = w - 1;
    const map = {name: mapNames[k], w, h, tiles: Array(w * h).fill(0),
      spawns: [{x: 10, y: 35}, {x: 35, y: 10}], nodes: []};
    const r = random(89214 + 472 * k);
    // Mirror every gameplay feature around the centre. Vegetation is painted independently.
    const paint = (x, y, id) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      map.tiles[y * w + x] = map.tiles[(n - y) * w + n - x] = id;
    };
    function patch(cx, cy, a, b, tile, edge = .2) {
      for (let y = Math.floor(cy - b - 1); y <= cy + b + 1; y++)
        for (let x = Math.floor(cx - a - 1); x <= cx + a + 1; x++)
          if (Math.hypot((x - cx) / a, (y - cy) / b) < 1 + (r() - .5) * edge)
            paint(x, y, tile);
    }
    function trail(points, width) {
      for (let i = 2; i < points.length; i += 2) {
        let x = points[i - 2], y = points[i - 1], dx = points[i] - x, dy = points[i + 1] - y;
        const steps = Math.ceil(Math.hypot(dx, dy) * 2);
        for (let j = 0; j <= steps; j++)
          patch(x + dx * j / steps, y + dy * j / steps, width, width, 5, .13);
      }
    }
    for (let i = 0; i < w; i++) {
      const depth = r() * 1.3 + 1.6;
      for (let j = 0; j < depth; j++) {
        paint(i, j, r() < .6 ? 3 : 2);
        paint(j, i, r() < .6 ? 3 : 2);
      }
    }
    for (const [x, y, a, b, id] of [
      [4,5,4,4,2],[8,6,4,3,3],[6,11,3,2,2],[17,4,3,4,3],
      [3,33,2.4,5,3],[3,30,2,3,2],[5,42,3,3,3],[12,43,5,1.7,3],
      [17,38,2,3,3],[17,39,2,1.3,2],[21,42,2.7,3,3],[7,25,3.8,2.7,3],
      [14,26,2.7,2.9,3],[13,26,1.8,1.9,2],[12,13,2.6,2,3]
    ]) patch(x, y, a, b, id, .43);
    if (k === 0) {
      patch(15,18,2.5,3,3);
      patch(16,19,1.5,2.3,2);
      patch(24,31,2,3,3);
      patch(24,30,1,2,2);
      patch(4,26,5.9,2.4,1);
      patch(8,27,3,2,1);
    } else if (k === 1) {
      for (const p of [[6,23,4,2.5],[12,25,3,3],[15,28,3.4,2.1],[17,30,2.2,2.4],
        [16,14,2,6],[21,12,6,2.6],[22,5,3,3],[19,23,3.5,2.7],[14,9,3,2]])
        patch(...p, 2, .44);
      patch(10,26,3.1,2.9,3);
      patch(18,21,2,3,3);
      patch(21,7,2.7,4.8,1);
      patch(4,39,3.5,3,1);
    } else {
      patch(17,16,5,7,1);
      patch(12.5,20,5,4,1);
      patch(16,24,2.6,5,1);
      patch(3,27,5.5,3.5,1);
      patch(17,40,3.2,4,1);
      patch(7,8,3,5,1);
      patch(16,17,2.1,1.5,2);
      patch(14,21,1.8,1.9,3);
      patch(17,5,4.5,3,2);
      patch(23,5,4,3,3);
    }
    // Resource sites outside the starting valley reward flanking or holding the centre.
    const outer = k === 2 ? [7,15] : [9,16];
    patch(10,35,7.05,7.05,0,.03);
    patch(10,35,2.4,2.4,5,.13);
    patch(...outer,4,4,0,.1);
    trail([10,35,13,33,15,32,20,26,22.5,22.5], 1.32);
    trail([10,35,11,31,10,27,10,22,outer[0],outer[1],10,10,16,9,22,10,27,10,35,10], 1.18);
    if (k === 0) {
      // Three crossings. Let the river wind between bridges, straightening at each ramp.
      for (let y = 0; y <= 22; y++) {
        const centre = 22.5 + 3 * Math.sin((y - 22.5) * Math.PI / 12.5);
        for (let x = 0; x < w; x++) {
          if (Math.abs(x - centre) > 2.25 + r() * .53) continue;
          paint(x, y, 1);
        }
      }
      trail([16,31,18,26,18,23], 1.05);
      for (const [top, bottom] of [[9,11],[21,22]]) {
        for (let y = top; y <= bottom; y++)
          for (let x = 17; x <= 28; x++) paint(x, y, x >= 19 && x <= 26 ? 4 : 5);
      }
    }
    if (k === 2) {
      for (let y = 16; y <= 17; y++) {
        for (let x = 10; x <= 22; x++) paint(x, y, x > 11 && x < 22 ? 4 : 5);
      }
    }
    function node(dx, dy, kind, amount) {
      patch(dx, dy, 1.15, 1.15, 0, .01);
      map.nodes.push({x:dx, y:dy, kind, amount}, {x:n-dx, y:n-dy, kind, amount});
    }
    node(7,38,0,2400);
    node(10,40,1,2200);
    node(14,39,2,1100);
    node(6,40,0,1600);
    node(8,41,1,1400);
    node(outer[0]-2, outer[1]-1,0,2800);
    node(outer[0]-2, outer[1]+2,1,2400);
    node(outer[0]+1, outer[1]-2,2,1350);
    node(k === 2 ? 20 : 16,22,2,1650);
    // Close inaccessible pockets behind the outer ridges and isolated river pixels.
    const seen = new Set([35*w+10]);
    for (const i of seen) {
      for (const j of [i-1,i+1,i-w,i+w])
        if ([0,4,5].includes(map.tiles[j])) seen.add(j);
    }
    map.tiles.forEach((v,i) => {
      if (v === 0 && !seen.has(i)) map.tiles[i] = 3;
      if (v === 1 && ![i-1,i+1,i-w,i+w].some(j => map.tiles[j] === 1))
        map.tiles[i] = 3;
    });
    return map;
  }
  if (!globalThis.Lands && typeof require === 'function') require('./lands.js');
  const maps = () => Lands.maps();
  const scenarios = () => mapNames.map((_, k) => makeMap(k)).concat(globalThis.Frontiers.maps());
  // Terrain themes travel with the map size when a player renames a custom
  // battlefield. The minimap uses the same land, road and water hues.
  function seasonOf(map) {
    const biome=Lands.guides.find(g=>g.name===map.name && g.w===map.w);
    if(biome)return biome.season;
    return map.w >= 96 ? 5 : map.w >= 80 ? 4 : map.w >= 64 ? 3 :
      Math.max(0,mapNames.indexOf(map.name));
  }
  const themes = [
    {grass:[122,166,88],water:[21,109,130],road:[196,166,107],maple:.38,
      mini:['#789966','#3586a0','#6c7972','#275a4f','#c19461','#b1ac74']},
    {grass:[173,145,76],water:[34,99,109],road:[209,168,109],maple:.02,
      mini:['#af995e','#327587','#945e48','#8b4b3b','#c19461','#cca875']},
    {grass:[95,159,119],water:[24,103,148],road:[188,174,126],maple:.48,
      mini:['#6ea58c','#3586a0','#6c7972','#235956','#c19461','#b1ac74']},
    {grass:[143,182,98],water:[13,130,143],road:[209,175,120],maple:.14,
      mini:['#8caf60','#19889a','#657674','#295d47','#cf8f46','#d4b67d']},
    {grass:[174,119,72],water:[44,100,117],road:[220,172,105],maple:.26,
      mini:['#b38754','#3e8091','#734536','#574234','#d5984c','#e4c180']},
    {grass:[73,134,138],water:[25,62,122],road:[154,180,173],maple:.10,
      mini:['#508b8a','#1d497a','#515c72','#493f70','#dda457','#b8cbb5']}
  ];
  // Ink, sunlit rock, shore reeds, light on the water and meadow blooms.
  const accents=[
    ['#214e44','#ffe2a2','#99bf46','#b1ffee','#fffaad'],
    ['#5f352c','#ffd492','#d99738','#a4efe0','#ffb75e'],
    ['#1b5457','#f7dfae','#87c973','#adf7ff','#ffbacc'],
    ['#245a40','#ffecb2','#a7c950','#adfff6','#ffb1bd'],
    ['#602c2c','#ffd98a','#e79b40','#a7eee8','#ffe399'],
    ['#1d3759','#bfb9ec','#71c3ae','#8ee3ff','#e4b6ff']
  ];
  const resourceColors=['#ffd557','#b6ff72','#e9b5ff'];
  function marker(c,x,y,k,r,width=1.8){
    const tint=resourceColors[k];
    c.lineWidth=width;
    if(k===0){
      oval(c,tint,x,y,r,r);
      c.strokeStyle='#5c3615';c.stroke();
    }else if(k===1){
      shape(c,tint,[x,y-r*1.28,x+r*1.1,y+r,x-r*1.1,y+r],'#103d29',width);
    }else{
      shape(c,tint,[x,y-r*1.38,x+r*1.08,y,x,y+r*1.38,x-r*1.08,y],'#35174b',width);
    }
    if(r>=4){
      if(k===2)shape(c,'#ae5ee8',[x,y-r*.94,x+r*.72,y,x,y+r*.91]);
      if(k===0)oval(c,'#ce7917',x,y,r*.51,r*.51);
      if(k===1)stroke(c,'#41803d',r*.27,x,y+r*.63,x,y-r*.25);
      oval(c,'#fffde9',x-r*.24,y-r*.33,r*.23,r*.23);
    }
  }
  function mini(c, map, width, height) {
    const {w,h,tiles} = map;
    const palette = themes[seasonOf(map)].mini;
    c.save();
    c.transform(width/(2*w),height/(2*h),-width/(2*w),height/(2*h),width/2,0);
    c.beginPath();
    c.rect(0,0,w,h);
    c.clip();
    c.fillStyle = palette[0];
    c.fillRect(0,0,w,h);
    for (let tile = 1; tile <= 5; tile++) {
      c.fillStyle = palette[tile];
      c.beginPath();
      for (let i = 0; i < tiles.length; i++)
        if (tiles[i] === tile) c.rect(i % w - .045, (i/w|0) - .045, 1.09, 1.09);
      c.fill();
    }
    c.restore();
  }
  const px = (x,y) => (x-y)*40, py = (x,y) => (x+y)*21;
  const field = new Float32Array(256 * 256);
  const roll = random(4193);
  for (let i = 0; i < field.length; i++) field[i] = roll() - .5;
  function noise(x,y) {
    const u = Math.floor(x), v = Math.floor(y);
    const a = (v & 255) << 8, b = ((v+1) & 255) << 8;
    const l = u & 255, r = (u+1) & 255;
    return mix(mix(field[a+l], field[a+r], x-u), mix(field[b+l], field[b+r], x-u), y-v);
  }
  function tileAt(m,x,y) {
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) return -1;
    return m.tiles[y*m.w+x];
  }
  // Continuous fields hide the square cells. Waterlines and road margins follow
  // the same bilinear mask as the map, broken up only near their edges.
  function ground(c, map, ox, oy, theme, scratch) {
    const {scale,img,g,id}=scratch;
    const {width, height} = img;
    const out = id.data;
    const {grass:[red,green,blue],water,road}=theme;
    let i = 0;
    for (let row = 0; row < height; row++) {
      const y = row*scale + scale/2 - oy;
      for (let col = 0; col < width; col++, i += 4) {
        const x = col*scale + scale/2 - ox;
        const u = y/42 + x/80, v = y/42 - x/80;
        const dist = Math.min(u,v,map.w-1-u,map.h-1-v);
        if (dist < -4.6) {out[i+3]=0;continue}
        const U = Math.floor(u), V = Math.floor(v);
        const a = tileAt(map,U,V), b = tileAt(map,U+1,V);
        const d = tileAt(map,U,V+1), e = tileAt(map,U+1,V+1);
        const j = noise(x/30,y/23), edge = noise(x/8,y/5);
        const s = clamp(u-U + .28 * j + .13 * edge,0,1);
        const t = clamp(v-V - .39 * j + .18 * edge,0,1);
        const aa = (1-s)*(1-t), bb = s*(1-t), dd = (1-s)*t, ee = s*t;
        const wa = (a===1 || a===4)*aa + (b===1 || b===4)*bb +
                   (d===1 || d===4)*dd + (e===1 || e===4)*ee;
        const path = (a===5)*aa + (b===5)*bb + (d===5)*dd + (e===5)*ee;
        const forest = (a===3 || a===2)*aa + (b===3 || b===2)*bb +
                       (d===3 || d===2)*dd + (e===3 || e===2)*ee;
        const broad = noise(x/190,y/122), medium = noise(x/76,y/45);
        const colNoise = noise(x/6,y/3)*8 + edge*8 + j*11;
        let r, g, b0;
        if (wa > .425) {
          // The smooth shelf and two thin, broken tidelines follow the actual
          // bank mask, including player-made inlets and newly flooded fords.
          const current=noise(x/64+y/72,y/9);
          const glint=54*broad+23*medium+9*j+21*current+9*noise(x/24,y/3);
          const shelf=clamp((1-wa)*1.94+.29*medium+.18*current,0,1);
          const crest=wa+.08*current;
          const foam=clamp((.533-crest)*10,0,1)*(82+56*j)+
            Math.max(0,1-Math.abs(.695-crest)*19)*(16+29*edge);
          r=water[0]+glint*.38+shelf*56+foam*1.6;
          g=water[1]+glint+shelf*85+foam;
          b0=water[2]+glint*.88+shelf*51+foam;
          if(a===4||b===4||d===4||e===4){
            const k=V*map.w+U,bank=cache.cells;
            const ford=(a===4&&bank[k].ford?aa:0)+(b===4&&bank[k+1].ford?bb:0)+
              (d===4&&bank[k+map.w].ford?dd:0)+(e===4&&bank[k+map.w+1].ford?ee:0);
            r+=ford*80;g+=ford*49;b0+=ford*21;
          }
        } else {
          const l=broad*69+medium*35+colNoise-forest*39;
          r = red + l*1.15 - forest*27;
          g = green + l*.88;
          b0 = blue + l*.24 + forest*6 + medium*10;
          if (path) {
            const weight = clamp(path*1.38-.22+edge*.28,0,1);
            const k=l*.48+edge*11-14*(1-Math.abs(weight*2-1));
            r = mix(r, road[0]+k, weight);
            g = mix(g, road[1]+k, weight);
            b0 = mix(b0, road[2]+k, weight);
          }
          if(wa>.12){
            const rim=clamp((wa-.12)*8,0,1);
            const dry=clamp((.345-wa)*18,0,1),sun=clamp(.55+(aa+bb)-.45*(dd+ee)+j*.42,0,1);
            const k=edge*27+22*j+15*medium+sun*14;
            r=mix(r,88+dry*(road[0]-76)+k,rim);
            g=mix(g,78+dry*(road[1]-61)+k,rim);
            b0=mix(b0,58+dry*(road[2]-46)+k*.81,rim);
          }
        }
        const fog = clamp((-dist + .45 + .45*j)/4,0,1);
        out[i] = mix(r,21+medium*13,fog);
        out[i+1] = mix(g,48+medium*15,fog);
        out[i+2] = mix(b0,49+medium*16,fog);
        out[i+3] = clamp((4.4+dist)*184,0,255);
      }
    }
    g.putImageData(id,0,0);
    c.drawImage(img, -ox, -oy, width*scale, height*scale);
  }
  const foliage = [
    ['#123835','#19463d','#235b49','#337758','#539054','#8eb759','#bdce67'],
    ['#622c32','#823230','#a64030','#c55332','#e57636','#ff9b42','#ffcf68'],
    ['#173638','#1d4344','#275452','#346d5e','#498760','#79a961','#a3cc71'],
    ['#623526','#934527','#ba6026','#d88331','#eba941','#fdd766','#ffea92'],
    ['#512c3f','#893445','#ae3e45','#ce5051','#eb7262','#ff9580','#ffbf95']
  ];
  const blossoms = ['#503746','#863e54','#c65c72','#e3818e','#f5a4aa','#ffd0c6','#fff1d8'];
  const wisteria = ['#35294d','#473769','#564582','#7254a1','#9a71c1','#c399de','#e4c6f9'];
  const seaPine = ['#152e42','#153e51','#225266','#2a7274','#4d9391','#74b59e','#98d8bc'];
  // A branch is a dark, ragged silhouette plus layers of small strokes facing the sun.
  function pad(c, r, x, y, w, h, p, layer, pine) {
    const cut = [];
    for (let i = 0; i < 36; i++) {
      const a = TAU*i/36, rr = .76 + r()*.36, t = Math.sin(a);
      cut.push(x + Math.cos(a)*w*rr,
               y + h*(t*rr + (pine ? .45 * Math.abs(Math.cos(a)) : 0)));
    }
    shape(c,p[layer+1],cut,p[0],1.3);
    for (let i = 0; i < 15; i++) {
      const a = TAU*i/15, u = Math.cos(a), v = Math.sin(a);
      const xx = x+w*u*.78, yy = y+h*(v*.68 + (pine ? .38*Math.abs(u) : 0));
      const fill = p[v > .3 ? layer+1 : u > .4 ? layer+2 : layer+3];
      if (pine) {
        shape(c,fill,[xx-4,yy-3,xx+3,yy-4,xx+u*7+2,yy+2,xx+u*6-3,yy+2,xx+u*10,yy+5,xx-5,yy+3]);
      } else {
        oval(c,fill,xx,yy,3+4*r(),2+3*r(),u*.6);
      }
    }
    for (let i = 0; i < 42; i++) {
      const u = r()*1.8-.9, v = (r()*1.55-.95) * Math.sqrt(1-u*u);
      const xx = x+u*w, yy = y+h*(v + (pine ? .33*Math.abs(u) : 0));
      const k = clamp(Math.floor(2.8 + layer + r()*1.4 - v*2.1 - u),0,6);
      const z = .9 + r()*2.5;
      if (pine) shape(c,p[k],[xx-z*1.7,yy+z*.3, xx-z*.2,yy-z*.8, xx+z*1.65,yy, xx,yy+z*.3]);
      else shape(c,p[k],[xx-z,yy+.6, xx+z*.3,yy-z, xx+z*1.2,yy, xx-z*.2,yy+z*.85]);
    }
  }
  // Foliage on the river and the lake keeps distinct silhouettes at RTS scale.
  function bamboo(c,r){
    for(let j=0;j<7;j++){
      const x=j*6-18,h=57+r()*42,tilt=x*.55+(r()-.5)*13;
      stroke(c,'#183c33',5,x,0,x+tilt,-h);
      stroke(c,j%2?'#429055':'#85af49',3,x-.45,0,x+tilt-.45,-h);
      for(let n=1;n<8;n++){
        const u=n/8,X=x+u*tilt,Y=-u*h;
        stroke(c,'#163a34',1.9,X-2,Y,X+2,Y);
        stroke(c,'#e0dc70',.85,X-2,Y-1,X+1,Y-1);
        if(n<3||r()<.44)continue;
        const side=r()<.5?-1:1;
        stroke(c,'#244a32',1.8,X,Y,X+9*side,Y-10,X+20*side,Y-13);
        for(let i=0;i<7;i++){
          const xx=X+side*(6+i*2.2),yy=Y-8-i,dy=(i%2?-1:1)*(5+11*r());
          const sun=i%2&&n>5;
          shape(c,sun?'#b4d657':i%2?'#66a74e':'#1d6649',
            [xx,yy,xx+side*6,yy+.23*dy-1,xx+side*(6+7*r()),yy+dy,xx+side*2,yy+.44*dy],
            '#193f36',.76);
        }
      }
    }
    tuft(c,r,0,1,10,'#b2ce4d',0);
  }
  function willow(c,r){
    const p=['#173e43','#205656','#297662','#399b6d','#5eb677','#99d86e','#cced8c'];
    const lean=r()>.5?1:-1;
    c.save();c.scale(lean,1);
    shape(c,'#593b31',[-21,4,-8,-5,0,-22,-8,-56,2,-63,12,-19,7,-4,17,3,1,-1,-8,6,-4,-3],'#212938',2);
    stroke(c,'#b0814e',3,-12,1,4,-18,-6,-50);
    for(let i=0;i<6;i++){
      const x=(i%2?-1:1)*(13+r()*17),y=-43-i*6;
      stroke(c,'#372f31',5,2,-27-i*4,x*.7,y-5,x,y);
      for(let j=-4;j<=4;j++){
        const xx=x+j*2.9,h=17+r()*30;
        const bend=(4+3*r())*Math.sign(x);
        const col=j%2===0?'#388959':'#6db760';
        stroke(c,col,1.7,xx,y,xx+bend,y+h*.32,xx+bend-3,y+h);
        for(let k=0;k<7;k++){
          const f=k/7;
          oval(c,k<2?'#296747':j%2?'#8ccc59':'#53a865',xx+bend-3*f,y+h*f,1.65,3.6,-.28+j*.14);
        }
      }
      pad(c,r,x,y-2,17,9,p,1,false);
    }
    pad(c,r,2,-72,29,15,p,1,false);pad(c,r,-10,-81,18,10,p,1,false);
    c.restore();
  }
  function tree(c, r, variety, season) {
    const pine = variety === 0 || variety === 2;
    const p = season === 5 ? (pine ? seaPine : wisteria) :
      season === 3 && !pine ? blossoms : foliage[variety];
    const sign = r() < .5 ? -1 : 1;
    const lean = sign * (4+r()*14), h = pine ? 73 + r()*24 : 51 + r()*16;
    const bark = '#382e2b';
    for (let i = 0; i < 5; i++) {
      const u = (r()-.5)*34;
      shape(c,bark,[-3,-8,u-3,1+r()*3,u+1,2,4,-8]);
    }
    stroke(c,bark,10, 0,0, -sign*4,-18, lean*.49,-h*.53);
    stroke(c,'#865432',4,-1,0,-sign*4-2,-17, lean*.49-2,-h*.53);
    stroke(c,bark,6, lean*.49,-h*.53,lean*.37,-h*.76,lean,-h);
    stroke(c,'#bb8851',1.7,-4,0,-sign*4-3,-16,lean*.49-2,-h*.53,lean*.37-2,-h*.76);
    const branches = [];
    for (let i = 0; i < 6; i++) {
      const dir = i%2 ? sign : -sign;
      const f = .32 + i*.096, x0 = lean*f*.61, y0 = -h*f;
      const reach = (pine ? (1-f)*33 : (1-f)*19+10) + r()*9;
      const x = x0 + dir*reach, y = y0 - (pine ? 7 : 13) - r()*7;
      stroke(c,bark,4, x0,y0,x-dir*9,y+11,x,y);
      stroke(c,'#a97841',1.3,x0,y0-1,x-dir*9-1,y+10,x-1,y-1);
      branches.push([x,y,(pine ? 13 : 15)+r()*7, (pine ? 6 : 12)+r()*5,i>2 ? 1:0]);
    }
    for (const [x,y,w,h,k] of branches) {
      pad(c,r,x,y,w,h,p,k,pine);
      if(!pine&&(season===5||season===3)){
        for(let n=0;n<6;n++){
          const u=x+(r()-.5)*w*1.7,len=season===5?5+r()*14:3+r()*4;
          stroke(c,p[1],1.3,u,y+3,u-1,y+len);
          for(let j=0;j<len;j+=3)oval(c,p[j>len*.7?5:3],u+r()*3-2,y+4+j,2,2.6);
        }
      }
    }
    pad(c,r,lean*.35,-h*.64,22, pine ? 11 : 16,p,0,pine);
    pad(c,r,lean,-h, pine ? 16 : 25,pine ? 12 : 17,p,1,pine);
  }
  const stone = [
    ['#304545','#223b40','#536a6a','#40565b','#738781','#9da893','#84958c','#30484b','#213c44','#466843','#7c994f'],
    ['#5c3630','#492b2b','#99553a','#7d4133','#b36f45','#edb26b','#d48c51','#65362e','#472c2c','#965025','#c98937'],
    ['#2c3751','#222d40','#556486','#435171','#798aab','#b6c6cf','#8c9eb9','#323d5c','#28324d','#366667','#699c81']
  ];
  function crag(c, r, x, y, w, h, moss, season) {
    const p=stone[season===4||season===1?1:season===5?2:0];
    const X = x+(r()-.5)*w*.7, Y = y-h;
    const corners = [x-w,y-8, X-.57*w,Y+.17*h, X+.02*w,Y, X+.56*w,Y+h*.07,
      x+.92*w,y-.5*h, x+w,y-3, x+.28*w,y+4, x-.34*w,y+3];
    shape(c,p[0],corners,p[1],1.7);
    const sx = x+w*(r()*.6-.28);
    const m = y-h*.64;
    shape(c,p[2],[x-w+1,y-8, X-.57*w,Y+.17*h, sx,m, sx-w*.25,y-8, x-w*.34,y+2]);
    shape(c,p[3],[sx,m, X+.56*w,Y+h*.07, x+w*.5,y-.48*h, x+.13*w,y-1, sx-w*.25,y-8]);
    shape(c,p[4],[X-.57*w,Y+.17*h,X,Y,X+.56*w,Y+h*.07,x+w*.21,m+3,sx,m,x-w*.67,m+1]);
    shape(c,p[5],[X-.57*w,Y+.17*h,X,Y,X+.56*w,Y+h*.07,X+w*.09,Y+.11*h,X-.36*w,Y+.22*h]);
    shape(c,p[6],[X-.57*w,Y+.17*h,x-w*.67,m+1,x-w*.94,y-8]);
    shape(c,p[7],[sx,m+2,sx+w*.15,m+5,sx-.3*w,y-8]);
    stroke(c,p[8],1,x+w*.76,y-9,x+w*.57,y-h*.33,X+.36*w,Y+.23*h);
    if (moss) {
      for (let i = 0; i < 12; i++) {
        const u = (r()-.5)*w, v = Math.abs(u)*.25 + r()*3;
        oval(c,i < 6 ? p[9] : p[10],X+u,Y+v+(i<6 ? 2:0),2+r()*5,1.3+r()*2.5);
        if (i%4 === 0) stroke(c,p[9],1.7,X+u,Y+v,X+u-2,Y+v+h*.23);
      }
    }
  }
  // Split cliffs have a broad lit table, vertical fissures and a stepped toe.
  // Only blocked stone cells can receive these silhouettes.
  function peak(c,r,season,variant){
    const p=stone[season===1||season===4?1:season===5?2:0];
    const night=season===5,autumn=season===4||season===1;
    const ink=p[1],sun=accents[season][1];
    const low=variant===1||variant===4,cap=variant===6,lean=variant%2===0?-1:1;
    crag(c,r,-18*lean,-3,21,low?48:43+r()*38,true,season);
    crag(c,r,22*lean,-2,17,low?30:55+r()*19,false,season);
    const h=low?38+r()*14:cap?72:67+r()*29;
    c.save();c.scale(lean,1);
    const left=lean>0?p[2]:p[3],right=lean>0?p[3]:p[2];
    shape(c,p[0],[-34,1,-24,-h*.45,-21,7-h,-8,-h,16,2-h,24,11-h,27,-h*.38,34,-4,14,6,-16,4],ink,2);
    shape(c,left,[-31,0,-22,-h*.48,-20,7-h,-5,14-h,-9,-h*.34,-15,-h*.31,-17,-4]);
    shape(c,right,[-4,14-h,12,12-h,7,-h*.5,14,-h*.41,11,0,1,4,-7,0]);
    shape(c,lean>0?p[7]:p[6],[12,12-h,22,10-h,22,-h*.53,18,-h*.58,16,-h*.22,10,-h*.18]);
    shape(c,p[4],[-20,7-h,-7,1-h,15,3-h,22,10-h,7,14-h,-4,15-h]);
    shape(c,p[5],[-19,7-h,-7,1-h,15,3-h,6,5-h,9,8-h,-10,9-h]);
    stroke(c,sun,1.4,-19,7-h,-8,1-h,9,3-h);
    for(let j=0;j<7;j++){
      const x=-18+j*5.9,y=13-h+r()*h*.38;
      const len=h*(.12+r()*.3);
      stroke(c,j%3===2?'#ffe7bd56':'#111d2d55',.9+r()*1.8,x,y,x-1,y+len*.47,x-3,y+len*.6,x-4,y+len);
    }
    for(const [x,y] of [[-25,-h*.34],[8,-h*.48],[-19,-h+4]]){
      const w=5+r()*9;
      shape(c,p[7],[x,y,x+w*1.8,y+4,x+w*1.45,y+10,x+2,y+7]);
      shape(c,p[4],[x-2,y+1,x+w*.54,y-4,x+w*1.8,y+3,x+w,y+5],p[7],1);
      stroke(c,p[5],1.7,x,y,x+w*.54,y-4,x+w*1.65,y+2);
      for(let j=0;j<5;j++){
        const xx=x+j*w*.29,yy=y-1+r()*3;
        if(j===1||j===3)stroke(c,p[9],1.8,xx,yy,xx+2,yy+7,xx,yy+9+r()*10);
        oval(c,p[9],xx,yy,3+r()*4,2+r()*2);
        oval(c,p[10],xx-1,yy-1.5,3+r()*2,1.7);
      }
    }
    if(cap){
      // Weathered stone lantern, with a flared roof and a short crimson cord.
      c.save();c.translate(0,4-h);
      shape(c,p[4],[-12,0,-7,-4,-4,-17,4,-17,7,-4,12,0,0,3],ink,1.6);
      stroke(c,p[6],2,-2,-14,-3,-3);
      shape(c,night?'#aeedff':'#ffcc6a',[-7,-15,-7,-25,7,-25,7,-15,0,-13],ink,2);
      stroke(c,ink,1.6,0,-25,0,-13);
      for(const y of [-14,-26]){
        shape(c,p[0],[-14,y-4,-6,y-5,0,y-10,6,y-5,14,y-4,9,y,0,y+2,-9,y],ink,1.4);
        stroke(c,sun,1.1,-14,y-4,0,y,14,y-4);
      }
      oval(c,sun,0,-36,2.2,3);
      stroke(c,'#ab3729',2.6,-7,-11,6,-8,17,-10,23,-6);
      c.restore();
    }else if(variant===3||variant===7){
      // Windswept pine rooted in the top seam.
      stroke(c,'#332d31',4,3,5-h,7,-7-h,20,-9-h,24,-18-h);
      stroke(c,'#bd874d',1.2,3,3-h,6,-8-h,18,-10-h);
      stroke(c,'#3c2c30',2.7,12,-8-h,7,-15-h,-4,-15-h);
      const leaves=night?seaPine:autumn?foliage[3]:foliage[0];
      pad(c,r,1,-16-h,13,5,leaves,0,true);
      pad(c,r,23,-20-h,17,6,leaves,1,true);
    }else tuft(c,r,5,5-h,8,accents[season][2],season);
    c.restore();
    crag(c,r,-16,6,16,14+r()*18,true,season);
    crag(c,r,18,6,13,11+r()*12,false,season);
    tuft(c,r,1,7,6+r()*4,accents[season][2],season);
  }
  function mesa(c,r){
    // Stacked sandstone ledges, with a wind-eroded overhang at the pass.
    const top=-55-r()*34;
    crag(c,r,-22,-4,17,45+r()*26,false,4);
    crag(c,r,24,-2,19,24+r()*21,true,4);
    const w=21+6*r(),dx=(r()-.5)*18;
    shape(c,'#66322d',[-35,0,dx-w,top,dx+w,top,34,2,5,7],'#432330',2);
    for(let i=0;i<=4;i++){
      const x=dx*i*.25+4*Math.sin(i*4),y=(top+6)*.25*i-11,h=top*-.25+5,b=w+8-i*2.6-r()*5;
      const cut=x+r()*16-9;
      shape(c,i%2?'#ab4d31':'#c97142',[x-b,y,x+b,y,x+b+3,y+h*.6,x+b-9,y+h,cut,y+h+2,x-b-2,y+h*.68],'#603032',1.7);
      shape(c,'#854130',[cut,y+3,x+b-1,y,x+b+1,y+h*.59,cut+9,y+h-2,cut-3,y+h]);
      shape(c,'#f0934a',[x-b+2,y+3,cut-7,y+5,x-b+4,y+h*.4,x-b-2,y+h*.7]);
      stroke(c,'#68362c',1.3,cut-6,y+4,cut-8,y+9,cut-5,y+10,cut-7,y+h*.78);
      stroke(c,'#6d3529',1.5,x+b-7,y+2,x+b-9,y+7,x+b-7,y+h*.71);
      shape(c,'#e59652',[x-b-1,y,x-6,y-5,x+b-4,y-4,x+b+2,y,cut,y+6,x-b+9,y+4],'#6c3730',1.2);
      stroke(c,'#ffe298',1.4,x-b,y,x-6,y-5,x+b-4,y-4);
      if(i%2)crag(c,r,x-b,y+7,9,13+r()*9,true,4);
    }
    crag(c,r,-18,4,19,24,true,4);
    crag(c,r,20,6,15,16,false,4);
    tuft(c,r,dx-5,top-6,9,'#f6be56',4);
  }
  function objects(seed,season) {
    const sprites = [];
    return (i,variant) => {
      const key=i*16+variant;
      if (sprites[key]) return sprites[key];
      const r = random(seed+key*617);
      const img = canvas(192,240);
      const c = img.getContext('2d');
      c.scale(1.5,1.5);
      c.translate(64,144);
      c.lineJoin = c.lineCap = 'round';
      if(i!==5&&season===0&&i===2&&variant%2===0)bamboo(c,r);
      else if(i!==5&&season===2&&(i===0||i===2)&&variant%3===1)willow(c,r);
      else if(i===5&&season===4&&variant>=9&&variant<14)mesa(c,r);
      else if (i===5&&variant<8)peak(c,r,season,variant);
      else if (i === 5) {
        crag(c,r,-14,-4,18,35+r()*48,true,season);
        crag(c,r,8,0,21,38+r()*51,r()<.6,season);
        crag(c,r,-13,5,17,14+r()*22,true,season);
        crag(c,r,25,4,11,12+r()*13,false,season);
      } else tree(c,r,i,season);
      return sprites[key]=img;
    };
  }
  function lantern(c,x,y) {
    c.save();
    c.translate(x,y);
    c.lineJoin = c.lineCap = 'round';
    oval(c,'#412e29af',3,0,8,4);
    shape(c,'#586165',[-7,-1,-5,-9,5,-9,7,-1,0,2],'#282e37',1.6);
    stroke(c,'#372b2b',8,0,-7,0,-22);
    stroke(c,'#b9462a',5,-.5,-7,-.5,-22);
    stroke(c,'#fda653',1.4,-2,-8,-2,-22);
    stroke(c,'#462f25',4,-5,-16,5,-16);
    wash(c,0,-22,22,22,'#ffca4eb5');
    shape(c,'#f9782e',[-7,-28,7,-28,6,-18,0,-15,-6,-18],'#713021',1.7);
    shape(c,'#fff4a1',[-4,-27,4,-27,3,-19,0,-18,-3,-19]);
    stroke(c,'#b7492c',1.4,0,-27,0,-17);
    stroke(c,'#ffcf65',1.6,-6,-17,0,-15,6,-17);
    shape(c,'#35494b',[-9,-29,-7,-28,-2,-32,0,-35,2,-32,7,-28,9,-29,7,-26,-7,-26],'#32282a',1.5);
    stroke(c,'#eabc6e',1,-8,-27,-1,-27,6,-27);
    oval(c,'#efbd5a',0,-34,1.8,1.8);
    stroke(c,'#432434',2,7,-28,10,-16);
    shape(c,'#c93b31',[10,-19,14,-10,11,-11,9,-8,8,-17],'#6e312b',1);
    oval(c,'#ffdb75',9,-18,2.4,2.4);
    c.restore();
  }
  // Choose one deck axis per crossing. Square and single-cell bridges use the
  // approaches on the banks; infer them from roads first, then dry land.
  function axes(map) {
    const {w,tiles}=map;
    const dirs=new Int8Array(tiles.length);
    for(let i=0;i<tiles.length;i++){
      if(tiles[i]!==4||dirs[i])continue;
      const group=[i];
      dirs[i]=1;
      let bank=0,ww=0,hh=0;
      for(let j=0;j<group.length;j++){
        const index=group[j],x=index%w,y=index/w|0;
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const kind=tileAt(map,x+dx,y+dy),next=index+dx+dy*w;
          if(kind===4){
            if(dx)ww++;else hh++;
            if(!dirs[next]){group.push(next);dirs[next]=1}
          }else if(kind===5||kind===0){
            bank+=(dx?1:-1)*(kind===5?4:1);
          }
        }
      }
      if(ww<hh||(ww===hh&&bank<0))for(const k of group)dirs[k]=-1;
    }
    return dirs;
  }
  function bridge(c, map, r, x, y, lights, h) {
    const d = h ? 1 : -1;
    c.save();
    c.translate(px(x,y),py(x,y));
    c.save();
    c.transform(40*d,21,-40*d,21,0,0);
    c.fillStyle = '#492f28';
    c.fillRect(-.52,-.52,1.04,1.04);
    for (let i = 0; i < 5; i++) {
      const u = -.5+i*.2;
      c.fillStyle = ['#af7240','#b97b44','#c88950','#db9e5b'][r()*4|0];
      c.fillRect(u,-.5,.174,1.02);
      c.fillStyle = '#edc583';
      c.fillRect(u,-.5,.021,1.01);
      c.fillStyle = '#946338';
      c.fillRect(u+.04+r()*.1,r()*.45-.52,.015,.34+r()*.54);
      c.fillStyle = '#5f4533';
      for (const s of [-1,1]) c.fillRect(u+.086,.42*s,.025,.034);
    }
    c.restore();
    // Inlaid cross-beams break up the long straight runs of planking.
    if((h?x:y)%3===0){
      stroke(c,'#6b3c28',5,20*d,-10.5,-20*d,10.5);
      stroke(c,'#e7aa58',2,20*d,-11.5,-20*d,9.5);
      shape(c,'#965032',[-11,0,0,-5,11,0,0,5],'#ffd680',1.2);
      shape(c,'#ffcd71',[-4,0,0,-2,4,0,0,2]);
    }
    for (const s of [-1,1]) {
      if (tileAt(map,x+(h?0:s),y+(h?s:0)) === 4) continue;
      const xx = -18*d*s, yy = 9.45*s;
      if(s===1){
        const x0=xx-20*d,x1=xx+20*d;
        shape(c,'#74342b',[x0,yy-10.5,x1,yy+10.5,x1,yy+19,x0,yy-2],'#35272b',1.4);
        stroke(c,'#e4823b',1.8,x0,yy-6,x1,yy+15);
        if((h?x:y)%2===0){
          stroke(c,'#372635',8,xx,yy,xx,yy+14);
          stroke(c,'#9a5d38',4,xx,yy,xx,yy+13);
          stroke(c,'#f7b755',2,xx-3,yy+9,xx+3,yy+11);
          oval(c,'#204447a1',xx,yy+16,10,2.3);
          stroke(c,'#c0fff2aa',1.4,xx-9,yy+17,xx,yy+19,xx+8,yy+18);
        }
      }
      stroke(c,'#492729',6,xx-21*d,yy-11,xx+21*d,yy+11);
      stroke(c,'#ec9f53',1.7,xx-21*d,yy-12,xx+21*d,yy+10);
      stroke(c,'#4b2429',5,xx-20*d,yy-22.5,xx+20*d,yy-1.5);
      stroke(c,'#cf4f2c',3,xx-20*d,yy-23,xx+20*d,yy-2);
      stroke(c,'#ffba57',1.2,xx-20*d,yy-24,xx+20*d,yy-3);
      stroke(c,'#452527',8,xx,yy,xx,yy-17);
      stroke(c,'#b2462a',5,xx,yy-1,xx,yy-16);
      stroke(c,'#ff9b53',1.4,xx-1,yy-2,xx-1,yy-15);
      oval(c,'#ffc866',xx,yy-17,4.7,2.6);
      oval(c,'#7a332a',xx,yy-17,2.8,1.6);
      if((h?x:y)%2===0)shape(c,'#ffd378',[xx-4,yy-18,xx,yy-25,xx+4,yy-18,xx,yy-15],'#7b3c23',1.2);
      for (const end of [-1,1]) {
        if (tileAt(map,x+(h?end:0),y+(h?0:end)) !== 4)
          lights.push([px(x,y)+xx+20*d*end,py(x,y)+yy+10.5*end]);
      }
    }
    c.restore();
  }
  function tuft(c,r,x,y,size,bright,season) {
    oval(c,'#24412e4a',x+2,y+1,size*1.15,size*.38);
    for (let i = 0; i < 5; i++) {
      const tip = x + (i-2)*size*(.38 + .31*r());
      const top = y - size*(.5 + r()*.75);
      const base = x+(i-2)*size*.26;
      const baseColor=season===4?'#71412b':season===5?'#25515c':'#395f35';
      const mid=season===4?'#ad6837':season===5?'#447e73':'#6d8e37';
      shape(c, i < 2 ? baseColor : i < 4 ? mid : bright,
        [base-1,y+.5,tip,top,base+size*.32,y+.5]);
    }
  }
  function reedBed(c,r,x,y,season){
    const [dark,,reed,tint]=accents[season];
    oval(c,'#122f3380',x,y+2,12,3);
    for(let j=0;j<9;j++){
      const a=x+(r()-.5)*16,b=a+(a-x)*.67+3*r(),h=y-7-r()*13;
      shape(c,j%3?reed:dark,[a-2,y+1,b-1,h+5,b,h,a+1,y]);
      if(j%3===0){
        stroke(c,dark,1,a,y,b,h-3);
        oval(c,season===5?'#d8beff':'#f9d080',b,h-4,1.45,4,.23);
      }
    }
    stroke(c,tint+'a0',1.3,x-10,y+3,x-1,y+4,x+5,y+3);
  }
  function lotusBed(c,r,x,y,season){
    const cold=season===5;
    const fill=cold?'#47999b':'#71a84d',edge=cold?'#9aebd8':'#cee378';
    for(let j=0;j<5;j++){
      const xx=x+(r()-.5)*33,yy=y+(r()-.5)*13,w=3+r()*7;
      oval(c,'#123745ab',xx+1,yy+2,w+1,w*.51);
      oval(c,'#265d51',xx,yy+.6,w,w*.54);
      oval(c,fill,xx,yy,w,w*.49);
      shape(c,'#205655',[xx,yy,xx+w,yy,xx+w*.73,yy+w*.36]);
      stroke(c,edge,1,xx-w*.8,yy-w*.15,xx-w*.4,yy-w*.39,xx+w*.18,yy-w*.41);
    }
    if(r()>.58)return;
    oval(c,'#295b4b',x,y+1,7,2);
    for(let j=-2;j<=2;j++){
      const a=j*.58;
      oval(c,cold?'#c091fb':'#f5738c',x+j*2.6,y-4+Math.abs(j),2.3,5.6,a);
      oval(c,cold?'#f2e2ff':'#ffdfcf',x+j*2.4,y-5+Math.abs(j),1.8,3.9,a);
    }
    oval(c,'#fff295',x,y-3,3,1.8);
  }
  // Keep the fish and its trailing fins well inside uninterrupted water.
  function carp(c,x,y,t,f){
    const a=t*.52+f,fin=Math.sin(t*5+f);
    c.save();c.translate(x+44*Math.cos(a),y+18*Math.sin(a));
    c.rotate(Math.atan2(.46*Math.cos(a),-Math.sin(a)));
    c.globalAlpha=.29+.27*(.5+.5*Math.sin(a*1.8));
    oval(c,'#134056',-2,2,13,4);
    shape(c,'#ffcc99',[-6,0,-16,fin*4-5,-14,fin*4,-16,fin*4+5]);
    for(const i of [-1,1])oval(c,'#fff9d5',0,i*4,2,4,i*(-.9+.12*fin));
    oval(c,'#ffeed0',1,0,9,3.9);
    oval(c,'#fa5a28',5,-.7,3.2,2.8);
    oval(c,'#ed692d',-2,1,2.8,2.7);
    oval(c,'#332a24',8,-1,1,1);
    c.restore();
  }
  function flagstone(c,r,x,y,season){
    const light=accents[season][1],w=9+r()*8,h=w*.48;
    const colour=season===5?'#b9ccc5':season===4?'#e8bc83':'#d5bd8a';
    const pts=[x-w,y,x-3,y-h,x+w*.78,y-2,x+w,y+1,x+2,y+h,x-w*.57,y+h*.46];
    shape(c,colour+'8a',pts,'#644a374c',1.4);
    stroke(c,light+'c0',1.5,x-w+1,y,x-3,y-h+1,x+w*.48,y-2);
    if(r()>.47)stroke(c,'#604c424a',1.2,x+3,y+h,x+4,y+1,x+1,y);
  }
  function detail(c,r,kind,x,y,season) {
    const dx = r()-.5, dy = r()-.5;
    const xx = x + px(dx,dy), yy = y + py(dx,dy);
    if (kind === 1) {
      const len = 3+r()*23;
      shape(c,r() < .38 ? '#b3f3de63':'#1f596c44',
        [xx-len,yy,xx-2,yy-.7,xx+len,yy+r(),xx+2,yy+1+r()*.64]);
    } else if (kind === 5) {
      const w = 1.5+r()**2*9, h = w*(.29+r()*.22);
      const color = season===5 ? (r()<.53?'#b2c4ba':'#9cad9e') :
        season===4 ? (r()<.53?'#d9b87e':'#cda770') : r()<.53 ? '#b5a67c' : '#c6b784';
      const pts = [xx-w,yy+1, xx-w*.46,yy-h, xx+w*.3,yy-h*.9, xx+w,yy, xx+w*.18,yy+h,xx-w*.66,yy+h*.5];
      shape(c,color,pts,'#725a3a56',.9);
      stroke(c,'#e9d9a6a0',1.1, xx-w*.86,yy+.1, xx-w*.46,yy-h*.9, xx+w*.27,yy-h*.83);
    } else {
      const width = 1+r()**2*8;
      const light = season===5?'#b8e5c7':season===4?'#f1c270':season === 2 ? '#dfef98' : '#e5dc72';
      shape(c,r() < .51 ? '#213a3b26' : season===5?'#a1e8e14b':'#eff0813d',
        [xx-width,yy,xx-width*.3,yy-.23*width,xx+width,yy+r()*2,xx,yy+width*.23]);
      if (r() < .085) tuft(c,r,xx,yy,3+r()*5,light,season);
      if (r() < .009) {
        const color = r()<.7?accents[season][4]:'#fff6d8';
        for (let j = 0; j < 5; j++) {
          const X = xx + (r()-.5)*18, Y = yy + (r()-.5)*9;
          stroke(c,'#436a35',1,X,Y,X-1,Y-4);
          oval(c,color,X-1,Y-4,1.5+r(),1.35+r()*.4);
          oval(c,'#e0a536',X-1,Y-3.5,.85,.75);
        }
      }
    }
  }
  // Scatter individual brushstrokes into a set of transparent stamps once.
  // Map-space seeds keep the details stable across zoom levels and cache misses.
  function brushes(seed,season) {
    const stamps=[];
    return (kind,pattern)=>{
      const key=kind*32+pattern;
      if(stamps[key])return stamps[key];
      const r=random(seed+key*1763);
      const img=canvas(144,80),c=img.getContext('2d');
      c.lineJoin=c.lineCap='round';
      const count=kind===1?9:kind===5?4:21;
      if(kind===5&&pattern%3!==1){
        const x=60+r()*24,y=33+r()*14;
        flagstone(c,r,x,y,season);
        if(r()<.45)flagstone(c,r,x+(r()>.5?-16:16),y+8,season);
      }
      for(let i=0;i<count;i++)detail(c,r,kind,72,40,season);
      return stamps[key]=img;
    };
  }
  // A 96-square map at native resolution would need an 8000×4352 backing
  // canvas (133 MiB) before adding sprites or fog. Cache opaque pages of
  // projected terrain instead. A six-pixel bleed protects their edges from
  // interpolation; the middle two pixels overlap at fractional zoom.
  const PAGE=504, BORDER=6, SIDE=PAGE+BORDER*2, LIMIT=32;
  let cache=null;
  function makeCell(x,y,kind,seed,r,season) {
    const cell={x,y,X:px(x,y),Y:py(x,y),kind,seed,pattern:r()*32|0};
    if(kind===2||kind===3){
      cell.X+=(r()-.5)*17;
      cell.Y+=(r()-.5)*7;
      cell.scale=kind===2 ? .73+r()*.46 : .55+r()*.46;
      cell.maple=kind===3&&noise(x/4,y/5)+r()*.23>themes[season].maple;
      cell.variety=kind===2?5:cell.maple?(season===5||season===3?4:r()<.6?1:season===2?4:3)
        :(season===5||r()<.6?0:2);
      if(cell.maple&&r()<.34)cell.leaf=[cell.X,cell.Y-37*cell.scale,r()*30];
    }else if(kind===1&&r()<.7)cell.ripple=[cell.X,cell.Y,r()*12];
    return cell;
  }
  function pools(map,cells){
    const list=[];
    for(const {x,y,X,Y,ripple} of cells){
      if(!ripple||ripple[2]>=(seasonOf(map)===5 ? .75 : 1.25))continue;
      // Stay behind bridge decks, shoreline rocks and overhanging crowns.
      let clear=true;
      for(let u=-1;u<=4&&clear;u++)for(let v=-1;v<=4;v++){
        const id=tileAt(map,x+u,y+v);
        if((u<=1&&v<=1&&id!==1)||
           ((id===2||id===3)&&Math.abs(u-v)<=2&&u+v<=6)){
          clear=false;break;
        }
      }
      if(clear)list.push([X,Y,ripple[2]*17]);
    }
    return list;
  }
  function prepare(map) {
    const {w,h,tiles}=map;
    if(cache&&cache.map===map&&cache.name===map.name&&
      cache.tiles.length===tiles.length&&cache.tiles.every((v,i)=>v===tiles[i]))return;
    const season=seasonOf(map),theme=themes[season],seed=53971+season*437;
    const r=random(seed),ripples=[],leaves=[],cells=[];
    for(let i=0;i<tiles.length;i++){
      const cell=makeCell(i%w,i/w|0,tiles[i],r()*4294967296|0,r,season);
      cells.push(cell);
      if(cell.leaf)leaves.push(cell.leaf);
      if(cell.ripple)ripples.push(cell.ripple);
    }
    cache={map,w,h,cells,tiles:tiles.slice(),name:map.name,season,theme,axes:axes(map),
      ripples,leaves,pools:pools(map,cells),objects:objects(seed+122,season),brushes:brushes(seed+724,season),
      pages:new Map(),scratch:[],spare:cache?[...cache.pages.values(),...cache.spare]:[]};
  }
  // Tides and open passes change only a few cells. Restore each cell's own
  // random stream so a closing gate never reshuffles distant trees or clouds.
  function refresh(map,fords=[]) {
    if(!cache||cache.map!==map||cache.w!==map.w||cache.h!==map.h)prepare(map);
    const {w,cells,season,pages,spare,ripples,leaves}=cache;
    const nextAxes=axes(map),changed=[];
    const shallow=new Set(fords.map(p=>p.y*w+p.x));
    ripples.length=leaves.length=0;
    for(let i=0;i<cells.length;i++){
      const old=cells[i],kind=map.tiles[i];
      if(old.kind!==kind||cache.axes[i]!==nextAxes[i]||!!old.ford!==shallow.has(i)){
        const seed=old.seed;
        cells[i]=makeCell(i%w,i/w|0,kind,seed,random(seed),season);
        cells[i].ford=shallow.has(i);
        changed.push([px(old.x,old.y),py(old.x,old.y)]);
        cache.tiles[i]=kind;
      }
      if(cells[i].leaf)leaves.push(cells[i].leaf);
      if(cells[i].ripple)ripples.push(cells[i].ripple);
    }
    if(!changed.length)return;
    cache.axes=nextAxes;
    cache.pools=pools(map,cells);
    cache.range=null;
    // Include the banks, the lanterns on neighbouring bridge sections and
    // the whole footprint of mountain silhouettes, at every cached zoom.
    for(const [key,img] of pages){
      const row=key>>6,stride=row>>6,size=stride*PAGE;
      const x=((key&63)-20)*size,y=((row&63)-8)*size;
      if(changed.some(([u,v])=>u>x-140&&u<x+size+140&&v>y-120&&v<y+size+200)){
        pages.delete(key);
        spare.push(img);
      }
    }
  }
  function stamp(c,cell,state,stride) {
    const {X,Y,x,y,kind,seed,pattern}=cell;
    const {map,season}=state;
    if(kind===4){
      if(cell.ford){
        // A low-tide ford has the same movement rules as a bridge, but its
        // sandbanks and stepping stones distinguish it from permanent decks.
        const r=random(seed);
        for(let i=0;i<5;i++){
          const x=X+(r()-.5)*39,y=Y+(r()-.5)*19;
          const a=4+r()*9,b=2+r()*4;
          oval(c,'#245f5b8e',x+2,y+3,a+1,b);
          oval(c,'#a59970',x,y+1,a,b+1);
          oval(c,'#e3d09b',x,y-1,a,b);
          stroke(c,'#c2fff6bd',1.6,x-a-5,y+2,x-a,y+3,x+a+3,y+3)
        }
        return;
      }
      wash(c,X+6,Y+9,64,33,'#102e36bb');
      return;
    }
    if(kind===2||kind===3){
      const s=cell.scale,r=random(seed);
      if(stride===1)wash(c,X+11,Y+6,62,29,accents[season][0]+'e6');
      oval(c,'#13273155',X+21*s,Y+6,39*s,12*s,.25);
      if(stride>1)return;
      if(cell.maple){
        const leaf=season===3?'#ffb7b2bf':season===5?'#c09af6bb':'#ffa254b3';
        for(let i=0;i<20;i++){
          const a=r()*TAU,len=12+43*r();
          oval(c,leaf,X+Math.cos(a)*len,Y+Math.sin(a)*len*.61,1+r()*2,.8+r(),a);
        }
      }
      const sun=season===4?'#de9f4c':season===5?'#92c89c':'#a7bc55';
      for(let i=0;i<3;i++)tuft(c,r,X+(r()-.5)*65,Y+r()*12,3+r()*5,sun,season);
      return;
    }
    if(kind===0&&stride===1){
      // Small patches of wild flowers or fallen leaves rather than uniform confetti.
      const r=random(seed);
      if(r()<.105){
        const [,light,,,petal]=accents[season];
        wash(c,X,Y,43,22,petal+'52');
        for(let j=0;j<12;j++){
          const xx=X+(r()-.5)*46,yy=Y+(r()-.5)*19;
          oval(c,'#30453472',xx+1,yy+1,3,1.2);
          oval(c,j%4===1?light:petal,xx,yy,1+r()*2,1+r()*.72,r()*2);
        }
      }
    }
    if(stride<4||kind===5)c.drawImage(state.brushes(kind,pattern),X-72,Y-40);
    if(kind===1&&stride===1){
      const r=random(seed);
      if(r()<(season===2 ? .245 : .145))lotusBed(c,r,X,Y,season);
      for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]]){
        const shore=tileAt(map,x+a,y+b);
        if(shore<0||shore===1||shore===4)continue;
        const xx=X+px(a,b)*.55,yy=Y+py(a,b)*.55;
        if(r()<.44)crag(c,r,xx,yy,5+r()*7,5+r()*8,false,season);
        if(r()<.52)reedBed(c,r,xx+3,yy,season);
        else if(r()<.55)tuft(c,r,xx+6,yy,6+r()*6,accents[season][2],season);
      }
    }
  }
  function scratch(stride) {
    if(cache.scratch[stride])return cache.scratch[stride];
    const scale=stride===1?2:stride*3;
    const side=SIDE*stride/scale;
    const img=canvas(side,side),g=img.getContext('2d');
    return cache.scratch[stride]={scale,img,g,id:g.createImageData(side,side)};
  }
  function bake(img,left,top,stride) {
    const c=img.getContext('2d',{alpha:false});
    const {map,w,h,theme,cells}=cache;
    const x0=left-BORDER*stride,y0=top-BORDER*stride;
    const x1=x0+SIDE*stride,y1=y0+SIDE*stride;
    c.save();
    c.fillStyle='#153031';c.fillRect(0,0,SIDE,SIDE);
    c.setTransform(1/stride,0,0,1/stride,-x0/stride,-y0/stride);
    c.lineCap=c.lineJoin='round';
    ground(c,map,-x0,-y0,theme,scratch(stride));
    const props=[],decks=[],lights=[];
    // Enumerate only the diagonals crossing this page, including trunks
    // outside it whose canopies can still extend into the page.
    const from=Math.max(0,Math.ceil((y0-54)/21));
    const to=Math.min(w+h-2,Math.floor((y1+182)/21));
    for(let sum=from;sum<=to;sum++){
      const first=Math.max(0,sum-h+1,Math.ceil(((x0-94)/40+sum)/2));
      const last=Math.min(w-1,sum,Math.floor(((x1+94)/40+sum)/2));
      for(let x=first;x<=last;x++){
        const cell=cells[(sum-x)*w+x];
        if(cell.kind===2||cell.kind===3)props.push(cell);
        if(cell.Y>y1+68)continue;
        stamp(c,cell,cache,stride);
        if(cell.kind===4&&!cell.ford)decks.push(cell);
      }
    }
    for(const {seed,x,y} of decks)bridge(c,map,random(seed),x,y,lights,cache.axes[y*w+x]>0);
    for(const [x,y] of lights)lantern(c,x,y);
    props.sort((a,b)=>a.Y-b.Y);
    for(const cell of props){
      const variant=cell.kind===2?(cell.pattern===22?12:cell.pattern&15):cell.pattern&7;
      const s=cell.scale,img=cache.objects(cell.variety,variant);
      c.drawImage(img,cell.X-64*s,cell.Y-144*s,128*s,160*s);
    }
    c.restore();
  }
  const pageKey=(x,y,stride)=>(stride*64+y+8)*64+x+20;
  function page(x,y,stride) {
    const {pages,spare}=cache,key=pageKey(x,y,stride);
    let img=pages.get(key);
    if(img)pages.delete(key);
    else {
      if(pages.size===LIMIT){
        const old=pages.keys().next().value;
        img=pages.get(old);pages.delete(old);
      }else img=spare.pop()||canvas(SIDE,SIDE);
      bake(img,x*PAGE*stride,y*PAGE*stride,stride);
    }
    pages.set(key,img);
    return img;
  }
  function outside(x,y,size) {
    return (y+size)/42+(x+size)/80< -5||(y+size)/42-x/80< -5||
      y/42+x/80>cache.w+4||y/42-(x+size)/80>cache.h+4;
  }
  // Paint the nearest neighbours in spare browser time, one page per idle
  // slice. An interrupted pan, map change or zoom cancels the old work list.
  function prefetch(left,top,right,bottom,stride) {
    if(typeof requestIdleCallback!=='function')return;
    const state=cache,prev=state.range;
    if(prev&&prev.left===left&&prev.top===top&&prev.right===right&&
       prev.bottom===bottom&&prev.stride===stride)return;
    const range=state.range={left,top,right,bottom,stride};
    const queue=[];
    let remaining=LIMIT-(right-left)*(bottom-top);
    function add(x,y,level) {
      const size=PAGE*level;
      if(remaining<=0||outside(x*size,y*size,size))return;
      remaining--;
      // Refresh already painted neighbours first. They should survive the
      // incoming pages on a long, continuous scroll across a large map.
      if(state.pages.has(pageKey(x,y,level)))page(x,y,level);
      else queue.push([x,y,level]);
    }
    for(let i=0;i<Math.max(right-left,bottom-top);i++){
      if(top+i<bottom){add(left-1,top+i,stride);add(right,top+i,stride)}
      if(left+i<right){add(left+i,top-1,stride);add(left+i,bottom,stride)}
    }
    if(stride===1){
      for(let y=Math.floor(top/2);y<Math.ceil(bottom/2);y++)
        for(let x=Math.floor(left/2);x<Math.ceil(right/2);x++)add(x,y,2);
    }
    function warm(deadline) {
      if(state!==cache||range!==state.range||deadline.timeRemaining()<5)return;
      const [x,y,level]=queue.shift();
      if(!state.pages.has(pageKey(x,y,level)))page(x,y,level);
      if(queue.length)requestIdleCallback(warm);
    }
    if(queue.length)requestIdleCallback(warm);
  }
  function draw(c,map,t=0,view) {
    if(!cache||cache.map!==map)prepare(map);
    const {w,h,ripples,leaves,season}=cache;
    const minX=-40*h-160,minY=-181,maxX=40*w+160,maxY=21*(w+h)+139;
    const {left,top,right,bottom}=view||{left:minX,top:minY,right:maxX,bottom:maxY};
    c.save();
    c.fillStyle='#153031';c.fillRect(left-1,top-1,right-left+2,bottom-top+2);
    // When zoomed far out, a lower level gathers more map into each page.
    // The visible set must always fit in the cache, even on a 4K display.
    let stride=1;
    const spanX=Math.min(right,maxX)-Math.max(left,minX);
    const spanY=Math.min(bottom,maxY)-Math.max(top,minY);
    while(stride<4&&(1+Math.ceil(spanX/(PAGE*stride)))*(1+Math.ceil(spanY/(PAGE*stride)))>LIMIT)
      stride*=2;
    const size=PAGE*stride;
    const col0=Math.floor(Math.max(left,minX)/size),col1=Math.ceil(Math.min(right,maxX)/size);
    const row0=Math.floor(Math.max(top,minY)/size),row1=Math.ceil(Math.min(bottom,maxY)/size);
    for(let row=row0;row<row1;row++)for(let col=col0;col<col1;col++){
      const x=col*size,y=row*size;
      // Skip pages completely outside the faded isometric diamond.
      if(outside(x,y,size))continue;
      c.drawImage(page(col,row,stride),4,4,PAGE+4,PAGE+4,x-2*stride,y-2*stride,size+4*stride,size+4*stride);
    }
    prefetch(col0,row0,col1,row1,stride);
    c.lineCap = 'round';
    if(stride===1)for(const [x,y,f] of cache.pools){
      if(x>=left-64&&x<=right+64&&y>=top-32&&y<=bottom+32)carp(c,x,y,t,f);
    }
    for (const [x,y,f] of ripples) {
      if (x < left-64 || x > right+64 || y < top-32 || y > bottom+32) continue;
      const s = t+f*3.62;
      const a = Math.sin(s*.89);
      if (a < .1) continue;
      c.globalAlpha = a*.8;
      const xx = x+Math.sin(s)*14, yy = y+Math.cos(s*.57)*6;
      stroke(c,'#bcebdd',1.4,xx-10*a,yy,xx,yy-.48,xx+10*a,yy);
      stroke(c,'#f0ffff',.92,xx+3,yy+3,xx+3+6*a,yy+3);
      if(f>9){
        const v=(s*.44)%1;
        c.globalAlpha=.65*Math.sin(v*PI)*a;
        c.beginPath();c.ellipse(x,y,3+v*17,1+v*6,0,.3,5.6);
        c.strokeStyle=accents[season][3];c.lineWidth=1.25;c.stroke();
      }
      if(season===5&&a>.72&&f<3){
        const k=(a-.72)*21;
        shape(c,'#ccefff',[xx-k,yy,xx-1,yy-1,xx,yy-k*1.6,xx+1,yy-1,xx+k,yy,
          xx+1,yy+1,xx,yy+k*1.6,xx-1,yy+1]);
      }
    }
    for (const [x,y,f] of leaves) {
      if (x < left-60 || x > right+20 || y < top-70 || y > bottom+36) continue;
      const count=season===3||season===5?3:2;
      for(let j=0;j<count;j++){
        const u=((t+f+1.74*j)%5)/5;
        c.globalAlpha=Math.sin(u*PI)*.9;
        const xx=x+u*42+Math.sin(t*3+f+j)*9-7*j;
        if(season===5){
          const yy=y+42-64*u;
          oval(c,'#ad9aff48',xx,yy,4.8,4.8);
          oval(c,'#fbecff',xx,yy,1.35,1.7);
        }else{
          const leaf=season===3?'#ffd8da':season===1?'#ff8143':'#ffbf5c';
          oval(c,leaf,xx,y+55*u-13,2.7,1.2,t*3.1+f+j);
        }
      }
    }
    c.restore();
  }
  globalThis.Terrain = {maps, scenarios, mini, prepare, refresh, draw, axes, marker, resourceColors, seasonOf};
})();
