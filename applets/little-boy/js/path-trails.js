// Die Spuren der Neutronen in der Zeichnung. In der Rechnung besteht ein Neutronenpfad nur einen Takt lang
// (0,02 s); so kurz wäre er kaum zu sehen. Die Zeichnung behält deshalb jede Spur noch kurz und lässt sie
// schwächer werden (der Renderer zeichnet sie dann dünner). An der Rechnung ändert das nichts.
//
//   const trails = new LittleBoy.PathTrails(LittleBoy.config);
//   trails.record(simulation, now);      nach jedem Takt: nimmt dessen Pfade und frische Strahlen der Initiatoren auf
//   count = trails.fill(now);            füllt trails.data: je Spur Anfang, Ende, Radius, Farbe, Stärke (1 … 0)
//   trails.clear();
//
// now ist die Uhr der Zeichnung in Sekunden. Eine Spur hat die volle Stärke, solange ihr Pfad besteht (ein Takt;
// bei den Strahlen der Initiatoren 0,1 s), und verliert sie danach über config.view.path.afterglow Sekunden.
(function (LB) {
'use strict';

const PATH_FLOATS = 8;            // Pfad der Rechnung: Anfang, Ende, Farbe (0 grün, 1 blau), gezeichneter Radius
const TRAIL_FLOATS = 12;          // gemerkte Spur: Anfang, Ende, Radius, Farbe, Beginn, Dauer der vollen Stärke
const OUT_FLOATS = 11;            // für den Renderer: Anfang, Ende, Radius, Farbe, Stärke

class PathTrails {
  constructor(config) {
    this.config = config;
    this.colors = [config.materials.pathGreen.color, config.materials.pathBlue.color];
    this.store = new Float32Array(TRAIL_FLOATS * 512);
    this.data = new Float32Array(OUT_FLOATS * 512);
    this.clear();
  }

  clear() {
    this.stored = 0;
    this.beams = null;
  }

  record(sim, now) {
    const m = this.config.model, paths = sim.paths;
    this._reserve(this.stored + sim.pathCount + sim.beams.length);
    for (let p = 0; p < sim.pathCount; p++) {
      const i = p * PATH_FLOATS;
      this._add(paths, i, paths, i + 3, paths[i + 7], this.colors[paths[i + 6]], now, m.tick);
    }
    // Die Strahlen eines Schauers bestehen mehrere Takte; aufgenommen werden sie einmal, wenn sie entstehen.
    if (sim.beams !== this.beams) {
      this.beams = sim.beams;
      const radius = this.config.assembly.initiators.beamRadius;
      for (const beam of sim.beams) this._add(beam.from, 0, beam.to, 0, radius, this.colors[1], now, m.beamSeconds);
    }
  }

  // Schreibt die noch sichtbaren Spuren nach this.data und vergisst die erloschenen. Liefert ihre Zahl.
  fill(now) {
    const store = this.store, afterglow = this.config.view.path.afterglow;
    if (this.data.length < OUT_FLOATS * this.stored) this.data = new Float32Array(OUT_FLOATS * this.stored * 2);
    const out = this.data;
    let kept = 0;
    for (let t = 0; t < this.stored; t++) {
      const i = t * TRAIL_FLOATS, faded = (now - store[i + 10] - store[i + 11]) / afterglow;
      if (faded >= 1) continue;
      const k = kept * TRAIL_FLOATS, o = kept * OUT_FLOATS;
      if (k !== i) store.copyWithin(k, i, i + TRAIL_FLOATS);
      for (let c = 0; c < 10; c++) out[o + c] = store[k + c];
      out[o + 10] = faded <= 0 ? 1 : (1 - faded) * (1 - faded);
      kept++;
    }
    this.stored = kept;
    return kept;
  }

  _add(from, f, to, t, radius, color, born, hold) {
    const s = this.store, i = this.stored++ * TRAIL_FLOATS;
    s[i] = from[f]; s[i + 1] = from[f + 1]; s[i + 2] = from[f + 2];
    s[i + 3] = to[t]; s[i + 4] = to[t + 1]; s[i + 5] = to[t + 2];
    s[i + 6] = radius;
    s[i + 7] = color[0]; s[i + 8] = color[1]; s[i + 9] = color[2];
    s[i + 10] = born;
    s[i + 11] = hold;
  }

  _reserve(count) {
    if (this.store.length >= TRAIL_FLOATS * count) return;
    const grown = new Float32Array(TRAIL_FLOATS * count * 2);
    grown.set(this.store.subarray(0, TRAIL_FLOATS * this.stored));
    this.store = grown;
  }
}

LB.PathTrails = PathTrails;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
