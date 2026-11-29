// Die Rechnung: Laserpulse, die von der Erdoberfläche zur Mondoberfläche laufen, dort zurückgeworfen werden und
// am Startpunkt wieder ankommen. Es ist immer nur einer unterwegs: Der nächste startet kurz nach der Rückkehr
// des vorigen. Rechnet in Kilometern und Sekunden; kennt keine Zeichnung.
(function (LR) {
'use strict';

class PulseTrain {
  // settings: LR.config.model
  constructor(settings) {
    this.settings = settings;
    // Weg des Lichts: von der Erdoberfläche bis zur Mondoberfläche, auf der Linie der Mittelpunkte
    this.path = settings.distance - settings.earthRadius - settings.moonRadius;
    this.oneWay = this.path / settings.lightSpeed;                  // Sekunden für eine Strecke
    this.roundTrip = 2 * this.oneWay;
    this.interval = this.roundTrip + settings.pause;                // Sekunden von einem Start zum nächsten
  }

  // Der Puls, der zur Zeit time (Sekunden seit dem ersten Start) unterwegs ist, oder null in der Pause zwischen
  // Rückkehr und nächstem Start. { number, age, returning, along }: laufende Nummer, Sekunden seit dem Start,
  // ob er schon zurückgeworfen wurde, und sein Ort als Anteil des Weges (0: Erdoberfläche, 1: Mondoberfläche).
  pulse(time) {
    if (time < 0) return null;
    const number = Math.floor(time / this.interval), age = time - number * this.interval;
    if (age >= this.roundTrip) return null;
    const returning = age >= this.oneWay;
    return { number, age, returning, along: returning ? 2 - age / this.oneWay : age / this.oneWay };
  }

  // Wie viele Pulse bis zur Zeit time wieder an der Erde angekommen sind
  received(time) {
    return time < this.roundTrip ? 0 : Math.floor((time - this.roundTrip) / this.interval) + 1;
  }

  // Wie lange das jüngste Ereignis der genannten Art zurückliegt (Sekunden), oder Infinity, wenn es noch keines gab:
  // 'reflected' ein Puls wurde am Mond zurückgeworfen, 'received' ein Puls kam wieder an der Erde an
  since(event, time) {
    const delay = event === 'reflected' ? this.oneWay : this.roundTrip, elapsed = time - delay;
    return elapsed < 0 ? Infinity : elapsed - Math.floor(elapsed / this.interval) * this.interval;
  }
}

LR.PulseTrain = PulseTrain;
})(globalThis.LunarLaserRanging = globalThis.LunarLaserRanging || {});
