const tg = window.Telegram && window.Telegram.WebApp;
if (tg) { try { tg.ready(); tg.expand(); tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch (e) {} }
const haptic = (t) => { try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred(t); } catch (e) {} };
const $ = (id) => document.getElementById(id);
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

// ---------- звук ----------
let ac = null;
function audio() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (ac && ac.state === 'suspended') ac.resume(); return ac; }
function tone(f1, f2, dur, type = 'sine', vol = .07, delay = 0) {
  const a = audio(); if (!a) return; const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
}
function noise(dur, vol, freq) {
  const a = audio(); if (!a) return; const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(a.destination); s.start();
}
const SFX = {
  put: () => { tone(260, 160, .08, 'triangle', .1); noise(.06, .12, 1800); }, no: () => tone(160, 120, .12, 'square', .04),
  shot: () => { noise(.35, .4, 900); tone(150, 45, .3, 'triangle', .16); }, boom: (r) => { noise(.5 + r * .2, .5, 700); tone(110, 28, .6, 'sawtooth', .1); },
  crash: () => { noise(.4, .3, 1400); tone(90, 50, .2, 'square', .05); }, coin: () => { tone(980, 980, .07, 'square', .03); tone(1310, 1310, .12, 'square', .03, .07); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .16, 'triangle', .1, i * .1)), lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * .97, .22, 'triangle', .09, i * .16)),
};

// ---------- правила ----------
const { COLS, ROWS, SEA, cellX } = World;
const G = .0042, WINDK = .000042, VMAX = .345, ROUNDS = 7, BUILD1 = 60, BUILD = 25, AIM = 35, GOLD0 = 260, INCOME = 55;
const BLOCKS = [
  { id: 'wood', name: 'Дошка', cost: 4, hp: 34, d: 'Дешева, але горить' },
  { id: 'brick', name: 'Цегла', cost: 9, hp: 65, d: 'Надійна стіна за нормальні гроші' },
  { id: 'steel', name: 'Сталь', cost: 20, hp: 140, d: 'Найміцніша, свердло її все одно візьме' },
  { id: 'pipe', name: 'Газ', cost: 12, hp: 28, d: '+12 грн щораунду, але вибухає, якщо влучити' },
  { id: 'gun', name: 'Гармата', cost: 30, hp: 95, d: 'Стріляють усі разом, до 4 гармат залпом. Без жодної лише рогатка' },
  { id: 'dome', name: 'Тарілка', cost: 40, hp: 130, d: 'Купол приймає удари на себе, поки не проб\'ють. Його можна лагодити' },
];
const TYPES = ['wood', 'brick', 'steel', 'pipe', 'gun', 'dome', 'boss'];
const BL = Object.fromEntries(BLOCKS.map((b) => [b.id, b])); BL.boss = { id: 'boss', name: 'Начальник', cost: 0, hp: 100 };
const WEAPONS = [
  { id: 'ball', e: '💣', name: 'Ядро', cost: 0, k: 'ball', r: 1.35, dmg: 68, d: 'Звичайний залп. Завжди задарма' },
  { id: 'hook', e: '🪝', name: 'Евакуатор', cost: 16, k: 'hook', r: 1, dmg: 40, fx: 1, d: 'Чіпляє два верхні блоки й забирає на штрафмайданчик. Найкраще проти гармат' },
  { id: 'rust', e: '🧪', name: 'Іржа', cost: 14, k: 'rust', r: 2.6, dmg: 30, fx: 1, d: 'Сталь, гармати й тарілки стають трухлявими' },
  { id: 'fire', e: '🔥', name: 'Пожежа', cost: 16, k: 'fire', r: 2.2, dmg: 50, mul: { wood: 2, pipe: 2, steel: .3, boss: 1.1 }, d: 'Горить ще 3 залпи й перекидається по дошках' },
  { id: 'wave', e: '🌊', name: 'Хвиля', cost: 18, k: 'wave', r: 1, dmg: 70, fx: 1, d: 'Змиває два нижні ряди спереду, і верх валиться. Можна влучити просто в море' },
  { id: 'zap', e: '⚡', name: 'Розряд', cost: 20, k: 'zap', r: 1, dmg: 62, fx: 1, d: 'Б\'є стовпчик згори донизу, крізь усі поверхи' },
  { id: 'mole', e: '🐛', name: 'Кріт', cost: 22, k: 'mole', r: 1.6, dmg: 62, fx: 1, d: 'Риє під островом і вибухає просто під начальником' },
  { id: 'drill', e: '🔩', name: 'Бетонобійка', cost: 22, k: 'drill', r: 1.2, dmg: 62, d: 'Прошиває 3 стіни підряд і вибухає всередині' },
  { id: 'drone', e: '🛩️', name: 'Дрон', cost: 24, k: 'drone', r: 1, dmg: 60, d: 'Долітає сам і скидає 4 бомби на дах' },
  { id: 'vac', e: '💨', name: 'Вакуум', cost: 28, k: 'vac', r: 2.3, dmg: 46, raw: 1, d: 'Б\'є всіх довкола, стіни не рятують' },
];
const SIDE = { id: 'side', k: 'small', r: 1.15, dmg: 48 }, BOMB = { id: 'bomb', k: 'small', r: 1.05, dmg: 46 }; // додаткові гармати залпу
const WP = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
const KEYS = { W: 'wood', B: 'brick', S: 'steel', P: 'pipe', G: 'gun', D: 'dome', O: 'boss' };
const PLANS = [
  ['...G...', '...B...', '..BBB..', '..BBBS.', '.BBOBS.', '.BBBBSW'],
  ['...G...', '..BBB..', '..BBBS.', '.BBOBS.', '.BBBBSW'],
  ['...G...', '..BBB..', '.BBBBS.', 'PBOBBS.', 'PBBBBSW'],
  ['..G....', '.BBBB..', '.BBBBS.', '.BOBBS.', 'WBPBBSW'],
  ['..G....', '.BBBBB.', '.SOBBS.', 'PBBBBSW'],
];
const FORTS = [
  { n: 'Вежа', d: 'Гармата високо. Лишаються гроші на зброю' },
  { n: 'Цитадель', d: 'Товсті стіни з усіх боків' },
  { n: 'Газова база', d: 'Труби дають гроші, але вибухають' },
];
// премія після раунду: одна з трьох
const BONUS = [
  { id: 'gold', e: '💰', n: '+70 грн', d: 'Живими грішми', go: (pl) => { pl.gold += 70; } },
  { id: 'fix', e: '🔧', n: 'Капремонт', d: 'Усі стіни як нові', ok: (pl) => pl.fort.some((q) => q && q.t !== 'boss' && q.hp < q.max), go: (pl) => pl.fort.forEach((q) => { if (q && q.t !== 'boss') q.hp = q.max; }) },
  { id: 'heal', e: '☕', n: 'Кава шефу', d: 'Начальник +40 здоров\'я', ok: (pl) => hpOf(pl) < 80, go: (pl) => { const z = bossOf(pl).cell; z.hp = Math.min(100, z.hp + 40); } },
  { id: 'steel', e: '🛡️', n: 'Бронекабінет', d: 'Сталь навколо начальника', go: (pl) => { const b = bossOf(pl); for (const [c, r] of [[b.c, b.r - 1], [b.c + 1, b.r], [b.c - 1, b.r], [b.c, b.r + 1], [b.c + 1, b.r + 1], [b.c - 1, b.r + 1]]) { if (c < 0 || c >= COLS || r < 0 || r >= ROWS) continue; const i = I(c, r), q = pl.fort[i]; if (q && !['wood', 'brick', 'steel'].includes(q.t)) continue; const f = pl.fort.slice(); f[i] = { t: 'steel' }; if (supported(f)(i)) pl.fort[i] = mkCell('steel'); } } },
  { id: 'dome', e: '📡', n: 'Тарілка', d: 'Купол приймає удари на себе', ok: (pl) => !pl.fort.some((q) => q && q.t === 'dome'), go: (pl) => { for (const c of [4, 5, 3, 2, 1, 6]) for (let r = 1; r < ROWS; r++) if (!pl.fort[I(c, r)]) { if (pl.fort[I(c, r - 1)] && pl.fort[I(c, r - 1)].t !== 'gun') { pl.fort[I(c, r)] = mkCell('dome'); return; } break; } } },
  { id: 'gun', e: '💥', n: 'Ще гармата', d: 'Залп стане потужнішим', ok: (pl) => pl.fort.filter((q) => q && q.t === 'gun').length < 3, go: (pl) => { for (const c of [2, 4, 1, 3, 5, 0, 6]) for (let r = 1; r < ROWS; r++) if (!pl.fort[I(c, r)]) { if (pl.fort[I(c, r - 1)] && !['gun', 'dome'].includes(pl.fort[I(c, r - 1)].t)) { pl.fort[I(c, r)] = mkCell('gun'); return; } break; } } },
  { id: 'scope', e: '🔭', n: 'Далекомір', d: 'Цей раунд видно всю дугу', human: 1, go: (pl) => { pl.scope = 1; } },
  ...['hook', 'zap', 'mole', 'drill', 'drone', 'vac', 'wave'].map((w) => ({ id: 'w' + w, w, get e() { return WP[w].e; }, get n() { return WP[w].name + (w === 'vac' || w === 'mole' || w === 'drone' ? '' : ' ×2'); }, get d() { return { hook: 'Забирає верхні блоки', zap: 'Б\'є стовпчик наскрізь', mole: 'Вибух під начальником', drill: 'Прошиває 3 стіни', drone: '4 бомби на дах', vac: 'Стіни не рятують', wave: 'Змиває низ' }[w]; }, go: (pl) => { pl.free[w] = (pl.free[w] || 0) + (w === 'vac' || w === 'mole' || w === 'drone' ? 1 : 2); } })),
];
const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const I = (c, r) => c * ROWS + r;
const mkCell = (t, foe) => ({ t, hp: BL[t].hp, max: BL[t].hp, used: 0, foe });

let Gm = null, net = null, Rel = null, tool = 'brick', last = {};
const me = () => Gm.P[Gm.me], foe = () => Gm.P.length === 2 ? Gm.P[1 - Gm.me] : target(me()) || Gm.P[(Gm.me + 1) % Gm.P.length];
const seq = () => Gm.P.length > 2 || !Gm.simul; // по черзі чи одночасно
const steps = () => seq() ? 1 + 2 * Gm.P.length : 3, kStep = () => Gm.step % steps(), roundN = () => Math.floor(Gm.step / steps());
const shooterI = () => (kStep() - 1 + roundN()) % Gm.P.length;
const tri = () => Gm.P.length > 2, mine = (pl) => pl.own === Gm.me, alive = () => Gm.P.filter((q) => !q.out);
// хто з ким зараз б'ється: у дуелі місця сталі, на трьох стрілець ліворуч, його ціль праворуч, третій позаду
function setDuo(a, b) {
  Gm.D = [a, b]; Gm.P.forEach((q) => { q.side = 2; }); a.side = 0; b.side = 1;
  World.setTeams([a.i, b.i, tri() ? Gm.P.find((q) => q.side === 2).i : undefined]);
}
const target = (pl) => { const o = Gm.P.filter((q) => q !== pl && !q.out); return o.find((q) => q.i === pl.tg) || o[0]; };
const bossOf = (pl) => { const i = pl.fort.findIndex((q) => q && q.t === 'boss'); return i < 0 ? null : { i, c: Math.floor(i / ROWS), r: i % ROWS, cell: pl.fort[i], x: cellX(pl.side, Math.floor(i / ROWS)), y: i % ROWS + .5 }; };
const gunOf = (pl) => { let b = null; pl.fort.forEach((q, i) => { if (q && q.t === 'gun' && (!b || i % ROWS > b.r)) b = { i, r: i % ROWS, c: Math.floor(i / ROWS), cell: q }; }); return b; };
const muzzle = (pl) => { const g = gunOf(pl), b = bossOf(pl) || { c: 3, r: 0 }; return g ? { x: cellX(pl.side, g.c), y: g.r + .6, gun: g } : { x: cellX(pl.side, b.c), y: b.r + .9 }; };
const canAct = () => Gm && Gm.phase === 'aim' && (seq() ? Gm.shooter === Gm.me : !Gm.shots[Gm.me]);
const locked = (pl) => pl.sealed || !gunOf(pl); // без гармати або з пломбою лише звичайний балон
const costOf = (pl, w) => pl.free[w.id] > 0 ? 0 : w.cost;
const maxP = (pl) => gunOf(pl) ? 100 : 86;
const hill = (x) => Gm.hh * Math.exp(-((x / 1.55) ** 2)) - 1.9;
const press = () => 1 + Math.max(0, roundN() - 1) * .3; // з 3-го раунду тиск у мережі росте і все б'є сильніше
const windOf = (s) => { const r = mulberry(Gm.seed + s * 7919 + 13); return Math.round((r() * 2 - 1) * 8); };

