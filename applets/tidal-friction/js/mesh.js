// Das Netz der Erde: Punkte auf Ringen um den Mittelpunkt, zu Dreiecken verbunden.
//
// Ring j liegt im Abstand j·h vom Mittelpunkt und trägt sectors·j gleichmäßig verteilte Punkte; die Ringe
// sind gegeneinander verdreht. Daraus folgen zwei Eigenschaften, auf die es ankommt:
// - Das Netz geht in sich über, wenn man es um einen sectors-tel Kreis dreht. Bei fünf oder mehr solchen
//   Sektoren ist es in alle Richtungen gleich steif und hat keine längliche Grundform. Sonst zöge der Mond
//   an dieser Grundform, und Drehmoment und Schub schwankten mit jeder halben Drehung der Erde.
// - Durch die Verdrehung stehen die Punkte benachbarter Ringe nirgends immer wieder in einer Linie. Ein
//   Sechseckgitter, zu Ringen gebogen, hätte sechs solche "Speichen"; entlang ihnen wäre das Netz steifer,
//   und die Fliehkraft würde die Erde sechseckig verformen.
// Verbunden sind die Punkte durch eine Delaunay-Triangulation (Bowyer und Watson).
(function (TF) {
'use strict';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));     // verdreht jeden Ring gegen den vorigen

// Delaunay-Triangulation: liefert die Dreiecke als [[a, b, c], …] (Nummern der Punkte).
function triangulate(points) {
  const n = points.length, far = 1000;
  const all = points.concat([[-far, -far], [far, -far], [0, far]]);        // großes Hilfsdreieck um alles
  const circle = (a, b, c) => {                                            // Umkreis: Mitte und Radius²
    const [ax, ay] = all[a], [bx, by] = all[b], [cx, cy] = all[c];
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
    const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
    return { a, b, c, x: ux, y: uy, r2: (ax - ux) ** 2 + (ay - uy) ** 2 };
  };
  let triangles = [circle(n, n + 1, n + 2)];
  for (let p = 0; p < n; p++) {
    const [px, py] = all[p], keep = [], edges = new Map();
    // Dreiecke, in deren Umkreis der neue Punkt liegt, fallen weg; der Rand des Lochs wird neu verbunden.
    for (const t of triangles) {
      if ((px - t.x) ** 2 + (py - t.y) ** 2 >= t.r2) { keep.push(t); continue; }
      for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
        const key = u < v ? u + ',' + v : v + ',' + u;
        if (edges.has(key)) edges.delete(key); else edges.set(key, [u, v]);
      }
    }
    for (const [u, v] of edges.values()) keep.push(circle(u, v, p));
    triangles = keep;
  }
  return triangles.filter(t => t.a < n && t.b < n && t.c < n).map(t => [t.a, t.b, t.c]);
}

const Mesh = {
  // rings: Zahl der Ringe; der äußerste hat den Radius 1. sectors: Punkte des innersten Rings.
  // Liefert { count, x, y, area: Fläche, für die jeder Punkt steht, springs: [a0, b0, a1, b1, …],
  // rest: Ruhelänge je Feder, rim: Punkte des Randes in Umlaufrichtung }.
  disc(rings, sectors) {
    const points = [[0, 0]], h = 1 / rings;
    let onRim = 0;
    for (let j = 1; j <= rings; j++) {
      onRim = sectors * j;
      for (let k = 0; k < onRim; k++) {
        const angle = j * GOLDEN_ANGLE + 2 * Math.PI * k / onRim;
        points.push([j * h * Math.cos(angle), j * h * Math.sin(angle)]);
      }
    }
    const count = points.length;
    const x = Float64Array.from(points, p => p[0]), y = Float64Array.from(points, p => p[1]);
    // Jedes Dreieck gibt je ein Drittel seiner Fläche an seine Ecken.
    const area = new Float64Array(count), pairs = new Map();
    for (const [a, b, c] of triangulate(points)) {
      const third = Math.abs((x[b] - x[a]) * (y[c] - y[a]) - (x[c] - x[a]) * (y[b] - y[a])) / 6;
      area[a] += third; area[b] += third; area[c] += third;
      for (const [u, v] of [[a, b], [b, c], [c, a]]) pairs.set(Math.min(u, v) * count + Math.max(u, v), [Math.min(u, v), Math.max(u, v)]);
    }
    const springs = Int32Array.from([...pairs.values()].flat()), rest = new Float64Array(springs.length / 2);
    for (let s = 0; s < rest.length; s++) {
      const a = springs[2 * s], b = springs[2 * s + 1];
      rest[s] = Math.hypot(x[b] - x[a], y[b] - y[a]);
    }
    return { count, x, y, area, springs, rest, rim: Int32Array.from({ length: onRim }, (unused, i) => count - onRim + i) };
  },
};

TF.Mesh = Mesh;
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
