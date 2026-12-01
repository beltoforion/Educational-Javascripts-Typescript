// Wandelt das Hüllenmodell (GLB von Sketchfab) in die Daten des Applets um:
//
//   node applets/little-boy/tools/convert-casing.mjs <little_boy_atomic_bomb.glb>
//
// schreibt applets/little-boy/js/casing-mesh.js. Übernommen wird nur die Geometrie (Orte, Normalen, Dreiecke).
// Das Modell wird in die Koordinaten des Applets gebracht: Rumpfradius, Nasenspitze und Achse der alten Hülle
// (config.assembly.casing). Quelle und Lizenz des Modells stehen in ../CREDITS.md.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
createRequire(import.meta.url)('../js/config.js');
const fit = globalThis.LittleBoy.config.assembly.casing;

// Was über dieses Modell bekannt ist (im Drahtgitter nachgesehen): Die Längsachse ist x mit der Nase bei +x,
// oben ist +y, der Rumpf hat den Radius 1,0 um die x-Achse.
const MODEL = { bodyRadius: 1.0 };
const CREDIT = {
  title: 'Little Boy Atomic Bomb',
  author: 'NishfuBercel',
  authorUrl: 'https://sketchfab.com/Nishfu',
  source: 'https://sketchfab.com/3d-models/little-boy-atomic-bomb-32c19b1054ad4a5690c71434f6cdc25d',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
};

const file = process.argv[2];
if (!file) { console.error('Aufruf: node convert-casing.mjs <datei.glb>'); process.exit(1); }
const { positions, normals, indices } = readGlb(fs.readFileSync(file));

// glTF ist rechtshändig, das Applet rechnet wie Unity linkshändig: z kehrt sich um. Danach die Nase nach −z.
// Zusammen: Welt x = −Modell z, Welt y = Modell y, Welt z = −Modell x.
const scale = fit.bodyRadius / MODEL.bodyRadius;
let nose = -Infinity;
for (let i = 0; i < positions.length; i += 3) nose = Math.max(nose, positions[i]);
const P = new Float32Array(positions.length), N = new Float32Array(normals.length);
for (let i = 0; i < positions.length; i += 3) {
  P[i] = fit.axis[0] - scale * positions[i + 2];
  P[i + 1] = fit.axis[1] + scale * positions[i + 1];
  P[i + 2] = fit.noseZ + scale * (nose - positions[i]);
  const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
  N[i] = -normals[i + 2] / length;
  N[i + 1] = normals[i + 1] / length;
  N[i + 2] = -normals[i] / length;
}

// Dreiecke so ordnen, dass ihre Flächennormale (b − a) × (c − a) zu den Punktnormalen zeigt
const I = Uint16Array.from(indices);
let turned = 0;
for (let t = 0; t < I.length; t += 3) {
  const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2];
  const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
  const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const along = nx * (N[a] + N[b] + N[c]) + ny * (N[a + 1] + N[b + 1] + N[c + 1]) + nz * (N[a + 2] + N[b + 2] + N[c + 2]);
  if (along < 0) { const swap = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = swap; turned++; }
}

// Orte mit 16 Bit über den Hüllquader, Normalen mit 16 Bit
const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < P.length; i++) { min[i % 3] = Math.min(min[i % 3], P[i]); max[i % 3] = Math.max(max[i % 3], P[i]); }
const packedP = new Uint16Array(P.length), packedN = new Int16Array(N.length);
for (let i = 0; i < P.length; i++) {
  packedP[i] = Math.round(65535 * (P[i] - min[i % 3]) / (max[i % 3] - min[i % 3]));
  packedN[i] = Math.round(32767 * N[i]);
}
const base64 = array => Buffer.from(array.buffer, array.byteOffset, array.byteLength).toString('base64');
const round = v => Number(v.toFixed(5));

