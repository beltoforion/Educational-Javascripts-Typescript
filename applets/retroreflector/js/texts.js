// Die eigenen Texte des Applets, deutsch und englisch; die gemeinsamen stehen im Baukasten (ExoKit.texts).
(function (RR) {
'use strict';

const TEXTS = {
  de: {
    pause: 'Schwenken anhalten', resume: 'Schwenken fortsetzen',
    flat: 'Ebener Spiegel', corner: 'Retroreflektor',
    tilt: 'Neigung', received: 'Licht zurück', arrives: 'kommt an',
    hint: 'Spiegel und Reflektor lassen sich mit der Maus drehen. Schema im Schnitt: Ein echtes Prisma hat drei Spiegelflächen.',
    aria: 'Schema eines Retroreflektors im Vergleich mit einem ebenen Spiegel: Ein Teleskop sendet ein Bündel ' +
          'Laserstrahlen auf einen Reflektor, der hin und her schwenkt. Der ebene Spiegel wirft das Licht nur dann ' +
          'zum Teleskop zurück, wenn er genau senkrecht steht. Der Retroreflektor aus zwei rechtwinklig ' +
          'zueinander stehenden Spiegeln wirft es bei jeder Neigung dorthin zurück, woher es gekommen ist. ' +
          'Ein Diagramm zeigt, wie viel Licht bei welcher Neigung wieder ankommt.',
  },
  en: {
    pause: 'Stop swinging', resume: 'Resume swinging',
    flat: 'Flat mirror', corner: 'Retroreflector',
    tilt: 'Tilt', received: 'Light returned', arrives: 'arrives',
    hint: 'Mirror and reflector can be turned with the mouse. Schematic cross-section: a real prism has three mirror faces.',
    aria: 'Diagram of a retroreflector compared with a flat mirror: a telescope sends a bundle of laser rays to a ' +
          'reflector that swings back and forth. The flat mirror returns the light to the telescope only when it ' +
          'stands exactly perpendicular. The retroreflector, made of two mirrors at right angles, sends it back ' +
          'to where it came from at any tilt. A chart shows how much light arrives at which tilt.',
  },
};

RR.texts = function (lang) {
  return ExoKit.texts(lang, TEXTS);
};
})(globalThis.Retroreflector = globalThis.Retroreflector || {});
