# Little Boy – Entwurf

Stand 2026-11-30. Neues Applet `applets/little-boy`: Port des Unity-Applets „Little Boy“
(`~/Dokumente/GitHub/LittleBoy`, Unity 2018.3) nach JavaScript.

## Absicht

Auftrag des Users (Wortlaut): „Ich möchte das du das applet von unity nach javascript portierst. Modernisiere
die UI aber behalte die details des Modells. Gleiche farben, gleiche dimensionen, gleicher look. Lege ein neues
apples dafür an“.

Das Applet zeigt die Zündung einer Atombombe nach dem Kanonenprinzip: Ein hohler Projektilzylinder aus
Uran-235 wird über einen Zielzylinder geschossen. Jedes Atom kann spontan zerfallen; ein zerfallendes Atom
sendet zwei Neutronen auf zufälligen Geraden aus, jedes Atom auf einer solchen Geraden zerfällt ebenfalls.
Zerfällt zu früh zu viel, verpufft die Bombe.

## Ziele

- Das 3D-Modell stimmt mit dem Original überein: alle Maße, Lagen, Farben und Durchsichtigkeiten aus
  `ChainReaction.unity`, den Prefabs und den Materialien; Kamera, Lichter und Hintergrundfarbe ebenso. Das Bild
  der Startansicht soll neben dem Original-Build (Referenzbilder aus dem alten WebGL-Build) als dasselbe
  Applet erkennbar sein.
- Die Rechnung folgt dem Original: Atomgitter wie `CylinderSpawn` (1932 Atome: 1470 Projektil, 462 Ziel),
  Zustandsfolge der Atome wie `AtomController`, Neutronenrichtungen mit derselben Zufallsverteilung, vier
  Initiatoren mit je 3 × 18 Strahlen, Projektil mit 2 Einheiten je Sekunde, Wertung bei 30 % und 60 %.
- Zeitgemäße Bedienung im Bild, deutsch und englisch, 16:9 mit Vollbild.
- Neu: Das Modell lässt sich mit der Maus drehen und zoomen; die Startansicht ist die Kamera des Originals.
- Hülle der Bombe aus einem frei lizenzierten Modell (Entscheidung des Users, siehe unten).

## Nicht-Ziele

- Keine Physik-Bibliothek und keine 3D-Bibliothek.
- Keine Schattenberechnung (im Original kaum sichtbar).
- Kein Einbau in die Website; das geschieht erst auf ausdrücklichen Auftrag.
- Der vorhandene Port in `LittleBoy/web` wird nicht weiterverwendet (weicht in Farben, Hülle und Lage der
  Initiatorstrahlen vom Original ab, braucht Webserver und Internet).

## Anti-Ziele

- Eigenheiten des Modells „verbessern“: Die Neutronenrichtungen des Originals sind nicht gleichmäßig über die
  Kugel verteilt, die Achsen von Projektil und Ziel liegen um 0,05 Einheiten auseinander, ein Initiator sitzt
  0,1 Einheiten neben seinem Platz. Das bleibt so.
- Das alte Hüllenmodell `Atomic bomb.OBJ` ins Repository übernehmen (Herkunft und Lizenz ungeklärt).

## Wege

1. **Eigener kleiner WebGL-2-Renderer, Geometrie direkt gerechnet (gewählt).** Klassische Skripte, läuft per
   Doppelklick. Die Beleuchtung bildet den Standard-Shader von Unity nach (Gamma-Farbraum, vormultiplizierte
   Durchsichtigkeit, Zwischenbild ohne Helligkeitsgrenze), geprüft am Referenzbild. Mehr eigener Code, dafür
   volle Kontrolle über den Look und keine Abhängigkeit.
2. **three.js in `third-party/`.** Weniger Renderer-Code, aber rund 600 kB Fremdcode für fünf Zylinder, Kugeln
   und ein Netz; klassische (Nicht-Modul-)Builds gibt es nur noch in alten Versionen, und für den Unity-Look
   wären trotzdem eigene Shader nötig.
3. **Port aus `LittleBoy/web` übernehmen** (three.js und cannon-es vom CDN, ES-Module). Verstößt gegen die
   Regeln des Repositorys (Doppelklick, kein Netz) und ist fachlich fehlerhaft.

