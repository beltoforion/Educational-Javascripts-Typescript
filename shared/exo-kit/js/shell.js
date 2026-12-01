// Der Rahmen jedes Applets: Zeichenfläche, die mit der Seitenbreite wächst, darunter die Bedienleiste mit dem
// Knopf zum Anhalten und einem Hinweis, dazu die Bildschleife.
//
//   const shell = new ExoKit.Shell(element, { width, height, texts: { pause, resume, hint, aria } });
//
// Mit pauseInDrawing: true liegt der Knopf zum Anhalten nicht in der Bedienleiste, sondern als quadratischer
// Knopf mit Pausen- oder Abspielzeichen unten links im Bild; mit pauseButton: false gibt es keinen Knopf zum
// Anhalten (setPaused bleibt). Mit version: '1.2.3' steht die Versionsnummer
// des Applets klein am rechten Ende der Bedienleiste. Mit fullscreen: true liegt unten links im Bild ein Knopf,
// der das Applet auf den ganzen Schirm bringt (sofern der Browser das hier erlaubt). Mit labelSize: 12.5 ist
// die Beschriftung der Zeichnung kleiner als üblich (15; auf dem Schirm dann mindestens 10 statt 11 Pixel).
//   shell.start(dt => …,        // Zustand weiterrechnen; meldet, ob neu gezeichnet werden muss
//               ctx => …);      // zeichnen, in logischen Pixeln; der Grund ist schon schwarz
(function (Kit) {
'use strict';

// Zeichen für den Knopf zum Anhalten im Bild: zwei Balken (anhalten) und ein Dreieck (weiter)
const PAUSE_SIGN = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>';
// Zeichen für den Vollbild-Knopf: vier Ecken nach außen (Vollbild) und nach innen (Vollbild verlassen)
const EXPAND_SIGN = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';
const SHRINK_SIGN = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';
const PLAY_SIGN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.2v15.6a.8.8 0 0 0 1.2.7l12.4-7.8a.8.8 0 0 0 0-1.4L8.2 3.5A.8.8 0 0 0 7 4.2z"/></svg>';

class Shell {
  constructor(root, options) {
    this.width = options.width;
    this.height = options.height;
    this.texts = options.texts;
    this.paused = false;
    this.scale = 0;                        // Bildpunkte je logischem Pixel
    this.screenScale = 1;                  // Bildschirmpixel (CSS) je logischem Pixel
    this.labelSize = options.labelSize || null;
    this.font = this._labelFont(1);
    this.onResize = null;                  // wird nach jeder Größenänderung aufgerufen
    this.onPause = null;                   // wird nach jedem Anhalten oder Fortsetzen aufgerufen
    this.overlayTop = 0;                   // Anteil der Bildhöhe, ab dem Knöpfe und Meldungen im Bild liegen
    // Wo die Auswahlen aus Bildknöpfen liegen. null: als Spalte oben rechts (ab overlayTop). Sonst
    // { right, bottom, rows }: Abstand ihrer rechten unteren Ecke vom rechten und unteren Bildrand (Anteile der
    // Bildbreite und -höhe); mit rows: true steht jede Auswahl als Zeile, die Auswahlen untereinander.
    this.iconPlace = null;
    this.toastLeft = 0.5;                  // Anteil der Bildbreite, um den die Meldung mittig steht
    this.toastTop = null;                  // Anteil der Bildhöhe, bei dem die Meldung steht (null: wie overlayTop)
    this._dirty = true;

    root.classList.add('xk-root');
    root.style.setProperty('--xk-aspect', String(this.width / this.height));      // für die Größe im Vollbild
    root.innerHTML = '';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'xk-canvas';
    this.canvas.style.aspectRatio = this.width + ' / ' + this.height;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', this.texts.aria);
    this.ctx = this.canvas.getContext('2d');

    const controls = document.createElement('div');
    controls.className = 'xk-controls';
    this.pauseButton = document.createElement('button');
    this.pauseButton.type = 'button';
    this.pauseButton.addEventListener('click', () => this.setPaused(!this.paused));
    controls.append(this.pauseButton);
    this.controls = controls;
    if (this.texts.hint) {
      const hint = document.createElement('span');
      hint.className = 'xk-hint';
      hint.textContent = this.texts.hint;
      controls.append(hint);
    }
    if (options.version) {
      const version = document.createElement('span');
      version.className = 'xk-version';
      version.textContent = 'v' + options.version;
      controls.append(version);
    }
    root.append(this.canvas, controls);
    this._pauseInDrawing = Boolean(options.pauseInDrawing);
    this._pauseHidden = options.pauseButton === false;
    if (this._pauseHidden) {
      this.pauseButton.remove();
    } else if (this._pauseInDrawing) {
      this.pauseButton.className = 'xk-icon xk-pause';
      this._stage().append(this.pauseButton);
    }
    this._syncButton();
    if (options.fullscreen && document.fullscreenEnabled && root.requestFullscreen) this._addFullscreenButton();

    this._resize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.invalidate()) : null;
    if (this._resize) this._resize.observe(this.canvas);
  }

  start(update, draw) {
    this.loop = new Kit.FrameLoop(this.canvas, dt => {
      this._fit();
      if (update(dt)) this._dirty = true;
      if (!this._dirty) return;
      this._dirty = false;
      const ctx = this.ctx;
      ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      ctx.globalAlpha = 1;
      ctx.imageSmoothingQuality = 'high';      // Bilder werden meist stark verkleinert gezeichnet
      ctx.fillStyle = Kit.colors.background;
      ctx.fillRect(0, 0, this.width, this.height);
      draw(ctx);
    });
  }

  // Fügt der Bedienleiste einen Umschaltknopf hinzu. labels = { off, on }: Beschriftung, solange er aus- bzw.
  // eingeschaltet ist (sie nennt jeweils, was ein Druck bewirkt). onChange(on) wird bei jedem Umschalten
  // aufgerufen.
  addToggle(labels, onChange) {
    const button = document.createElement('button');
    button.type = 'button';
    let on = false;
    const sync = () => {
      button.textContent = on ? labels.on : labels.off;
      button.setAttribute('aria-pressed', String(on));
    };
    button.addEventListener('click', () => {
      on = !on;
      sync();
      onChange(on);
      this.invalidate();
    });
    sync();
    if (this._pauseInDrawing || this._pauseHidden) this.controls.prepend(button); else this.pauseButton.after(button);
    return button;
  }

  // Fügt der Bedienleiste eine Auswahl hinzu: mehrere Knöpfe nebeneinander, von denen immer genau einer
  // gedrückt ist. options = { label, choices: [{ value, text }, …], value }. onChange(value) wird
  // aufgerufen, wenn ein anderer Knopf gedrückt wird. Liefert { set(value), enable(values) }: enable lässt
  // nur noch die Knöpfe mit den genannten Werten zu, die anderen sind gesperrt.
  addChoice(options, onChange) {
    const group = document.createElement('span');
    group.className = 'xk-choice';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', options.label);
    const name = document.createElement('span');
    name.textContent = options.label;
    group.append(name);
    const buttons = options.choices.map(choice => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = choice.text;
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-pressed') === 'true') return;
        set(choice.value);
        onChange(choice.value);
        this.invalidate();
      });
      group.append(button);
      return button;
    });
    const set = value => buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(options.choices[i].value === value)));
    set(options.value);
    this._addControl(group);
    return {
      set,
      enable(values) { buttons.forEach((button, i) => { button.disabled = !values.includes(options.choices[i].value); }); },
    };
  }

  // Fügt eine Auswahl aus quadratischen Knöpfen mit Bild hinzu, die nicht in der Bedienleiste, sondern oben
  // rechts im Bild liegen (ab overlayTop), oder dort, wo iconPlace es sagt. Mehrere Auswahlen stehen
  // untereinander.
  // options = { label, value, choices: [{ value, text, icon | svg }, …] }: icon ist die Adresse eines Bildes,
  // svg stattdessen ein gezeichnetes Zeichen (SVG-Text); text ist der Name für Vorleseprogramme und als Hinweis
  // unter dem Mauszeiger. onChange(value) wird aufgerufen, wenn ein anderer Knopf gedrückt wird.
  // Liefert { set(value), enable(values) }: enable lässt nur noch die Knöpfe mit den genannten Werten zu.
  addIconChoice(options, onChange) {
    const group = document.createElement('div');
    group.className = 'xk-icon-choice';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', options.label);
    const buttons = options.choices.map(choice => {
      const button = this._iconButton(choice.text, choice);
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-pressed') === 'true') return;
        set(choice.value);
        onChange(choice.value);
        this.invalidate();
      });
      group.append(button);
      return button;
    });
    const set = value => buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(options.choices[i].value === value)));
    set(options.value);
    if (!this._iconColumn) {
      this._iconColumn = document.createElement('div');
      this._iconColumn.className = 'xk-icon-column';
      if (this.iconPlace) {
        this._iconColumn.style.right = 100 * this.iconPlace.right + '%';
        this._iconColumn.style.bottom = 100 * this.iconPlace.bottom + '%';
        if (this.iconPlace.rows) this._iconColumn.classList.add('xk-rows');
      } else {
        this._iconColumn.style.top = 100 * this.overlayTop + '%';
      }
      this._stage().append(this._iconColumn);
    }
    this._iconColumn.append(group);
    return {
      set,
      enable(values) { buttons.forEach((button, i) => { button.disabled = !values.includes(options.choices[i].value); }); },
    };
  }

  // Fügt einen quadratischen Umschaltknopf mit Zeichen hinzu, der am rechten Rand im Bild liegt, mit seiner
  // Mitte auf der Höhe middle (Anteil der Bildhöhe). labels = { off, on }: Name, solange er aus- bzw.
  // eingeschaltet ist (er nennt jeweils, was ein Druck bewirkt); svg: das Zeichen (SVG-Text).
  // onChange(on) wird bei jedem Umschalten aufgerufen.
  addIconToggle(labels, svg, middle, onChange) {
    const button = this._iconButton(labels.off, { svg });
    button.classList.add('xk-icon-toggle');
    button.style.top = 100 * middle + '%';
    let on = false;
    const sync = () => {
      button.title = on ? labels.on : labels.off;
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', String(on));
    };
    button.addEventListener('click', () => {
      on = !on;
      sync();
      onChange(on);
      this.invalidate();
    });
    sync();
    this._stage().append(button);
    return button;
  }

  // quadratischer Knopf mit Bild (picture.icon: Adresse) oder Zeichen (picture.svg: SVG-Text)
  _iconButton(text, picture) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'xk-icon';
    button.title = text;
    button.setAttribute('aria-label', text);
    if (picture.svg) {
      button.innerHTML = picture.svg;
    } else {
      const image = document.createElement('img');
      image.src = picture.icon;
      image.alt = '';
      button.append(image);
    }
    return button;
  }

  // Zeigt oben in der Mitte des Bildes (ab overlayTop) kurz eine Meldung, die nach seconds Sekunden von
  // selbst verschwindet. Vorleseprogramme sagen sie an.
  toast(text, seconds) {
    if (!this._toast) {
      this._toast = document.createElement('div');
      this._toast.className = 'xk-toast';
      this._toast.setAttribute('role', 'status');
      this._toast.setAttribute('aria-live', 'polite');
      this._toast.style.top = 100 * (this.toastTop === null ? this.overlayTop : this.toastTop) + '%';
      this._toast.style.left = 100 * this.toastLeft + '%';
      this._stage().append(this._toast);
    }
    this._toast.textContent = text;
    this._toast.classList.add('xk-shown');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this._toast.classList.remove('xk-shown'), 1000 * (seconds || 2.5));
  }

  // Legt ein eigenes Element des Applets über das Bild (Titel, Bedienfeld …). Es wird mit dem Bild groß und
  // klein, wenn seine Maße an der Breite des Rahmens hängen (CSS-Einheit cqw). Liefert das Element.
  addOverlay(node) {
    this._stage().append(node);
    return node;
  }

  // Knopf unten links im Bild, neben dem zum Anhalten: bringt das Applet auf den ganzen Schirm und zurück.
  _addFullscreenButton() {
    const button = document.createElement('button'), root = this.root;
    button.type = 'button';
    button.className = 'xk-icon xk-fullscreen';
    if (this._pauseInDrawing && !this._pauseHidden) button.classList.add('xk-beside-pause');
    const sync = () => {
      const on = document.fullscreenElement === root, label = on ? this.texts.exitFullscreen : this.texts.fullscreen;
      button.innerHTML = on ? SHRINK_SIGN : EXPAND_SIGN;
      button.title = label;
      button.setAttribute('aria-label', label);
      this.invalidate();
    };
    button.addEventListener('click', () => {
      if (document.fullscreenElement === root) document.exitFullscreen();
      else root.requestFullscreen().catch(() => {});
    });
    this._onFullscreenChange = sync;
    document.addEventListener('fullscreenchange', sync);
    sync();
    this._stage().append(button);
  }

  // Rahmen um die Zeichenfläche, in dem Knöpfe und Meldungen über dem Bild liegen können. Er entsteht erst,
  // wenn er gebraucht wird.
  _stage() {
    if (!this.stage) {
      this.stage = document.createElement('div');
      this.stage.className = 'xk-stage';
      this.canvas.before(this.stage);
      this.stage.append(this.canvas);
    }
    return this.stage;
  }

  // Fügt der Bedienleiste einen Schieberegler hinzu, hinter den Knöpfen; mit inDrawing: true liegt er
  // stattdessen unten rechts im Bild, der Name über dem Regler.
  // options = { label, min, max, step, value, format, inDrawing }: format(value) liefert den Text der Anzeige
  // neben dem Regler. onInput(value) wird bei jeder Bewegung des Reglers aufgerufen.
  // Liefert { input, set(value) }; set stellt Regler und Anzeige, ohne onInput aufzurufen (für Werte, die
  // sich von selbst ändern).
  addSlider(options, onInput) {
    const label = document.createElement('label');
    label.className = 'xk-slider';
    const name = document.createElement('span');
    name.textContent = options.label;
    const input = document.createElement('input');
    input.type = 'range';
    input.min = options.min; input.max = options.max; input.step = options.step;
    const readout = document.createElement('output');
    const show = value => {
      readout.textContent = options.format ? options.format(value) : String(value);
      input.setAttribute('aria-valuetext', readout.textContent);         // Vorleseprogramme sagen den angezeigten Wert an
    };
    const set = value => {
      if (document.activeElement !== input || !input.matches(':active')) input.value = value;
      show(value);
    };
    input.value = options.value;
    show(options.value);
    input.addEventListener('input', () => {
      show(Number(input.value));
      onInput(Number(input.value));
      this.invalidate();
    });
    label.append(name, input, readout);
    if (options.inDrawing) {
      label.classList.add('xk-slider-drawing');
      this._stage().append(label);
    } else {
      this._addControl(label);
    }
    return { input, set };
  }

  // hängt ein Bedienelement an die Leiste, vor den Hinweistext
  _addControl(node) {
    const hint = this.controls.querySelector('.xk-hint');
    if (hint) hint.before(node); else this.controls.append(node);
  }

  // beim nächsten Bild neu zeichnen
  invalidate() {
    this._dirty = true;
  }

  setPaused(on) {
    this.paused = on;
    this._syncButton();
    if (this.onPause) this.onPause(on);
  }

  destroy() {
    if (this.loop) this.loop.stop();
    if (this._resize) this._resize.disconnect();
    clearTimeout(this._toastTimer);
    if (this._onFullscreenChange) document.removeEventListener('fullscreenchange', this._onFullscreenChange);
    this.root.innerHTML = '';
  }

  _syncButton() {
    const label = this.paused ? this.texts.resume : this.texts.pause;
    if (this._pauseInDrawing) {
      this.pauseButton.innerHTML = this.paused ? PLAY_SIGN : PAUSE_SIGN;
      this.pauseButton.title = label;
      this.pauseButton.setAttribute('aria-label', label);
    } else {
      this.pauseButton.textContent = label;
    }
    this.pauseButton.setAttribute('aria-pressed', String(this.paused));
  }

  // Schrift der Beschriftung bei scale Bildschirmpixeln je logischem Pixel
  _labelFont(scale) {
    return this.labelSize ? Kit.labelFont(scale, this.labelSize, 10) : Kit.labelFont(scale);
  }

  // Auflösung der Zeichenfläche an ihre Größe auf dem Schirm anpassen
  _fit() {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    if (width === this.canvas.width && this.scale) return;
    this.canvas.width = width;
    this.canvas.height = Math.round(width * this.height / this.width);
    this.scale = width / this.width;
    this.screenScale = this.scale / dpr;
    this.font = this._labelFont(this.screenScale);
    this._dirty = true;
    if (this.onResize) this.onResize(this);
  }
}

Kit.Shell = Shell;
})(globalThis.ExoKit = globalThis.ExoKit || {});
