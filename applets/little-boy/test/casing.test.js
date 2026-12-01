// Prüft das umgewandelte Hüllenmodell.  Aufruf:  node --test applets/little-boy/test/casing.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/config.js');
require('../js/casing-mesh.js');
require('../js/casing.js');
const LB = globalThis.LittleBoy, c = LB.config.assembly.casing;
const mesh = LB.decodeCasing(LB.casingMesh);
const P = mesh.positions, N = mesh.normals, I = mesh.indices;

test('Das Netz hat 7232 Punkte und 10134 Dreiecke wie das Modell von Sketchfab', () => {
  assert.equal(P.length, 3 * 7232);
  assert.equal(N.length, 3 * 7232);
  assert.equal(I.length, 3 * 10134);
  assert.ok(I.every(i => i < 7232));
});

test('Die Nase liegt bei z = −6,23, das Leitwerk bei großem z', () => {
  let lo = Infinity, hi = -Infinity;
  for (let i = 2; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
  assert.ok(Math.abs(lo - c.noseZ) < 0.01, String(lo));
  assert.ok(Math.abs(hi - (c.noseZ + 7.004 * c.bodyRadius)) < 0.05, String(hi));
});

test('Der Rumpf hat den Radius der alten Hülle um die alte Achse', () => {
  const radii = [];
  for (let i = 0; i < P.length; i += 3) {
    if (P[i + 2] > -2.7 && P[i + 2] < 1.9) radii.push(Math.hypot(P[i] - c.axis[0], P[i + 1] - c.axis[1]));
  }
  radii.sort((a, b) => a - b);
  assert.ok(radii.length > 50);
  assert.ok(Math.abs(radii[radii.length >> 1] - c.bodyRadius) < 0.1, String(radii[radii.length >> 1]));
});

test('Die Aufhängeöse zeigt nach oben', () => {
  let top = -Infinity, bottom = Infinity;
  for (let i = 1; i < P.length; i += 3) { top = Math.max(top, P[i]); bottom = Math.min(bottom, P[i]); }
  assert.ok(Math.abs(top - (c.axis[1] + 1.262 * c.bodyRadius)) < 0.02, String(top));
  assert.ok(Math.abs(bottom - (c.axis[1] - 1.05 * c.bodyRadius)) < 0.02, String(bottom));
});

test('Alle Normalen haben die Länge 1', () => {
  for (let i = 0; i < N.length; i += 3) {
    assert.ok(Math.abs(Math.hypot(N[i], N[i + 1], N[i + 2]) - 1) < 0.01, `Normale ${i / 3}`);
  }
});

test('Die Dreiecke sind nach ihren Normalen ausgerichtet', () => {
  let agree = 0, counted = 0;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, d] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (Math.hypot(nx, ny, nz) < 1e-9) continue;                     // entartetes Dreieck
    counted++;
    if (nx * (N[a] + N[b] + N[d]) + ny * (N[a + 1] + N[b + 1] + N[d + 1]) + nz * (N[a + 2] + N[b + 2] + N[d + 2]) > 0) agree++;
  }
  assert.ok(agree / counted > 0.99, `${agree} von ${counted}`);
});

test('Die Quelle steht bei den Daten', () => {
  const credit = LB.casingMesh.credit;
  assert.equal(credit.author, 'NishfuBercel');
  assert.equal(credit.license, 'CC BY 4.0');
  assert.match(credit.source, /^https:\/\/sketchfab\.com\/3d-models\/little-boy-atomic-bomb-32c19b1054ad4a5690c71434f6cdc25d$/);
});

test('Ohne Daten gibt es keine Hülle', () => {
  assert.equal(LB.decodeCasing(undefined), null);
});