// опора: клітинка тримається, якщо до землі є шлях, а вбік висить не далі двох блоків
function supported(fort) {
  const d = new Array(COLS * ROWS).fill(99), q = [];
  for (let c = 0; c < COLS; c++) if (fort[I(c, 0)]) { d[I(c, 0)] = 0; q.push(I(c, 0)); }
  while (q.length) {
    const i = q.shift(), c = Math.floor(i / ROWS), r = i % ROWS, v = d[i];
    for (const [nc, nr, w] of [[c, r + 1, 0], [c - 1, r, 1], [c + 1, r, 1], [c, r - 1, 1]]) {
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue; const n = I(nc, nr);
      if (fort[n] && v + w <= 2 && v + w < d[n]) { d[n] = v + w; w ? q.push(n) : q.unshift(n); }
    }
  }
  return (i) => d[i] <= 2;
}
function collapse(pl) {
  let any = false;
  for (let guard = 0; guard < 12; guard++) {
    const ok = supported(pl.fort); let moved = false;
    for (let c = 0; c < COLS; c++) for (let r = 1; r < ROWS; r++) {
      const i = I(c, r), q = pl.fort[i]; if (!q || ok(i)) continue;
      let t = r; while (t > 0 && !pl.fort[I(c, t - 1)]) t--;
      if (t === r) continue;
      pl.fort[i] = null; pl.fort[I(c, t)] = q; moved = any = true;
      hurtCell(pl, I(c, t), (r - t) * (q.t === 'boss' ? 12 : 16), true);
      if (t > 0 && pl.fort[I(c, t - 1)]) hurtCell(pl, I(c, t - 1), (r - t) * 6, true);
    }
    if (!moved) break;
  }
  return any;
}
function hurtCell(pl, i, dmg, quiet) {
  const q = pl.fort[i]; if (!q || dmg < 1) return; dmg = Math.round(dmg);
  q.hp -= dmg; q.shk = .22; const c = Math.floor(i / ROWS), r = i % ROWS, x = cellX(pl.side, c), y = r + .5;
  if (Gm.dealtTo) Gm.dealtTo[pl.i] += Math.min(dmg, dmg + Math.min(0, q.hp));
  if (q.t === 'boss') { if (!quiet || dmg > 5) World.word(x + (x > 0 ? 2 : -2), y + 1.6, '♥ −' + dmg, '#ff5a4e'); haptic('heavy'); if (q.hp < 0) q.hp = 0; return; }
  if (q.hp <= 0) {
    if (q.t === 'gun' && !pl.fort.some((z, k) => k !== i && z && z.t === 'gun')) { World.word(x, y + 1.6, 'ГАРМАТУ ЗБИТО!', '#7df3ff'); Gm.gunner = pl; }
    pl.fort[i] = null; Gm.brokeOf[pl.i]++; World.debris(x, y, q.t, 8); SFX.crash();
    if (q.t === 'pipe') Gm.queue.push({ x, y, r: 1.8, dmg: 60, t: 9, gas: 1 });
  } else World.debris(x, y, q.t, 2);
}
// вибух: блоки по дорозі гасять силу, тому товсті стіни справді рятують
function explode(x, y, w) {
  const R = w.r + .55, hits = [];
  for (const pl of Gm.D) pl.fort.forEach((q, i) => {
    if (!q) return; const cx = cellX(pl.side, Math.floor(i / ROWS)), cy = i % ROWS + .5, d = Math.max(0, Math.hypot(cx - x, cy - y) - .15); if (d > R) return;
    let cover = 0; const n = Math.ceil(d / .25), seen = new Set([i]);
    for (let k = 0; k < n; k++) { const j = at(pl, x + (cx - x) * k / n, y + (cy - y) * k / n); if (j >= 0 && !seen.has(j)) { seen.add(j); const o = pl.fort[j]; if (o && o.t !== 'boss') cover++; } }
    hits.push([pl, i, press() * w.dmg * (1 - .55 * d / R) * (w.raw ? 1 : Math.pow(.55, cover)) * ((w.mul && w.mul[q.t]) || 1) * (q.t === 'boss' ? 1.2 : 1), w.id === 'fire' && cover < 2 && ['wood', 'brick', 'pipe'].includes(q.t)]);
  });
  for (const [pl, i, d, f] of hits) { if (f) pl.fort[i].burn = 3; hurtCell(pl, i, d); }
  const sum = Math.round(hits.reduce((z, h) => z + h[2], 0)); if (sum > 4 && (w.r > 1 || Math.random() < .35)) { Gm.wy = (Gm.wy || 0) + 1; World.word(x - (x > 0 ? 1.6 : -1.6), y + .6 + (Gm.wy % 3) * 1.5, '−' + sum, sum > 200 ? '#ffcb2e' : '#ffffff', sum > 200 ? .8 : .6); }
  World.boom(x, y, w.r); SFX.boom(w.r); haptic('medium');
}
function at(pl, x, y) { // яка клітинка фортеці в точці
  const k = pl.side ? x : -x, c = COLS - 1 - Math.round(k - World.FRONT), r = Math.floor(y);
  return c < 0 || c >= COLS || r < 0 || r >= ROWS ? -1 : I(c, r);
}

// один крок снаряда; повертає подію або null
function domeStop(p) { // купол стоїть, поки ціла тарілка: снаряд вибухає об нього
  if (p.dig) return false; const en = Gm.D[1 - p.o];
  for (let i = 0; i < en.fort.length; i++) {
    const q = en.fort[i]; if (!q || q.t !== 'dome') continue; const x = cellX(en.side, Math.floor(i / ROWS)), y = i % ROWS + .8;
    if (Math.hypot(x - p.x, y - p.y) > 3.05) continue;
    q.zap = 1; const d = Math.round((p.w.id === 'rust' ? 90 : Math.min(90, p.w.dmg)) * press()); World.boom(p.x, p.y, .8); SFX.boom(.6); hurtCell(en, i, d); World.word(p.x, p.y + 1, en.fort[i] ? 'КУПОЛ −' + d : 'КУПОЛ ПРОБИТО!', '#7df3ff', .8); tone(1800, 500, .25, 'sawtooth', .05); return true;
  }
  return false;
}
const colAt = (x) => Math.max(0, Math.min(COLS - 1, COLS - 1 - Math.round(Math.abs(x) - World.FRONT)));
function special(p, sea) { // дія зброї там, куди влучило
  const en = Gm.D[1 - p.o], dir = p.o ? -1 : 1, id = p.w.id, far = Math.sign(p.x) === dir; const f = en.fort;
  if (id === 'wave') {
    if (!far && Math.abs(p.x) > 2) return; for (let k = 0; k < 5; k++) World.splash(dir * (World.FRONT - .6 + k)); noise(.9, .4, 900); World.word(dir * World.CX, 4.6, 'ЗМИЛО!', '#8fe3ff');
    for (let k = 0; k < 4; k++) for (let q = 0; q < 2; q++) hurtCell(en, I(COLS - 1 - k, q), p.w.dmg * press() * (1 - k * .16) * (q ? .7 : 1)); return;
  }
  if (sea || !far) { if (!sea) World.boom(p.x, p.y, .8); return; }
  let c = colAt(p.x); const top = (z) => { for (let q = ROWS - 1; q >= 0; q--) if (f[I(z, q)]) return q; return -1; }; if (top(c) < 0) for (const z of [c - 1, c + 1, c - 2, c + 2]) if (z >= 0 && z < COLS && top(z) >= 0) { c = z; break; }
  if (id === 'hook') {
    let n = 0; for (let k = 0; k < 2; k++) { const q = top(c); if (q < 0) break; const i = I(c, q), z = f[i], x = cellX(en.side, c); if (z.t === 'boss') { World.word(x, q + 2, 'ВЧЕПИВСЯ В СТІЛ!', '#ffcb2e', .9); hurtCell(en, i, 18); break; } if (z.t === 'gun' && f.filter((v) => v && v.t === 'gun').length === 1) Gm.gunner = en; f[i] = null; n++; Gm.dealtTo[en.i] += z.hp; Gm.brokeOf[en.i]++; World.yank(z, x, q + .5, en.i, k); }
    if (n) { World.word(cellX(en.side, c), top(c) + 3, 'ЕВАКУЙОВАНО!', '#ffcb2e'); tone(200, 900, .7, 'triangle', .09); } return;
  }
  if (id === 'rust') {
    f.forEach((z, i) => { if (!z) return; const x = cellX(en.side, Math.floor(i / ROWS)), y = i % ROWS + .5; if (Math.hypot(x - p.x, y - p.y) > p.w.r) return; for (let k = 0; k < 4; k++) World.puff(x + (Math.random() - .5), y, 1.3, '#c8641e', .22, 1.2); hurtCell(en, i, ['steel', 'gun', 'dome'].includes(z.t) ? Math.max(20, z.hp * .6) : z.t === 'boss' ? 14 : 22); });
    World.word(p.x, p.y + 1.6, 'ІРЖАВІЄ…', '#ff9a4a', .9); noise(.6, .15, 4000); return;
  }
  if (id === 'zap') {
    const x = cellX(en.side, c), h = top(c); World.bolt(x, 14, Math.max(0, h)); noise(.4, .5, 5000); tone(1200, 60, .4, 'sawtooth', .1); for (let q = h; q >= 0; q--) hurtCell(en, I(c, q), p.w.dmg * press() * (f[I(c, q)] && f[I(c, q)].t === 'boss' ? .75 : 1)); World.word(x, h + 2.2, 'РОЗРЯД!', '#ffe94a'); return;
  }
}
function stepShot(p, wind, sim) {
  p.t++;
  if (p.dig) { // кріт під островом
    const b = bossOf(Gm.D[1 - p.o]), tx = b ? b.x : (p.o ? -1 : 1) * World.CX; p.y = -.25; p.x += Math.max(-.09, Math.min(.09, tx - p.x)); if (p.t % 5 === 0) { World.puff(p.x, .15, 1.6, '#a87a4a', .22, .7); World.debris(p.x, .1, 'wood', 1); }
    return Math.abs(tx - p.x) < .1 || p.t > 260 ? { hit: 1, up: .35 } : null;
  }
  if (p.k === 'drone' && !sim && (p.fly || (p.vy < 0 && Math.abs(p.x) > 1.2 && Math.sign(p.x) === (p.o ? -1 : 1)))) { // дрон вирівнявся і йде над дахом
    const en = Gm.D[1 - p.o], dir = p.o ? -1 : 1; if (!p.fly) { p.fly = 1; p.bombs = 0; } let h = 0; en.fort.forEach((q, i) => { if (q) h = Math.max(h, i % ROWS + 1); }); p.y += (h + 2.6 - p.y) * .08; p.vx = dir * .13; p.vy = 0; p.x += p.vx;
    if (domeStop(p)) return { gone: 1 }; const k = Math.floor((Math.abs(p.x) - World.FRONT + .4) / 1.6); if (k >= p.bombs && p.bombs < 4 && Math.abs(p.x) > World.FRONT - .5) { p.bombs++; return { bomb: 1 }; }
    return Math.abs(p.x) > 19 ? { gone: 1 } : null;
  }
  if (!sim && domeStop(p)) return { gone: 1 };
  const en = Gm.D[1 - p.o], dir = p.o ? -1 : 1;
  if (p.roll) { p.x += p.vx; p.vx += .0009 * dir; p.y = .45; const j = at(en, p.x + dir * .45, .5); if (j >= 0 && en.fort[j]) return { hit: 1 }; if (Math.abs(p.x) > World.CX + 4.2 || Math.abs(p.x) < World.CX - 4.3) return { sea: 1 }; return null; }
  if (p.k === 'plane' && p.vy < 0 && p.boss) { const s = .17, dx = p.boss.x - p.x, dy = p.boss.y - p.y, d = Math.hypot(dx, dy) || 1; p.vx += (dx / d * s - p.vx) * .045; p.vy += (dy / d * s - p.vy) * .045 - .0002; }
  else { p.vy -= G * (p.drop ? 3 : 1); if (!p.drop) p.vx += wind * WINDK; }
  if (p.k === 'stamp' && !p.drop && p.vy < 0) { p.drop = 1; p.vx = 0; if (!sim) { World.word(p.x, p.y + 1, 'ПОГОДЖЕНО', '#ffcb2e'); tone(700, 200, .4, 'triangle', .08); } }
  p.x += p.vx; p.y += p.vy;
  if (Math.abs(p.x) < World.FRONT - .7 || p.y > ROWS + 1.5) p.out = 1; // вилетів зі своєї фортеці
  if (p.k === 'box' && p.vy < -.02) return { split: 1 };
  if (Math.abs(p.x) > 24 || p.y < SEA - .3) return Math.abs(p.x) > 24 ? { gone: 1 } : { sea: 1 };
  if (p.y < hill(p.x)) return { hit: 1 };
  for (const q of Gm.D) {
    if (q.side === p.o && !(p.out && p.vy < 0)) continue;
    const j = at(q, p.x, p.y); if (j < 0 || !q.fort[j]) continue;
    if (p.k === 'drill' && p.n > 0 && !sim) { if (p.lastJ !== j) { p.lastJ = j; p.n--; p.vx *= .92; p.vy *= .92; return { bore: j, pl: q }; } continue; }
    if (p.k === 'drill' && sim) continue;
    return { hit: 1 };
  }
  if (p.y < .15 && Math.abs(p.x) > World.CX - 4.3 && Math.abs(p.x) < World.CX + 4.4) {
    if (p.k === 'chair' && Math.sign(p.x) === dir) { p.roll = 1; p.vx = dir * Math.max(.05, Math.abs(p.vx) * .6); p.y = .45; return null; }
    return { hit: 1 };
  }
  return null;
}
function launch(o, a, p, wid) { // стартові снаряди
  const w = WP[wid], pl = Gm.D[o], m = muzzle(pl), v = p / 100 * VMAX * (wid === 'stamp' ? 1.36 : 1), ang = a * Math.PI / 180, boss = bossOf(Gm.D[1 - o]);
  const v0 = p / 100 * VMAX, one = (da, k) => { const c = Math.cos(ang + da), s = Math.sin(ang + da); return { x: m.x + c * .9, y: m.y + s * .9, vx: c * v, vy: s * v, k: k || w.k, w, o, t: 0, n: 3, boss: boss && { x: boss.x, y: boss.y } }; };
  const guns = pl.fort.map((q, i) => q && q.t === 'gun' ? { c: Math.floor(i / ROWS), r: i % ROWS } : null).filter((g) => g && m.gun && !(g.c === m.gun.c && g.r === m.gun.r)).slice(0, 3);
  const more = guns.map((g) => { const c = Math.cos(ang), z = Math.sin(ang); return { x: cellX(o, g.c) + c * .9, y: g.r + .6 + z * .9, vx: c * v0, vy: z * v0, k: 'small', w: SIDE, o, t: 0, n: 0 }; });
  if (wid === 'triple') return [0, -.055, .055].map((d) => one(d)).concat(more);
  if (wid === 'clips') return [one(0, 'box')].concat(more);
  return [one(0)].concat(more);
}
function doFire(a, p, wid) { fireAll([{ pl: Gm.P[Gm.shooter], a, p, w: wid }]); }
function fireAll(list) {
  Gm.vol = list; Gm.phase = 'fly'; Gm.dealtTo = Gm.P.map(() => 0); Gm.brokeOf = Gm.P.map(() => 0); Gm.gunner = null; Gm.hp0 = Gm.P.map(hpOf); Gm.trail = []; Gm.settle = 0; Gm.projs = []; Gm.srng = mulberry(Gm.seed + Gm.step * 31 + 7);
  for (const v of list) { const pl = v.pl; pl.a = v.a; pl.p = v.p; if (pl.free[v.w] > 0) pl.free[v.w]--; else pl.gold -= WP[v.w].cost; }
  for (const v of list) { Gm.projs.push(...launch(v.pl.side, v.a, v.p, v.w)); v.pl.fort.forEach((q) => { if (q && q.t === 'gun') World.recoil(q); }); }
  for (const v of list) v.pl.sealed = 0; Gm.projs.forEach((q) => World.boom(q.x, q.y, .4)); SFX.shot(); haptic('medium'); World.setAim(null); World.setTrail(null); $('emoBox').hidden = true; ui();
}
function commit(pl, a, p, w) { // постріл удвох: тримаємо в секреті, поки не готові обидва
  if (!Gm || Gm.phase !== 'aim' || Gm.shots[pl.i]) return; Gm.shots[pl.i] = { pl, a, p, w };
  if (pl !== me() && !Gm.shots[Gm.me]) { say(`${pl.name} уже готовий!`); if (Gm.mode === 'online') Gm.timer = Math.min(Gm.timer, 12); tone(700, 1000, .15, 'triangle', .07); }
  if (Gm.shots.filter(Boolean).length === Gm.P.length) fireAll(Gm.shots.slice()); else ui();
}
function flyStep() {
  const out = [];
  for (const p of Gm.projs) {
    p.px = p.x; p.py = p.y; const ev = stepShot(p, Gm.wind);
    if (!ev) { out.push(p); continue; }
    if (ev.split) { for (let k = 0; k < 12; k++) out.push({ ...p, k: 'clip', vx: p.vx + (Gm.srng() - .5) * .075, vy: p.vy + (Gm.srng() - .5) * .07, t: 0 }); tone(1900, 1200, .15, 'square', .03); continue; }
    if (ev.bore !== undefined) { hurtCell(ev.pl, ev.bore, 76 * press()); World.boom(p.x, p.y, .5); noise(.15, .2, 2500); if (p.n > 0) out.push(p); else explode(p.x, p.y, p.w); continue; }
    if (ev.bomb) { out.push(p, { x: p.x, y: p.y - .4, vx: 0, vy: -.05, k: 'small', w: BOMB, o: p.o, t: 0, n: 0, out: 1 }); tone(900, 400, .15, 'square', .03); continue; }
    if (ev.sea && p.w.id === 'wave') { special(p, true); continue; }
    if (ev.sea) { World.splash(p.x); noise(.3, .2, 1200); if (p.o === me().side && p.w !== SIDE && p.w !== BOMB) say(rnd(['Буль. Премія пішла на дно', 'Риба вдячна', 'У море, як план на рік'])); continue; }
    if (ev.gone) continue;
    if (p.w.id === 'mole' && !p.dig && Math.sign(p.x) === (p.o ? -1 : 1) && Math.abs(p.x) > World.CX - 4.6) { p.dig = 1; p.t = 0; World.puff(p.x, .3, 1.5, '#a87a4a', .5, .8); out.push(p); continue; }
    if (p.w.fx && p.w.id !== 'mole') { special(p); continue; }
    explode(p.x, ev.up || p.y, p.w); if (p.w.id === 'vac') World.suck(p.x, p.y);
    if (p.k === 'seal' && Math.sign(p.x) === (p.o ? -1 : 1) && Math.abs(p.x) > 3) { Gm.D[1 - p.o].sealed = 1; World.word(p.x, p.y + 1.6, 'ОПЛОМБОВАНО', '#ff8a7a'); }
  }
  Gm.projs = out;
  const q0 = out.find((q) => q.o === (Gm.vol.find((v) => v.pl === me()) || Gm.vol[0]).pl.side && q.w !== BOMB && !q.dig); if (q0 && q0.t % 3 === 0) Gm.trail.push({ x: q0.x, y: q0.y });
}
// після кожного пострілу: пожежа їсть стіни, а в останніх раундах витікає газ
function aftermath() {
  for (const pl of Gm.D) {
    if (pl.out) continue; const f = pl.fort, hot = f.map((q, i) => q && q.burn > 0 ? i : -1).filter((i) => i >= 0);
    for (const i of hot) { const q = f[i], c = Math.floor(i / ROWS), r = i % ROWS; q.burn--; for (const [a, b] of [[c, r + 1], [c + 1, r], [c - 1, r]]) { const z = a >= 0 && a < COLS && b < ROWS && f[I(a, b)]; if (z && z.t === 'wood' && !z.burn) { z.burn = 2; break; } if (z && z.t === 'boss') hurtCell(pl, I(a, b), 5); } hurtCell(pl, i, q.t === 'wood' ? 16 : 12); }
    if (hot.length) noise(.4, .12, 3000);
    const b = bossOf(pl); if (roundN() >= 5 && b && b.cell.hp > 1) { b.cell.hp = Math.max(1, b.cell.hp - 7); World.puff(b.x, b.y, 1, '#b7e86a', .5, 1.2); }
  }
}
function runQueue() { // ланцюжок газових вибухів
  for (const q of Gm.queue.slice()) if (--q.t <= 0) { Gm.queue.splice(Gm.queue.indexOf(q), 1); explode(q.x, q.y, { r: q.r, dmg: q.dmg, mul: { boss: .45 } }); World.word(q.x, q.y + 1.2, 'ГАЗ!', '#ff9a1f'); }
}

