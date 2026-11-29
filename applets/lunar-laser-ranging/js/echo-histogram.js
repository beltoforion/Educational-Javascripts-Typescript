// Die Auswertung der Echos, nach dem Vorbild von Abbildung 7-15 im Apollo 11 Preliminary Science Report (NASA
// SP-214, 1969, S. 172): Der Empfänger zählt die zurückkehrenden Photonen in mehreren kurzen Zeitfenstern um die
// erwartete Ankunftszeit. Gestreutes Sonnenlicht trifft zufällig alle Fenster, das Echo des Reflektors nur das
// mittlere. Ein einzelner Puls sagt wenig, doch mit jedem weiteren
// hebt sich der mittlere Balken deutlicher vom Untergrund ab. Kennt keine Zeichnung.
(function (LR) {
'use strict';

// Kleiner Zufallsgenerator mit festem Startwert (mulberry32): Jeder Aufruf des Applets zeigt denselben Verlauf.
function seeded(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Zufällige Anzahl von Ereignissen bei gegebenem Mittelwert (Poisson-Verteilung, Verfahren nach Knuth)
function poisson(mean, random) {
  const limit = Math.exp(-mean);
  let count = 0, product = random();
  while (product > limit) { count++; product *= random(); }
  return count;
}

class EchoHistogram {
  // settings: LR.config.histogram; random: Funktion → Zahl in [0, 1), ohne Angabe der feste Generator
  constructor(settings, random) {
    this.settings = settings;
    this.random = random || seeded(settings.seed);
    this.counts = new Array(settings.channels).fill(0);
    this.middle = (settings.channels - 1) / 2;                    // in diesem Fenster wird das Echo erwartet
    this.last = new Array(settings.channels).fill(0);              // was der jüngste Puls beigetragen hat
    this.shots = 0;                                               // Pulse der laufenden Messreihe
    this.total = 0;                                               // Pulse insgesamt
  }

  // Ein Puls ist zurückgekehrt: zufälliger Untergrund in allen Fenstern, dazu das Echo im mittleren
  record() {
    const s = this.settings;
    if (this.peak >= s.capacity) { this.counts.fill(0); this.shots = 0; }   // Skala voll: neue Messreihe
    for (let i = 0; i < this.counts.length; i++) {
      this.last[i] = poisson(s.background, this.random) + (i === this.middle ? poisson(s.signal, this.random) : 0);
      this.counts[i] += this.last[i];
    }
    this.shots++;
    this.total++;
  }

  // Bringt das Histogramm auf den Stand nach so vielen zurückgekehrten Pulsen
  catchUp(shots) {
    while (this.total < shots) this.record();
  }

  // Größte Zahl in einem Fenster
  get peak() {
    return Math.max(...this.counts);
  }
}

LR.EchoHistogram = EchoHistogram;
})(globalThis.LunarLaserRanging = globalThis.LunarLaserRanging || {});
