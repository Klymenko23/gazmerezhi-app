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
const G = .0042, WINDK = .000042, VMAX = .345, ROUNDS = 7, STEPS = 5, BUILD1 = 60, BUILD = 25, AIM = 35, GOLD0 = 260, INCOME = 55;
const BLOCKS = [
  { id: 'wood', name: 'Дошка', cost: 4, hp: 34, d: 'Дешева, але горить' },
  { id: 'brick', name: 'Цегла', cost: 9, hp: 65, d: 'Надійна стіна за нормальні гроші' },
  { id: 'steel', name: 'Сталь', cost: 20, hp: 140, d: 'Найміцніша, свердло її все одно візьме' },
  { id: 'pipe', name: 'Газ', cost: 12, hp: 28, d: '+7 грн щораунду, але вибухає, якщо влучити' },
  { id: 'gun', name: 'Гармата', cost: 30, hp: 60, d: 'Без неї стріляєш із рогатки. Що вище, то краще' },
  { id: 'dome', name: 'Тарілка', cost: 35, hp: 34, d: 'Раз на раунд збиває снаряд, що підлетів близько' },
];
const TYPES = ['wood', 'brick', 'steel', 'pipe', 'gun', 'dome', 'boss'];
const BL = Object.fromEntries(BLOCKS.map((b) => [b.id, b])); BL.boss = { id: 'boss', name: 'Начальник', cost: 0, hp: 100 };
const WEAPONS = [
  { id: 'ball', e: '🧨', name: 'Балон', cost: 0, k: 'ball', r: 1.35, dmg: 58, d: 'Звичайний постріл, завжди безкоштовно' },
  { id: 'triple', e: '🎯', name: 'Трійка', cost: 14, k: 'small', r: 1.05, dmg: 40, d: 'Три балони віялом' },
  { id: 'fire', e: '🔥', name: 'Пальник', cost: 14, k: 'fire', r: 2.2, dmg: 28, mul: { wood: 3, pipe: 3, steel: .3, boss: 1.1 }, d: 'Палить дошки й підриває газ' },
  { id: 'clips', e: '📎', name: 'Скріпки', cost: 16, k: 'clip', r: .8, dmg: 17, d: 'Коробка на 12 скріпок сиплеться зверху' },
  { id: 'big', e: '🛢️', name: 'Великий', cost: 20, k: 'big', r: 2.1, dmg: 82, d: 'Великий балон, великий бабах' },
  { id: 'drill', e: '🌀', name: 'Свердло', cost: 22, k: 'drill', r: 1, dmg: 40, d: 'Прошиває 3 блоки підряд, навіть сталь' },
  { id: 'chair', e: '🪑', name: 'Крісло', cost: 22, k: 'chair', r: 1.6, dmg: 88, d: 'Котиться по землі й б\'є під фундамент' },
  { id: 'seal', e: '🔒', name: 'Пломба', cost: 22, k: 'seal', r: 1.1, dmg: 35, d: 'Суперник наступного разу стріляє лише балоном' },
  { id: 'stamp', e: '🔏', name: 'Печатка', cost: 26, k: 'stamp', r: 1.25, dmg: 105, d: 'У верхній точці падає прямовисно вниз. ПОГОДЖЕНО!' },
  { id: 'plane', e: '✈️', name: 'Літачок', cost: 30, k: 'plane', r: 1.3, dmg: 62, d: 'Сам планерує до начальника' },
];
const WP = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
const KEYS = { W: 'wood', B: 'brick', S: 'steel', P: 'pipe', G: 'gun', D: 'dome', O: 'boss' };
const PLANS = [
  ['..G....', '.BBBD..', '.B..BS.', '.BOBBS.', 'WBPBBSW'],
  ['...G...', '..BBB..', 'WB.O.BW', 'WBBBBSW', 'WPBPBSS'],
  ['..GD...', '.BBBBB.', '.SO.BS.', 'PBBBBSW'],
  ['.G..D..', '.BB.BB.', '.BBBBS.', 'WBOPBSW', 'WBBBBSS'],
];
const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const I = (c, r) => c * ROWS + r;
const mkCell = (t, foe) => ({ t, hp: BL[t].hp, max: BL[t].hp, used: 0, foe });

let Gm = null, net = null, Rel = null, tool = 'brick', last = {};
const me = () => Gm.P[Gm.me], foe = () => Gm.P[1 - Gm.me];
const kStep = () => Gm.step % STEPS, roundN = () => Math.floor(Gm.step / STEPS);
const shooterI = () => (kStep() - 1 + roundN()) % 2;
const bossOf = (pl) => { const i = pl.fort.findIndex((q) => q && q.t === 'boss'); return i < 0 ? null : { i, c: Math.floor(i / ROWS), r: i % ROWS, cell: pl.fort[i], x: cellX(pl.i, Math.floor(i / ROWS)), y: i % ROWS + .5 }; };
const gunOf = (pl) => { let b = null; pl.fort.forEach((q, i) => { if (q && q.t === 'gun' && (!b || i % ROWS > b.r)) b = { i, r: i % ROWS, c: Math.floor(i / ROWS), cell: q }; }); return b; };
const muzzle = (pl) => { const g = gunOf(pl), b = bossOf(pl) || { c: 3, r: 0 }; return g ? { x: cellX(pl.i, g.c), y: g.r + .6, gun: g } : { x: cellX(pl.i, b.c), y: b.r + .9 }; };
const maxP = (pl) => gunOf(pl) ? 100 : 86;
const hill = (x) => Gm.hh * Math.exp(-((x / 1.55) ** 2)) - 1.9;
const press = () => 1 + Math.max(0, roundN() - 2) * .3; // з 4-го раунду тиск у мережі росте і все б'є сильніше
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
  q.hp -= dmg; q.shk = .22; const c = Math.floor(i / ROWS), r = i % ROWS, x = cellX(pl.i, c), y = r + .5;
  if (Gm.shooter !== undefined && pl.i !== Gm.shooter) Gm.dealt += Math.min(dmg, dmg + Math.min(0, q.hp));
  if (q.t === 'boss') { if (!quiet || dmg > 5) World.word(x, y + 1.4, '−' + dmg, '#ff5a4e'); haptic('heavy'); if (q.hp < 0) q.hp = 0; return; }
  if (q.hp <= 0) {
    pl.fort[i] = null; World.debris(x, y, q.t, 8); SFX.crash();
    if (q.t === 'pipe') Gm.queue.push({ x, y, r: 1.75, dmg: 48, t: 9, gas: 1 });
  } else World.debris(x, y, q.t, 2);
}
// вибух: блоки по дорозі гасять силу, тому товсті стіни справді рятують
function explode(x, y, w) {
  const R = w.r + .55, hits = [];
  for (const pl of Gm.P) pl.fort.forEach((q, i) => {
    if (!q) return; const cx = cellX(pl.i, Math.floor(i / ROWS)), cy = i % ROWS + .5, d = Math.max(0, Math.hypot(cx - x, cy - y) - .15); if (d > R) return;
    let cover = 0; const n = Math.ceil(d / .25), seen = new Set([i]);
    for (let k = 0; k < n; k++) { const j = at(pl, x + (cx - x) * k / n, y + (cy - y) * k / n); if (j >= 0 && !seen.has(j)) { seen.add(j); const o = pl.fort[j]; if (o && o.t !== 'boss') cover++; } }
    hits.push([pl, i, press() * w.dmg * (1 - .55 * d / R) * Math.pow(.45, cover) * ((w.mul && w.mul[q.t]) || 1)]);
  });
  for (const [pl, i, d] of hits) hurtCell(pl, i, d);
  World.boom(x, y, w.r); SFX.boom(w.r); haptic('medium');
}
function at(pl, x, y) { // яка клітинка фортеці в точці
  const k = pl.i ? x : -x, c = COLS - 1 - Math.round(k - World.FRONT), r = Math.floor(y);
  return c < 0 || c >= COLS || r < 0 || r >= ROWS ? -1 : I(c, r);
}

