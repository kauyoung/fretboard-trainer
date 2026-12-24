// Drum kit and keyboards rendered to plain Float32Arrays: modal partials, filtered noise and seamless wavetable loops. No Web Audio in here.
const Band = (() => {
  const TAU = Math.PI * 2, variants = 3, N = 2048;
  const SIN = Float64Array.from({ length: N }, (_, i) => Math.sin(TAU * i / N));
  const hz = m => 440 * 2 ** ((m - 69) / 12), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  // Seeded noise in -1..1
  function rng(seed) { let s = Math.imul(seed + 1, 2654435761) | 0 || 1; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s / 2147483648; }; for (let i = 0; i < 8; i++) r(); return r; }
  function noise(n, r) { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = r(); return o; }
  // In-place biquad. wrap: settle on the end of a loop first so the output is periodic too.
  function filt(x, sr, type, f, q = .7, wrap) {
    const w = TAU * Math.min(f, sr * .45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    const b0 = (type === 'lp' ? (1 - c) / 2 : type === 'hp' ? (1 + c) / 2 : al) / a0, b1 = (type === 'lp' ? 1 - c : type === 'hp' ? -1 - c : 0) / a0, b2 = type === 'bp' ? -b0 : b0;
    const a1 = -2 * c / a0, a2 = (1 - al) / a0; let z1 = 0, z2 = 0;
    for (let i = wrap ? Math.max(0, x.length - 9000) : x.length; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; }
    for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; }
    return x;
  }
  // One ringing partial, added to L and (panned) R. t is the time to fall 60 dB.
  function mode(L, R, sr, f, gl, gr, t, ph = 0) {
    if (f > sr * .45) return;
    const w = TAU * f / sr, r = 10 ** (-3 / (t * sr)), c = 2 * r * Math.cos(w), d = r * r, n = Math.min(L.length, Math.ceil(t * sr * 1.35));
    let a = Math.sin(ph - w) / r, b = Math.sin(ph - 2 * w) / d;
    if (R) for (let i = 0; i < n; i++) { const y = c * a - d * b; b = a; a = y; L[i] += gl * y; R[i] += gr * y; }
    else for (let i = 0; i < n; i++) { const y = c * a - d * b; b = a; a = y; L[i] += gl * y; }
  }
  // Short ramp in, cosine fade out over the last part.
  function edges(o, sr, inS, outFrac) {
    const n = o.length, a = Math.max(4, Math.round(inS * sr)), z = Math.floor(n * outFrac);
    for (let i = 0; i < a; i++) o[i] *= .5 - .5 * Math.cos(Math.PI * i / a);
    for (let i = 0; i < z; i++) o[n - 1 - i] *= .5 - .5 * Math.cos(Math.PI * i / z);
  }

  // ---- drums
  const PEAK = { 35: .9, 36: .9, 37: .5, 38: .8, 39: .6, 40: .8, 42: .3, 44: .24, 46: .36, 49: .5, 57: .5, 55: .42, 52: .48, 51: .36, 53: .4, 59: .36, 54: .3, 56: .4, 58: .34, 69: .24, 70: .22, 75: .4, 76: .42, 77: .42, 80: .25, 81: .25 };
  const TOM = { 41: [74, .42], 43: [90, .3], 45: [110, .14], 47: [132, -.04], 48: [158, -.2], 50: [188, -.34], 60: [400, -.2], 61: [300, -.1], 62: [270, .15], 63: [250, .2], 64: [185, .25], 65: [330, -.25], 66: [240, -.1] };
  // Struck blocks and bars: partials [Hz, level, t60], pan, stick noise level.
  const BAR = {
    37: [[[455, .5, .07], [1090, .8, .06], [1730, 1, .05], [2680, .6, .035], [4300, .3, .02]], 0, .5],
    56: [[[562, .8, .3], [845, 1, .36], [1690, .3, .16], [2535, .28, .12], [3380, .12, .09], [4225, .14, .07]], .18, .15],
    75: [[[2480, 1, .11], [5150, .15, .04]], .2, .1], 76: [[[940, 1, .1], [2390, .4, .05], [4100, .15, .03]], .22, .25], 77: [[[640, 1, .13], [1660, .4, .06], [2900, .15, .03]], -.22, .25],
    67: [[[910, 1, .5], [2470, .5, .3], [4600, .2, .15]], .25, .1], 68: [[[660, 1, .55], [1800, .5, .3], [3400, .2, .15]], .15, .1],
    80: [[[5100, 1, .12], [7350, .6, .1], [11200, .4, .08]], -.3, .1], 81: [[[5100, 1, 1.6], [7350, .6, 1.2], [11200, .4, .7]], -.3, .1],
  };
  // frequency scale, length, brightness, pan, low mode, mode count
  const CRASH = { 49: [1, 2.5, 1, -.3, 320, 44], 57: [.88, 2.8, .9, .3, 280, 44], 55: [1.45, 1.1, 1.15, -.15, 520, 34], 52: [.72, 1.5, .85, .35, 260, 44] };

  function drum(sr, key, variant = 0) {
    const v = ((variant | 0) % variants + variants) % variants, r = rng(key * 131 + v * 7919 + 17), hum = d => 1 + d * r();
    const buf = s => { const n = Math.ceil(s * sr); return [new Float32Array(n), new Float32Array(n)]; };
    let L, R, fade = .3, ramp = .0002;
    // filtered noise burst: bands [[type, f, q]...], env(t), gains
    const burst = (secs, bands, env, gl, gr, at = 0) => {
      const x = noise(Math.min(L.length, Math.ceil(secs * sr)), r); bands.forEach(b => filt(x, sr, ...b));
      const o = Math.round(at * sr), m = Math.min(x.length, L.length - o);
      // envelope is evaluated every 16 samples and interpolated
      let e0 = env(0);
      for (let i = 0; i < m; i += 16) { const e1 = env((i + 16) / sr), k = (e1 - e0) / 16; for (let j = 0, z = Math.min(16, m - i); j < z; j++) { const y = x[i + j] * (e0 + k * j); L[o + i + j] += y * gl; R[o + i + j] += y * gr; } e0 = e1; }
    };
    const ex = (...p) => t => { let y = 0; for (let i = 0; i < p.length; i += 2) y += p[i] * Math.exp(-t / p[i + 1]); return y; };
    // Drum head: sine whose pitch falls from f(1+drop) to f
    const skin = (f, drop, dt, a, tau, gl, gr, snap = 0) => {
      let ph = 0; const ed = Math.exp(-1 / (dt * sr)), es = Math.exp(-1 / (.0035 * sr)), ea = Math.exp(-1 / (tau * sr)); let d = drop, s = snap, e = a;
      for (let i = 0; i < L.length; i++) { const y = Math.sin(ph) * e; ph += TAU * f * (1 + d + s) / sr; d *= ed; s *= es; e *= ea; L[i] += y * gl; R[i] += y * gr; }
    };
    const both = (f, a, t, pan = 0) => mode(L, R, sr, f, a * (1 - pan), a * (1 + pan), t);

    if (key === 35 || key === 36) {
      [L, R] = buf(.42); const f = (key === 35 ? 46 : 51) * hum(.012), tau = (key === 35 ? .08 : .066) * hum(.06);
      skin(f, 2.3, .021, 1, tau, 1, 1, 5);
      for (let i = 0; i < L.length; i++) L[i] = R[i] = Math.tanh(L[i] * 1.5) / 1.5;
      const c = (key === 35 ? .75 : 1) * hum(.15);
      burst(.03, [['hp', 1500], ['lp', 6500]], ex(1.3 * c, .004), 1, 1);
      both(3150 * hum(.05), .16 * c, .022); both(1350 * hum(.05), .12 * c, .025);
      ramp = .0004;
    } else if (key === 38 || key === 40) {
      [L, R] = buf(key === 38 ? .42 : .34); const f = (key === 38 ? 186 : 212) * hum(.012), d = hum(.07);
      skin(f, .35, .011, .66, .046 * d, 1, 1); skin(f * 1.72, .18, .008, .36 * hum(.15), .032 * d, 1, 1);
      if (key === 40) both(f * 4.7, .12, .09);
      burst(.4, [['hp', 1900], ['lp', 8200]], ex(1.25, .022, .55 * hum(.12), .078 * d), 1, 1);
      burst(.4, [['bp', 4300 * hum(.05), .9]], ex(.5, .05 * d), 1, 1);
      burst(.02, [['hp', 900]], ex(.6 * hum(.2), .0018), 1, 1);
    } else if (key === 39) {
      [L, R] = buf(.36); let at = 0;
      for (let i = 0; i < 4; i++) { const p = .16 * r(), last = i === 3; burst(last ? .34 : .03, [['hp', 750], ['bp', 1250 * hum(.12), .8], ['lp', 7000]], last ? ex(1, .012, .5, .055) : ex(.85, .0045), 1 - p, 1 + p, at); at += .0095 * hum(.2); }
    } else if (key === 42 || key === 44 || key === 46) {
      const open = key === 46, ped = key === 44, tau = (open ? .26 : ped ? .02 : .028) * hum(.1); [L, R] = buf(open ? 1.15 : .19);
      const kf = rng(4242), sc = hum(.012) * (ped ? .92 : 1);
      for (let i = 0; i < 26; i++) { const f = 3300 * 3.9 ** ((i + .45 * kf()) / 26) * sc, a = (f < 5000 ? .045 : .08) * hum(.35), p = -.12 + .4 * kf(); mode(L, R, sr, f, a * (1 - p), a * (1 + p), 6.9 * tau * (1.25 - i / 45) * hum(.12), r() * 3); }
      const e = open ? ex(.5, .012, .55, tau) : ped ? t => .7 * Math.exp(-t / tau) * (1 - .8 * Math.exp(-t / .003)) : ex(.8, .006, .45, tau);
      const secs = open ? 1.15 : .19, b = [['hp', ped ? 5600 : 6800], ['hp', 5200]];
      burst(secs, b, e, .95, .7); burst(secs, b, e, .35, -.35);
      if (!open) burst(.01, [['bp', 3600, 1]], ex(.3, .0015), 1, .8);
    } else if (CRASH[key]) {
      const [sc, len, br, pan, lo, cnt] = CRASH[key], china = key === 52, k = len / 2.5 * hum(.05), kf = rng(key * 31), h = hum(.008); [L, R] = buf(len);
      for (let i = 0; i < cnt; i++) { const f = lo * (china ? 24 : 30) ** ((i + .5 * kf()) / cnt) * h, p = pan * .5 + .55 * kf(), a = .045 * hum(.4) * (f < 700 ? .5 : 1); mode(L, R, sr, f, a * (1 - p), a * (1 + p), clamp(5200 / (f + 900), .4, 3) * k * 1.15, r() * 3); }
      // the highs go first, the mids bloom a little late and hang on
      const top = ex(.95 * br, .035, .5 * br, .2 * k), mid = ex(.35, .05, .42, .42 * k), low = t => .5 * Math.exp(-t / (.62 * k)) * (1 - .75 * Math.exp(-t / .02));
      for (const s of [1, -1]) {
        const gl = s > 0 ? 1 - pan * .5 : .55, gr = s > 0 ? 1 + pan * .5 : -.55;
        burst(Math.min(len, 1.5 * k), [['hp', 7800 * Math.min(1.2, sc)]], top, gl, gr);
        burst(len, [['bp', 5200 * sc, .7]], mid, gl, gr); burst(len, [['bp', 2300 * sc, china ? .9 : .6]], low, gl, gr);
      }
      if (china) { let p = 0; const w = TAU * 47 / sr; for (let i = 0; i < L.length; i++) { const m = 1 - .3 * Math.exp(-i / sr / .25) * (1 + Math.sin(p)); p += w; L[i] *= m; R[i] *= m; } }
      ramp = .0008; fade = .4;
    } else if (key === 51 || key === 53 || key === 59) {
      const bell = key === 53, sc = (key === 59 ? 1.13 : 1) * hum(.006), pan = .22, kf = rng(key + 900); [L, R] = buf(bell ? 1.9 : 2);
      const ping = bell ? [[742, .6, 1.3], [1185, .5, 1.5], [1874, .9, 1.4], [2710, .7, 1.1], [3890, .6, .8], [5230, .4, .5], [7100, .25, .3]] : [[612, .1, 1], [1420, .16, .9], [2870, .5, .55], [3640, .75, .6], [4710, .6, .45], [6130, .5, .32], [8350, .35, .2]];
      ping.forEach(([f, a, t]) => both(f * sc, a * .3 * hum(.18), t * hum(.08), pan + .15 * kf()));
      for (let i = 0; i < 26; i++) { const f = 900 * 11 ** ((i + .5 * kf()) / 26) * sc, a = (bell ? .012 : .022) * hum(.4), p = pan + .5 * kf(); mode(L, R, sr, f, a * (1 - p), a * (1 + p), clamp(4200 / f, .5, 2), r() * 3); }
      const wash = t => (bell ? .06 : .13) * (1 - .8 * Math.exp(-t / .03)) * Math.exp(-t / .48);
      burst(2, [['bp', 5600 * sc, .6]], wash, .8, 1.15); burst(2, [['bp', 7200 * sc, .6]], wash, .5, -.5);
      burst(.02, [['hp', 3500]], ex(.55 * hum(.2), .0022), .85, 1.1);
    } else if (TOM[key]) {
      const hand = key >= 60, [f0, pan] = TOM[key], f = f0 * hum(.01), len = hand ? .35 : clamp(62 / f0, .42, .8), tau = (hand ? .055 : len * .2) * hum(.06), gl = 1 - pan * .7, gr = 1 + pan * .7; [L, R] = buf(len);
      skin(f, hand ? .12 : .42, .022, 1, tau, gl, gr); skin(f * 1.59, .2, .015, .32 * hum(.2), tau * .55, gl * (1 + .15), gr * .85); skin(f * 2.14, .12, .01, .18 * hum(.2), tau * .4, gl * .85, gr * 1.15);
      burst(.05, [['hp', 1100], ['lp', 5500]], ex(1.2 * hum(.2), .005), gl, gr); burst(.12, [['bp', f * 4, .8]], ex(.22, .02), gl, gr);
      ramp = .0004;
    } else if (key === 54) {
      [L, R] = buf(.34); const kf = rng(54), e = t => .55 * Math.exp(-t / .014) + .3 * Math.exp(-t / .055), h = hum(.01);
      for (let i = 0; i < 18; i++) { const f = 4800 * 2.7 ** ((i + .6 * kf()) / 18) * h, p = .15 + .4 * kf(), a = .07 * hum(.4); mode(L, R, sr, f, a * (1 - p), a * (1 + p), .28 * hum(.3), r() * 3); }
      for (const [at, g] of [[0, 1], [.017 * hum(.2), .5], [.034 * hum(.2), .28]]) burst(.3, [['hp', 6200]], t => e(t) * g, .9, 1.1, at);
    } else if (key === 69 || key === 70) {
      const cab = key === 69, at = (cab ? .012 : .007) * hum(.15), d = (cab ? .032 : .02) * hum(.12); [L, R] = buf(cab ? .26 : .17);
      const e = t => (t < at ? (t / at) ** 1.5 : Math.exp(-(t - at) / d)); burst(1, [['hp', cab ? 4600 : 5400], ['bp', cab ? 7000 : 8200, .7]], e, .85, 1.15); burst(1, [['hp', 6500]], e, .25, -.25); ramp = .001;
    } else if (key === 58) {
      [L, R] = buf(.95); both(2550, .1, .5); let t = 0;
      for (let i = 0; i < 24; i++) { burst(.02, [['bp', 2550 * hum(.03), 3]], ex(1, .004), .8 * .9 ** i, .9 ** i, t); t += .031 * hum(.12); }
    } else {
      const [ps, pan, nz] = BAR[key] || [[[780, 1, .08], [2100, .5, .05], [3900, .2, .03]], 0, .3], long = Math.max(...ps.map(p => p[2])), h = hum(.008); [L, R] = buf(long * 1.3 + .03);
      ps.forEach(([f, a, t]) => both(f * h, a * hum(.1), t * hum(.08), pan)); burst(.02, [['bp', clamp(ps[0][0] * 3, 1500, 7000), .7]], ex(nz * 2 * hum(.2), .002), 1 - pan, 1 + pan);
    }
    edges(L, sr, ramp, fade); edges(R, sr, ramp, fade);
    let pk = 0; for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
    const g = (PEAK[key] ?? (TOM[key] ? .72 : .4)) * (1 - .035 * (1 + r())) / pk;
    for (let i = 0; i < L.length; i++) { L[i] *= g; R[i] *= g; }
    return { L, R };
  }

  // ---- keys
  const RMS = .15;
  // Thin the bottom so chords stay out of the way of the guitar.
  const lean = (fr, c = 170) => fr / Math.sqrt(fr * fr + c * c);
  const level = f => clamp((f / 262) ** .15, .78, 1) * clamp((523 / f) ** .2, .7, 1);
  function normal(o, from, to, f) {
    let s = 0, pk = 0; for (let i = from; i < to; i++) s += o[i] * o[i]; for (let i = 0; i < o.length; i++) pk = Math.max(pk, Math.abs(o[i]));
    const g = Math.min(RMS * level(f) / Math.sqrt(s / (to - from) + 1e-20), .95 / (pk + 1e-9)); for (let i = 0; i < o.length; i++) o[i] *= g; return o;
  }

  // Struck and plucked. strings: B stiffness, fc brightness Hz, pos strike point, t60 at middle C, hi how much faster upper partials die, det cents between paired strings.
  const STR = {
    0: { B: 4e-4, fc: 1500, pos: .12, t: 5, hi: .28, det: .5, two: 1, hit: .1, atk: .0022 }, 1: { B: 4e-4, fc: 2500, pos: .12, t: 4.6, hi: .25, det: .5, two: 1, hit: .14, atk: .0015 },
    2: { B: 2e-4, fc: 1900, pos: .15, t: 4, hi: .25, det: .8, hit: .08, atk: .0015 }, 3: { B: 4e-4, fc: 2100, pos: .12, t: 4, hi: .28, det: 7, two: 1, hit: .13, atk: .0015 },
    6: { B: 5e-5, fc: 5200, pos: .16, t: 2.6, hi: .1, hit: .1, atk: .0006 }, 7: { B: 1e-4, fc: 3400, pos: .3, t: 1.7, hi: .16, hit: .1, atk: .0007 },
    15: { B: 1e-4, fc: 3400, pos: .13, t: 2.6, hi: .2, det: 5, hit: .1, atk: .0008 }, 45: { B: 8e-5, fc: 1500, pos: .22, t: .55, hi: .5, hit: .08, atk: .0018 }, 46: { B: 5e-5, fc: 1500, pos: .38, t: 2.8, hi: .4, hit: .04, atk: .0015 },
    55: { B: 0, fc: 2600, pos: .19, t: .9, hi: .1, det: 6, hit: .1, atk: .004 },
    104: { B: 3e-5, fc: 5200, pos: .09, t: 2.8, hi: .1, det: 3, hit: .08, atk: .0008 }, 105: { B: 8e-5, fc: 3600, pos: .1, t: .9, hi: .16, hit: .16, atk: .0006 },
    106: { B: 5e-5, fc: 3600, pos: .11, t: .7, hi: .14, hit: .25, atk: .0006 }, 107: { B: 6e-5, fc: 2600, pos: .13, t: 1.9, hi: .3, hit: .08, atk: .0008 },
    24: { B: 6e-5, fc: 2200, pos: .2, t: 2.2, hi: .3, hit: .06, atk: .001 }, 32: { B: 1e-4, fc: 900, pos: .2, t: 2.5, hi: .4, hit: .05, atk: .002 },
  };
  // bars, tines and bells: [ratio, level, t60 at middle C]
  const TINE = {
    4: { p: [[1, 1, 3.6], [2, .22, 2.2], [3, .13, 1.4], [4, .04, .9], [7.1, .14, .28], [16.4, .05, .1]], hit: .06, atk: .0016 },
    5: { p: [[1, 1, 3.4], [1.0006, .3, 3], [2, .12, 2], [3, .1, 1.6], [5, .05, .8], [13.99, .14, .55], [15.01, .06, .3]], hit: .02, atk: .0012 },
    8: { p: [[1, 1, 2], [3.02, .12, .9], [5.1, .1, .5], [9.2, .05, .2]], hit: .06, atk: .0012 }, 9: { p: [[1, 1, 2.6], [2.76, .35, 1.4], [5.4, .22, .7], [8.93, .1, .3]], hit: .04, atk: .0006 },
    10: { p: [[1, 1, 2.2], [2.01, .1, 1.4], [5.3, .22, .5], [6.7, .08, .35]], hit: .08, atk: .0008 }, 11: { p: [[1, 1, 4.5], [3.98, .2, 1.4], [9.9, .06, .35]], hit: .03, atk: .0016, trem: [5.2, .28] },
    12: { p: [[1, 1, .8], [3.93, .22, .25], [9.2, .08, .08]], hit: .09, atk: .0014 }, 13: { p: [[1, 1, .45], [3, .4, .22], [6.1, .2, .1]], hit: .12, atk: .0007 },
    14: { p: [[1, .55, 4], [2, 1, 3.6], [3, .75, 2.8], [4.17, .5, 2.2], [5.43, .35, 1.5], [6.8, .2, 1]], hit: .05, atk: .001 },
    47: { p: [[1, 1, 1.4], [1.5, .55, 1], [1.98, .35, .8], [2.44, .2, .5]], hit: .12, atk: .002 },
    108: { p: [[1, 1, 1.3], [5.42, .16, .2], [6.3, .07, .12]], hit: .1, atk: .001 }, 112: { p: [[1, 1, 1.6], [2.4, .5, 1], [4.1, .3, .5], [6.2, .15, .3]], hit: .08, atk: .0007 }, 115: { p: [[1, 1, .3], [2.6, .4, .15], [4.4, .15, .08]], hit: .2, atk: .0008 },
  };
  const strOf = p => STR[p] ? p : p < 32 ? 24 : p < 40 ? 32 : 107, tineOf = p => TINE[p] ? p : p < 115 ? 112 : 115;

  function struck(sr, prog, midi) {
    const f = hz(midi), r = rng(prog * 211 + midi), top = Math.min(sr * .42, 14000), kt = clamp((262 / f) ** .45, .35, 1.7), bar = TINE[prog] || (prog >= 112 && TINE[tineOf(prog)]);
    const S = bar || STR[strOf(prog)], ps = [];
    if (bar) bar.p.forEach(([q, a, t]) => ps.push([f * q, a * (q > 1.5 ? clamp((900 / f) ** .25, .5, 1.2) : 1), t * kt]));
    else {
      const fc = S.fc * (f / 262) ** .35, B = S.B * clamp((f / 262) ** 1.2, .3, 8);
      for (let n = 1; n < 44; n++) {
        const fr = f * n * Math.sqrt((1 + B * n * n) / (1 + B)), a = (Math.abs(Math.sin(Math.PI * n * S.pos)) + .06) / n ** .55 * Math.exp(-fr / fc) * (1 + .15 * r()); if (fr > top) break;
        const t = S.t * kt / (1 + S.hi * (n - 1)); if (n > 1 && a < 4e-4) continue;
        const c = 2 ** ((S.det || 0) / 2400);
        if (S.two && n < 14) { ps.push([fr * c, a * .72, t * .42]); ps.push([fr / c, a * .3, t * 1.25]); }
        else if (S.det) { ps.push([fr * c, a * .55, t]); ps.push([fr / c, a * .45, t]); }
        else ps.push([fr, a, t]);
      }
    }
    const long = Math.max(...ps.map(p => p[2])), n = Math.ceil(sr * clamp(long * .9, .25, 3.6)), o = new Float32Array(n); let sum = 0;
    ps.forEach(([fr, a, t]) => { if (fr > top) return; a *= lean(fr, bar ? 110 : 170); sum += a * a; mode(o, null, sr, fr, a, 0, t); });
    if (S.trem) { const [rate, d] = S.trem; for (let i = 0; i < n; i++) o[i] *= 1 - d * (.5 - .5 * SIN[(i * rate / sr * N + N / 4 & N - 1)]); }
    // felt, pick or mallet knock
    const x = filt(filt(noise(Math.ceil(sr * .05), r), sr, 'hp', 350), sr, 'lp', clamp((S.fc || 1800) * 1.3, 1500, 6000)), g = S.hit * 4 * Math.sqrt(sum);
    for (let i = 0; i < x.length && i < n; i++) o[i] += x[i] * g * Math.exp(-i / sr / .006);
    edges(o, sr, S.atk, .3);
    return { data: normal(o, 0, Math.min(n, Math.round(sr * .3)), f), sustain: false, loopStart: 0, loopEnd: n };
  }

  const peak = (fr, c, w) => 1 / (1 + ((fr - c) / w) ** 2), roll = (fr, c, k) => 1 / (1 + (fr / c) ** k);
  const bars = (...d) => { const m = [1, 3, 2, 4, 6, 8, 10, 12, 16]; return h => { const i = m.indexOf(h); return i < 0 ? 0 : d[i] / 8; }; };
  const vow = (...p) => (h, fr) => { let y = .02; for (let i = 0; i < p.length; i += 3) y += p[i + 2] * peak(fr, p[i], p[i + 1]); return y / h ** .5 * roll(fr, 4500, 3); };
  const saw = (c, k = 2, s = 1) => (h, fr) => roll(fr, c, k) / h ** s, odd = (ev, c, k = 3) => (h, fr) => (h & 1 ? 1 : ev) * roll(fr, c, k) / h ** .8;
  // Sustained voices. amp(h, Hz); v unison voices; ch drift in cents; vib [Hz, cents, tremolo]; flat evens out the level the beating voices leave, trem is put back after; mv slow brightness movement; hi Hz above which partials arrive late; sw their rise time;
  // air [Hz, q, level, onset]; cut low thinning; sub: table spans two cycles; perc: organ percussion; A onset seconds.
  const bow = { flat: 1, v: 3, ch: 5, vib: [5.4, 5, .03], mv: .2, hi: 1800, sw: .12, air: [3200, .6, .035, 1], cut: 200, A: .2 };
  const ens = { flat: 1, v: 3, ch: 9, vib: [5.1, 3, .02], mv: .2, hi: 1600, sw: .2, air: [4000, .5, .03, .5], cut: 230, A: .25 };
  const brs = { v: 1, ch: 2, vib: [5, 4, .03], mv: .2, hi: 900, sw: .06, air: [1800, .8, .012, 2], cut: 170, A: .16 };
  const red = { v: 1, ch: 2, vib: [5.2, 7, .05], mv: .2, hi: 1500, sw: .04, air: [3500, .7, .03, 3], cut: 160, A: .16 };
  const flt = { v: 1, ch: 2, vib: [5, 7, .1], mv: .3, hi: 1500, sw: .08, air: [2600, .7, .07, 4], cut: 120, A: .2 };
  const led = { v: 2, ch: 5, vib: [5.5, 4, 0], mv: .25, hi: 2000, sw: .015, cut: 150, A: .05 };
  const pd = { flat: 1, v: 3, ch: 9, vib: [.8, 2, .06], mv: .25, hi: 900, sw: .3, cut: 300, A: .35 };
  const org = { v: 1, ch: 0, vib: [6.4, 5, .1], mv: .15, hi: 1200, sw: .002, sub: 1, cut: 150, A: .03, click: .5 };
  const strs = (...f) => (h, fr) => saw(2800, 2.4, .85)(h, fr) * (.55 + f.reduce((s, c) => s + peak(fr, c, c * .22), 0));
  const SUS = {
    16: { ...org, amp: bars(2.5, 3, 8, 6, 2.5, 3, 1, 1, 1.5) }, 17: { ...org, amp: bars(2, 3, 8, 4, 0, 1.5, 0, 0, 0), perc: 6, A: .3 }, 18: { ...org, amp: bars(3, 5, 8, 7, 5, 5, 3, 3, 4), vib: [6.8, 8, .16] },
    19: { ...org, v: 2, ch: 3, vib: [.8, 1, .02], amp: h => ({ 1: .2, 2: 1, 4: .8, 6: .3, 8: .55, 12: .28, 16: .35, 24: .15, 32: .12 }[h] || 0), air: [3000, .6, .02, 3], A: .1 },
    20: { v: 2, ch: 4, vib: [4.5, 1, .04], mv: .15, hi: 1500, sw: .05, cut: 180, A: .1, amp: odd(.7, 2400) }, 21: { v: 3, ch: 8, vib: [5.6, 1, .06], mv: .2, hi: 1800, sw: .04, cut: 220, A: .1, amp: odd(.75, 3200) },
    22: { ...red, vib: [5.4, 7, .14], amp: odd(.55, 3000) }, 23: { v: 2, ch: 7, vib: [5.6, 1, .06], mv: .25, hi: 1500, sw: .04, cut: 220, A: .1, amp: odd(.6, 2600) },
    40: { ...bow, v: 2, amp: strs(480, 1050, 2900) }, 41: { ...bow, v: 2, amp: strs(380, 900, 2100) }, 42: { ...bow, v: 2, amp: strs(300, 700, 1600) }, 43: { ...bow, v: 2, amp: strs(200, 500, 1200) }, 44: { ...bow, trem: .1, vib: [6.5, 5, 0], amp: strs(480, 1050, 2900) },
    48: { ...ens, amp: strs(450, 1000, 2600) }, 49: { ...ens, sw: .24, amp: strs(420, 950, 2000) }, 50: { ...ens, ch: 10, air: 0, amp: saw(2600, 2.2) }, 51: { ...ens, ch: 12, air: 0, mv: .25, amp: saw(1900, 2) },
    52: { ...ens, vib: [5, 6, .03], hi: 1700, air: [2600, .5, .06, .6], amp: vow(700, 130, 1, 1120, 140, .7, 2600, 250, .22) }, 53: { ...ens, vib: [5, 6, .03], hi: 900, air: [2200, .5, .06, .6], amp: vow(390, 130, 1, 860, 140, .35, 2400, 250, .08) }, 54: { ...ens, ch: 8, air: 0, amp: vow(600, 160, 1, 1000, 180, .6, 2500, 300, .2) },
    56: { ...brs, amp: (h, fr) => (.35 + peak(fr, 1200, 700)) * roll(fr, 3600, 3) / h ** .35 }, 57: { ...brs, amp: (h, fr) => (.35 + peak(fr, 600, 450)) * roll(fr, 2300, 3) / h ** .4 }, 58: { ...brs, vib: [5, 2, .02], amp: (h, fr) => roll(fr, 800, 2.6) / h ** .5 },
    59: { ...brs, amp: (h, fr) => (.2 + peak(fr, 1600, 500) + .5 * peak(fr, 2700, 500)) * roll(fr, 4000, 3) / h ** .4 }, 60: { ...brs, vib: [5, 2, .02], sw: .08, amp: (h, fr) => (.4 + peak(fr, 420, 250)) * roll(fr, 1400, 2.6) / h ** .5 },
    61: { ...brs, v: 3, ch: 6, amp: (h, fr) => (.35 + peak(fr, 1000, 700)) * roll(fr, 3200, 3) / h ** .45 }, 62: { ...brs, v: 3, ch: 7, air: 0, amp: saw(2600, 2.4) }, 63: { ...brs, v: 3, ch: 9, sw: .1, air: 0, amp: saw(1700, 2.2) },
    64: { ...red, amp: (h, fr) => (.4 + peak(fr, 1250, 500)) * roll(fr, 3400, 3) / h ** .6 }, 65: { ...red, amp: (h, fr) => (.4 + peak(fr, 900, 450)) * roll(fr, 3000, 3) / h ** .6 }, 66: { ...red, amp: (h, fr) => (.45 + peak(fr, 650, 350)) * roll(fr, 2600, 2.8) / h ** .6 }, 67: { ...red, amp: (h, fr) => (.45 + peak(fr, 420, 300)) * roll(fr, 2200, 2.8) / h ** .6 },
    68: { ...red, amp: (h, fr) => (.2 + peak(fr, 1100, 350) + .5 * peak(fr, 2800, 500)) * roll(fr, 4200, 3) / h ** .3 }, 69: { ...red, amp: (h, fr) => (.25 + peak(fr, 900, 350)) * roll(fr, 2800, 3) / h ** .4 }, 70: { ...red, vib: [5, 3, .03], amp: (h, fr) => (.25 + peak(fr, 480, 200)) * roll(fr, 1900, 2.6) / h ** .3 }, 71: { ...red, vib: [4.8, 2, .03], amp: odd(.12, 2200) },
    72: { ...flt, amp: h => [0, 1, .3, .1, .03][h] || 0 }, 73: { ...flt, amp: h => [0, 1, .55, .28, .1, .06, .03][h] || 0 }, 74: { ...flt, vib: [4.8, 4, .05], amp: h => [0, 1, .1, .16, .03, .04][h] || 0 }, 75: { ...flt, air: [2200, .6, .16, 5], amp: h => [0, 1, .3, .16, .05][h] || 0 },
    76: { ...flt, air: [1500, .7, .2, 4], amp: h => [0, 1, .06, .12, .02][h] || 0 }, 77: { ...flt, vib: [4.4, 16, .14], air: [2400, .6, .15, 6], amp: h => [0, 1, .5, .3, .12, .06][h] || 0 }, 78: { ...flt, vib: [5.4, 9, .05], air: [4000, .8, .03, 1], amp: h => [0, 1, .04, .01][h] || 0 }, 79: { ...flt, amp: h => [0, 1, .03, .12, .01, .03][h] || 0 },
    80: { ...led, amp: odd(0, 4200) }, 81: { ...led, amp: saw(4600, 2.5) }, 82: { ...led, amp: odd(.15, 2500), air: [3000, .6, .04, 2] }, 83: { ...led, amp: odd(.4, 3600), air: [2800, .7, .06, 3] }, 84: { ...led, ch: 8, mv: .4, amp: (h, fr) => (.4 + peak(fr, 1400, 500)) * roll(fr, 4600, 3) / h ** .7 }, 85: { ...led, v: 3, vib: [5.2, 7, .04], amp: vow(650, 170, 1, 1100, 200, .7, 2700, 350, .3) }, 86: { ...led, amp: h => (h % 2 ? 1 : .2) * (h % 3 ? .6 : 1.4) / h * (h < 40) }, 87: { ...led, v: 3, ch: 6, amp: saw(2600, 2.2) },
    88: { ...pd, amp: h => ({ 1: 1, 2: .5, 3: .2, 4: .3, 6: .1, 8: .14, 12: .05 }[h] || 0) }, 89: { ...pd, amp: saw(950, 2.2) }, 90: { ...pd, sw: .05, A: .12, amp: saw(2600, 2.2) }, 91: { ...pd, vib: [4.8, 4, .05], air: [2400, .5, .04, .4], amp: vow(560, 160, 1, 1000, 180, .5, 2500, 300, .12) },
    92: { ...pd, amp: (h, fr) => (.3 + peak(h, 5, 2.5)) * roll(fr, 2600, 3) / h ** .7 }, 93: { ...pd, amp: h => ({ 1: 1, 3: .35, 5: .28, 7: .22, 9: .16, 11: .1, 13: .07 }[h] || 0) }, 94: { ...pd, ch: 12, air: [3000, .5, .05, .3], amp: vow(450, 200, 1, 1500, 300, .3, 3000, 400, .12) }, 95: { ...pd, mv: .5, hi: 500, amp: saw(2400, 2) },
    96: { ...pd, amp: h => ({ 1: 1, 2: .4, 5: .2, 7: .14, 10: .1 }[h] || 0) }, 97: { ...pd, amp: saw(1300, 2) }, 98: { ...pd, sw: .05, amp: h => ({ 1: 1, 4: .4, 6: .2, 10: .2, 14: .08 }[h] || 0) }, 99: { ...pd, air: [3000, .5, .05, .5], amp: saw(1500, 2) },
    109: { ...red, v: 2, ch: 4, vib: [5, 0, 0], air: 0, amp: (h, fr) => (.3 + peak(fr, 1300, 600)) * roll(fr, 3800, 3) / h ** .3 }, 110: { ...bow, v: 1, amp: strs(500, 1150, 3000) }, 111: { ...red, vib: [5.6, 12, .05], amp: (h, fr) => (.15 + peak(fr, 1300, 400) + .5 * peak(fr, 3000, 600)) * roll(fr, 4400, 3) / h ** .2 },
  };
  const susOf = p => SUS[p] || (p >= 16 && p < 24 ? SUS[16] : SUS[89]);
  const isSus = p => p >= 16 && p < 24 || p >= 40 && p < 55 && !(p > 44 && p < 48) || p >= 56 && p < 104 || p >= 109 && p < 112 || p > 119;

  function held(sr, prog, midi) {
    const S = susOf(prog), f = hz(midi), r = rng(prog * 307 + midi), q = S.sub ? 2 : 1;
    // whole cycles in the loop, so every partial and every modulator closes on itself
    const cyc = Math.round(f / q * 2.4), Ln = Math.round(cyc * q * sr / f), secs = Ln / sr, A = Math.round(S.A * sr), n = A + Ln, o = new Float32Array(n);
    const lo = new Float64Array(N + 3), up = new Float64Array(N + 3), hm = Math.min(220, Math.max(f < sr * .45 ? 1 : 0, Math.floor(sr * .42 / f * q)));
    for (let h = 1; h <= hm; h++) {
      const fr = f * h / q, a = S.amp(h, fr) * lean(fr, S.cut) * roll(fr, 9000, 6); if (h > 1 && a < 2e-4) continue;
      const k = h === 1 ? 0 : 1 / (1 + (S.hi / fr) ** 3), p = Math.floor((r() + 1) * N / 2);
      for (let i = 0; i < N; i++) { const y = a * SIN[h * i + p & N - 1]; lo[i + 1] += y * (1 - k); up[i + 1] += y * k; }
    }
    for (const t of [lo, up]) { t[0] = t[N]; t[N + 1] = t[1]; t[N + 2] = t[2]; }
    const [vr, vc, va] = S.vib, dep = (c, m) => (2 ** (c / 1200) - 1) * f / q * secs / (TAU * m), M = Math.max(1, Math.round(vr * secs));
    const sn = (m, x, p) => Math.sin(TAU * (m * x + p));
    // side voices add up to less than the main one, so the fundamental never cancels or drifts
    for (let u = 0; u < S.v; u++) {
      const g = u ? (S.flat ? .64 : .8) / Math.max(2, S.v - 1) : 1, p0 = u * .13, a1 = (r() + 1) / 2 + u / S.v, a2 = (r() + 1) / 2, a3 = u * .21, m1 = S.flat ? 2 + u : 1 + u % 2, m2 = S.flat ? 5 + u : 3 + u, ch = S.ch * (S.flat ? Math.min(1, (330 / f) ** .5) : 1);
      const d1 = dep(ch * (u ? 1 : .5), m1), d2 = dep(ch * .35, m2), dv = dep(vc, M);
      const at = i => {
        const x = i / Ln, on = i < 0 ? 1 + i / A : 1, s = i < 0 ? 1 - Math.exp(-(i + A) / sr / S.sw) * -i / A : 1;
        return [cyc * x + p0 + on * (d1 * sn(m1, x, a1) + d2 * sn(m2, x, a2) + dv * sn(M, x, a3)), g * (1 + on * va * sn(M, x, a3 + .2) + on * .05 * sn(2, x, a2)), s * (1 - S.mv / 2 + S.mv / 2 * (.7 * sn(S.flat ? 2 : 1, x, a2) + .3 * sn(S.flat ? 5 : 4, x, a1)))];
      };
      let [p, e, b] = at(-A);
      for (let i = -A; i < Ln;) {
        const j = i < 0 ? Math.min(0, i + 64) : Math.min(Ln, i + 64), [P, E, C] = at(j), w = j - i, dp = (P - p) / w * N, de = (E - e) / w, db = (C - b) / w; let x = (p - Math.floor(p)) * N;
        for (let z = i + A, end = j + A; z < end; z++) {
          if (x >= N) x -= N;
          const k = x | 0, t = x - k, t2 = t * t, t3 = t2 * t, c0 = (-t3 + 2 * t2 - t) / 2, c1 = (3 * t3 - 5 * t2 + 2) / 2, c2 = (-3 * t3 + 4 * t2 + t) / 2, c3 = (t3 - t2) / 2;
          o[z] += e * (c0 * lo[k] + c1 * lo[k + 1] + c2 * lo[k + 2] + c3 * lo[k + 3] + b * (c0 * up[k] + c1 * up[k + 1] + c2 * up[k + 2] + c3 * up[k + 3]));
          x += dp; e += de; b += db;
        }
        i = j; p = P; e = E; b = C;
      }
    }
    if (S.flat) {
      const K = Math.round(secs / .02), e = new Float64Array(K), H = 2400 * sr / 48000 | 0;
      for (let k = 0; k < K; k++) { const c = Math.round(k * Ln / K); let y = 0, w = 0; for (let i = -H; i < H; i += 2) { const h = .5 + .5 * SIN[((i / H / 2 + .25) * N | 0) & N - 1], z = o[A + (c + i + Ln) % Ln]; y += h * z * z; w += h; } e[k] = 1 / Math.sqrt(y / w + 1e-12); }
      for (let i = -A; i < Ln; i++) { const x = (i + Ln) % Ln / Ln, u = x * K, k = u | 0; o[i + A] *= (e[k] + (e[(k + 1) % K] - e[k]) * (u - k)) * (S.trem ? 1 + S.trem * SIN[(M * x * N | 0) & N - 1] : 1); }
    }
    let s = 0; for (let i = A; i < n; i++) s += o[i] * o[i]; s = Math.sqrt(s / Ln);
    if (S.air) {
      const [c, Q, g, on] = S.air, x = filt(noise(Ln, r), sr, 'bp', clamp(c * (f / 440) ** .3, 900, 7000), Q, 1); let e = 0; for (let i = 0; i < Ln; i += 7) e += x[i] * x[i];
      const k = g * s / Math.sqrt(e / (Ln / 7));
      for (let i = 0; i < Ln; i++) o[A + i] += x[i] * k;
      for (let i = 0; i < A; i++) o[i] += x[Ln - A + i] * k * (1 + on * (1 - i / A) ** 3);
    }
    if (S.click) { const x = filt(noise(Math.min(A, Math.round(sr * .02)), r), sr, 'bp', 2400, .8); for (let i = 0; i < x.length; i++) o[i] += x[i] * S.click * s * 1.5 * Math.exp(-i / sr / .003) * (1 - i / x.length); }
    if (S.perc) { const w = TAU * f * S.perc / q / sr; for (let i = 0; i < A; i++) o[i] += Math.sin(w * i) * s * .8 * Math.exp(-i / sr / .09) * (1 - i / A); }
    edges(o, sr, .002, 0);
    return { data: normal(o, A, n, f), sustain: true, loopStart: A, loopEnd: n };
  }

  const key = (sr, prog, midi) => isSus(prog) ? held(sr, prog, midi) : struck(sr, prog, midi);

  const ENV = [[8, .001, .16, 1, 7500], [16, .001, .3, .95, 9000], [24, .004, .05, .85, 5500], [40, .001, .12, 1, 6000], [44, .07, .18, .92, 6500], [45, .05, .16, .92, 6500], [48, .001, .25, 1, 6500], [52, .1, .3, .9, 5500], [55, .09, .28, .95, 5000], [56, .003, .2, .95, 6000], [64, .025, .1, .88, 5500], [72, .02, .09, .88, 6000], [80, .035, .1, 1, 7000], [88, .008, .1, .82, 6000], [104, .3, .6, .95, 4000], [109, .001, .2, 1, 8000], [112, .03, .1, .85, 6000], [120, .001, .2, 1, 8000], [128, .2, .5, .9, 4000]];
  function env(prog) { const [, a, r, gain, cutoff] = ENV.find(e => prog < e[0]) || ENV[0]; return { a, r, gain, cutoff }; }

  return { variants, drum, key, env };
})();
