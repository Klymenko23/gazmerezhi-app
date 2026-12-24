// Рейтинг ігор: гра питає головну сторінку, та ходить на сервер від імені гравця
(function () {
  const css = `.top{width:100%;max-width:420px;background:#1b2129;border:1px solid #2a323d;border-radius:14px;padding:10px 14px;margin:10px 0;text-align:left;font:12.5px/1.9 'JetBrains Mono',monospace}
.top h3{margin:0 0 4px;font:700 12px Unbounded,sans-serif;color:#f2c230;letter-spacing:.04em}
.top .r{display:flex;gap:8px;align-items:center;border-bottom:1px dashed #2a323d}
.top .r:last-child{border:0}
.top .r span:first-child{width:22px;text-align:center}
.top .r span:nth-child(2){flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#e9edf2}
.top .r b{color:#f2c230}
.top .r.me span:nth-child(2){color:#5fd38d;font-weight:700}
.top .empty{color:#8b96a5}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  let seq = 0; const waiting = {};
  window.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type === 'rating' && waiting[d.id]) { waiting[d.id](d); delete waiting[d.id]; }
  });
  function ask(kind, game, score) {
    return new Promise((resolve) => {
      if (window.parent === window) return resolve({ top: [] });
      const id = ++seq; waiting[id] = resolve;
      window.parent.postMessage({ type: 'rating', kind, game, score, id }, '*');
      setTimeout(() => { if (waiting[id]) { delete waiting[id]; resolve({ top: [], error: 'сервер не відповів' }); } }, 25000);
    });
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function render(el, res, title, limit) {
    if (!el) return;
    const top = ((res && res.top) || []).slice(0, limit || 10);
    const medals = ['🥇', '🥈', '🥉'];
    el.className = 'top';
    el.innerHTML = `<h3>${title || '🏆 Рейтинг служби'}</h3>` + (top.length
      ? top.map((r, i) => `<div class="r ${r.me ? 'me' : ''}"><span>${medals[i] || i + 1}</span><span>${esc(r.name)}</span><b>${r.best}</b></div>`).join('')
      : `<div class="empty">${res && res.error ? 'Рейтинг видно, коли граєш через Петровича' : 'Ще ніхто не грав. Будь першим!'}</div>`);
  }
  window.Rating = {
    submit: (game, score) => ask('score', game, score),
    load: (game) => ask('top', game),
    invite: (game) => ask('invite', game),
    render,
  };
})();