const out = `// Hülle der Bombe als Netz aus Dreiecken, in den Weltkoordinaten des Applets.
// Erzeugt von tools/convert-casing.mjs; nicht von Hand ändern.
//
// Quelle: „${CREDIT.title}“ von ${CREDIT.author} (${CREDIT.authorUrl}),
// ${CREDIT.source},
// Lizenz ${CREDIT.license} (${CREDIT.licenseUrl}).
// Geändert: nur die Geometrie übernommen (ohne Texturen und Material), neu skaliert, gedreht und verschoben.
//
// positions: je Koordinate 16 Bit ohne Vorzeichen über den Hüllquader min…max; normals: je Koordinate 16 Bit
// mit Vorzeichen (32767 = 1); indices: 16 Bit ohne Vorzeichen. Alles Base64, niederwertiges Byte zuerst.
(function (LB) {
'use strict';

LB.casingMesh = {
  credit: ${JSON.stringify(CREDIT)},
  vertexCount: ${P.length / 3},
  triangleCount: ${I.length / 3},
  min: ${JSON.stringify(min.map(round))},
  max: ${JSON.stringify(max.map(round))},
  positions: '${base64(packedP)}',
  normals: '${base64(packedN)}',
  indices: '${base64(I)}',
};
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
`;
const target = path.join(here, '..', 'js', 'casing-mesh.js');
fs.writeFileSync(target, out);
console.log(`${P.length / 3} Punkte, ${I.length / 3} Dreiecke (${turned} umgedreht), Maßstab ${scale}`);
console.log(`Hüllquader ${min.map(round)} … ${max.map(round)}`);
console.log(`${target}: ${(out.length / 1024).toFixed(0)} kB`);

// Liest das erste Netz einer GLB-Datei und wendet die Transformation seines Knotens an.
function readGlb(buffer) {
  if (buffer.toString('ascii', 0, 4) !== 'glTF') throw new Error('keine GLB-Datei');
  const jsonLength = buffer.readUInt32LE(12);
  const json = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength));
  const bin = 20 + jsonLength + 8;
  if (json.extensionsRequired && json.extensionsRequired.length) throw new Error('komprimierte GLB-Dateien werden nicht gelesen');
  const types = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
  const readers = { 5126: 'readFloatLE', 5125: 'readUInt32LE', 5123: 'readUInt16LE', 5121: 'readUInt8' };
  const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const accessor = index => {
    const acc = json.accessors[index], view = json.bufferViews[acc.bufferView];
    const Type = types[acc.componentType], width = widths[acc.type];
    const stride = view.byteStride || width * Type.BYTES_PER_ELEMENT;
    const start = bin + (view.byteOffset || 0) + (acc.byteOffset || 0), out = new Type(acc.count * width);
    for (let i = 0; i < acc.count; i++) for (let k = 0; k < width; k++) {
      out[i * width + k] = buffer[readers[acc.componentType]](start + i * stride + k * Type.BYTES_PER_ELEMENT);
    }
    return out;
  };

  // Knoten des ersten Netzes suchen und die Matrizen von der Wurzel her aufmultiplizieren
  const matrixOf = node => {
    if (node.matrix) return node.matrix;
    if (node.translation || node.rotation || node.scale) throw new Error('Knoten mit getrennter Lage, Drehung, Maßstab: nicht vorgesehen');
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  };
  const times = (a, b) => {                                          // spaltenweise 4 × 4: erst b, dann a
    const out = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[4 * c + r] += a[4 * k + r] * b[4 * c + k];
    return out;
  };
  let found = null;
  const walk = (index, parent) => {
    const node = json.nodes[index], world = times(parent, matrixOf(node));
    if (node.mesh === 0 && !found) found = world;
    (node.children || []).forEach(child => walk(child, world));
  };
  json.scenes[json.scene || 0].nodes.forEach(root => walk(root, matrixOf({})));
  if (!found) throw new Error('kein Knoten mit dem ersten Netz');

  const primitive = json.meshes[0].primitives[0];
  if (primitive.mode !== undefined && primitive.mode !== 4) throw new Error('das Netz besteht nicht aus Dreiecken');
  const p = accessor(primitive.attributes.POSITION), n = accessor(primitive.attributes.NORMAL);
  const m = found;
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, z] = [p[i], p[i + 1], p[i + 2]], [u, v, w] = [n[i], n[i + 1], n[i + 2]];
    p[i] = m[0] * x + m[4] * y + m[8] * z + m[12];
    p[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
    p[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    n[i] = m[0] * u + m[4] * v + m[8] * w;                           // die Knoten drehen und skalieren gleichmäßig
    n[i + 1] = m[1] * u + m[5] * v + m[9] * w;
    n[i + 2] = m[2] * u + m[6] * v + m[10] * w;
  }
  return { positions: p, normals: n, indices: accessor(primitive.indices) };
}
