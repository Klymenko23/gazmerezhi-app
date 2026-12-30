// Сто видів зброї «Штурму ГРП». Кожна складається з польоту (fl) і дій на місці влучання (fx).
const FM = { wood: 2, sand: 2, pipe: 2, rubber: 1.5, gift: 2, steel: .3, conc: .3, earth: .2, boss: 1.1 };
const Wp = (id, e, name, cost, d, o = {}) => ({ id, e, name, cost, d, ...o });
const hurtBoss = (pl) => hpOf(pl) < 65, dmgd = (pl) => { let a = 0, b = 0; pl.fort.forEach((q) => { if (q && q.t !== 'boss' && q.t !== 'earth') { a += q.hp; b += q.max; } }); return b ? 1 - a / b : 0; };
const WEAPONS = [
  // ----- снаряди
  Wp('ball', '💣', 'Ядро', 0, 'Звичайний залп. Завжди задарма', { r: 1.35, dmg: 68 }),
  Wp('brick', '🧱', 'Цеглина', 6, 'Дешево і сердито: б\'є одну точку', { r: .8, dmg: 60 }),
  Wp('barrel', '🛢️', 'Бочка', 18, 'Великий вибух', { r: 2.2, dmg: 105 }),
  Wp('shot', '🎳', 'Картеч', 14, 'Три ядра віялом', { r: 1.1, dmg: 50, n: 3 }),
  Wp('cluster', '🍇', 'Касета', 20, 'Над чужим дахом розсипається на 8 бомбочок', { fl: 'box', n: 8, sub: { r: .85, dmg: 22, e: '🔴', sz: .5 }, aim: 'roof' }),
  Wp('report', '☢️', 'Річний звіт', 55, 'Найбільший вибух у грі. Дорого, зате всім видно', { r: 3.3, dmg: 150, sz: 1.5 }),
  Wp('pin', '📌', 'Кнопка', 10, 'Крихітний вибух, зате дуже сильний у точці влучання', { r: .6, dmg: 115 }),
  Wp('anchor', '⚓', 'Якір', 16, 'Падає на стовпчик і трощить два верхні блоки', { fx: ['crush'], cd: 120, aim: 'gun', tag: 'gun' }),
  Wp('bball', '🏀', 'М\'яч', 14, 'Двічі відскакує, б\'ючи блоки, і вибухає', { fl: 'bounce', n: 2, r: 1.5, dmg: 80 }),
  Wp('clock', '⏰', 'Будильник', 15, 'Вибухає двічі: одразу і ще раз, коли все попадає', { r: 1.3, dmg: 55, fx: ['twice'] }),
  Wp('petard', '🧨', 'Петарди', 15, 'Вибух і ще чотири малих довкола', { r: 1, dmg: 45, fx: ['petard'] }),
  Wp('nuts', '🔩', 'Гайки', 12, 'Осколки б\'ють усі гармати, тарілки й ППО поруч', { r: 1, dmg: 40, fx: ['shrap'], tag: 'dome', aim: 'gun' }),
  Wp('vac', '💨', 'Вакуум', 30, 'Б\'є всіх довкола, стіни не рятують', { r: 2.3, dmg: 46, raw: 1 }),
  Wp('rock', '🪨', 'Брила', 12, 'Важка: летить недалеко, вітру не боїться, б\'є сильно', { fl: 'heavy', r: 1, dmg: 100 }),
  Wp('sniper', '🎯', 'Снайпер', 12, 'Летить швидко й рівно, вітер не заважає. Видно всю дугу', { fl: 'fast', r: .9, dmg: 85, scope: 1 }),
  Wp('bell', '🔔', 'Дзвін', 16, 'Добиває всі блоки поруч, у яких лишилось менше третини міцності', { r: 1, dmg: 30, fx: ['finish'] }),
  Wp('dice', '🎲', 'Кості', 10, 'Вибух випадкової сили: від хлопавки до катастрофи', { fx: ['dice'] }),
  // ----- проти матеріалів
  Wp('fire', '🔥', 'Пожежа', 16, 'Палить дошки й мішки. Горить ще 3 залпи й перекидається', { seek: ['wood', 'sand'], r: 2.2, dmg: 50, mul: FM, burn: 3, hot: 1, tag: 'wood' }),
  Wp('napalm', '🌶️', 'Гострий соус', 26, 'Горить навіть цегла. 4 залпи вогню', { seek: ['wood', 'sand', 'brick'], r: 2.6, dmg: 42, mul: FM, burn: 4, hot: 1, tag: 'wood' }),
  Wp('rust', '🧪', 'Іржа', 14, 'Сталь, гармати, тарілки й ППО стають трухлявими', { seek: ['steel', 'dome', 'aa', 'gun'], fx: ['acid'], ar: 2.6, ap: .6, at: ['steel', 'gun', 'dome', 'aa'], ac: '#c8641e', aw: 'ІРЖАВІЄ…', tag: 'steel' }),
  Wp('lemon', '🍋', 'Лимонка', 16, 'Кислота роз\'їдає бетон і цеглу', { seek: ['conc', 'brick'], r: 1, dmg: 20, fx: ['acid'], ar: 2.4, ap: .55, at: ['conc', 'brick'], ac: '#d8e84a', aw: 'ШИПИТЬ…' }),
  Wp('ants', '🐜', 'Терміти', 14, 'Жеруть дошки 4 залпи й переповзають на сусідні', { seek: ['wood'], fx: ['eat'], tag: 'wood' }),
  Wp('drill', '🪛', 'Бетонобійка', 22, 'Прошиває 3 стіни підряд і вибухає всередині', { fl: 'pierce', n: 3, bd: 76, r: 1.2, dmg: 62 }),
  Wp('hammer', '🔨', 'Кувалда', 14, 'Розбиває один блок, хоч би який міцний', { fx: ['smash'] }),
  Wp('saw', '🪚', 'Пила', 18, 'Ріже ряд углиб: чотири блоки підряд', { fx: ['row'] }),
  Wp('freeze', '❄️', 'Заморозка', 16, 'Блоки крихкі на 2 залпи, замерзлі гармати не стріляють', { r: .8, dmg: 15, fx: ['freeze'], tag: 'gun', aim: 'gun' }),
  Wp('icicle', '🧊', 'Бурулька', 12, 'Слабка сама, але замерзлі блоки розносить ущент', { r: 1.2, dmg: 55, fx: ['shatter'] }),
  Wp('hose', '🚒', 'Водомет', 14, 'Струмінь пробиває 3 блоки. Мішки й землю розмиває втричі сильніше', { fl: 'fast', fx: ['jet'], tag: 'wood' }),
  Wp('mold', '🍄', 'Грибок', 18, 'Сталь і бетон стають цеглою, цегла стає дошками', { seek: ['steel', 'conc'], fx: ['rot'], tag: 'steel' }),
  Wp('magnet', '🧲', 'Магніт', 20, 'Висмикує до 3 сталевих блоків і дає по 8 грн за кожен', { seek: ['steel'], fx: ['magnet'], tag: 'steel' }),
  Wp('axe', '🪓', 'Сокира', 10, 'Дошки рубає вчетверо, мішки втричі сильніше', { r: 1.2, dmg: 45, mul: { seek: ['wood', 'sand'], wood: 4, sand: 3 }, tag: 'wood' }),
  Wp('pick', '⛏️', 'Кирка', 12, 'Копає землю вчетверо, бетон удвічі сильніше', { r: 1.4, dmg: 50, mul: { earth: 4, conc: 2 }, tag: 'bunker' }),
  Wp('solvent', '🧽', 'Розчинник', 14, 'Вибух і скасовує чужу каску, дзеркало й понаднормові', { r: 1.2, dmg: 50, fx: ['dispel'] }),
  // ----- конструкція
  Wp('hook', '🪝', 'Евакуатор', 16, 'Забирає два верхні блоки стовпчика. Найкраще проти гармат', { fx: ['hook'], tag: 'gun', aim: 'gun' }),
  Wp('crane', '🏗️', 'Кран', 26, 'Краде верхній блок і ставить у твою фортецю', { fx: ['crane'], tag: 'gun', aim: 'gun' }),
  Wp('wave', '🌊', 'Хвиля', 18, 'Змиває два нижні ряди спереду, верх валиться. Можна влучити просто в море', { fx: ['wave'], wd: 70, aim: 'sea' }),
  Wp('zap', '⚡', 'Розряд', 20, 'Б\'є стовпчик згори донизу, аж у підземелля', { fx: ['zap'], zd: 62 }),
  Wp('quake', '🫨', 'Землетрус', 26, 'Трясе землю і два нижні поверхи всієї фортеці', { fx: ['quake'], tag: 'bunker' }),
  Wp('dozer', '🚜', 'Бульдозер', 22, 'Доїжджає по землі й зсуває нижній ряд назад. Крайній блок летить у море', { fl: 'roll', fx: ['shove'], aim: 'front' }),
  Wp('punch', '🥊', 'Стусан', 12, 'Зіштовхує верхній блок на сусідній стовпчик або в море', { fx: ['punch'], tag: 'gun', aim: 'gun' }),
  Wp('ball8', '⚫', 'Гиря', 20, 'Б\'є збоку: три блоки ряду, починаючи з переднього', { fx: ['swing'] }),
  Wp('sap', '🕳️', 'Підкоп', 16, 'Вибирає землю під стовпчиком, і він провалюється', { fx: ['sap'], tag: 'bunker' }),
  Wp('karst', '🌀', 'Провалля', 22, 'Розмиває всю землю довкола. Цілити в основу фортеці', { r: 2.6, dmg: 42, mul: { earth: 12 }, tag: 'bunker', aim: 'front' }),
  Wp('balloons', '🎈', 'Кульки', 14, 'Верхні блоки трьох сусідніх стовпчиків відлітають', { fx: ['balloons'], tag: 'gun', aim: 'gun' }),
  Wp('tornado', '🌪️', 'Смерч', 30, 'Зриває верхній блок з кожного стовпчика', { fx: ['tornado'], tag: 'gun' }),
  Wp('geyser', '⛲', 'Гейзер', 20, 'Б\'є стовпчик знизу догори й викидає верхній блок', { fx: ['geyser'] }),
  Wp('jack', '🔧', 'Домкрат', 16, 'Вибиває нижній блок стовпчика, решта падає', { fx: ['jack'] }),
  Wp('hen', '🐔', 'Курка', 12, 'Біжить по даху назад і клює верхівку кожного стовпчика', { fx: ['hen'], aim: 'roof' }),
  Wp('cow', '🐄', 'Корова', 22, 'Важка: трощить по два верхні блоки на двох стовпчиках', { fl: 'heavy', fx: ['cow'], aim: 'roof' }),
  // ----- підземелля
  Wp('mole', '🐛', 'Кріт', 26, 'Риє тунель у землі, але не далі 4 клітинок, і там вибухає. Бетон під землею його зупиняє', { fl: 'mole', r: 1.5, dmg: 55, mul: { boss: .5, earth: 1 }, tag: 'bunker', aim: 'front' }),
  Wp('torp', '🚀', 'Торпеда', 20, 'Цілити в берег перед чужою фортецею: пірнає і б\'є в підземелля збоку', { fl: 'torp', r: 2.4, dmg: 115, mul: { earth: 2 }, tag: 'bunker', aim: 'sea' }),
  Wp('flood', '🚿', 'Затоплення', 22, 'Заливає всі підземні кімнати, начальника в бункері теж', { fx: ['flood'], tag: 'bunker', need: 'ug' }),
  Wp('leak', '🫧', 'Витік газу', 18, 'Газ проходить крізь стіни: отруює начальника на 3 залпи, труби тріщать', { fx: ['gas'] }),
  Wp('worm', '🪱', 'Хробак', 16, 'Прогризає 4 блоки прямо вниз від місця влучання', { fx: ['bore'], tag: 'bunker' }),
  Wp('rats', '🐀', 'Щури', 14, '3 залпи крадуть у суперника по 12 грн для тебе і гризуть його труби', { fx: ['rats'], tag: 'eco' }),
  Wp('buster', '🪖', 'Бункеробій', 34, 'Прошиває 2 блоки, землю наскрізь, і сильно вибухає всередині', { fl: 'pierce', n: 2, bd: 95, r: 1.7, dmg: 110, tag: 'bunker' }),
  Wp('sub', '🔊', 'Сабвуфер', 18, 'Гуде під землею: б\'є все підземне й тарілки, начальник у бункері хитається', { fx: ['sonic'], tag: 'bunker' }),
  // ----- повітря
  Wp('drone', '🛩️', 'Дрон', 24, 'Долітає сам і скидає 4 бомби на дах', { fl: 'drone', bombs: 4, sub: { r: 1.05, dmg: 46, e: '💣', sz: .6 }, air: 1, aim: 'roof' }),
  Wp('plane', '✈️', 'Літачок', 22, 'Сам планерує до начальника', { fl: 'homing', r: 1.4, dmg: 72, air: 1 }),
  Wp('heli', '🚁', 'Гвинтокрил', 30, 'Зависає і скидає дві важкі бомби', { fl: 'drone', bombs: 2, sub: { r: 1.6, dmg: 88, e: '💣', sz: .8 }, air: 1, aim: 'roof' }),
  Wp('kite', '🪁', 'Змій', 18, 'Пролітає над дахом і сипле три запальнички', { fl: 'drone', bombs: 3, sub: { seek: ['wood', 'sand'], r: 1.3, dmg: 26, mul: FM, burn: 3, e: '🔥', sz: .6 }, air: 1, tag: 'wood', aim: 'roof' }),
  Wp('para', '🪂', 'Десант', 24, 'Три слюсарі сідають на дах і 2 залпи розбирають блоки під собою', { fx: ['para'], air: 1, aim: 'roof' }),
  Wp('bees', '🐝', 'Рій', 18, 'П\'ять бджіл самі летять у випадкові блоки', { fl: 'box', n: 5, sub: { r: .7, dmg: 36, e: '🐝', sz: .5, fl: 'homing' }, air: 1, aim: 'roof' }),
  Wp('pigeons', '🕊️', 'Голуби', 12, 'До кінця раунду вимикають тарілки й ППО, гарматам теж дістається', { fx: ['pigeons'], air: 1, tag: 'dome', need: 'dome' }),
  Wp('sat', '🛰️', 'Супутник', 32, 'Цілити не треба: промінь з неба б\'є 3 блоки над начальником', { fl: 'sky', fx: ['ray'] }),
  Wp('ufo', '🛸', 'На килим', 22, 'Витягує чужого начальника на дах його фортеці', { fl: 'homing', fx: ['carpet'], air: 1 }),
  Wp('firework', '🎆', 'Феєрверк', 12, 'Вибух і сліпить: наступний постріл суперник робить без прицілу', { r: 1.5, dmg: 45, fx: ['blind'] }),
  Wp('meteor', '☄️', 'Метеорит', 22, 'Цілити не треба: падає на випадковий стовпчик', { fl: 'sky', fx: ['meteor'], r: 2.2, dmg: 120, hot: 1 }),
  Wp('stamp', '🔏', 'Печатка', 24, 'У верхній точці падає прямо вниз. Що «ПОГОДЖЕНО», те не полагодиш', { fl: 'drop', r: 1.5, dmg: 120, fx: ['nofix'], aim: 'roof' }),
  Wp('boomer', '🪃', 'Бумеранг', 22, 'Облітає фортецю й б\'є ззаду', { fl: 'homing', back: 1, r: 1.4, dmg: 58 }),
  // ----- тактика
  Wp('seal', '🔒', 'Пломба', 16, 'Наступний постріл суперника: лише ядро', { r: 1.2, dmg: 50, fx: ['seal'] }),
  Wp('emp', '📴', 'Рубильник', 16, 'На два раунди вимикає тарілки, ППО, ремонтників і труби поруч', { seek: ['dome', 'aa', 'medic'], fx: ['emp'], tag: 'dome', need: 'dome' }),
  Wp('smoke', '🌫️', 'Димовуха', 10, 'Суперник стріляє наступний раз без прицілу', { r: 1.2, dmg: 35, fx: ['blind'] }),
  Wp('booze', '🥴', 'Наливка', 14, 'Наступний постріл суперника летить криво', { r: 1.2, dmg: 35, fx: ['dizzy'] }),
  Wp('fan', '🌬️', 'Протяг', 10, 'Два наступні постріли суперника летять проти сильного вітру', { r: 1.35, dmg: 60, fx: ['gust'] }),
  Wp('tax', '🧾', 'Податкова', 14, 'Забирає в суперника чверть грошей, до 45 грн', { r: 1, dmg: 30, fx: ['tax'], tag: 'eco' }),
  Wp('fine', '🚨', 'Штраф', 10, 'Суперник втрачає 25 грн', { r: 1, dmg: 35, fx: ['fine'], tag: 'eco' }),
  Wp('audit', '📋', 'Ревізія', 18, 'За кожну трубу суперник платить 14 грн, а ти отримуєш 10', { fx: ['audit'], tag: 'eco', need: 'pipe' }),
  Wp('cat', '🐈‍⬛', 'Чорний кіт', 12, 'Наступну премію суперник не обирає: бере, що дадуть', { r: 1, dmg: 30, fx: ['curse'] }),
  Wp('gift', '🎁', 'Подарунок', 20, 'Стає блоком на даху і вибухає через 3 залпи. Суперник може встигнути знести', { fx: ['gift'], aim: 'roof' }),
  Wp('case', '💼', 'Дипломат', 20, 'Прилипає до блока й сильно вибухає після наступного залпу', { fx: ['bomb'] }),
  Wp('cake', '🎂', 'Торт', 14, 'Корпоратив: наступного разу в суперника стріляє лише головна гармата', { r: 1.3, dmg: 40, fx: ['lazy'] }),
  Wp('lotto', '🎰', 'Лотерея', 12, 'Спрацьовує як випадкова зброя з дорогих', { fx: ['lotto'] }),
  // ----- свої
  Wp('laser', '🔦', 'Указка', 8, 'Без пострілу: наступний твій залп у півтора раза сильніший і з повним прицілом', { self: (pl) => { pl.s.amp = 1; return 'НАВЕДЕНО'; }, use: (pl) => pl.gold > 30 ? .7 : 0 }),
  Wp('over', '⏱️', 'Понаднормові', 24, 'Без пострілу: наступного разу кожна гармата стріляє двічі', { self: (pl) => { pl.s.dbl = 1; return 'ПОДВІЙНА ЗМІНА'; }, use: (pl) => pl.fort.filter((q) => q && q.t === 'gun').length > 1 ? 1.2 : .3 }),
  Wp('mirror', '🪞', 'Дзеркало', 20, 'Без пострілу: перший чужий снаряд полетить назад', { self: (pl) => { pl.s.mirror = 1; return 'ДЗЕРКАЛО'; }, use: (pl) => hurtBoss(pl) ? 1.5 : .5 }),
  Wp('helmet', '⛑️', 'Каска', 14, 'Без пострілу: до твого наступного ходу начальник дістає вдвічі менше', { self: (pl) => { pl.s.helmet = 1; return 'КАСКА'; }, use: (pl) => hurtBoss(pl) ? 1.6 : .2 }),
  Wp('coffee', '☕', 'Кава', 12, 'Без пострілу: начальник +25 здоров\'я', { self: (pl) => { const z = bossOf(pl).cell; if (z.hp >= 100) return 0; z.hp = Math.min(100, z.hp + 25); return '+25'; }, use: (pl) => hpOf(pl) < 55 ? 3 : hpOf(pl) < 80 ? .8 : 0 }),
  Wp('crew', '🧰', 'Бригада', 16, 'Без пострілу: лагодить усі блоки на 40%', { self: (pl) => { let n = 0; pl.fort.forEach((q) => { if (q && q.t !== 'boss' && q.hp < q.max && !q.nofix) { q.hp = Math.min(q.max, q.hp + Math.ceil(q.max * .4)); n++; } }); return n && 'ПОЛАГОДЖЕНО'; }, use: (pl) => dmgd(pl) > .3 ? 2.2 : 0 }),
  Wp('masonry', '🏚️', 'Кладка', 16, 'Без пострілу: до 4 цеглин на передні стовпчики', { self: (pl) => addTop(pl, 'brick', [COLS - 1, COLS - 2, COLS - 1, COLS - 2]) && 'КЛАДКА', use: (pl) => dmgd(pl) > .2 ? 1 : .3 }),
  Wp('plate', '🛡️', 'Бронелист', 22, 'Без пострілу: сталь довкола начальника', { self: (pl) => armor(pl) && 'БРОНЯ', use: (pl) => hurtBoss(pl) ? 1.6 : 0 }),
  Wp('roof', '🏠', 'Дах', 16, 'Без пострілу: бетон над начальником і поруч', { self: (pl) => { const b = bossOf(pl); return addTop(pl, 'conc', [b.c, b.c - 1, b.c + 1]) && 'ДАХ'; }, use: () => .7 }),
  Wp('bags', '🏖️', 'Мішки', 10, 'Без пострілу: мішок з піском на 4 передні стовпчики', { self: (pl) => addTop(pl, 'sand', [COLS - 1, COLS - 2, COLS - 3, COLS - 4]) && 'МІШКИ', use: () => .5 }),
  Wp('spray', '🧯', 'Вогнегасник', 8, 'Без пострілу: гасить пожежу, топить лід, виганяє щурів, десант і термітів, знімає всі капості', { self: (pl) => cleanse(pl) && 'ЧИСТО!', use: (pl) => dirty(pl) ? 2.5 : 0 }),
  Wp('subsidy', '💵', 'Субсидія', 0, 'Без пострілу: +30 грн', { self: (pl) => { pl.gold += 30; return '+30 грн'; }, use: (pl) => pl.gold < 20 ? 1.5 : .1 }),
  Wp('choco', '🍫', 'Шоколадка', 12, 'Без пострілу: наступна премія з чотирьох варіантів і +15 грн', { self: (pl) => { pl.s.choco = 1; pl.gold += 15; return 'БУХГАЛТЕРІЯ ЗАДОВОЛЕНА'; }, use: () => .4 }),
  Wp('vault', '🚪', 'Сховище', 26, 'Без пострілу: начальник спускається в землю під собою', { self: (pl) => dive(pl) && 'У БУНКЕР!', use: (pl) => bossOf(pl).r >= UG && hurtBoss(pl) ? 2.5 : 0 }),
  Wp('dump', '🟫', 'Самоскид', 10, 'Без пострілу: засипає всі ями й лагодить землю', { self: (pl) => { let n = 0; for (let c = 0; c < COLS; c++) for (let r = 0; r < UG; r++) { const i = I(c, r), q = pl.fort[i]; if (!q) { pl.fort[i] = mkCell('earth'); n++; } else if (q.t === 'earth' && q.hp < q.max) { q.hp = q.max; n++; } } return n && 'ЗАСИПАНО'; }, use: (pl) => pl.fort.filter((q, i) => !q && i % ROWS < UG).length > 2 ? 1.5 : 0 }),
  Wp('bank', '🏦', 'Інкасація', 12, 'Без пострілу: гроші ростуть на 20%, але не більше ніж на 45 грн', { self: (pl) => { const n = Math.min(45, Math.round(pl.gold * .2)); pl.gold += n; return n && '+' + n + ' грн'; }, use: (pl) => pl.gold > 150 ? 1 : 0 }),
  Wp('alarm', '📯', 'Тривога', 14, 'Без пострілу: гармати, тарілки й ППО як нові й знову працюють', { self: (pl) => { let n = 0; pl.fort.forEach((q) => { if (q && ['gun', 'dome', 'aa'].includes(q.t) && (q.hp < q.max || q.off || q.frz)) { q.hp = q.max; q.off = q.frz = 0; n++; } }); return n && 'ДО ЗБРОЇ!'; }, use: (pl) => pl.fort.some((q) => q && ['gun', 'dome', 'aa'].includes(q.t) && (q.hp < q.max * .6 || q.off || q.frz)) ? 1.8 : 0 }),
];
const LOTTO = ['barrel', 'napalm', 'hook', 'zap', 'freeze', 'rust', 'wave', 'tornado', 'quake', 'vac', 'tax', 'geyser', 'cow'];

