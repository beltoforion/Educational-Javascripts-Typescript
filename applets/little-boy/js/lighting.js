// Die Richtungen der Lichter. In der Startansicht stehen sie wie in der Unity-Szene; schwenkt die Kamera,
// schwenken sie mit. Das Modell ist dadurch aus jeder Richtung so beleuchtet wie im Original von vorn, als
// drehte man es vor Kamera und Lampen. (Das Original hat kein Himmelslicht: Ohne mitschwenkende Lichter wäre
// die Rückseite schwarz.)
//
//   LittleBoy.lightDirections(config.lights, swing)  →  [[x, y, z], …]   je Licht die Richtung zum Licht hin
//
// swing: Drehung der Kamera gegenüber der Startansicht (OrbitCamera.pose().swing).
(function (LB) {
'use strict';

LB.lightDirections = function (lights, swing) {
  const G = LB.geometry;
  return lights.map(light => {
    const along = G.rotate(swing, G.rotate(G.quatToMatrix(...light.rotation), [0, 0, 1]));     // ein Licht leuchtet entlang seiner z-Achse
    return [-along[0], -along[1], -along[2]];
  });
};
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
