// Was über dem Bild liegt: Titel oben links, Zähler und Ergebnis unten links, das Bedienfeld unten rechts.
//
//   const hud = new LittleBoy.Hud(shell, texts, { start, reset, casing(on), initiators(on), labels(on), decay(steps) });
//   hud.update(simulation);            jedes Bild; schreibt nur, was sich geändert hat
//   hud.setCasingAvailable(false);     ohne Hüllendaten ist der Schalter gesperrt
//   hud.hidePanel();                   wenn nichts gezeichnet werden kann
(function (LB) {
'use strict';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

class Hud {
  constructor(shell, texts, handlers) {
    this.texts = texts;
    this.decay = LB.config.model.decay;

    const title = element('div', 'lb-title');
    title.append(element('div', 'lb-name', texts.title), element('div', 'lb-sub', texts.subtitle));

    const status = element('div', 'lb-status');
    this.verdict = element('div', 'lb-verdict');
    this.verdict.setAttribute('role', 'status');
    this.verdict.setAttribute('aria-live', 'polite');
    this.counter = element('div', 'lb-counter');
    status.append(this.verdict, this.counter);

    const panel = element('div', 'lb-panel');
    const buttons = element('div', 'lb-buttons');
    this.start = element('button', 'lb-start', texts.start);
    this.reset = element('button', 'lb-reset', texts.reset);
    this.start.type = this.reset.type = 'button';
    this.start.addEventListener('click', handlers.start);
    this.reset.addEventListener('click', handlers.reset);
    buttons.append(this.start, this.reset);
    this.casing = this._check(texts.casing, true, handlers.casing);
    const initiators = this._check(texts.initiators, true, handlers.initiators);
    const labels = this._check(texts.labels, LB.config.view.labels.show, handlers.labels);
    panel.append(buttons, this.casing.label, initiators.label, labels.label, this._slider(handlers.decay));

    shell.addOverlay(title);
    shell.addOverlay(status);
    shell.addOverlay(panel);
    this.panel = panel;
    this.shown = {};
  }

  update(sim) {
    const percent = Math.round(sim.percentage);
    this._set(this.counter, 'counter', this.texts.counter(sim.decayed, sim.total, percent));
    this._set(this.verdict, 'verdict', sim.verdict ? this.texts[sim.verdict] : '');
    if (this.shown.state !== sim.state) {
      this.shown.state = sim.state;
      this.start.disabled = sim.state !== 'ready';
      this.reset.classList.toggle('lb-next', sim.state === 'done');       // nach der Wertung ist Zurücksetzen der nächste Schritt
    }
  }

  hidePanel() {
    this.panel.hidden = true;
  }

  setCasingAvailable(available) {
    this.casing.input.disabled = !available;
    if (!available) this.casing.input.checked = false;
  }

  _set(node, key, text) {
    if (this.shown[key] === text) return;
    this.shown[key] = text;
    node.textContent = text;
  }

  _check(text, checked, onChange) {
    const label = element('label', 'lb-check'), input = element('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.addEventListener('change', () => onChange(input.checked));
    label.append(input, element('span', '', text));
    return { label, input };
  }

  // Regler für die spontane Spaltung; die Anzeige nennt die Wahrscheinlichkeit je Atom in Prozent je Sekunde
  _slider(onInput) {
    const label = element('label', 'lb-slider'), input = element('input'), readout = element('output');
    const d = this.decay, lo = Math.log10(d.min), hi = Math.log10(d.max);
    const show = () => {
      const steps = Number(input.value);
      const percent = 100 * Math.pow(10, lo + steps * (hi - lo) / d.steps);
      readout.textContent = steps === 0 ? this.texts.fissionOff : this.texts.rate(percent);
      input.setAttribute('aria-valuetext', readout.textContent);
    };
    input.type = 'range';
    input.min = 0; input.max = d.steps; input.step = 1; input.value = d.start;
    input.addEventListener('input', () => { show(); onInput(Number(input.value)); });
    show();
    label.append(element('span', '', this.texts.fission), input, readout);
    return label;
  }
}

LB.Hud = Hud;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