// ----- помічники
const cyR = (r) => r - UG + .5;
const posOf = (pl, i) => ({ x: cellX(pl.side, Math.floor(i / ROWS)), y: cyR(i % ROWS) });
const topRow = (f, c, min = UG) => { for (let r = ROWS - 1; r >= min; r--) if (f[I(c, r)]) return r; return -1; };
function colNear(en, x) { const c = colAt(x); if (topRow(en.fort, c) >= 0) return c; for (const z of [c - 1, c + 1, c - 2, c + 2]) if (z >= 0 && z < COLS && topRow(en.fort, z) >= 0) return z; return c; }
const around = (pl, x, y, R) => { const o = []; pl.fort.forEach((q, i) => { if (!q) return; const p = posOf(pl, i), d = Math.hypot(p.x - x, p.y - y); if (d <= R) o.push({ i, q, d, ...p }); }); return o.sort((a, b) => a.d - b.d); };
const cellAtHit = (en, x, y) => { const j = at(en, x, y); if (j >= 0 && en.fort[j]) return j; const a = around(en, x, y, 1.3)[0]; return a ? a.i : -1; };
const Hc = (pl, i, d) => hurtCell(pl, i, d * press() * (Gm.amp || 1));
const say3 = (x, y, t, c = '#ffcb2e', s = .85) => World.word(x, y, t, c, s);
const did = () => { Gm.did = (Gm.did || 0) + 1; };
function lift(pl, i, k = 0) { // блок відлітає з фортеці
  const q = pl.fort[i]; if (!q || q.t === 'boss' || q.t === 'earth') return null; const p = posOf(pl, i);
  if (q.t === 'gun' && pl.fort.filter((v) => v && v.t === 'gun').length === 1) Gm.gunner = pl;
  pl.fort[i] = null; Gm.dealtTo[pl.i] += q.hp; Gm.brokeOf[pl.i]++; World.yank(q, p.x, p.y, pl.i, k); did(); return q;
}
function stat(pl, k, v, txt) { pl.s[k] = v; did(); const b = bossOf(pl); if (b && txt && pl.side < 2) say3(b.x, b.y + 2.6, txt, '#ff9ad6', .8); }
function addTop(pl, t, cols) { let n = 0; for (const c of cols) { if (c < 0 || c >= COLS) continue; const r = topRow(pl.fort, c, 0) + 1, under = pl.fort[I(c, r - 1)]; if (r < UG || r >= ROWS || (under && ['gun', 'dome', 'aa'].includes(under.t))) continue; pl.fort[I(c, r)] = mkCell(t, pl.i !== Gm.me); n++; } return n; }
function armor(pl) { const b = bossOf(pl); let n = 0; for (const [c, r] of [[b.c, b.r + 1], [b.c + 1, b.r], [b.c - 1, b.r], [b.c + 1, b.r + 1], [b.c - 1, b.r + 1], [b.c, b.r - 1]]) { if (c < 0 || c >= COLS || r < 0 || r >= ROWS) continue; const i = I(c, r), q = pl.fort[i]; if (q && !['wood', 'brick', 'sand', 'earth', 'conc'].includes(q.t)) continue; const f = pl.fort.slice(); f[i] = { t: 'steel' }; if (supported(f)(i)) { pl.fort[i] = mkCell('steel', pl.i !== Gm.me); n++; } } return n; }
function dive(pl) { const b = bossOf(pl); for (let r = Math.min(UG - 1, b.r - 1); r >= 0; r--) { const i = I(b.c, r), q = pl.fort[i]; if (q && q.t !== 'earth') continue; pl.fort[i] = b.cell; pl.fort[b.i] = mkCell(b.r < UG ? 'earth' : 'conc', pl.i !== Gm.me); b.cell.vy = cyR(b.r); return 1; } return 0; }
const dirty = (pl) => pl.sealed || ['blind', 'dizzy', 'poison', 'lazy', 'nobonus'].some((k) => pl.s[k]) || pl.fort.some((q) => q && (q.burn > 0 || q.eat > 0 || q.frz > 0 || q.t === 'gift')) || Gm.fx.units.some((u) => u.pi === pl.i) || Gm.fx.bombs.some((u) => u.pi === pl.i);
function cleanse(pl) { if (!dirty(pl)) return 0; pl.sealed = 0; for (const k of ['blind', 'dizzy', 'poison', 'lazy', 'nobonus']) pl.s[k] = 0; pl.fort.forEach((q, i) => { if (!q) return; q.burn = q.eat = q.frz = 0; if (q.t === 'gift') pl.fort[i] = null; }); Gm.fx.units = Gm.fx.units.filter((u) => u.pi !== pl.i); Gm.fx.bombs = Gm.fx.bombs.filter((u) => u.pi !== pl.i); return 1; }

