// Gemeinsamer Baukasten der Exoplaneten-Applets: Farben, Schrift und Standardtexte.
// Alle Applets zu den Nachweisverfahren benutzen ihn, damit sie gleich aussehen und sich gleich bedienen.
// Längen sind in logischen Pixeln der Zeichenfläche angegeben.
(function (Kit) {
'use strict';

Kit.colors = Object.freeze({
  background: '#000000',
  axis: '#ffffff',
  text: '#ffffff',
  light: '#ffe81a',          // Lichtstrahlen
  primary: '#ffab0f',        // erste Kurve und ihre Szene (mit Planet)
  secondary: '#4fb4ff',      // zweite Kurve und ihre Szene (ohne Planet)
  orbit: 'rgba(176, 44, 44, 0.85)',
  divider: 'rgba(255, 255, 255, 0.22)',
});

// Schrift der Beschriftung. scale = Bildschirmpixel je logischem Pixel; wird die Zeichenfläche verkleinert,
// wächst die logische Schriftgröße, damit die Schrift auf dem Schirm nicht unter least Pixel fällt.
// size: Schriftgröße in logischen Pixeln bei unverkleinerter Zeichenfläche (üblich 15, mindestens 11 auf dem Schirm).
Kit.labelFont = function (scale, size, least) {
  const base = size || 15, lowest = least || 11;
  const fitted = Math.min(base + 5, Math.max(base, lowest / scale));
  return fitted.toFixed(1) + 'px ' + (Kit.fontFamily || '"DejaVu Sans", "Segoe UI", system-ui, Arial, sans-serif');
};

// Texte, die in jedem Applet gleich lauten
const TEXTS = {
  de: { pause: 'Anhalten', resume: 'Weiter', time: 'Zeit', brightness: 'Helligkeit', fullscreen: 'Vollbild', exitFullscreen: 'Vollbild verlassen' },
  en: { pause: 'Pause', resume: 'Resume', time: 'Time', brightness: 'Brightness', fullscreen: 'Fullscreen', exitFullscreen: 'Exit fullscreen' },
};

// Die gemeinsamen Texte einer Sprache, ergänzt um die eigenen des Applets: own = { de: {…}, en: {…} }
Kit.texts = function (lang, own) {
  const key = TEXTS[lang] ? lang : 'de';
  return Object.assign({}, TEXTS[key], own ? own[key] : null);
};
})(globalThis.ExoKit = globalThis.ExoKit || {});
