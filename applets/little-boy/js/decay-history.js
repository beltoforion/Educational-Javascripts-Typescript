// Zeichnet auf, wie viele Atome im Lauf der Zeit zerfallen sind; daraus entsteht die Kurve im Diagramm.
//
//   const history = new LittleBoy.DecayHistory(LittleBoy.config);
//   history.record(simulation);       nach jedem Takt
//   history.points()                  →  [[Anteil der Zeitachse 0…1, zerfallene Atome], …]
//   history.stoppedAt                 Zeitpunkt des Anschlags in Sekunden, vorher null
//   history.clear();
(function (LB) {
'use strict';

class DecayHistory {
  constructor(config) {
    this.seconds = config.view.chart.seconds;          // Länge der Zeitachse
    this.clear();
  }

  clear() {
    this.recorded = [];
    this.stoppedAt = null;
  }

  record(sim) {
    this.recorded.push([Math.min(1, sim.time / this.seconds), sim.decayed]);
    if (sim.stopped && this.stoppedAt === null) this.stoppedAt = sim.time;
  }

  points() {
    return this.recorded;
  }
}

LB.DecayHistory = DecayHistory;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
