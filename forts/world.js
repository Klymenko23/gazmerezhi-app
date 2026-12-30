// Світ «Штурму ГРП»: море, острови, фортеці, вибухи. Правил тут немає, тільки картинка.
(function () {
  const T = window.THREE;
  const COLS = 8, UG = 2, ROWS = 9, FRONT = 4.3, CX = FRONT + (COLS - 1) / 2, RX = COLS / 2 + 1.25, cy = (r) => r - UG + .5; // UG рядів під землею; // найближча до центру колонка
  const DEPTH = 2.3, SEA = -1.35;
  const BACK = -30, BACKX = 3.4; // третя фортеця стоїть на задньому плані
  const cellX = (side, c) => side === 2 ? BACKX + c - (COLS - 1) / 2 : (side ? 1 : -1) * (FRONT + (COLS - 1 - c));
  let R, scene, cam, sun, sea, clouds = [], gulls = [], hillMesh = null, grid, ghost, aimDots = [], trailLine, camLight;
  let frameN = 0, slow = .016, quality = 2, W = 1, H = 1, time = 0, shake = 0;
  const view = { x: 0, y: 6, w: 27, tilt: .2, yaw: 0 }, goal = { ...view };
  const mats = {}, geos = {};

  // ---------- текстури ----------
  function tex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function seeded(n) { return () => ((n = (n * 16807) % 2147483647) / 2147483647); }
  function cracks(g, w, h, lvl) {
    if (!lvl) return;
    const r = seeded(lvl * 77 + 5);
    g.strokeStyle = 'rgba(20,12,8,.85)'; g.lineCap = 'round';
    for (let i = 0; i < lvl * 3; i++) {
      let x = r() * w, y = r() * h, a = r() * 7; g.lineWidth = 3 + lvl; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { a += (r() - .5) * 1.6; x += Math.cos(a) * w * .15; y += Math.sin(a) * h * .15; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = `rgba(20,10,5,${lvl * .14})`; g.fillRect(0, 0, w, h);
  }
  const PAINT = {
    conc(g, w, h) {
      const r = seeded(41); g.fillStyle = '#b4b2ab'; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 420; k++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.14)' : 'rgba(40,40,45,.16)'; g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3); }
      g.strokeStyle = 'rgba(60,60,66,.55)'; g.lineWidth = 3; for (const y of [h / 3, h * 2 / 3]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      for (const [x, y] of [[44, 42], [w - 44, 42], [44, h - 42], [w - 44, h - 42]]) { g.fillStyle = '#5c5c62'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillStyle = '#8f8f95'; g.beginPath(); g.arc(x - 2, y - 2, 4, 0, 7); g.fill(); }
    },
    sand(g, w, h) {
      const r = seeded(57); g.fillStyle = '#6f5c3c'; g.fillRect(0, 0, w, h);
      for (let j = 0; j < 3; j++) for (let i = -1; i < 2; i++) { const bw = w / 1.6, bh = h / 3, x = i * bw + (j % 2 ? bw / 2 : 4), y = j * bh + 3, q = g.createLinearGradient(0, y, 0, y + bh); q.addColorStop(0, '#e2cc98'); q.addColorStop(.6, '#c6aa72'); q.addColorStop(1, '#94794a'); g.fillStyle = q; g.beginPath(); g.roundRect(x, y, bw - 8, bh - 6, 30); g.fill();
        g.strokeStyle = 'rgba(90,66,30,.5)'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(x + 18, y + bh / 2 - 3); g.lineTo(x + bw - 26, y + bh / 2 - 3); g.stroke(); g.setLineDash([]); for (let k = 0; k < 30; k++) { g.fillStyle = 'rgba(80,60,30,.13)'; g.fillRect(x + r() * bw, y + r() * bh, 2, 6); } }
    },
    rubber(g, w, h) {
      g.fillStyle = '#141518'; g.fillRect(0, 0, w, h);
      for (let j = 0; j < 3; j++) { const y = j * h / 3 + 5, bh = h / 3 - 10, q = g.createLinearGradient(0, y, 0, y + bh); q.addColorStop(0, '#4a4e55'); q.addColorStop(.35, '#2a2d32'); q.addColorStop(1, '#0d0e10'); g.fillStyle = q; g.beginPath(); g.roundRect(6, y, w - 12, bh, 34); g.fill(); g.strokeStyle = '#5c616a'; g.lineWidth = 4; for (let x = 26; x < w - 20; x += 22) { g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x + 9, y + bh - 12); g.stroke(); } }
    },
    earth(g, w, h) {
      const r = seeded(73), q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#8a6240'); q.addColorStop(1, '#63452b'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(50,30,14,${.12 + r() * .2})`; g.lineWidth = 3 + r() * 5; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + r() * 26 - 13, w * .7, y + r() * 26 - 13, w, y + r() * 16 - 8); g.stroke(); }
      for (let k = 0; k < 11; k++) { const x = r() * w, y = r() * h, a = 5 + r() * 13; g.fillStyle = `hsl(${28 + r() * 14},${10 + r() * 12}%,${46 + r() * 22}%)`; g.beginPath(); g.ellipse(x, y, a, a * .7, r() * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(x - a * .25, y - a * .25, a * .35, a * .2, 0, 0, 7); g.fill(); }
      for (let k = 0; k < 160; k++) { g.fillStyle = r() < .5 ? 'rgba(255,225,180,.1)' : 'rgba(30,16,6,.18)'; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2); }
    },
    gift(g, w, h) {
      g.fillStyle = '#d8323a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.22)'; for (let y = 16; y < h; y += 40) for (let x = 16 + (y % 80 ? 20 : 0); x < w; x += 40) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
      g.fillStyle = '#ffd34d'; g.fillRect(w / 2 - 22, 0, 44, h); g.fillRect(0, h / 2 - 22, w, 44); g.fillStyle = '#e0a800'; g.fillRect(w / 2 - 22, 0, 6, h); g.fillRect(0, h / 2 + 16, w, 6);
    },
    wood(g, w, h) {
      const r = seeded(11), n = 4;
      for (let i = 0; i < n; i++) {
        const y = i * h / n, q = g.createLinearGradient(0, y, 0, y + h / n), L = 44 + r() * 9; q.addColorStop(0, `hsl(29,52%,${L + 12}%)`); q.addColorStop(.25, `hsl(27,50%,${L}%)`); q.addColorStop(1, `hsl(24,52%,${L - 15}%)`); g.fillStyle = q; g.fillRect(0, y, w, h / n);
        g.lineWidth = 1.6; for (let k = 0; k < 6; k++) { const yy = y + 6 + r() * (h / n - 14); g.strokeStyle = `rgba(60,28,8,${.16 + r() * .22})`; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(w * .3, yy + r() * 9 - 4, w * .6, yy - r() * 9 + 4, w, yy); g.stroke(); }
        if (r() < .7) { const x = w * (.2 + r() * .6), yy = y + h / n / 2; for (let k = 4; k > 0; k--) { g.strokeStyle = `rgba(70,32,10,${.6 - k * .1})`; g.beginPath(); g.ellipse(x, yy, k * 4, k * 2.3, 0, 0, 7); g.stroke(); } }
        g.fillStyle = 'rgba(38,16,4,.85)'; g.fillRect(0, y + h / n - 5, w, 5); g.fillStyle = 'rgba(255,225,170,.28)'; g.fillRect(0, y, w, 3);
        for (const x of [20, w - 20]) { g.fillStyle = '#2f2a28'; g.beginPath(); g.arc(x, y + h / n / 2, 6, 0, 7); g.fill(); g.fillStyle = '#a59a90'; g.beginPath(); g.arc(x - 1.5, y + h / n / 2 - 1.5, 2.6, 0, 7); g.fill(); }
      }
    },
    brick(g, w, h) {
      const r = seeded(23), n = 3, bh = h / n; g.fillStyle = '#857767'; g.fillRect(0, 0, w, h);
      for (let j = 0; j < n; j++) for (let i = -1; i < 3; i++) {
        const bw = w / 2, x = i * bw + (j % 2 ? bw / 2 : 0) + 4, y = j * bh + 4, ww = bw - 8, hh = bh - 8, L = 67 + r() * 15, H = 30 + r() * 16, q = g.createLinearGradient(x, y, x + ww * .3, y + hh);
        q.addColorStop(0, `hsl(${H},${24 + r() * 12}%,${L + 11}%)`); q.addColorStop(.5, `hsl(${H},24%,${L}%)`); q.addColorStop(1, `hsl(${H - 6},22%,${L - 17}%)`); g.fillStyle = q; g.beginPath(); g.roundRect(x, y, ww, hh, 13); g.fill();
        g.save(); g.clip(); for (let k = 0; k < 26; k++) { g.fillStyle = r() < .5 ? 'rgba(255,250,235,.16)' : 'rgba(50,32,16,.16)'; g.beginPath(); g.ellipse(x + r() * ww, y + r() * hh, 2 + r() * 8, 1.5 + r() * 4, r() * 3, 0, 7); g.fill(); }
        g.strokeStyle = 'rgba(255,252,240,.5)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 10, y + 3); g.lineTo(x + ww - 12, y + 3); g.stroke(); g.restore();
      }
      for (let k = 0; k < 10; k++) { g.fillStyle = `rgba(86,122,52,${.25 + r() * .3})`; g.beginPath(); g.ellipse(r() * w, (1 + Math.floor(r() * 3)) * bh, 7 + r() * 16, 4 + r() * 4, 0, 0, 7); g.fill(); } // мох у швах
    },
    steel(g, w, h) {
      const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#b7c9d8'); q.addColorStop(.45, '#75899c'); q.addColorStop(.55, '#90a5b7'); q.addColorStop(1, '#5f7284'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      const r = seeded(5); for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(255,255,255,${r() * .16})`; g.lineWidth = 1; const y = r() * h; g.beginPath(); g.moveTo(r() * w, y); g.lineTo(r() * w, y + 4); g.stroke(); }
      g.lineWidth = 22; g.strokeStyle = '#4a5c6d'; g.beginPath(); g.moveTo(24, 24); g.lineTo(w - 24, h - 24); g.moveTo(w - 24, 24); g.lineTo(24, h - 24); g.stroke(); g.lineWidth = 14; g.strokeStyle = '#7f95a8'; g.beginPath(); g.moveTo(24, 22); g.lineTo(w - 24, h - 26); g.moveTo(w - 24, 22); g.lineTo(24, h - 26); g.stroke();
      g.lineWidth = 20; g.strokeStyle = '#40515f'; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 5; g.strokeStyle = '#a9bccb'; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#ffc61a'; g.save(); g.beginPath(); g.rect(20, h - 44, w - 40, 14); g.clip(); g.fillRect(20, h - 44, w - 40, 14); g.fillStyle = '#23282d'; for (let x = 0; x < w; x += 28) { g.beginPath(); g.moveTo(x, h - 30); g.lineTo(x + 14, h - 44); g.lineTo(x + 28, h - 44); g.lineTo(x + 14, h - 30); g.fill(); } g.restore();
      for (const [x, y] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22], [w / 2, h / 2]]) { g.fillStyle = '#27323b'; g.beginPath(); g.arc(x + 1, y + 2, 12, 0, 7); g.fill(); g.fillStyle = '#c6d4df'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 3, y - 3, 3, 0, 7); g.fill(); }
    },
  };
  function edgeShade(g, w, h) { // затінені краї: блоки не зливаються в одну пляму
    for (const [x0, y0, x1, y1, a] of [[0, 0, 26, 0, .3], [w, 0, w - 26, 0, .34], [0, h, 0, h - 34, .42]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, `rgba(30,16,8,${a})`); q.addColorStop(1, 'rgba(30,16,8,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  }
  function matFor(t, lvl) {
    const v = matFor.v || 0, k = t + lvl + v; if (mats[k]) return mats[k];
    const base = mats['t' + t + lvl] || (mats['t' + t + lvl] = { map0: tex(256, 256, (g, w, h) => { PAINT[t](g, w, h); cracks(g, w, h, lvl); edgeShade(g, w, h); }) });
    base.map0.wrapS = base.map0.wrapT = T.RepeatWrapping;
    return mats[k] = new T.MeshStandardMaterial({ map: base.map0, color: ['#ffffff', '#e9e2d8', '#fff3df'][v], roughness: t === 'steel' ? .38 : .88, metalness: t === 'steel' ? .45 : 0, envMapIntensity: t === 'steel' ? .9 : .22 });
  }
  const M = (color, o = {}) => { const k = 'c' + color + JSON.stringify(o); return mats[k] || (mats[k] = new T.MeshStandardMaterial({ color, roughness: .75, envMapIntensity: .28, ...o })); };

  const M0 = M;
  // куб зі скошеними краями: через них блоки виглядають «пухкими»
  function chunky(w, h, d, b) {
    const s = new T.Shape(), x = w / 2 - b, y = h / 2 - b;
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 2, steps: 1 });
    g.translate(0, 0, -(d - 2 * b) / 2);
    // розкладка текстури за проєкцією
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (az >= ax && az >= ay) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
      else if (ax > ay) uv.setXY(i, p.getZ(i) / w + .5, p.getY(i) / h + .5);
      else uv.setXY(i, p.getX(i) / w + .5, p.getZ(i) / w + .5);
    }
    for (const m of Object.values(mats)) if (m.map) m.map.wrapS = m.map.wrapT = T.RepeatWrapping;
    return g;
  }
  const mesh = (g, m, x = 0, y = 0, z = 0, sh = true) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = sh; q.receiveShadow = true; return q; };
  const box = (w, h, d) => geos[`b${w},${h},${d}`] || (geos[`b${w},${h},${d}`] = new T.BoxGeometry(w, h, d));
  const cyl = (a, b, h, n = 14) => geos[`c${a},${b},${h},${n}`] || (geos[`c${a},${b},${h},${n}`] = new T.CylinderGeometry(a, b, h, n));
  const sph = (r, n = 14) => geos[`s${r},${n}`] || (geos[`s${r},${n}`] = new T.SphereGeometry(r, n, Math.max(6, n - 4)));

  // ---------- люди ----------
  function person(kind) { // 'me' начальник у касці, 'foe' Дуденко з вусами
    const g = new T.Group(), foe = kind === 'foe', M = (c, o = {}) => M0(c, { emissive: c, emissiveIntensity: .38, ...o });
    g.add(mesh(cyl(.2, .27, .42), M(foe ? '#39415c' : '#ff8a2a'), 0, .3));
    if (!foe) { g.add(mesh(cyl(.236, .25, .07), M('#fff27a', { emissive: '#998800' }), 0, .32)); }
    else { const tie = mesh(box(.07, .26, .04), M('#d8362f'), 0, .33, .245); g.add(tie); }
    const head = new T.Group(); head.position.y = .72; g.add(head); g.head = head;
    head.add(mesh(sph(.27), M('#f6c39a')));
    head.add(mesh(sph(.075, 8), M('#f0a77c'), 0, -.02, .27));
    for (const s of [-1, 1]) {
      head.add(mesh(sph(.085, 10), M('#ffffff'), s * .1, .07, .215)); head.add(mesh(sph(.04, 8), M('#1b1b22'), s * .1, .07, .288));
      head.add(mesh(sph(.06, 8), M('#f0a77c'), s * .27, 0, 0));
      const arm = mesh(cyl(.06, .07, .34, 8), M(foe ? '#39415c' : '#ff8a2a'), s * .29, .34, .05); arm.rotation.z = s * .5; g.add(arm);
      g.add(mesh(box(.15, .1, .22), M('#2b2b33'), s * .11, .05, .05));
    }
    if (foe) {
      for (const s of [-1, 1]) { const m = mesh(box(.16, .06, .06), M('#4a2f1d'), s * .08, -.1, .26); m.rotation.z = s * -.25; head.add(m); const b = mesh(box(.12, .035, .05), M('#4a2f1d'), s * .1, .18, .24); b.rotation.z = s * .35; head.add(b); }
      const hair = mesh(sph(.28), M('#4a2f1d'), 0, .05, -.05); hair.scale.set(1.02, .95, .95); head.add(hair);
    } else {
      const hm = new T.Mesh(geos.helm || (geos.helm = new T.SphereGeometry(.31, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), M('#ffd21f', { roughness: .35 })); hm.position.y = .08; hm.castShadow = true; head.add(hm);
      head.add(mesh(cyl(.37, .37, .035, 18), M('#ffd21f', { roughness: .35 }), 0, .09, .04)); head.add(mesh(box(.07, .06, .5), M('#e0a800'), 0, .36, 0));
    }
    return g;
  }

  // ---------- блоки ----------
  const TEAM = ['#ffd21f', '#ff6a2a', '#5fd35a'], FLAG = [['#1f6fe0', '#ffd21f'], ['#ff6a2a', '#7a2408'], ['#2f9a4a', '#fff3b0']];
  function buildCell(cell, team) {
    const g = new T.Group(), t = cell.t;
    if (PAINT[t]) {
      geos.block = geos.block || chunky(1, 1, DEPTH, .07);
      g.v = Math.floor(Math.random() * 3); matFor.v = g.v; const m = mesh(geos.block, matFor(t, 0)); g.add(m); g.body = m;
      if (t === 'brick' && Math.random() < .3) { // віконце зі світлом
        g.add(mesh(box(.36, .46, .1), M('#5b4a3c'), 0, .02, 1.13)); g.add(mesh(box(.24, .34, .12), new T.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb03a', emissiveIntensity: .9 }), 0, .02, 1.14)); g.add(mesh(box(.03, .34, .14), M('#5b4a3c'), 0, .02, 1.14)); g.add(mesh(box(.44, .07, .2), M('#8a7a68'), 0, -.24, 1.16));
      }
      g.lod = -1;
    } else if (t === 'pipe') {
      const y = M('#ffc61a', { roughness: .3, metalness: .15 }), d = M('#c98f00', { roughness: .4 });
      for (const z of [-.72, 0, .72]) { g.add(mesh(cyl(.27, .27, 1, 16), y, 0, 0, z)); for (const h of [-.42, .42]) g.add(mesh(cyl(.36, .36, .13, 16), d, 0, h, z)); }
      const wh = new T.Mesh(geos.tor || (geos.tor = new T.TorusGeometry(.2, .05, 8, 18)), M('#e2352b')); wh.position.set(0, 0, 1.08); wh.castShadow = true; g.add(wh); g.wheel = wh;
      g.add(mesh(cyl(.05, .05, .2, 8), M('#777'), 0, 0, 1)); g.body = null;
    } else if (t === 'gun') {
      g.add(mesh(box(.9, .3, 1.5), M('#7a5433'), 0, -.33, 0));
      for (const z of [-.72, .72]) for (const x of [-.28, .28]) { const w = mesh(cyl(.24, .24, .16, 14), M('#4a321e'), x, -.3, z); w.rotation.x = Math.PI / 2; g.add(w); const c = mesh(cyl(.09, .09, .2, 10), M('#d9b44a'), x, -.3, z); c.rotation.x = Math.PI / 2; g.add(c); }
      const b = new T.Group(); b.position.y = .08; g.add(b); g.barrel = b;
      const iron = M('#3d4a58', { roughness: .35, metalness: .5 });
      const q = mesh(cyl(.26, .36, 1.35, 18), iron, .36, 0, 0); q.rotation.z = -Math.PI / 2; b.add(q);
      b.add(mesh(sph(.36, 16), iron, -.3, 0, 0)); const r1 = mesh(cyl(.33, .33, .14, 18), M(TEAM[team]), .98, 0, 0); r1.rotation.z = -Math.PI / 2; b.add(r1);
      const r2 = mesh(cyl(.36, .36, .1, 18), M(TEAM[team]), .25, 0, 0); r2.rotation.z = -Math.PI / 2; b.add(r2);
      g.rec = 0;
    } else if (t === 'dome') {
      g.add(mesh(cyl(.42, .5, .4, 16), M('#5f7488'), 0, -.3, 0));
      const h = new T.Group(); h.position.y = .1; g.add(h); g.dish = h;
      const d = new T.Mesh(geos.dish || (geos.dish = new T.SphereGeometry(.5, 18, 8, 0, Math.PI * 2, 0, 1.1)), new T.MeshStandardMaterial({ color: '#f4f7fa', side: T.DoubleSide, roughness: .4 })); d.rotation.x = Math.PI; d.position.y = .52; d.castShadow = true; h.add(d);
      h.add(mesh(cyl(.03, .03, .5, 6), M('#555'), 0, .25, 0)); const l = mesh(sph(.08, 8), new T.MeshStandardMaterial({ color: '#ff5140', emissive: '#ff2010', emissiveIntensity: 1.4 }), 0, .52, 0); h.add(l); g.lamp = l;
      h.rotation.z = team ? .5 : -.5;
      const bub = new T.Mesh(geos.bub || (geos.bub = new T.SphereGeometry(3, 30, 20)), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 1 }, hit: { value: 0 } }, vertexShader: 'varying vec3 n; varying vec3 v; void main(){ n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position,1.); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float k; uniform float hit; varying vec3 n; varying vec3 v; void main(){ float f = pow(1. - abs(dot(n, v)), 2.6); gl_FragColor = vec4(mix(vec3(.35,.85,1.), vec3(1.), hit), (f * .75 + .05 + hit * .4) * k); }' })); bub.position.y = .3; bub.scale.setScalar(.83); bub.renderOrder = 4; g.add(bub); g.bub = bub;
    } else if (t === 'aa') {
      g.add(mesh(cyl(.4, .47, .34, 12), M('#4c5a44'), 0, -.33, 0)); const h = new T.Group(); h.position.y = -.02; g.add(h); g.dish = h;
      h.add(mesh(box(.52, .32, .62), M('#62745a'))); for (const z of [-.17, .17]) h.add(mesh(cyl(.05, .06, .95, 8), M('#2a322c', { metalness: .4, roughness: .4 }), 0, .5, z));
      const l = mesh(sph(.075, 8), new T.MeshStandardMaterial({ color: '#7dff8a', emissive: '#30ff50', emissiveIntensity: 1.2 }), 0, .1, .34); h.add(l); g.lamp = l; h.rotation.z = team ? .55 : -.55;
    } else if (t === 'medic') {
      g.add(mesh(box(.86, .9, 1.6), M('#f2f4f6'), 0, -.05, 0)); g.add(mesh(box(.5, .16, .05), M('#e2352b'), 0, 0, .81)); g.add(mesh(box(.16, .5, .05), M('#e2352b'), 0, 0, .81)); g.add(mesh(box(.94, .1, 1.7), M('#c3ccd4'), 0, .45, 0));
    } else if (t === 'boss') {
      const p = person(cell.foe ? 'foe' : 'me'); p.position.set(0, -.5, .55); p.scale.setScalar(.84); g.add(p); g.person = p;
      g.add(mesh(box(.98, .98, .12), M('#6b4a33'), 0, 0, -1.02)); // задня стінка кабінету
      const flag = mesh(box(.5, .3, .03), M(TEAM[team]), 0, .1, -.94); g.add(flag);
    }
    g.traverse((o) => { o.userData.shared = true; });
    return g;
  }
  function merlons(side) {
    const g = new T.Group();
    for (const x of [-.32, .32]) for (const z of [-.92, 0, .92]) g.add(mesh(box(.3, .26, .36), null, x, .62, z));
    return g;
  }

  // ---------- сцена ----------
  function rockIsland(rx, seed) {
    const r = seeded(seed), g = new T.CylinderGeometry(rx, rx * .72, 3.4, 26, 5), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), top = y > 1.6;
      const k = 1 + Math.sin(a * 5 + seed) * .035 + Math.sin(a * 9 + y * 2) * .03 + (top ? 0 : (Math.sin(a * 17 + y * 7) * .05));
      p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
    }
    g.computeVertexNormals(); return g;
  }
  const cutZ = (g, z) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > z) p.setZ(i, z); g.computeVertexNormals(); return g; };
  function island(slot) {
    const side = slot === 2 ? 1 : slot, g = new T.Group(); g.position.set(slot === 2 ? BACKX : (side ? 1 : -1) * CX, 0, -.3 + (slot === 2 ? BACK : 0));
    const rock = mesh(cutZ(rockIsland(RX, side + 3), 1.38 / .72), new T.MeshStandardMaterial({ color: '#8f6d4b', roughness: .95, flatShading: true }), 0, -1.86, 0); rock.scale.z = .72; g.add(rock);
    const top = mesh(cutZ(rockIsland(RX + .1, side + 3), 1.38 / .73), new T.MeshStandardMaterial({ color: '#76c043', roughness: .9 }), 0, -.2, 0); top.scale.set(1, .11, .73); g.add(top);
    const lip = mesh(cutZ(rockIsland(RX + .23, side + 3), 1.38 / .74), new T.MeshStandardMaterial({ color: '#58a02f', roughness: .9 }), 0, -.36, 0); lip.scale.set(1, .1, .74); g.add(lip);
    const sand = mesh(cutZ(rockIsland(RX + .75, side + 9), 1.3 / .8), new T.MeshStandardMaterial({ color: '#f0d690', roughness: 1 }), 0, SEA - .42, .1); sand.scale.set(1, .28, .8); g.add(sand);
    const r = seeded(side + 21);
    for (let i = 0; i < 9; i++) { // кущі, квіти, каміння навколо фортеці
      const x = (r() - .5) * (RX * 2 - 1.4), z = -(1.7 + r() * 1.1), k = r();
      if (k < .45) { const b = mesh(sph(.28 + r() * .2, 8), M(r() < .5 ? '#3f8f2d' : '#4fa636', { flatShading: true }), x, .12, z); b.scale.y = .8; g.add(b); }
      else if (k < .7) g.add(mesh(new T.DodecahedronGeometry(.16 + r() * .14), M('#b9b2a4', { flatShading: true }), x, .06, z));
      else { g.add(mesh(cyl(.02, .02, .3, 5), M('#3f8f2d'), x, .12, z)); g.add(mesh(sph(.09, 7), M(['#ff5a7a', '#fff2f2', '#ffb400'][i % 3]), x, .3, z)); }
    }
    { const n = 170, tf = new T.InstancedMesh(geos.tuft || (geos.tuft = new T.ConeGeometry(.045, .26, 4)), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), n), mx = new T.Matrix4(), cc = new T.Color(); for (let i = 0; i < n; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * .95, z = .7 + r() * .9; mx.makeRotationZ((r() - .5) * .6); mx.scale(new T.Vector3(z, z, z)); mx.setPosition(Math.cos(a) * q * (RX - .3), .1, -Math.abs(Math.sin(a)) * q * 3.3 + (Math.abs(Math.cos(a) * q * (RX - .3)) > COLS / 2 + .2 ? 1.1 : -1.2)); tf.setMatrixAt(i, mx); tf.setColorAt(i, cc.setHSL(.25 + r() * .06, .55, .3 + r() * .16)); } tf.receiveShadow = true; g.add(tf); }
    // дерево за фортецею, жовтий газовий ввід і прапор
    const tx = (side ? 1 : -1) * (COLS / 2 + .45); g.add(mesh(cyl(.13, .2, 1.7, 8), M('#7a5230'), tx, .8, -1.7));
    for (const [dx, dy, s] of [[0, 2, .95], [.55, 1.65, .7], [-.55, 1.7, .72]]) g.add(mesh(new T.IcosahedronGeometry(s, 1), M(dy > 1.9 ? '#57b13c' : '#469a30', { flatShading: true }), tx + dx, dy, -1.7));
    const yel = M('#ffc61a', { roughness: .35 }); const p1 = mesh(cyl(.1, .1, 1.2, 10), yel, -tx * 1.02, .45, .9); g.add(p1); const p2 = mesh(cyl(.1, .1, .9, 10), yel, -tx * 1.02 + .45 * Math.sign(tx), 1.05, .9); p2.rotation.z = Math.PI / 2; g.add(p2);
    g.add(mesh(sph(.13, 10), yel, -tx * 1.02, 1.05, .9));
    const fx = (side ? 1 : -1) * (COLS / 2 + .8); g.add(mesh(cyl(.05, .06, 4.4, 8), M('#e9e2d2'), fx, 2.1, .8)); g.add(mesh(sph(.12, 10), M('#ffd84a', { metalness: .4, roughness: .3 }), fx, 4.35, .8));
    const fg = new T.PlaneGeometry(1.5, .9, 10, 1), fm = new T.Mesh(fg, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8}));
    fm.position.set(fx + (side ? .78 : -.78), 3.8, .8); fm.castShadow = true; g.add(fm); g.flag = fm; g.flagSide = side;
    return g;
  }
  const isles = [], flagMaps = [];
  const flagMap = (t) => flagMaps[t] || (flagMaps[t] = tex(96, 64, (c, w, h) => { c.fillStyle = FLAG[t][0]; c.fillRect(0, 0, w, h); c.fillStyle = FLAG[t][1]; c.beginPath(); c.moveTo(48, 8); c.bezierCurveTo(74, 30, 66, 56, 48, 56); c.bezierCurveTo(28, 56, 24, 34, 40, 24); c.bezierCurveTo(42, 34, 50, 30, 48, 8); c.fill(); }));
  function setTeams(a) { isles.forEach((g, i) => { const t = a[i]; g.visible = t !== undefined; if (i === 2) sea.material.uniforms.third.value = g.visible ? 1 : 0; if (g.visible && g.team !== t) { g.team = t; g.flag.material.map = flagMap(t); g.flag.material.needsUpdate = true; } }); }
  function church(x, z, s) { // білий храм із зеленими банями на обрії
    const g = new T.Group(), w = M('#fbf7ee'), d = M('#2f9a6b', { roughness: .4 }), au = M('#ffd34d', { metalness: .4, roughness: .3 });
    g.add(mesh(box(3, 2, 2), w, 0, 1, 0, false));
    for (const [dx, h, r] of [[0, 3.4, .62], [-1.1, 2.6, .42], [1.1, 2.6, .42]]) { g.add(mesh(cyl(r * .8, r * .8, h, 12), w, dx, h / 2, 0, false)); const b = mesh(sph(r, 14), d, dx, h + r * .5, 0, false); b.scale.y = 1.25; g.add(b); g.add(mesh(new T.ConeGeometry(r * .3, r * 1.2, 8), au, dx, h + r * 2, 0, false)); }
    g.position.set(x, SEA + .4, z); g.scale.setScalar(s); return g;
  }
  function init(canvas) {
    R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    scene = new T.Scene(); scene.fog = new T.Fog('#f3e3c6', 55, 130);
    scene.background = tex(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2a6fc4'); q.addColorStop(.3, '#5aa9e6'); q.addColorStop(.52, '#a9d8f2'); q.addColorStop(.66, '#fbe6c0'); q.addColorStop(1, '#ffd79a'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    cam = new T.PerspectiveCamera(30, 1, 1, 260);
    scene.add(new T.HemisphereLight('#cfe6ff', '#8f7c4c', .95));
    { const es = new T.Scene(), sp = new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ side: T.BackSide, map: tex(8, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#3f8fe6'); q.addColorStop(.42, '#bfe2f8'); q.addColorStop(.5, '#fff1d2'); q.addColorStop(.54, '#3b98bd'); q.addColorStop(1, '#245f78'); g.fillStyle = q; g.fillRect(0, 0, w, h); }) })); es.add(sp); const pg = new T.PMREMGenerator(R); scene.environment = pg.fromScene(es).texture; pg.dispose(); }
    sun = new T.DirectionalLight('#ffe2b0', 3.3); sun.position.set(-13, 17, 15); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 1024); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 13, bottom: -5, near: 1, far: 60 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun);
    // море
    const sg = new T.PlaneGeometry(240, 150, 90, 56); sg.rotateX(-Math.PI / 2);
    sea = new T.Mesh(sg, new T.ShaderMaterial({ uniforms: { t: { value: 0 }, cx: { value: CX }, far: { value: 60 }, bx: { value: BACKX }, bz: { value: BACK }, third: { value: 0 } },
      vertexShader: 'uniform float t; varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); p.y += sin(p.x*.55+t*1.3)*.09 + sin(p.z*.7+t*1.7+p.x*.2)*.09; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform float t, cx, far, bx, bz, third; varying vec3 w;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float isl(vec2 p, vec2 c){ return max(length((p - c) * vec2(1., 1.32)) - ${(RX + .62).toFixed(2)}, p.y - c.y - 1.32); }
        void main(){ vec2 p = w.xz; float d = min(isl(p, vec2(cx, -.2)), isl(p, vec2(-cx, -.2))); if (third > .5) d = min(d, isl(p, vec2(bx, bz - .2))); d = min(d, length(p) - 2.2);
          vec3 c = mix(vec3(.28,.80,.80), vec3(.06,.46,.70), smoothstep(0., 4.5, d)); c = mix(c, vec3(.03,.30,.56), smoothstep(4., 16., d));
          float a = n(p*.9 + vec2(t*.35, t*.2)), b = n(p*1.7 - vec2(t*.3, -t*.25)); float l = smoothstep(.035, .0, abs(a - b*.55 - .28)); c += l * vec3(.08,.12,.11) * (1. - smoothstep(20., 60., -p.y));
          float g = pow(n(p*vec2(2.6,5.) + vec2(t*.9, t*.4)), 9.); c += g * vec3(1.,.86,.6) * .55 * smoothstep(16., 0., abs(p.x + 9. + p.y*.25));
          float f = smoothstep(.5, .3, abs(d - .35 - sin(t*1.1 + a*5.)*.2)) * (.55 + .45*b); f += smoothstep(.28, .1, abs(d - 1.35 - sin(t*.9 + b*6.)*.28)) * .4 * step(.45, a); c = mix(c, vec3(1.,1.,.97), clamp(f, 0., .92));
          float k = smoothstep(far, far + 75., length(w - cameraPosition)); gl_FragColor = vec4(mix(c, vec3(.96,.89,.76), k), 1.);
          #include <colorspace_fragment>
        }` })); sea.position.set(0, SEA, -34); scene.add(sea);
    for (const s of [0, 1, 2]) {
      const g = island(s); scene.add(g); isles.push(g);
    }
    setTeams([0, 1]); scene.traverse((o) => { if (o.material && o.material.isMeshStandardMaterial && !o.material.metalness) o.material.envMapIntensity = .25; });
    // обрій: зелені пагорби, храм, газгольдери
    const far = new T.Group(); scene.add(far);
    for (const [x, z, s, c] of [[-26, -52, 9, '#7fbf5c'], [-10, -58, 12, '#6fb150'], [9, -56, 10, '#86c663'], [27, -52, 11, '#74b655']]) { const m = mesh(sph(1, 16), M(c, { flatShading: true }), x, SEA - .5, z, false); m.scale.set(s * 1.6, s * .42, s * .6); far.add(m); }
    { const tr = new T.InstancedMesh(new T.ConeGeometry(.55, 2, 6), new T.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1 }), 260), mx = new T.Matrix4(), rr = seeded(77), cc = new T.Color(); let k = 0;
      for (const [hx, hz, hs] of [[-26, -52, 9], [-10, -58, 12], [9, -56, 10], [27, -52, 11]]) for (let i = 0; i < 65; i++) { const a = rr() * 6.28, q = .25 + rr() * .7, ex = Math.cos(a) * q, ez = Math.abs(Math.sin(a) * q), y = Math.sqrt(Math.max(0, 1 - ex * ex - ez * ez)) * hs * .42, z = .6 + rr() * .9; mx.makeScale(z, z, z); mx.setPosition(hx + ex * hs * 1.6, SEA - .5 + y + z * .8, hz + ez * hs * .6); tr.setMatrixAt(k, mx); tr.setColorAt(k++, cc.setHSL(.27 + rr() * .07, .5, .15 + rr() * .08)); }
      far.add(tr); }
    far.add(church(-22, -50, 1.5)); far.add(church(1.5, -50, 1.2));
    for (const x of [21, 25.5]) { far.add(mesh(sph(1.9, 18), M('#fff6df', { roughness: .4 }), x, 2.6, -46, false)); far.add(mesh(cyl(1.93, 1.93, .35, 20), M('#ffc61a'), x, 2.6, -46, false)); for (const q of [-1.2, 1.2]) far.add(mesh(cyl(.12, .12, 3.4, 6), M('#98a5b0'), x + q, .3, -46, false)); }
    // хмари
    const cloudTex = [1, 2, 3].map((sd) => tex(512, 256, (g, w, h) => { const r = seeded(sd * 131), P = []; for (let k = 0; k < 26; k++) { const u = r(), x = 70 + u * (w - 140), top = Math.sin(u * Math.PI); P.push([x, h * .66 - r() * top * 88, 26 + top * 42 * (.5 + r() * .5)]); }
      for (const [dx, dy, col, a] of [[0, 14, '150,172,204', .5], [0, 0, '255,255,255', .75], [-8, -12, '255,246,228', .8]]) for (const [x, y, q] of P) { const z = g.createRadialGradient(x + dx, y + dy, q * .15, x + dx, y + dy, q); z.addColorStop(0, `rgba(${col},${a})`); z.addColorStop(.6, `rgba(${col},${a * .55})`); z.addColorStop(1, `rgba(${col},0)`); g.fillStyle = z; g.fillRect(0, 0, w, h); } }));
    for (let i = 0; i < 9; i++) { const r = seeded(i * 7 + 4), g = new T.Sprite(new T.SpriteMaterial({ map: cloudTex[i % 3], transparent: true, depthWrite: false, fog: false, opacity: .95 })), z = 11 + r() * 12; g.scale.set(z, z * .5, 1); g.position.set(-46 + i * 11.5, 11 + (i * 37 % 15), -34 - (i % 3) * 9); g.userData.v = .22 + r() * .3; scene.add(g); clouds.push(g); }
    { const g = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: '#ffd9a0', transparent: true, opacity: .8, depthWrite: false, fog: false })); g.scale.set(24, 24, 1); g.position.set(-20, 17, -70); scene.add(g); }
    for (let i = 0; i < 4; i++) { const g = new T.Group(), m = M('#ffffff'); for (const s of [-1, 1]) { const w = new T.Mesh(box(.7, .05, .22), m); w.position.x = s * .33; const p = new T.Group(); p.add(w); g.add(p); g['w' + s] = p; } g.userData.p = i * 1.7; scene.add(g); gulls.push(g); }
    // сітка будівництва
    grid = new T.Group(); grid.visible = false; scene.add(grid);
    const pts = []; for (let c = 0; c <= COLS; c++) pts.push(c - COLS / 2, -UG, 0, c - COLS / 2, ROWS - UG, 0); for (let r = 0; r <= ROWS; r++) pts.push(-COLS / 2, r - UG, 0, COLS / 2, r - UG, 0);
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); grid.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5 })));
    ghost = new T.Mesh(new T.BoxGeometry(1, 1, DEPTH), new T.MeshBasicMaterial({ color: '#7dff8a', transparent: true, opacity: .4, depthWrite: false })); ghost.visible = false; scene.add(ghost);
    for (let i = 0; i < 24; i++) { const d = new T.Mesh(sph(.13, 8), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .95 - i * .03, depthTest: false })); d.renderOrder = 5; d.visible = false; scene.add(d); aimDots.push(d); }
    trailLine = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({ color: '#ffffff', transparent: true, opacity: .45, dashSize: .35, gapSize: .3, depthTest: false })); trailLine.frustumCulled = false; trailLine.visible = false; scene.add(trailLine);
    resize();
  }
  function setHill(hf) { // скеля посередині
    if (hillMesh) { scene.remove(hillMesh); hillMesh.geometry.dispose(); }
    const pr = []; for (let r = 4.4; r >= -.01; r -= .4) pr.push(new T.Vector2(Math.max(0, r), Math.max(-3, hf(Math.max(0, r)))));
    const n = new T.LatheGeometry(pr, 18).toNonIndexed(), col = [], p = n.attributes.position, top = hf(0), rr = seeded(9);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, z), a = Math.atan2(z, x), k = 1 + (Math.sin(a * 3 + y * 1.7) * .1 + Math.sin(a * 7 + y * 3) * .06) * Math.min(1, q); p.setXYZ(i, x * k, y, z * k * .8); }
    const a = new T.Color('#a07b57'), b = new T.Color('#bf9d74'), w = new T.Color('#6fb842');
    for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; const c = y > top * .55 ? w : rr() < .5 ? a : b; for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b); }
    n.setAttribute('color', new T.Float32BufferAttribute(col, 3)); n.computeVertexNormals();
    hillMesh = new T.Mesh(n, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true })); hillMesh.castShadow = hillMesh.receiveShadow = true; scene.add(hillMesh);
  }

  // ---------- камера ----------
  function resize() { const p = R.domElement.parentElement; W = p.clientWidth; H = p.clientHeight; R.setSize(W, H, false); R.domElement.style.width = W + 'px'; R.domElement.style.height = H + 'px'; cam.aspect = W / H; cam.updateProjectionMatrix(); }
  function focus(v, snap) { Object.assign(goal, v); if (snap) Object.assign(view, goal); }
  function placeCam(dt) {
    const k = 1 - Math.pow(.0009, dt); for (const q of ['x', 'y', 'w', 'tilt', 'yaw']) view[q] += (goal[q] - view[q]) * k;
    const d = view.w / 2 / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect), sx = (Math.random() - .5) * shake, sy = (Math.random() - .5) * shake; shake *= Math.pow(.02, dt);
    cam.position.set(view.x + Math.sin(view.yaw) * d + sx, view.y + Math.sin(view.tilt) * d + sy, Math.cos(view.yaw) * Math.cos(view.tilt) * d);
    scene.fog.near = d + 42; scene.fog.far = d + 230;
    cam.lookAt(view.x + sx, view.y + sy, 0);
  }
  const ray = () => new T.Raycaster();
  function pick(px, py, z = DEPTH / 2) { // точка пальця у площині фортеці
    const r = R.domElement.getBoundingClientRect(), q = ray(); q.setFromCamera(new T.Vector2((px - r.left) / r.width * 2 - 1, -(py - r.top) / r.height * 2 + 1), cam);
    const t = (z - q.ray.origin.z) / q.ray.direction.z; return { x: q.ray.origin.x + q.ray.direction.x * t, y: q.ray.origin.y + q.ray.direction.y * t };
  }
  function toScreen(x, y, z = 0) { const v = new T.Vector3(x, y, z).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; }

  // ---------- фортеці ----------
  const live = new Set();
  const cav = [];
  function syncForts(P) { // P: [{fort, slot, team}]; fort це масив клітинок c*ROWS+r
    const seen = new Set(); let nc = 0;
    for (const { fort, slot } of P) if (slot >= 0) for (let c = 0; c < COLS; c++) for (let q = 0; q < UG; q++) { const cl = fort[c * ROWS + q]; if (cl && cl.t !== 'boss') continue; // викопана земля: темна яма, у бункері темна стіна за начальником
      let m = cav[nc]; if (!m) { m = cav[nc] = new T.Mesh(geos.cav || (geos.cav = new T.PlaneGeometry(1.02, 1.02)), new T.MeshBasicMaterial({ color: '#21150d' })); scene.add(m); } nc++; m.visible = true; m.position.set(cellX(slot, c), cy(q), (slot === 2 ? BACK : 0) + 1.1);
    }
    for (let i = nc; i < cav.length; i++) cav[i].visible = false;
    P.forEach(({ fort, slot: side, team }) => fort.forEach((cell, i) => {
      if (!cell || side < 0) return;
      const c = Math.floor(i / ROWS), r = i % ROWS, x = cellX(side, c);
      if (!cell.mesh) { cell.mesh = buildCell(cell, team); cell.mesh.scale.setScalar(.01); cell.vy = cy(r); cell.vv = 0; scene.add(cell.mesh); }
      cell.mesh.userData.x = x; cell.mesh.userData.z = (side === 2 ? BACK : 0) + (cell.t === 'boss' && r < UG ? 1.45 : 0); cell.mesh.userData.ty = cy(r); cell.mesh.userData.cell = cell; cell.mesh.userData.side = side; seen.add(cell.mesh); live.add(cell.mesh);
      if (cell.mesh.body) {
        matFor.v = cell.mesh.v;
        const lvl = cell.hp < cell.max * .4 ? 2 : cell.hp < cell.max * .75 ? 1 : 0; if (cell.mesh.lod !== lvl) { cell.mesh.lod = lvl; cell.mesh.body.material = matFor(cell.t, lvl); if (cell.mesh.mer) cell.mesh.mer.children.forEach((q) => { q.material = matFor(cell.t, lvl); }); }
        const top = ['brick', 'steel', 'conc'].includes(cell.t) && r >= UG && (r === ROWS - 1 || !fort[i + 1]);
        if (top && !cell.mesh.mer) { cell.mesh.mer = merlons(side); cell.mesh.mer.children.forEach((q) => { q.material = matFor(cell.t, lvl); }); cell.mesh.add(cell.mesh.mer); }
        if (cell.mesh.mer) cell.mesh.mer.visible = top;
      }
    }));
    for (const m of [...live]) if (!seen.has(m)) { scene.remove(m); live.delete(m); if (m.userData.cell) m.userData.cell.mesh = null; }
  }
  function aimBarrel(cell, ang) { if (cell && cell.mesh && cell.mesh.barrel) cell.mesh.barrel.rotation.z = ang; }
  function recoil(cell) { if (cell && cell.mesh) cell.mesh.rec = 1; }

  // ---------- снаряди ----------
  const emos = {};
  const emo = (e) => emos[e] || (emos[e] = tex(96, 96, (g) => { g.font = '70px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 48, 53); }));
  const stick = [];
  function syncStickers(list) { // значки над блоками: загони, лід, бомби
    list.forEach((q, i) => { let m = stick[i]; if (!m) { m = stick[i] = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false })); m.renderOrder = 7; scene.add(m); } if (m.e !== q.e) { m.e = q.e; m.material.map = emo(q.e); m.material.needsUpdate = true; } m.visible = true; m.position.set(q.x, q.y + (q.bob ? Math.sin(time * 5 + i) * .09 : 0), (q.z || 0) + 1.5); m.scale.setScalar(q.s || .62); });
    for (let i = list.length; i < stick.length; i++) stick[i].visible = false;
  }
  const shots = new Map();
  function shotMesh(k) {
    const g = new T.Group();
    if (k === 'clip') { const t = new T.Mesh(geos.clip || (geos.clip = new T.TorusGeometry(.16, .035, 6, 14)), M('#d5e0ea', { metalness: .6, roughness: .25 })); t.scale.set(.6, 1.3, 1); g.add(t); }
    else if (k === 'stamp') { g.add(mesh(cyl(.6, .66, .35, 18), M('#7a3b1e'), 0, -.3)); g.add(mesh(cyl(.17, .24, .7, 12), M('#a4552c'), 0, .2)); g.add(mesh(sph(.27, 12), M('#a4552c'), 0, .65)); }
    else if (k === 'plane') { const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute([.6, 0, 0, -.5, .06, .45, -.4, .03, 0, .6, 0, 0, -.4, .03, 0, -.5, .06, -.45, .6, 0, 0, -.4, .03, 0, -.45, -.3, 0], 3)); s.computeVertexNormals(); const m = new T.Mesh(s, new T.MeshStandardMaterial({ color: '#ffffff', side: T.DoubleSide, flatShading: true })); m.scale.setScalar(1.3); m.castShadow = true; g.add(m); }
    else if (k === 'chair') { g.add(mesh(box(.7, .16, .7), M('#2f4a7a'), 0, 0)); const b = mesh(box(.14, .75, .66), M('#2f4a7a'), -.33, .4); g.add(b); g.add(mesh(cyl(.06, .06, .35, 8), M('#444'), 0, -.22)); for (const [x, z] of [[.3, .3], [-.3, .3], [.3, -.3], [-.3, -.3]]) g.add(mesh(sph(.1, 8), M('#222'), x, -.42, z)); g.up = 1; }
    else if (k === 'fire') { const b = mesh(cyl(.14, .2, .5, 12), M('#3f9a52', { roughness: .2 })); g.add(b); g.add(mesh(cyl(.07, .07, .25, 8), M('#3f9a52'), 0, .35)); g.add(new T.Mesh(sph(.13, 8), new T.MeshBasicMaterial({ color: '#ffb52e' }))); g.children[2].position.y = .52; }
    else if (k === 'hook') { const h = new T.Mesh(geos.hk || (geos.hk = new T.TorusGeometry(.32, .09, 8, 18, 4.4)), M('#ffb400', { metalness: .3 })); h.rotation.z = -2.6; g.add(h); g.add(mesh(cyl(.12, .16, .36, 10), M('#3a4048'), 0, .5)); }
    else if (k === 'rust') { g.add(mesh(sph(.34, 12), M('#d2691e', { roughness: .25, transparent: true, opacity: .9 }))); g.add(mesh(cyl(.1, .12, .3, 10), M('#e8e2d0'), 0, .42)); g.add(mesh(cyl(.13, .13, .1, 10), M('#7a4a20'), 0, .6)); }
    else if (k === 'wave') { const b = mesh(sph(.44, 14), M('#2fa8e0', { roughness: .08, transparent: true, opacity: .85, envMapIntensity: 1 })); g.add(b); g.add(mesh(sph(.2, 10), M('#dff6ff'), .16, .2, .3)); }
    else if (k === 'zap') { g.add(mesh(sph(.34, 12), new T.MeshBasicMaterial({ color: '#fff27a' }))); for (let i = 0; i < 3; i++) { const t = new T.Mesh(geos.zr || (geos.zr = new T.TorusGeometry(.5, .035, 6, 20)), new T.MeshBasicMaterial({ color: '#7de8ff' })); t.rotation.set(i * 1.1, i * .9, 0); g.add(t); } }
    else if (k === 'mole') { const b = mesh(sph(.36, 12), M('#6b4a32')); b.scale.set(1.35, 1, 1); g.add(b); g.add(mesh(sph(.13, 8), M('#ff9aa8'), .5)); const h = mesh(sph(.3, 12), M('#ffd21f'), .12, .2); h.scale.y = .8; g.add(h); for (const z of [-.2, .2]) g.add(mesh(sph(.06, 8), M('#111'), .36, .1, z)); }
    else if (k === 'drone') { g.add(mesh(box(.7, .2, .34), M('#39424d'))); g.add(mesh(sph(.14, 10), M('#e2352b'), .38)); for (const x of [-.4, .4]) for (const z of [-.42, .42]) { g.add(mesh(cyl(.24, .24, .03, 12), M('#c9d4de', { transparent: true, opacity: .65 }), x, .18, z)); } g.scale.setScalar(1.4); }
    else if (k === 'vac') { g.add(mesh(sph(.42, 14), M('#5ccf6a', { roughness: .15 }))); const t = new T.Mesh(geos.tor2 || (geos.tor2 = new T.TorusGeometry(.2, .05, 8, 16)), M('#dfffe0')); t.scale.setScalar(2.4); t.rotation.x = 1.3; g.add(t); }
    else if (k === 'drill') { const c = mesh(new T.ConeGeometry(.3, .9, 12), M('#b9c7d3', { metalness: .6, roughness: .25 })); c.rotation.z = -Math.PI / 2; g.add(c); const b = mesh(cyl(.3, .3, .3, 14), M('#e2352b'), -.55); b.rotation.z = Math.PI / 2; g.add(b); }
    else if (k === 'seal') { const b = mesh(cyl(.32, .32, .2, 18), M('#c62828')); b.rotation.x = Math.PI / 2; g.add(b); const r = new T.Mesh(geos.tor2 || (geos.tor2 = new T.TorusGeometry(.2, .05, 8, 16)), M('#cfd8df')); r.position.y = .38; g.add(r); }
    else { const s = k === 'big' ? 1.5 : k === 'small' ? .75 : 1; const b = mesh(cyl(.2, .2, .55, 14), M('#e2352b', { roughness: .3 })); b.rotation.z = Math.PI / 2; g.add(b); for (const x of [-.27, .27]) g.add(mesh(sph(.2, 12), M('#e2352b', { roughness: .3 }), x)); g.add(mesh(cyl(.09, .09, .16, 8), M('#f2f2f2'), .52)); g.children[3].rotation.z = Math.PI / 2; const y = mesh(cyl(.21, .21, .12, 14), M('#ffd21f'), 0); y.rotation.z = Math.PI / 2; g.add(y); g.scale.setScalar(s); }
    return g;
  }
  function syncShots(list) {
    const seen = new Set();
    for (const p of list) {
      let m = shots.get(p); if (!m) { if (p.e) { m = new T.Sprite(new T.SpriteMaterial({ map: emo(p.e), transparent: true, depthWrite: false })); m.renderOrder = 6; m.scale.setScalar(p.sz || 1.05); } else m = shotMesh(p.k); scene.add(m); shots.set(p, m); }
      seen.add(p); const X = p.dx === undefined ? p.x : p.dx, Y = p.dy === undefined ? p.y : p.dy; m.position.set(X, Y, p.e ? 1.3 : 0); m.visible = !p.dig || !!p.swim;
      if (p.e) { if (p.swim) m.material.opacity = .55; }
      else if (p.k === 'drone') { m.rotation.z = p.fly ? Math.sin(time * 6) * .06 : Math.atan2(p.vy, Math.abs(p.vx)) * .5 * Math.sign(p.vx); m.scale.x = (p.vx < 0 ? -1 : 1) * 1.4; }
      else if (p.k === 'plane' || p.k === 'drill') { m.rotation.z = Math.atan2(p.vy, p.vx); if (p.k === 'drill') m.rotation.x += .5; }
      else if (p.k === 'stamp') m.rotation.z = p.drop ? 0 : m.rotation.z + .08;
      else if (p.k === 'chair') { m.rotation.z = p.roll ? 0 : m.rotation.z - .09; m.scale.x = p.vx < 0 ? -1 : 1; }
      else m.rotation.z -= .16 * Math.sign(p.vx || 1);
      if (!p.dig && !p.notrail && Math.random() < .7) puff(X, Y, 0, p.hot ? '#ffb52e' : '#ffffff', p.hot ? .2 : .13, .5);
    }
    for (const [p, m] of [...shots]) if (!seen.has(p)) { scene.remove(m); shots.delete(p); }
  }

  // ---------- ефекти ----------
  const parts = []; const pool = [];
  const soft = (stops) => tex(128, 128, (g, w, h) => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 64); for (const [a, c] of stops) q.addColorStop(a, c); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  let TX = null, glowT = null; const glowTex = () => glowT || (glowT = soft([[0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]));
  const texs = () => TX || (TX = {
    glow: glowTex(), dot: soft([[0, 'rgba(255,255,255,1)'], [.7, 'rgba(255,255,255,.95)'], [1, 'rgba(255,255,255,0)']]),
    smoke: tex(128, 128, (g) => { const r = seeded(9); for (let k = 0; k < 26; k++) { const a = r() * 7, d = r() * 34, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = 12 + r() * 18, z = g.createRadialGradient(x, y - 3, 1, x, y, q), L = 205 + r() * 50; z.addColorStop(0, `rgba(${L},${L},${L},.42)`); z.addColorStop(1, `rgba(${L},${L},${L},0)`); g.fillStyle = z; g.fillRect(0, 0, 128, 128); } }),
    fire: tex(128, 128, (g) => { const r = seeded(31); for (let k = 0; k < 22; k++) { const a = r() * 7, d = r() * 32, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = 12 + r() * 20, z = g.createRadialGradient(x, y, 1, x, y, q); z.addColorStop(0, 'rgba(255,255,255,.5)'); z.addColorStop(.5, 'rgba(255,225,190,.22)'); z.addColorStop(1, 'rgba(255,200,150,0)'); g.fillStyle = z; g.fillRect(0, 0, 128, 128); } }),
  });
  const spool = [];
  function part(o) {
    if (parts.length > 300) return; let m; const tx = o.tx || 'smoke';
    if (o.cube) { m = pool.pop() || new T.Mesh(box(1, 1, 1), new T.MeshStandardMaterial({ roughness: .8 })); m.castShadow = true; m.rotation.set(Math.random() * 6, Math.random() * 6, 0); }
    else { m = spool.pop() || new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false })); const q = m.material; q.map = texs()[tx]; q.blending = tx === 'glow' ? T.AdditiveBlending : T.NormalBlending; q.rotation = Math.random() * 7; q.needsUpdate = true; m.renderOrder = 6; }
    m.material.color.set(o.c); m.material.opacity = 1; m.position.set(o.x, o.y, o.z || 0); m.scale.setScalar(o.s); scene.add(m); parts.push({ m, vx: 0, vy: 0, vz: 0, g: 0, life: 1, grow: 0, t: 0, drag: 0, ...o, k: tx === 'dot' ? 2 : 3.4 });
  }
  function puff(x, y, z, c, s, life) { part({ x, y, z, c, s, life, grow: .5, vy: .3, a: .75 }); }
  const rings = []; let boomL = null;
  function boom(x, y, r) {
    shake = Math.min(1.3, shake + r * .32); const N = Math.min(1, .35 + r * .4);
    if (!boomL) { boomL = new T.PointLight('#ffae4a', 0, 22, 1.6); scene.add(boomL); } boomL.position.set(x, y, 3.2); boomL.intensity = 90 * r;
    part({ tx: 'glow', x, y, z: 1.6, c: '#ffd98a', s: r * .8, life: .16, grow: r * 3, a: .8 });
    for (let i = 0; i < 20 * N; i++) { const a = Math.random() * 7, v = r * (1 + Math.random() * 2.6); const hot = 3 - (i * 4 / (20 * N) | 0); part({ tx: 'fire', x: x + Math.cos(a) * r * (.1 + hot * .13), y: y + Math.sin(a) * r * (.1 + hot * .13), z: 2.4 - hot * .4, c: ['#fff6b8', '#ffc634', '#ff7a18', '#d8330c'][hot], s: r * (.2 + hot * .07 + Math.random() * .14), life: .4 + Math.random() * .35, grow: r * .9, vx: Math.cos(a) * v, vy: Math.sin(a) * v + .6, vz: Math.random(), drag: 3 }); }
    for (let i = 0; i < 16 * N; i++) { const a = Math.random() * 7, v = 4 + Math.random() * 8 * r; part({ tx: 'glow', x, y, z: 1.4, c: i % 2 ? '#ffe28a' : '#ff9a3a', s: .06 + Math.random() * .07, life: .5 + Math.random() * .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 2, vz: Math.random() * 4, g: 14 }); }
    for (let i = 0; i < 12 * N; i++) { const a = Math.random() * 7, v = r * (.5 + Math.random() * 1.2); part({ x: x + Math.cos(a) * r * .4, y: y + Math.sin(a) * r * .4, z: .6 + Math.random(), c: ['#4b4744', '#6d6762', '#9a938c'][i % 3], s: r * (.26 + Math.random() * .24), life: 1.1 + Math.random() * 1, grow: r * .45, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v + .9, delay: .05 + Math.random() * .1, drag: 1.4, a: .8 }); }
    const g = new T.Mesh(geos.ring || (geos.ring = new T.RingGeometry(.82, 1, 48)), new T.MeshBasicMaterial({ color: '#fff3cf', transparent: true, depthWrite: false, side: T.DoubleSide })); g.position.set(x, y, 1.5); g.userData = { t: 0, r }; scene.add(g); rings.push(g);
  }
  const DEB = { wood: ['#d08a45', '#a8652b'], brick: ['#d8c9ac', '#a99a80'], steel: ['#93a8bb', '#5f7488'], pipe: ['#ffc61a', '#c98f00'], gun: ['#3d4a58', '#7a5433'], dome: ['#f4f7fa', '#5f7488'], boss: ['#ffd21f', '#ff8a2a'], earth: ['#8a6240', '#5d4029'], sand: ['#d9c08a', '#94794a'], conc: ['#b4b2ab', '#7d7c78'], rubber: ['#2a2d32', '#4a4e55'], aa: ['#62745a', '#2a322c'], medic: ['#f2f4f6', '#e2352b'], gift: ['#d8323a', '#ffd34d'] };
  function debris(x, y, t, n) { for (let i = 0; i < n; i++) part({ cube: true, x: x + (Math.random() - .5) * .8, y: y + (Math.random() - .5) * .8, z: (Math.random() - .5) * 1.8, c: DEB[t][i % 2], s: .1 + Math.random() * .2, life: 1.1 + Math.random() * .6, vx: (Math.random() - .5) * 7, vy: 2 + Math.random() * 6, vz: (Math.random() - .2) * 6, g: 16, solid: true }); }
  function splash(x) { for (let i = 0; i < 26; i++) { const a = Math.random() * 7; part({ tx: i % 3 ? 'dot' : 'smoke', x, y: SEA + .1, z: 0, c: i % 3 ? '#e8fbff' : '#7fd6f5', s: .12 + Math.random() * .2, life: .8 + Math.random() * .4, vx: Math.cos(a) * 1.8, vz: Math.sin(a) * 1.8, vy: 4 + Math.random() * 5, g: 13 }); } }
  function word(x, y, txt, col, sc = 1) { // комікс-напис
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex(512, 192, (g, w, h) => { let f = 104; g.font = `900 ${f}px Unbounded, sans-serif`; while (g.measureText(txt).width > w - 44 && f > 30) { f -= 6; g.font = `900 ${f}px Unbounded, sans-serif`; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#2a1208'; g.strokeText(txt, w / 2, h / 2); g.fillStyle = col; g.fillText(txt, w / 2, h / 2); }), depthTest: false, transparent: true })); s.renderOrder = 9;
    s.position.set(x, y, 1.6); s.userData = { t: 0, w: view.w * .33 * sc }; scene.add(s); words.push(s);
  }
  const words = [], flyers = [];
  const lifts = [];
  function yank(cell, x, y, team, k) { // евакуатор тягне блок у небо
    const c = { ...cell, mesh: null }, m = buildCell(c, team); m.position.set(x, y, 0); if (m.bub) m.bub.visible = false; scene.add(m); const rope = new T.Mesh(cyl(.035, .035, 30, 6), M('#33373c')); rope.position.y = 15.4; m.add(rope); lifts.push({ m, t: -k * .12, v: 0 });
  }
  function bolt(x, y0, y1) { const P = []; for (let i = 0; i <= 12; i++) P.push(new T.Vector3(x + (i && i < 12 ? (Math.random() - .5) * 1.1 : 0), y0 + (y1 - y0) * i / 12, 1.4)); for (const [w, c] of [[.16, '#fff6a8'], [.42, '#ffd21f']]) { const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(P, false, 'catmullrom', .05), 40, w, 6), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: w < .2 ? 1 : .4, depthWrite: false })); m.userData.t = 0; scene.add(m); beams.push(m); } boom(x, y1 + .5, 1.1); shake = 1; }
  function suck(x, y) { for (let i = 0; i < 26; i++) { const a = Math.random() * 7, d = 2.6 + Math.random(); part({ tx: 'glow', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, z: 1.5, c: '#a8ff9a', s: .12, life: .4, vx: -Math.cos(a) * d * 2.4, vy: -Math.sin(a) * d * 2.4 }); } }
  function eject(x, y, dir, foe) { // начальник вилітає з фортеці
    const p = person(foe ? 'foe' : 'me'); p.position.set(x, y, 1.2); p.scale.setScalar(1.5); scene.add(p); flyers.push({ p, vx: dir * 3.2, vy: 15, t: 0 });
  }
  function beam(x0, y0, x1, y1) { const g = new T.BufferGeometry().setFromPoints([new T.Vector3(x0, y0, .5), new T.Vector3(x1, y1, 0)]); const l = new T.Line(g, new T.LineBasicMaterial({ color: '#7df3ff', transparent: true })); l.userData.t = 0; scene.add(l); beams.push(l); for (let i = 0; i < 10; i++) part({ tx: 'glow', x: x0 + (x1 - x0) * i / 10, y: y0 + (y1 - y0) * i / 10, z: 1.3, c: '#7df3ff', s: .16, life: .4, grow: .2 }); }
  const beams = [];

  function setAim(pts) { aimDots.forEach((d, i) => { const p = pts && pts[i]; d.visible = !!p; if (p) { d.position.set(p.x, p.y, 0); d.scale.setScalar((1.35 - i * .03) * view.w / 26); } }); }
  function setTrail(pts) { trailLine.visible = !!(pts && pts.length > 1); if (!trailLine.visible) return; trailLine.geometry.dispose(); trailLine.geometry = new T.BufferGeometry().setFromPoints(pts.map((p) => new T.Vector3(p.x, p.y, 0))); trailLine.computeLineDistances(); }
  function setGrid(side, on) { grid.visible = on; if (on) grid.position.set((side ? 1 : -1) * CX, 0, DEPTH / 2 + .02); if (!on) ghost.visible = false; }
  function setGhost(side, c, r, ok) { ghost.visible = c >= 0; if (c >= 0) { ghost.position.set(cellX(side, c), cy(r), 0); ghost.material.color.set(ok ? '#7dff8a' : '#ff5a4e'); } }

  function render(dt, st) {
    time += dt; placeCam(dt);
    sea.material.uniforms.t.value = time; sea.material.uniforms.far.value = scene.fog.near;
    slow = slow * .97 + dt * .03; if (time > 4 && quality && slow > .05) { quality--; time = .01; slow = .016; R.setPixelRatio(quality ? 1.6 : 1.3); if (!quality) sun.castShadow = false; resize(); } // слабкий телефон: менше деталей, зате плавно
    const wind = (st && st.wind) || 3;
    for (const c of clouds) { { c.position.x += c.userData.v * dt * Math.sign(wind); if (c.position.x > 54) c.position.x = -54; if (c.position.x < -54) c.position.x = 54; } }
    for (const g of gulls) { const p = g.userData.p, a = time * .25 + p; g.position.set(Math.cos(a) * (10 + p * 2), 11 + p + Math.sin(a * 3) * .6, -8 + Math.sin(a) * 8); g.rotation.y = -a; const f = Math.sin(time * 9 + p) * .5; g['w-1'].rotation.z = -f; g['w1'].rotation.z = f; }
    for (const g of isles) { const f = g.flag.geometry.attributes.position, d = g.flagSide ? 1 : -1; for (let i = 0; i < f.count; i++) { const u = (f.getX(i) * -d + .75) / 1.5; f.setZ(i, Math.sin(time * 6 - u * 5) * .16 * (d < 0 ? u : u)); } f.needsUpdate = true; }
    for (const m of live) {
      const u = m.userData, cell = u.cell; if (!cell) continue;
      m.visible = !cell.away; const s = Math.min(1, m.scale.x + dt * 6); m.scale.setScalar(s);
      if (cell.vy > u.ty + .001) { cell.vv += 22 * dt; cell.vy = Math.max(u.ty, cell.vy - cell.vv * dt); if (cell.vy === u.ty && cell.vv > 2) { shake = Math.min(1, shake + .12); for (let i = 0; i < 4; i++) puff(u.x + (Math.random() - .5), u.ty - .45, 1.1, '#d9cdb4', .16, .6); cell.vv = 0; } } else { cell.vy = u.ty; cell.vv = 0; }
      m.position.set(u.x + (cell.shk ? (Math.random() - .5) * cell.shk : 0), cell.vy, u.z || 0); if (cell.shk) cell.shk = cell.shk < .01 ? 0 : cell.shk * .86;
      if (cell.burn > 0 && Math.random() < dt * 22) part({ tx: Math.random() < .8 ? 'fire' : 'smoke', x: u.x + (Math.random() - .5) * .7, y: cell.vy + (Math.random() - .3) * .7, z: (u.z || 0) + 1.35, c: ['#ffd23a', '#ff8a1f', '#ff5216', '#ff7a1a'][Math.floor(Math.random() * 4)], s: .2 + Math.random() * .16, life: .6, vy: 1.8, grow: .1 });
      if (m.wheel) m.wheel.rotation.z = time;
      if (m.lamp) m.lamp.material.emissiveIntensity = cell.off || (cell.t === 'aa' && cell.used) ? 0 : 1 + Math.sin(time * 6);
      if (m.bub) { const q = m.bub.material.uniforms; q.k.value += ((cell.off ? 0 : cell.hp < cell.max * .5 ? .75 : 1) - q.k.value) * .08; if (cell.zap) { q.hit.value = 1; cell.zap = 0; } q.hit.value *= .9; } if (m.dish && !cell.off) m.dish.rotation.y = Math.sin(time * .8) * .7;
      if (m.barrel) { m.rec = (m.rec || 0) * .88; m.barrel.position.x = -Math.cos(m.barrel.rotation.z) * m.rec * .35; }
      if (m.person) { const h = m.person.head; h.rotation.y = (u.side ? -1 : 1) * .45 + Math.sin(time * 1.3 + u.side) * .25; m.person.position.y = -.5 + Math.abs(Math.sin(time * (cell.hp < 40 ? 9 : 2.4))) * (cell.hp < 40 ? .07 : .025); m.person.rotation.y = (u.side ? -1 : 1) * .3; }
    }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; if (p.delay > 0) { p.delay -= dt; p.m.visible = false; continue; } p.m.visible = true; p.t += dt; const k = p.t / p.life; if (k >= 1) { scene.remove(p.m); (p.cube ? pool : spool).push(p.m); parts.splice(i, 1); continue; } if (p.drag) { const q = Math.exp(-p.drag * dt); p.vx *= q; p.vy *= q; } p.vy -= p.g * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; if (p.solid) { p.m.rotation.x += dt * 7; p.m.rotation.y += dt * 5; } const s = p.s + p.grow * p.t; p.m.scale.setScalar(p.solid ? s * Math.min(1, (1 - k) * 4) : s * p.k); if (!p.solid) p.m.material.opacity = (p.a || 1) * (1 - k * k); }
    for (let i = rings.length - 1; i >= 0; i--) { const g = rings[i], u = g.userData; u.t += dt * 2.6; g.scale.setScalar(u.r * (.4 + u.t * 1.9)); g.material.opacity = Math.max(0, .85 * (1 - u.t)); if (u.t >= 1) { scene.remove(g); g.material.dispose(); rings.splice(i, 1); } }
    if (boomL) boomL.intensity *= Math.pow(.0008, dt);
    for (let i = words.length - 1; i >= 0; i--) { const s = words[i], u = s.userData; u.t += dt; const e = Math.min(1, u.t * 6), z = u.w * (e < 1 ? e * 1.25 : 1 + Math.max(0, .25 - (u.t - .16) * 1.5)); s.scale.set(z, z * .375, 1); s.position.y += dt * .8; s.material.opacity = u.t > 1 ? Math.max(0, 1 - (u.t - 1) * 2.5) : 1; if (u.t > 1.45) { scene.remove(s); s.material.map.dispose(); s.material.dispose(); words.splice(i, 1); } }
    for (let i = lifts.length - 1; i >= 0; i--) { const f = lifts[i]; f.t += dt; if (f.t < 0) continue; f.v += 26 * dt; f.m.position.y += f.v * dt; f.m.rotation.z = Math.sin(f.t * 9) * .16; if (f.t > 1.5) { scene.remove(f.m); lifts.splice(i, 1); } }
    for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += dt; f.vy -= 11 * dt; f.p.position.x += f.vx * dt; f.p.position.y += f.vy * dt; f.p.position.z += dt * .8; f.p.rotation.z += dt * 7; f.p.rotation.y += dt * 3; if (Math.random() < .5) puff(f.p.position.x, f.p.position.y, .8, '#ffffff', .16, .5); if (f.p.position.y < SEA - .5 && f.vy < 0) { splash(f.p.position.x); scene.remove(f.p); flyers.splice(i, 1); } }
    for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; b.userData.t += dt; b.material.opacity = 1 - b.userData.t * 3; if (b.userData.t > .33) { scene.remove(b); b.geometry.dispose(); beams.splice(i, 1); } }
    const busy = shots.size || parts.length || lifts.length || flyers.length || [...live].some((m) => m.scale.x < 1 || (m.userData.cell && (m.userData.cell.shk || m.userData.cell.vy > m.userData.ty))); R.shadowMap.autoUpdate = false; if (busy || (frameN++ % 6 === 0)) R.shadowMap.needsUpdate = true;
    R.render(scene, cam);
  }
  window.World = { COLS, ROWS, UG, RX, cy, syncStickers, FRONT, CX, DEPTH, SEA, cellX, init, setTeams, setHill, resize, focus, view, pick, toScreen, syncForts, aimBarrel, recoil, syncShots, boom, debris, splash, word, beam, puff, eject, yank, bolt, suck, setAim, setTrail, setGrid, setGhost, render, get info() { return R.info.render; } };
})();