// один крок снаряда; повертає подію або null
function stepShot(p, wind, sim) {
  p.t++;
  const pl = Gm.P[p.o], en = Gm.P[1 - p.o], dir = p.o ? -1 : 1;
  if (p.roll) { p.x += p.vx; p.vx += .0009 * dir; p.y = .45; const j = at(en, p.x + dir * .45, .5); if (j >= 0 && en.fort[j]) return { hit: 1 }; if (Math.abs(p.x) > 12.6 || Math.abs(p.x) < 4.2) return { sea: 1 }; return null; }
  if (p.k === 'plane' && p.vy < 0 && p.boss) { const s = .17, dx = p.boss.x - p.x, dy = p.boss.y - p.y, d = Math.hypot(dx, dy) || 1; p.vx += (dx / d * s - p.vx) * .045; p.vy += (dy / d * s - p.vy) * .045 - .0002; }
  else { p.vy -= G * (p.drop ? 3 : 1); if (!p.drop) p.vx += wind * WINDK; }
  if (p.k === 'stamp' && !p.drop && p.vy < 0) { p.drop = 1; p.vx = 0; if (!sim) { World.word(p.x, p.y + 1, 'ПОГОДЖЕНО', '#ffcb2e'); tone(700, 200, .4, 'triangle', .08); } }
  p.x += p.vx; p.y += p.vy;
  if (Math.abs(p.x) < World.FRONT - .7 || p.y > ROWS + 1.5) p.out = 1; // вилетів зі своєї фортеці
  if (p.k === 'box' && p.vy < -.02) return { split: 1 };
  if (Math.abs(p.x) > 24 || p.y < SEA - .3) return Math.abs(p.x) > 24 ? { gone: 1 } : { sea: 1 };
  if (p.y < hill(p.x)) return { hit: 1 };
  for (const q of Gm.P) {
    if (q.i === p.o && !(p.out && p.vy < 0)) continue;
    const j = at(q, p.x, p.y); if (j < 0 || !q.fort[j]) continue;
    if (p.k === 'drill' && p.n > 0 && !sim) { if (p.lastJ !== j) { p.lastJ = j; p.n--; p.vx *= .92; p.vy *= .92; return { bore: j, pl: q }; } continue; }
    if (p.k === 'drill' && sim) continue;
    return { hit: 1 };
  }
  if (p.y < .15 && Math.abs(p.x) > 4.2 && Math.abs(p.x) < 12.9) {
    if (p.k === 'chair' && Math.sign(p.x) === dir) { p.roll = 1; p.vx = dir * Math.max(.05, Math.abs(p.vx) * .6); p.y = .45; return null; }
    return { hit: 1 };
  }
  if (!sim && !p.nodome) for (let i = 0; i < en.fort.length; i++) { // тарілка збиває
    const q = en.fort[i]; if (!q || q.t !== 'dome' || q.used) continue; const x = cellX(en.i, Math.floor(i / ROWS)), y = i % ROWS + .9;
    if (Math.hypot(x - p.x, y - p.y) < 2.9 && p.vx * dir >= 0) { q.used = 1; World.beam(x, y, p.x, p.y); World.boom(p.x, p.y, .7); World.word(p.x, p.y + 1, 'ЗБИТО!', '#7df3ff'); tone(1800, 500, .25, 'sawtooth', .06); return { gone: 1 }; }
  }
  return null;
}
function launch(o, a, p, wid) { // стартові снаряди
  const w = WP[wid], pl = Gm.P[o], m = muzzle(pl), v = p / 100 * VMAX * (wid === 'stamp' ? 1.36 : 1), ang = a * Math.PI / 180, boss = bossOf(Gm.P[1 - o]);
  const one = (da, k) => { const c = Math.cos(ang + da), s = Math.sin(ang + da); return { x: m.x + c * .9, y: m.y + s * .9, vx: c * v, vy: s * v, k: k || w.k, w, o, t: 0, n: 3, boss: boss && { x: boss.x, y: boss.y } }; };
  if (wid === 'triple') return [-.055, 0, .055].map((d) => one(d));
  if (wid === 'clips') return [one(0, 'box')];
  return [one(0)];
}
function doFire(a, p, wid) {
  const pl = Gm.P[Gm.shooter], w = WP[wid]; pl.a = a; pl.p = p; pl.gold -= w.cost; pl.sealed = 0; Gm.phase = 'fly'; Gm.dealt = 0; Gm.trail = []; Gm.settle = 0;
  Gm.projs = launch(Gm.shooter, a, p, wid); Gm.srng = mulberry(Gm.seed + Gm.step * 31 + 7); Gm.wid = wid;
  const g = gunOf(pl); if (g) World.recoil(g.cell); World.boom(Gm.projs[0].x, Gm.projs[0].y, .45); SFX.shot(); haptic('medium'); World.setAim(null); World.setTrail(null); ui();
}
function flyStep() {
  const out = [];
  for (const p of Gm.projs) {
    const ev = stepShot(p, Gm.wind);
    if (!ev) { out.push(p); continue; }
    if (ev.split) { for (let k = 0; k < 12; k++) out.push({ ...p, k: 'clip', vx: p.vx + (Gm.srng() - .5) * .075, vy: p.vy + (Gm.srng() - .5) * .07, nodome: k > 0, t: 0 }); tone(1900, 1200, .15, 'square', .03); continue; }
    if (ev.bore !== undefined) { hurtCell(ev.pl, ev.bore, 64 * press()); World.boom(p.x, p.y, .5); noise(.15, .2, 2500); if (p.n > 0) out.push(p); else explode(p.x, p.y, p.w); continue; }
    if (ev.sea) { World.splash(p.x); noise(.3, .2, 1200); if (Gm.projs.length === 1) say(rnd(['Буль. Премія пішла на дно', 'Риба вдячна', 'У море, як план на рік'])); continue; }
    if (ev.gone) continue;
    explode(p.x, p.y, p.w);
    if (p.k === 'seal' && Math.sign(p.x) === (p.o ? -1 : 1) && Math.abs(p.x) > 4.5) { Gm.P[1 - p.o].sealed = 1; World.word(p.x, p.y + 1.6, 'ОПЛОМБОВАНО', '#ff8a7a'); }
    else if (p.w.r > 1.2) World.word(p.x, p.y + 1.5, rnd(['БАБАХ!', 'ГУП!', 'ТРАХ!', 'БУМ!']), '#ffcb2e');
  }
  Gm.projs = out;
  const q0 = out[0]; if (q0 && q0.t % 3 === 0) Gm.trail.push({ x: q0.x, y: q0.y });
}
function runQueue() { // ланцюжок газових вибухів
  for (const q of Gm.queue.slice()) if (--q.t <= 0) { Gm.queue.splice(Gm.queue.indexOf(q), 1); explode(q.x, q.y, { r: q.r, dmg: q.dmg, mul: { boss: .8 } }); World.word(q.x, q.y + 1.2, 'ГАЗ!', '#ff9a1f'); }
}