// ---------- хід бою ----------
function newGame(o) { // o.pl: [{id, name, bot, own}]
  Gm = { simul: !!o.simul, mode: o.mode, mid: o.mid, seed: o.seed, me: o.me, step: -1, phase: 'build', queue: [], projs: [], box: {}, timer: 0, away: 0, dealt: 0, stat: o.pl.map(() => 0), plan: Math.floor(Math.random() * PLANS.length),
    P: o.pl.map((q, i) => ({ i, id: q.id, name: q.name, bot: !!q.bot, own: q.bot ? q.own : i, fort: new Array(COLS * ROWS).fill(null), gold: GOLD0, a: i && o.pl.length === 2 ? 135 : 45, p: 70, w: 'ball', sealed: 0, free: {}, scope: 0, seen: Date.now(), err: o.easy ? .17 : .085, side: 0, tg: -1 })) };
  Rel = { mid: o.mid, box: Gm.box, n: Gm.P.length, sent: {}, dead: false, go: o.go, me: o.me };
  const r = mulberry(o.seed); Gm.hh = 4.4 + r() * 3.4; if (tri()) Gm.hh = Math.min(Gm.hh, 6.2); World.setHill(hill);
  Gm.P.forEach((q) => { q.opp = o.pl.length === 2 ? o.pl[1 - q.i].id : null; }); Gm.opp = o.pl.length === 2 ? o.pl[1 - o.me].id : null;
  setDuo(Gm.P[0], Gm.P[1]);
  for (const pl of Gm.P) pl.fort[I(2, 0)] = mkCell('boss', pl.i !== Gm.me);
  Gm.tut = o.easy && !store('forts_tut') ? 1 : 0; Gm.manual = false; stripKey = ''; pickFort(Math.floor(Math.random() * 3));
  room = joined = null; hideToast(); $('start').classList.remove('on'); $('over').classList.remove('on'); $('hudAll').hidden = false; $('hudAll').classList.toggle('tri', tri()); $('p2').hidden = !tri(); tool = 'brick';
  nextStep();
}
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
function pickFort(k) { const pl = me(); Gm.fortN = k; pl.fort.fill(null); pl.fort[I(2, 0)] = mkCell('boss'); pl.gold = GOLD0; Gm.plan = k; buildPlan(pl, PLANS[k]); }
function rollBonus(pl) { const a = BONUS.filter((q) => (!q.ok || q.ok(pl)) && !(q.human && pl.bot)), o = []; while (o.length < 3 && a.length) o.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return o; }
function takeBonus(q) { if (!Gm || Gm.phase !== 'build' || Gm.picked) return; Gm.picked = true; q.go(me()); SFX.coin(); haptic('medium'); say(`${q.e} ${q.n}!`); if (q.w) me().w = q.w; ui(); }

