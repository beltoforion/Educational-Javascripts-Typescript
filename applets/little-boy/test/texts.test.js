// Prüft die Texte des Applets: beide Sprachen vollständig, Zahlen in der Schreibweise der Sprache.
// Aufruf:  node --test applets/little-boy/test/texts.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../../../shared/exo-kit/js/kit.js');
require('../js/texts.js');
const LB = globalThis.LittleBoy, de = LB.texts('de'), en = LB.texts('en');

test('Jeder Text ist deutsch und englisch vorhanden', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(de).sort());
  for (const key of Object.keys(de)) {
    assert.equal(typeof en[key], typeof de[key], key);
    if (typeof de[key] === 'string') assert.ok(de[key].length > 0 && en[key].length > 0, key);
  }
});

test('Die Rate der spontanen Spaltung steht mit zwei gültigen Stellen da, englisch mit Punkt', () => {
  assert.equal(de.rate(0.00107), '0,0011 %/s');
  assert.equal(de.rate(0.0295), '0,030 %/s');
  assert.equal(de.rate(0.5), '0,50 %/s');
  assert.equal(de.rate(1), '1,0 %/s');
  assert.equal(en.rate(0.0295), '0.030 %/s');
});

test('Skalenwerte tragen ihre Einheit', () => {
  assert.equal(de.percent(20), '20 %');
  assert.equal(de.seconds(4), '4 s');
  assert.equal(en.percent(20), '20 %');
  assert.equal(en.seconds(4), '4 s');
});
