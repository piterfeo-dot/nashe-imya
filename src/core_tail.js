
/* ---------- текст: формы имён ---------- */
const norm = s => String(s).trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
const cap = s => String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ').replace(/(^|[\s-])([а-яёa-z])/g, (m, a, b) => a + b.toUpperCase());
const PATR_EX = { 'павел': 'Павлович', 'лев': 'Львович', 'петр': 'Петрович', 'михаил': 'Михайлович', 'яков': 'Яковлевич',
  'илья': 'Ильич', 'никита': 'Никитич', 'лука': 'Лукич', 'фома': 'Фомич', 'кузьма': 'Кузьмич',
  'дмитрий': 'Дмитриевич', 'георгий': 'Георгиевич' };
function patronymic(name) {
  const n = cap(name); if (!n) return '';
  const k = norm(n);
  if (PATR_EX[k]) return PATR_EX[k];
  if (/ий$/.test(k)) return n.slice(0, -2) + 'ьевич';
  if (/[йь]$/.test(k)) return n.slice(0, -1) + 'евич';
  if (/[ая]$/.test(k)) return n.slice(0, -1) + 'ич';
  if (/[жшчщц]$/.test(k)) return n + 'евич';
  return n + 'ович';
}
const PATR_F = { 'ильич': 'Ильинична', 'лукич': 'Лукинична', 'фомич': 'Фоминична', 'кузьмич': 'Кузьминична' };
function femPatr(p) {
  const k = norm(p);
  if (PATR_F[k]) return PATR_F[k];
  if (/ович$/.test(k)) return p.slice(0, -4) + 'овна';
  if (/евич$/.test(k)) return p.slice(0, -4) + 'евна';
  if (/ич$/.test(k)) return p.slice(0, -2) + 'ична';
  return p;
}
function femSurname(s) {
  const k = norm(s);
  if (/(ов|ев|ин|ын)$/.test(k)) return s + 'а';
  if (/(ский|цкий)$/.test(k)) return s.slice(0, -2) + 'ая';
  if (/(ой|ый)$/.test(k)) return s.slice(0, -2) + 'ая';
  return s;
}

/* ---------- общее состояние пары и действия над ним ---------- */
const SETS = { r: 'Привычные русские', o: 'Редкие и старинные', i: 'Международные', e: 'Восточные и кавказские' };
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
/* Случайный порядок, в котором наборы идут вперемешку равномерно, без длинных серий из одного набора */
function mix(g, custom) {
  const groups = {}, keyed = [];
  BASE[g].forEach(e => (groups[e.s] = groups[e.s] || []).push(e.n));
  if (custom && custom.length) groups.c = custom.map(e => e.n);
  for (const s in groups) shuffle(groups[s]).forEach((n, i, a) => keyed.push([(i + Math.random()) / a.length, n]));
  return keyed.sort((x, y) => x[0] - y[0]).map(x => x[1]);
}
function mk(g) { return { custom: [], votes: [{}, {}], order: [mix(g), mix(g)], hist: [[], []], r2: null, finals: null, sup: [{}, {}], rn: 1, gv: {}, base: [0, 0] }; }
function fresh() {
  return { profile: { surname: 'Иванов', dad: 'Андрей', patr: 'Андреевич', mom: 'Окси', example: true },
    g: 'boy', sets: { r: 1, o: 1, i: 1, e: 1 }, guests: {}, d: { boy: mk('boy'), girl: mk('girl') } };
}
function migrate(S) {
  if (!S.sets) S.sets = { r: 1, o: 1, i: 1, e: 1 };
  if (S.sets.e === undefined) S.sets.e = 1;
  if (!S.guests) S.guests = {};
  for (const g in BASE) {
    const D = S.d[g], names = BASE[g].map(e => e.n).concat((D.custom || []).map(e => { e.c = 1; return e.n; }));
    if (!D.sup) D.sup = [{}, {}];
    if (!D.gv) D.gv = {};
    if (!D.rn) D.rn = D.r2 || D.finals ? 2 : 1;
    if (!D.base) D.base = D.rn > 1 ? D.hist.map(h => h.length) : [0, 0];
    if (D.r2 && !D.r2.id) D.r2.id = roundId();
    D.order.forEach((o, p) => { const has = new Set(o), add = shuffle(names.filter(n => !has.has(n))); if (add.length) D.order[p] = o.concat(add); });
  }
  return S;
}
const all = (S, g) => BASE[g].concat(S.d[g].custom);
const entry = (S, g, n) => all(S, g).find(e => e.n === n);
function r2q(S, p) {
  const r = S.d[S.g].r2; if (!r) return null;
  const q = r.order[p].filter(n => !(n in r.votes[p]));
  return q.length ? q : null;
}
/* Что вернёт «Вернуть предыдущее имя»: 'r2' — карточку круга, 'r1' — обычное имя, null — нечего.
   base — сколько имён было просмотрено к началу круга: голоса до него уже не отменяются */
