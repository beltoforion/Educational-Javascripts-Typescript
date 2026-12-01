// Prüft die Simulation der Kettenreaktion.  Aufruf:  node --test applets/little-boy/test/simulation.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/config.js');
require('../js/geometry.js');
require('../js/atom-lattice.js');
require('../js/neutron-paths.js');
require('../js/initiators.js');
require('../js/atom-grid.js');
require('../js/simulation.js');
const LB = globalThis.LittleBoy, cfg = LB.config, m = cfg.model, a = cfg.assembly;

// Zufallszahlen mit festem Startwert (mulberry32)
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

function quiet(initiators) {                       // ohne spontane Spaltung
  const sim = new LB.Simulation(cfg, seeded(1));
  sim.setDecaySteps(0);
  sim.setInitiators(initiators);
  return sim;
}

function runUntil(sim, done, limit = 2000) {
  let ticks = 0;
  while (!done(sim) && ticks < limit) { sim.step(); ticks++; }
  assert.ok(ticks < limit, 'läuft nicht bis zum Ende');
  return ticks;
}

const aliveCount = sim => sim.groups.reduce((n, g) => n + g.visible.reduce((k, v) => k + v, 0), 0);
const TOTAL = [a.projectile, a.target].reduce((n, part) => n + LB.atomLattice(part.outer, part.inner, part.length, m.atomDist).length / 3, 0);

// Simulation, deren Neutronenrichtungen aus einem festen Zufall stammen und in der danach genau ein Atom von
// selbst zerfällt: das erste des Ziels, im ersten Takt.
function oneDecay(seed) {
  const directions = seeded(seed);
  let building = true, calls = 0;
  const sim = new LB.Simulation(cfg, () => (building ? directions() : (calls++ === 0 ? 1 : 0)));
  building = false;
  sim.setDecaySteps(50);
  sim.setInitiators(false);
  sim.fire();
  return sim;
}

// Die Generationen der Kettenreaktion im Ziel, unabhängig nachgerechnet: Generation 0 ist das erste Atom; zur
// nächsten gehört jedes noch lebende Atom, das ein Pfad der vorigen trifft.
function generations(sim, most) {
  const G = LB.geometry, g = sim.groups[0], [ox, oy, oz] = g.offset, reach = m.atomSize / 2 + g.colliderRadius + m.hitMargin, L = 2 * m.neutronPathLength;
  const gone = new Uint8Array(g.count), out = [[0]];
  gone[0] = 1;
  while (out[out.length - 1].length && out.length <= most) {
    const next = [];
    for (const s of out[out.length - 1]) for (let k = 0; k < 2; k++) {
      const x = ox + g.local[3 * s], y = oy + g.local[3 * s + 1], z = oz + g.local[3 * s + 2];
      const u = [g.directions[6 * s + 3 * k], g.directions[6 * s + 3 * k + 1], g.directions[6 * s + 3 * k + 2]], c = g.colliderRadius;
      for (let i = 0; i < g.count; i++) {
        if (gone[i]) continue;
        if (G.capsuleHitsSphere(x + c * u[0], y + c * u[1], z + c * u[2], x + (L - c) * u[0], y + (L - c) * u[1], z + (L - c) * u[2],
          ox + g.local[3 * i], oy + g.local[3 * i + 1], oz + g.local[3 * i + 2], reach)) { gone[i] = 1; next.push(i); }
      }
    }
    out.push(next);
  }
  return out;
}

test('Nach dem Zurücksetzen sind alle Atome des Gitters da und sichtbar, das Projektil steht am Start', () => {
  const sim = new LB.Simulation(cfg, seeded(1));
  assert.equal(sim.total, TOTAL);
  assert.equal(sim.groups[0].count + sim.groups[1].count, TOTAL);
  assert.equal(aliveCount(sim), TOTAL);
  assert.equal(sim.state, 'ready');
  assert.equal(sim.projectileZ, a.projectile.start[2]);
  assert.equal(sim.decayed, 0);
  assert.equal(sim.verdict, null);
});

