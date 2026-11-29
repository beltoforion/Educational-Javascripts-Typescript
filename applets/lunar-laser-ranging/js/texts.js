// Die eigenen Texte des Applets, deutsch und englisch; die gemeinsamen stehen im Baukasten (ExoKit.texts).
(function (LR) {
'use strict';

const TEXTS = {
  de: {
    earth: 'Erde', moon: 'Mond',
    distance: 'mittlerer Abstand', kilometres: 'km', seconds: 's',
    travelTime: 'Laufzeit',
    echoes: 'Echos nach {n} {s}', pulseOne: 'Puls', pulseMany: 'Pulsen',
    arrival: 'Ankunftszeit',
    hint: 'Erde, Mond und Abstand maßstäblich, der Puls in Echtzeit; nur seine Länge ist stark überzeichnet.',
    aria: 'Erde und Mond maßstäblich nebeneinander: Die Erde ist eine kleine Scheibe am linken Rand, der Mond ein ' +
          'Punkt am rechten, dazwischen liegen rund dreißig Erddurchmesser. Von der Erde läuft ein kurzer grüner ' +
          'Laserpuls in Echtzeit zum Mond und nach der Spiegelung an seinen Startpunkt zurück; dabei wird er ' +
          'immer dunkler. Für eine Strecke braucht er gut 1,25 Sekunden, für Hin- und Rückweg rund 2,5 Sekunden. ' +
          'Danach startet der nächste Puls. Oben rechts zählt ein Histogramm die zurückgekehrten Photonen in ' +
          'kurzen Zeitfenstern um die erwartete Ankunftszeit: Gestreutes Sonnenlicht füllt alle Fenster gleichmäßig, ' +
          'das Echo nur das mittlere, das mit jedem Puls deutlicher herausragt.',
  },
  en: {
    earth: 'Earth', moon: 'Moon',
    distance: 'mean distance', kilometres: 'km', seconds: 's',
    travelTime: 'Travel time',
    echoes: 'Echoes after {n} {s}', pulseOne: 'pulse', pulseMany: 'pulses',
    arrival: 'Arrival time',
    hint: 'Earth, Moon and distance to scale, the pulse in real time; only its length is greatly exaggerated.',
    aria: 'Earth and Moon side by side, to scale: Earth is a small disc at the left edge, the Moon a dot at the right, ' +
          'with about thirty Earth diameters in between. A short green laser pulse travels from Earth to the Moon in ' +
          'real time and, after reflection, back to where it started, growing ever dimmer. One way takes a little over ' +
          '1.25 seconds, the round trip about 2.5 seconds. Then the next pulse starts. At the top right a histogram ' +
          'counts the returning photons in short time windows around the expected arrival time: scattered sunlight ' +
          'fills all windows evenly, the echo only the middle one, which stands out more clearly with every pulse.',
  },
};

LR.texts = function (lang) {
  return ExoKit.texts(lang, TEXTS);
};
})(globalThis.LunarLaserRanging = globalThis.LunarLaserRanging || {});
