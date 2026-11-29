// Drehen mit Maus oder Finger: Wer einen Reflektor anfasst und zieht, dreht ihn um seinen Drehpunkt. Gedreht
// wird um den Winkel, den der Zeiger dabei um den Drehpunkt wandert, gleich, wo man anfasst.
// Kennt weder Modell noch Zeichnung: Wo ein Reflektor liegt und was die Drehung bewirkt, sagen die hooks.
(function (RR) {
'use strict';

const TOO_CLOSE = 10;          // so nah am Drehpunkt (logische Pixel) ist der Winkel des Zeigers nicht verlässlich

class TiltInput {
  // hooks: {
  //   pivotAt(x, y)   Drehpunkt [x, y] des Reflektors unter dem Zeiger, oder null (alles in logischen Pixeln)
  //   tilt()          jetzige Neigung im Bogenmaß
  //   grabbed()       ein Reflektor wurde angefasst
  //   turned(tilt)    neue Neigung (positiv: gegen den Uhrzeigersinn)
  // }
  constructor(canvas, logicalWidth, hooks) {
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.hooks = hooks;
    this._drag = null;         // { pivot, angle, tilt }: Drehpunkt, Winkel des Zeigers und Neigung beim Anfassen

    const end = () => {
      if (!this._drag) return;
      this._drag = null;
      canvas.style.cursor = '';
    };
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button !== 0) return;
      const [x, y] = this._at(e), pivot = hooks.pivotAt(x, y);
      if (!pivot) return;
      canvas.setPointerCapture(e.pointerId);
      this._drag = { pivot, angle: TiltInput._angle(pivot, x, y), tilt: hooks.tilt() };
      canvas.style.cursor = 'grabbing';
      hooks.grabbed();
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', e => {
      const [x, y] = this._at(e);
      // Wurde die Taste außerhalb des Fensters losgelassen, hat das niemand gemeldet: dann jetzt loslassen.
      if (this._drag && e.pointerType === 'mouse' && e.buttons === 0) end();
      const drag = this._drag;
      if (!drag) {
        canvas.style.cursor = hooks.pivotAt(x, y) ? 'grab' : '';
        return;
      }
      if (Math.hypot(x - drag.pivot[0], y - drag.pivot[1]) < TOO_CLOSE) return;
      const angle = TiltInput._angle(drag.pivot, x, y);
      if (drag.angle === null) { drag.angle = angle; return; }       // beim Anfassen lag der Zeiger auf dem Drehpunkt
      let turn = angle - drag.angle;
      turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));        // kürzester Weg, kein Sprung bei ±180°
      hooks.turned(drag.tilt + turn);
    });
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('lostpointercapture', end);
  }

  // Winkel des Zeigers um den Drehpunkt, gegen den Uhrzeigersinn (im Bild läuft y nach unten); null zu nah am Drehpunkt
  static _angle(pivot, x, y) {
    const dx = x - pivot[0], dy = y - pivot[1];
    return Math.hypot(dx, dy) < TOO_CLOSE ? null : Math.atan2(-dy, dx);
  }

  _at(e) {
    const box = this.canvas.getBoundingClientRect(), k = this.logicalWidth / box.width;
    return [(e.clientX - box.left) * k, (e.clientY - box.top) * k];
  }
}

RR.TiltInput = TiltInput;
})(globalThis.Retroreflector = globalThis.Retroreflector || {});
