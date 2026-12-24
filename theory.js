// Music theory: spelling, scales, chords, positions, voicings. No DOM in here.
const mod = (n, m = 12) => ((n % m) + m) % m;
const LETTERS = 'CDEFGAB';
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const ROOTS = [['C'], ['C♯', 'D♭'], ['D'], ['D♯', 'E♭'], ['E'], ['F'], ['F♯', 'G♭'], ['G'], ['G♯', 'A♭'], ['A'], ['A♯', 'B♭'], ['B']];
const EITHER = ROOTS.map(r => r.join(' / '));
const accValue = s => [...s].reduce((t, c) => t + (c === '♯' ? 1 : c === '♭' ? -1 : 0), 0);
const accText = n => (n < 0 ? '♭' : '♯').repeat(Math.abs(n));

// '♭3' -> {n: 3, semi: 3}; '9' -> {n: 9, semi: 14}
function degree(d) {
  const n = +d.replace(/[♭♯]/g, '');
  return { n, semi: MAJOR_STEPS[(n - 1) % 7] + 12 * Math.floor((n - 1) / 7) + accValue(d) };
}
const pcOf = name => mod(NATURAL[LETTERS.indexOf(name[0])] + accValue(name));

// Correct letter name for a degree above a named root: the ♭3 of A is C, the 3 of A is C♯.
function spell(root, d) {
  const { n, semi } = degree(d);
  const li = (LETTERS.indexOf(root[0]) + n - 1) % 7;
  let acc = mod(pcOf(root) + semi - NATURAL[li]);
  if (acc > 6) acc -= 12;
  return LETTERS[li] + accText(acc);
}
// Pick the root spelling that needs the fewest accidentals.
function rootName(pc, degs, tieFlat) {
  const cost = r => degs.reduce((t, d) => { const a = Math.abs(accValue(spell(r, d))); return t + (a > 1 ? 4 : a); }, 0);
  const [a, b] = ROOTS[pc];
  if (!b) return a;
  const x = cost(a), y = cost(b);
  return x === y ? (tieFlat && (pc === 3 || pc === 10) ? b : a) : x < y ? a : b;
}

