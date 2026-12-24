'use strict';
/* Проверка мэтчей в кругах. Запуск: node --test test/rounds.test.js */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const Core = vm.runInNewContext(src.match(/\/\*SHARED-BEGIN\*\/([\s\S]*?)\/\*SHARED-END\*\//)[1] + '\n;Core');
const plain = x => JSON.parse(JSON.stringify(x));
const names = S => plain(Core.roundMatches(S, 'boy').names);
function start() {
  const S = Core.fresh(), N = Core.all(S, 'boy').slice(0, 3).map(e => e.n);
  for (const n of N) for (const p of [0, 1]) Core.apply(S, p, { t: 'vote', n, like: 1 });
  Core.apply(S, 0, { t: 'r2start' });
  return { S, N, vote: (p, n, like, sup) => Core.apply(S, p, { t: 'vote', n, like, sup, r2: 1 }) };
}
test('мэтч виден сразу, пока круг ещё идёт', () => {
  const { S, N, vote } = start();
  assert.deepEqual(names(S), []);
  vote(0, N[0], 1); assert.deepEqual(names(S), []);
  vote(1, N[0], 1); assert.deepEqual(names(S), [N[0]]);
  Core.apply(S, 1, { t: 'undo', r2: 1 }); assert.deepEqual(names(S), []);
});
test('после круга мэтчи сохраняются и отличаются от чужого суперлайка', () => {
  const { S, N, vote } = start(), id = S.d.boy.r2.id;
  vote(0, N[0], 1); vote(0, N[1], 1, true); vote(0, N[2], 0);
  vote(1, N[0], 1); vote(1, N[1], 0); vote(1, N[2], 1);
  assert.equal(S.d.boy.r2, null);
  assert.deepEqual(plain(S.d.boy.finals).sort(), [N[0], N[1]].sort());
  assert.deepEqual(names(S), [N[0]]);
  assert.equal(Core.roundMatches(S, 'boy').id, id);
  Core.apply(S, 0, { t: 'unmatch', n: N[0] }); assert.deepEqual(names(S), []);
});
test('отмена круга возвращает мэтчи прошлого, сброс очищает', () => {
  const { S, N, vote } = start();
  for (const n of N) for (const p of [0, 1]) vote(p, n, 1);
  const id = Core.roundMatches(S, 'boy').id;
  Core.apply(S, 0, { t: 'r2start' });
  assert.notEqual(S.d.boy.r2.id, id); assert.deepEqual(names(S), []);
  Core.apply(S, 0, { t: 'r2cancel' });
  assert.equal(names(S).length, 3);
  Core.apply(S, 0, { t: 'r2clear' }); assert.equal(Core.roundMatches(S, 'boy'), null);
});
test('круг, начатый до обновления, подхватывается', () => {
  const { S, N, vote } = start();
  vote(0, N[0], 1); vote(1, N[0], 1); delete S.d.boy.r2.id;
  Core.migrate(S);
  assert.ok(Core.roundMatches(S, 'boy').id); assert.deepEqual(names(S), [N[0]]);
});
test('«Убрать» во время круга убирает имя и из мэтчей круга', () => {
  const { S, N, vote } = start();
  vote(0, N[0], 1); vote(1, N[0], 1);
  Core.apply(S, 0, { t: 'unmatch', n: N[0] }); assert.deepEqual(names(S), []);
});
/* ---------- «Вернуть предыдущее имя» ---------- */
const r1 = (S, p) => Object.keys(S.d.boy.votes[p]).length;
const undo = (S, p) => Core.apply(S, p, { t: 'undo', r2: !!Core.r2q(S, p) });
test('закончил круг раньше партнёра: отмена возвращает карточку круга, а не голос первого круга', () => {
  const { S, N, vote } = start();
  for (const n of N) vote(0, n, 1);
  assert.equal(Core.r2q(S, 0), null);
  undo(S, 0);
  assert.equal(r1(S, 0), 3); assert.deepEqual(plain(Core.r2q(S, 0)), [N[2]]);
});
test('новое имя, просмотренное после своего круга, отменяется первым', () => {
  const { S, N, vote } = start(), extra = Core.all(S, 'boy')[5].n;
  for (const n of N) vote(0, n, 1);
  Core.apply(S, 0, { t: 'vote', n: extra, like: 1 }); assert.equal(r1(S, 0), 4);
  undo(S, 0); assert.equal(r1(S, 0), 3); assert.equal(Core.r2q(S, 0), null);
  undo(S, 0); assert.equal(r1(S, 0), 3); assert.equal(Core.r2q(S, 0).length, 1);
});
test('после завершённого круга старые голоса не отменяются, после отмены круга снова можно', () => {
  const { S, N, vote } = start();
  for (const n of N) for (const p of [0, 1]) vote(p, n, 1);
  assert.equal(Core.undoKind(S, 0), null); undo(S, 0); assert.equal(r1(S, 0), 3);
  const T = start().S; Core.apply(T, 0, { t: 'r2cancel' });
  undo(T, 0); assert.equal(r1(T, 0), 2);
});
test('первый круг и круг, начатый до обновления', () => {
  const F = Core.fresh(), n = Core.all(F, 'boy')[0].n;
  Core.apply(F, 0, { t: 'vote', n, like: 1 }); delete F.d.boy.base; Core.migrate(F);
  undo(F, 0); assert.equal(r1(F, 0), 0);
  const { S, N, vote } = start(); for (const x of N) vote(0, x, 1);
  delete S.d.boy.base; delete S.d.boy.r2.prevBase; Core.migrate(S);
  undo(S, 0); assert.equal(r1(S, 0), 3); assert.equal(Core.r2q(S, 0).length, 1);
});