function undoKind(S, p, g) {
  const D = S.d[g || S.g], r = D.r2, fresh = D.hist[p].length > D.base[p];
  if (r && (!fresh || r.names.some(n => !(n in r.votes[p])))) return r.hist[p].length ? 'r2' : null;
  return fresh ? 'r1' : null;
}
function queue(S, p) {
  const rq = r2q(S, p); if (rq) return rq;
  const D = S.d[S.g], v = D.votes[p], names = all(S, S.g).filter(e => !e.s || S.sets[e.s]).map(e => e.n), set = new Set(names);
  const ord = D.order[p].filter(n => set.has(n)), seen = new Set(ord);
  names.forEach(n => { if (!seen.has(n)) ord.push(n); });
  return ord.filter(n => !(n in v));
}
const matches = (S, g) => all(S, g).filter(e => S.d[g].votes[0][e.n] === 1 && S.d[g].votes[1][e.n] === 1);
/* Мэтчи 2-го и следующих кругов: пока круг идёт — уже совпавшие лайки, после него — итог последнего круга.
   id у каждого круга свой: по нему телефон помнит, о каких мэтчах уже сообщил */
const roundId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const bothLiked = r => r.names.filter(n => r.votes[0][n] === 1 && r.votes[1][n] === 1);
const roundMatches = (S, g) => { const D = S.d[g]; return D.r2 ? { id: D.r2.id, names: bothLiked(D.r2) } : D.last || null; };
/* Суперлайки: сколько даётся каждому на круг (1-й, 2-й, 3-й, 4-й и дальше) */
const SUP = [10, 5, 3, 1];
const supQuota = rn => SUP[Math.min(rn || 1, SUP.length) - 1];
const supLeft = (S, g, p) => Math.max(0, supQuota(S.d[g].rn) - Object.keys(S.d[g].sup[p]).length);
/* Топ: мэтчи плюс имена с суперлайком хотя бы одного из двоих. m — мэтч, s — чей суперлайк */
const top = (S, g) => { const D = S.d[g]; return all(S, g)
  .map(e => ({ e, m: D.votes[0][e.n] === 1 && D.votes[1][e.n] === 1, s: [!!D.sup[0][e.n], !!D.sup[1][e.n]] }))
  .filter(x => x.m || x.s[0] || x.s[1]); };
