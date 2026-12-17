// Optional LAN relay. Both browsers apply the same command list at each 50 ms tick.
// Run with Node.js 18+ from any working directory. There are no npm dependencies.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomBytes, randomInt } = require('node:crypto');
require('./src/data.js');
require('./src/validate.js');

const TYPES = new Set(['base', 'house', 'barracks', 'temple', 'roost', 'tower',
  'worker', 'melee', 'ranged', 'heavy', 'mage', 'flyer', 'vanguard', 'sage', 'relic', 'forge', 'shrine', 'warden', 'seeker', 'titan', 'avatar', 'depot', 'station']);
const ORDERS = new Set(['move', 'attackMove', 'attack', 'gather', 'stop', 'hold',
  'build', 'train', 'research', 'upgrade', 'promote', 'rally', 'skill', 'advanced', 'autocast', 'cancel', 'surrender', 'talent', 'fortify', 'fallback', 'pack']);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.ico': 'image/x-icon' };
const localIP = ip => /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip);
function addresses() {
  return Object.values(os.networkInterfaces()).flat().filter(i =>
    !i.internal && i.family === 'IPv4' && localIP(i.address)).map(i => i.address);
}
const int = (x, lo, hi) => Number.isInteger(x) && lo <= x && x <= hi;
function gameOrder(c) {
  if (!ORDERS.has(c?.type)) return null;
  const {type,ids,x,y,target,what} = c;
  if (c.jobId !== undefined && (type !== 'cancel' || !int(c.jobId, 0, 1e8))) return null;
  if (ids !== undefined && (!Array.isArray(ids) || ids.length > 512 ||
      !ids.every(id => int(id, 1, 1e8)))) return null;
  if (target != null && !int(target, 0, 1e8)) return null;
  if (type==='autocast') {
    if (!['qOn','qOff','eOn','eOff','aidOn','aidOff'].includes(what)) return null;
  } else if (type==='talent' ? !['blade','ward','banner'].includes(what) : what != null && !TYPES.has(what)) return null;
  if ((x != null || y != null) && !(Number.isFinite(x) && Number.isFinite(y) &&
      Math.abs(x) < 256 && Math.abs(y) < 256)) return null;
  if (c.append!==undefined && typeof c.append!=='boolean')return null;
  return {type,ids,x,y,target,what,...(c.append===true?{append:true}:{}),
    ...(c.jobId!==undefined?{jobId:c.jobId}:{})};
}
function json(res, status, data) {
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}
function staticFile(req, res, url) {
  const file = url === '/' ? 'index.html' : url.slice(1);
  const mime = MIME[path.extname(file)];
  // Deliberately exclude the relay, tests, scripts, backups and unrelated project files.
  if (!mime || !/^(index\.html|[\w-]+\.css|src\/[\w-]+\.(js|css)|assets\/(?:[\w-]+\/)*[\w.-]+)$/.test(file)) {
    return json(res, 404, {});
  }
  fs.readFile(path.join(__dirname, file), (err, buf) => {
    if (err) return json(res, 404, {});
    res.writeHead(200, {'Content-Type':mime, 'Content-Length':buf.length});
    res.end(req.method === 'HEAD' ? undefined : buf);
  });
}

