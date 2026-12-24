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
      const own = [0, 0, .12, 0, .3][k] + (n.fx.bend && k < 3 ? 2 : 0) + (n.fx.vib && k === 4 ? .5 : 0);
      if (!i) { cost[i][p] = own; continue; }
      for (let q = 1; q < P; q++) {
        if (cost[i - 1][q] > 1e8) continue; if (slid && prev.f - q + 1 !== k) continue;
        const c = cost[i - 1][q] + own + (p === q ? 0 : slid ? .2 : 1 + .35 * Math.abs(p - q)); if (c < cost[i][p]) { cost[i][p] = c; from[i][p] = q; }
      }
    }
  });
  let p = cost[notes.length - 1].reduce((a, c, i, l) => (c < l[a] ? i : a), 1);
  const at = []; for (let i = notes.length - 1; i >= 0; i--) { at[i] = p; p = from[i][p]; }
  return notes.map((n, i) => ({ p: at[i], k: n.f ? n.f - at[i] + 1 : 0 }));
}

function makeHand(kit, glb) {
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

  const FJ = [...F.map(f => ({ j: seg(f), b: ['proximal', 'intermediate', 'distal'].map(s => jn.indexOf(`${f}-finger-phalanx-${s}`)) }))];
  pos.forEach((p, i) => FJ.forEach(({ j, b }) => [1, 2].forEach(k => {
    const own = wts[i][b[k]] + wts[i][b[k - 1]]; if (own < .3) return; const dir = j[k].clone().sub(j[k - 1]), len = dir.length(); dir.normalize(); const q = p.clone().sub(j[k]), a = q.dot(dir), rad = q.addScaledVector(dir, -a), r = rad.length(); if (r < 1e-4) return;
    const side = Math.abs(rad.dot(w0)) / r, mm = a * 1000, mid = -len * 500; p.addScaledVector(rad, own * .001 / r * ((k === 1 ? .5 : .4) * (.45 + .55 * side) * Math.exp(-(mm * mm) / 30) - (k === 1 ? .4 : .35) * Math.exp(-((mm - mid) ** 2) / (len * len * 5e4))));
  })));

  /* ----- what each part of the skin looks like ----- */
  const geo = new T.BufferGeometry(), tone = [], fade = [], nail = [], S4 = [], W4 = [], tips = {};
  const thumb = [R['thumb-metacarpal'], R['thumb-phalanx-proximal'], R['thumb-phalanx-distal'], R['thumb-tip']];
  const inward = d => { const n = n0.clone().multiplyScalar(d.n).addScaledVector(w0, d.w); n.addScaledVector(d.d, -n.dot(d.d)); return n.normalize(); };
  const digits = [...F.map(f => ({ name: f, j: seg(f), n: 1, w: 0 })), { name: 'thumb', j: thumb, n: .35, w: .94 }];
  digits.forEach(d => { d.d = d.j[3].clone().sub(d.j[2]).normalize(); d.pad = inward(d); d.side = d.d.clone().cross(d.pad); d.bone = ['proximal', 'intermediate', 'distal'].map(s => jn.indexOf(d.name === 'thumb' ? { proximal: 'thumb-metacarpal', intermediate: 'thumb-phalanx-proximal', distal: 'thumb-phalanx-distal' }[s] : `${d.name}-finger-phalanx-${s}`)); d.len = d.j[1].distanceTo(d.j[0]) + d.j[2].distanceTo(d.j[1]); });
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
  digits.forEach(d => { const w = Math.max(...d.pts.map(q => Math.abs(q[3]))), end = Math.max(...d.pts.map(q => q[1])); d.pts.forEach(([i, a, up, sd]) => { const back = -(nrm.getX(i) * d.pad.x + nrm.getY(i) * d.pad.y + nrm.getZ(i) * d.pad.z); nc[i * 3] = sd / (w * .6); nc[i * 3 + 1] = (a - (end * .45 + .42)) / (end * .45 - .42); nc[i * 3 + 2] = back; }); });
  geo.setAttribute('nc', new T.Float32BufferAttribute(nc, 3));
  // The point of the skin that touches the string: the edge of the pad, not the nail.
  digits.forEach(d => { const dir = d.d.clone().multiplyScalar(d.name === 'thumb' ? .15 : .62).addScaledVector(d.pad, d.name === 'thumb' ? 1 : .78).normalize(); let b = -1e9; d.pts.forEach(([i]) => { const x = pos[i].dot(dir); if (x > b) { b = x; d.c = pos[i].clone(); } }); });

  // A pressing tip flattens against the string and bulges a little to the sides.
  const give = new Float32Array(pos.length * 3), dig = new Float32Array(pos.length).fill(-1), arm = [];
  digits.forEach((d, k) => { if (k > 3) return; const dir = d.d.clone().multiplyScalar(.62).addScaledVector(d.pad, .78).normalize(); d.pts.forEach(([i]) => { const q = pos[i].clone().sub(d.c), h = -q.dot(dir) * 1000; dig[i] = k; q.addScaledVector(dir, h / 1000); const rr = q.length() || 1; q.multiplyScalar(.00045 / rr * Math.exp(-((h - 2.4) ** 2) / 3) * ss(0, .003, rr)).addScaledVector(dir, -.0009 * ss(2.4, 0, h)); give.set([q.x, q.y, q.z], i * 3); }); });
  pos.forEach(p => { const q = p.clone().sub(R.wrist); arm.push(q.dot(w0) * 1000, q.dot(u0) * 1000, q.dot(n0) * 1000); });
  geo.setAttribute('give', new T.Float32BufferAttribute(give, 3)); geo.setAttribute('dig', new T.Float32BufferAttribute(dig, 1)); geo.setAttribute('arm', new T.Float32BufferAttribute(arm, 3));

  /* ----- skin ----- */
  const pores = kit.paint(256, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = 128 + (Math.random() - .5) * 90; im.data.set([v, v, v, 255], i * 4); } g.putImageData(im, 0, 0); g.globalAlpha = .5; g.filter = 'blur(1px)'; g.drawImage(g.canvas, 0, 0); }, false); pores.wrapS = pores.wrapT = T.RepeatWrapping;
  const uni = { uSkin: { value: C('#d3a899') }, uRed: { value: C('#c46a60') }, uLine: { value: C('#94594c') }, uNail: { value: C('#e2b3a8') }, uOp: { value: 1 }, uPore: { value: pores }, uPress: { value: new T.Vector4() } };
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .62, metalness: 0, skinning: true, transparent: true, envMapIntensity: .55 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tone;attribute float fade;attribute vec3 nc,give,arm;attribute float dig;uniform vec4 uPress;varying float vPress;varying vec3 vArm;varying vec4 vTone;varying float vFade;varying vec3 vNc;varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone=tone;vFade=fade;vNc=nc;vRest=position;vArm=arm;vPress=dig<-.5?0.:dig<.5?uPress.x:dig<1.5?uPress.y:dig<2.5?uPress.z:uPress.w;transformed+=give*vPress;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vTone;varying float vFade;varying vec3 vNc;varying vec3 vRest,vArm;varying float vPress;uniform vec3 uSkin,uRed,uLine,uNail;uniform float uOp;uniform sampler2D uPore;
      vec3 bumped(vec3 n,float h){vec3 x=dFdx(-vViewPosition),y=dFdy(-vViewPosition),a=cross(y,n),b=cross(n,x);float d=dot(x,a);return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b));}
      float poreAt(float k){vec3 q=vRest*k;return (texture2D(uPore,q.xy).r+texture2D(uPore,q.yz).r+texture2D(uPore,q.zx).r)/3.-.5;}
      // Fine folds across the back of each joint, a little uneven.
      float fold(){float a=vTone.z+poreAt(1.6)*3.+poreAt(24.)*.8;return vTone.w*(exp(-pow((a+2.6)/.42,2.))*.35+exp(-pow(a/.55,2.))*.9+exp(-pow((a-2.2)/.4,2.))*.4)*(.35+.65*smoothstep(-.12,.12,poreAt(1.1)));}`)
      .replace('#include <normal_fragment_maps>', 'normal=bumped(normal,-(fold()*.006-poreAt(120.)*.012)*smoothstep(.95,1.1,length(vNc.xy)+step(vNc.z,0.)*2.));')
      .replace('#include <map_fragment>', `float ns=smoothstep(0.,.12,vNc.z),nd=length(vNc.xy),nl=ns*(1.-smoothstep(.93,1.,pow(pow(abs(vNc.x),2.6)+pow(abs(vNc.y),2.6),1./2.6))),nr=ns*smoothstep(.86,.97,nd)*(1.-smoothstep(1.,1.12,nd));
      float blot=poreAt(.45)*3.2+poreAt(1.4)*1.6+poreAt(9.)*1.1,warm=poreAt(.3)+.5;
      vec3 sk=mix(uSkin,uRed,clamp(vTone.x*.55+blot*.35,0.,.8));sk=mix(sk,uLine,clamp(vTone.y*.55,0.,.6));sk*=1.+poreAt(170.)*.28;sk*=mix(vec3(1.02,.985,.95),vec3(.985,1.,1.03),smoothstep(.35,.65,warm));
      // The wrist: a few faint veins, and the creases where it folds.
      float wv=poreAt(.22)*26.+poreAt(.6)*6.,on=smoothstep(24.,-6.,vArm.y),vein=exp(-pow((vArm.x+5.+wv+vArm.y*.09)/1.5,2.))+.8*exp(-pow((vArm.x-7.+wv*.8-vArm.y*.14)/1.2,2.));
      sk=mix(sk,vec3(.50,.47,.50),vein*on*.17);float cr=exp(-pow((vArm.y-2.+poreAt(.5)*9.)/.55,2.))+.7*exp(-pow((vArm.y+6.+poreAt(.5)*8.)/.5,2.));sk=mix(sk,uLine,cr*.26);
      // Pressing squeezes the blood out of the tip.
      sk=mix(sk,vec3(.90,.74,.65),vPress*.34*smoothstep(.2,.9,vTone.x));
      vec3 nk=mix(uNail,vec3(.93,.83,.76),smoothstep(.84,.9,vNc.y)*.7);nk=mix(nk,vec3(.92,.78,.73),.35*(1.-smoothstep(.0,.42,length(vec2(vNc.x*.8,vNc.y+.95)))));
      nk=mix(nk,vec3(.95,.84,.77),vPress*.6*smoothstep(-.35,.5,vNc.y));nk=mix(nk,vec3(.80,.50,.46),vPress*.35*smoothstep(-.05,-.75,vNc.y));diffuseColor.rgb=mix(sk,nk,nl);diffuseColor.rgb=mix(diffuseColor.rgb,uLine,nr*.3);diffuseColor.rgb=mix(diffuseColor.rgb,uLine,fold()*.2*(1.-nl));diffuseColor.a=vFade*uOp;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness+poreAt(150.)*.35,.4,nl);')
      // Light passes a little way into skin: soften the edge of the shadow side and warm it.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      {float ndl=dot(geometry.normal,directionalLights[0].direction);float wrap=max(0.,(ndl+.45)/1.45)-max(0.,ndl);reflectedLight.directDiffuse+=wrap*directionalLights[0].color*diffuseColor.rgb*vec3(.46,.25,.21)*mix(1.,.8,nl);}
      #endif
      float rim=pow(1.-max(0.,dot(geometry.normal,geometry.viewDir)),3.);reflectedLight.indirectDiffuse+=rim*uRed*.16+diffuseColor.rgb*vec3(.25,.15,.115)*(1.-.5*max(0.,dot(geometry.normal,geometry.viewDir)));`);
  };
  const bones = Array.from({ length: NB }, () => { const b = new T.Bone(); b.matrixAutoUpdate = false; return b; }), skel = new T.Skeleton(bones, bones.map(() => new T.Matrix4()));
  const mesh = new T.SkinnedMesh(geo, mat); mesh.bindMode = 'detached'; mesh.bind(skel, new T.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.renderOrder = 5;
  // Seen through, only the nearest skin should show, so its depth is drawn first.
  const depth = new T.SkinnedMesh(geo, new T.MeshBasicMaterial({ colorWrite: false, skinning: true })); depth.bindMode = 'detached'; depth.bind(skel, new T.Matrix4()); depth.frustumCulled = false; depth.renderOrder = 4; depth.visible = false;
  rig.add(depth, mesh); kit.gl.shadowMap.type = T.PCFShadowMap; rig.traverse(o => { if (o.material) [o.material].flat().forEach(m => { m.needsUpdate = true; }); }); kit.back.position.z = -19; kit.back.material.depthWrite = false; // room for the arm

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
  function solve(A, b, n) { for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = i + 1; r < n; r++) { const k = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= k * A[i][c]; b[r] -= k * b[i]; } } for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; } return b; }
  const LIM = { f: [[-.52, .52], [-.65, 1.55], [.05, 1.95], [-.1, 1.15]], t: [[-1.2, 1.2], [-1.2, 1.2], [-1, 1], [-.35, 1], [-.35, 1.2]] }, c1 = V(), c2 = V();
  // Put the skin's touch point on the target. The small extra terms choose, of all the ways to reach it, the one a hand would use.
  function reach(d, tgt, iters, nrmT) {
    const th = d.name === 'thumb', n = d.q.length, lim = th ? LIM.t : LIM.f;
    const res = q => { pose(d, q); G(2, d.c, c1); const r = [(c1.x - tgt.x) * UNIT, (c1.y - tgt.y) * UNIT, (c1.z - tgt.z) * UNIT]; if (th) { c1.applyMatrix4(H); r[0] = (c1.z - neckBack(c1.y) + .02) * 4; r[1] = (c1.x - tgt.x) * .12; r[2] = (c1.y - tgt.y) * .16; c2.copy(d.pad).applyQuaternion(Q[2]); r.push((c2.x - nrmT.x) * .14, (c2.y - nrmT.y) * .14, (c2.z - nrmT.z) * .14, q[0] * .05, q[1] * .05, q[2] * .16, (q[3] - .15) * .1, (q[4] - .1) * .14); } else r.push((q[3] - .08 + .14 * (d.press || 0) - .52 * q[2]) * .06, (q[0] - (d.s0 || 0)) * .22, (q[1] - .5) * .004); return r; };
    for (let it = 0; it < iters; it++) {
      const r0 = res(d.q), Jm = d.q.map((_, i) => { const q = [...d.q]; q[i] += 1e-4; return res(q).map((x, k) => (x - r0[k]) / 1e-4); }), A = Jm.map((a, i) => Jm.map((b, j) => a.reduce((s, x, k) => s + x * b[k], 0) + (i === j ? .004 : 0))), g = Jm.map(a => -a.reduce((s, x, k) => s + x * r0[k], 0)), dq = solve(A, g, n);
      for (let i = 0; i < n; i++) d.q[i] = clamp(d.q[i] + clamp(dq[i], -.5, .5), lim[i][0], lim[i][1]);
    }
    const r = res(d.q); return th ? Math.abs(r[0] / 4) : Math.hypot(r[0], r[1], r[2]);
  }

  // The finger's line from its knuckle to its tip, and how close two such lines come. Fingers are about .95 thick here.
  const line = d => { pose(d, d.q); return [d.j[0].clone(), G(0, d.j[1], V()), G(1, d.j[2], V()), G(2, d.j[3], V())]; };
  const sa = V(), sb = V(), sc = V();
  function gap(A, B) { // closest approach of the outer three quarters of both fingers, in the guitar's units
    let m = 1e9; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const p = A[i], q = B[j]; sa.copy(A[i + 1]).sub(p); sb.copy(B[j + 1]).sub(q); sc.copy(p).sub(q); const a = sa.dot(sa), e = sb.dot(sb), f = sb.dot(sc), c = sa.dot(sc), b = sa.dot(sb), k = a * e - b * b, lo = i ? 0 : .5, l2 = j ? 0 : .5;
      let s = clamp(k > 1e-12 ? (b * f - c * e) / k : .5, lo, 1), u = clamp((b * s + f) / e, l2, 1); s = clamp((b * u - c) / a, lo, 1); m = Math.min(m, sc.addScaledVector(sa, s).addScaledVector(sb, -u).length());
    }
    return m * UNIT;
  }
  const THICK = [.96, .95, .88];

  /* ----- where the whole hand is ----- */
  const basis0 = new T.Matrix4().makeBasis(w0, n0, u0), H = new T.Matrix4(), Hi = new T.Matrix4(), RB = new T.Matrix4().makeBasis(V(1, 0, 0), V(0, -1, 0), V(0, 0, 1)), m1 = new T.Matrix4(), e1 = new T.Euler();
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
      [[0, 0, .62], [0, .33, .58], [0, .66, .54], [1, 0, .54], [1, .4, .5], [1, .75, .46], [2, 0, .44]].forEach(([s, t, r]) => { t2.copy(pts[s]); if (t) t2.lerp(pts[s + 1], t); c += 26 * inNeck(t2, r) ** 2; });
    });
    [[0, .95], [.35, .95], [.7, .95]].forEach(([t, r]) => { t2.copy(K0).lerp(R.wrist, t).applyMatrix4(H); c += 26 * inNeck(t2, r) ** 2; });
    const ln = digits.slice(0, 4).map(line); for (let i = 0; i < 3; i++) c += 16 * Math.max(0, THICK[i] + .04 - gap(ln[i], ln[i + 1])) ** 2;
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
  function load(notes) {
    const fing = chooseFingers(notes), hold = [[], [], [], []], keys = new Map(), track = [];
    notes.forEach((n, i) => {
      const { p, k } = fing[i]; n.finger = k; if (!k) return; const nx = notes[i + 1], pv = notes[i - 1], same = (a, b) => a && b && a.s === b.s;
      let from = n.t, to = n.t + n.d; if (same(n, pv) && pv.fx.hp && pv.f > n.f) from = pv.t + Math.min(.1, pv.d * .3); // waiting under the finger that pulls off
      if (same(n, nx) && nx.f > n.f && !n.fx.sl) to = nx.t + nx.d * (nx.fx.sl ? .4 : 1);
      const L = hold[k - 1], last = L[L.length - 1], lastF = last && (last.slide ? last.slide.f : last.f), lastP = track.length ? track[track.length - 1].p : p, far = pv?.fx.sl ? 0 : Math.abs(p - lastP);
      // Moving to another position: the hand leaves the last note a little early, so it is there in time.
      const go = far ? n.t - Math.min(.12 + .035 * far, (pv ? pv.d : 1) * .55) : n.t; if (far) hold.forEach(M => { const c = M[M.length - 1]; if (c && c.to > go) c.to = Math.max(c.from + .03, go + .03); });
      if (last && last.s === n.s && lastF === n.f && from <= last.to + .4 * n.d && !(n.fx.sl && last.slide)) last.to = to;
      else { if (last) last.to = Math.max(last.from + .02, Math.min(last.to, from - Math.min(.1, (pv ? pv.d : 1) * .4))); L.push({ s: n.s, f: n.f, from, to, vibs: [], bends: [] }); }
      const mine = L[L.length - 1]; if (n.fx.vib) mine.vibs.push([n.t, n.t + n.d]); if (n.fx.bend) mine.bends.push({ b: n.fx.bend, t: n.t, d: n.d });
      if (n.fx.sl && nx) { mine.slide = { f: nx.f, a: n.t + n.d * .55, b: nx.t }; mine.to = nx.t + nx.d; }
      const key = p + '/' + n.s; mine.key ||= key; if (pv?.fx.sl) mine.key2 = key; if (!keys.has(key)) keys.set(key, { p, s: n.s, on: new Set() }); keys.get(key).on.add(k); track.push({ sl: !!pv?.fx.sl, a: pv?.fx.sl ? n.t - pv.d * .45 : far ? go : n.t - .15, b: pv?.fx.sl || far ? n.t : n.t + .1, key, p, s: n.s });
    });
    const report = {}, all = [...keys.values()];
    all.forEach(q => {
      q.want = [0, 1, 2, 3].map(i => { const x = pressX(q.p + i), on = q.on.has(i + 1); return { at: V(x, ys(q.s, x), ZS + (on ? 0 : .4)), on }; }); q.x0 = q.want.reduce((a, w) => a + w.at.x, 0) / 4;
      q.best = [[q.x0 - 1.1, 2.5, -1, .1, 0, .5], [q.x0 - 1.3, 2.7, -.5, .3, 0, .5]].map(h => settle(h, q.want)).sort((a, b) => a[0] - b[0])[0];
    });
    // Then let each pose try the others' answers, so neighbouring poses are alike and none is stuck in a poor one.
    all.forEach(q => { all.filter(o => o !== q).map(o => { const h = o.best[1].map((v, i) => (i ? v : v - o.x0 + q.x0)); return [score(h, q.want), h]; }).sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(([, h]) => { const c = settle(h, q.want); if (c[0] < q.best[0]) q.best = c; }); });
    // Within one position, draw the settled poses together.
    all.forEach(q => { const same = all.filter(o => o.p === q.p); q.home = q.best[1].map((_, j) => same.reduce((a, o) => a + o.best[1][j], 0) / same.length); });
    all.forEach(q => { home = q.home; q.best = settle(q.best[1], q.want); }); home = null;
    keys.forEach((q, key) => { q.h = q.best[1]; score(q.h, q.want); q.q = digits.map(d => [...d.q]); report[key] = [+q.best[0].toFixed(2), ...q.h.map(v => +v.toFixed(2))]; thumbBest(q.h, 30); q.q[4] = [...digits[4].q]; });
    plan = { hold, keys, track, report, notes }; bake(); return { fing, report };
  }
  // The hand sets off just before it is needed and eases from one planned pose to the next. In a slide it travels with the finger.
  function handAt(t) {
    const tr = plan.track, mix = (a, b, k) => a + (b - a) * k, k0 = plan.keys.get(tr[0].key), o = { p: tr[0].p, y: tr[0].s, h: [...k0.h], q: k0.q.map(a => [...a]) };
    for (let i = 1; i < tr.length && tr[i].a < t; i++) { const n = tr[i], k = ss(n.a, n.b, t), late = n.sl ? k : ss(n.a + .03, n.b + .07, t), K = plan.keys.get(n.key); o.p = mix(o.p, n.p, k); o.y = mix(o.y, n.s, k); o.h = o.h.map((v, j) => mix(v, K.h[j], j < 3 ? k : late)); // the arm leads and the wrist turns after it
      o.q = o.q.map((a, d) => a.map((v, j) => mix(v, K.q[d][j], k))); }
    return o;
  }
  const xOf = p => { const a = Math.floor(p), k = p - a; return pressX(a) * (1 - k) + pressX(a + 1) * k; };
  // Vibrato: the string is pushed across the neck (up or down, never along it) and let back, in time with the sound (5.6 times a second, growing over the first third of a second).
  const VIB = 5.6, wob = (c, t) => c.vibs.reduce((v, [a, b]) => v + (t > a && t < b + .02 ? .5 * (1 + Math.sin((t - a) * 2 * Math.PI * VIB - .6)) * ss(.03, .34, t - a) * ss(b + .02, b - .1, t) : 0), 0), side = s => (s > 2 ? -1 : 1), PUSH = .3;
  const bendOf = (c, t) => c.bends.reduce((sum, { b, t: t0, d }) => { const p = (t - t0) / d; if (p < 0 && !b[0][1]) return sum; let v = p < 0 ? b[0][1] * ss(t0 - .12, t0 - .02, t) : b[b.length - 1][1]; if (p >= 0) for (let i = 1; i < b.length; i++) if (p <= b[i][0]) { v = b[i - 1][1] + (b[i][1] - b[i - 1][1]) * ss(b[i - 1][0], b[i][0], p); break; } return sum + v * ss(t0 + d + .05, t0 + d - .03, t); }, 0);
  const push = (c, t) => side(c.s) * (PUSH * wob(c, t) + .42 * bendOf(c, t));
  function held(c, t, o) { // where a pressed finger is, following slides, bends and vibrato
    let x = pressX(c.f); if (c.slide) x += (pressX(c.slide.f) - x) * ss(c.slide.a, c.slide.b, t);
    // A finger behind another on the same string goes along when that one pushes it.
    let p = push(c, t); plan.hold.forEach(M => M.forEach(e => { if (e !== c && e.s === c.s && e.f > (c.slide ? c.slide.f : c.f) && t >= e.from && t <= e.to) p += push(e, t) * x / pressX(e.f); }));
    o.set(x, ys(c.s, x) + p, ZS - .03); o.push = p; return o;
  }
  const from = V(), to2 = V(), hov = V(), press = [0, 0, 0, 0];
  const out = { tips: [], err: 0 }, drift = (t, k) => Math.sin(t * 1.7 + k * 2.1) * .5 + Math.sin(t * 2.9 + k * 4.7) * .3 + Math.sin(t * .8 + k) * .4;
  const ring = x => (x > 0 ? Math.exp(-11 * x) * Math.sin(17 * x) : 0); // a small give after each landing, which dies away
  // The spare fingers are worked out ahead for the whole tune and smoothed over about a twentieth of a second, as muscles would. Pressing fingers stay exact.
  const RATE = 90; let baked = null;
  function bake() {
    baked = null; const n = Math.ceil((Math.max(...plan.notes.map(x => x.t + x.d)) + .5) * RATE), raw = []; for (let k = 0; k <= n; k++) { set(k / RATE, 0); raw.push(digits.map(d => [...d.q])); }
    const W = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(k => [k, Math.exp(-(k * k) / 6)]), sum = W.reduce((a, w) => a + w[1], 0);
    baked = raw.map((_, k) => raw[k].map((q, d) => { const s = d < 4 ? ss(0, .07, free(k / RATE, d)) : 1; return q.map((v, j) => v + (W.reduce((a, [o, w]) => a + raw[clamp(k + o, 0, n)][d][j] * w, 0) / sum - v) * s); }));
  }
  const free = (t, i) => plan.hold[i].reduce((m, c) => Math.min(m, t < c.from ? c.from - t : t > c.to ? t - c.to : 0), 1); // seconds to the nearest press
  const bakedAt = (t, i) => { const k = clamp(t * RATE, 0, baked.length - 1.001), a = Math.floor(k), f = k - a; return baked[a][i].map((v, j) => v + (baked[a + 1][i][j] - v) * f); };
  function set(t, idle = 0) {
    if (!plan) return; const smooth = baked && !idle; const o = handAt(t), h = [...o.h], calm = t + idle; let shove = 0;
    // How far down each finger is. The hand leans towards the ones that are pressing and gives a little as they land.
    const down = [0, 0, 0, 0]; let lean = 0, w = .35, land = 0, lift = 0, rock = 0;
    plan.hold.forEach((L, i) => L.forEach(c => {
      if (t < c.from - .4 || t > c.to + .5) return; const k = ss(c.from - .16, c.from + .03, t) * ss(c.to + .2, c.to - .02, t); down[i] = Math.max(down[i], k); lean += k * (i - 1.3); w += k;
      land += ring(t - c.from); lift += Math.exp(-(((t - c.from + .13) / .055) ** 2)); rock += ring(t - c.from) * (i - 1.5);
      shove += side(c.s) * (wob(c, t) * PUSH + (t < c.to + .15 ? .42 * .5 * bendOf(c, Math.min(t, c.to)) * ss(c.to + .15, c.to, t) : 0));
    }));
    lean /= w;
    h[0] += lean * .13 + drift(calm, 1) * .035; h[1] += shove + drift(calm, 2) * .03; h[2] += lift * .07 - land * .2 + drift(calm, 3) * .03;
    h[3] += land * .05 - lift * .02 - shove * .06 + drift(calm, 4) * .009; h[4] += lean * .045 + rock * .05 + drift(calm, 5) * .012; h[5] += -lean * .025 + drift(calm, 6) * .01;
    place(h); out.err = 0; out.tips.length = 0; out.strings = [];
    const lines = [], order = [0, 1, 2, 3].sort((a, b) => down[b] - down[a] || a - b), first = order[0]; order.sort((a, b) => Math.abs(a - first) - Math.abs(b - first)); // from the pressing finger outwards
    order.forEach(i => {
      const d = digits[i], L = plan.hold[i]; let pv = null, nx = null, now = null; for (const c of L) { if (t >= c.from && t <= c.to) now = c; else if (c.to < t) pv = c; else if (!nx && c.from > t) nx = c; }
      // A spare finger rests by its neighbours, dips when they press, and drifts. The little finger springs out when the ring finger works.
      const beside = Math.max(down[i - 1] || 0, down[i + 1] || 0), x = xOf(Math.max(1, o.p + i)), out4 = i === 3 ? down[2] * (1 - .6 * down[1]) : 0, tuck = [.08, .06, -.06, -.2][i];
      hov.set(x + tuck + (lean - (i - 1.3)) * .07 + out4 * .75 + drift(calm * 1.3, i + 7) * .05, ys(o.y, x) + [.12, .3, .22, .3][i] + out4 * .6 + shove * .9 + drift(calm * 1.2, i + 12) * .06, ZS + [.3, .46, .42, .5][i] - beside * [.12, .16, .14, .04][i] + out4 * .55 - land * .25 + drift(calm * 1.4, i + 20) * .05);
      if (!now) { // side by side with the nearest pressing finger, about a finger's width apart
        let sx = 0, sw = 0; plan.hold.forEach((M, j) => { if (j !== i) M.forEach(c => { if (t < c.from - .3 || t > c.to + .3) return; const k = ss(c.from - .2, c.from, t) * ss(c.to + .2, c.to, t) / (Math.abs(i - j) ** 2); held(c, clamp(t, c.from, c.to), sa); sx += k * (sa.x + (i - j) * 1.12); sw += k; }); });
        if (sw > 0) hov.x += (sx / sw - hov.x) * Math.min(1, sw) * [.55, .7, .7, .6][i] * (1 - out4 * .8);
      }
      if (!now) plan.hold.forEach((M, j) => { if (j > i) M.forEach(c => { if (!c.bends.length || t < c.from - .2 || t > c.to + .2) return; // the fingers behind a bend help to push
        const u = clamp(t, c.from, c.to), k = Math.max(...c.bends.map(e => ss(e.t - .16, e.t - .02, t) * ss(e.t + e.d + .14, e.t + e.d - .02, t))), bx = pressX(c.f - (j - i)); sa.set(bx, ys(c.s, bx) + push(c, u) * .97, ZS + .02); hov.lerp(sa, k * (j - i > 2 ? .4 : 1)); }); });
      const at = V().copy(hov);
      if (now) held(now, t, at);
      else {
        if (pv) { const s = t - pv.to, k = ss(.26, 0, s); held(pv, pv.to, from); at.x += (from.x - at.x) * k; at.y += (from.y - at.y) * k; at.z += (from.z - at.z) * ss(.13, 0, s) + .2 * Math.exp(-(((s - .12) / .07) ** 2)); } // peels off, a little too high at first
        if (nx) { const s = nx.from - t, room = pv ? nx.from - pv.to : 1, k = ss(Math.min(.27, room), Math.min(.04, room * .2), s), go = pv ? ss(0, .05, t - pv.to) : 1; // a quick hop uses all the time there is
          held(nx, nx.from, to2); at.x += (to2.x - at.x) * k; at.y += (to2.y - at.y) * k; at.z = (at.z + .3 * go * Math.exp(-(((s - .13) / .055) ** 2))) * (1 - ss(.095, 0, s) ** 1.6) + to2.z * ss(.095, 0, s) ** 1.6; } // lifts first, then drops fast
      }
      d.press = now ? ss(0, .06, t - now.from) * ss(0, .06, now.to - t) : 0; press[i] = d.press * (1 + .35 * (now ? wob(now, t) : 0));
      if (smooth) { d.q = bakedAt(t, i); d.s0 = d.q[0]; if (!now) { write(d); return; } }
      else { d.q = [...o.q[i]]; if (now) { const a = plan.keys.get(now.key).q[i], b = now.key2 && plan.keys.get(now.key2).q[i], k = b ? ss(now.slide.a, now.slide.b, t) : 0; d.q = a.map((v, j) => (b ? v + (b[j] - v) * k : v)); } d.s0 = d.q[0]; } // a pressing finger keeps its shape until it lets go
      // from the planned pose, not the last frame, so nothing drifts
      let e = reach(d, t1.copy(at).applyMatrix4(Hi), 7); if (now) for (let n = 0; n < 3 && e > .03; n++) e = reach(d, t1.copy(at).applyMatrix4(Hi), 6); lines[i] = line(d);
      // Skin cannot pass through skin: a finger that touches its neighbour is pushed aside. One that is pressing only leans.
      for (let n = 0; n < 5 && !smooth; n++) {
        let off = 0; [i - 1, i + 1].forEach(j => { if (lines[j]) off += (i - j) * Math.max(0, THICK[Math.min(i, j)] - gap(lines[i], lines[j])); }); if (Math.abs(off) < .01) break;
        if (now) d.s0 -= off * .22; else { at.x += off * 1.15; at.z += Math.abs(off) * .12; } d.q[0] = d.s0; e = reach(d, t1.copy(at).applyMatrix4(Hi), 5); lines[i] = line(d);
      }
      if (now) { out.err = Math.max(out.err, e); pose(d, d.q); out.tips.push({ k: i + 1, s: now.s, f: now.slide && t > now.slide.b ? now.slide.f : now.f, moving: !!now.slide && t > now.slide.a && t < now.slide.b, at: G(2, d.c, V()).applyMatrix4(H) }); const p = at.push; if (p && !(out.strings[now.s]?.[0] > at.x)) out.strings[now.s] = [at.x, p]; }
      write(d);
    });
    // The thumb stays planted while the hand moves over it, and follows a shift a moment later.
    digits[4].q = [...o.q[4]]; const th = [...o.h]; th[0] = handAt(t - .07).h[0]; out.thumb = thumbTo(th, 7); if (smooth) digits[4].q = bakedAt(t, 4); write(digits[4]);
    // Everything else moves with the palm. The forearm leaves the wrist towards the player.
    jn.forEach((n, i) => { if (!digits.some(d => d.bone.includes(i))) bones[i].matrixWorld.copy(H); });
    const wr = R.wrist.clone().applyMatrix4(H), have = u0.clone().transformDirection(H), want = V(-.34, .02, .94).normalize(); q1.setFromUnitVectors(have, want);
    bones[ARM].matrixWorld.makeTranslation(wr.x, wr.y, wr.z).multiply(m1.makeRotationFromQuaternion(q1)).multiply(m1.makeTranslation(-wr.x, -wr.y, -wr.z)).multiply(H); out.h = h;
    uni.uPress.value.fromArray(press); strings(t);
  }
  // Each string rings from the fret that was last played on it, and goes wherever a finger pushes it.
  function strings(t) {
    // A string pushed far enough meets its neighbour and takes it along.
    Object.keys(out.strings).map(Number).forEach(s => { const [x, p] = out.strings[s], g = Math.sign(p); for (let o = s + g; o >= 0 && o < 6; o += g) { const over = Math.abs(p) - Math.abs(ys(o, x) - ys(s, x)) + .1 * Math.abs(o - s); if (over <= 0) break; if (!out.strings[o] || Math.abs(out.strings[o][1]) < over) out.strings[o] = [x, g * over]; } });
    for (let s = 0; s < 6; s++) {
      let n = null; for (const x of plan.notes) { if (x.t > t) break; if (x.s === s) n = x; }
      const age = n ? t - n.t : 0, amp = n ? .085 * Math.exp(-1.7 * age) * ss(-.004, .012, age) * ss(n.t + n.d + .12, n.t + n.d, t) : 0, p = out.strings[s];
      kit.string(s, n?.f ? p ? p[0] : fx(n.f) : 0, amp, age * 1.7, p ? p[0] : 0, p ? p[1] : 0);
    }
  }
  const one = V(1, 1, 1);
  function write(d) { pose(d, d.q); d.bone.forEach((b, i) => { bones[b].matrixWorld.copy(H).multiply(m1.compose(Pt[i], Q[i], one)); }); }
  return { load, set, out, mesh, digits, see(v) { mesh.visible = v > 0; depth.visible = v > 0 && v < 1; uni.uOp.value = v; mesh.castShadow = v >= 1; }, skin(c) { uni.uSkin.value.copy(C(c)); }, get plan() { return plan; } };
}