// ---------- хід бою ----------
function newGame(o) {
  Gm = { mode: o.mode, mid: o.mid, seed: o.seed, opp: o.opp, me: o.me, step: -1, phase: 'build', queue: [], projs: [], inbox: {}, timer: 0, seen: Date.now(), away: 0, dealt: 0, stat: [0, 0], plan: Math.floor(Math.random() * PLANS.length), P: o.names.map((n, i) => ({ i, name: n, bot: !!(o.mode === 'bot' && i !== o.me), fort: new Array(COLS * ROWS).fill(null), gold: GOLD0, a: i ? 135 : 45, p: 70, w: 'ball', sealed: 0 })) };
  Rel = { mid: o.mid, log: {}, sent: 0, dead: false };
  const r = mulberry(o.seed); Gm.hh = 4.4 + r() * 3.4; World.setHill(hill);
  for (const pl of Gm.P) pl.fort[I(2, 0)] = mkCell('boss', pl.i !== Gm.me);
  Gm.err = .085; $('start').classList.remove('on'); $('over').classList.remove('on'); $('hudAll').hidden = false; tool = 'brick';
  nextStep();
}
function nextStep() {
  Gm.step++; Gm.projs = []; Gm.queue = []; Gm.settle = 0; delete Gm.shooter;
  if (kStep() === 0) {
    if (roundN() >= ROUNDS) return gameOver();
    Gm.phase = 'build'; Gm.timer = roundN() ? BUILD : BUILD1; Gm.sent = false;
    for (const pl of Gm.P) { if (roundN()) pl.gold += INCOME + 7 * pl.fort.filter((q) => q && q.t === 'pipe').length; pl.fort.forEach((q) => { if (q) { q.used = 0; q.fresh = 0; } }); }
    World.setTrail(null); World.setAim(null); World.setGrid(Gm.me, true); spyOff(); camFort(Gm.me);
    say(roundN() > 2 ? `Тиск росте! Шкода ×${press().toFixed(1)}` : roundN() ? rnd(['Лагодь, поки не бахнуло!', 'Перекур скінчився, латаємо!', 'Гроші прийшли. Витрать із розумом']) : 'Сховай начальника за стінами!');
    if (roundN()) SFX.coin();
    if (foe().bot) botBuild();
  } else {
    Gm.phase = 'aim'; Gm.timer = AIM; Gm.shooter = shooterI(); Gm.wind = windOf(Gm.step); const s = Gm.P[Gm.shooter];
    if (s.sealed || WP[s.w].cost > s.gold) s.w = 'ball'; s.p = Math.min(s.p, maxP(s));
    World.setGrid(0, false); spyOff(); camWide();
    say(Gm.shooter === Gm.me ? (s.sealed ? 'Зброю опломбовано: тільки балон' : 'Твій постріл!') : `Стріляє ${s.name}`);
    if (s.bot) setTimeout(botShoot, 1300);
    World.setTrail(Gm.shooter === Gm.me ? last[Gm.mid] : null);
  }
  ui();
}
function submitFort() {
  if (Gm.phase !== 'build' || Gm.sent) return; const pl = me();
  if (!gunOf(pl)) { // без гармати нікуди: ставимо самі, якщо є гроші й місце
    const ok = pl.gold >= BL.gun.cost; let best = null; for (let c = 0; c < COLS; c++) for (let r = ROWS - 1; r >= 0; r--) if (pl.fort[I(c, r)]) { if (r + 1 < ROWS && (!best || r > best.r)) best = { c, r }; break; }
    if (ok && best) { pl.fort[I(best.c, best.r + 1)] = mkCell('gun'); pl.gold -= BL.gun.cost; }
  }
  Gm.sent = true; Gm.phase = 'wait'; World.setGrid(0, false);
  if (Gm.mode === 'online') sendTurn('fort', { f: enc(pl), g: pl.gold }); ui();
}
function reveal() { Gm.phase = 'reveal'; Gm.rev = 0; camFort(1 - Gm.me); say(roundN() ? 'Суперник підлатався' : `Фортеця: ${foe().name}`); ui(); }
const enc = (pl) => pl.fort.map((q) => q ? [TYPES.indexOf(q.t), q.hp, q.used] : 0);
function dec(pl, f) { f.forEach((v, i) => { const q = pl.fort[i]; if (!v) { pl.fort[i] = null; return; } const t = TYPES[v[0]]; if (!q || q.t !== t) pl.fort[i] = mkCell(t, pl.i !== Gm.me); pl.fort[i].hp = v[1]; pl.fort[i].used = v[2]; }); }
function finishShot() { // стрілець задає підсумок, другий його підтверджує
  const s = Gm.P[Gm.shooter], gain = Math.round(Gm.dealt / 14); s.gold += gain; Gm.stat[Gm.shooter] += Gm.dealt;
  if (Gm.shooter === Gm.me) last[Gm.mid] = Gm.trail;
  if (Gm.dealt > 0) say(Gm.shooter === Gm.me ? `+${gain} грн за влучання` : `${s.name} влучив`); else if (Gm.shooter === Gm.me && !$('banner').classList.contains('on')) say(rnd(['Мимо, як премія', 'Вітер підвів', 'Майже!']));
  if (Gm.mode === 'online') { if (Gm.shooter === Gm.me) sendTurn('res', { f: Gm.P.map(enc), g: Gm.P.map((q) => q.gold), sl: Gm.P.map((q) => q.sealed), st: Gm.stat }); else { Gm.phase = 'hold'; ui(); return; } }
  afterShot();
}
function afterShot() { const b = Gm.P.map((q) => { const z = bossOf(q); return !z || z.cell.hp <= 0; }); if (b[0] || b[1]) return gameOver(); nextStep(); }

