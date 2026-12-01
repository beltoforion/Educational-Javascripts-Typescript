// Zeichnet die Szene mit WebGL 2 in eine eigene, nicht eingehängte Zeichenfläche (renderer.canvas); das Applet
// kopiert das fertige Bild von dort in die Zeichenfläche des Baukastens.
//
//   renderer = LittleBoy.Renderer.create(LittleBoy.config, casing);      null, wenn der Browser nicht mitspielt
//   renderer.resize(width, height);                 Bildpunkte
//   renderer.render(frame, pose);                   frame aus SceneView.frame, pose aus OrbitCamera.pose
//
// Reihenfolge wie in Unity: erst alles Undurchsichtige mit Tiefenpuffer, dann die durchsichtigen Körper von
// hinten nach vorn (nach dem Abstand ihrer Mitte), ohne in den Tiefenpuffer zu schreiben. Gezeichnet werden nur
// Vorderseiten. Die Neutronenspuren gehören zum Undurchsichtigen: Sie stehen im Raum, werden verdeckt und
// liegen hinter dem Glas von Rohr und Hülle.
//
// Gezeichnet wird wie im Original in ein Zwischenbild ohne Helligkeitsgrenze (Gleitkommafarben, mit
// Kantenglättung): Der weiße Anschlag ist im Licht heller als Weiß, und erst das Rohr davor dunkelt ihn auf
// den sichtbaren Wert ab. Begrenzt wird erst beim Kopieren auf die Zeichenfläche. Kann die Grafikkarte ein
// solches Zwischenbild nicht anlegen, wird schrittweise zurückgesteckt: weniger Kantenglättung, dann 8 Bit
// (der Anschlag ist dann hinter dem Rohr etwas dunkler).
//
// renderer.lost ist wahr, solange der Browser den Grafikkontext entzogen hat; renderer.failed, wenn sich gar
// kein Zwischenbild anlegen lässt. renderer.onContextChange wird aufgerufen, wenn der Kontext verloren geht oder
// wiederkommt (dann muss neu gezeichnet werden).
(function (LB) {
'use strict';

const SPHERE_FLOATS = 4, TRAIL_FLOATS = 11, PATH_SEGMENTS = 8;

class Renderer {
  static supported() {
    try {
      return Boolean(document.createElement('canvas').getContext('webgl2'));
    } catch (error) {
      return false;
    }
  }

  // Legt den Renderer an. Liefert null, wenn es kein WebGL 2 gibt oder der Aufbau scheitert (kein weiterer
  // Grafikkontext frei, ein Programm lässt sich nicht übersetzen); der Grund steht dann in Renderer.failure.
  static create(config, casing) {
    Renderer.failure = null;
    if (!Renderer.supported()) return null;
    try {
      return new Renderer(config, casing);
    } catch (error) {
      Renderer.failure = error;
      return null;
    }
  }

  // Die Zwischenbilder, die der Reihe nach versucht werden: { float, samples }. limits nennt je Farbformat die
  // größte mögliche Zahl von Abtastungen, limits.float ist null ohne Gleitkommabilder; wanted ist die gewünschte
  // Zahl von Abtastungen. Jede Art wird mit fallender Glättung versucht, zuletzt ohne (0).
  static targetChoices(limits, wanted) {
    const choices = [];
    for (const float of [true, false]) {
      const limit = float ? limits.float : limits.byte;
      if (limit === null) continue;
      for (let samples = Math.min(wanted, limit); samples >= 2; samples = Math.floor(samples / 2)) choices.push({ float, samples });
      choices.push({ float, samples: 0 });
    }
    return choices;
  }

  constructor(config, casing) {
    this.config = config;
    this.casing = casing;
    this.lost = false;
    this.failed = false;
    this.onContextChange = null;
    this.canvas = document.createElement('canvas');
    this.gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    if (!this.gl) throw new Error('kein WebGL-2-Kontext');
    const changed = () => { if (this.onContextChange) this.onContextChange(); };
    this.canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.lost = true; changed(); });
    this.canvas.addEventListener('webglcontextrestored', () => { this._setup(); this.lost = false; changed(); });
    this._setup();
  }

  resize(width, height) {
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  render(frame, pose) {
    if (this.lost) return;
    const gl = this.gl, M = LB.math3d, cam = this.config.camera, view = this.config.view;
    const width = this.canvas.width, height = this.canvas.height;
    const viewProjection = M.multiply(M.perspectiveLH(cam.fov, width / height, cam.near, cam.far), M.viewFromPose(pose.position, pose.rotation));
    const shared = {
      viewProjection,
      camera: pose.position,
      forward: [pose.rotation[2], pose.rotation[5], pose.rotation[8]],
      // Radius, der in der Tiefe 1 der halben Mindestbreite einer Spur entspricht (Mindestbreite in Pixeln der
      // Zeichnung von view.height Pixeln Höhe)
      pixel: 0.5 * view.path.minWidth * 2 * Math.tan(cam.fov * Math.PI / 360) / view.height,
      lightDirections: LB.lightDirections(this.config.lights, pose.swing).flat(),
      lightColors: this.config.lights.flatMap(light => light.color.map(c => c * light.intensity)),
    };

    this._fitTargets(width, height);
    if (this.failed) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneTarget);
    gl.viewport(0, 0, width, height);
    gl.clearColor(cam.background[0], cam.background[1], cam.background[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    this._use(this.meshProgram, shared);
    for (const item of frame.opaque) this._drawMesh(item);

    if (frame.sphereCount) {
      this._use(this.sphereProgram, shared);
      gl.uniform1f(this.sphereProgram.uniforms.uRadius, frame.sphereRadius);
      gl.uniform3fv(this.sphereProgram.uniforms.uColor, frame.sphereColor);
      this._drawInstances(this.spheres, frame.spheres, frame.sphereCount, SPHERE_FLOATS);
    }
    if (frame.trailCount) {
      this._use(this.trailProgram, shared);
      gl.uniform1f(this.trailProgram.uniforms.uEmission, view.path.emission);
      this._drawInstances(this.paths, frame.trails, frame.trailCount, TRAIL_FLOATS);
    }

    const distance2 = item => item.center.reduce((sum, c, i) => sum + (c - pose.position[i]) * (c - pose.position[i]), 0);
    const ordered = frame.transparent.slice().sort((a, b) => distance2(b) - distance2(a));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    this._use(this.meshProgram, shared);
    for (const item of ordered) {
      gl.uniform1f(this.meshProgram.uniforms.uAlpha, item.alpha);
      this._drawMesh(item);
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);

    this._present(width, height);
  }

  // legt Programme und Netze an; auch nach einem wiedergewonnenen Grafikkontext
  _setup() {
    const gl = this.gl, S = LB.shaders, view = this.config.view;
    gl.cullFace(gl.BACK);
    // Die Dreiecke sind nach der Abmachung in meshes.js geordnet; im linkshändigen Bildraum erscheinen ihre
    // Vorderseiten im Uhrzeigersinn.
    gl.frontFace(gl.CW);

    // Gleitkommabilder als Ziel sind in WebGL 2 eine Erweiterung; wie stark sich ein Farbformat glätten lässt,
    // sagt die Grafikkarte je Format.
    const float = Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    const most = format => Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) || []));
    this.choices = Renderer.targetChoices({ float: float ? most(gl.RGBA16F) : null, byte: most(gl.RGBA8) }, view.samples);
    // Zwischenbilder eines verlorenen Kontexts gibt es nicht mehr; sie entstehen beim nächsten Bild neu.
    this.targetSize = null;
    this.renderbuffers = null;
    this.sceneTarget = this.imageTarget = this.image = null;

    this.meshProgram = this._program(S.meshVertex, S.fragment);
    this.sphereProgram = this._program(S.sphereVertex, S.fragment);
    this.trailProgram = this._program(S.cylinderVertex, S.fragment);
    this.copyProgram = this._program(S.copyVertex, S.copyFragment);

    this.meshes = { cylinder: this._mesh(LB.meshes.cylinder(view.cylinderSegments)) };
    if (this.casing) this.meshes.casing = this._mesh(this.casing);
    this.spheres = this._instanced(LB.meshes.sphere(view.sphereRings, view.sphereSegments), [[2, 4, 0]], SPHERE_FLOATS);
    this.paths = this._instanced(LB.meshes.cylinder(PATH_SEGMENTS), [[2, 3, 0], [3, 3, 3], [4, 1, 6], [5, 3, 7], [6, 1, 10]], TRAIL_FLOATS);
    this.empty = gl.createVertexArray();                     // das Kopierprogramm braucht keine Punktdaten
  }

  // Zwischenbilder in der Größe der Zeichenfläche: eines mit Kantenglättung und Tiefenpuffer, in das die Szene
  // gezeichnet wird, und eines ohne, in das es zusammengefasst wird.
  _fitTargets(width, height) {
    if (this.targetSize === width + 'x' + height) return;
    this.targetSize = width + 'x' + height;
    // das beste Zwischenbild, das die Grafikkarte in dieser Größe vollständig anlegt
    this.failed = !this.choices.some(choice => this._allocateTargets(choice, width, height));
  }

  // Legt die beiden Zwischenbilder nach choice an. Meldet, ob beide vollständig sind; sonst sind sie wieder weg.
  _allocateTargets(choice, width, height) {
    const gl = this.gl, format = choice.float ? gl.RGBA16F : gl.RGBA8;
    this._deleteTargets();

    const color = gl.createRenderbuffer(), depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, choice.samples, format, width, height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, choice.samples, gl.DEPTH_COMPONENT24, width, height);
    this.renderbuffers = [color, depth];
    this.sceneTarget = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneTarget);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    let complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;

    this.image = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.image);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.imageTarget = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.imageTarget);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.image, 0);
    complete = complete && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!complete) this._deleteTargets();
    return complete;
  }

  _deleteTargets() {
    const gl = this.gl;
    for (const buffer of this.renderbuffers || []) gl.deleteRenderbuffer(buffer);
    if (this.sceneTarget) gl.deleteFramebuffer(this.sceneTarget);
    if (this.imageTarget) gl.deleteFramebuffer(this.imageTarget);
    if (this.image) gl.deleteTexture(this.image);
    this.renderbuffers = null;
    this.sceneTarget = this.imageTarget = this.image = null;
  }

  // Kantenglättung zusammenfassen und das Bild begrenzt auf die Zeichenfläche kopieren
  _present(width, height) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.sceneTarget);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.imageTarget);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.useProgram(this.copyProgram.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.image);
    gl.uniform1i(this.copyProgram.uniforms.uImage, 0);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  _program(vertexSource, fragmentSource) {
    const gl = this.gl, program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('Shader: ' + gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Programm: ' + gl.getProgramInfoLog(program));
    const uniforms = {};
    for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) {
      const name = gl.getActiveUniform(program, i).name.replace(/\[0\]$/, '');
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program, uniforms };
  }

  // Netz mit Orten (Stelle 0), Normalen (Stelle 1) und Dreiecken
  _mesh(geometry) {
    const gl = this.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    for (const [location, data] of [[0, geometry.positions], [1, geometry.normals]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geometry.indices.length };
  }

  // Netz, das vielfach gezeichnet wird. layout: je Angabe [Stelle, Zahl der Werte, erster Wert im Datensatz]
  _instanced(geometry, layout, floats) {
    const gl = this.gl, mesh = this._mesh(geometry);
    gl.bindVertexArray(mesh.vao);
    mesh.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    for (const [location, size, offset] of layout) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 4 * floats, 4 * offset);
      gl.vertexAttribDivisor(location, 1);
    }
    gl.bindVertexArray(null);
    return mesh;
  }

  // Programm wählen und die Größen setzen, die für das ganze Bild gelten; Deckkraft zunächst voll, kein Eigenleuchten
  _use(entry, shared) {
    const gl = this.gl, u = entry.uniforms;
    gl.useProgram(entry.program);
    gl.uniformMatrix4fv(u.uViewProjection, false, shared.viewProjection);
    gl.uniform3fv(u.uCamera, shared.camera);
    if (u.uForward) gl.uniform3fv(u.uForward, shared.forward);
    if (u.uPixel) gl.uniform1f(u.uPixel, shared.pixel);
    gl.uniform3fv(u.uLightDirection, shared.lightDirections);
    gl.uniform3fv(u.uLightColor, shared.lightColors);
    gl.uniform1f(u.uAlpha, 1);
    gl.uniform1f(u.uEmission, 0);
  }

  _drawMesh(item) {
    const gl = this.gl, u = this.meshProgram.uniforms, mesh = this.meshes[item.mesh];
    gl.uniformMatrix4fv(u.uModel, false, item.model);
    gl.uniformMatrix3fv(u.uNormal, false, item.normal);
    gl.uniform3fv(u.uColor, item.color);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  _drawInstances(mesh, data, count, floats) {
    const gl = this.gl;
    gl.bindVertexArray(mesh.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * floats), gl.DYNAMIC_DRAW);
    gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0, count);
  }
}

LB.Renderer = Renderer;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
