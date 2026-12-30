// Світ «Штурму ГРП»: море, острови, фортеці, вибухи. Правил тут немає, тільки картинка.
(function () {
  const T = window.THREE;
  const COLS = 7, ROWS = 7, FRONT = 5.5; // найближча до центру колонка
  const DEPTH = 2.3, SEA = -1.35;
  const BACK = -30, BACKX = 3.4; // третя фортеця стоїть на задньому плані
  const cellX = (side, c) => side === 2 ? BACKX + c - 3 : (side ? 1 : -1) * (FRONT + (COLS - 1 - c));
  let R, scene, cam, sun, sea, seaPos, clouds = [], gulls = [], hillMesh = null, grid, ghost, aimDots = [], trailLine, camLight;
  let slow = .016, quality = 2, W = 1, H = 1, time = 0, shake = 0;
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
    wood(g, w, h) {
      const r = seeded(11); const cs = ['#d08a45', '#c27c3a', '#dc9850', '#b87334'];
      for (let i = 0; i < 4; i++) {
        g.fillStyle = cs[i]; g.fillRect(0, i * h / 4, w, h / 4);
        g.strokeStyle = 'rgba(90,45,15,.35)'; g.lineWidth = 2;
        for (let k = 0; k < 3; k++) { const y = i * h / 4 + 8 + r() * (h / 4 - 14); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 5, w * .6, y - 5, w, y); g.stroke(); }
        g.fillStyle = 'rgba(70,32,10,.75)'; g.fillRect(0, (i + 1) * h / 4 - 4, w, 4);
        g.fillStyle = '#5b4a40'; for (const x of [12, w - 12]) { g.beginPath(); g.arc(x, i * h / 4 + h / 8, 4, 0, 7); g.fill(); }
      }
    },
    brick(g, w, h) {
      const r = seeded(23); g.fillStyle = '#8d7f6d'; g.fillRect(0, 0, w, h);
      const n = 3, bh = h / n;
      for (let j = 0; j < n; j++) for (let i = -1; i < 3; i++) {
        const bw = w / 2, x = i * bw + (j % 2 ? bw / 2 : 0), l = 66 + r() * 12;
        g.fillStyle = `hsl(${34 + r() * 8},${26 + r() * 10}%,${l}%)`; g.beginPath(); g.roundRect(x + 3, j * bh + 3, bw - 6, bh - 6, 8); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 9, j * bh + 6, bw - 18, 4);
        g.fillStyle = 'rgba(60,40,20,.25)'; g.fillRect(x + 9, (j + 1) * bh - 10, bw - 18, 5);
      }
    },
    steel(g, w, h) {
      const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#a9bccd'); q.addColorStop(.5, '#7e94a8'); q.addColorStop(1, '#93a8bb'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#4e6172'; g.lineWidth = 7; g.strokeRect(4, 4, w - 8, h - 8);
      g.lineWidth = 9; g.strokeStyle = '#6a7f92'; g.beginPath(); g.moveTo(14, 14); g.lineTo(w - 14, h - 14); g.moveTo(w - 14, 14); g.lineTo(14, h - 14); g.stroke();
      for (const [x, y] of [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18], [w / 2, h / 2]]) { g.fillStyle = '#3f4f5e'; g.beginPath(); g.arc(x, y + 1, 7, 0, 7); g.fill(); g.fillStyle = '#d6e2ec'; g.beginPath(); g.arc(x - 1, y - 1, 4.5, 0, 7); g.fill(); }
    },
  };
  function matFor(t, lvl) {
    const k = t + lvl; if (mats[k]) return mats[k];
    return mats[k] = new T.MeshStandardMaterial({ map: tex(128, 128, (g, w, h) => { PAINT[t](g, w, h); cracks(g, w, h, lvl); }), roughness: t === 'steel' ? .45 : .85, metalness: t === 'steel' ? .35 : 0 });
  }
  const M = (color, o = {}) => { const k = 'c' + color + JSON.stringify(o); return mats[k] || (mats[k] = new T.MeshStandardMaterial({ color, roughness: .75, ...o })); };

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
    const g = new T.Group(), foe = kind === 'foe';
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
    if (t === 'wood' || t === 'brick' || t === 'steel') {
      geos.block = geos.block || chunky(1, 1, DEPTH, .07);
      const m = mesh(geos.block, matFor(t, 0)); g.add(m); g.body = m;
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
    } else if (t === 'boss') {
      const p = person(cell.foe ? 'foe' : 'me'); p.position.set(0, -.5, .55); p.scale.setScalar(1.02); g.add(p); g.person = p;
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
  function island(slot) {
    const side = slot === 2 ? 1 : slot, g = new T.Group(); g.position.set(slot === 2 ? BACKX : (side ? 1 : -1) * 8.5, 0, -.3 + (slot === 2 ? BACK : 0));
    const rock = mesh(rockIsland(4.75, side + 3), new T.MeshStandardMaterial({ color: '#a8835c', roughness: .95, flatShading: true }), 0, -1.86, 0); rock.scale.z = .72; g.add(rock);
    const top = mesh(rockIsland(4.85, side + 3), new T.MeshStandardMaterial({ color: '#76c043', roughness: .9 }), 0, -.2, 0); top.scale.set(1, .11, .73); g.add(top);
    const lip = mesh(rockIsland(4.98, side + 3), new T.MeshStandardMaterial({ color: '#58a02f', roughness: .9 }), 0, -.36, 0); lip.scale.set(1, .1, .74); g.add(lip);
    const sand = mesh(rockIsland(5.5, side + 9), new T.MeshStandardMaterial({ color: '#f0d690', roughness: 1 }), 0, SEA - .42, .1); sand.scale.set(1, .28, .8); g.add(sand);
    const r = seeded(side + 21);
    for (let i = 0; i < 9; i++) { // кущі, квіти, каміння навколо фортеці
      const x = (r() - .5) * 8, z = (i % 2 ? 1 : -1) * (1.8 + r() * .9), k = r();
      if (k < .45) { const b = mesh(sph(.28 + r() * .2, 8), M(r() < .5 ? '#3f8f2d' : '#4fa636', { flatShading: true }), x, .12, z); b.scale.y = .8; g.add(b); }
      else if (k < .7) g.add(mesh(new T.DodecahedronGeometry(.16 + r() * .14), M('#b9b2a4', { flatShading: true }), x, .06, z));
      else { g.add(mesh(cyl(.02, .02, .3, 5), M('#3f8f2d'), x, .12, z)); g.add(mesh(sph(.09, 7), M(['#ff5a7a', '#fff2f2', '#ffb400'][i % 3]), x, .3, z)); }
    }
    // дерево за фортецею, жовтий газовий ввід і прапор
    const tx = (side ? 1 : -1) * 3.9; g.add(mesh(cyl(.13, .2, 1.7, 8), M('#7a5230'), tx, .8, -1.7));
    for (const [dx, dy, s] of [[0, 2, .95], [.55, 1.65, .7], [-.55, 1.7, .72]]) g.add(mesh(new T.IcosahedronGeometry(s, 1), M(dy > 1.9 ? '#57b13c' : '#469a30', { flatShading: true }), tx + dx, dy, -1.7));
    const yel = M('#ffc61a', { roughness: .35 }); const p1 = mesh(cyl(.1, .1, 1.2, 10), yel, -tx * .98, .45, 1.5); g.add(p1); const p2 = mesh(cyl(.1, .1, .9, 10), yel, -tx * .98 + .45 * Math.sign(tx), 1.05, 1.5); p2.rotation.z = Math.PI / 2; g.add(p2);
    g.add(mesh(sph(.13, 10), yel, -tx * .98, 1.05, 1.5));
    const fx = (side ? 1 : -1) * 4.25; g.add(mesh(cyl(.05, .06, 4.4, 8), M('#e9e2d2'), fx, 2.1, 1)); g.add(mesh(sph(.12, 10), M('#ffd84a', { metalness: .4, roughness: .3 }), fx, 4.35, 1));
    const fg = new T.PlaneGeometry(1.5, .9, 10, 1), fm = new T.Mesh(fg, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8}));
    fm.position.set(fx + (side ? -.78 : .78), 3.8, 1); fm.castShadow = true; g.add(fm); g.flag = fm; g.flagSide = side;
    return g;
  }
  const isles = [], flagMaps = [];
  const flagMap = (t) => flagMaps[t] || (flagMaps[t] = tex(96, 64, (c, w, h) => { c.fillStyle = FLAG[t][0]; c.fillRect(0, 0, w, h); c.fillStyle = FLAG[t][1]; c.beginPath(); c.moveTo(48, 8); c.bezierCurveTo(74, 30, 66, 56, 48, 56); c.bezierCurveTo(28, 56, 24, 34, 40, 24); c.bezierCurveTo(42, 34, 50, 30, 48, 8); c.fill(); }));
  function setTeams(a) { isles.forEach((g, i) => { const t = a[i]; g.visible = t !== undefined; if (g.foam) g.foam.visible = g.visible; if (g.visible && g.team !== t) { g.team = t; g.flag.material.map = flagMap(t); g.flag.material.needsUpdate = true; } }); }
  function church(x, z, s) { // білий храм із зеленими банями на обрії
    const g = new T.Group(), w = M('#fbf7ee'), d = M('#2f9a6b', { roughness: .4 }), au = M('#ffd34d', { metalness: .4, roughness: .3 });
    g.add(mesh(box(3, 2, 2), w, 0, 1, 0, false));
    for (const [dx, h, r] of [[0, 3.4, .62], [-1.1, 2.6, .42], [1.1, 2.6, .42]]) { g.add(mesh(cyl(r * .8, r * .8, h, 12), w, dx, h / 2, 0, false)); const b = mesh(sph(r, 14), d, dx, h + r * .5, 0, false); b.scale.y = 1.25; g.add(b); g.add(mesh(new T.ConeGeometry(r * .3, r * 1.2, 8), au, dx, h + r * 2, 0, false)); }
    g.position.set(x, SEA + .4, z); g.scale.setScalar(s); return g;
  }
  function init(canvas) {
    R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    scene = new T.Scene(); scene.fog = new T.Fog('#bfe6fb', 55, 130);
    scene.background = tex(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#1f7fe0'); q.addColorStop(.45, '#69bdf5'); q.addColorStop(.72, '#cdeefd'); q.addColorStop(1, '#fdf3d6'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    cam = new T.PerspectiveCamera(30, 1, 1, 260);
    scene.add(new T.HemisphereLight('#dff2ff', '#8a9a55', 1.5));
    sun = new T.DirectionalLight('#fff0cf', 2.9); sun.position.set(-9, 20, 16); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 1024); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 13, bottom: -5, near: 1, far: 60 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun);
    // море
    const sg = new T.PlaneGeometry(190, 130, 70, 46); sg.rotateX(-Math.PI / 2); seaPos = sg.attributes.position;
    sea = new T.Mesh(sg, new T.MeshStandardMaterial({ color: '#2aa7dc', roughness: .22, metalness: .1, flatShading: true })); sea.position.set(0, SEA, -30); sea.receiveShadow = true; scene.add(sea);
    for (const s of [0, 1, 2]) {
      const g = island(s); scene.add(g); isles.push(g);
      const foam = new T.Mesh(new T.RingGeometry(5.5, 6.1, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55 })); foam.rotation.x = -Math.PI / 2; foam.position.set(g.position.x, SEA + .12, g.position.z + .1); g.foam = foam; foam.scale.y = .8; foam.userData.foam = s; scene.add(foam); clouds.push(foam);
    }
    setTeams([0, 1]);
    // обрій: зелені пагорби, храм, газгольдери
    const far = new T.Group(); scene.add(far);
    for (const [x, z, s, c] of [[-26, -52, 9, '#7fbf5c'], [-10, -58, 12, '#6fb150'], [9, -56, 10, '#86c663'], [27, -52, 11, '#74b655']]) { const m = mesh(sph(1, 16), M(c, { flatShading: true }), x, SEA - .5, z, false); m.scale.set(s * 1.6, s * .42, s * .6); far.add(m); }
    far.add(church(-22, -50, 1.5)); far.add(church(1.5, -50, 1.2));
    for (const x of [21, 25.5]) { far.add(mesh(sph(1.9, 18), M('#fff6df', { roughness: .4 }), x, 2.6, -46, false)); far.add(mesh(cyl(1.93, 1.93, .35, 20), M('#ffc61a'), x, 2.6, -46, false)); for (const q of [-1.2, 1.2]) far.add(mesh(cyl(.12, .12, 3.4, 6), M('#98a5b0'), x + q, .3, -46, false)); }
    // хмари
    for (let i = 0; i < 7; i++) { const g = new T.Group(), r = seeded(i + 4), m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#9fb7c8', emissiveIntensity: .35 }); for (let k = 0; k < 5; k++) { const b = new T.Mesh(sph(1, 12), m); b.position.set((k - 2) * 1.25, r() * .6, r() * .8); const s = 1.5 - Math.abs(k - 2) * .35; b.scale.set(s * 1.15, s * .8, s); g.add(b); } g.position.set(-34 + i * 12, 10 + (i * 37 % 13), -26 - (i % 3) * 7); g.userData.v = .25 + r() * .3; scene.add(g); clouds.push(g); }
    for (let i = 0; i < 4; i++) { const g = new T.Group(), m = M('#ffffff'); for (const s of [-1, 1]) { const w = new T.Mesh(box(.7, .05, .22), m); w.position.x = s * .33; const p = new T.Group(); p.add(w); g.add(p); g['w' + s] = p; } g.userData.p = i * 1.7; scene.add(g); gulls.push(g); }
    // сітка будівництва
    grid = new T.Group(); grid.visible = false; scene.add(grid);
    const pts = []; for (let c = 0; c <= COLS; c++) pts.push(c - COLS / 2, 0, 0, c - COLS / 2, ROWS, 0); for (let r = 0; r <= ROWS; r++) pts.push(-COLS / 2, r, 0, COLS / 2, r, 0);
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
    const k = 1 - Math.pow(.0025, dt); for (const q of ['x', 'y', 'w', 'tilt', 'yaw']) view[q] += (goal[q] - view[q]) * k;
    const d = view.w / 2 / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect), sx = (Math.random() - .5) * shake, sy = (Math.random() - .5) * shake; shake *= Math.pow(.02, dt);
    cam.position.set(view.x + Math.sin(view.yaw) * d + sx, view.y + Math.sin(view.tilt) * d + sy, Math.cos(view.yaw) * Math.cos(view.tilt) * d);
    scene.fog.near = d + 30; scene.fog.far = d + 105;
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
  function syncForts(P) { // P: [{fort, slot, team}]; fort це масив клітинок c*ROWS+r
    const seen = new Set();
    P.forEach(({ fort, slot: side, team }) => fort.forEach((cell, i) => {
      if (!cell || side < 0) return;
      const c = Math.floor(i / ROWS), r = i % ROWS, x = cellX(side, c);
      if (!cell.mesh) { cell.mesh = buildCell(cell, team); cell.mesh.scale.setScalar(.01); cell.vy = r + .5; cell.vv = 0; scene.add(cell.mesh); }
      cell.mesh.userData.x = x; cell.mesh.userData.z = side === 2 ? BACK : 0; cell.mesh.userData.ty = r + .5; cell.mesh.userData.cell = cell; cell.mesh.userData.side = side; seen.add(cell.mesh); live.add(cell.mesh);
      if (cell.mesh.body) {
        const lvl = cell.hp < cell.max * .4 ? 2 : cell.hp < cell.max * .75 ? 1 : 0; if (cell.mesh.lod !== lvl) { cell.mesh.lod = lvl; cell.mesh.body.material = matFor(cell.t, lvl); if (cell.mesh.mer) cell.mesh.mer.children.forEach((q) => { q.material = matFor(cell.t, lvl); }); }
        const top = cell.t !== 'wood' && (r === ROWS - 1 || !fort[i + 1]);
        if (top && !cell.mesh.mer) { cell.mesh.mer = merlons(side); cell.mesh.mer.children.forEach((q) => { q.material = matFor(cell.t, lvl); }); cell.mesh.add(cell.mesh.mer); }
        if (cell.mesh.mer) cell.mesh.mer.visible = top;
      }
    }));
    for (const m of [...live]) if (!seen.has(m)) { scene.remove(m); live.delete(m); if (m.userData.cell) m.userData.cell.mesh = null; }
  }
  function aimBarrel(cell, ang) { if (cell && cell.mesh && cell.mesh.barrel) cell.mesh.barrel.rotation.z = ang; }
  function recoil(cell) { if (cell && cell.mesh) cell.mesh.rec = 1; }

  // ---------- снаряди ----------
  const shots = new Map();
  function shotMesh(k) {
    const g = new T.Group();
    if (k === 'clip') { const t = new T.Mesh(geos.clip || (geos.clip = new T.TorusGeometry(.16, .035, 6, 14)), M('#d5e0ea', { metalness: .6, roughness: .25 })); t.scale.set(.6, 1.3, 1); g.add(t); }
    else if (k === 'stamp') { g.add(mesh(cyl(.6, .66, .35, 18), M('#7a3b1e'), 0, -.3)); g.add(mesh(cyl(.17, .24, .7, 12), M('#a4552c'), 0, .2)); g.add(mesh(sph(.27, 12), M('#a4552c'), 0, .65)); }
    else if (k === 'plane') { const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute([.6, 0, 0, -.5, .06, .45, -.4, .03, 0, .6, 0, 0, -.4, .03, 0, -.5, .06, -.45, .6, 0, 0, -.4, .03, 0, -.45, -.3, 0], 3)); s.computeVertexNormals(); const m = new T.Mesh(s, new T.MeshStandardMaterial({ color: '#ffffff', side: T.DoubleSide, flatShading: true })); m.scale.setScalar(1.3); m.castShadow = true; g.add(m); }
    else if (k === 'chair') { g.add(mesh(box(.7, .16, .7), M('#2f4a7a'), 0, 0)); const b = mesh(box(.14, .75, .66), M('#2f4a7a'), -.33, .4); g.add(b); g.add(mesh(cyl(.06, .06, .35, 8), M('#444'), 0, -.22)); for (const [x, z] of [[.3, .3], [-.3, .3], [.3, -.3], [-.3, -.3]]) g.add(mesh(sph(.1, 8), M('#222'), x, -.42, z)); g.up = 1; }
    else if (k === 'fire') { const b = mesh(cyl(.14, .2, .5, 12), M('#3f9a52', { roughness: .2 })); g.add(b); g.add(mesh(cyl(.07, .07, .25, 8), M('#3f9a52'), 0, .35)); g.add(new T.Mesh(sph(.13, 8), new T.MeshBasicMaterial({ color: '#ffb52e' }))); g.children[2].position.y = .52; }
    else if (k === 'drill') { const c = mesh(new T.ConeGeometry(.3, .9, 12), M('#b9c7d3', { metalness: .6, roughness: .25 })); c.rotation.z = -Math.PI / 2; g.add(c); const b = mesh(cyl(.3, .3, .3, 14), M('#e2352b'), -.55); b.rotation.z = Math.PI / 2; g.add(b); }
    else if (k === 'seal') { const b = mesh(cyl(.32, .32, .2, 18), M('#c62828')); b.rotation.x = Math.PI / 2; g.add(b); const r = new T.Mesh(geos.tor2 || (geos.tor2 = new T.TorusGeometry(.2, .05, 8, 16)), M('#cfd8df')); r.position.y = .38; g.add(r); }
    else { const s = k === 'big' ? 1.5 : k === 'small' ? .75 : 1; const b = mesh(cyl(.2, .2, .55, 14), M('#e2352b', { roughness: .3 })); b.rotation.z = Math.PI / 2; g.add(b); for (const x of [-.27, .27]) g.add(mesh(sph(.2, 12), M('#e2352b', { roughness: .3 }), x)); g.add(mesh(cyl(.09, .09, .16, 8), M('#f2f2f2'), .52)); g.children[3].rotation.z = Math.PI / 2; const y = mesh(cyl(.21, .21, .12, 14), M('#ffd21f'), 0); y.rotation.z = Math.PI / 2; g.add(y); g.scale.setScalar(s); }
    return g;
  }
  function syncShots(list) {
    const seen = new Set();
    for (const p of list) {
      let m = shots.get(p); if (!m) { m = shotMesh(p.k); scene.add(m); shots.set(p, m); }
      seen.add(p); m.position.set(p.x, p.y, 0);
      if (p.k === 'plane' || p.k === 'drill') { m.rotation.z = Math.atan2(p.vy, p.vx); if (p.k === 'drill') m.rotation.x += .5; }
      else if (p.k === 'stamp') m.rotation.z = p.drop ? 0 : m.rotation.z + .08;
      else if (p.k === 'chair') { m.rotation.z = p.roll ? 0 : m.rotation.z - .09; m.scale.x = p.vx < 0 ? -1 : 1; }
      else m.rotation.z -= .16 * Math.sign(p.vx || 1);
      if (p.k !== 'clip' && Math.random() < .7) puff(p.x, p.y, 0, p.k === 'fire' ? '#ffb52e' : '#ffffff', p.k === 'fire' ? .2 : .13, .5);
    }
    for (const [p, m] of [...shots]) if (!seen.has(p)) { scene.remove(m); shots.delete(p); }
  }

  // ---------- ефекти ----------
  const parts = []; const pool = [];
  function part(o) { if (parts.length > 260) return; let m = pool.pop(); if (!m) { m = new T.Mesh(sph(1, 8), new T.MeshBasicMaterial({ transparent: true })); } m.geometry = o.cube ? box(1, 1, 1) : sph(1, 8); m.material.color.set(o.c); m.material.opacity = 1; m.position.set(o.x, o.y, o.z || 0); m.scale.setScalar(o.s); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); scene.add(m); parts.push({ m, vx: 0, vy: 0, vz: 0, g: 0, life: 1, grow: 0, t: 0, ...o }); }
  function puff(x, y, z, c, s, life) { part({ x, y, z, c, s, life, grow: .5, vy: .3 }); }
  function boom(x, y, r) {
    shake = Math.min(1.3, shake + r * .32);
    part({ x, y, z: .4, c: '#ffffff', s: r * .5, life: .16, grow: r * 5 });
    for (let i = 0; i < 10; i++) { const a = Math.random() * 7, v = r * (1.5 + Math.random() * 2.5); part({ x, y, z: .3 + Math.random(), c: ['#fff3a0', '#ffc02e', '#ff7a1a', '#ff4a1a'][i % 4], s: r * (.22 + Math.random() * .24), life: .35 + Math.random() * .25, grow: r * .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: Math.random() * 2 }); }
    for (let i = 0; i < 9; i++) { const a = Math.random() * 7, v = r * (.6 + Math.random()); part({ x: x + Math.cos(a) * r * .4, y: y + Math.sin(a) * r * .4, z: Math.random() - .3, c: i % 2 ? '#8b8f98' : '#c4c8cf', s: r * (.18 + Math.random() * .2), life: .9 + Math.random() * .7, grow: r * .35, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v + .8, delay: .08 }); }
  }
  const DEB = { wood: ['#d08a45', '#a8652b'], brick: ['#d8c9ac', '#a99a80'], steel: ['#93a8bb', '#5f7488'], pipe: ['#ffc61a', '#c98f00'], gun: ['#3d4a58', '#7a5433'], dome: ['#f4f7fa', '#5f7488'], boss: ['#ffd21f', '#ff8a2a'] };
  function debris(x, y, t, n) { for (let i = 0; i < n; i++) part({ cube: true, x: x + (Math.random() - .5) * .8, y: y + (Math.random() - .5) * .8, z: (Math.random() - .5) * 1.8, c: DEB[t][i % 2], s: .1 + Math.random() * .2, life: 1.1 + Math.random() * .6, vx: (Math.random() - .5) * 7, vy: 2 + Math.random() * 6, vz: (Math.random() - .2) * 6, g: 16, solid: true }); }
  function splash(x) { for (let i = 0; i < 16; i++) { const a = Math.random() * 7; part({ x, y: SEA + .1, z: 0, c: i % 3 ? '#e8fbff' : '#7fd6f5', s: .12 + Math.random() * .2, life: .8 + Math.random() * .4, vx: Math.cos(a) * 1.8, vz: Math.sin(a) * 1.8, vy: 4 + Math.random() * 5, g: 13 }); } }
  function word(x, y, txt, col) { // комікс-напис
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex(512, 192, (g, w, h) => { let f = 104; g.font = `900 ${f}px Unbounded, sans-serif`; while (g.measureText(txt).width > w - 44 && f > 30) { f -= 6; g.font = `900 ${f}px Unbounded, sans-serif`; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#2a1208'; g.strokeText(txt, w / 2, h / 2); g.fillStyle = col; g.fillText(txt, w / 2, h / 2); }), depthTest: false, transparent: true })); s.renderOrder = 9;
    s.position.set(x, y, 1.6); s.userData = { t: 0, w: view.w * .33 }; scene.add(s); words.push(s);
  }
  const words = [], flyers = [];
  function eject(x, y, dir, foe) { // начальник вилітає з фортеці
    const p = person(foe ? 'foe' : 'me'); p.position.set(x, y, 1.2); p.scale.setScalar(1.5); scene.add(p); flyers.push({ p, vx: dir * 3.2, vy: 15, t: 0 });
  }
  function beam(x0, y0, x1, y1) { const g = new T.BufferGeometry().setFromPoints([new T.Vector3(x0, y0, .5), new T.Vector3(x1, y1, 0)]); const l = new T.Line(g, new T.LineBasicMaterial({ color: '#7df3ff', transparent: true })); l.userData.t = 0; scene.add(l); beams.push(l); for (let i = 0; i < 10; i++) part({ x: x0 + (x1 - x0) * i / 10, y: y0 + (y1 - y0) * i / 10, z: .3, c: '#7df3ff', s: .1, life: .4, grow: .2 }); }
  const beams = [];

  function setAim(pts) { aimDots.forEach((d, i) => { const p = pts && pts[i]; d.visible = !!p; if (p) { d.position.set(p.x, p.y, 0); d.scale.setScalar((1.35 - i * .03) * view.w / 26); } }); }
  function setTrail(pts) { trailLine.visible = !!(pts && pts.length > 1); if (!trailLine.visible) return; trailLine.geometry.dispose(); trailLine.geometry = new T.BufferGeometry().setFromPoints(pts.map((p) => new T.Vector3(p.x, p.y, 0))); trailLine.computeLineDistances(); }
  function setGrid(side, on) { grid.visible = on; if (on) grid.position.set((side ? 1 : -1) * 8.5, 0, DEPTH / 2 + .02); if (!on) ghost.visible = false; }
  function setGhost(side, c, r, ok) { ghost.visible = c >= 0; if (c >= 0) { ghost.position.set(cellX(side, c), r + .5, 0); ghost.material.color.set(ok ? '#7dff8a' : '#ff5a4e'); } }

  function render(dt, st) {
    time += dt; placeCam(dt);
    for (let i = 0; i < seaPos.count; i++) { const x = seaPos.getX(i), z = seaPos.getZ(i); seaPos.setY(i, Math.sin(x * .55 + time * 1.3) * .1 + Math.sin(z * .7 + time * 1.7 + x * .2) * .1); } seaPos.needsUpdate = true;
    slow = slow * .97 + dt * .03; if (time > 4 && quality && slow > .03) { quality--; time = .01; slow = .016; R.setPixelRatio(quality ? 1.4 : 1); if (!quality) sun.castShadow = false; resize(); } // слабкий телефон: менше деталей, зате плавно
    const wind = (st && st.wind) || 3;
    for (const c of clouds) { if (c.userData.foam !== undefined) { const s = 1 + Math.sin(time * 1.4 + c.userData.foam) * .035; c.scale.set(s, s * .8, 1); c.material.opacity = .4 + Math.sin(time * 1.4) * .15; } else { c.position.x += c.userData.v * dt * Math.sign(wind); if (c.position.x > 44) c.position.x = -44; if (c.position.x < -44) c.position.x = 44; } }
    for (const g of gulls) { const p = g.userData.p, a = time * .25 + p; g.position.set(Math.cos(a) * (10 + p * 2), 11 + p + Math.sin(a * 3) * .6, -8 + Math.sin(a) * 8); g.rotation.y = -a; const f = Math.sin(time * 9 + p) * .5; g['w-1'].rotation.z = -f; g['w1'].rotation.z = f; }
    for (const g of isles) { const f = g.flag.geometry.attributes.position, d = g.flagSide ? 1 : -1; for (let i = 0; i < f.count; i++) { const u = (f.getX(i) * -d + .75) / 1.5; f.setZ(i, Math.sin(time * 6 - u * 5) * .16 * (d < 0 ? u : u)); } f.needsUpdate = true; }
    for (const m of live) {
      const u = m.userData, cell = u.cell; if (!cell) continue;
      m.visible = !cell.away; const s = Math.min(1, m.scale.x + dt * 6); m.scale.setScalar(s);
      if (cell.vy > u.ty + .001) { cell.vv += 22 * dt; cell.vy = Math.max(u.ty, cell.vy - cell.vv * dt); if (cell.vy === u.ty && cell.vv > 2) { shake = Math.min(1, shake + .12); for (let i = 0; i < 4; i++) puff(u.x + (Math.random() - .5), u.ty - .45, 1.1, '#d9cdb4', .16, .6); cell.vv = 0; } } else { cell.vy = u.ty; cell.vv = 0; }
      m.position.set(u.x + (cell.shk ? (Math.random() - .5) * cell.shk : 0), cell.vy, u.z || 0); if (cell.shk) cell.shk = cell.shk < .01 ? 0 : cell.shk * .86;
      if (m.wheel) m.wheel.rotation.z = time;
      if (m.lamp) m.lamp.material.emissiveIntensity = cell.used ? 0 : 1 + Math.sin(time * 6); if (m.dish && !cell.used) m.dish.rotation.y = Math.sin(time * .8) * .7;
      if (m.barrel) { m.rec = (m.rec || 0) * .88; m.barrel.position.x = -Math.cos(m.barrel.rotation.z) * m.rec * .35; }
      if (m.person) { const h = m.person.head; h.rotation.y = (u.side ? -1 : 1) * .45 + Math.sin(time * 1.3 + u.side) * .25; m.person.position.y = -.5 + Math.abs(Math.sin(time * (cell.hp < 40 ? 9 : 2.4))) * (cell.hp < 40 ? .07 : .025); m.person.rotation.y = (u.side ? -1 : 1) * .3; }
    }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; if (p.delay > 0) { p.delay -= dt; p.m.visible = false; continue; } p.m.visible = true; p.t += dt; const k = p.t / p.life; if (k >= 1) { scene.remove(p.m); pool.push(p.m); parts.splice(i, 1); continue; } p.vy -= p.g * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; if (p.solid) { p.m.rotation.x += dt * 7; p.m.rotation.y += dt * 5; } const s = p.s + p.grow * p.t; p.m.scale.setScalar(p.solid ? s * Math.min(1, (1 - k) * 4) : s * (k > .6 ? 1 - (k - .6) * 1.6 : 1)); p.m.material.opacity = p.solid ? 1 : 1 - k * k; }
    for (let i = words.length - 1; i >= 0; i--) { const s = words[i], u = s.userData; u.t += dt; const e = Math.min(1, u.t * 6), z = u.w * (e < 1 ? e * 1.25 : 1 + Math.max(0, .25 - (u.t - .16) * 1.5)); s.scale.set(z, z * .375, 1); s.position.y += dt * .8; s.material.opacity = u.t > 1 ? Math.max(0, 1 - (u.t - 1) * 2.5) : 1; if (u.t > 1.45) { scene.remove(s); s.material.map.dispose(); s.material.dispose(); words.splice(i, 1); } }
    for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += dt; f.vy -= 11 * dt; f.p.position.x += f.vx * dt; f.p.position.y += f.vy * dt; f.p.position.z += dt * .8; f.p.rotation.z += dt * 7; f.p.rotation.y += dt * 3; if (Math.random() < .5) puff(f.p.position.x, f.p.position.y, .8, '#ffffff', .16, .5); if (f.p.position.y < SEA - .5 && f.vy < 0) { splash(f.p.position.x); scene.remove(f.p); flyers.splice(i, 1); } }
    for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; b.userData.t += dt; b.material.opacity = 1 - b.userData.t * 3; if (b.userData.t > .33) { scene.remove(b); b.geometry.dispose(); beams.splice(i, 1); } }
    R.render(scene, cam);
  }
  window.World = { COLS, ROWS, FRONT, DEPTH, SEA, cellX, init, setTeams, setHill, resize, focus, view, pick, toScreen, syncForts, aimBarrel, recoil, syncShots, boom, debris, splash, word, beam, puff, eject, setAim, setTrail, setGrid, setGhost, render, get info() { return R.info.render; } };
})();
