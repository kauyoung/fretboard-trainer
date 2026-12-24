// Songs: reading Guitar Pro files, the timeline, playback, and the moving tab.
// A song is { title, artist, bars:[{t, end, n}], tracks:[{name, tuning (low to high), prog, notes, back}], end }.
// A note is { t, d, s (0 = lowest string), f, m (midi), fx }. Times are seconds at written tempo.
const ALPHATAB = ['https://cdn.jsdelivr.net/npm/@coderline/alphatab@1.9.0/dist/alphaTab.min.js', 'sha384-6xxxZBQ25tRZmoEn3kquC5YX6UFZab3KX1ITou+AMN3K5fdaREO8CSsgm1AcUlm+'];
// Someone else's file is opened in a worker: away from the page, with a time limit, by a reader whose contents are checked first.
let reader = null;
const loadReader = () => (reader ||= fetch(ALPHATAB[0], { integrity: ALPHATAB[1], referrerPolicy: 'no-referrer' }).then(r => { if (!r.ok) throw 0; return r.text(); }).then(code => URL.createObjectURL(new Blob([code, `\n;${convertScore}
onmessage = e => {
  if (!(e.data instanceof Uint8Array)) return;
  const at = self.alphaTab, settings = new at.Settings(); let score, song;
  try { score = at.importer.ScoreLoader.loadScoreFromBytes(e.data, settings); } catch { return postMessage({ bad: 'That file could not be read. Use a Guitar Pro file: .gp, .gpx, .gp5, .gp4 or .gp3.' }); }
  try { song = convertScore(at, score, settings); } catch { return postMessage({ bad: 'That file is damaged, so its tab could not be read.' }); }
  postMessage({ song });
};`], { type: 'text/javascript' }))).catch(() => { reader = null; throw new Error('The Guitar Pro reader could not load. Check your internet connection and try again.'); }));

