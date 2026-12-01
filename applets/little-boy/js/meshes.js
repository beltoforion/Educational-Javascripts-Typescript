// Grundkörper als Dreiecksnetze: { positions, normals, indices }.
// Abmachung für alle Netze des Applets: Die Flächennormale (b − a) × (c − a) eines Dreiecks a, b, c zeigt nach
// außen, in die Richtung der Punktnormalen. Der Renderer zeichnet nur diese Vorderseiten.
(function (LB) {
'use strict';

// Dreht jedes Dreieck um, dessen Flächennormale gegen die Punktnormalen zeigt.
function orient(mesh) {
  const P = mesh.positions, N = mesh.normals, I = mesh.indices;
  for (let t = 0; t < I.length; t += 3) {
    const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const along = (uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1])
      + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]);
    if (along < 0) { const swap = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = swap; }
  }
  return mesh;
}

function pack(positions, normals, indices) {
  return orient({ positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) });
}

// Zylinder mit Radius 1 um die y-Achse, von y = −1 bis y = 1, mit Deckeln (Unitys Zylinder in doppelter Größe:
// ein Maßstab (r, h, r) ergibt den Radius r und die halbe Länge h).
function cylinder(segments) {
  const positions = [], normals = [], indices = [];
  for (let i = 0; i <= segments; i++) {                                // Mantel: unten und oben je ein Punkt
    const angle = 2 * Math.PI * i / segments, x = Math.cos(angle), z = Math.sin(angle);
    positions.push(x, -1, z, x, 1, z);
    normals.push(x, 0, z, x, 0, z);
  }
  for (let i = 0; i < segments; i++) {
    const a = 2 * i;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  for (const y of [-1, 1]) {                                           // Deckel: Mitte und Rand
    const center = positions.length / 3;
    positions.push(0, y, 0);
    normals.push(0, y, 0);
    for (let i = 0; i < segments; i++) {
      const angle = 2 * Math.PI * i / segments;
      positions.push(Math.cos(angle), y, Math.sin(angle));
      normals.push(0, y, 0);
    }
    for (let i = 0; i < segments; i++) indices.push(center, center + 1 + i, center + 1 + (i + 1) % segments);
  }
  return pack(positions, normals, indices);
}

// Kugel mit Radius 1: rings Breitenstreifen von Pol zu Pol, segments Längenstreifen
function sphere(rings, segments) {
  const positions = [0, 1, 0], indices = [];
  for (let r = 1; r < rings; r++) {
    const polar = Math.PI * r / rings, y = Math.cos(polar), radius = Math.sin(polar);
    for (let s = 0; s < segments; s++) {
      const angle = 2 * Math.PI * s / segments;
      positions.push(radius * Math.cos(angle), y, radius * Math.sin(angle));
    }
  }
  positions.push(0, -1, 0);
  const south = positions.length / 3 - 1, ring = r => 1 + (r - 1) * segments;
  for (let s = 0; s < segments; s++) {
    const next = (s + 1) % segments;
    indices.push(0, ring(1) + s, ring(1) + next);
    indices.push(south, ring(rings - 1) + s, ring(rings - 1) + next);
    for (let r = 1; r < rings - 1; r++) {
      indices.push(ring(r) + s, ring(r + 1) + s, ring(r) + next, ring(r) + next, ring(r + 1) + s, ring(r + 1) + next);
    }
  }
  return pack(positions, positions.slice(), indices);                  // auf der Einheitskugel ist der Ort die Normale
}

LB.meshes = Object.freeze({ cylinder, sphere, orient });
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
