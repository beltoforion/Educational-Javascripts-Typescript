// Prüft, was das Kanonenprinzip verlangt: Jedes Teil für sich ist unterkritisch, erst zusammengeschoben trägt
// sich die Kettenreaktion selbst.  Aufruf:  node --test applets/little-boy/test/criticality.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

for (const name of ['config', 'geometry', 'atom-lattice', 'neutron-paths']) require(`../js/${name}.js`);
const LB = globalThis.LittleBoy, G = LB.geometry, cfg = LB.config, m = cfg.model, a = cfg.assembly;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// k: So viele weitere Atome trifft ein Zerfall im frischen Material im Mittel mit seinen zwei Neutronen.
// Über 1 trägt sich die Reaktion selbst.
function multiplication(points, random, decays) {
  const reach = m.atomSize / 2 + m.hitMargin, length = 2 * m.neutronPathLength, count = points.length / 3;
  let hits = 0;
  for (let t = 0; t < decays; t++) {
    const s = 3 * Math.floor(random() * count);
    for (let path = 0; path < 2; path++) {
      const d = LB.neutronDirection(random);
      for (let i = 0; i < points.length; i += 3) {
        if (i !== s && G.capsuleHitsSphere(points[s], points[s + 1], points[s + 2], points[s] + length * d[0], points[s + 1] + length * d[1], points[s + 2] + length * d[2],
          points[i], points[i + 1], points[i + 2], reach)) hits++;
      }
    }
  }
  return hits / decays;
}

const target = LB.atomLattice(a.target.outer, a.target.inner, a.target.length, m.atomDist);
const projectile = LB.atomLattice(a.projectile.outer, a.projectile.inner, a.projectile.length, m.atomDist);
// zusammengeschoben: das Projektil über dem Ziel, mit dem Versatz der Achsen aus der Szene
const dx = a.projectile.start[0] - a.target.position[0], dy = a.projectile.start[1] - a.target.position[1];
const assembled = Float32Array.of(...target, ...Float32Array.from(projectile, (v, i) => v + (i % 3 === 0 ? dx : i % 3 === 1 ? dy : 0)));

test('Das Ziel allein ist unterkritisch', () => {
  const k = multiplication(target, seeded(1), 2500);
  assert.ok(k < 0.95, `k = ${k.toFixed(2)}`);
});

test('Das Projektil allein ist unterkritisch', () => {
  const k = multiplication(projectile, seeded(2), 2500);
  assert.ok(k < 0.95, `k = ${k.toFixed(2)}`);
});

test('Zusammengeschoben ist die Masse überkritisch', () => {
  const k = multiplication(assembled, seeded(3), 2500);
  assert.ok(k > 1.25, `k = ${k.toFixed(2)}`);
});
