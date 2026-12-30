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
const { COLS, ROWS, UG, SEA, cellX } = World;
const G = .0042, WINDK = .000042, VMAX = .345, ROUNDS = 8, BUILD1 = 75, BUILD = 30, AIM = 40, GOLD0 = 340, INCOME = 50, DOME_R = 2.5, LEAK = ROUNDS - 3;
const BLOCKS = [
  { id: 'wood', name: 'Дошка', cost: 4, hp: 34, d: 'Дешева, але горить і боїться сокири' },
  { id: 'sand', name: 'Мішки', cost: 7, hp: 45, d: 'Мішки з піском: вибух по них удвічі слабший, і прикривають за двох' },
  { id: 'brick', name: 'Цегла', cost: 9, hp: 65, d: 'Надійна стіна за нормальні гроші. Годиться й під землю' },
  { id: 'conc', name: 'Бетон', cost: 16, hp: 110, d: 'Не горить і не іржавіє. Годиться й під землю' },
  { id: 'steel', name: 'Сталь', cost: 20, hp: 140, d: 'Найміцніша, але іржа, грибок і магніт її люблять' },
  { id: 'rubber', name: 'Гума', cost: 14, hp: 40, d: 'Снаряд відскакує від неї один раз. Може й назад прилетіти' },
  { id: 'pipe', name: 'Газ', cost: 12, hp: 40, d: '+18 грн щораунду, але вибухає. Можна сховати під землю' },
  { id: 'gun', name: 'Гармата', cost: 30, hp: 95, d: 'Стріляють усі разом, до 4 гармат залпом. Без жодної лише рогатка' },
  { id: 'dome', name: 'Тарілка', cost: 36, hp: 70, d: 'Невеликий купол приймає удари, поки цілий. Не більше двох' },
  { id: 'aa', name: 'ППО', cost: 24, hp: 60, d: 'Збиває один літак, дрон, рій чи десант за залп' },
  { id: 'medic', name: 'Ремонт', cost: 26, hp: 50, d: 'Бригада щораунду лагодить сусідні блоки' },
  { id: 'earth', name: 'Земля', cost: 3, hp: 60, d: 'Засипати яму під землею' },
];
const TYPES = ['wood', 'brick', 'steel', 'pipe', 'gun', 'dome', 'boss', 'earth', 'sand', 'conc', 'rubber', 'aa', 'medic', 'gift'];
const ABOVE = ['wood', 'sand', 'rubber', 'gun', 'dome', 'aa', 'medic'], BURNS = ['wood', 'sand', 'pipe', 'rubber', 'gift'], BUNKER = 50;
const BL = Object.fromEntries(BLOCKS.map((b) => [b.id, b])); BL.boss = { id: 'boss', name: 'Начальник', cost: 0, hp: 100 }; BL.gift = { id: 'gift', name: 'Подарунок', cost: 0, hp: 30 };
const SIDE = { r: 1.15, dmg: 48 }; // додаткові гармати залпу
const WP = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
const KEYS = { W: 'wood', B: 'brick', S: 'steel', P: 'pipe', G: 'gun', D: 'dome', O: 'boss', N: 'sand', C: 'conc', R: 'rubber', A: 'aa', M: 'medic', E: 'earth' };
// два нижні рядки плану це підземелля
const PLANS = [
  ['...G....', '..BBB...', '..BBBC..', '.BBBBCN.', '.BBOBCNN', '.BBBBCNN', 'EEEEEEEE', 'EEEEEEEE'],
  ['..G..A..', '..BBBB..', '.BBBBCC.', '.BOBBCC.', 'NBBBBCCN', 'EEEEEEEE', 'EEEEEEEE'],
  ['...G....', '..BBB...', '.BBBBC..', 'PBOBBCC.', 'PBBBBCSN', 'EEEEEEEE', 'EEEEEEEE'],
  ['....G...', '...BBB..', '..BCCCN.', '.NBCCCNN', 'EEEOEEEE', 'EEEEEEEE'],
  ['..G.A...', '..BBB...', '.BBBBN..', '.BOBBRN.', 'WBBBBNNN', 'EEEEEEEE', 'EEEEEEEE'],
];
const FORTS = [
  { n: 'Вежа', d: 'Дешева. Гроші лишаються на зброю' },
  { n: 'Цитадель', d: 'Товсті стіни та ППО' },
  { n: 'Газова база', d: 'Труби дають гроші' },
  { n: 'Бункер', d: 'Начальник під землею' },
];
// премія після раунду
const BONUS = [
  { id: 'gold', e: '💰', n: '+70 грн', d: 'Живими грішми', go: (pl) => { pl.gold += 70; } },
  { id: 'fix', e: '🔧', n: 'Капремонт', d: 'Усі стіни як нові', ok: (pl) => dmgd(pl) > .12, go: (pl) => pl.fort.forEach((q) => { if (q && q.t !== 'boss') { q.hp = q.max; q.nofix = 0; } }) },
  { id: 'heal', e: '☕', n: 'Кава шефу', d: 'Начальник +40 здоров\'я', ok: (pl) => hpOf(pl) < 80, go: (pl) => { const z = bossOf(pl).cell; z.hp = Math.min(100, z.hp + 40); } },
  { id: 'steel', e: '🛡️', n: 'Бронекабінет', d: 'Сталь навколо начальника', go: (pl) => { armor(pl); } },
  { id: 'dome', e: '📡', n: 'Тарілка', d: 'Купол приймає удари на себе', ok: (pl) => !pl.fort.some((q) => q && q.t === 'dome'), go: (pl) => { addTop(pl, 'dome', [5, 4, 6, 3, 2, 1]) > 1 && 0; } },
  { id: 'gun', e: '💥', n: 'Ще гармата', d: 'Залп стане потужнішим', ok: (pl) => pl.fort.filter((q) => q && q.t === 'gun').length < 3, go: (pl) => { addOne(pl, 'gun', [2, 4, 1, 3, 5, 0, 6, 7]); } },
  { id: 'aa', e: '🎯', n: 'ППО', d: 'Збиває літаки й десант', ok: (pl) => !pl.fort.some((q) => q && q.t === 'aa'), go: (pl) => { addOne(pl, 'aa', [4, 3, 5, 2, 6, 1]); } },
  { id: 'scope', e: '🔭', n: 'Далекомір', d: 'Цей раунд видно всю дугу', human: 1, go: (pl) => { pl.scope = 1; } },
];
const addOne = (pl, t, cols) => { for (const c of cols) if (addTop(pl, t, [c])) return 1; return 0; };
BONUS[4].go = (pl) => { addOne(pl, 'dome', [5, 4, 6, 3, 2, 1]); };
const wBonus = (id) => { const w = WP[id], n = w.cost < 20 ? 2 : 1; return { id: 'w' + id, w: id, e: w.e, n: w.name + (n > 1 ? ' ×2' : ''), d: w.d, go: (pl) => { pl.free[id] = (pl.free[id] || 0) + n; } }; };
const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const I = (c, r) => c * ROWS + r;
const mkCell = (t, foe) => ({ t, hp: BL[t].hp, max: BL[t].hp, used: 0, foe });
function initFort(pl) { pl.fort.fill(null); for (let c = 0; c < COLS; c++) for (let r = 0; r < UG; r++) pl.fort[I(c, r)] = mkCell('earth', pl.i !== Gm.me); pl.fort[I(2, UG)] = mkCell('boss', pl.i !== Gm.me); }
// набір зброї на раунд: у кожного свій, обидва бачать однаково
function rollOffer(pl, round) {
  const r = mulberry(Gm.seed + round * 977 + pl.i * 131 + 5), pick = (a, n) => { const o = []; a = a.slice(); while (o.length < n && a.length) o.push(a.splice(Math.floor(r() * a.length), 1)[0]); return o; };
  const atk = WEAPONS.filter((w) => w.cost && !w.self), self = WEAPONS.filter((w) => w.self);
  return pick(atk.filter((w) => w.cost < 20), 3).concat(pick(atk.filter((w) => w.cost >= 20), 3), pick(self, 2)).map((w) => w.id);
}
const avail = (pl, id) => id === 'ball' || pl.free[id] > 0 || (pl.offer.includes(id) && !pl.spent[id]); // куплену зброю беруть раз за раунд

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
const bossOf = (pl) => { const i = pl.fort.findIndex((q) => q && q.t === 'boss'); return i < 0 ? null : { i, c: Math.floor(i / ROWS), r: i % ROWS, cell: pl.fort[i], x: cellX(pl.side, Math.floor(i / ROWS)), y: cyR(i % ROWS) }; };
const gunOf = (pl) => { let b = null; pl.fort.forEach((q, i) => { if (q && q.t === 'gun' && !(q.frz > 0) && (!b || i % ROWS > b.r)) b = { i, r: i % ROWS, c: Math.floor(i / ROWS), cell: q }; }); return b; };
const muzzle = (pl) => { const g = gunOf(pl), b = bossOf(pl) || { c: 3, r: UG }; return g ? { x: cellX(pl.side, g.c), y: cyR(g.r) + .1, gun: g } : { x: cellX(pl.side, b.c), y: Math.max(.4, cyR(topRow(pl.fort, b.c, 0)) + .9) }; };
const canAct = () => Gm && Gm.phase === 'aim' && (seq() ? Gm.shooter === Gm.me : !Gm.shots[Gm.me]);
const locked = (pl) => pl.sealed || !gunOf(pl); // без гармати або з пломбою лише звичайне ядро
const costOf = (pl, w) => pl.free[w.id] > 0 ? 0 : w.cost;
const maxP = (pl) => gunOf(pl) ? 100 : 86;
const hill = (x) => Gm.hh * Math.exp(-((x / 1.55) ** 2)) - 1.9;
const press = () => 1 + Math.max(0, roundN() - 1) * .3; // з 3-го раунду тиск у мережі росте і все б'є сильніше
const windOf = (s) => { const r = mulberry(Gm.seed + s * 7919 + 13); return Math.round((r() * 2 - 1) * 8); };
const windFor = (s) => { const g = Gm.fx.gust; return g && g.by !== s.i ? (s.side === 1 ? 12 : -12) : windOf(Gm.step); };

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
  const q = pl.fort[i]; if (!q || dmg < 1) return; if (q.frz > 0 && q.t !== 'boss') dmg *= 1.6; if (q.t === 'boss') dmg = Math.min(45, dmg) * (pl.s.helmet ? .5 : 1); dmg = Math.round(dmg); // начальника одним ударом не винести if (dmg < 1) return;
  q.hp -= dmg; q.shk = .22; const c = Math.floor(i / ROWS), r = i % ROWS, x = cellX(pl.side, c), y = cyR(r);
  if (Gm.dealtTo && q.t !== 'earth') Gm.dealtTo[pl.i] += Math.min(dmg, dmg + Math.min(0, q.hp));
  if (q.t === 'boss') { if (!quiet || dmg > 5) World.word(x + (x > 0 ? 2 : -2), y + 1.6, '♥ −' + dmg, '#ff5a4e'); haptic('heavy'); if (q.hp < 0) q.hp = 0; return; }
  if (q.hp <= 0) {
    if (q.t === 'gun' && !pl.fort.some((z, k) => k !== i && z && z.t === 'gun')) { World.word(x, y + 1.6, 'ГАРМАТУ ЗБИТО!', '#7df3ff'); Gm.gunner = pl; }
    pl.fort[i] = null; if (q.t === 'earth') Gm.did++; else if (Gm.brokeOf) Gm.brokeOf[pl.i]++; World.debris(x, y, q.t, q.t === 'earth' ? 4 : 8); SFX.crash();
    if (q.t === 'pipe') Gm.queue.push({ x, y, t: 9, w: { r: 1.5, dmg: 36, mul: { boss: .45 } }, word: 'ГАЗ!' });
  } else World.debris(x, y, q.t, 2);
}
// вибух: блоки по дорозі гасять силу, тому товсті стіни справді рятують; земля прикриває бункер згори
function explode(x, y, w) {
  const R = w.r + .55, hits = [], amp = Gm.amp || 1;
  for (const pl of Gm.D) pl.fort.forEach((q, i) => {
    if (!q) return; const r = i % ROWS, cx = cellX(pl.side, Math.floor(i / ROWS)), cy = cyR(r), d = Math.max(0, Math.hypot(cx - x, cy - y) - .15); if (d > R) return;
    let cover = 0; const n = Math.ceil(d / .25), seen = new Set([i]);
    for (let k = 0; k < n; k++) { const j = at(pl, x + (cx - x) * k / n, y + (cy - y) * k / n); if (j >= 0 && !seen.has(j)) { seen.add(j); const o = pl.fort[j]; if (o && o.t !== 'boss') cover += o.t === 'sand' ? 2 : 1; } }
    let v = press() * amp * w.dmg * (1 - .55 * d / R) * (w.raw ? 1 : Math.pow(.55, cover)) * ((w.mul && w.mul[q.t]) || (q.t === 'earth' ? .5 : 1)) * (q.t === 'boss' ? .8 : 1);
    if (q.t === 'sand') v *= .5; if (r < UG && q.t !== 'earth' && y > -.05 && !w.raw) v *= .8;
    hits.push([pl, i, v, w.burn && cover < 2 && (BURNS.includes(q.t) || (w.burn > 3 && q.t === 'brick'))]);
  });
  for (const [pl, i, d, f] of hits) { if (f) pl.fort[i].burn = w.burn; hurtCell(pl, i, d); }
  const sum = Math.round(hits.reduce((z, h) => z + (h[0].fort[h[1]] && h[0].fort[h[1]].t === 'earth' ? 0 : h[2]), 0)); if (sum > 4 && (w.r > 1 || Math.random() < .35)) { Gm.wy = (Gm.wy || 0) + 1; World.word(x - (x > 0 ? 1.6 : -1.6), y + .6 + (Gm.wy % 3) * 1.5, '−' + sum, sum > 200 ? '#ffcb2e' : '#ffffff', sum > 200 ? .8 : .6); }
  World.boom(x, y, w.r); SFX.boom(w.r); haptic('medium');
}
function at(pl, x, y) { // яка клітинка фортеці в точці
  const k = pl.side ? x : -x, c = COLS - 1 - Math.round(k - World.FRONT), r = Math.floor(y + UG);
  return c < 0 || c >= COLS || r < 0 || r >= ROWS ? -1 : I(c, r);
}
const colAt = (x) => Math.max(0, Math.min(COLS - 1, COLS - 1 - Math.round(Math.abs(x) - World.FRONT)));

