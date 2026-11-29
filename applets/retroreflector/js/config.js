// Feste Größen des Applets zum Retroreflektor. Schema im Schnitt, nicht maßstäblich: Der Reflektor steht nur
// wenige Bündelbreiten vom Teleskop entfernt statt 384 000 km, und er hat zwei Spiegelflächen statt der drei
// eines echten Tripelprismas. Längen der Rechnung in logischen Pixeln, Winkel im Bogenmaß.
(function (RR) {
'use strict';

const DEGREE = Math.PI / 180;

RR.VERSION = '2.0.4';

RR.config = Object.freeze({
  // Die Rechnung: Das Teleskop sendet bei x = 0 ein Bündel paralleler Strahlen nach rechts und empfängt, was
  // dort wieder ankommt. Die Mitte beider Reflektoren liegt im Abstand distance (siehe reflector-model.js).
  model: Object.freeze({
    distance: 484,             // vom Teleskop bis zur Mitte des Reflektors
    beamWidth: 96,             // Breite des Laserbündels
    receiverRadius: 56,        // halbe Öffnung des Teleskops: Was innerhalb zurückkommt, ist empfangen
    mirrorWidth: 130,          // Breite des ebenen Spiegels
    faceLength: 92,            // Länge jeder der beiden Spiegelflächen des Retroreflektors (Öffnung: faceLength · √2)
    rays: 400,                 // so viele Strahlen zählt die Rechnung für den Anteil des empfangenen Lichts
    maxBounces: 4,             // mehr Spiegelungen kommen nicht vor
  }),
  tilt: Object.freeze({
    // Größte Neigung des Reflektors, auch der Bereich des Reglers und des Diagramms. Nicht größer: Gegen 45°
    // steht eine der beiden Flächen des Retroreflektors senkrecht zum Bündel und wirkt wie ein ebener Spiegel.
    max: 35 * DEGREE,
    step: 1 * DEGREE,          // Schritt des Reglers
    swingSeconds: 10,          // so lange dauert ein Hin- und Herschwenken
  }),
  // Maße der Zeichnung in logischen Pixeln
  // Das Bild hat das Seitenverhältnis 16:9: links die beiden Szenen untereinander, rechts daneben das Diagramm
  // mit seiner Legende. Unten bleibt ein Streifen frei für die Knöpfe (links) und den Regler (rechts).
  view: Object.freeze({
    width: 960, height: 540,
    labelSize: 12.5,           // Schriftgröße der Beschriftung in logischen Pixeln (üblich im Baukasten: 15)
    scenes: Object.freeze({ left: 0, top: 0, right: 640, bottom: 540 }),
    chart: Object.freeze({ left: 684, right: 930, top: 34, bottom: 226 }),
    chartSamples: 161,         // Stützstellen der beiden Kurven
    tickEvery: 30 * DEGREE,    // Beschriftung der Neigungsachse: bei Vielfachen davon
    legend: Object.freeze({ x: 704, y: 272, step: 26 }),           // Namen der Kurven untereinander, ihre Farbstriche bündig ab x
    originX: 104,              // hier liegt die Öffnung des Teleskops (x = 0 der Rechnung)
    rows: Object.freeze({ flat: 128, corner: 346 }),               // Höhe der Strahlachse beider Szenen
    rowHalf: 100,              // halbe Höhe einer Szene: Dort enden Strahlen, die das Teleskop verfehlen
    drawnRays: 6,              // so viele Strahlen werden gezeichnet
    arrowSpacing: 86, arrowSpeed: 150, arrowSize: 8,               // Pfeilspitzen wandern in Laufrichtung des Lichts
    mirrorColor: '#dfe8f2', glassColor: 'rgba(120, 180, 255, 0.20)', telescopeColor: '#3b4658', telescopeEdge: '#aab6c8',
    outboundAlpha: 0.55,       // ausgesandte Strahlen sind blasser als die, die beim Teleskop ankommen
    grabRadius: 82,            // in diesem Umkreis um seine Mitte lässt sich ein Reflektor mit der Maus anfassen
    missedAlpha: 0.4,          // zurückgeworfene Strahlen, die das Teleskop verfehlen, noch blasser
  }),
});

RR.DEGREE = DEGREE;
})(globalThis.Retroreflector = globalThis.Retroreflector || {});
