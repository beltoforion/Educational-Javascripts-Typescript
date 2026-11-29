// Prüft Strahlverfolgung und Modell.  Aufruf:  node --test applets/retroreflector/test/optics.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/config.js');
require('../js/optics.js');
require('../js/reflector-model.js');
const RR = globalThis.Retroreflector, O = RR.Optics, m = RR.config.model, DEGREE = RR.DEGREE;
const model = new RR.ReflectorModel(m);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what || ''} ${a} statt ${b} ± ${tol}`);

test('Reflexionsgesetz: Der Anteil senkrecht zum Spiegel kehrt sich um, der Anteil entlang bleibt', () => {
  const mirror = { ax: 0, ay: -1, bx: 0, by: 1 };                   // senkrecht stehender Spiegel
  const [dx, dy] = O.reflect(Math.cos(0.3), Math.sin(0.3), mirror);
  near(dx, -Math.cos(0.3), 1e-12); near(dy, Math.sin(0.3), 1e-12);
  near(Math.hypot(dx, dy), 1, 1e-12, 'Länge');
});

test('Ein Strahl trifft eine Strecke nur zwischen ihren Enden und nur vor sich', () => {
  const mirror = { ax: 10, ay: -1, bx: 10, by: 1 };
  near(O.hit(0, 0, 1, 0, mirror), 10, 1e-12);
  assert.equal(O.hit(0, 2, 1, 0, mirror), null);                    // läuft darüber vorbei
  assert.equal(O.hit(0, 0, -1, 0, mirror), null);                   // läuft weg
  assert.equal(O.hit(0, 0, 0, 1, mirror), null);                    // parallel
});

test('Der ebene Spiegel lenkt den Strahl um das Doppelte seiner Neigung ab', () => {
  for (const degrees of [-30, -7, 0, 3, 12, 25]) {
    const tilt = degrees * DEGREE, path = O.trace(0, 0, 1, 0, model.mirrors('flat', tilt), m.maxBounces);
    assert.equal(path.bounces, 1);
    near(Math.atan2(path.dy, -path.dx), -2 * tilt, 1e-12, `Neigung ${degrees}°:`);
  }
});

test('Der Retroreflektor wirft jeden Strahl, der beide Flächen trifft, genau in die Gegenrichtung zurück', () => {
  let checked = 0;
  for (let degrees = -35; degrees <= 35; degrees += 5) {
    const mirrors = model.mirrors('corner', degrees * DEGREE);
    for (let y = -30; y <= 30; y += 4) {
      const path = O.trace(0, y, 1, 0, mirrors, m.maxBounces);
      if (path.bounces !== 2) continue;
      near(path.dx, -1, 1e-12, `Neigung ${degrees}°, Höhe ${y}: dx`); near(path.dy, 0, 1e-12, 'dy');
      checked++;
    }
  }
  assert.ok(checked > 150, 'genügend Strahlen mit zwei Spiegelungen: ' + checked);
});

test('Ein Strahl, der genau den Scheitel trifft, wird an beiden Flächen gespiegelt und läuft zurück', () => {
  for (const degrees of [-30, -12, 0, 7, 25]) {
    const path = O.trace(0, 0, 1, 0, model.mirrors('corner', degrees * DEGREE), m.maxBounces);
    assert.equal(path.bounces, 2, `Neigung ${degrees}°`);
    near(path.dx, -1, 1e-12, 'dx'); near(path.dy, 0, 1e-12, 'dy');
    near(path.points[1][0], model.pivot('corner'), 1e-9, 'Scheitel');
  }
});

test('Die Mitte des Retroreflektors liegt bei Neigung 0 auf der Höhe des ebenen Spiegels', () => {
  const [upper, lower] = model.mirrors('corner', 0), flat = model.mirrors('flat', 0)[0];
  const front = upper.bx, apex = upper.ax;                          // Öffnung vorn, Scheitel hinten
  near(upper.bx, lower.bx, 1e-12, 'beide Flächen enden vorn gleich weit:');
  near((front + apex) / 2, flat.ax, 1e-9, 'Mitte des Prismas:');
  near(flat.ax, m.distance, 1e-12, 'ebener Spiegel:');
});

test('Beim Retroreflektor kommt der Strahl an der Achse durch den Scheitel gespiegelt zurück', () => {
  for (const degrees of [0, 10, 25]) {
    const box = { left: -100, right: 600, half: 90 };
    for (const ray of model.rays('corner', degrees * DEGREE, 16, box)) {
      if (!ray.returned) continue;
      near(ray.points[ray.points.length - 1][1], -ray.points[0][1], 1e-9, `Neigung ${degrees}°:`);
    }
  }
});

test('Ebener Spiegel: Licht kommt nur an, wenn er fast genau senkrecht steht', () => {
  assert.equal(model.share('flat', 0), 1);
  assert.ok(model.share('flat', 1 * DEGREE) > 0.5);
  assert.equal(model.share('flat', 9 * DEGREE), 0);
  assert.equal(model.share('flat', -20 * DEGREE), 0);
});

test('Retroreflektor: Licht kommt bei jeder Neigung an, bei großer Neigung weniger', () => {
  assert.equal(model.share('corner', 0), 1);
  let last = 1;
  const largest = Math.round(RR.config.tilt.max / DEGREE);
  for (let degrees = 0; degrees <= largest; degrees += 5) {
    const share = model.share('corner', degrees * DEGREE);
    assert.ok(share > 0.1, `Neigung ${degrees}°: ${share}`);
    assert.ok(share <= last + 1e-12, `fällt mit der Neigung: ${degrees}° ${share} nach ${last}`);
    near(model.share('corner', -degrees * DEGREE), share, 0.006, `gleich nach beiden Seiten (${degrees}°):`);
    last = share;
  }
  assert.ok(model.share('corner', 20 * DEGREE) > 0.6);
});