function findDup(S, g, input) {
  const x = norm(input);
  for (const e of all(S, g)) if (norm(e.n) === x) return { e, via: null };
  for (const e of all(S, g)) for (const f of e.f) if (norm(f) === x) return { e, via: f };
  return null;
}
/* ---------- гости: голосуют только по топу, каждое имя один раз ---------- */
function hsh(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; }
/* То, что видит гость: без чужих голосов и без выбора родителей */
function gview(S, gid) {
  const g = S.g, mine = S.d[g].gv[gid] || {}, t = top(S, g), P = S.profile;
  return { g, profile: { surname: P.surname, patr: P.patr, dad: P.dad, mom: P.mom, example: !!P.example },
    list: t.filter(x => !(x.e.n in mine)).map(x => ({ n: x.e.n, f: x.e.f, s: x.e.s, c: x.e.c })).sort((a, b) => hsh(gid + a.n) - hsh(gid + b.n)),
    total: t.length, liked: t.filter(x => mine[x.e.n] === 1).map(x => x.e.n), name: (S.guests[gid] || {}).name || '' };
}
function gapply(S, gid, a) {
  if (a.t !== 'gvote') return { err: 'Неизвестное действие.' };
  const g = S.g, D = S.d[g], n = String(a.n), mine = D.gv[gid] || (D.gv[gid] = {});
  if (top(S, g).some(x => x.e.n === n) && !(n in mine)) mine[n] = a.like ? 1 : 0;
  return { ok: 1, ev: {} };
}
/* Единственное место, где меняется состояние. p: 0 — папа, 1 — мама. */
function apply(S, p, a) {
  const g = a.g === 'girl' ? 'girl' : a.g === 'boy' ? 'boy' : S.g, D = S.d[g], ev = {}, ok = { ok: 1, ev };
  switch (a.t) {
    case 'vote': {
      const n = String(a.n);
      let like = a.like ? 1 : 0, sup = false;
      if (a.r2) {
        const r = D.r2; if (!r || !r.names.includes(n) || (n in r.votes[p])) return ok;
        if (a.sup) { if (supLeft(S, g, p) > 0) { sup = true; like = 1; } else ev.nosup = 1; }
        r.votes[p][n] = like; r.hist[p].push(n); if (sup) D.sup[p][n] = 1;
        const done = q => r.names.every(x => x in r.votes[q]);
        if (done(0) && done(1)) {
          D.finals = r.names.filter(x => (r.votes[0][x] === 1 && r.votes[1][x] === 1) || D.sup[0][x] || D.sup[1][x]);
          D.last = { id: r.id, names: bothLiked(r) };
          D.r2 = null; ev.r2done = D.finals.length;
        } else if (done(p)) ev.r2mine = 1;
        return ok;
      }
      if (!entry(S, g, n) || (n in D.votes[p])) return ok;
      if (a.sup) { if (!D.r2 && supLeft(S, g, p) > 0) { sup = true; like = 1; } else ev.nosup = 1; }
      D.votes[p][n] = like; D.hist[p].push(n); if (sup) D.sup[p][n] = 1;
      return ok;
    }
    case 'undo': {
      const k = undoKind(S, p, g), from = k === 'r2' ? D.r2 : D;
      if (k) { const n = from.hist[p].pop(); delete from.votes[p][n]; delete D.sup[p][n]; }
      return ok;
    }
    case 'add': {
      const raw = String(a.name == null ? '' : a.name);
      if (!/^\s*[а-яёa-z][а-яёa-z\s-]{1,23}\s*$/i.test(raw)) return { err: 'Введите имя буквами, минимум две.' };
      if (D.custom.length >= 200) return { err: 'Слишком много своих имён.' };
      const n = cap(raw), dup = findDup(S, g, n);
      if (dup) return { err: dup.via ? `Такое имя уже есть в списке: ${dup.via} это ${dup.e.n}.` : 'Такое имя уже есть в списке.' };
      const o = D.order[1 - p];
      D.custom.push({ n, f: [], c: 1 }); D.votes[p][n] = 1; D.order[p].push(n);
      let i = o.findIndex(x => !(x in D.votes[1 - p])); if (i < 0) i = o.length;
      o.splice(i + Math.floor(Math.random() * 4), 0, n);
      ev.added = n; return ok;
    }
    case 'sup': {                         // поставить или снять суперлайк на имени из своих лайков
      const n = String(a.n);
      if (D.r2) return { err: 'Пока идёт круг, суперлайк ставится только на его карточках.' };
      if (!a.on) { delete D.sup[p][n]; return ok; }
      if (D.votes[p][n] !== 1) return { err: 'Сначала поставьте имени лайк.' };
      if (D.sup[p][n]) return ok;
      if (supLeft(S, g, p) <= 0) return { err: 'Суперлайки на этот круг закончились. Снимите один, чтобы переставить.' };
      D.sup[p][n] = 1; return ok;
    }
    case 'unmatch': {
      const n = String(a.n);
      if (entry(S, g, n)) { D.votes[p][n] = 0; delete D.sup[p][n]; if (D.r2 && D.r2.votes[p][n] === 1) D.r2.votes[p][n] = 0; if (D.finals) D.finals = D.finals.filter(x => x !== n); if (D.last) D.last.names = D.last.names.filter(x => x !== n); }
      return ok;
    }
    case 'r2start': {
      if (D.r2) return ok;
      const t = top(S, g), fin = (D.finals || []).filter(n => entry(S, g, n));
      const pool = fin.length >= 2 ? fin.concat(t.filter(x => (x.s[0] || x.s[1]) && !fin.includes(x.e.n)).map(x => x.e.n)) : t.map(x => x.e.n);
      if (pool.length < 2) return { err: 'Для следующего круга нужно минимум два имени в топе.' };
      D.r2 = { id: roundId(), names: pool, votes: [{}, {}], order: [shuffle(pool), shuffle(pool)], hist: [[], []], prevSup: D.sup, prevRn: D.rn || 1, prevBase: D.base };
      D.base = D.hist.map(h => h.length);
      D.sup = [{}, {}]; D.rn = (D.rn || 1) + 1;          // суперлайки обнуляются, на новый круг своя норма
      ev.r2start = pool.length; return ok;
    }
    case 'r2cancel': if (D.r2) { D.sup = D.r2.prevSup || [{}, {}]; D.rn = D.r2.prevRn || 1; D.base = D.r2.prevBase || D.base; D.r2 = null; } return ok;
    case 'r2clear': D.finals = null; D.last = null; D.rn = 1; D.sup = [{}, {}]; return ok;
    case 'profile': {
      const f = k => cap(a[k]).slice(0, 30), P = { surname: f('surname'), dad: f('dad'), patr: f('patr'), mom: f('mom'), example: false };
      if (!P.surname || !P.dad || !P.patr || !P.mom) return { err: 'Заполните все четыре поля.' };
      S.profile = P; return ok;
    }
    case 'setg': S.g = a.g === 'girl' ? 'girl' : 'boy'; return ok;
    case 'sets': {
      if (!(a.k in SETS)) return { err: 'Нет такого набора.' };
      if (!a.on && S.sets[a.k] && Object.keys(SETS).filter(k => S.sets[k]).length === 1) return { err: 'Хотя бы один набор должен быть включён' };
      S.sets[a.k] = a.on ? 1 : 0; return ok;
    }
    case 'reset': S.d = { boy: mk('boy'), girl: mk('girl') }; return ok;
    case 'resetme': for (const x in BASE) { const E = S.d[x]; E.votes[p] = {}; E.hist[p] = []; E.base[p] = 0; if (E.r2 && E.r2.prevBase) E.r2.prevBase[p] = 0; E.sup[p] = {}; E.order[p] = mix(x, E.custom); } return ok;
  }
  return { err: 'Неизвестное действие.' };
}
return { BASE, SETS, norm, cap, patronymic, femPatr, femSurname, fresh, migrate, all, entry, r2q, undoKind, queue, matches, roundMatches, findDup, apply, top, supLeft, supQuota, gview, gapply };
