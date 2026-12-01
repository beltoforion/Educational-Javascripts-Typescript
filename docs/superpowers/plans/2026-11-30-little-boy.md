# Little Boy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Das Unity-Applet „Little Boy“ als `applets/little-boy` in JavaScript nachbauen: gleiches Modell, gleiche Rechnung, zeitgemäße Bedienung.

**Architecture:** Rechnung ohne DOM (Atomgitter, Kapsel-Kugel-Test, Zustandsmaschine im festen Takt von 0,02 s), eigener WebGL-2-Renderer mit nachgebildetem Unity-Standard-Shader, Rahmen aus `shared/exo-kit` (`Shell`), Bedienung als HTML über dem Bild. Alle Zahlen der Unity-Szene stehen in `js/config.js`.

**Tech Stack:** Klassische Browser-Skripte unter dem Namensraum `LittleBoy` (keine Module, kein Build), WebGL 2, `node --test` für die Rechnung, ein Node-Skript für die Umwandlung des Hüllenmodells.

**Spec:** `docs/superpowers/specs/2026-11-30-little-boy-design.md`

## Global Constraints

- Seiten laufen per Doppelklick (`file://`): keine ES-Module, kein Netz, keine Fremdbibliothek.
- Eine Aufgabe je Datei; Namen mit Bindestrich; Kommentare deutsch; Texte de und en (US-Englisch) in `js/texts.js`.
- Koordinaten wie in Unity (x rechts, y oben, z nach vorn, linkshändig); Kanonenachse entlang z.
- Zahlen des Originals nur in `js/config.js`, mit Herkunft im Kommentar; keine Zahl doppelt.
- Kontrollzahlen: 1932 Atome (1470 Projektil, 462 Ziel); Wertung < 30 % „nicht gezündet“, < 60 % „verpufft“, sonst „Kettenreaktion“; Regler 0…100 → p = 10^(−3 + 0,02·Wert) je Sekunde, bei 0 kein Zerfall.
- Zeichnung 960 × 540, `labelSize` 12,5, Vollbild, Version im Bild (`LittleBoy.VERSION = '1.0.0'`).
- Das alte `Atomic bomb.OBJ` kommt nicht ins Repository; die Namensnennung aus `CREDITS.md` steht auf der Demo-Seite.
- Nicht committen (der User committet selbst), nichts in den Website-Ordner schreiben.

## Review Focus

- WebGL 2 fehlt oder der Kontext geht verloren → verständliche Meldung im Bild statt leerer Fläche oder Ausnahme.
- Zurücksetzen mitten im Flug oder mitten in der Kettenreaktion → Ausgangszustand, Projektil steht, keine Strahlen bleiben stehen.
- Regler auf 0 und Initiatoren aus → Projektil hält am Anschlag, nach 1 s Wertung „nicht gezündet“ (kein Hängenbleiben).
- Fenster lange verdeckt oder Bildrate niedrig → höchstens eine begrenzte Zahl Takte je Bild, kein Nachholen im Block.
- `js/casing-mesh.js` fehlt → Applet läuft ohne Hülle, der Schalter „Hülle zeigen“ ist gesperrt.

---

### Task 1: Zahlen, Geometrie und Atomgitter

**Files:** Create `applets/little-boy/js/config.js`, `js/geometry.js`, `js/atom-lattice.js`, `test/lattice.test.js`, `test/geometry.test.js`

**Interfaces (Produces):**
- `LittleBoy.VERSION`, `LittleBoy.config` (eingefroren): `model` (atomSize 0.08, atomDist 0.3, neutronPathLength 3, impulse −2, tick 0.02, scoreDelay 1, hitMargin, decay {min 0.001, max 0.1, steps 100, start 10}), `assembly` (Lagen und Maße von Projektil, Ziel, Rohr, Stab, Anschlag, Initiatoren), `materials`, `lights`, `camera`, `view`.
- `LittleBoy.geometry`: `unityEuler(xDeg, yDeg, zDeg) → [9 Zahlen, zeilenweise]`, `rotate(m, v) → [x,y,z]`, `quatToMatrix(x,y,z,w)`, `capsuleHitsSphere(ax,ay,az, bx,by,bz, cx,cy,cz, reach) → boolean` (Strecke a–b, Kugelmitte c, reach = Summe der Radien), `boxHitsSphere`, `boxHitsBox` (achsparallel).
- `LittleBoy.atomLattice(outer, inner, length, dist) → Float32Array` (x, y, z je Atom, z entlang der Achse; Schleifen und Vergleiche in einfacher Genauigkeit wie `CylinderSpawn`).

