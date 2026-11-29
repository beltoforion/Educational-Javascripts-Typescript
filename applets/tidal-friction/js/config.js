// Feste Größen des Applets zur Gezeitenreibung. Schema, nicht maßstäblich: Der Mond ist viel zu schwer
// und viel zu nah, die Erde viel zu weich und dreht sich viel zu langsam, damit die Wirkung in wenigen
// Minuten zu sehen ist. Einheiten der Rechnung: Erdradius = 1, Erdmasse = 1, Gravitationskonstante = 1.
(function (TF) {
'use strict';

TF.VERSION = '2.1.1';

TF.config = Object.freeze({
  // Abgestimmt, damit die Wirkung in wenigen Minuten zu sehen ist: Bei 2,5 Drehungen je Umlauf eilt der
  // Flutberg rund 12° voraus, und in 24 Umläufen fällt die Drehung um gut ein Fünftel, während der Mond um
  // ein Dreizehntel wegrückt. Die Federn müssen dabei deutlich schneller schwingen, als die Gezeiten an der Erde
  // ziehen, sonst kippt der Flutberg in die falsche Richtung; das begrenzt, wie weich die Erde sein darf.
  model: Object.freeze({
    rings: 7,                  // Ringe des Netzes um den Mittelpunkt
    sectors: 7,                // Punkte des innersten Rings; Ring j trägt sectors·j. Zusammen 197 Punkte.
    stiffness: 0.22,           // Federhärte
    damping: 0.33,             // Dämpfer entlang jeder Feder
    moonMass: 0.6,             // in Erdmassen (wirklich: 0,0123)
    moonDistance: 4,           // in Erdradien (wirklich: rund 60)
    softening: 0.05,           // glättet die Anziehung, falls der Mond die Erde berührt
    dt: 0.005,                 // Zeitschritt; TidalModel.stability() soll damit unter 2 bleiben
    spin: 2.5,                 // Drehungen der Erde je Mondumlauf zu Beginn (wirklich: rund 27)
  }),
  timing: Object.freeze({
    orbitSeconds: 6,           // so lange dauert der erste Mondumlauf auf dem Schirm
    settleOrbits: 1,           // so lange schwingt sich das Netz ein, bevor das Diagramm beginnt
    orbitsShown: 24,           // so viele Umläufe fasst das Diagramm; danach beginnt es neu, die Rechnung läuft weiter
    samplesPerOrbit: 40,       // Messpunkte je Umlauf für das Diagramm
    maxStepsPerFrame: 150,     // schwache Geräte rechnen dann langsamer statt zu ruckeln
    crashDistance: 1.5,        // kommt der Mond der Erdmitte so nahe, beginnt alles neu
    farthestDistance: 4.9,     // ebenso, wenn er sich so weit entfernt hat (er verließe sonst das Bild)
  }),
  // Regler für die Tageslänge: Bereich in Erddrehungen je Mondumlauf (angezeigt wird der Kehrwert, die
  // Tageslänge in Mondumläufen: 0,33 bis 3,33)
  spinRange: Object.freeze({ min: 0.3, max: 3, step: 0.1 }),
  // Maße der Zeichnung in logischen Pixeln. Das Bild hat das Seitenverhältnis 16:9: links die Szene, rechts
  // daneben das Diagramm mit seiner Legende. Die Knöpfe für die Kamera liegen unten rechts in der Szene.
  view: Object.freeze({
    width: 960, height: 540,
    labelSize: 12.5,           // Schriftgröße der Beschriftung in logischen Pixeln (üblich im Baukasten: 15)
    scene: Object.freeze({ left: 0, top: 0, right: 612, bottom: 540 }),
    chart: Object.freeze({ left: 652, right: 898, top: 30, bottom: 332 }),
    legend: Object.freeze({ x: 672, y: 370, step: 26 }),           // Namen der Kurven untereinander, ihre Farbstriche bündig ab x
    toggleY: 40,               // Höhe des Knopfes zum Umschalten des Diagramms (seine Mitte), oben am rechten Rand
    motionRange: Object.freeze({ min: 0.7, max: 1.4 }),            // Tageslänge und Abstand im Verhältnis zum Beginn
    energyRange: Object.freeze({ min: -0.6, max: 0.6 }),           // in Rotationsenergien der Erde bei 2,5 Drehungen je Umlauf
    centreX: 306, centreY: 270,                                    // Bildmitte der Szene
    // Drei Standorte der Kamera, jeder genau über seinem Körper (er steht in der Bildmitte). centre: über dem
    // gemeinsamen Schwerpunkt. earth: über der Erdmitte, zeigt Erde und Flutberg groß (der Mond ist dann
    // außerhalb des Bildes, ein Pfeil am Rand zeigt zu ihm). moon: über der Mondmitte; der Maßstab ist so
    // klein, dass die Bahn der Erde um den Mond ins Bild passt. scale: Pixel je Erdradius.
    // rotations: wie sich die Kamera an diesem Standort drehen kann, die erste Möglichkeit gilt zu Beginn.
    // 'none': gar nicht (die Sterne stehen still). 'orbit': mit dem Mondumlauf, also mit dem System Erde–Mond
    // (Erde und Mond stehen still, der Mond genau rechts oder links der Erde, der Flutberg zeigt in eine feste
    // Richtung). 'earth': mit der Erddrehung
    // (das Netz steht still, der Flutberg läuft hindurch).
    cameras: Object.freeze({
      centre: Object.freeze({ scale: 84, rotations: Object.freeze(['none', 'orbit']) }),
      earth: Object.freeze({ scale: 157, rotations: Object.freeze(['earth', 'orbit']) }),
      moon: Object.freeze({ scale: 44, rotations: Object.freeze(['none', 'orbit']) }),
    }),
    // Sternenhimmel hinter der Szene: zeigt, ob und wie schnell sich die Kamera dreht (siehe sky.js)
    sky: Object.freeze({
      count: 150, seed: 7,
      minRadius: 0.6, maxRadius: 1.5,                              // Sterne in Pixeln
      minAlpha: 0.25, maxAlpha: 0.8, color: '#dbe7ff',
      exposure: 0.06,          // Strichspur: der Weg des Sterns in so vielen Sekunden Bildschirmzeit
      longestTrail: 0.8,       // längste Strichspur als Winkel um die Bildmitte (Bogenmaß)
    }),
    // Spur des umlaufenden Körpers: so viele Punkte im Abstand von spacing Pixeln (zusammen knapp drei Umläufe
    // über dem Schwerpunkt). Sie wird zum alten Ende hin dunkler, bis auf den Anteil faintest der Helligkeit;
    // piece: so viele Punkte je gleich hell gezeichnetem Stück.
    trail: Object.freeze({ points: 780, spacing: 4, faintest: 0.1, piece: 12 }),
    barycentreSize: 10.1,      // Marke des gemeinsamen Schwerpunkts
    barycentreLabelFrom: 70,   // der Name steht an der Marke, wenn sie so viele Pixel von der Erdmitte entfernt ist
    // Unten links in der Szene liegen die Knöpfe zum Anhalten und für das Vollbild (so breit, so hoch), unten
    // rechts die beiden Zeilen der Kameraknöpfe: Beschriftungen weichen ihnen aus.
    cornerButtons: Object.freeze({ width: 122, height: 70 }),
    cameraButtons: Object.freeze({ width: 166, height: 120 }),
    exaggeration: 15,          // so vielfach ist die Verformung der Erde überhöht gezeichnet (gerechnet: rund 0,7 %)
    moonRadius: 0.27,          // in Erdradien
    alignedBelow: 1.5 * Math.PI / 180,                             // kleinerer Winkel gilt als "zeigt zum Mond"
    forceScale: 5e6,           // Pixel je Krafteinheit: Pfeil am Mond
    torqueScale: 1.4e4,        // Bogenmaß je Drehmomenteinheit: Bogenpfeil an der Erde
    // Anteil, um den Winkel und Pfeile je Bild dem neuen Wert folgen
    smoothing: Object.freeze({ lead: 0.1, force: 0.04, torque: 0.04 }),
    cameraSeconds: 1.8,        // so lange dauert die Fahrt der Kamera zu einem neuen Standort
    bodyColor: '#0d1b2b', springColor: '#5d86ad', pointColor: '#cfe6ff', rimColor: '#a9d4ff',
    // Bild der echten Erde unter dem Netz, von oben auf die Bahnebene gesehen (siehe globe.js).
    globe: Object.freeze({
      size: 320,                           // Kantenlänge des berechneten Bildes in Bildpunkten
      tilt: 23.5 * Math.PI / 180,          // Neigung der Erdachse gegen die Senkrechte der Bahnebene
      lean: 90 * Math.PI / 180,            // Richtung, in die der Nordpol versetzt ist (bei ruhender Kamera: nach oben)
      shade: 0.5,                          // Abdunklung zum Rand hin (0: keine)
      netAlpha: 0.45,                      // so deutlich bleiben Federn und Punkte des Netzes über dem Bild
    }),
    roundColor: '#ffffff',     // gestrichelter Kreis über der Erde: ihre Gestalt ohne Flutberg
    moonLineColor: '#ffffff',  // gestrichelte Linie von der Erdmitte zum Mond
    moonLineWidth: 0.7,        // ihre Strichstärke
    guideWidth: 1.2,           // Strichstärke der übrigen Hilfslinien über der Erde: Kreis und Achse des Flutbergs
  }),
});
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