function convertScore(at, score, settings) {
  const text = s => String(s || '').slice(0, 160);
  const mf = new at.midi.MidiFile(), gen = new at.midi.MidiFileGenerator(score, settings, new at.midi.AlphaSynthMidiFileHandler(mf));
  gen.generate();
  const events = mf.tracks.flatMap(t => t.events), PPQ = 960;
  // Tempo map: tick to seconds.
  const tempo = [{ k: 0, s: 0, q: 60 / (score.tempo || 120) }];
  events.filter(e => e instanceof at.midi.TempoChangeEvent).sort((a, b) => a.tick - b.tick).forEach(e => {
    const l = tempo[tempo.length - 1], q = e.microSecondsPerQuarterNote / 1e6; if (e.tick === l.k) { l.q = q; return; }
    tempo.push({ k: e.tick, s: l.s + (e.tick - l.k) / PPQ * l.q, q });
  });
  const sec = k => { let a = 0, b = tempo.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (tempo[m].k <= k) a = m; else b = m - 1; } const x = tempo[a]; return x.s + (k - x.k) / PPQ * x.q; };
  const played = gen.tickLookup.masterBars;
  const bars = played.map(p => ({ t: sec(p.start), end: sec(p.end), n: p.masterBar.index + 1 }));
  // Sounding notes of every track, for the backing.
  const back = score.tracks.map(() => []), on = {};
  events.forEach(e => {
    if (e instanceof at.midi.NoteOnEvent) { const n = { t: sec(e.tick), d: .2, m: e.noteKey, v: e.noteVelocity / 127, drum: e.channel === 9 }; (on[[e.track, e.channel, e.noteKey]] ||= []).push([n, e.tick]); back[e.track]?.push(n); }
    else if (e instanceof at.midi.NoteOffEvent) { const q = on[[e.track, e.channel, e.noteKey]]?.shift(); if (q) q[0].d = Math.max(.04, sec(e.tick) - q[0].t); }
  });
  const tracks = score.tracks.map((tr, i) => {
    const st = tr.staves.find(s => !s.isPercussion && s.tuning?.length) , notes = [];
    if (st) {
      const cap = st.capo || 0, low = [...st.tuning].reverse(), last = {};
      for (const p of played) {
        const bar = st.bars[p.masterBar.index]; if (!bar) continue;
        const inBar = [];
        for (const v of bar.voices) for (const b of v.beats) for (const n of b.notes) if (n.string > 0) inBar.push([p.start + b.playbackStart, b, n]);
        inBar.sort((a, b) => a[0] - b[0]);
        for (const [k, b, n] of inBar) {
          if (k >= p.end) continue; // a bar written with too many beats
          const s = n.string - 1, t = sec(k), e = sec(k + b.playbackDuration), prev = last[s];
          if (n.isTieDestination && prev) { prev.d = e - prev.t; continue; }
          const fx = {}, so = n.slideOutType;
          if (n.bendPoints?.length && n.bendPoints.some(x => x.value)) fx.bend = n.bendPoints.map(x => [x.offset / 60, x.value / 2]);
          if (n.vibrato || b.vibrato) fx.vib = Math.max(n.vibrato || 0, b.vibrato || 0);
          if (n.isHammerPullOrigin) fx.hp = 1; if (so === 1 || so === 2) fx.sl = 1;
          if (n.harmonicType) fx.har = 1; if (b.tap) fx.tap = 1; if (n.isPalmMute) fx.pm = 1; if (n.isDead) fx.dead = 1;
          const f = Math.max(0, Math.min(30, n.fret)) + cap;
          notes.push(last[s] = { t, d: Math.max(.03, e - t), s, f, m: low[s] + f, a: n.realValue, fx });
        }
      }
      notes.sort((a, b) => a.t - b.t || a.s - b.s);
      return { name: text(tr.name) || `Track ${i + 1}`, tuning: low, prog: tr.playbackInfo.program, notes, back: back[i], cap };
    }
    return { name: text(tr.name) || `Track ${i + 1}`, tuning: null, prog: tr.playbackInfo.program, notes, back: back[i] };
  });
  return { title: text(score.title) || 'Untitled song', artist: text(score.artist), bars, tracks, end: bars.length ? bars[bars.length - 1].end : 0 };
}
function finish(song) {
  song.tracks.forEach(tr => {
    const last = {};
    tr.notes.forEach((n, i) => { n.i = i; const p = last[n.s]; if (p && n.t - p.t - p.d < .12) { p.next = n; if (p.fx.hp || p.fx.sl) n.soft = 1; } last[n.s] = n; });
    // Strums: each string sounds a moment after the one before it, low to high, or high to low on an upstroke.
    for (let i = 0; i < tr.notes.length;) { let j = i + 1; while (j < tr.notes.length && tr.notes[j].t - tr.notes[i].t < .004) j++; const c = j - i, up = tr.notes[i].fx.arrow === 'u'; if (c > 2) for (let k = i; k < j; k++) tr.notes[k].lag = .007 * (up ? j - 1 - k : k - i); i = j; }
  });
  return song;
}
// Newer files are zips. This adds up how big the contents say they are, so one that would swell to fill the memory is turned away.
function unpacked(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length); if (b.length < 22 || v.getUint32(0, true) !== 0x04034b50) return b.length;
  let e = b.length - 22, sum = 0; while (e > 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  for (let p = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true); n-- && p + 46 <= b.length; p += 46 + v.getUint16(p + 28, true) + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)) sum += v.getUint32(p + 24, true);
  return sum;
}
async function readSong(bytes) {
  if (unpacked(bytes) > 1.5e8) throw new Error('That file is too big to open.');
  const w = new Worker(await loadReader());
  const { song, bad } = await new Promise((ok, no) => {
    const stop = m => no(new Error(m)); setTimeout(stop, 30000, 'That file took too long to open, so it was stopped.');
    w.onmessage = e => { if (e.data?.song || e.data?.bad) ok(e.data); }; w.onerror = () => stop('That file could not be read.'); w.postMessage(bytes);
  }).finally(() => w.terminate());
  if (bad) throw new Error(bad);
  if (!song.tracks.some(t => t.tuning && t.notes.length)) throw new Error('That file opened, but it has no guitar or bass tab in it.');
  if (!(song.end > 0 && song.end < 14400) || song.bars.length > 4000 || song.tracks.length > 100 || song.tracks.reduce((n, t) => n + t.back.length, 0) > 4e5) throw new Error('That song is too long to open.');
  return finish(song);
}
// The track most likely to be the solo: high, single notes, lots of them.
function pickTrack(song) {
  const score = t => {
    if (!t.tuning || !t.notes.length) return -1;
    let single = 0; t.notes.forEach((n, i) => { if (t.notes[i - 1]?.t !== n.t && t.notes[i + 1]?.t !== n.t) single++; });
    const avg = t.notes.reduce((a, n) => a + n.m, 0) / t.notes.length;
    return Math.min(24, Math.sqrt(t.notes.length)) * (.3 + single / t.notes.length) * Math.max(.1, (avg - 40) / 25) * (t.prog >= 24 && t.prog <= 31 ? 1.6 : 1) * (/voice|vocal|voc\b|sing|choir|piano|key|string|flute|pipe|bass/i.test(t.name) || (t.prog >= 32 && t.prog <= 39) ? .25 : 1) + (/solo|lead/i.test(t.name) ? 30 : 0);
  };
  return song.tracks.map((t, i) => [score(t), i]).sort((a, b) => b[0] - a[0])[0][1];
}