test('Der Regler bildet 100 Stufen logarithmisch auf 0,001 bis 1 % je Sekunde ab, Stufe 0 schaltet ab', () => {
  const sim = new LB.Simulation(cfg, seeded(1));
  const p = steps => { sim.setDecaySteps(steps); return sim.decayProbability; };
  assert.equal(p(0), 0);
  assert.ok(Math.abs(p(1) - 0.00001 * Math.pow(10, 0.03)) < 1e-9);
  assert.ok(Math.abs(p(50) - 0.00001 * Math.pow(10, 1.5)) < 1e-9);
  assert.ok(Math.abs(p(100) - 0.01) < 1e-9);
});

test('Der Regler steht anfangs auf der Stufe, die 0,03 % je Sekunde am nächsten liegt', () => {
  const sim = new LB.Simulation(cfg, seeded(1)), wanted = 0.0003, ratio = p => Math.abs(Math.log(p / wanted));
  const here = sim.decayProbability;
  assert.ok(ratio(here) < 0.035, String(here));
  for (const other of [sim.decaySteps - 1, sim.decaySteps + 1]) { sim.setDecaySteps(other); assert.ok(ratio(sim.decayProbability) > ratio(here)); }
});

test('Vor dem Start bewegt sich nichts und zerfällt nichts', () => {
  const sim = new LB.Simulation(cfg, seeded(1));
  sim.setDecaySteps(100);
  for (let i = 0; i < 50; i++) sim.step();
  assert.equal(sim.projectileZ, a.projectile.start[2]);
  assert.equal(aliveCount(sim), TOTAL);
  assert.equal(sim.time, 0);
});

test('Das Projektil fliegt mit 2 Einheiten je Sekunde; ein zweiter Start gibt keinen zweiten Stoß', () => {
  const sim = quiet(true);
  sim.fire();
  sim.fire();
  sim.step();
  assert.ok(Math.abs(sim.projectileZ - (a.projectile.start[2] - 2 * m.tick)) < 1e-9, String(sim.projectileZ));
  assert.equal(sim.state, 'running');
});

test('Mit Initiatoren hält das Projektil an den Initiatoren, nach rund 5,46 Sekunden', () => {
  const sim = quiet(true);
  sim.fire();
  runUntil(sim, s => s.stopped);
  assert.ok(sim.projectileZ > -0.4125 && sim.projectileZ <= -0.3725, String(sim.projectileZ));
  assert.ok(sim.time > 5.4 && sim.time < 5.5, String(sim.time));
});

test('Ohne Initiatoren hält das Projektil erst am Anschlag', () => {
  const sim = quiet(false);
  sim.fire();
  runUntil(sim, s => s.stopped);
  assert.ok(sim.projectileZ > -0.5325 && sim.projectileZ <= -0.4925, String(sim.projectileZ));
});

test('Ohne Initiatoren und ohne spontane Spaltung zündet die Bombe nicht; gewertet wird nach der Wartezeit', () => {
  const sim = quiet(false);
  sim.fire();
  runUntil(sim, s => s.stopped);
  const stoppedAt = sim.time;
  runUntil(sim, s => s.state === 'done');
  assert.equal(sim.verdict, 'failed');
  assert.equal(sim.decayed, 0);
  assert.equal(sim.percentage, 0);
  assert.ok(sim.time - stoppedAt > m.scoreDelay && sim.time - stoppedAt < m.scoreDelay + 2.5 * m.tick, String(sim.time - stoppedAt));
});