- [ ] Tests: `atomLattice(2,1,4,0.3)` hat 1470 Punkte, `atomLattice(1,0,4,0.3)` 462; 14 Lagen von −2 bis 1,9; kein Punkt mit r > außen oder r < innen. `unityEuler(0,90,0)·(0,0,1) = (1,0,0)`, `unityEuler(90,0,0)·(0,0,1) = (0,−1,0)`, `unityEuler(0,0,90)·(1,0,0) = (0,1,0)`; `capsuleHitsSphere` trifft in der Mitte, an beiden Enden (Halbkugel) und verfehlt knapp daneben und hinter dem Ende.
- [ ] Implementieren, `node --test applets/little-boy/test/lattice.test.js applets/little-boy/test/geometry.test.js` → grün.

### Task 2: Simulation

**Files:** Create `js/neutron-paths.js`, `js/initiators.js`, `js/simulation.js`, `test/simulation.test.js`

**Interfaces (Produces):**
- `LittleBoy.neutronDirection(random) → [x,y,z]`: rx = random()·360, rz = random()·180 − 90, Richtung = `unityEuler(rx,0,rz)·(0,1,0)`.
- `LittleBoy.initiatorBeams(position, cfg) → [{ from:[3], to:[3] }]`: 3 Ringe × 18 Strahlen, α = 90 − (n+1)·22, β = i·20, Richtung = `unityEuler(β,90,α)·(0,1,0)`, Länge 2·neutronPathLength.
- `new LittleBoy.Simulation(config, random)` mit `reset()`, `fire()`, `step()` (ein Takt), `advance(dt) → Zahl der Takte` (höchstens `view.maxTicksPerFrame`), `setDecaySteps(value)`, `setInitiators(on)`; lesbar: `state` (`'ready' | 'running' | 'done'`), `time`, `total`, `decayed`, `percentage`, `verdict` (`null | 'failed' | 'fizzled' | 'chain'`), `projectileZ`, `groups` (je Gruppe: `local` Float32Array, `alive` Uint8Array, `offset [3]`), `paths` (Float32Array: ax,ay,az,bx,by,bz,Farbe je aktivem Pfad, `pathCount`), `beams` (aktive Initiatorstrahlen), `decayProbability`.
- Taktfolge wie im Entwurf: Stoß, Bewegung, Anschlag (Initiatoren als Kugeln r = 0,1, Anschlag als Quader), Pfade und Strahlen gegen lebende Atome, dann Atome Alive → AboutToDecay → Decaying → Decayed.

- [ ] Tests (Zufall mit festem Startwert): 1932 Atome nach `reset()`; ohne Zerfall und mit Initiatoren hält das Projektil bei z ∈ (−0,4125; −0,3725], ohne Initiatoren bei z ∈ (−0,5325; −0,4925]; Flugdauer 5,4…5,5 s; Regler 0 und Initiatoren aus → `verdict === 'failed'`, `decayed === 0`, `state === 'done'` nach Anschlag + 1 s; Initiatoren an, Regler 0 → Zerfälle beginnen im Takt nach dem Anschlag; ein einzelner Pfad lässt genau die Atome auf seiner Strecke zerfallen, eines je Takt-Generation später; `reset()` mitten im Lauf stellt alles zurück; `fire()` wirkt nur im Zustand `ready`; `advance(10)` rechnet höchstens `maxTicksPerFrame` Takte; Neutronenrichtung: Mittel von |x| über 20 000 Züge ≈ 2/π (±0,01), nicht 0,5.
- [ ] Implementieren, Tests grün.

### Task 3: Hülle umwandeln

**Files:** Create `tools/convert-casing.mjs`, `js/casing-mesh.js` (erzeugt), `test/casing.test.js`

- `node applets/little-boy/tools/convert-casing.mjs <datei.glb>` liest das erste Netz, bildet es auf Applet-Koordinaten ab (Modell +x → Welt −z, +y → +y, z → x; Rumpfradius 1,0 → `assembly.casing.bodyRadius` 3,9; Nasenspitze bei z = −6,23; Achse bei x = 0, y = −0,2), richtet die Dreiecke nach den Normalen aus und schreibt `LittleBoy.casingMesh = { positions, normals, indices, bounds, credit }` als Base64 (Orte 16 Bit über den Hüllquader, Normalen 16 Bit, Indizes 16 Bit), mit Quellenangabe im Dateikopf.
- `LittleBoy.decodeCasing(mesh) → { positions: Float32Array, normals: Float32Array, indices: Uint16Array }` in `js/casing-mesh.js`.
- [ ] Test: 7232 Punkte, 10134 Dreiecke; Hüllquader z von −6,23 bis rund 21,1; größter Abstand von der Achse im Rumpf 3,9 ± 0,05; jede Normale Länge 1 ± 0,01; für ≥ 99 % der Dreiecke zeigt die Flächennormale in die Richtung der Punktnormalen.

### Task 4: Renderer