Der User hat das Wie offen gelassen; Weg 1 ist meine Entscheidung, am 2026-11-30 mitgeteilt und nicht
widersprochen.

## Entscheidungen des Users

- Hülle: Modell „Little Boy Atomic Bomb“ von NishfuBercel, Sketchfab, CC BY 4.0
  (<https://sketchfab.com/3d-models/little-boy-atomic-bomb-32c19b1054ad4a5690c71434f6cdc25d>); Quelle für die
  Namensnennung festhalten. Steht in `applets/little-boy/CREDITS.md`.

## Aufbau

Namensraum `LittleBoy`, eine Aufgabe je Datei:

- **Rechnung** (ohne DOM, mit `node --test` geprüft): Atomgitter; Kapsel gegen Kugel; Neutronenrichtungen;
  Initiatoren; Simulation als Zustandsmaschine `ready → running → done` im festen Takt von 0,02 s (Unitys
  Physiktakt). Ein Takt: Projektil bewegen und Anschlag prüfen, aktive Neutronenpfade gegen lebende Atome
  prüfen, dann jedes Atom einen Zustand weiter. Der Zufall wird hineingereicht (Tests mit festem Startwert).
- **Zeichnung**: WebGL-2-Renderer mit drei Programmen (Netz, Kugeln als Instanzen, Zylinder als Instanzen) und
  gemeinsamer Beleuchtung; durchsichtige Körper zuletzt, von hinten nach vorn nach dem Abstand ihrer Mitte,
  nur Vorderseiten (wie Unity). Das fertige Bild wird in die Zeichenfläche des Baukastens kopiert; so bleibt
  `ExoKit.Shell` unverändert nutzbar (Pause, Vollbild, Version).
- **Kamera**: Startlage aus der Szene; Drehen dreht Lage und Blickrichtung starr um die Mitte des Kanonenrohrs,
  das Mausrad ändert den Abstand, Doppelklick stellt die Startansicht wieder her.
- **Bedienung** (HTML über dem Bild): Feld unten rechts wie im Original mit Start, Zurücksetzen, „Hülle
  zeigen“, „Initiatoren“, Regler „Spontane Spaltung“; Titel oben links; Zähler und Ergebnis unten links.
  Pause und Vollbild als Bildknöpfe des Baukastens. Der Baukasten bekommt dafür eine kleine, abwärtsverträgliche
  Methode, um eigene Elemente über das Bild zu legen.
- **Hülle**: Ein Node-Skript wandelt die heruntergeladene glTF-Datei in `js/casing-mesh.js` (nur Geometrie,
  in Weltkoordinaten des Applets, Rumpfdurchmesser und Nasenlage wie die alte Hülle). Gezeichnet wird sie mit
  dem Material der alten Hülle (dunkelgrün, 21 % deckend). Fehlt die Datei, läuft das Applet ohne Hülle.

## Bewusste Abweichungen vom Original

- Ein Takt der Rechnung ist fest 0,02 s lang und hängt nicht mehr von der Bildrate ab. Im Original hing es von
  der Bildrate ab, ob ein Neutronenpfad überhaupt geprüft wurde, und die Kettenreaktion ließ das Bild rund eine
  Sekunde stehen.
- Start ist während des Laufs gesperrt (im Original gab jeder weitere Druck dem Projektil einen neuen Stoß);
  Zurücksetzen hält das Projektil an (im Original flog es nach dem Zurücksetzen weiter).
- Die Anzeige der Spontanspaltung nennt die tatsächliche Wahrscheinlichkeit in Prozent je Sekunde; das Original
  zeigte den Bruchteil mit Prozentzeichen (0,0016 statt 0,16 %).
- Zylinder sind rund statt zwanzigeckig.
- Neutronenspuren (Wünsche des Users vom 2026-11-30 nach dem Ansehen, `view.path`, `js/path-trails.js`): Im
  Original waren sie haardünn und ein Bild lang zu sehen. „mache die neutronenspuren sichtbarer“ führte in 1.1.0
  zu selbstleuchtenden, auf das Bild addierten Spuren; das war zu viel („zu deutlich. Es wirkt wie ein overlay
  das drübergezeichnet wird“). Seit 1.2.0 sind sie wieder Körper der Szene: beleuchtet, von Anschlag und Atomen
  verdeckt, hinter Rohr und Hülle gedämpft; dazu mindestens 1 Pixel der Zeichnung breit, mit halber Eigenfarbe
  als Eigenleuchten, und sie bleiben nach ihrem Takt 0,3 s stehen und werden dabei dünner. Die Rechnung ist
  davon unberührt.
- Bild 16:9 (960 × 540) statt 960 × 600, senkrechter Bildwinkel unverändert.
- Auch nach der Wertung ist Start gesperrt, bis zurückgesetzt wird (im Original liefen die Zerfälle nach einem
  erneuten Start weiter).
- Die beiden Lichter schwenken mit der Kamera. Das Original hat kein Himmelslicht; mit festen Lichtern wäre die
  Rückseite beim Drehen schwarz. In der Startansicht ändert das nichts.
- Das Mausrad zoomt nur mit gedrückter Strg-Taste oder im Vollbild, damit die Seite weiter blättert.
- Schatten fehlen (Nicht-Ziel); die Atome sind dadurch im Mittel eine Spur heller als im Original.

## Änderung am Modell nach dem Port (Version 1.3.0)

Anlass (User am 2026-11-30): „kommen wir zum eigentlichen problem: Die Kettenreaktion verpufft meistens. Ich
denke ich habe zu viele Atome im Zylinder.“ Befund: Das Projektil hatte gegenüber dem Ziel tatsächlich zu viele
Atome (76 : 24 statt 60 : 40 wie bei Little Boy mit 38,5 kg und 25,6 kg), aber weniger Atome allein senken die
Ausbeute. Entscheidend ist, wie viele Atome am Weg eines Neutrons liegen. Auf meinen Vorschlag hin vom User
bestätigt („ja“):

- Außenradius des Projektils 1,58 statt 2 (Massen 59,5 : 40,5), das Rohr folgt mit 1,585.
- Gitterabstand 0,25 statt 0,3; zusammen 2057 Atome (1224 Projektil, 833 Ziel) statt 1932.
- Das Gitter liegt mittig um die Achse, und der Hohlzylinder lässt seinen Innenrand frei (sonst säße es schief
  im schlankeren Zylinder, und Plätze auf dem Rand des Ziels wären doppelt besetzt).

Wirkung (je 150 Läufe, mittlerer Anteil zerfallener Atome): mit Initiatoren 80 % bei Regler 0 und 67 % bei
Regler 10, die Kettenreaktion zündet in 99 bis 100 % der Läufe; ohne Initiatoren 56 % bei Regler 10, verpufft in
rund zwei Dritteln der Läufe. Ein hoch gestellter Regler lässt die Bombe mit Initiatoren nicht mehr verpuffen.
Der Trefferabstand `hitMargin` ist unverändert; er wurde mit den Maßen des Originals gegen dessen Build geprüft.

### Gleichmäßige Verteilung (Version 1.4.0)

Rückmeldung des Users zu 1.3.0: „die atome sind nicht gleichverteilt“. Ursache: Ein kubisches Gitter passt
schlecht in die dünne Wand des schlankeren Projektils (an den Achsen zwei Atome dick, auf den Diagonalen drei,
Außenrand gezackt). Seitdem sitzen die Atome auf konzentrischen Ringen (`js/atom-lattice.js`): Bänder von etwa
Atomabstand, je Band so viele Atome wie seiner Fläche entsprechen, in gleichen Winkelabständen; Ringe um den
goldenen Winkel gegeneinander verdreht, jede zweite Lage auf Lücke; 16 Lagen. 2000 Atome (1200 + 800), genau
60 : 40.

### Offen: Die Einzelteile sind überkritisch

k = Treffer je Zerfall im frischen Material (über 1 trägt sich die Reaktion selbst), gemessen mit der
Ringanordnung bei 60 : 40; Ergebnis = mittlerer Anteil zerfallener Atome mit Initiatoren bei Regler 0 und 10:

| Abstand | Atome | k Ziel | k Projektil | k zusammen | Ergebnis | vor dem Anschlag zerfallen (Regler 10) |
|---|---|---|---|---|---|---|
| 0,25 (Stand 1.4.0) | 2000 | 1,25 | 1,07 | 1,88 | 77 % / 64 % | 45 % |
| 0,27 | 1620 | 1,06 | 0,86 | 1,55 | 64 % / 59 % | 30 % |
| 0,28 | 1428 | 0,93 | 0,73 | 1,41 | 53 % / 51 % | 17 % |
| 0,29 | 1302 | 0,79 | 0,71 | 1,23 | 49 % / 47 % | 10 % |

Zusammengeschoben liegt k nur beim rund 1,5-Fachen des Ziels allein (Radius 1,58 gegen 1). Bleibt das Ziel
unterkritisch, zerfällt zusammengeschoben etwa die Hälfte, weniger als die Schwelle von 60 %. Dem User am
2026-11-30 vorgelegt: entweder Abstand 0,25 lassen (zündet zuverlässig, aber das Ziel brennt schon allein)
oder Abstand 0,28 und die Schwellen der Wertung senken. Auch das Original lag so: Ziel 0,88, Projektil 1,17,
zusammen 1,58.

### Kleinere Atome (Version 1.5.0)

Antwort des Users auf den Befund: „wenn das ziel überkritisch ist müssen wir die atome kleiner machen“.
Atomgröße 0,06 statt 0,08 bei unverändertem Abstand 0,25 (2000 Atome): k Ziel 0,88 (wie im Original), Projektil
0,77, zusammen 1,34; `test/criticality.test.js` prüft das. Mit Initiatoren zerfallen im Mittel 45 bis 48 % (Regler
0 bis 50), ohne Initiatoren 37 %. Nach der Wertung des Originals (30 % / 60 %) ist das immer „verpufft“. Mit
unterkritischen Teilen sind 60 % in diesem Modell nicht erreichbar: Kleinere Atome senken k in den Teilen und
zusammengeschoben im selben Verhältnis. Dem User vorgeschlagen: Schwellen 20 % / 40 % (dann mit Initiatoren Kette
in 94 bis 100 % der Läufe, ohne Initiatoren verpufft in 52 bis 73 %). Entscheidung steht aus.

### Keine Scheiben (Version 1.6.0)

Rückmeldung des Users zu den Ringen in Lagen: „mir gefällt die atomanardnung nicht. Die atome sind in scheiben
andeordnet“. Seitdem sitzen die Atome auf Zylinderschalen von etwa Atomabstand, und jede Schale ist eine Spirale
im goldenen Winkel: Jedes Atom liegt ein gleiches Stück weiter entlang der Achse als das vorige und um 137,5°
weitergedreht (`js/atom-lattice.js`). Jedes Atom hat seinen nächsten Nachbarn in 0,88 bis 0,99 Atomabständen;
es gibt weder Ebenen quer zur Achse noch Reihen. 2007 Atome (1203 + 804, 59,9 : 40,1).

Ohne Reihen sinken die Trefferzahlen; die Atomgröße ist deshalb 0,066 statt 0,06: k Ziel 0,86, Projektil 0,78,
zusammen 1,36. Ergebnis je 200 Läufe (Median des Anteils zerfallener Atome): mit Initiatoren 56 % bei Regler 0,
51 % bei Regler 10, 50 % bei Regler 50; ohne Initiatoren 43 % und 41 %. Nach 30 % / 60 % fast immer „verpufft“.
Dem User vorgeschlagen: Schwellen 25 % / 50 % (mit Initiatoren Kette in 96 % der Läufe bei Regler 0, 61 % bei
Regler 10, 44 % bei Regler 50; ohne Initiatoren 14 % und 3 %). Entscheidung steht aus.

### Zündung auch ohne Initiatoren (Version 1.7.0)

Vorgabe des Users: „die bombe soll im regelfall ohne initiatoren zünden“. Ohne Initiatoren zündet ein spontaner
Zerfall die zusammengeschobene Masse; die Läufe fallen in zwei Gruppen: nicht gezündet (unter 20 %) oder gezündet
(meist 35 bis 55 %). Geändert: Wertung zwei Sekunden statt eine nach dem Anschlag (`model.scoreDelay`), Schwellen
20 % / 30 % statt 30 % / 60 % (`model.verdict`). Ergebnis aus je 300 Läufen: ohne Initiatoren Kettenreaktion in
90 % (Regler 1), 92 % (Regler 10, Vorgabe), 97 % (Regler 30), 100 % (Regler 60) der Läufe, bei Regler 0 nie; mit
Initiatoren immer. `test/outcome.test.js` prüft das. Die frühere Frage nach den Schwellen ist damit erledigt.

### Diagramm der Zerfälle (Version 1.8.0)

Wunsch des Users: „zeige ein diagram an, was die Anzahl der Zerfälle über der Zeit anzeigt“. Oben rechts im Bild,
mit `ExoKit.Chart` gezeichnet (`js/decay-chart.js`), Daten aus `js/decay-history.js` (nach jedem Takt die Zahl
zerfallener Atome): senkrecht die Zahl der zerfallenen Atome von 0 bis alle, waagerecht die Zeit seit dem Start
(Achse 8 s), gestrichelt die Schwellen der Wertung (20 % und 30 %), senkrecht gepunktet der Anschlag. Meine
Entscheidungen: aufsummierte Zerfälle statt Zerfälle je Zeitschritt (feste Skala, die Schwellen lassen sich
einzeichnen); dunkles Feld dahinter, damit es vor dem gedrehten Modell lesbar bleibt; auf Handybreite entfällt es.

### Kurze Wartezeit (Version 1.9.0)

Einwand des Users gegen die Wartezeit von zwei Sekunden: „die simultion muss kurz nach erreichen des endes
stoppen. Der überkritische block würde nicht einfach so da sitzen“; zündet die Masse nicht, bevor sie das Ende
der Kanone erreicht, zerstört sich die Bombe selbst. Geändert: Wertung 0,6 s nach dem Anschlag (die von den
Initiatoren ausgelöste Reaktion braucht höchstens 0,5 s; `test/outcome.test.js` prüft, dass sie bis zur Wertung
abgelaufen ist). Damit die Bombe trotzdem in der Regel ohne Initiatoren zündet, steht der Regler anfangs auf
Stufe 50 (1 %/s) statt 10 (0,16 %/s). Die Zeitachse des Diagramms ist 6,5 s lang.

Ergebnis aus je 300 Läufen ohne Initiatoren (Anteil „Kettenreaktion“): Regler 10: 71 %, Regler 30: 84 %, Regler
50 (Vorgabe): 95 %, Regler 70: 100 %; mit Initiatoren immer. Preis der hohen Vorgabe: Im freien Flug zerfallen
schon 15 % der Atome (bei Regler 30: 8 %, bei Regler 10: 3 %), und die Kurve steigt eher stetig als sprunghaft.

### Rund 8000 Atome (Version 1.10.0)

Frage des Users: „wird es mit mehr atomen besser?“, dazu „die atomgrößen müssten wieder angepasst werden“ und
nach meiner Rechnung „klingt gut, mache das“. Für die Zündung zählt die absolute Zahl spontaner Zerfälle beim
Einschieben, für den Vorabbrand ihr Anteil: Mit viermal so vielen Atomen genügt ein Viertel der Rate je Atom.
Geändert: Atomabstand 0,1575 (8029 Atome: 4813 + 3216), Atomgröße 0,042 (im selben Verhältnis zum Abstand wie
zuvor), Trefferzugabe 0,0045 statt 0,02, so abgestimmt, dass das Ziel allein so weit unterkritisch bleibt wie
in 1.9.0 (k 0,90 / 0,79 / 1,37 aus je 60 000 Zerfällen). Wertung 0,7 s nach dem Anschlag, weil die Reaktion mit
mehr Atomen ein paar Generationen länger läuft (letzter Zerfall meist nach 0,46 s, in 95 % der Läufe vor 0,56 s).

Damit die Rechnung flüssig bleibt, prüft sie einen Neutronenpfad nicht mehr gegen jedes Atom: `js/atom-grid.js`
ist ein gleichmäßiges Würfelgitter je Zylinder (Fächer von zwei Atomabständen), das die Atome am Weg einer
Strecke nennt. Längster Takt 7 ms statt 62 ms. `test/grid.test.js` prüft, dass kein Treffer verloren geht und
ein ganzer Lauf Takt für Takt wie ohne Gitter verläuft.

### Regler, Diagramm, Tamper, Beschriftung (Version 1.11.0)

Vorgaben des Users in dieser Reihenfolge:

- Regler der spontanen Spaltung: zuletzt „mache 0.001 bis 1; default soll 0.03 sein“ (zuvor 0,05 bis 0,5, dann
  0,01 bis 0,5, dann 0,01 bis 0,1). 100 Stufen logarithmisch, Vorgabe Stufe 49 (0,0295 %/s, angezeigt 0,030),
  Anzeige mit zwei gültigen Stellen. Ohne Initiatoren zündet die Bombe aus je 300 Läufen bei 0,001 %/s in 8 %,
  bei 0,03 %/s in 70 %, bei 0,1 %/s in 93 %, bei 1 %/s in 100 %; mit Initiatoren immer. Die frühere Vorgabe
  „soll im Regelfall ohne Initiatoren zünden“ gilt damit erst ab etwa 0,1 %/s; dem User so gesagt.
- „warum werden nur 20% und 30% in der skala gezeigt?“ → Das Diagramm hat Skalen (Prozent aller Atome, Sekunden)
  und eine Überschrift; die Bereiche der Wertung stehen mit Namen rechts daneben. „Färbe die zonen im diagramm
  unterschidlich ein, verwende subtile farbunterschiede“ → ein Farbton in drei Stufen geringer Deckkraft, weil
  die Bereiche eine Rangfolge sind. „Macht die controls und das diagramm kleiner; kleinere Caption; Diagramm
  semitransparent“ → Diagramm rund ein Drittel kleiner mit eigener Schriftgröße 11 und halb durchsichtigem Feld,
  Bedienfeld kleiner, Titel 36 statt 54. Unter „Caption“ habe ich den Titel verstanden; die Wertungszeile ist
  unverändert.
- „der weisse zylinder mit den initiatoren hat noch die alte größe. Wir haben das design verschlankt, passe ihn
  an“ → Der Anschlag hat den Radius des Projektils (1,58 statt 2), die Initiatoren rücken mit ihm zur Achse
  (1,185 statt 1,5) und sitzen damit vor der Wand des Projektils.
- „Füge eine legende für die Baugruppen hinzu einschaltbar über checkbox; Ich will beschriftungen mit
  Hinweislinie“, dann „Beschriftung per default an“ → `js/part-labels.js`: Hülle, Tamper, Initiatoren, Ziel,
  Kanonenrohr, Projektil; die Spitze der Linie hängt am Teil, der Name steht um einen festen Versatz daneben.
  Die Namen folgen dem Artikel (dort „tamper plug“, „target cylinder“, „projectile cylinder“).
- „Ich brauche das applet in deutsch und englisch“ → war schon so (`embed.html?lang=en`); `test/texts.test.js`
  prüft jetzt, dass jeder Text in beiden Sprachen vorhanden ist.

Meine Entscheidung, dem User genannt: Bei der Zündung stehen jetzt viermal so viele Neutronenspuren im Bild; ich
zeichne weiter alle.

## Beim Bau geklärt

- Trefferabstand zwischen Neutronenpfad und Atom: Unity meldet Berührungen schon innerhalb des Kontaktabstands
  der Physik (0,01 je Körper). Vergleichsläufe gegen den Original-Build bestätigen den Zuschlag von 0,02
  (`model.hitMargin`): Median des Anteils zerfallener Atome bei Regler 1 mit Initiatoren 58 % im Original und
  56 % im Port, bei Regler 10 ohne Initiatoren 41,5 % und 41 %. Das Original streut nach oben stärker.
- Himmelslicht: Das Original hat keines. Unity hat für die Szene nie Licht berechnet, im Build fehlen Himmelslicht
  und Spiegelung. Mit zwei Richtungslichtern allein stimmt das Kanonenrohr auf ±1 Farbstufe, der Anschlag auf ±5.

## Bekannte Kleinigkeiten (aus der Schlussprüfung, nicht behoben)

- Werden die Initiatoren erst nach dem Anschlag eingeschaltet, geschieht nichts; im Original strahlten sie dann.
- `destroy()` gibt den Grafikkontext nicht frei.
- `tools/convert-casing.mjs` prüft nicht auf Modelle mit mehr als 65 536 Punkten oder mehreren Teilnetzen.

## Randbedingungen des Repositorys

Ordner `applets/little-boy/` mit `index.html` (Demo-Seite) und `embed.html?lang=en`; Texte de und en; Version im
Bild; Tests über `npm test`; Einträge in Übersicht `index.html`, `README.md`, `.vscode/launch.json`;
Vorschaubild in `shared/previews/`.