// Short exercises are written as text: string.fret/length in eighth notes, + stacks notes, @ gives a grip low to high, r rests, (..)x4 repeats.
// Letters after the fret: b full bend, j half bend, q bend and release, w pre-bend and release, v vibrato, h hammer, p pull, s slide,
// m palm mute, x muted, o natural harmonic, i pinch harmonic, t tap, d/u strum direction.
function parseLick(text, bpm = 80, prog = 27, tuning = [40, 45, 50, 55, 59, 64]) {
  const E8 = 60 / bpm / 2, notes = [], clicks = [], HARM = { 12: 12, 7: 19, 5: 24, 19: 19, 24: 24 };
  let e = 0;
  text = text.replace(/\(([^)]*)\)x(\d+)/g, (_, a, n) => Array(+n).fill(a).join(' '));
  for (const tok of text.trim().split(/\s+/)) {
    const [what, l] = tok.split('/'), len = +l;
    if (!(len > 0)) throw new Error('Bad note: ' + tok);
    let list = [];
    if (what[0] === '@') { const m = what.match(/^@((?:\d|x){6})([a-z]*)$/); list = [...m[1]].flatMap((c, s) => (c === 'x' ? [] : [[s, +c, m[2]]])); }
    else if (what !== 'r') list = what.split('+').map(x => { const m = x.match(/^(\d)\.(\d+)([a-z]*)$/); return [6 - m[1], +m[2], m[3]]; });
    list.forEach(([s, f, k]) => {
      const fx = {}, m = tuning[s] + f; let a = m;
      for (const c of k) {
        if (c === 'b') fx.bend = [[0, 0], [.35, 2], [1, 2]]; if (c === 'j') fx.bend = [[0, 0], [.35, 1], [1, 1]];
        if (c === 'q') fx.bend = [[0, 0], [.25, 2], [.6, 2], [.85, 0], [1, 0]]; if (c === 'w') fx.bend = [[0, 2], [.35, 2], [.7, 0], [1, 0]];
        if (c === 'v') fx.vib = 1; if (c === 'h' || c === 'p') fx.hp = 1; if (c === 's') fx.sl = 1; if (c === 'm') fx.pm = 1; if (c === 'x') fx.dead = 1;
        if (c === 'o') { fx.har = 1; a = tuning[s] + HARM[f]; } if (c === 'i') { fx.ph = 1; a = m + 24; } if (c === 't') fx.tap = 1; if (c === 'd' || c === 'u') fx.arrow = c;
      }
      notes.push({ t: e * E8, d: len * E8, s, f, m, a, fx });
    });
    e += len;
  }
  const nb = Math.max(1, Math.ceil(e / 8 - .01)), bars = Array.from({ length: nb }, (_, i) => ({ t: i * 8 * E8, end: (i + 1) * 8 * E8, n: i + 1 }));
  for (let b = 0; b < nb * 4; b++) clicks.push({ t: b * 2 * E8, d: .1, m: b % 4 ? 42 : 37, v: .5, drum: 1 });
  notes.sort((a, b) => a.t - b.t || a.s - b.s);
  return finish({ title: '', artist: '', bars, end: nb * 8 * E8, tracks: [{ name: 'Guitar', tuning, prog, notes, back: [] }, { name: 'Click', tuning: null, prog: 0, notes: [], back: clicks }] });
}

// A lesson solo: a lick with a band behind it. One chord a bar, such as 'Am F C G'.
function parseSolo(l) {
  const song = parseLick(l.lick, l.bpm, l.prog || 29), E8 = 60 / l.bpm / 2, bass = [], pads = [], drums = [], PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  l.chords.split(' ').forEach((c, i) => {
    const t0 = i * 8 * E8, m = c.endsWith('m'), pc = PC[c[0]], r = pc < 4 ? 36 + pc : 24 + pc, hit = (e, m, v) => drums.push({ t: t0 + e * E8, d: .1, m, v, drum: 1 });
    [0, 3, 4, 6, 7].forEach((e, k) => bass.push({ t: t0 + e * E8, d: E8 * (k === 1 ? .8 : .9), m: r + (e === 6 ? 7 : e === 7 ? 12 : 0), v: e % 4 ? .55 : .75 }));
    [0, m ? 3 : 4, 7].forEach(x => pads.push({ t: t0, d: 7.7 * E8, m: 52 + (pc + x + 8) % 12, v: .45 }));
    for (let e = 0; e < 8; e++) hit(e, 42, e % 2 ? .35 : .6); hit(0, 36, .85); hit(3, 36, .6); hit(4, 36, .75); hit(2, 38, .7); hit(6, 38, .75); if (i % 4 === 3) { hit(7, 38, .5); hit(7.5, 38, .6); }
  });
  drums.sort((a, b) => a.t - b.t); song.tracks.length = 1;
  song.tracks.push({ name: 'Bass', tuning: null, prog: 33, notes: [], back: bass }, { name: 'Keys', tuning: null, prog: 89, notes: [], back: pads }, { name: 'Drums', tuning: null, prog: 0, notes: [], back: drums });
  return song;
}

