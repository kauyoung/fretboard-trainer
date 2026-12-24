// A real-time 3D guitar (three.js r128). Knows nothing about theory: it is given cells to light and reports taps.
// Units: nut at x = 0, bridge at x = L, treble side +y, player-facing side +z.
function makeNeck3D({ canvas, slot, top, onTap, onRegion, onView, onTick, outline = false, guitar: firstGuitar }) {
  if (!window.THREE) return null;
  const T = THREE, L = 40, FRETS = 24, SP0 = .485, SP1 = .67, ZS = .17;
  let gl;
  try { gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  gl.outputEncoding = T.sRGBEncoding;
  gl.toneMapping = T.LinearToneMapping; gl.toneMappingExposure = 1;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const sharp = () => Math.min(devicePixelRatio || 1, innerWidth < 700 ? 3 : 2); // a phone's small picture can afford every pixel
  gl.setPixelRatio(sharp());
  const C = h => new T.Color(h).convertSRGBToLinear();
  const scene = new T.Scene(), rig = new T.Group(), cam = new T.PerspectiveCamera(30, 1, 1, 400);
  scene.add(rig);

  /* ----- geometry helpers ----- */
  const fx = f => L * (1 - 2 ** (-f / 12));
  const ys = (s, x) => (s - 2.5) * (SP0 + (SP1 - SP0) * Math.max(0, x) / L);
  const half = x => 2.5 * (SP0 + (SP1 - SP0) * x / L) + .2;
  const fw = f => (f ? fx(f) - fx(f - 1) : 1.6);
  const cellX = f => (f ? fx(f) - fw(f) * .46 : -.95);
  const size = f => Math.min(.47 * (SP0 + (SP1 - SP0) * Math.max(0, cellX(f)) / L), fw(f) * .46);
  const add = (geo, mat, x = 0, y = 0, z = 0, sh = true) => {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; rig.add(m); return m;
  };
  function paint(w, h, fn, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = gl.capabilities.getMaxAnisotropy(); return t;
  }
  /* ----- studio reflections and lights ----- */
  {
    const env = new T.Scene(), panel = (c, k, w, h, p) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: C(c).multiplyScalar(k * .3), side: T.DoubleSide }));
      m.position.set(...p); m.lookAt(0, 0, 0); env.add(m);
    };
    env.add(new T.Mesh(new T.SphereGeometry(40, 24, 16), new T.MeshBasicMaterial({ color: C('#1b1d22'), side: T.BackSide })));
    panel('#fff6ec', 11, 30, 3.2, [2, 20, 11]); panel('#e4eeff', 7, 3, 20, [-24, 3, 9]);
    panel('#ffffff', 7, 5, 9, [24, -5, 11]); panel('#cfe4ff', 3.5, 26, 2.2, [4, -21, 8]); panel('#ffffff', 4, 2, 9, [10, 7, 25]); panel('#ffffff', 2.2, 7, 1.2, [-9, 3, 25]);
    const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(env, .012).texture; pm.dispose();
  }
  const key = new T.DirectionalLight(C('#fff4e6'), 1.15);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006; key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -34, right: 34, top: 14, bottom: -14, near: 1, far: 70 });
  scene.add(key, key.target, new T.HemisphereLight(C('#ffffff'), C('#6b6259'), .42));

  /* ----- the guitar ----- */
  const parts = { gl, rig, C, paint, L, ZS, fx, ys, half }, known = id => (GUITARS.some(g => g.id === id) ? id : 'modern');
  let guitarId = known(firstGuitar), model = buildGuitar(T, parts, guitarId), ready = false;
  model.ready.then(() => { rig.add(model.group); ready = true; wake(3); requestAnimationFrame(() => canvas.classList.add('lit')); });
  // Backdrop catches the guitar's shadow; everything else behind it is the page itself.
  const back = add(new T.PlaneGeometry(260, 160), new T.ShadowMaterial({ opacity: .3 }), 15, 0, -6.5, false);

  /* ----- strings that vibrate from the fretted note to the bridge ----- */
  const wound = paint(16, 16, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#8d8272'; g.fillRect(0, 0, 16, 5); });
  wound.wrapS = wound.wrapT = T.RepeatWrapping;
  const strings = [];
  for (let s = 0; s < 6; s++) {
    const r = .013 + (5 - s) * .0055, u = { uA: { value: 0 }, uAmp: { value: 0 }, uT: { value: 0 }, uB: { value: 0 }, uBx: { value: 10 } };
    const len = Math.hypot(L, ys(s, L) - ys(s, 0));
    const m = new T.MeshStandardMaterial({ color: C(s < 3 ? '#cbbd9f' : '#f0eeea'), metalness: 1, roughness: .24 });
    if (s < 3) { m.map = wound.clone(); m.map.needsUpdate = true; m.map.repeat.set(1, 1100); }
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'uniform float uA,uAmp,uT,uB,uBx;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
        float k = (position.x - uA) / (${len.toFixed(3)} - uA);
        if (k > 0. && k < 1.) { float w = sin(3.14159 * k) * cos(uT * 47.) + .4 * sin(6.28318 * k) * cos(uT * 83.); transformed.y += uAmp * w; transformed.z += uAmp * .5 * w; }
        transformed.y += uB * (position.x < uBx ? position.x / uBx : (${len.toFixed(3)} - position.x) / (${len.toFixed(3)} - uBx));`);
    };
    const mesh = add(new T.CylinderGeometry(r, r, len, 8, 200).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0), m, 0, ys(s, 0), ZS);
    mesh.rotation.z = Math.atan2(ys(s, L) - ys(s, 0), L);
    strings.push({ u, amp: 0, bend: 0 });
  }

  /* ----- text, glows, markers ----- */
  const texts = {};
  const textMap = t => texts[t] ||= paint(128, 128, (g, w) => {
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 ${t.length > 2 ? 58 : t.length > 1 ? 76 : 88}px Figtree, "Segoe UI", sans-serif`; g.fillText(t, w / 2, w / 2 + 5);
  });
  const label = (t, color, k) => { const s = new T.Sprite(new T.SpriteMaterial({ map: textMap(t), color, depthWrite: false, toneMapped: false })); s.scale.setScalar(k); rig.add(s); return s; };
  // Notes are rounded squares everywhere. `square` turns anything round into that shape, `sq` draws it.
  const RND = .78, square = geo => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y); if (r < 1e-6) continue; const c = Math.max(Math.abs(x), Math.abs(y)) / r, s = Math.min(Math.abs(x), Math.abs(y)) / r, m = 1 - RND, d = (c + s) * m, k = s / c <= m ? 1 / c : d + Math.sqrt(Math.max(0, d * d - 2 * m * m + RND * RND)); p.setXY(i, x * k, y * k); } geo.computeVertexNormals(); return geo; };
  const sq = (g, x, y, h) => { const r = h * RND, a = x - h, b = y - h, c = x + h, d = y + h; g.beginPath(); g.moveTo(a + r, b); g.arcTo(c, b, c, d, r); g.arcTo(c, d, a, d, r); g.arcTo(a, d, a, b, r); g.arcTo(a, b, c, b, r); g.closePath(); };
  const discMap = paint(256, 256, (g, w) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, w / 2, 118, 0, 7); g.fill(); });
  const ringMap = paint(256, 256, (g, w) => { g.strokeStyle = '#fff'; g.lineWidth = 7; sq(g, w / 2, w / 2, 120); g.stroke(); });
  const nums = [], names = [];
  const drawNum = (g, t, light) => { light = light && !outline; g.clearRect(0, 0, 128, 128); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 80px Figtree, "Segoe UI", sans-serif'; g.lineJoin = 'round'; g.lineWidth = 20; g.strokeStyle = '#11151d'; if (!light) g.strokeText(t, 64, 69); g.fillStyle = light ? '#1c1b1a' : '#fff'; g.fillText(t, 64, 69); };
  for (let f = 1; f <= FRETS; f++) { const s = label(String(f), 0xffffff, [3, 5, 7, 9, 12, 15, 17, 19, 21, 24].includes(f) ? .82 : .6); s.material.map = paint(128, 128, g => drawNum(g, String(f))); s.position.set(cellX(f), -half(fx(f)) - .5, -.1); nums.push(s); }

  const quad = new T.PlaneGeometry(1, 1), ball = new T.SphereGeometry(1, 40, 28);
  const css = getComputedStyle(document.documentElement), mats = {};
  const hexes = {}, hexOf = f => hexes[f] ||= f.startsWith('var') ? css.getPropertyValue(f.slice(4, -1)).trim() : f;
  const mat = fill => mats[fill] ||= (() => { const c = C(hexOf(fill)); return { c, side: new T.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: .1, roughness: .38, clearcoat: .5, clearcoatRoughness: .2, envMapIntensity: .6 }) }; })();
  // The side wall of a shared note: each half in its own shape's colour, the half nearer the nut first.
  const mat2 = (a, b) => mats[a + '|' + b] ||= (() => {
    const map = paint(2, 1, g => { g.fillStyle = hexOf(b); g.fillRect(0, 0, 1, 1); g.fillStyle = hexOf(a); g.fillRect(1, 0, 1, 1); }); map.magFilter = map.minFilter = T.NearestFilter; map.generateMipmaps = false;
    const side = mat(a).side.clone(); side.color.set(0xffffff); side.emissive.set(0xffffff); side.map = side.emissiveMap = map; return { c: mat(a).c, side };
  })();
  /* Every marker is a low tile lying on the strings, with its label printed on the face.
     solid = play this; ring = near it or next; dot = background. Roots carry a white ring. A note in two shapes shows both colours. */
  const tileShape = square(new T.LatheGeometry([[0, 0], [.94, 0], [1, .05], [1, .25], [.985, .31], [.94, .345], [0, .345]].map(p => new T.Vector2(...p)), 72).rotateX(Math.PI / 2));
  const faces = {}, blank = new T.MeshBasicMaterial();   // a tile gets its real colour from dress()
  function drawFace(g, kind, root, hex, text, hex2) {
    const w = 192, R = 86; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, w); g.translate(96, 96);
    const path = k => sq(g, 0, 0, R * k);
    if (kind === 'aim') {
      // Four corners round the spot to land on next.
      for (const [lw, st] of [[26, 'rgba(10,12,16,.75)'], [14, '#fff']]) { g.lineWidth = lw; g.strokeStyle = st; g.lineCap = 'round'; g.lineJoin = 'round'; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(x * 80, y * 44); g.lineTo(x * 80, y * 80); g.lineTo(x * 44, y * 80); g.stroke(); } }
      return;
    }
    if (kind === 'dot') { path(.62); g.fillStyle = hex; g.fill(); if (root) { g.lineWidth = 12; g.strokeStyle = '#fff'; g.stroke(); } return; }
    if (kind === 'solid') {
      path(1); g.fillStyle = hex; g.fill(); g.save(); g.clip(); if (hex2) { g.fillStyle = hex2; g.fillRect(0, -96, 96, w); }
      const l = g.createLinearGradient(0, -R, 0, R); l.addColorStop(0, `rgba(255,255,255,${root ? .1 : .3})`); l.addColorStop(.5, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(0,0,0,.1)'); g.fillStyle = l; g.fillRect(-96, -96, w, w);
      path(.985); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.42)'; g.stroke(); g.restore();
      // The dark edge inside the ring keeps white apart from the pale shape colours when the tile is small.
      if (root) { path(.8); g.lineWidth = 6; g.strokeStyle = 'rgba(16,19,26,.55)'; g.stroke(); path(.91); g.lineWidth = 18; g.strokeStyle = '#fff'; g.stroke(); }
    } else { path(.92); g.fillStyle = 'rgba(16,18,23,.88)'; g.fill(); g.globalAlpha = text ? .16 : .42; g.fillStyle = hex; g.fill(); g.globalAlpha = 1; g.lineWidth = 14; g.strokeStyle = hex; g.stroke();
      if (hex2) { g.save(); g.beginPath(); g.rect(0, -96, 96, w); g.clip(); path(.92); g.globalAlpha = text ? .16 : .42; g.fillStyle = hex2; g.fill(); g.globalAlpha = 1; g.strokeStyle = hex2; g.stroke(); g.restore(); }
      if (root) { path(1.03); g.lineWidth = 12; g.strokeStyle = '#fff'; g.stroke(); } }
    if (!text) return;
    g.fillStyle = kind === 'solid' ? '#10131a' : hex; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `700 ${text.length > 2 ? 74 : text.length > 1 ? 88 : 104}px Figtree, "Segoe UI", sans-serif`;
    const m = g.measureText(text); g.fillText(text, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  }
  const faceMap = (...a) => (faces[a.join('|')] ||= (() => { const map = paint(192, 192, g => drawFace(g, ...a)); return { map, a }; })()).map;
  function tile() {
    const face = add(quad, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }), 0, 0, 0, false); face.receiveShadow = false; face.renderOrder = 4;
    return { face, body: add(tileShape, blank), kind: '' };
  }
  function dress(m, kind, fill, root, text, fill2) {
    const M = fill2 ? mat2(fill, fill2) : mat(fill), h = [hexOf(fill), fill2 ? hexOf(fill2) : '']; if (fill2 && rig.scale.x < 0) h.reverse(); // the face is never mirrored, so its halves swap instead
    m.kind = kind; m.c = M.c; m.face.material.map = faceMap(kind, !!root, h[0], kind === 'dot' ? '' : text || '', h[1]);
    m.body.material = M.side; m.body.visible = kind === 'solid';
  }
  function lay(m, x, y, z, r, op = 1) {
    r *= .87; // a square fills more than a circle, so it is a touch smaller
    const solid = m.kind === 'solid', f = 2 * r * 96 / 86 * (solid ? .95 : 1);
    m.body.position.set(x, y, z); m.body.scale.set(r, r, r); m.face.position.set(x, y, z + (solid ? r * .345 + .012 : .05)); m.face.scale.set(f * rig.scale.x, f, 1); m.face.material.opacity = op;
  }
  const DARK = C('#1a0705');
  const marks = new Map();
  let arcs = [], arcKey = '';
  const shades = [0, 1].map(() => { const m = add(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x0c0302, transparent: true, opacity: .66, depthWrite: false }), 0, 0, .055, false); m.receiveShadow = false; m.visible = false; m.renderOrder = 1; return m; });
  const beam = new T.MeshPhysicalMaterial({ color: C('#fff1d8'), emissive: C('#ffd9a0'), emissiveIntensity: .5, roughness: .2, clearcoat: 1 });

  let first = true, lastSync = null;
  function sync(cells, opt = {}) {
    lastSync = [cells, opt];
    const seen = new Set(), now = performance.now() / 1000;
    cells.forEach(c => {
      if (c.f < 0 || c.f > model.frets) return;
      const k = c.id || c.s + '-' + c.f, x = cellX(c.f), y = ys(c.s, x), r = size(c.f), M = mat(c.fill);
      seen.add(k);
      let m = marks.get(k);
      if (!m) {
        m = { x, y, r, p: 0, v: 0, z: .1, vz: 0, at: calm.matches || opt.instant ? 0 : now + (first ? .5 : 0) + Math.abs(x - aim.x) * .008 };
        Object.assign(m, tile()); marks.set(k, m);
      }
      m.gone = false; m.s = c.s; m.f = c.f; m.tx = x; m.ty = y; m.tr = r; m.dim = !!c.dim; m.h = (c.h || 0) * 1.5; m.root = !!c.root; m.k = c.aim ? 1.5 : c.low === 2 ? .8 : c.low || c.ghost ? .84 : c.dim ? .72 : c.big ? 1.3 : c.root ? 1.2 : 1; m.op = c.low === 2 ? .5 : c.ghost ? .95 : c.dim ? .42 : 1;
      dress(m, c.aim ? 'aim' : c.low === 2 ? 'dot' : c.low || c.ghost || c.dim ? 'ring' : 'solid', c.fill, c.root, c.text, c.fill2);
      if (m.h && !m.stem) m.stem = add(new T.CylinderGeometry(.05, .05, 1, 12).rotateX(Math.PI / 2).translate(0, 0, .5), M.side, x, y, 0);
      if (m.stem) { m.stem.visible = m.h > 0; m.stem.material = M.side; }
    });
    marks.forEach((m, k) => { if (!seen.has(k)) m.gone = true; });
    first = false;
    // Interval lines become arches over the strings.
    const lines = cells.filter(c => c.line && Math.max(c.f, c.line[1]) <= model.frets), key2 = lines.map(c => [c.s, c.f, c.line]).join('|');
    if (key2 !== arcKey) {
      arcKey = key2;
      arcs.forEach(a => { rig.remove(a.mesh); a.mesh.geometry.dispose(); });
      arcs = lines.map((c, i) => {
        const a = new T.Vector3(cellX(c.f), ys(c.s, cellX(c.f)), .45), xb = cellX(c.line[1]), b = new T.Vector3(xb, ys(c.line[0], xb), .45);
        const mid = a.clone().lerp(b, .5); mid.z += .35 + a.distanceTo(b) * .26;
        const curve = new T.QuadraticBezierCurve3(a, mid, b), mesh = add(new T.TubeGeometry(curve, 48, .026, 10), beam);
        return { mesh };
      });
    }
    setRegions(opt.regions || []);
    names.forEach(s => { s.visible = !hero; });
    setBarre(opt.barre);
    const R = opt.range, put = (m, a, b) => { m.visible = b > a + .01; const p = m.geometry.attributes.position, ha = half(Math.max(0, a)), hb = half(Math.max(0, b)); [[a, ha], [b, hb], [a, -ha], [b, -hb]].forEach(([x, y], i) => p.setXY(i, x, y)); p.needsUpdate = true; m.geometry.computeBoundingSphere(); };
    if (R) { put(shades[0], -1.9, R[0] ? fx(R[0] - 1) : -1.9); put(shades[1], fx(R[1]), model.end); } else shades.forEach(s => { s.visible = false; });
    wake(2);
  }
  // The index finger standing in for the nut: a rounded bar that slides along the neck.
  const barM = new T.MeshPhysicalMaterial({ color: C('#fff3df'), emissive: C('#fff3df'), emissiveIntensity: .22, roughness: .35, clearcoat: .6, transparent: true, opacity: 0, depthWrite: false });
  const bar = { rod: add(new T.CylinderGeometry(1, 1, 1, 24, 1, true), barM), e0: add(ball, barM), e1: add(ball, barM), x: 0, tx: 0, o: 0, to: 0, a: 0, b: 5 };
  function setBarre(q) { bar.to = q ? 1 : 0; if (q) { bar.a = q.a; bar.b = q.b; bar.tx = cellX(q.f); bar.r = size(q.f) * .42; if (bar.o < .02) bar.x = bar.tx; } }
  function moveBarre(dt) {
    const k = calm.matches ? 1 : 1 - Math.exp(-9 * dt); bar.x += (bar.tx - bar.x) * k; bar.o += (bar.to - bar.o) * k; barM.opacity = bar.o * .62;
    const on = bar.o > .02, y0 = ys(bar.a, bar.x), y1 = ys(bar.b, bar.x), r = bar.r || .2, z = ZS + .02;
    bar.rod.visible = bar.e0.visible = bar.e1.visible = on;
    bar.rod.position.set(bar.x, (y0 + y1) / 2, z); bar.rod.scale.set(r, y1 - y0 + .3, r * .5);
    bar.e0.position.set(bar.x, y0 - .15, z); bar.e1.position.set(bar.x, y1 + .15, z); bar.e0.scale.set(r, r, r * .5); bar.e1.scale.copy(bar.e0.scale);
  }
  // CAGED shapes: a tinted pane over the frets, a line through the chord, and a letter above the neck.
  const paneMap = paint(256, 256, (g, w) => { g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(0, 0, w, w); const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(255,255,255,.95)'); e.addColorStop(.05, 'rgba(255,255,255,0)'); e.addColorStop(.95, 'rgba(255,255,255,0)'); e.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = e; g.fillRect(0, 0, w, w); });
  // A named badge for songs: what it is on the first line, how it is played on the second.
  const pills = {};
  const drawPill = (g, text, sub, color) => {
    const c = g.canvas, h = 132; g.font = '700 74px Figtree, "Segoe UI", sans-serif'; const w1 = g.measureText(text).width; g.font = '600 50px Figtree, "Segoe UI", sans-serif'; const w2 = sub ? g.measureText(sub).width + 34 : 0, w = Math.min(c.width, w1 + w2 + 92), x = (c.width - w) / 2;
    g.clearRect(0, 0, c.width, c.height); g.save(); g.translate(c.width / 2, 80); g.fillStyle = color; g.beginPath(); g.moveTo(-w / 2 + h / 2, -h / 2); g.lineTo(w / 2 - h / 2, -h / 2); g.arc(w / 2 - h / 2, 0, h / 2, -Math.PI / 2, Math.PI / 2); g.lineTo(-w / 2 + h / 2, h / 2); g.arc(-w / 2 + h / 2, 0, h / 2, Math.PI / 2, Math.PI * 1.5); g.fill(); g.restore();
    g.fillStyle = '#10131a'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '700 74px Figtree, "Segoe UI", sans-serif'; g.fillText(text, x + 46, 84);
    if (sub) { g.globalAlpha = .72; g.font = '600 50px Figtree, "Segoe UI", sans-serif'; g.fillText(sub, x + 46 + w1 + 34, 88); g.globalAlpha = 1; }
  };
  const pillMap = (...a) => (pills[a.join('|')] ||= { a, map: paint(1024, 160, g => drawPill(g, ...a)) }).map;
  let regs = [], regKey = '';
  const wide = q => (!q.text ? 1.1 : q.sub ? 4.4 : .9 + .22 * q.text.length);
  function setRegions(list) {
    const k = JSON.stringify(list); if (k === regKey) return; regKey = k;
    regs.forEach(r => { rig.remove(r.pane, r.tag, r.disc); if (r.tube) { rig.remove(r.tube); r.tube.geometry.dispose(); r.tube.material.dispose(); } r.pane.material.dispose(); r.tag.material.dispose(); r.disc.material.dispose(); });
    regs = list.map((q, i) => {
      const x0 = q.a > 0 ? fx(q.a - 1) : -1.35, x1 = fx(q.b), c = C(q.color), on = q.on;
      const pane = add(quad, new T.MeshBasicMaterial({ map: paneMap, color: c, transparent: true, opacity: on ? .3 : q.next ? .16 : .1, depthWrite: false, toneMapped: false }), (x0 + x1) / 2, 0, .05, false);
      pane.receiveShadow = false; pane.visible = !q.bare; pane.scale.set(x1 - x0, 2 * half((Math.max(0, x0) + x1) / 2), 1);
      const lx = (x0 + x1) / 2, ly = half(x1) + .8;
      const disc = new T.Sprite(new T.SpriteMaterial({ map: discMap, color: c, opacity: on ? 1 : q.next ? .72 : .35, depthWrite: false, toneMapped: false })); disc.scale.setScalar(on ? 1.15 : .95); disc.position.set(lx, ly, .8); disc.userData.i = i; rig.add(disc);
      const tag = label(q.letter, DARK, on ? .9 : .74); tag.position.set(lx, ly, .85); tag.material.opacity = on || q.next ? 1 : .6; tag.renderOrder = 3; disc.renderOrder = 2;
      if (q.text) { tag.visible = false; disc.material.map = pillMap(q.text, q.sub || '', q.color); disc.material.color.set(0xffffff); disc.scale.set(6.4 * .92, .92, 1); disc.position.x = Math.max(lx, wide(q) / 2 - 1); }
      if (q.mute) disc.visible = tag.visible = false;
      let tube = null;
      if (q.path?.length > 1) {
        const pts = q.path.map(([s, f]) => { const x = cellX(f); return new T.Vector3(x, ys(s, x), ZS + .02); }), curve = new T.CurvePath(); pts.slice(1).forEach((p, j) => curve.add(new T.LineCurve3(pts[j], p)));
        tube = add(new T.TubeGeometry(curve, pts.length * 14, .055, 8), new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .55, roughness: .3 }), 0, 0, 0, false); tube.visible = on;
      }
      return { pane, tag, disc, tube, t: 0, at: lx, pill: !!q.text, n: tube ? tube.geometry.index.count : 0, wide: wide(q) };
    });
    sized = 0; badges();
  }
  // Badges keep one size on screen at any zoom, and only shrink when the whole neck is in view. Any that would touch are moved apart; the named one stays put.
  let sized = 0;
  function badges() {
    if (!regs.length) return;
    const h = Math.min(1, 38 * now3.w / W); if (Math.abs(h - sized) < .004) return; sized = h;
    const f = h / .92, row = regs.slice().sort((a, b) => a.at - b.at);
    row.forEach(r => { r.x = r.at; if (r.pill) { r.disc.scale.set(6.4 * h, h, 1); r.x = Math.max(r.at, r.wide * f / 2 - 1); } });
    for (let k = 0; k < 3; k++) row.slice(1).forEach((b, i) => { const a = row[i], gap = (a.wide + b.wide) * f / 2 + .12 - (b.x - a.x); if (gap > 0) { const u = a.wide > b.wide ? 0 : b.wide > a.wide ? 1 : .5; a.x -= gap * u; b.x += gap * (1 - u); } });
    row.forEach(r => { r.disc.position.x = r.tag.position.x = r.x; });
  }

  // Songs: the note being played is a solid tile, the next ones wait on their frets as outlines. Nothing travels except real slides and bends.
  const live = new Map(), spare = [];
  function flow(list) {
    strings.forEach(s => { s.bend = 0; });
    live.forEach(o => { o.to = 0; });
    list.forEach(c => {
      if (c.f > model.frets) return;
      let o = live.get(c.id); if (!o) { o = spare.pop() || tile(); o.op = c.rank ? 0 : 1; o.pop = 0; o.face.visible = true; live.set(c.id, o); }
      const on = !c.rank, x0 = cellX(c.f), x = c.to ? x0 + (cellX(c.to[0]) - x0) * c.to[1] : x0, dir = c.s > 2 ? -1 : 1, dy = on ? (c.bend || 0) * .2 * dir : 0;
      const key = `${on}|${c.fill}|${c.fill2}|${c.text}`; if (o.key !== key) { if (on && o.kind === 'ring') o.pop = 1; o.key = key; dress(o, on ? 'solid' : 'ring', c.fill, c.root, c.text, c.fill2); }
      o.x = x; o.y = ys(c.s, x) + dy; o.r = size(c.f) * (on ? 1.28 : c.rank === 1 ? .94 : .8); o.to = on ? 1 : c.rank === 1 ? .95 : .5;
      if (dy) { strings[c.s].bend = dy; strings[c.s].u.uBx.value = Math.max(.3, x); }
    });
    wake(.4);
  }
  // Keep the coming notes in frame without chasing every one of them.
  function follow(fs) {
    if (!fs.length) return;
    const xs = fs.map(cellX), a = Math.min(...xs), b = Math.max(...xs), l = aim.x - aim.w / 2 + 1.6, h = aim.x + aim.w / 2 - 1.6;
    if (a >= l && b <= h) return; frame(fs);
  }
  let lastSetup = null;
  function setup(o) {
    const { openNames, lefty, frets } = lastSetup = o;
    names.splice(0).forEach(s => { rig.remove(s); s.material.map.dispose(); s.material.dispose(); });
    openNames.forEach((n, s) => { const t = label(n, 0xffffff, .54); t.material.map = paint(128, 128, g => drawNum(g, n)); t.position.set(-1.72, ys(s, 0), .3); names.push(t); });
    rig.scale.x = lefty ? -1 : 1; N = Math.min(frets, model.frets);
    nums.forEach((s, i) => { s.visible = !hero && i < N; });
    wake(1);
  }
  let N = 15;

  /* ----- a note is played: string, ring, sparks, light ----- */
  const rings = Array.from({ length: 10 }, () => { const m = add(quad, new T.MeshBasicMaterial({ map: ringMap, transparent: true, depthWrite: false, toneMapped: false }), 0, 0, .4, false); m.receiveShadow = false; m.visible = false; return { m, t: 9 }; });
  let ri = 0;
  function pulse(s, f, col) {
    const x = cellX(f), y = ys(s, x), m = [...marks.values()].find(q => q.s === s && q.f === f && !q.gone && q.kind !== 'aim'), c = col ? mat(col).c : m && !m.gone ? m.c : C('#ffe2b8');
    const st = strings[s]; st.amp = calm.matches ? 0 : .08; st.u.uA.value = Math.max(0, fx(f)); st.u.uT.value = 0;
    if (m) m.hit = 1;
    const r = rings[ri++ % rings.length]; r.t = 0; r.r = size(f) * (m ? m.k : 1); r.m.position.set(x, y, ZS + .02); r.m.material.color.copy(c);
    wake(3);
  }

  /* ----- camera ----- */
  const HERO = { x: -13, w: 86, pitch: .56, yaw: -.5 };
  let hero = false;
  const POSES = { angled: [.48, -.08], front: [0, 0], player: [.8, .15], level: [.66, .16, .2], hold: [.78, .16, .2] }; // the last two: a player looking down at their own guitar, the headstock a little further away and higher. The third number tips the view
  const aim = { x: 11, w: 26, pitch: .5, yaw: -.13, roll: 0, ox: 0, oy: 0 }, now3 = { x: 20, w: 92, pitch: .95, yaw: -.95, roll: 0, ox: 0, oy: 0 };
  let zoom = 1, turn = 0, base = 26, slid = false, grip = 0, viewed = false; // what the player's fingers have done to the view
  const changed = how => { const v = Math.abs(zoom - 1) > .04 || Math.abs(turn) > .04 || Math.abs(tilt) > .06 || Math.abs(spin) > .06 || slid; if (v !== viewed || how) onView?.(viewed = v, how); };
  const resetView = () => { zoom = 1; turn = tilt = spin = 0; slid = false; if (held) frame(held); wake(2.5); changed(); };
  const sway = [0, 0]; // a slow turn of the camera while a piece plays (trial page only)
  let pose = 'angled', tilt = 0, spin = 0, mx = 0, my = 0, W = 1, H = 1, slotH = 1, born = 0;
  if (calm.matches) Object.assign(now3, aim);
  const full = () => fx(N) + 2.6;
  const minW = () => Math.max(W < 700 ? W / (pose === 'level' ? 52 : 46) : pose === 'level' ? 12.5 : 14, (pose === 'player' || pose === 'hold' ? 7.2 : pose === 'front' && regs.length ? 7.6 : regs.length ? 6.6 : slotH < 400 ? 5.3 : 6.2) * W / slotH);
  let held = null;
  function frame(fs, jump) {
    held = fs; if (hero) return;
    const a = fs.length ? Math.min(...fs.map(f => (f ? cellX(f) : -1.9))) : -1.9, b = fs.length ? Math.max(...fs.map(cellX)) : fx(N);
    const cap = W < 700 ? (regs.length > 1 ? (b - a > 13 ? 11 : 15) : b - a < 10 ? Math.max(minW(), b - a + 2) : minW()) : Math.max(full(), minW());
    base = Math.min(cap, Math.max(b - a + 5, minW())); aim.w = Math.max(5.5, Math.min(Math.max(full() + 5, base), base / zoom)); slid = false; changed();
    const lo = -2.7 + aim.w / 2, hi = Math.max(lo, fx(N) + 1.2 - aim.w / 2);
    aim.x = b - a + 1.5 > aim.w ? lo : Math.max(lo, Math.min(hi, (a + b) / 2));
    if (jump && performance.now() - born > 3000 && calm.matches) Object.assign(now3, { x: aim.x, w: aim.w });
    wake(2.5);
  }
  function place() {
    const f = 1.55 * Math.max(W, 640), sc = slot.getBoundingClientRect(), tc = top.getBoundingClientRect(), mid = sc.top - tc.top + sc.height / 2 + (regs.length ? sc.height * .05 : 0) - (hero && W >= 820 ? sc.height * .21 : 0);
    cam.fov = 2 * Math.atan(H / 2 / f) * 180 / Math.PI; cam.aspect = W / H;
    cam.setViewOffset(W, H, -now3.ox, H / 2 - mid - now3.oy, W, H);
    const d = f * now3.w / W, p = now3.pitch - my * .05, y = now3.yaw + mx * .07, tx = now3.x * rig.scale.x;
    cam.position.set(tx + Math.sin(y * rig.scale.x) * Math.cos(p) * d, -Math.sin(p) * d - .15, Math.cos(y) * Math.cos(p) * d);
    cam.near = Math.max(1, d - 40); cam.far = d + 90; cam.lookAt(tx, -.15, 0); cam.rotateZ(now3.roll * rig.scale.x); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const kx = hero ? 19 * rig.scale.x : tx; key.position.set(kx - 9, 13, 24 * (Math.cos(y) < -.15 ? -1 : 1)); key.target.position.set(kx, 0, 0);
  }
  let wasW = 0;
  // Home page on a phone: lean the whole guitar across the space it has, as large as it fits, headstock to body.
  let rest = null, restKey = '';
  function fitHome() {
    const key = [guitarId, W, slotH, rig.scale.x].join(); if (key === restKey) return rest; restKey = key;
    const pts = [], v = new T.Vector3(), box = new T.Box3(), eye = new T.PerspectiveCamera(); rig.updateMatrixWorld(true);
    model.group.traverse(o => { const p = o.geometry?.attributes.position; if (!p) return; const n = Math.max(1, Math.floor(p.count / 500)); for (let i = 0; i < p.count; i += n) { pts.push(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).clone()); box.expandByPoint(v); } });
    const f = 1.55 * Math.max(W, 640), k = rig.scale.x, tx = (box.min.x + box.max.x) / 2, pitch = .42, yaw = -.3, aw = W - 28, ah = slotH - 16; rest = null;
    for (let roll = .1; roll < 1.1; roll += .1) {
      let w = 60, b;
      for (let i = 0; i < 5; i++) {
        const d = f * w / W; eye.position.set(tx + Math.sin(yaw * k) * Math.cos(pitch) * d, -Math.sin(pitch) * d - .15, Math.cos(yaw) * Math.cos(pitch) * d); eye.up.set(0, 1, 0); eye.lookAt(tx, -.15, 0); eye.rotateZ(roll * k); eye.updateMatrixWorld(); const inv = eye.matrixWorld.clone().invert();
        b = [1e9, -1e9, 1e9, -1e9]; for (const p of pts) { v.copy(p).applyMatrix4(inv); const x = -f * v.x / v.z, y = f * v.y / v.z; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); }
        if (i < 4) w *= Math.max((b[1] - b[0]) / aw, (b[3] - b[2]) / ah);
      }
      if (!rest || w < rest.w) rest = { x: tx * k, w, pitch, yaw, roll, ox: -(b[0] + b[1]) / 2, oy: -(b[2] + b[3]) / 2, b };
    }
    return rest;
  }
  function resize() {
    const r = top.getBoundingClientRect(); if (!r.width) return;
    if (Math.round(r.width) !== W || Math.round(r.height) !== H) { W = Math.round(r.width); H = Math.round(r.height); gl.setSize(W, H, false); }
    const h = slotH; slotH = slot.clientHeight || 300; if (held && (W !== wasW || h !== slotH)) frame(held); wasW = W; wake(1);
  }
  // On a light page the fret numbers are plain ink; on a dark one they keep their outline.
  let pale = false;
  function theme() { const c = C(getComputedStyle(top).color.replace(/^color.*/, '#fff')), p = c.r <= .5; back.material.opacity = p ? .14 : .6; if (p !== pale) { pale = p; nums.forEach((s, i) => { const m = s.material.map; drawNum(m.image.getContext('2d'), String(i + 1), pale); m.needsUpdate = true; }); } wake(.5); }

  /* ----- loop: runs only while something moves ----- */
  let until = 0, raf = 0, last = 0, shown = true, on = true;
  const wake = s => { until = Math.max(until, performance.now() + s * 1000); if (!raf && shown && on && ready) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  // On slower machines, lower the resolution first and then the shadow detail.
  let slow = 0, level = 0, shadowN = 0;
  function tune(ms) {
    if (ms > 200) return;
    slow = Math.max(0, slow + (ms > 27 ? 1 : -1.5));
    if (slow < 30 || level > 2) return;
    slow = 0; level++;
    const dpr = sharp();
    if (level === 1 && dpr <= 1.25) level = 2;
    if (level === 1) { gl.setPixelRatio(dpr > 2 ? 2 : 1.25); gl.setSize(W, H, false); }
    if (level === 2) { gl.setPixelRatio(dpr > 2 ? 1.25 : Math.min(dpr, 1)); gl.setSize(W, H, false); key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; }
    if (level === 3) { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; }
  }
  function tick(t) {
    raf = 0;
    tune(t - last);
    const dt = Math.min(.034, Math.max(.001, (t - last) / 1000)), sec = t / 1000, slip = (t - last) / 1000; last = t;
    const fresh = !born; if (fresh) born = t;
    const rate = calm.matches ? 1e3 : grip ? 26 : t - born < 2600 ? 2.1 : 5, ease = 1 - Math.exp(-rate * Math.min(.3, Math.max(dt, slip))), P = POSES[pose];
    aim.roll = aim.ox = aim.oy = 0;
    if (hero) { Object.assign(aim, HERO); if (W < 820) { const { b, ...r } = fitHome(); Object.assign(aim, r); aim.w /= zoom; } else { aim.w = 88 * model.zoom / zoom; aim.x = -8; } aim.pitch = Math.max(-1.35, Math.min(1.35, aim.pitch + tilt)); aim.yaw += spin; } else { aim.pitch = Math.max(-.3, Math.min(1.1, P[0] + tilt + sway[1])); aim.yaw = P[1] + turn + sway[0]; aim.roll = P[2] || 0; }
    if (fresh) { Object.assign(now3, aim); if (!calm.matches) { now3.yaw += .16; now3.pitch += .07; } } // open in place, with a small turn
    for (const k in now3) now3[k] += (aim[k] - now3[k]) * ease;
    place();
    marks.forEach((m, k) => {
      const go = sec >= m.at, T1 = m.gone || !go ? 0 : 1, zt = ZS + .015 + m.h;
      const real = Math.min(.3, Math.max(dt, slip)), n = Math.max(2, Math.ceil(real / .012));
      for (let i = 0; i < n; i++) {
        const h = real / n;
        m.v += ((T1 - m.p) * 210 - m.v * (m.gone ? 32 : 27)) * h; m.p += m.v * h;
        m.vz += ((zt - m.z) * 170 - m.vz * 26) * h; m.z += m.vz * h;
      }
      if (calm.matches) { m.p = T1; m.z = zt; }
      if (m.gone && m.p < .03) { rig.remove(m.body, m.face); m.face.material.dispose(); if (m.stem) rig.remove(m.stem); marks.delete(k); return; }
      const go2 = calm.matches ? 1 : 1 - Math.exp(-9 * Math.min(.1, Math.max(dt, slip)));
      m.x += (m.tx - m.x) * go2; m.y += (m.ty - m.y) * go2; m.r += (m.tr - m.r) * go2;
      m.hit = (m.hit || 0) * Math.exp(-7 * dt);
      lay(m, m.x, m.y, m.z, Math.max(.001, m.r * m.p * m.k * (1 + .16 * m.hit)), m.op);
      if (m.stem) { m.stem.scale.z = Math.max(.01, m.z); }
    });
    live.forEach((o, id) => {
      o.op += (o.to - o.op) * (calm.matches ? 1 : 1 - Math.exp(-(o.to ? 14 : 20) * Math.min(.1, Math.max(dt, slip)))); o.pop *= Math.exp(-9 * dt);
      if (!o.to && o.op < .04) { o.body.visible = o.face.visible = false; o.key = ''; live.delete(id); spare.push(o); return; }
      if (!o.to) o.body.visible = false;
      lay(o, o.x, o.y, ZS + (o.kind === 'solid' ? .05 : .03), o.r * (1 + .12 * o.pop), o.op);
    });
    strings.forEach(s => { s.amp *= Math.exp(-2.4 * dt); s.u.uAmp.value = s.amp < .002 ? 0 : s.amp; s.u.uT.value += dt; s.u.uB.value += (s.bend - s.u.uB.value) * (1 - Math.exp(-28 * dt)); });
    rings.forEach(r => { r.t += dt; const k = r.t / .5; r.m.visible = k < 1 && !calm.matches; if (k < 1) { r.m.scale.setScalar(2.1 * r.r * (1 + .75 * (1 - (1 - k) ** 3))); r.m.material.opacity = .8 * (1 - k) ** 1.4; } });
    moveBarre(Math.min(.1, Math.max(dt, slip)));
    badges(); regs.forEach(g => { if (g.tube) { g.t = calm.matches ? 1 : Math.min(1, g.t + dt * 1.7); g.tube.geometry.setDrawRange(0, Math.floor(g.n * (1 - (1 - g.t) ** 3) / 3) * 3); } });
    if (!gl.shadowMap.autoUpdate) gl.shadowMap.needsUpdate = ++shadowN % 6 === 0 || t > until - 60;
    onTick?.(sec, dt);
    gl.render(scene, cam);
    if (t < until && shown && on) raf = requestAnimationFrame(tick);
  }

  /* ----- pointing ----- */
  const ray = new T.Raycaster(), board = new T.Plane(new T.Vector3(0, 0, 1), -ZS), hit = new T.Vector3();
  const ringM = new T.Mesh(new T.TorusGeometry(.29, .02, 10, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, toneMapped: false })); ringM.visible = false; rig.add(ringM);
  function regionAt(e) {
    if (!regs.length) return null;
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    const h = ray.intersectObjects(regs.map(g => g.disc))[0]; return h ? h.object.userData.i : null;
  }
  function cellAt(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    const list = []; marks.forEach(m => { if (!m.dim && !m.gone) { m.body.userData.k = [m.s, m.f]; list.push(m.face); m.face.userData.k = m.body.userData.k; } });
    const h = ray.intersectObjects(list)[0]; if (h) return h.object.userData.k;
    if (!ray.ray.intersectPlane(board, hit)) return null;
    const x = hit.x * rig.scale.x; if (x < -2 || x > fx(N) + .1) return null;
    let f = 0; while (f < N && fx(f) < x) f++;
    const sp = SP0 + (SP1 - SP0) * Math.max(0, x) / L, s = Math.round(hit.y / sp + 2.5);
    return s < 0 || s > 5 ? null : [s, f];
  }
  function cursor(c) { ringM.visible = !!c; if (c) { const x = cellX(c[1]); ringM.position.set(x, ys(c[0], x), .3); ringM.scale.setScalar(size(c[1]) / .235); } wake(.3); }
  // One finger slides along the neck (or turns the guitar on the home page). Two fingers pinch to zoom, and move together to turn it.
  // Up and down with one finger still scrolls the page, unless the drag began sideways.
  const pts = new Map(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), past = (v, n) => Math.sign(v) * Math.max(0, Math.abs(v) - n);
  let down = null, pin = null, flick = [];
  const spanX = w => { const a = -2.7 + w / 2, b = fx(N) + 1.2 - w / 2; return a < b ? [a, b] : [(a + b) / 2, (a + b) / 2]; };
  const startOne = (p, moved) => { down = { x: p.x, y: p.y, ax: aim.x, tilt, spin, moved }; flick = []; };
  const zoomTo = (w, px, x0, w0) => { // keep the spot under the fingers where it is
    const k = rig.scale.x, off = (px - canvas.getBoundingClientRect().left - W / 2) * k, [a, b] = spanX(w = clamp(w, 5.5, Math.max(full() + 5, base)));
    zoom = base / w; aim.w = w; aim.x = clamp(x0 + off * (w0 - w) / W, a, b);
  };
  function startTwo() {
    const [a, b] = [...pts.values()]; down = null; cursor(null);
    pin = { d: Math.max(30, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: aim.w, ax: aim.x, zoom, turn, tilt, spin };
  }
  slot.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('button')) return; if (e.isPrimary) pts.clear(); if (pts.size > 1) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { slot.setPointerCapture(e.pointerId); } catch {}
    if (pts.size === 2) startTwo(); else { startOne(e, false); down.x = e.clientX; down.y = e.clientY; }
  });
  slot.addEventListener('pointermove', e => {
    if (!on) return; const p = pts.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; }
    if (pin && pts.size === 2) {
      const [a, b] = [...pts.values()], k = Math.max(30, Math.hypot(a.x - b.x, a.y - b.y)) / pin.d, dx = past((a.x + b.x) / 2 - pin.x, 16), dy = past((a.y + b.y) / 2 - pin.y, 16);
      if (hero) { zoom = clamp(pin.zoom * k, .6, 3.2); spin = pin.spin + dx * .008; tilt = clamp(pin.tilt - dy * .008, -1.4, 1.4); }
      else { zoomTo(pin.w / k, pin.x, pin.ax, pin.w); turn = clamp(pin.turn - dx * .006, -.9, .9); tilt = clamp(pin.tilt - dy * .006, -1, 1); }
      grip = 1; changed('pinch'); wake(1.5);
    } else if (down) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y, touch = e.pointerType !== 'mouse';
      if (!down.moved && Math.hypot(dx, dy) > 7) { down.moved = true; cursor(null); }
      if (!down.moved) return; grip = 1;
      const up = past(dy, touch && !hero ? 26 : 0);
      if (hero) { spin = down.spin + dx * .009; tilt = clamp(down.tilt - up * .007, -1.4, 1.4); }
      else { const [a, b] = spanX(aim.w); aim.x = clamp(down.ax - dx * aim.w / W * rig.scale.x, a - 1, b + 1); tilt = clamp(down.tilt - up * .005, -1, 1); slid = true; }
      flick.push([performance.now(), e.clientX]); if (flick.length > 6) flick.shift();
      changed('drag'); wake(1.5);
    } else if (hero) { slot.style.cursor = 'grab'; } else if (e.pointerType === 'mouse') { const c = regionAt(e) === null ? cellAt(e) : (slot.style.cursor = 'pointer', cursor(null), null); if (!c && regionAt(e) !== null) return; cursor(c); slot.style.cursor = c ? 'pointer' : 'grab'; }
  });
  const lift = (e, tap) => {
    if (!pts.delete(e.pointerId)) return; const d = down;
    if (pin) { pin = null; if (pts.size) return startOne([...pts.values()][0], true); grip = 0; return wake(1.5); }
    down = null; grip = 0; if (!d) return;
    if (tap && !d.moved && !hero) { const g = regionAt(e); if (g !== null) return onRegion?.(g); const c = cellAt(e); if (c) onTap(...c); return; }
    // Let go while moving and it glides on a little.
    const f = flick[0], l = flick[flick.length - 1], v = f && l[0] > f[0] && performance.now() - l[0] < 60 ? clamp((l[1] - f[1]) / (l[0] - f[0]), -2.5, 2.5) : 0; if (!d.moved) return;
    if (hero) spin += v * .55; else { const [a, b] = spanX(aim.w); aim.x = clamp(aim.x - v * 130 * aim.w / W * rig.scale.x, a, b); } wake(2);
  };
  slot.addEventListener('pointerup', e => lift(e, true));
  slot.addEventListener('pointercancel', e => lift(e, false));
  // Two fingers belong to the guitar, not to the page.
  for (const n of ['touchstart', 'touchmove']) slot.addEventListener(n, e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  slot.addEventListener('gesturestart', e => e.preventDefault());
  // A trackpad pinch arrives as a wheel with Ctrl held.
  slot.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); const k = Math.exp(-e.deltaY * .01); if (hero) zoom = clamp(zoom * k, .6, 3.2); else zoomTo(aim.w / k, e.clientX, aim.x, aim.w); changed('pinch'); wake(1.5); }, { passive: false });
  slot.addEventListener('pointerleave', () => { if (!down) cursor(null); });
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || calm.matches) return; const r = top.getBoundingClientRect(); if (e.clientY > r.bottom) return; mx = e.clientX / innerWidth * 2 - 1; my = (e.clientY - r.top) / r.height * 2 - 1; wake(.8); });
  new ResizeObserver(resize).observe(top); new ResizeObserver(resize).observe(slot);
  new IntersectionObserver(es => { shown = es[0].isIntersecting; if (shown) wake(1); }).observe(slot);
  new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme);
  document.fonts?.load('800 80px Figtree').then(() => document.fonts.load('700 80px Figtree')).then(() => { for (const t in texts) { const n = texts[t], c = n.image, g = c.getContext('2d'); g.clearRect(0, 0, 128, 128); g.fillText(t, 64, 69); n.needsUpdate = true; } for (const k in faces) { drawFace(faces[k].map.image.getContext('2d'), ...faces[k].a); faces[k].map.needsUpdate = true; } for (const k in pills) { drawPill(pills[k].map.image.getContext('2d'), ...pills[k].a); pills[k].map.needsUpdate = true; } if (lastSetup) setup(lastSetup); nums.forEach((s, i) => { const m = s.material.map; drawNum(m.image.getContext('2d'), String(i + 1), pale); m.needsUpdate = true; }); wake(.5); }).catch(() => {});
  resize(); theme();
  return {
    sync, setup, pulse, frame, flow, follow,
    // Swap the instrument and keep everything on it. The old one stays until the new one is painted, and shared shaders are not compiled again.
    async guitar(id) {
      id = known(id); if (id === guitarId) return; guitarId = id;
      const next = buildGuitar(T, parts, id); await model.ready; await next.ready; if (guitarId !== id) return next.dispose();
      const old = model; model = next; rig.add(model.group); rig.remove(old.group);
      if (lastSetup) setup(lastSetup); if (lastSync) sync(lastSync[0], lastSync[1]); if (held) frame(held);
      gl.shadowMap.needsUpdate = true; gl.render(scene, cam); old.dispose(); wake(1);
    },
    hero(v) { if (hero === v) return; hero = v; zoom = 1; turn = tilt = spin = 0; slid = false; changed(); nums.forEach((s, i) => { s.visible = !v && i < N; }); names.forEach(s => { if (v) s.visible = false; }); if (!v && held) frame(held); wake(3); }, cursor, resize,
    reset: resetView, pose(p) { pose = p; tilt = turn = 0; if (held) frame(held); wake(2.5); },
    kit: { nums, square, sway(yaw, pitch) { sway[0] = yaw; sway[1] = pitch; }, look(x, keep = x, wide = 0, up = 0) { if (slid || grip) return; if (up) { const s = slot.getBoundingClientRect(); wide = Math.max(wide, up * W / Math.max(60, s.top - top.getBoundingClientRect().top + s.height / 2 - 8)); } /* room above the strings, in short wide windows */ if (wide) { base = wide; aim.w = wide / zoom; } const m = Math.max(0, aim.w / 2 - 2.2); x = Math.max(keep - m, Math.min(keep + m, x)); aim.x = Math.max(-2.7 + aim.w / 2, Math.min(fx(N) + 1.2 - aim.w / 2, x)); }, T, rig, gl, C, paint, fx, fw, ys, half, ZS, wake, back, string(s, a, amp, t, x, dy) { const q = strings[s], u = q.u; q.amp = amp; q.bend = dy; u.uA.value = a; u.uAmp.value = amp; u.uT.value = t; u.uB.value = dy; if (x > .3) u.uBx.value = x; } }, // for things added to the scene, such as a hand
    show(v) { on = v; if (v) { resize(); wake(2); } },
  };
}