function gameOver(reason) {
  if (!Gm || Gm.phase === 'over') return; Gm.phase = 'over'; $('link').hidden = true; World.setGrid(0, false); World.setAim(null); World.setTrail(null); if (reason && Rel) Rel.dead = true;
  const hp = Gm.P.map((q) => { const z = bossOf(q); return z ? z.cell.hp : 0; }), m = hp[Gm.me], f = hp[1 - Gm.me], late = reason === 'late', fled = reason === 'fled';
  const win = !late && (fled || m > f || (m === f && Gm.stat[Gm.me] > Gm.stat[1 - Gm.me])), draw = !reason && m === f && Gm.stat[0] === Gm.stat[1], o = foe();
  $('overT').textContent = late ? 'Зв\'язок пропав' : fled ? `${o.name} втік з фортеці. Перемога!` : draw ? 'Нічия' : win ? 'ГРП взято! Перемога!' : 'Твою ГРП узяли штурмом';
  const pts = Gm.mode === 'online' ? (late ? 0 : draw ? 1 : win ? 3 : 0) : win ? 1 : 0;
  $('overS').innerHTML = `<div class="l"><span>${esc(me().name)}</span><b>${m}%</b></div><div class="l"><span>${esc(o.name)}</span><b>${f}%</b></div><div class="l"><span>Наламав у суперника</span><b>${Math.round(Gm.stat[Gm.me])}</b></div><div class="l"><span>Рейтинг</span><b>${pts ? '+' + pts : 'без очок'}</b></div>`;
  camFort(win ? 1 - Gm.me : Gm.me); win ? SFX.win() : SFX.lose(); ui();
  if (!reason && !draw) { const b = bossOf(win ? o : me()); if (b) for (let i = 0; i < 4; i++) setTimeout(() => { World.boom(b.x + (Math.random() - .5) * 2, b.y + Math.random() * 2, 1.2); SFX.boom(1); }, i * 260); }
  const g = Gm; setTimeout(() => { if (Gm === g) $('over').classList.add('on'); }, 2000);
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
function botBuild() {
  const pl = foe(), n = roundN(); if (n === 0) Gm.bplan = Math.floor(Math.random() * PLANS.length);
  if (n && gunOf(pl)) pl.keep = Math.min(pl.gold * .4, 26); else pl.keep = 0;
  pl.gold -= pl.keep; if (n) fixAll(pl); buildPlan(pl, PLANS[Gm.bplan]); if (!gunOf(pl) && pl.gold >= 30) for (let r = 0; r < ROWS && !gunOf(pl); r++) for (let c = 0; c < COLS; c++) if (!pl.fort[I(c, r)] && r && pl.fort[I(c, r - 1)] && place(pl, c, r, 'gun')) break;
  pl.gold = Math.floor(pl.gold + pl.keep);
}

// ---------- Дуденко стріляє ----------
function simShot(o, a, p, wid) { const s = launch(o, a, p, wid === 'clips' ? 'ball' : wid)[0]; for (let i = 0; i < 700; i++) { const e = stepShot(s, Gm.wind, true); if (e) return e.hit ? s : null; } return null; }
function bestAim(o, wid, tgt) {
  let best = null, bd = 1e9; const L = o === 1;
  for (let a = 12; a <= 82; a += wid === 'stamp' ? 2 : 3) for (let p = wid === 'stamp' ? 60 : 45; p <= maxP(Gm.P[o]); p += 2) { const s = simShot(o, L ? 180 - a : a, p, wid); if (!s) continue; const d = Math.hypot(s.x - tgt.x, (s.y - tgt.y) * 1.1) + a * .004; if (d < bd) { bd = d; best = { a: L ? 180 - a : a, p }; } }
  return best || { a: L ? 130 : 50, p: 80 };
}
function botShoot() {
  if (!Gm || Gm.phase !== 'aim' || !Gm.P[Gm.shooter].bot) return; const pl = Gm.P[Gm.shooter], en = Gm.P[1 - Gm.shooter];
  const opts = WEAPONS.filter((w) => w.cost && w.cost <= pl.gold && !['chair'].includes(w.id)), w = pl.sealed || !opts.length || Math.random() < .35 ? 'ball' : rnd(opts).id;
  const b = bossOf(en), pipes = en.fort.map((q, i) => q && q.t === 'pipe' ? { x: cellX(en.i, Math.floor(i / ROWS)), y: i % ROWS + .5 } : null).filter(Boolean), t = pipes.length && Math.random() < .3 ? rnd(pipes) : b;
  const q = bestAim(Gm.shooter, w, t), e = Gm.err; Gm.err = Math.max(.03, Gm.err * .88); pl.w = w;
  const a = Math.round(q.a + (Math.random() - .5) * 60 * e), p = Math.round(Math.max(30, Math.min(maxP(pl), q.p * (1 + (Math.random() - .5) * 1.6 * e)))), a0 = pl.a, p0 = pl.p, g = Gm; let k = 0;
  const iv = setInterval(() => { if (Gm !== g || Gm.phase !== 'aim') return clearInterval(iv); k++; pl.a = a0 + (a - a0) * k / 22; pl.p = p0 + (p - p0) * k / 22; if (k >= 22) { clearInterval(iv); pl.a = a; pl.p = p; setTimeout(() => { if (Gm === g && Gm.phase === 'aim') doFire(a, p, w); }, 350); } }, 40);
}

// ---------- мережа ----------
const lobby = new Map(); let invite = null, pendingInv = null;
function sendTurn(t, d) { const L = Rel.log[Gm.step] = Rel.log[Gm.step] || [], m = { t, d: { ...d, mid: Gm.mid, to: Gm.opp, s: Gm.step, k: L.length } }; L.push(m); Rel.sent = Date.now(); net.send(t, m.d); }
const got = () => { const q = Gm.inbox[Gm.step] || []; let n = 0; while (q[n]) n++; return n; };
function onMsg(m) {
  const d = m.d || {};
  if (Gm && Gm.mode === 'online' && Gm.opp === m.f && !(m.t === 'bye' && d.x)) { Gm.seen = Date.now(); Gm.away = 0; Gm.bye = m.t === 'bye'; }
  if (m.t === 'lob') { if (Gm && Gm.mode === 'online' && Gm.phase !== 'over' && Gm.wait && m.f !== Gm.opp && m.f[0] === 'u' && m.f.split('-')[0] === Gm.opp.split('-')[0]) gameOver('fled'); lobby.set(m.f, { name: d.n, busy: d.b, last: performance.now() }); drawLobby(); return; }
  if (m.t === 'bye') { lobby.delete(m.f); drawLobby(); return; }
  if (d.to && d.to !== net.me.id) return;
  if (m.t === 'can') { if (invite && invite.mid === d.mid) { invite = null; hideToast(); } return; }
  if (m.t === 'inv') {
    if (pendingInv && pendingInv.to === m.f) { if (net.me.id < m.f) return sendInv(); invite = { from: m.f, name: d.n, mid: d.mid, seed: d.seed }; hideToast(); return accept(); }
    if (Gm && Gm.mid === d.mid) { net.send('acc', { to: m.f, mid: d.mid, n: net.me.name }); return; }
    if (Gm && Gm.phase !== 'over') { net.send('dec', { to: m.f, mid: d.mid, busy: 1 }); return; }
    invite = { from: m.f, name: d.n, mid: d.mid, seed: d.seed };
    toast(`${esc(d.n)} іде на штурм твоєї ГРП!`, [['Прийняти', '#4fae32', accept], ['Не зараз', '#8a6b48', () => { net.send('dec', { to: invite.from, mid: invite.mid }); invite = null; }]]); haptic('heavy'); tone(660, 880, .2, 'triangle', .1); return;
  }
  if (m.t === 'st') { onStatus(m, d); if (!(pendingInv && d.mid === pendingInv.mid)) return; }
  if ((m.t === 'acc' || m.t === 'st') && pendingInv && d.mid === pendingInv.mid) { hideToast(); const s = pendingInv.seed; pendingInv = null; newGame({ mode: 'online', mid: d.mid, seed: s, opp: m.f, me: 0, names: [net.me.name, (m.t === 'acc' ? d.n : (net.peers.get(m.f) || {}).name) || 'Колега'] }); return; }
  if (m.t === 'dec' && pendingInv && d.mid === pendingInv.mid) { pendingInv = null; toast(d.busy ? 'Колега зараз у бою, спробуй пізніше' : 'Колега відмовився', [['Ок', '#8a6b48']]); return; }
  if (!Gm || Gm.mode !== 'online' || d.mid !== Gm.mid) return;
  if (m.t === 'aim') { if (Gm.phase === 'aim' && Gm.shooter !== Gm.me) { const o = foe(); o.a = d.a; o.p = d.p; o.w = d.w; ui(); } return; }
  if (m.t === 'leave') { gameOver('fled'); return; }
  if (m.t === 'end') { if (Gm.phase === 'over') return; if (Gm.step || Gm.sent) return gameOver('late'); toMenu(); toast('Виклик уже застарів, виклич ще раз', [['Ок', '#8a6b48']]); return; }
  if (['fort', 'fire', 'res'].includes(m.t)) (Gm.inbox[d.s] = Gm.inbox[d.s] || [])[d.k] = m;
}
function onStatus(m, d) {
  if (pendingInv && d.mid === pendingInv.mid) return;
  if (!Rel || Rel.mid !== d.mid || Rel.dead) { net.send('end', { mid: d.mid, to: m.f }); return; }
  if (Date.now() - Rel.sent < 1200) return; const L = Rel.log[d.s];
  if (L && d.n < L.length) { Rel.sent = Date.now(); for (const q of L.slice(d.n)) net.send(q.t, q.d); }
}
let tickAt = Date.now();
setInterval(() => {
  const now = Date.now(), gap = now - tickAt; tickAt = now;
  if (!Gm || Gm.mode !== 'online' || Gm.phase === 'over') { $('link').hidden = true; return; }
  const live = net.live(); if (!live || gap > 3000) { Gm.away += gap; Gm.seen = Math.min(now, Gm.seen + gap); } if (Gm.away > 90000) return gameOver('late');
  const quiet = now - Gm.seen, left = Math.ceil(((Gm.bye ? 20000 : 60000) - quiet) / 1000); if (left <= 0) return gameOver('fled');
  Gm.wait = !live || quiet > 7000 || !!Gm.bye; $('link').hidden = !Gm.wait;
  if (Gm.wait) $('link').textContent = !live ? '📡 У тебе зник зв\'язок, відновлюю… Бій не пропаде' : `📡 ${foe().name} без зв'язку. Чекаю ще ${left} с`;
  if (live && now - (Gm.stAt || 0) > 1900) { Gm.stAt = now; net.send('st', { mid: Gm.mid, to: Gm.opp, s: Gm.step, n: got() }); }
}, 1000);
function inboxStep() {
  if (Gm.mode !== 'online') { if (Gm.phase === 'wait') reveal(); return; }
  const q = Gm.inbox[Gm.step] || [];
  if (Gm.phase === 'wait' && q[0]) { dec(foe(), q[0].d.f); foe().gold = q[0].d.g; reveal(); }
  else if (Gm.phase === 'aim' && Gm.shooter !== Gm.me && q[0]) { const d = q[0].d; foe().w = d.w; doFire(d.a, d.p, d.w); }
  else if (Gm.phase === 'hold' && q[1]) { const d = q[1].d; Gm.P.forEach((pl, i) => { dec(pl, d.f[i]); pl.gold = d.g[i]; pl.sealed = d.sl[i]; }); Gm.stat = d.st; afterShot(); }
}
function drawLobby() {
  const el = $('lobby'); if (!net || net.status !== 'online') { el.innerHTML = '<h3>Онлайн недоступний</h3><div class="empty">Немає зв\'язку. Можна штурмувати Дуденка.</div>'; return; }
  const now = performance.now(); for (const [id, p] of lobby) if (now - p.last > 9000 || !net.peers.has(id)) lobby.delete(id);
  el.innerHTML = '<h3>● Онлайн у службі</h3>' + ([...lobby.entries()].map(([id, p]) => `<div class="p"><span>${esc(p.name)}</span>${p.busy ? '<span class="busy">у бою…</span>' : `<button data-id="${esc(id)}" data-n="${esc(p.name)}">Викликати</button>`}</div>`).join('') || '<div class="empty">Поки нікого. Поклич колегу або грай з Дуденком.</div>');
  el.querySelectorAll('button').forEach((b) => b.onclick = () => { audio(); challenge(b.dataset.id, b.dataset.n); });
}
function sendInv() { net.send('inv', { to: pendingInv.to, n: net.me.name, mid: pendingInv.mid, seed: pendingInv.seed }); }
function challenge(id, name) {
  if (!lobby.has(id)) { toast(`${esc(name)} вже вийшов з гри`, [['Ок', '#8a6b48']]); return; }
  if (invite && invite.from === id) { hideToast(); accept(); return; }
  const mid = net.me.id + ':' + Date.now(); pendingInv = { to: id, mid, seed: Math.floor(Math.random() * 1e9) }; sendInv();
  toast(`Чекаю, поки ${esc(name)} прийме виклик…`, [['Скасувати', '#8a6b48', () => { if (pendingInv) net.send('can', { to: id, mid }); pendingInv = null; }]]);
  setTimeout(() => { if (pendingInv && pendingInv.mid === mid) { net.send('can', { to: id, mid }); pendingInv = null; toast(`${esc(name)} не відповів`, [['Ок', '#8a6b48']]); } }, 30000);
}
function accept() {
  const iv = invite; invite = null; pendingInv = null; if (!iv) { toast('Виклик уже скасовано', [['Ок', '#8a6b48']]); return; }
  net.send('acc', { to: iv.from, mid: iv.mid, n: net.me.name }); newGame({ mode: 'online', mid: iv.mid, seed: iv.seed, opp: iv.from, me: 1, names: [iv.name, net.me.name] });
}
function toast(html, btns) { $('toastT').innerHTML = html; const b = $('toastB'); b.innerHTML = ''; for (const [t, col, fn] of btns) { const x = document.createElement('button'); x.textContent = t; x.style.background = col; x.onclick = () => { hideToast(); fn && fn(); }; b.appendChild(x); } $('toast').classList.add('on'); }
function hideToast() { $('toast').classList.remove('on'); }

// ---------- камера й інтерфейс ----------
let spying = 0;
const aspect = () => { const f = $('field'); return f.clientWidth / Math.max(1, f.clientHeight); };
function camFort(side) { const w = Math.max(9.6, 9.8 * aspect()); World.focus({ x: (side ? 1 : -1) * 8.5, y: 3.3, w, tilt: .16, yaw: 0 }); }
function camWide() { const w = Math.max(27, 15 * aspect()); World.focus({ x: 0, y: Math.min(8.5, 2.3 + w / aspect() * .17), w, tilt: .17, yaw: 0 }); }
function spyOff() { spying = 0; $('spy').textContent = '🔭 Оглянути'; }
$('spy').onclick = () => { if (!Gm) return; spying = (spying + 1) % 3; if (spying === 1) { camFort(1 - Gm.me); $('spy').textContent = '🔭 Чужа'; } else if (spying === 2) { Gm.phase === 'build' ? camWide() : camFort(Gm.me); $('spy').textContent = Gm.phase === 'build' ? '🔭 Усе' : '🔭 Своя'; } else { Gm.phase === 'build' ? camFort(Gm.me) : camWide(); spyOff(); } };
let sayT = 0; function say(t) { $('banner').textContent = t; $('banner').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('banner').classList.remove('on'), 2300); }
const canAct = () => Gm && Gm.phase === 'aim' && Gm.shooter === Gm.me;
const SVG = {
  wood: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="5.4" rx="1.4" fill="#d08a45"/><rect x="2" y="9.3" width="20" height="5.4" rx="1.4" fill="#b87334"/><rect x="2" y="15.6" width="20" height="5.4" rx="1.4" fill="#dc9850"/></svg>',
  brick: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="18" rx="2" fill="#8d7f6d"/><g fill="#d8c9ac"><rect x="3" y="4" width="8.4" height="4.7" rx="1"/><rect x="12.6" y="4" width="8.4" height="4.7" rx="1"/><rect x="3" y="9.7" width="4" height="4.7" rx="1"/><rect x="8" y="9.7" width="8.2" height="4.7" rx="1"/><rect x="17.2" y="9.7" width="3.8" height="4.7" rx="1"/><rect x="3" y="15.4" width="8.4" height="4.7" rx="1"/><rect x="12.6" y="15.4" width="8.4" height="4.7" rx="1"/></g></svg>',
  steel: '<svg viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="2" fill="#93a8bb" stroke="#4e6172" stroke-width="2"/><path d="M5 5l14 14M19 5L5 19" stroke="#5f7488" stroke-width="2.4"/><circle cx="12" cy="12" r="2.2" fill="#d6e2ec"/></svg>',
  pipe: '<svg viewBox="0 0 24 24"><rect x="7.5" y="2" width="9" height="20" fill="#ffc61a"/><rect x="5" y="2" width="14" height="3.6" rx="1" fill="#c98f00"/><rect x="5" y="18.4" width="14" height="3.6" rx="1" fill="#c98f00"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="#e2352b" stroke-width="2.2"/></svg>',
  gun: '<svg viewBox="0 0 24 24"><g transform="rotate(-32 10 13)"><rect x="6" y="9" width="16" height="7" rx="2" fill="#3d4a58"/><rect x="19.5" y="8" width="3" height="9" rx="1" fill="#ffcb2e"/><circle cx="7" cy="12.5" r="4" fill="#3d4a58"/></g><circle cx="8" cy="18" r="4.4" fill="#7a5433"/><circle cx="8" cy="18" r="1.7" fill="#ffcb2e"/></svg>',
  dome: '<svg viewBox="0 0 24 24"><path d="M3 6a10 10 0 0 0 15 11z" fill="#eef3f7" stroke="#5f7488" stroke-width="1.6"/><path d="M11 11l7-7" stroke="#5f7488" stroke-width="1.8"/><circle cx="18.4" cy="4" r="2.2" fill="#e2352b"/><path d="M8 22l3-6 4 6z" fill="#5f7488"/></svg>',
};
let stripKey = '';
function ui() {
  if (!Gm) return; const m = me();
  for (const pl of Gm.P) { $('n' + pl.i).textContent = pl.name; const z = bossOf(pl), h = z ? Math.max(0, z.cell.hp) : 0; $('h' + pl.i).style.width = h + '%'; $('h' + pl.i).style.background = h > 60 ? '#4fae32' : h > 30 ? '#ff9a1f' : '#e2352b'; $('p' + pl.i).classList.toggle('on', Gm.phase === 'aim' && Gm.shooter === pl.i); }
  $('round').textContent = `раунд ${Math.min(ROUNDS, roundN() + 1)}/${ROUNDS}`;
  $('wind').textContent = Gm.shooter === undefined ? '' : !Gm.wind ? 'штиль' : `вітер ${Gm.wind < 0 ? '← ' : ''}${Math.abs(Gm.wind)}${Gm.wind > 0 ? ' →' : ''}`;
  const b = ['build', 'wait', 'reveal'].includes(Gm.phase); if ($('buildP').hidden === b) { $('buildP').hidden = !b; $('fireP').hidden = b; World.resize(); b ? camFort(Gm.phase === 'reveal' ? 1 - Gm.me : Gm.me) : camWide(); }
  if (b) {
    const act = Gm.phase === 'build', dmg = m.fort.filter((q) => q && q.t !== 'boss' && q.hp < q.max), fc = dmg.reduce((s, q) => s + fixCost(q), 0), t = tool === 'del' ? 'Знести блок: свіжий повертає всі гроші' : tool === 'boss' ? 'Пересадити начальника: тисни на вільну клітинку' : BL[tool].d;
    $('bHint').innerHTML = act ? `<b style="color:#ffcb2e;font-size:14px">${m.gold} грн</b> · ${t}` : Gm.mode === 'online' && Gm.phase === 'wait' ? 'Готово! Суперник ще будує…' : 'До бою!';
    const key = 'b' + tool + act + BLOCKS.map((q) => m.gold >= q.cost).join();
    if (key !== stripKey) { stripKey = key; const s = $('bStrip').scrollLeft; $('bStrip').innerHTML = BLOCKS.map((q) => `<button class="it ${tool === q.id ? 'sel' : ''} ${m.gold < q.cost || !act ? 'no' : ''}" data-t="${q.id}"><i>${SVG[q.id]}</i>${q.name}<b>${q.cost}</b></button>`).join('') + `<button class="it ${tool === 'boss' ? 'sel' : ''}" data-t="boss"><i>👷</i>Начальник<b>0</b></button><button class="it ${tool === 'del' ? 'sel' : ''}" data-t="del"><i>🔨</i>Знести<b>&nbsp;</b></button>`; $('bStrip').scrollLeft = s; $('bStrip').querySelectorAll('button').forEach((x) => x.onclick = () => { tool = x.dataset.t; SFX.put(); ui(); }); }
    $('fix').textContent = dmg.length ? `🔧 Залатати (${fc})` : '🔧 Все ціле'; $('fix').disabled = !act || !dmg.length || m.gold < 1; $('auto').disabled = !act; $('ready').disabled = !act;
  } else {
    const act = canAct(), s = Gm.shooter === undefined ? m : Gm.P[Gm.shooter], show = act ? m : m, w = WP[m.w];
    $('fHint').innerHTML = `<b style="color:#ffcb2e;font-size:14px">${m.gold} грн</b> · ${m.sealed ? '🔒 Опломбовано: лише балон' : act && !gunOf(m) ? 'Гармати немає, стріляєш із рогатки' : w.d}`;
    const key = 'f' + m.w + act + m.sealed + WEAPONS.map((q) => m.gold >= q.cost).join();
    if (key !== stripKey) { stripKey = key; const sc = $('fStrip').scrollLeft; $('fStrip').innerHTML = WEAPONS.map((q) => `<button class="it ${m.w === q.id ? 'sel' : ''} ${m.gold < q.cost || (m.sealed && q.cost) ? 'no' : ''}" data-t="${q.id}"><i>${q.e}</i>${q.name}<b>${q.cost || '∞'}</b></button>`).join(''); $('fStrip').scrollLeft = sc; $('fStrip').querySelectorAll('button').forEach((x) => x.onclick = () => { const q = WP[x.dataset.t]; if (m.sealed && q.cost) { say('Зброю опломбовано'); SFX.no(); return; } if (q.cost > m.gold) { say('Не вистачає грошей'); SFX.no(); return; } m.w = q.id; SFX.put(); aimChanged(); }); }
    const a = Math.round(s.a); $('ang').textContent = (s.i ? 180 - a : a) + '°'; $('pow').textContent = Math.round(s.p);
    $('fireP').querySelectorAll('.ctl button').forEach((x) => { x.disabled = !act; }); $('fire').disabled = !act; $('fire').textContent = act ? 'ВОГОНЬ!' : Gm.phase === 'aim' ? 'Хід суперника' : '…';
  }
}
let aimAt = 0;
function aimChanged() { ui(); if (Gm.mode === 'online' && canAct()) { const n = performance.now(); if (n - aimAt > 160) { aimAt = n; const p = me(); net.send('aim', { mid: Gm.mid, to: Gm.opp, a: p.a, p: p.p, w: p.w }); } } }
function nudge(k, d) { if (!canAct()) return; const m = me(); if (k === 'a') m.a = Math.max(0, Math.min(180, m.a + (m.i ? -d : d))); else m.p = Math.max(10, Math.min(maxP(m), m.p + d)); aimChanged(); }
document.querySelectorAll('#fireP .ctl button').forEach((b) => { let t1, t2; const stop = () => { clearTimeout(t1); clearInterval(t2); }, go = () => nudge(b.dataset.k, +b.dataset.d); b.addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); go(); t1 = setTimeout(() => { t2 = setInterval(go, 55); }, 330); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach((v) => b.addEventListener(v, stop)); });
$('fire').onclick = () => { if (!canAct()) return; audio(); const p = me(); p.a = Math.round(p.a); p.p = Math.round(p.p); if (Gm.mode === 'online') sendTurn('fire', { a: p.a, p: p.p, w: p.w }); doFire(p.a, p.p, p.w); };
$('ready').onclick = () => { audio(); if (!gunOf(me()) && me().gold < BL.gun.cost && Gm.phase === 'build') say('Гармати немає: стрілятимеш із рогатки'); submitFort(); };
$('auto').onclick = () => { audio(); if (Gm.phase !== 'build') return; const m = me(); fixAll(m); let n = buildPlan(m, PLANS[Gm.plan]); if (!n && !m.fort.some((q) => q && q.fresh)) say('На це вже не вистачає грошей'); else say('Бригада впоралась'); SFX.put(); ui(); };
$('fix').onclick = () => { audio(); if (Gm.phase === 'build' && fixAll(me())) SFX.put(); ui(); };
const cv = $('c'); let drag = null;
const cellAt = (e) => { const q = World.pick(e.clientX, e.clientY), i = at(me(), q.x, Math.max(0, q.y)); return i < 0 || q.y < -.7 ? null : { c: Math.floor(i / ROWS), r: i % ROWS }; };
function buildTouch(e, first) {
  const q = cellAt(e); if (!q) { World.setGhost(0, -1); return; } const m = me(), key = q.c + ',' + q.r; if (drag.done.has(key)) return;
  const was = m.fort[I(q.c, q.r)]; if (!first && (tool === 'boss' || (was && tool !== 'del'))) return;
  const ok = place(m, q.c, q.r, tool); drag.done.add(key); World.setGhost(Gm.me, q.c, q.r, ok);
  if (ok) { SFX.put(); haptic('light'); } else if (first) { SFX.no(); if (!was && tool !== 'del') say(tool !== 'boss' && m.gold < BL[tool].cost ? 'Не вистачає грошей' : 'Тут воно не втримається'); }
  ui();
}
function aimTouch(e) { const m = me(), z = muzzle(m), q = World.pick(e.clientX, e.clientY, 0), dx = q.x - z.x, dy = q.y - z.y, d = Math.hypot(dx, dy); if (d < .6) return; let a = Math.atan2(dy, dx) * 180 / Math.PI; if (a < -90) a = 180; m.a = Math.max(0, Math.min(180, Math.round(a))); m.p = Math.round(Math.max(10, Math.min(maxP(m), 20 + d * 7.5))); aimChanged(); }
cv.addEventListener('pointerdown', (e) => { audio(); if (!Gm) return; drag = { done: new Set() }; if (Gm.phase === 'build' && !spying) buildTouch(e, true); else if (canAct() && !spying) aimTouch(e); });
cv.addEventListener('pointermove', (e) => { if (!drag || !Gm || spying) return; if (Gm.phase === 'build') buildTouch(e, false); else if (canAct()) aimTouch(e); });
['pointerup', 'pointercancel', 'pointerleave'].forEach((v) => cv.addEventListener(v, () => { drag = null; World.setGhost(0, -1); }));
function toMenu() { Gm = null; $('hudAll').hidden = $('buildP').hidden = $('fireP').hidden = true; $('over').classList.remove('on'); $('start').classList.add('on'); $('link').hidden = true; World.resize(); World.setGrid(0, false); World.setAim(null); World.setTrail(null); stripKey = ''; demo(); drawLobby(); }
$('quit').onclick = () => { if (!Gm) return; if (Gm.mode === 'online' && Gm.phase !== 'over') { net.send('leave', { mid: Gm.mid, to: Gm.opp }); Rel.dead = true; } toMenu(); };
$('toMenu').onclick = () => { toMenu(); Rating.load('forts').then(menuTop); };
const playBot = () => { audio(); newGame({ mode: 'bot', seed: Math.floor(Math.random() * 1e9), me: 0, names: [net ? net.me.name : 'Ти', 'Дуденко'] }); };
$('vsBot').onclick = playBot;
$('again').onclick = () => { if (Gm && Gm.mode === 'online') { const id = Gm.opp, n = foe().name; toMenu(); challenge(id, n); } else playBot(); };
$('callBtn').onclick = () => {
  const share = 'https://t.me/share/url?url=' + encodeURIComponent('https://t.me/gazmerezhiche_bot?startapp=forts') + '&text=' + encodeURIComponent('Будуй фортецю, іду на штурм твоєї ГРП 🏰');
  let w = null; try { w = window.parent.Telegram.WebApp; } catch (e) {} if (!w || !w.initData) w = tg; try { if (w && w.initData) { w.openTelegramLink(share); return; } } catch (e) {} window.open(share, '_blank');
};

