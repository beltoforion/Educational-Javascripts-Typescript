// Prüft, wie die Läufe ausgehen: Die Bombe soll in der Regel zünden, auch ohne Initiatoren.
// Aufruf:  node --test applets/little-boy/test/outcome.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

for (const name of ['config', 'geometry', 'atom-lattice', 'neutron-paths', 'initiators', 'atom-grid', 'simulation']) require(`../js/${name}.js`);
const LB = globalThis.LittleBoy, cfg = LB.config;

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

// Anteile der drei Wertungen aus runs Läufen mit festen Zufallsfolgen
function verdicts(decaySteps, initiators, runs) {
  const share = { failed: 0, fizzled: 0, chain: 0 };
  for (let run = 0; run < runs; run++) {
    const sim = new LB.Simulation(cfg, seeded(100 + run));
    sim.setDecaySteps(decaySteps);
    sim.setInitiators(initiators);
    sim.fire();
    for (let tick = 0; sim.state !== 'done' && tick < 5000; tick++) sim.step();
    share[sim.verdict] += 1 / runs;
  }
  return share;
}

// Stufe des Reglers für eine Rate in Prozent je Sekunde
function stepsFor(percent) {
  const d = cfg.model.decay;
  return Math.round(d.steps * Math.log(percent / 100 / d.min) / Math.log(d.max / d.min));
}

test('Ohne Initiatoren zündet die Bombe bei der Vorgabe des Reglers in der Mehrzahl der Läufe', () => {
  const share = verdicts(cfg.model.decay.start, false, 200);
  assert.ok(share.chain >= 0.65, `Kettenreaktion in ${(100 * share.chain).toFixed(0)} % der Läufe`);
});

test('Ohne Initiatoren zündet sie in der Regel, sobald der Regler auf 0,1 % je Sekunde steht', () => {
  const share = verdicts(stepsFor(0.1), false, 200);
  assert.ok(share.chain >= 0.85, `Kettenreaktion in ${(100 * share.chain).toFixed(0)} % der Läufe`);
});

test('Am unteren Ende des Reglers zündet sie ohne Initiatoren so gut wie nie', () => {
  const share = verdicts(1, false, 60);
  assert.ok(share.chain <= 0.1, `Kettenreaktion in ${(100 * share.chain).toFixed(0)} % der Läufe`);
});

test('Im freien Flug zerfällt bei der Vorgabe des Reglers nur ein kleiner Teil der Atome', () => {
  // frei fliegt das Projektil, bis seine Spitze das Ziel erreicht
  const a = cfg.assembly, reaches = a.target.position[2] + a.target.length / 2 + a.projectile.length / 2;
  let share = 0;
  for (let run = 0; run < 40; run++) {
    const sim = new LB.Simulation(cfg, seeded(700 + run));
    sim.setInitiators(false);
    sim.fire();
    for (let tick = 0; sim.projectileZ > reaches && tick < 5000; tick++) sim.step();
    share += sim.percentage / 40;
  }
  assert.ok(share < 3, `im Mittel ${share.toFixed(1)} %`);
});

test('Mit Initiatoren zündet die Bombe so gut wie immer, auch ganz ohne spontane Spaltung', () => {
  assert.ok(verdicts(cfg.model.decay.start, true, 60).chain >= 0.97);
  assert.ok(verdicts(0, true, 60).chain >= 0.97);
});

test('Bis zur Wertung ist die von den Initiatoren ausgelöste Kettenreaktion abgelaufen', () => {
  // derselbe Lauf mit langer Wartezeit zum Vergleich: Danach zerfallen höchstens noch vereinzelte Atome,
  // zusammen weniger als ein halbes Prozent aller
  const patient = JSON.parse(JSON.stringify(cfg));
  patient.model.scoreDelay = 3;
  let finished = 0;
  for (let run = 0; run < 40; run++) {
    const [scored, later] = [cfg, patient].map(config => {
      const sim = new LB.Simulation(config, seeded(500 + run));
      sim.setDecaySteps(0);
      sim.fire();
      for (let tick = 0; sim.state !== 'done' && tick < 5000; tick++) sim.step();
      return sim;
    });
    assert.ok(later.decayed - scored.decayed < 0.005 * scored.total, `Lauf ${run}: bei der Wertung ${scored.decayed}, am Ende ${later.decayed}`);
    if (later.decayed === scored.decayed) finished++;
  }
  assert.ok(finished >= 38, `ganz abgelaufen in ${finished} von 40 Läufen`);
});

test('Ohne Initiatoren und ohne spontane Spaltung zündet sie nie', () => {
  assert.equal(verdicts(0, false, 5).failed, 1);
});
