// Онлайн для ігор служби: один канал на гру, всі бачать всіх.
// Хто перший зайшов (найменший id), той "хост" і керує ботами.
(function () {
  const SB_URL = 'https://jdtznuurfjgqhxcffpmn.supabase.co';
  const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpkdHpudXVyZmpncWh4Y2ZmcG1uIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0Mjg4NDMsImV4cCI6MjExMzAwNDg0M30.5L5nBrjLweVIDAD4uwfoVunDbUjR3SSYGPUmXVIfpRA';

  function who() {
    let u = null;
    try { u = window.parent.Telegram.WebApp.initDataUnsafe.user; } catch (e) {}
    if (!u) try { u = window.Telegram.WebApp.initDataUnsafe.user; } catch (e) {}
    const rnd = Math.random().toString(36).slice(2, 6);
    let name = u ? [u.first_name, u.last_name ? u.last_name[0] + '.' : ''].join(' ').trim() : '';
    if (!name) { try { name = localStorage.getItem('net_name') || ''; } catch (e) {} }
    if (!name) name = 'Слюсар ' + Math.floor(Math.random() * 90 + 10);
    return { id: (u ? 'u' + u.id : 'g') + '-' + rnd, name: name.slice(0, 16) };
  }

  function connect(room, onMsg) {
    const me = who();
    const peers = new Map();
    let send = () => {}, status = 'offline';
    const api = {
      me, peers,
      get status() { return status; },
      send: (t, d) => send({ t, f: me.id, d }),
      humans: () => peers.size + 1,
      isHost: () => { for (const id of peers.keys()) if (id < me.id) return false; return true; },
      names: () => [me.name, ...[...peers.values()].map((p) => p.name)],
    };
    function got(m) {
      if (!m || m.f === me.id) return;
      const p = peers.get(m.f);
      if (m.t === 'bye') { peers.delete(m.f); onMsg(m); return; }
      if (!p) peers.set(m.f, { name: (m.d && m.d.n) || '?', last: performance.now() });
      else { p.last = performance.now(); if (m.t === 'hb' && m.d && m.d.n) p.name = m.d.n; }
      if (m.t !== 'hb') onMsg(m);
    }
    setInterval(() => {
      api.send('hb', { n: me.name });
      const now = performance.now();
      for (const [id, p] of peers) if (now - p.last > 6000) { peers.delete(id); onMsg({ t: 'bye', f: id }); }
    }, 2000);
    window.addEventListener('pagehide', () => api.send('bye', {}));

    return new Promise((resolve) => {
      const local = /[?&]local/.test(location.search);
      if (local || !window.supabase) {
        if (local && window.BroadcastChannel) {
          const bc = new BroadcastChannel('net-' + room);
          bc.onmessage = (e) => got(e.data);
          send = (m) => bc.postMessage(m); status = 'online';
        }
        return resolve(api);
      }
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(api); } };
      try {
        const sb = window.supabase.createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 30 } } });
        const ch = sb.channel('vbgo-' + room, { config: { broadcast: { self: false, ack: false } } });
        ch.on('broadcast', { event: 'm' }, (e) => got(e.payload));
        ch.subscribe((st) => {
          if (st === 'SUBSCRIBED') {
            status = 'online';
            send = (m) => { ch.send({ type: 'broadcast', event: 'm', payload: m }); };
            api.send('hb', { n: me.name });
            finish();
          } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { status = 'offline'; finish(); }
        });
      } catch (e) { finish(); }
      setTimeout(finish, 6000);
    });
  }

  window.Net = { connect };
})();