// ---------- цикл ----------
let lastT = performance.now(), acc = 0, demoF = null;
function demo() { const f = PLANS.slice(0, 2).map((p, s) => { const a = new Array(COLS * ROWS).fill(null); p.slice().reverse().forEach((l, r) => [...l].forEach((ch, c) => { if (KEYS[ch]) a[I(c, r)] = mkCell(KEYS[ch], s === 1); })); return a; }); demoF = f; World.setHill((x) => 5 * Math.exp(-((x / 1.55) ** 2)) - 1.9); World.focus({ x: 0, y: 4.5, w: 26, tilt: .2, yaw: .1 }); }
function frame(now) {
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if (Gm) {
    if (['fly', 'settle'].includes(Gm.phase)) {
      acc += dt * 60;
      while (acc >= 1 && Gm && ['fly', 'settle'].includes(Gm.phase)) {
        acc--; if (Gm.phase === 'fly') flyStep(); runQueue();
        if (Gm.phase === 'fly' && !Gm.projs.length) { Gm.phase = 'settle'; Gm.settle = 0; ui(); }
        if (Gm.phase === 'settle') { Gm.settle++; if (Gm.settle === 14 || (Gm.settle > 14 && Gm.settle % 24 === 0)) { let m = false; for (const pl of Gm.P) m = collapse(pl) || m; if (m) { Gm.settle = 15; SFX.crash(); } ui(); } if (Gm.settle > 75 && !Gm.queue.length) { finishShot(); break; } }
      }
      const p = Gm && Gm.projs && Gm.projs[0];
      if (Gm && !spying && p) { const w = Math.max(17, 13 * aspect()); World.focus({ x: Math.max(-6, Math.min(6, p.x * .8)), y: Math.max(4.5, p.y * .75 + 1), w }); }
      else if (Gm && Gm.phase === 'settle' && !spying) { const w = Math.max(14, 11 * aspect()); World.focus({ x: (Gm.shooter ? -1 : 1) * 6.6, y: 3.8, w }); }
    } else {
      acc = 0;
      if (Gm.phase === 'reveal') { Gm.rev += dt; if (Gm.rev > (roundN() ? 1.4 : 2.4)) nextStep(); }
      else inboxStep();
      if (Gm && ['build', 'aim'].includes(Gm.phase) && !Gm.wait) {
        Gm.timer -= dt;
        if (Gm.phase === 'build' && Gm.timer <= 0) submitFort();
        else if (canAct() && Gm.timer <= 0) $('fire').onclick();
        else if (Gm.phase === 'aim' && Gm.mode === 'online' && !canAct() && Gm.timer < -60) gameOver('fled');
      }
    }
  }
  if (Gm) {
    $('timer').textContent = ['build', 'aim'].includes(Gm.phase) ? Math.max(0, Math.ceil(Gm.timer)) : '';
    // чужу фортецю під час будівництва першого раунду не видно
    World.syncForts(Gm.P.map((q) => q.fort), roundN() === 0 && ['build', 'wait'].includes(Gm.phase) ? 1 - Gm.me : -1);
    for (const pl of Gm.P) { const g = gunOf(pl); if (g) World.aimBarrel(g.cell, pl.a * Math.PI / 180); }
    World.syncShots(Gm.projs.map((p) => { return p; }));
    if (canAct()) { const m = me(), s = launch(m.i, m.a, m.p, m.w)[0], pts = []; for (let i = 0; i < 38; i++) { stepShot(s, Gm.wind, true); if (i % 4 === 0) pts.push({ x: s.x, y: s.y }); } World.setAim(pts); } else World.setAim(null);
  } else if (demoF) { World.syncForts(demoF); World.syncShots([]); World.focus({ yaw: Math.sin(now / 5000) * .22 }); }
  World.render(dt, { wind: Gm && Gm.wind });
  requestAnimationFrame(frame);
}
World.init($('c')); demo(); World.focus({}, true); window.addEventListener('resize', () => { World.resize(); if (Gm) { ['build', 'wait'].includes(Gm.phase) ? camFort(Gm.me) : camWide(); } });
Net.connect('forts-1', onMsg).then((n) => { net = n; drawLobby(); const beat = () => { n.send('lob', { n: n.me.name, b: Gm && Gm.phase !== 'over' ? 1 : 0 }); if (!Gm) drawLobby(); }; beat(); setInterval(beat, 3000); });
Rating.load('forts').then(menuTop);
requestAnimationFrame(frame);
