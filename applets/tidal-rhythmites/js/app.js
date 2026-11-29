(function (R) {
  'use strict';

  const words = {
    de: {
      section: 'Sedimentquerschnitt', sand: 'Sand', mud: 'Schlamm', sea: 'Seewärts', land: 'Landwärts',
      older: 'Ältere Lagen', play: 'Abspielen', pause: 'Pause', reset: 'Zum Anfang', speed: 'Wiedergabegeschwindigkeit', pace: 'Tempo',
      time: 'Modellzeit', cycle: 'Zyklus', chart: 'Gezeitenzyklus', level: 'Wasserstand', flow: 'Strömung',
      tideLabel: '1 Tide', chooseTime: 'Zeitpunkt im Diagramm wählen', phases: 'Phasen erkunden', info: 'Zum Modell', close: 'Schließen',
      low: 'Niedrigwasser', flood: 'Flutstrom', high: 'Hochwasser', ebb: 'Ebbstrom',
      lowHint: 'Schlamm sinkt', floodHint: 'Sand landwärts', highHint: 'Schlamm sinkt', ebbHint: 'Sand seewärts',
      depositing: 'Ablagerung bei', floodTitle: 'Sand wandert landwärts', ebbTitle: 'Sand wandert seewärts', mudTitle: 'Schlamm setzt sich ab',
      floodNote: 'Sandkörner springen über den Boden. Hinter den Rippelkämmen wachsen zum Land geneigte Sandlagen.',
      ebbNote: 'Die Strömung trägt Sand zurück zum Meer. Die neuen Sandlagen sind entgegengesetzt zur Flutlage geneigt.',
      lowNote: 'Bei niedrigem Wasserstand kommt die Strömung zur Ruhe. Feine Schlammpartikel sinken auf die Sandrippel.',
      highNote: 'Bei hohem Wasserstand kommt die Strömung zur Ruhe. Feiner Schlamm bedeckt den Sand des Flutstroms mit einer dünnen Lage.',
      sceneAlt: 'Wasserkörper über einem aufgeschnittenen Sedimentprofil. Ältere Lagen liegen unten.',
      chartAlt: 'Wasserstand und Strömung über einen Zyklus. Die Markierungen zeigen den gewählten Zeitpunkt.',
      infoTitle: 'Wie das Modell funktioniert',
      info1: 'Eine Tide dauert hier rund 12 Stunden und 25 Minuten. Der Wasserstand schwankt um den mittleren Pegel. Positive Strömungswerte bedeuten Transport zum Land, negative Werte Transport zum Meer.',
      info2: 'Wie in der Vorlage fällt Stillwasser in diesem idealisierten Modell mit Hoch- und Niedrigwasser zusammen. Ab 0,28 m/s lagert sich Sand ab. Bei geringerer Strömung setzt sich Schlamm ab. In der Natur hängen diese Übergänge vom Ort und vom Sediment ab.',
      info3: 'Die Schichtdicken sind zur besseren Sichtbarkeit überhöht. Die untersten Lagen bilden den vorhandenen Untergrund. Der Zeitregler umfasst drei Zyklen. Die Klammer markiert die Ablagerungen der letzten vollständigen Tide. Dazu gehören zwei gegensinnig geschichtete Sandlagen und die Schlammlagen der Stillwasserphasen.',
      source: 'Grafische Vorlage von Page Quinton', tideSource: 'Gezeitenperiode bei NOAA'
    },
    en: {
      section: 'Sediment cross-section', sand: 'Sand', mud: 'Mud', sea: 'Seaward', land: 'Landward',
      older: 'Older beds', play: 'Play', pause: 'Pause', reset: 'Back to start', speed: 'Playback speed', pace: 'Speed',
      time: 'Model time', cycle: 'Cycle', chart: 'Tidal cycle', level: 'Water level', flow: 'Current',
      tideLabel: '1 tide', chooseTime: 'Select a time on the chart', phases: 'Explore the phases', info: 'About the model', close: 'Close',
      low: 'Low tide', flood: 'Flood current', high: 'High tide', ebb: 'Ebb current',
      lowHint: 'Mud settles', floodHint: 'Sand landward', highHint: 'Mud settles', ebbHint: 'Sand seaward',
      depositing: 'Deposit at', floodTitle: 'Sand moves landward', ebbTitle: 'Sand moves seaward', mudTitle: 'Mud settles',
      floodNote: 'Ripples migrate landward. Sand collects on their lee sides in inclined laminae.',
      ebbNote: 'Ripples migrate seaward. The new sand laminae dip in the opposite direction.',
      lowNote: 'The current slows around low tide. Fine mud settles out and drapes the ripples.',
      highNote: 'The current reverses around high tide. Fine mud settles in a thin layer over the sand.',
      sceneAlt: 'A body of water above a sediment cutaway. Older deposits lie at the bottom.',
      chartAlt: 'Water level and current during a tidal cycle. Markers show the selected time.',
      infoTitle: 'How the model works',
      info1: 'One tide lasts about 12 hours and 25 minutes. Water level is measured from mean level. A positive current flows towards land and a negative current flows towards the sea.',
      info2: 'In this idealized model, slack water coincides with high and low tide, as in the reference diagram. Sand accumulates at current speeds of 0.28 m/s or more. Mud settles at lower speeds. In nature these transitions depend on the location and the sediment.',
      info3: 'Bed thicknesses are exaggerated for visibility. The lowest beds form the existing substrate. The timeline covers three cycles. The bracket marks the deposits of the last complete tide, including two sand beds with opposite dips and the mud deposited at slack water.',
      source: 'Reference diagram by Page Quinton', tideSource: 'Tidal period at NOAA'
    }
  };

  const drawings = {
    layers: '<path d="m3 8 9-4 9 4-9 4zM3 12l9 4 9-4M3 16l9 4 9-4"/>',
    chart: '<path d="M3 18V5m0 13h18M5 14c3 0 3-7 6-7s3 6 5 6 3-3 5-3"/>',
    play: '<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M7 5h3v14H7zm7 0h3v14h-3z" fill="currentColor" stroke="none"/>',
    reset: '<path d="M4.5 11a7.5 7.5 0 1 1 1.8 6.1M4 5v6h6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    chevron: '<path d="m7 10 5 5 5-5"/>',
  };
  const phases = ['low', 'flood', 'high', 'ebb'];
  function icon(key) {
    return '<svg class="tr-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + drawings[key] + '</svg>';
  }

  R.mount = function (root, options = {}) {
    const lang = options.lang === 'en' ? 'en' : 'de', t = words[lang], model = R.model;
    const number = new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' });
    const hours = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
    const app = document.createElement('div');
    app.className = 'rhythmite';
    app.lang = lang;
    app.innerHTML = `
      <div class="workbench">
        <section class="panel specimen">
          <header class="panel-head"><h2>${icon('layers')}${t.section}</h2>
            <div class="materials"><span><i class="sand-key"></i>${t.sand}</span><span><i class="mud-key"></i>${t.mud}</span></div>
          </header>
          <div class="scene-wrap">
            <div class="orientation" aria-hidden="true"><span>⟵ &nbsp;${t.sea}</span><span>${t.land}&nbsp; ⟶</span></div>
            <canvas class="scene" role="img" aria-label="${t.sceneAlt}"></canvas>
            <span class="older">${t.older}</span>
          </div>
          <div class="transport">
            <button class="play" type="button"></button>
            <button class="reset" type="button" title="${t.reset}" aria-label="${t.reset}">${icon('reset')}</button>
            <label class="speed"><span>${t.pace}</span><select title="${t.speed}" aria-label="${t.speed}"><option value="0.5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select>${icon('chevron')}</label>
            <label class="timeline"><span>${t.time}<b class="time-value"></b></span>
              <input type="range" min="0" max="${model.cycles}" step="0.0001" aria-label="${t.time}">
            </label>
          </div>
          <section class="phase-section" aria-labelledby="phase-heading">
            <div class="phase-head"><h2 id="phase-heading">${t.phases}</h2></div>
            <div class="phase-grid">${phases.map(key => `<button class="phase" type="button" data-phase="${key}"><span><b>${t[key]}</b><small>${t[key + 'Hint']}</small></span></button>`).join('')}</div>
          </section>
        </section>
        <section class="panel analysis">
          <div class="deposit">
            <div class="deposit-head"><div class="section-label"></div><button class="info" type="button">${icon('info')}${t.info}</button></div>
            <div class="deposit-title"><i class="deposit-chip"></i><h3></h3></div>
            <p></p>
          </div>
          <header class="panel-head"><h2>${icon('chart')}${t.chart}</h2><span class="cycle"></span></header>
          <div class="plot">
            <div class="readings"><div><span>${t.level}</span><b class="level"></b> <small>m</small></div><div><span>${t.flow}</span><b class="flow"></b> <small>m/s</small></div></div>
            <canvas class="chart" role="slider" tabindex="0" aria-label="${t.chooseTime}" aria-description="${t.chartAlt}" aria-valuemin="0" aria-valuemax="${model.cycles * model.periodHours}"></canvas>
            <div class="plot-note">${t.chooseTime}</div>
          </div>
        </section>
      </div>
      <dialog><div class="dialog-head"><h2>${t.infoTitle}</h2><button class="dismiss" type="button" aria-label="${t.close}">${icon('close')}</button></div>
        <p>${t.info1}</p><p>${t.info2}</p><p>${t.info3}</p>
        <p class="sources"><a href="https://commons.wikimedia.org/wiki/File:Tidal_Rhythmites.jpg" target="_blank" rel="noopener">${t.source}</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a><br><a href="https://tidesandcurrents.noaa.gov/about_harmonic_constituents" target="_blank" rel="noopener">${t.tideSource}</a></p>
      </dialog>`;
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = R.stylesheet;
    shadow.append(style, app);
    root.append(host);
    const get = selector => app.querySelector(selector);
    const canvas = get('.scene'), chart = get('.chart'), slider = get('input'), play = get('.play'), speed = get('select');
    const cycle = get('.cycle'), timeValue = get('.time-value'), level = get('.level'), flow = get('.flow');
    const depositLabel = get('.section-label'), chip = get('.deposit-chip'), bedName = get('.deposit h3'), note = get('.deposit p');
    const dialog = get('dialog'), buttons = Array.from(app.querySelectorAll('.phase'));
    dialog.setAttribute('aria-label', t.infoTitle);
    speed.options[0].text = hours.format(0.5) + '×';
    const drawScene = R.createScene(canvas, t.tideLabel);
    let time = 1.25, paused = true, previousPhase = null;

    function setPaused(on) {
      paused = Boolean(on);
      const label = paused ? t.play : t.pause;
      play.innerHTML = icon(paused ? 'play' : 'pause') + '<span>' + label + '</span>';
      play.setAttribute('aria-label', label);
      play.title = label;
    }
    function render() {
      const state = model.stateAt(time);
      drawScene(state);
      R.drawChart(chart, state, hours, t[state.phase]);
      cycle.textContent = t.cycle + ' ' + (state.cycle + 1) + ' / ' + model.cycles;
      const minutes = Math.round(time * model.periodHours * 60);
      timeValue.textContent = Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0') + ' min';
      chart.setAttribute('aria-valuenow', (time * model.periodHours).toFixed(4));
      chart.setAttribute('aria-valuetext', timeValue.textContent + ', ' + t[state.phase]);
      slider.value = time;
      slider.setAttribute('aria-valuetext', timeValue.textContent);
      slider.style.setProperty('--progress', time / model.cycles * 100 + '%');
      const signed = value => number.format(Math.round(value * 100) / 100 || 0);
      level.textContent = signed(state.waterMetres);
      flow.textContent = signed(state.current);
      if (previousPhase !== state.phase) {
        previousPhase = state.phase;
        buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.phase === state.phase)));
        depositLabel.textContent = t.depositing + ' ' + (lang === 'en' ? t[state.phase].toLowerCase() : t[state.phase]);
        chip.className = 'deposit-chip ' + state.material + '-key';
        bedName.textContent = state.material === 'sand' ? t[state.phase + 'Title'] : t.mudTitle;
        note.textContent = t[state.phase + 'Note'];
      }
    }
    function seek(value) {
      if (!Number.isFinite(value)) return;
      time = model.clampTime(value);
      render();
    }
    play.onclick = () => {
      if (paused && time >= model.cycles) seek(0);
      setPaused(!paused);
    };
    get('.reset').onclick = () => { setPaused(true); seek(0); };
    slider.oninput = () => { setPaused(true); seek(slider.valueAsNumber); };
    buttons.forEach((button, i) => {
      button.onclick = () => {
        setPaused(true);
        seek(model.stateAt(time).cycle + i / 4);
      };
    });
    // Give both time controls useful keyboard increments (ten minutes or one hour).
    chart.onkeydown = slider.onkeydown = event => {
      const steps = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 60, PageDown: -60 };
      let target = time + steps[event.key] / (60 * model.periodHours);
      if (event.key === 'Home') target = 0;
      if (event.key === 'End') target = model.cycles;
      if (!Number.isFinite(target)) return;
      event.preventDefault();
      setPaused(true);
      seek(target);
    };
    chart.onclick = event => {
      setPaused(true);
      const fraction = R.chartFraction(event.clientX - chart.getBoundingClientRect().left, chart.clientWidth);
      seek(model.stateAt(time).cycle + fraction);
    };
    get('.info').onclick = () => { setPaused(true); dialog.showModal(); };
    get('.dismiss').onclick = () => dialog.close();
    dialog.onclick = event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    };

    const observer = new ResizeObserver(render);
    observer.observe(canvas);
    observer.observe(chart);
    const loop = new ExoKit.FrameLoop(app, dt => {
      if (paused) return;
      time = model.clampTime(time + dt * Number(speed.value) / 20);
      if (time === model.cycles) setPaused(true);
      render();
    });
    setPaused(true);
    render();
    document.fonts.ready.then(() => { if (host.isConnected) render(); });
    return { setPaused, seek, destroy() { observer.disconnect(); loop.stop(); host.remove(); } };
  };
})(globalThis.TidalRhythmites = globalThis.TidalRhythmites || {});
