// A 3D left hand that plays the notes it is given. Works in the guitar's own units (nut at x = 0, treble side +y, strings facing +z, 1 unit = 16.2 mm).
// The notes say where each fingertip must be. The joints are then solved to put it there, so the hand cannot miss.
const UNIT = 1 / .0162;

/* ----- which finger plays which note ----- */
// One finger per fret from the hand's position. Picks the positions that move the hand least. A slide keeps its finger.
function chooseFingers(notes) {
  const cost = [], from = [], P = 18;
  notes.forEach((n, i) => {
    cost[i] = Array(P).fill(1e9); from[i] = Array(P).fill(0); if (!n.f) { cost[i] = i ? [...cost[i - 1]] : Array(P).fill(0); from[i] = [...Array(P).keys()]; return; }
    const prev = notes[i - 1], slid = prev?.fx.sl && prev.s === n.s;
    for (let p = 1; p < P; p++) {
      const k = n.f - p + 1; if (k < 1 || k > 4) continue;
      const own = [0, 0, .12, 0, p > 8 ? 0 : .3][k] + (n.fx.bend && k < 3 ? 2 : 0) + (n.fx.vib && k === 4 ? .5 : 0);
      if (!i) { cost[i][p] = own; continue; }
      for (let q = 1; q < P; q++) {
        if (cost[i - 1][q] > 1e8) continue; if (slid && prev.f - q + 1 !== k) continue;
        const c = cost[i - 1][q] + own + (p === q ? 0 : slid ? .2 : n.t - prev.t < .01 ? 1e6 : (1 + .35 * Math.abs(p - q)) * (prev.own ? .5 : prev.fx.hp ? 1.6 : 1)) /* notes together share a position; the best time to move is while the other hand taps */; if (c < cost[i][p]) { cost[i][p] = c; from[i][p] = q; }
      }
    }
  });
  let p = cost[notes.length - 1].reduce((a, c, i, l) => (c < l[a] ? i : a), 1);
  const at = []; for (let i = notes.length - 1; i >= 0; i--) { at[i] = p; p = from[i][p]; }
  return notes.map((n, i) => ({ p: at[i], k: !n.f ? 0 : n.f - at[i] === 3 && at[i] > 8 && (n.fx.bend || !notes.slice(Math.max(0, i - 3), i + 4).some(o => o.s === n.s && o.f === n.f - 1)) ? 3 : n.f - at[i] + 1 })); // high up the frets are close, so the strong third finger does the work of the fourth, unless it is busy one fret below
}