// ----- дії на місці влучання. ctx: p снаряд, w зброя, x y, sh стрілець, en ціль, on чи влучив у чужий острів, c стовпчик
const FX = {
  crush({ w, en, c, on }) { if (!on) return; const f = en.fort, r = topRow(f, c, 0); if (r < 0) return; for (const q of [r, r - 1]) if (q >= 0 && f[I(c, q)]) Hc(en, I(c, q), w.cd * (f[I(c, q)].t === 'boss' ? .4 : 1)); say3(cellX(en.side, c), cyR(r) + 1.8, 'ХРЯСЬ!'); },
  twice({ w, x, y }) { Gm.queue.push({ x, y, t: 46, w: { r: w.r, dmg: w.dmg }, word: 'ДЗЕНЬ!' }); },
  petard({ x, y }) { for (let k = 0; k < 4; k++) Gm.queue.push({ x: x + (Gm.srng() - .5) * 4.2, y: Math.max(-1.5, y + (Gm.srng() - .5) * 3.4), t: 8 + k * 9, w: { r: .8, dmg: 32 }, word: '' }); },
  shrap({ en, x, y }) { for (const { i, q } of around(en, x, y, 3.6)) if (['gun', 'dome', 'aa', 'medic'].includes(q.t)) { Hc(en, i, 32); World.puff(posOf(en, i).x, posOf(en, i).y, 1.4, '#cfd6dc', .3, .5); } },
  finish({ en, x, y }) { let n = 0; for (const { i, q } of around(en, x, y, 4)) if (q.t !== 'boss' && q.hp < q.max * .34) { hurtCell(en, i, 999); n++; } if (n) say3(x, y + 2, 'ДОБИТО: ' + n); },
  dice({ x, y }) { const k = Gm.srng(); explode(x, y, { r: .8 + k * 1.9, dmg: 30 + k * 115 }); say3(x, y + 2, k > .75 ? 'ДЖЕКПОТ!' : k < .25 ? 'пшик…' : 'непогано'); },
  acid({ w, en, x, y }) { for (const a of around(en, x, y, w.ar)) { for (let k = 0; k < 3; k++) World.puff(a.x + (Math.random() - .5), a.y, 1.3, w.ac, .22, 1.1); hurtCell(en, a.i, w.at.includes(a.q.t) ? Math.max(20, a.q.hp * w.ap) : a.q.t === 'boss' ? 10 : 12); } say3(x, y + 1.6, w.aw, w.ac); noise(.6, .15, 4000); },
  eat({ en, x, y }) { let n = 0; for (const a of around(en, x, y, 2.6)) if (a.q.t === 'wood') { a.q.eat = 4; hurtCell(en, a.i, a.q.hp * .4); n++; } say3(x, y + 1.6, n ? 'ХРУМ-ХРУМ' : 'нема що їсти', '#d9a441'); if (n) did(); },
  smash({ en, x, y }) { const j = cellAtHit(en, x, y); if (j < 0) return; Hc(en, j, en.fort[j].t === 'boss' ? 55 : 220); say3(x, y + 1.5, 'ГУП!'); },
  row({ en, x, y }) { const j = cellAtHit(en, x, y); if (j < 0) return; const r = j % ROWS; let k = 0; for (let c = Math.floor(j / ROWS); c >= 0 && k < 4; c--, k++) { const q = en.fort[I(c, r)]; if (q) Hc(en, I(c, r), [80, 65, 50, 35][k] * (q.t === 'boss' ? .5 : 1)); } say3(x, y + 1.5, 'ВЖ-Ж-ЖИК!'); noise(.5, .3, 6000); },
  freeze({ en, x, y }) { let n = 0; for (const a of around(en, x, y, 2.5)) if (a.q.t !== 'boss') { a.q.frz = 2; n++; for (let k = 0; k < 2; k++) World.puff(a.x, a.y, 1.3, '#bfeaff', .3, .9); } if (n) { did(); say3(x, y + 1.8, 'ЗАМЕРЗЛО!', '#9fe3ff'); tone(2400, 900, .4, 'sine', .06); } },
  shatter({ en, x, y }) { let n = 0; for (const a of around(en, x, y, 1.9)) if (a.q.frz > 0) { Hc(en, a.i, 120); n++; } if (n) say3(x, y + 2, 'ВЩЕНТ!', '#9fe3ff'); },
  jet({ p, en, x, y }) { const l = Math.hypot(p.vx, p.vy) || 1, seen = new Set(); for (let k = 0; k < 4; k++) { const px = x + p.vx / l * k * .8, py = y + p.vy / l * k * .8, j = at(en, px, py); World.puff(px, py, 1.3, '#7fd0ff', .35, .6); if (j < 0 || !en.fort[j] || seen.has(j) || seen.size > 2) continue; seen.add(j); Hc(en, j, 45 * ({ sand: 3, earth: 3, wood: 1.5 }[en.fort[j].t] || 1)); } noise(.5, .3, 1500); },
  rot({ en, x, y }) { let n = 0; for (const a of around(en, x, y, 2.3)) { const t = { steel: 'brick', conc: 'brick', brick: 'wood' }[a.q.t]; if (!t) continue; const z = mkCell(t, a.q.foe); z.hp = Math.max(8, Math.round(a.q.hp / a.q.max * z.max)); Gm.dealtTo[en.i] += Math.max(0, a.q.hp - z.hp); en.fort[a.i] = z; n++; for (let k = 0; k < 3; k++) World.puff(a.x, a.y, 1.3, '#9a7fc0', .25, 1); } if (n) { did(); say3(x, y + 1.8, 'ЗГНИЛО!', '#c9a6ff'); } },
  magnet({ sh, en, x, y }) { let n = 0; for (const a of around(en, x, y, 3.1)) if (a.q.t === 'steel' && n < 3) { lift(en, a.i, n); n++; } sh.gold += n * 8; say3(x, y + 2, n ? `+${n * 8} грн металобрухту` : 'сталі нема'); },
  hook({ en, c, on }) { if (!on) return; let n = 0; for (let k = 0; k < 2; k++) { const r = topRow(en.fort, c); if (r < 0) break; const i = I(c, r); if (en.fort[i].t === 'boss') { say3(cellX(en.side, c), cyR(r) + 1.6, 'ВЧЕПИВСЯ В СТІЛ!'); Hc(en, i, 18); break; } lift(en, i, k); n++; } if (n) { say3(cellX(en.side, c), cyR(topRow(en.fort, c)) + 3, 'ЕВАКУЙОВАНО!'); tone(200, 900, .7, 'triangle', .09); } },
  crane({ sh, en, c, on }) { if (!on) return; const r = topRow(en.fort, c); if (r < 0) return; const i = I(c, r); if (en.fort[i].t === 'boss') { Hc(en, i, 18); return; } const q = lift(en, i); if (!q) return; const b = bossOf(sh); for (const cc of [b.c, b.c + 1, b.c - 1, b.c + 2, b.c - 2]) { if (cc < 0 || cc >= COLS) continue; const r2 = topRow(sh.fort, cc, 0) + 1, u = sh.fort[I(cc, r2 - 1)]; if (r2 < UG || r2 >= ROWS || (u && ['gun', 'dome', 'aa'].includes(u.t))) continue; const z = mkCell(q.t, sh.i !== Gm.me); z.hp = q.hp; z.vy = cyR(r2) + 6; sh.fort[I(cc, r2)] = z; break; } say3(cellX(en.side, c), cyR(r) + 2, 'ВКРАДЕНО!'); },
  wave({ p, w, en, x, on, sea }) { const dir = p.o ? -1 : 1; if (!on && !(sea && (Math.sign(x) === dir || Math.abs(x) < 2.6))) return; for (let k = 0; k < 5; k++) World.splash(dir * (World.FRONT - .6 + k)); noise(.9, .4, 900); say3(dir * World.CX, 4.6, 'ЗМИЛО!', '#8fe3ff'); for (let k = 0; k < 4; k++) for (let q = 0; q < 2; q++) Hc(en, I(COLS - 1 - k, UG + q), w.wd * (1 - k * .16) * (q ? .7 : 1)); },
  zap({ w, en, c, on }) { if (!on) return; const x = cellX(en.side, c), h = topRow(en.fort, c, 0); let d = w.zd; World.bolt(x, 14, cyR(Math.max(0, h))); noise(.4, .5, 5000); tone(1200, 60, .4, 'sawtooth', .1); for (let r = ROWS - 1; r >= 0; r--) { const q = en.fort[I(c, r)]; if (!q) continue; Hc(en, I(c, r), d * (q.t === 'boss' ? .75 : 1)); d *= .85; } say3(x, cyR(h) + 2.2, 'РОЗРЯД!', '#ffe94a'); },
  quake({ en, x, on }) { if (!on) return; en.fort.forEach((q, i) => { if (q && i % ROWS <= UG + 1) Hc(en, i, q.t === 'earth' ? 45 : q.t === 'boss' ? 10 : 22); }); World.boom(x, 0, 2.4); say3(x, 4, 'ТРЯСЕ!'); haptic('heavy'); },
  shove({ en, on, x }) { if (!on) return; const f = en.fort, r = UG, back = f[I(0, r)]; if (back && back.t === 'boss') { for (let c = 0; c < COLS; c++) Hc(en, I(c, r), 45); return; } if (back) { const p = posOf(en, I(0, r)); f[I(0, r)] = null; Gm.dealtTo[en.i] += back.hp; Gm.brokeOf[en.i]++; World.debris(p.x, p.y, back.t, 8); World.splash(p.x + (en.side ? 1 : -1) * 1.5); } for (let c = 0; c < COLS - 1; c++) f[I(c, r)] = f[I(c + 1, r)]; f[I(COLS - 1, r)] = null; for (let c = 0; c < COLS - 1; c++) Hc(en, I(c, r), 35); did(); say3(x, 2.4, 'ПОСУНЬТЕСЬ!'); },
  punch({ en, c, on }) { if (!on) return; const f = en.fort, r = topRow(f, c); if (r < 0) return; const i = I(c, r), q = f[i], p = posOf(en, i); if (q.t === 'boss') { Hc(en, i, 25); return; } if (c === 0) { f[i] = null; Gm.dealtTo[en.i] += q.hp; Gm.brokeOf[en.i]++; World.debris(p.x, p.y, q.t, 6); World.splash(p.x + (en.side ? 1 : -1) * 1.5); did(); say3(p.x, p.y + 1.6, 'У МОРЕ!'); return; } if (topRow(f, c - 1, 0) >= r) { Hc(en, i, 90); say3(p.x, p.y + 1.6, 'ОБ СТІНУ!'); return; } const r2 = topRow(f, c - 1, 0) + 1; f[i] = null; f[I(c - 1, r2)] = q; Hc(en, I(c - 1, r2), 30); did(); say3(p.x, p.y + 1.6, 'ГЕТЬ!'); },
  swing({ en, x, y }) { const j = cellAtHit(en, x, y); if (j < 0) return; const r = j % ROWS; let k = 0; for (let c = COLS - 1; c >= 0 && k < 3; c--) { const q = en.fort[I(c, r)]; if (!q) continue; Hc(en, I(c, r), [85, 70, 55][k++] * (q.t === 'boss' ? .5 : 1)); } say3(x, y + 1.6, 'БАМЦ!'); },
  sap({ en, c, on }) { if (!on) return; for (let r = UG - 1; r >= 0; r--) { const q = en.fort[I(c, r)]; if (q) q.t === 'earth' ? hurtCell(en, I(c, r), 999) : Hc(en, I(c, r), 60); } did(); say3(cellX(en.side, c), 1.5, 'ПРОВАЛИЛОСЬ!'); },
  balloons({ en, c, on }) { if (!on) return; let n = 0; for (const cc of [c - 1, c, c + 1]) { if (cc < 0 || cc >= COLS) continue; const r = topRow(en.fort, cc); if (r >= 0 && lift(en, I(cc, r), n)) n++; } if (n) say3(cellX(en.side, c), cyR(topRow(en.fort, c)) + 3, 'ПОЛЕТІЛИ!', '#ff9ad6'); },
  tornado({ en, on, x }) { if (!on) return; let n = 0; for (let c = 0; c < COLS; c++) { const r = topRow(en.fort, c); if (r >= 0 && lift(en, I(c, r), n * .5)) n++; } say3(x, 6, 'СМЕРЧ!'); noise(1.2, .4, 800); },
  geyser({ en, c, on }) { if (!on) return; const x = cellX(en.side, c); for (let r = 0; r < ROWS; r++) if (en.fort[I(c, r)]) Hc(en, I(c, r), en.fort[I(c, r)].t === 'boss' ? 22 : 45); const r = topRow(en.fort, c); if (r >= 0) lift(en, I(c, r)); for (let k = 0; k < 6; k++) World.puff(x, k, 1.3, '#bfeaff', .5, .9); World.splash(x); say3(x, cyR(Math.max(UG, r)) + 2.4, 'ПШ-Ш-Ш!', '#8fe3ff'); },
  jack({ en, c, on }) { if (!on) return; const i = I(c, UG), q = en.fort[i]; if (!q) return; q.t === 'boss' ? Hc(en, i, 20) : hurtCell(en, i, 999); say3(cellX(en.side, c), 2, 'ВИБИТО!'); },
  hen({ en, c, on }) { if (!on) return; let n = 0; for (let cc = c; cc >= 0 && n < 5; cc--) { const r = topRow(en.fort, cc); if (r < 0) continue; Hc(en, I(cc, r), 32); n++; } say3(cellX(en.side, c), cyR(topRow(en.fort, c)) + 2.2, 'КО-КО-КО!'); tone(900, 1300, .1, 'square', .05); },
  cow({ en, c, on }) { if (!on) return; for (const cc of [c, c - 1]) { if (cc < 0) continue; const r = topRow(en.fort, cc, 0); for (const q of [r, r - 1]) if (q >= 0 && en.fort[I(cc, q)]) Hc(en, I(cc, q), 95 * (en.fort[I(cc, q)].t === 'boss' ? .4 : 1)); } say3(cellX(en.side, c), cyR(topRow(en.fort, c, 0)) + 2.4, 'МУ-У-У!'); },
  flood({ en, on, x }) { if (!on) return; let n = 0; en.fort.forEach((q, i) => { if (q && i % ROWS < UG && q.t !== 'earth') { Hc(en, i, q.t === 'boss' ? 24 : 50); n++; const p = posOf(en, i); for (let k = 0; k < 3; k++) World.puff(p.x, p.y, 1.3, '#4fb8ff', .4, 1); } }); say3(x, 2.5, n ? 'ЗАТОПИЛО!' : 'сухо…', '#8fe3ff'); noise(.9, .3, 700); },
  gas({ en, x, y }) { for (const a of around(en, x, y, 3.1)) { if (a.q.t === 'boss') { hurtCell(en, a.i, 12); stat(en, 'poison', 3, '☠ ОТРУЄНО'); } else if (a.q.t === 'pipe') hurtCell(en, a.i, a.q.hp * .5 + 1); } for (let k = 0; k < 14; k++) World.puff(x + (Math.random() - .5) * 5, y + (Math.random() - .5) * 4, 1.4, '#b7e86a', .5, 1.6); },
  bore({ en, x, y }) { const j = cellAtHit(en, x, y); if (j < 0) return; const c = Math.floor(j / ROWS); for (let k = 0; k < 4; k++) { const r = j % ROWS - k, q = r >= 0 && en.fort[I(c, r)]; if (q) Hc(en, I(c, r), [85, 72, 60, 50][k] * (q.t === 'boss' ? .6 : 1)); } say3(x, y + 1.6, 'ГРИЗЕ…', '#d9a441'); },
  rats({ sh, en, c, on }) { if (!on) return; Gm.fx.units.push({ k: 'rat', pi: en.i, by: sh.i, c, ttl: 3 }); did(); say3(cellX(en.side, c), 2.4, 'ЩУРИ!'); },
  sonic({ en, on, x }) { if (!on) return; en.fort.forEach((q, i) => { if (q && (i % ROWS < UG || q.t === 'dome')) Hc(en, i, q.t === 'dome' ? 40 : q.t === 'boss' ? 14 : 25); }); const b = bossOf(en); if (b && b.r < UG) stat(en, 'dizzy', 1, '🥴 ГУДЕ В ГОЛОВІ'); say3(x, 3, 'БУМ-БУМ-БУМ'); tone(60, 40, .9, 'sawtooth', .14); },
  para({ sh, en, c, on }) { if (!on) return; let n = 0; for (const cc of [c - 1, c, c + 1]) if (cc >= 0 && cc < COLS && topRow(en.fort, cc) >= 0) { Gm.fx.units.push({ k: 'sab', pi: en.i, by: sh.i, c: cc, ttl: 2 }); n++; } if (n) { did(); say3(cellX(en.side, c), cyR(topRow(en.fort, c)) + 3, 'ДЕСАНТ!'); } },
  pigeons({ en, on, x, y }) { if (!on) return; let n = 0; en.fort.forEach((q, i) => { if (!q) return; if (q.t === 'dome' || q.t === 'aa') { q.off = Math.max(q.off || 0, 1); n++; } else if (q.t === 'gun') Hc(en, i, 12); }); if (n) did(); say3(x, y + 2, 'ЗАГИДИЛИ!'); },
  ray({ w, en }) { const b = bossOf(en); if (!b || en.side > 1) return; const top = topRow(en.fort, b.c, 0); World.bolt(b.x, 16, cyR(top)); tone(2000, 200, .5, 'sawtooth', .08); let k = 0; for (let r = top; r >= 0 && k < 3; r--) { const q = en.fort[I(b.c, r)]; if (!q) continue; Hc(en, I(b.c, r), 95 * (q.t === 'boss' ? .6 : 1)); k++; } say3(b.x, cyR(top) + 2.4, 'ПРОМІНЬ З ОРБІТИ', '#c9a6ff'); },
  meteor({ p, w, en }) { const cols = []; for (let c = 0; c < COLS; c++) if (topRow(en.fort, c, 0) >= 0) cols.push(c); const c = cols[Math.floor(Gm.srng() * cols.length)] || 3; Gm.projs.push({ x: cellX(en.side, c) + (p.o ? 1 : -1) * 2.2, y: 17, vx: (p.o ? -1 : 1) * .028, vy: -.2, w: { ...w, fx: null }, e: w.e, sz: 1.4, hot: 1, o: p.o, t: 0, fl: 'fall', out: 1 }); },
  carpet({ en, on, x, y }) { if (!on) return; const b = bossOf(en); if (!b) return; const top = topRow(en.fort, b.c, 0); Hc(en, b.i, 12); if (top === b.r) return; for (const cc of [b.c, b.c + 1, b.c - 1]) { if (cc < 0 || cc >= COLS) continue; const r2 = topRow(en.fort, cc, 0) + 1; if (r2 >= ROWS || r2 < UG) continue; en.fort[b.i] = null; en.fort[I(cc, r2)] = b.cell; World.bolt(b.x, cyR(r2) + 3, b.y); did(); say3(b.x, cyR(r2) + 2.6, 'НА КИЛИМ!'); return; } },
  blind({ en, on }) { if (on) stat(en, 'blind', 1, '🌫️ НЕ ВИДНО'); },
  dizzy({ en, on }) { if (on) stat(en, 'dizzy', 1, '🥴 ХИТАЄ'); },
  seal({ en, on }) { if (on) { en.sealed = 1; did(); const b = bossOf(en); if (b) say3(b.x, b.y + 2.6, '🔒 ОПЛОМБОВАНО', '#ff8a7a', .8); } },
  lazy({ en, on }) { if (on) stat(en, 'lazy', 1, '🎂 КОРПОРАТИВ'); },
  curse({ en, on }) { if (on) stat(en, 'nobonus', 1, '🐈‍⬛ НЕ ПОЩАСТИТЬ'); },
  dispel({ en, on }) { if (!on) return; for (const k of ['helmet', 'mirror', 'dbl', 'amp']) if (en.s[k]) { en.s[k] = 0; did(); } },
  emp({ en, x, y }) { let n = 0; for (const a of around(en, x, y, 3.3)) if (['dome', 'aa', 'medic', 'pipe'].includes(a.q.t)) { a.q.off = 2; n++; World.puff(a.x, a.y, 1.3, '#7df3ff', .3, .8); } if (n) did(); say3(x, y + 1.8, n ? 'ВИМКНЕНО: ' + n : 'нема що вимикати', '#7df3ff'); tone(900, 60, .5, 'square', .06); },
  gust({ sh, on }) { if (!on) return; Gm.fx.gust = { by: sh.i, n: 2 }; did(); },
  tax({ sh, en, on, x, y }) { if (!on) return; const n = Math.min(45, Math.round(en.gold * .25)); en.gold -= n; sh.gold += n; if (n) did(); say3(x, y + 2, `ПОДАТОК ${n} грн`); },
  fine({ en, on, x, y }) { if (!on) return; const n = Math.min(25, en.gold); en.gold -= n; if (n) did(); say3(x, y + 2, `ШТРАФ ${n} грн`); },
  audit({ sh, en, on, x, y }) { if (!on) return; let k = 0; en.fort.forEach((q, i) => { if (q && q.t === 'pipe') { k++; hurtCell(en, i, 15); } }); const n = Math.min(en.gold, 14 * k); en.gold -= n; sh.gold += 10 * k; if (k) did(); say3(x, y + 2, k ? `РЕВІЗІЯ: −${n} грн` : 'порушень нема'); },
  gift({ en, c, on }) { if (!on) return; const r = topRow(en.fort, c, 0) + 1; if (r >= ROWS || r < UG) return; const z = mkCell('gift', en.i !== Gm.me); z.ttl = 3; z.nw = 1; z.vy = cyR(r) + 5; en.fort[I(c, r)] = z; did(); say3(cellX(en.side, c), cyR(r) + 1.8, 'ВІД ПРОФКОМУ', '#ff9ad6'); },
  bomb({ sh, en, x, y }) { const j = cellAtHit(en, x, y); if (j < 0) return; Gm.fx.bombs.push({ pi: en.i, i: j, by: sh.i, ttl: 1, nw: 1 }); did(); say3(x, y + 1.6, 'ЦОК-ЦОК…'); },
  nofix({ en, x, y }) { for (const a of around(en, x, y, 1.6)) if (a.q.t !== 'boss') a.q.nofix = 1; say3(x, y + 2.2, 'ПОГОДЖЕНО'); },
  lotto(ctx) { const w = WP[LOTTO[Math.floor(Gm.srng() * LOTTO.length)]]; say3(ctx.x, ctx.y + 3.2, w.e + ' ' + w.name, '#ffffff', .8); hitWith({ ...ctx.p, w }, ctx.x, ctx.y, ctx.sea); },
};
// влучання: вибух зброї плюс її особливі дії
function hitWith(p, x, y, sea) {
  const w = p.w, sh = Gm.D[p.o], en = Gm.D[1 - p.o], ax = Math.abs(x); Gm.amp = p.amp || 1;
  const on = !sea && Math.sign(x) === (p.o ? -1 : 1) && ax > World.FRONT - 1.4 && ax < World.FRONT + COLS + 1.2;
  if (sea) { World.splash(x); noise(.3, .2, 1200); } else if (w.dmg) explode(x, y, w); else if (!on) World.boom(x, y, .7);
  if (w.fx) for (const k of w.fx) FX[k]({ p, w, x, y, sh, en, on, sea, c: colNear(en, x) });
  if (w.id === 'vac') World.suck(x, y);
  Gm.amp = 1;
}
