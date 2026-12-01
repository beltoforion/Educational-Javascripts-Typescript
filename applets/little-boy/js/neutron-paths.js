// Richtung eines Neutronenpfads, gewürfelt wie in AtomController.Start: zwei gleichverteilte Winkel, rx um die
// x-Achse (0…360°) und rz um die z-Achse (−90…90°), auf die y-Achse angewandt. Die Richtungen sind damit nicht
// gleichmäßig über die Kugel verteilt, sondern häufen sich entlang ±x, quer zur Kanone. Das gehört zum Modell
// des Originals und bleibt so.
//
//   LittleBoy.neutronDirection(random)  →  [x, y, z], Länge 1        random(): Zufallszahl in [0, 1)
(function (LB) {
'use strict';

LB.neutronDirection = function (random) {
  const rx = random() * 360;
  const rz = random() * 180 - 90;
  return LB.geometry.rotate(LB.geometry.unityEuler(rx, 0, rz), [0, 1, 0]);
};
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
