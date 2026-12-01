// Packt die Hüllendaten aus casing-mesh.js aus.
//
//   LittleBoy.decodeCasing(LittleBoy.casingMesh)  →  { positions, normals, indices }  oder null ohne Daten
//
// positions und normals sind Float32Array mit x, y, z je Punkt in Weltkoordinaten, indices ist ein Uint16Array
// mit drei Punkten je Dreieck.
(function (LB) {
'use strict';

function bytes(base64) {
  const text = atob(base64), out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}

LB.decodeCasing = function (mesh) {
  if (!mesh) return null;
  const packedP = new Uint16Array(bytes(mesh.positions).buffer);
  const packedN = new Int16Array(bytes(mesh.normals).buffer);
  const positions = new Float32Array(packedP.length), normals = new Float32Array(packedN.length);
  for (let i = 0; i < packedP.length; i++) {
    const k = i % 3;
    positions[i] = mesh.min[k] + (mesh.max[k] - mesh.min[k]) * packedP[i] / 65535;
  }
  for (let i = 0; i < packedN.length; i += 3) {
    const x = packedN[i], y = packedN[i + 1], z = packedN[i + 2], length = Math.hypot(x, y, z) || 1;
    normals[i] = x / length; normals[i + 1] = y / length; normals[i + 2] = z / length;
  }
  return { positions, normals, indices: new Uint16Array(bytes(mesh.indices).buffer) };
};
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
