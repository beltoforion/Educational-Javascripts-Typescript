// Das Bild der echten Erde, wie sie von oben auf die Bahnebene gesehen erscheint. Weil die Erdachse gegen
// die Senkrechte der Bahnebene geneigt ist, liegt der Nordpol nicht in der Bildmitte, und die Erde dreht sich
// im Bild um diesen versetzten Pol. Das Bild lässt sich deshalb nicht einfach drehen: Es wird für jeden
// Drehwinkel aus der Weltkarte (TF.earthMap) neu zusammengesetzt.
//
// Welcher Ort der Erde in welchem Bildpunkt erscheint, hängt bis auf die geografische Länge nicht vom
// Drehwinkel ab. Breite und Länge jedes Bildpunkts werden deshalb einmal vorab berechnet; je Bild wird nur die
// Länge um den Drehwinkel verschoben.
(function (TF) {
'use strict';

const REACH = 1.03;        // das Bild reicht etwas über den Erdrand hinaus, damit am verformten Rand keine Lücke bleibt

// Der Ort der Erdkugel, der im Punkt (x, y) der Scheibe erscheint (Erdradius 1, y nach oben, Blick senkrecht
// auf die Bahnebene). tilt: Neigung der Erdachse; lean: Richtung in der Scheibe, in die der Nordpol versetzt
// ist. Liefert { latitude, azimuth }: geografische Breite und den Winkel um die Erdachse (die geografische
// Länge bei Drehwinkel 0), beide im Bogenmaß. Punkte außerhalb der Scheibe gelten als Punkte am Rand.
function locate(x, y, tilt, lean) {
  const r = Math.hypot(x, y);
  if (r > 1) { x /= r; y /= r; }
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  const sinT = Math.sin(tilt), cosT = Math.cos(tilt), sinL = Math.sin(lean), cosL = Math.cos(lean);
  const alongAxis = x * sinT * cosL + y * sinT * sinL + z * cosT;         // Anteil entlang der Erdachse
  const east = -x * sinL + y * cosL, front = x * cosT * cosL + y * cosT * sinL - z * sinT;
  return { latitude: Math.asin(Math.max(-1, Math.min(1, alongAxis))), azimuth: Math.atan2(east, front) };
}

class Globe {
  // settings: { size, tilt, lean, shade } (siehe config.js); onReady wird aufgerufen, sobald die Karte geladen ist
  constructor(settings, onReady) {
    this.settings = settings;
    this.ready = false;
    this.canvas = null;
    this._shift = null;
    const image = new Image();
    image.onload = () => {
      try {
        this._prepare(image);
        this.ready = true;
        if (onReady) onReady();
      } catch (error) {
        // Bildpunkte nicht lesbar: Dann bleibt die Erde ohne Bild.
      }
    };
    image.src = TF.earthMap;
  }

  // Liest die Karte und legt für jeden Bildpunkt der Scheibe fest, aus welcher Zeile und (bei Drehwinkel 0)
  // welcher Spalte der Karte er kommt.
  _prepare(image) {
    const s = this.settings, size = s.size, width = image.naturalWidth, height = image.naturalHeight;
    const sheet = document.createElement('canvas');
    sheet.width = width; sheet.height = height;
    const sheetCtx = sheet.getContext('2d');
    sheetCtx.drawImage(image, 0, 0);
    this._map = new Uint32Array(sheetCtx.getImageData(0, 0, width, height).data.buffer);
    this._mapWidth = width;

    this._row = new Int32Array(size * size);          // Anfang der Kartenzeile, −1 außerhalb der Scheibe
    this._column = new Int32Array(size * size);
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const x = ((i + 0.5) / size * 2 - 1) * REACH, y = -((j + 0.5) / size * 2 - 1) * REACH, at = j * size + i;
        if (x * x + y * y > REACH * REACH) { this._row[at] = -1; continue; }
        const place = locate(x, y, s.tilt, s.lean);
        const row = Math.min(height - 1, Math.floor((0.5 - place.latitude / Math.PI) * height));
        const turn = (place.azimuth + Math.PI) / (2 * Math.PI);
        this._row[at] = row * width;
        this._column[at] = Math.min(width - 1, Math.floor((turn - Math.floor(turn)) * width));
      }
    }

    this.canvas = document.createElement('canvas');
    this.canvas.width = size; this.canvas.height = size;
    this._ctx = this.canvas.getContext('2d');
    this._picture = this._ctx.createImageData(size, size);
    this._pixels = new Uint32Array(this._picture.data.buffer);
    // Zum Rand hin etwas dunkler, damit die Scheibe als Kugel erscheint
    const half = size / 2, edge = half / REACH;
    this._shade = this._ctx.createRadialGradient(half, half, 0, half, half, edge);
    this._shade.addColorStop(0.55, 'rgba(0, 0, 12, 0)');
    this._shade.addColorStop(1, 'rgba(0, 0, 12, ' + s.shade + ')');
  }

  // Das Bild der Erde beim Drehwinkel angle (Bogenmaß, gegen den Uhrzeigersinn von Norden gesehen): eine
  // Zeichenfläche der Kantenlänge size, in der die Erde den Halbmesser size / 2 / reach hat. null, solange
  // die Karte nicht geladen ist.
  render(angle) {
    if (!this.ready) return null;
    const width = this._mapWidth, turn = angle / (2 * Math.PI);
    const shift = Math.round((turn - Math.floor(turn)) * width) % width;
    if (shift === this._shift) return this.canvas;                    // nichts hat sich sichtbar gedreht
    this._shift = shift;
    const map = this._map, row = this._row, column = this._column, pixels = this._pixels;
    for (let at = 0; at < pixels.length; at++) {
      if (row[at] < 0) continue;
      let from = column[at] - shift;
      if (from < 0) from += width;
      pixels[at] = map[row[at] + from];
    }
    const ctx = this._ctx, size = this.settings.size;
    ctx.globalCompositeOperation = 'source-over';
    ctx.putImageData(this._picture, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = this._shade;
    ctx.fillRect(0, 0, size, size);
    return this.canvas;
  }
}

Globe.locate = locate;
Globe.reach = REACH;
TF.Globe = Globe;
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
