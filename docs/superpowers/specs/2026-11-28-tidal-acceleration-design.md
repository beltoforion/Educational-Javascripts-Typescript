# Gezeiten durch freien Fall – Entwurf

Stand 2026-11-28. Neues Applet, das das erste Applet im Gezeiten-Artikel von beltoforion.de
(`de/gezeiten/index.php`, Canvas `cvMoonAccel`, heute aus `applets/tides`) ablösen soll.

## Absicht

Der Gezeiten-Artikel erklärt die Gezeiten bisher über die Zentrifugalbeschleunigung. Das neue Applet soll sie
über den Unterschied der Mondanziehung erklären: auf der mondzugewandten Seite stärker, im Erdmittelpunkt
mittel, auf der abgewandten Seite schwächer.

Die Botschaft (Wortlaut des Users): **„Gezeiten brauchen keine Rotation! Sie brauchen freien Fall!“**

Das heutige Applet hält die Erde fest („festgenagelt“). Seine Pfeile zeigen die volle Mondanziehung und
gelten nur für eine festgehaltene Erde; warum es auf der abgewandten Seite Flut gibt, sieht man so nicht.

## Ziele

- Drei Zustände, je ein Knopf:
  1. **Festhalten** (Start): Erde und Mond stehen still, der Mond unrealistisch nah, mit der Maus
     verschiebbar (wie heute). Pfeile = volle Mondanziehung an Punkten der Erdoberfläche und im Mittelpunkt.
  2. **Fallen lassen**: Erde und Mond fallen frei aufeinander zu (gerade, ohne Umlauf). Kurz vor dem
     Zusammenstoß anhalten, danach zurücksetzen (Wunsch des Users).
  3. **Umkreisen**: Erde und Mond laufen auf Kreisbahnen um das Baryzentrum, bis ein anderer Knopf gedrückt wird
     (Wunsch des Users).
- In den Zuständen 2 und 3 zerfällt jeder Pfeil in einen **grauen Anteil**, der für alle Punkte gleich ist (die
  Beschleunigung des Erdmittelpunkts), und einen **farbigen Rest** (Gezeitenbeschleunigung = Anziehung am Punkt
  minus Anziehung im Mittelpunkt). Nur der Rest wirkt relativ zur Erde: zugewandte Seite zum Mond hin,
  abgewandte von ihm weg, seitlich nach innen.
- Beim Fallen werden die farbigen Reste mit sinkendem Abstand deutlich länger (∝ 1/d³), die grauen langsamer
  (∝ 1/d²).
- Beim Umkreisen dasselbe Muster wie beim Fallen; es dreht mit der Mondrichtung. Der Umlauf fügt nichts hinzu.
- Eine knappe Zeile im Bild benennt den Zustand, etwa „Erde festgehalten“, „Erde und Mond im freien Fall“,
  „freier Fall auf einer Kreisbahn“.

## Nicht-Ziele

- Kein Wasser, keine Flutberge als Fläche (User: „Ich will gezeiten gedanklich nicht mit wasser verknüpfen“).
- Keine Eigendrehung der Erde, auch nicht beim Umkreisen: Die Erde behält ihre Ausrichtung (Vorschlag von mir,
  nicht widersprochen). Kein Tag, keine Sonne.
- Kein Einbau in die Website im Rahmen dieser Arbeit; das geschieht erst auf ausdrücklichen Auftrag.

## Anti-Ziele

- Nichts, was den Eindruck erweckt, Drehung oder Fliehkraft seien die Ursache der Gezeiten.
- Gezeitenpfeile, die „aus dem Nichts“ auftauchen: Der Übergang von Zustand 1 nach 2/3 muss zeigen, dass
  der gemeinsame Anteil wegfällt und der Rest übrig bleibt.

## Randbedingungen

- Aufbau wie die übrigen neuen Applets: Ordner `applets/<name-mit-bindestrich>/`, klassische Skripte unter einem
  Namensraum (keine ES-Module, Seiten müssen per Doppelklick laufen), eine Aufgabe je Datei (SOLID),
  `index.html` als Demo-Seite, `embed.html?lang=en`, Texte de und en (US-Englisch), Version im Bild, Tests der
  Rechnung über `npm test`, Eintrag in Übersicht `index.html`, Vorschaubild in `shared/previews/`, Eintrag in
  `.vscode/launch.json`.
- Baukasten `shared/exo-kit` (Shell, Bildknöpfe `addIconChoice`/`addIconToggle`, `toast`, Sprites `earth`/`moon`
  aus `shared/exo-kit/assets/sprites/`). Stilfragen im Baukasten lösen, nicht im Applet.
- Wie bei den anderen Mond-Applets: 16:9 (960 × 540), Vollbild-Knopf, Pause-Knopf im Bild,
  `labelSize: 12.5`, Bedienung im Bild (quadratische Knöpfe mit Zeichen, Meldung beim Umschalten), in der
  Leiste darunter nur Hinweis und Version.