const D = s => s.split(' ');
const SCALES = {
  major: { name: 'major', deg: D('1 2 3 4 5 6 7'), feel: 'Bright and settled. Every other scale is described by how it differs from this one.' },
  minor: { name: 'natural minor', deg: D('1 2 ♭3 4 5 ♭6 ♭7'), feel: 'Dark and serious. The default minor sound in rock, pop and folk.' },
  minpent: { name: 'minor pentatonic', deg: D('1 ♭3 4 5 ♭7'), feel: 'Five notes that work in almost any order. The usual first soloing scale.' },
  majpent: { name: 'major pentatonic', deg: D('1 2 3 5 6'), feel: 'Sweet and open. Heard in country leads, soul fills and singable melodies.' },
  blues: { name: 'blues', deg: D('1 ♭3 4 ♭5 5 ♭7'), add: '♭5', feel: 'Minor pentatonic plus the ♭5. Pass through that note or bend out of it instead of resting on it.' },
  majblues: { name: 'major blues', deg: D('1 2 ♭3 3 5 6'), add: '♭3', feel: 'Major pentatonic plus the ♭3. Slide from the ♭3 into the 3 for the classic lick.' },
  dorian: { name: 'Dorian', deg: D('1 2 ♭3 4 5 6 ♭7'), feel: 'Minor with a raised 6th. Smoother than natural minor and common in funk and jazz.' },
  phrygian: { name: 'Phrygian', deg: D('1 ♭2 ♭3 4 5 ♭6 ♭7'), feel: 'Minor with a ♭2 right above the root. Tense, with a Spanish or metal flavour.' },
  lydian: { name: 'Lydian', deg: D('1 2 3 ♯4 5 6 7'), feel: 'Major with a raised 4th. Floating and dreamy, a favourite in film music.' },
  mixolydian: { name: 'Mixolydian', deg: D('1 2 3 4 5 6 ♭7'), feel: 'Major with a ♭7. The sound of dominant 7th chords, blues and classic rock.' },
  locrian: { name: 'Locrian', deg: D('1 ♭2 ♭3 4 ♭5 ♭6 ♭7'), feel: 'The ♭5 means the home chord is diminished, so it never quite settles.' },
  harmminor: { name: 'harmonic minor', deg: D('1 2 ♭3 4 5 ♭6 7'), feel: 'Natural minor with a raised 7th, which gives a strong pull home. Listen for the wide gap from ♭6 to 7.' },
  melminor: { name: 'melodic minor', deg: D('1 2 ♭3 4 5 6 7'), feel: 'A major scale with only the 3rd lowered. A core jazz colour.' },
  phrygdom: { name: 'Phrygian dominant', deg: D('1 ♭2 3 4 5 ♭6 ♭7'), feel: 'The fifth mode of harmonic minor. A major 3rd over a ♭2, heard in flamenco and klezmer.' },
};
const CHORDS = {
  maj: { name: 'major', sfx: '', deg: D('1 3 5') },
  min: { name: 'minor', sfx: 'm', deg: D('1 ♭3 5') },
  7: { name: 'dominant 7', sfx: '7', deg: D('1 3 5 ♭7') },
  maj7: { name: 'major 7', sfx: 'maj7', deg: D('1 3 5 7') },
  m7: { name: 'minor 7', sfx: 'm7', deg: D('1 ♭3 5 ♭7') },
  sus2: { name: 'suspended 2', sfx: 'sus2', deg: D('1 2 5') },
  sus4: { name: 'suspended 4', sfx: 'sus4', deg: D('1 4 5') },
  6: { name: 'major 6', sfx: '6', deg: D('1 3 5 6') },
  m6: { name: 'minor 6', sfx: 'm6', deg: D('1 ♭3 5 6') },
  add9: { name: 'added 9', sfx: 'add9', deg: D('1 3 5 9') },
  9: { name: 'dominant 9', sfx: '9', deg: D('1 3 5 ♭7 9') },
  dim: { name: 'diminished', sfx: 'dim', deg: D('1 ♭3 ♭5') },
  aug: { name: 'augmented', sfx: 'aug', deg: D('1 3 ♯5') },
  m7b5: { name: 'half-diminished', sfx: 'm7♭5', deg: D('1 ♭3 ♭5 ♭7') },
  dim7: { name: 'diminished 7', sfx: 'dim7', deg: D('1 ♭3 ♭5 ♭♭7') },
};
const INTERVALS = [
  { d: '♭2', name: 'Minor 2nd', tune: 'the Jaws theme' },
  { d: '2', name: 'Major 2nd', tune: 'Happy Birthday' },
  { d: '♭3', name: 'Minor 3rd', tune: 'the Smoke on the Water riff' },
  { d: '3', name: 'Major 3rd', tune: 'When the Saints Go Marching In' },
  { d: '4', name: 'Perfect 4th', tune: 'Here Comes the Bride' },
  { d: '♭5', name: 'Tritone', tune: 'The Simpsons theme' },
  { d: '5', name: 'Perfect 5th', tune: 'the Star Wars theme' },
  { d: '♭6', name: 'Minor 6th', tune: 'the leap in The Entertainer' },
  { d: '6', name: 'Major 6th', tune: 'My Bonnie' },
  { d: '♭7', name: 'Minor 7th', tune: 'Somewhere, from West Side Story' },
  { d: '7', name: 'Major 7th', tune: 'the Take On Me chorus' },
  { d: '8', name: 'Octave', tune: 'Over the Rainbow' },
];
const TUNINGS = {
  standard: { name: 'Standard, E A D G B e', open: [40, 45, 50, 55, 59, 64] },
  dropd: { name: 'Drop D, D A D G B e', open: [38, 45, 50, 55, 59, 64] },
  half: { name: 'Half step down, E♭ standard', open: [39, 44, 49, 54, 58, 63] },
  dadgad: { name: 'D A D G A D', open: [38, 45, 50, 55, 57, 62] },
  openg: { name: 'Open G, D G D G B D', open: [38, 43, 50, 55, 59, 62] },
};
const PROGS = {
  major: [
    { name: 'I V vi IV, pop loop', c: [[0], [4], [5], [3]] },
    { name: 'I IV V, three-chord song', c: [[0], [3], [4], [4]] },
    { name: 'I vi IV V, fifties ballad', c: [[0], [5], [3], [4]] },
    { name: 'ii V I, jazz cadence', c: [[1, 'm7'], [4, '7'], [0, 'maj7'], [0, 'maj7']] },
    { name: 'Twelve-bar blues', c: [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4].map(i => [i, '7']) },
  ],
  minor: [
    { name: 'i ♭VI ♭III ♭VII, minor pop loop', c: [[0], [5], [2], [6]] },
    { name: 'i iv v, natural minor', c: [[0], [3], [4], [0]] },
    { name: 'i ♭VII ♭VI V, Andalusian cadence', c: [[0], [6], [5], [4, 'maj']] },
    { name: 'Minor twelve-bar blues', c: [[0, 'm7'], [0, 'm7'], [0, 'm7'], [0, 'm7'], [3, 'm7'], [3, 'm7'], [0, 'm7'], [0, 'm7'], [5, '7'], [4, '7'], [0, 'm7'], [4, '7']] },
  ],
};