**Files:** Create `js/math3d.js`, `js/meshes.js`, `js/shaders.js`, `js/renderer.js`, `js/orbit-camera.js`, `test/math3d.test.js`, `test/meshes.test.js`, `test/camera.test.js`

**Interfaces (Produces):**
- `LittleBoy.math3d`: `perspectiveLH(fovYDeg, aspect, near, far)`, `viewFromPose(position, rotation3x3)`, `multiply(a, b)`, `transformPoint(m, p)` (4×4 spaltenweise als Float32Array).
- `LittleBoy.meshes`: `cylinder(segments) → { positions, normals, indices }` (Radius 1, Achse y von −1 bis 1, mit Deckeln, wie Unitys Zylinder in halber Größe), `sphere(rings, segments)` (Radius 1).
- `new LittleBoy.OrbitCamera(cameraConfig)`: `reset()`, `turn(dYaw, dPitch)`, `zoom(factor)`, `pose() → { position, rotation }`; Startlage = Szene (Ort (20,4; 10,4; 2,72), Drehung aus dem Quaternion der Szene, Bildwinkel 56°).
- `new LittleBoy.Renderer(canvas, config)`: `resize(w, h)`, `render(frame)`, `frame = { camera, opaque: [{ mesh, model, material }], spheres: [{ positions, alive, offset, radius, material }], cylinders: { data, count }, transparent: [{ mesh, model, material, center }] }`; `LittleBoy.Renderer.supported()`.
- [ ] Tests: Kamera-Startlage bildet die Rohrmitte in die Bildmitte ± 0,35 (normierte Koordinaten) ab; `turn(0,0)` und `reset()` ändern nichts; Zoom ändert nur den Abstand; Zylinder: alle Punkte auf Radius ≤ 1, Normalen Länge 1, Dreiecke nach außen; Kugel ebenso.
- [ ] Sichtprüfung im Browser folgt in Task 6.

### Task 5: Applet zusammensetzen

**Files:** Create `js/texts.js`, `js/scene-view.js`, `js/hud.js`, `js/app.js`, `little-boy.css`, `index.html`, `embed.html`; Modify `shared/exo-kit/js/shell.js` (neue Methode `addOverlay(node)`), `shared/exo-kit/exo-kit.css` (nichts Applet-Eigenes).

- `LittleBoy.SceneView(config, casing)`: `frame(simulation, camera, options) → frame` für den Renderer (Projektil-, Zielzylinder, Rohr, Stab, Anschlag, Initiatoren, Atome, Pfade, Strahlen, Hülle).
- `LittleBoy.Hud(shell, texts, handlers)`: Titel, Zähler, Ergebnis, Feld unten rechts (Start, Zurücksetzen, „Hülle zeigen“, „Initiatoren“, Regler); `update(simulation)`, `setCasingAvailable(bool)`.
- `LittleBoy.mount(element, { lang }) → { fire, reset, setPaused, destroy }`.
- [ ] Demo-Seite mit Beschreibung, Hinweisen (was vom Original abweicht) und Namensnennung; `embed.html?lang=en`.
- [ ] Im Browser öffnen (`file://` und lokaler Server): keine Fehler in der Konsole, Start → Flug → Wertung, Zurücksetzen, beide Schalter, Regler, Pause, Vollbild, Drehen, Zoomen, Doppelklick.

### Task 6: Abgleich mit dem Original

- [ ] Look: Startansicht ohne Hülle bei 960 × 600 neben `unity-nocasing.png` legen; Himmelslicht, Spiegelung und Glanz in `config.view.sky` abstimmen, bis Anschlag, Rohr, Zylinder und Atome in Farbe und Helligkeit übereinstimmen (Vergleich von Farbwerten an festen Bildstellen).
- [ ] Rechnung: Original-Build je fünfmal mit (Regler 0, Initiatoren an), (Regler 0, Initiatoren aus) und (Regler 10, Initiatoren an) laufen lassen, Endanteile notieren; im Port je 200 Läufe mit `hitMargin` 0 und 0,02; den Wert wählen, dessen Verteilung zum Original passt, und im Kommentar von `config.js` begründen.
- [ ] Hülle: Startansicht mit Hülle prüfen (Rohr und Zylinder sichtbar, Hülle umschließt alles).

### Task 7: Einbinden

**Files:** Modify `index.html` (Übersicht), `README.md`, `package.json` (Tests), `.vscode/launch.json`; Create `shared/previews/little-boy.jpg`

- [ ] `npm test` grün (alle bisherigen Tests und die neuen).
- [ ] Vorschaubild aus dem laufenden Applet; Eintrag in Übersicht und README wie bei den anderen Applets.
- [ ] Gedächtnisnotiz `little-boy-applet.md` auf den Stand bringen.