// An original eight-bar solo in A minor that walks through three CAGED shapes. string.fret/eighths + b bend, v vibrato, h hammer, s slide.
function demoSong() {
  const bars8 = ['3.7b/2 2.5/1 2.8/1 2.5/1 3.7/1 3.5/1 4.7/1', '3.5h/1 3.7/1 4.7/1 4.5/1 4.7v/4', '3.7/1 2.5/1 2.8b/2 1.5/1 1.8/1 1.5/1 2.8/1', '2.5/1 2.8s/1 2.10/2 1.8/1 1.10/1 2.10/1 2.8/1',
    '3.9/1 3.7/1 2.8/1 2.10/1 1.8h/1 1.10/1 1.8/1 2.10/1', '3.9v/3 2.10/1 1.10s/1 1.12/1 2.13/1 1.12/1', '1.12/1 2.13b/2 2.10/1 3.12/1 3.9/1 4.10/1 3.9/1', '3.9s/1 3.7/1 3.5/1 4.7/1 4.5/1 4.7v/3'];
  const tuning = [40, 45, 50, 55, 59, 64], E8 = 60 / 92 / 2, notes = [], bass = [], pads = [], drums = [], bars = [];
  bars8.forEach((b, i) => {
    let t = i * 8 * E8; bars.push({ t, end: t + 8 * E8, n: i + 1 });
    b.split(' ').forEach(x => { const [, st, f, k, l] = x.match(/(\d)\.(\d+)([bvhs]?)\/(\d)/), d = l * E8, s = 6 - st, m = tuning[s] + +f; notes.push({ t, d, s, f: +f, m, a: m, fx: k === 'b' ? { bend: [[0, 0], [.35, 2], [1, 2]] } : k === 'v' ? { vib: 1 } : k === 'h' ? { hp: 1 } : k === 's' ? { sl: 1 } : {} }); t += d; });
    const r = [33, 33, 29, 31, 33, 29, 31, 33][i], ch = [[57, 60, 64], [57, 60, 64], [57, 60, 65], [55, 59, 62], [57, 60, 64], [57, 60, 65], [55, 59, 62], [57, 60, 64]][i], t0 = i * 8 * E8;
    for (let e = 0; e < 8; e++) { bass.push({ t: t0 + e * E8, d: E8 * .8, m: r + (e === 6 ? 7 : 0), v: .7 }); drums.push({ t: t0 + e * E8, d: .1, m: 42, v: e % 2 ? .4 : .7, drum: 1 }); if (e % 4 === 0 || e === 5) drums.push({ t: t0 + e * E8, d: .1, m: 36, v: .8, drum: 1 }); if (e % 4 === 2) drums.push({ t: t0 + e * E8, d: .1, m: 38, v: .7, drum: 1 }); }
    ch.forEach(m => pads.push({ t: t0, d: 7.6 * E8, m, v: .5 }));
  });
  return finish({ title: 'Demo solo', artist: '', demo: true, bars, end: 64 * E8, tracks: [
    { name: 'Lead guitar', tuning, prog: 29, notes, back: [] }, { name: 'Bass', tuning: null, prog: 33, notes: [], back: bass }, { name: 'Keys', tuning: null, prog: 89, notes: [], back: pads }, { name: 'Drums', tuning: null, prog: 0, notes: [], back: drums }] });
}