test('Die Initiatoren zünden beim Anschlag: Im Takt danach sind die ersten Atome getroffen', () => {
  const sim = quiet(true);
  sim.fire();
  runUntil(sim, s => s.stopped);
  assert.equal(aliveCount(sim), TOTAL, 'im Takt des Anschlags ist noch kein Atom getroffen');
  assert.equal(sim.beams.length, 4 * a.initiators.rings * a.initiators.perRing);
  sim.step();
  assert.ok(aliveCount(sim) < TOTAL, 'die Strahlen der Initiatoren treffen Atome');
  assert.ok(sim.pathCount > 0, 'getroffene Atome senden Neutronen aus');
  runUntil(sim, s => s.state === 'done');
  assert.ok(sim.decayed > 0 && sim.decayed <= TOTAL);
  assert.ok(['failed', 'fizzled', 'chain'].includes(sim.verdict));
  assert.equal(sim.beams.length, 0, 'die Strahlen sind nach 0,1 s erloschen');
});

test('Die Strahlen der Initiatoren stehen 0,1 Sekunden', () => {
  const sim = quiet(true);
  sim.fire();
  runUntil(sim, s => s.stopped);
  let ticks = 0;
  while (sim.beams.length > 0) { sim.step(); ticks++; }
  assert.equal(ticks, Math.round(m.beamSeconds / m.tick));
});

test('Die Kettenreaktion läuft Generation für Generation: je Takt zerfällt, was die Pfade der vorigen trafen', () => {
  // der erste Startwert, bei dem das erste Atom eine Lawine über mehrere Generationen auslöst
  let sim, expected;
  for (let seed = 1; seed <= 200; seed++) {
    sim = oneDecay(seed);
    expected = generations(sim, 12);
    if (expected.length >= 4 && expected[2].length >= 2) break;
  }
  assert.ok(expected.length >= 4 && expected[2].length >= 2, `Lawine über mehrere Generationen: ${expected.map(e => e.length)}`);
  sim.step();                                       // Takt 1: das erste Atom soll zerfallen
  assert.equal(aliveCount(sim), TOTAL);
  assert.equal(sim.pathCount, 0);
  let decayed = 0;
  for (let generation = 0; generation < expected.length - 1; generation++) {
    sim.step();                                     // die Generation sendet Neutronen aus, die vorige ist zerfallen
    assert.equal(sim.pathCount, 2 * expected[generation].length, `Pfade der Generation ${generation}`);
    assert.equal(sim.decayed, decayed, `zerfallen vor Generation ${generation}`);
    decayed += expected[generation].length;
    assert.equal(aliveCount(sim), TOTAL - decayed);
  }
  assert.ok(Math.abs(sim.percentage - 100 * sim.decayed / TOTAL) < 1e-9);
});

test('Die Pfade eines Atoms sind 6 lang und beginnen in seiner Mitte', () => {
  const sim = oneDecay(21);
  sim.step(); sim.step();
  const p = sim.paths, target = a.target.position, first = sim.groups[0].local;
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(p[i] - (target[i] + first[i])) < 1e-6);
  assert.ok(Math.abs(Math.hypot(p[3] - p[0], p[4] - p[1], p[5] - p[2]) - 2 * m.neutronPathLength) < 1e-6);
});

test('Zurücksetzen mitten im Lauf stellt den Ausgangszustand her', () => {
  const sim = new LB.Simulation(cfg, seeded(7));
  sim.setDecaySteps(100);
  sim.fire();
  for (let i = 0; i < 60; i++) sim.step();
  assert.ok(aliveCount(sim) < TOTAL, 'bei höchster Rate zerfallen in einer Sekunde Atome');
  sim.reset();
  assert.equal(sim.state, 'ready');
  assert.equal(aliveCount(sim), TOTAL);
  assert.equal(sim.decayed, 0);
  assert.equal(sim.pathCount, 0);
  assert.equal(sim.beams.length, 0);
  assert.equal(sim.projectileZ, a.projectile.start[2]);
  assert.equal(sim.stopped, false);
  assert.equal(sim.time, 0);
  sim.step();
  assert.equal(sim.projectileZ, a.projectile.start[2], 'nach dem Zurücksetzen steht das Projektil');
});