// right: the other hand, for tapping. It is the same hand in a mirror, so everything below works on it unchanged.
// guest: the main app's guitar, whose shadows stay as they are. The app calls stage() to make room for the arm only while the hand is shown.
function makeHand(kit, glb, right = false, guest = false) {
  const { T, rig, C, fx, fw, ys, ZS } = kit, V = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  /* ----- read the model ----- */
  const u8 = Uint8Array.from(atob(glb), c => c.charCodeAt(0)), dv = new DataView(u8.buffer), jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jl))), base = 28 + jl;
  const acc = i => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], n = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type], K = { 5126: Float32Array, 5121: Uint8Array, 5123: Uint16Array }[a.componentType]; return new K(u8.buffer.slice(base + (v.byteOffset || 0), base + (v.byteOffset || 0) + n * K.BYTES_PER_ELEMENT)); };
  const at = J.meshes[0].primitives[0], P0 = acc(at.attributes.POSITION), I0 = acc(at.indices), J0 = acc(at.attributes.JOINTS_0), W0 = acc(at.attributes.WEIGHTS_0), M0 = acc(J.skins[0].inverseBindMatrices);
  const jn = J.skins[0].joints.map(i => J.nodes[i].name), rest = jn.map((_, i) => new T.Matrix4().fromArray(M0, i * 16).invert()), R = Object.fromEntries(jn.map((n, i) => [n, V().setFromMatrixPosition(rest[i])]));
  const NB = jn.length + 1, ARM = NB - 1; // one bone more than the model has, so the wrist can bend

  /* ----- the hand's own directions, at rest ----- */
  const F = ['index', 'middle', 'ring', 'pinky'], seg = f => ['proximal', 'intermediate', 'distal'].map(s => R[`${f}-finger-phalanx-${s}`]).concat(R[f + '-finger-tip']);
  const K0 = V(); F.forEach(f => K0.addScaledVector(seg(f)[0], .25));
  const u0 = K0.clone().sub(R.wrist).normalize(), w0 = seg('pinky')[0].clone().sub(seg('index')[0]); w0.addScaledVector(u0, -w0.dot(u0)).normalize(); const n0 = w0.clone().cross(u0);

  /* ----- a smoother skin: weld, lengthen the wrist into a forearm, subdivide twice ----- */
  let pos = [], wts = [], tri = [];
  {
    const seen = new Map(), id = [];
    for (let i = 0; i < P0.length / 3; i++) {
      const k = [0, 1, 2].map(a => P0[i * 3 + a].toFixed(6)).join(); let v = seen.get(k);
      if (v === undefined) {
        seen.set(k, v = pos.length); const p = V(P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]), w = new Float32Array(NB); for (let a = 0; a < 4; a++) w[J0[i * 4 + a]] += W0[i * 4 + a];
        const back = R.wrist.clone().sub(p).dot(u0), arm = ss(-.012, .014, back), wr = jn.indexOf('wrist'); // metres behind the wrist
        for (let b = 0; b < NB - 1; b++) w[b] *= 1 - arm; w[ARM] = arm;
        pos.push(p); wts.push(w);
      }
      id.push(v);
    }
    for (let i = 0; i < I0.length; i += 3) tri.push([id[I0[i]], id[I0[i + 1]], id[I0[i + 2]]]);
    // Cut off the closed end of the wrist and draw the open edge out into a forearm, a little wider as it goes.
    const behind = i => R.wrist.clone().sub(pos[i]).dot(u0), CUT = .008; tri = tri.filter(t => !t.every(i => behind(i) > CUT));
    let rim = []; const open = new Set(); tri.forEach(t => t.forEach((a, k) => open.add(a + '/' + t[(k + 1) % 3]))); open.forEach(e => { const [a, b] = e.split('/').map(Number); if (!open.has(b + '/' + a)) rim.push([a, b]); });
    const ids = [...new Set(rim.flat())], mid = V(); ids.forEach(i => mid.addScaledVector(pos[i], 1 / ids.length)); mid.addScaledVector(u0, mid.clone().sub(R.wrist).dot(u0) * -1); let cur = new Map(ids.map(i => [i, i]));
    for (let k = 1; k <= 7; k++) { const nx = new Map(); ids.forEach(i => { const p = pos[i].clone().addScaledVector(u0, behind(i)).sub(mid); p.multiplyScalar(1 + k * .035).add(mid).addScaledVector(u0, -(CUT + .006 + k * .024)); const w = new Float32Array(NB); w[ARM] = 1; nx.set(i, pos.length); pos.push(p); wts.push(w); }); rim.forEach(([a, b]) => { tri.push([b, a, nx.get(a)], [b, nx.get(a), nx.get(b)]); }); cur = nx; rim = rim.map(([a, b]) => [cur.get(a), cur.get(b)]); ids.splice(0, ids.length, ...cur.values()); }
  }
  function subdivide() { // Loop's scheme on a closed mesh
    const E = new Map(), near = pos.map(() => new Set()), N = pos.length, np = [], nw = [];
    const edge = (a, b, c) => { const k = a < b ? a * N + b : b * N + a; let e = E.get(k); if (!e) E.set(k, e = { a, b, o: [], i: 0 }); e.o.push(c); near[a].add(b); near[b].add(a); return e; };
    const te = tri.map(([a, b, c]) => [edge(a, b, c), edge(b, c, a), edge(c, a, b)]);
    const mix = l => { const p = V(), w = new Float32Array(NB); l.forEach(([i, k]) => { p.addScaledVector(pos[i], k); const q = wts[i]; for (let b = 0; b < NB; b++) w[b] += q[b] * k; }); np.push(p); nw.push(w); };
    pos.forEach((_, i) => { const l = [...near[i]], n = l.length, k = n === 3 ? 3 / 16 : 3 / (8 * n); mix([[i, 1 - n * k], ...l.map(j => [j, k])]); });
    E.forEach(e => { e.i = np.length; mix(e.o.length > 1 ? [[e.a, .375], [e.b, .375], [e.o[0], .125], [e.o[1], .125]] : [[e.a, .5], [e.b, .5]]); });
    tri = tri.flatMap(([a, b, c], i) => { const [x, y, z] = te[i].map(e => e.i); return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]; }); pos = np; wts = nw;
  }
  subdivide(); subdivide();

  /* ----- what each part of the skin looks like ----- */
  const geo = new T.BufferGeometry(), tone = [], fade = [], nail = [], S4 = [], W4 = [], tips = {};
  const thumb = [R['thumb-metacarpal'], R['thumb-phalanx-proximal'], R['thumb-phalanx-distal'], R['thumb-tip']];
  const inward = d => { const n = n0.clone().multiplyScalar(d.n).addScaledVector(w0, d.w); n.addScaledVector(d.d, -n.dot(d.d)); return n.normalize(); };
  const digits = [...F.map(f => ({ name: f, j: seg(f), n: 1, w: 0 })), { name: 'thumb', j: thumb, n: .35, w: .94 }];
  digits.forEach(d => { d.d = d.j[3].clone().sub(d.j[2]).normalize(); d.pad = inward(d); d.side = d.d.clone().cross(d.pad); d.bone = ['proximal', 'intermediate', 'distal'].map(s => jn.indexOf(d.name === 'thumb' ? { proximal: 'thumb-metacarpal', intermediate: 'thumb-phalanx-proximal', distal: 'thumb-phalanx-distal' }[s] : `${d.name}-finger-phalanx-${s}`)); d.len = d.j[1].distanceTo(d.j[0]) + d.j[2].distanceTo(d.j[1]); });
  // Cartoon proportions: thick fingers with a slightly squared section and blunt tips.
  {
    const near = pos.map(() => new Set()); tri.forEach(([a, b, c]) => { near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); });
    for (const k of [.55, -.57, .55, -.57]) { const was = pos.map(p => p.clone()); pos.forEach((p, i) => { const m = V(); near[i].forEach(j => m.add(was[j])); p.lerp(m.multiplyScalar(1 / near[i].size), k); }); } // smooths away the small lifelike dents
    pos.forEach((p, i) => { const off = V(); digits.forEach(d => { const th = d.name === 'thumb', K = th ? [1.06, 1.17, 1.22] : [1.14, 1.2, 1.25]; for (let k = 0; k < 3; k++) { const w = wts[i][d.bone[k]]; if (w < .01) continue;
      const dir = d.j[k + 1].clone().sub(d.j[k]).normalize(), q = p.clone().sub(d.j[k]), rad = q.addScaledVector(dir, -q.dot(dir)), len = rad.length(); if (len < 1e-5) continue;
      const up = d.pad.clone().addScaledVector(dir, -d.pad.dot(dir)).normalize(), sd = dir.clone().cross(up), c = Math.abs(rad.dot(up)) / len, s = Math.abs(rad.dot(sd)) / len, sq = th && !k ? 1 : (c ** 2.9 + s ** 2.9) ** (-1 / 2.9); off.addScaledVector(rad, w * (K[k] * (1 + (sq - 1) * .8) - 1)); } }); p.add(off); });
  }
  // A fingerless glove. `cuff` says how far each point is past the glove's edge: along the fingers, and down the wrist.
  const cuff = [], G0 = -13;
  {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos.flatMap(p => [p.x, p.y, p.z]), 3)); g.setIndex(tri.flat()); g.computeVertexNormals(); const N = g.attributes.normal;
    pos.forEach((p, i) => {
      let a = -30; digits.forEach(d => { const th = d.name === 'thumb', own = wts[i][d.bone[0]] * (th ? 0 : 1) + wts[i][d.bone[1]] + wts[i][d.bone[2]]; if (own < .12) return; const o = th ? 1 : 0, dir = d.j[o + 1].clone().sub(d.j[o]), len = dir.length(); a = Math.max(a, (p.clone().sub(d.j[o]).dot(dir.normalize()) - len * (th ? .3 : .8)) * 1000); });
      const y = p.clone().sub(R.wrist).dot(u0) * 1000; cuff.push(a, y); const e = Math.max(a, G0 - y), puff = ss(.4, -1.6, e) * (1.05 + .75 * ss(-5, -3.2, e) + .7 * ss(8, 4, y) * ss(G0, G0 + 2, y)) + ss(-16, -60, y) * 2.5 + ss(-37, -40, y) * (2.6 + 1.1 * ss(-52, -56, y));
      p.x += N.getX(i) * puff / 1000; p.y += N.getY(i) * puff / 1000; p.z += N.getZ(i) * puff / 1000;
    }); g.dispose();
    const near = pos.map(() => new Set()); tri.forEach(([a, b, c]) => { near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); });
    for (let k = 0; k < 8; k++) { const was = pos.map(p => p.clone()); pos.forEach((p, i) => { const a = cuff[i * 2], w = ss(-4.5, -8, a) * ss(8, 14, cuff[i * 2 + 1]) * .6; if (!w) return; const m = V(); near[i].forEach(j => m.add(was[j])); p.lerp(m.multiplyScalar(1 / near[i].size), w); }); } // cloth stretches smoothly between the fingers
  }
  pos.forEach((p, i) => {
    const w = [...wts[i]].map((x, b) => [x, b]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = w.reduce((a, x) => a + x[0], 0); w.forEach(x => { W4.push(x[0] / sum); S4.push(x[1]); });
    let red = 0, line = 0, best = null, ka = 0, kd = 0; // redder tips and knuckles, darker creases
    digits.forEach(d => {
      if (wts[i][d.bone[2]] > .5) best = d;
      [1, 2].forEach(k => { const q = p.clone().sub(d.j[k]), own = wts[i][d.bone[k]] + wts[i][d.bone[k - 1]]; if (own < .6) return; const dir = d.j[k].clone().sub(d.j[k - 1]).normalize(), a = q.dot(dir) * 1000, pal = q.normalize().dot(d.pad); red += .16 * Math.exp(-(a * a) / 60) * ss(.1, -.7, pal) * own; const near = Math.exp(-(a * a) / 42) * ss(-.1, -.75, pal) * own; if (near > kd) { kd = near * ss(9, 5, Math.abs(a)); ka = a; } line += Math.exp(-(a * a) / 1.1) * ss(.1, .8, pal) * .55 * own; });
    });
    let nl = 0;
    if (best) {
      const d = best, q = p.clone().sub(d.j[2]), len = d.j[3].distanceTo(d.j[2]), a = q.dot(d.d) / len, up = -q.dot(d.pad) * 1000, sd = q.dot(d.side) * 1000; red += .75 * ss(.4, 1.5, a);
      d.pts = d.pts || []; d.pts.push([i, a, up, sd]);
    }
    tone.push(red, line, ka, kd); fade.push(clamp(1 - ss(.045, .15, R.wrist.clone().sub(p).dot(u0)), 0, 1)); nail.push(0);
  });
  geo.setAttribute('position', new T.Float32BufferAttribute(pos.flatMap(p => [p.x, p.y, p.z]), 3)); geo.setIndex(tri.flat());
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(S4, 4)); geo.setAttribute('skinWeight', new T.Float32BufferAttribute(W4, 4)); geo.setAttribute('tone', new T.Float32BufferAttribute(tone, 4)); geo.setAttribute('fade', new T.Float32BufferAttribute(fade, 1)); geo.computeVertexNormals();
  // The nail: an oval on the back of each tip. Kept as coordinates, so its edge is drawn sharply whatever the mesh.
  const nc = new Float32Array(pos.length * 3).fill(-9), nrm = geo.attributes.normal;
  digits.forEach(d => { const w = Math.max(...d.pts.map(q => Math.abs(q[3]))), end = Math.max(...d.pts.map(q => q[1])); d.pts.forEach(([i, a, up, sd]) => { const back = -(nrm.getX(i) * d.pad.x + nrm.getY(i) * d.pad.y + nrm.getZ(i) * d.pad.z); nc[i * 3] = sd / (w * .62); nc[i * 3 + 1] = (a - (end * .47 + .36)) / (end * .47 - .36); nc[i * 3 + 2] = back; }); });
  geo.setAttribute('nc', new T.Float32BufferAttribute(nc, 3));
  // The point of the skin that touches the string: the edge of the pad, not the nail.
  digits.forEach(d => { const dir = d.d.clone().multiplyScalar(d.name === 'thumb' ? .15 : .62).addScaledVector(d.pad, d.name === 'thumb' ? 1 : .78).normalize(); let b = -1e9; d.pts.forEach(([i]) => { const x = pos[i].dot(dir); if (x > b) { b = x; d.c = pos[i].clone(); } }); });

  // A pressing tip flattens against the string and bulges a little to the sides.
  const give = new Float32Array(pos.length * 3), dig = new Float32Array(pos.length).fill(-1), arm = [];
  digits.forEach((d, k) => { if (k > 3) return; const dir = d.d.clone().multiplyScalar(.62).addScaledVector(d.pad, .78).normalize(); d.pts.forEach(([i]) => { const q = pos[i].clone().sub(d.c), h = -q.dot(dir) * 1000; dig[i] = k; q.addScaledVector(dir, h / 1000); const rr = q.length() || 1; q.multiplyScalar(.00045 / rr * Math.exp(-((h - 2.4) ** 2) / 3) * ss(0, .003, rr)).addScaledVector(dir, -.0009 * ss(2.4, 0, h)); give.set([q.x, q.y, q.z], i * 3); }); });
  pos.forEach(p => { const q = p.clone().sub(R.wrist); arm.push(q.dot(w0) * 1000, q.dot(u0) * 1000, q.dot(n0) * 1000); });
  geo.setAttribute('cuff', new T.Float32BufferAttribute(cuff, 2)); geo.setAttribute('give', new T.Float32BufferAttribute(give, 3)); geo.setAttribute('dig', new T.Float32BufferAttribute(dig, 1)); geo.setAttribute('arm', new T.Float32BufferAttribute(arm, 3));

  /* ----- skin ----- */
  const uni = { uSkin: { value: C('#e0a27c') }, uRed: { value: C('#cf5f43') }, uNail: { value: C('#f6c9b0') }, uGlove: { value: C('#2b3a67') }, uDeep: { value: C('#1a2446') }, uTrim: { value: C('#ffb03a') }, uKnit: { value: C('#59606f') }, uWr: { value: R.wrist.clone().multiplyScalar(1000) }, uS1: { value: V(1, 0, 0).addScaledVector(u0, -u0.x).normalize() }, uS2: { value: u0.clone().cross(V(1, 0, 0).addScaledVector(u0, -u0.x).normalize()) }, uOp: { value: 1 }, uPress: { value: new T.Vector4() } };
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .6, metalness: 0, skinning: true, transparent: true, envMapIntensity: .3 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tone;attribute float fade,dig;attribute vec2 cuff;attribute vec3 nc,give;uniform vec4 uPress;varying vec4 vTone;varying float vFade;varying vec3 vNc;varying vec2 vCuff;varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=position*1000.;vTone=tone;vFade=fade;vNc=nc;vCuff=cuff;transformed+=give*(dig<-.5?0.:dig<.5?uPress.x:dig<1.5?uPress.y:dig<2.5?uPress.z:uPress.w);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vTone;varying float vFade;varying vec3 vNc;varying vec2 vCuff;uniform vec3 uSkin,uRed,uNail,uGlove,uDeep,uTrim,uKnit,uWr,uS1,uS2;uniform float uOp;varying vec3 vAt;float gGlove,gNail,gKnit;
      vec3 bumped(vec3 n,float h){vec3 x=dFdx(-vViewPosition),y=dFdy(-vViewPosition),a=cross(y,n),b=cross(n,x);float d=dot(x,a);return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b));}
      float edge(float v){float w=fwidth(v)*.75+1e-4;return smoothstep(-w,w,v);}`)
      .replace('#include <map_fragment>', `
      float past=max(vCuff.x,${G0.toFixed(1)}-vCuff.y);gGlove=edge(-past);
      float nd=pow(pow(abs(vNc.x),3.2)+pow(abs(vNc.y),3.2),1./3.2);gNail=edge(1.-nd)*smoothstep(0.,.1,vNc.z)*(1.-gGlove);
      // Skin is painted, not photographed: a clean base, warmer towards the tips and joints, one soft line per joint.
      vec3 sk=mix(uSkin,uRed,clamp(vTone.x*.62,0.,.6));sk=mix(sk,uRed*.75,vTone.w*exp(-vTone.z*vTone.z/.7)*.34);sk=mix(sk,uRed*.8,clamp(vTone.y*.4,0.,.35));
      sk=mix(sk,uRed*.62,smoothstep(2.6,0.,past)*.45*(1.-gGlove)); // a painted shadow under the glove's edge
      vec3 nk=mix(uNail,vec3(1.,.93,.86),smoothstep(.62,.72,vNc.y)*.65);sk=mix(sk,uRed*.8,(1.-smoothstep(1.,1.16,nd))*smoothstep(0.,.1,vNc.z)*.5);sk=mix(sk,nk,gNail);
      float trim=edge(past+3.6),wrap=edge(6.-vCuff.y),line=edge(vCuff.y-4.6)*wrap;
      vec3 gv=mix(uGlove,uDeep,wrap*.75);gv=mix(gv,uTrim,max(trim,line));gv*=1.-.5*exp(-pow((past+4.)/.55,2.));
      // Stitches beside the trim, and a knitted sleeve with a ribbed end.
      float dash=smoothstep(-.2,.2,sin((vAt.x+vAt.y+vAt.z)*1.9));gv=mix(gv,uTrim*.95,dash*(1.-smoothstep(.16,.42,abs(vCuff.y-7.4)))*.9);gv=mix(gv,uGlove*1.7,dash*(1.-smoothstep(.16,.42,abs(past+5.6)))*.55*(1.-wrap));
      gKnit=edge(-39.-vCuff.y);float deep=-39.-vCuff.y,rib=1.-smoothstep(14.5,15.5,deep);vec3 kn=uKnit*mix(1.,.86+.16*sin(atan(dot(vAt-uWr,uS1),dot(vAt-uWr,uS2))*46.),rib)*(1.-.4*exp(-pow((deep-15.2)/.8,2.)));
      sk=mix(sk,uRed*.55,smoothstep(-5.,0.,deep)*.5);sk=mix(sk,kn,gKnit);
      diffuseColor.rgb=mix(sk,gv,gGlove);gGlove=max(gGlove,gKnit*.999);diffuseColor.a=vFade*uOp;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.55,.3,gNail),.78,gGlove);')
      .replace('#include <normal_fragment_maps>', 'normal=bumped(normal,smoothstep(1.1,.9,nd)*smoothstep(0.,.25,vNc.z)*(1.-gGlove)*.014);')
      // Light in broad, clean steps: a bright side, a warm band where it turns, a rich coloured shadow, and a crisp light along the upper edge.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      {vec3 dc=diffuseColor.rgb,lc=directionalLights[0].color,near=vec3(0.);
      #if NUM_POINT_LIGHTS>0
      {IncidentLight il;for(int i=0;i<NUM_POINT_LIGHTS;i++){getPointDirectLightIrradiance(pointLights[i],geometry,il);near+=il.color*saturate(dot(geometry.normal,il.direction));}}
      #endif
      float s=clamp(dot(max(vec3(0.),reflectedLight.directDiffuse-dc*near),vec3(1.))/max(1e-4,dot(dc*lc,vec3(1.))),0.,1.);
      float lit=mix(smoothstep(.02,.3,s)*.72+smoothstep(.42,.72,s)*.28,s,.18),band=smoothstep(0.,.14,s)*(1.-smoothstep(.14,.42,s));
      vec3 shade=mix(vec3(.70,.42,.38),mix(vec3(.56,.56,.74),vec3(.66,.58,.60),gKnit),gGlove);
      reflectedLight.directDiffuse=dc*lc*lit*.92+mix(uRed,dc,gGlove)*band*.16;
      reflectedLight.indirectDiffuse=dc*shade*(.60+.30*geometry.normal.y+.16*geometry.normal.x);
      float nv=max(0.,dot(geometry.normal,geometry.viewDir)),rim=smoothstep(.52,.78,1.-nv)*smoothstep(-.25,.55,geometry.normal.y+.25*geometry.normal.x);
      reflectedLight.indirectDiffuse+=rim*mix(vec3(1.,.78,.58),mix(vec3(.55,.70,1.),vec3(.62,.66,.78),gKnit),gGlove)*(.12+.42*smoothstep(0.,.2,s+.08));reflectedLight.directDiffuse+=dc*near*.55+near*vec3(1.,.5,.16)*.05;reflectedLight.directSpecular*=.55;}
      #endif`);
  };
  const bones = Array.from({ length: NB }, () => { const b = new T.Bone(); b.matrixAutoUpdate = false; return b; }), skel = new T.Skeleton(bones, bones.map(() => new T.Matrix4()));
  const mesh = new T.SkinnedMesh(geo, mat); mesh.bindMode = 'detached'; mesh.bind(skel, new T.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.renderOrder = 5;
  // Seen through, only the nearest skin should show, so its depth is drawn first.
  const depth = new T.SkinnedMesh(geo, new T.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4, skinning: true })); depth.bindMode = 'detached'; depth.bind(skel, new T.Matrix4()); depth.frustumCulled = false; depth.renderOrder = 4.5; /* after the notes on the strings, so they and their labels show through */ depth.visible = false;
  if (right) mesh.scale.x = depth.scale.x = -1; rig.add(depth, mesh);
  const wall = [kit.back.position.z, kit.back.material.depthWrite], stage = v => { [kit.back.position.z, kit.back.material.depthWrite] = v ? [-19, false] : wall; }; // room for the arm
  if (!guest) { kit.gl.shadowMap.type = T.PCFShadowMap; rig.traverse(o => { if (o.material) [o.material].flat().forEach(m => { m.needsUpdate = true; }); }); stage(true); }

  /* ----- joints ----- */
  const axes = d => (d.name === 'thumb' ? [d.pad.clone().cross(d.d).normalize(), d.d.clone().cross(d.pad).normalize(), thumb[1].clone().sub(thumb[0]).normalize()] : [n0.clone(), d.d.clone().cross(n0).normalize()]);
  digits.forEach(d => { d.flex = d.d.clone().cross(d.pad).normalize(); d.spread = d.pad.clone(); d.twist = d.j[1].clone().sub(d.j[0]).normalize(); d.q = d.name === 'thumb' ? [0, 0, 0, .2, .2] : [0, .5, .8, .45]; });
  // Fingers: spread, then three bends. Thumb: spread, bend and twist at its base, then two bends.
  const Q = [0, 1, 2].map(() => new T.Quaternion()), Pt = [0, 1, 2].map(() => V()), q1 = new T.Quaternion(), v1 = V();
  function pose(d, q) {
    const th = d.name === 'thumb', b = th ? q.slice(3) : q.slice(2);
    Q[0].setFromAxisAngle(d.spread, q[0]).multiply(q1.setFromAxisAngle(d.flex, q[1])); if (th) Q[0].multiply(q1.setFromAxisAngle(d.twist, q[2]));
    Pt[0].copy(d.j[0]).sub(v1.copy(d.j[0]).applyQuaternion(Q[0]));
    for (let i = 1; i < 3; i++) { q1.setFromAxisAngle(d.flex, b[i - 1]); Pt[i].copy(d.j[i]).sub(v1.copy(d.j[i]).applyQuaternion(q1)).applyQuaternion(Q[i - 1]).add(Pt[i - 1]); Q[i].copy(Q[i - 1]).multiply(q1); }
  }
  const G = (i, p, o) => o.copy(p).applyQuaternion(Q[i]).add(Pt[i]);
  function solve(A, b, n) { for (let i = 0; i < n; i++) for (let r = i + 1; r < n; r++) { const k = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= k * A[i][c]; b[r] -= k * b[i]; } for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; } } // the table is symmetric and positive, so no reordering is needed
  const LIM = { f: [[-.52, .52], [-.65, 1.55], [.05, 1.95], [-.1, 1.15]], t: [[-1.2, 1.2], [-1.2, 1.2], [-1, 1], [-.35, 1], [-.35, 1.2]] }, c1 = V(), c2 = V();
  // Put the skin's touch point on the target. The small extra terms choose, of all the ways to reach it, the one a hand would use.
  // Every joint turns about a known line, so the slopes are exact and no trial steps are needed.
  const ax = [0, 1, 2, 3, 4].map(() => V()), arm0 = V(), J5 = [0, 1, 2, 3, 4].map(() => new Float64Array(12)), r5 = new Float64Array(12), M5 = [0, 1, 2, 3, 4].map(() => new Float64Array(5)), g5 = new Float64Array(5);
  function reach(d, tgt, iters, nrmT) {
    const th = d.name === 'thumb', n = d.q.length, lim = th ? LIM.t : LIM.f, q = d.q, nr = th ? 11 : 6, el = H.elements;
    const res = slopes => {
      pose(d, q); G(2, d.c, c1);
      if (slopes) {
        ax[0].copy(d.spread); if (th) { ax[1].copy(d.flex).applyQuaternion(q1.setFromAxisAngle(d.spread, q[0])); ax[2].copy(d.twist).applyQuaternion(Q[0]); ax[3].copy(d.flex).applyQuaternion(Q[0]); ax[4].copy(ax[3]); } else { ax[1].copy(d.flex).applyQuaternion(Q[0]); ax[2].copy(ax[1]); ax[3].copy(ax[1]); }
      }
      if (!th) {
        r5[0] = (c1.x - tgt.x) * UNIT; r5[1] = (c1.y - tgt.y) * UNIT; r5[2] = (c1.z - tgt.z) * UNIT; r5[3] = (q[3] - .08 + .14 * (d.press || 0) - .52 * q[2]) * .06; r5[4] = (q[0] - (d.s0 || 0)) * .22; r5[5] = (q[1] - .5) * .004; if (!slopes) return;
        for (let k = 0; k < 4; k++) { arm0.copy(c1).sub(k < 2 ? d.j[0] : k < 3 ? G(0, d.j[1], c2) : G(1, d.j[2], c2)); c2.copy(ax[k]).cross(arm0); const J = J5[k]; J[0] = c2.x * UNIT; J[1] = c2.y * UNIT; J[2] = c2.z * UNIT; J[3] = k === 3 ? .06 : k === 2 ? -.0312 : 0; J[4] = k ? 0 : .22; J[5] = k === 1 ? .004 : 0; }
        return;
      }
      const wx = el[0] * c1.x + el[4] * c1.y + el[8] * c1.z + el[12], wy = el[1] * c1.x + el[5] * c1.y + el[9] * c1.z + el[13], wz = el[2] * c1.x + el[6] * c1.y + el[10] * c1.z + el[14], pd = sPad.copy(d.pad).applyQuaternion(Q[2]);
      r5[0] = (wz - neckBack(wy) + .02) * 4; r5[1] = (wx - tgt.x) * .12; r5[2] = (wy - tgt.y) * .16; r5[3] = (pd.x - nrmT.x) * .14; r5[4] = (pd.y - nrmT.y) * .14; r5[5] = (pd.z - nrmT.z) * .14; r5[6] = q[0] * .05; r5[7] = q[1] * .05; r5[8] = q[2] * .16; r5[9] = (q[3] - .15) * .1; r5[10] = (q[4] - .1) * .14; if (!slopes) return;
      const bend = (neckBack(wy + 1e-4) - neckBack(wy)) / 1e-4;
      for (let k = 0; k < 5; k++) {
        arm0.copy(c1).sub(k < 3 ? d.j[0] : k < 4 ? G(0, d.j[1], c2) : G(1, d.j[2], c2)); c2.copy(ax[k]).cross(arm0); const J = J5[k], y = el[1] * c2.x + el[5] * c2.y + el[9] * c2.z; J[0] = (el[2] * c2.x + el[6] * c2.y + el[10] * c2.z - bend * y) * 4; J[1] = (el[0] * c2.x + el[4] * c2.y + el[8] * c2.z) * .12; J[2] = y * .16;
        c2.copy(ax[k]).cross(pd); J[3] = c2.x * .14; J[4] = c2.y * .14; J[5] = c2.z * .14; for (let m = 6; m < 11; m++) J[m] = m - 6 === k ? [.05, .05, .16, .1, .14][k] : 0;
      }
    };
    for (let it = 0; it < iters; it++) {
      res(true); for (let i = 0; i < n; i++) { for (let j = i; j < n; j++) { let s = i === j ? .004 : 0; for (let k = 0; k < nr; k++) s += J5[i][k] * J5[j][k]; M5[i][j] = M5[j][i] = s; } let s = 0; for (let k = 0; k < nr; k++) s -= J5[i][k] * r5[k]; g5[i] = s; }
      solve(M5, g5, n); let most = 0; for (let i = 0; i < n; i++) { const was = q[i]; q[i] = clamp(was + clamp(g5[i], -.5, .5), lim[i][0], lim[i][1]); most = Math.max(most, Math.abs(q[i] - was)); } if (most < 2e-5) break;
    }
    res(false); return th ? Math.abs(r5[0] / 4) : Math.hypot(r5[0], r5[1], r5[2]);
  }
  const sPad = V();

  // reach trades a little accuracy for a natural shape. This aims past the target by whatever was missed, so the skin lands on it.
  const aim1 = V(), miss = V();
  function land1(d, tgt, iters) {
    let e = reach(d, tgt, iters); aim1.copy(tgt);
    for (let n = 0; n < 6; n++) { pose(d, d.q); miss.copy(tgt).sub(G(2, d.c, c2)); e = miss.length() * UNIT; if (e < .006) break; aim1.add(miss); reach(d, aim1, 5); }
    pose(d, d.q); return miss.copy(tgt).sub(G(2, d.c, c2)).length() * UNIT;
  }

  // The finger's line from its knuckle to its tip, and how close two such lines come. Fingers are about .95 thick here.
  const line = (d, o = [V(), V(), V(), V()]) => { pose(d, d.q); o[0].copy(d.j[0]); G(0, d.j[1], o[1]); G(1, d.j[2], o[2]); G(2, d.j[3], o[3]); return o; }, spare = [V(), V(), V(), V()];
  const sa = V(), sb = V(), sc = V();
  function gap(A, B) { // closest approach of the outer three quarters of both fingers, in the guitar's units
    let m = 1e9; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const p = A[i], q = B[j]; sa.copy(A[i + 1]).sub(p); sb.copy(B[j + 1]).sub(q); sc.copy(p).sub(q); const a = sa.dot(sa), e = sb.dot(sb), f = sb.dot(sc), c = sa.dot(sc), b = sa.dot(sb), k = a * e - b * b, lo = i ? 0 : .5, l2 = j ? 0 : .5;
      let s = clamp(k > 1e-12 ? (b * f - c * e) / k : .5, lo, 1), u = clamp((b * s + f) / e, l2, 1); s = clamp((b * u - c) / a, lo, 1); m = Math.min(m, sc.addScaledVector(sa, s).addScaledVector(sb, -u).length());
    }
    return m * UNIT;
  }
  const THICK = [1.1, 1.09, 1.01];
  // How far finger b has gone to the wrong side of finger a (its neighbour on the index side).
  const crossed = (A, B) => { let m = 0; for (let k = 1; k < 4; k++) m = Math.max(m, .35 - sa.copy(B[k]).sub(A[k]).dot(w0) * UNIT); return m; };

  /* ----- where the whole hand is ----- */
  const basis0 = new T.Matrix4().makeBasis(w0, n0, u0), H = new T.Matrix4(), Hi = new T.Matrix4(), RB = right ? new T.Matrix4().makeBasis(V(-1, 0, 0), V(0, 0, -1), V(0, 1, 0)) : new T.Matrix4().makeBasis(V(1, 0, 0), V(0, -1, 0), V(0, 0, 1)), m1 = new T.Matrix4(), e1 = new T.Euler();
  basis0.transpose();
  // h: knuckle centre x, y, z, then lean over the strings, turn along the neck, roll
  function place(h) { H.makeTranslation(h[0], h[1], h[2]).multiply(m1.makeRotationFromEuler(e1.set(h[3], h[4], h[5], 'ZYX'))).multiply(RB).multiply(basis0).scale(v1.set(UNIT, UNIT, UNIT)).multiply(m1.makeTranslation(-K0.x, -K0.y, -K0.z)); Hi.copy(H).invert(); }
  const pressX = f => fx(f) - Math.min(.5, .3 * fw(f)), neckBack = y => -.36 - Math.sqrt(Math.max(0, 1 - (y / 1.5) ** 2)) ** .92 * 1.05;
  const t1 = V(), t2 = V(), dn = V();
  // How deep a ball of flesh is inside the neck.
  const inNeck = (p, r) => { const dy = Math.min(1.5 + r - Math.abs(p.y)), top = ZS + .05 + r - p.z, bot = p.z + r + 1.35; return Math.max(0, Math.min(dy, top, bot)); };
  let home = null; // where the hand sits along the neck in this position, so changing string only moves it across
  function score(h, want) {
    place(h); let c = 0;
    want.forEach((w, i) => {
      const d = digits[i]; d.s0 = 0; d.q = [0, .5, .9, .5]; const err = reach(d, t1.copy(w.at).applyMatrix4(Hi), 7); c += err * err * (w.on ? 220 : 25);
      const [a, f1, f2, f3] = d.q, k = w.on ? 1 : .45; c += k * (a * a * 7 + 60 * Math.max(0, Math.abs(a) - .2) ** 2 + (f1 - .4) ** 2 * .8 + (f2 - 1.35) ** 2 * 1 + Math.max(0, .35 - f2) * 3);
      pose(d, d.q); dn.copy(d.d).applyQuaternion(Q[2]).transformDirection(H); c += k * 1.4 * (dn.z + .6) ** 2 + k * 2.2 * (dn.x - .48) ** 2;
      const pts = [d.j[0].clone(), G(0, d.j[1], V()), G(1, d.j[2], V())].map(p => p.applyMatrix4(H)); // knuckle, middle joint, end joint
      [[0, 0, .7], [0, .33, .66], [0, .66, .62], [1, 0, .62], [1, .4, .58], [1, .75, .54], [2, 0, .52]].forEach(([s, t, r]) => { t2.copy(pts[s]); if (t) t2.lerp(pts[s + 1], t); c += 26 * inNeck(t2, r) ** 2; });
    });
    [[0, .95], [.35, .95], [.7, .95]].forEach(([t, r]) => { t2.copy(K0).lerp(R.wrist, t).applyMatrix4(H); c += 26 * inNeck(t2, r) ** 2; });
    const ln = digits.slice(0, 4).map(d => line(d)); for (let i = 0; i < 3; i++) c += 16 * Math.max(0, THICK[i] + .04 - gap(ln[i], ln[i + 1])) ** 2;
    c += 6 * thumbBest(h, 6) ** 2; // the thumb has to reach the neck too
    if (home) c += 5 * (h[0] - home[0]) ** 2 + 1.5 * (h[2] - home[2]) ** 2 + 3 * (h[4] - home[4]) ** 2 + 3 * (h[5] - home[5]) ** 2;
    return c + 1.6 * (h[1] - 2.45) ** 2 + 2.2 * (h[2] + 1.1) ** 2 + 1.2 * (h[3] - .1) ** 2 + 1.8 * h[4] ** 2 + 5 * (h[5] - .55) ** 2;
  }
  function settle(h, want) { // Nelder and Mead's simplex: six numbers, no slopes needed
    let s = [h, ...h.map((_, i) => h.map((x, j) => (i === j ? x + (i < 3 ? .5 : .22) : x)))].map(x => [score(x, want), x]);
    for (let n = 0; n < 230; n++) {
      s.sort((a, b) => a[0] - b[0]); if (s[6][0] - s[0][0] < 1e-3) break; const mid = h.map((_, j) => s.slice(0, 6).reduce((a, x) => a + x[1][j], 0) / 6), go = k => { const x = mid.map((m, j) => m + k * (s[6][1][j] - m)); return [score(x, want), x]; };
      const r = go(-1); if (r[0] < s[0][0]) { const e = go(-2); s[6] = e[0] < r[0] ? e : r; } else if (r[0] < s[5][0]) s[6] = r; else { const c = go(r[0] < s[6][0] ? -.5 : .5); if (c[0] < s[6][0]) s[6] = c; else s = s.map((x, i) => { if (!i) return x; const y = x[1].map((v, j) => (v + s[0][1][j]) / 2); return [score(y, want), y]; }); }
    }
    return s.sort((a, b) => a[0] - b[0])[0];
  }

  // The thumb rests behind the neck, opposite the first two fingers.
  function thumbTo(h, iters) { t1.set(h[0] - .9, -.2, 0); c2.set(.1, .12, 1).normalize(); return reach(digits[4], t1, iters, c2.clone().transformDirection(Hi)); }

  function thumbBest(h, iters) { let b = null; [[.5, .76, .65, .5, -.1], [.2, -.1, .5, .8, 0]].forEach(q => { digits[4].q = [...q]; const e = thumbTo(h, iters); if (!b || e < b[0] - .02) b = [e, digits[4].q]; }); digits[4].q = b[1]; return b[0]; }

  /* ----- the plan for a whole tune ----- */
  let plan = null;
  function* work(tune, beat) {
    // Tapped notes belong to the other hand. The finger waiting behind a tap stays down while it sounds.
    const notes = tune.filter(n => !n.fx.tap).map(n => { const nx = tune.find(o => o.s === n.s && o.t > n.t + .01); return nx?.fx.tap && nx.t - n.t - n.d < .05 ? { ...n, d: n.d + nx.d, own: n } : n; });
    const fing = chooseFingers(notes), hold = [[], [], [], []], keys = new Map(), track = [];
    notes.forEach((n, i) => {
      const { p, k } = fing[i]; n.finger = k; if (n.own) n.own.finger = k; if (!k) return; const nx = notes[i + 1], pv = notes[i - 1], same = (a, b) => a && b && a.s === b.s;
      let from = n.t, to = n.t + n.d; if (same(n, pv) && pv.fx.hp && pv.f > n.f && fing[i - 1].p === p) from = pv.t + Math.min(.1, pv.d * .3); // waiting under the finger that pulls off
      if (same(n, nx) && nx.f > n.f && !n.fx.sl) to = nx.t + nx.d * (nx.fx.sl ? .4 : 1);
      const L = hold[k - 1], last = L[L.length - 1], lastF = last && (last.slide ? last.slide.f : last.f), lastP = track.length ? track[track.length - 1].p : p, far = pv?.fx.sl ? 0 : Math.abs(p - lastP);
      // Moving to another position: the hand leaves the last note a little early, so it is there in time.
      const go = far ? n.t - Math.min(.12 + .035 * far, (pv ? pv.d : 1) * .55) : n.t; if (far) hold.forEach(M => { const c = M[M.length - 1]; if (c && c.to > go) c.to = Math.max(c.from + .03, go + .03); });
      if (last && last.s === n.s && lastF === n.f && from <= last.to + .4 * n.d && !(n.fx.sl && last.slide)) last.to = to;
      else { if (last) last.to = Math.max(last.from + .02, Math.min(last.to, from - Math.min(.1, (pv ? pv.d : 1) * .4))); L.push({ s: n.s, f: n.f, from, to, vibs: [], bends: [] }); }
      const mine = L[L.length - 1]; if (n.fx.vib) mine.vibs.push([n.t, n.t + n.d, n.fx.bend ? n.t + n.d * n.fx.bend.find(b => b[1] === Math.max(...n.fx.bend.map(x => x[1])))[0] : 0]); if (n.fx.bend) mine.bends.push({ b: n.fx.bend, t: n.t, d: n.d });
      if (n.fx.sl && nx) { mine.slide = { f: nx.f, a: n.t + n.d * .55, b: nx.t }; mine.to = nx.t + nx.d; }
      const grp = notes.map((o, j) => [o, fing[j].k]).filter(([o, q]) => q && Math.abs(o.t - n.t) < .01), odd = grp.length > 1 || grp.some(([o, q]) => o.f !== p + q - 1), key = p + '/' + (odd ? grp.map(([o, q]) => q + '.' + o.s + '.' + o.f).join('_') : n.s); mine.key ||= key; if (pv?.fx.sl) mine.key2 = key; if (!keys.has(key)) keys.set(key, { p, s: n.s, on: new Set(), put: odd ? Object.fromEntries(grp.map(([o, q]) => [q, o])) : {} }); keys.get(key).on.add(k); if (!(pv && n.t - pv.t < .01)) track.push({ sl: !!pv?.fx.sl, far: pv?.fx.sl ? 0 : far, a: Math.max(track.length ? track[track.length - 1].a + .001 : -9, pv?.fx.sl ? n.t - pv.d * .45 : far ? go : n.t - clamp(pv ? (n.t - pv.t) * .85 : .15, .12, .34)), b: pv?.fx.sl || far ? n.t : n.t + .08, key, p, s: n.s });
    });
    const report = {}, all = [...keys.values()];
    for (const q of all) { yield;
      q.want = [0, 1, 2, 3].map(i => { const o = q.put[i + 1], x = pressX(o ? o.f : q.p + i), on = q.on.has(i + 1); return { at: V(x, ys(o ? o.s : q.s, x), ZS + (on ? 0 : .4)), on }; }); q.x0 = q.want.reduce((a, w) => a + w.at.x, 0) / 4;
      q.best = [[q.x0 - 1.1, 2.5, -1, .1, 0, .5], [q.x0 - 1.3, 2.7, -.5, .3, 0, .5]].map(h => settle(h, q.want)).sort((a, b) => a[0] - b[0])[0];
    }
    // Then let each pose try the others' answers, so neighbouring poses are alike and none is stuck in a poor one.
    for (const q of all) { yield; all.filter(o => o !== q).map(o => { const h = o.best[1].map((v, i) => (i ? v : v - o.x0 + q.x0)); return [score(h, q.want), h]; }).sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(([, h]) => { const c = settle(h, q.want); if (c[0] < q.best[0]) q.best = c; }); }
    // Within one position, draw the settled poses together.
    all.forEach(q => { const same = all.filter(o => o.p === q.p); q.home = q.best[1].map((_, j) => same.reduce((a, o) => a + o.best[1][j], 0) / same.length); });
    for (const q of all) { yield; home = q.home; q.best = settle(q.best[1], q.want); home = null; }
    keys.forEach((q, key) => { q.h = q.best[1]; score(q.h, q.want); q.q = digits.map(d => [...d.q]); report[key] = [+q.best[0].toFixed(2), ...q.h.map(v => +v.toFixed(2))]; thumbBest(q.h, 30); q.q[4] = [...digits[4].q]; });
    plan = { beat, hold, keys, track, report, notes: tune }; yield* bake();
  }
  // Working out a tune takes a moment, so it can be done ahead in small slices, without disturbing the tune on show.
  const ready = new WeakMap(), blank = { plan: null, baked: null, bakedH: null, elbow: null, tidy: false, pass: 0 }, take = () => ({ plan, baked, bakedH, elbow, tidy, pass }), give2 = s => { ({ plan, baked, bakedH, elbow, tidy, pass } = s); };
  function ahead(tune, beat, ms) { // true once it is done
    let job = ready.get(tune); if (!job) ready.set(tune, job = { run: work(tune, beat), s: blank, done: false }); if (job.done) return true;
    const live = take(), end = performance.now() + ms; give2(job.s); try { do job.done = job.run.next().done; while (!job.done && performance.now() < end); } finally { job.s = take(); give2(live); } return job.done;
  }
  function load(tune, beat = .6) { ahead(tune, beat, 1e9); give2(ready.get(tune).s); }
  // The hand sets off just before it is needed and eases from one planned pose to the next. In a slide it travels with the finger.
  function handAt(t) {
    const tr = plan.track, mix = (a, b, k) => a + (b - a) * k, k0 = plan.keys.get(tr[0].key), o = { p: tr[0].p, y: tr[0].s, h: [...k0.h], q: k0.q.map(a => [...a]), arc: 0 };
    for (let i = 1; i < tr.length && tr[i].a < t; i++) { const n = tr[i], k = ss(n.a, n.b, t); o.arc += (n.far ? Math.min(1, .35 + n.far * .1) : 0) * 4 * k * (1 - k); /* a longer move goes over the strings in an arc */ const late = n.sl ? k : ss(n.a + .03, n.b + .07, t), K = plan.keys.get(n.key); o.p = mix(o.p, n.p, k); o.y = mix(o.y, n.s, k); o.h = o.h.map((v, j) => mix(v, K.h[j], j < 3 ? k : late)); // the arm leads and the wrist turns after it
      o.q = o.q.map((a, d) => a.map((v, j) => mix(v, K.q[d][j], k))); }
    return o;
  }
  const xOf = p => { const a = Math.floor(p), k = p - a; return pressX(a) * (1 - k) + pressX(a + 1) * k; };
  // Vibrato: the string is pushed across the neck (up or down, never along it) and let back, in time with the sound (5.6 times a second, growing over the first third of a second).
  const VIB = 5.6, wob = (c, t) => c.vibs.reduce((v, [a, b, top]) => v + (top ? (t > a && t < b ? .4 * Math.sin((t - a) * 2 * Math.PI * VIB) * ss(0, .3, t - top) * ss(b, b - .1, t) : 0) : t > a && t < b + .02 ? .5 * (1 + Math.sin((t - a) * 2 * Math.PI * VIB - .6)) * ss(.03, .34, t - a) * ss(b + .02, b - .1, t) : 0), 0), side = s => (s > 2 ? -1 : 1), PUSH = .3;
  const bendOf = (c, t) => c.bends.reduce((sum, { b, t: t0, d }) => { const p = (t - t0) / d; if (p < 0 && !b[0][1]) return sum; let v = p < 0 ? b[0][1] * ss(t0 - .12, t0 - .02, t) : b[b.length - 1][1]; if (p >= 0) for (let i = 1; i < b.length; i++) if (p <= b[i][0]) { v = b[i - 1][1] + (b[i][1] - b[i - 1][1]) * ss(b[i - 1][0], b[i][0], p); break; } return sum + v * ss(t0 + d + .05, t0 + d - .03, t); }, 0);
  const push = (c, t) => side(c.s) * (PUSH * wob(c, t) + .24 * bendOf(c, t));
  function held(c, t, o) { // where a pressed finger is, following slides, bends and vibrato
    let x = pressX(c.f); if (c.slide) x += (pressX(c.slide.f) - x) * ss(c.slide.a, c.slide.b, t);
    // A finger behind another on the same string goes along when that one pushes it.
    let p = push(c, t); plan.hold.forEach(M => M.forEach(e => { if (e !== c && e.s === c.s && e.f > (c.slide ? c.slide.f : c.f) && t >= e.from && t <= e.to) p += push(e, t) * x / pressX(e.f); }));
    o.set(x, ys(c.s, x) + p, ZS - .03); o.push = p; return o;
  }
  const from = V(), to2 = V(), hov = V(), press = [0, 0, 0, 0];
  const out = { tips: [], err: 0 }, drift = (t, k) => Math.sin(t * 1.1 + k * 2.1) * .28 + Math.sin(t * .6 + k) * .25; // slow and small: enough to look alive while playing, never a tremble
  const ring = x => (x > 0 ? Math.exp(-11 * x) * Math.sin(17 * x) : 0); // a small give after each landing, which dies away
  // The spare fingers are worked out ahead for the whole tune and smoothed over about a tenth of a second, as muscles would. Pressing fingers stay exact.
  const RATE = 90; let baked = null, bakedH = null, elbow = null, tidy = false, pass = 0; // pass: 1 while working out how far the arm must help, 2 while clearing fingers
  // Follows a track the way something with weight does: it carries on a little past where it is going, then settles. lag: how many seconds behind it runs.
  const flow = (a, w, z, lag = 0) => { const sh = Math.round((2 * z / w - lag) * RATE), dt = 1 / (RATE * 4), at = k => a[clamp(k + sh, 0, a.length - 1)]; let x = at(0), v = 0; return a.map((_, k) => { const g = at(k); for (let i = 0; i < 4; i++) { v += (w * w * (g - x) - 2 * z * w * v) * dt; x += v * dt; } return x; }); };
  function* bake() {
    baked = bakedH = elbow = null; pass = 0; const n = Math.ceil((Math.max(...plan.notes.map(x => x.t + x.d)) + .5) * RATE), raw = [], hs = []; pass = 3; for (let k = 0; k <= n; k++) { if (k % 200 === 0) yield; set(k / RATE); hs.push(out.base); } // first the arm on its own
    const wide = a => { const S = 15, w = Array.from({ length: 73 }, (_, i) => Math.exp(-((i - 36) ** 2) / (2 * S * S))), sm = w.reduce((x, y) => x + y, 0); return a.map((v, k) => { let s = 0; for (let i = 0; i < 73; i++) s += w[i] * a[clamp(k + i - 36, 0, n)]; return s / sm; }); };
    // Part of the arm's movement is slow and wide: it leans towards the next place before the hand leaves, and settles after it arrives.
    const lean = (a, m) => { const w = wide(a); return a.map((v, k) => v + (w[k] - v) * m); };
    const H6 = hs[0].map((_, j) => flow(lean(hs.map(h => h[j]), j < 3 ? .34 : .5), j < 3 ? 21 : 15, .68, j < 3 ? 0 : .025)); // the arm leads, the wrist follows
    const W = Array.from({ length: 13 }, (_, i) => i - 6).map(k => [k, Math.exp(-(k * k) / 14)]), sum = W.reduce((a, w) => a + w[1], 0), soft = a => a.map((_, k) => W.reduce((s, [o, w]) => s + a[clamp(k + o, 0, n)] * w, 0) / sum);
    bakedH = hs.map((_, k) => H6.map(a => a[k]));
    // Where a finger cannot quite reach its note, the arm moves the hand over by what is missing.
    pass = 1; for (let go = 0, list = hs.map((_, k) => k); go < 14 && list.length; go++) {
      const add = Array.from({ length: n + 1 }, () => [0, 0, 0]), next = new Set(); for (const k of list) { if (k % 60 === 0) yield; set(k / RATE); const m = out.short; if (m[3] > .008) { add[k] = [m[0], m[1], m[2]]; for (let o = -5; o <= 5; o++) next.add(clamp(k + o, 0, n)); } }
      if (!next.size) break; const sm = [0, 1, 2].map(j => soft(add.map(a => a[j]))); bakedH = bakedH.map((h, k) => h.map((v, j) => (j < 3 ? v + sm[j][k] * 1.25 : v))); list = [...next];
    }
    elbow = [0, 1, 2].map(j => flow(bakedH.map(h => h[j]), 5.5, .8, .06)); const mid = bakedH.reduce((a, h) => a + h[0], 0) / (n + 1); elbow = bakedH.map((_, k) => [elbow[0][k], elbow[1][k], elbow[2][k], mid]);
    // Then the fingers, on the arm's finished path.
    pass = 0; for (let k = 0; k <= n; k++) { if (k % 20 === 0) yield; set(k / RATE); raw.push(digits.map(d => [...d.q])); }
    // Each joint runs a moment behind the one before it, so a finger uncurls like a whip and not like a lever.
    const loose = digits.map((d, i) => d.q.map((_, j) => flow(soft(raw.map(q => q[i][j])), i < 4 ? [20, 21, 18, 16][j] : 14, i < 4 ? .62 : .9, i < 4 ? [0, 0, .016, .034][j] : 0)));
    baked = raw.map((q0, k) => q0.map((q, d) => { const s = d < 4 ? ss(0, .13, free(k / RATE, d)) : 1; return q.map((v, j) => v + (loose[d][j][k] - v) * s); }));
    // Once more through, moving apart any fingers that the looser motion brought together.
    const W2 = [.06, .24, .4, .24, .06]; for (let turn = 0; turn < 2; turn++) { tidy = true; pass = 2; const neat = []; for (let k = 0; k <= n; k++) { if (k % 20 === 0) yield; const q = baked[k]; set(k / RATE); neat.push( q.map((v, i) => (i < 4 && free(k / RATE, i) > 0 ? [...digits[i].q] : v))); } tidy = false; pass = 0;
    baked = neat.map((q0, k) => q0.map((q, i) => q.map((v, j) => { let s = 0; W2.forEach((w, o) => { s += w * neat[clamp(k + o - 2, 0, n)][i][j]; }); return i < 4 && free(k / RATE, i) > 0 ? s : v; }))); }
  }
  const free = (t, i) => plan.hold[i].reduce((m, c) => Math.min(m, t < c.from ? c.from - t : t > c.to ? t - c.to : 0), 1); // seconds to the nearest press
  const bakedAt = (t, i) => { const k = clamp(t * RATE, 0, baked.length - 1.001), a = Math.floor(k), f = k - a; return baked[a][i].map((v, j) => v + (baked[a + 1][i][j] - v) * f); };
  const mixAt = (a, t) => { const k = clamp(t * RATE, 0, a.length - 1.001), i = Math.floor(k), f = k - i; return a[i].map((v, j) => v + (a[i + 1][j] - v) * f); };
  // A spare finger that would touch its neighbours moves out of the way by the smallest change of spread and bend that clears them.
  function aside(d, i, lines, sure) {
    const near = [i - 1, i + 1].filter(j => lines[j]); if (!near.length) return; const q0 = [...d.q], hold = .07 + .3 * sure, tip0 = (pose(d, d.q), G(2, d.c, V()).applyMatrix4(H)), pad = V(), end = V();
    const cost = () => { const l = line(d, spare); return near.reduce((s, j) => s + Math.max(0, THICK[Math.min(i, j)] + .03 - gap(l, lines[j])) ** 2 + (j < i ? crossed(lines[j], l) : crossed(l, lines[j])) ** 2, 0) + 4 * (Math.max(0, ZS - G(2, d.c, pad).applyMatrix4(H).z) ** 2 + Math.max(0, ZS + .12 - G(2, d.j[3], end).applyMatrix4(H).z) ** 2) + (.03 + .15 * sure) * pad.distanceToSquared(tip0) + hold * d.q.reduce((s, v, k) => s + (v - q0[k]) ** 2, 0); };
    let best = cost(); if (best < 1e-3) return;
    for (let step = best > .02 ? .4 : .16; step > .008; step *= .5) for (let n = 0; n < 3; n++) { let moved = false; for (let k = 0; k < 3; k++) for (const g of [step, -step]) { const was = d.q[k]; d.q[k] = clamp(was + g, LIM.f[k][0], LIM.f[k][1]); const c = cost(); if (c < best - 1e-6) { best = c; moved = true; } else d.q[k] = was; } if (!moved) break; }
  }
  // Depends on the song's time only, so the hand is perfectly still whenever the music is.
  function set(t) {
    if (!plan) return; const smooth = !!baked; const o = handAt(t), h = [...o.h], calm = t; let shove = 0;
    // How far down each finger is. The hand leans towards the ones that are pressing and gives a little as they land.
    const down = [0, 0, 0, 0]; let lean = 0, w = .35, land = 0, lift = 0, rock = 0;
    plan.hold.forEach((L, i) => L.forEach(c => {
      if (t < c.from - .4 || t > c.to + .5) return; const k = ss(c.from - .16, c.from + .03, t) * ss(c.to + .2, c.to - .02, t); down[i] = Math.max(down[i], k); lean += k * (i - 1.3); w += k;
      land += ring(t - c.from); lift += Math.exp(-(((t - c.from + .13) / .055) ** 2)); rock += ring(t - c.from) * (i - 1.5);
      shove += side(c.s) * (wob(c, t) * PUSH + (t < c.to + .15 ? .24 * .5 * bendOf(c, Math.min(t, c.to)) * ss(c.to + .15, c.to, t) : 0));
    }));
    lean /= w;
    // On long notes the fingertip stays planted while the wrist rolls around it, slowly and in time with the music.
    const g1 = Math.sin(t * Math.PI / plan.beat / 2), g2 = Math.sin(t * Math.PI / plan.beat - .7);
    h[0] += lean * .13 + drift(calm, 1) * .12 + g1 * .05; h[1] += drift(calm, 2) * .1 + g2 * .035; h[2] += o.arc * .34 + lift * .07 - land * .11 + drift(calm, 3) * .06 - g2 * .035;
    h[3] += land * .05 - lift * .02 + drift(calm, 4) * .03 + g2 * .012; h[4] += lean * .045 + rock * .028 + drift(calm, 5) * .05 + g1 * .02; h[5] += -lean * .025 + drift(calm, 6) * .045 + g1 * .018;
    if (bakedH) h.splice(0, 6, ...mixAt(bakedH, t)); else out.base = [...h]; if (pass === 3) return; h[1] += shove; h[3] -= shove * .13;
    place(h); out.err = 0; out.short = [0, 0, 0, 0]; out.tips.length = 0; out.strings = [];
    const lines = [], order = [0, 1, 2, 3].sort((a, b) => down[b] - down[a] || a - b), first = order[0]; const busy = i => plan.hold[i].reduce((m, c) => Math.min(m, t >= c.from && t <= c.to ? 0 : t < c.from && c.from - t < .1 ? 9 + (c.from - t) * 10 : t > c.to && t - c.to < .04 ? 12 : 20), 20); order.sort((a, b) => busy(a) + Math.abs(a - first) - busy(b) - Math.abs(b - first)); // pressing fingers first, then one about to land, then outwards: whoever comes later makes way
    order.forEach(i => {
      const d = digits[i], L = plan.hold[i]; let pv = null, nx = null, now = null; for (const c of L) { if (t >= c.from && t <= c.to) now = c; else if (c.to < t) pv = c; else if (!nx && c.from > t) nx = c; }
      if (pass === 1 && !now) return;
      // A spare finger rests by its neighbours, dips when they press, and drifts. The little finger springs out when the ring finger works.
      const beside = Math.max(down[i - 1] || 0, down[i + 1] || 0), x = xOf(Math.max(1, o.p + i)), out4 = i === 3 ? down[2] * (1 - .6 * down[1]) : 0, tuck = [.08, .06, -.06, -.2][i];
      hov.set(x + tuck + (lean - (i - 1.3)) * .07 + out4 * .34 + drift(calm * 1.3, i + 7) * .07, ys(o.y, x) + [.12, .3, .22, .3][i] + out4 * .22 + shove * .9 + drift(calm * 1.2, i + 12) * .09, ZS + [.3, .46, .42, .5][i] - beside * [.12, .16, .14, .04][i] + out4 * .24 + o.arc * .3 - land * .12 + drift(calm * 1.4, i + 20) * .1);
      if (!now) { // side by side with the nearest pressing finger, about a finger's width apart
        let sx = 0, sw = 0; plan.hold.forEach((M, j) => { if (j !== i) M.forEach(c => { if (t < c.from - .3 || t > c.to + .3) return; const k = ss(c.from - .2, c.from, t) * ss(c.to + .2, c.to, t) / (Math.abs(i - j) ** 2); held(c, clamp(t, c.from, c.to), sa); sx += k * (sa.x + (i - j) * 1.24); sw += k; }); });
        if (sw > 0) hov.x += (sx / sw - hov.x) * Math.min(1, sw) * [.55, .7, .7, .6][i] * (1 - out4 * .8);
      }
      if (!now) plan.hold.forEach((M, j) => { if (j > i) M.forEach(c => { if (!c.bends.length || t < c.from - .2 || t > c.to + .2) return; // the fingers behind a bend help to push
        const u = clamp(t, c.from, c.to), k = Math.max(...c.bends.map(e => ss(e.t - .16, e.t - .02, t) * ss(e.t + e.d + .14, e.t + e.d - .02, t))), kn = sb.copy(digits[j].j[0]).applyMatrix4(H).x - sc.copy(d.j[0]).applyMatrix4(H).x, bx = pressX(c.f) - Math.max(1.12 * (j - i), kn); /* side by side, as far apart as the knuckles are */ sa.set(bx, ys(c.s, bx) + push(c, u) * .97, ZS + .02); hov.lerp(sa, k * (j - i > 2 ? .4 : 1)); }); });
      const at = V().copy(hov); let sure = 0; // how much the finger must be exactly here, rather than beside its neighbour
      if (now) held(now, t, at);
      else {
        if (pv) { const s = t - pv.to, k = ss(.26, 0, s); sure = ss(.05, 0, s); held(pv, pv.to, from); at.x += (from.x - at.x) * k; at.y += (from.y - at.y) * k; at.z += (from.z - at.z) * ss(.13, 0, s) + .2 * Math.exp(-(((s - .12) / .07) ** 2)); } // peels off, a little too high at first
        if (nx) { const s = nx.from - t, room = pv ? nx.from - pv.to : 1, k = ss(Math.min(.27, room), Math.min(.04, room * .2), s), go = pv ? ss(0, .05, t - pv.to) : 1; // a quick hop uses all the time there is
          sure = Math.max(sure, ss(.055, 0, s)); held(nx, nx.from, to2); at.x += (to2.x - at.x) * k; at.y += (to2.y - at.y) * k; at.z = (at.z + .3 * go * Math.exp(-(((s - .13) / .055) ** 2))) * (1 - ss(.095, 0, s) ** 1.6) + to2.z * ss(.095, 0, s) ** 1.6; } // lifts first, then drops fast
      }
      d.press = now ? ss(0, .06, t - now.from) * ss(0, .06, now.to - t) : 0; press[i] = d.press * (1 + (now ? .8 * Math.exp(-(t - now.from) * 11) : 0) + .35 * (now ? wob(now, t) : 0));
      if (smooth) { d.q = bakedAt(t, i); d.s0 = d.q[0]; if (!now) { if (tidy) { lines[i] = line(d); aside(d, i, lines, sure); lines[i] = line(d); } write(d); return; } lines[i] = line(d); }
      else { d.q = [...o.q[i]]; if (now) { const a = plan.keys.get(now.key).q[i], b = now.key2 && plan.keys.get(now.key2).q[i], k = b ? ss(now.slide.a, now.slide.b, t) : 0; d.q = a.map((v, j) => (b ? v + (b[j] - v) * k : v)); } d.s0 = d.q[0]; } // a pressing finger keeps its shape until it lets go
      // from the planned pose, not the last frame, so nothing drifts
      let e = reach(d, t1.copy(at).applyMatrix4(Hi), 7); if (now) if (now && e > .012) e = land1(d, t1.copy(at).applyMatrix4(Hi), 6); lines[i] = line(d);
      // Skin cannot pass through skin: a finger that touches its neighbour is pushed aside. One that is pressing only leans.
      for (let n = 0; n < 5 && !smooth && now; n++) {
        let off = 0; [i - 1, i + 1].forEach(j => { if (lines[j]) off += (i - j) * Math.max(0, THICK[Math.min(i, j)] - gap(lines[i], lines[j])); }); if (Math.abs(off) < .01) break;
        if (now) d.s0 -= off * .22; else { at.x += off * 1.15; at.z += Math.abs(off) * .12; } d.q[0] = d.s0; e = reach(d, t1.copy(at).applyMatrix4(Hi), 5); lines[i] = line(d);
      }
      if (!now && !smooth) { // with nothing pressed, as in a jump along the neck, the fingers relax into a loose, even curl
        const ease = (1 - Math.max(...down)) * (1 - sure) * .85; if (ease > .01) d.q = d.q.map((v, j) => v + ([[0, .42, .8, .4], [0, .46, .86, .44], [0, .5, .9, .46], [0, .52, .86, .44]][i][j] - v) * ease); lines[i] = line(d);
        aside(d, i, lines, sure); lines[i] = line(d); }
      if (now) { out.err = Math.max(out.err, e); pose(d, d.q); G(2, d.c, miss).applyMatrix4(H).sub(at).negate(); if (miss.length() > out.short[3]) out.short = [miss.x, miss.y, miss.z, miss.length()]; out.tips.push({ k: i + 1, s: now.s, f: now.slide && t > now.slide.b ? now.slide.f : now.f, moving: !!now.slide && t > now.slide.a && t < now.slide.b, at: G(2, d.c, V()).applyMatrix4(H) }); const p = at.push; if (p && !(out.strings[now.s]?.[0] > at.x)) out.strings[now.s] = [at.x, p]; }
      write(d);
    });
    if (pass) return;
    // The thumb stays planted while the hand moves over it, and follows a shift a moment later.
    digits[4].q = smooth ? bakedAt(t, 4) : [...o.q[4]]; const th = [...o.h]; th[0] = handAt(t - .07).h[0]; out.thumb = thumbTo(th, smooth ? 4 : 7); write(digits[4]);
    // Everything else moves with the palm. The forearm leaves the wrist towards the player.
    jn.forEach((n, i) => { if (!digits.some(d => d.bone.includes(i))) bones[i].matrixWorld.copy(H); });
    const wr = R.wrist.clone().applyMatrix4(H), have = u0.clone().transformDirection(H), el = smooth ? mixAt(elbow, t) : [h[0], h[1], h[2], h[0]], want = V(-.34 + (h[0] - el[0]) * .085 + (h[0] - el[3]) * .014, .02 + (h[1] - el[1]) * .1, .94 + (h[2] - el[2]) * .05).normalize(); // the elbow hangs back and follows, so the wrist bends as the hand travels
     q1.setFromUnitVectors(have, want);
    bones[ARM].matrixWorld.makeTranslation(wr.x, wr.y, wr.z).multiply(m1.makeRotationFromQuaternion(q1)).multiply(m1.makeTranslation(-wr.x, -wr.y, -wr.z)).multiply(H); out.h = h;
    uni.uPress.value.fromArray(press); if (smooth) strings(t);
  }
  // Each string rings from the fret that was last played on it, and goes wherever a finger pushes it.
  function strings(t) {
    // A string pushed far enough meets its neighbour and takes it along.
    Object.keys(out.strings).map(Number).forEach(s => { const [x, p] = out.strings[s], g = Math.sign(p); for (let o = s + g; o >= 0 && o < 6; o += g) { const over = Math.abs(p) - Math.abs(ys(o, x) - ys(s, x)) + .13 * Math.abs(o - s); if (over <= 0) break; if (!out.strings[o] || Math.abs(out.strings[o][1]) < over) out.strings[o] = [x, g * over]; } });
    for (let s = 0; s < 6; s++) {
      let n = null; for (const x of plan.notes) { if (x.t > t) break; if (x.s === s) n = x; }
      const age = n ? t - n.t : 0, amp = n ? .085 * Math.exp(-1.7 * age) * ss(-.004, .012, age) * ss(n.t + n.d + .12, n.t + n.d, t) : 0, p = out.strings[s];
      kit.string(s, n?.f ? p ? p[0] : fx(n.f) : 0, amp, age * 1.7, p ? p[0] : 0, p ? p[1] : 0);
    }
  }
  /* ----- the right hand, tapping ----- */
  let taps = [];
  // It comes in from the body with the fingers pointing at the headstock, so the neck stays in view. yaw: 0 is straight across the neck, 1.57 is along it.
  const POSE = { yaw: 1.15, off: [2.0, -4.0, 2.52], turn: [.06, .3, 0], arm: [.86, .46, -.22], idle: [[0, .45, .7, .4], [-.04, .35, 1.0, .6], [-.08, .42, 1.15, .7], [-.12, .5, 1.2, .7]], thumb: [-1.09, .18, .25, .49, .63] };
  // Where the tapping fingertip is. It strikes, stays while the note sounds, flicks off, floats up in an arc, and lifts a little more just before the next strike.
  function tapTip(t) {
    let x = -pressX(taps[0].f), y = ys(taps[0].s, -x), z = 0, flick = 0, hit = 0, dn = 0;
    taps.forEach((n, i) => {
      const nx = -pressX(n.f), pv = taps[i - 1], off = n.t + n.d, k = pv ? ss(n.t - Math.min(.42, (n.t - pv.t - pv.d) * .9), n.t - .05, t) : 1; x += (nx - x) * k; y += (ys(n.s, -nx) - y) * k;
      if (t > n.t - .12 && t < off + .24) { dn = Math.max(dn, ss(n.t - .06, n.t, t) * ss(off + .05, off, t)); flick += Math.exp(-(((t - off - .075) / .035) ** 2)); hit += ring(t - n.t); }
    });
    const nx = taps.find(n => n.t > t), pv = taps.reduce((a, n) => (n.t <= t ? n : a), null);
    z = (pv ? ss(pv.t + pv.d, pv.t + pv.d + .24, t) : 1) * .72; if (nx) z = (z + .34 * Math.exp(-(((nx.t - t - .17) / .075) ** 2)) * (pv ? ss(0, .1, t - pv.t - pv.d) : 1)) * (1 - ss(nx.t - .12, nx.t, t) ** 1.7);
    return [x, y, z, flick, hit, dn];
  }
  let sway = null, T0 = 0;
  function tapBake() { // the hand is carried by the arm, and the other fingers trail behind the one that taps
    sway = null; if (!taps.length) return; T0 = taps[0].t - 1.2; const last = taps[taps.length - 1], n = Math.ceil((last.t + last.d + 1.4 - T0) * RATE), raw = Array.from({ length: n + 1 }, (_, k) => tapTip(T0 + k / RATE)), c = j => raw.map(r => r[j]), z = c(2);
    const S = [flow(c(0), 11, .72), flow(c(1), 11, .8), flow(z, 17, .6, -.03), flow(z, 12, .5, .035), ...[1, 2, 3].flatMap(i => [flow(z, 14 - i * 1.3, .45, .02 + .035 * i), flow(z, 12 - i, .42, .055 + .04 * i)]), flow(z, 9, .6, .06)];
    sway = raw.map((_, k) => S.map(a => a[k]));
  }
  function tapSet(t) {
    if (!taps.length) return; const first = taps[0], last = taps[taps.length - 1], here = Math.min(ss(first.t - 1.1, first.t - .28, t), ss(last.t + last.d + .95, last.t + last.d + .2, t)), on = here > .002 && uni.uOp.value > 0; mesh.visible = on; depth.visible = on && uni.uOp.value < 1; if (!on) return;
    const [x, y, z, flick, hit, down] = tapTip(t), w = mixAt(sway, t - T0), [hx, hy, hz, tilt] = w, g = 1 - here, gz = g ** .55 /* it stays high until it is nearly there, and lifts first when it leaves */, [ox, oy, oz] = POSE.off, [a, b, c] = POSE.turn;
    const cy = Math.cos(POSE.yaw), sy = Math.sin(POSE.yaw), go = clamp((x - hx) * .12, -.12, .12); RB.makeBasis(V(-cy, sy, 0), V(0, 0, -1), V(sy, cy, 0));
    const h = [hx - ox * cy + oy * sy - g * 8 + drift(t, 31) * .1 - flick * .06, hy + ox * sy + oy * cy - g * 5 - flick * .1 + drift(t, 32) * .1, ZS + oz + hz * .62 - hit * .12 + gz * 3 + drift(t, 33) * .06, a - tilt * .13 + .05 + drift(t, 34) * .03, b - (tilt - .35) * .2 + hit * .05 + drift(t, 35) * .025, c + go + (w[10] - .4) * .07 + drift(t, 36) * .03];
    place(h); const at = V(x - g * 8, y - flick * .3 - g * 5, ZS - .03 + z + .12 * flick + gz * 3); press[0] = down * (1 + .4 * Math.max(0, hit)); press[1] = press[2] = press[3] = 0;
    digits.forEach((d, i) => {
      d.press = i ? 0 : down;
      if (i === 4) { const l = w[10] - .4; d.q = POSE.thumb.map((v, j) => v + [.03, -.1, 0, -.12, -.16][j] * l + drift(t * .9, 50 + j) * .03); }
      else if (!i) { d.q = [...POSE.idle[0]]; d.s0 = 0; out.err = land1(d, t1.copy(at).applyMatrix4(Hi), 14); }
      else { const k = w[2 + i * 2] - .4, m = w[3 + i * 2] - .4, q = POSE.idle[i]; d.q = [q[0] + drift(t, 40 + i) * .025, q[1] - k * (.2 + .05 * i) + drift(t * 1.1, 43 + i) * .05, q[2] - m * (.3 + .06 * i) + drift(t * 1.1, 46 + i) * .06, q[3] - m * .2]; }
      write(d);
    });
    jn.forEach((n, i) => { if (!digits.some(d => d.bone.includes(i))) bones[i].matrixWorld.copy(H); });
    // The forearm keeps its line, so the wrist bends as the hand lifts and drops.
    const wr = R.wrist.clone().applyMatrix4(H); q1.setFromUnitVectors(u0.clone().transformDirection(H), V(...POSE.arm).normalize());
    bones[ARM].matrixWorld.makeTranslation(wr.x, wr.y, wr.z).multiply(m1.makeRotationFromQuaternion(q1)).multiply(m1.makeTranslation(-wr.x, -wr.y, -wr.z)).multiply(H); uni.uPress.value.fromArray(press);
  }
  const one = V(1, 1, 1);
  function write(d) { pose(d, d.q); d.bone.forEach((b, i) => { bones[b].matrixWorld.copy(H).multiply(m1.compose(Pt[i], Q[i], one)); }); }
  // For checking: how far each pair of neighbouring fingers is from touching (below 0 they overlap).
  const deep = () => Math.max(...digits.slice(0, 4).map(d => { pose(d, d.q); return ZS - .03 - G(2, d.c, V()).applyMatrix4(H).z; }));
  const room = () => { const l = digits.slice(0, 4).map(d => line(d)); return [0, 1, 2].map(i => gap(l[i], l[i + 1]) - THICK[i]); };
  return { load, ahead, stage, set, room, deep, taps(l) { taps = l; tapBake(); mesh.visible = depth.visible = false; }, tapSet, POSE, out, mesh, digits, see(v) { mesh.visible = v > 0; depth.visible = v > 0 && v < 1; uni.uOp.value = v; mesh.castShadow = v >= 1; }, skin(c) { uni.uSkin.value.copy(C(c)); }, get plan() { return plan; } };
}