const chordPcs = (root, q) => CHORDS[q].deg.map(d => mod(root + degree(d).semi));

// Triads on each scale step that use only notes of the scale.
function triadsIn(rootPc, name, degs) {
  const set = new Set(degs.map(d => mod(rootPc + degree(d).semi)));
  return degs.flatMap(d => {
    const pc = mod(rootPc + degree(d).semi);
    const q = ['maj', 'min', 'dim', 'aug'].find(k => chordPcs(pc, k).every(x => set.has(x)));
    return q ? [{ pc, q, d, root: spell(name, d), roman: roman(d, q) }] : [];
  });
}
function roman(d, q) {
  const { n } = degree(d);
  const r = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][(n - 1) % 7];
  return accText(accValue(d)) + (/^m(?!aj)|dim/.test(q) ? r.toLowerCase() : r) + ({ dim: '°', aug: '+' }[q] || '');
}

// Scale boxes: walk up the scale with 2 (pentatonic) or 3 (seven-note) notes per string.
function boxes(rootPc, scale, open) {
  const core = scale.deg.filter(d => d !== scale.add);
  const pcs = new Set(core.map(d => mod(rootPc + degree(d).semi)));
  const per = core.length === 5 ? 2 : 3;
  return core.map(d => {
    let m = open[0] + mod(rootPc + degree(d).semi - open[0]);
    const cells = [];
    for (let s = 0; s < 6; s++) for (let k = 0; k < per; k++) {
      cells.push([s, m - open[s]]);
      do m++; while (!pcs.has(mod(m)));
    }
    let lo = Math.min(...cells.map(c => c[1]));
    const shift = lo < 0 ? 12 : lo >= 12 ? -12 : 0;
    cells.forEach(c => c[1] += shift);
    lo += shift;
    const hi = Math.max(...cells.map(c => c[1]));
    if (scale.add) {
      const x = mod(rootPc + degree(scale.add).semi);
      for (let s = 0; s < 6; s++) for (let f = lo; f <= hi; f++) if (mod(open[s] + f) === x) cells.push([s, f]);
    }
    cells.sort((a, b) => open[a[0]] + a[1] - open[b[0]] - b[1]);
    return { d, lo, hi, cells };
  });
}

