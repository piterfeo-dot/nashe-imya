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
