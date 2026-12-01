// Prüft das Suchgitter: Es darf kein Atom auslassen, das ein Neutronenpfad trifft, und soll doch nur wenige
// Atome je Pfad nennen.  Aufruf:  node --test applets/little-boy/test/grid.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

for (const name of ['config', 'geometry', 'atom-lattice', 'neutron-paths', 'initiators', 'atom-grid', 'simulation']) require(`../js/${name}.js`);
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

const REACH = m.atomSize / 2 + m.hitMargin, CELL = 2 * m.atomDist;
const PARTS = [a.target, a.projectile].map(part => LB.atomLattice(part.outer, part.inner, part.length, m.atomDist));

// Die Atome, die die Strecke wirklich trifft: jedes einzeln geprüft
function hit(points, s) {
  const out = [];
  for (let i = 0; i < points.length / 3; i++) {
    if (G.capsuleHitsSphere(s[0], s[1], s[2], s[3], s[4], s[5], points[3 * i], points[3 * i + 1], points[3 * i + 2], REACH)) out.push(i);
  }
  return out;
}

// Strecken, wie sie in der Rechnung vorkommen und wie sie dem Gitter Mühe machen
function segments(points, random) {
  const out = [], length = 2 * m.neutronPathLength, count = points.length / 3;
  const any = () => 8 * random() - 4;
  for (let n = 0; n < 150; n++) {                 // Neutronenpfad eines Atoms
    const s = 3 * Math.floor(random() * count), d = LB.neutronDirection(random);
    out.push([points[s], points[s + 1], points[s + 2], points[s] + length * d[0], points[s + 1] + length * d[1], points[s + 2] + length * d[2]]);
  }
  for (let n = 0; n < 150; n++) out.push([any(), any(), any(), any(), any(), any()]);        // irgendwo, auch ganz außerhalb
  for (let n = 0; n < 30; n++) {                  // entlang einer Achse und als bloßer Punkt
    const s = 3 * Math.floor(random() * count), p = [points[s], points[s + 1], points[s + 2]], q = p.slice();
    q[n % 3] += 3 * random() - 1.5;
    out.push([...p, ...q], [...p, ...p]);
  }
  return out;
}

test('Das Gitter nennt jedes Atom, das eine Strecke trifft', () => {
  PARTS.forEach((points, part) => {
    const grid = new LB.AtomGrid(points, CELL), random = seeded(31 + part);
    let hits = 0;
    for (const s of segments(points, random)) {
      const count = grid.near(s[0], s[1], s[2], s[3], s[4], s[5], REACH), named = new Set(grid.found.subarray(0, count));
      for (const i of hit(points, s)) { hits++; assert.ok(named.has(i), `Atom ${i} fehlt bei der Strecke ${s}`); }
    }
    assert.ok(hits > 300, `die Probe enthält Treffer: ${hits}`);
  });
});

test('Es nennt jedes Atom höchstens einmal', () => {
  const points = PARTS[0], grid = new LB.AtomGrid(points, CELL);
  for (const s of segments(points, seeded(5))) {
    const count = grid.near(s[0], s[1], s[2], s[3], s[4], s[5], REACH);
    assert.equal(new Set(grid.found.subarray(0, count)).size, count);
  }
});

test('Je Neutronenpfad nennt es nur einen kleinen Teil der Atome', () => {
  PARTS.forEach(points => {
    const grid = new LB.AtomGrid(points, CELL), random = seeded(9), length = 2 * m.neutronPathLength, count = points.length / 3;
    let named = 0;
    for (let n = 0; n < 400; n++) {
      const s = 3 * Math.floor(random() * count), d = LB.neutronDirection(random);
      named += grid.near(points[s], points[s + 1], points[s + 2], points[s] + length * d[0], points[s + 1] + length * d[1], points[s + 2] + length * d[2], REACH);
    }
    assert.ok(named / 400 < 0.08 * count, `im Mittel ${(named / 400).toFixed(0)} von ${count}`);
  });
});

test('Eine Strecke abseits der Atome nennt keines', () => {
  const grid = new LB.AtomGrid(PARTS[0], CELL);
  assert.equal(grid.near(5, 5, 5, 9, 6, 7, REACH), 0);
  assert.equal(grid.near(-3, 2, 0, 3, 2, 0, REACH), 0);
});

test('Ein Fach größer als der ganze Zylinder nennt alle Atome', () => {
  const points = PARTS[0], grid = new LB.AtomGrid(points, 100);
  assert.equal(grid.near(0, 0, -1, 0, 0, 1, REACH), points.length / 3);
});

// Ein ganzer Lauf, Takt für Takt: die Zahl der zerfallenen Atome und die der Neutronenpfade
function course(seed, initiators) {
  const sim = new LB.Simulation(cfg, seeded(seed)), out = [];
  sim.setDecaySteps(cfg.model.decay.steps);
  sim.setInitiators(initiators);
  sim.fire();
  for (let tick = 0; sim.state !== 'done' && tick < 5000; tick++) { sim.step(); out.push(sim.decayed, sim.pathCount); }
  return out;
}

test('Die Rechnung verläuft mit Suchgitter genau wie mit der Prüfung jedes Pfads gegen jedes Atom', () => {
  const withGrid = [course(4, false), course(8, true)];
  // zum Vergleich ein „Gitter“, das stets alle Atome nennt
  const Grid = LB.AtomGrid;
  LB.AtomGrid = class {
    constructor(points) { this.found = Uint32Array.from({ length: points.length / 3 }, (_, i) => i); }
    near() { return this.found.length; }
  };
  try {
    assert.deepEqual(course(4, false), withGrid[0]);
    assert.deepEqual(course(8, true), withGrid[1]);
  } finally {
    LB.AtomGrid = Grid;
  }
  assert.ok(withGrid[0][withGrid[0].length - 2] > 100 && withGrid[1][withGrid[1].length - 2] > 100, 'in beiden Läufen zerfallen Atome');
});