test('Nach der Wertung steht alles still', () => {
  const sim = new LB.Simulation(cfg, seeded(3));
  sim.setDecaySteps(100);
  sim.fire();
  runUntil(sim, s => s.state === 'done');
  const decayed = sim.decayed, alive = aliveCount(sim), time = sim.time;
  for (let i = 0; i < 100; i++) sim.step();
  assert.equal(sim.decayed, decayed);
  assert.equal(aliveCount(sim), alive);
  assert.equal(sim.time, time);
  assert.equal(sim.pathCount, 0);
});

test('advance holt höchstens eine begrenzte Zahl Takte nach', () => {
  const sim = quiet(true);
  sim.fire();
  assert.equal(sim.advance(10), cfg.view.maxTicksPerFrame);
  assert.ok(Math.abs(sim.time - cfg.view.maxTicksPerFrame * m.tick) < 1e-9);
  assert.equal(sim.advance(m.tick * 0.4), 0);       // der Rückstand ist verworfen, ein halber Takt reicht nicht
  assert.equal(sim.advance(m.tick * 0.7), 1);
});

test('advance meldet jeden gerechneten Takt, damit die Zeichnung keinen auslässt', () => {
  const sim = quiet(true);
  sim.fire();
  const seen = [];
  const ticks = sim.advance(3.2 * m.tick, () => seen.push(sim.time));
  assert.equal(ticks, 3);
  assert.equal(seen.length, 3);
  assert.ok(seen[0] < seen[1] && seen[1] < seen[2]);
});

test('Wertung: unter 20 % nicht gezündet, unter 30 % verpufft, sonst Kettenreaktion', () => {
  const v = LB.Simulation.verdictFor;
  assert.equal(v(0), 'failed'); assert.equal(v(19.9), 'failed');
  assert.equal(v(20), 'fizzled'); assert.equal(v(29.9), 'fizzled');
  assert.equal(v(30), 'chain'); assert.equal(v(100), 'chain');
});

test('Gewertet wird kurz nach dem Anschlag: Die überkritische Masse bleibt nicht liegen', () => {
  assert.ok(m.scoreDelay <= 0.7, String(m.scoreDelay));
});

test('Neutronenrichtungen sind wie im Original verteilt: gehäuft entlang ±x, nicht gleichmäßig', () => {
  const random = seeded(11);
  let sumAbsX = 0, n = 20000;
  for (let i = 0; i < n; i++) {
    const d = LB.neutronDirection(random);
    assert.ok(Math.abs(Math.hypot(d[0], d[1], d[2]) - 1) < 1e-9);
    sumAbsX += Math.abs(d[0]);
  }
  // x = −sin(rz) mit gleichverteiltem rz: Mittel von |x| = 2/π ≈ 0,637 (gleichmäßig auf der Kugel wäre 0,5)
  assert.ok(Math.abs(sumAbsX / n - 2 / Math.PI) < 0.01, String(sumAbsX / n));
});

test('Ein Initiator sendet 3 Ringe mit je 18 Strahlen der Länge 6 in Richtung des Ziels', () => {
  const origin = a.initiators.positions[1];
  const beams = LB.initiatorBeams(origin, a.initiators, m.neutronPathLength);
  assert.equal(beams.length, 54);
  const zs = new Set();
  for (const b of beams) {
    assert.deepEqual(b.from, origin);
    const d = [b.to[0] - b.from[0], b.to[1] - b.from[1], b.to[2] - b.from[2]];
    assert.ok(Math.abs(Math.hypot(d[0], d[1], d[2]) - 6) < 1e-9);
    assert.ok(d[2] > 0, 'zeigt nach +z, zum Ziel hin');
    zs.add((d[2] / 6).toFixed(4));
  }
  const sin = deg => Math.sin(deg * Math.PI / 180).toFixed(4);
  assert.deepEqual([...zs].sort(), [sin(24), sin(46), sin(68)].sort());
});
