import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestCorner, project, springAt } from '../src/lib/spring.ts';

test('a mola começa onde foi solta e assenta em 500 ms sem passar do ponto', () => {
  assert.equal(springAt(300, 0, 0), 300);
  assert.ok(Math.abs(springAt(300, 0, 0.5)) < 2);
  for (let t = 0; t < 1; t += 0.01) assert.ok(springAt(300, 0, t) >= 0);
});

test('a mola guarda a velocidade do gesto', () => {
  const step = (springAt(300, -1000, 0.0001) - springAt(300, -1000, 0)) / 0.0001;
  assert.ok(Math.abs(step + 1000) < 30);
});

test('arremesso forte perto do canto não passa do ponto', () => {
  for (const [x0, v0] of [[50, -2000], [100, -3000], [-100, 3000]]) {
    for (let t = 0; t < 1; t += 0.01) assert.ok(springAt(x0, v0, t) * Math.sign(x0) >= 0);
  }
  assert.ok(Math.abs(springAt(0, 500, 0.1)) === 0);
});

test('o embalo decide o canto', () => {
  assert.equal(nearestCorner(100, 100, 800, 600), 'TopLeft');
  assert.equal(nearestCorner(100 + project(2500), 100, 800, 600), 'TopRight');
  assert.equal(nearestCorner(700, 500, 800, 600), 'BottomRight');
});
