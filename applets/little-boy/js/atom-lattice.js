// Die Anordnung der Atome in einem Zylinder: gleichmäßig im Raum verteilt, ohne Reihen und ohne Scheiben.
//
//   LittleBoy.atomLattice(outer, inner, length, dist)  →  Float32Array mit x, y, z je Atom
//
// Die Orte gelten gegenüber der Mitte des Zylinders, z läuft entlang der Achse; die Atome sind Schale für Schale
// von innen nach außen geordnet, in jeder Schale entlang der Achse.
//
// Die Wand des Zylinders (vom Innen- zum Außenradius) ist in Schalen von etwa dist Dicke geteilt. Jede Schale
// trägt auf ihrem mittleren Radius so viele Atome, wie ihrem Volumen entsprechen (ein Atom je dist³). Die Atome
// einer Schale folgen einer Spirale: Jedes sitzt ein gleiches Stück weiter entlang der Achse als das vorige und
// um den goldenen Winkel weitergedreht, wie die Kerne einer Sonnenblume, nur auf einem Zylinder. So hat jedes
// Atom seinen nächsten Nachbarn in knapp einem Atomabstand, und es entstehen weder Ebenen quer zur Achse noch
// Reihen. Die Zahl der Atome ist dem Volumen proportional: Zwei Zylinder stehen im Verhältnis ihrer Massen.
//
// Zur Geschichte: Das Unity-Original (CylinderSpawn.Spawn) schnitt die Zylinder aus einem kubischen Gitter; im
// schlanken Projektil war die Wand damit ungleich dick. Ringe in Lagen (Version 1.4.0) waren gleichmäßig, von
// der Seite aber als Scheiben zu sehen.
(function (LB) {
'use strict';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const SHELL_TURN = 2.4;            // so weit ist jede Schale gegen die innere verdreht (Bogenmaß)

LB.atomLattice = function (outer, inner, length, dist) {
  const shells = Math.max(1, Math.round((outer - inner) / dist)), thickness = (outer - inner) / shells;
  const points = [];
  for (let shell = 0; shell < shells; shell++) {
    const from = inner + shell * thickness, to = from + thickness, radius = (from + to) / 2;
    const count = Math.max(1, Math.round(Math.PI * (to * to - from * from) * length / (dist * dist * dist)));
    for (let i = 0; i < count; i++) {
      const angle = shell * SHELL_TURN + i * GOLDEN_ANGLE;
      points.push(radius * Math.cos(angle), radius * Math.sin(angle), (i + 0.5) * length / count - length / 2);
    }
  }
  return new Float32Array(points);
};
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