- Physik gerechnet, nicht gezeichnet: Zweikörperrechnung mit echtem Massenverhältnis (Erde/Mond ≈ 81,3) und
  echtem Größenverhältnis der Körper; nur der Abstand ist verkürzt. Beim Fallen bewegt sich die Erde also nur
  ein Stück, der Mond viel; das Baryzentrum bleibt stehen und ist markiert.
- Zeitraffer: Aus der gezeigten Nähe dauert der Fall real über eine Stunde, ein Umlauf rund acht Stunden. Der
  Fall wird auf etwa 5 bis 8 s gerafft, ein Umlauf auf etwa 10 s; der Zeitraffer wird im Bild vermerkt.
- Ein gemeinsamer Maßstab für alle Pfeile (grau und farbig), damit die Längen vergleichbar bleiben.

## Ansätze

- **A. Neues Applet auf `exo-kit`** (gewählt, meine Entscheidung, weil der User über das Ergebnis sprach):
  eigener Ordner, einfaches JavaScript wie Gezeitenreibung, Retroreflektor, Laserpulse; im Artikel später per
  Rahmen (`frame_….html`, iframe) statt des Canvas `cvMoonAccel`. Die beiden anderen Gezeiten-Applets der Seite
  laufen weiter mit dem alten Bündel. Vorteil: einheitlicher Stil, Sprachen, Tests. Nachteil: zwei Stile auf
  einer Seite, bis die anderen auch neu gebaut sind.
- **B. Altes TypeScript-Applet erweitern** (`applets/tides/src/tides.ts`): verworfen, weil der Code auf
  festgenagelte Aufbauten mit `setup`-Schaltern zugeschnitten ist, Änderungen alle drei Applets der Seite treffen
  und das Bündel der Website schon heute nicht mit dem im Repository übereinstimmt.
- **C. Eigenständig ohne Baukasten**: verworfen, Nachteile von A ohne den gemeinsamen Stil.

## Vom User entschieden

- Neue Fassung des Applets, Erklärung über Gravitationsunterschiede, nicht über Zentrifugalbeschleunigung.
- Knopf „Fallen lassen“: Erde und Mond fallen frei aufeinander.
- Knopf „Umkreisen“: beide umkreisen einander.
- Nur Pfeile, kein Wasser.
- Fall kurz vor dem Zusammenstoß anhalten, dann zurücksetzen.
- Kernbotschaft: keine Rotation nötig, freier Fall genügt.
- Pfeilbild nach dem Übergang (Zustände 2 und 3): Beim Umschalten wandern die grauen Anteile in den
  Erdmittelpunkt und verschmelzen dort zu **einem** grauen Pfeil; an der Oberfläche bleiben nur die farbigen
  Reste. Zurück in Zustand 1 läuft der Übergang rückwärts.

## Meine Entscheidungen (korrigierbar)

- Grau/farbig-Zerlegung der Pfeile; Ansicht fest mit markiertem Baryzentrum; keine Erddrehung; Zeitraffer;
  Zustandszeile im Bild; Weg A; Stil und Format der anderen Mond-Applets.
- Ablauf zwischen den Zuständen: Jeder Knopf startet am aktuellen Ort. „Fallen lassen“ und „Umkreisen“
  beginnen beim Abstand, auf den der Mond gezogen wurde (bzw. bei dem er gerade ist); „Festhalten“ während des
  Umlaufs hält den Mond dort an, wo er ist, danach ist er wieder verschiebbar. Nach dem Fall bleibt das Bild
  kurz stehen, dann springt das Applet in Zustand 1 zurück, mit dem Mond dort, wo der Fall begann.
- Ziehen nur in einem Abstandsbereich, in dem Erde, Mond und die Kreisbahn ins Bild passen (nicht mehr wie
  früher beliebig weit).
- Der Zeitraffer wird je Start so gewählt, dass der Fall immer etwa 6 s und ein Umlauf immer etwa 10 s dauert;
  der Vermerk im Bild nennt den jeweils berechneten Faktor.
- Arbeitsname `applets/tidal-acceleration`, Namensraum `TidalAcceleration`.
- Das alte `applets/tides` bleibt unverändert, weil die anderen beiden Applets der Seite es brauchen; es wandert
  erst nach `originals/tides`, wenn alle drei abgelöst sind.

## Dem Bauenden überlassen

- Genaue Zeichen der drei Knöpfe, Farben, Zahl der Oberflächenpunkte, Startabstand, Pfeilmaßstab.
- Wie genau der Übergang von „volle Pfeile“ zu „grau + farbig“ animiert wird, solange sichtbar wird, dass der
  gemeinsame Anteil wegfällt.
- Wie lange das Bild vor dem Zurücksetzen stehen bleibt, und wie nah „kurz vor dem Zusammenstoß“ ist.
- Aufteilung in Dateien nach dem Vorbild von `applets/lunar-laser-ranging` und `applets/tidal-friction`.
