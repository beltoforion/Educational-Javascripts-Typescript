// Feste Größen des Applets zur Laserentfernungsmessung zum Mond. Erde, Mond und ihr Abstand sind maßstäblich
// gezeichnet, und die Laserpulse laufen in Echtzeit, also mit Lichtgeschwindigkeit. Nicht maßstäblich ist nur
// die Länge der Pulse: Ein echter Puls ist wenige Zentimeter lang und wäre unsichtbar.
(function (LR) {
'use strict';

LR.VERSION = '1.4.2';

LR.config = Object.freeze({
  // Die Wirklichkeit, in Kilometern und Sekunden
  model: Object.freeze({
    distance: 384400,          // mittlerer Abstand der Mittelpunkte von Erde und Mond
    earthRadius: 6371,
    moonRadius: 1737.4,
    lightSpeed: 299792.458,    // Kilometer je Sekunde
    pause: 0.6,                // so viele Sekunden nach der Rückkehr eines Pulses startet der nächste: Es ist immer
                               // nur einer unterwegs (echte Stationen senden 10 bis 20 je Sekunde)
  }),
  // Auswertung der Echos nach dem Vorbild von Abbildung 7-15 im Apollo 11 Preliminary Science Report (NASA SP-214,
  // S. 172): Zählungen je Zeitfenster um die erwartete Ankunftszeit. Je Puls können mehrere Fenster wachsen.
  // Erreicht der höchste Balken capacity, beginnt mit dem nächsten Puls eine neue Messreihe.
  histogram: Object.freeze({
    channels: 11,              // Zahl der Zeitfenster (im Bericht 12); das Echo wird im mittleren erwartet
    background: 0.25,          // mittlere Zählungen je Fenster und Puls durch gestreutes Sonnenlicht
    signal: 1.6,               // mittlere Zählungen je Puls durch das Echo, nur im mittleren Fenster (Bericht, S. 172:
                               // „an average of 1.6 detectable photoelectrons per shot“)
    capacity: 30,              // so viele Zählungen fasst die feste senkrechte Skala
    seed: 1969,                // Startwert des Zufallsgenerators: jedes Mal derselbe Verlauf
  }),
  // Maße der Zeichnung in logischen Pixeln
  view: Object.freeze({
    width: 960, height: 240,
    labelSize: 12.5,           // Schriftgröße der Beschriftung in logischen Pixeln (üblich im Baukasten: 15)
    earthX: 62, moonX: 902,    // Mittelpunkte von Erde und Mond; ihr Abstand legt den Maßstab fest
    axisY: 112,                // auf dieser Höhe liegen beide Mittelpunkte
    pulseLength: 28,           // gezeichnete Länge eines Pulses (in Wirklichkeit: Zentimeter)
    scaleY: 184,               // Maßlinie mit dem Abstand, unter den Körpern
    // Mitlaufende Laufzeit des Pulses oben links: linker Rand, Höhe und Schriftgröße im Verhältnis zur
    // übrigen Beschriftung
    time: Object.freeze({ left: 24, y: 38, enlarge: 1.7 }),
    // Histogramm der Echos oben rechts: linker und rechter Rand, Höhe der Überschrift, Ober- und Unterkante der
    // Balken, Höhe der Achsenbeschriftung
    histogram: Object.freeze({ left: 620, right: 872, titleY: 14, top: 26, bottom: 86, axisY: 98 }),
    pulseColor: '102, 255, 114',                                   // Farbe des Pulses (rot, grün, blau)
    faintest: 0.22,            // so hell ist der Puls noch, wenn er wieder ankommt (beim Start: 1)
    // Aufblitzen am Mond, wenn der Puls zurückgeworfen wird, und an der Station, wenn er wieder ankommt:
    // Dauer in Sekunden und Radius des Leuchtens in Pixeln
    flash: Object.freeze({ seconds: 0.6, moonRadius: 26, earthRadius: 20 }),
  }),
});
})(globalThis.LunarLaserRanging = globalThis.LunarLaserRanging || {});
