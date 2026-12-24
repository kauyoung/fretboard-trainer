// A glass ball that bounces from note to note. Everything is worked out from the time alone, so it can be paused, slowed or moved about freely.
// Units are the guitar's: nut at x = 0, bridge at x = 40, 1 unit is about 16 mm.
// cool: a second, blue ball for tapped notes. It leaves the strings, the numbers and the view to the first one.
function makeBall(kit, cool = false) {
  const { T, rig, C, paint, fx, fw, ys, half, ZS } = kit, V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), R = .265, AMBER = C('#ffb347'), BLUE = C('#4fb4ff'), GOLD = cool ? BLUE : AMBER, HOT = C(cool ? '#e2f4ff' : '#fff1d2'), group = new T.Group(); rig.add(group); group.visible = false;
  const TALL = 4.4; // how far the knuckles rise above the middle of the neck, seen from the front
  const G = { value: 0 }; let ev = [], cells = [], notes = [], every = [], wide = 0, M = 1, on = false, guide = false; // guide: the hand plays, and only the light and the coming notes are shown
  const pressX = f => (f ? fx(f) - Math.min(.5, .3 * fw(f)) : -.3);
  const add = (geo, mat, order) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; group.add(m); return m; };
  // Light is added to what is behind it. Over the bare page it must also cover a little, or a pale page would swallow it.
  const lit = { transparent: true, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor }, COVER = 'gl_FragColor.a=min(1.,max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b)));';
  const glow = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false };

  /* ----- light on the wood: a pool under each ball and a wave from each landing ----- */
  const NH = 4, NB = 6, wood = { uH: { value: Array.from({ length: NH }, () => new T.Vector4()) }, uP: { value: Array.from({ length: NB }, () => new T.Vector4()) }, uC: { value: GOLD }, uHot: { value: HOT } };
  const board = new T.PlaneGeometry(1, 1, 90, 1), bp = board.attributes.position; for (let i = 0; i < bp.count; i++) { const x = (bp.getX(i) + .5) * fx(24); bp.setXYZ(i, x, bp.getY(i) * 2 * (half(x) - .02), 0); }
  const floor = add(board, new T.ShaderMaterial({ ...glow, uniforms: wood, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vP;uniform vec4 uH[${NH}];uniform vec4 uP[${NB}];uniform vec3 uC,uHot;
      void main(){vec3 c=vec3(0.);
        for(int i=0;i<${NB};i++){float d=length(vP-uP[i].xy),h=uP[i].z;c+=uC*uP[i].w*(.24*exp(-d*d/(.45+h*1.4))+.035*exp(-d/(1.6+h)))/(1.+h*.9);}
        for(int i=0;i<${NH};i++){float a=uH[i].z;if(a<0.||a>.9)continue;float d=length(vP-uH[i].xy),r=3.7*(1.-exp(-a*3.8)),f=pow(1.-a/.9,3.)*uH[i].w;
          float w=.05+a*.42;c+=mix(uHot,uC,min(1.,a*4.))*f*(.62*exp(-pow((d-r)/w,2.))+.2*exp(-pow((d-r*.62)/(w*.8),2.))+.5*exp(-d*d/.5)*exp(-a*9.));}
        gl_FragColor=vec4(c,1.);
        #include <encodings_fragment>
      }` }), 2); floor.position.z = .035;

  /* ----- a lit string: bright from the fret to the bridge, with a pulse that runs down it ----- */
  const lines = Array.from({ length: 6 }, (_, s) => {
    const u = { uA: { value: 0 }, uB: { value: 0 }, uAmp: { value: 0 }, uAge: { value: 9 }, uOn: { value: 0 }, uC: { value: GOLD }, uHot: { value: HOT } };
    const m = add(new T.PlaneGeometry(1, 1, 80, 2).translate(.5, 0, 0), new T.ShaderMaterial({ ...lit, uniforms: u, vertexShader: `uniform float uA,uB,uAmp;varying vec2 vU;varying float vX;
      void main(){float x=mix(uA,40.,position.x);vU=vec2(position.x,position.y*2.);vX=x;float y=${(s - 2.5).toFixed(1)}*(.485+.185*max(0.,x)/40.)+uB*(1.-position.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(x,y+position.y*(.62+uAmp*1.6*sin(3.1416*position.x)),0.,1.);}`,
      fragmentShader: `varying vec2 vU;varying float vX;uniform float uA,uAge,uOn;uniform vec3 uC,uHot;void main(){float d=abs(vU.y),core=exp(-d*d*260.),halo=exp(-d*5.5)*(1.-d);
        float run=uA+uAge*46.,p=exp(-pow((vX-run)/2.2,2.))*exp(-uAge*2.2),far=mix(1.,.45,vU.x);
        vec3 c=uOn*far*(uC*halo*.5+mix(uC,uHot,.6)*core*.9)+p*(uHot*core*1.5+uC*halo*1.1);gl_FragColor=vec4(c,1.);
        #include <encodings_fragment>
        ${COVER}
      }` }), 3); m.position.z = ZS + .02; return { m, u };
  });

  /* ----- the notes: dark glass until they are played, then lit ----- */
  const face = {}, faceOf = f => face[f] ||= paint(128, 128, g => { g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 74px Figtree, "Segoe UI", sans-serif'; g.fillText(String(f), 64, 69); });
  const tile = kit.square(new T.LatheGeometry([[0, 0], [.9, 0], [1, .06], [1, .13], [.95, .19], [0, .19]].map(p => new T.Vector2(...p)), 64).rotateX(Math.PI / 2)), flat = new T.PlaneGeometry(1, 1), hoop = kit.square(new T.RingGeometry(.93, 1, 72));
  function cell(s, f) {
    const x = pressX(f), r = Math.min(.29, f ? fw(f) * .42 : .29), c = { s, f, x, y: ys(s, x), r, notes: [] };
    c.body = add(tile, new T.MeshPhysicalMaterial({ color: C('#14161b'), roughness: .25, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .9, emissive: GOLD, emissiveIntensity: 0, transparent: true }), 4); c.body.scale.setScalar(r); c.body.position.set(c.x, c.y, ZS + .015);
    c.text = add(flat, new T.MeshBasicMaterial({ map: faceOf(f), transparent: true, depthWrite: false, toneMapped: false }), 5); c.text.scale.setScalar(r * 1.75); c.text.position.set(c.x, c.y, ZS + .02 + r * .2);
    c.rim = add(hoop, new T.MeshBasicMaterial({ color: GOLD, transparent: true, depthWrite: false, toneMapped: false }), 5); c.rim.position.set(c.x, c.y, ZS + .025 + r * .19);
    c.ring = add(hoop, new T.MeshBasicMaterial({ color: HOT, transparent: true, depthWrite: false, toneMapped: false }), 5); c.ring.position.set(c.x, c.y, ZS + .05); return c;
  }

  /* ----- the balls ----- */
  const sph = new T.SphereGeometry(1, 48, 32), haloMap = paint(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(.22, 'rgba(255,255,255,.3)'); q.addColorStop(.55, 'rgba(255,255,255,.07)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
  const TAIL = 34, SPAN = .3;
  const balls = Array.from({ length: NB }, (_, i) => {
    const u = { uHeat: { value: 0 } }, mat = new T.MeshPhysicalMaterial({ color: C(cool ? '#2b82d9' : '#d9822b'), roughness: .06, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.5, emissive: C(cool ? '#2e9aff' : '#ff9a2e'), emissiveIntensity: 1 });
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vO;uniform float uHeat;
        float swirl(vec3 p){vec3 q=p*2.1;q+=.8*sin(q.zxy*1.7+1.3);q+=.45*sin(q.yzx*2.9+.6);return .5+.5*sin(q.x*1.6+q.y*2.3+q.z*1.1);}`)
        // Amber glass: a bright heart, a ribbon of colour inside that turns as the ball rolls, and a clear rim.
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {float nv=max(0.,dot(normal,normalize(vViewPosition))),w=swirl(vO),heart=pow(nv,2.2);
        vec3 deep=vec3(.50,.09,.008),mid=vec3(1.,.36,.04),hot=vec3(1.,.84,.52);
        vec3 g=mix(deep,mid,smoothstep(.15,.75,w));g=mix(g,hot,smoothstep(.62,.98,w)*.75);
        totalEmissiveRadiance=g*(.22+.78*heart)*(.85+uHeat*.9)+hot*pow(nv,5.)*(.22+uHeat*.7)+mid*pow(1.-nv,3.)*.5;${cool ? 'totalEmissiveRadiance=totalEmissiveRadiance.bgr;' : ''}}`); };
    const m = add(sph, mat, 6); m.castShadow = true;
    const halo = new T.Sprite(new T.SpriteMaterial({ map: haloMap, color: GOLD, ...glow })); halo.renderOrder = 7; group.add(halo);
    const g = new T.BufferGeometry(), pos = new Float32Array(TAIL * 6), tan = new Float32Array(TAIL * 6), side = [], k = [], idx = []; for (let j = 0; j < TAIL; j++) { side.push(-1, 1); k.push(j / (TAIL - 1), j / (TAIL - 1)); if (j) idx.push(j * 2 - 2, j * 2 - 1, j * 2, j * 2 - 1, j * 2 + 1, j * 2); }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('tan', new T.BufferAttribute(tan, 3)); g.setAttribute('side', new T.Float32BufferAttribute(side, 1)); g.setAttribute('k', new T.Float32BufferAttribute(k, 1)); g.setIndex(idx);
    const tu = { uW: { value: R }, uC: { value: GOLD }, uHot: { value: HOT }, uO: { value: 1 } }, tail = add(g, new T.ShaderMaterial({ ...lit, side: T.DoubleSide, uniforms: tu, vertexShader: `attribute vec3 tan;attribute float side,k;uniform float uW;varying float vS,vK,vL;
      void main(){vec4 a=modelViewMatrix*vec4(position,1.),b=modelViewMatrix*vec4(position+tan*.02,1.);vec2 d=b.xy-a.xy;vL=length(tan);d=length(d)>1e-6?normalize(d):vec2(1.,0.);a.xy+=vec2(-d.y,d.x)*side*uW*pow(1.-k,.75);vS=side;vK=k;gl_Position=projectionMatrix*a;}`,
      fragmentShader: `varying float vS,vK,vL;uniform vec3 uC,uHot;uniform float uO;void main(){float e=1.-vS*vS,f=pow(1.-vK,1.7)*e*smoothstep(0.,6.,vL)*uO;gl_FragColor=vec4(mix(uC,uHot,pow(1.-vK,3.)*e*.8)*f*.85,1.);
        #include <encodings_fragment>
        ${COVER}
      }` }), 5);
    return { m, u, halo, g, pos, tan, tail, tu };
  });
  const lamp = new T.PointLight(C(cool ? '#5cb3ff' : '#ffb35c'), 0, 9, 2); rig.add(lamp); // a real light, so the frets and strings catch it as the ball goes by

  const aura = new T.Sprite(new T.SpriteMaterial({ map: haloMap, color: C(cool ? '#3c9aff' : '#ff9a3c'), ...glow })); aura.renderOrder = -1; group.add(aura); // a soft light behind the neck that swells with each note

  /* ----- sparks ----- */
  const NS = 22, sparks = Array.from({ length: NH }, () => { const dir = [], z = []; for (let i = 0; i < NS; i++) { const a = i * 2.39996, h = .35 + .65 * ((i * .618) % 1), v = 1.6 + 2.9 * ((i * .7548) % 1); dir.push(Math.cos(a) * v, Math.sin(a) * v, h * 5.2); z.push(.35 + .65 * ((i * .5698) % 1)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(dir, 3)); g.setAttribute('z', new T.Float32BufferAttribute(z, 1)); const u = { uAge: { value: 9 }, uAt: { value: V() }, uF: { value: 1 }, uPx: { value: 1 }, uC: { value: GOLD }, uHot: { value: HOT } };
    const p = new T.Points(g, new T.ShaderMaterial({ ...lit, uniforms: u, vertexShader: `attribute float z;uniform float uAge,uF,uPx;uniform vec3 uAt;varying float vA;void main(){float a=uAge,life=.28+.34*z;vec3 p=uAt+position*uF*(1.-exp(-a*5.))/5.;p.z+=-13.*a*a*.5;vA=max(0.,1.-a/life);if(p.z<uAt.z-.15)vA=0.;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(1.,uPx*z*vA*.07*projectionMatrix[1][1]/-m.z);}`,
      fragmentShader: `varying float vA;uniform vec3 uC,uHot;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.||vA<=0.)discard;gl_FragColor=vec4(mix(uC,uHot,vA)*vA*(1.-d)*1.6,1.);
        #include <encodings_fragment>
        ${COVER}
      }` })); p.frustumCulled = false; p.renderOrder = 7; group.add(p); return { p, u }; });

  /* ----- the tune ----- */
  // Bends and vibrato push the string across the neck, in time with the sound.
  const side = s => (s > 2 ? -1 : 1), peak = n => { const b = n.fx.bend, m = Math.max(...b.map(x => x[1])); return n.t + n.d * b.find(x => x[1] === m)[0]; },
    // On top of a bend, vibrato lets the string back a little and pushes it up again.
    wob = (n, t) => (n.fx.vib && n.fx.bend ? (t > n.t && t < n.t + n.d ? .4 * Math.sin((t - n.t) * 2 * Math.PI * 5.6) * ss(0, .3, t - peak(n)) * ss(n.t + n.d, n.t + n.d - .1, t) : 0) : n.fx.vib && t > n.t && t < n.t + n.d ? .5 * (1 + Math.sin((t - n.t) * 2 * Math.PI * 5.6 - .6)) * ss(.03, .34, t - n.t) * ss(n.t + n.d, n.t + n.d - .1, t) : 0);
  const bendOf = (n, t) => { const b = n.fx.bend; if (!b || t < n.t) return 0; const p = (t - n.t) / n.d; let v = b[b.length - 1][1]; for (let i = 1; i < b.length; i++) if (p <= b[i][0]) { v = b[i - 1][1] + (b[i][1] - b[i - 1][1]) * ss(b[i - 1][0], b[i][0], p); break; } return v * ss(n.t + n.d + .04, n.t + n.d - .05, t); };
  const push = (n, t) => side(n.s) * (.3 * wob(n, t) + .24 * bendOf(n, t) /* a whole step moves a string about as far as the next one */);
  // The view is planned for the whole tune. At any moment it holds everything from just now to a second and a half ahead,
  // so it is already moving, or already wider, when a long jump comes. The smoothing is shorter than that window, so nothing slips out.
  let route = null, span = 1, turns = 1;
  // How busy the music is around a moment: 0 for a long held note, 1 for a fast run or tapping.
  const busy = (all, t) => { let v = 0; for (const x of all) { const g = 1 - Math.abs(x.t - t) / 1.6; if (g > 0) v += g; } return ss(1.6, 5.5, v / 1.6); };
  function plot(loop) {
    const end = Math.max(...every.map(n => n.t + n.d)), n = Math.ceil(Math.max(end, loop) * 30) + 2, all = loop ? [...every, ...every.filter(x => x.t < 1.5).map(x => ({ ...x, t: x.t + loop }))] : every, raw = [];
    for (let k = 0; k <= n; k++) { const t = k / 30, on = all.filter(x => x.t < t + 1.6 && x.t + x.d > t - .7).map(x => pressX(x.f)); const tp = all.some(x => x.fx.tap && x.t < t + 1.6 && x.t + x.d > t - .7) ? 1 : 0; const bz = busy(all, t); raw.push(on.length ? [Math.min(...on), Math.max(...on), tp, bz] : raw[k - 1] || [pressX(every[0].f), pressX(every[0].f), tp, bz]); }
    span = loop || end; turns = Math.max(1, Math.round(span / 13));
    const W = Array.from({ length: 37 }, (_, i) => Math.exp(-(((i - 18) / 9) ** 2))), sum = W.reduce((a, b) => a + b);
    return raw.map((_, k) => [0, 1, 2, 3].map(j => W.reduce((s, w, i) => s + w * raw[clamp(k + i - 18, 0, n)][j], 0) / sum));
  }
  function load(list, all = list, w = 0, loop = 0) {
    every = [...all].filter(n => !n.fx.dead).sort((a, b) => a.t - b.t || a.s - b.s); wide = w; route = w ? plot(loop) : null;
    notes = [...list].filter(n => !n.fx.dead).sort((a, b) => a.t - b.t || a.s - b.s); cells.forEach(c => { [c.body, c.text, c.rim, c.ring].forEach(m => { group.remove(m); m.material.dispose(); }); }); cells = []; ev = [];
    notes.forEach(n => { let c = cells.find(q => q.s === n.s && q.f === n.f); if (!c) cells.push(c = cell(n.s, n.f)); c.notes.push(n); let e = ev[ev.length - 1]; if (!e || n.t - e.t > .03) ev.push(e = { t: n.t, n: [], i: ev.length }); e.n.push(n); n.ev = e; });
    M = clamp(Math.max(...ev.map(e => e.n.length)), 1, NB); ev.forEach((e, i) => { const nx = ev[i + 1]; e.d = Math.max(...e.n.map(n => n.d)); e.nx = nx; e.slide = nx && e.n.some(n => n.fx.sl); e.soft = nx && e.n.some(n => n.fx.hp); });
    ev.forEach((e, i) => { const pv = ev[i - 1]; e.hit = !pv ? 1 : pv.slide ? .3 : pv.soft ? .6 : clamp(.55 + (e.t - pv.t) * .7, .6, 1); });
  }
  const which = (e, i) => e.n[Math.min(e.n.length - 1, Math.floor(i * e.n.length / M))];
  const seat = (n, t, o) => { const x = pressX(n.f); return o.set(x, ys(n.s, x) + push(n, t), 0); };
  const find = t => { let a = 0, b = ev.length - 1; if (t < ev[0].t) return -1; while (a < b) { const m = (a + b + 1) >> 1; if (ev[m].t <= t) a = m; else b = m - 1; } return a; };
  const A = V(), B = V();
  // Where ball i is at time t. Jumps are true arcs under one gravity, so a longer flight goes higher, and each lands exactly on its beat.
  function at(t, i, o) {
    const k = find(t), flat = calm.matches; o.air = 0;
    if (k < 0) { const n = which(ev[0], i), s = ev[0].t - t, T0 = .55; seat(n, ev[0].t, o.p); const z = s < T0 ? 1 - ((T0 - s) / T0) ** 2 : 1; o.p.z = flat ? 0 : 1.5 * z; o.air = z; o.r = R; return o; }
    const e = ev[k], n = which(e, i), nx = e.nx; seat(n, t, A); o.r = e.n.length > 1 ? R * .86 : R; o.p.copy(A); if (!nx) return o;
    const m = which(nx, i), gap = nx.t - e.t; seat(m, nx.t, B); o.r += ((nx.n.length > 1 ? R * .86 : R) - o.r) * ss(nx.t - .2, nx.t, t);
    if (n.fx.sl && n.s === m.s) { const u = ss(e.t + e.d * .5, nx.t, t); o.p.lerpVectors(A, B, u); return o; } // rolls along the string
    const far = Math.hypot(B.x - A.x, B.y - A.y), fly = Math.min(gap * .82, (e.soft ? .2 : .3) + Math.min(.16, far * .03)), go = nx.t - fly; if (t <= go) return o;
    const u = (t - go) / fly, h = Math.min(3.1, fly * fly * 11.5) * (e.soft ? .8 : 1); seat(n, go, A); o.p.lerpVectors(A, B, flat ? ss(0, 1, u) : u); o.p.z = flat ? 0 : 4 * h * u * (1 - u); o.air = 4 * u * (1 - u); return o;
  }
  const SOON = 1.4, last = () => ev[ev.length - 1];
  // The tapping ball grows in just before its first note and shrinks away after its last.
  const here = t => (cool ? ss(SOON, SOON - .4, ev[0].t - t) * ss(.7, .2, t - last().t - last().d) : 1);
  const P = Array.from({ length: NB }, () => ({ p: V(), r: R, air: 0 })), Q = { p: V() }, vel = V(), X = V(1, 0, 0), q0 = new T.Quaternion(), roll = new T.Quaternion(), eu = new T.Euler(), m1 = new T.Matrix4(), m2 = new T.Matrix4();
  function set(t, idle = 0) {
    if (!on || !ev.length) return; const k = find(t), e = ev[Math.max(0, k)], since = t - e.t, still = calm.matches, pr = here(t);
    const place = k < 0 ? k : k + (e.nx ? clamp((t - e.t) / (e.nx.t - e.t), 0, 1) : 0);
    // Landings still fading.
    for (let i = 0; i < NH; i++) { const h = ev[k - i], n = h && h.n[Math.floor(h.n.length / 2)], age = h ? t - h.t : 9, x = n ? pressX(n.f) : 0; wood.uH.value[i].set(x, n ? ys(n.s, x) : 0, still || guide ? 9 : age, h ? h.hit : 0); const s = sparks[i]; s.p.visible = !still && !guide && age < .7; s.u.uAge.value = age; if (n) s.u.uAt.value.set(x, ys(n.s, x), ZS + .08); s.u.uF.value = h ? h.hit : 0; s.u.uPx.value = kit.gl.domElement.height; }
    const heat = guide ? .12 : k < 0 ? .15 : Math.exp(-since * 5) * e.hit; let lx = 0, ly = 0, lz = 0, ln = 0;
    const held = k < 0 ? 0 : ss(e.t + e.d + .18, e.t + e.d - .02, t);
    if (guide) {
      balls.forEach(b => { b.m.visible = b.halo.visible = b.tail.visible = false; }); wood.uP.value.forEach(p => { p.w = 0; });
      const c = k < 0 ? ev[0] : e; c.n.slice(0, NB).forEach((n, i) => { const x = c.slide && n.fx.sl ? at(t, i, Q).p.x : pressX(n.f), y = ys(n.s, x) + push(n, t); wood.uP.value[i].set(x, y, 0, held * (.9 + heat)); lx += x; ly += y; lz += ZS; ln++; });
    } else balls.forEach((b, i) => {
      const o = at(t, i, P[i]), twin = i && P[i - 1].p.distanceTo(o.p) < .05; let show = i < M && !twin && pr > .01; b.m.visible = b.halo.visible = b.tail.visible = show; wood.uP.value[i].w = 0; if (!show) return;
      at(t + .004, i, Q); vel.copy(Q.p); at(t - .004, i, Q); vel.sub(Q.p).multiplyScalar(125); const sp = vel.length();
      if (!sp || k < 0 && t < ev[0].t - .55) o.p.z += .06 * Math.sin(idle * 1.8) * (k < 0 ? 1 : 0);
      // Squash on landing, dying away like jelly; a small crouch before leaving; a stretch in flight.
      let sq = 0; if (!still) { if (k >= 0) sq = .42 * e.hit * Math.exp(-since * 11) * Math.cos(since * 27) * (1 - o.air); if (e.nx && !e.slide) { at(t + .06, i, Q); if (o.air < .02 && Q.air > .02) sq += .16; } }
      const st = still ? 0 : Math.min(.5, sp * .017) * ss(.02, .3, o.air + (e.slide ? .3 : 0)), r = o.r * pr, sz = 1 - sq, sx = 1 / Math.sqrt(Math.max(.4, sz));
      eu.set(-o.p.y / R, o.p.x / R, 0); roll.setFromEuler(eu); m1.makeRotationFromQuaternion(roll);
      m2.makeScale(sx, sx, sz).multiply(m1); if (st > .01) { q0.setFromUnitVectors(X, vel.clone().normalize()); const f = new T.Matrix4().makeRotationFromQuaternion(q0), fi = f.clone().transpose(); m2.premultiply(fi).premultiply(m1.makeScale(1 + st, 1 / Math.sqrt(1 + st), 1 / Math.sqrt(1 + st))).premultiply(f); }
      const z = ZS + .075 + r * sz + o.p.z; b.m.matrixAutoUpdate = false; b.m.matrix.makeTranslation(o.p.x, o.p.y, z).multiply(m1.makeScale(r, r, r)).multiply(m2); b.u.uHeat.value = heat;
      b.halo.position.set(o.p.x, o.p.y, z); b.halo.scale.setScalar(r * (7 + heat * 6)); b.halo.material.opacity = (.32 + heat * .5) * pr;
      wood.uP.value[i].set(o.p.x, o.p.y, o.p.z, (1 + heat) * pr); lx += o.p.x; ly += o.p.y; lz += z; ln++;
      b.tail.visible = !still; for (let j = 0; j < TAIL; j++) { const tt = t - j / (TAIL - 1) * SPAN; at(tt, i, Q); const a = j * 6; for (const w of [0, 3]) { b.pos[a + w] = Q.p.x; b.pos[a + w + 1] = Q.p.y; b.pos[a + w + 2] = ZS + .075 + Q.r + Q.p.z; } }
      for (let j = 0; j < TAIL; j++) { const a = Math.max(0, j - 1) * 6, c = Math.min(TAIL - 1, j + 1) * 6, dt = (c - a) / 6 * SPAN / (TAIL - 1); for (let w = 0; w < 3; w++) b.tan[j * 6 + w] = b.tan[j * 6 + 3 + w] = (b.pos[a + w] - b.pos[c + w]) / dt; }
      b.g.attributes.position.needsUpdate = b.g.attributes.tan.needsUpdate = true; b.tu.uW.value = r * .9;
    });
    ln ||= 1; wood.uP.value.forEach(p => { p.w /= ln ** .8; }); if (guide) { lamp.position.set(lx / ln, ly / ln - .55, ZS + .55); lamp.intensity = held * (.55 + heat * 1.5); } else { lamp.position.set(lx / ln, ly / ln, lz / ln + .35); lamp.intensity = (.75 + heat * 1.9) * pr; }
    aura.position.set(lx / ln, .3, -2.4); aura.scale.set(15, 9, 1); aura.material.opacity = guide ? held * (.1 + heat * .13) : (.13 + heat * .13) * pr;
    // Notes: the next few show faintly, the very next clearly, never more than SOON seconds early, with a ring that closes on it just as it is due.
    cells.forEach(c => {
      let a = 0, lit = 0, ring = 0, rs = 1; c.notes.forEach(n => { const d = n.ev.i - place; if (d > 0) a = Math.max(a, ss(guide ? 2.4 : 3.7, .7, d) * ss(SOON, SOON - .4, n.t - t)); if (d > 0 && d <= 1) { const w = Math.min(.9, k < 0 ? .9 : n.t - e.t), u = clamp((n.t - t) / w, 0, 1); ring = Math.max(ring, (1 - u) ** .6 * .9); rs = 1 + u * 1.9; } if (t >= n.t) lit = Math.max(lit, ss(n.t + n.d + .22, n.t + n.d - .03, t) * (.55 + .45 * Math.exp(-(t - n.t) * 4))); });
      if (guide) lit = 0; const o = Math.max(a, Math.min(1, lit * 1.5)), v = o > .01; [c.body, c.text, c.rim].forEach(m => { m.visible = v; }); c.ring.visible = ring > .01 && !still && !guide; if (!v) return;
      const dy = c.notes.reduce((p, n) => (t >= n.t && t <= n.t + n.d + .05 ? push(n, t) : p), 0); [c.body, c.text, c.rim].forEach(m => { m.position.y = c.y + dy; });
      c.body.material.opacity = o * .94; c.body.material.emissiveIntensity = lit * 1.05; c.text.material.opacity = o; c.text.material.color.setScalar(1 - .92 * ss(.25, .6, lit)); c.rim.scale.setScalar(c.r); c.rim.material.opacity = o * (.35 + .65 * a); c.ring.scale.setScalar(c.r * rs); c.ring.material.opacity = ring;
    });
    if (cool) return;
    // Strings.
    // A string pushed far enough meets its neighbour and takes it along. Strings never cross.
    const shift = []; for (const n of every) { if (n.t > t) break; if (t > n.t + n.d + .06) continue; const p = push(n, t), g = Math.sign(p), x = pressX(n.f); if (!p) continue; for (let o = n.s, k = 0; o >= 0 && o < 6; o += g, k++) { const v = Math.abs(p) - Math.abs(ys(o, x) - ys(n.s, x)) + .13 * k; if (v <= 0) break; if (!shift[o] || Math.abs(shift[o][1]) < v) shift[o] = [x, g * v]; } }
    for (let s = 0; s < 6; s++) {
      let n = null; for (const x of every) { if (x.t > t) break; if (x.s === s) n = x; } const age = n ? t - n.t : 9, x = n ? pressX(n.f) : 0, p = shift[s]?.[1] || 0, held = n ? ss(n.t + n.d + .16, n.t + n.d, t) : 0;
      const roll2 = n && n.fx.sl && notes.includes(n) && held ? (at(t, 0, Q), Q.p.x) : x, amp = still ? 0 : n ? .1 * Math.exp(-1.6 * age) * ss(-.004, .012, age) * held : 0;
      if (!guide) kit.string(s, n?.f ? roll2 : 0, amp, age * 1.7, p ? shift[s][0] : 0, p); const l = lines[s]; l.u.uC.value = n?.fx.tap ? BLUE : AMBER; l.m.visible = !!n && (held > .01 || age < .9); l.u.uA.value = roll2; l.u.uB.value = p; l.u.uAmp.value = amp; l.u.uAge.value = still || guide ? 9 : age; l.u.uOn.value = held * (guide ? .55 * ss(0, .06, age) : .42 + .58 * Math.exp(-age * 2.6));
    }
    kit.nums?.forEach((m, i) => { const by = every.find(n => n.f === i + 1 && t >= n.t && t < n.t + n.d + .02), h = by ? 1 : 0, w = m.userData.w ||= m.scale.x; m.scale.setScalar(w * (1 + .3 * h)); m.material.color.copy(h ? by.fx.tap ? BLUE : AMBER : WHITE); });
    // The view glides towards where the music is going.
    if (route) { const r = clamp(t * 30, 0, route.length - 1.001), i = Math.floor(r), f = r - i, a = route[i], b = route[i + 1], lo = a[0] + (b[0] - a[0]) * f, hi = a[1] + (b[1] - a[1]) * f, L = guide ? 3.1 : 2.3, Rt = guide ? 2.7 + 2.9 * (a[2] + (b[2] - a[2]) * f) : 2.3, /* room for the other hand while it taps */ x = (lo + hi + Rt - L) / 2, out = calm.matches ? .4 : a[3] + (b[3] - a[3]) * f, k = 1 + .15 * out, th = t / span * turns * 2 * Math.PI;
      // The camera is never quite still: it swings slowly around the neck in a flat figure of eight, comes closer for held notes and backs off for fast ones.
      kit.look?.(x, x, Math.max(wide * .94, hi - lo + L + Rt) * k, guide ? TALL * k : 0); if (calm.matches) kit.sway?.(0, 0); else kit.sway?.(.05 + .085 * Math.sin(th), .035 * Math.sin(2 * th)); }
  }
  const WHITE = new T.Color(1, 1, 1);
  function show(v, g = false) { on = group.visible = v; guide = g; if (!v) { lamp.intensity = 0; if (cool) return; kit.nums?.forEach(m => { if (m.userData.w) m.scale.setScalar(m.userData.w); m.material.color.copy(WHITE); }); for (let s = 0; s < 6; s++) kit.string(s, 0, 0, 0, 0, 0); } }
  return { load, set, show, at: (t, i = 0) => { const o = at(t, i, { p: V(), r: R, air: 0 }); return o; }, get events() { return ev; }, pressX, push };
}