// купол стоїть, поки ціла тарілка: снаряд вибухає об нього
function domeStop(p) {
  if (p.dig || p.fl === 'sky') return false; const en = Gm.D[1 - p.o];
  for (let i = 0; i < en.fort.length; i++) {
    const q = en.fort[i]; if (!q || q.t !== 'dome' || q.off) continue; const x = cellX(en.side, Math.floor(i / ROWS)), y = cyR(i % ROWS) + .3;
    if (Math.hypot(x - p.x, y - p.y) > DOME_R) continue;
    q.zap = 1; const d = Math.round((p.w.id === 'rust' ? 90 : Math.min(90, p.w.dmg || 45)) * press() * (p.amp || 1)); World.boom(p.x, p.y, .8); SFX.boom(.6); hurtCell(en, i, d); World.word(p.x, p.y + 1, en.fort[i] ? 'КУПОЛ −' + d : 'КУПОЛ ПРОБИТО!', '#7df3ff', .8); tone(1800, 500, .25, 'sawtooth', .05);
    if (p.w.tag === 'dome' && p.w.fx) for (const k of p.w.fx) if (k !== 'acid') FX[k]({ p, w: p.w, x: p.x, y: p.y, sh: Gm.D[p.o], en, on: true, c: colNear(en, p.x) });
    return true;
  }
  return false;
}
// дзеркало й ППО того, в кого стріляють
function guard(p) {
  const en = Gm.D[1 - p.o], dir = p.o ? -1 : 1; if (p.dig || p.fl === 'sky' || Math.sign(p.x) !== dir || Math.abs(p.x) < 1.6) return null;
  if (en.s.mirror && !p.mir) { en.s.mirror = 0; p.mir = 1; p.o = 1 - p.o; p.vx = -p.vx; p.out = 1; p.fly = 0; p.hm = 0; World.word(p.x, p.y + 1, 'ДЗЕРКАЛО!', '#bfeaff'); tone(1500, 2200, .2, 'sine', .08); did(); return null; }
  if (p.air) for (let i = 0; i < en.fort.length; i++) {
    const q = en.fort[i]; if (!q || q.t !== 'aa' || q.used || q.off || q.frz > 0) continue; const x = cellX(en.side, Math.floor(i / ROWS)), y = cyR(i % ROWS);
    if (Math.hypot(x - p.x, y - p.y) > 5.2) continue;
    q.used = 1; World.beam(x, y + .5, p.x, p.y); World.boom(p.x, p.y, .9); SFX.boom(.5); World.word(p.x, p.y + 1.2, 'ЗБИТО!', '#8dff8a', .85); tone(1400, 300, .2, 'square', .06); return { gone: 1 };
  }
  return null;
}
// один крок снаряда; повертає подію або null
function stepShot(p, wind, sim) {
  p.t++; const dir = p.o ? -1 : 1, en = Gm.D[1 - p.o], fl = p.fl;
  if (fl === 'sky') return p.t > 26 ? { sky: 1 } : null;
  if (p.dig) { // під землею: торпеда йде до берега, кріт риє до начальника
    if (p.swim) { p.x += dir * .11; if (p.t % 4 === 0) World.puff(p.x, -.2, 1.5, '#bfeaff', .2, .5); return Math.abs(p.x) >= World.FRONT + .5 ? { hit: 1 } : null; }
    const b = bossOf(en), tx = b ? b.x : dir * World.CX, s = Math.sign(tx - p.x) || dir; p.y = -.5; p.x += Math.max(-.08, Math.min(.08, tx - p.x));
    const j = at(en, p.x + s * .35, p.y), q = j >= 0 && en.fort[j];
    if (q && q.t !== 'earth') return { hit: 1 };
    if (q) hurtCell(en, j, 999, true);
    if (p.t % 5 === 0) World.puff(p.x, .15, 1.6, '#a87a4a', .22, .7);
    return Math.abs(tx - p.x) < .1 || p.t > 50 ? { hit: 1 } : null;
  }
  if (!sim) { const g = guard(p); if (g) return g; if (domeStop(p)) return { gone: 1 }; }
  if (fl === 'drone' && !sim && (p.fly || (p.vy < 0 && Math.abs(p.x) > 1.2 && Math.sign(p.x) === (p.o ? -1 : 1)))) { // вирівнявся і йде над дахом
    const d2 = p.o ? -1 : 1, e2 = Gm.D[1 - p.o]; if (!p.fly) { p.fly = 1; p.bombs = 0; } let h = 0; e2.fort.forEach((q, i) => { if (q) h = Math.max(h, cyR(i % ROWS) + .5); }); p.y += (h + 2.6 - p.y) * .08; p.vx = d2 * .13; p.vy = 0; p.x += p.vx;
    const k = Math.floor((Math.abs(p.x) - World.FRONT + .4) / (COLS / p.w.bombs)); if (k >= p.bombs && p.bombs < p.w.bombs && Math.abs(p.x) > World.FRONT - .5) { p.bombs++; return { bomb: 1 }; }
    return Math.abs(p.x) > 19 ? { gone: 1 } : null;
  }
  const isl = Math.abs(Math.abs(p.x) - World.CX) < World.RX - .15;
  if (p.roll) { p.x += p.vx; p.vx += .0009 * dir; p.y = .45; const j = at(en, p.x + dir * .45, .5); if (j >= 0 && en.fort[j]) return { hit: 1 }; return isl ? null : { sea: 1 }; }
  if (fl === 'homing' && (p.hm || p.vy < 0)) {
    p.hm = 1; const b = bossOf(en); let tx = p.tg ? p.tg.x : b ? b.x : dir * World.CX, ty = p.tg ? p.tg.y : b ? b.y : 1;
    if (p.w.back && !p.wp) { let h = 0; en.fort.forEach((q, i) => { if (q) h = Math.max(h, cyR(i % ROWS) + .5); }); tx = dir * (World.CX + COLS / 2 + 1.5); ty = h + 1.6; if (Math.abs(p.x) > Math.abs(tx) - .5) p.wp = 1; }
    const s = .17, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1; p.vx += (dx / d * s - p.vx) * .05; p.vy += (dy / d * s - p.vy) * .05; if (++p.ht > 420) return { hit: 1 };
  } else { p.vy -= G * (p.drop ? 3 : fl === 'heavy' ? 1.5 : 1); if (!p.drop && fl !== 'heavy' && fl !== 'fast' && fl !== 'fall') p.vx += wind * WINDK; }
  if (fl === 'drop' && !p.drop && p.vy < 0) { p.drop = 1; p.vx = 0; if (!sim) tone(700, 200, .4, 'triangle', .08); }
  p.x += p.vx; p.y += p.vy;
  if (Math.abs(p.x) < World.FRONT - .7 || p.y > ROWS - UG + 1.5) p.out = 1; // вилетів зі своєї фортеці
  if (fl === 'box' && p.vy < -.02 && !sim) return { split: 1 };
  if (Math.abs(p.x) > 24) return { gone: 1 };
  if (!isl && p.y < SEA - .3) return { sea: 1 };
  if (p.y < hill(p.x)) return { hit: 1 };
  for (const q of Gm.D) {
    if (q.side === p.o && !(p.out && p.vy < 0)) continue;
    const j = at(q, p.x, p.y); if (j < 0 || !q.fort[j]) continue; const z = q.fort[j];
    if (fl === 'pierce') { if (sim) { if (z.t === 'earth') return { hit: 1 }; continue; } if (p.n > 0) { if (p.lastJ !== j) { p.lastJ = j; if (!(z.t === 'earth' && p.w.id === 'buster')) p.n--; p.vx *= .92; p.vy *= .92; return { bore: j, pl: q }; } continue; } }
    if (z.t === 'rubber' && !p.bnc && !sim && (!fl || fl === 'heavy' || fl === 'fast' || fl === 'bounce' || fl === 'drop')) { p.bnc = 1; p.x -= p.vx; p.y -= p.vy; p.vx = -p.vx * .75; p.vy = Math.abs(p.vy) * .5 + .08; p.drop = 0; p.out = 1; p.amp = (p.amp || 1) * .6; hurtCell(q, j, 10, true); World.word(p.x, p.y + 1, 'БОЇНГ!', '#ffffff', .8); tone(200, 600, .2, 'sine', .1); return null; }
    return { hit: 1 };
  }
  if (isl && p.y < .12) { // берег поза фортецею; у фортеці землею є самі клітинки
    const k = Math.abs(p.x) - World.FRONT;
    if (k < -.5 || k > COLS - .5) { if (p.w.fl === 'roll' && Math.sign(p.x) === dir && k < 0) { p.roll = 1; p.vx = dir * Math.max(.05, Math.abs(p.vx) * .6); p.y = .45; return null; } return { hit: 1 }; }
    if (p.y < -UG + .1) return { hit: 1 };
  }
  return null;
}
function launch(o, a, p, wid, opt = {}) { // стартові снаряди
  const w = WP[wid], pl = Gm.D[o]; if (w.self) return [];
  if (w.fl === 'sky') return [{ x: (o ? -1 : 1) * World.CX, y: 15.5, vx: 0, vy: 0, w, o, t: 0, fl: 'sky', e: w.e, sz: 1.4, notrail: 1, amp: opt.amp }];
  const m = muzzle(pl), k = w.fl === 'drop' ? 1.36 : w.fl === 'fast' ? 1.4 : w.fl === 'heavy' ? 1.12 : 1, v = p / 100 * VMAX * k, v0 = p / 100 * VMAX, ang = a * Math.PI / 180;
  const one = (da) => { const c = Math.cos(ang + da), s = Math.sin(ang + da); return { x: m.x + c * .9, y: m.y + s * .9, vx: c * v, vy: s * v, k: 'ball', w, o, t: 0, n: w.n || 0, fl: w.fl, e: wid === 'ball' ? undefined : w.e, sz: w.sz, hot: w.hot, air: w.air, ht: 0, amp: opt.amp }; };
  const guns = opt.lazy ? [] : pl.fort.map((q, i) => q && q.t === 'gun' && !(q.frz > 0) ? { c: Math.floor(i / ROWS), r: i % ROWS } : null).filter((g) => g && m.gun && !(g.c === m.gun.c && g.r === m.gun.r)).slice(0, 3);
  const more = guns.map((g) => { const c = Math.cos(ang), z = Math.sin(ang); return { x: cellX(o, g.c) + c * .9, y: cyR(g.r) + .1 + z * .9, vx: c * v0, vy: z * v0, k: 'small', w: SIDE, o, t: 0, n: 0, amp: opt.amp, side: 1 }; });
  let all = (!w.fl && w.n ? [0, -.055, .055].slice(0, w.n).map(one) : [one(0)]).concat(more);
  if (opt.dbl) all = all.concat(all.map((q) => ({ ...q, vx: q.vx * .97, vy: q.vy * 1.045 }))); // понаднормові: другий залп слідом
  return all;
}
function doFire(a, p, wid) { fireAll([{ pl: Gm.P[Gm.shooter], a, p, w: wid }]); }
function fireAll(list) {
  Gm.vol = list; Gm.phase = 'fly'; Gm.dealtTo = Gm.P.map(() => 0); Gm.brokeOf = Gm.P.map(() => 0); Gm.gunner = null; Gm.hp0 = Gm.P.map(hpOf); Gm.trail = []; Gm.settle = 0; Gm.projs = []; Gm.srng = mulberry(Gm.seed + Gm.step * 31 + 7); Gm.did = 0; Gm.amp = 1;
  for (const pl of Gm.P) pl.fort.forEach((q) => { if (q && q.t === 'aa') q.used = 0; });
  for (const v of list) { const pl = v.pl; pl.a = v.a; pl.p = v.p; pl.s.helmet = 0; v.paid = pl.free[v.w] > 0 ? 0 : WP[v.w].cost; if (v.paid) { pl.gold -= v.paid; pl.spent[v.w] = 1; } else if (pl.free[v.w] > 0) pl.free[v.w]--; }
  for (const v of list) {
    const pl = v.pl, w = WP[v.w], b = bossOf(pl); let a = v.a, p = v.p;
    if (pl.s.dizzy) { a += (Gm.srng() - .5) * 22; p = Math.max(20, Math.min(100, p * (1 + (Gm.srng() - .5) * .26))); }
    if (w.self) { const t = w.self(pl); if (t) { did(); SFX.coin(); } else pl.gold += v.paid; if (b && pl.side < 2) World.word(b.x, b.y + 2.8, t ? w.e + ' ' + t : 'не знадобилось', t ? '#8dff8a' : '#ffffff', .85); }
    else { const opt = { amp: pl.s.amp ? 1.5 : 1, dbl: pl.s.dbl, lazy: pl.s.lazy }; pl.s.amp = pl.s.dbl = 0; Gm.projs.push(...launch(pl.side, a, p, v.w, opt)); pl.fort.forEach((q) => { if (q && q.t === 'gun') World.recoil(q); }); }
    pl.s.dizzy = pl.s.blind = pl.s.lazy = 0; pl.sealed = 0;
    const g = Gm.fx.gust; if (g && g.by !== pl.i && --g.n <= 0) Gm.fx.gust = null;
  }
  Gm.projs.forEach((q) => { if (q.fl !== 'sky') World.boom(q.x, q.y, .4); }); if (Gm.projs.length) SFX.shot(); haptic('medium'); World.setAim(null); World.setTrail(null); $('emoBox').hidden = true; ui();
}
function commit(pl, a, p, w) { // постріл удвох: тримаємо в секреті, поки не готові обидва
  if (!Gm || Gm.phase !== 'aim' || Gm.shots[pl.i]) return; Gm.shots[pl.i] = { pl, a, p, w };
  if (pl !== me() && !Gm.shots[Gm.me]) { say(`${pl.name} уже готовий!`); if (Gm.mode === 'online') Gm.timer = Math.min(Gm.timer, 12); tone(700, 1000, .15, 'triangle', .07); }
  if (Gm.shots.filter(Boolean).length === Gm.P.length) fireAll(Gm.shots.slice()); else ui();
}
function flyStep() {
  const out = [], list = Gm.projs; Gm.projs = [];
  for (const p of list) {
    p.px = p.x; p.py = p.y; const ev = stepShot(p, Gm.wind), w = p.w, dir = p.o ? -1 : 1, en = Gm.D[1 - p.o];
    if (!ev) { out.push(p); continue; }
    if (ev.gone) continue;
    Gm.amp = p.amp || 1;
    if (ev.split) { const cells = []; en.fort.forEach((q, i) => { if (q && q.t !== 'earth') cells.push(posOf(en, i)); }); const s = w.sub; for (let k = 0; k < w.n; k++) out.push({ ...p, w: s, e: s.e, sz: s.sz, fl: s.fl, n: 0, hm: 0, ht: 0, tg: s.fl === 'homing' && cells.length ? cells[Math.floor(Gm.srng() * cells.length)] : null, vx: p.vx + (Gm.srng() - .5) * .075, vy: p.vy + (Gm.srng() - .5) * .07, t: 0, notrail: 1 }); tone(1900, 1200, .15, 'square', .03); }
    else if (ev.bore !== undefined) { hurtCell(ev.pl, ev.bore, w.bd * press() * Gm.amp); World.boom(p.x, p.y, .5); noise(.15, .2, 2500); if (p.n > 0) out.push(p); else explode(p.x, p.y, w); }
    else if (ev.bomb) { const s = w.sub; out.push(p, { x: p.x, y: p.y - .4, vx: 0, vy: -.05, w: s, e: s.e, sz: s.sz, o: p.o, t: 0, n: 0, out: 1, amp: p.amp, notrail: 1 }); tone(900, 400, .15, 'square', .03); }
    else if (ev.sky) { for (const k of w.fx) FX[k]({ p, w, x: p.x, y: p.y, sh: Gm.D[p.o], en, on: true, c: 0 }); }
    else if (w.fl === 'torp' && !p.dig && Math.sign(p.x) === dir && Math.abs(p.x) < World.FRONT - .45 && Math.abs(p.x) > 1.2) { p.dig = p.swim = 1; p.y = -1; p.t = 0; World.puff(p.x, .1, 1.5, '#bfeaff', .5, .8); noise(.3, .2, 1200); out.push(p); }
    else if (w.fl === 'mole' && !p.dig && !ev.sea && Math.sign(p.x) === dir && Math.abs(p.x) > World.CX - World.RX) { p.dig = 1; p.t = 0; p.y = -.5; World.puff(p.x, .3, 1.5, '#a87a4a', .5, .8); out.push(p); }
    else if (w.fl === 'bounce' && p.n > 0 && !ev.sea) { p.n--; explode(p.x, p.y, { r: .75, dmg: 38 }); p.x -= p.vx; p.y = p.y - p.vy + .25; p.vy = Math.abs(p.vy) * .6 + .09; p.vx *= .85; p.out = 1; out.push(p); }
    else if (ev.sea && !(w.fx && w.fx.includes('wave'))) { World.splash(p.x); noise(.3, .2, 1200); if (p.o === me().side && !p.side && !p.notrail) say(rnd(['Буль. Премія пішла на дно', 'Риба вдячна', 'У море, як план на рік'])); }
    else hitWith(p, p.x, p.y, !!ev.sea);
    Gm.amp = 1;
  }
  Gm.projs = out.concat(Gm.projs);
  const q0 = out.find((q) => q.o === (Gm.vol.find((v) => v.pl === me()) || Gm.vol[0]).pl.side && !q.notrail && !q.dig); if (q0 && q0.t % 3 === 0) Gm.trail.push({ x: q0.x, y: q0.y });
}
// після кожного пострілу: вогонь, терміти, загони, міни; в останніх раундах витікає газ
function aftermath() {
  const fx = Gm.fx;
  for (const pl of Gm.P) {
    if (pl.out) continue; const f = pl.fort, hot = f.map((q, i) => q && q.burn > 0 ? i : -1).filter((i) => i >= 0);
    for (const i of hot) { const q = f[i], c = Math.floor(i / ROWS), r = i % ROWS; q.burn--; for (const [a, b] of [[c, r + 1], [c + 1, r], [c - 1, r]]) { const z = a >= 0 && a < COLS && b < ROWS && f[I(a, b)]; if (z && (z.t === 'wood' || z.t === 'sand') && !z.burn) { z.burn = 2; break; } if (z && z.t === 'boss') hurtCell(pl, I(a, b), 5); } hurtCell(pl, i, q.t === 'wood' ? 16 : 12); }
    if (hot.length) noise(.4, .12, 3000);
    const bugs = f.map((q, i) => q && q.eat > 0 ? i : -1).filter((i) => i >= 0);
    for (const i of bugs) { const q = f[i], c = Math.floor(i / ROWS), r = i % ROWS; q.eat--; for (const [a, b] of [[c, r + 1], [c + 1, r], [c - 1, r], [c, r - 1]]) { const z = a >= 0 && a < COLS && b >= 0 && b < ROWS && f[I(a, b)]; if (z && z.t === 'wood' && !z.eat) { z.eat = 2; break; } } hurtCell(pl, i, 14, true); }
    f.forEach((q, i) => {
      if (!q) return; if (q.frz > 0) q.frz--;
      if (q.t === 'gift') { if (q.nw) q.nw = 0; else if (--q.ttl <= 0) { const p = posOf(pl, i); f[i] = null; Gm.queue.push({ x: p.x, y: p.y, t: 6, w: { r: 2, dmg: 100 }, word: 'СЮРПРИЗ!' }); } }
    });
    const b = bossOf(pl); if (!b) continue;
    if (pl.s.poison > 0) { pl.s.poison--; if (b.cell.hp > 1) { b.cell.hp = Math.max(1, b.cell.hp - 6); if (pl.side < 2) { World.puff(b.x, b.y, 1.3, '#b7e86a', .5, 1.2); World.word(b.x, b.y + 1.5, '☠ −6', '#b7e86a', .7); } } }
    if (roundN() >= LEAK && Gm.D.includes(pl) && b.cell.hp > 1) { b.cell.hp = Math.max(1, b.cell.hp - 8); World.puff(b.x, b.y, 1.3, '#b7e86a', .5, 1.2); }
  }
  for (const u of fx.units.slice()) {
    const pl = Gm.P[u.pi];
    if (!pl.out) { if (u.k === 'rat') { const n = Math.min(12, pl.gold); pl.gold -= n; Gm.P[u.by].gold += n; pl.fort.forEach((q, i) => { if (q && q.t === 'pipe') hurtCell(pl, i, 9, true); }); } else { const r = topRow(pl.fort, u.c); if (r >= 0) hurtCell(pl, I(u.c, r), pl.fort[I(u.c, r)].t === 'boss' ? 14 : 38, true); } }
    if (--u.ttl <= 0 || pl.out) fx.units.splice(fx.units.indexOf(u), 1);
  }
  for (const b of fx.bombs.slice()) { if (b.nw) { b.nw = 0; continue; } if (--b.ttl > 0) continue; fx.bombs.splice(fx.bombs.indexOf(b), 1); const pl = Gm.P[b.pi]; if (pl.out || pl.side > 1) continue; const p = posOf(pl, b.i); Gm.queue.push({ x: p.x, y: p.y, t: 4, w: { r: 1.7, dmg: 110 }, word: 'БАБАХ!' }); }
}
function runQueue() { // відкладені вибухи: газ, будильник, петарди, міни
  for (const q of Gm.queue.slice()) if (--q.t <= 0) { Gm.queue.splice(Gm.queue.indexOf(q), 1); explode(q.x, q.y, q.w); if (q.word) World.word(q.x, q.y + 1.2, q.word, '#ff9a1f'); }
}
// значки на полі: загони, міни, лід і все, що висить на начальниках
function stickers() {
  const L = [];
  for (const pl of Gm.P) {
    if (pl.out || pl.side > 1 || (['build', 'wait'].includes(Gm.phase) && pl.i !== Gm.me && (tri() || roundN() === 0))) continue;
    pl.fort.forEach((q, i) => { if (!q) return; const e = q.frz > 0 ? '❄️' : q.eat > 0 ? '🐜' : q.off ? '📴' : q.nofix ? '🔏' : null; if (e) { const p = posOf(pl, i); L.push({ e, x: p.x + .22, y: p.y + .22, s: .42 }); } });
    const b = bossOf(pl); if (!b) continue; const S = pl.s, ic = [pl.sealed && '🔒', S.helmet && '⛑️', S.mirror && '🪞', S.poison > 0 && '☠️', S.blind && '🌫️', S.dizzy && '🥴', S.lazy && '🎂', S.amp && '🔦', S.dbl && '⏱️', S.nobonus && '🐈‍⬛'].filter(Boolean);
    ic.forEach((e, k) => L.push({ e, x: b.x + (k - (ic.length - 1) / 2) * .62, y: b.y + 1.75, s: .55 }));
  }
  for (const u of Gm.fx.units) { const pl = Gm.P[u.pi]; if (pl.out || pl.side > 1) continue; const r = u.k === 'rat' ? UG - 1 : topRow(pl.fort, u.c); L.push({ e: u.k === 'rat' ? '🐀' : '👷', x: cellX(pl.side, u.c), y: cyR(Math.max(UG - 1, r)) + .95, s: .7, bob: 1 }); }
  for (const b of Gm.fx.bombs) { const pl = Gm.P[b.pi]; if (pl.out || pl.side > 1) continue; const p = posOf(pl, b.i); L.push({ e: '💼', x: p.x, y: p.y, s: .7, bob: 1 }); }
  World.syncStickers(L);
}

