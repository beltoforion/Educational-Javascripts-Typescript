// Prüft, welcher Ort der Erde in welchem Punkt der Scheibe erscheint (Blick von oben auf die Bahnebene,
// Erdachse geneigt).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/config.js');
require('../js/globe.js');
const TF = globalThis.TidalFriction, locate = TF.Globe.locate;
const degrees = Math.PI / 180, { tilt, lean } = TF.config.view.globe;
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, message + ': ' + actual + ' statt ' + expected);

test('Die Erdachse ist um 23,5° geneigt', () => {
  near(tilt, 23.5 * degrees, 'Neigung');
});

test('In der Bildmitte liegt die Breite 66,5° Nord, nicht der Pol', () => {
  near(locate(0, 0, tilt, lean).latitude, 66.5 * degrees, 'Breite in der Mitte');
});

test('Der Nordpol ist um sin 23,5° in die Neigungsrichtung versetzt', () => {
  const offset = Math.sin(tilt);
  near(locate(offset * Math.cos(lean), offset * Math.sin(lean), tilt, lean).latitude, 90 * degrees, 'Breite am Pol');
  assert.ok(offset > 0.39 && offset < 0.41);
});

test('Am Rand reicht der Blick auf der einen Seite bis 23,5° Süd, auf der anderen bis 23,5° Nord', () => {
  near(locate(-Math.cos(lean), -Math.sin(lean), tilt, lean).latitude, -23.5 * degrees, 'Breite am polfernen Rand');
  near(locate(Math.cos(lean), Math.sin(lean), tilt, lean).latitude, 23.5 * degrees, 'Breite am polnahen Rand');
});

test('Die Länge wächst gegen den Uhrzeigersinn um den Pol (Osten liegt links herum)', () => {
  const offset = Math.sin(tilt), px = offset * Math.cos(lean), py = offset * Math.sin(lean), step = 0.05;
  let last = locate(px + step, py, tilt, lean).azimuth, total = 0;
  for (let k = 1; k <= 36; k++) {
    const angle = k * 10 * degrees, now = locate(px + step * Math.cos(angle), py + step * Math.sin(angle), tilt, lean).azimuth;
    let change = now - last;
    while (change > Math.PI) change -= 2 * Math.PI;
    while (change < -Math.PI) change += 2 * Math.PI;
    assert.ok(change > 0, 'Länge wächst bei ' + k * 10 + '°');
    total += change; last = now;
  }
  near(total, 2 * Math.PI, 'einmal um den Pol');
});

test('Ohne Neigung liegt der Pol in der Mitte und der Äquator am Rand', () => {
  near(locate(0, 0, 0, 0).latitude, 90 * degrees, 'Mitte');
  near(locate(1, 0, 0, 0).latitude, 0, 'Rand');
  near(locate(3, 0, 0, 0).latitude, 0, 'außerhalb der Scheibe gilt der Rand');
});
