// Prüft Drehungen und Treffertests.  Aufruf:  node --test applets/little-boy/test/geometry.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/config.js');
require('../js/geometry.js');
const G = globalThis.LittleBoy.geometry;

const near = (v, expected, tol = 1e-9) => v.forEach((x, i) => assert.ok(Math.abs(x - expected[i]) <= tol, `${v} statt ${expected}`));

test('Eulerwinkel drehen wie in Unity: Gieren nach rechts, Nicken nach unten, Rollen von x nach y', () => {
  near(G.rotate(G.unityEuler(0, 90, 0), [0, 0, 1]), [1, 0, 0]);
  near(G.rotate(G.unityEuler(90, 0, 0), [0, 0, 1]), [0, -1, 0]);
  near(G.rotate(G.unityEuler(0, 0, 90), [1, 0, 0]), [0, 1, 0]);
});

test('Eulerwinkel werden in der Reihenfolge z, x, y angewandt', () => {
  // erst um z (y → −x), dann um y (−x → z)
  near(G.rotate(G.unityEuler(0, 90, 90), [0, 1, 0]), [0, 0, 1]);
});

test('Das Quaternion der Zylinder (0,5; 0,5; 0,5; 0,5) vertauscht die Achsen x → y → z → x', () => {
  const m = G.quatToMatrix(0.5, 0.5, 0.5, 0.5);
  near(G.rotate(m, [1, 0, 0]), [0, 1, 0]);
  near(G.rotate(m, [0, 1, 0]), [0, 0, 1]);
  near(G.rotate(m, [0, 0, 1]), [1, 0, 0]);
});

test('Quaternion und Eulerwinkel der Szene stimmen überein (Hauptkamera)', () => {
  const fromQuat = G.rotate(G.quatToMatrix(0.17433946, -0.59114385, 0.13277021, 0.77622604), [0, 0, 1]);
  const fromEuler = G.rotate(G.unityEuler(25.317001, -74.583, 0), [0, 0, 1]);
  near(fromQuat, fromEuler, 1e-5);
});

test('Eine Kapsel trifft eine Kugel neben ihrer Mitte und verfehlt sie knapp daneben', () => {
  // Strecke von (0,0,0) nach (6,0,0), Kugelmitte in der Höhe h über der Mitte, Reichweite 0,04
  assert.equal(G.capsuleHitsSphere(0, 0, 0, 6, 0, 0, 3, 0.039, 0, 0.04), true);
  assert.equal(G.capsuleHitsSphere(0, 0, 0, 6, 0, 0, 3, 0.041, 0, 0.04), false);
});

test('Hinter den Enden der Kapsel zählt der Abstand zum Endpunkt', () => {
  assert.equal(G.capsuleHitsSphere(0, 0, 0, 6, 0, 0, 6.039, 0, 0, 0.04), true);
  assert.equal(G.capsuleHitsSphere(0, 0, 0, 6, 0, 0, 6.041, 0, 0, 0.04), false);
  assert.equal(G.capsuleHitsSphere(0, 0, 0, 6, 0, 0, -0.03, 0.02, 0, 0.04), true);
  assert.equal(G.capsuleHitsSphere(0, 0, 0, 6, 0, 0, -0.03, 0.03, 0, 0.04), false);
});

test('Eine Kapsel der Länge null ist eine Kugel', () => {
  assert.equal(G.capsuleHitsSphere(1, 1, 1, 1, 1, 1, 1, 1.03, 1, 0.04), true);
  assert.equal(G.capsuleHitsSphere(1, 1, 1, 1, 1, 1, 1, 1.05, 1, 0.04), false);
});

test('Quader gegen Kugel: Abstand zur nächsten Stelle des Quaders', () => {
  const center = [0, 0, 0], half = [2, 2, 2];
  assert.equal(G.boxHitsSphere(center, half, [0, 0, 2.09], 0.1), true);     // vor der Fläche
  assert.equal(G.boxHitsSphere(center, half, [0, 0, 2.11], 0.1), false);
  assert.equal(G.boxHitsSphere(center, half, [2.06, 2.06, 0], 0.1), true);   // vor der Kante: √(0,06² + 0,06²) < 0,1
  assert.equal(G.boxHitsSphere(center, half, [2.08, 2.08, 0], 0.1), false);
});

test('Quader gegen Quader: Sie berühren sich, wenn sie sich in allen drei Achsen überlappen', () => {
  assert.equal(G.boxHitsBox([0, 0, 0], [2, 2, 2], [0, 0, 2.5], [2, 2, 0.6]), true);
  assert.equal(G.boxHitsBox([0, 0, 0], [2, 2, 2], [0, 0, 2.7], [2, 2, 0.6]), false);
  assert.equal(G.boxHitsBox([0, 0, 0], [2, 2, 2], [4.1, 0, 0], [2, 2, 0.6]), false);
});