// ---------- начальники балакають ----------
const TALK = {
  start: ['Тримаємо оборону!', 'Без паніки, я в касці', 'Хто замовляв штурм?', 'Оформіть напад заявкою!'],
  miss: ['Ха! Мимо!', 'Це ти в рибу цілився?', 'Окуляри вдягни!', 'Влучність як у бухгалтерії', 'Дякую за салют!'],
  wall: ['Ей, це казенна стіна!', 'Хто за це платитиме?!', 'Стіна ще на гарантії!', 'Акт про пошкодження мені!'],
  hurt: ['Ай! Я ж на лікарняний піду!', 'Мамо!', 'Я буду скаржитись!', 'По касці не можна!'],
  low: ['Може, домовимось?', 'Я вже пишу заяву…', 'Премію всім, тільки не стріляйте!'],
};
const talkers = [];
function talk(pl, k) { bubble(pl, rnd(TALK[k])); }
function bubble(pl, txt) { if (!pl || pl.out) return; for (const q of talkers) if (q.pl === pl) q.t = Math.min(q.t, .01); const el = document.createElement('div'); el.className = 'talk' + (pl.side ? ' r' : ''); el.textContent = txt; $('tags').appendChild(el); talkers.push({ pl, el, t: 2.6 }); }
function tags(dt) { // бульбашки й сердечка над начальниками
  const show = Gm && Gm.phase !== 'over', f = $('field').clientWidth;
  for (let i = 0; i < 3; i++) { const el = $('tg' + i), pl = show && Gm.P[i], b = pl && !pl.out && pl.side < 2 && !(['build', 'wait'].includes(Gm.phase) && i !== Gm.me) && bossOf(pl); el.hidden = !b; if (!b) continue; const q = World.toScreen(b.x, b.y + .95, 1), h = hpOf(pl), txt = (i === Gm.me ? '👷 ' : '🎯 ') + h; if (el.textContent !== txt) el.textContent = txt; el.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,-100%)`; el.style.background = i === Gm.me ? '#2f7a18' : '#c4261c'; }
  for (let i = talkers.length - 1; i >= 0; i--) { const q = talkers[i]; q.t -= dt; const b = show && q.pl.side < 2 && !q.pl.out && bossOf(q.pl); if (q.t <= 0 || !b) { q.el.remove(); talkers.splice(i, 1); continue; } const z = World.toScreen(b.x, b.y + 1.1, 1); q.el.style.visibility = z.x < -20 || z.x > f + 20 ? 'hidden' : ''; const w = q.el.offsetWidth / 2 + 6; q.el.style.transform = `translate(${Math.max(w, Math.min(f - w, z.x))}px,${Math.max(96, z.y - 26)}px) translate(-50%,-100%)`; q.el.style.opacity = Math.min(1, q.t * 3); }
}

const EMO = [['😂', 'Ха-ха-ха!'], ['😎', 'Дивись і вчись!'], ['😱', 'Ой-ой-ой…'], ['👏', 'Гарний постріл!'], ['🐌', 'Стріляй уже!'], ['☕', 'Програвший несе каву!'], ['🤝', 'Мир? Жартую!'], ['🫡', 'Премію здай сюди!']];
const simul = () => store('forts_simul') === '1' ? 1 : 0;
function drawMode() { document.querySelectorAll('#modes button').forEach((b) => { b.classList.toggle('on', +b.dataset.v === simul()); b.onclick = () => { store('forts_simul', b.dataset.v); SFX.put(); drawMode(); }; }); }
let emoAt = 0;
function sendEmo(k) { if (!Gm || Date.now() - emoAt < 1500) return; emoAt = Date.now(); $('emoBox').hidden = true; bubble(me(), EMO[k][1]); haptic('light'); if (Gm.mode === 'online') net.send('emo', { mid: Gm.mid, k }); else { const b = Gm.P.find((q) => q.bot && !q.out), g = Gm; if (b) setTimeout(() => { if (Gm === g) bubble(b, rnd(['Сам такий!', 'Зараз побачиш!', 'Не відволікай!', 'Ага, розказуй!', 'Я ще не починав!'])); }, 1100); } }

// ---------- перший бій: підказки по ходу справи ----------
const TUT = {
  1: 'Це твоя фортеця, всередині сидить твій начальник 👷. Обери, яка до душі, і тисни «До бою!»',
  2: 'Твоя ціль: начальник суперника 🎯. Потягни пальцем від своєї гармати вгору й уперед',
  3: 'Крапки показують, куди полетить. Підведи їх до 🎯 і тисни «ВОГОНЬ!»',
  4: 'Три цілі: 👷 начальник це перемога, гармата лишить суперника без зброї, жовті труби вибухнуть',
  5: 'Після раунду дають премію. Обери одну з трьох',
  6: 'Можна ще залатати стіни й докупити блоків. Далі сам, успіху!',
};
function tut(n) { if (!Gm || !Gm.tut || Gm.tut >= n + .5) return; Gm.tut = n + .5; $('coachT').textContent = TUT[n]; $('coach').hidden = false; $('banner').classList.remove('on'); $('finger').hidden = n !== 2; if (n === 6) { store('forts_tut', '1'); setTimeout(() => { $('coach').hidden = true; }, 6000); } }
function tutOff() { $('coach').hidden = true; $('finger').hidden = true; }
function wipe() { const w = $('wipe'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); }
function nextStep() {
  Gm.projs = []; Gm.queue = []; Gm.settle = 0; delete Gm.shooter;
  do Gm.step++; while (seq() && kStep() && Gm.P[shooterI()].out);
  for (const q of Gm.P) if (q.out) q.fort.fill(null);
  if (kStep() === 0) {
    if (roundN() >= ROUNDS) return gameOver();
    Gm.phase = 'build'; Gm.timer = roundN() ? BUILD : BUILD1; Gm.sent = false; Gm.picked = !roundN(); Gm.bonus = roundN() ? rollBonus(me().out ? Gm.P[0] : me()) : []; tool = 'brick'; me().scope = 0; tutOff();
    for (const pl of Gm.P) { if (pl.out) continue; if (roundN() && !tri() && hpOf(pl) + 25 < hpOf(Gm.P[1 - pl.i])) { pl.gold += 30; if (pl === me()) setTimeout(() => say('Допомога постраждалим: +30 грн'), 1900); } if (roundN()) pl.gold += INCOME + 12 * pl.fort.filter((q) => q && q.t === 'pipe').length; pl.fort.forEach((q) => { if (q) { q.used = 0; q.fresh = 0; q.burn = 0; } }); }
    if (tri()) { const o = Gm.P.filter((q) => q !== me()); setDuo(me(), o[0].out ? o[1] : o[0]); }
    World.setTrail(null); World.setAim(null); World.setGrid(me().side, !me().out); spyOff(); camFort(me().side);
    say(me().out ? 'Дивись, хто кого' : roundN() === 5 ? 'Витік газу! Начальники слабшають' : roundN() > 1 ? `Тиск росте! Шкода ×${press().toFixed(1)}` : roundN() ? rnd(['Лагодь, поки не бахнуло!', 'Перекур скінчився, латаємо!', 'Гроші прийшли. Витрать із розумом']) : 'Обери свою фортецю!');
    if (roundN()) SFX.coin(); else setTimeout(() => talk(me(), 'start'), 700);
    if (me().out) Gm.picked = true;
    setTimeout(() => { if (Gm && Gm.phase === 'build') tut(roundN() ? 5 : 1); }, 500);
    for (const q of Gm.P) if (q.bot && !q.out && mine(q)) { if (roundN()) { const b = rnd(rollBonus(q)); b.go(q); } botBuild(q); post('fort', { f: enc(q), g: q.gold, fr: q.free }, q.i); }
    if (me().out) { Gm.sent = true; Gm.phase = 'wait'; }
  } else {
    Gm.phase = 'aim'; Gm.timer = AIM; Gm.shots = Gm.P.map(() => null); if (!seq()) return volley();
    Gm.shooter = shooterI(); Gm.wind = windOf(Gm.step); const s = Gm.P[Gm.shooter];
    if (tri()) { if (s.bot && mine(s)) s.tg = rnd(alive().filter((q) => q !== s)).i; setDuo(s, target(s)); wipe(); }
    if (locked(s) || costOf(s, WP[s.w]) > s.gold) s.w = 'ball'; s.p = Math.min(s.p, maxP(s));
    World.setGrid(0, false); spyOff(); camWide();
    say(Gm.shooter === Gm.me ? (s.sealed ? 'Зброю опломбовано: тільки балон' : tri() && alive().length > 2 ? 'Твій постріл! Обери ціль угорі' : 'Твій постріл!') : tri() ? `${s.name} цілиться в ${target(s) === me() ? 'тебе' : target(s).name}` : `Стріляє ${s.name}`);
    if (Gm.shooter === Gm.me) setTimeout(() => { if (canAct()) tut(Gm.tut < 3 ? 2 : 4); }, 1500); else tutOff();
    if (s.bot && mine(s)) setTimeout(botShoot, 800);
    World.setTrail(Gm.shooter === Gm.me ? last[Gm.mid + foe().i] : null);
  }
  ui();
}
function volley() {
  Gm.wind = windOf(Gm.step); for (const s of Gm.P) { if (locked(s) || costOf(s, WP[s.w]) > s.gold) s.w = 'ball'; s.p = Math.min(s.p, maxP(s)); }
  World.setGrid(0, false); spyOff(); camWide(); World.setTrail(last[Gm.mid + foe().i]);
  say(me().sealed ? 'Зброю опломбовано: лише ядра' : kStep() === 1 ? 'Цільтесь! Стріляєте одночасно' : 'Другий залп!');
  setTimeout(() => { if (canAct()) tut(Gm.tut < 3 ? 2 : 4); }, 1300);
  const b = foe(), g = Gm, st = Gm.step; if (b.bot) setTimeout(() => { if (Gm === g && Gm.step === st && Gm.phase === 'aim') { const q = botPlan(b, me()); commit(b, q.a, q.p, q.w); } }, 1600 + Math.random() * 3500);
  ui();
}
function retarget(pl, i) { if (!tri() || !Gm.P[i] || Gm.P[i].out || i === pl.i || pl.tg === i) return; pl.tg = i; setDuo(pl, Gm.P[i]); wipe(); World.setTrail(pl === me() ? last[Gm.mid + i] : null); }
function submitFort() {
  if (Gm.phase !== 'build' || Gm.sent) return; const pl = me(); if (!Gm.picked) { Gm.picked = true; const q = Gm.bonus[0]; q.go(pl); } tutOff();
  if (!gunOf(pl)) { // без гармати нікуди: ставимо самі, якщо є гроші й місце
    const ok = pl.gold >= BL.gun.cost; let best = null; for (let c = 0; c < COLS; c++) for (let r = ROWS - 1; r >= 0; r--) if (pl.fort[I(c, r)]) { if (r + 1 < ROWS && (!best || r > best.r)) best = { c, r }; break; }
    if (ok && best) { pl.fort[I(best.c, best.r + 1)] = mkCell('gun'); pl.gold -= BL.gun.cost; }
  }
  Gm.sent = true; Gm.phase = 'wait'; World.setGrid(0, false);
  post('fort', { f: enc(pl), g: pl.gold, fr: pl.free }, Gm.me); ui();
}
function reveal() { Gm.phase = 'reveal'; Gm.rev = 0; tri() ? camWide() : camFort(1 - Gm.me); say(tri() ? 'Усі готові. До бою!' : roundN() ? 'Суперник підлатався' : `Фортеця: ${foe().name}`); ui(); }
const enc = (pl) => pl.fort.map((q) => q ? [TYPES.indexOf(q.t), q.hp, q.used, q.burn || 0] : 0);
function dec(pl, f) { f.forEach((v, i) => { const q = pl.fort[i]; if (!v) { pl.fort[i] = null; return; } const t = TYPES[v[0]]; if (!q || q.t !== t) pl.fort[i] = mkCell(t, pl.i !== Gm.me); pl.fort[i].hp = v[1]; pl.fort[i].used = v[2]; pl.fort[i].burn = v[3]; }); }
function finishShot() { // підсумок залпу; онлайн його задає перший гравець (на трьох стрілець), решта звіряється
  for (const v of Gm.vol) { const en = Gm.D[1 - v.pl.side], d = Gm.dealtTo[en.i]; v.d = d; v.lost = Gm.hp0[en.i] - hpOf(en); v.gain = Math.round(d / 14); v.pl.gold += v.gain; Gm.stat[v.pl.i] += d; }
  const mv = Gm.vol.find((v) => v.pl === me()), v = mv || Gm.vol[0], en = Gm.D[1 - v.pl.side], lostMe = Gm.hp0[Gm.me] - hpOf(me());
  if (mv) last[Gm.mid + en.i] = Gm.trail;
  for (const q of Gm.vol) { const e = Gm.D[1 - q.pl.side]; if (hpOf(e) <= 0 || e.i !== Gm.me && Gm.mode === 'online' && !seq()) continue; if (q.lost > 0) talk(e, hpOf(e) < 40 ? 'low' : 'hurt'); else if (q.d > 20) { if (Math.random() < .5) talk(e, 'wall'); } else if (q.d < 1) talk(e, 'miss'); }
  if (Gm.gunner) { say(Gm.gunner === me() ? 'Твою гармату збито! Поки що лише рогатка' : 'Гармату збито! У суперника лише рогатка'); haptic('heavy'); }
  else if (Gm.brokeOf[en.i] >= 5) { say(`ОБВАЛ! Знесено блоків: ${Gm.brokeOf[en.i]}` + (mv ? `, +${v.gain} грн` : '')); haptic('heavy'); }
  else if (mv && v.d > 0) say(v.lost > 0 ? `Дістав! −${v.lost} начальнику, +${v.gain} грн` : `Стіни тріщать! +${v.gain} грн`);
  else if (lostMe > 0) say(`Твого начальника дістали: −${lostMe}`); else if (mv && !$('banner').classList.contains('on')) say(rnd(['Мимо, як премія', 'Вітер підвів', 'Майже!']));
  const judge = seq() ? Gm.vol[0].pl : Gm.P[0]; Gm.judge = judge.i;
  if (Gm.mode === 'online') { if (mine(judge)) post('res', { f: Gm.P.map(enc), g: Gm.P.map((q) => q.gold), sl: Gm.P.map((q) => q.sealed), st: Gm.stat }, judge.i); else { Gm.phase = 'hold'; Gm.holdAt = Date.now(); ui(); return; } }
  const g = Gm; Gm.phase = 'pause'; setTimeout(() => { if (Gm === g && g.phase === 'pause') afterShot(); }, 900);
}
function hpOf(q) { const z = bossOf(q); return z && !q.out ? Math.max(0, z.cell.hp) : 0; }
function knock(q) { if (q.out) return; q.out = Gm.step + 1; const b = bossOf(q); if (!b || q.side > 1) return; b.cell.away = 1; Gm.slow = 1.1; World.eject(b.x, b.y, q.side ? 1 : -1, q.i !== Gm.me); World.word(b.x + (q.side ? -1.5 : 1.5), b.y + 3.4, 'ЗВІЛЬНЕНО!', '#ffcb2e'); tone(300, 1700, .9, 'triangle', .1); for (let i = 0; i < 4; i++) setTimeout(() => { World.boom(b.x + (Math.random() - .5) * 2, b.y + Math.random() * 2, 1.2); SFX.boom(1); }, i * 220); }
function afterShot() {
  for (const q of Gm.P) if (!q.out && hpOf(q) <= 0) { if (tri()) say(q === me() ? 'Твого начальника дістали!' : `${q.name} вибув!`); knock(q); }
  if (alive().length < 2 || (Gm.mode === 'bot' && me().out)) return gameOver();
  if (Gm.P.some((q) => q.out === Gm.step + 1)) { const g = Gm; Gm.phase = 'pause'; setTimeout(() => { if (Gm === g && g.phase === 'pause') nextStep(); }, 1500); ui(); return; }
  nextStep();
}
function leaveGame(q) { // гравець пішов посеред бою на трьох: решта грає далі
  if (!q || q.out) return; for (const z of Gm.P) if (z.own === q.i && !z.out) { knock(z); z.gone = 1; } say(`${q.name} втік з поля бою`);
  if (alive().length < 2 || me().out && !alive().some((z) => !z.bot)) return gameOver('fled');
  const s = Gm.shooter !== undefined && Gm.P[Gm.shooter]; if (Gm.phase === 'aim' && (s.out || target(s) !== Gm.D[1])) { if (s.out) nextStep(); else { s.tg = -1; setDuo(s, target(s)); } } ui();
}
function gameOver(reason) {
  if (!Gm || Gm.phase === 'over') return; Gm.phase = 'over'; $('link').hidden = true; tutOff(); if (Gm.mode === 'bot') store('forts_n', +(store('forts_n') || 0) + 1); World.setGrid(0, false); World.setAim(null); World.setTrail(null); if (reason && Rel) Rel.dead = true;
  const late = reason === 'late', fled = reason === 'fled', rank = Gm.P.slice().sort((a, b) => (a.gone || 0) - (b.gone || 0) || ((a.out || 1e9) === (b.out || 1e9) ? hpOf(b) - hpOf(a) || Gm.stat[b.i] - Gm.stat[a.i] : (b.out || 1e9) - (a.out || 1e9))), place = rank.indexOf(me());
  const same = (a, b) => (a.out || 0) === (b.out || 0) && hpOf(a) === hpOf(b) && Gm.stat[a.i] === Gm.stat[b.i], win = !late && ((fled && !me().out) || place === 0), draw = !reason && !tri() && same(...rank), o = tri() ? rank[win ? 1 : 0] : foe();
  $('overT').textContent = late ? 'Зв\'язок пропав' : fled && !tri() ? `${o.name} втік з фортеці. Перемога!` : draw ? 'Нічия' : !tri() && !reason && !hpOf(Gm.P[0]) && !hpOf(Gm.P[1]) ? (win ? 'Вилетіли обидва! Але ти наламав більше' : 'Вилетіли обидва! Суперник наламав більше') : win ? (tri() ? 'Ти останній з цілою ГРП. Перемога!' : 'ГРП взято! Перемога!') : tri() ? `Переміг ${rank[0].name}` : 'Твою ГРП узяли штурмом';
  const pts = Gm.mode === 'online' ? (late ? 0 : draw ? 1 : win ? 3 : tri() && place === 1 ? 1 : 0) : win ? Gm.P.length - 1 : 0;
  let h2h = ''; if (Gm.mode === 'online' && !tri() && !late && o.id[0] === 'u') { let H = {}; try { H = JSON.parse(store('forts_h2h') || '{}'); } catch (e) {} const k = o.id.split('-')[0], v = H[k] || [0, 0]; if (!draw) v[win ? 0 : 1]++; H[k] = v; store('forts_h2h', JSON.stringify(H)); h2h = `<div class="vs"><small>Рахунок між вами</small>${v[0]} : ${v[1]}</div>`; }
  $('again').textContent = Gm.mode === 'online' && !tri() ? (win ? 'Дати реванш' : 'Реванш!') : 'Ще раз';
  $('overS').innerHTML = h2h + rank.map((q, i) => `<div class="l"><span>${tri() ? ['🥇', '🥈', '🥉'][i] + ' ' : ''}${esc(q.name)}</span><b>${q.gone ? 'втік' : hpOf(q) + '%'}</b></div>`).join('') + `<div class="l"><span>Наламав у суперників</span><b>${Math.round(Gm.stat[Gm.me])}</b></div><div class="l"><span>Рейтинг</span><b>${pts ? '+' + pts : 'без очок'}</b></div>`;
  const lose = win ? o : me(); if (lose.side < 2) camFort(lose.side); win ? SFX.win() : SFX.lose(); ui(); if (!reason && !draw && !lose.out) knock(lose);
  const g = Gm; setTimeout(() => { if (Gm === g) $('over').classList.add('on'); }, 2600);
  $('topEnd').className = ''; $('topEnd').innerHTML = '';
  Rating.submit('forts', pts).then((r) => { if (r && r.top && r.top.length) { Rating.render($('topEnd'), r, '🏆 Рейтинг штурму'); menuTop(r); } else if (pts && r && r.error) { $('topEnd').className = 'top'; $('topEnd').innerHTML = `<div class="empty">Очки не записались: ${esc(r.error)}</div>`; } });
}
function menuTop(r) { Rating.render($('topStart'), r, '🏆 Рейтинг · онлайн 3, Дуденко 1', 10); }

// ---------- будівництво ----------
const cellFree = (pl, c, r) => !pl.fort[I(c, r)];
function canPlace(pl, c, r, t) {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false; const i = I(c, r), q = pl.fort[i];
  if (q) return false; if (t === 'boss') { const f = pl.fort.slice(), b = f.findIndex((z) => z && z.t === 'boss'); f[b] = null; f[i] = pl.fort[b]; return supported(f)(i) && f.every((z, k) => !z || supported(f)(k)); }
  if (pl.gold < BL[t].cost) return false; const f = pl.fort.slice(); f[i] = { t }; return supported(f)(i);
}
const fixCost = (q) => Math.max(1, Math.ceil(BL[q.t].cost * .6 * (1 - q.hp / q.max)));
function place(pl, c, r, t) {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false; const i = I(c, r), q = pl.fort[i];
  if (t === 'del') {
    if (!q || q.t === 'boss') return false; const f = pl.fort.slice(); f[i] = null; const ok = supported(f); if (f.some((z, k) => z && !ok(k))) { say('На цьому блоці все тримається'); return false; }
    pl.gold += q.fresh ? BL[q.t].cost : Math.floor(BL[q.t].cost * .5 * q.hp / q.max); pl.fort[i] = null; return true;
  }
  if (q) { if (q.t !== 'boss' && q.hp < q.max && pl.gold >= fixCost(q)) { pl.gold -= fixCost(q); q.hp = q.max; return true; } return false; }
  if (!canPlace(pl, c, r, t)) return false;
  if (t === 'boss') { const b = bossOf(pl); pl.fort[i] = b.cell; pl.fort[b.i] = null; b.cell.vy = r + .5; return true; }
  pl.gold -= BL[t].cost; pl.fort[i] = mkCell(t); pl.fort[i].fresh = 1; return true;
}
function fixAll(pl) { let n = 0; pl.fort.map((q, i) => [q, i]).filter(([q]) => q && q.t !== 'boss' && q.hp < q.max).sort((a, b) => (b[0].t === 'gun') - (a[0].t === 'gun') || fixCost(a[0]) - fixCost(b[0])).forEach(([q]) => { if (pl.gold >= fixCost(q)) { pl.gold -= fixCost(q); q.hp = q.max; n++; } }); return n; }
function buildPlan(pl, plan) {
  const rows = plan.slice().reverse(); let n = 0; const b = [];
  rows.forEach((l, r) => [...l].forEach((ch, c) => { if (KEYS[ch] === 'boss') b.push([c, r]); }));
  const cur = bossOf(pl), [bc, br] = b[0];
  // начальник спершу лишається внизу, а коли є опора, переходить на своє місце
  const put = (skip) => rows.forEach((l, r) => [...l].forEach((ch, c) => { const t = KEYS[ch]; if (!t || t === 'boss' || (skip && c === cur.c && r === cur.r) || !cellFree(pl, c, r)) return; if (pl.gold - (t !== 'gun' && !gunOf(pl) ? 30 : 0) >= BL[t].cost && place(pl, c, r, t)) n++; }));
  const mv = () => { const z = bossOf(pl); if ((z.c !== bc || z.r !== br) && place(pl, bc, br, 'boss')) n++; };
  mv(); put(true); mv(); put(false); return n;
}
function botBuild(pl) {
  const n = roundN(); if (n === 0) pl.bplan = Math.floor(Math.random() * PLANS.length);
  if (n && gunOf(pl)) pl.keep = Math.min(pl.gold * .4, 26); else pl.keep = 0;
  pl.gold -= pl.keep; if (n) fixAll(pl); buildPlan(pl, PLANS[pl.bplan]); if (!gunOf(pl) && pl.gold >= 30) for (let r = 0; r < ROWS && !gunOf(pl); r++) for (let c = 0; c < COLS; c++) if (!pl.fort[I(c, r)] && r && pl.fort[I(c, r - 1)] && place(pl, c, r, 'gun')) break;
  pl.gold = Math.floor(pl.gold + pl.keep);
}

// ---------- Дуденко стріляє ----------
function simShot(o, a, p, wid) { const s = launch(o, a, p, wid === 'clips' ? 'ball' : wid)[0]; for (let i = 0; i < 700; i++) { const e = stepShot(s, Gm.wind, true); if (e) return e.hit ? s : null; } return null; }
function bestAim(o, wid, tgt) {
  let best = null, bd = 1e9; const L = o === 1;
  for (let a = 12; a <= 82; a += wid === 'stamp' ? 2 : 3) for (let p = wid === 'stamp' ? 60 : 45; p <= maxP(Gm.D[o]); p += 2) { const s = simShot(o, L ? 180 - a : a, p, wid); if (!s) continue; const d = Math.hypot(s.x - tgt.x, (s.y - tgt.y) * 1.1) + a * .004; if (d < bd) { bd = d; best = { a: L ? 180 - a : a, p }; } }
  return best || { a: L ? 130 : 50, p: 80 };
}
function botPlan(pl, en) {
  const opts = WEAPONS.filter((w) => w.cost && costOf(pl, w) <= pl.gold && !(w.id === 'rust' && !en.fort.some((q) => q && (q.t === 'steel' || q.t === 'dome')))), w = locked(pl) || !opts.length || Math.random() < .35 ? 'ball' : rnd(opts).id;
  const b = bossOf(en), pipes = en.fort.map((q, i) => q && q.t === 'pipe' ? { x: cellX(en.side, Math.floor(i / ROWS)), y: i % ROWS + .5 } : null).filter(Boolean), eg = gunOf(en), gun = eg && { x: cellX(en.side, eg.c), y: eg.r + .5 };
  const t = w === 'hook' && gun ? gun : pipes.length && Math.random() < .3 ? rnd(pipes) : gun && Math.random() < .2 ? gun : b;
  const q = bestAim(pl.side, w === 'drill' || w === 'drone' ? 'ball' : w, t), e = pl.err; pl.err = Math.max(.03, pl.err * .9); pl.w = w;
  return { w, a: Math.round(q.a + (Math.random() - .5) * 60 * e), p: Math.round(Math.max(30, Math.min(maxP(pl), q.p * (1 + (Math.random() - .5) * 1.6 * e)))) };
}
function botShoot() {
  if (!Gm || Gm.phase !== 'aim' || !Gm.P[Gm.shooter].bot) return; const pl = Gm.P[Gm.shooter], { a, p, w } = botPlan(pl, Gm.D[1 - pl.side]), a0 = pl.a, p0 = pl.p, g = Gm; let k = 0;
  const iv = setInterval(() => { if (Gm !== g || Gm.phase !== 'aim') return clearInterval(iv); k++; pl.a = a0 + (a - a0) * k / 14; pl.p = p0 + (p - p0) * k / 14; if (k >= 14) { clearInterval(iv); pl.a = a; pl.p = p; setTimeout(() => { if (Gm === g && Gm.phase === 'aim' && Gm.P[Gm.shooter] === pl) { post('fire', { a, p, w, tg: Gm.D[1 - pl.side].i }, pl.i); doFire(a, p, w); } }, 250); } }, 40);
}

// ---------- мережа ----------
const lobby = new Map(), asked = new Set(); let invite = null, pendingInv = null, room = null, joined = null;
// усі ходи бою лежать у box[крок][гравець]; чого комусь бракує, досилає автор або той, хто це бачив
function put(m) { const d = m.d, s = Gm.box[d.s] = Gm.box[d.s] || {}; (s[d.i] = s[d.i] || [])[d.k] = m; }
function post(t, d, i) { if (Gm.mode !== 'online') return; const L = (Gm.box[Gm.step] || {})[i] || [], m = { t, d: { ...d, mid: Gm.mid, s: Gm.step, i, k: L.length } }; put(m); Rel.sent[i] = Date.now(); net.send(t, m.d); }
const count = (L) => { let n = 0; while (L && L[n]) n++; return n; }, boxOf = (i) => (Gm.box[Gm.step] || {})[i] || [];
const goMsg = () => Rel.go && net.send('go', Rel.go);
function startGo(d) { const k = d.pl.findIndex((q) => q[0] === net.me.id); if (k < 0 || (Gm && Gm.mid === d.mid)) return; newGame({ mode: 'online', mid: d.mid, seed: d.seed, me: k, pl: d.pl.map((q) => ({ id: q[0], name: q[1], bot: q[2], own: q[3] })) }); }
function onMsg(m) {
  const d = m.d || {}, from = Gm && Gm.mode === 'online' && Gm.P.find((q) => q.id === m.f);
  if (from && !(m.t === 'bye' && d.x)) { from.seen = Date.now(); Gm.away = 0; from.bye = m.t === 'bye'; }
  if (m.t === 'lob') {
    if (Gm && Gm.mode === 'online' && Gm.phase !== 'over' && !from && m.f[0] === 'u') { const q = Gm.P.find((z) => z.i !== Gm.me && !z.bot && !z.out && z.wait && z.id.split('-')[0] === m.f.split('-')[0]); if (q) dropped(q); }
    lobby.set(m.f, { name: d.n, busy: d.b, last: performance.now() }); drawLobby(); return;
  }
  if (m.t === 'bye') { lobby.delete(m.f); if (room) { room.pl = room.pl.filter((q) => q[0] !== m.f); drawRoom(); } drawLobby(); return; }
  if (d.to && d.to !== net.me.id) return;
  if (m.t === 'room') return onRoom(m, d);
  if (m.t === 'join') { if (Rel && Rel.go && Rel.mid === d.mid) return goMsg(); if (room && room.mid === d.mid && room.pl.length < 3 && !room.pl.some((q) => q[0] === m.f)) { room.pl.push([m.f, d.n]); tone(660, 880, .2, 'triangle', .1); haptic('medium'); if (room.pl.length === 3) return launchRoom(); drawRoom(); sendRoom(); } return; }
  if (m.t === 'unjoin') { if (room && room.mid === d.mid) { room.pl = room.pl.filter((q) => q[0] !== m.f); drawRoom(); } return; }
  if (m.t === 'go') { rooms.delete(d.mid); if (asking === d.mid && !joined) { asking = null; hideToast(); } if (joined && joined.mid === d.mid) startGo(d); return; }
  if (m.t === 'can') { if (invite && invite.mid === d.mid) { invite = null; hideToast(); } if (joined && joined.mid === d.mid) { joined = null; toast('Бій на трьох скасовано', [['Ок', '#8a6b48']]); } return; }
  if (m.t === 'inv') {
    if (pendingInv && pendingInv.to === m.f) { if (net.me.id < m.f) return sendInv(); invite = { from: m.f, name: d.n, mid: d.mid, seed: d.seed, sm: d.sm }; hideToast(); return accept(); }
    if (Gm && Gm.mid === d.mid) { net.send('acc', { to: m.f, mid: d.mid, n: net.me.name }); return; }
    if ((Gm && Gm.phase !== 'over') || room || joined) { net.send('dec', { to: m.f, mid: d.mid, busy: 1 }); return; }
    invite = { from: m.f, name: d.n, mid: d.mid, seed: d.seed, sm: d.sm };
    toast(`${esc(d.n)} іде на штурм твоєї ГРП!${d.sm ? '<br><small>Режим: стріляєте одночасно</small>' : ''}`, [['Прийняти', '#4fae32', accept], ['Не зараз', '#8a6b48', () => { net.send('dec', { to: invite.from, mid: invite.mid }); invite = null; }]]); haptic('heavy'); tone(660, 880, .2, 'triangle', .1); return;
  }
  if (m.t === 'st') { onStatus(m, d); if (!(pendingInv && d.mid === pendingInv.mid)) return; }
  if ((m.t === 'acc' || m.t === 'st') && pendingInv && d.mid === pendingInv.mid) { hideToast(); const s = pendingInv.seed, sm = pendingInv.sm; pendingInv = null; newGame({ simul: sm, mode: 'online', mid: d.mid, seed: s, me: 0, pl: [{ id: net.me.id, name: net.me.name }, { id: m.f, name: (m.t === 'acc' ? d.n : (net.peers.get(m.f) || {}).name) || 'Колега' }] }); return; }
  if (m.t === 'dec' && pendingInv && d.mid === pendingInv.mid) { pendingInv = null; toast(d.busy ? 'Колега зараз у бою, спробуй пізніше' : 'Колега відмовився', [['Ок', '#8a6b48']]); return; }
  if (!Gm || Gm.mode !== 'online' || d.mid !== Gm.mid) return;
  if (m.t === 'emo') { if (from && EMO[d.k]) { bubble(from, EMO[d.k][1]); tone(500, 800, .12, 'triangle', .07); haptic('light'); } return; }
  if (m.t === 'aim') { const o = Gm.P[d.i]; if (o && !mine(o) && Gm.phase === 'aim' && Gm.shooter === d.i) { o.a = d.a; o.p = d.p; o.w = d.w; if (d.tg !== undefined) retarget(o, d.tg); ui(); } return; }
  if (Gm.phase === 'over') { if (['fort', 'fire', 'res'].includes(m.t)) put(m); return; }
  if (m.t === 'leave') { if (from) dropped(from); return; }
  if (m.t === 'end') { if (tri()) { if (d.out) gameOver('late'); else if (from) dropped(from); return; } if (Gm.step || Gm.sent) return gameOver('late'); toMenu(); toast('Виклик уже застарів, виклич ще раз', [['Ок', '#8a6b48']]); return; }
  if (['fort', 'fire', 'res'].includes(m.t)) put(m);
}
function dropped(q) { if (!Gm || Gm.phase === 'over' || q.i === Gm.me) return; tri() ? leaveGame(q) : gameOver('fled'); }
function onStatus(m, d) {
  if ((pendingInv && d.mid === pendingInv.mid) || (joined && joined.mid === d.mid) || (room && room.mid === d.mid)) return;
  if (!Rel || Rel.mid !== d.mid || Rel.dead) { net.send('end', { mid: d.mid, to: m.f }); return; }
  if (Rel.n > 2 && Gm && Gm.mid === d.mid && Gm.P[d.i] && Gm.P[d.i].gone) { net.send('end', { mid: d.mid, to: m.f, out: 1 }); return; }
  const s = Rel.box[d.s]; if (!s) return;
  for (const i in s) { const L = s[i], n = d.n[i] || 0; if (n >= count(L) || i == d.i) continue; const own = +i === Rel.me || (Gm && Gm.P[i] && Gm.P[i].own === Rel.me); if (Date.now() - (Rel.sent[i] || 0) < (own ? 1200 : 3500)) continue; Rel.sent[i] = Date.now(); for (const q of L.slice(n, count(L))) net.send(q.t, { ...q.d, to: m.f }); }
}
// ---------- кімната на трьох ----------
function sendRoom() { net.send('room', { mid: room.mid, n: net.me.name, pl: room.pl }); room.at = Date.now(); }
function openRoom() { if (!net || net.status !== 'online') { toast('Немає зв\'язку з сервером', [['Ок', '#8a6b48']]); return; } audio(); const r = [...rooms.values()][0]; if (r) return joinRoom(r.mid, r.host, r.name); room = { mid: net.me.id + ':r' + Date.now(), pl: [[net.me.id, net.me.name]] }; sendRoom(); drawRoom(); }
function drawRoom() {
  if (!room) return; const n = room.pl.length, b = []; if (n === 2) b.push(['Почати, третім Дуденко', '#4fae32', () => launchRoom()]); b.push(['Скасувати', '#8a6b48', () => { net.send('can', { mid: room.mid }); room = null; }]);
  toast(`Бій на трьох · ${n}/3<br><small>${room.pl.map((q) => esc(q[1])).join(', ')}<br>Колеги бачать запрошення, щойно відкриють гру</small>`, b);
}
function launchRoom() {
  const pl = room.pl.map((q, i) => [q[0], q[1], 0, i]); while (pl.length < 3) pl.push(['bot', 'Дуденко', 1, 0]); const d = { mid: room.mid, seed: Math.floor(Math.random() * 1e9), pl };
  newGame({ mode: 'online', mid: d.mid, seed: d.seed, me: 0, go: d, pl: pl.map((q) => ({ id: q[0], name: q[1], bot: q[2], own: q[3] })) }); goMsg(); setTimeout(goMsg, 900); setTimeout(goMsg, 2500);
}
const rooms = new Map(); let asking = null; // показане запрошення зникає разом з кімнатою
function onRoom(m, d) {
  if (Gm && Gm.phase !== 'over') return; rooms.set(d.mid, { mid: d.mid, host: m.f, name: d.n, n: d.pl.length, last: Date.now() });
  if (joined && joined.mid === d.mid) { joined.at = Date.now(); joined.in = d.pl.some((q) => q[0] === net.me.id); toast(`Бій на трьох · ${d.pl.length}/3<br><small>${d.pl.map((q) => esc(q[1])).join(', ')}</small>`, [['Вийти', '#8a6b48', () => { net.send('unjoin', { to: joined.host, mid: joined.mid }); joined = null; }]]); }
  else if (room && room.pl.length === 1 && d.pl.length < 3 && m.f < net.me.id) { room = null; joinRoom(d.mid, m.f, d.n); } // двоє відкрили одночасно: зливаємось в одну
  else if (!room && !joined && !invite && !pendingInv && d.pl.length < 3 && !asked.has(d.mid)) { asked.add(d.mid); asking = d.mid; toast(`${esc(d.n)} збирає бій на трьох!`, [['Іду!', '#4fae32', () => joinRoom(d.mid, m.f, d.n)], ['Не зараз', '#8a6b48']]); haptic('heavy'); tone(660, 880, .2, 'triangle', .1); }
  drawLobby();
}
function joinRoom(mid, host, name) { audio(); if (Gm) toMenu(); joined = { mid, host, at: Date.now() }; asked.add(mid); net.send('join', { to: host, mid, n: net.me.name }); toast(`Заходжу в бій: ${esc(name)}…`, [['Вийти', '#8a6b48', () => { joined = null; }]]); }
setInterval(() => {
  const now = Date.now(); for (const [k, r] of rooms) if (now - r.last > 5000) { rooms.delete(k); if (asking === k && !joined && !room) hideToast(); if (asking === k) asking = null; drawLobby(); }
  if (room && now - room.at > 1400) sendRoom();
  if (joined) { if (!joined.in || now - joined.at > 3000) net.send('join', { to: joined.host, mid: joined.mid, n: net.me.name }); if (now - joined.at > 12000) { joined = null; toast('Кімнату закрито', [['Ок', '#8a6b48']]); } }
}, 1500);
let tickAt = Date.now();
setInterval(() => {
  const now = Date.now(), gap = now - tickAt; tickAt = now;
  if (!Gm || Gm.mode !== 'online' || Gm.phase === 'over') { $('link').hidden = true; return; }
  const live = net.live(), them = Gm.P.filter((q) => q.i !== Gm.me && !q.bot && !q.gone); if (!live || gap > 3000) { Gm.away += gap; for (const q of them) q.seen = Math.min(now, q.seen + gap); } if (Gm.away > 90000) return gameOver('late');
  let txt = '', hold = !live; const sh = Gm.shooter !== undefined ? Gm.P[Gm.shooter].own : -1;
  for (const q of them) {
    const quiet = now - q.seen, left = Math.ceil(((q.bye ? 20000 : 60000) - quiet) / 1000); if (left <= 0) { dropped(q); if (!Gm || Gm.phase === 'over') return; continue; }
    q.wait = quiet > 7000 || !!q.bye; if (q.wait && !q.out && (!tri() || sh === q.i || Gm.phase === 'wait')) { hold = true; txt = `📡 ${q.name} без зв'язку. Чекаю ще ${left} с`; }
  }
  Gm.wait = hold; if (!live) txt = '📡 У тебе зник зв\'язок, відновлюю… Бій не пропаде'; $('link').hidden = !txt; if (txt) $('link').textContent = txt;
  if (live && now - (Gm.stAt || 0) > 1900) { Gm.stAt = now; net.send('st', { mid: Gm.mid, s: Gm.step, i: Gm.me, n: Gm.P.map((q) => count(boxOf(q.i))) }); }
}, 1000);
function inboxStep() {
  if (Gm.mode !== 'online') { if (Gm.phase === 'wait') reveal(); return; }
  if (Gm.phase === 'wait') { const w = Gm.P.filter((q) => !q.out && !mine(q)); if (w.every((q) => boxOf(q.i)[0])) { for (const q of w) { const d = boxOf(q.i)[0].d; dec(q, d.f); q.gold = d.g; q.free = { ...(d.fr || {}) }; } reveal(); } return; }
  if (!seq()) {
    const o = foe(), q = boxOf(o.i);
    if (Gm.phase === 'aim' && q[0] && !Gm.shots[o.i]) { const d = q[0].d; commit(o, d.a, d.p, d.w); }
    else if (Gm.phase === 'hold' && boxOf(0)[1]) { const d = boxOf(0)[1].d; Gm.P.forEach((pl, i) => { dec(pl, d.f[i]); pl.gold = d.g[i]; pl.sealed = d.sl[i]; }); Gm.stat = d.st; const g = Gm; Gm.phase = 'pause'; setTimeout(() => { if (Gm === g && g.phase === 'pause') afterShot(); }, 700); }
    return;
  }
  if (Gm.shooter === undefined) return; const s = Gm.P[Gm.shooter], q = boxOf(s.i); if (mine(s)) return;
  if (Gm.phase === 'aim' && q[0]) { const d = q[0].d; s.w = d.w; if (tri()) { s.tg = d.tg; if (Gm.D[1].i !== d.tg) setDuo(s, Gm.P[d.tg]); } doFire(d.a, d.p, d.w); }
  else if (Gm.phase === 'hold') { if (q[1]) { const d = q[1].d; Gm.P.forEach((pl, i) => { if (!pl.out) dec(pl, d.f[i]); pl.gold = d.g[i]; pl.sealed = d.sl[i]; }); Gm.stat = d.st; afterShot(); } else if (s.out) afterShot(); }
}
function drawLobby() {
  const el = $('lobby'); if (!net || net.status !== 'online') { el.innerHTML = '<h3>Онлайн недоступний</h3><div class="empty">Немає зв\'язку. Можна штурмувати Дуденка.</div>'; return; }
  const now = performance.now(); for (const [id, p] of lobby) if (now - p.last > 9000 || !net.peers.has(id)) lobby.delete(id);
  el.innerHTML = '<h3>● Онлайн у службі</h3>' + ([...rooms.values()].filter((q) => q.n < 3).map((q) => `<div class="p"><span>${esc(q.name)}: бій на трьох ${q.n}/3</span><button data-r="${esc(q.mid)}">Зайти</button></div>`).join('') + [...lobby.entries()].map(([id, p]) => `<div class="p"><span>${esc(p.name)}</span>${p.busy ? '<span class="busy">у бою…</span>' : `<button data-id="${esc(id)}" data-n="${esc(p.name)}">Викликати</button>`}</div>`).join('') || '<div class="empty">Поки нікого. Поклич колегу або грай з Дуденком.</div>');
  el.querySelectorAll('button').forEach((b) => b.onclick = () => { audio(); const q = rooms.get(b.dataset.r); q ? joinRoom(q.mid, q.host, q.name) : challenge(b.dataset.id, b.dataset.n); });
}
function sendInv() { net.send('inv', { to: pendingInv.to, n: net.me.name, mid: pendingInv.mid, seed: pendingInv.seed, sm: pendingInv.sm }); }
function challenge(id, name) {
  if (!lobby.has(id)) { toast(`${esc(name)} вже вийшов з гри`, [['Ок', '#8a6b48']]); return; }
  if (invite && invite.from === id) { hideToast(); accept(); return; }
  const mid = net.me.id + ':' + Date.now(); pendingInv = { to: id, mid, seed: Math.floor(Math.random() * 1e9), sm: simul() }; sendInv();
  toast(`Чекаю, поки ${esc(name)} прийме виклик…`, [['Скасувати', '#8a6b48', () => { if (pendingInv) net.send('can', { to: id, mid }); pendingInv = null; }]]);
  setTimeout(() => { if (pendingInv && pendingInv.mid === mid) { net.send('can', { to: id, mid }); pendingInv = null; toast(`${esc(name)} не відповів`, [['Ок', '#8a6b48']]); } }, 30000);
}
function accept() {
  const iv = invite; invite = null; pendingInv = null; if (!iv) { toast('Виклик уже скасовано', [['Ок', '#8a6b48']]); return; }
  net.send('acc', { to: iv.from, mid: iv.mid, n: net.me.name }); newGame({ simul: iv.sm, mode: 'online', mid: iv.mid, seed: iv.seed, me: 1, pl: [{ id: iv.from, name: iv.name }, { id: net.me.id, name: net.me.name }] });
}
function toast(html, btns) { $('toastT').innerHTML = html; const b = $('toastB'); b.innerHTML = ''; for (const [t, col, fn] of btns) { const x = document.createElement('button'); x.textContent = t; x.style.background = col; x.onclick = () => { hideToast(); fn && fn(); }; b.appendChild(x); } $('toast').classList.add('on'); }
function hideToast() { $('toast').classList.remove('on'); }

