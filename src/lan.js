(() => {
  'use strict';
  // One ordered stream per player carries the initial battlefield and every game tick.
  // Player commands travel separately and are never applied optimistically.
  class Lan {
    constructor(hooks = {}, origin = '') {
      this.hooks = hooks;
      this.origin = origin;
      this.session = null;
    }
    host(config) { return this.open('host', config, 0); }
    join(code) { return this.open('join', {code: String(code).trim()}, 1); }

    async open(endpoint, data, team) {
      this.close();
      const s = this.session = { team, controller:new AbortController(), step:0,
        chain:Promise.resolve(), started:false };
      this.hooks.onStatus?.(team ? '正在加入房间…' : '正在创建房间…');
      try {
        const response = await this.post(s, endpoint, data);
        if (this.session !== s) throw new Error('已取消连接。');
        s.code = response.headers.get('X-Room');
        s.key = response.headers.get('X-Session');
        if (!s.code || !s.key || !response.body) throw new Error('请从联机服务提供的地址打开游戏。');
        s.leave = event => event?.persisted
          ? this.fail(s, new Error('离开页面后联机已断开，请重新创建或加入房间。'))
          : this.close();
        globalThis.addEventListener?.('pagehide', s.leave);
        this.hooks.onStatus?.(team ? '已加入房间' : '等待对手加入…');
        this.receive(s, response.body.getReader()).catch(err => this.fail(s, err));
        return s.code;
      } catch (err) {
        if (this.session === s) this.close();
        throw err;
      }
    }
    async post(s, endpoint, data) {
      const timer = setTimeout(() => this.fail(s, new Error('连接超时，请确认双方使用同一台服务器。')), 15000);
      let res;
      try {
        res = await fetch(this.origin + '/api/' + endpoint, {
          method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify(data), signal:s.controller.signal
        });
      } catch {
        throw new Error('无法连接房主。请通过 start-lan.cmd 启动服务并打开联机地址。');
      } finally { clearTimeout(timer); }
      if (!res.ok) {
        const {error} = await res.json().catch(() => ({}));
        throw new Error(error || '联机服务不可用，请检查服务器地址。');
      }
      return res;
    }
    async receive(s, reader) {
      const decoder = new TextDecoder();
      let text = '';
      while (this.session === s) {
        s.timeout = setTimeout(() => this.fail(s, new Error('房主连接超时。')), 30000);
        const {done,value} = await reader.read();
        clearTimeout(s.timeout);
        if (done) throw new Error('联机连接已断开。');
        text += decoder.decode(value, {stream:true});
        let end;
        while (this.session === s && (end = text.indexOf('\n')) >= 0) {
          const packet = JSON.parse(text.slice(0, end));
          text = text.slice(end+1);
          if (packet.error) throw new Error(packet.error);
          if (packet.start) {
            s.started = true;
            this.hooks.onStart?.(packet.start, s.team);
          } else if (packet.step) {
            if (!s.started || packet.step !== ++s.step) throw new Error('战局同步中断。');
            this.hooks.onStep?.(packet.commands);
          }
        }
      }
    }
    send(cmd) {
      const s = this.session;
      if (!s?.started) return;
      // Serialize command POSTs even on high-latency Wi-Fi.
      s.chain = s.chain.then(async () => {
        if (this.session !== s) return;
        const response = await this.post(s, 'cmd', {code:s.code,key:s.key,cmd});
        await response.text();
      }).catch(err => this.fail(s, err));
      return s.chain;
    }
    fail(s, err) {
      if (s !== this.session) return;
      this.close();
      this.hooks.onError?.(err instanceof TypeError ? '联机连接已断开。' : err.message);
    }
    close() {
      const s = this.session;
      if (!s) return;
      this.session = null;
      clearTimeout(s.timeout);
      if (s.leave) globalThis.removeEventListener?.('pagehide', s.leave);
      s.controller.abort();
      // A keepalive notification shortens disconnect detection on page navigation.
      if (s.key) fetch(this.origin + '/api/leave', {
        method:'POST', headers:{'Content-Type':'application/json'}, keepalive:true,
        body:JSON.stringify({code:s.code,key:s.key})
      }).then(res => res.text()).catch(() => {});
    }
  }
  globalThis.Lan = Lan;
})();