function createServer() {
  const rooms = new Map();
  const ips = addresses();
  function finish(room, message) {
    if (!room || room.closed) return;
    room.closed = true;
    rooms.delete(room.code);
    clearInterval(room.clock);
    for (const {res} of room.players) {
      if (!res.destroyed) res.end(JSON.stringify({error:message}) + '\n');
    }
  }
  function broadcast(room, data) {
    const packet = JSON.stringify(data) + '\n';
    for (const {res} of room.players) {
      if (res.destroyed || res.writableLength > 1024 * 1024) {
        finish(room, '连接中断，比赛已结束。');
        return;
      }
      res.write(packet);
    }
  }
  function attach(room, res) {
    const key = randomBytes(20).toString('hex');
    const team = room.players.length;
    room.players.push({ key, team, res });
    res.on('close', () => finish(room, '对手已离开房间。'));
    res.on('error', () => finish(room, '对手连接中断。'));
    res.socket.setKeepAlive(true, 5000);
    res.writeHead(200, { 'Content-Type':'application/x-ndjson', 'X-Room':room.code,
      'X-Session':key, 'X-Accel-Buffering':'no' });
    res.write('{}\n');
    if (team === 0) {
      const expiry = Date.now() + 15 * 60 * 1000;
      room.clock = setInterval(() => {
        if (Date.now() >= expiry) finish(room, '等待超过 15 分钟，请重新创建房间。');
        else broadcast(room, {});
      }, 5000);
    } else {
      clearInterval(room.clock);
      broadcast(room, { start:room.config });
      room.clock = setInterval(() => {
        broadcast(room, {step:++room.tick, commands:room.pending});
        room.pending = [];
      }, 50);
    }
  }
  function action(url, data, res) {
    const fail = (status, error) => json(res, status, {error});
    if (url === '/api/host') {
      if (!Array.isArray(data?.races) || data.races.length !== 2 || !data.races.every(r => int(r,0,3)))
        return fail(400, '种族设置无效。');
      if (data.popLimit !== undefined && !DATA.population.valid(data.popLimit))
        return fail(400, '人口上限应为 '+DATA.population.min+' 至 '+DATA.population.max+' 的整数。');
      const {map,error} = validateMap(data.map);
      if (error) return fail(400,error);
      const config = {map,races:data.races,fog:data.fog !== false,...(data.conquest===true?{conquest:true}:{})};
      if (data.popLimit !== undefined) config.popLimit = data.popLimit;
      if (rooms.size >= 24) return fail(503, '房间已满，请稍后再试。');
      let code;
      do { code = String(randomInt(100000, 1000000)); } while (rooms.has(code));
      const room = {code, config, players:[], tick:0, pending:[]};
      rooms.set(code, room);
      return attach(room, res);
    }
    const room = rooms.get(data?.code);
    if (!room) return fail(404, '房间不存在或已关闭，请检查房间号和服务器地址。');
    if (url === '/api/join') {
      if (room.players.length >= 2) return fail(409, '房间已满。');
      return attach(room, res);
    }
    const player = room.players.find(p => p.key === data.key);
    if (!player) return fail(403, '房间凭证无效。');
    if (url === '/api/leave') finish(room, '对手已离开房间。');
    else {
      if (room.players.length !== 2) return fail(409, '对手尚未加入。');
      const cmd = gameOrder(data.cmd);
      if (!cmd) return fail(400, '无效的游戏指令。');
      if (room.pending.length >= 128) return fail(429, '指令过多。');
      room.pending.push({ team:player.team, cmd });
    }
    return json(res, 200, {ok:true});
  }
  const server = http.createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store, no-transform');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    const host = req.headers.host || '';
    const peer = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
    if (!localIP(peer) || !['localhost','127.0.0.1',...ips].includes(host.split(':')[0]) ||
        (req.headers.origin && req.headers.origin !== 'http://' + host)) {
      return json(res, 403, {error:'仅支持从本机或局域网访问。'});
    }
    const url = req.url.split('?')[0];
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (url === '/api/info') return json(res, 200, {
        urls:ips.map(ip => 'http://' + ip + ':' + server.address().port)
      });
      return staticFile(req, res, url);
    }
    if (req.method !== 'POST' || !/^\/api\/(host|join|cmd|leave)$/.test(url) ||
        !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return json(res, 400, {});
    const limit = url === '/api/host' ? 256 * 1024 : 16 * 1024;
    let body = '';
    req.setEncoding('utf8');
    req.on('data', part => { if (body.length <= limit) body += part; });
    req.on('end', () => {
      if (res.destroyed) return;
      if (body.length > limit) return json(res, 413, {error:'数据过大。'});
      let data;
      try { data = JSON.parse(body); } catch { return json(res, 400, {}); }
      action(url, data, res);
    });
  });
  server.endGames = () => { for (const room of rooms.values()) finish(room, '房主已关闭服务器。'); };
  return server;
}

module.exports = {createServer};
if (require.main === module) {
  const server = createServer();
  const port = Number(process.argv.slice(2).find(arg => !arg.startsWith('--')) || 8787);
  if (!int(port, 1, 65535)) { console.error('端口应为 1 至 65535。'); process.exit(1); }
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? '端口已占用。可运行 node server.js 8788 切换端口。' : error.message);
    process.exitCode = 1;
  });
  server.listen(port, '0.0.0.0', () => {
    const home = 'http://127.0.0.1:' + port + '/';
    console.log('\n本机地址  ' + home);
    for (const ip of addresses()) console.log('局域网    http://' + ip + ':' + port + '/');
    console.log('\n双方打开同一台服务器的游戏页面。房主创建房间，另一位玩家输入六位房间号。');
    console.log('请仅在可信局域网使用。保持本窗口开启，按 Ctrl+C 结束服务。\n');
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      require('node:child_process').spawn('explorer.exe', [home], {windowsHide:true, stdio:'ignore'})
        .on('error', () => console.log('请手动打开 ' + home)).unref();
    }
  });
  process.on('SIGINT', () => {server.endGames(); server.close(); server.closeIdleConnections?.();});
}