// ---------- хід бою ----------
function newGame(o) { // o.pl: [{id, name, bot, own}]
  Gm = { simul: !!o.simul, mode: o.mode, mid: o.mid, seed: o.seed, me: o.me, step: -1, phase: 'build', queue: [], projs: [], box: {}, timer: 0, away: 0, dealt: 0, stat: o.pl.map(() => 0), fx: { units: [], bombs: [], gust: null }, plan: Math.floor(Math.random() * PLANS.length),
    P: o.pl.map((q, i) => ({ i, id: q.id, name: q.name, bot: !!q.bot, own: q.bot ? q.own : i, fort: new Array(COLS * ROWS).fill(null), gold: GOLD0, a: i && o.pl.length === 2 ? 135 : 45, p: 70, w: 'ball', sealed: 0, free: {}, s: {}, offer: [], spent: {}, scope: 0, seen: Date.now(), err: o.easy ? .17 : .085, side: 0, tg: -1 })) };
  Rel = { mid: o.mid, box: Gm.box, n: Gm.P.length, sent: {}, dead: false, go: o.go, me: o.me };
  const r = mulberry(o.seed); Gm.hh = 4.4 + r() * 3.4; if (tri()) Gm.hh = Math.min(Gm.hh, 6.2); World.setHill(hill);
  Gm.P.forEach((q) => { q.opp = o.pl.length === 2 ? o.pl[1 - q.i].id : null; }); Gm.opp = o.pl.length === 2 ? o.pl[1 - o.me].id : null;
  setDuo(Gm.P[0], Gm.P[1]);
  for (const pl of Gm.P) initFort(pl);
  Gm.tut = o.easy && !store('forts_tut') ? 1 : 0; Gm.manual = false; stripKey = ''; pickFort(Math.floor(Math.random() * 3));
  room = joined = null; hideToast(); $('start').classList.remove('on'); $('over').classList.remove('on'); $('hudAll').hidden = false; $('hudAll').classList.toggle('tri', tri()); $('p2').hidden = !tri(); tool = 'brick';
  nextStep();
}
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
function pickFort(k) { const pl = me(); Gm.fortN = k; initFort(pl); pl.gold = GOLD0; Gm.plan = k; buildPlan(pl, PLANS[k]); }
function rollBonus(pl) { const a = BONUS.filter((q) => (!q.ok || q.ok(pl)) && !(q.human && pl.bot)), o = [], pool = WEAPONS.filter((w) => w.cost >= 14 && !pl.offer.includes(w.id)); for (let k = 0; k < 2 && pool.length; k++) a.push(wBonus(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id)); while (o.length < (pl.bonusN || 3) && a.length) o.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return o; }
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
  6: 'Щораунду зброя інша: читай підказку під нею. Ще можна залатати стіни. Успіху!',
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
    for (const pl of Gm.P) { pl.offer = rollOffer(pl, roundN()); pl.spent = {}; pl.bonusN = pl.s.nobonus ? 1 : pl.s.choco ? 4 : 3; pl.s.nobonus = pl.s.choco = 0; }
    Gm.phase = 'build'; Gm.timer = roundN() ? BUILD : BUILD1; Gm.sent = false; Gm.picked = !roundN(); Gm.bonus = roundN() ? rollBonus(me().out ? Gm.P[0] : me()) : []; tool = 'brick'; me().scope = 0; tutOff();
    for (const pl of Gm.P) { if (pl.out) continue; if (roundN() && !tri() && hpOf(pl) + 25 < hpOf(Gm.P[1 - pl.i])) { pl.gold += 30; if (pl === me()) setTimeout(() => say('Допомога постраждалим: +30 грн'), 1900); } if (roundN()) pl.gold += INCOME + 18 * pl.fort.filter((q) => q && q.t === 'pipe' && !q.off).length; pl.fort.forEach((q) => { if (q) { q.used = 0; q.fresh = 0; q.burn = 0; q.frz = 0; if (q.off > 0) q.off--; } }); if (roundN()) medics(pl); }
    if (tri()) { const o = Gm.P.filter((q) => q !== me()); setDuo(me(), o[0].out ? o[1] : o[0]); }
    World.setTrail(null); World.setAim(null); World.setGrid(me().side, !me().out); spyOff(); camFort(me().side);
    say(me().out ? 'Дивись, хто кого' : roundN() === LEAK ? 'Витік газу! Начальники слабшають' : roundN() > 1 ? `Тиск росте! Шкода ×${press().toFixed(1)}` : roundN() ? rnd(['Лагодь, поки не бахнуло!', 'Перекур скінчився, латаємо!', 'Гроші прийшли. Витрать із розумом']) : 'Обери свою фортецю!');
    if (roundN()) SFX.coin(); else setTimeout(() => talk(me(), 'start'), 700);
    if (me().out) Gm.picked = true;
    setTimeout(() => { if (Gm && Gm.phase === 'build') tut(roundN() ? 5 : 1); }, 500);
    for (const q of Gm.P) if (q.bot && !q.out && mine(q)) { if (roundN()) { const b = rnd(rollBonus(q)); b.go(q); } botBuild(q); post('fort', { f: enc(q), g: q.gold, fr: q.free }, q.i); }
    if (me().out) { Gm.sent = true; Gm.phase = 'wait'; }
  } else {
    Gm.phase = 'aim'; Gm.timer = AIM; Gm.shots = Gm.P.map(() => null); if (!seq()) return volley();
    Gm.shooter = shooterI(); const s = Gm.P[Gm.shooter];
    if (tri()) { if (s.bot && mine(s)) s.tg = rnd(alive().filter((q) => q !== s)).i; setDuo(s, target(s)); wipe(); }
    Gm.wind = windFor(s);
    if (locked(s) || !avail(s, s.w) || costOf(s, WP[s.w]) > s.gold) s.w = 'ball'; s.p = Math.min(s.p, maxP(s));
    World.setGrid(0, false); spyOff(); camWide();
    say(Gm.shooter === Gm.me ? (s.sealed ? 'Зброю опломбовано: тільки ядро' : s.s.blind ? 'Дим в очах: цілься навмання' : tri() && alive().length > 2 ? 'Твій постріл! Обери ціль угорі' : 'Твій постріл!') : tri() ? `${s.name} цілиться в ${target(s) === me() ? 'тебе' : target(s).name}` : `Стріляє ${s.name}`);
    if (Gm.shooter === Gm.me) setTimeout(() => { if (canAct()) tut(Gm.tut < 3 ? 2 : 4); }, 1500); else tutOff();
    if (s.bot && mine(s)) setTimeout(botShoot, 800);
    World.setTrail(Gm.shooter === Gm.me ? last[Gm.mid + foe().i] : null);
  }
  ui();
}
function volley() {
  const gs = Gm.fx.gust; Gm.wind = gs ? windFor(Gm.P[1 - gs.by]) : windOf(Gm.step); for (const s of Gm.P) { if (locked(s) || !avail(s, s.w) || costOf(s, WP[s.w]) > s.gold) s.w = 'ball'; s.p = Math.min(s.p, maxP(s)); }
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
    const ok = pl.gold >= BL.gun.cost; let best = null; for (let c = 0; c < COLS; c++) for (let r = ROWS - 1; r >= 0; r--) if (pl.fort[I(c, r)]) { if (r + 1 < ROWS && r + 1 >= UG && !['gun', 'dome', 'aa'].includes(pl.fort[I(c, r)].t) && (!best || r > best.r)) best = { c, r }; break; }
    if (ok && best) { pl.fort[I(best.c, best.r + 1)] = mkCell('gun'); pl.gold -= BL.gun.cost; }
  }
  Gm.sent = true; Gm.phase = 'wait'; World.setGrid(0, false);
  post('fort', { f: enc(pl), g: pl.gold, fr: pl.free }, Gm.me); ui();
}
function reveal() { Gm.phase = 'reveal'; Gm.rev = 0; tri() ? camWide() : camFort(1 - Gm.me); say(tri() ? 'Усі готові. До бою!' : roundN() ? 'Суперник підлатався' : `Фортеця: ${foe().name}`); ui(); }
const CF = ['used', 'burn', 'eat', 'frz', 'off', 'nofix', 'ttl', 'nw'];
const enc = (pl) => pl.fort.map((q) => q ? [TYPES.indexOf(q.t), q.hp, ...CF.map((k) => q[k] || 0)] : 0);
function dec(pl, f) { f.forEach((v, i) => { const q = pl.fort[i]; if (!v) { pl.fort[i] = null; return; } const t = TYPES[v[0]]; if (!q || q.t !== t) pl.fort[i] = mkCell(t, pl.i !== Gm.me); const z = pl.fort[i]; z.hp = v[1]; CF.forEach((k, n) => { z[k] = v[n + 2]; }); }); }
const sync = (d) => { Gm.P.forEach((pl, i) => { if (!pl.out) dec(pl, d.f[i]); pl.gold = d.g[i]; pl.sealed = d.sl[i]; pl.s = { ...((d.ps || [])[i] || {}) }; }); if (d.fx) Gm.fx = JSON.parse(JSON.stringify(d.fx)); Gm.stat = d.st; };
function finishShot() { // підсумок залпу; онлайн його задає перший гравець (на трьох стрілець), решта звіряється
  for (const v of Gm.vol) { const en = Gm.D[1 - v.pl.side], d = Gm.dealtTo[en.i]; v.d = d; v.lost = Gm.hp0[en.i] - hpOf(en); v.gain = Math.round(d / 14); v.pl.gold += v.gain; Gm.stat[v.pl.i] += d; }
  const mv = Gm.vol.find((v) => v.pl === me()), v = mv || Gm.vol[0], en = Gm.D[1 - v.pl.side], lostMe = Gm.hp0[Gm.me] - hpOf(me());
  if (mv) last[Gm.mid + en.i] = Gm.trail;
  for (const q of Gm.vol) { const e = Gm.D[1 - q.pl.side]; if (hpOf(e) <= 0 || e.i !== Gm.me && Gm.mode === 'online' && !seq()) continue; if (q.lost > 0) talk(e, hpOf(e) < 40 ? 'low' : 'hurt'); else if (q.d > 20) { if (Math.random() < .5) talk(e, 'wall'); } else if (q.d < 1 && !Gm.did) talk(e, 'miss'); }
  if (Gm.gunner) { say(Gm.gunner === me() ? 'Твою гармату збито! Поки що лише рогатка' : 'Гармату збито! У суперника лише рогатка'); haptic('heavy'); }
  else if (Gm.brokeOf[en.i] >= 5) { say(`ОБВАЛ! Знесено блоків: ${Gm.brokeOf[en.i]}` + (mv ? `, +${v.gain} грн` : '')); haptic('heavy'); }
  else if (mv && v.d > 0) say(v.lost > 0 ? `Дістав! −${v.lost} начальнику, +${v.gain} грн` : `Стіни тріщать! +${v.gain} грн`);
  else if (lostMe > 0) say(`Твого начальника дістали: −${lostMe}`); else if (mv && !Gm.did && !$('banner').classList.contains('on')) say(rnd(['Мимо, як премія', 'Вітер підвів', 'Майже!']));
  const judge = seq() ? Gm.vol[0].pl : Gm.P[0]; Gm.judge = judge.i;
  if (Gm.mode === 'online') { if (mine(judge)) post('res', { f: Gm.P.map(enc), g: Gm.P.map((q) => q.gold), sl: Gm.P.map((q) => q.sealed), ps: Gm.P.map((q) => q.s), fx: Gm.fx, st: Gm.stat }, judge.i); else { Gm.phase = 'hold'; Gm.holdAt = Date.now(); ui(); return; } }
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
function canPlace(pl, c, r, t) {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false; const i = I(c, r), q = pl.fort[i], ug = r < UG;
  if (t === 'earth') return ug && !q && pl.gold >= BL.earth.cost;
  if (ug) { if (!q || q.t !== 'earth' || ABOVE.includes(t)) return false; } else if (q) return false;
  if (t === 'boss') { const f = pl.fort.slice(), b = f.findIndex((z) => z && z.t === 'boss'); f[b] = b % ROWS < UG ? { t: 'earth' } : null; f[i] = pl.fort[b]; const ok = supported(f); return pl.gold >= (ug ? BUNKER : 0) && f.every((z, k) => !z || ok(k)); }
  if (pl.gold < BL[t].cost) return false; if (t === 'dome' && pl.fort.filter((z) => z && z.t === 'dome').length >= 2) return false;
  if (ug) return true; const f = pl.fort.slice(); f[i] = { t }; return supported(f)(i);
}
const fixCost = (q) => Math.max(1, Math.ceil(BL[q.t].cost * .6 * (1 - q.hp / q.max)));
function place(pl, c, r, t) {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false; const i = I(c, r), q = pl.fort[i], ug = r < UG;
  if (t === 'del') {
    if (!q || q.t === 'boss') return false; if (q.t === 'earth') { say('Землю не продають'); return false; }
    const f = pl.fort.slice(); f[i] = ug ? { t: 'earth' } : null; const ok = supported(f); if (f.some((z, k) => z && !ok(k))) { say('На цьому блоці все тримається'); return false; }
    pl.gold += q.fresh ? BL[q.t].cost : Math.floor(BL[q.t].cost * .5 * q.hp / q.max); pl.fort[i] = ug ? mkCell('earth') : null; return true;
  }
  if (q && !(ug && q.t === 'earth' && t !== 'earth')) { if (q.t !== 'boss' && q.t !== 'gift' && !q.nofix && q.hp < q.max && pl.gold >= fixCost(q)) { pl.gold -= fixCost(q); q.hp = q.max; return true; } return false; }
  if (!canPlace(pl, c, r, t)) return false;
  if (t === 'boss') { const b = bossOf(pl); if (ug) pl.gold -= BUNKER; pl.fort[i] = b.cell; pl.fort[b.i] = b.r < UG ? mkCell('earth') : null; b.cell.vy = cyR(r); return true; }
  pl.gold -= BL[t].cost; pl.fort[i] = mkCell(t); pl.fort[i].fresh = 1; return true;
}
function fixAll(pl) { let n = 0; pl.fort.map((q, i) => [q, i]).filter(([q]) => q && q.t !== 'boss' && q.t !== 'gift' && !q.nofix && q.hp < q.max).sort((a, b) => (b[0].t === 'gun') - (a[0].t === 'gun') || fixCost(a[0]) - fixCost(b[0])).forEach(([q]) => { if (pl.gold >= fixCost(q)) { pl.gold -= fixCost(q); q.hp = q.max; n++; } }); return n; }
function medics(pl) { pl.fort.forEach((q, i) => { if (!q || q.t !== 'medic' || q.off) return; const c = Math.floor(i / ROWS), r = i % ROWS; for (let a = c - 1; a <= c + 1; a++) for (let b = r - 1; b <= r + 1; b++) { const z = a >= 0 && a < COLS && b >= 0 && b < ROWS && pl.fort[I(a, b)]; if (z && z !== q && z.t !== 'boss' && z.t !== 'gift' && !z.nofix && z.hp < z.max) z.hp = Math.min(z.max, z.hp + Math.ceil(z.max * .35)); } }); }
function buildPlan(pl, plan) {
  const rows = plan.slice().reverse(); let n = 0, bc = 2, br = UG;
  rows.forEach((l, r) => [...l].forEach((ch, c) => { if (ch === 'O') { bc = c; br = r; } }));
  const cur = bossOf(pl);
  // начальник спершу лишається внизу, а коли є опора, переходить на своє місце
  const put = (skip) => rows.forEach((l, r) => [...l].forEach((ch, c) => { const t = KEYS[ch]; if (!t || t === 'boss' || t === 'earth' || (skip && c === cur.c && r === cur.r)) return; const q = pl.fort[I(c, r)]; if (q && !(r < UG && q.t === 'earth')) return; if (pl.gold - (t !== 'gun' && !gunOf(pl) ? 30 : 0) >= BL[t].cost && place(pl, c, r, t)) n++; }));
  const mv = () => { const z = bossOf(pl); if ((z.c !== bc || z.r !== br) && place(pl, bc, br, 'boss')) n++; };
  mv(); put(true); mv(); put(false); return n;
}
function botBuild(pl) {
  const n = roundN(); if (n === 0) pl.bplan = Math.floor(Math.random() * PLANS.length);
  pl.fort.forEach((q, i) => { if (q && q.t === 'gift' && Math.random() < .7) pl.fort[i] = null; });
  if (n && gunOf(pl)) pl.keep = Math.min(pl.gold * .4, 30); else pl.keep = 0;
  pl.gold -= pl.keep; if (n) fixAll(pl); buildPlan(pl, PLANS[pl.bplan]); if (!gunOf(pl) && pl.gold >= 30) addOne(pl, 'gun', [2, 3, 4, 1, 5, 0, 6, 7]) && (pl.gold -= 30);
  pl.gold = Math.floor(pl.gold + pl.keep);
}

// ---------- Дуденко стріляє ----------
const SIMOK = [undefined, 'heavy', 'fast', 'drop', 'bounce', 'roll'];
function simShot(o, a, p, wid) { const s = launch(o, a, p, wid)[0]; for (let i = 0; i < 700; i++) { const e = stepShot(s, Gm.wind, true); if (e) return e.hit ? s : null; } return null; }
function bestAim(o, wid, tgt) {
  let best = null, bd = 1e9; const L = o === 1, dr = WP[wid].fl === 'drop';
  for (let a = 12; a <= 82; a += dr ? 2 : 3) for (let p = dr ? 60 : 45; p <= maxP(Gm.D[o]); p += 2) { const s = simShot(o, L ? 180 - a : a, p, wid); if (!s) continue; const d = Math.hypot(s.x - tgt.x, (s.y - tgt.y) * 1.1) + a * .004; if (d < bd) { bd = d; best = { a: L ? 180 - a : a, p }; } }
  return best || { a: L ? 130 : 50, p: 80 };
}
// Дуденко дивиться, з чого збудована чужа фортеця, і бере зброю під неї
function botPlan(pl, en, force) {
  const f = en.fort, cnt = (ts) => f.filter((q) => q && ts.includes(q.t)).length, b = bossOf(en), ug = b && b.r < UG, aaOn = f.some((q) => q && q.t === 'aa' && !q.off), sgn = en.side ? 1 : -1;
  const score = (w) => {
    if (w.self) return w.use ? w.use(pl) : .3;
    if (w.seek && !cnt(w.seek)) return 0; if (w.need === 'dome' && !cnt(['dome', 'aa'])) return 0; if (w.need === 'pipe' && !cnt(['pipe'])) return 0; if (w.need === 'ug' && !f.some((q, i) => q && i % ROWS < UG && q.t !== 'earth')) return 0;
    let s = 1 + w.cost / 25;
    if (w.tag === 'wood') s += cnt(['wood', 'sand']) >= 4 ? 1.2 : -.8;
    if (w.tag === 'steel') s += cnt(['steel', 'conc']) >= 3 ? 1.2 : -1;
    if (w.tag === 'gun') s += cnt(['gun']) >= 2 ? .8 : .2;
    if (w.tag === 'dome') s += cnt(['dome', 'aa']) ? 1.5 : -1;
    if (w.tag === 'bunker') s += ug ? 1.8 : -.6;
    if (w.tag === 'eco') s += en.gold > 80 ? .6 : -.8;
    if (w.air && aaOn) s *= .35;
    if (w.fl === 'homing' || w.fl === 'sky') s += ug && w.fl === 'homing' ? -1 : .4;
    return Math.max(0, s);
  };
  const opts = locked(pl) ? [] : [...pl.offer, ...Object.keys(pl.free)].map((k) => WP[k]).filter((w, i, a) => a.indexOf(w) === i && w.cost + 1 && avail(pl, w.id) && costOf(pl, w) <= pl.gold).map((w) => [w, score(w) * (pl.free[w.id] > 0 ? 1.6 : 1)]).filter((q) => q[1] > .6);
  let w = WP.ball; const sum = opts.reduce((z, q) => z + q[1] ** 2, 0);
  if (opts.length && Math.random() > (pl.gold < 50 ? .5 : .22)) { let r = Math.random() * sum; for (const q of opts) { r -= q[1] ** 2; if (r <= 0) { w = q[0]; break; } } }
  if (force) w = WP[force];
  const gun = gunOf(en), roof = b && { x: b.x, y: cyR(topRow(f, b.c, 0)) + .4 }, pipes = f.map((q, i) => q && q.t === 'pipe' && i % ROWS === topRow(f, Math.floor(i / ROWS)) ? posOf(en, i) : null).filter(Boolean);
  const seen = w.seek && f.map((q, i) => q && w.seek.includes(q.t) ? i : -1).filter((i) => i >= 0).sort((x, y) => (y % ROWS) * 2 + Math.floor(y / ROWS) - (x % ROWS) * 2 - Math.floor(x / ROWS))[0];
  let t = b || { x: sgn * World.CX, y: 1 };
  if (w.aim === 'gun' && gun) t = posOf(en, gun.i); else if (w.aim === 'roof' && roof) t = roof; else if (w.aim === 'sea') t = { x: sgn * (World.FRONT - 1.1), y: 0 }; else if (w.aim === 'front') t = { x: sgn * (World.FRONT - .2), y: .5 };
  else if (seen !== undefined) t = posOf(en, seen); else if (ug && roof) t = roof; else if (pipes.length && Math.random() < .3) t = rnd(pipes); else if (gun && Math.random() < .2) t = posOf(en, gun.i);
  const q = w.self || w.fl === 'sky' ? { a: pl.a, p: pl.p } : bestAim(pl.side, SIMOK.includes(w.fl) ? w.id : 'ball', t), e = pl.err * (pl.s.blind ? 2.2 : 1); pl.err = Math.max(.03, pl.err * .9); pl.w = w.id;
  return { w: w.id, a: Math.round(q.a + (Math.random() - .5) * 60 * e), p: Math.round(Math.max(30, Math.min(maxP(pl), q.p * (1 + (Math.random() - .5) * 1.6 * e)))) };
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
    else if (Gm.phase === 'hold' && boxOf(0)[1]) { sync(boxOf(0)[1].d); const g = Gm; Gm.phase = 'pause'; setTimeout(() => { if (Gm === g && g.phase === 'pause') afterShot(); }, 700); }
    return;
  }
  if (Gm.shooter === undefined) return; const s = Gm.P[Gm.shooter], q = boxOf(s.i); if (mine(s)) return;
  if (Gm.phase === 'aim' && q[0]) { const d = q[0].d; s.w = d.w; if (tri()) { s.tg = d.tg; if (Gm.D[1].i !== d.tg) setDuo(s, Gm.P[d.tg]); } doFire(d.a, d.p, d.w); }
  else if (Gm.phase === 'hold') { if (q[1]) { sync(q[1].d); afterShot(); } else if (s.out) afterShot(); }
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
function camFort(side) { const w = Math.max(11, 10.6 * aspect()); World.focus({ x: (side ? 1 : -1) * World.CX, y: 2.6, w, tilt: .16, yaw: 0 }); }
function camWide() { const w = Math.max(26.5, 15 * aspect()); World.focus({ x: 0, y: Math.min(8.5, 2.3 + w / aspect() * .17), w, tilt: .17, yaw: 0 }); }
function spyOff() { spying = 0; $('spy').textContent = '🔭 Оглянути'; }
$('spy').onclick = () => { if (!Gm) return; spying = (spying + 1) % 3; if (spying === 1) { camFort(1 - me().side % 2); $('spy').textContent = '🔭 Чужа'; } else if (spying === 2) { Gm.phase === 'build' ? camWide() : camFort(me().side % 2); $('spy').textContent = Gm.phase === 'build' ? '🔭 Усе' : '🔭 Своя'; } else { Gm.phase === 'build' ? camFort(me().side) : camWide(); spyOff(); } };
let sayT = 0; function say(t) { if (!$('coach').hidden) $('coach').hidden = true; $('banner').textContent = t; $('banner').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('banner').classList.remove('on'), 2300); }
const SVG = {
  sand: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="5.6" rx="2.8" fill="#e2cc98"/><rect x="2" y="9.2" width="20" height="5.6" rx="2.8" fill="#c6aa72"/><rect x="2" y="15.4" width="20" height="5.6" rx="2.8" fill="#d9c08a"/></svg>',
  conc: '<svg viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="2" fill="#b4b2ab" stroke="#6e6d69" stroke-width="2"/><g fill="#6e6d69"><circle cx="7" cy="7" r="1.6"/><circle cx="17" cy="7" r="1.6"/><circle cx="7" cy="17" r="1.6"/><circle cx="17" cy="17" r="1.6"/></g></svg>',
  rubber: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#2a2d32"/><circle cx="12" cy="12" r="4.4" fill="#fff3d8"/><circle cx="12" cy="12" r="7" fill="none" stroke="#5c616a" stroke-width="1.6" stroke-dasharray="2.4 2.2"/></svg>',
  aa: '<svg viewBox="0 0 24 24"><rect x="5" y="15" width="14" height="6" rx="2" fill="#4c5a44"/><g transform="rotate(-30 12 14)"><rect x="8.2" y="2" width="2.6" height="13" rx="1.2" fill="#2a322c"/><rect x="13.2" y="2" width="2.6" height="13" rx="1.2" fill="#2a322c"/><rect x="7" y="10" width="10" height="6" rx="1.5" fill="#62745a"/></g></svg>',
  medic: '<svg viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="17" rx="2.5" fill="#f2f4f6" stroke="#9aa5ae" stroke-width="1.6"/><path d="M10 7.5h4v3.5h3.5v4H14v3.5h-4V15H6.5v-4H10z" fill="#e2352b"/></svg>',
  earth: '<svg viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="2.5" fill="#8a6240"/><g fill="#b09a80"><ellipse cx="8" cy="9" rx="3" ry="2"/><ellipse cx="16" cy="15" rx="3.4" ry="2.2"/></g><path d="M3 6c4 2 8-2 18 1" stroke="#63452b" stroke-width="1.6" fill="none"/></svg>',
  wood: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="5.4" rx="1.4" fill="#d08a45"/><rect x="2" y="9.3" width="20" height="5.4" rx="1.4" fill="#b87334"/><rect x="2" y="15.6" width="20" height="5.4" rx="1.4" fill="#dc9850"/></svg>',
  brick: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="18" rx="2" fill="#8d7f6d"/><g fill="#d8c9ac"><rect x="3" y="4" width="8.4" height="4.7" rx="1"/><rect x="12.6" y="4" width="8.4" height="4.7" rx="1"/><rect x="3" y="9.7" width="4" height="4.7" rx="1"/><rect x="8" y="9.7" width="8.2" height="4.7" rx="1"/><rect x="17.2" y="9.7" width="3.8" height="4.7" rx="1"/><rect x="3" y="15.4" width="8.4" height="4.7" rx="1"/><rect x="12.6" y="15.4" width="8.4" height="4.7" rx="1"/></g></svg>',
  steel: '<svg viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="2" fill="#93a8bb" stroke="#4e6172" stroke-width="2"/><path d="M5 5l14 14M19 5L5 19" stroke="#5f7488" stroke-width="2.4"/><circle cx="12" cy="12" r="2.2" fill="#d6e2ec"/></svg>',
  pipe: '<svg viewBox="0 0 24 24"><rect x="7.5" y="2" width="9" height="20" fill="#ffc61a"/><rect x="5" y="2" width="14" height="3.6" rx="1" fill="#c98f00"/><rect x="5" y="18.4" width="14" height="3.6" rx="1" fill="#c98f00"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="#e2352b" stroke-width="2.2"/></svg>',
  gun: '<svg viewBox="0 0 24 24"><g transform="rotate(-32 10 13)"><rect x="6" y="9" width="16" height="7" rx="2" fill="#3d4a58"/><rect x="19.5" y="8" width="3" height="9" rx="1" fill="#ffcb2e"/><circle cx="7" cy="12.5" r="4" fill="#3d4a58"/></g><circle cx="8" cy="18" r="4.4" fill="#7a5433"/><circle cx="8" cy="18" r="1.7" fill="#ffcb2e"/></svg>',
  dome: '<svg viewBox="0 0 24 24"><path d="M3 6a10 10 0 0 0 15 11z" fill="#eef3f7" stroke="#5f7488" stroke-width="1.6"/><path d="M11 11l7-7" stroke="#5f7488" stroke-width="1.8"/><circle cx="18.4" cy="4" r="2.2" fill="#e2352b"/><path d="M8 22l3-6 4 6z" fill="#5f7488"/></svg>',
};
const COL = { W: '#c27c3a', B: '#cfc0a2', S: '#7e94a8', P: '#ffc61a', G: '#3d4a58', D: '#eef3f7', O: '#ff8a2a', N: '#d9c08a', C: '#a9a7a0', R: '#2a2d32', A: '#62745a', M: '#f2f4f6', E: '#8a6240' };
const miniFort = (pl) => { const n = pl.length; return `<svg viewBox="0 0 84 ${n * 10 + 4}">` + pl.map((l, r) => [...l].map((ch, c) => COL[ch] ? ch === 'O' ? `${r >= n - UG ? `<rect x="${c * 10 + 2.4}" y="${r * 10 + 2.4}" width="9.2" height="9.2" fill="#3a2a1c"/>` : ''}<circle cx="${c * 10 + 7}" cy="${r * 10 + 7}" r="4.3" fill="#ffd21f" stroke="#7a4a00" stroke-width="1.3"/>` : ch === 'G' ? `<path d="M${c * 10 + 1} ${r * 10 + 10.5}l3-5 10-5 1.5 4-9 7z" fill="${COL.G}"/>` : `<rect x="${c * 10 + 2.4}" y="${r * 10 + 2.4}" width="9.2" height="9.2" rx="${ch === 'E' ? 0 : 1.6}" fill="${COL[ch]}" stroke="rgba(58,34,16,.55)"/>` : '').join('')).join('') + '</svg>'; };
let stripKey = '';
function ui() {
  if (!Gm) return; const m = me();
  for (const pl of Gm.P) { $('n' + pl.i).textContent = (pl.out ? '✖ ' : '') + pl.name + (tri() && pl === m ? ' (ти)' : ''); $('p' + pl.i).classList.toggle('dead', !!pl.out); $('p' + pl.i).classList.toggle('aim', tri() && Gm.phase === 'aim' && Gm.D[1] === pl); const h = hpOf(pl); $('h' + pl.i).style.width = h + '%'; $('h' + pl.i).style.background = h > 60 ? '#4fae32' : h > 30 ? '#ff9a1f' : '#e2352b'; $('p' + pl.i).classList.toggle('on', Gm.phase === 'aim' && seq() && Gm.shooter === pl.i); $('p' + pl.i).classList.toggle('rdy', Gm.phase === 'aim' && !seq() && !!Gm.shots[pl.i]); }
  $('round').textContent = `раунд ${Math.min(ROUNDS, roundN() + 1)}/${ROUNDS}`; $('shots').textContent = kStep() ? (kStep() > (seq() ? Gm.P.length : 1) ? '● ○' : '● ●') : '';
  $('wind').textContent = !kStep() ? '' : !Gm.wind ? 'штиль' : `вітер ${Gm.wind < 0 ? '← ' : ''}${Math.abs(Gm.wind)}${Gm.wind > 0 ? ' →' : ''}`;
  const b = ['build', 'wait', 'reveal'].includes(Gm.phase); if ($('buildP').hidden === b) { $('buildP').hidden = !b; $('fireP').hidden = b; World.resize(); b && !(tri() && Gm.phase === 'reveal') ? camFort(Gm.phase === 'reveal' ? 1 - Gm.me : m.side) : camWide(); $('buildP').dataset.lay = ''; }
  if (b) {
    const act = Gm.phase === 'build', pick = act && !roundN() && !Gm.manual, prem = act && !Gm.picked, own = act && !pick && !prem;
    const dmg = m.fort.filter((q) => q && q.t !== 'boss' && q.hp < q.max), fc = dmg.reduce((z, q) => z + fixCost(q), 0), t = tool === 'del' ? 'Знести блок: свіжий повертає всі гроші' : tool === 'boss' ? `Пересадити начальника. У землю, в бункер: ${BUNKER} грн` : BL[tool].d;
    $('bHint').innerHTML = pick ? 'Обери фортецю для свого начальника' : prem ? '🎁 Премія за раунд: обери одну' : act ? `<b style="color:#ffcb2e;font-size:14px">${m.gold} грн</b> · ${t}` : m.out ? 'Тебе вибили. Дивись, хто кого' : Gm.mode === 'online' && Gm.phase === 'wait' ? (tri() ? 'Готово! Чекаємо решту…' : 'Готово! Суперник ще будує…') : 'До бою!';
    const lay = [pick, prem, own].join(); if ($('buildP').dataset.lay !== lay) { $('buildP').dataset.lay = lay; $('cards').hidden = !pick && !prem; $('bStrip').hidden = $('bRow').hidden = !own; $('rRow').hidden = prem || !act; $('own').hidden = !pick && !(own && !roundN()); $('own').textContent = pick ? '✏️ Збудую сам' : '← Готові фортеці'; World.resize(); World.setGrid(m.side, own); camFort(Gm.phase === 'reveal' ? 1 - Gm.me : m.side); }
    if (pick || prem) { const key = 'c' + pick + Gm.fortN + Gm.step; if (key !== stripKey) { stripKey = key; $('cards').className = (pick ? FORTS : Gm.bonus).length === 4 ? 'four' : (pick ? FORTS : Gm.bonus).length === 1 ? 'one' : ''; $('cards').innerHTML = pick ? FORTS.map((q, i) => `<button class="cd ${i === Gm.fortN ? 'sel' : ''}">${miniFort(PLANS[i])}<b>${q.n}</b><small>${q.d}</small></button>`).join('') : Gm.bonus.map((q) => `<button class="cd"><i>${q.e}</i><b>${q.n}</b><small>${q.d}</small></button>`).join(''); [...$('cards').children].forEach((x, i) => { x.onclick = () => { audio(); if (Gm.phase !== 'build') return; if (pick) { pickFort(i); SFX.put(); haptic('light'); ui(); } else { takeBonus(Gm.bonus[i]); setTimeout(() => tut(6), 1500); } }; }); } }
    const key = 'b' + tool + act + BLOCKS.map((q) => m.gold >= q.cost).join();
    if (own && key !== stripKey) { stripKey = key; const z = $('bStrip').scrollLeft; $('bStrip').innerHTML = BLOCKS.map((q) => `<button class="it ${tool === q.id ? 'sel' : ''} ${m.gold < q.cost ? 'no' : ''}" data-t="${q.id}"><i>${SVG[q.id]}</i>${q.name}<b>${q.cost}</b></button>`).join('') + `<button class="it ${tool === 'boss' ? 'sel' : ''}" data-t="boss"><i>👷</i>Начальник<b>0</b></button><button class="it ${tool === 'del' ? 'sel' : ''}" data-t="del"><i>🔨</i>Знести<b>&nbsp;</b></button>`; $('bStrip').scrollLeft = z; $('bStrip').querySelectorAll('button').forEach((x) => x.onclick = () => { tool = x.dataset.t; SFX.put(); ui(); }); }
    $('fix').textContent = dmg.length ? `🔧 Залатати (${fc})` : '🔧 Все ціле'; $('fix').disabled = !act || !dmg.length || m.gold < 1; $('auto').disabled = !act; $('ready').disabled = !act;
  } else {
    const act = canAct(), s = Gm.shooter === undefined ? m : Gm.P[Gm.shooter], show = act ? m : m, w = WP[m.w];
    $('fHint').innerHTML = `<b style="color:#ffcb2e;font-size:14px">${m.gold} грн</b> · ${m.sealed ? '🔒 Опломбовано: лише ядро' : m.s.blind && act ? '🌫️ Дим в очах: приціл не працює' : !gunOf(m) ? 'Гармати немає: рогатка й лише ядра' : w.d}`;
    const arms = ['ball', ...m.offer, ...Object.keys(m.free).filter((k) => m.free[k] > 0 && !m.offer.includes(k))].map((k) => WP[k]), key = 'f' + m.w + act + !!locked(m) + arms.map((q) => q.id + avail(m, q.id) + (m.gold >= costOf(m, q)) + (m.free[q.id] || 0)).join();
    if (key !== stripKey) { stripKey = key; const sc = $('fStrip').scrollLeft; $('fStrip').innerHTML = arms.slice().sort((x, y) => (y.id === 'ball') - (x.id === 'ball') || (m.free[y.id] > 0) - (m.free[x.id] > 0)).map((q) => `<button class="it ${m.w === q.id ? 'sel' : ''} ${m.gold < costOf(m, q) || !avail(m, q.id) || (locked(m) && q.cost) ? 'no' : ''}" data-t="${q.id}"><i>${q.e}</i>${q.name}<b>${m.free[q.id] > 0 ? '🎁 ' + m.free[q.id] : !avail(m, q.id) ? '✔' : q.cost || '∞'}</b></button>`).join(''); $('fStrip').scrollLeft = sc; $('fStrip').querySelectorAll('button').forEach((x) => x.onclick = () => { const q = WP[x.dataset.t]; if (locked(m) && q.cost) { say(m.sealed ? 'Зброю опломбовано' : 'Без гармати лише ядра'); SFX.no(); return; } if (!avail(m, q.id)) { say('Цю зброю в цьому раунді вже використано'); SFX.no(); return; } if (costOf(m, q) > m.gold) { say('Не вистачає грошей'); SFX.no(); return; } m.w = q.id; SFX.put(); aimChanged(); }); }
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
$('own').onclick = () => { audio(); Gm.manual = !Gm.manual; tutOff(); if (Gm.manual) { const pl = me(); initFort(pl); pl.gold = GOLD0; say('Чисте поле. Будуй як хочеш!'); } else pickFort(Gm.fortN); stripKey = ''; ui(); };
$('auto').onclick = () => { audio(); if (Gm.phase !== 'build') return; const m = me(); fixAll(m); let n = buildPlan(m, PLANS[Gm.plan]); if (!n && !m.fort.some((q) => q && q.fresh)) say('На це вже не вистачає грошей'); else say('Бригада впоралась'); SFX.put(); ui(); };
$('fix').onclick = () => { audio(); if (Gm.phase === 'build' && fixAll(me())) SFX.put(); ui(); };
const cv = $('c'); let drag = null;
const cellAt = (e) => { const q = World.pick(e.clientX, e.clientY), i = at(me(), q.x, Math.max(-UG + .01, q.y)); return i < 0 || q.y < -UG - .6 ? null : { c: Math.floor(i / ROWS), r: i % ROWS }; };
const canBuild = () => Gm.picked && (roundN() || Gm.manual);
function buildTouch(e, first) {
  const q = cellAt(e); if (!q) { World.setGhost(0, -1); return; } const m = me(), key = q.c + ',' + q.r; if (drag.done.has(key)) return;
  const was = m.fort[I(q.c, q.r)]; if (!first && (tool === 'boss' || (was && tool !== 'del'))) return;
  const ok = place(m, q.c, q.r, tool); drag.done.add(key); World.setGhost(m.side, q.c, q.r, ok);
  if (ok) { SFX.put(); haptic('light'); } else if (first) { SFX.no(); if (tool !== 'del' && (!was || was.t === 'earth')) say(tool !== 'boss' && m.gold < BL[tool].cost ? 'Не вистачає грошей' : tool === 'dome' && !was ? 'Тарілок не більше двох, і їм потрібна опора' : q.r < UG ? (tool === 'earth' ? 'Тут і так земля' : 'Під землю: цегла, бетон, сталь, газ або начальник') : 'Тут воно не втримається'); }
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
      const p = Gm && Gm.projs && Gm.projs.find((q) => q.fl !== 'sky');
      if (Gm && !seq() && !spying && p) { const w = Math.max(20.5, 13 * aspect()); World.focus({ x: 0, y: Math.min(8, 1.9 + w / aspect() * .17), w }); }
      else if (Gm && !spying && p) { const w = Math.max(17, 13 * aspect()); World.focus({ x: Math.max(-6, Math.min(6, p.x * .8)), y: Math.max(4.5, p.y * .75 + 1), w }); }
      else if (Gm && !seq() && Gm.phase === 'settle' && !spying) { const own = Gm.settle > 62 && (Gm.hp0[Gm.me] !== hpOf(me()) || Gm.brokeOf[Gm.me]), w = Math.max(13, 10.5 * aspect()); World.focus({ x: ((me().side ? 1 : -1) * (own ? 1 : -1)) * 6.6, y: 3.6, w }); }
      else if (Gm && Gm.phase === 'settle' && !spying) { const w = Math.max(14, 11 * aspect()); World.focus({ x: (Gm.P[Gm.shooter].side ? -1 : 1) * (WP[Gm.vol[0].w].self ? -6 : 6), y: 3.4, w }); }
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
    if (canAct()) { const m = me(), s = m.s.blind ? null : launch(m.side, m.a, m.p, m.w)[0], pts = []; if (s && s.fl !== 'sky') { const far = m.scope || Gm.tut || s.w.scope || m.s.amp, N = far ? 200 : 42, st = far ? 9 : 4; for (let i = 0; i < N; i++) { if (stepShot(s, Gm.wind, true)) break; if (i % st === 0) pts.push({ x: s.x, y: s.y }); } } World.setAim(pts.length ? pts : null); } else World.setAim(null);
    stickers();
  } else if (demoF) { World.syncForts(demoF.map((fort, i) => ({ fort, slot: i, team: i }))); World.syncShots([]); World.syncStickers([]); World.focus({ yaw: Math.sin(now / 5000) * .22 }); }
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
Net.connect('forts-7', onMsg).then((n) => { net = n; drawLobby(); const beat = () => { n.send('lob', { n: n.me.name, b: (Gm && Gm.phase !== 'over') || room || joined ? 1 : 0 }); if (!Gm) drawLobby(); }; beat(); setInterval(beat, 3000); });
drawMode(); $('emoBox').innerHTML = EMO.map((q) => `<button>${q[0]} ${q[1]}</button>`).join(''); [...$('emoBox').children].forEach((b, k) => { b.onclick = () => sendEmo(k); }); $('emoBtn').onclick = () => { $('emoBox').hidden = !$('emoBox').hidden; };
Rating.load('forts').then(menuTop);
requestAnimationFrame(frame);
