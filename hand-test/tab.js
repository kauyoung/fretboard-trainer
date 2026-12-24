/* The tab for the trial page. Notes slide past the line with the music. Each one is a head and one line, and the line is the sound: as long as the note
   lasts, up with a bend, waving with vibrato. It fills with amber as it is played. Amber means sounding now, and nothing else is amber. */
function makeRibbon(canvas, { onSeek }) {
  const g = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)'), AMBER = '#ffb03b', BLUE = '#62b9ff', DARK = '#191613';
  let W = 0, H = 0, pps = 160, base = 160, X0 = 120, data = null;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  function size() { const r = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 3); if (!r.width) return; W = r.width; H = r.height; canvas.width = W * k; canvas.height = H * k; g.setTransform(k, 0, 0, k, 0, 0); X0 = Math.min(W * .3, 280); pps = data ? Math.max(base, Math.min(300, W * .66 / data.end)) : base; }
  function load(d) { // close notes get enough room to read
    data = d; const gaps = d.notes.slice(1).map((n, i) => n.t - d.notes[i].t).filter(x => x > .02).sort((a, b) => a - b), q = gaps[Math.floor(gaps.length * .12)] || .3; base = Math.max(120, Math.min(420, 37 / q)); size();
  }
  const bendAt = (n, p) => { const b = n.fx.bend; if (!b) return 0; for (let i = 1; i < b.length; i++) if (p <= b[i][0]) return b[i - 1][1] + (b[i][1] - b[i - 1][1]) * ease((p - b[i - 1][0]) / (b[i][0] - b[i - 1][0] || 1)); return b[b.length - 1][1]; };
  const PAST = .72, AMT = { .5: '¼', 1: '½', 2: 'full', 3: '1½' };
  // Six strings, evenly spaced, the same in every piece.
  let marksNow = [], ys = [], R = 13, HW = 14;
  function lay() { const n = data.strings, top = 40, foot = 29, unit = Math.min(38, (H - top - foot) / (n - 1)); ys = Array.from({ length: n }, (_, s) => top + (n - 1 - s) * unit); R = Math.min(13.5, unit / 2 - 2.5); HW = R + 1.5; return unit; }
  const box = (X, Y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(X - w, Y - h, w * 2, h * 2, r); else g.rect(X - w, Y - h, w * 2, h * 2); };
  function draw(pos) {
    if (!data || !W) return;
    const cs = getComputedStyle(canvas), ink = cs.color, dark = parseInt(ink.match(/\d+/)) > 128, n = data.strings, gap = lay(), y = s => ys[s], x = t => X0 + (t - pos) * pps, from = pos - X0 / pps - .3, to = pos + (W - X0) / pps + .3, low = y(0), beat = data.bars[0] ? (data.bars[0].end - data.bars[0].t) / 4 : .5;
    const KEY = dark ? '#f3eee5' : '#24211f', NUM = dark ? DARK : '#fff', LINE = dark ? '#6d675f' : '#bdb7af';
    g.clearRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineCap = g.lineJoin = 'round';
    const seen = data.notes.filter(o => o.t < to && o.t + o.d + .3 > from);
    // Bars, with a quiet count along the bottom.
    g.fillStyle = g.strokeStyle = ink; g.lineWidth = 1;
    data.bars.forEach(b => {
      if (b.end < from || b.t > to) return; const X = x(b.t) - HW - 5; if (b.t) { g.globalAlpha = .12; g.beginPath(); g.moveTo(X, y(n - 1)); g.lineTo(X, low); g.stroke(); }
      for (let k = 0; k < 4; k++) { const T = b.t + k * beat, Xb = x(T), lit = ease((pos - T + .03) / .06) * ease((T + beat - pos) / .15); g.globalAlpha = .28 + .6 * lit; if (!k) { g.font = '600 11px Figtree,sans-serif'; g.fillText(b.n, Xb, H - 13); } else { g.beginPath(); g.arc(Xb, H - 13, 1.6, 0, 7); g.fill(); } }
    });
    // Six plain lines, thin to thick. The one that is sounding warms up and swings.
    for (let s = 0; s < n; s++) {
      const Y = y(s), th = 1 + (n - 1 - s) * .3; let on = 0; seen.forEach(o => { if (o.s === s && pos >= o.t && !o.fx.dead) on = Math.max(on, Math.exp(-(pos - o.t) * 1.8) * ease((o.t + o.d + .2 - pos) / .2)); });
      g.fillStyle = ink; g.globalAlpha = .2; g.fillRect(0, Y - th / 2, W, th);
      if (on > .02) { const a = calm.matches ? 0 : 4 * on; g.fillStyle = AMBER; g.globalAlpha = (dark ? .22 : .34) * on; g.beginPath(); g.moveTo(0, Y - th / 2); g.quadraticCurveTo(W / 2, Y - a - th / 2, W, Y - th / 2); g.lineTo(W, Y + th / 2); g.quadraticCurveTo(W / 2, Y + a + th / 2, 0, Y + th / 2); g.fill(); }
    }
    // Where now is.
    g.fillStyle = ink; g.globalAlpha = .3; box(X0, (y(n - 1) + low) / 2, .75, (low - y(n - 1)) / 2 + R + 5, .75); g.fill();
    const marks = seen.map(o => {
      const end = o.t + o.d, top = o.fx.bend ? Math.max(...o.fx.bend.map(b => b[1])) : 0, peak = top ? o.fx.bend.find(b => b[1] === top)[0] * o.d : 0, rise = Math.min(gap * .56, 21);
      const nx = o.next && o.next.s === o.s && o.next.t - end < .03 ? o.next : null, tied = !!nx && !!(o.fx.hp || o.fx.sl), slope = o.fx.sl && nx ? (nx.f > o.f ? -1 : 1) * gap * .2 : 0;
      const up = s => y(o.s) - bendAt(o, clamp(s / o.d, 0, 1)) / 2 * rise + (o.fx.vib ? Math.sin((s - peak) * Math.PI * 2 * 5.6) * 3.4 * ease((s - peak - .04) / .2) * ease((o.d - s) / .12) : 0) + slope * (2 * clamp(s / o.d, 0, 1) - 1);
      const since = pos - o.t;
      return { o, X: x(o.t), Y: y(o.s), up, top, peak, tied, end, raw: x(o.t), stop: x(end) - (tied ? 0 : HW + 7), hot: ease((since + .035) / .05), gone: ease((pos - end) / .22), far: 1 - .36 * ease((x(o.t) - X0) / (W - X0)) };
    });
    marksNow = marks; // A little air around each note.
    g.globalCompositeOperation = 'destination-out'; marks.forEach(m => { g.globalAlpha = 1; box(m.X, m.Y, HW + 3, R + 3, R * .78 + 3); g.fill(); }); g.globalCompositeOperation = 'source-over';
    // The sound of each note: as long as it lasts, up with a bend, waving with vibrato, running into the next note when that one is not picked.
    marks.forEach(({ o, up, top, peak, tied, raw, stop, hot, gone, far }) => {
      const a = Math.max(raw, -8), b = Math.min(stop, W + 8); if (o.fx.dead || !tied && raw + HW + 10 > stop) return;
      const at = X1 => { const s = (X1 - raw) / pps; return o.fx.bend?.[0][1] ? y(o.s) + (up(s) - y(o.s)) * ease((X1 - raw - HW + 3) / 14) : up(s); };
      if (b > a) {
        const run = b => { if (b <= a) return; g.beginPath(); for (let X1 = a; ; X1 = Math.min(b, X1 + 2)) { g[X1 === a ? 'moveTo' : 'lineTo'](X1, at(X1)); if (X1 >= b) break; } g.stroke(); };
        g.lineWidth = 9; g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; run(b); g.globalCompositeOperation = 'source-over';
        g.lineWidth = 6; g.strokeStyle = LINE; g.globalAlpha = far * (1 - PAST * gone); run(b); g.strokeStyle = o.fx.tap ? BLUE : AMBER; g.globalAlpha = hot * (1 - gone); run(Math.min(b, X0));
      }
      if (top) { const say = AMT[top] || String(top / 2), LX = raw + Math.max(peak * pps, HW + 14) + 6; g.textAlign = 'left'; g.font = '600 12px Figtree,sans-serif'; const w = g.measureText(say).width, see = far * (1 - PAST * gone); if (LX + w < stop && see > .01) { g.globalCompositeOperation = 'destination-out'; g.globalAlpha = see; g.fillRect(LX - 5, y(o.s) - 5, w + 10, 10); g.globalCompositeOperation = 'source-over'; g.fillStyle = ink; g.globalAlpha = .7 * see; g.fillText(say, LX, y(o.s)); } g.textAlign = 'center'; }
    });
    // Notes struck together are held together.
    marks.forEach((m, i) => { const p = marks[i - 1]; if (!p || Math.abs(p.o.t - m.o.t) > .01) return; g.strokeStyle = m.hot > .5 && m.gone < .5 ? AMBER : KEY; g.globalAlpha = m.far * (1 - PAST * m.gone); g.lineWidth = 5; g.beginPath(); g.moveTo(m.X, m.Y); g.lineTo(p.X, p.Y); g.stroke(); });
    // The notes. They come up to full strength as they get near.
    marks.forEach(({ o, X, Y, hot, gone, far }) => {
      if (X < -HW * 2 || X > W + HW * 2) return; const since = pos - o.t, k = (1 - .08 * gone) * (calm.matches ? 1 : 1 + .14 * hot * Math.exp(-Math.max(0, since) * 8)), h = R * k, w = HW * k, a = far * (1 - PAST * gone);
      g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; box(X, Y, w, h, h * .78); g.fill(); g.globalCompositeOperation = 'source-over';
      g.globalAlpha = a; g.fillStyle = o.fx.tap ? BLUE : KEY; box(X, Y, w, h, h * .78); g.fill(); if (hot && !o.fx.tap) { g.globalAlpha = a * hot * (1 - ease(gone * 2.5)); g.fillStyle = AMBER; box(X, Y, w, h, h * .78); g.fill(); }
      g.globalAlpha = Math.min(1, a * 1.3); g.font = `700 ${(15.5 * k).toFixed(1)}px Figtree,sans-serif`; g.fillStyle = o.fx.tap || hot > .5 && gone < .2 ? DARK : NUM; g.fillText(o.fx.dead ? 'x' : o.f, X, Y + .8);
      if (o.fx.tap) { g.fillStyle = dark ? BLUE : '#1f7fc6'; g.globalAlpha = a; g.font = '700 11px Figtree,sans-serif'; g.fillText('T', X, Y - R - 9); }
    });
    // Both ends melt away, and the string names stay put on the left.
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; [[28, 58, 0], [W, W - 64, W]].forEach(([a, b, edge]) => { const f = g.createLinearGradient(a, 0, b, 0); f.addColorStop(0, '#000'); f.addColorStop(1, '#0000'); g.fillStyle = f; g.fillRect(Math.min(edge, b), 0, Math.abs(b - edge), H); }); g.globalCompositeOperation = 'source-over';
    g.fillStyle = ink; g.globalAlpha = .6; g.font = '600 13px Figtree,sans-serif'; data.names.forEach((t, s) => g.fillText(t, 20, y(s) + .5)); g.globalAlpha = 1;
  }
  let d = null;
  canvas.addEventListener('pointerdown', e => { d = { x: e.clientX, pos: data.now(), moved: false }; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener('pointermove', e => { if (!d) return; if (Math.abs(e.clientX - d.x) > 5) d.moved = true; if (d.moved) onSeek(d.pos - (e.clientX - d.x) / pps); });
  canvas.addEventListener('pointerup', e => { if (d && !d.moved) onSeek(data.now() + (e.clientX - canvas.getBoundingClientRect().left - X0) / pps); d = null; });
  canvas.addEventListener('pointercancel', () => { d = null; });
  new ResizeObserver(size).observe(canvas);
  return { load, draw, get marks() { return marksNow; } };
}

// What the player is doing, in plain words, for the line under the title. Fast passages get one line, so it can be read.
function tabWords(notes) {
  const PICK = 'Pick each note', out = [], one = (o, i) => {
    const b = o.fx.bend, near = notes.slice(Math.max(0, i - 4), i + 5).filter(q => Math.abs(q.t - o.t) < .6);
    if (near.some(q => q.fx.tap) && (o.fx.tap || o.fx.hp || notes[i - 1]?.fx.hp)) return 'Tap the blue notes with your other hand';
    if (b) {
      const top = Math.max(...b.map(q => q[1])), step = { 1: 'a half step', 2: 'a whole step' }[top] || 'a little', shake = o.fx.vib ? ', then add vibrato' : '';
      if (notes.some(q => q !== o && Math.abs(q.t - o.t) < .01)) return 'Bend until both strings match'; if (b[0][1]) return b[b.length - 1][1] < top ? 'Start bent, then let it down' : 'Start already bent'; return b[b.length - 1][1] < top ? `Bend up ${step}, then back down` : `Bend up ${step}${shake}`;
    }
    if (o.fx.sl && o.next) return o.next.f > o.f ? 'Slide up' : 'Slide down'; if (o.fx.vib) return 'Vibrato';
    if (o.fx.hp && o.next) return near.filter(q => q.fx.hp).length > 1 ? 'Hammer-ons and pull-offs' : o.next.f > o.f ? 'Hammer on, no pick' : 'Pull off, no pick'; return '';
  };
  notes.forEach((o, i) => { const s = one(o, i), p = out[out.length - 1]; if (s && p?.s === s) p.end = o.t + o.d; else if (s && !(p && Math.abs(p.t - o.t) < .01)) out.push({ t: o.t, s, end: o.t + o.d }); else if (!s && !o.fx.dead && p?.s !== PICK && (!p || o.t - p.end > .45)) out.push({ t: o.t, s: PICK, end: o.t }); });
  return out.filter((q, i) => !out[i + 1] || out[i + 1].t - q.t > (q.s === PICK ? .9 : .5) || /^Bend|^Tap/.test(q.s)).filter((q, i, l) => l[i - 1]?.s !== q.s);
}
