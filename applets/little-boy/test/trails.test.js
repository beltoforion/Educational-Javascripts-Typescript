// Prüft die Neutronenspuren der Zeichnung.  Aufruf:  node --test applets/little-boy/test/trails.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

for (const name of ['config', 'geometry', 'atom-lattice', 'neutron-paths', 'initiators', 'atom-grid', 'simulation', 'path-trails']) require(`../js/${name}.js`);
const LB = globalThis.LittleBoy, cfg = LB.config, m = cfg.model, glow = cfg.view.path;
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what || ''} ${a} statt ${b} ± ${tol}`);
const FLOATS = 11;                                        // je Spur: Anfang, Ende, Radius, Farbe, Stärke
const color = (trails, i) => Array.from(trails.data.subarray(FLOATS * i + 7, FLOATS * i + 10));
const strength = (trails, i) => trails.data[FLOATS * i + 10];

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

// Feste Neutronenrichtungen, danach genau ein spontaner Zerfall: Das erste Atom des Ziels sendet im zweiten Takt
// zwei Neutronen aus, im dritten folgen die getroffenen Atome mit je zwei Neutronen (siehe simulation.test.js).
function oneDecayWith(seed) {
  const directions = seeded(seed);
  let building = true, calls = 0;
  const sim = new LB.Simulation(cfg, () => (building ? directions() : (calls++ === 0 ? 1 : 0)));
  building = false;
  sim.setDecaySteps(cfg.model.decay.steps); sim.setInitiators(false); sim.fire();
  return sim;
}

// der erste Startwert, bei dem die Neutronen des ersten Atoms weitere Atome treffen
let chosen = 0;
function oneDecay() {
  for (let seed = chosen || 1; seed <= 200; seed++) {
    const probe = oneDecayWith(seed);
    for (let i = 0; i < 3; i++) probe.step();
    if (probe.pathCount >= 2) { chosen = seed; break; }
  }
  return oneDecayWith(chosen);
}

function stepAndRecord(sim, trails, ticks) {
  for (let i = 0; i < ticks; i++) { sim.step(); trails.record(sim, sim.time); }
}

test('Eine frische Spur hat die Farbe ihres Pfads und die volle Stärke', () => {
  const sim = oneDecay(), trails = new LB.PathTrails(cfg);
  stepAndRecord(sim, trails, 2);
  assert.equal(trails.fill(sim.time), 2);
  assert.equal(strength(trails, 0), 1);
  assert.equal(strength(trails, 1), 1);
  color(trails, 0).forEach((c, k) => near(c, cfg.materials.pathGreen.color[k], 1e-6));
  color(trails, 1).forEach((c, k) => near(c, cfg.materials.pathBlue.color[k], 1e-6));
  near(trails.data[6], sim.groups[0].drawnRadius, 1e-9);
  for (let k = 0; k < 6; k++) near(trails.data[k], sim.paths[k], 1e-6, 'Anfang und Ende wie der Pfad');
});

test('Spuren bleiben nach ihrem Takt stehen und sammeln sich über die Generationen', () => {
  const sim = oneDecay(), trails = new LB.PathTrails(cfg);
  stepAndRecord(sim, trails, 3);
  assert.ok(sim.pathCount >= 2, 'im dritten Takt senden getroffene Atome Neutronen aus');
  assert.equal(trails.fill(sim.time), 2 + sim.pathCount, 'zwei aus dem zweiten Takt, dazu die des dritten');
});

test('Eine Spur wird schwächer und verschwindet nach der Nachleuchtzeit; ihre Farbe behält sie', () => {
  const sim = oneDecay(), trails = new LB.PathTrails(cfg);
  stepAndRecord(sim, trails, 2);
  const born = sim.time;
  trails.fill(born + m.tick + 0.5 * glow.afterglow);
  const half = strength(trails, 0);
  assert.ok(half > 0.05 && half < 0.6, `auf halbem Weg deutlich schwächer: ${half}`);
  color(trails, 0).forEach((c, k) => near(c, cfg.materials.pathGreen.color[k], 1e-6));
  assert.equal(trails.fill(born + m.tick + glow.afterglow - 0.001), 2);
  assert.equal(trails.fill(born + m.tick + glow.afterglow + 0.001), 0);
  assert.equal(trails.fill(born), 0, 'verschwundene Spuren kommen nicht wieder');
});

test('Die Strahlen der Initiatoren werden einmal aufgenommen, blau, und stehen so lange wie die Strahlen', () => {
  const sim = new LB.Simulation(cfg, () => 0.5), trails = new LB.PathTrails(cfg);
  sim.setDecaySteps(0); sim.fire();
  while (!sim.stopped) { sim.step(); trails.record(sim, sim.time); }
  const fired = sim.time;
  assert.equal(trails.fill(fired), 216);
  color(trails, 0).forEach((c, k) => near(c, cfg.materials.pathBlue.color[k], 1e-6));
  near(trails.data[6], cfg.assembly.initiators.beamRadius, 1e-9);
  let paths = 0;
  for (let i = 0; i < 3; i++) { sim.step(); trails.record(sim, sim.time); paths += sim.pathCount; }
  assert.equal(trails.fill(sim.time), 216 + paths, 'die Strahlen sind nicht doppelt aufgenommen');
  // am Ende ihrer Zeit noch voll, danach werden sie schwächer
  trails.fill(fired + m.beamSeconds);
  assert.equal(strength(trails, 0), 1);
  trails.fill(fired + m.beamSeconds + 0.5 * glow.afterglow);
  assert.ok(strength(trails, 0) < 0.6);
});

test('Leeren entfernt alle Spuren', () => {
  const sim = oneDecay(), trails = new LB.PathTrails(cfg);
  stepAndRecord(sim, trails, 3);
  trails.clear();
  assert.equal(trails.fill(sim.time), 0);
});
