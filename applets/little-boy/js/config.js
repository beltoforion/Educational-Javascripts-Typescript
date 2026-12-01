// Feste Größen des Applets „Little Boy“. Die Zahlen stammen aus dem Unity-Projekt, dessen Port dieses Applet
// ist: aus der Szene ChainReaction.unity, den Prefabs Atom und Initiator, den Materialien und den Skripten.
// Bewusst anders als dort sind seit Version 1.3.0 der Außenradius des Projektils, der Radius des Rohrs und der
// Abstand der Atome (die Bombe verpuffte mit den Zahlen des Originals meist), seit 1.4.0 auch ihre Anordnung:
// gleichmäßig im Raum verteilt statt aus einem kubischen Gitter geschnitten (atom-lattice.js), seit 1.5.0 ihre Größe,
// seit 1.7.0 die Wertung (Schwellen und Wartezeit), seit 1.10.0 ihre Zahl (rund 8000 statt rund 2000).
// Koordinaten wie in Unity: x nach rechts, y nach oben, z nach vorn (linkshändig), Längen in Unity-Einheiten.
// Die Kanone liegt entlang z: Das Projektil startet bei großem z und fliegt in Richtung −z auf das Ziel.
// Alle Lagen sind Weltkoordinaten; das Objekt „LittleBoy“ der Szene (bei y = 2) ist schon eingerechnet.
(function (LB) {
'use strict';

LB.VERSION = '1.11.0';

function deepFreeze(value) {
  if (value && typeof value === 'object' && !ArrayBuffer.isView(value)) Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
}

// Durchmesser eines Atoms. Im Original 0,08 (_atomSize) bei einem Abstand von 0,3. Hier steht er im selben
// Verhältnis zum Abstand der Atome wie seit Version 1.6.0 (damals 0,066 bei 0,25). Wie viele Atome ein Zerfall
// trifft, hängt an Atomgröße und Trefferzugabe (model.hitMargin) zusammen; beide gehören zur Anordnung der
// Atome in atom-lattice.js.
const ATOM_SIZE = 0.042;

// Außenradius des Projektils. Bei Little Boy standen Projektil und Ziel im Massenverhältnis 60 : 40 (38,5 kg
// und 25,6 kg von 64 kg); bei gleicher Länge und einem Zielradius von 1 ergibt das √2,5 ≈ 1,58. Das Original
// rechnete mit 2 (Verhältnis 76 : 24); in der Szene stand _massRatio 0,6, aber kein Skript las den Wert.
const PROJECTILE_OUTER = 1.58;

// Die Zylinder der Szene sind um 120° um (1, 1, 1) gedreht: Ihr x zeigt nach Welt-y, ihr y (die Achse) nach
// Welt-z, ihr z nach Welt-x. Der Anschlag ist so dick wie das Projektil (im Original Maßstab 4; 0,6; 4, also
// Radius 2 wie das Projektil dort); mit dem schlankeren Projektil ist auch er schlanker. Die Initiatoren sind
// Kinder des Anschlags: Ihre Orte sind in dessen Maßstab angegeben und rücken mit ihm zur Achse, vor die Wand
// des Projektils. Ein Ort im Anschlag liegt deshalb hier:
const PLUG = [0.049200453, -0.3082268, -3.0925138];
const PLUG_HALF = 0.6;
const inPlug = ([x, y, z]) => [PLUG[0] + 2 * PROJECTILE_OUTER * z, PLUG[1] + 2 * PROJECTILE_OUTER * x, PLUG[2] + PLUG_HALF * y];

LB.config = deepFreeze({
  // Die Rechnung
  model: {
    atomSize: ATOM_SIZE,        // Durchmesser eines Atoms (siehe oben)
    // Abstand der Atome (ein Atom je atomDist³). Im Original 0,3 (_atomDist), von 1.3.0 bis 1.9.0 0,25 (rund 2000
    // Atome). Mit 0,1575 sind es viermal so viele, 4813 im Projektil und 3216 im Ziel. Bei gleicher Rate je Atom
    // fallen damit beim Einschieben viermal so viele spontane Zerfälle an, die zünden können, während der Anteil,
    // der schon im freien Flug zerfällt, gleich bleibt: Die Bombe zündet ohne Initiatoren verlässlicher, und der
    // Regler kann niedriger stehen (decay).
    atomDist: 0.1575,
    neutronPathLength: 3,       // halbe Länge eines Neutronenpfads (_neutronPathLength); der Pfad ist 6 lang
    impulse: -2,                // Stoß auf das Projektil der Masse 1 (_forceProjectile): 2 Einheiten je Sekunde nach −z
    tick: 0.02,                 // Dauer eines Takts: der feste Zeitschritt der Unity-Physik
    // So lange nach dem Anschlag wird gewertet. Im Original 1 s (GameController.Update). Die überkritische Masse
    // bliebe nicht liegen: Zündet sie nicht beim Einschieben oder gleich danach, zerlegt sich die Bombe beim
    // Anschlag. Die Zeit reicht gerade für die Kettenreaktion, die die Initiatoren auslösen: Der letzte Zerfall
    // fällt meist 0,46 s nach dem Anschlag an, in 95 von 100 Läufen vor 0,56 s (test/outcome.test.js).
    scoreDelay: 0.7,
    beamSeconds: 0.1,           // so lange strahlen die Initiatoren (InitiatorController.FireNeutrons)
    // Trefferzugabe: Ein Neutronenpfad trifft ein Atom, wenn er dessen Kugel näher kommt als diesen Abstand. 0
    // hieße echte Berührung der Körper. Im Original meldete die Unity-Physik eine Berührung schon innerhalb des
    // Kontaktabstands; dem entsprach hier bis 1.9.0 der Wert 0,02 (gegen den Build des Originals geprüft).
    // Mit dem Abstand der Atome schrumpft auch der Abstand, in dem ein Pfad trifft, und zwar stärker als die
    // Atome selbst. Der Wert ist so abgestimmt, dass jedes Teil für sich so weit unterkritisch bleibt wie zuvor:
    // Ein Zerfall trifft im Ziel im Mittel 0,90 weitere Atome, im Projektil 0,79, zusammengeschoben 1,37 (aus je
    // 60 000 Zerfällen; in 1.9.0 waren es 0,91, 0,80 und 1,41). Geprüft in test/criticality.test.js.
    hitMargin: 0.0045,
    // Der Pfad eines Atoms ist als Körper viel dünner als gezeichnet: Radius 0,05 statt 0,5 der eigenen Breite.
    pathWidth: 0.2,             // Breite eines Pfads, bezogen auf die Größe seines Atoms (AtomController.Start)
    pathColliderRadius: 0.05,   // Radius des Kapselkörpers in eigenen Einheiten (Prefab Atom)
    pathDrawnRadius: 0.5,       // Radius des gezeichneten Zylinders in eigenen Einheiten
    // Spontane Spaltung: Der Regler hat 100 Stufen; Stufe s > 0 heißt p = 10^(lg min + s · (lg max − lg min) / 100)
    // je Atom und Sekunde, Stufe 0 schaltet sie ab (GameController.SetScaledDecayProb). Das Original reichte von
    // 0,1 bis 10 %/s und stand anfangs auf 0,16 %/s. Hier reicht der Regler von 0,001 bis 1 %/s und steht anfangs
    // auf Stufe 49, rund 0,03 %/s (Vorgabe des Users). Bei rund 8000 Atomen sind das 2,4 spontane Zerfälle je
    // Sekunde: Ohne Initiatoren zündet die Bombe damit in etwa sieben von zehn Läufen, ab 0,1 %/s in neun von
    // zehn, am unteren Ende kaum je (test/outcome.test.js). Mit Initiatoren zündet sie immer.
    decay: { min: 0.00001, max: 0.01, steps: 100, start: 49 },
    // Wertung nach dem Anteil zerfallener Atome in Prozent. Im Original 30 und 60 (GameController.ShowScore).
    // Sind die Teile für sich unterkritisch, zerfällt zusammengeschoben nur etwa die Hälfte der Atome; 60 % sind
    // dann nicht erreichbar. Die Läufe fallen in zwei Gruppen: Die Masse zündet nicht (unter 20 %) oder sie
    // zündet (meist 35 bis 55 %); dazwischen liegen die Läufe, in denen zu früh zu viel zerfallen ist.
    verdict: { failedBelow: 20, fizzledBelow: 30 },
  },

  // Die Teile der Kanone
  assembly: {
    // Hohlzylinder, der fliegt. atomScale: die Größe, die AtomController als „Atomgröße“ liest (der eigene
    // Maßstab des Atoms unter dem Zylinder; der hatte im Original den Maßstab 4, beim Ziel 2) und aus der die
    // Breite seiner Pfade folgt.
    // Sein Körper für den Anschlag ist ein Quader um den Zylinder.
    projectile: { start: [0.049200058, -0.3082266, 10.55], outer: PROJECTILE_OUTER, inner: 1, length: 4, atomScale: ATOM_SIZE / 4,
                  shellRadius: PROJECTILE_OUTER, shellHalf: 2, triggerHalf: [PROJECTILE_OUTER, PROJECTILE_OUTER, 2] },
    // Vollzylinder, der ruht (Maßstab 2; 2; 2)
    target: { position: [0, -0.3, -0.5], outer: 1, inner: 0, length: 4, atomScale: ATOM_SIZE / 2, shellRadius: 1, shellHalf: 2 },
    // Das Rohr umschließt das Projektil knapp (im Original Radius 2,005 um das Projektil mit Radius 2)
    gunTube: { position: [0.04919988, -0.3082266, 4.49], radius: PROJECTILE_OUTER + 0.005, half: 8.1 },
    rod: { position: [0.04919988, -0.3082266, -2.71], radius: 0.1, half: 4.2 },          // dünner Stab in der Achse
    // Anschlag hinter dem Ziel; als Körper ein Quader
    plug: { position: PLUG, radius: PROJECTILE_OUTER, half: PLUG_HALF, boxHalf: [PROJECTILE_OUTER, PROJECTILE_OUTER, PLUG_HALF] },
    // Vier flache Scheiben auf der Stirnfläche des Anschlags. Ihr Körper ist eine Kapsel, die wegen der
    // geringen Höhe zur Kugel wird. Der erste sitzt in der Szene 0,1 neben seinem Platz.
    initiators: {
      positions: [
        inPlug([-0.025000036, 1.0333331, -0.375]),
        inPlug([0, 1.0333331, 0.375]),
        inPlug([-0.37500006, 1.0333331, 0]),
        inPlug([0.37500012, 1.0333331, 0]),
      ],
      radius: 0.1, half: 0.02, colliderRadius: 0.1,
      rings: 3, perRing: 18,     // Strahlen je Initiator (InitiatorController)
      ringStep: 22,              // Grad zwischen den Ringen: 90 / (rings + 1), im Original ganzzahlig geteilt
      beamStep: 20,              // Grad zwischen den Strahlen eines Rings: 360 / perRing
      beamRadius: 0.008,         // gezeichnet und als Körper gleich dick
    },
    // Die Hülle: Rumpfradius, Lage der Nasenspitze und der Achse der alten Hülle des Originals. Das Werkzeug
    // tools/convert-casing.mjs bringt das neue Modell auf diese Maße.
    casing: { bodyRadius: 3.9, noseZ: -6.23, axis: [0, -0.2] },
  },

  // Materialien: Farbe und Deckkraft aus den .mat-Dateien; alle mit Glätte 0,5 und nichtmetallisch
  materials: {
    atom: { color: [1, 0, 0] },
    pathGreen: { color: [0, 1, 0.1782589] },                         // erster Pfad eines Atoms
    pathBlue: { color: [0.06132078, 0.12034206, 1] },                // zweiter Pfad und die Strahlen der Initiatoren
    initiator: { color: [0.1509434, 0.08330367, 0.08330367] },
    plug: { color: [1, 1, 1] },                                      // Unitys Standardmaterial
    gunTube: { color: [0, 0, 0], alpha: 0.11764706 },                // Rohr und Stab
    shell: { color: [1, 0, 0], alpha: 0.1254902 },                   // Zylinder um Projektil und Ziel
    casing: { color: [0, 0.1792453, 0.01396717], alpha: 0.20784314 },
  },

  // Zwei Richtungslichter (Drehung als Quaternion x, y, z, w; sie leuchten entlang ihrer z-Achse). Mehr Licht
  // gibt es nicht: Himmelslicht und Spiegelung des Himmels hat Unity für diese Szene nie berechnet, im Build des
  // Originals fehlen sie. Flächen, die von beiden Lichtern abgewandt sind, sind schwarz.
  lights: [
    { rotation: [0.40821788, -0.23456968, 0.10938163, 0.8754261], color: [1, 0.95686275, 0.8392157], intensity: 1 },
    { rotation: [0.9109979, -0.25746956, -0.22725241, 0.22836077], color: [1, 1, 1], intensity: 1 },
  ],

  // Hauptkamera der Szene
  camera: {
    position: [20.4, 10.4, 2.72],
    rotation: [0.17433946, -0.59114385, 0.13277021, 0.77622604],
    fov: 56, near: 0.3, far: 1000,
    background: [0, 0.10195668, 0.18867922],
    pivot: [0.04919988, -0.3082266, 4.49],     // um die Mitte des Kanonenrohrs dreht die Maus
    zoom: { nearest: 0.35, farthest: 2.5 },    // Grenzen des Abstands, bezogen auf die Startlage
    pitchLimit: 85,                            // so weit lässt sich über und unter die Kanone schwenken (Grad)
  },

  // Die Zeichnung
  view: {
    width: 960, height: 540, labelSize: 12.5,
    maxTicksPerFrame: 5,         // mehr Takte holt ein Bild nicht nach (langsamer Rechner, verdecktes Fenster)
    cylinderSegments: 64,
    sphereRings: 8, sphereSegments: 12,
    // Neutronenspuren. Im Original waren die Pfade haardünn und nur ein Bild lang zu sehen. Hier sind sie
    // Körper der Szene wie dort (beleuchtet, von Anschlag und Atomen verdeckt, hinter Rohr und Hülle gedämpft),
    // aber mindestens minWidth breit (in Pixeln der 960 breiten Zeichnung), mit etwas Eigenleuchten (emission:
    // Anteil ihrer Farbe, der unabhängig vom Licht dazukommt), und sie bleiben nach ihrem Takt noch afterglow
    // Sekunden stehen und werden dabei dünner.
    path: { minWidth: 1.0, afterglow: 0.3, emission: 0.5 },
    turnSpeed: 0.3,              // Grad Drehung je Pixel Mausweg
    zoomSpeed: 0.0015,           // Abstand wächst je Einheit des Mausrads um diesen Bruchteil (exponentiell)
    // Diagramm der zerfallenen Atome über der Zeit, klein oben rechts im Bild: Fläche zwischen den Achsen, Länge
    // der Zeitachse in Sekunden (ein Lauf dauert gut 6 s: Flug und Wartezeit bis zur Wertung), Abstand der
    // Skalenwerte in Sekunden und in Prozent aller Atome. Rechts neben der Fläche stehen die Bereiche der
    // Wertung. Wird das Bild kleiner dargestellt als minScale, entfällt das Diagramm (Handy im Hochformat).
    // labelSize: Schriftgröße, kleiner als die der übrigen Beschriftung. background, border: das Feld hinter dem
    // Diagramm, halb durchsichtig, damit das Modell dahinter zu ahnen bleibt.
    // zones: Flächenfarben der drei Bereiche der Wertung von unten nach oben. Die Bereiche sind eine Rangfolge,
    // deshalb ein Farbton in steigender Deckkraft, und nur ein Hauch davon, damit die Kurve das Bild bestimmt.
    chart: {
      rect: { left: 673, right: 843, top: 30, bottom: 116 }, seconds: 6.5, secondStep: 2, percentStep: 20, minScale: 0.55,
      labelSize: 11,
      background: 'rgba(16, 16, 24, 0.5)', border: 'rgba(255, 255, 255, 0.2)',
      zones: ['rgba(79, 180, 255, 0.06)', 'rgba(79, 180, 255, 0.13)', 'rgba(79, 180, 255, 0.22)'],
    },
    // Beschriftung der Baugruppen (part-labels.js): Versatz des Namens gegenüber der Spitze seiner Hinweislinie,
    // in Einheiten der Zeichnung (x nach rechts, y nach unten). Gewählt für die Ausgangsansicht: Dort stehen die
    // Namen frei neben Titel, Diagramm und Bedienfeld und kommen einander auch im Flug des Projektils nicht in
    // die Quere (test/labels.test.js). Läuft eine Linie waagerecht höchstens upright weit, steht der Name mittig
    // über oder unter ihrem Ende, sonst seitlich daneben. show: Die Beschriftung ist anfangs eingeschaltet. Wird
    // das Bild kleiner dargestellt als minScale, entfällt sie wie das Diagramm.
    labels: {
      show: true,
      minScale: 0.55,
      offsets: { casing: [-71, -60], plug: [-118, 83], initiators: [-8, -165], target: [81, -162], gunTube: [34, -141], projectile: [62, -85] },
      upright: 20,
    },
    // Kantenglättung: Abtastungen je Bildpunkt (das Original lief mit 2)
    samples: 4,
  },
});
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
