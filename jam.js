// A small backing band for jamming, and the phrases for Echo. Pure data: no DOM and no sound in here.
// feel sets how the band plays. c lists [degree index, chord type or nothing for the plain triad].
const JAMS = {
  major: [
    { name: 'Pop', feel: 'pop', bpm: 92, c: [[0], [4], [5], [3]] },
    { name: 'Ballad', feel: 'ballad', bpm: 68, c: [[0], [5], [3], [4]] },
    { name: 'Blues', feel: 'shuffle', bpm: 88, c: [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4].map(i => [i, '7']) },
    { name: 'Jazz', feel: 'swing', bpm: 112, c: [[1, 'm7'], [4, '7'], [0, 'maj7'], [0, 'maj7']] },
  ],
  minor: [
    { name: 'Rock', feel: 'pop', bpm: 96, c: [[0], [5], [2], [6]] },
    { name: 'Ballad', feel: 'ballad', bpm: 66, c: [[0], [3], [5], [4]] },
    { name: 'Blues', feel: 'shuffle', bpm: 80, c: [[0, 'm7'], [0, 'm7'], [0, 'm7'], [0, 'm7'], [3, 'm7'], [3, 'm7'], [0, 'm7'], [0, 'm7'], [5, '7'], [4, '7'], [0, 'm7'], [4, '7']] },
    { name: 'Funk', feel: 'funk', bpm: 100, c: [[0, 'm7'], [0, 'm7'], [3, 'm7'], [3, 'm7']] },
  ],
  // One short loop for each mode. Home comes back often, so the ear does not drift to the parent key; pedal keeps the bass on it.
  modes: [
    { mode: 'lydian', feel: 'ballad', bpm: 76, pedal: true, c: [[0, 'maj7'], [0, 'maj7'], [1], [1]] },
    { mode: 'mixolydian', feel: 'pop', bpm: 104, c: [[0], [6], [3], [0]] },
    { mode: 'dorian', feel: 'funk', bpm: 96, c: [[0, 'm7'], [3, '7'], [0, 'm7'], [3, '7']] },
    { mode: 'phrygian', feel: 'pop', bpm: 88, c: [[0], [0], [1], [0]] },
    { mode: 'locrian', feel: 'funk', bpm: 80, pedal: true, c: [[0, 'm7b5'], [0, 'm7b5'], [1, 'maj7'], [0, 'm7b5']] },
  ],
  // The raised 7 needs a major V chord under it, and the raised 6 a major IV.
  scales: [
    { mode: 'harmminor', feel: 'pop', bpm: 90, c: [[0], [3], [4, '7'], [0]] },
    { mode: 'melminor', feel: 'swing', bpm: 104, c: [[0, 'm6'], [3, '7'], [4, '7'], [0, 'm6']] },
  ],
};
// bars: [{ pc, q, bass }]; bass is there when the band holds one low note under every chord. scale: the pitch classes bass runs may use.
// Returns a song for the player, repeated so the loop never has to jump back mid-ring.
function jamSong(bars, bpm, feel, scale, seconds = 420) {
  const beat = 60 / bpm, len = beat * 4, times = Math.max(1, Math.ceil(seconds / (len * bars.length)));
  const bass = [], keys = [], drums = [], out = [];
  const swung = feel === 'shuffle' || feel === 'swing', up = swung ? 2 / 3 : .5;
  const low = pc => { const m = 28 + mod(pc - 28); return m > 38 ? m - 12 : m; };
  let last = null;
  // The keys stay near the middle and move as little as they can from chord to chord.
  const voice = b => {
    // Jazz leaves the root to the bass and adds the 9th.
    const all = chordPcs(b.pc, b.q), pcs = feel === 'swing' && all.length > 3 ? [...all.slice(1), mod(b.pc + 2)] : all, at = c => pcs.map(p => { let m = 48 + mod(p - 48); while (m < c - 6) m += 12; while (m > c + 6) m -= 12; return m; }).sort((x, y) => x - y);
    const opts = [58, 60, 62, 64].map(at), cost = v => last ? v.reduce((t, m) => t + Math.min(...last.map(l => Math.abs(l - m))), 0) : Math.abs(v[0] - 55);
    return last = opts.reduce((a, v) => (cost(v) < cost(a) ? v : a));
  };
  const total = times * bars.length;
  for (let n = 0; n < total; n++) {
    const b = bars[n % bars.length], nx = bars[(n + 1) % bars.length], t0 = n * len, at = x => t0 + (Math.floor(x) + (x % 1 ? up : 0)) * beat, ex = x => t0 + x * beat;
    const D = (m, t, v) => drums.push({ t, d: .1, m, v, drum: true }), B = (m, t, d, v = .75) => bass.push({ t, d: d * beat, m, v }), K = (ms, t, d, v) => ms.forEach(m => keys.push({ t, d: d * beat, m, v }));
    const held = b.bass !== undefined, r = low(held ? b.bass : b.pc), deg = CHORDS[b.q].deg, third = held ? r : r + degree(deg[1]).semi, fifth = held ? r : r + degree(deg[2]).semi, v = voice(b), next = low(held ? nx.bass : nx.pc), fill = bars.length === 12 ? n % 12 === 11 : n % 8 === 7;
    // The note before a new chord leans into it from a fret away.
    const dir = next > r ? -1 : 1; let lead = held ? r : next + dir; if (scale && !held) while (!scale.includes(mod(lead))) lead += dir; // in a mode, only from a note of the mode
    if (n % (bars.length > 8 ? bars.length : bars.length * 4) === 0 && n) D(49, t0, .4);
    if (feel === 'pop') {
      [0, 2, 2.5].forEach(x => D(36, at(x), .7)); [1, 3].forEach(x => D(38, at(x), .62)); for (let x = 0; x < 4; x += .5) D(42, at(x), x % 1 ? .3 : .45);
      [0, .5, 1, 1.5, 2, 2.5, 3].forEach(x => B(r, at(x), .46, x % 1 ? .62 : .78)); B(nx.pc === b.pc ? fifth : r, at(3.5), .44, .66); K(v, t0, 2.4, .5); K(v, at(2.5), 1.4, .42);
    } else if (feel === 'ballad') {
      D(36, t0, .62); D(36, at(2.5), .42); D(37, ex(2), .55); for (let x = 0; x < 4; x += .5) D(42, at(x), x % 1 ? .18 : .3);
      B(r, t0, 2.3, .72); B(fifth, ex(2.5), .5, .55); B(r, ex(3), .95, .62); v.concat(v[1] ?? v[0]).slice(0, 4).forEach((m, i) => K([m], ex(i * .5), 3.9 - i * .5, .46)); K(v.slice(1), ex(2), 1.9, .34);
    } else if (feel === 'shuffle') {
      [0, 2].forEach(x => D(36, ex(x), .68)); [1, 3].forEach(x => D(38, ex(x), .6)); for (let x = 0; x < 4; x += .5) D(42, at(x), x % 1 ? .26 : .46);
      [r, third, fifth, nx.pc === b.pc ? r + (b.q === 'm7' ? 10 : 9) : lead].forEach((m, i) => B(m, ex(i), .82, .74)); K(v, at(1.5), .4, .5); K(v, at(3.5), .4, .42); K(v, t0, .5, .3);
    } else if (feel === 'swing') {
      [0, 1, 1.5, 2, 3, 3.5].forEach(x => D(51, at(x), x % 1 ? .28 : .42)); [1, 3].forEach(x => D(44, ex(x), .4)); D(36, t0, .28);
      [r, third, fifth, nx.pc === b.pc ? third : lead].forEach((m, i) => B(m, ex(i), .88, .7)); K(v, at(n % 2 ? .5 : 0), .7, .42); K(v, at(n % 2 ? 2 : 1.5), .5, .36);
    } else {
      [0, .75, 2.5].forEach(x => D(36, ex(x), .7)); [1, 3].forEach(x => D(38, ex(x), .62)); for (let x = 0; x < 4; x += .5) D(42, ex(x), x % 1 ? .26 : .42); D(46, ex(3.5), .22);
      [[0, .4], [.75, .2], [1.5, .3], [2.5, .4]].forEach(([x, d]) => B(r, ex(x), d, .78)); B(r + 12, ex(2), .2, .6); B(nx.pc === b.pc ? r + 10 : lead, ex(3.5), .35, .66); K(v, ex(.5), .22, .5); K(v, ex(1.75), .22, .42); K(v, ex(3.25), .2, .36);
    }
    if (fill) [[3, 48], [3 + up, 45]].forEach(([x, m]) => D(m, ex(x), .5));
    out.push({ t: t0, end: t0 + len, i: n % bars.length });
  }
  const sort = a => a.sort((x, y) => x.t - y.t);
  return { title: 'Jam', bars: out, end: total * len, len, tracks: [{ name: 'You', prog: 27, notes: [], back: [] }, { name: 'Bass', prog: 33, notes: [], back: sort(bass) }, { name: 'Keys', prog: feel === 'shuffle' ? 16 : feel === 'ballad' ? 0 : 4, notes: [], back: sort(keys) }, { name: 'Drums', prog: 0, notes: [], back: sort(drums) }] };
}
// Grow an Echo phrase by one note. cells: [{ s, f, m, root }] in the chosen shapes. Small steps, never the same note twice in a row.
function growPhrase(phrase, cells, rnd = Math.random) {
  // The same pitch can sit in two shapes. Use the copy nearest the note before, so the hand does not have to jump.
  const was = phrase[phrase.length - 1]?.f ?? 0, by = [...cells.reduce((m, c) => { const o = m.get(c.m); return !o || Math.abs(c.f - was) < Math.abs(o.f - was) ? m.set(c.m, c) : m; }, new Map()).values()].sort((a, b) => a.m - b.m), choose = a => a[Math.floor(rnd() * a.length)];
  if (!phrase.length) { const r = by.filter(c => c.root), mid = r.filter(c => c.m >= 50 && c.m <= 66); return [choose(mid.length ? mid : r)]; }
  const i = by.findIndex(c => c.m === phrase[phrase.length - 1].m), span = phrase.length < 4 ? 1 : 2;
  const opts = by.filter((c, j) => j !== i && Math.abs(j - i) <= span && Math.abs(c.f - was) < 5), before = phrase[phrase.length - 2], fresh = opts.filter(c => c.m !== before?.m); if (!opts.length) opts.push(by[i ? i - 1 : 1]);
  return [...phrase, choose(fresh.length && rnd() < .75 ? fresh : opts)];
}