/* ----- playback ----- */
const firstAt = (a, t) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m].t < t) lo = m + 1; else hi = m; } return lo; };
const PANS = [-.4, .4, -.2, .2, -.6, .6], LEVEL = { steel: .5, nylon: .5, jazz: .5, clean: .5, crunch: .27, lead: .34, rock: .38, stack: .62, bass: .42 };
function makePlayer(onEnd) {
  const P = { song: null, track: 0, pos: 0, on: false, speed: 1, loop: null, mine: true, band: true, ext: null }; // ext: something else that keeps time, such as a video
  let t0 = 0, p0 = 0, clock = null, ni = 0, bi = 0, backing = [], timer = 0, run = 0, warmed = null;
  const lead = () => P.song.tracks[P.track];
  P.now = () => (P.on && P.ext ? P.ext.now() : P.on && clock ? Math.max(p0, p0 + (clock() - t0) * P.speed) : P.pos);
  P.load = (song, track) => { P.stop(); P.ext = null; P.song = song; P.pos = 0; P.loop = null; P.pick(track); };
  P.pick = i => { const go = P.on; P.stop(); P.track = i; backing = P.song.tracks.flatMap((t, j) => (j === i ? [] : t.back.map(n => ({ ...n, prog: t.prog, id: j, pan: PANS[j % PANS.length] })))).sort((a, b) => a.t - b.t); if (go) P.play(); };
  P.note = (n, when, speed = P.speed) => {
    const tone = Sound.toneFor(lead().prog), d = n.d / speed;
    Sound.string(n.a, when + (n.lag || 0), Math.max(.05, d * .96), { tone, gain: LEVEL[tone], vel: .64 + Math.random() * .12, string: n.s, soft: n.soft, har: n.fx.har, bend: n.fx.bend, vib: n.fx.vib, pm: n.fx.pm, dead: n.fx.dead, slide: n.fx.sl && n.next ? n.next.m - n.m : 0 });
  };
  // Prepare the sounds ahead of time, in the order they will be needed.
  function warmUp() {
    const seen = new Set(), list = [], tone = Sound.toneFor(lead().prog), add = (t, m, v) => { const k = m + '/' + v; if (!seen.has(k)) { seen.add(k); list.push([t < P.pos ? t + 1e6 : t, m, v]); } };
    lead().notes.forEach(n => add(n.t, n.a, tone)); backing.forEach(b => add(b.t, b.m, b.drum ? 'drum' : b.prog >= 24 && b.prog <= 39 || b.prog > 127 ? Sound.toneFor(b.prog) : b.prog));
    Sound.warm(list.sort((a, b) => a[0] - b[0]).map(x => [x[1], x[2]]));
  }
  function schedule() {
    const now = P.now(), stopAt = P.loop ? P.loop[1] : P.song.end;
    if (now >= stopAt - .002) { if (P.loop) { P.onWrap?.(); return begin(P.loop[0]); } P.stop(); P.pos = 0; return onEnd(); }
    const till = Math.min(stopAt, now + (document.hidden ? 1.6 : .16) * P.speed), at = t => t0 + (t - p0) / P.speed, notes = lead().notes, audio = Sound.ctx(), shift = audio.currentTime - clock();
    for (; ni < notes.length && notes[ni].t < till; ni++) if (P.mine) P.note(notes[ni], at(notes[ni].t) + shift);
    for (; bi < backing.length && backing[bi].t < till; bi++) {
      if (!P.band) continue;
      const b = backing[bi], w = Math.max(audio.currentTime, at(b.t) + shift), d = b.d / P.speed;
      if (b.drum) Sound.drum(b.m, w, b.v * .75);
      else if (b.prog >= 24 && b.prog <= 39 || b.prog > 127) { const tone = Sound.toneFor(b.prog); Sound.string(b.m, w, d, { tone, gain: LEVEL[tone] * (tone === 'bass' ? 1 : .8), vel: b.v, string: b.id + '/' + b.m, bus: 'band', pan: b.pan }); }
      else Sound.keys(b.prog, b.m, w, d, .4 * (.4 + b.v), b.pan);
    }
  }
  function begin(from) { Sound.hush(); p0 = P.pos = from; t0 = clock() + .06; ni = firstAt(lead().notes, from - .002); bi = firstAt(backing, from - .002); schedule(); }
  // Follow the outside clock: only the loop and the end need looking after.
  P.track1 = () => { P.on = true; clearInterval(timer); timer = setInterval(() => {
    if (!P.on || !P.ext) return; const now = P.now(); if (now < (P.loop ? P.loop[1] : P.song.end) - .002) return;
    if (P.loop) { P.onWrap?.(); P.ext.seek(P.loop[0]); } else { P.stop(); P.pos = 0; onEnd(); }
  }, 25); };
  P.play = async () => {
    if (P.ext) { if (P.pos >= P.song.end - .05) P.pos = 0; if (P.loop && (P.pos < P.loop[0] || P.pos >= P.loop[1])) P.pos = P.loop[0]; P.ext.play(P.pos); return; }
    const id = ++run, audio = Sound.ctx();
    // If the browser will not start audio, fall back to the system clock so the visuals still run.
    if (audio.state !== 'running') await Promise.race([audio.resume().catch(() => {}), new Promise(r => setTimeout(r, 400))]);
    if (id !== run) return;
    if (warmed !== P.song.tracks[P.track]) { warmed = lead(); warmUp(); await new Promise(r => setTimeout(r, 180)); if (id !== run) return; }
    clock = audio.state === 'running' ? () => audio.currentTime : () => performance.now() / 1000;
    if (P.pos >= P.song.end - .05) P.pos = 0;
    if (P.loop && (P.pos < P.loop[0] || P.pos >= P.loop[1])) P.pos = P.loop[0];
    P.on = true; begin(P.pos); clearInterval(timer); timer = setInterval(() => P.on && schedule(), 25);
  };
  P.stop = () => { run++; if (P.on) P.pos = Math.max(0, Math.min(P.now(), P.song.end)); P.on = false; P.ext?.stop(); clearInterval(timer); Sound.hush(); };
  P.seek = t => { t = Math.max(0, Math.min(P.song.end - .01, t)); if (P.on && P.ext) P.ext.seek(t); else if (P.on) begin(t); else P.pos = t; };
  P.setSpeed = v => { if (P.ext) { P.speed = v; P.ext.speed(v); } else if (P.on) { const n = P.now(); P.speed = v; begin(n); } else P.speed = v; };
  // Move one note (or chord) forward or back and sound it.
  P.step = dir => {
    P.stop(); const ns = lead().notes; if (!ns.length) return;
    let i = dir > 0 ? firstAt(ns, P.pos + .004) : firstAt(ns, P.pos - .004) - 1; i = Math.max(0, Math.min(ns.length - 1, i));
    P.pos = ns[i].t; const w = Sound.ctx().currentTime + .02; ns.filter(n => Math.abs(n.t - P.pos) < .004).forEach(n => P.note(n, w, 1)); return P.pos;
  };
  return P;
}

