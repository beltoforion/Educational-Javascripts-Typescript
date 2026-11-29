# Gezeiten durch freien Fall – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Neues Applet `applets/tidal-acceleration`, das zeigt: Gezeiten brauchen keine Rotation, sie brauchen freien Fall.

**Architecture:** Klassische Skripte unter dem Namensraum `globalThis.TidalAcceleration` (Kürzel `TA`) auf dem Baukasten
`shared/exo-kit`, eine Aufgabe je Datei, Aufbau wie `applets/lunar-laser-ranging` und `applets/tidal-friction`.
Rechnung (Feld, Zweikörper, Zustände) ohne Zeichnung und mit `node --test` geprüft; Zeichnung und Bedienung
darauf.

**Tech Stack:** einfaches JavaScript (keine Module, läuft per file://), Canvas 2D, `node:test`.

**Spec:** `docs/superpowers/specs/2026-11-28-tidal-acceleration-design.md`

## Global Constraints

- Ordner `applets/tidal-acceleration/`, Namensraum `TidalAcceleration`, `TA.VERSION = '1.0.0'`.
- Jede Datei: `(function (TA) { 'use strict'; … })(globalThis.TidalAcceleration = globalThis.TidalAcceleration || {});`, Kopfkommentar auf Deutsch, eine Aufgabe.
- Texte de und en (US-Englisch) in `js/texts.js` über `ExoKit.texts(lang, TEXTS)`.
- Zeichnung 960 × 540, `Shell`-Optionen `pauseInDrawing: true, fullscreen: true, version: TA.VERSION, labelSize: 12.5`; Bedienung im Bild, in der Leiste nur Hinweis und Version.
- Physik in km und s: `GM_EARTH = 398600.4`, `GM_MOON = 4902.8` (km³/s²), `R_EARTH = 6371`, `R_MOON = 1737.4` (km). Ursprung = Baryzentrum, es bewegt sich nie.
- Erde dreht sich nie (Sprite immer gleich ausgerichtet). Kein Wasser.
- Ein gemeinsamer Pfeilmaßstab für alle Pfeile (siehe Task 3).
- Website-Ordner `~/Schreibtisch/beltoforion.de` wird nicht angefasst.
- Keine Commits ohne ausdrücklichen Auftrag des Users (statt „Commit“-Schritten: `npm test` grün halten).

## Review Focus

1. Mond ganz an den Rand des Ziehbereichs gezogen, dann „Fallen lassen“: Fall endet ohne Durchdringen, Zurücksetzen auf den Ziehort. → Test in Task 2 `fall from both ends of the drag range stops at stopDistance and returns`.
2. Knopf mitten im Übergang (Pfeile halb geteilt) erneut oder anders gedrückt: kein Sprung, kein Hängenbleiben. → Test in Task 2 `switching during a split transition continues from the current split`.
3. Pause während des Falls, danach weiter: Fall läuft dort weiter, wo er stand (kein Zeitsprung durch großes dt). → Test in Task 2 `step clamps large dt`.
4. „Festhalten“ während des Umlaufs: Mond bleibt auf seinem Bahnpunkt stehen und ist von dort ziehbar. → Test in Task 2 `hold during orbit keeps the current position`.
5. Sehr nah vor dem Anhalten werden Pfeile riesig: Länge bleibt begrenzt, Richtung stimmt. → Test in Task 3 `arrow length saturates below maxLength`.

---

### Task 1: Feld und Zweikörper-Rechnung

**Files:**
- Create: `applets/tidal-acceleration/js/config.js`, `js/tidal-field.js`, `js/two-body.js`
- Test: `applets/tidal-acceleration/test/model.test.js`

**Interfaces:**
- Produces:
  - `TA.config.model` = `{ gmEarth: 398600.4, gmMoon: 4902.8, earthRadius: 6371, moonRadius: 1737.4, minDistance: 2.2*6371, maxDistance: 4.0*6371, startDistance: 3.2*6371, stopGap: 0.5*6371, surfacePoints: 16 }` (Abstände Mittelpunkt–Mittelpunkt in km; `stopDistance = earthRadius + moonRadius + stopGap`).
  - `TA.field.moonAcceleration(point, moon, gmMoon) → [ax, ay]` (km/s², zum Mond hin).
  - `TA.field.tidalAcceleration(point, earth, moon, gmMoon) → [ax, ay]` = Anziehung am Punkt minus Anziehung im Erdmittelpunkt.
  - `TA.field.surfacePoints(earth, radius, count) → [[x, y], …]` gleichmäßig, erster Punkt bei Winkel 0 (+x).
  - `TA.TwoBody`: `static place(distance, angle, settings) → { earth: [x,y], moon: [x,y] }` mit Baryzentrum im Ursprung (Erde bei `-d·m/(M+m)` in Richtung `angle`, Mond bei `+d·M/(M+m)`); `static fallTime(distance, settings)` = Zeit vom Ruhezustand bis Abstand `stopDistance` (numerisch oder geschlossen, Abweichung < 0,1 %); `static orbitPeriod(distance, settings) = 2π·√(d³/(gmEarth+gmMoon))`; `static fallDistance(d0, t, settings)` Abstand nach Fallzeit t ab Ruhe (radialer Zweikörperfall, μ = gmEarth+gmMoon), für t ≥ fallTime gleich `stopDistance`.

- [ ] **Step 1: Tests schreiben** (`test/model.test.js`, lädt `config.js`, `tidal-field.js`, `two-body.js` per `require` wie `applets/lunar-laser-ranging/test/pulse.test.js`)
  - `tidal residual is zero at the centre`: `tidalAcceleration(earth, earth, moon)` = [0, 0].
  - `near side points to the moon, far side away, sides inward`: Mond auf +x bei d = startDistance; Punkt (+R,0): ax > 0; (−R,0): ax < 0; (0,+R): ay < 0, |ax| < |ay|·0,2; (0,−R): ay > 0.
  - `near-side residual approaches 2·gmMoon·R/d³ for large d`: d = 60 R, relative Abweichung < 0,06.
  - `residual grows faster than the shared part`: zwischen d = 3,2 R und d = 2,2 R wächst |Rest bei (+R,0)| um mehr als den Faktor (3,2/2,2)², |Anziehung im Mittelpunkt| um genau diesen Faktor (± 1e-9 relativ).
  - `place keeps the barycentre at the origin`: `gmEarth·earth + gmMoon·moon` = 0 (± 1e-9), Abstand = d.
  - `orbit period for d = 3.2 R is about 7.9 h`: 2,7e4 s < T < 3,0e4 s.
  - `fall from rest reaches stopDistance at fallTime`: `fallDistance(d0, fallTime(d0)) ≈ stopDistance` (± 1 km), monoton fallend auf 50 Stützstellen, `fallDistance(d0, 0) = d0`.
- [ ] **Step 2:** `node --test applets/tidal-acceleration/test/model.test.js` → FAIL (Module fehlen).
- [ ] **Step 3:** Implementieren. `fallDistance` per Integration des radialen Falls d'' = −μ/d² (RK4, Schritt ≤ fallTime/2000) oder über die Zykloiden-Parametrisierung; `fallTime` geschlossen: t(d) = √(d0³/(2μ))·(acos(√(d/d0)) + √((d/d0)(1−d/d0))).
- [ ] **Step 4:** Test erneut → PASS.

### Task 2: Zustände (Festhalten, Fallen, Umkreisen)

**Files:**
- Create: `applets/tidal-acceleration/js/motion.js`; ergänzt `config.js` um `TA.config.timing = { fallSeconds: 6, orbitSeconds: 10, splitSeconds: 1.2, holdSeconds: 1.5, maxStep: 0.1 }`
- Test: `applets/tidal-acceleration/test/motion.test.js`

**Interfaces:**
- Consumes: `TA.TwoBody`, `TA.config.model`, `TA.config.timing`.
- Produces: `class TA.Motion(model, timing)` mit
  - Felder (lesend): `mode` ∈ `'held' | 'falling' | 'orbiting'`, `distance`, `angle` (Richtung Erde→Mond), `split` ∈ [0, 1] (0 volle Pfeile, 1 grau in der Mitte + farbiger Rest), `timeScale` (Simulationssekunden je echter Sekunde, 0 im Zustand held), `bodies` → `{ earth, moon }` aus `TwoBody.place(distance, angle)`.
  - `drag(distance, angle)`: wirkt nur im Zustand held (sonst ohne Wirkung); Abstand auf `[minDistance, maxDistance]` geklemmt.
  - `hold()`, `fall()`, `orbit()`: Ziel setzen. Bewegung beginnt erst, wenn `split` 1 erreicht hat; `hold()` hält sofort an Ort und Stelle an und lässt `split` auf 0 zurücklaufen.
  - `step(dt) → boolean` (ob sich etwas geändert hat), dt auf `maxStep` geklemmt.
  - `onReturn` (Rückruf, optional): wird aufgerufen, wenn ein Fall nach `holdSeconds` von selbst in held zurückspringt (damit die App den Knopf zurückstellt).
  - Fall: `timeScale = fallTime(d0)/fallSeconds`, Ablauf über `fallDistance`; bei stopDistance anhalten, `holdSeconds` stehen bleiben, dann `mode = 'held'`, Mond auf (d0, angle0), `split` läuft zurück.
  - Umlauf: `timeScale = orbitPeriod(d)/orbitSeconds`, Winkel wächst mit 2π/orbitSeconds je echter Sekunde (gegen den Uhrzeigersinn).
  - `orbit()` während des Falls: Umlauf beim aktuellen Abstand (geklemmt auf minDistance). `fall()` während des Umlaufs: Fall vom aktuellen Ort.

- [ ] **Step 1: Tests schreiben** (`test/motion.test.js`)
  - `starts held at startDistance with split 0`.
  - `drag clamps distance to the allowed range`: drag(1, 0) → minDistance; drag(1e9, 0) → maxDistance; angle übernommen.
  - `fall waits for the split, then takes about fallSeconds`: nach `fall()` und 1,0 s ist distance unverändert; nach splitSeconds + fallSeconds (in Schritten von 1/60 s) ist distance = stopDistance (± 1 km).
  - `fall from both ends of the drag range stops at stopDistance and returns`: für minDistance und maxDistance; nach weiteren holdSeconds + splitSeconds: mode held, distance = d0, split = 0, onReturn genau einmal gerufen.
  - `orbit keeps the distance and turns once in orbitSeconds`: Winkelzuwachs nach splitSeconds + orbitSeconds = 2π (± 0,01), distance konstant.
  - `hold during orbit keeps the current position`: Winkel und Abstand beim Druck bleiben; danach ist drag wieder wirksam.
  - `switching during a split transition continues from the current split`: fall(), 0,6 s, hold(): split nimmt ab dem erreichten Wert ab, ohne Sprung (Differenz zwischen zwei Schritten ≤ 1/60/splitSeconds + 1e-9).
  - `step clamps large dt`: step(5) bewegt höchstens wie step(maxStep).
- [ ] **Step 2:** `node --test applets/tidal-acceleration/test/motion.test.js` → FAIL.
- [ ] **Step 3:** `motion.js` implementieren.
- [ ] **Step 4:** Test → PASS.

### Task 3: Zeichnung, Bedienung, Seiten

**Files:**
- Create: `applets/tidal-acceleration/js/arrow-scale.js`, `js/texts.js`, `js/icons.js`, `js/drag-input.js`, `js/scene-view.js`, `js/app.js`, `index.html`, `embed.html`; ergänzt `config.js` um `TA.config.view`
- Test: `applets/tidal-acceleration/test/view.test.js` (nur `arrow-scale.js`)

**Interfaces:**
- Consumes: `TA.field.*`, `TA.Motion`, `TA.config.*`, `ExoKit.Shell`, `ExoKit.Sprites` (`earth`, `moon`, `center_of_mass` aus `shared/exo-kit/assets/sprites/`), `ExoKit.draw.text`.
- Produces:
  - `TA.config.view = { width: 960, height: 540, labelSize: 12.5, centreX: 480, centreY: 270, kmPerPixel: 4.0*6371/240, maxArrow: 120, startArrow: 60 }` (Pixel; Erdradius damit ≈ 60 px). Maßstab so, dass die Mondbahn bei maxDistance (Radius ≈ 238 px) ins Bild passt.
  - `TA.arrowLength(magnitude, scale, maxLength) → px` = `maxLength · tanh(magnitude·scale / maxLength)`; `scale` (px je km/s²) so gewählt, dass der volle Pfeil auf der zugewandten Seite bei startDistance `startArrow` px lang ist.
  - `TA.mount(root, { lang, assetPath }) → { setPaused, destroy }` (Schnittstelle wie die übrigen Applets).
- Zeichnung (`scene-view.js`, Klasse `SceneView`, `draw(ctx, motion)`):
  - Erde (Sprite, feste Ausrichtung), Mond, Baryzentrum (`center_of_mass`), im Zustand orbiting die Mondbahn dünn.
  - `surfacePoints` Pfeile. Bei `split = 0`: weiße volle Pfeile an Punkten und im Mittelpunkt. Für `split = s > 0`: grauer gemeinsamer Pfeil (= Anziehung im Mittelpunkt) mit Fußpunkt `lerp(punkt, mittelpunkt, s)`, Deckkraft der grauen Pfeile außerhalb der Mitte `1 − s`; farbiger Rest am Punkt mit Deckkraft `s`; volle weiße Pfeile mit Deckkraft `1 − s`. Bei s = 1 bleibt ein grauer Pfeil im Mittelpunkt und die farbigen Reste an der Oberfläche.
  - Oben links: Zustandszeile (`texts.held | falling | orbiting`), darunter im Fall/Umlauf `texts.timeLapse` mit gerundetem `timeScale` („Zeitraffer 1 : 600“).
- Bedienung (`app.js`): `shell.addIconChoice` mit drei Knöpfen unten rechts (`iconPlace`), Zeichen aus `icons.js` (Stecknadel = festhalten, zwei aufeinander zeigende Pfeile = fallen lassen, Kreispfeil = umkreisen), `shell.toast` mit dem Zustandsnamen beim Umschalten; `motion.onReturn` stellt die Auswahl mit `set('held')` zurück. `drag-input.js`: Mond anfassen (Zeiger innerhalb Mondradius + 12 px) und ziehen, nur im Zustand held; Zeigerort in logische Pixel nach dem Muster `applets/retroreflector/js/tilt-input.js` (`_at`), daraus Abstand und Winkel relativ zum Baryzentrum (Mondposition = d·M/(M+m)).
- Texte (de/en): `held`, `falling`, `orbiting`, `timeLapse`, `hold`, `fall`, `orbit` (Knopfnamen), `modes` (Gruppenname), `hint` („Ziehe den Mond mit der Maus. Abstand verkürzt, Größen und Massen im richtigen Verhältnis.“), `aria`.
- Seiten: `index.html` (Demo mit Erklärung: Botschaft, was grau/farbig bedeutet, was verkürzt/gerafft ist), `embed.html?lang=en` nach Vorbild `applets/lunar-laser-ranging`.

- [ ] **Step 1: Test schreiben** (`test/view.test.js`)
  - `arrow length is proportional for small values`: `arrowLength(1e-9, 1e6, 60)` ≈ 1e-3 (± 1e-6).
  - `arrow length saturates below maxLength`: für magnitude·scale = 1e4 gilt 59 < L < 60; monoton steigend auf 20 Stützstellen.
- [ ] **Step 2:** `node --test applets/tidal-acceleration/test/view.test.js` → FAIL.
- [ ] **Step 3:** `arrow-scale.js`, dann Texte, Zeichen, Zeichnung, Eingabe, App, Seiten.
- [ ] **Step 4:** Test → PASS; alle drei Testdateien grün.
- [ ] **Step 5: Im Browser prüfen** (lokaler Server im Repository, `applets/tidal-acceleration/embed.html`): Start festgehalten mit weißen Pfeilen; Mond ziehbar, an den Bereichsgrenzen gestoppt; „Fallen lassen“ zeigt den Übergang, dann Fall ~6 s, Halt vor Berührung, Rücksprung, Knopf wieder auf Festhalten; „Umkreisen“ ein Umlauf ~10 s, Rest-Muster dreht mit; auf der abgewandten Seite ist der farbige Rest bei startDistance mindestens 10 px lang; keine Konsolenfehler; `embed.html?lang=en` englisch.

### Task 4: Eintragen

**Files:**
- Modify: `package.json` (Skript `test`: `applets/tidal-acceleration/test/model.test.js applets/tidal-acceleration/test/motion.test.js applets/tidal-acceleration/test/view.test.js` anhängen), `index.html` (Eintrag `tidal-acceleration` in der Liste, alphabetisch; `article: { de: 'de/gezeiten', en: 'en/tides' }`), `.vscode/launch.json` (Eintrag wie `lunar-laser-ranging`), `README.md` (falls dort Applets aufgezählt sind, Zeile ergänzen)
- Create: `shared/previews/tidal-acceleration.jpg` (Bildschirmfoto im Zustand freier Fall mit farbigen Resten, Größe wie die übrigen Vorschaubilder)

- [ ] **Step 1:** Einträge vornehmen.
- [ ] **Step 2:** `npm test` → alle Tests grün; Übersicht `index.html` im Browser zeigt die Kachel mit Vorschaubild und Link.
