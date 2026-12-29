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
    let send = () => {}, status = 'offline', live = () => status === 'online', reopen = () => {};
    const api = {
      me, peers,
      get status() { return status; },
      send: (t, d) => send({ t, f: me.id, d }),
      humans: () => peers.size + 1,
      live: () => !api.cut && live(),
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
    let beatAt = Date.now(), badAt = 0;
    setInterval(() => {
      // гру згортали: за цей час ніхто не "зник", просто ми не слухали
      const t = Date.now(), slept = t - beatAt > 5000; beatAt = t;
      if (slept) for (const p of peers.values()) p.last = performance.now();
      if (live()) badAt = 0; else if (!badAt) badAt = t; else if (t - badAt > 8000) { badAt = t; reopen(); }
      api.send('hb', { n: me.name });
      const now = performance.now();
      for (const [id, p] of peers) if (now - p.last > 6000) { peers.delete(id); onMsg({ t: 'bye', f: id, d: { x: 1 } }); }
    }, 2000);
    window.addEventListener('pagehide', () => api.send('bye', {}));

    return new Promise((resolve) => {
      const local = /[?&]local/.test(location.search);
      if (local || !window.supabase) {
        if (local && window.BroadcastChannel) {
          const bc = new BroadcastChannel('net-' + room);
          bc.onmessage = (e) => { if (!api.cut) got(e.data); };
          send = (m) => { if (!api.cut) bc.postMessage(m); }; status = 'online';
        }
        return resolve(api);
      }
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(api); } };
      let sb = null, gen = 0, openAt = 0;
      const open = () => {
        const g = ++gen; openAt = Date.now();
        if (sb) try { sb.realtime.disconnect(); } catch (e) {}
        try {
          const c = sb = window.supabase.createClient(SB_URL, SB_KEY, {
            auth: { persistSession: false, autoRefreshToken: false },
            realtime: { params: { eventsPerSecond: 30 }, heartbeatIntervalMs: 5000 },
          });
          const ch = c.channel('vbgo-' + room, { config: { broadcast: { self: false, ack: false } } });
          ch.on('broadcast', { event: 'm' }, (e) => { if (g === gen) got(e.payload); });
          live = () => ch.state === 'joined' && c.realtime.isConnected();
          send = (m) => { if (live()) ch.send({ type: 'broadcast', event: 'm', payload: m }); };
          ch.subscribe((st) => {
            if (g !== gen) return;
            if (st === 'SUBSCRIBED') { status = 'online'; api.send('hb', { n: me.name }); finish(); }
            else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { status = 'offline'; finish(); }
          });
        } catch (e) { finish(); }
      };
      reopen = () => { if (!document.hidden && Date.now() - openAt > 4000) open(); };
      open();
      // після згортання чи зміни Wi-Fi на мобільний старе з'єднання часто мертве, відкриваємо нове
      let hidAt = 0;
      document.addEventListener('visibilitychange', () => { if (document.hidden) hidAt = Date.now(); else if (hidAt && Date.now() - hidAt > 5000) reopen(); });
      window.addEventListener('online', reopen);
      setTimeout(finish, 6000);
    });
  }

  // захист від випадкового виходу: кнопка «назад» і змахування застосунку під час бою
  function guard(busy, back) {
    window.onBack = back; let on = false;
    setInterval(() => { const b = !!busy(); if (b === on) return; on = b; try { const w = window.parent.Telegram.WebApp; b ? w.enableClosingConfirmation() : w.disableClosingConfirmation(); } catch (e) {} }, 700);
  }
  window.Net = { connect, guard };
})();