// Fingers needed for a grip, counting a barre as one. 9 means a barre is blocked and there are too many notes.
function fingers(g) {
  const fr = g.filter(f => f > 0);
  if (!fr.length) return { n: 0 };
  const m = Math.min(...fr), at = g.flatMap((f, s) => (f === m ? [s] : []));
  const a = at[0], b = at[at.length - 1];
  const can = at.length > 1 && g.slice(a, b + 1).every(f => f !== null && f >= m);
  if (can && (fr.length > 3 || at.length > 2)) return { n: 1 + fr.length - at.length, barre: [m, a, b] };
  return { n: fr.length };
}
const gripCache = {};
function voicings(rootPc, q, open) {
  const key = [rootPc, q, open].join();
  if (gripCache[key]) return gripCache[key];
  const degs = CHORDS[q].deg, pcs = chordPcs(rootPc, q);
  const need = pcs.filter((_, i) => !(degs.length > 3 && degs[i] === '5'));
  const found = [];
  for (let p = 1; p <= 10; p++) {
    const opts = open.map(o => {
      const r = [null];
      if (p <= 2 && pcs.includes(mod(o))) r.push(0);
      for (let f = p; f < p + 4; f++) if (pcs.includes(mod(o + f))) r.push(f);
      return r;
    });
    let best = null;
    const walk = (s, g) => {
      if (s === 6) {
        const on = g.flatMap((f, i) => (f === null ? [] : [i]));
        if (on.length < 4 || !g.includes(p)) return;
        const have = new Set(on.map(i => mod(open[i] + g[i])));
        if (!need.every(x => have.has(x))) return;
        const fg = fingers(g);
        if (fg.n > 4) return;
        const fr = g.filter(f => f > 0), span = Math.max(...fr) - p;
        const score = on.length * 3 - fg.n * 1.2 - span * .8 - (5 - on[on.length - 1]) * 2 - (pcs.length - have.size) * 2.5 - (fg.barre ? .5 : 0)
          - (g.includes(0) ? Math.max(0, Math.max(...fr) - 3) * 3 : 0);
        if (!best || score > best.score) best = { g: [...g], p, score, ...fg };
        return;
      }
      const started = g.some(f => f !== null), ended = started && g[s - 1] === null;
      for (const f of opts[s]) {
        if (f !== null && (ended || (!started && mod(open[s] + f) !== rootPc))) continue;
        walk(s + 1, [...g, f]);
      }
    };
    walk(0, []);
    if (best) found.push(best);
  }
  const top = Math.max(...found.map(v => v.score));
  return gripCache[key] = found.filter(v => v.score > top - 7);
}
/* ----- CAGED: five open chords, slid up the neck ----- */
// Grips are low string to high; box is the degree on which each shape's pentatonic box starts on the low string.
const CAGED = {
  C: { pc: 0, maj: [null, 3, 2, 0, 1, 0], min: [null, 3, 1, 0, 1, null], box: { maj: '3', min: '4' }, color: '#ff9cc0' },
  A: { pc: 9, maj: [null, 0, 2, 2, 2, 0], min: [null, 0, 2, 2, 1, 0], box: { maj: '5', min: '5' }, color: '#ffb562' },
  G: { pc: 7, maj: [3, 2, 0, 0, 0, 3], min: [3, 1, 0, 0, 3, 3], box: { maj: '6', min: '♭7' }, color: '#f4ee7c' },
  E: { pc: 4, maj: [0, 2, 2, 1, 0, 0], min: [0, 2, 2, 0, 0, 0], box: { maj: '1', min: '1' }, color: '#7ff0cf' },
  D: { pc: 2, maj: [null, null, 0, 2, 3, 2], min: [null, null, 0, 2, 3, 1], box: { maj: '2', min: '♭3' }, color: '#a9bcff' },
};
// The seven modes from brightest to darkest. Each one lowers a single note of the one before it.
// sig is the note that gives the mode its sound; q is the pentatonic it grows out of; like is the scale to compare it with.
const MODES = {
  lydian: { name: 'Lydian', q: 'maj', sig: '♯4', add: ['♯4', '7'], like: 'major', about: 'Major with a ♯4.', tip: 'Hold the ♯4 over the first chord and let it float.' },
  major: { name: 'Ionian', q: 'maj', sig: '7', add: ['4', '7'], about: 'The plain major scale.', tip: 'Let the 7 climb one fret to the root. That pull is the major sound.' },
  mixolydian: { name: 'Mixolydian', q: 'maj', sig: '♭7', add: ['4', '♭7'], like: 'major', about: 'Major with a ♭7.', tip: 'Play the ♭7 where you expect the 7. It sounds bluesy and relaxed.' },
  dorian: { name: 'Dorian', q: 'min', sig: '6', add: ['2', '6'], like: 'minor', about: 'Minor with a natural 6.', tip: 'Land on the 6 when the second chord arrives. It is the 3rd of that chord.' },
  minor: { name: 'Aeolian', q: 'min', sig: '♭6', add: ['2', '♭6'], about: 'The plain natural minor scale.', tip: 'Lean on the ♭6, then drop one fret to the 5.' },
  phrygian: { name: 'Phrygian', q: 'min', sig: '♭2', add: ['♭2', '♭6'], like: 'minor', about: 'Minor with a ♭2.', tip: 'Fall from the ♭2 to the root, one fret down.' },
  locrian: { name: 'Locrian', q: 'min', sig: '♭5', add: ['♭2', '♭5', '♭6'], like: 'minor', about: 'Minor with a ♭2 and a ♭5.', tip: 'Keep phrases short and lean on the ♭5. Home never quite settles here.' },
};
// The major scale and the three minors, taught step by step. key: the notes that tell this scale apart from the others.
const BUILDS = {
  major: { name: 'Major', word: 'bright', q: 'maj', add: ['4', '7'], key: ['3'], about: 'The bright one. Most happy songs are built from it.' },
  minor: { name: 'Natural minor', word: 'dark', q: 'min', add: ['2', '♭6'], key: ['♭3'], about: 'The everyday minor scale in rock, pop and folk.' },
  harmminor: { name: 'Harmonic minor', word: 'dramatic', q: 'min', add: ['2', '♭6', '7'], key: ['7'], about: 'Natural minor with the 7 raised one fret, so it pulls harder towards home.', tip: 'Hit the 7 when the V chord arrives, then climb one fret home.' },
  melminor: { name: 'Melodic minor', word: 'smooth', q: 'min', add: ['2', '6', '7'], key: ['6', '7'], about: 'Natural minor with the 6 and 7 both raised one fret. Many players use it going up and natural minor coming down.', tip: 'Climb through the 6 and 7 and land on the root.' },
};
// Notes that differ between two modes: [['3', '♭3']].
const modeMoves = (a, b) => SCALES[a].deg.flatMap((d, i) => (d === SCALES[b].deg[i] ? [] : [[d, SCALES[b].deg[i]]]));
// Every place each shape fits between the nut and maxFret, lowest first. degs: the full scale around the pentatonic, if not plain major or minor.
function cagedShapes(root, q, open, maxFret, degs) {
  const pent = SCALES[q === 'maj' ? 'majpent' : 'minpent'], full = SCALES[q === 'maj' ? 'major' : 'minor'];
  const pcs = Object.fromEntries((degs || full.deg).map(d => [mod(root + degree(d).semi), d]));
  const bx = boxes(root, pent, open), out = [];
  for (const L in CAGED) {
    const c = CAGED[L], base = mod(root - c.pc - (open[0] - 40)), b = bx.find(x => x.d === c.box[q]);
    for (let off = base; off <= maxFret; off += 12) {
      const chord = c[q].flatMap((f, s) => (f === null ? [] : [{ s, f: f + off, d: pcs[mod(open[s] + f + off)] }]));
      if (chord.some(x => x.f > maxFret)) continue;
      const sh = 12 * Math.round((off + 1 - (b.lo + b.hi) / 2) / 12), lo = b.lo + sh, hi = b.hi + sh;
      // At the nut, a note that would fall behind it is played on the next lower string.
      const box = b.cells.map(([s, f]) => { f += sh; const d = pcs[mod(open[s] + f)]; return f < 0 && s ? { s: s - 1, f: f + open[s] - open[s - 1], d } : { s, f, d }; }).filter(x => x.d); // Locrian has no 5, so that note drops out of the box
      const have = new Set(box.map(x => open[x.s] + x.f)), extra = [];
      for (let s = 0; s < 6; s++) for (let f = lo; f <= hi; f++) {
        const d = pcs[mod(open[s] + f)];
        if (d && !have.has(open[s] + f)) { have.add(open[s] + f); extra.push({ s, f, d }); }
      }
      // Some shapes miss one scale note by a fret. Reach for it: one fret down in the minor E shape, one up in the others.
      const at = box.map(x => open[x.s] + x.f), down = L === 'E' && q !== 'maj';
      for (let p = Math.min(...at); p < Math.max(...at); p++) if (pcs[mod(p)] && !have.has(p))
        for (const f of down ? [lo - 1, hi + 1] : [hi + 1, lo - 1]) { let s = open.indexOf(p - f), g = f; if (g < 0 && s > 0) { s--; g = p - open[s]; } if (s < 0 || g < 0 || g > maxFret || have.has(p)) continue; have.add(p); extra.push({ s, f: g, d: pcs[mod(p)] }); }
      const ok = x => x.f >= 0 && x.f <= maxFret, all = [...box, ...chord].filter(ok).map(x => x.f);
      out.push({ L, off, color: c.color, chord, box: box.filter(ok), extra: extra.filter(ok), a: Math.min(...all), b: Math.max(...all) });
    }
  }
  return out.sort((x, y) => x.off + x.a - y.off - y.a);
}

