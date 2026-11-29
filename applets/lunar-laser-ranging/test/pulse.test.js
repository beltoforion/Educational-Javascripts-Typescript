// Prüft die Rechnung.  Aufruf:  node --test applets/lunar-laser-ranging/test/pulse.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/config.js');
require('../js/pulse-train.js');
const LR = globalThis.LunarLaserRanging, m = LR.config.model, train = new LR.PulseTrain(m);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what || ''} ${a} statt ${b} ± ${tol}`);

test('Licht braucht von Oberfläche zu Oberfläche gut 1,25 Sekunden, hin und zurück rund 2,5', () => {
  near(train.path, 376291.6, 0.1, 'Weg in km:');
  near(train.oneWay, 1.2552, 0.0001, 'eine Strecke:');
  near(train.roundTrip, 2.5104, 0.0002, 'hin und zurück:');
});

test('Ein Puls läuft gleichmäßig zum Mond, kehrt dort um und kommt nach der doppelten Zeit am Startpunkt an', () => {
  near(train.pulse(0).along, 0, 1e-12); assert.equal(train.pulse(0).returning, false);
  near(train.pulse(train.oneWay / 2).along, 0.5, 1e-12);
  near(train.pulse(train.oneWay * 0.999).along, 0.999, 1e-9);
  assert.equal(train.pulse(train.oneWay * 1.001).returning, true);
  near(train.pulse(train.oneWay * 1.5).along, 0.5, 1e-12);
  near(train.pulse(train.roundTrip - 1e-6).along, 0, 1e-5, 'kurz vor der Ankunft wieder am Start:');
  assert.equal(train.pulse(train.roundTrip + 0.001), null);       // angekommen: nicht mehr unterwegs
  assert.equal(train.pulse(-1), null);
});

test('Es ist immer nur ein Puls unterwegs: Der nächste startet erst nach der Rückkehr des vorigen', () => {
  assert.ok(train.interval > train.roundTrip);
  near(train.interval, train.roundTrip + m.pause, 1e-12);
  assert.equal(train.pulse(train.interval - 0.01), null);         // Pause vor dem nächsten Start
  const next = train.pulse(train.interval + 0.1);
  assert.equal(next.number, 1); near(next.age, 0.1, 1e-9);
  for (let time = 0; time < 30; time += 0.037) {
    const pulse = train.pulse(time);
    if (pulse) assert.ok(pulse.age >= 0 && pulse.age < train.roundTrip && pulse.along >= 0 && pulse.along <= 1);
  }
});

test('Das Aufblitzen am Mond und an der Station folgt dem Puls', () => {
  assert.equal(train.since('reflected', train.oneWay - 0.01), Infinity);
  near(train.since('reflected', train.oneWay + 0.1), 0.1, 1e-9);
  near(train.since('reflected', train.oneWay + train.interval + 0.2), 0.2, 1e-9);
  near(train.since('received', train.roundTrip + 0.05), 0.05, 1e-9);
});

require('../js/echo-histogram.js');

test('Zurückgekehrte Pulse werden gezählt, sobald sie an der Erde ankommen', () => {
  assert.equal(train.received(train.roundTrip - 0.01), 0);
  assert.equal(train.received(train.roundTrip + 0.01), 1);
  assert.equal(train.received(train.roundTrip + train.interval + 0.01), 2);
});

test('Das Histogramm wächst mit jedem Puls, und der mittlere Balken hebt sich immer deutlicher ab', () => {
  const settings = LR.config.histogram, h = new LR.EchoHistogram(settings), again = new LR.EchoHistogram(settings);
  assert.equal(h.counts.length, settings.channels);
  h.catchUp(3); again.catchUp(3);
  assert.deepEqual(h.counts, again.counts);                       // fester Startwert: immer derselbe Verlauf
  assert.equal(h.shots, 3);
  const sum = a => a.reduce((x, y) => x + y, 0);
  const before = sum(h.counts); h.record();
  assert.equal(sum(h.counts) - before, sum(h.last));              // last ist der Beitrag des jüngsten Pulses
  // ohne Neubeginn gemessen: Untergrund und Echo je Puls wie eingestellt
  const big = new LR.EchoHistogram(Object.assign({}, settings, { capacity: Infinity }));
  big.catchUp(2000);
  const others = big.counts.filter((_, i) => i !== big.middle), background = sum(others) / others.length;
  near(background / 2000, settings.background, 0.03, 'Untergrund je Puls:');
  near((big.counts[big.middle] - background) / 2000, settings.signal, 0.1, 'Echo je Puls:');
});

test('Ist die Skala voll, beginnt mit dem nächsten Puls eine neue Messreihe', () => {
  const h = new LR.EchoHistogram(LR.config.histogram);
  let runs = 0;
  for (let k = 0; k < 200; k++) {
    h.record();
    if (h.shots === 1) runs++;
    assert.ok(h.peak < LR.config.histogram.capacity + 15);
  }
  assert.equal(h.total, 200);
  assert.ok(runs > 3, 'mehrere Messreihen: ' + runs);
});