// ---------- камера й інтерфейс ----------
let spying = 0;
const aspect = () => { const f = $('field'); return f.clientWidth / Math.max(1, f.clientHeight); };
function camFort(side) { const w = Math.max(9.6, 9.8 * aspect()); World.focus({ x: (side ? 1 : -1) * World.CX, y: 3.3, w, tilt: .16, yaw: 0 }); }
function camWide() { const w = Math.max(24.2, 14.5 * aspect()); World.focus({ x: 0, y: Math.min(8.5, 2.3 + w / aspect() * .17), w, tilt: .17, yaw: 0 }); }
function spyOff() { spying = 0; $('spy').textContent = '🔭 Оглянути'; }
$('spy').onclick = () => { if (!Gm) return; spying = (spying + 1) % 3; if (spying === 1) { camFort(1 - me().side % 2); $('spy').textContent = '🔭 Чужа'; } else if (spying === 2) { Gm.phase === 'build' ? camWide() : camFort(me().side % 2); $('spy').textContent = Gm.phase === 'build' ? '🔭 Усе' : '🔭 Своя'; } else { Gm.phase === 'build' ? camFort(me().side) : camWide(); spyOff(); } };
let sayT = 0; function say(t) { if (!$('coach').hidden) $('coach').hidden = true; $('banner').textContent = t; $('banner').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('banner').classList.remove('on'), 2300); }
const SVG = {
  wood: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="5.4" rx="1.4" fill="#d08a45"/><rect x="2" y="9.3" width="20" height="5.4" rx="1.4" fill="#b87334"/><rect x="2" y="15.6" width="20" height="5.4" rx="1.4" fill="#dc9850"/></svg>',
  brick: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="18" rx="2" fill="#8d7f6d"/><g fill="#d8c9ac"><rect x="3" y="4" width="8.4" height="4.7" rx="1"/><rect x="12.6" y="4" width="8.4" height="4.7" rx="1"/><rect x="3" y="9.7" width="4" height="4.7" rx="1"/><rect x="8" y="9.7" width="8.2" height="4.7" rx="1"/><rect x="17.2" y="9.7" width="3.8" height="4.7" rx="1"/><rect x="3" y="15.4" width="8.4" height="4.7" rx="1"/><rect x="12.6" y="15.4" width="8.4" height="4.7" rx="1"/></g></svg>',
  steel: '<svg viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="2" fill="#93a8bb" stroke="#4e6172" stroke-width="2"/><path d="M5 5l14 14M19 5L5 19" stroke="#5f7488" stroke-width="2.4"/><circle cx="12" cy="12" r="2.2" fill="#d6e2ec"/></svg>',
  pipe: '<svg viewBox="0 0 24 24"><rect x="7.5" y="2" width="9" height="20" fill="#ffc61a"/><rect x="5" y="2" width="14" height="3.6" rx="1" fill="#c98f00"/><rect x="5" y="18.4" width="14" height="3.6" rx="1" fill="#c98f00"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="#e2352b" stroke-width="2.2"/></svg>',
  gun: '<svg viewBox="0 0 24 24"><g transform="rotate(-32 10 13)"><rect x="6" y="9" width="16" height="7" rx="2" fill="#3d4a58"/><rect x="19.5" y="8" width="3" height="9" rx="1" fill="#ffcb2e"/><circle cx="7" cy="12.5" r="4" fill="#3d4a58"/></g><circle cx="8" cy="18" r="4.4" fill="#7a5433"/><circle cx="8" cy="18" r="1.7" fill="#ffcb2e"/></svg>',
  dome: '<svg viewBox="0 0 24 24"><path d="M3 6a10 10 0 0 0 15 11z" fill="#eef3f7" stroke="#5f7488" stroke-width="1.6"/><path d="M11 11l7-7" stroke="#5f7488" stroke-width="1.8"/><circle cx="18.4" cy="4" r="2.2" fill="#e2352b"/><path d="M8 22l3-6 4 6z" fill="#5f7488"/></svg>',
};
const COL = { W: '#c27c3a', B: '#cfc0a2', S: '#7e94a8', P: '#ffc61a', G: '#3d4a58', D: '#eef3f7', O: '#ff8a2a' };
const miniFort = (pl) => { const n = pl.length; return `<svg viewBox="0 0 74 64">` + pl.map((l, r) => [...l].map((ch, c) => COL[ch] ? ch === 'O' ? `<circle cx="${c * 10 + 7}" cy="${64 - (n - r) * 10 + 4.5}" r="4.3" fill="#ffd21f" stroke="#7a4a00" stroke-width="1.3"/>` : ch === 'G' ? `<path d="M${c * 10 + 1} ${64 - (n - r) * 10 + 8}l3-5 10-5 1.5 4-9 7z" fill="${COL.G}"/>` : `<rect x="${c * 10 + 2.4}" y="${64 - (n - r) * 10 + .4}" width="9.2" height="9.2" rx="1.6" fill="${COL[ch]}" stroke="rgba(58,34,16,.55)"/>` : '').join('')).join('') + '</svg>'; };
let stripKey = '';
function ui() {
  if (!Gm) return; const m = me();
  for (const pl of Gm.P) { $('n' + pl.i).textContent = (pl.out ? '✖ ' : '') + pl.name + (tri() && pl === m ? ' (ти)' : ''); $('p' + pl.i).classList.toggle('dead', !!pl.out); $('p' + pl.i).classList.toggle('aim', tri() && Gm.phase === 'aim' && Gm.D[1] === pl); const h = hpOf(pl); $('h' + pl.i).style.width = h + '%'; $('h' + pl.i).style.background = h > 60 ? '#4fae32' : h > 30 ? '#ff9a1f' : '#e2352b'; $('p' + pl.i).classList.toggle('on', Gm.phase === 'aim' && seq() && Gm.shooter === pl.i); $('p' + pl.i).classList.toggle('rdy', Gm.phase === 'aim' && !seq() && !!Gm.shots[pl.i]); }
  $('round').textContent = `раунд ${Math.min(ROUNDS, roundN() + 1)}/${ROUNDS}`; $('shots').textContent = kStep() ? (kStep() > (seq() ? Gm.P.length : 1) ? '● ○' : '● ●') : '';
  $('wind').textContent = !kStep() ? '' : !Gm.wind ? 'штиль' : `вітер ${Gm.wind < 0 ? '← ' : ''}${Math.abs(Gm.wind)}${Gm.wind > 0 ? ' →' : ''}`;
  const b = ['build', 'wait', 'reveal'].includes(Gm.phase); if ($('buildP').hidden === b) { $('buildP').hidden = !b; $('fireP').hidden = b; World.resize(); b && !(tri() && Gm.phase === 'reveal') ? camFort(Gm.phase === 'reveal' ? 1 - Gm.me : m.side) : camWide(); $('buildP').dataset.lay = ''; }
  if (b) {
    const act = Gm.phase === 'build', pick = act && !roundN() && !Gm.manual, prem = act && !Gm.picked, own = act && !pick && !prem;
    const dmg = m.fort.filter((q) => q && q.t !== 'boss' && q.hp < q.max), fc = dmg.reduce((z, q) => z + fixCost(q), 0), t = tool === 'del' ? 'Знести блок: свіжий повертає всі гроші' : tool === 'boss' ? 'Пересадити начальника: тисни на вільну клітинку' : BL[tool].d;
    $('bHint').innerHTML = pick ? 'Обери фортецю для свого начальника' : prem ? '🎁 Премія за раунд: обери одну' : act ? `<b style="color:#ffcb2e;font-size:14px">${m.gold} грн</b> · ${t}` : m.out ? 'Тебе вибили. Дивись, хто кого' : Gm.mode === 'online' && Gm.phase === 'wait' ? (tri() ? 'Готово! Чекаємо решту…' : 'Готово! Суперник ще будує…') : 'До бою!';
    const lay = [pick, prem, own].join(); if ($('buildP').dataset.lay !== lay) { $('buildP').dataset.lay = lay; $('cards').hidden = !pick && !prem; $('bStrip').hidden = $('bRow').hidden = !own; $('rRow').hidden = prem || !act; $('own').hidden = !pick && !(own && !roundN()); $('own').textContent = pick ? '✏️ Збудую сам' : '← Готові фортеці'; World.resize(); World.setGrid(m.side, own); camFort(Gm.phase === 'reveal' ? 1 - Gm.me : m.side); }
    if (pick || prem) { const key = 'c' + pick + Gm.fortN + Gm.step; if (key !== stripKey) { stripKey = key; $('cards').innerHTML = pick ? FORTS.map((q, i) => `<button class="cd ${i === Gm.fortN ? 'sel' : ''}">${miniFort(PLANS[i])}<b>${q.n}</b><small>${q.d}</small></button>`).join('') : Gm.bonus.map((q) => `<button class="cd"><i>${q.e}</i><b>${q.n}</b><small>${q.d}</small></button>`).join(''); [...$('cards').children].forEach((x, i) => { x.onclick = () => { audio(); if (Gm.phase !== 'build') return; if (pick) { pickFort(i); SFX.put(); haptic('light'); ui(); } else { takeBonus(Gm.bonus[i]); setTimeout(() => tut(6), 1500); } }; }); } }
    const key = 'b' + tool + act + BLOCKS.map((q) => m.gold >= q.cost).join();
    if (own && key !== stripKey) { stripKey = key; const z = $('bStrip').scrollLeft; $('bStrip').innerHTML = BLOCKS.map((q) => `<button class="it ${tool === q.id ? 'sel' : ''} ${m.gold < q.cost ? 'no' : ''}" data-t="${q.id}"><i>${SVG[q.id]}</i>${q.name}<b>${q.cost}</b></button>`).join('') + `<button class="it ${tool === 'boss' ? 'sel' : ''}" data-t="boss"><i>👷</i>Начальник<b>0</b></button><button class="it ${tool === 'del' ? 'sel' : ''}" data-t="del"><i>🔨</i>Знести<b>&nbsp;</b></button>`; $('bStrip').scrollLeft = z; $('bStrip').querySelectorAll('button').forEach((x) => x.onclick = () => { tool = x.dataset.t; SFX.put(); ui(); }); }
    $('fix').textContent = dmg.length ? `🔧 Залатати (${fc})` : '🔧 Все ціле'; $('fix').disabled = !act || !dmg.length || m.gold < 1; $('auto').disabled = !act; $('ready').disabled = !act;
  } else {
    const act = canAct(), s = Gm.shooter === undefined ? m : Gm.P[Gm.shooter], show = act ? m : m, w = WP[m.w];
    $('fHint').innerHTML = `<b style="color:#ffcb2e;font-size:14px">${m.gold} грн</b> · ${m.sealed ? '🔒 Опломбовано: лише балон' : !gunOf(m) ? 'Гармати немає: рогатка й лише ядра' : w.d}`;
    const key = 'f' + m.w + act + !!locked(m) + WEAPONS.map((q) => (m.gold >= costOf(m, q)) + (m.free[q.id] || 0)).join();
    if (key !== stripKey) { stripKey = key; const sc = $('fStrip').scrollLeft; $('fStrip').innerHTML = WEAPONS.slice().sort((x, y) => (y.id === 'ball') - (x.id === 'ball') || (m.free[y.id] > 0) - (m.free[x.id] > 0)).map((q) => `<button class="it ${m.w === q.id ? 'sel' : ''} ${m.gold < costOf(m, q) || (locked(m) && q.cost) ? 'no' : ''}" data-t="${q.id}"><i>${q.e}</i>${q.name}<b>${m.free[q.id] > 0 ? '🎁 ' + m.free[q.id] : q.cost || '∞'}</b></button>`).join(''); $('fStrip').scrollLeft = sc; $('fStrip').querySelectorAll('button').forEach((x) => x.onclick = () => { const q = WP[x.dataset.t]; if (locked(m) && q.cost) { say(m.sealed ? 'Зброю опломбовано' : 'Без гармати лише ядра'); SFX.no(); return; } if (costOf(m, q) > m.gold) { say('Не вистачає грошей'); SFX.no(); return; } m.w = q.id; SFX.put(); aimChanged(); }); }
    const a = Math.round(s.a); $('ang').textContent = (s.side === 1 ? 180 - a : a) + '°'; $('pow').textContent = Math.round(s.p);
    $('fireP').querySelectorAll('.ctl button').forEach((x) => { x.disabled = !act; }); $('fire').disabled = !act; $('fire').textContent = act ? 'ВОГОНЬ!' : Gm.phase === 'aim' ? (seq() ? `Хід: ${s.name}` : `Готово! Цілиться ${foe().name}…`) : '…';
  }
}
let aimAt = 0;
function aimChanged() { ui(); if (Gm.mode === 'online' && seq() && canAct()) { const n = performance.now(); if (n - aimAt > 160) { aimAt = n; const p = me(); net.send('aim', { mid: Gm.mid, i: Gm.me, a: p.a, p: p.p, w: p.w, tg: tri() ? foe().i : undefined }); } } }
function nudge(k, d) { if (!canAct()) return; const m = me(); if (k === 'a') m.a = Math.max(0, Math.min(180, m.a + (m.side === 1 ? -d : d))); else m.p = Math.max(10, Math.min(maxP(m), m.p + d)); aimChanged(); }
document.querySelectorAll('#fireP .ctl button').forEach((b) => { let t1, t2; const stop = () => { clearTimeout(t1); clearInterval(t2); }, go = () => nudge(b.dataset.k, +b.dataset.d); b.addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); go(); t1 = setTimeout(() => { t2 = setInterval(go, 55); }, 330); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach((v) => b.addEventListener(v, stop)); });
$('fire').onclick = () => { if (!canAct()) return; audio(); tutOff(); $('finger').hidden = true; const p = me(); p.a = Math.round(p.a); p.p = Math.round(p.p); post('fire', { a: p.a, p: p.p, w: p.w, tg: foe().i }, Gm.me); if (seq()) doFire(p.a, p.p, p.w); else { SFX.put(); haptic('light'); if (foe().bot && !Gm.shots[foe().i]) { const q = botPlan(foe(), p); Gm.shots[foe().i] = { pl: foe(), ...q }; } commit(p, p.a, p.p, p.w); } };
$('ready').onclick = () => { audio(); if (!gunOf(me()) && me().gold < BL.gun.cost && Gm.phase === 'build') say('Гармати немає: стрілятимеш із рогатки'); submitFort(); };
$('own').onclick = () => { audio(); Gm.manual = !Gm.manual; tutOff(); if (Gm.manual) { const pl = me(); pl.fort.fill(null); pl.fort[I(2, 0)] = mkCell('boss'); pl.gold = GOLD0; say('Чисте поле. Будуй як хочеш!'); } else pickFort(Gm.fortN); stripKey = ''; ui(); };
$('auto').onclick = () => { audio(); if (Gm.phase !== 'build') return; const m = me(); fixAll(m); let n = buildPlan(m, PLANS[Gm.plan]); if (!n && !m.fort.some((q) => q && q.fresh)) say('На це вже не вистачає грошей'); else say('Бригада впоралась'); SFX.put(); ui(); };
$('fix').onclick = () => { audio(); if (Gm.phase === 'build' && fixAll(me())) SFX.put(); ui(); };
const cv = $('c'); let drag = null;
const cellAt = (e) => { const q = World.pick(e.clientX, e.clientY), i = at(me(), q.x, Math.max(0, q.y)); return i < 0 || q.y < -.7 ? null : { c: Math.floor(i / ROWS), r: i % ROWS }; };
const canBuild = () => Gm.picked && (roundN() || Gm.manual);
function buildTouch(e, first) {
  const q = cellAt(e); if (!q) { World.setGhost(0, -1); return; } const m = me(), key = q.c + ',' + q.r; if (drag.done.has(key)) return;
  const was = m.fort[I(q.c, q.r)]; if (!first && (tool === 'boss' || (was && tool !== 'del'))) return;
  const ok = place(m, q.c, q.r, tool); drag.done.add(key); World.setGhost(m.side, q.c, q.r, ok);
  if (ok) { SFX.put(); haptic('light'); } else if (first) { SFX.no(); if (!was && tool !== 'del') say(tool !== 'boss' && m.gold < BL[tool].cost ? 'Не вистачає грошей' : 'Тут воно не втримається'); }
  ui();
}
function aimTouch(e) { setTimeout(() => tut(3), 500); const m = me(), z = muzzle(m), q = World.pick(e.clientX, e.clientY, 0), dx = q.x - z.x, dy = q.y - z.y, d = Math.hypot(dx, dy); if (d < .6) return; let a = Math.atan2(dy, dx) * 180 / Math.PI; if (a < -90) a = 180; m.a = Math.max(0, Math.min(180, Math.round(a))); m.p = Math.round(Math.max(10, Math.min(maxP(m), 20 + d * 7.5))); aimChanged(); }
cv.addEventListener('pointerdown', (e) => { audio(); if (!Gm) return; drag = { done: new Set() }; if (Gm.phase === 'build' && !spying) { if (canBuild()) buildTouch(e, true); } else if (canAct() && !spying) { aimTouch(e); } });
cv.addEventListener('pointermove', (e) => { if (!drag || !Gm || spying) return; if (Gm.phase === 'build') { if (canBuild()) buildTouch(e, false); } else if (canAct()) aimTouch(e); });
['pointerup', 'pointercancel', 'pointerleave'].forEach((v) => cv.addEventListener(v, () => { drag = null; World.setGhost(0, -1); }));
function toMenu() { Gm = null; tutOff(); $('hudAll').hidden = $('buildP').hidden = $('fireP').hidden = true; $('over').classList.remove('on'); $('start').classList.add('on'); $('link').hidden = true; World.resize(); World.setGrid(0, false); World.setAim(null); World.setTrail(null); World.setTeams([0, 1]); stripKey = ''; demo(); drawLobby(); }
$('quit').onclick = () => { if (!Gm) return; if (Gm.mode === 'online' && Gm.phase !== 'over') { net.send('leave', { mid: Gm.mid }); Rel.dead = true; } toMenu(); };
$('toMenu').onclick = () => { toMenu(); Rating.load('forts').then(menuTop); };
const playBot = (n) => { audio(); const pl = [{ id: 'me', name: net ? net.me.name : 'Ти' }, { id: 'b1', name: 'Дуденко', bot: 1, own: 0 }]; if (n === 3) pl.push({ id: 'b2', name: 'Кум Дуденка', bot: 1, own: 0 }); newGame({ simul: simul(), mode: 'bot', easy: +(store('forts_n') || 0) < 2, seed: Math.floor(Math.random() * 1e9), me: 0, pl }); };
$('vsBot').onclick = () => playBot(2); $('vsBot2').onclick = () => playBot(3); $('triBtn').onclick = openRoom;
[0, 1, 2].forEach((i) => { $('p' + i).onclick = () => { if (canAct() && tri() && i !== Gm.me && !Gm.P[i].out) { retarget(me(), i); spyOff(); camWide(); SFX.put(); aimAt = 0; aimChanged(); } }; });
$('again').onclick = () => { if (!Gm) return; if (Gm.mode !== 'online') return playBot(Gm.P.length); if (tri()) { toMenu(); openRoom(); return; } const id = Gm.opp, n = foe().name; toMenu(); challenge(id, n); };
$('callBtn').onclick = () => {
  const share = 'https://t.me/share/url?url=' + encodeURIComponent('https://t.me/gazmerezhiche_bot?startapp=forts') + '&text=' + encodeURIComponent('Будуй фортецю, іду на штурм твоєї ГРП 🏰');
  let w = null; try { w = window.parent.Telegram.WebApp; } catch (e) {} if (!w || !w.initData) w = tg; try { if (w && w.initData) { w.openTelegramLink(share); return; } } catch (e) {} window.open(share, '_blank');
};