/* ----- naming a chord from the notes being played ----- */
// [suffix, semitones above the root, how unusual it is]; the plainest name that explains the notes wins.
const NAMES = [['', [0, 4, 7], 0], ['m', [0, 3, 7], 0], ['7', [0, 4, 7, 10], 1], ['m7', [0, 3, 7, 10], 1], ['maj7', [0, 4, 7, 11], 1], ['sus4', [0, 5, 7], 1.4], ['sus2', [0, 2, 7], 1.4],
  ['add9', [0, 2, 4, 7], 1.5], ['m add9', [0, 2, 3, 7], 1.7], ['7sus4', [0, 5, 7, 10], 1.6], ['6', [0, 4, 7, 9], 2.3], ['m6', [0, 3, 7, 9], 2.2], ['9', [0, 2, 4, 7, 10], 1.8], ['m9', [0, 2, 3, 7, 10], 1.9], ['maj9', [0, 2, 4, 7, 11], 1.9],
  ['dim', [0, 3, 6], 1.8], ['aug', [0, 4, 8], 2], ['m7♭5', [0, 3, 6, 10], 2], ['dim7', [0, 3, 6, 9], 2.2], ['7sus2', [0, 2, 7, 10], 1.8], ['add4', [0, 4, 5, 7], 1.7], ['6/9', [0, 2, 4, 7, 9], 2], ['7♯9', [0, 3, 4, 7, 10], 2]];