/* ----- the moving tab ----- */
// Which chord is being played when: [{ t, end, c, notes }]. Strums and power chords are read as they are hit; a picked chord is read from its bar or half bar.
function chordSpans(notes, bars, strings = 6) {
  const hits = [], pc = x => (x.a ?? x.m) % 12; let k = 0;
  const name = (g, strum) => {
    let c = nameChord(g.map(x => x.a ?? x.m));
    // A strum of only a root and its third is still that chord.
    if (!c && strum && g.length > 2) {
      const pcs = [...new Set(g.map(pc))], bass = pc(g.reduce((a, x) => (x.m < a.m ? x : a))), d = pcs.length === 2 ? (pcs.find(p => p !== bass) - bass + 12) % 12 : 0;
      if (d === 3 || d === 4) c = { v: 1, root: bass, sfx: d === 3 ? 'm' : '', minor: d === 3, bass, pcs };
    }
    // A slash name needs a real bass note, not just the lowest of the thin strings.
    if (c && c.bass !== c.root && Math.min(...g.map(x => x.s)) >= strings - 4) c.bass = c.root;
    return c;
  };
  bars.forEach(b => {
    const inBar = [], strums = [], found = []; while (k < notes.length && notes[k].t < b.end - .004) { if (!notes[k].fx.dead) inBar.push(notes[k]); k++; }
    inBar.forEach(x => { const g = strums[strums.length - 1]; if (g && x.t - g[0].t < .04) g.push(x); else strums.push([x]); });
    strums.forEach((g, i) => {
      if (g.length < 2) return;
      const low = g.reduce((a, x) => (x.m < a.m ? x : a)), top = g.reduce((a, x) => (x.m > a.m ? x : a));
      if (g.length === 2 && low.m > 57 && !(top.m - low.m === 7 && top.s - low.s === 1)) return;
      // A bass note picked just before a strum belongs to it, and the chord starts there.
      const b0 = strums[i - 1], bass = b0?.length === 1 && g.length > 2 && b0[0].s < Math.min(...g.map(x => x.s)) && g[0].t - b0[0].t < 1.6 ? b0[0] : null;
      let w = bass ? [bass, ...g] : g, c = name(w, true); if (!c && bass) c = name(w = g, true);
      if (c || g.length > 2) found.push({ t: bass ? bass.t : g[0].t, stop: Math.max(b.end, ...g.map(x => x.t + x.d - .02)), c, notes: w, bass: !!bass, small: g.length < 3 });
    });
    // Notes picked one at a time: every string holds one fret, within one hand position, with nothing bent or slid.
    const mid = (b.t + b.end) / 2, picked = (w, stop) => {
      const at = {}; if (w.length < 3 || w.some(x => (at[x.s] ??= x.f) !== x.f || x.fx.bend || x.fx.vib || x.fx.sl || x.fx.hp) || Object.keys(at).length < 3) return null;
      const fs = Object.values(at).filter(Boolean); if ((fs.length && Math.max(...fs) - Math.min(...fs) > 4) || (fs.length === Object.keys(at).length && Math.min(...w.map(x => x.m)) > 56)) return null;
      const c = name(w); return c && ['', 'm', '7', 'm7', 'maj7'].includes(c.sfx) && c.v < 3 ? { t: w[0].t, stop, c, notes: w } : null;
    };
    if (found.some(h => !h.small)) return hits.push(...found);
    const all = picked(inBar, b.end), halves = all ? [all] : [picked(inBar.filter(x => x.t < mid - .004), mid), picked(inBar.filter(x => x.t >= mid - .004), b.end)].filter(Boolean);
    hits.push(...(halves.length ? halves : found));
  });
  const out = [];
  hits.forEach(h => {
    const p = out[out.length - 1], near = p && h.t <= p.end + .01, same = near && p.c && h.c && p.c.root === h.c.root && p.c.sfx === h.c.sfx && (p.c.bass === h.c.bass || h.bass);
    // A lighter strum of the same chord, part of it, or the same strum over another of its notes is still that chord.
    const part = near && p.c && (h.c ? h.c.pcs : h.notes.map(pc)).every(x => p.c.pcs.includes(x)) && (!h.c || h.notes.length < p.notes.length || h.bass);
    if (same || part) { if (same) p.c.pcs = [...new Set([...p.c.pcs, ...h.c.pcs])]; p.end = Math.max(p.end, h.stop); return; }
    if (near) p.end = h.t;
    out.push({ t: h.t, end: h.stop, c: h.c, notes: h.notes });
  });
  return out.filter(p => p.end - p.t > .01);
}

