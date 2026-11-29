// Die gezeichneten Zeichen auf den Knöpfen im Bild (SVG, 24 × 24, in der Schriftfarbe des Knopfes).
(function (TF) {
'use strict';

const open = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">';
// Kreispfeil gegen den Uhrzeigersinn: der Drehsinn von Erde und Mondumlauf, von Norden gesehen
const turning = '<path d="M17.7 5.6A8.6 8.6 0 1 0 20.5 13.4"/><path d="M17.6 15.4l2.9-2.3 2 3.1"/>';
const dot = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="currentColor" stroke="none"/>';

TF.icons = Object.freeze({
  // Kamera dreht nicht: durchgestrichener Kreispfeil
  rotationNone: open + '<g opacity="0.55">' + turning + '</g><path d="M4.5 4.5l15 15"/></svg>',
  // Kamera dreht mit Erde und Mond: Kreispfeil um beide Körper
  rotationOrbit: open + turning + dot(9.6, 12, 3) + dot(15.6, 12, 1.4) + '</svg>',
  // Kamera dreht mit der Erde: Kreispfeil um die Erde allein
  rotationEarth: open + turning + dot(12, 12, 4.2) + '</svg>',
  // Energien im Diagramm: Blitz
  energy: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M13.4 2L5 13.6h5.6L9.6 22 19 10.2h-5.8z"/></svg>',
});
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