// midi: the notes sounding. Returns { root, sfx, minor, bass, pcs } or null when no name fits well.
// exact: every note must belong to the name. Songs leave it off, so a passing note does not hide the chord.
function nameChord(midi, exact) {
  const pcs = [...new Set(midi.map(m => mod(m)))], bass = mod(Math.min(...midi)); let best = null;
  if (pcs.length < 2) return null;
  if (pcs.length === 2) { const o = pcs.find(p => p !== bass); const root = mod(o - bass) === 7 ? bass : mod(o - bass) === 5 ? o : null; return root === null || (root !== bass && !exact) ? null : { root, sfx: '5', minor: false, bass, pcs }; }
  for (let root = 0; root < 12; root++) for (const [sfx, set, cost] of NAMES) {
    const has = pcs.map(p => mod(p - root)), extra = has.filter(x => !set.includes(x)).length, miss = set.filter(x => !has.includes(x));
    if (!has.includes(0) || extra > (exact ? 0 : 1) || (extra && pcs.length < 4) || miss.some(x => x !== 7) || (miss.length && set.length < 4)) continue;
    const v = cost + extra * 3 + miss.length * .9 + (root === bass ? 0 : 1.9);
    if (v < 5 && (!best || v < best.v)) best = { v, root, sfx, minor: set.includes(3) && !set.includes(4), bass, pcs };
  }
  return best;
}

// Best-fitting key for a set of [pitch class, weight] pairs (Krumhansl-Schmuckler profiles).
const PROFILE = { major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], minor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17] };
function findKey(pairs) {
  const h = Array(12).fill(0); pairs.forEach(([p, w]) => { h[mod(p)] += w; });
  const corr = (a, b) => { const ma = a.reduce((x, y) => x + y) / 12, mb = b.reduce((x, y) => x + y) / 12; let n = 0, da = 0, db = 0; a.forEach((x, i) => { n += (x - ma) * (b[i] - mb); da += (x - ma) ** 2; db += (b[i] - mb) ** 2; }); return n / Math.sqrt(da * db || 1); };
  let best = { root: 9, mode: 'minor', r: -2 };
  for (const mode in PROFILE) for (let k = 0; k < 12; k++) { const r = corr(h.map((_, i) => h[(i + k) % 12]), PROFILE[mode]); if (r > best.r) best = { root: k, mode, r }; }
  return best;
}
