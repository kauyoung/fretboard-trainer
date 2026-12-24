// All sound is synthesised here: string model, amps, body, room and mix. Drums and keys come from band.js when it is loaded.
const Sound = (() => {
  let ac, out, G, seed = 1;
  const bufs = new Map(), live = new Set(), held = new Map(), turn = {}, queue = [], irs = {}, curves = {};
  let bytes = 0, idle = 0;
  const CAP = globalThis.matchMedia?.('(pointer: coarse)').matches ? 90e6 : 200e6;
  const TAU = Math.PI * 2, hz = m => 440 * 2 ** ((m - 69) / 12), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const rnd = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;

  // String recipes. t0/th: seconds to fall 60 dB at A2 and at 4 kHz. pick: softness in Hz. at: pick position. pu: pickup position. lift: Hz above which the pluck stops losing brightness. stiff: how far high partials run sharp.
  const STR = {
    steel: { t0: 7, th: 1.1, pick: 7000, at: .17, noise: .015, click: .1, lift: 1500, stiff: .012 },
    nylon: { t0: 4.5, th: .3, pick: 2400, at: .24, noise: .01, click: .03, lift: 1100, stiff: .004 },
    clean: { t0: 9, th: 1.5, pick: 5500, at: .13, pu: .11, noise: .015, click: .05, lift: 1900, stiff: .006 },
    jazz: { t0: 6.5, th: .4, pick: 2300, at: .2, pu: .23, noise: .01, click: .02, lift: 450, stiff: .008 },
    lead: { t0: 14, th: 1.4, pick: 4200, at: .11, pu: .08, noise: .015, click: .04, lift: 380, stiff: .002 },
    bass: { t0: 8, th: .45, pick: 1700, at: .2, pu: .12, noise: .01, click: .02, lift: 380, stiff: .012 },
  };
  // Signal chains, in order. Biquads are [type, Hz, Q, dB]. pan is used on the band bus when the caller gives none.
  const TONES = {
    steel: { s: 'steel', lvl: 1, send: .15, pan: -.4, fx: [['highpass', 80], ['body', 'steel'], ['peaking', 300, .7, -1.5], ['highshelf', 4500, 0, 5]] },
    nylon: { s: 'nylon', lvl: 1, send: .17, pan: -.35, fx: [['highpass', 95], ['body', 'nylon'], ['peaking', 300, .7, -3], ['peaking', 2600, .8, 2]] },
    jazz: { s: 'jazz', lvl: 1, send: .13, pan: .35, fx: [['highpass', 80], ['shape', 1.2, .12], ['highpass', 40], ['peaking', 330, .7, -6], ['peaking', 1500, .8, 3], ['lowpass', 3800]] },
    clean: { s: 'clean', lvl: .88, send: .15, pan: .4, fx: [['highpass', 85], ['lowpass', 4800, 2], ['shape', 1.5, .15], ['highpass', 40], ['peaking', 110, .9, 1.5], ['peaking', 360, .7, -1.5], ['peaking', 2700, .9, 4], ['lowpass', 6500]] },
    crunch: { s: 'lead', lvl: .4, send: .09, pan: -.5, amp: 1, fx: [['highpass', 130], ['peaking', 800, .7, 4], ['shape', 5, .25, '4x'], ['highpass', 90], ['lowpass', 6500], ['shape', 2.2, .2, '4x'], ['highpass', 60], ['peaking', 120, .9, 6], ['peaking', 400, .8, -3], ['peaking', 2700, 1, 4], ['lowpass', 4900], ['lowpass', 5200]] },
    lead: { s: 'lead', lvl: .32, send: .13, pan: .3, amp: 1, echo: .16, fx: [['highpass', 150], ['peaking', 900, .7, 6], ['shape', 12, .3, '4x'], ['highpass', 100], ['lowpass', 5500], ['shape', 3.5, .25, '4x'], ['highpass', 60], ['peaking', 125, .9, 6], ['peaking', 400, .8, -2], ['peaking', 2600, 1, 4], ['lowpass', 4700], ['lowpass', 5000]] },
    // Arena rock, used by the trial page only. A tight low end into three stages of gain, a big cabinet, a second take on the other side, and a hall with echoes.
    rock: { s: 'lead', lvl: .34, send: 0, pan: 0, amp: 1, hall: .5, wide: .55, fx: [['highpass', 190], ['peaking', 850, .6, 12], ['shape', 45, .3, '4x'], ['highpass', 150], ['peaking', 720, .8, 5], ['lowpass', 7000], ['shape', 14, .35, '4x'], ['highpass', 110], ['lowpass', 7500], ['shape', 3, .15, '4x'], ['highpass', 80], ['peaking', 130, 1, 5], ['peaking', 300, .8, 4], ['peaking', 1100, .7, -3.5], ['peaking', 2800, .9, 5], ['lowpass', 5000], ['lowpass', 5400]] },
    stack: { s: 'lead', lvl: .3, send: 0, pan: -.8, amp: 1, hall: .16, fx: [['highpass', 95], ['peaking', 700, .6, 8], ['shape', 26, .25, '4x'], ['highpass', 85], ['lowpass', 6500], ['shape', 7, .2, '4x'], ['highpass', 70], ['peaking', 110, 1, 7], ['peaking', 480, .8, -6], ['peaking', 2400, 1, 4], ['lowpass', 4600], ['lowpass', 5000]] },
    bass: { s: 'bass', lvl: 1, send: 0, pan: 0, fx: [['highpass', 34], ['shape', 1.8, .2], ['highpass', 30], ['peaking', 280, .9, -5], ['peaking', 900, .8, 3], ['lowpass', 3500]] },
    keys: { lvl: .5, send: .15, pan: -.2, fx: [['peaking', 330, .7, -4]] },
  };

  function ctx() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const glue = comp(-18, 10, 2, .02, .2), lim = comp(-4, 0, 20, .001, .09), clip = ac.createWaveShaper();
      // Straight up to .8, then bends so it can never pass 1.
      clip.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 2048 - 1, a = Math.abs(x); return a < .8 ? x : Math.sign(x) * (.8 + .18 * Math.tanh((a - .8) / .18)); });
      out = biquad('highpass', 30); out.connect(glue).connect(lim).connect(clip).connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume()?.catch?.(() => {});
    return ac;
  }
  const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  const biquad = (type, f, q = -3, db = 0) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = Math.min(f, ac.sampleRate * .45); b.Q.value = q; b.gain.value = db; return b; };
  function comp(th, knee, ratio, a, r) { const c = ac.createDynamicsCompressor(); c.threshold.value = th; c.knee.value = knee; c.ratio.value = ratio; c.attack.value = a; c.release.value = r; return c; }
  // Lopsided soft clip: k is how hard, b is the lean that gives even harmonics.
  function shaper(k, b, over = '2x') {
    const s = ac.createWaveShaper(), t = Math.tanh(b);
    s.curve = curves[k + '/' + b] ||= Float32Array.from({ length: 4097 }, (_, i) => (Math.tanh((i / 2048 - 1) * k + b) - t) / Math.tanh(k)); s.oversample = over; return s;
  }
  function conv(name) { const c = ac.createConvolver(); c.normalize = false; c.buffer = ir(name); return c; }
  const ir = name => irs[name] ||= name === 'room' ? room() : name === 'hall' ? hall() : body(name);
  function stereo(L, R) { const b = ac.createBuffer(L === R ? 1 : 2, L.length, ac.sampleRate); b.getChannelData(0).set(L); if (L !== R) b.getChannelData(1).set(R); return b; }

  // Guitar body: the direct sound plus a few dozen damped wood modes, a little different on each side.
  function body(name) {
    seed = 7; const sr = ac.sampleRate, n = Math.floor(sr * .25), ch = [new Float32Array(n), new Float32Array(n)], ny = name === 'nylon';
    const modes = [[98, .5], [194, .5], [232, .25], [390, .2], [505, .25]];
    for (let f = 620; f < 4300; f *= 1.055) modes.push([f * (1 + .02 * rnd()), (ny ? .4 : .55) * (.7 + .3 * rnd()) * Math.sign(rnd())]);
    modes.forEach(([f, g]) => {
      const tau = .05 * (100 / f) ** .55, w = TAU * f / sr, k = Math.exp(-1 / (tau * sr)), wide = f > 300 ? .5 : 0;
      ch.forEach(d => { const a = g * (1 + wide * rnd()) * 2 / (tau * sr), ph = wide * rnd(); let e = a; for (let i = 0; i < n && e > a * 1e-4; i++) { d[i] += e * Math.sin(w * i + ph); e *= k; } });
    });
    ch.forEach(d => { d[0] += .8; }); return stereo(...ch);
  }
  // Room: scattered early reflections, then a tail that gets darker as it fades.
  function room() {
    seed = 11; const sr = ac.sampleRate, n = Math.floor(sr * 1.3), ch = [0, 1].map(c => {
      const d = new Float32Array(n); let a = 0, b = 0, e = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, k = 1 - Math.exp(-TAU * (1300 + 5200 * Math.exp(-t * 4)) / sr); a += k * (rnd() - a); b += k * (a - b); d[i] = b * 10 ** (-3 * t / 1.15) * clamp((t - .012) / .03, 0, 1) / Math.sqrt(k); }
      for (const v of d) e += v * v; e = Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= .85 / e;
      for (let j = 0; j < 9; j++) { const at = Math.floor(sr * (.008 + .0058 * j + .0025 * (1 + rnd()) + c * .0013)), g = .3 * .82 ** j * Math.sign(rnd()); d[at] += g * .5; d[at + 1] += g * .3; d[at + 2] += g * .2; }
      return d;
    });
    return stereo(...ch);
  }

  // Everything that can ring lives in G, so hush() can fade the lot and start clean.
  // A big hall: a gap before it answers, a few far walls, then a long tail that spreads wide and darkens slowly.
  function hall() {
    seed = 23; const sr = ac.sampleRate, n = Math.floor(sr * 3), ch = [0, 1].map(c => {
      const d = new Float32Array(n); let a = 0, b = 0, e = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, k = 1 - Math.exp(-TAU * (1500 + 5000 * Math.exp(-t * 1.6)) / sr); a += k * (rnd() - a); b += k * (a - b); d[i] = b * 10 ** (-3 * t / 2.5) * clamp((t - .03) / .09, 0, 1) / Math.sqrt(k); }
      for (const v of d) e += v * v; e = Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= .9 / e;
      [.031, .043, .059, .077, .101].forEach((s, j) => { const at = Math.floor(sr * (s + c * .0037)), g = .26 * .8 ** j * (j % 2 ? -1 : 1); d[at] += g * .5; d[at + 1] += g * .3; d[at + 2] += g * .2; }); return d;
    });
    return stereo(...ch);
  }
  let beat = 0; // set by arena(): the length of a beat, for echoes in time with the song. 0: no hall
  // The hall and a stereo echo: a dotted eighth on the left, a quarter on the right, each a little darker as it repeats.
  function big() {
    return G.big ||= (() => {
      const inp = gain(1), wet = gain(.5), del = gain(.3), h = conv('hall'); inp.connect(biquad('highpass', 260)).connect(biquad('lowpass', 6000)).connect(wet).connect(h).connect(G.sum);
      const hp = biquad('highpass', 400); inp.connect(del).connect(hp); [[.75, -.7], [1, .7]].forEach(([x, side]) => { const d = ac.createDelay(2), f = gain(.3), lp = biquad('lowpass', 2800), p = ac.createStereoPanner(); d.delayTime.value = (beat || .5) * x; p.pan.value = side; hp.connect(d).connect(lp).connect(p).connect(G.sum); lp.connect(f).connect(d); lp.connect(wet); G.loops.push(f); });
      return inp;
    })();
  }
  const arena = secs => { beat = secs; if (ac && secs) later('irhall', () => ir('hall')); };
  function graph() {
    if (G) return G;
    const sum = gain(1), lead = gain(1), band = gain(beat ? .92 : .7), low = gain(beat ? 1.05 : .75), wet = gain(1), echo = gain(1), d = ac.createDelay(1), fb = gain(.27);
    lead.connect(sum); low.connect(sum); band.connect(biquad('peaking', 2300, .7, -2)).connect(sum); sum.connect(out);
    wet.connect(biquad('highpass', 250)).connect(conv('room')).connect(sum);
    d.delayTime.value = .34; const lp = biquad('lowpass', 2600); echo.connect(biquad('highpass', 350)).connect(d).connect(lp); lp.connect(sum); lp.connect(wet); lp.connect(fb).connect(d);
    return G = { loops: [], sum, fb, lead, band, low, wet, echo, ch: {} };
  }
  // One amp or body per tone, bus and pan position.
  function channel(tone, bus, pan) {
    graph(); const T = TONES[tone], onBand = bus === 'band'; pan = T.s === 'bass' ? 0 : Math.round(clamp(pan ?? (onBand ? T.pan : 0), -1, 1) * 5) / 5;
    return G.ch[tone + bus + pan] ||= (() => {
      const inp = gain(1), post = gain(T.lvl), p = ac.createStereoPanner(); let n = inp; p.pan.value = pan;
      T.fx.forEach(([type, ...a]) => { n = n.connect(type === 'shape' ? shaper(...a) : type === 'body' ? conv(a[0]) : biquad(type, ...a)); });
      if (onBand && T.s !== 'bass') n = n.connect(biquad('highpass', 190));
      n.connect(post).connect(p).connect(onBand ? T.s === 'bass' ? G.low : G.band : G.lead);
      if (T.send) p.connect(gain(T.send * (onBand ? 1.3 : 1))).connect(G.wet);
      if (T.echo) p.connect(gain(T.echo)).connect(G.echo);
      if (T.hall && beat) p.connect(gain(T.hall)).connect(big());
      if (T.wide) { // a second take: a few hundredths late, drifting slightly in pitch, off to the sides
        const l = ac.createOscillator(), m = gain(.0011); l.frequency.value = .6; l.connect(m); l.start(); (G.lfo ||= []).push(l);
        [[.013, -.85, 1], [.021, .85, -1]].forEach(([s, side, way]) => { const d = ac.createDelay(.1), q = ac.createStereoPanner(), w = gain(way); d.delayTime.value = s; q.pan.value = side; m.connect(w).connect(d.delayTime); post.connect(d).connect(gain(T.wide)).connect(q).connect(G.lead); });
      }
      return { inp, post };
    })();
  }

  // Phase delay in samples of the one-pole and all-pass filters used in the string loop.
  const lagLp = (a, w) => Math.atan2(a * Math.sin(w), 1 - a * Math.cos(w)) / w;
  const lagAp = (c, w) => 1 + 2 * Math.atan2(c * Math.sin(w), 1 + c * Math.cos(w)) / -w;
  // One plucked note as samples: a waveguide loop, run once per direction the string swings.
  function pluck(name, m) {
    const S = STR[name], sr = ac.sampleRate, f = hz(m), P = sr / f, t0 = S.t0 * (110 / f) ** .3, th = Math.min(S.th, t0 * .8), n = Math.floor(sr * clamp(t0 * .75, 1.8, 7)), o = new Float32Array(n), y = new Float32Array(n);
    // The pick: a pulse as wide as its distance from the bridge, rounded off, with a trace of noise. Varies a little each time.
    const E = Math.floor(P), x = new Float64Array(E), at = S.at * (1 + .07 * rnd()) * P, k = 1 - Math.exp(-TAU * S.pick * (1 + .2 * rnd()) / sr); let a = 0, b = 0, mean = 0;
    // The eight all-passes spread the pulse a little in time: same spectrum, far lower peaks.
    const ap = new Float64Array(8), sp = -P * .05 / (2 + P * .05);
    for (let i = 0; i < E; i++) x[i] = clamp(at - i, 0, 1) + S.noise * rnd() * 2;
    const up = sr / TAU / S.lift; let last = x[E - 1]; for (let i = 0; i < E; i++) { const v = x[i]; x[i] = v + up * (v - last); last = v; }
    for (let r = 0; r < 2; r++) for (let i = 0; i < E; i++) {
      a += k * (x[i] - a); b += k * (a - b); let v = b;
      for (let j = 0; j < 8; j++) { const u = sp * v + ap[j]; ap[j] = v - sp * u; v = u; }
      if (r) { y[i] = v; mean += v / E; }
    }
    for (let i = 0; i < E; i++) x[i] = y[i] - mean;
    for (const [amt, cents, dec] of [[.72, -.15, .85], [.28, .45, 1.25]]) {
      const F = f * 2 ** (cents / 1200), w = TAU * F / sr, g0 = 10 ** (-3 / (F * t0 * dec)), r = (10 ** (-3 / (F * th * dec)) / g0) ** 2, c0 = Math.cos(w), q = (c0 - r * Math.cos(TAU * Math.max(4000, 2.2 * f) / sr)) / (1 - r);
      const lp = q - Math.sqrt(q * q - 1), g = Math.min(.99999, g0 * Math.sqrt(1 + lp * lp - 2 * lp * c0) / (1 - lp)) * (1 - lp), st = S.stiff * P / 2, s = -st / (2 + st);
      const D = sr / F - lagLp(lp, w) - 2 * lagAp(s, w), N = Math.floor(D - .5), d = D - N, c = Math.sin((1 - d) * w / 2) / Math.sin((1 + d) * w / 2);
      let l = 0, a1 = 0, b1 = 0, c1 = 0;
      for (let i = 0; i < n; i++) {
        let v = 0;
        if (i >= N) { l = g * y[i - N] + lp * l; const p = s * l + a1; a1 = l - s * p; const u = s * p + b1; b1 = p - s * u; v = c * u + c1; c1 = u - c * v; }
        y[i] = i < E ? v + x[i] : v; o[i] += amt * y[i];
      }
    }
    // Pickup position, then DC removal, pick click, tail fade and level.
    if (S.pu) { const p = Math.round(clamp(S.pu * (f / 82) ** .35, .03, .42) * P); for (let i = n - 1; i >= p; i--) o[i] -= o[i - p]; }
    const R = Math.exp(-TAU * f * .3 / sr), rise = sr * .0007, fade = n * .2, win = Math.min(n, sr * .35); let x1 = 0, h = 0, e = 0;
    for (let i = 0; i < n; i++) { const v = o[i]; h = v - x1 + R * h; x1 = v; o[i] = h * Math.min(1, (n - 1 - i) / fade, i / rise); if (i < win) e += h * h; }
    const lv = .13 / Math.sqrt(e / win), ck = sr * .012; let z = 0;
    for (let i = 0; i < n; i++) o[i] *= lv;
    for (let i = 0; i < ck; i++) { const v = rnd(); o[i] += (v - z) * S.click * Math.exp(-i / (sr * .0016)) * Math.min(1, i / 12); z = v; }
    return o;
  }

  // Cache with a size cap: the least recently used sounds go first.
  const has = k => bufs.has(k);
  function cached(k, make) {
    let b = bufs.get(k);
    if (b) bufs.delete(k); else { b = make(); bytes += b.length * b.numberOfChannels * 4; }
    bufs.set(k, b);
    for (const [j, v] of bufs) { if (bytes < CAP || j === k) break; bufs.delete(j); bytes -= v.length * v.numberOfChannels * 4; }
    return b;
  }
  const TAKES = 3, note = (s, m, v) => cached(s + m + '/' + v, () => { seed = 1 + Math.floor(Math.random() * 2e9); const o = pluck(s, m); return stereo(o, o); });
  // Next take of a note. If only another take is ready, use that and make this one later.
  function take(s, m) {
    const k = s + m, v = turn[k] = ((turn[k] ?? -1) + 1) % TAKES;
    if (!has(k + '/' + v)) { const u = [...Array(TAKES).keys()].find(j => has(k + '/' + j)); if (u !== undefined) { later(k + '/' + v, () => note(s, m, v)); return note(s, m, u); } }
    return note(s, m, v);
  }
  function later(k, fn) {
    if (has(k) || queue.some(q => q[0] === k)) return; queue.push([k, fn]);
    if (!idle) idle = setTimeout(work, 15);
  }
  function work() { idle = 0; const q = queue.shift(); if (q) { try { if (!has(q[0])) q[1](); } catch {} } if (queue.length) idle = setTimeout(work, 12); }
  // list: [midi, tone]. tone may also be a GM program number (keys) or 'drum'.
  function warm(list) {
    ctx(); ['room', ...new Set(list.map(l => l[1]).filter(x => x === 'steel' || x === 'nylon'))].forEach(n => irs[n] || later('ir' + n, () => ir(n)));
    for (let v = 0; v < TAKES; v++) for (const [m, tone = 'clean'] of list) {
      if (tone === 'drum') later('drum' + m + '/' + v, () => hit(m, v));
      else if (typeof tone === 'number') later('key' + tone + '/' + m, () => key(tone, m));
      else { const s = (TONES[tone] || TONES.clean).s; later(s + m + '/' + v, () => note(s, m, v)); }
    }
  }

  // Start a source through nodes into dest. The last gain is only for choking. Nodes go when the sound ends.
  function play(s, nodes, dest, id, t, end, off = 0, extra = []) {
    const k = gain(1), all = [s, ...nodes, k], v = { s, k, t, end, extra }; all.reduce((a, b) => a.connect(b)).connect(dest);
    if (id !== undefined) { damp(held.get(id), t); held.set(id, v); }
    if (live.size > 96) damp([...live].find(u => !u.off), t);
    live.add(v); s.onended = () => { live.delete(v); if (held.get(id) === v) held.delete(id); [...all, ...extra].forEach(n => n.disconnect()); };
    s.start(t, off); s.stop(end); extra.forEach(n => n.stop && (n.start(t), n.stop(end))); return v;
  }
  function damp(v, t) { if (!v || v.off || v.t > t) return; v.off = true; v.k.gain.setTargetAtTime(0, t, .0025); v.s.stop(v.end = Math.min(v.end, t + .03)); }
  const source = b => { const s = ac.createBufferSource(); s.buffer = b; return s; };

  // o: gain, tone, vel, string (choke key), bus, pan, bend [[0..1, semitones]], vib, slide (semitones reached at the end), dead, pm, soft, har, rel (release seconds)
  function string(midi, t, len, o = {}) {
    if (!(midi > 11 && midi < 109)) return;
    const rb = o.tone === 'bass' && o.bus === 'band' && sample('bass', midi);
    if (rb) { ctx(); graph(); t = Math.max(t, ac.currentTime + .005); const g = gain(0), v = (o.gain ?? .5) * (.5 + .7 * (o.vel ?? .7)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .003); g.gain.setTargetAtTime(0, t + Math.max(.05, len), .03); play(rb, [biquad('lowpass', 3200), g], G.low, 'bass', t, t + len + .25); return; }
    ctx(); const tone = TONES[o.tone]?.s ? o.tone : o.drive ? 'lead' : 'clean', T = TONES[tone], s = source(take(T.s, midi)), c = channel(tone, o.bus, o.pan);
    t = Math.max(t, ac.currentTime + .005);
    const vel = clamp(o.vel ?? .7, 0, 1) * (o.soft ? .7 : 1), v = o.gain ?? .5, lv = (T.amp ? .55 : v) * (.5 + .7 * vel), g = gain(0), f = biquad('lowpass', 18000 * 2 ** (-3.2 * (1 - vel))), extra = [];
    if (o.dead) len = .03; if (o.pm) len = Math.min(len, .35);
    if (o.har) f.frequency.value = Math.min(6000, hz(midi) * 2.2);
    if (o.pm || o.dead) { f.frequency.setValueAtTime(o.dead ? 1400 : 2600, t); f.frequency.setTargetAtTime(420, t, .05); }
    // An amp flattens level, so for driven tones the caller's gain sets the volume after it.
    if (T.amp) c.post.gain.setTargetAtTime(v * T.lvl, t, .004);
    g.gain.setValueAtTime(o.soft ? 0 : lv, t); if (o.soft) g.gain.linearRampToValueAtTime(lv, t + .005);
    if (o.pm) g.gain.setTargetAtTime(0, t + .006, .075);
    const rel = (o.rel ?? .05) / 2.3; g.gain.setTargetAtTime(0, t + Math.max(len, .006), o.dead ? .012 : rel);
    if (o.bend) { s.detune.setValueAtTime(o.bend[0][1] * 100, t); o.bend.forEach(([x, semi]) => s.detune.linearRampToValueAtTime(semi * 100, t + .001 + x * len)); }
    if (o.slide) { s.detune.setValueAtTime(0, t + len * .6); s.detune.linearRampToValueAtTime(o.slide * 100, t + len); }
    if (o.vib) { const l = ac.createOscillator(), a = gain(0); l.frequency.value = 5.6; const top = o.bend ? Math.max(...o.bend.map(b => b[1])) : 0, v0 = t + (o.bend ? o.bend.find(b => b[1] === top)[0] * len : 0); a.gain.setValueAtTime(0, t); a.gain.setValueAtTime(0, v0); a.gain.linearRampToValueAtTime(o.vib * (o.bend ? 42 : 28), v0 + Math.min(.35, len / 2)); /* on a bend, vibrato starts once the bend is up */ l.connect(a).connect(s.detune); extra.push(l, a); }
    play(s, [f, g], c.inp, 's' + (o.bus || 'lead') + (o.string ?? [tone, midi, o.pan]), t, t + len + rel * 9, o.soft ? .012 : 0, extra);
  }
  const toneFor = p => p >= 32 && p <= 39 ? 'bass' : { 24: 'nylon', 25: 'steel', 26: 'jazz', 29: 'crunch', 30: 'lead', 31: 'lead', 130: 'rock', 131: 'stack' }[p] || 'clean';

  const band = () => typeof Band === 'undefined' ? null : Band;
  // Plain stand-ins, used only when band.js is missing.
  function plainDrum(sr, k) {
    const low = k < 37 || (k > 40 && k < 51 && ![42, 44, 46, 49].includes(k)), sn = k > 36 && k < 41, len = low ? .3 : sn ? .2 : k > 48 ? 1 : k === 46 ? .4 : .06, d = new Float32Array(Math.floor(sr * len)), f = k < 37 ? 48 : 60 + (k - 40) * 13; let p = 0, z = 0;
    for (let i = 0; i < d.length; i++) { const t = i / sr, e = Math.exp(-6 * t / len), r = rnd(); p += TAU * (low ? f * (1 + 2 * Math.exp(-t * 40)) : 185) / sr; d[i] = e * (low ? Math.sin(p) : (sn ? .5 * Math.sin(p) + .4 * r : .3 * (r - z))); z = r; }
    return { L: d, R: d };
  }
  function plainKey(sr, prog, m) {
    const f = hz(m), cyc = Math.round(f * .8), n = Math.round(cyc * sr / f), d = new Float32Array(n);
    for (let h = 1; h < 12 && h * f < sr * .4; h++) for (let i = 0; i < n; i++) d[i] += .3 / h ** 1.3 * Math.sin(TAU * h * cyc * i / n);
    return { data: d, sustain: true, loopStart: 0, loopEnd: n };
  }
  const hit = (k, v) => cached('drum' + k + '/' + v, () => { const r = (band()?.drum || plainDrum)(ac.sampleRate, k, v); return stereo(r.L, r.R); });
  const key = (prog, m) => cached('key' + prog + '/' + m, () => { const r = (band()?.key || plainKey)(ac.sampleRate, prog, m), b = stereo(r.data, r.data); if (r.sustain) b.loopAt = [r.loopStart / ac.sampleRate, r.loopEnd / ac.sampleRate]; return b; });
  function drum(k, t, v = .5) {
    ctx(); graph(); const R = recorded && rec.drum[k], n = R?.length || band()?.variants || 1, i = turn['d' + k] = ((turn['d' + k] ?? -1) + 1) % n, b = R ? R[i] : hit(k, i), s = source(b); t = Math.max(t, ac.currentTime + .003);
    const kick = k === 35 || k === 36, dest = kick ? G.low : G.dr ||= (() => { const h = biquad('highpass', 90); h.connect(G.band); h.connect(gain(.12)).connect(G.wet); if (beat) h.connect(gain(.32)).connect(big()); return h; })();
    if (k === 42 || k === 44) damp(held.get('hat'), t);
    play(s, [gain(v)], dest, k === 46 ? 'hat' : undefined, t, t + b.duration);
  }
  function keys(prog, midi, t, len, v = .5, pan) {
    const rk = prog < 8 ? sample('piano', midi) : prog === 16 ? sample('organ', midi) : null;
    if (rk) { ctx(); graph(); t = Math.max(t, ac.currentTime + .003); const g = gain(0), org = prog === 16, w = G.kb ||= (() => { const h = biquad('highpass', 170), p = biquad('peaking', 330, .7, -3); h.connect(p).connect(G.band); p.connect(gain(.2)).connect(G.wet); return h; })(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * (org ? .5 : .75), t + (org ? .012 : .002)); g.gain.setTargetAtTime(0, t + len, org ? .03 : .07); play(rk, [g], w, 'k' + midi, t, t + len + .5); return; }
    ctx(); const e = band()?.env?.(prog) || { a: .02, r: .25, gain: .3, cutoff: 1800 }, b = key(prog, midi), s = source(b), g = gain(0), lv = v * e.gain, c = channel('keys', 'band', pan); t = Math.max(t, ac.currentTime + .003);
    if (b.loopAt) { s.loop = true; [s.loopStart, s.loopEnd] = b.loopAt; }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lv, t + Math.max(.002, e.a)); g.gain.setTargetAtTime(0, t + Math.max(len, e.a + .001), e.r / 4);
    play(s, [biquad('lowpass', e.cutoff), g], c.inp, 'k' + [prog, midi, pan], t, t + Math.max(len, e.a) + e.r * 2);
  }
  // ---- recorded band, for backing tracks. Streamed the first time it is needed; anything that does not arrive is played by the synthesised band instead.
  // Drums: Virtuosity Drums (CC0). Bass: Karoryfer Samples. Piano and organ: VSCO 2 Community Edition (CC0), both by way of tonejs-instruments.
  const CDN = 'https://cdn.jsdelivr.net/gh/', KIT = CDN + 'sfzinstruments/virtuosity_drums@9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/mid/', INS = CDN + 'nbrosowsky/tonejs-instruments@622c2f1c32c8cfce4158ddc3eb26e518ddef37e5/samples/';
  const HITS = { 36: ['kick/mid_kick_snoff_vl3_rr1', 'kick/mid_kick_snoff_vl3_rr2'], 38: ['snare/mid_snare_center_vl10', 'snare/mid_snare_center_vl11'], 37: ['snare/mid_snare_crossstick_vl6', 'snare/mid_snare_crossstick_vl7'],
    42: ['hh/mid_hh_closed_vl2_rr1', 'hh/mid_hh_closed_vl2_rr2', 'hh/mid_hh_closed_vl3_rr1', 'hh/mid_hh_closed_vl3_rr2'], 44: ['hh/mid_hh_pedal_vl2_rr1', 'hh/mid_hh_pedal_vl2_rr2'], 46: ['hh/mid_hh_half_vl3_rr1'], 48: ['htom/mid_htom_center_vl10'], 45: ['ltom/mid_ltom_center_vl10'], 49: ['crash/mid_crash_crash_vl2_rr2'], 51: ['ride/mid_ride_ride_vl2_rr1', 'ride/mid_ride_ride_vl2_rr2'] };
  const PITCH = { bass: { 28: 'E1', 34: 'As1', 40: 'E2', 46: 'As2' }, piano: { 48: 'C3', 54: 'Fs3', 60: 'C4', 66: 'Fs4' }, organ: { 48: 'C3', 54: 'Fs3', 60: 'C4', 66: 'Fs4' } };
  const nearest = (list, midi) => list.reduce((a, x) => (Math.abs(x - midi) < Math.abs(a - midi) ? x : a));
  const rec = { drum: {}, bass: {}, piano: {}, organ: {} }, asked = {}; let recorded = false;
  const power = (ch, a, n) => { let e = 0, c = 0; ch.forEach(d => { for (let i = a; i < Math.min(d.length, a + n); i++) { e += d[i] * d[i]; c++; } }); return Math.sqrt(e / (c || 1)); };
  // Cut the silence in front, keep only what is needed, and match the level the mix was balanced for.
  function tidy(b, secs, win, want, mono) {
    const sr = b.sampleRate, src = [...Array(b.numberOfChannels).keys()].map(i => b.getChannelData(i)); let pk = 0, at = 0;
    src.forEach(d => { for (const v of d) if (Math.abs(v) > pk) pk = Math.abs(v); }); while (at < src[0].length && !src.some(d => Math.abs(d[at]) > pk * .06)) at++;
    at = Math.max(0, at - Math.round(sr * .002)); const n = Math.min(src[0].length - at, Math.round(secs * sr)), g = Math.min(want / (power(src, at, Math.round(win * sr)) || 1), 1.15 / (pk || 1)), fade = Math.min(n, Math.round(sr * .25)), o = new OfflineAudioContext(1, 1, sr).createBuffer(mono ? 1 : src.length, n, sr);
    for (let c = 0; c < o.numberOfChannels; c++) { const d = o.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (mono ? src.reduce((t, s) => t + s[at + i], 0) / src.length : src[c][at + i]) * g * Math.min(1, (n - i) / fade); }
    return o;
  }
  const fetched = async url => { const r = await fetch(url, { referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(r.status); return new OfflineAudioContext(2, 1, 48000).decodeAudioData(await r.arrayBuffer()); };
  // drums: note numbers. sets: { bass: [notes], piano: [notes] }. Only the recordings nearest those notes are fetched. Resolves once all have arrived or failed.
  function loadBand(drums, sets) {
    const get = (k, fn) => (asked[k] ||= fn().catch(() => { delete asked[k]; }));
    return Promise.all([...drums.flatMap(k => (HITS[k] || []).map((f, i) => get(f, async () => { const ref = (band()?.drum || plainDrum)(48000, k, 0), long = k === 49 ? 4 : k === 51 ? 2.6 : 1.4, b = tidy(await fetched(KIT + f + '.flac'), long, .12, power([ref.L, ref.R], 0, 5760)); (rec.drum[k] ||= []).push(b); }))),
      ...Object.entries(sets).flatMap(([s, notes]) => [...new Set(notes.map(m => nearest(Object.keys(PITCH[s]).map(Number), m)))].map(m => [m, PITCH[s][m]]).map(([m, n]) => get(s + n, async () => { rec[s][m] = tidy(await fetched(INS + s.replace('bass', 'bass-electric') + '/' + n + '.mp3'), 5, s === 'bass' ? .35 : .6, s === 'bass' ? .13 : .15, s === 'bass'); })))]);
  }
  // Nearest recording of a note, moved to pitch by at most a few frets.
  function sample(set, midi) {
    const have = Object.keys(rec[set]).map(Number); if (!recorded || !have.length) return null;
    const n = nearest(have, midi); if (Math.abs(n - midi) > 4) return null;
    const s = source(rec[set][n]); s.playbackRate.value = 2 ** ((midi - n) / 12); return s;
  }
  const useRecorded = v => { recorded = v; };
  const pad = (midi, t, len, v = .05) => keys(89, midi, t, len, v * 10);

  // Fade the whole mix in 20 ms and drop it, with its echoes. The next note gets a fresh one.
  function hush() {
    if (!G) return; const now = ac.currentTime, { sum, fb, loops, lfo = [] } = G; G = null;
    sum.gain.setValueAtTime(1, now); sum.gain.linearRampToValueAtTime(0, now + .02); setTimeout(() => { sum.disconnect(); fb.disconnect(); loops.forEach(f => f.disconnect()); lfo.forEach(l => l.stop()); }, 150);
    live.forEach(v => { try { v.s.stop(now + .03); v.extra.forEach(n => n.stop?.(now + .03)); if (v.t > now + .03) { v.s.disconnect(); v.k.disconnect(); } } catch {} }); live.clear(); held.clear();
  }
  return { arena, ctx, string, toneFor, warm, drum, pad, keys, hush, loadBand, useRecorded };
})();