function makeTab(canvas, { onSeek }) {
  const g = canvas.getContext('2d');
  let W = 0, H = 0, pps = 160, base = 160, X0 = 200, data = null;
  function size() { const r = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 3); if (!r.width) return; W = r.width; H = r.height; canvas.width = W * k; canvas.height = H * k; g.setTransform(k, 0, 0, k, 0, 0); X0 = Math.min(W * .3, 300); pps = data ? Math.max(base, Math.min(300, W * .66 / data.end)) : base; }
  // Give close notes enough room to read.
  function load(d) { data = d; const gaps = d.notes.slice(1).map((n, i) => n.t - d.notes[i].t).filter(x => x > .02).sort((a, b) => a - b); const q = gaps[Math.floor(gaps.length * .12)] || .3; base = Math.max(110, Math.min(420, 30 / q)); size(); }
  // The name of the shape or chord being played stays at the left edge until the next one pushes it away.
  function tagsAt(pos) {
    if (!data.tags) return null; let i = -1; data.tags.forEach((v, j) => { if (v.q.t <= pos + .01) i = j; }); if (i < 0 || data.tags[i].q.end < pos) return null;
    const v = data.tags[i], q = v.q, nx = data.tags[i + 1] ? data.tags[i + 1].X + X0 - pos * pps - 6 : W; let say = q.sub ? `${q.tab}, ${q.sub}` : q.tab, X = Math.max(v.X + X0 - pos * pps, 14);
    g.font = '700 14px Figtree,sans-serif'; let w = g.measureText(say).width + 18; if (X + w > nx) { say = q.tab; w = v.w; X = Math.min(X, nx - w); } return { i, X, w, say };
  }
  function draw(pos, loop) {
    if (!data || !W) return;
    const cs = getComputedStyle(canvas), ink = cs.color, bg = cs.backgroundColor, line = cs.borderTopColor, red = cs.textDecorationColor;
    const n = data.strings, top = 42, gap = Math.min(27, (H - top - 38) / (n - 1)), y = s => top + (n - 1 - s) * gap, x = t => X0 + (t - pos) * pps, bot = y(0), from = pos - X0 / pps - 1, to = pos + (W - X0) / pps + .3;
    g.clearRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'center';
    if (loop) { g.globalAlpha = .16; g.fillStyle = red; g.fillRect(x(loop[0]), top - 12, (loop[1] - loop[0]) * pps, bot - top + 24); g.globalAlpha = 1; }
    g.strokeStyle = line; g.lineWidth = 1.5; for (let s = 0; s < n; s++) { g.beginPath(); g.moveTo(Math.max(0, x(0)), y(s)); g.lineTo(Math.min(W, x(data.end)), y(s)); g.stroke(); }
    const pin = tagsAt(pos);
    data.bars.forEach((b, i) => {
      if (b.end < from || b.t > to) return; const X = x(b.t);
      g.strokeStyle = ink; g.globalAlpha = .5; g.lineWidth = 2; g.beginPath(); g.moveTo(X, y(n - 1)); g.lineTo(X, bot); g.stroke(); g.globalAlpha = 1;
      g.textAlign = 'left'; g.fillStyle = ink; g.font = '500 13px Figtree,sans-serif'; if (!pin || X + 6 > pin.X + pin.w + 4 || X + 20 < pin.X) { g.globalAlpha = .6; g.fillText(b.n, X + 6, 14); g.globalAlpha = 1; }
      g.textAlign = 'center';
    });
    // Chord names (or the shape a solo sits in) where they change. A label at the start of a bar sits beside the bar number, and wins if two would touch.
    g.textAlign = 'left'; g.font = '700 14px Figtree,sans-serif';
    if (data.fit !== pps) {
      data.fit = pps; data.tags = []; let bi = 0, last = null;
      (data.spans || []).forEach(q => {
        if (!q.tab) return; while (bi < data.bars.length - 1 && data.bars[bi + 1].t <= q.t + .01) bi++;
        const b = data.bars[bi], X = Math.max(q.t * pps - 8, b.t * pps + 14 + String(b.n).length * 9), first = q.t - b.t < .05, v = { X, w: g.measureText(q.tab).width + 18, q, first };
        if (last && X < last.X + last.w + 4) { if (!first || last.first) return; data.tags.pop(); }
        data.tags.push(last = v);
      });
    }
    data.tags.forEach((v, i) => {
      let { X, w, q } = v, say = q.tab; X += X0 - pos * pps; if (pin?.i === i) ({ X, w, say } = pin); else if (pin && i < pin.i && X + w > pin.X - 6) return; if (X + w < 0 || X > W) return; g.fillStyle = q.color; g.beginPath(); g.roundRect ? g.roundRect(X, 3, w, 22, 6) : g.rect(X, 3, w, 22); g.fill(); g.fillStyle = '#0f172a'; g.fillText(say, X + 9, 15);
    });
    g.textAlign = 'center';
    g.strokeStyle = red; g.lineWidth = 3; g.beginPath(); g.moveTo(X0, 28); g.lineTo(X0, bot + 14); g.stroke();
    const a = firstAt(data.notes, from - 4);
    for (let i = a; i < data.notes.length; i++) {
      const o = data.notes[i]; if (o.t > to) break; const X = x(o.t), Y = y(o.s), end = x(o.t + o.d); if (end < -20) continue;
      const on = pos >= o.t - .01 && pos < o.t + o.d, past = pos >= o.t + o.d, c = data.color(o), root = o.deg === '1', tight = data.notes[i - 1]?.t === o.t || data.notes[i + 1]?.t === o.t, r = tight ? gap / 2 - (on ? .5 : 1.5) : (on ? 16 : 11.5) + (root ? 1 : 0), full = past ? .38 : on ? 1 : .86;
      g.globalAlpha = full; g.fillStyle = c; g.strokeStyle = ink; g.lineWidth = 1.6;
      if (o.d > .28 && !o.fx.dead) { g.globalAlpha *= on ? .7 : .4; g.fillRect(X, Y - 3, Math.max(0, end - X - 8), 6); g.globalAlpha = full; }
      if (o.next && (o.fx.hp || o.fx.sl)) { const X2 = x(o.next.t); g.beginPath(); if (o.fx.sl) { const up = o.next.f > o.f ? 1 : -1; g.moveTo(X + 14, Y + 6 * up); g.lineTo(X2 - 14, Y - 6 * up); } else { g.moveTo(X + 6, Y - 14); g.quadraticCurveTo((X + X2) / 2, Y - 25, X2 - 6, Y - 14); } g.stroke(); }
      if (o.fx.bend) { const mx = Math.max(...o.fx.bend.map(b => b[1])); g.beginPath(); g.moveTo(X + 14, Y - 2); g.quadraticCurveTo(X + 27, Y - 2, X + 27, Y - 17); g.moveTo(X + 23, Y - 12); g.lineTo(X + 27, Y - 18); g.lineTo(X + 31, Y - 12); g.stroke(); g.fillStyle = ink; g.font = '600 13px Figtree,sans-serif'; g.textAlign = 'left'; g.fillText(mx === 2 ? 'full' : mx === 1 ? '½' : mx === .5 ? '¼' : mx === 3 ? '1½' : String(mx / 2), X + 34, Y - 13); g.textAlign = 'center'; }
      if (o.fx.vib) { const X0 = X + (o.fx.bend ? 48 : 0); g.beginPath(); for (let k = 0; k < Math.min(60, Math.max(20, end - X0 - 22)); k++) g[k ? 'lineTo' : 'moveTo'](X0 + 17 + k, Y - 12 + Math.sin(k * .8) * 2.6); g.stroke(); }
      if (o.fx.pm && !(data.notes[i - 1]?.fx.pm)) { g.fillStyle = ink; g.font = '600 13px Figtree,sans-serif'; g.fillText('P.M.', X, bot + 21); }
      const say = o.fx.tap ? 'T' : o.fx.har ? 'harm.' : o.fx.ph ? 'P.H.' : ''; if (say) { g.fillStyle = ink; g.font = '700 13px Figtree,sans-serif'; g.fillText(say, X, Y - 21); }
      if (o.fx.arrow && data.notes[i - 1]?.t !== o.t) { const u = o.fx.arrow === 'u' ? -1 : 1, yy = bot + 24; g.lineWidth = 2; g.beginPath(); g.moveTo(X, yy - 7 * u); g.lineTo(X, yy + 7 * u); g.moveTo(X - 4, yy + 3 * u); g.lineTo(X, yy + 7 * u); g.lineTo(X + 4, yy + 3 * u); g.stroke(); }
      // The note being played is larger and at full strength. Only the root has the white ring: the same white band with fine dark edges as on the neck.
      const outline = r => { g.beginPath(); if (o.fx.har) { g.moveTo(X, Y - r - 3); g.lineTo(X + r + 3, Y); g.lineTo(X, Y + r + 3); g.lineTo(X - r - 3, Y); g.closePath(); } else { const h = r * .94; if (g.roundRect) g.roundRect(X - h, Y - h, h * 2, h * 2, h * .78); else g.rect(X - h, Y - h, h * 2, h * 2); } };
      g.fillStyle = c; outline(r); g.fill();
      if (root) for (const [at, w, ink1] of [[r - 1.4, 2.8, '#fff'], [r + .3, .9, '#1c1b1aa0'], [r - 3.1, .8, '#1c1b1a70']]) { g.lineWidth = w; g.strokeStyle = ink1; outline(at); g.stroke(); }
      g.fillStyle = '#0f172a'; g.font = `700 ${tight ? 13 : on ? 18 : root ? 14 : 15}px Figtree,sans-serif`; g.fillText(o.fx.dead ? 'x' : o.f, X, Y + 1); g.globalAlpha = 1;
    }
    // String names stay put at the left edge.
    g.fillStyle = bg; g.globalAlpha = .95; g.fillRect(0, top - 14, 32, bot - top + 28); g.globalAlpha = 1; g.fillStyle = ink; g.font = '600 13px Figtree,sans-serif'; data.names.forEach((t, s) => g.fillText(t, 20, y(s)));
  }
  let d = null;
  canvas.addEventListener('pointerdown', e => { d = { x: e.clientX, pos: data.now(), moved: false }; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener('pointermove', e => { if (!d) return; if (Math.abs(e.clientX - d.x) > 5) d.moved = true; if (d.moved) onSeek(d.pos - (e.clientX - d.x) / pps, true); });
  canvas.addEventListener('pointerup', e => { if (d && !d.moved) onSeek(data.now() + (e.clientX - canvas.getBoundingClientRect().left - X0) / pps, false); d = null; });
  canvas.addEventListener('pointercancel', () => { d = null; });
  new ResizeObserver(size).observe(canvas);
  return { load, draw };
}
