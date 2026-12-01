// Suchgitter über die Atome eines Zylinders: nennt schnell die Atome in der Nähe einer Strecke, damit die
// Rechnung nicht jeden Neutronenpfad gegen jedes Atom prüfen muss. An den Treffern ändert es nichts.
//
//   const grid = new LittleBoy.AtomGrid(points, cell);          points: x, y, z je Atom; cell: Kantenlänge eines Fachs
//   const count = grid.near(ax, ay, az, bx, by, bz, reach);     Strecke von a nach b, im Bezugssystem der Atome
//   grid.found[0 … count − 1]                                   Nummern der Atome, jede höchstens einmal
//
// Der Raum um die Atome ist in würfelförmige Fächer geteilt, jedes Atom liegt in genau einem. near geht die
// Strecke in Schritten von einer Fachlänge ab und nennt die Atome aller Fächer, die ein Schritt samt dem Abstand
// reach berührt. Darunter ist jedes Atom, dessen Mitte der Strecke näher als reach ist, und einige mehr: Die
// genaue Prüfung bleibt Sache des Aufrufers.
(function (LB) {
'use strict';

const SLACK = 1e-6;            // Zugabe gegen Rundung, damit kein Atom an einer Fachgrenze verloren geht

class AtomGrid {
  constructor(points, cell) {
    const count = points.length / 3;
    this.cell = cell;
    this.min = [Infinity, Infinity, Infinity];
    this.max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < points.length; i++) {
      this.min[i % 3] = Math.min(this.min[i % 3], points[i]);
      this.max[i % 3] = Math.max(this.max[i % 3], points[i]);
    }
    this.size = this.min.map((lo, axis) => Math.floor((this.max[axis] - lo) / cell) + 1);

    // Die Atome nach Fächern geordnet: Fach c hält items[start[c] … start[c + 1] − 1]
    const cells = this.size[0] * this.size[1] * this.size[2], cellOf = new Uint32Array(count);
    this.start = new Uint32Array(cells + 1);
    for (let i = 0; i < count; i++) {
      cellOf[i] = this._cell(this._index(points[3 * i], 0), this._index(points[3 * i + 1], 1), this._index(points[3 * i + 2], 2));
      this.start[cellOf[i] + 1]++;
    }
    for (let c = 0; c < cells; c++) this.start[c + 1] += this.start[c];
    this.items = new Uint32Array(count);
    const next = this.start.slice(0, cells);
    for (let i = 0; i < count; i++) this.items[next[cellOf[i]]++] = i;

    this.found = new Uint32Array(count);
    this._seen = new Uint32Array(cells);       // Nummer der Suche, die das Fach zuletzt besucht hat
    this._search = 0;
  }

  near(ax, ay, az, bx, by, bz, reach) {
    const pad = reach + SLACK, dx = bx - ax, dy = by - ay, dz = bz - az;
    // Nur das Stück der Strecke zählt, das im Quader der Atome (samt Abstand) liegt
    const span = this._clip(ax, dx, 0, pad, this._clip(ay, dy, 1, pad, this._clip(az, dz, 2, pad, [0, 1])));
    if (!span) return 0;
    const [from, to] = span, steps = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) * (to - from) / this.cell));
    const start = this.start, items = this.items, found = this.found, seen = this._seen, search = this._nextSearch();
    let count = 0, px = ax + from * dx, py = ay + from * dy, pz = az + from * dz;
    for (let step = 1; step <= steps; step++) {
      const t = from + (to - from) * step / steps, qx = ax + t * dx, qy = ay + t * dy, qz = az + t * dz;
      const x0 = this._index(Math.min(px, qx) - pad, 0), x1 = this._index(Math.max(px, qx) + pad, 0);
      const y0 = this._index(Math.min(py, qy) - pad, 1), y1 = this._index(Math.max(py, qy) + pad, 1);
      const z0 = this._index(Math.min(pz, qz) - pad, 2), z1 = this._index(Math.max(pz, qz) + pad, 2);
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const c = this._cell(x, y, z);
        if (seen[c] === search) continue;
        seen[c] = search;
        for (let k = start[c], end = start[c + 1]; k < end; k++) found[count++] = items[k];
      }
      px = qx; py = qy; pz = qz;
    }
    return count;
  }

  // Fach entlang einer Achse, in dem der Wert liegt; Werte außerhalb zählen zum Randfach
  _index(value, axis) {
    return Math.max(0, Math.min(this.size[axis] - 1, Math.floor((value - this.min[axis]) / this.cell)));
  }

  _cell(x, y, z) {
    return x + this.size[0] * (y + this.size[1] * z);
  }

  // Schränkt den Abschnitt span = [from, to] der Strecke a + t · d auf den Bereich der Atome entlang einer Achse
  // ein. Liefert null, wenn nichts übrig bleibt.
  _clip(a, d, axis, pad, span) {
    if (!span) return null;
    const lo = this.min[axis] - pad, hi = this.max[axis] + pad;
    if (d === 0) return a < lo || a > hi ? null : span;
    const enter = Math.max(span[0], Math.min((lo - a) / d, (hi - a) / d)), leave = Math.min(span[1], Math.max((lo - a) / d, (hi - a) / d));
    return enter > leave ? null : [enter, leave];
  }

  _nextSearch() {
    if (this._search === 0xFFFFFFFF) { this._seen.fill(0); this._search = 0; }
    return ++this._search;
  }
}

LB.AtomGrid = AtomGrid;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
