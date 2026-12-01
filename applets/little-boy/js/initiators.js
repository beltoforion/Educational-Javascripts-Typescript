// Die Neutronenstrahlen eines Initiators, wie InitiatorController.Start sie anlegt: Ringe von Strahlen, die
// als Kegel um die Kanonenachse in Richtung +z stehen, zum Ziel und zum ankommenden Projektil hin.
//
//   LittleBoy.initiatorBeams(position, cfg, pathLength)  →  [{ from: [x, y, z], to: [x, y, z] }, …]
//
// position: Mitte des Initiators; cfg: config.assembly.initiators; pathLength: halbe Länge eines Strahls.
(function (LB) {
'use strict';

LB.initiatorBeams = function (position, cfg, pathLength) {
  const G = LB.geometry, beams = [];
  for (let ring = 0; ring < cfg.rings; ring++) {
    const alpha = 90 - (ring + 1) * cfg.ringStep;                   // Winkel des Rings gegen die Ebene quer zur Achse
    for (let i = 0; i < cfg.perRing; i++) {
      const up = G.rotate(G.unityEuler(i * cfg.beamStep, 90, alpha), [0, 1, 0]);
      beams.push({
        from: position.slice(),
        to: [position[0] + 2 * pathLength * up[0], position[1] + 2 * pathLength * up[1], position[2] + 2 * pathLength * up[2]],
      });
    }
  }
  return beams;
};
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