// ---------- цикл ----------
let lastT = performance.now(), acc = 0, demoF = null;
function demo() { const f = PLANS.slice(0, 2).map((p, s) => { const a = new Array(COLS * ROWS).fill(null); p.slice().reverse().forEach((l, r) => [...l].forEach((ch, c) => { if (KEYS[ch]) a[I(c, r)] = mkCell(KEYS[ch], s === 1); })); return a; }); demoF = f; World.setHill((x) => 5 * Math.exp(-((x / 1.55) ** 2)) - 1.9); World.focus({ x: 0, y: 4.5, w: 26, tilt: .2, yaw: .1 }); }
function frame(now) {
  let dt = Math.min(.05, (now - lastT) / 1000); lastT = now; if (Gm && Gm.slow > 0) { Gm.slow -= dt; dt *= .4; }
  tags(dt);
  if (Gm) {
    if (['fly', 'settle'].includes(Gm.phase)) {
      acc += dt * 60 * 1.75;
      while (acc >= 1 && Gm && ['fly', 'settle'].includes(Gm.phase)) {
        acc--; if (Gm.phase === 'fly') flyStep(); runQueue();
        if (Gm.phase === 'fly' && !Gm.projs.length) { Gm.phase = 'settle'; Gm.settle = 0; ui(); }
        if (Gm.phase === 'settle') { Gm.settle++; if (Gm.settle === 12) aftermath(); if (Gm.settle === 14 || (Gm.settle > 14 && Gm.settle % 24 === 0)) { let m = false; for (const pl of Gm.P) m = collapse(pl) || m; if (m) { Gm.settle = 15; SFX.crash(); } ui(); } if (Gm.settle > (seq() ? 75 : 118) && !Gm.queue.length) { finishShot(); break; } }
      }
      const p = Gm && Gm.projs && Gm.projs[0];
      if (Gm && !seq() && !spying && p) { const w = Math.max(20.5, 13 * aspect()); World.focus({ x: 0, y: Math.min(8, 1.9 + w / aspect() * .17), w }); }
      else if (Gm && !spying && p) { const w = Math.max(17, 13 * aspect()); World.focus({ x: Math.max(-6, Math.min(6, p.x * .8)), y: Math.max(4.5, p.y * .75 + 1), w }); }
      else if (Gm && !seq() && Gm.phase === 'settle' && !spying) { const own = Gm.settle > 62 && (Gm.hp0[Gm.me] !== hpOf(me()) || Gm.brokeOf[Gm.me]), w = Math.max(13, 10.5 * aspect()); World.focus({ x: ((me().side ? 1 : -1) * (own ? 1 : -1)) * 6.6, y: 3.6, w }); }
      else if (Gm && Gm.phase === 'settle' && !spying) { const w = Math.max(14, 11 * aspect()); World.focus({ x: (Gm.P[Gm.shooter].side ? -1 : 1) * 5.8, y: 3.8, w }); }
    } else {
      acc = 0;
      if (Gm.phase === 'reveal') { Gm.rev += dt; if (Gm.rev > (roundN() ? .9 : 1.9)) nextStep(); }
      else inboxStep();
      if (Gm && Gm.mode === 'online' && ['build', 'aim'].includes(Gm.phase) && !Gm.wait) {
        Gm.timer -= dt;
        if (Gm.phase === 'build' && Gm.timer <= 0) submitFort();
        else if (canAct() && Gm.timer <= 0) $('fire').onclick();
        else if (Gm.phase === 'aim' && Gm.mode === 'online' && !canAct() && Gm.timer < -60) gameOver('fled');
      }
    }
  }
  if (Gm) {
    $('timer').textContent = Gm.mode === 'online' && ['build', 'aim'].includes(Gm.phase) ? Math.max(0, Math.ceil(Gm.timer)) : '';
    // чужу фортецю під час будівництва першого раунду не видно
    const hide = ['build', 'wait'].includes(Gm.phase) && (tri() || roundN() === 0);
    World.syncForts(Gm.P.map((q) => ({ fort: q.fort, slot: (hide && q.i !== Gm.me) || (q.gone && !q.fort) ? -1 : q.side, team: q.i })));
    for (const pl of Gm.P) for (const g of pl.fort) { if (g && g.t === 'gun') World.aimBarrel(g, (tri() && pl.side === 1 ? 180 - pl.a : pl.a) * Math.PI / 180); }
    for (const p of Gm.projs) { p.dx = p.px === undefined ? p.x : p.px + (p.x - p.px) * Math.min(1, acc); p.dy = p.px === undefined ? p.y : p.py + (p.y - p.py) * Math.min(1, acc); } World.syncShots(Gm.projs);
    if (canAct()) { const m = me(), s = launch(m.side, m.a, m.p, m.w)[0], pts = []; const far = m.scope || Gm.tut, N = far ? 200 : 42, st = far ? 9 : 4; for (let i = 0; i < N; i++) { if (stepShot(s, Gm.wind, true)) break; if (i % st === 0) pts.push({ x: s.x, y: s.y }); } World.setAim(pts); } else World.setAim(null);
  } else if (demoF) { World.syncForts(demoF.map((fort, i) => ({ fort, slot: i, team: i }))); World.syncShots([]); World.focus({ yaw: Math.sin(now / 5000) * .22 }); }
  World.render(dt, { wind: Gm && Gm.wind });
  requestAnimationFrame(frame);
}
World.init($('c')); demo(); World.focus({}, true); if (window.ResizeObserver) new ResizeObserver(() => World.resize()).observe($('field')); window.addEventListener('resize', () => { World.resize(); if (Gm) { ['build', 'wait'].includes(Gm.phase) ? camFort(me().side) : camWide(); } });
Net.guard(() => Gm && Gm.phase !== 'over', () => {
  if ($('toast').classList.contains('on') && !Gm) return false;
  if (!Gm) return false;
  if (Gm.phase === 'over') { $('toMenu').onclick(); return true; }
  toast('Вийти з бою?', [['Граю далі', '#4fae32', null], ['Вийти', '#e2352b', () => $('quit').onclick()]]);
  return true;
});
Net.connect('forts-6', onMsg).then((n) => { net = n; drawLobby(); const beat = () => { n.send('lob', { n: n.me.name, b: (Gm && Gm.phase !== 'over') || room || joined ? 1 : 0 }); if (!Gm) drawLobby(); }; beat(); setInterval(beat, 3000); });
drawMode(); $('emoBox').innerHTML = EMO.map((q) => `<button>${q[0]} ${q[1]}</button>`).join(''); [...$('emoBox').children].forEach((b, k) => { b.onclick = () => sendEmo(k); }); $('emoBtn').onclick = () => { $('emoBox').hidden = !$('emoBox').hidden; };
Rating.load('forts').then(menuTop);
requestAnimationFrame(frame);
