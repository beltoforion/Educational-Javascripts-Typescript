// Maus und Finger auf dem Bild: Ziehen schwenkt die Kamera, Strg + Mausrad (im Vollbild auch das Mausrad
// allein) ändert den Abstand, ein Doppelklick stellt die Startansicht wieder her. Das Mausrad allein bleibt
// dem Blättern der Seite überlassen.
//
//   new LittleBoy.ViewInput(canvas, camera, config.view, changed)      changed(): die Ansicht hat sich geändert
(function (LB) {
'use strict';

class ViewInput {
  constructor(canvas, camera, view, changed) {
    this.canvas = canvas;
    let last = null;

    const down = event => {
      if (event.button !== 0 || last) return;
      last = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add('lb-turning');
    };
    const move = event => {
      if (event.pointerId !== last?.id) return;
      // Die Szene folgt der Maus: Nach rechts ziehen dreht sie nach rechts, nach unten ziehen kippt sie zum Betrachter.
      camera.turn((event.clientX - last.x) * view.turnSpeed, (event.clientY - last.y) * view.turnSpeed);
      last.x = event.clientX;
      last.y = event.clientY;
      changed();
    };
    const up = event => {
      if (event.pointerId !== last?.id) return;
      last = null;
      canvas.classList.remove('lb-turning');
    };
    const wheel = event => {
      if (!event.ctrlKey && !document.fullscreenElement) return;
      event.preventDefault();
      camera.zoom(Math.exp(event.deltaY * view.zoomSpeed));
      changed();
    };
    const again = () => {
      camera.reset();
      changed();
    };

    this.listeners = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up],
      ['lostpointercapture', up], ['dblclick', again]];
    for (const [type, listener] of this.listeners) canvas.addEventListener(type, listener);
    canvas.addEventListener('wheel', wheel, { passive: false });
    this.listeners.push(['wheel', wheel]);
    canvas.classList.add('lb-turnable');
  }

  destroy() {
    for (const [type, listener] of this.listeners) this.canvas.removeEventListener(type, listener);
    this.canvas.classList.remove('lb-turnable', 'lb-turning');
  }
}

LB.ViewInput = ViewInput;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
