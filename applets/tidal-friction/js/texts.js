// Die eigenen Texte des Applets, deutsch und englisch; die gemeinsamen stehen im Baukasten (ExoKit.texts).
(function (TF) {
'use strict';

const TEXTS = {
  de: {
    earth: 'Erde', moon: 'Mond', startOrbit: 'Bahn zu Beginn', barycentre: 'Schwerpunkt', toMoon: 'zum Mond',
    bulgeAhead: 'Flutberg eilt voraus', bulgeBehind: 'Flutberg hängt nach', bulgeAligned: 'Flutberg zeigt zum Mond',
    moonForward: 'zieht den Mond nach vorn', moonBackward: 'bremst den Mond',
    earthSlower: 'bremst die Drehung', earthFaster: 'beschleunigt die Drehung',
    dayLength: 'Tageslänge', distance: 'Abstand des Mondes', relative: 'gegenüber Beginn',
    rotationEnergy: 'Rotationsenergie der Erde', orbitEnergy: 'Bahnenergie des Mondes', heat: 'Wärme', energy: 'Energie',
    showEnergy: 'Energien zeigen', showMotion: 'Tageslänge und Abstand zeigen',
    camera: 'Standort der Kamera', cameraCentre: 'Kamera über dem Schwerpunkt', cameraEarth: 'Kamera über der Erde',
    cameraMoon: 'Kamera über dem Mond',
    rotation: 'Drehung der Kamera', rotationNone: 'Kamera dreht nicht', rotationOrbit: 'Kamera dreht mit Erde und Mond',
    rotationEarth: 'Kamera dreht mit der Erde',
    dayUnit: 'Mondumläufe',
    hint: 'Verformung überhöht; gestrichelter Kreis: Erde ohne Flutberg.',
    aria: 'Schema der Gezeitenreibung, Blick von oben auf den Nordpol: Die Erde ist ein Netz aus Massepunkten, ' +
          'der Mond umläuft sie. Dreht sich die Erde schneller, als der Mond umläuft, schleppt sie den Flutberg ' +
          'vor den Mond. Der Mond bremst dadurch die Erddrehung, und der Flutberg zieht den Mond nach vorn, ' +
          'sodass er sich entfernt. Ein Diagramm zeigt, wie Tageslänge und Mondabstand wachsen.',
  },
  en: {
    earth: 'Earth', moon: 'Moon', startOrbit: 'Orbit at the start', barycentre: 'Center of mass', toMoon: 'to the Moon',
    bulgeAhead: 'Tidal bulge leads', bulgeBehind: 'Tidal bulge lags', bulgeAligned: 'Tidal bulge points at the Moon',
    moonForward: 'pulls the Moon forward', moonBackward: 'slows the Moon',
    earthSlower: 'slows the rotation', earthFaster: 'speeds up the rotation',
    dayLength: 'Length of day', distance: 'Distance of the Moon', relative: 'relative to start',
    rotationEnergy: 'Rotational energy of Earth', orbitEnergy: 'Orbital energy of the Moon', heat: 'Heat', energy: 'Energy',
    showEnergy: 'Show energies', showMotion: 'Show day length and distance',
    camera: 'Camera position', cameraCentre: 'Camera above the center of mass', cameraEarth: 'Camera above Earth',
    cameraMoon: 'Camera above the Moon',
    rotation: 'Camera rotation', rotationNone: 'Camera does not rotate', rotationOrbit: 'Camera rotates with Earth and Moon',
    rotationEarth: 'Camera rotates with Earth',
    dayUnit: 'lunar orbits',
    hint: 'Deformation exaggerated; dashed circle: Earth without tides.',
    aria: 'Diagram of tidal friction, seen from above the north pole: Earth is a mesh of point masses, the Moon ' +
          'orbits it. When Earth rotates faster than the Moon orbits, it drags the tidal bulge ahead of the Moon. ' +
          'The Moon then slows Earth\'s rotation, and the bulge pulls the Moon forward so that it recedes. ' +
          'A chart shows the length of day and the distance of the Moon growing.',
  },
};

TF.texts = function (lang) {
  return ExoKit.texts(lang, TEXTS);
};
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
