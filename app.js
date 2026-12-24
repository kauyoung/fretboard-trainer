(() => {
const $ = id => document.getElementById(id);
const KEY = 'fretboard-trainer';
const EXPLORE = { scales: 'Scales', chords: 'Chords', intervals: 'Intervals', keys: 'Keys', modes: 'Modes' };
const VIEWS = ['learn', 'lesson', 'caged', 'songs', ...Object.keys(EXPLORE), 'build', 'practice'];

// Saved settings and practice history live in this browser only.
const S = {
  root: 9, scale: 'minpent', box: 0, only: [], hl: null,
  chord: 'maj', grip: 0, int: 6, mode: 'major', deg: 0, prog: 0, bpm: 90,
  label: 'notes', tuning: 'standard', frets: 15, lefty: false,
  drill: 'find', level: 'starter', range: '0-4', stats: {}, heat: false,
  flat: false, pose: 'angled', posed: false, guitar: 'modern', theme: '',
  cq: 'maj', cl: 1, cs: '', shapes: '', game: 'quiz', pk: 9, pq: 'min', ps: 'E', aims: true, jp: 0, jb: 96, watch: 1, eb: [0, 0], md: 'dorian', ms: 'E', bk: 'major', bs: 1, bh: 'E', plan: null, xp: null, lv: 1, fx: true, gp: {}, yt: {}, solo: {}, tips: {}, q: null, qb: 'day', cg: 1, ck: 'A', cf: 0, ci: 0, done: {}, days: {}, unit: '', last: '',
  speed: 1, loop: 0, under: 'shape', showhand: false, ramp: false, mine: true, band: true, met: 90, beats: 4, click: true,
};
// What was saved is checked before it is used: known settings only, of the right kind, with nothing that could act as page code.
const FIRST = JSON.stringify(S);
function plain(v, deep = 0) {
  if (v === null || typeof v === 'boolean' || Number.isFinite(v)) return v;
  if (typeof v === 'string') return v.length < 300 && !/[<>"`]/.test(v) ? v : undefined;
  if (typeof v !== 'object' || deep > 6) return undefined;
  if (Array.isArray(v)) return v.slice(0, 3000).map(x => plain(x, deep + 1) ?? null);
  return Object.fromEntries(Object.entries(v).slice(0, 5000).filter(([k]) => k !== '__proto__' && plain(k) !== undefined).map(([k, x]) => [k, plain(x, deep + 1)]).filter(([, x]) => x !== undefined));
}
try {
  const kind = v => (Array.isArray(v) ? 'list' : typeof v === 'object' ? 'set' : 'one'), old = plain(JSON.parse(localStorage.getItem(KEY) || '{}'));
  for (const k in S) if (old[k] !== undefined && (S[k] === null || old[k] !== null && kind(S[k]) === kind(old[k]))) S[k] = old[k];
  for (const [k, a, b] of [['met', 30, 300], ['jb', 30, 300], ['bpm', 30, 300], ['speed', .1, 2], ['beats', 1, 12], ['frets', 12, 24], ['lv', 1, 999]]) if (!(S[k] >= a && S[k] <= b)) S[k] = JSON.parse(FIRST)[k];
  if (!(S.xp >= 0 && S.xp < 1e9)) S.xp = null;
  for (const k in S.yt) { const y = S.yt[k]; if (!y || ytId(y.v) !== y.v || !Array.isArray(y.p) || !y.p.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) delete S.yt[k]; }
} catch {}
if (S.frets < 15) S.frets = 15; if (S.under !== 'none') S.under = 'shape';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

let view = 'learn', LS = null;
// What the neck shows: a lesson borrows one of the other views.
const shown = () => (view === 'lesson' ? LS.show?.v || '' : view);
// In a song: either following it (rolling) or looking at one of its chords in other places (cur.alt).
const solo = () => view === 'lesson' && !!LS.chords, asSong = () => view === 'songs' || solo(); // a solo lesson has a band and plays like a song
const inSong = () => !!cur && view === 'songs', other = () => (inSong() ? cur.alt : null);
let F = null; // playing a scale or lesson on a real guitar
const rolling = () => !!cur && !F && !other() && (view === 'songs' || (view === 'lesson' && !!LS.lick));
const cagedTuning = () => (S.tuning === 'half' && !guided() ? 'half' : 'standard');
const open = () => (F ? F.open : rolling() || other() ? cur.open : TUNINGS[['caged', 'modes', 'build'].includes(shown()) || (view === 'practice' && (S.game !== 'quiz' || ['shape', 'mode'].includes(S.drill))) ? cagedTuning() : S.tuning].open);
const fretsSet = () => Math.min(S.frets, in3d() ? fretsOn(S.guitar) : 24);
const nf = () => (F ? F.nf : rolling() || other() ? cur.frets : guided() ? 15 : Math.max((game() && !drilling() ? gameList() : shown() === 'modes' ? modeList() : shown() === 'build' ? buildList() : []).some(h => topOf(h) > 15) ? 18 : 0, fretsSet()));
// The chosen guitar. A song that climbs past its last fret borrows the 24-fret one.
const fretsOn = id => (GUITARS.find(g => g.id === id) || GUITARS[0]).frets, wanted = () => ((rolling() || other()) && cur.frets > fretsOn(S.guitar) ? GUITARS[0].id : S.guitar);
let axe = S.guitar;
function restring() {
  const id = wanted(); if (!in3d() || id === axe) return; axe = id; toast('Setting up the guitar.');
  setTimeout(async () => { if (axe !== id || !N3) return; await N3.guitar(id); $('toast').classList.remove('on'); drawBoard(); drawDots(dotsNow()); }, 60);
}
// String labels, low to high. The high E is written e, so the two E strings cannot be mixed up. Notes on the neck stay capital.
const stringNames = o => o.map((m, i) => { const n = ROOTS[mod(m)].slice(-1)[0]; return i === o.length - 1 && n[0] === 'E' ? 'e' + n.slice(1) : n; });
const pcAt = (s, f) => mod(open()[s] + f);
// Colour on a note always means its CAGED shape. Where no shape applies, a note is plain. The root has a white ring.
const PLAIN = '#cbc4b8';
const stdTuned = o => [5, 5, 5, 4, 5].every((g, i) => o[i + 1] - o[i] === g);
const owned = h => h.own1 ||= new Set([...h.box, ...h.chord, ...h.extra].map(c => c.s + '-' + c.f));
// The CAGED shape a set of fretted notes is built on, if at least three of them belong to it.
function shapeOf(on, pc, minor, o, top) {
  let h = null, best = 2; if (!stdTuned(o)) return null;
  cagedShapes(pc, minor ? 'min' : 'maj', o, top).forEach(x => { const v = x.chord.filter(y => on.has(y.s + '-' + y.f)).length - x.chord.length * .01; if (v > best) { best = v; h = x; } });
  return h;
}
const gripShape = (g, pc, deg) => (deg.some(d => /[♭♯]5/.test(d)) ? null : shapeOf(new Set(g.flatMap((f, s) => (f === null ? [] : [s + '-' + f]))), pc, deg.includes('♭3'), open(), 24));
// Every note of a chord built on a shape takes that shape's colour, added 6ths and 7ths too.
const gripFill = h => (h ? h.color : PLAIN);
const gripTag = (h, g) => { const fs = g.filter(f => f !== null); return h ? [{ id: 'grip', a: Math.min(...fs), b: Math.max(...fs), color: h.color, letter: h.L, text: `${h.L} shape`, on: true, bare: true }] : []; };
// A scale or chord over the whole neck: every shape it runs through, lowest first.
const neckShapes = (deg, past = 0) => (stdTuned(open()) && deg.some(d => d === '3' || d === '♭3') ? cagedShapes(S.root, deg.includes('3') ? 'maj' : 'min', open(), nf() + past, deg.length > 4 ? deg : undefined) : []);
function shapeFills(list, first) {
  const by = {}; (first ? [first, ...list.filter(h => h !== first)] : list).forEach(h => owned(h).forEach(k => { const b = by[k]; if (!b) by[k] = { fill: h.color, h }; else if (!b.fill2 && b.fill !== h.color && b.h !== first) b.fill2 = h.color; }));
  return (s, f) => { const b = by[s + '-' + f]; return { fill: b?.fill || PLAIN, fill2: b?.fill2 }; };
}

/* ---------- sound ---------- */
function pluck(midi, when = 0, len = 2.2) { try { const tone = inSong() ? Sound.toneFor(cur.song.tracks[P.track].prog) : 'clean'; Sound.string(midi, Sound.ctx().currentTime + .02 + when, len, { rel: .4, tone, gain: LEVEL[tone] }); } catch {} }
let timers = [], playing = null, J = null, jamT = 0, jamBar = -1, jamAim = false;
const later = (fn, s) => timers.push(setTimeout(fn, s * 1000));
function stop() { timers.forEach(clearTimeout); timers = []; playing = null; clearInterval(jamT); jamBar = -1; jamAim = false; tuning = false; mref = null; jamRun++; Sound.useRecorded(false); J?.stop(); P?.stop(); }
// Until the 3D guitar is ready, calls to it do nothing.
const LATER = new Proxy({}, { get: () => () => {} });
let N3 = LATER, P = null, tab = null, cur = null;
// On a phone the flat neck is far easier to read while practising, so it is used there until a guitar view is chosen in Settings.
const flat = () => S.flat || ((F || view === 'practice' || (shown() === 'build' && S.bs === 5)) && !S.posed && innerWidth < 700), in3d = () => N3 && !flat();
function pulse(s, f, c) {
  if (in3d()) return N3.pulse(s, f, c);
  const g = $('neck').querySelector(`.dot[data-k="${s}-${f}"]`);
  if (!g) return;
  g.classList.remove('hit'); g.getBoundingClientRect(); g.classList.add('hit');
}
function playCells(cells, gap) {
  stop(); playing = 'line';
  cells.forEach(([s, f], i) => later(() => { pluck(open()[s] + f, 0, gap * 1.6); pulse(s, f); }, i * gap));
  later(() => { playing = null; drawPlay(); }, cells.length * gap);
  drawPlay();
}
function strum(g) {
  let i = 0;
  g.forEach((f, s) => { if (f !== null) { pluck(open()[s] + f, .032 * i++, 1.9); pulse(s, f); } });
}

/* ---------- the neck ---------- */
const GAP = 38, TOP = 26, NUT = 84;
let geo = {};
let drawnTo = 0;
// Every note is the same rounded square, as on the 3D neck. sqHalf is its second half, for a note in two shapes.
const sq = (x, y, h, more = '') => `<rect x="${x - h}" y="${y - h}" width="${2 * h}" height="${2 * h}" rx="${h * .78}"${more}/>`;
const sqHalf = (x, y, h, d) => { const r = h * .78; return `M${x} ${y - h}h${d * (h - r)}a${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${d * r} ${r}v${2 * (h - r)}a${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${-d * r} ${r}h${-d * (h - r)}`; };
function drawBoard() {
  flatKey = ''; dirty = true; drawnTo = nf();
  if (in3d()) return N3.setup({ openNames: stringNames(open()), lefty: S.lefty, frets: nf() });
  const N = nf(), W = Math.max($('wrap').clientWidth || 900, NUT + N * 56), H = TOP * 2 + GAP * 5 + 24;
  const span = W - NUT - 10, end = 1 - 2 ** (-N / 12);
  const raw = f => NUT + span * (.5 * f / N + .5 * (1 - 2 ** (-f / 12)) / end);
  const X = x => (S.lefty ? W - x : x);
  const cx = f => X(f ? (raw(f) + raw(f - 1)) / 2 + (raw(f) - raw(f - 1)) * .06 : NUT - 30);
  const y = s => TOP + (5 - s) * GAP;
  geo = { cx, y, N, W, edge: f => (f < 0 ? 0 : f ? raw(f) : NUT), X };
  const bot = TOP + GAP * 5, rx = (a, b) => Math.min(X(a), X(b));
  let h = `<defs><linearGradient id="wood" x2="0" y2="1"><stop stop-color="#46291e"/><stop offset=".5" stop-color="#38201a"/><stop offset="1" stop-color="#2b1712"/></linearGradient>
  <linearGradient id="wire"><stop stop-color="#8f8478"/><stop offset=".45" stop-color="#fff8ea"/><stop offset="1" stop-color="#6f6459"/></linearGradient></defs>
  <rect width="${W}" height="${bot + TOP}" fill="url(#wood)"/>`;
  for (let i = 0; i < 26; i++) {
    const gy = 6 + (i * 41) % (bot + TOP - 12), gx = (i * 337) % W, l = 160 + (i * 97) % 300;
    h += `<path d="M${gx} ${gy}q${l / 2} ${i % 2 ? 5 : -5} ${l} 0" fill="none" stroke="${i % 3 ? '#1d0e0a' : '#5e3a2c'}" stroke-opacity=".5"/>`;
  }
  h += `<rect x="${rx(0, NUT - 4)}" width="${NUT - 4}" height="${bot + TOP}" fill="#26282d"/><rect x="${rx(NUT - 7, NUT)}" width="7" height="${bot + TOP}" fill="#fff6e3"/>
  <rect width="${W}" height="3" fill="#17110f"/><rect y="${bot + TOP - 3}" width="${W}" height="3" fill="#17110f"/>`;
  for (let f = 1; f <= N; f++) {
    const two = f % 12 === 0, m = two || [3, 5, 7, 9].includes(f % 12);
    if (m) (two ? [1.5, 3.5] : [2.5]).forEach(v => h += `<circle cx="${cx(f)}" cy="${TOP + v * GAP}" r="8.5" fill="#837b73" opacity=".75"/>`);
    h += `<rect x="${X(raw(f)) - 2.5}" y="4" width="5" height="${bot + TOP - 8}" fill="url(#wire)"/>`;
    h += `<text x="${cx(f)}" y="${bot + TOP + 13}" font-size="${m ? 17 : 14}" class="fn${m ? ' m' : ''}">${f}</text>`;
  }
  for (let s = 0; s < 6; s++) {
    const w = 1.3 + (5 - s) * .55;
    h += `<rect y="${y(s) + 3}" width="${W}" height="${w}" fill="#000" opacity=".35"/><rect y="${y(s) - w / 2}" width="${W}" height="${w}" fill="${s < 3 ? '#d8b98a' : '#e9e6e0'}"/>`;
  }
  for (let s = 0; s < 6; s++) h += `<text class="os" x="${X(17)}" y="${y(s) + 1}" font-size="16" font-weight="700" fill="#fff" stroke="#26282d" stroke-width="5" paint-order="stroke">${stringNames(open())[s]}</text>`;
  h += '<g id="shade"></g><g id="dots"></g>';
  for (let s = 0; s < 6; s++) for (let f = 0; f <= N; f++) {
    const a = f ? raw(f - 1) : 0, b = f ? raw(f) : NUT;
    h += `<rect class="c" data-s="${s}" data-f="${f}" x="${rx(a, b)}" y="${y(s) - GAP / 2}" width="${b - a}" height="${GAP}"/>`;
  }
  h += '<g id="cur"></g>';
  const n = $('neck');
  n.setAttribute('width', W); n.setAttribute('height', H); n.setAttribute('viewBox', `0 0 ${W} ${H}`);
  n.innerHTML = h;
  if (S.lefty && !drawBoard.was) $('wrap').scrollLeft = W;
  drawBoard.was = S.lefty;
}
// cells: {s, f, text, fill, root, dim, line:[s,f]}
function drawDots(cells) {
  if (in3d()) return N3.sync(cells.filter(c => c.f <= nf()), { range: drilling() && !NOBOX.includes(S.drill) ? bounds() : null, regions: regionsNow(), barre: barreNow(), instant: rolling() });
  if (!geo.cx) drawBoard();
  const { cx, y } = geo;
  let sh = '';
  if (drilling() && !NOBOX.includes(S.drill)) {
    const [a, b] = bounds(), e = geo.edge, box = (p, q) => q > p ? `<rect x="${Math.min(geo.X(p), geo.X(q))}" width="${q - p}" height="${TOP * 2 + GAP * 5}" fill="#160605" opacity=".62"/>` : '';
    sh = (a ? box(0, e(a - 1)) : '') + box(e(b), geo.W);
  }
  // Names sit in a strip above the top string, so they never cover a note.
  const tags = [], areas = regionsNow(), strip = (areas.length || rolling()) && !tabTags() ? 40 : 0, nk = $('neck'), full = TOP * 2 + GAP * 5 + 24;
  nk.setAttribute('viewBox', `0 ${-strip} ${geo.W} ${full + strip}`); nk.setAttribute('height', full + strip);
  areas.forEach(q => {
    const e = geo.edge, p = e(q.a - 1), w = e(q.b) - p, X = Math.min(geo.X(p), geo.X(p + w));
    if (!q.bare) sh += `<rect x="${X}" y="4" width="${w}" height="${TOP * 2 + GAP * 5 - 8}" rx="10" fill="${q.color}" opacity="${q.on ? .3 : .1}"/>`;
    if (q.path && q.on) sh += `<path d="M${q.path.map(([s, f]) => cx(f) + ' ' + y(s)).join('L')}" fill="none" stroke="${q.color}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>`;
    const t = q.text ? q.text + (q.sub ? `, ${q.sub}` : '') : q.letter; if (!q.mute) tags.push({ x: X + w / 2, w: Math.max(28, t.length * 8.6 + 24), t, q });
  });
  let edge = 4; tags.sort((a, b) => a.x - b.x).forEach(g => { const l = Math.max(edge, g.x - g.w / 2); edge = l + g.w + 8; sh += `<rect x="${l}" y="-37" width="${g.w}" height="32" rx="16" fill="${g.q.color}" opacity="${g.q.on || g.q.next ? 1 : .55}"/><text x="${l + g.w / 2}" y="-20.5" font-size="16" font-weight="700" fill="#0f172a">${g.t}</text>`; });
  const br = barreNow(); if (br) sh += `<path d="M${cx(br.f)} ${y(br.a)}V${y(br.b)}" stroke="#fff3df" stroke-width="20" stroke-linecap="round"/>`;
  $('shade').innerHTML = sh;
  cells = cells.filter(c => c.f >= 0 && c.f <= geo.N).sort((a, b) => !!b.dim - !!a.dim);
  const was = drawDots.on || new Set(), key = c => `${c.s}-${c.f}`; drawDots.on = new Set(cells.map(key)); // notes that were not there before fade in
  $('dots').innerHTML = cells.filter(c => c.line).map(c =>
    `<line x1="${cx(c.f)}" y1="${y(c.s)}" x2="${cx(c.line[1])}" y2="${y(c.line[0])}" stroke="#fff6e3" stroke-width="4" stroke-linecap="round" opacity="${c.dim ? .3 : .9}"/>`).join('') +
  cells.map(c => {
    const X = cx(c.f), Y = y(c.s), t = c.text ?? '';
    if (c.aim) { const q = 21, k = 9; return `<g class="dot aim"><path d="${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => `M${X + a * q} ${Y + b * (q - k)}V${Y + b * q}H${X + a * (q - k)}`).join('')}"/></g>`; }
    const kind = c.low === 2 ? 'spot' : c.low || c.ghost || c.dim ? 'ring' : 'solid', r = kind === 'spot' ? 6 : kind === 'ring' ? 13 : c.big ? 18 : 15, hd = S.lefty ? -1 : 1;
    const shape = `${sq(X, Y, r)}${c.fill2 && kind === 'solid' ? `<path d="${sqHalf(X, Y, r, hd)}" fill="${c.fill2}"/>` : c.fill2 && kind === 'ring' ? `<path d="${sqHalf(X, Y, r, hd)}" fill="none" stroke="${c.fill2}" stroke-width="2.6"/>` : ''}${c.root ? sq(X, Y, kind === 'ring' ? r + 2 : r, ' class="rt"') : ''}`;
    return `<g class="dot ${kind}${c.dim && !c.ghost || c.faint ? ' dim' : ''}${was.has(key(c)) ? '' : ' new'}" data-k="${c.s}-${c.f}" style="--c:${c.fill}"><g class="k">${shape}<text x="${X}" y="${Y + 1}" font-size="${(t.length > 2 ? 13 : 16) - (kind === 'ring' ? 2 : 0)}">${t}</text></g></g>`;
  }).join('');
}
function toneCells(root, degs, fn) {
  const by = {};
  degs.forEach(d => by[mod(pcOf(root) + degree(d).semi)] = d);
  const out = [];
  for (let s = 0; s < 6; s++) for (let f = 0; f <= nf(); f++) {
    const d = by[pcAt(s, f)];
    if (d) out.push({ s, f, d, root: d === '1', fill: PLAIN, text: markText(root, d), ...fn(s, f, d) });
  }
  return out;
}

/* ---------- what is on screen now ---------- */
const scaleCtx = () => { const sc = SCALES[S.scale], name = rootName(S.root, sc.deg); return { sc, name, bx: boxes(S.root, sc, open()) }; };
// A chosen position takes the colour of the shape it overlaps most.
function scaleShape(list) { const cells = S.box && scaleCtx().bx[S.box - 1]?.cells; if (!cells || !list.length) return null; const n = h => cells.filter(c => owned(h).has(c.join('-'))).length; return list.reduce((a, h) => (n(h) > n(a) ? h : a)); }
const scaleFills = () => { const l = neckShapes(SCALES[S.scale].deg, 5); return shapeFills(l, scaleShape(l)); };
const chordCtx = () => { const ch = CHORDS[S.chord], name = rootName(S.root, ch.deg, true); return { ch, name, gs: voicings(S.root, S.chord, open()).slice(0, 8) }; };
const intName = () => ROOTS[S.root][S.root === 6 ? 0 : ROOTS[S.root].length - 1];
function keyCtx() {
  const sc = SCALES[S.mode], name = rootName(S.root, sc.deg, S.root === 3);
  const tri = triadsIn(S.root, name, sc.deg);
  const sharps = sc.deg.map(d => spell(name, d)).filter(n => n.length > 1);
  return { sc, name, tri, acc: sharps, prog: PROGS[S.mode][S.prog] || PROGS[S.mode][0] };
}
let bar = -1;
function keyChord(k) {
  const step = bar >= 0 ? k.prog.c[bar] : [S.deg], t = k.tri[step[0]], q = step[1] || t.q;
  return { root: t.root, pc: t.pc, q, roman: roman(t.d, q) };
}
const lowest = (pc, q) => { const v = voicings(pc, q, open()); return v.find(x => x.p <= 7) || v[0]; };

function dotsNow() {
  if (F) return followCells();
  const view = shown();
  if (rolling()) return underCells();
  if (other()) return altCells();
  if (!view || view === 'learn' || view === 'songs') return [];
  if (view === 'caged') return cagedCells();
  if (view === 'build') return buildCells();
  if (view === 'modes') return modeCells(modeList(), modeNow(), modeName());
  if (view === 'scales') {
    const { sc, name, bx } = scaleCtx();
    const inBox = S.box ? new Set(bx[S.box - 1]?.cells.map(c => c.join('-'))) : null;
    const hl = S.hl && new Set(chordPcs(S.hl.pc, S.hl.q));
    const fills = scaleFills();
    return toneCells(name, sc.deg, (s, f, d) => ({ ...fills(s, f), dim: (inBox && !inBox.has(s + '-' + f)) || (S.only.length && !S.only.includes(d)) || (hl && !hl.has(pcAt(s, f))) }));
  }
  if (view === 'chords' && naming) return namingCells();
  if (view === 'chords') {
    const { ch, name, gs } = chordCtx(), g = S.grip >= 0 && gs[S.grip]?.g, h = g && gripShape(g, S.root, ch.deg), all = !g && shapeFills(neckShapes(ch.deg, 5));
    return toneCells(name, ch.deg, (s, f) => ({ ...(g ? { fill: g[s] === f ? gripFill(h) : PLAIN } : all(s, f)), dim: S.grip >= 0 && g && g[s] !== f }));
  }
  if (view === 'intervals') {
    const name = intName(), iv = INTERVALS[S.int], semi = degree(iv.d).semi, o = open(), out = [];
    // Each root is joined to its nearest interval note on the strings above it.
    const cells = toneCells(name, iv.d === '8' ? ['1'] : ['1', iv.d], () => ({}));
    cells.forEach(c => {
      if (c.d === '1') {
        const to = [0, 1, 2, 3].map(k => [c.s + k, c.f + o[c.s] + semi - (o[c.s + k] ?? NaN)])
          .filter(([, f]) => f >= 0 && f <= nf() && Math.abs(f - c.f) <= 4)
          .sort((a, b) => Math.abs(a[1] - c.f) + a[0] * .1 - Math.abs(b[1] - c.f) - b[0] * .1)[0];
        if (to) c.line = to;
      }
      out.push(c);
    });
    return out;
  }
  if (view === 'keys') {
    const k = keyCtx(), c = keyChord(k), g = lowest(c.pc, c.q)?.g;
    const h = g && gripShape(g, c.pc, CHORDS[c.q].deg), tones = toneCells(c.root, CHORDS[c.q].deg, (s, f) => ({ fill: g && g[s] === f ? gripFill(h) : PLAIN, dim: g && g[s] !== f }));
    return tones;
  }
  return game() === 'echo' ? echoCells() : game() === 'jam' ? jamCells() : drillDots();
}

/* ---------- small pictures ---------- */
function gripSvg(v, root, q, shade) {
  const fr = v.g.filter(f => f > 0), base = Math.max(...fr) <= 4 ? 1 : v.p, X = i => 24 + i * 16, Y = r => 24 + r * 21;
  const byPc = {}; CHORDS[q].deg.forEach(d => byPc[mod(pcOf(root) + degree(d).semi)] = d);
  const own = shade ? null : gripShape(v.g, pcOf(root), CHORDS[q].deg);
  let h = '';
  for (let i = 0; i < 6; i++) h += `<path d="M${X(i)} 24v84" stroke="var(--soft)"/>`;
  for (let r = 0; r < 5; r++) h += `<path d="M24 ${Y(r)}h80" stroke="var(--soft)" stroke-width="${r || base > 1 ? 1 : 5}"/>`;
  if (base > 1) h += `<text x="11" y="${Y(.5) + 5}" font-size="14" text-anchor="middle" fill="var(--ink)">${base}</text>`;
  if (v.barre) h += `<path d="M${X(v.barre[1])} ${Y(v.barre[0] - base + .5)}H${X(v.barre[2])}" stroke="var(--ink)" stroke-width="7" stroke-linecap="round"/>`;
  v.g.forEach((f, s) => {
    const i = s;
    if (f === null) h += `<path d="M${X(i) - 4} 8l8 8m0-8l-8 8" stroke="var(--ink)" stroke-width="2"/>`;
    else {
      const d = byPc[mod(open()[s] + f)], cy = f ? Y(f - base + .5) : 12;
      const r = f ? 6.8 : 5, paint = shade || gripFill(own);
      h += d === '1' ? sq(X(i), cy, r + 1.9, ' fill="#1c1b1a"') + sq(X(i), cy, r + 1.2, ' fill="#fff"') + sq(X(i), cy, r - .7, ` fill="${paint}"`) : sq(X(i), cy, r - .5, ` fill="${paint}" stroke="#0f172a" stroke-width="1.5"`);
    }
  });
  return `<svg viewBox="0 0 116 114" aria-hidden="true"${S.lefty ? ' style="transform:scaleX(-1)"' : ''}>${S.lefty ? h.replace(/<text x="11"/, '<text transform="translate(22 0) scale(-1 1)" x="11"') : h}</svg>`;
}
const gripText = g => g.map(f => f ?? 'x').join(' ');
function ruler(name, degs, act) {
  const at = {}; degs.forEach(d => at[mod(degree(d).semi)] = d); at[12] = '1';
  let h = `<div class="ruler" style="--c:${[...Array(13).keys()].map(i => (at[i] ? 'minmax(0,1fr)' : '5px')).join(' ')}">`; // --c: on a phone the skipped frets shrink, so the notes are wide enough to tap
  for (let i = 0; i <= 12; i++) {
    const d = at[i];
    h += d ? `<button id="ru${i}"${d === '1' ? ' class="rt"' : ''} style="opacity:${act && S.only.length && !S.only.includes(d) ? .4 : 1}" data-a="${act ? 'only' : 'tone'}" data-v="${act ? d : i}" ${act ? `aria-pressed="${S.only.includes(d)}"` : ''}>${d}<small>${spell(name, d)}</small></button>` : '<i></i>';
  }
  return h + '</div>';
}
function steps(degs) {
  const at = [...degs.map(d => degree(d).semi), 12];
  return `<div class="steps" style="--n:${at.length}" aria-label="Steps between notes">${at.slice(1).map((b, i) => `<span style="grid-column:span ${(b - at[i]) * 2};--k:${b - at[i] - 1}"><em>${['', '½', '1', '1½', '2'][b - at[i]]}</em></span>`).join('')}</div>`;
}
const btn = (a, v, t, on, x = '') => `<button id="${a}-${v}" data-a="${a}" data-v="${v}"${on === undefined ? '' : ` aria-pressed="${!!on}"`} ${x}>${t}</button>`;
const opts = (o, v) => o.map(([k, n]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${n}</option>`).join('');
const sel = (id, label, o, v) => `<label for="${id}">${label}<select id="${id}" data-c="${id}">${opts(o, v)}</select></label>`;
function rootRow(degs, flat) {
  return `<div class="roots" role="group" aria-label="Root note">${ROOTS.map((_, i) => btn('root', i, rootName(i, degs, flat), i === S.root)).join('')}</div>`;
}
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

/* ---------- views ---------- */
const COMMON = ['maj', 'min', '7', 'maj7', 'm7', 'sus4'];
const V = {
  scales() {
    const { sc, name, bx } = scaleCtx();
    if (S.box > bx.length) S.box = 0;
    const pcs = [...new Set(sc.deg.map(d => mod(S.root + degree(d).semi)))].sort().join();
    const same = Object.entries(SCALES).flatMap(([k, o]) => ROOTS.map((_, r) => [k, r, o])).filter(([k, r, o]) => !(k === S.scale && r === S.root) && [...new Set(o.deg.map(d => mod(r + degree(d).semi)))].sort().join() === pcs);
    const tri = triadsIn(S.root, name, sc.deg);
    return {
      title: `${name} ${sc.name}`, sub: sc.feel,
      ctl: rootRow(sc.deg) + `<div class="row">${sel('scale', '<span class="sr">Scale</span>', Object.entries(SCALES).map(([k, o]) => [k, o.name[0].toUpperCase() + o.name.slice(1)]), S.scale)}
        <div class="seg" role="group" aria-label="Position">${btn('box', 0, 'All', S.box === 0, 'aria-label="Whole neck"')}${bx.map((b, i) => btn('box', i + 1, i + 1, S.box === i + 1, `aria-label="Position ${i + 1}, frets ${b.lo} to ${b.hi}"`)).join('')}</div></div>`,
      play: btn('playscale', 0, playing ? 'Stop' : 'Play', undefined, 'class="go"') + followBtn() + btn('tobuild', 0, 'Learn it', undefined, 'aria-label="Learn the major and minor scales step by step"'),
      body: `<div class="stack"><section class="card"><h2>How the scale is built</h2>${ruler(name, sc.deg, 1)}${steps(sc.deg)}
        <p class="note">1 means two frets, ½ means one. Tap a note to pick it out on the neck${S.only.length ? '. ' : '.'}${S.only.length ? btn('clear', 0, 'Show all') : ''}</p></section>
      <div class="two"><section class="card"><h2>Chords inside it</h2><div class="chs">${tri.map((c, i) => `<button id="hl-${i}" data-a="hl" data-v="${c.pc},${c.q}" aria-pressed="${!!S.hl && S.hl.pc === c.pc && S.hl.q === c.q}">${c.root}${CHORDS[c.q].sfx}<small>${c.roman}</small></button>`).join('')}</div>
        <p class="note">Tap one to light up its notes within the scale. Aim for those notes when that chord is playing.</p></section>${same.length ? `
      <section class="card"><h2>Same notes as</h2><div class="row">${same.map(([k, r, o]) => btn('same', k + '_' + r, `${rootName(r, o.deg)} ${o.name}`)).join('')}</div><p class="note">A different home note, with every dot in the same place.</p></section>` : ''}</div></div>`,
    };
  },
  chords() {
    if (naming) return namingView();
    const { ch, name, gs } = chordCtx();
    if (S.grip >= gs.length) S.grip = 0;
    return {
      title: `${name}${ch.sfx || ' major'}`, sub: `${ch.name[0].toUpperCase() + ch.name.slice(1)} chord: ${ch.deg.map(d => spell(name, d)).join(', ')}.`,
      ctl: rootRow(ch.deg, true) + `<div class="row">${COMMON.map(k => btn('chord', k, { maj: 'Major', min: 'Minor' }[k] || CHORDS[k].sfx, k === S.chord)).join('')}${sel('chordx', '<span class="sr">More chords</span>', [['', 'More chords'], ...Object.keys(CHORDS).filter(k => !COMMON.includes(k)).map(k => [k, CHORDS[k].name[0].toUpperCase() + CHORDS[k].name.slice(1)])], COMMON.includes(S.chord) ? '' : S.chord)}${btn('namer', 1, 'Name my chord')}</div>`,
      play: btn('strum', 0, 'Strum', undefined, 'class="go"') + btn('arp', 0, playing ? 'Stop' : 'One at a time'),
      body: `<div class="stack"><section class="card"><h2>Ways to play it</h2><div class="cards">${gs.map((v, i) => btn('grip', i, `${gripText(v.g)}${gripSvg(v, name, S.chord)}`, i === S.grip, `aria-label="Grip ${gripText(v.g)}"`)).join('')}${btn('grip', -1, 'Every chord tone on the neck', S.grip < 0)}</div>
        <p class="note">Written from the thickest string to the thinnest; x means don't play it. Notes with a white ring are roots.</p></section>
      <section class="card"><h2>Chord formula</h2>${ruler(name, ch.deg)}<p class="note">Tap a tone to hear it against the root.</p></section></div>`,
    };
  },
  intervals() {
    const name = intName(), iv = INTERVALS[S.int], semi = degree(iv.d).semi;
    return {
      title: iv.name, sub: `From ${name} to ${iv.d === '8' ? `the next ${name}` : spell(name, iv.d)}: ${semi} fret${semi > 1 ? 's' : ''} up one string.`,
      ctl: rootRow(['1'], true),
      play: btn('playint', 0, 'Play', undefined, 'class="go"'),
      body: `<section class="card"><h2>Choose an interval</h2><div class="ints">${INTERVALS.map((v, i) => btn('int', i, `<span class="pill">${v.d}</span><span>${v.name}<small>${degree(v.d).semi} semitone${i ? 's' : ''}. Starts ${v.tune}.</small></span>`, i === S.int)).join('')}</div>
        <p class="note">Lines join each root to its nearest ${iv.name.toLowerCase()} above. In standard tuning the shape shifts by one fret whenever it crosses from the G string to the B string.</p></section>`,
    };
  },
  keys() {
    const k = keyCtx(), c = keyChord(k), n = k.acc.length, flat = k.acc[0]?.includes('♭');
    const order = (flat ? 'BEADGCF' : 'FCGDAEB').split('').filter(l => k.acc.some(a => a[0] === l)).map(l => k.acc.find(a => a[0] === l));
    return {
      title: `Key of ${k.name} ${S.mode}`, sub: `${n ? `${n} ${flat ? 'flat' : 'sharp'}${n > 1 ? 's' : ''}: ${order.join(', ')}.` : 'No sharps or flats.'} Showing ${c.root}${CHORDS[c.q].sfx}.`,
      ctl: `<div class="chs">${k.tri.map((t, i) => btn('deg', i, `${t.root}${CHORDS[t.q].sfx}<small>${t.roman}</small>`, bar < 0 ? i === S.deg : k.prog.c[bar][0] === i)).join('')}</div>`,
      play: btn('jamkey', 0, 'Backing track', undefined, 'class="go"'),
      body: `<div class="two"><section class="card"><h2>Circle of fifths</h2>${wheel(k)}<p class="note">Tap a key. Outer ring is major, inner ring is its relative minor. One step clockwise adds a sharp or removes a flat. The six shaded keys share this key's main chords.</p></section></div>`,
    };
  },
  modes() {
    const m = modeNow(), M = MODES[m], name = modeName(), ks = Object.keys(MODES), sc = SCALES[m], home = ks.indexOf(m), like = MODES[S.md].like;
    const par = rootName(mod(S.root - degree(SCALES.major.deg[[3, 0, 4, 1, 5, 2, 6][home]]).semi), SCALES.major.deg);
    return {
      title: `${name} ${M.name}`, sub: M.like ? sc.feel : m === 'major' ? 'The major scale. Bright and settled.' : 'The natural minor scale. Dark and serious.',
      play: btn('playmode', 0, playing === 'mode' ? 'Stop' : 'Play', undefined, 'class="go"') + (like ? btn('cmp', 0, playing === 'cmp' ? 'Stop' : 'Compare', undefined, `aria-label="${playing === 'cmp' ? 'Stop' : `Compare with ${like}`}"`) : '') + followBtn(),
      ctl: `<div class="lab"><span>Mode, from bright to dark</span><div class="modes" role="group" aria-label="Mode">${ks.map(k => btn('md', k, `${MODES[k].name}<small>${MODES[k].like ? MODES[k].sig : k}</small>`, k === m)).join('')}</div></div>${modeLine()}<div class="row pick" role="group" aria-label="Shape"><span>Shape</span>${btn('ms', '', 'All', !S.ms)}${[...'CAGED'].map(L => btn('ms', L, L, S.ms === L, `style="--s:${CAGED[L].color}" aria-label="${L} shape"`)).join('')}</div><div class="lab"><span>Root</span>${rootRow(sc.deg, S.root === 3)}</div>` + (view === 'lesson' ? modeKey() : firstTime('modes', modeKey)),
      body: `<div class="stack"><section class="card"><h2>One note at a time</h2><div class="stair">${ks.map((k, i) => { const at = {}; SCALES[k].deg.forEach(d => at[degree(d).semi] = d); const mv = i ? modeMoves(ks[i - 1], k)[0][1] : ''; return `<button id="stair-${k}" data-a="md" data-v="${k}" aria-pressed="${k === m}" aria-label="${MODES[k].name}: ${SCALES[k].deg.join(' ')}"><b>${MODES[k].name}</b>${DEG12.map((_, j) => `<i class="${at[j] ? 'has' : ''}${at[j] === '1' ? ' rt' : ''}${mv && at[j] === mv ? ' mv' : ''}">${at[j] || ''}</i>`).join('')}</button>`; }).join('')}</div>
        <p class="note">Every box is one fret. The filled note is the one that dropped from the row above.${m === 'major' ? '' : ` ${name} ${M.name} has the same notes as ${par} major, but ${name} is home.`}</p></section>
        <section class="card"><h2>Make it sound like ${M.name}</h2><p>${M.tip}</p><div class="row" style="margin-top:16px">${btn('modejam', 0, `Backing track in ${name} ${M.name}`, undefined, 'class="go"')}${btn('drillmode', 0, 'Quiz me by ear')}</div></section></div>`,
    };
  },
  practice: () => ({ echo: echoView, jam: jamView }[S.game] || drillView)(),
};
function wheel(k) {
  const P = (r, a) => { const t = (a - 90) * Math.PI / 180; return [200 + r * Math.cos(t), 200 + r * Math.sin(t)].map(v => v.toFixed(1)).join(' '); };
  const seg = (r1, r2, i) => `M${P(r1, i * 30 - 15)}A${r1} ${r1} 0 0 1 ${P(r1, i * 30 + 15)}L${P(r2, i * 30 + 15)}A${r2} ${r2} 0 0 0 ${P(r2, i * 30 - 15)}Z`;
  const here = mod((S.mode === 'major' ? S.root : S.root + 3) * 7);
  let h = '';
  for (let i = 0; i < 12; i++) [['major', 196, 128, 162, 25], ['minor', 128, 68, 99, 18]].forEach(([m, a, b, mid, fs]) => {
    const pc = mod(i * 7 + (m === 'minor' ? 9 : 0)), nm = rootName(pc, SCALES[m].deg, pc === 3), [x, y] = P(mid, i * 30).split(' ');
    const on = pc === S.root && m === S.mode, near = [0, 1, 11].includes(mod(i - here));
    h += `<g id="w${m}${i}" tabindex="0" role="button" aria-label="${nm} ${m}" data-a="key" data-v="${pc},${m}" class="${on ? 'on' : near ? 'in6' : ''}"><path d="${seg(a, b, i)}"/><text x="${x}" y="${y}" font-size="${fs}">${nm}${m === 'minor' ? 'm' : ''}</text></g>`;
  });
  const n = k.acc.length;
  wheelTo = -here * 30;
  return `<svg id="wheel" viewBox="0 0 400 400" role="group" aria-label="Circle of fifths"><g id="spin">${h}</g><text x="200" y="188" font-size="42">${n || 0}</text><text x="200" y="222" font-size="17">${n ? (k.acc[0].includes('♭') ? 'flat' : 'sharp') + (n > 1 ? 's' : '') : 'sharps or flats'}</text></svg>`;
}
// The dial turns the short way round so the chosen key sits at the top; letters stay upright.
let wheelAt = null, wheelTo = 0, wheelRaf = 0;
function turnWheel() {
  if (view !== 'keys') return;
  const set = () => {
    const g = $('spin'); if (!g) return;
    g.setAttribute('transform', `rotate(${wheelAt} 200 200)`);
    g.querySelectorAll('text').forEach(t => t.setAttribute('transform', `rotate(${-wheelAt} ${t.getAttribute('x')} ${t.getAttribute('y')})`));
  };
  if (wheelAt === null || matchMedia('(prefers-reduced-motion:reduce)').matches) { wheelAt = wheelTo; return set(); }
  const from = wheelAt, gap = mod(wheelTo - from + 180, 360) - 180, t0 = performance.now();
  cancelAnimationFrame(wheelRaf); set();
  if (Math.abs(gap) < .1) return;
  const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / 800)), e = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; wheelAt = from + gap * e; set(); if (k < 1) wheelRaf = requestAnimationFrame(step); };
  wheelRaf = requestAnimationFrame(step);
}
/* ---------- practice ---------- */
const DRILLS = { find: 'Find every note', name: 'Name the note', degree: 'Find the degree', ear: 'Hear the interval', shape: 'Name the CAGED shape', mode: 'Name the mode' };
const NOBOX = ['ear', 'shape', 'mode'], FOUR = ['lydian', 'mixolydian', 'dorian', 'phrygian'];
const EASY = { degree: ['♭3', '3', '4', '5'], ear: [2, 3, 4, 6, 11] };
const NAT = [0, 2, 4, 5, 7, 9, 11];
let Q = null, run = { n: 0, ok: 0, streak: 0 };
const pick = a => a[Math.floor(Math.random() * a.length)];
const bounds = () => S.range.split('-').map(Number);
const cellKey = (s, f) => open()[s] + ':' + s + ':' + f;
function inRange(fn) {
  const [a, b] = bounds(), out = [];
  for (let s = 0; s < 6; s++) for (let f = a; f <= b; f++) if (fn(s, f)) out.push([s, f]);
  return out;
}
function log(s, f, ok) { const e = S.stats[cellKey(s, f)] ||= [0, 0]; e[ok ? 0 : 1]++; save(); }
// Unseen and often-missed spots come up more.
const weight = ([s, f]) => { const [r, w] = S.stats[cellKey(s, f)] || [0, 0]; return (w + 1.5) / (r + w + 1.5) + .15; };
function weighted(cells) {
  let t = cells.reduce((a, c) => a + weight(c), 0) * Math.random();
  return cells.find(c => (t -= weight(c)) <= 0) || cells[0];
}
const an = i => (i === 11 ? 'an ' : 'a ') + INTERVALS[i].name.toLowerCase();
function ask() {
  const easy = S.level === 'starter', old = Q?.id, ok = pc => !easy || NAT.includes(pc);
  for (let i = 0; i < 8; i++) {
    if (S.drill === 'find' || S.drill === 'name') {
      const at = weighted(inRange((s, f) => ok(pcAt(s, f)))), pc = pcAt(...at);
      Q = { id: S.drill === 'find' ? pc : at.join(), at, pc, want: inRange((s, f) => pcAt(s, f) === pc) };
    } else if (S.drill === 'degree') {
      const d = pick(easy ? EASY.degree : INTERVALS.slice(0, 11).map(x => x.d));
      const at = pick(inRange((s, f) => ok(pcAt(s, f)))), pc = pcAt(...at), root = rootName(pc, ['1', d], true);
      Q = { id: at + d, at, d, root, pc: mod(pc + degree(d).semi) };
      Q.want = inRange((s, f) => pcAt(s, f) === Q.pc);
      if (!Q.want.length) continue;
    } else if (S.drill === 'shape') {
      const root = pick(easy ? [0, 7, 9, 2, 4] : ROOTS.map((_, j) => j)), q = easy ? 'maj' : pick(['maj', 'min']), h = pick(cagedShapes(root, q, open(), 15));
      Q = { id: root + q + h.L + h.off, root, q, h, letter: h.L };
    } else if (S.drill === 'mode') {
      const mode = pick(easy ? FOUR : Object.keys(MODES)), root = pick(ROOTS.map((_, j) => j));
      Q = { id: mode + root, mode, root, name: rootName(root, SCALES[mode].deg, root === 3) };
    } else {
      const iv = pick(easy ? EASY.ear : INTERVALS.map((_, j) => j));
      Q = { id: Math.random(), iv, low: 48 + Math.floor(Math.random() * 13) };
    }
    if (Q.id !== old) break;
  }
  Object.assign(Q, { got: [], bad: [], missed: false, done: false, msg: '' });
}
function settle(good) {
  today();
  run.n++; if (good) { run.ok++; run.streak++; answered('quiz'); } else run.streak = 0;
}
const hearInt = () => { const h = Q.low + degree(INTERVALS[Q.iv].d).semi; pluck(Q.low, 0, .8); pluck(h, .7, .8); pluck(Q.low, 1.5); pluck(h, 1.5); };
// A low root rings while the scale climbs one octave, so there is no doubt which note is home.
function hearMode() {
  playing = 'mode'; const low = 45 + mod(Q.root - 45), gap = .42; drone(Q.root, 9 * gap + 1);
  [...SCALES[Q.mode].deg.map(d => degree(d).semi), 12].forEach((x, i) => later(() => pluck(low + x, 0, i === 7 ? 1.8 : gap * 1.3), .5 + i * gap));
  later(() => { playing = null; render(); }, .5 + 8 * gap + 1.2);
}
function finish(msg) { Q.done = true; Q.msg = msg; settle(!Q.missed); }
function answerCell(s, f) {
  if (S.heat || !Q || Q.done || (S.drill !== 'find' && S.drill !== 'degree')) return;
  const [a, b] = bounds(), is = x => x[0] === s && x[1] === f;
  if (f < a || f > b) { Q.msg = `Stay between frets ${a} and ${b}.`; return; }
  if (Q.got.some(is) || Q.bad.some(is)) return;
  if (Q.want.some(is)) {
    Q.got.push([s, f]); log(s, f, true);
    if (S.drill === 'degree') finish(`Yes. The ${Q.d} of ${Q.root} is ${spell(Q.root, Q.d)}.`);
    else if (Q.got.length === Q.want.length) finish(Q.missed ? 'All found, with a miss along the way.' : 'All found, no misses.');
    else Q.msg = `Good. ${Q.want.length - Q.got.length} left.`;
  } else { Q.bad.push([s, f]); Q.missed = true; log(s, f, false); Q.msg = `That one is ${EITHER[pcAt(s, f)]}. Try again.`; }
}
function answerButton(v) {
  if (Q.done || Q.bad.includes(v)) return;
  if (S.drill === 'name') {
    if (!Q.missed) log(...Q.at, v === Q.pc);
    pluck(open()[Q.at[0]] + Q.at[1]);
    if (v === Q.pc) finish(`Yes, ${EITHER[v]}.`); else { Q.bad.push(v); Q.missed = true; Q.msg = `Not ${EITHER[v]}. Try again.`; }
  } else if (S.drill === 'shape') {
    if (v === Q.letter) { strumShape(Q.h); finish(`Yes, that is the ${v} shape, playing ${rootName(Q.root, ['1'], true)}${Q.q === 'min' ? 'm' : ''}.`); } else { Q.bad.push(v); Q.missed = true; Q.msg = `Not the ${v} shape. Look at which string holds the lowest root.`; }
  } else if (S.drill === 'mode') {
    const { name, about } = MODES[v]; if (v === Q.mode) finish(`Yes, ${name}. ${about}`); else { Q.bad.push(v); Q.missed = true; Q.msg = `Not ${name}: ${about[0].toLowerCase()}${about.slice(1, -1)}. Listen again.`; }
  } else if (v === Q.iv) finish(`Yes, ${INTERVALS[v].name.toLowerCase()}. It starts ${INTERVALS[v].tune}.`);
  else { Q.bad.push(v); Q.missed = true; Q.msg = `Not ${an(v)}. Listen again.`; }
}
function reveal() { Q.missed = true; Q.shown = true; finish(S.drill === 'mode' ? `It was ${MODES[Q.mode].name}. ${MODES[Q.mode].about}` : S.drill === 'shape' ? `It is the ${Q.letter} shape.` : S.drill === 'ear' ? `It was ${an(Q.iv)}.` : S.drill === 'degree' ? `The ${Q.d} of ${Q.root} is ${spell(Q.root, Q.d)}.` : `It is ${EITHER[Q.pc]}.`); }
function drillDots() {
  if (S.heat) return inRange(() => true).flatMap(([s, f]) => {
    const e = S.stats[cellKey(s, f)]; if (!e) return [];
    const p = e[0] / (e[0] + e[1]);
    return [{ s, f, text: Math.round(p * 100) + '', fill: PLAIN, low: p >= .85, big: p < .6, h: 1 - p }];
  });
  if (!Q) return [];
  const nm = ([s, f]) => ROOTS[pcAt(s, f)].slice(-1)[0], out = [];
  const [a, b] = bounds();
  if (S.drill === 'shape') return Q.h.chord.map(c => ({ s: c.s, f: c.f, text: Q.done ? c.d : c.d === '1' ? '1' : '', root: c.d === '1', fill: Q.done ? Q.h.color : PLAIN }));
  if (S.drill === 'mode') return Q.done ? modeCells([modeShape(Q.root, Q.mode, 'E')], Q.mode, Q.name) : [];
  if (S.drill === 'ear') {
    if (!Q.done) return [];
    const semi = degree(INTERVALS[Q.iv].d).semi, o = open();
    for (let s = 1; s < 5; s++) { const f = Q.low - o[s], t = [0, 1, 2].map(k => [s + k, Q.low + semi - (o[s + k] ?? NaN)]).find(([, g]) => g >= 0 && Math.abs(g - f) <= 4); if (f >= 0 && f < 12 && t) return [{ s, f, text: '1', root: 1, fill: PLAIN, line: t }, { s: t[0], f: t[1], text: INTERVALS[Q.iv].d, fill: PLAIN }]; }
    return [];
  }
  if (S.drill === 'name') return [{ s: Q.at[0], f: Q.at[1], text: Q.done ? nm(Q.at) : '?', fill: PLAIN, big: Q.done }];
  if (S.drill === 'degree') out.push({ s: Q.at[0], f: Q.at[1], text: '1', root: 1, fill: PLAIN });
  (Q.done ? Q.want : Q.got).forEach(c => out.push({ s: c[0], f: c[1], text: S.drill === 'degree' ? Q.d : nm(c), fill: PLAIN, big: true }));
  // Right notes are large and filled; wrong ones are hollow with a cross.
  Q.bad.forEach(c => out.push({ s: c[0], f: c[1], text: '×', fill: PLAIN, low: true }));
  return out;
}
let sure = false;
function answers(d) {
  const full = S.level !== 'starter', list = d === 'name' ? (full ? EITHER.map((_, i) => i) : NAT).map(i => [i, EITHER[i]]) : d === 'ear' ? (full ? INTERVALS.map((_, i) => i) : EASY.ear).map(i => [i, INTERVALS[i].name]) : d === 'shape' ? [...'CAGED'].map(l => [l, l + ' shape']) : d === 'mode' ? Object.keys(MODES).filter(k => full || FOUR.includes(k)).map(k => [k, MODES[k].name]) : [];
  const right = d === 'name' ? Q.pc : d === 'ear' ? Q.iv : d === 'mode' ? Q.mode : Q.letter;
  return `${!S.heat && list.length ? `<div class="ans${d === 'name' ? ' four' : ''}">${list.map(([v, t]) => btn('ans', v, t, Q.done && v === right, Q.bad.includes(v) ? 'disabled' : '')).join('')}</div>` : ''}
    <div class="row" style="justify-content:space-between"><div id="fb" style="margin:0">${S.heat ? '' : Q.msg || ''}</div>${S.heat ? btn('heat', 0, 'Back to the drill', undefined, 'class="go"') : Q.done ? btn('next', 0, 'Next question', undefined, 'class="go"') : `<div class="row">${d === 'find' || d === 'degree' ? earBtn() : ''}${btn('reveal', 0, 'Show the answer')}</div>`}</div>${S.heat ? '' : earNote()}`;
}
function drillView() {
  if (!Q) ask();
  const [a, b] = bounds(), d = S.drill;
  const title = S.heat ? 'Your accuracy, note by note' : { find: `Find every ${EITHER[Q.pc]}`, name: 'Which note is this?', degree: `Tap the ${Q.d} of ${Q.root}`, ear: 'Which interval do you hear?', shape: 'Which shape is this?', mode: Q.done ? `${Q.name} ${MODES[Q.mode]?.name}` : 'Which mode do you hear?' }[d];
  const seen = Object.keys(S.stats).length;
  return {
    title, sub: S.heat ? (seen ? `Numbers are percent correct. ${in3d() ? 'The taller a marker stands, the more often you miss it' : 'The large filled spots need work'}; the drills already ask for them more often.` : 'Nothing recorded yet. Answer a few note questions and your results appear here.')
      : { find: `Tap all ${Q.want?.length} of them between frets ${a} and ${b}.`, name: '', degree: `The ringed note is ${Q.root}. Any ${Q.d} between frets ${a} and ${b} counts.`, ear: 'Two notes in turn, then together.', shape: 'Ringed notes are roots. Picture it slid down to the open position.', mode: 'The low note is home. Listen for the one note that stands out.' }[d],
    ctl: answers(d) + (S.heat ? '' : `<div class="row">${sel('drill', 'Drill', Object.entries(DRILLS), d)}${d === 'shape' ? '' : sel('level', 'Level', d === 'ear' ? [['starter', 'Common intervals'], ['full', 'All intervals']] : d === 'mode' ? [['starter', 'Four modes'], ['full', 'All seven']] : [['starter', 'Natural notes'], ['full', 'All notes']], S.level)}${NOBOX.includes(d) ? '' : sel('range', 'Frets', ['0-4', '5-9', '0-12'].map(r => [r, r.replace('-', ' to ')]), S.range)}</div>`),
    play: d === 'ear' && !S.heat ? btn('hear', 0, 'Play interval', undefined, 'class="go"') : d === 'mode' && !S.heat ? btn('hear', 0, playing === 'mode' ? 'Stop' : 'Play the mode', undefined, 'class="go"') : '',
    body: `<div class="two">${run.n || seen ? `<section class="card"><h2>How you are doing</h2>${run.n ? `<div class="stats"><span><b>${run.streak}</b>in a row</span><span><b>${run.ok} of ${run.n}</b>right first time</span></div>` : ''}
      ${seen ? `<div class="row">${S.heat ? btn('heat', 0, 'Hide my weak spots') + btn('reset', 0, sure ? 'Tap again to erase history' : 'Erase history') : btn('heat', 1, 'Show my weak spots')}</div>` : ''}</section>` : ''}</div>`,
  };
}

/* ---------- echo and jam ---------- */
const JAMSET = ['minor', 'major'].flatMap(m => JAMS[m].map(j => ({ ...j, q: m === 'major' ? 'maj' : 'min' }))).concat([...JAMS.modes, ...JAMS.scales].map(j => { const m = MODES[j.mode] || BUILDS[j.mode]; return { ...j, name: m.name, q: m.q }; })); // saved settings point into this list, so only ever add at the end
let E = { st: 'idle', phrase: [], i: 0, miss: 0 }, litT = 0, naming = null, jamRun = 0, tuning = false, sliding = false;
const game = () => (view === 'practice' ? S.game : ''), drilling = () => game() === 'quiz';
const gameSeg = () => `<div class="gm">${seg('Ways to practise', 'game', [['quiz', 'Quiz'], ['echo', 'Echo'], ['jam', 'Backing track']], S.game)}</div>`;
const jamMode = () => (S.game === 'jam' && JAMSET[S.jp].mode) || '', jamInfo = () => MODES[jamMode()] || BUILDS[jamMode()], jamKind = () => (MODES[jamMode()] ? 'mode' : S.pq);
const gameDeg = () => SCALES[jamMode() || (S.pq === 'maj' ? 'major' : 'minor')].deg, gameName = () => rootName(S.pk, gameDeg(), S.pk === 3);
// The chosen shapes side by side, in the place on the neck where they sit closest together.
// A blues is played with the minor pentatonic, even over major chords.
const bluesy = () => S.game === 'jam' && JAMSET[S.jp].feel === 'shuffle', soloQ = () => (bluesy() ? 'min' : S.pq);
function gameList() {
  const all = cagedShapes(S.pk, soloQ(), open(), 18, jamMode() ? gameDeg() : undefined), n = S.ps.length || 5, l = all.filter(h => !S.ps || S.ps.includes(h.L)); let best = null;
  for (let i = 0; i + n <= l.length; i++) { const w = l.slice(i, i + n), v = Math.max(...w.map(h => h.b)) - Math.min(...w.map(h => h.a)) + w.reduce((t, h) => t + (12 - h.box.length) * 3, 0); if (!best || v < best.v) best = { v, w }; }
  return best ? best.w : l;
}
const keyRow = () => `<div class="lab"><span>Key</span><div class="roots" role="group" aria-label="Key">${ROOTS.map((_, i) => btn('pk', i, rootName(i, gameDeg(), i === 3), i === S.pk)).join('')}</div></div>`;
const shapeRow = () => `<div class="row pick" role="group" aria-label="Shapes to stay in"><span class="sr">Shapes</span>${btn('ps', '', 'All', !S.ps)}${[...'CAGED'].map(L => btn('ps', L, L, S.ps.includes(L), `style="--s:${CAGED[L].color}" aria-label="${L} shape"`)).join('')}</div>`;
const earBtn = () => btn('ear', 0, mic?.use === 'play' ? 'Listening' : 'Use my guitar', mic?.use === 'play');
const earNote = () => (mic?.use === 'play' ? '<p class="note" style="margin:0">Play one note at a time. Nothing is recorded.</p>' : '');
// Echo: the app plays a phrase, you play it back, and it grows by a note each time.
function echoPool() { return gameList().flatMap(h => h.box.map(c => ({ s: c.s, f: c.f, m: open()[c.s] + c.f, root: c.d === '1' }))); }
function echoCells() {
  const by = {}, name = gameName();
  gameList().forEach(h => h.box.forEach(c => { const k = c.s + '-' + c.f, lit = E.lit === k; if (by[k]) { by[k].fill2 = h.color; return; } by[k] = { s: c.s, f: c.f, d: c.d, root: c.d === '1', fill: h.color, text: markText(name, c.d), low: !lit, big: lit }; }));
  return Object.values(by);
}
function light(c, ms) { E.lit = c.s + '-' + c.f; drawDots(dotsNow()); pulse(c.s, c.f); clearTimeout(litT); litT = setTimeout(() => { E.lit = ''; if (game() === 'echo') drawDots(dotsNow()); }, ms); }
function echoSay() {
  stop(); playing = 'echo'; E.st = 'listen'; E.i = 0; const n = E.phrase.length, gap = Math.max(.36, .62 - .02 * n); deaf(.5 + n * gap + .35); render();
  E.phrase.forEach((c, i) => later(() => { pluck(c.m, 0, gap * 1.2); if (S.watch) light(c, gap * 800); }, .4 + i * gap));
  later(() => { playing = null; E.st = 'turn'; render(); }, .4 + n * gap);
}
function echoNote(m, s, f) {
  if (E.st !== 'turn') return;
  const want = E.phrase[E.i].m; if (s !== undefined) light({ s, f }, 300);
  if (m === want) {
    if (++E.i < E.phrase.length) return render();
    const n = E.phrase.length; S.eb[S.watch] = Math.max(S.eb[S.watch], n); E.best = n; E.miss = 0; E.st = 'good'; today(); answered('echo', n, true);
    later(() => { E.phrase = growPhrase(E.phrase, echoPool()); echoSay(); }, 1.1);
  } else if (++E.miss > 1) E.st = 'over'; else { E.st = 'miss'; later(echoSay, 1.4); }
  render(); $('live').textContent = echoText();
}
const echoText = () => ({ idle: 'The first note is always ' + gameName() + '.', listen: 'Listen', turn: `Your turn, ${E.phrase.length - E.i} note${E.phrase.length - E.i > 1 ? 's' : ''}${E.i ? ' to go' : ''}`, good: 'Yes. One more note.', miss: 'Not quite. Listen again.', over: E.best ? `You reached ${E.best} notes.` : `Not this time. Start on ${gameName()} and listen for up or down.` }[E.st]);
function echoView() {
  const best = S.eb[S.watch];
  return {
    title: 'Echo', sub: 'Listen, then play it back.',
    play: E.st === 'listen' ? btn('echo', 'stop', 'Stop', undefined, 'class="go"') : E.st === 'turn' ? btn('echo', 'again', 'Hear it again', undefined, 'class="go"') : btn('echo', 'new', E.st === 'over' ? 'Play again' : 'Start', undefined, `class="go"${E.st === 'good' || E.st === 'miss' ? ' disabled' : ''}`),
    ctl: `<div class="ends"><div id="fb">${echoText()}</div>${earBtn()}</div>${earNote()}` + keyRow() + `<div class="ends"><div class="row">${seg('Chord quality', 'pq', [['maj', 'Major'], ['min', 'Minor']], S.pq)}${seg('Help', 'watch', [[1, 'Show the notes'], [0, 'By ear']], S.watch)}</div>${shapeRow()}</div>`,
    body: best ? `<section class="card"><div class="stats" style="margin:0"><span><b>${best}</b>notes, your best ${S.watch ? 'with the notes shown' : 'by ear'}</span></div></section>` : '',
  };
}
/* ---------- modes ---------- */
// mref: the scale being compared with, while it plays. mfrom: the mode chosen before this one.
let mref = null, mfrom = null;
const modeNow = () => mref || S.md, modeName = () => rootName(S.root, SCALES[S.md].deg, S.root === 3);
const allOf = h => [...h.box, ...h.extra], topOf = h => (jamMode() || ['modes', 'build'].includes(shown()) ? Math.max(...allOf(h).map(c => c.f)) : h.b);
// The lowest place on the neck where the shape holds every note of the mode.
function modeShape(root, mode, L, q = MODES[mode].q) {
  const deg = SCALES[mode].deg, pcs = deg.map(d => mod(root + degree(d).semi));
  const gaps = h => { const p = allOf(h).map(c => open()[c.s] + c.f); let n = 0; for (let m = Math.min(...p); m < Math.max(...p); m++) if (pcs.includes(mod(m)) && !p.includes(m)) n++; return n * 9 + Math.max(0, Math.max(...allOf(h).map(c => c.f)) - Math.min(...allOf(h).map(c => c.f)) - 5); };
  return cagedShapes(root, q, open(), 18, deg).filter(h => h.L === L).reduce((a, h) => (gaps(h) < gaps(a) ? h : a));
}
const modeList = () => (S.ms ? [modeShape(S.root, modeNow(), S.ms)] : cagedShapes(S.root, MODES[modeNow()].q, open(), fretsSet(), SCALES[modeNow()].deg));
// Rings are the pentatonic, filled notes are the ones the mode adds, and corners mark the note that gives it its sound.
function modeCells(shapes, mode, name, M = MODES[mode]) {
  const by = {};
  shapes.forEach(h => allOf(h).forEach(c => { const k = c.s + '-' + c.f; if (by[k]) { if (by[k].fill !== h.color) by[k].fill2 = h.color; return; } by[k] = { s: c.s, f: c.f, d: c.d, root: c.d === '1', fill: h.color, text: markText(name, c.d), low: !M.add.includes(c.d) }; }));
  const out = Object.values(by); return [...out, ...out.filter(c => (M.key || [M.sig]).includes(c.d)).map(c => ({ id: `sig${c.s}-${c.f}`, s: c.s, f: c.f, aim: true, fill: '#ffffff', text: '' }))];
}
function modeLine() {
  const mv = mfrom && mfrom !== S.md ? modeMoves(mfrom, S.md) : [];
  return `<p class="moved">${mref ? `First, ${MODES[mref].name}, the ${mref === 'minor' ? 'natural minor' : 'major'} scale.` : mv.length ? `From ${MODES[mfrom].name}, ${mv.length > 1 ? ['', '', 'two', 'three', 'four', 'five', 'six'][mv.length] + ' notes' : 'one note'} moved: <b>${list(mv.map(([a, b]) => `${a} to ${b}`))}</b>.` : view === 'lesson' ? 'Tap a mode and watch what moves.' : 'Each mode lowers one note of the mode before it by one fret.'}</p>`;
}
const modeKey = () => { const M = MODES[modeNow()]; return `<div class="key">${[['n sc', `${M.q === 'maj' ? 'Major' : 'Minor'} pentatonic${modeNow() === 'locrian' ? ' without the 5' : ''}`], ['n', `Added: ${list(M.add)}`], ['aim', `The ${M.name} note: ${M.sig}`], ['n sc rt', 'Root, your home note']].map(([c, t]) => `<span><em class="tl"><i class="${c}" style="--s:${CAGED[S.ms || 'E'].color}"></i></em>${t}</span>`).join('')}</div>`; };
function drone(pc, len) { try { Sound.string(33 + mod(pc - 33), Sound.ctx().currentTime + .02, len, { rel: .8, tone: 'bass', gain: LEVEL.bass }); } catch {} }
// Up the shape from its lowest root: to the highest root, or for one octave.
function climb(from, gap, octave) {
  const o = open(), m = c => o[c.s] + c.f, l = allOf(modeShape(S.root, modeNow(), S.ms || 'E')).sort((a, b) => m(a) - m(b)), r = l.flatMap((c, i) => (c.d === '1' ? [i] : [])), run = l.slice(r[0], (octave ? r[1] : r[r.length - 1]) + 1);
  run.forEach((c, i) => later(() => { if (i % 7 === 0 && (i < run.length - 1)) drone(S.root, gap * 7.500); pluck(m(c), 0, i === run.length - 1 ? 1.6 : gap * 1.4); pulse(c.s, c.f); }, from + i * gap));
  return from + run.length * gap;
}
const showMoved = () => { if (!mfrom) return; const to = modeMoves(mfrom, S.md).map(x => x[1]); modeCells(modeList(), S.md, modeName()).forEach(c => !c.aim && to.includes(c.d) && pulse(c.s, c.f)); };

/* ---------- major and minor scales, step by step ---------- */
// One string shows the pattern, one octave puts it under the hand, then the full shape, the whole neck, and finding it from memory.
const BSTEPS = [['One string', 'Every scale is a pattern of steps. On one string you can see it.'], ['One octave', 'The same notes, now under one hand. Go from root to root.'], ['Full shape', 'The pentatonic you may know, with the missing notes filled in.'], ['Whole neck', 'Five shapes, end to end. Learn one, then add the one beside it.'], ['Your turn', 'The neck is empty. Build the scale from memory, one note at a time.']];
let bfrom = null, T = null;
const B = () => BUILDS[S.bk], buildDeg = () => SCALES[S.bk].deg, buildName = () => rootName(S.root, buildDeg(), S.root === 3), buildTitle = () => `${buildName()} ${SCALES[S.bk].name}`;
const buildShape = () => modeShape(S.root, S.bk, S.bh, B().q);
const buildList = () => (S.bs === 1 ? [] : S.bs === 4 ? cagedShapes(S.root, B().q, open(), fretsSet(), buildDeg()) : [buildShape()]);
const pitch = c => open()[c.s] + c.f, byPitch = l => l.slice().sort((a, b) => pitch(a) - pitch(b));
// Eight notes: on the string where the root sits lowest, or in the chosen shape from its lowest root.
function octave() {
  if (S.bs === 1) { const at = open().map(o => mod(S.root - o)), s = at.indexOf(Math.min(...at)); return [...buildDeg().map(d => ({ s, f: at[s] + degree(d).semi, d })), { s, f: at[s] + 12, d: '1' }]; }
  const l = byPitch(allOf(buildShape())), i = l.findIndex(c => c.d === '1'); return l.slice(i, i + 8);
}
function buildCells() {
  const name = buildName();
  if (S.bs === 3 || S.bs === 4) return modeCells(buildList(), S.bk, name, B());
  const l = octave(), color = CAGED[S.bh].color, cell = c => ({ s: c.s, f: c.f, d: c.d, root: c.d === '1', fill: S.bs === 1 ? PLAIN : color, text: markText(name, c.d) });
  if (S.bs === 1) return l.map((c, i) => ({ ...cell(c), ...(l[i + 1] ? { line: [c.s, l[i + 1].f] } : {}) }));
  if (S.bs === 2) return l.map(cell);
  const n = T?.i ?? 1, out = l.slice(0, n).map(cell); if (T?.miss > 1 && l[n]) out.push({ id: 'aim', s: l[n].s, f: l[n].f, aim: true, fill: '#ffffff', text: '' }); return out;
}
// Your turn: the same pitch counts wherever it is played.
function turnTap(s, f) {
  const l = octave(); T ||= { i: 1, miss: 0, msg: '' }; if (T.i > 7) return;
  const by = open()[s] + f - pitch(l[T.i]), n = Math.abs(by);
  if (!by) { T.i++; T.miss = 0; T.msg = ''; if (T.i > 7) { today(); answered('build'); } } else { T.miss++; T.msg = n % 12 ? n > 12 ? 'That is too far away. Stay in the shaded frets.' : `That is ${n} fret${n > 1 ? 's' : ''} too ${by > 0 ? 'high' : 'low'}.` : 'Right note, wrong octave.'; }
}
const turnText = () => { const i = T?.i ?? 1, d = octave()[i]?.d; return i > 7 ? `That is ${buildTitle()}. Now try another shape.` : `${T?.msg ? T.msg + ' ' : ''}Find the ${i === 7 ? 'next root' : d}.`; };
const buildSteps = () => `<ol class="path">${BSTEPS.map(([t], i) => `<li>${btn('bs', i + 1, `<i>${i + 1}</i><span>${t}</span>`, S.bs === i + 1, `aria-label="Step ${i + 1}: ${t}"`)}</li>`).join('')}</ol>`;
function buildLine() {
  if (S.bs === 5) return `<div class="ends"><div id="fb">${turnText()}</div>${T ? btn('again', 0, 'Start again') : ''}</div>`;
  const mv = bfrom && bfrom !== S.bk ? modeMoves(bfrom, S.bk) : [];
  return mv.length ? `<p class="moved">From ${SCALES[bfrom].name}, ${['', 'one note', 'two notes', 'three notes'][mv.length]} moved: <b>${list(mv.map(([a, b]) => `${a} to ${b}`))}</b>.</p>` : '';
}
function buildKey() {
  const m = B(), rows = S.bs === 3 || S.bs === 4 ? [['n sc', `${m.q === 'maj' ? 'Major' : 'Minor'} pentatonic${buildDeg().includes('♭7') || m.q === 'maj' ? '' : ' without the ♭7'}`], ['n', `Added: ${list(m.add)}`], ['aim', `What makes it ${SCALES[S.bk].name}: ${list(m.key)}`], ['n sc rt', 'Root, your home note']] : [];
  return rows.length ? `<div class="key">${rows.map(([c, t]) => `<span><em class="tl"><i class="${c}" style="--s:${CAGED[S.bh].color}"></i></em>${t}</span>`).join('')}</div>` : '';
}
const buildShapes = () => (S.bs === 1 || S.bs === 4 ? '' : `<div class="row pick" role="group" aria-label="Shape"><span>Shape</span>${[...'CAGED'].map(L => btn('bh', L, L, S.bh === L, `style="--s:${CAGED[L].color}" aria-label="${L} shape"`)).join('')}</div>`);
const buildPick = ks => `<div class="modes four" role="group" aria-label="Scale">${ks.map(k => btn('bk', k, `${BUILDS[k].name}<small>${BUILDS[k].word}</small>`, k === S.bk)).join('')}</div>`;
const buildPlay = () => (S.bs === 5 && (T?.i ?? 1) < 8 ? '' : btn('playbuild', 0, playing === 'mode' || playing === 'walk' ? 'Stop' : S.bs === 4 ? 'Play up the neck' : 'Play', undefined, 'class="go"'));
function playBuild() {
  let t = .1; const run = (l, gap) => { l.forEach((c, i) => later(() => { pluck(pitch(c), 0, gap * 1.4); pulse(c.s, c.f); }, t + i * gap)); t += l.length * gap; };
  if (S.bs === 4) {
    playing = 'walk'; runShape = null;
    buildList().slice(0, 5).forEach((h, k) => { later(() => { runShape = { box: allOf(h) }; if (innerWidth <= 700) reach(); }, t - .1); const l = byPitch(allOf(h)); run(k % 2 ? l.reverse() : l, .22); });
  } else {
    // On a phone the view follows the scale along the string.
    if (S.bs === 1) { playing = 'walk'; const o = octave(); [...o, ...o.slice(0, -1).reverse()].forEach((c, i, l) => later(() => { runShape = { box: l.slice(Math.max(0, i - 1), i + 2) }; if (innerWidth <= 700) reach(); }, .08 + i * .32)); } else playing = 'mode';
    later(() => drone(S.root, 4), .05); const l = S.bs === 3 ? byPitch(allOf(buildShape())) : octave(), i = l.findIndex(c => c.d === '1'), up = l.slice(i); run(up, .32); run(up.slice(0, -1).reverse(), .32);
  }
  later(() => { playing = null; runShape = null; render(); reach(); }, t + .4);
}
V.build = () => {
  const [t, s] = BSTEPS[S.bs - 1], m = B(), deg = buildDeg(), rel = S.bk === 'major' ? 9 : S.bk === 'minor' ? 3 : 0, pair = rel && (S.bk === 'major' ? 'minor' : 'major');
  return {
    title: buildTitle(), sub: s, play: buildPlay() + followBtn(),
    ctl: buildPick(Object.keys(BUILDS)) + buildLine() + `<div class="lab"><span>Root</span>${rootRow(deg, S.root === 3)}</div>` + buildShapes() + buildKey(),
    body: `<div class="stack">${S.bs === 5 ? '' : `<section class="card"><h2>The pattern</h2>${ruler(buildName(), deg)}${steps(deg)}<p class="note">1 means two frets, ½ means one${deg.includes('♭6') && deg.includes('7') ? ', 1½ means three' : ''}. The pattern is the same from any root.</p></section>`}
      <section class="card"><h2>${m.name}</h2><p>${m.about}${pair ? ` ${buildTitle()} has the same notes as ${rootName(mod(S.root + rel), SCALES[pair].deg)} ${pair}. Only home changes.` : ''}</p><div class="row" style="margin-top:16px">${S.bs < 5 ? btn('bs', 'next', `Next: ${BSTEPS[S.bs][0]}`, undefined, 'class="go"') : ''}${btn('buildjam', 0, `Backing track in ${buildTitle()}`)}${btn('ex', 'scales', 'More scales')}</div></section></div>`,
  };
};

// Jam: a band loops the chords while the neck shows what fits.
function jamBars() { const name = gameName(), tri = triadsIn(S.pk, name, gameDeg()); return JAMSET[S.jp].c.map(([i, q]) => { const t = tri[i], qq = q || t.q; const held = JAMSET[S.jp].pedal; return { pc: t.pc, q: qq, root: t.root, name: t.root + CHORDS[qq].sfx + (held && i ? '/' + name : ''), roman: roman(t.d, qq), ...(held ? { bass: S.pk } : {}) }; }); }
// Only the recordings this track plays. The crash and toms come much later in the song, so they arrive while it is already playing.
const notesOf = (song, i) => [...new Set(song.tracks[i].back.map(n => n.m))];
const bandFor = (song, drums) => Sound.loadBand(drums, { bass: notesOf(song, 1), [song.tracks[2].prog === 16 ? 'organ' : 'piano']: notesOf(song, 2) });
async function jamPlay(from) { metOff();
  stop(); const j = JAMSET[S.jp]; playing = 'jam'; Sound.ctx(); tuning = true; render(); const id = ++jamRun, song = jamSong(jamBars(), j.bpm, j.feel, j.mode && gameDeg().map(d => mod(S.pk + degree(d).semi))), late = [45, 48, 49], drums = notesOf(song, 3);
  // Wait a little for the recorded band. Without a connection the built-in one plays.
  await Promise.race([bandFor(song, drums.filter(k => !late.includes(k))), new Promise(ok => setTimeout(ok, 7000))]); if (id !== jamRun || playing !== 'jam') return; tuning = false; Sound.useRecorded(true);
  J.load(song, 0); Sound.loadBand(drums.filter(k => late.includes(k)), {}); J.loop = [0, J.song.end]; J.speed = S.jb / j.bpm; J.pos = Math.min(from, J.song.end - 1);
  today(); J.play().then(() => { clearInterval(jamT); if (playing === 'jam') jamT = setInterval(jamTick, 40); jamTick(); });
}
function jamTick() {
  if (!J.on || game() !== 'jam') return;
  const L = J.song.len, t = J.now() % J.song.end, n = JAMSET[S.jp].c.length, b = Math.floor(t / L) % n, aim = t % L >= L / 2;
  if (b !== jamBar || aim !== jamAim) { jamBar = b; jamAim = aim; render(); }
}
// The key's pentatonic stays as quiet rings; the chord's own notes are filled in, wherever they fall in the shape.
function jamCells() {
  const bars = jamBars(), i = Math.max(0, jamBar), b = bars[i], nx = bars[(i + 1) % bars.length], by = {}, degs = [...(jamMode() ? gameDeg() : SCALES[soloQ() === 'maj' ? 'major' : 'minor'].deg), ...(bluesy() ? ['♭5'] : [])], blue = bluesy() ? mod(S.pk + 6) : -1;
  const job = {}; CHORDS[b.q].deg.forEach(d => job[mod(b.pc + degree(d).semi)] = d);
  const own = {}, name = gameName(), scaleText = pc => marks() === 'degrees' ? '' : markText(name, degs.find(d => mod(S.pk + degree(d).semi) === pc));
  const put = (h, s, f) => { const pc = pcAt(s, f), d = job[pc]; if (d) by[s + '-' + f] = { s, f, d, root: d === '1', text: markText(b.root, d) }; else by[s + '-' + f] = { s, f, low: true, text: '' }; if (by[s + '-' + f]) { const c = by[s + '-' + f], k = own[s + '-' + f] ||= []; if (!k.includes(h.color)) k.push(h.color); c.fill = k[0]; c.fill2 = k[1]; if (c.low) c.text = scaleText(pc); } };
  gameList().forEach(h => { for (let s = 0; s < 6; s++) for (let f = Math.max(0, h.a); f <= h.b; f++) if (job[pcAt(s, f)] || pcAt(s, f) === blue || h.box.some(c => c.s === s && c.f === f)) put(h, s, f); h.extra.forEach(c => (jamMode() || job[pcAt(c.s, c.f)]) && put(h, c.s, c.f)); });
  const out = Object.values(by), sig = jamMode() && (jamInfo().key || [jamInfo().sig]).map(d => mod(S.pk + degree(d).semi)).find(p => chordPcs(nx.pc, nx.q).includes(p)), third = jamMode() && sig !== undefined ? sig : mod(nx.pc + degree(CHORDS[nx.q].deg[1]).semi); // a mode aims for its own note whenever the next chord has it
  if (S.aims && jamAim && nx.name !== b.name) gameList().forEach(h => { const mark = (s, f) => { if (pcAt(s, f) === third && !out.some(c => c.id === `aim${s}-${f}`)) out.push({ id: `aim${s}-${f}`, s, f, aim: true, fill: '#ffffff', text: '' }); }; for (let s = 0; s < 6; s++) for (let f = Math.max(0, h.a); f <= h.b; f++) mark(s, f); if (jamMode()) h.extra.forEach(c => mark(c.s, c.f)); });
  return out;
}
const jamKey = () => `<div class="key">${[['n', 'In this chord'], ['n rt', 'Its root'], ['n sc', jamKind() === 'mode' ? 'Also in the mode' : jamMode() ? 'Also in the scale' : 'Also in the key'], ...(S.aims ? [['aim', 'Aim here for the next chord']] : [])].map(([c, t]) => `<span><em class="tl"><i class="${c}" style="--s:${gameList()[0].color}"></i></em>${t}</span>`).join('')}</div>`;
function jamView() {
  const bars = jamBars(), on = playing === 'jam', i = Math.max(0, jamBar), nx = bars.slice(i + 1).concat(bars).find(b => b.name !== bars[i].name);
  return {
    title: on && !tuning ? bars[i].name : `Backing track in ${gameName()} ${jamMode() ? SCALES[jamMode()].name : S.pq === 'maj' ? 'major' : 'minor'}`, sub: tuning ? 'Loading the band.' : on ? `Next: ${nx.name}` : jamMode() ? `Press Play and solo with the notes on the neck. ${jamInfo().tip}` : `Press Play, then solo in ${gameName()} ${soloQ() === 'maj' ? 'major' : 'minor'} pentatonic with the notes on the neck.`,
    play: btn('jam', on ? 0 : 1, on ? 'Stop' : 'Play', undefined, 'class="go"'),
    ctl: `${shapeRow()}<div class="bars" style="margin:0">${bars.map((b, k) => `<div class="${on && k === i ? 'now' : ''}">${b.name}<small>${b.roman}</small></div>`).join('')}</div>
${firstTime('jam', jamKey)}${keyRow()}`
      + `<div class="row kind">${seg('Kind of track', 'pq', [['maj', 'Major'], ['min', 'Minor'], ['mode', 'Modes']], jamKind())}${jamKind() === 'mode' ? sel('jp', '<span class="sr">Mode</span>', JAMSET.flatMap((j, k) => (MODES[j.mode] ? [[k, j.name]] : [])), S.jp) : ''}</div>`,
    body: '',
  };
}
/* ---------- playing answers on a real guitar ---------- */
let deafTo = 0, ear = { n: 0, near: 0, last: 0, floor: 1, on: 0 };
const deaf = s => { deafTo = Math.max(deafTo, performance.now() + s * 1000); };
// Turns the microphone into single notes: a pitch has to hold still for a moment, and repeating it needs a fresh pick.
function hearNote(buf, sr) {
  let e = 0; for (let i = buf.length - 1024; i < buf.length; i++) e += buf[i] * buf[i]; e = Math.sqrt(e / 1024);
  // A fresh pick. The buffer still holds the note before it, so wait until that has passed through.
  const now = performance.now(); if (e < .006 || e > ear.floor * 1.8) { if (e < .006 || now - ear.on > 150) { ear.last = 0; ear.on = now; } ear.n = 0; ear.floor = e; } ear.floor = Math.min(ear.floor * 1.01, Math.max(e, .004));
  const hz = pitchOf(buf, sr), m = hz ? 69 + 12 * Math.log2(hz / 440) : 0, near = Math.round(m);
  if (now - ear.on < 95 || !hz || Math.abs(m - near) > .38 || near < 36 || near > 90) { ear.n = 0; return; }
  if (near === ear.near) ear.n++; else { ear.near = near; ear.n = 1; }
  if (now < deafTo) { ear.last = near; return; }
  if (ear.n >= 3 && ear.last !== near) { ear.last = near; heard(near); }
}
function heard(m) {
  if (F) return followNote(m);
  if (game() === 'echo') {
    if (E.st !== 'turn') return; const want = E.phrase[E.i];
    // An octave out is usually the microphone, not the player.
    if (m !== want.m && mod(m - want.m) === 0) return;
    const c = m === want.m ? want : echoPool().find(x => x.m === m); return echoNote(m, c?.s, c?.f);
  }
  if (!drilling() || !Q || Q.done || S.heat || !Q.want) return;
  const at = Q.want.filter(([s, f]) => open()[s] + f === m), [a, b] = bounds();
  if (at.length) at.forEach(([s, f]) => { if (!Q.done) { answerCell(s, f); pulse(s, f); } });
  else Q.msg = mod(m) === (Q.pc) ? `Right note. Now find it between frets ${a} and ${b}.` : `That one is ${EITHER[mod(m)]}. Try again.`;
  render(); $('live').textContent = Q.msg; if (Q.done) onward();
}
// With a guitar in your hands, the next question comes by itself.
function onward() { if (mic?.use === 'play') later(() => { if (Q?.done) act('next', 0); }, 1.8); }
/* ---------- scales and lessons on a real guitar ---------- */
// The app waits for each note, so there is no way to fall behind. F.steps: { s, f, m, d, text, fill } or a chord: { chord, name }.
const upDown = l => [...l, ...l.slice(0, -1).reverse()];
const scaleStep = (name, fill) => c => ({ s: c.s, f: c.f, m: open()[c.s] + c.f, d: c.d, text: spell(name, c.d), fill: typeof fill === 'function' ? fill(c.s, c.f).fill : fill || PLAIN });
function followSteps() {
  const v = shown();
  if (view === 'lesson' && LS.lick) {
    const by = new Map(); if (!cur) return []; cur.song.tracks[0].notes.forEach(n => by.set(n.t, [...(by.get(n.t) || []), n]));
    const out = []; let last = '';
    for (const ns of by.values()) {
      if (ns.some(n => (n.fx.bend && n.fx.bend[n.fx.bend.length - 1][1] !== Math.max(...n.fx.bend.map(b => b[1]))) || (n.fx.bend && n.fx.bend[0][1]) || n.fx.dead || n.fx.pm || n.fx.tap || n.a !== n.m)) return []; // these need more than a pitch to judge
      if (ns.length === 1) { const n = ns[0]; last = ''; const up = n.fx.bend ? n.fx.bend[n.fx.bend.length - 1][1] : 0, nm = m => ROOTS[mod(m)].slice(-1)[0]; out.push({ s: n.s, f: n.f, m: n.m + up, ...(up ? { from: n.m, to: nm(n.m + up) } : {}), t: n.t, d: n.deg, text: nm(n.m), fill: n.hue }); continue; }
      if (ns.length < 3) return []; const k = ns.map(n => n.s + '.' + n.f).join(); if (k === last) continue; last = k; // a chord counts once, however often it is strummed
      const c = nameChord(ns.map(n => n.m), true); if (!c) return [];
      out.push({ chord: ns.map(n => ({ s: n.s, f: n.f, m: n.m, d: n.deg })), pcs: [...new Set(ns.map(n => mod(n.m)))], text: rootName(c.root, c.minor ? ['1', '♭3', '5'] : ['1', '3', '5'], true) + c.sfx, fill: ns.find(n => n.hue !== PLAIN)?.hue || PLAIN });
    }
    return out.length > (solo() ? 80 : 24) || new Set(out.map(x => x.m ?? x.text)).size < 2 ? [] : out;
  }
  if (v === 'build') { if (S.bs === 4) return []; const l = S.bs === 3 ? byPitch(allOf(buildShape())) : octave(), up = l.slice(l.findIndex(c => c.d === '1')).map(scaleStep(buildName(), S.bs === 1 ? '' : CAGED[S.bh].color)); return S.bs === 5 ? up : upDown(up); }
  if (v === 'modes') { const L = S.ms || 'E', l = byPitch(allOf(modeShape(S.root, modeNow(), L))), r = l.map((c, i) => (c.d === '1' ? i : -1)).filter(i => i >= 0); return upDown(l.slice(r[0], r[r.length - 1] + 1).map(scaleStep(modeName(), CAGED[L].color))); }
  if (v === 'scales') { const { sc, name, bx } = scaleCtx(), b = bx[Math.max(0, S.box - 1)]; if (!b) return []; const l = b.cells.map(([s, f]) => ({ s, f, d: sc.deg.find(d => mod(S.root + degree(d).semi) === pcAt(s, f)) })); return upDown(l.slice(S.box ? 0 : l.findIndex(c => c.d === '1')).map(scaleStep(name, scaleFills()))); }
  return [];
}
const followKey = () => { const v = shown(); return view === 'lesson' && LS.lick ? LS.id : v === 'build' ? [v, S.root, S.bk, S.bs, S.bs === 1 ? '' : S.bh].join() : v === 'modes' ? [v, S.root, S.md, S.ms || 'E'].join() : [v, S.root, S.scale, S.box].join(); };
const followBtn = () => (navigator.mediaDevices && followSteps().length ? btn('follow', 0, 'Use my guitar') : '');
async function follow() {
  const v = V[view](), steps = followSteps(), o = open(), top = Math.max(nf(), ...steps.flatMap(x => (x.chord || [x]).map(c => c.f))); if (!steps.length) return; halt(); metOff(); stopTools();
  const me = F = { steps, i: 0, open: o, nf: top, key: followKey(), title: v.title, memory: shown() === 'build' && S.bs === 5, miss: 0, clean: 0, skip: 0, t0: 0, msg: '', ready: false, wrongT: 0, oct: 0, sure: 0 };
  N3?.flow([]); render(); reach(); await listen('play'); if (F !== me) return;
  if (mic?.use !== 'play') return endFollow(); me.ready = true; render(); $('live').textContent = followText();
}
function endFollow() { if (!F) return; clearTimeout(F.wrongT); F = null; stopTools(); mode(); render(); reach(true); if (rolling()) { dirty = true; spin(); } }
const where = c => `string ${6 - c.s}, ${c.f ? 'fret ' + c.f : 'open'}`;
const followText = () => { const x = F.steps[F.i]; return F.done ? (F.clean === F.steps.length ? 'Every note clean.' : `${F.clean} of ${F.steps.length} clean.`) : !F.ready ? 'Allow the microphone to start.' : F.msg || (x.chord ? `Strum ${x.text}` : x.to ? `Bend ${x.text} up to ${x.to}` : F.memory && F.i ? `Find the ${F.i === 7 ? 'next root' : x.d}` : `Play ${x.text}`); };
function followNext(good) {
  clearTimeout(F.wrongT); const x = F.steps[F.i]; F.t0 ||= performance.now(); if (good && !F.miss) F.clean++; if (!good) F.skip++;
  if (good) (x.chord || [x]).forEach(c => pulse(c.s, c.f));
  F.at = performance.now(); F.i++; F.miss = F.oct = F.sure = 0; F.msg = ''; strumAt = 0; if (F.i >= F.steps.length) followDone(); render(); reach(); $('live').textContent = followText();
}
function followDone() {
  const n = F.steps.length, secs = Math.round((performance.now() - F.t0) / 1000), old = S.gp[F.key]; F.done = true; F.secs = secs; stopTools();
  if (F.skip > n / 2) return;
  F.best = !F.skip && F.clean === n && (!old?.t || secs < old.t); S.gp[F.key] = { c: Math.max(old?.c || 0, F.clean), t: F.best ? secs : old?.t || 0 }; F.had = !!old?.t;
  today(); const q = quests(), paid = q.d.gp ||= [];
  // Learning a solo is worth a lot, once.
  if (solo() && !F.skip && F.clean >= n * .8 && !S.solo[LS.id]) { S.solo[LS.id] = 1; F.won = true; S.done[LS.id] = 1; win('Solo learned', 250); gain(250, 3); count('lesson'); }
  else if (!paid.includes(F.key) && paid.length < 12) { paid.push(F.key); win('Played on your guitar', 25); gain(25, 2); } count('guitar');
}
function followNote(m) {
  if (F.done || !F.ready) return; const x = F.steps[F.i], prev = F.steps[F.i - 1]; if (x.chord) return;
  if (m === x.m) return followNext(true);
  if (m === prev?.m || (m === F.steps[F.i - 2]?.m && performance.now() - F.at < 500)) return; // still ringing, or played once more
  if ((x.to && m >= x.from && m < x.m) || (prev?.to && m >= prev.from && m <= prev.m)) return; // on the way up a bend, or coming back down
  clearTimeout(F.wrongT);
  // An octave out is usually the microphone, not the player. The second time it counts.
  if (mod(m - x.m) === 0) { if (F.oct++) return followNext(true); F.msg = 'Right note, wrong octave.'; return render(); }
  // Wait a moment first: a finger on its way to the right fret is not a mistake.
  F.wrongT = setTimeout(() => { if (!F || F.done) return; F.miss++; const by = m - x.m, n = Math.abs(by); F.msg = n < 6 ? `That is ${n} fret${n > 1 ? 's' : ''} too ${by > 0 ? 'high' : 'low'}.` : `That was ${EITHER[mod(m)]}.`; render(); $('live').textContent = F.msg; }, 260);
}
// Chords: after a strum, the notes that ring are compared with this chord and with every other major and minor chord.
let strumAt = 0, strumOk = 0, strumFloor = 1;
const RIVALS = Array.from({ length: 12 }, (_, r) => [[0, 4, 7], [0, 3, 7]].map(t => t.map(x => mod(x + r)))).flat();
function chroma(db, sr, size) {
  const out = new Array(12).fill(0), hz = sr / size; let top = -200; for (let i = Math.ceil(75 / hz); i < 800 / hz; i++) top = Math.max(top, db[i]);
  for (let i = Math.ceil(75 / hz); i < 800 / hz; i++) if (db[i] > top - 38 && db[i] >= db[i - 1] && db[i] > db[i + 1]) { const a = db[i - 1], b = db[i], c = db[i + 1], f = (i + (a - c) / (2 * (a - 2 * b + c) || 1)) * hz, m = 69 + 12 * Math.log2(f / 440); if (Math.abs(m - Math.round(m)) < .35) out[mod(Math.round(m))] += 10 ** ((b - top) / 40); }
  return out;
}
function chordFits(c, pcs) {
  const len = Math.hypot(...c) || 1, like = p => p.reduce((a, x) => a + c[x], 0) / len / Math.sqrt(p.length), mine = like(pcs), top = Math.max(...c);
  return top > 0 && pcs.every(p => c[p] > top * .1) && mine > .78 && RIVALS.every(r => like(r) < mine + .02 || r.every(x => pcs.includes(x)));
}
function hearChord(an, buf, sr) {
  let e = 0; for (let i = buf.length - 1024; i < buf.length; i++) e += buf[i] * buf[i]; e = Math.sqrt(e / 1024); const now = performance.now();
  if (now < deafTo) { strumFloor = e; strumAt = 0; return; }
  if (e > .006 && e > strumFloor * 1.7 && now - strumAt > 250) { strumAt = now; strumOk = 0; } if (now - strumAt < 250) { strumFloor = e; return; } strumFloor = Math.min(strumFloor * 1.02 + 1e-5, Math.max(e, .003));
  const t = now - strumAt; if (!strumAt || t < 380 || !F?.ready || F.done) return;
  an.db ||= new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(an.db);
  const c = chroma(an.db, sr, an.fftSize);
  if (chordFits(c, F.steps[F.i].pcs)) { if (++strumOk > 1) followNext(true); }
  else if (t > 1300) { // only a clearly different chord is a miss; anything unclear just waits
    const other = RIVALS.some(r => chordFits(c, r)); strumAt = 0; if (other) F.miss++; F.msg = other ? 'That sounds like another chord. Check each finger.' : 'I could not hear that clearly. Strum again and let it ring.'; render(); $('live').textContent = F.msg; }
}
// With other strings still ringing, one clear pitch may never show. So also look for the next note itself: its overtones have to rise out of what was there before.
let past = [];
function hearTarget(an, sr) {
  if (F.done || !F.ready) return; const now = performance.now(); if (now < deafTo) { past = []; return; } if (past.length && now - past[past.length - 1].t < 45) return;
  an.db ||= new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(an.db); const db = an.db.slice(0, 1800), hz = sr / an.fftSize, f0 = 440 * 2 ** ((F.steps[F.i].m - 69) / 12); let top = -200; for (let i = Math.ceil(70 / hz); i < db.length; i++) top = Math.max(top, db[i]);
  past = past.filter(p => now - p.t < 700); let up = 0;
  if (top > -62 && past.length > 2) for (const h of [1, 2, 3]) {
    const c = Math.round(f0 * h / hz), w = Math.max(1, Math.ceil(f0 * h * .02 / hz)); let i = c - w; for (let j = c - w; j <= c + w; j++) if (db[j] > db[i]) i = j;
    if (!(db[i] >= db[i - 1] && db[i] >= db[i + 1]) || db[i] < top - 24) continue;
    const at = (i + (db[i - 1] - db[i + 1]) / (2 * (db[i - 1] - 2 * db[i] + db[i + 1]) || 1)) * hz; if (Math.abs(1200 * Math.log2(at / (f0 * h))) > 38) continue;
    if (db[i] - Math.min(...past.map(p => Math.max(...p.db.slice(c - w, c + w + 1)))) > 11) up++;
  }
  past.push({ t: now, db }); if (up > 1 && ++F.sure > 1) { past = past.slice(-1); followNext(true); } else if (up < 2) F.sure = 0;
}
function followCells() {
  const by = {}, x = F.steps[F.i], put = (c, st, o) => { by[c.s + '-' + c.f] = { s: c.s, f: c.f, root: (c.d || st.d) === '1', fill: st.fill, text: c === st ? markText2(st) : '', ...o }; };
  const each = (st, o) => (st.chord || [st]).forEach(c => put(c, st, o));
  if (F.done) F.steps.forEach(st => !st.chord && each(st, {})); if (F.done && F.steps[0].chord) each(F.steps[F.steps.length - 1], {}); if (F.done) return Object.values(by);
  if (!x.chord && !F.memory) (F.steps.length > 40 ? F.steps.slice(F.i, F.i + 6) : F.steps).forEach(st => !st.chord && each(st, { low: true, text: '' }));
  F.steps.slice(F.steps.length > 40 ? Math.max(0, F.i - 3) : 0, F.i).forEach(st => !st.chord && each(st, {}));
  if (!F.memory || !F.i || F.miss > 1) each(x, { big: !x.chord });
  const out = Object.values(by); if (!x.chord && (!F.memory || !F.i || F.miss > 1)) out.push({ id: 'aim', s: x.s, f: x.f, aim: true, fill: '#ffffff', text: '' }); return out;
}
const markText2 = st => (st.d && S.label === 'degrees' ? st.d : S.label === 'none' ? '' : st.text);
function followView() {
  const n = F.steps.length, x = F.steps[F.i], b = S.gp[F.key];
  return {
    title: F.title, sub: F.done ? `${F.secs} seconds.${solo() && !F.won && !S.solo[LS.id] ? ' Get 8 in 10 notes clean, with no skips, to learn this solo.' : F.best ? F.had ? ' Your fastest clean run yet.' : ' Your first clean run.' : b?.t ? ` Your best clean run is ${b.t}.` : ''}` : 'Play it on your guitar. It waits for you.',
    play: F.done ? btn('follow', 0, 'Play it again', undefined, 'class="go"') + btn('fstop', 0, 'Done') : btn('fstop', 0, 'Stop', undefined, 'class="go"'),
    ctl: `<div class="ends"><div id="fb">${followText()}</div>${F.done ? '' : `<div class="row">${btn('fhear', 0, 'Hear it')}${btn('fskip', 0, 'Skip')}</div>`}</div>
      <div class="run" role="img" aria-label="${F.i} of ${n}"><i style="width:${F.i / n * 100}%"></i></div>
      <div class="ends"><p class="note" style="margin:0">${F.done ? 'A note is clean when you get it first time.' : x.chord ? 'Strum once and let it ring.' : F.memory && F.i && F.miss < 2 ? 'Any place on the neck with the right pitch counts.' : where(x)[0].toUpperCase() + where(x).slice(1) + '.'}</p>${F.done ? '' : btn('kit', 0, 'Tune up')}</div>`,
    body: '',
  };
}
/* ---------- name my chord ---------- */
const JOB = { 1: 'root', 9: '9th', '♯9': 'sharp 9th', '♭9': 'flat 9th' }, jobName = d => JOB[d] || (n => ['', '', '2nd', '3rd', '4th', '5th', '6th', '7th'][n] )(degree(d).n);
function named() {
  const at = naming.flatMap((f, s) => (f === null ? [] : [{ s, f, m: open()[s] + f }])), c = at.length > 1 && nameChord(at.map(x => x.m), true); if (!c) return { at };
  const minor = c.minor || /^dim|♭5/.test(c.sfx), root = rootName(c.root, minor ? ['1', '♭3', '5'] : ['1', '3', '5'], true);
  const name = d0 => ({ ...(c.sfx === '7♯9' ? { 3: '♯9' } : {}), 2: /9/.test(c.sfx) ? '9' : '2', 6: '♭5', 8: c.sfx === 'aug' ? '♯5' : '♭6', 9: c.sfx === 'dim7' ? '♭♭7' : '6' }[d0] || ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'][d0]);
  at.forEach(x => { x.d = name(mod(x.m - c.root)); }); const low = at.reduce((a, x) => (x.m < a.m ? x : a));
  const sfx = c.sfx === 'm add9' ? 'm(add9)' : c.sfx;
  return { at, c, root, title: root + sfx + (c.sfx ? '' : c.bass === c.root ? ' major' : '') + (low.d === '1' ? '' : '/' + spell(root, low.d)) };
}
const namingShape = () => { const { at, c } = named(); return c && c.sfx !== 'aug' && !/^dim|♭5/.test(c.sfx) ? shapeOf(new Set(at.map(x => x.s + '-' + x.f)), c.root, c.minor, open(), 24) : null; };
function namingCells() { const { at, c, root } = named(), h = namingShape(); return at.map(x => ({ s: x.s, f: x.f, root: c && x.d === '1', fill: gripFill(h), text: c ? spell(root, x.d === '♯9' ? '♭3' : x.d) : ROOTS[mod(x.m)].slice(-1)[0] })); }
function namingView() {
  const r = named(), n = r.at.length, jobs = r.c ? [...new Map(r.at.map(x => [x.d, x])).values()].sort((a, b) => degree(a.d).n - degree(b.d).n) : [];
  return {
    title: r.title || 'Tap the notes you are playing', sub: r.c || n < 2 ? 'One note per string. Tap a note again to remove it.' : new Set(r.at.map(x => mod(x.m))).size < 3 ? 'Keep going. Most chords need three different notes.' : 'No common name for these notes yet. Add one or move one.',
    ctl: `<div class="row">${n ? btn('nclear', 0, 'Clear') : ''}${btn('namer', 0, 'Back to chords')}</div>`,
    play: n > 1 ? btn('nstrum', 0, 'Strum', undefined, 'class="go"') : '',
    body: jobs.length ? `<section class="card"><h2>What each note does</h2><div class="jobs">${jobs.map(x => `<span><i class="pill${x.d === '1' ? ' rt' : ''}">${x.d}</i><span style="display:block"><b>${spell(r.root, x.d === '♯9' ? '♭3' : x.d)}</b>${jobName(x.d)}</span></span>`).join('')}</div></section>` : '',
  };
}

/* ---------- shared bits ---------- */
const ico = d => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { play: ico('M7 4.6v14.8c0 .8.9 1.3 1.600.8l11-7.400c.6-.4.6-1.200 0-1.600L8.600 3.800C7.900 3.300 7 3.800 7 4.600z'), pause: ico('M7 4h3.500v16H7zM13.500 4H17v16h-3.500z'), back: ico('M6 5h2.500v14H6zM19 5.500v13L9.500 12z'), fwd: ico('M15.500 5H18v14h-2.500zM5 5.500v13l9.500-6.500z') };
const TICK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.500 8.500l3 3 6-7"/></svg>';
const seg = (name, a, list, v) => `<div class="seg" role="group" aria-label="${name}">${list.map(([k, n]) => btn(a, k, n, String(k) === String(v))).join('')}</div>`;
const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.500 5.500 8 12l6.500 6.500"/></svg>';
const exploreSeg = () => `<div>${seg('Explore', 'ex', Object.entries(EXPLORE), view)}</div>`;
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
let toastT = 0;
function toast(m) { const e = $('toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 5200); }
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
function today() {
  if (S.days[dayKey()]) return save();
  quests(); const back = away(); S.days[dayKey()] = 1; count('days'); if (back) { win('Welcome back', 100); gain(100, 2); } save();
}
// Three days or more since the last practice. A break costs nothing and coming back earns a little extra.
const away = () => Object.keys(S.days).length > 0 && ![0, 1, 2].some(i => S.days[dayKey(daysAgo(i))]);
function paintTheme() { const r = document.documentElement; if (S.theme) r.dataset.theme = S.theme; else if (paintTheme.set) delete r.dataset.theme; paintTheme.set = !!S.theme; dirty = true; }
// Theory lessons talk in numbers, so they always show them.
const marks = () => (view === 'lesson' && LS.show && LS.g === 'theory' ? 'degrees' : S.label);
const markText = (name, d) => (marks() === 'notes' ? spell(name, d) : marks() === 'degrees' ? d : '');
// One Options sheet for every page with a neck. The things people change while playing stay on the page.
const optBtn = () => btn('more', 0, 'Options');
const DONE = v => `<div class="row" style="margin-top:16px;justify-content:flex-end">${btn('closeset', v, 'Done', undefined, 'class="go"')}</div>`;
const jamName = () => (jamKind() === 'mode' ? '' : JAMSET[S.jp].name + ', ') + S.jb + ' bpm';
function pageOpts() {
  const jam = game() === 'jam', marksKey = jam ? jamKey() : view === 'modes' ? modeKey() : '';
  return `<h2>${jam ? 'Track options' : 'Options'}</h2><div class="opts">${jam ? `${jamKind() === 'mode' ? '' : sel('jp', 'Style', JAMSET.flatMap((j, k) => (j.q === S.pq && !MODES[j.mode] ? [[k, j.name]] : [])), S.jp)}
    <label for="jb">Speed <span class="spd"><input id="jb" data-c="jb" type="range" min="50" max="160" value="${S.jb}"><b id="jbv">${S.jb} bpm</b></span></label>
    <div>Next chord marks ${seg('Next chord marks', 'aims', [['1', 'Show'], ['0', 'Hide']], S.aims ? '1' : '0')}</div>` : ''}<div>Labels ${labelSeg()}</div>${N3 ? `<div>View ${seg('Guitar view', 'vw', VIEWOPTS, flat() ? 'flat' : S.pose)}</div>` : ''}</div>${marksKey ? `<h3>What the marks mean</h3>${marksKey}` : ''}${DONE(1)}`;
}
// The key to the marks is on the page the first time, and in Options after that.
const fresh = {};
const firstTime = (k, html) => { if (!S.tips[k]) { S.tips[k] = 1; fresh[k] = true; } return fresh[k] ? html() : ''; };
const labelSeg = () => seg('Labels on the notes', 'label', [['notes', 'Notes'], ['degrees', 'Numbers'], ['none', 'None']], S.label);
const VIEWOPTS = [['angled', 'Angled'], ['front', 'Front'], ['player', 'Player'], ['flat', 'Flat']];
const viewSeg = () => seg('Guitar view', 'pose', VIEWOPTS, flat() ? 'flat' : S.pose);

/* ---------- CAGED ---------- */
const LAYERS = [[0, 'Roots'], [1, 'Chord'], [2, 'Pentatonic'], [3, 'Full scale']];
const ROOTSTR = { C: 5, A: 5, G: 6, E: 6, D: 4 };
const shapeId = h => h.L + '@' + h.off;
// The guide has four steps, always in C major; step 5 is free exploring. Lessons use the free view.
const cagedStep = () => (view === 'lesson' ? 5 : S.cg), guided = () => shown() === 'caged' && cagedStep() < 5;
// "Any chord" shows only the shapes that are switched on. S.shapes holds their letters; empty means all five.
const picking = () => view === 'caged' && S.cg === 5, picked = () => (picking() ? S.shapes : '');
const everyShape = () => cagedShapes(guided() ? 0 : S.root, guided() ? 'maj' : S.cq, open(), nf());
const cagedList = () => everyShape().filter(h => !picked() || picked().includes(h.L));
const cagedFocus = list => (S.cs && (!picking() || playing === 'walk') ? list.find(h => shapeId(h) === S.cs || h.L === S.cs) : null);
const cagedName = () => rootName(S.root, S.cq === 'maj' ? SCALES.major.deg : SCALES.minor.deg, S.root === 3);
const majName = pc => rootName(mod(pc), SCALES.major.deg);
const slid = off => cagedShapes(mod(CAGED[S.ck].pc + off), 'maj', open(), 15).find(h => h.L === S.ck && h.off === off);
const chain = () => { const l = cagedList().slice(0, 6), i = Math.min(S.ci, l.length - 1); return { l, i, h: l[i], n: l[i + 1] }; };
// The root two neighbouring shapes have in common, as [string, fret].
const shared = (a, b) => { const c = a.chord.find(x => x.d === '1' && b.chord.some(y => y.s === x.s && y.f === x.f)); return c && [c.s, c.f]; };
const cagedNow = () => (cagedStep() === 1 ? slid(0) : cagedStep() === 2 ? slid(S.cf) : cagedStep() === 3 ? chain().h : null);
function cagedCells() {
  const st = cagedStep(), cell = (c, h, name, o) => ({ s: c.s, f: c.f, d: c.d, root: c.d === '1', fill: h.color, text: c.d === '1' ? name : guided() ? '' : markText(name, c.d), ...o });
  if (st < 4) {
    const h = cagedNow(), name = st === 3 ? 'C' : majName(CAGED[S.ck].pc + h.off), n = st === 3 && chain().n, k = n && shared(h, n);
    const lit = h.chord.map(c => cell(c, h, name, { id: 'n' + c.s, big: !!k && c.s === k[0] && c.f === k[1], fill2: n && n.chord.some(x => x.s === c.s && x.f === c.f) ? n.color : undefined }));
    return n ? [...lit, ...n.chord.filter(c => !h.chord.some(x => x.s === c.s && x.f === c.f)).map(c => cell(c, n, name, { id: `g${c.s}-${c.f}`, dim: true, ghost: true, text: '' }))] : lit;
  }
  const list = cagedList(), focus = cagedFocus(list), name = guided() ? 'C' : cagedName(), layer = guided() ? 1 : S.cl, by = {}, owners = {};
  const put1 = (c, h, o, rank) => { const k = c.s + '-' + c.f; if (rank) (owners[k] ||= new Set()).add(h.color); if (!by[k] || by[k].rank < rank) by[k] = { ...cell(c, h, name, o), rank }; else if (rank === 3 && by[k].rank === 3) by[k].fill2 = h.color; };
  list.forEach(h => {
    const on = !focus || h === focus, chord = layer ? h.chord : h.chord.filter(c => c.d === '1');
    if (!on) return h.chord.filter(c => c.d === '1').forEach(c => put1(c, h, { dim: true, text: '' }, 0));
    chord.forEach(c => put1(c, h, {}, 3));
    if (layer > 1) h.box.forEach(c => put1(c, h, { low: true }, 2));
    if (layer > 2) h.extra.forEach(c => put1(c, h, { low: true }, 1));
  });
  // With a few shapes picked, every note they share shows both colours: those are the notes to cross over on.
  if (picked() && !focus) for (const k in by) { const o = [...owners[k]]; by[k].fill = o[0]; by[k].fill2 = o.length > 1 ? o[o.length - 1] : undefined; }
  return Object.values(by);
}
// Where the index finger lies when it stands in for the nut.
function barreNow() {
  if (F) return null;
  if (other()) { const h = altNow(), fs = h.chord.filter(c => c.f === h.off).map(c => c.s); return h.off && !h.small && 'EA'.includes(h.L) && fs.length > 1 ? { a: Math.min(...fs), b: Math.max(...fs), f: h.off } : null; }
  if (shown() !== 'caged') return null;
  const h = cagedStep() < 4 ? cagedNow() : cagedFocus(cagedList()) || (picked().length === 1 && cagedList()[0]); if (!h || !h.off) return null;
  const s = h.chord.filter(c => c.f === h.off).map(c => c.s), a = Math.min(...s), b = Math.max(...s);
  return s.length > 1 ? { a, b, f: h.off } : null;
}
// While a song plays, the tab names the shape, so the neck does not say it again.
const tabTags = () => rolling() && !(view === 'lesson' && cur.under === 'none');
// A bare E could be read as the note, so a marker always says it is a shape.
const regionsNow = () => regionsRaw().map(q => (q.text || q.mute || !/[CAGED]/.test(q.letter) ? q : { ...q, text: `${q.letter} shape` }));
function regionsRaw() {
  const v = shown();
  if (F) return [];
  if (other()) return cur.alt.list.map((h, i) => { const fs = h.chord.map(c => c.f), on = i === cur.alt.i; return { a: Math.min(...fs), b: Math.max(...fs), color: h.color, letter: h.L, on, bare: !on, ...(on ? { text: `${h.own ? cur.alt.p.tab : cur.alt.name} chord`, sub: `${h.L} shape` } : {}) }; });
  if (rolling()) { const p = cur.span; return p?.text && (cur.under === 'shape' || p.chord) ? [{ a: p.a, b: p.b, color: p.color, letter: p.h?.L || '', text: p.text, sub: p.sub, bare: cur.under !== 'shape', on: true, mute: tabTags() }] : []; }
  if (v === 'caged') {
    const st = cagedStep(); if (st < 3) return [];
    const c = st === 3 && chain(), list = c ? [c.h, c.n].filter(Boolean) : cagedList(), focus = c ? c.h : cagedFocus(list);
    return list.map(h => { const fs = h.chord.map(c => c.f), wide = st === 5 && S.cl > 1; return { id: shapeId(h), a: wide ? h.a : Math.min(...fs), b: wide ? h.b : Math.max(...fs), ...(wide && S.cl > 2 ? { a: Math.min(h.a, ...h.extra.map(c => c.f)), b: Math.max(h.b, ...h.extra.map(c => c.f)) } : {}), color: h.color, letter: h.L, on: !focus || h === focus, next: st === 3 && h !== focus }; });
  }
  if (v === 'scales') { const { sc } = scaleCtx(), l = neckShapes(sc.deg), one = scaleShape(l); return (one ? [one] : l).map(h => { const fs = allOf(h).map(c => c.f); return { id: shapeId(h), a: Math.min(...fs), b: Math.max(...fs), color: h.color, letter: h.L, on: true }; }); }
  if (v === 'chords' && naming) return gripTag(namingShape(), naming);
  if (v === 'chords') { const { ch, gs } = chordCtx(), g = S.grip >= 0 && gs[S.grip]?.g; return g ? gripTag(gripShape(g, S.root, ch.deg), g) : neckShapes(ch.deg).map(h => { const fs = h.chord.map(c => c.f); return { id: shapeId(h), a: Math.min(...fs), b: Math.max(...fs), color: h.color, letter: h.L, on: true }; }); }
  if (v === 'keys') { const c = keyChord(keyCtx()), g = lowest(c.pc, c.q)?.g; return g ? gripTag(gripShape(g, c.pc, CHORDS[c.q].deg), g) : []; }
  if (v === 'modes' || v === 'build' || (game() && !drilling())) return (v === 'modes' ? modeList() : v === 'build' ? buildList() : gameList()).map(h => { const fs = (v === 'modes' || v === 'build' || jamMode() ? allOf(h) : h.box).map(c => c.f); return { id: shapeId(h), a: Math.min(...fs), b: Math.max(...fs), color: h.color, letter: h.L, on: true }; });
  if (view === 'practice' && S.drill === 'shape' && Q && !S.heat) { const fs = Q.h.chord.map(c => c.f); return [{ a: Math.min(...fs), b: Math.max(...fs), color: Q.done ? Q.h.color : PLAIN, letter: Q.done ? Q.h.L : '?', on: true, path: Q.h.chord.map(c => [c.s, c.f]) }]; }
  return [];
}
const strumShape = h => h.chord.forEach((c, i) => { pluck(open()[c.s] + c.f, .032 * i, 1.9); pulse(c.s, c.f); });
let runShape = null;
const boxOf = h => (S.cl > 2 ? [...h.box, ...h.extra] : h.box).slice().sort((a, b) => open()[a.s] + a.f - open()[b.s] - b.f);
function walk() {
  const seq = cagedList(); let i = 0; playing = 'walk'; runShape = null;
  const end = () => { playing = null; S.cs = ''; render(); reach(); };
  // With scale notes showing: up one shape, across on a shared note, down the next. Shapes that touch are joined; the rest are played on their own.
  if (picking() && S.cl > 1) {
    const runs = []; seq.forEach((h, k) => { const p = seq[k - 1]; if (p && p.box.some(x => h.box.some(y => y.s === x.s && y.f === x.f))) runs[runs.length - 1].push(h); else runs.push([h]); });
    S.cs = ''; let t = .3;
    runs.forEach(r => {
      const path = seq.length > 1 ? r : [r[0], r[0]], from = t; later(() => { runShape = path[0]; if (innerWidth <= 700) reach(); strumShape(path[0]); }, from); t += 1.1;
      path.forEach((h, k) => { const l = boxOf(h); later(() => { runShape = h; if (innerWidth <= 700) reach(); }, t - .15); (k % 2 ? l.reverse() : l).forEach(c => { later(() => { pluck(open()[c.s] + c.f, 0, .5); pulse(c.s, c.f); }, t); t += .27; }); });
      later(() => strumShape(path[path.length - 1]), t + .15); t += 2.2;
    });
    later(end, t); return;
  }
  const next = () => {
    if (i >= seq.length) return end();
    const h = seq[i++]; S.cs = shapeId(h); render(); reach();
    later(() => strumShape(h), .35); later(next, 2);
  };
  next();
}
// Step 2 shows itself once: the shape climbs from the nut until it becomes a C chord.
function slideDemo() {
  const to = mod(-CAGED[S.ck].pc) || 2; strumShape(slid(0));
  for (let f = 1; f <= to; f++) later(() => { S.cf = f; render(); reach(); if (f === to) later(() => strumShape(slid(f)), .5); }, 1.3 + f * .42);
}
const STEPS = ['Open chord', 'Slide it', 'Join them', 'Whole neck', 'Any chord'];
const stepper = () => `<ol class="path">${STEPS.map((t, i) => `<li>${btn('cstep', i + 1, `<i>${i + 1}</i><span>${t}</span>`, S.cg === i + 1, `aria-label="Step ${i + 1}: ${t}"`)}</li>`).join('')}</ol>`;
const LEGEND = (name, color, next) => `<div class="key"><span><i class="r" style="--s:${color}"></i>White ring: ${name}, the note the chord is named after</span>${next ? `<span><i class="two" style="--s:linear-gradient(90deg,${color} 50%,${next} 50%)"></i>Two colours: shared by two shapes</span>` : ''}</div>`;
const tryIt = a => `<section class="card"><h2>Try it on your guitar</h2><ol class="how">${a.map(x => `<li>${x}</li>`).join('')}</ol></section>`;
const GUIDE = [null, () => {
  const L = S.ck;
  return {
    title: `The open ${L} chord`, sub: 'You know this one. CAGED is built from five shapes like it.',
    play: btn('cstep', 2, 'Next: slide it', undefined, 'class="go"') + btn('strumit', 0, 'Strum'),
    ctl: LEGEND(L, CAGED[L].color),
    body: `<section class="card"><h2>The five shapes are five open chords</h2><div class="shapes">${[...'CAGED'].map(l => btn('ck', l, `<b>${l}</b>${gripSvg({ g: CAGED[l].maj, p: 1 }, l, 'maj', CAGED[l].color)}<h3>Open ${l}</h3>`, l === L, `style="--s:${CAGED[l].color}"`)).join('')}</div><p class="note">That is where the name comes from: C, A, G, E, D. Pick any one to follow through the next step.</p></section>`,
  };
}, () => {
  const L = S.ck, f = S.cf, pc = CAGED[L].pc, n = majName(pc + f), bar = barreNow();
  return {
    title: f ? `${L} shape at fret ${f} is ${n}` : `This shape plays ${L}`,
    sub: f ? `Every finger moved up ${f} fret${f > 1 ? 's' : ''}. The shape is the same, so ${L} turned into ${n}.${bar ? ' The white bar is your index finger, doing the job of the nut.' : ''}` : 'Now move the whole shape up the neck and watch the chord name change.',
    play: btn('cstep', 3, 'Next: join the shapes', undefined, 'class="go"') + btn('strumit', 0, 'Strum'),
    ctl: `<div class="roots frets" role="group" aria-label="Slide the shape to a fret">${Array.from({ length: 12 }, (_, i) => btn('slide', i, `${majName(pc + i)}<small>${i ? `fret ${i}` : 'open'}</small>`, i === f)).join('')}</div>`,
    body: `<div class="two">${tryIt([`Play an open ${L} chord.`, 'Slide the whole shape up one fret at a time and say the new chord name.', `Stop when the ringed note is a C. That is a C chord, made with the ${L} shape.`])}
      <section class="card"><h2>What “${L} shape” means</h2><p>The letter names the shape of your fingers. It does not name the chord you hear. The note with the white ring tells you the chord.</p></section></div>`,
  };
}, () => {
  const { l, i, h, n } = chain(), k = n && shared(h, n);
  return {
    title: n ? `${h.L} shape, then ${n.L} shape` : 'And it starts again',
    sub: n ? `Both are a C chord. They share the big ringed C on string ${6 - k[0]}, fret ${k[1]}. Keep that note and build the ${n.L} shape around it.` : 'Twelve frets up you are back at the C shape. The order never changes: C, A, G, E, D.',
    play: n ? btn('link', i + 1, `Move to the ${n.L} shape`, undefined, 'class="go"') + btn('pair', 0, 'Hear both') : btn('cstep', 4, 'Next: the whole neck', undefined, 'class="go"') + btn('link', 0, 'Start over'),
    ctl: `<div class="chain" role="group" aria-label="Shapes in order">${l.map((x, j) => `${j ? `<span></span>` : ''}${btn('link', j, x.L, j === i, `style="--s:${x.color}" aria-label="${x.L} shape${x.off ? `, fret ${x.off}` : ', open'}"`)}`).join('')}</div>`,
    body: tryIt(n ? [`Play C with the ${h.L} shape${h.off ? ` at fret ${h.off}` : ', the open chord'}.`, `Find the shared C on string ${6 - k[0]}, fret ${k[1]}.`, `Build the ${n.L} shape around it. You are still playing C.`] : ['Say the order out loud: C, A, G, E, D.', 'Go back down the neck, using the same shared notes.']),
  };
}, () => {
  const list = cagedList(), f = cagedFocus(list);
  return {
    title: f ? `C, using the ${f.L} shape` : 'One chord, the whole neck',
    sub: f ? (f.off ? `It is the open ${f.L} chord moved up ${f.off} frets, which makes it a C.` : 'The open C chord, right where you learned it.') : 'All of this is one C chord. Five shapes, joined end to end in the order C, A, G, E, D. A note in two colours belongs to two shapes.',
    play: btn('walk', 0, playing === 'walk' ? 'Stop' : 'Play them in order') + (f && playing !== 'walk' ? btn('shape', '', 'Show all five') : '') + btn('cstep', 5, 'Next: any chord', undefined, 'class="go"'),
    ctl: `<div class="chain${f ? '' : ' all'}" role="group" aria-label="Pick a shape">${list.map((x, j) => `${j ? '<span></span>' : ''}${btn('shape', f === x ? '' : shapeId(x), x.L, f === x, `style="--s:${x.color}" aria-label="${x.L} shape${x.off ? `, fret ${x.off}` : ', open'}"`)}`).join('')}</div>`,
    body: tryIt(['Play the five C chords in order, from the nut upwards.', 'Come back down without looking at the letters.', 'Next, pick any other chord. The order stays the same and only the starting point moves.']),
  };
}];
V.caged = () => {
  if (S.cg < 5) return GUIDE[S.cg]();
  const all = everyShape(), shapes = cagedList(), f = cagedFocus(shapes) || (S.shapes.length === 1 && shapes[0]), name = cagedName(), q = S.cq === 'maj' ? 'major' : 'minor', m = S.cq === 'min' ? 'm' : '';
  const on = [...new Set(shapes.map(h => h.L))], some = S.shapes.length > 1, both = !f && cagedCells().some(c => c.fill2);
  return {
    title: f ? `${name} ${q}, ${f.L} shape` : some ? `${name} ${q}, ${list(on)} shapes` : `${name} ${q} across the neck`,
    sub: f ? (f.off ? `It is the open ${f.L}${m} chord moved up ${f.off} fret${f.off > 1 ? 's' : ''}. The lowest ${name} is on string ${ROOTSTR[f.L]}.` : `This is the open ${f.L}${m} chord you already know. The lowest ${name} is on string ${ROOTSTR[f.L]}.`)
      : some ? (both ? 'Practise moving between them. Cross over on the notes in two colours.' : 'These shapes share no notes. Add the shapes between them to join them up.')
      : 'Tap one shape, or several, to practise just those.',
    play: btn('walk', 0, playing === 'walk' ? 'Stop' : S.shapes.length === 1 ? 'Play it' : 'Play them in order', undefined, 'class="go"'),
    ctl: `<div class="lab"><span>Chord</span>${rootRow(S.cq === 'maj' ? SCALES.major.deg : SCALES.minor.deg, true)}<div class="row">${seg('Chord quality', 'cq', [['maj', 'Major'], ['min', 'Minor']], S.cq)}</div></div>`
      + `<div class="row" style="justify-content:space-between"><div class="row pick" role="group" aria-label="Shapes shown"><span>Shapes</span>${btn('pick', '', 'All', !S.shapes)}${[...'CAGED'].map(L => btn('pick', L, L, S.shapes.includes(L), `style="--s:${CAGED[L].color}" aria-label="${L} shape"`)).join('')}</div>${seg('Notes shown', 'cl', LAYERS, S.cl)}</div>` + LEGEND(name, (f || shapes[0] || CAGED.C).color, both && !some && shapes[1]?.color),
    body: `<div class="stack"><section class="card"><h2>The open chord behind each shape</h2><div class="shapes">${[...'CAGED'].map(L => {
      const h = (!S.shapes || S.shapes.includes(L)) && all.find(x => x.L === L), c = CAGED[L];
      return h ? `<div style="--s:${c.color}"><b>${L}</b>${gripSvg({ g: c[S.cq], p: 1 }, L, S.cq, c.color)}<h3>${h.off ? `Slide up to fret ${h.off}` : 'Open position'}</h3><small>Lowest ${name} on string ${ROOTSTR[L]}</small></div>` : '';
    }).join('')}</div></section>
    <section class="card"><h2>Go further</h2><div class="row">${btn('lesson', LESSONS.find(l => l.g === 'caged' && !S.done[l.id])?.id || 'caged1', 'Open the CAGED lessons', undefined, 'class="go"')}${btn('jamwith', 'here', S.shapes ? 'Solo over a band with these shapes' : 'Solo over a band')}${btn('drillshape', 0, 'Quiz me on shapes')}</div></section></div>`,
  };
};

/* ---------- songs and exercises: one timeline drives the sound, the neck and the tab ---------- */
const DEG12 = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];
let dirty = true, raf = 0, lastPos = 0, hitFrom = 0, barI = -1, drew = 0, flatKey = '', kept = null;
function setSong(song, track, o = {}) { P.load(song, track); cur = { song, ...o }; prep(); attach(); }
function prep() {
  const song = cur.song, tr = song.tracks[P.track], n = tr.tuning.length, up = Math.max(0, n - 6), op = tr.tuning.slice(up);
  while (op.length < 6) op.push(op[op.length - 1] + 5);
  const key = cur.key || findKey(song.tracks.flatMap((t, i) => (i === P.track ? tr.notes.map(x => [x.m, x.d]) : t.back.filter(b => !b.drum).map(b => [b.m, b.d * .5]))));
  const mode = key.mode, name = rootName(key.root, SCALES[mode].deg, key.root === 3 && mode === 'major');
  const notes = tr.notes, top = Math.max(0, ...notes.map(x => x.f));
  Object.assign(cur, { open: op, up, notes, now: key, name, mode, root: key.root, frets: Math.max(15, Math.min(24, top + 2)), span: null });
  cur.std = stdTuned(op);
  cur.under = solo() ? 'shape' : view === 'lesson' ? (['caged3', 'caged4', 'caged7', 'minpent'].includes(LS?.id) ? 'shape' : 'none') : S.under;
  notes.forEach(x => { x.deg = DEG12[mod(x.m - key.root)]; x.of = name; });
  const list = cur.std ? cagedShapes(key.root, mode === 'major' ? 'maj' : 'min', op, 24) : [];
  placeShapes(notes, list, up, song.bars);
  cur.spans = songSpans(notes, song.bars, up, op, key.root); hues(notes, up);
  cur.first = notes.filter(x => x.t < (notes[0]?.t || 0) + 3).filter(x => x.s >= up);
  tab.load({ notes, bars: song.bars, strings: n, names: stringNames(tr.tuning), spans: view === 'lesson' && cur.under === 'none' ? [] : cur.spans, color: x => x.hue, end: song.end, now: P.now });
  P.mine = !asSong() || S.mine; P.band = asSong() ? S.band : S.click !== false; P.setSpeed(S.speed); applyLoop();
  lastPos = P.pos; hitFrom = P.pos - .03; barI = -1; dirty = true;
}
// Which shape each note of a line sits in: the smoothest path through the shapes, so a move shows on the note where it happens.
function placeShapes(notes, list, up, bars) {
  if (!list.length) return notes.forEach(x => { x.h = null; });
  const starts = new Set(bars.map(b => Math.round(b.t * 100))), core = list.map(h => new Set([...h.box, ...h.chord].map(c => c.s + '-' + c.f))), back = []; let c = list.map(() => 0);
  notes.forEach((x, i) => {
    const k = (x.s - up) + '-' + x.f, best = c.indexOf(Math.min(...c)), move = c[best] + (starts.has(Math.round(x.t * 100)) ? 1.9 : 2.4), from = [];
    c = c.map((v, j) => { from[j] = v <= move ? j : best; const h = list[j]; return Math.min(v, move) + (x.s < up || core[j].has(k) ? 0 : owned(h).has(k) ? .35 : x.f >= h.a && x.f <= h.b ? 1.2 : 2.6); }); back[i] = from;
  });
  let j = c.indexOf(Math.min(...c)); for (let i = notes.length - 1; i >= 0; i--) { notes[i].h = list[j]; j = back[i][j]; }
}
// Each note's colour on the tab and the neck. hue2: the last note before a move, when the next shape has it too.
function hues(notes, up) {
  const named = view !== 'lesson' || cur.under === 'shape', key = x => (x.s - up) + '-' + x.f; let i = 0;
  notes.forEach((x, n) => {
    while (i < cur.spans.length - 1 && cur.spans[i + 1].t <= x.t + .004) i++;
    const p = cur.spans[i], q = cur.spans[i + 1], has = h => h && owned(h).has(key(x)); x.hue2 = undefined;
    x.hue = p && p.h && (p.grip?.some(g => g.join('-') === key(x)) || (named || p.chord) && has(p.h)) ? p.h.color : PLAIN;
    if (x.hue !== PLAIN && q && !p.chord && !q.chord && q.h !== p.h && has(q.h) && (notes.slice(n + 1).find(y => y.t > x.t + .004)?.t ?? 1e9) >= q.t - .004) x.hue2 = q.h.color;
  });
}
// Spell a chord root to suit the key: its own notes as the key writes them, the rest the way they are usually written.
function chordRoot(pc, sfx = '') {
  const d = SCALES[cur.mode].deg.find(d => mod(cur.root + degree(d).semi) === mod(pc)); if (d) return spell(cur.name, d);
  const sharp = /dim|♭5/.test(sfx), at = mod(pc - cur.root), r = spell(cur.name, (sharp ? { 1: '♯1', 3: '♯2', 6: '♯4', 8: '♯5', 10: '♯6' } : {})[at] || ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'][at]);
  return r.length > 2 || /[CF]♭|[EB]♯/.test(r) ? ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][mod(pc)] : r;
}
// The bass note of a slash chord is spelled from the chord it sits under.
// With the 7th in the bass, the slash already says it: C/B, not Cmaj7/B.
const BASS7 = { 7: 10, 9: 10, m7: 10, m9: 10, maj7: 11, maj9: 11 };
const chordName = c => { const r = chordRoot(c.root, c.sfx), sfx = BASS7[c.sfx] === mod(c.bass - c.root) ? (/^m\d/.test(c.sfx) ? 'm' : '') : c.sfx; return r + sfx + (c.bass === c.root ? '' : '/' + spell(r, ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'][mod(c.bass - c.root)])); };
const NAMED = new Set(['chords1', 'strum', 'power', 'caged3', 'caged7']);
// What the neck shows over time: the chord being played, or, for single-note lines, the shape of the key they sit in.
function songSpans(notes, bars, up, op, root) {
  const chords = view === 'songs' || NAMED.has(LS?.id) ? chordSpans(notes, bars, op.length) : [], out = [];
  const line = (t, end) => {
    if (end - t < .01) return; let i = firstAt(notes, t - .005), h = i ? notes[i - 1].h : null, at = t, any = i && notes.slice(Math.max(0, i - 8), i).some(x => x.t + x.d > t + .01);
    if (notes[i]?.t < end - .004 && notes[i].t - t < .05) h = notes[i].h; else if (notes[i]?.t < end - .004 && !any) h = notes[i].h;
    for (; i < notes.length && notes[i].t < end - .004; i++) { any = true; if (notes[i].h !== h) { part(at, notes[i].t, h); at = notes[i].t; h = notes[i].h; } }
    part(at, end, any ? h : undefined);
  };
  const part = (t, end, h) => { const p = out[out.length - 1]; if (end - t < .01) return; if (p && !p.chord && p.h === h) { p.end = end; return; } out.push({ t, end, h, a: h?.a, b: h?.b, color: h?.color, cells: h?.box,  text: h && `${h.L} shape`, tab: h && `${h.L} shape` }); };
  let k = 0;
  bars.forEach(b => {
    let t = k && chords[k - 1].end > b.t ? Math.min(b.end, chords[k - 1].end) : b.t;
    for (; k < chords.length && chords[k].t < b.end - .004; k++) {
      const q = chords[k], c = q.c; if (!c) { if (q.t > t + .01) line(t, q.t); out.push({ t: Math.max(t, q.t), end: q.end, chord: true }); t = Math.min(b.end, q.end); continue; }
      const nm = chordName(c), open3 = /5$|sus|dim|aug/.test(c.sfx), grip = q.notes.filter(x => x.s >= up).map(x => [x.s - up, x.f]), on = new Set(grip.map(g => g.join('-')));
      if (!q.lead && q.t > t) { if (q.t - t > .6 && notes.some(x => x.t >= t - .004 && x.t < q.t - .004)) line(t, q.t); else if (!out.length || out[out.length - 1].end <= t + .01) q.t = t; }
      const h = /dim|♭5|aug/.test(c.sfx) ? null : shapeOf(on, c.root, c.minor, op, 24);
      const fs = [...grip.map(g => g[1]), ...(h && !open3 ? h.chord.map(x => x.f) : [])], own = h && !h.off && CAGED[h.L].pc === mod(c.root);
      out.push({ t: q.t, end: q.end, chord: true, h, root: c.root, c, grip, a: Math.min(...fs), b: Math.max(...fs), color: h?.color || PLAIN, cells: open3 ? null : h?.chord, text: `${nm} chord`, sub: h && !own ? `${h.L} shape` : '', tab: nm });
      t = Math.min(b.end, q.end);
    }
    if (t < b.end - .01) line(t, b.end);
  });
  // While a chord rings, degrees count from its root, so the ringed note is always the note the chord is named after.
  let i = 0; notes.forEach(x => { while (i < out.length - 1 && out[i + 1].t <= x.t + .004) i++; const p = out[i]; if (p?.c && x.t < p.end) { x.deg = DEG12[mod(x.m - p.root)]; x.of = chordRoot(p.root, p.c.sfx); } });
  return out;
}
const spanAt = t => cur.spans[Math.max(0, firstAt(cur.spans, t + .005) - 1)] || null;
const barAt = t => { const b = cur.song.bars; let i = firstAt(b, t + .002) - 1; return Math.max(0, Math.min(b.length - 1, i)); };
function applyLoop() {
  if (!asSong()) { P.loop = [0, cur.song.end]; return; }
  const b = cur.song.bars, i = barAt(P.now()); P.loop = S.loop ? [b[i].t, b[Math.min(b.length - 1, i + S.loop - 1)].end] : null; dirty = true;
}
function seek(t, drag) { P.seek(t); if (Y?.line) put('ytc', videoBar()); hitFrom = P.now() - .03; if (S.loop && !drag && asSong()) applyLoop(); dirty = true; }
function underCells() {
  if (!cur || cur.under === 'none') return [];
  const mk = c => ({ s: c.s, f: c.f, root: c.d === '1', fill: cur.span.color, text: '', low: 2 });
  if (cur.under === 'shape') return (cur.span?.cells || []).map(mk);
  return [];
}
const semis = (x, p) => { let v = 0; if (x.fx.bend) { const b = x.fx.bend; v = b[b.length - 1][1]; for (let i = 1; i < b.length; i++) if (p <= b[i][0]) { const [a, y] = b[i - 1], w = b[i][0] - a || 1; v = y + (b[i][1] - y) * Math.max(0, (p - a) / w); break; } } if (x.fx.vib) v += Math.sin(p * x.d * 36) * .3; return v; };
const spin = () => { cancelAnimationFrame(raf); const f = () => { if (!rolling()) return; raf = requestAnimationFrame(f); step1(); }; f(); };
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function step1() {
  const pos = P.now(), t0 = performance.now();
  if (!dirty && pos === lastPos && t0 - drew < 500) return;
  const fresh = dirty || pos !== lastPos; dirty = false; drew = t0;
  const ns = cur.notes, up = cur.up, v = P.speed;
  if (P.on) {
    if (pos < lastPos - .01 || pos - lastPos > .4) hitFrom = pos - .03;
    for (let i = firstAt(ns, hitFrom + 1e-5); i < ns.length && ns[i].t <= pos; i++) if (ns[i].s >= up && (P.mine || asSong())) pulse(ns[i].s - up, ns[i].f, ns[i].hue);
    hitFrom = pos;
  } else hitFrom = pos - .03;
  lastPos = pos;
  const bi = barAt(pos);
  if (bi !== barI) {
    $('m' + barI)?.classList.remove('now'); $('m' + bi)?.classList.add('now'); barI = bi;
  }
  const sp = spanAt(pos); if (sp !== cur.span) { cur.span = sp; drawDots(underCells()); if (view === 'songs' && !P.on) put('play', songPlay()); }
  if (fresh) {
    // What sounds now, then the next two moments: enough to read ahead without crowding the neck.
    const list = [], near = [], held = new Set(); let rank = 0, last = -1;
    for (let i = firstAt(ns, pos - 8); i < ns.length && ns[i].t < pos + 2.4 * v; i++) {
      const x = ns[i]; if (x.t + x.d <= pos || x.s < up) continue;
      const dt = (x.t - pos) / v, p = Math.max(0, (pos - x.t) / x.d), q = x.s + '-' + x.f;
      if (dt < 1.6) near.push(x.f);
      if (dt > 0 && x.t - last > .004) { rank++; last = x.t; }
      if (dt > 0 && rank > 2 || held.has(q)) continue;
      held.add(q);
      list.push({ id: i, rank: dt > 0 ? rank : 0, s: x.s - up, f: x.f, dt, fill: x.hue, fill2: x.hue2, root: x.deg === '1', text: x.fx.dead ? 'x' : markText(x.of, x.deg), bend: dt <= 0 ? semis(x, p) : 0, to: dt <= 0 && x.fx.sl && x.next && p > .55 ? [x.next.f, Math.min(1, (p - .55) / .45)] : null });
    }
    if (in3d()) { N3.flow(list); N3.follow(near); }
    else { const k = list.map(x => [x.s, x.f, x.rank]).join(); if (k !== flatKey) { flatKey = k; const w = $('wrap'), xs = near.map(geo.cx); if (xs.length && (Math.min(...xs) < w.scrollLeft + 24 || Math.max(...xs) > w.scrollLeft + w.clientWidth - 24)) w.scrollTo({ left: (Math.min(...xs) + Math.max(...xs)) / 2 - w.clientWidth / 2, behavior: 'smooth' }); const seen = new Set(), live = []; list.forEach(x => { const q = x.s + '-' + x.f; if (!seen.has(q)) { seen.add(q); live.push({ ...x, ghost: x.rank > 0, big: !x.rank, faint: x.rank === 2 }); } }); drawDots([...underCells().filter(c => !seen.has(c.s + '-' + c.f)), ...live]); } }
  }
  const tm = $('time'); if (tm) { const s = clock(Math.max(0, pos)); if (tm.textContent !== s) tm.textContent = s; $('prog').style.transform = `scaleX(${Math.min(1, Math.max(0, pos / cur.song.end))})`; }
  tab.draw(pos, asSong() ? P.loop : null);
}
const speedText = () => (view === 'lesson' ? `${Math.round(LS.bpm * S.speed)} bpm` : `${Math.round(S.speed * 100)}%`);
function transport(x = '') {
  const L = !asSong();
  return `<div class="trans">${L ? '' : '<div class="prog"><i id="prog"></i></div>'}<div class="main"><span class="time"${L ? '' : ' id="time"'}></span>${btn('step', -1, I.back, undefined, 'class="icon" aria-label="Previous note"')}${btn('playsong', 0, P.on || (Y?.line && VD.running()) ? I.pause : I.play, undefined, `class="play" aria-label="${P.on || (Y?.line && VD.running()) ? 'Pause' : 'Play'}"`)}${btn('step', 1, I.fwd, undefined, 'class="icon" aria-label="Next note"')}<span class="time">${L ? '' : clock(cur.song.end)}</span></div>
    <label for="speed" class="wide">Speed<span class="rng"><input id="speed" type="range" min="25" max="125" step="5" value="${Math.round(S.speed * 100)}"></span><span id="speedv">${speedText()}</span></label>
    ${L ? '' : sel('loop', 'Loop', [[0, 'Off'], [1, '1 bar'], [2, '2 bars'], [4, '4 bars']], S.loop)}${L || S.loop ? btn('ramp', 0, 'Get faster', S.ramp, 'aria-label="Get faster each loop"') : ''}${L ? btn('click', 0, 'Metronome', S.click !== false) + x : solo() ? btn('mine', 0, 'Solo', S.mine) + btn('band', 0, 'Band', S.band) + x : x + btn('video', 0, Y ? 'Video' : 'Play over a video') + btn('more', 0, 'Options')}</div>`;
}
const SYMBOLS = '<details class="card"><summary>Tab symbols</summary><div class="key" style="display:grid;gap:9px;font-size:16px;margin-top:14px"><span><b>Colour</b>: the CAGED shape you are in. Grey means outside it</span><span><b>White ring</b>: the root</span><span><b>Large note</b>: playing now</span><span><b>Curved line</b>: hammer-on or pull-off</span><span><b>Slanted line</b>: slide to the next fret</span><span><b>Arrow up, full or ½</b>: bend by two frets or one</span><span><b>Wavy line</b>: vibrato</span><span><b>P.M.</b>: palm mute. <b>x</b>: muted note</span><span><b>T</b>: tap. <b>Diamond</b>: harmonic</span></div></details>';
let lib = [];
const barSpans = b => { const first = spanAt(b.t + .01); return [first, ...cur.spans.filter(p => p.t > b.t + .02 && p.t < b.end - .02)].filter(p => p?.text); };
// One tile a bar: the chords in it, or the shape a solo sits in. pick marks the bars that can be used while looking at other places.
function songMap(pick) {
  const chordy = cur.spans.some(p => p.c), named = cur.spans.some(p => p.text);
  return `<section class="card"><h2>Song map</h2><div id="map" class="${named ? 'ch' : ''}${chordy ? '' : ' sh'}">${cur.song.bars.map((b, i) => {
    const p = barSpans(b), c = p.filter(x => x.c).map(x => x.tab).filter((x, j, l) => x !== l[j - 1]), say = c.length ? c.join(', ') : p[0]?.text || '';
    return `<button id="m${i}" data-a="seekbar" data-v="${i}" class="${i === barI ? 'now' : ''}" ${pick && !p.some(altKind) ? 'disabled' : ''} ${p[0] && !chordy ? `style="--s:${p[0].color}"` : ''} aria-label="Bar ${b.n}${say ? ', ' + say : ''}">${b.n}${named ? `<small${c.length ? '' : ' class="s"'}>${c.length > 2 ? c.slice(0, 2).join(' ') + '…' : c.join(' ') || say || '&nbsp;'}</small>` : ''}</button>`;
  }).join('')}</div>${cur.std ? '<p class="note">Colours show the CAGED shape. A white ring marks the root.</p>' : ''}</section>`;
}
const songPlay = () => (P.on ? '' : altKind(cur.span) ? btn('spot', 0, 'Other shapes', undefined, `aria-label="Play ${altName(cur.span)} in other shapes"`) : lib.length ? '' : btn('import', 0, 'Open file', undefined, 'aria-label="Open a Guitar Pro file"'));
V.songs = () => {
  if (cur.alt) return altView();
  const { song, now, name, mode } = cur, tr = song.tracks, playable = tr.map((t, i) => [i, esc(t.name)]).filter(([i]) => tr[i].tuning && tr[i].notes.length);
  return {
    title: song.title, sub: `${song.artist ? esc(song.artist) + ', ' : ''}${name} ${mode}`,
    play: songPlay(), ctl: transport(playable.length > 1 ? sel('track', 'Track', playable, P.track) : ''),
    more: `<h2>Song options</h2><div class="opts">${sel('key', 'Key', [['auto', 'Detect'], ...['major', 'minor'].flatMap(m => ROOTS.map((_, i) => [i + ',' + m, `${rootName(i, SCALES[m].deg, i === 3 && m === 'major')} ${m}`]))], cur.key ? now.root + ',' + now.mode : 'auto')}
      <div>Labels ${labelSeg()}</div><div>CAGED shapes ${seg('CAGED shapes', 'under', [['shape', 'Show'], ['none', 'Hide']], S.under)}</div>
      ${Y ? '' : `<div>Hear <span class="row" style="flex-wrap:nowrap;gap:6px">${btn('mine', 0, 'Your part', S.mine)}${btn('band', 0, 'Backing', S.band)}</span></div>`}</div><div class="row" style="margin-top:16px;justify-content:flex-end">${btn('closeset', 1, 'Done', undefined, 'class="go"')}</div>`,
    body: `<div class="stack">${songMap()}
      <div class="two"><section class="card"><div class="foot" style="margin-bottom:10px"><h2 style="margin:0">Your songs</h2>${btn('import', 1, 'Open a Guitar Pro file')}</div><div class="songs">${lib.map(s => `<div><button class="s" id="open-${esc(s.id)}" data-a="opensong" data-v="${esc(s.id)}">${esc(s.title)}<small>${esc(s.artist || s.file)}</small></button>${btn('delsong', esc(s.id), 'Remove', undefined, `class="link" aria-label="Remove ${esc(s.title)}"`)}</div>`).join('')}<div><button class="s" id="open-demo" data-a="opensong" data-v="demo">Demo solo</button></div></div>
      <p class="note">Songs stay in this browser.</p></section>${SYMBOLS}</div></div>`,
  };
};

/* ---------- play it somewhere else: one chord of the song, in the other CAGED shapes ---------- */
const ALTQ = { '': 'maj', 7: 'maj', maj7: 'maj', 6: 'maj', 9: 'maj', add9: 'maj', maj9: 'maj', m: 'min', m7: 'min', m6: 'min', m9: 'min', 'm add9': 'min' };
/* ---------- a YouTube video as the backing ---------- */
// S.yt[song id] = { v: video id, p: points }. Y.line: the tab stands still while its place in the video is being marked.
let Y = null, VD = null, vidMsg = '';
const onFile = () => !/^https?:$/.test(location.protocol), ytMap = () => lineUp(S.yt[cur.id].p);
const EXT = {
  now: () => (Y.line ? P.pos : ytMap().song(VD.now())), speed: v => VD.rate(v), seek: t => VD.seek(ytMap().video(t)),
  // From the top there are a few seconds to get ready, if the video has them.
  play(t) { if (Y.line) return VD.play(); VD.seek(ytMap().video(t) - (t < .05 ? 4 : 0)); P.track1(); VD.play(); },
  stop: () => VD.pause(),
};
function attach() {
  const y = view === 'songs' && !onFile() && S.yt[cur.id]; Y = null; if (!y) return;
  VD ||= makeVideo($('ytv'), {
    onState(st) {
      if (!Y) return VD.pause();
      if (st === 1) { if (!Y.line && !P.on) { metOff(); if (P.ext.now() >= cur.song.end) { P.pos = 0; P.play(); } else P.track1(); hitFrom = P.now(); } } // started from the video itself
      else if (P.on && (st === 2 || st === 0)) P.stop();
      render();
    },
    onRate(r) { if (!Y) return; P.speed = S.speed = r; if ($('speed')) { $('speed').value = r * 100; $('speedv').textContent = speedText(); } },
    onError(m, code) { toast(m); if (!Y) return; if ([2, 100, 101, 150].includes(code)) delete S.yt[cur.id]; P.stop(); P.ext = null; Y = null; render(); },
  });
  Y = { line: !y.p.length }; P.ext = EXT; VD.load(y.v); VD.rate(S.speed);
}
function videoBar() {
  if (!Y) return ''; const i = barAt(P.now()), b = cur.song.bars[i];
  if (Y.line) return `<p><b>Line up the tab.</b> Play the video. Tap the button right as bar ${b.n} starts.</p>${btn('ytnow', i, `Bar ${b.n} starts now`, undefined, 'class="go"')}${S.yt[cur.id].p.length ? btn('ytline', 0, 'Cancel') : ''}`;
  return `<span class="soft">Tab</span>${btn('ytnudge', -1, 'Earlier')}${btn('ytnudge', 1, 'Later')}${btn('ytline', 1, 'Line up again')}`;
}
function videoAsk() {
  const s = cur.song, have = S.yt[cur.id], q = encodeURIComponent(`${s.title} ${s.artist} guitarless backing track`), end = (x = '') => `<div class="row" style="justify-content:flex-end">${x}</div>`;
  if (onFile()) return `<h2>Play over a video</h2><p>YouTube only plays when this app is opened from a website, not from a saved file.</p><br>${end(btn('vidclose', 0, 'OK', undefined, 'class="go"'))}`;
  if (s.demo) return `<h2>Play over a video</h2><p>Play a solo over the real song. First open a Guitar Pro file of the song, then add a video of it with the guitar taken out.</p><br>${end(btn('vidclose', 0, 'Not now') + btn('import', 2, 'Open a Guitar Pro file', undefined, 'class="go"'))}`;
  return `<h2>Play over a video</h2><p>Find a version with the guitar taken out, then paste its link here. <a href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener noreferrer">Search YouTube</a></p>
    <label>YouTube link<input id="ytlink" type="url" autocomplete="off" placeholder="https://www.youtube.com/watch?v=" aria-describedby="yterr"></label><p id="yterr" role="alert">${vidMsg}</p>
    ${end((have ? btn('ytoff', 0, 'Remove the video') : '') + btn('vidclose', 0, 'Cancel') + btn('ytadd', 0, have ? 'Change' : 'Add', undefined, 'class="go"'))}`;
}
const altKind = p => (cur.std && p?.c && ALTQ[p.c.sfx]) || '';
const altName = p => chordRoot(p.c.root, p.c.sfx) + (altKind(p) === 'min' ? 'm' : '');
// Up the neck the C, G and D shapes are a stretch, so only the strings that are easy to reach are used.
const SMALL = { C: [2, 3, 4], G: [1, 2, 3], D: [3, 4, 5] };
function altOpen(p) {
  const q = altKind(p), cap = cur.song.tracks[P.track].cap || 0, seen = new Set(), mid = c => { const f = c.map(x => x.f); return (Math.min(...f) + Math.max(...f)) / 2; };
  const grip = p.grip.map(([s, f]) => ({ s, f, d: DEG12[mod(cur.open[s] + f - p.root)] }));
  const list = cagedShapes(p.root, q, cur.open, 15).sort((a, b) => a.off - b.off).filter(h => h.off >= cap && !seen.has(h.L) && seen.add(h.L)).map(h => {
    if (p.h?.L === h.L) return { L: h.L, color: h.color, chord: grip, own: true, off: p.h.off };
    return { L: h.L, color: h.color, off: h.off, small: h.off > cap && !!SMALL[h.L], chord: h.off > cap && SMALL[h.L] ? h.chord.filter(c => SMALL[h.L].includes(c.s)) : h.chord };
  }).sort((a, b) => mid(a.chord) - mid(b.chord));
  const near = list.map((h, i) => [h.own ? 99 : Math.abs(mid(h.chord) - mid(grip)), i]).sort((a, b) => a[0] - b[0])[0][1];
  cur.alt = { p, list, i: near, root: chordRoot(p.c.root, p.c.sfx), name: altName(p) };
}
const altNow = () => cur.alt.list[cur.alt.i];
const altCells = () => { const h = altNow(); return h.chord.map(c => ({ s: c.s, f: c.f, d: c.d, root: c.d === '1', fill: h.color, text: spell(cur.alt.root, c.d), id: 'n' + c.s })); };
const altStrum = () => strumShape(altNow());
function altView() {
  const { p, list: all, i, name, root } = cur.alt, h = all[i], fs = h.chord.map(c => c.f), a = Math.min(...fs), b = Math.max(...fs), c = p.c;
  const where = a === 0 ? 'in open position' : a === b ? `fret ${a}` : `frets ${a} ${b - a > 1 ? 'to' : 'and'} ${b}`, added = !!c.sfx && c.sfx !== 'm', slash = c.bass !== c.root,
    lead = `${added ? `Plain ${name} chord` : slash ? `${name} chord` : 'Same chord'}, ${where}.`, extra = (added ? ` It fits where the song plays ${p.tab}.` : '') + (slash && !added ? ` Leaves out the ${p.tab.split('/')[1]} in the bass.` : '');
  return {
    title: `${h.own ? p.tab : name} with the ${h.L} shape`, sub: h.own ? 'This is how the song plays it.' : `${lead}${h.small ? ` Play only strings ${list(h.chord.map(x => 6 - x.s))}.` : ''}${extra}`,
    play: btn('back', 0, 'Back to the song', undefined, 'class="go"'),
    ctl: `<div class="chain alt" role="group" aria-label="${name} in other shapes">${all.map((x, j) => `${j ? '<span></span>' : ''}${btn('place', j, x.L, j === i, `${x.own ? 'class="own" ' : ''}style="--s:${x.color}" aria-label="${x.L} shape${x.own ? ', as in the song' : ''}"`)}`).join('')}</div><p class="note" style="margin:0">Tap a shape to hear it.</p>`,
    body: `<div class="stack">${songMap(true)}</div>`,
  };
}
function openSongs() { if (kept) { setSong(kept.song, kept.track, { key: kept.key, id: kept.id }); P.pos = kept.pos || 0; dirty = true; lastPos = P.pos; } else { const d = demoSong(); keep(d, 0, 'demo'); setSong(d, 0, { id: 'demo' }); } }
const keep = (song, track, id) => { kept = { song, track, id, key: null, pos: 0 }; };
async function importBytes(bytes, file, id) {
  toast('Opening ' + file); 
  const song = await readSong(bytes), track = pickTrack(song);
  if (!id) { id = 's' + Date.now(); await store('put', { id, file, title: song.title, artist: song.artist, bytes }).catch(() => toast('Opened, but this browser would not keep a copy.')); await loadLib(); }
  $('toast').classList.remove('on'); keep(song, track, id);
  if (view === 'songs') { halt(); setSong(song, track, { id }); drawBoard(); render(); reach(); scrollTo(0, 0); } else location.hash = 'songs';
}
async function importFile(f) {
  if (!f) return;
  try { if (f.size > 3e7) throw new Error('That file is over 30 MB, which is too big for a Guitar Pro file.'); await importBytes(new Uint8Array(await f.arrayBuffer()), f.name); } catch (e) { toast(e.message); }
}
// Imported files are kept in this browser's own database.
function store(op, arg) {
  return new Promise((ok, no) => {
    const q = indexedDB.open('fretboard-songs', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('songs', { keyPath: 'id' }); q.onerror = () => no(q.error);
    q.onsuccess = () => { const db = q.result, r = db.transaction('songs', op === 'put' || op === 'delete' ? 'readwrite' : 'readonly').objectStore('songs')[op](arg); r.onsuccess = () => { ok(r.result); db.close(); }; r.onerror = () => { no(r.error); db.close(); }; };
  });
}
async function loadLib() { try { lib = (await store('getAll')).map(({ bytes, ...s }) => s).reverse(); } catch { lib = []; } if (view === 'songs') render(); }

/* ---------- lessons ---------- */
let bad = [], solved = false;
const LKEY = { strings: 4, hands: 0, tab: 0, chords1: 7, twelve: 4, octaves: 9, caged3: 0, caged7: 0, tapping: 0, natharm: 4, count: 7, strum: 7, power: 4, palm: 4, gallop: 4, dead: 0, finger: 0, octlead: 0, tension: 0, sevenths: 0, invert: 0 };
const MINOR = new Set(['natharm', 'power', 'palm', 'gallop', 'strings', 'twelve', 'octaves']);
const SHOWMAP = { root: 'root', int: 'int', scale: 'scale', box: 'box', chord: 'chord', grip: 'grip', mode: 'mode', deg: 'deg', md: 'md', ms: 'ms', bk: 'bk', bs: 'bs', bh: 'bh', prog: 'prog', q: 'cq', layer: 'cl', shape: 'cs' };
// Lessons that are more fun with a band behind them: [style, key, shapes].
const JAMWITH = { minpent: [0, 9, 'E'], blues: [2, 9, 'E'], 'twelve-bar': [6, 9, 'E'], target: [0, 9, 'E'], caged4: [0, 9, 'ED'], caged5: [4, 0, 'E'], majscale: [4, 7, 'E'], minscale: [0, 9, 'E'], harmminor: [13, 9, 'E'], melminor: [14, 9, 'E'], modes: [10, 9, 'E'], modesmin: [[10, 9, 'E', 'Dorian'], [11, 9, 'E', 'Phrygian']], modesmaj: [[8, 9, 'E', 'Lydian'], [9, 9, 'E', 'Mixolydian']] };
const HEAR = { build: ['playbuild', 'Play it'], modes: ['playmode', 'Play the scale'], caged: ['walk', 'Walk the neck'], scales: ['playscale', 'Play the scale'], chords: ['strum', 'Strum it'], intervals: ['playint', 'Hear it'], keys: ['playprog', 'Play the progression'] };
function openLesson(l) {
  bad = []; solved = false; mfrom = null; bfrom = null; T = null; S.last = l.id;
  if (l.chords) return setSong(parseSolo(l), 0, { key: { root: l.key[0], mode: l.key[1] } });
  if (l.lick) return setSong(parseLick(l.lick, l.bpm, l.prog), 0, { key: { root: LKEY[l.id] ?? 9, mode: LKEY[l.id] === undefined || MINOR.has(l.id) ? 'minor' : 'major' } });
  S.only = []; S.hl = null; for (const k in SHOWMAP) if (l.show[k] !== undefined) S[SHOWMAP[k]] = l.show[k];
}
// The 3D hand, see-through so the notes stay readable. It is made the first time it is asked for, and offered only in lessons whose exercise it plays well:
// it cannot hold chords or barres, and an exercise of open strings gives it nothing to do.
const HANDED = new Set(['hammer', 'pull', 'legato', 'slide', 'halfbend', 'bend', 'release', 'prebend', 'vibrato', 'unison']);
const HAND = { it: null, on: false, want: null, t: 0 };
const handy = () => typeof HAND_MODEL !== 'undefined' && view === 'lesson' && HANDED.has(LS.id) && rolling() && N3 !== LATER && !!in3d();
function syncHand() {
  const want = S.showhand && handy() ? cur.notes : null; if (want === HAND.want) return; HAND.want = want; clearTimeout(HAND.t);
  if (HAND.on) { HAND.on = false; HAND.it.see(0); HAND.it.stage(false); for (let s = 0; s < 6; s++) N3.kit.string(s, 0, 0, 0, 0, 0); N3.kit.wake(1); }
  if (!want) return;
  const beat = 60 / LS.bpm; if (!HAND.it) toast('Getting the hand ready.');
  // Its moves are worked out in small slices, smaller while music plays, so the sound and the page keep going.
  const work = () => {
    if (HAND.want !== want) return;
    try {
      if (!HAND.it) { HAND.it = makeHand(N3.kit, HAND_MODEL, false, true); HAND.it.see(0); }
      if (!HAND.it.ahead(want, beat, P.on ? 9 : 24)) { HAND.t = setTimeout(work, P.on ? 6 : 4); return; }
      HAND.it.load(want, beat); HAND.it.stage(true); HAND.it.see(.5); HAND.on = true; N3.kit.wake(1);
    } catch (e) { console.warn('3D hand unavailable', e); S.showhand = false; save(); toast('The hand could not be shown.'); render(); }
  };
  HAND.t = setTimeout(work, 60);
}
const after1 = l => LESSONS[LESSONS.indexOf(l) + 1];
V.lesson = () => {
  const l = LS, n = after1(l), unit = COURSE.find(c => c.id === l.g), i = unit.items.indexOf(l), h = l.show && HEAR[l.show.v], q = l.q && l.q.slice(1).map((t, k) => [k, t]), turn = l.id.length % 3;
  return {
    title: l.t, sub: l.s,
    ctl: l.lick ? transport(followBtn() + (handy() ? btn('showhand', 0, 'Show hand', S.showhand) : '')) : l.show.v === 'build' ? `<div class="row">${buildPlay()}${followBtn()}${btn('ex', 'build', 'Explore it yourself')}</div>${buildSteps()}${l.show.opts ? buildPick(l.show.opts) : ''}${buildLine()}${buildShapes()}${buildKey()}` : `<div class="row">${btn(h[0], 0, playing ? 'Stop' : h[1], undefined, 'class="go"')}${followBtn()}${btn('ex', l.show.v, 'Explore it yourself')}${l.show.v === 'caged' ? seg('Notes shown', 'cl', LAYERS, S.cl) : l.show.v === 'modes' ? seg('Mode', 'md', l.show.opts.map(k => [k, MODES[k].name]), S.md) : ''}</div>${l.show.v === 'modes' ? modeLine() + modeKey() : ''}`,
    body: `<div class="stack"><div class="two"><section class="card lesson">${l.b.map(p => `<p>${p}</p>`).join('')}</section><section class="card"><h2>Try this</h2><ol class="how">${l.how.map(x => `<li>${x}</li>`).join('')}</ol>${l.id === 'caged4' ? `<div class="row" style="margin-top:16px">${btn('lesson', 'solo1', 'Play a solo in these two shapes')}</div>` : ''}${l.chords ? `<p class="note">${S.solo[l.id] ? 'You have learned this solo.' : 'Tap Use my guitar and get 8 in 10 notes clean to earn 250 XP.'}</p>` : ''}${JAMWITH[l.id] ? `<div class="row" style="margin-top:16px">${Array.isArray(JAMWITH[l.id][0]) ? JAMWITH[l.id].map(j => btn('jamwith', j.slice(0, 3).join(), `${j[3]} backing track`)).join('') : btn('jamwith', JAMWITH[l.id].join(), 'Try it with a backing track')}</div>` : ''}</section>
      ${q ? `<section class="card"><h2>${l.q[0]}</h2><div class="quiz">${[...q.slice(turn), ...q.slice(0, turn)].map(([k, t]) => btn('quiz', k, t, undefined, solved && k === 0 ? 'class="right"' : bad.includes(k) ? 'class="wrong" disabled' : '')).join('')}</div>${solved ? '<p class="note">That is right.</p>' : bad.length ? '<p class="note">Not that one. Try again.</p>' : ''}</section>` : ''}${l.lick && l.g !== 'theory' ? SYMBOLS : ''}</div>
      <div class="foot">${i || unit !== COURSE[0] ? btn('lesson', LESSONS[LESSONS.indexOf(l) - 1].id, 'Previous lesson') : '<span></span>'}${btn('done', 0, onStep() ? 'Done. Carry on with practice' : n ? `Done. Next: ${n.t}` : 'Done. That was the last lesson', undefined, 'class="go"')}</div></div>`,
  };
};
/* ---------- today's practice: four short steps through pages that already exist ---------- */
const WARM = ['hands', 'strings', 'twelve', 'altpick', 'octaves', 'hammer', 'pull', 'strum', 'legato', 'triplet'];
const planNow = () => (S.plan?.day === dayKey() ? S.plan : null), planStep = () => { const p = planNow(); return p && !p.done ? p.steps[p.i] : null; };
const nextLesson = () => { const i = LESSONS.findIndex(l => l.id === S.last); return (i >= 0 && LESSONS.slice(i).find(l => !S.done[l.id])) || LESSONS.find(l => !S.done[l.id]); };
function makePlan() {
  const now = new Date(), n = Math.floor((now - now.getTimezoneOffset() * 6e4) / 864e5), turn = a => a[n % a.length], did = id => S.done[id], named = id => LESSONS.find(l => l.id === id).t;
  const nx = nextLesson(), fresh = nx || turn(LESSONS), warm = WARM.filter(id => id !== fresh.id), known = warm.filter(did), w = known.length ? turn(known) : warm[0];
  // Notes that were missed more often than not come first, every other day at least. The rest follows what has been learned.
  const weak = Object.values(S.stats).filter(([r, x]) => x > r).length > 2, quiz = d => ({ s: DRILLS[d], h: 'practice', game: 'quiz', drill: d });
  const pool = [quiz('name'), ...(did('octaves') ? [quiz('find')] : []), ...(did('intervals') ? [quiz('degree'), quiz('ear')] : []), ...(did('caged2') ? [quiz('shape')] : []), ...(did('modesmin') || did('modesmaj') ? [quiz('mode')] : []), ...['major', 'minor'].filter(k => did(k === 'major' ? 'majscale' : 'minscale')).map(k => ({ s: `Build the ${SCALES[k].name} scale`, h: 'build', bk: k, root: turn([7, 9, 0, 2, 4]) }))];
  const jl = LESSONS.filter(l => did(l.id) && JAMWITH[l.id]).pop(), jw = jl ? JAMWITH[jl.id] : JAMWITH.minpent, jam = Array.isArray(jw[0]) ? turn(jw) : jw, js = JAMSET[jam[0]];
  return { day: dayKey(), i: 0, steps: [
    { t: 'Warm up', s: named(w), h: 'lesson/' + w, left: 120 }, { t: nx ? 'New lesson' : 'Play it again', s: fresh.t, h: 'lesson/' + fresh.id, left: 180 },
    { t: 'Quick review', left: 120, ...(weak && n % 2 ? quiz('name') : turn(pool)) }, { t: 'Jam', s: `${js.name} in ${rootName(jam[1], SCALES[js.mode || (js.q === 'maj' ? 'major' : 'minor')].deg, jam[1] === 3)}`, h: 'practice', game: 'jam', jam, left: 180 }] };
}
const onStep = () => { const s = planStep(); return !!s && location.hash === '#' + s.h && (!s.game || S.game === s.game); };
function openStep() {
  const s = planStep(); if (!s) return;
  if (s.game === 'quiz') { S.game = 'quiz'; S.drill = s.drill; S.heat = false; } if (s.bk) { S.bk = s.bk; S.root = s.root; S.bs = 5; }
  if (s.jam) { A.style(s.jam[0]); S.pk = s.jam[1]; S.ps = s.jam[2]; S.game = 'jam'; }
  if (location.hash === '#' + s.h) go(); else location.hash = s.h;
}
function planOn() { const p = planNow(); if (++p.i < p.steps.length) return openStep(); today();
  // Half the time is enough to count. Less than that and it stays open for another go.
  if ((quests().d.planned || 0) < 300) { S.plan = null; tell('Good start. Play for 5 minutes in all today to finish this one.'); } else { p.done = true; count('plan'); }
  location.hash = 'learn'; }
const planTime = s => (s.left > 0 ? clock(s.left) : "Time's up");
function planBar() {
  const p = planNow(), s = planStep(), on = onStep(), last = s && p.i === p.steps.length - 1, show = !!s && view !== 'learn' && !(view === 'songs' && Y) && !(F && !F.done); document.body.classList.toggle('plan', show); $('plan').hidden = !show;
  put('plan', show ? `<div class="pn"><b>${s.t}</b><small>${s.s}</small></div><span id="plant">${planTime(s)}</span>${on ? btn('plan', 'next', last ? 'Finish' : 'Next', undefined, 'class="go"') : btn('plan', 'go', 'Resume', undefined, 'class="go"')}<button class="icon" id="plan-stop" data-a="plan" data-v="stop" aria-label="Stop today's practice"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="pd" role="img" aria-label="Step ${p.i + 1} of ${p.steps.length}">${p.steps.map((_, i) => `<i class="${i < p.i ? 'y' : i === p.i ? 'now' : ''}"></i>`).join('')}</div>` : '');
}
/* ---------- levels and quests ---------- */
// XP comes from time spent playing, right answers and finished lessons, so clicking through earns nothing.
const RANKS = [[1, 'Beginner'], [3, 'Strummer'], [6, 'Rhythm player'], [10, 'Riff maker'], [15, 'Soloist'], [20, 'Lead player'], [30, 'Band leader'], [40, 'Virtuoso'], [50, 'Fretboard master']];
const rankOf = l => RANKS.filter(r => r[0] <= l).pop()[1];
function levelOf(xp) { let l = 1, need = 250; while (xp >= need) { xp -= need; l++; need += 50; } return { l, xp, need }; }
const minutes = n => ({ n: n * 60, show: v => `${Math.floor(v / 60)} of ${n} min` });
// m: what is counted. Each quest opens the place where it can be done.
const QUESTS = {
  plan: { t: "Finish today's practice", m: 'plan', n: 1, xp: 100 },
  quiz: { t: 'Get 10 quiz answers right first time', m: 'quiz', n: 10, xp: 50 },
  echo: { t: 'Repeat a 5 note phrase in Echo', m: 'echo', n: 5, xp: 50 },
  jam: { t: 'Play over a backing track for 3 minutes', m: 'jam', ...minutes(3), xp: 50 },
  build: { t: 'Build a scale from memory', m: 'build', n: 1, xp: 50 },
  song: { t: 'Play along with a song for 3 minutes', m: 'song', ...minutes(3), xp: 50 },
  lesson: { t: 'Finish a new lesson', m: 'lesson', n: 1, xp: 50 },
  guitar: { t: 'Play a scale or lesson on your guitar', m: 'guitar', n: 1, xp: 50 },
  days: { t: 'Practise on 4 days', m: 'days', n: 4, xp: 300 },
  time: { t: 'Practise for 40 minutes', m: 'sec', ...minutes(40), xp: 300 },
  quiz50: { t: 'Get 50 quiz answers right first time', m: 'quiz', n: 50, xp: 200 },
  lesson3: { t: 'Finish 3 new lessons', m: 'lesson', n: 3, xp: 200 },
  jam15: { t: 'Play over backing tracks for 15 minutes', m: 'jam', ...minutes(15), xp: 200 },
};
const weekStart = () => (new Date().getDay() + 6) % 7, weekKey = () => dayKey(daysAgo(weekStart()));
function quests() {
  if (S.xp === null) { S.xp = Object.keys(S.done).length * 100; S.lv = levelOf(S.xp).l; } // lessons finished before levels existed still count
  const q = S.q ||= {}, left = LESSONS.filter(l => !S.done[l.id]).length, day = dayKey(), wk = weekKey(), n = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  if (q.day !== day) { const pool = ['quiz', 'jam', ...(left ? ['lesson'] : []), 'echo', 'build', 'song', ...(Object.keys(S.gp).length ? ['guitar'] : [])], a = n % pool.length; Object.assign(q, { day, d: {}, dq: ['plan', pool[a], pool[(a + 1 + Math.floor(n / pool.length) % (pool.length - 1)) % pool.length]], dg: {} }); }
  if (q.wk !== wk) { // A weekly quest that was not finished stays, with its progress. Only finished ones are replaced.
    const pool = ['quiz50', 'jam15', ...(left > 2 ? ['lesson3'] : [])], old = q.w, w = {}, open = (q.wq || []).filter(id => !q.wg[id] && !(id === 'lesson3' && (old.lesson || 0) + left < 3));
    for (const id of open) w[QUESTS[id].m] = old[QUESTS[id].m] || 0;
    w.days ??= old ? 0 : Array.from({ length: weekStart() + 1 }, (_, i) => S.days[dayKey(daysAgo(i))]).filter(Boolean).length;
    Object.assign(q, { wk, w, wq: ['days', 'time', open.find(id => id !== 'days' && id !== 'time') || pool[Math.floor((n + 3) / 7) % pool.length]], wg: {} }); }
  return q;
}
const questAt = (id, week) => { const { m } = QUESTS[id], q = quests(); return (week ? q.w : q.d)[m] || 0; };
let news = [], newsT = 0;
const tell = t => { news.push(t); clearTimeout(newsT); newsT = setTimeout(() => { toast(news.join(' ')); news = []; }, 60); };
function gain(xp, tier = 1) {
  quests(); const was = levelOf(S.xp).l; S.xp += xp; const now = levelOf(S.xp).l;
  cheer(tier, run.streak - 1); if (tier < 2 && !busy()) coins(4); clearTimeout(gain.t); gain.t = setTimeout(levelUp, tier < 2 ? 900 : 2150);
  if (now > was && busy()) tell(`Level ${now}.${rankOf(now) !== rankOf(was) ? ` You are now a ${rankOf(now).toLowerCase()}.` : ''}`);
  paintLevel(); const e = $('lvl'); e.classList.remove('up'); e.offsetWidth; e.classList.add('up'); e.dataset.xp = '+' + xp;
}
function count(m, n = 1, max) {
  const q = quests(); for (const o of [q.d, q.w]) o[m] = max ? Math.max(o[m] || 0, n) : (o[m] || 0) + n;
  checkQuests();
}
function checkQuests() {
  const q = quests();
  for (const [ids, got, week] of [[q.dq, q.dg, false], [q.wq, q.wg, true]]) for (const id of ids) if (!got[id] && questAt(id, week) >= QUESTS[id].n) { got[id] = 1; win(id === 'plan' ? "Today's practice done" : week ? 'Weekly quest done' : 'Quest done', QUESTS[id].xp); gain(QUESTS[id].xp, 2); }
}
// Right answers pay up to 40 times a day, and playing time up to an hour, so there is no point in grinding.
function answered(m, n, max) { const q = quests(); q.d.paid = (q.d.paid || 0) + 1; if (q.d.paid <= 40) gain(5); count(m, n, max); }
function paintLevel() { const { l, xp, need } = levelOf(S.xp), e = $('lvl'); e.style.setProperty('--p', xp / need * 100 + '%'); e.firstElementChild.textContent = l; e.setAttribute('aria-label', `Level ${l}, ${rankOf(l)}. ${xp} of ${need} XP`); }
const board = () => {
  const q = quests(), week = S.qb === 'week', { l, xp, need } = levelOf(S.xp), next = RANKS.find(r => r[0] > l);
  return `<section class="card board"><div class="lv"><div class="top1"><b>${l}</b><div><p>Level</p><h2>${rankOf(l)}</h2></div></div><div class="bar" style="--p:${xp / need * 100}%"></div><p><span>${need - xp} XP to level ${l + 1}</span>${next ? `<span>${next[1]} at ${next[0]}</span>` : ''}</p></div>
    <div class="qs"><div class="qh"><h2>Quests</h2>${seg('Quests', 'qb', [['day', 'Today'], ['week', 'This week']], week ? 'week' : 'day')}</div>${(week ? q.wq : q.dq).map(id => { const Z = QUESTS[id], ok = (week ? q.wg : q.dg)[id], v = Math.min(Z.n, questAt(id, week)); return `<button id="quest-${id}" data-a="quest" data-v="${id}" style="--p:${ok ? 0 : v / Z.n * 100}%"${ok ? ' class="ok"' : ''}><span class="qt">${Z.t}<small>${ok ? 'Done' : Z.show ? Z.show(v) : Z.n > 1 ? `${v} of ${Z.n}` : ''}</small></span><em>${Z.xp} XP</em>${ok ? `<span class="tick y">${TICK}</span>` : ''}</button>`; }).join('')}${week ? '<p class="note">No rush. Unfinished weekly quests carry over.</p>' : ''}</div></section>`;
};
// Rewards never talk over music: while something plays they wait for it to stop.
const busy = () => !!playing || !!P?.on || mic?.use === 'tune' || (F && !F.done) || (game() === 'echo' && E.st === 'good');
// Little guitar phrases: [MIDI note, start, length, tone, loudness]. The last chord of a level lands at HIT seconds.
const HIT = .62, CHORD = [[40, 2.6, 'crunch', .8], [47, 2.6, 'crunch', .8], [52, 2.6, 'crunch', .7]];
const RIFFS = {
  1: n => [[76 + [0, 2, 4, 7, 9, 12][Math.min(5, n)], 0, .16, 'clean', .5]],
  2: () => [[68, 0, .5, 'clean', .7], [71, .08, .5, 'clean', .7], [76, .16, .5, 'clean', .75], [80, .24, 1.4, 'clean', .8], [52, .24, 1.4, 'clean', .6]],
  3: () => [[59, .1, .13, 'lead', .7], [64, .23, .13, 'lead', .75], [68, .36, .13, 'lead', .8], [71, .49, .13, 'lead', .85], [76, HIT, 2.2, 'lead', .9], ...CHORD.map(([m, l, ...a]) => [m, HIT, l, ...a])],
  4: () => [...RIFFS[3]().map(x => (x[1] === HIT ? [x[0], HIT, .5, ...x.slice(3)] : x)), ...[[74, 45, 52, 57], [73, 45, 52, 57]].flatMap((c, k) => c.map((m, i) => [m, HIT + .5 + k * .25, .24, i ? 'crunch' : 'lead', i ? .7 : .85])), ...[[76, 'lead', .9], [80, 'lead', .6], [40, 'crunch', .8], [47, 'crunch', .8], [52, 'crunch', .7]].map(([m, ...a]) => [m, HIT + 1, 2.8, ...a])],
};
function riff(tier, n = 0) {
  if (!S.fx || (tier > 2 && navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
  try {
    const l = RIFFS[tier](n), end = Math.max(...l.map(x => x[1] + x[2])); if (mic) deaf(end + .4);
    const t = Sound.ctx().currentTime + .12; // the same clock for every note, so the chord stays together
    l.forEach(([m, at, len, tone, v]) => Sound.string(m, t + at, len, { rel: tone === 'clean' ? .25 : .5, tone, gain: (LEVEL[tone] ?? .5) * v * (tier > 1 ? .72 : 1) }));
    if (tier > 2) for (const at of tier > 3 ? [HIT, HIT + 1] : [HIT]) { Sound.drum(36, t + at, .7); Sound.drum(49, t + at, .4); }
  } catch {}
}
let due = 0, dueN = 0, dueT = 0;
// Several rewards at once make one sound: the biggest.
function cheer(tier, n = 0) { due = Math.max(due, tier); dueN = n; clearTimeout(dueT); dueT = setTimeout(paySound, 160); }
function paySound() { if (!due) return; if (busy()) { if (due < 2) due = 0; return; } const d = due; due = 0; riff(d, dueN); }
// Build the notes ahead of time, so nothing lands late.
addEventListener('pointerdown', () => { if (S.fx) setTimeout(() => { try { Sound.warm([...[0, 1, 2, 3, 4, 5].flatMap(n => RIFFS[1](n)), ...RIFFS[2](), ...RIFFS[4]()].map(x => [x[0], x[3]]).concat([[36, 'drum'], [49, 'drum']])); } catch {} }, 1200); }, { once: true });
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
let tapped = null; addEventListener('pointerdown', e => { tapped = [e.clientX, e.clientY]; }, true);
// Coins fly from where it happened to the level badge.
function coins(n, from) {
  if (calm() || document.hidden) return; const b = $('lvl').getBoundingClientRect(), x1 = b.left + b.width / 2, y1 = b.top + b.height / 2, [x0, y0] = from || tapped || [innerWidth / 2, innerHeight / 2];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i'), a = Math.random() * 6.3, r = 24 + Math.random() * (n > 6 ? 70 : 26), at = (x, y, s) => `translate(${x}px,${y}px) scale(${s})`; c.className = 'coin'; document.body.append(c);
    c.animate([{ transform: at(x0, y0, .3), opacity: 0 }, { transform: at(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r, 1), opacity: 1, offset: .35, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: at(x1, y1, .5), opacity: 1 }], { duration: 720 + i * 28, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' }).onfinish = () => { if (!c.isConnected) return; c.remove(); $('lvl').animate([{ transform: 'scale(1.14)' }, { transform: 'none' }], 160); };
    setTimeout(() => c.remove(), 1500 + i * 28);
  }
}
// The payout for a quest or lesson: what it was for, and a total that counts up. While music plays it is only a line of text.
let pay = [], payT = 0, winT = 0, holdUp = 0;
function win(label, xp) { pay.push([label, xp]); holdUp = performance.now() + 2100; clearTimeout(payT); payT = setTimeout(showWin, 60); }
function showWin() {
  const l = pay, sum = l.reduce((a, p) => a + p[1], 0), text = l.map(p => p[0]).join(', '); pay = []; if (busy()) return tell(`${text}, +${sum} XP.`);
  const e = $('win'); e.innerHTML = `<b>+<span>${sum}</span> XP</b><small>${text}</small>`; e.classList.remove('on'); e.offsetWidth; e.classList.add('on'); clearTimeout(winT); winT = setTimeout(() => e.classList.remove('on'), 2000);
  if (calm()) return; const n = e.querySelector('span'), t0 = performance.now(), roll = () => { const k = Math.min(1, (performance.now() - t0) / 650); n.textContent = Math.round(sum * (1 - (1 - k) ** 3)); if (k < 1 && n.isConnected) setTimeout(roll, 24); }; roll();
  const r = e.getBoundingClientRect(); setTimeout(() => coins(Math.min(18, 8 + sum / 20), [r.left + r.width / 2, r.top + r.height / 2]), 420);
}
let climbT = [];
function levelUp() {
  if (S.xp === null || performance.now() < holdUp || busy() || document.hidden || document.querySelector('dialog[open]')) return; const { l } = levelOf(S.xp); if (l <= S.lv) return;
  const was = S.lv, rank = rankOf(l) !== rankOf(was), next = RANKS.find(r => r[0] > l), still = calm(), big = rank ? 34 : 22; S.lv = l; save(); due = 0;
  $('up').className = rank ? 'rank' : '';
  $('up').innerHTML = `<div class="stage"><span class="ring" style="--p:${still ? 100 : 0}%"><b class="reel" aria-hidden="true"><span>${still ? l : [was, ...Array.from({ length: 9 }, (_, i) => (l + 3 + i * 7) % 90 + 10), l].join('<br>')}</span></b></span>${still ? '' : Array.from({ length: big }, (_, i) => `<i style="--a:${Math.round(360 / big * i + Math.random() * 9)}deg;--r:${Math.round(96 + Math.random() * (rank ? 90 : 60))}px;--c:var(--${['blue', 'head', 'gold', 'mint'][i % 4]})"></i>`).join('')}</div>
    <div class="won"><h2>${rank ? rankOf(l) : `Level ${l}`}</h2><p>${rank ? `New rank at level ${l}` : next ? `${next[0] - l} level${next[0] - l > 1 ? 's' : ''} to ${next[1]}` : 'Nice work. Keep it going.'}</p></div>${btn('upclose', 0, 'Keep playing', undefined, 'class="go"')}`;
  $('up').classList.toggle('hit', still); $('up').showModal(); riff(rank ? 4 : 3); if (still) return;
  // The ring fills during the run-up and everything lands with the chord.
  const r = $('up').querySelector('.ring'); r.querySelector('span').animate([{ transform: 'none' }, { transform: `translateY(${-100 * 10 / 11}%)` }], { duration: HIT * 1000 + 120, easing: 'cubic-bezier(.35,.1,.3,1)', fill: 'forwards' }); climbT.forEach(clearTimeout); climbT = [setTimeout(() => r.style.setProperty('--p', '100%'), 60), setTimeout(() => { $('up').classList.add('hit'); navigator.vibrate?.(rank ? [40, 60, 90] : 40); }, HIT * 1000 + 120)];
}
// One tick a second, only while the page is in view. The practice clock runs on the step's own page and never moves you on by itself.
setInterval(() => {
  if (document.hidden) return; if (due > 1) paySound(); levelUp(); const s = planStep(), timed = s && s.left > 0 && view !== 'learn' && onStep(), jam = playing === 'jam' && J?.on, song = !!P?.on, clicks = !!metT || !!(F?.ready && !F.done);
  if (timed) { s.left--; if ($('plant')) $('plant').textContent = planTime(s); if (!s.left) $('live').textContent = "Time's up. Move on when you are ready."; }
  if (!timed && !jam && !song && !clicks) return;
  const q = quests(); for (const o of [q.d, q.w]) { o.sec = (o.sec || 0) + 1; if (jam) o.jam = (o.jam || 0) + 1; if (song && view === 'songs') o.song = (o.song || 0) + 1; } if (timed) q.d.planned = (q.d.planned || 0) + 1;
  if (q.d.sec % 60 === 0 && q.d.sec <= 3600) gain(10); if (q.d.sec % 10 === 0) { checkQuests(); save(); }
}, 1000);
V.learn = () => {
  const all = LESSONS.length, did = LESSONS.filter(l => S.done[l.id]).length, nx = nextLesson(), n = Object.keys(S.days).length, pl = planNow(), k = pl?.done ? 'class="go"' : 'class="link"';
  const u = S.unit || nx?.g || COURSE[0].id, wd = (new Date().getDay() + 6) % 7;
  return {
    title: 'Learn the whole neck', sub: pl?.done ? "Today's practice is done. See you tomorrow, or keep playing." : away() ? 'Good to see you again. Your first practice earns 100 extra XP.' : 'Short lessons on a guitar you can turn.',
    play: `<div>${pl?.done ? '' : btn('plan', 'go', pl ? "Carry on with today's practice" : "Today's practice, 10 min", undefined, 'class="go"')}${nx ? btn('lesson', nx.id, did || S.last ? `Continue: ${nx.t}` : 'Start the first lesson', undefined, k) : btn('ex', 'songs', 'Play a song', undefined, k)}${pl?.done ? btn('tojam', 0, 'Play a backing track', undefined, 'class="link"') : ''} ${Object.keys(S.days).length ? `<div class="week" aria-label="Days practised this week">${[...'MTWTFSS'].map((d, i) => `<i class="${S.days[dayKey(daysAgo(wd - i))] ? 'y' : ''}${i === wd ? ' t' : ''}">${d}</i>`).join('')}${n > 1 ? `<span>${n} days in all</span>` : ''}</div>` : ''}</div>`,
    body: `${board()}<div class="course">${COURSE.map(c => { const k = c.items.filter(l => S.done[l.id]).length, on = c.id === u; return `<button class="unit" id="unit-${c.id}" data-a="unit" data-v="${c.id}" aria-expanded="${on}"><span>${c.name}<small>${c.note}</small></span><em>${k ? `${k} of ${c.items.length}` : `${c.items.length} lessons`}</em></button>${on ? `<div class="card list">${c.items.map(l => `<a href="#lesson/${l.id}"><span><b>${l.t}</b><small>${l.s}</small></span>${S.done[l.id] ? `<span class="tick y" style="flex:none">${TICK}</span>` : ''}</a>`).join('')}</div>` : ''}`; }).join('')}</div><p class="sr">${did} of ${all} lessons done</p>`,
  };
};

/* ---------- metronome and tuner ---------- */
let metT = 0, metNext = 0, metN = 0, taps = [], mic = null;
const metView = () => `<section class="card"><h2>Metronome</h2><div class="row" style="justify-content:space-between"><div class="big"><span id="metv">${S.met}</span> <span style="font-size:18px;letter-spacing:0;color:var(--soft);font-weight:500">beats a minute</span></div>${btn('met', 0, metT ? I.pause : I.play, undefined, `class="play" aria-label="${metT ? 'Stop' : 'Start'} metronome"`)}</div><input id="met" type="range" min="40" max="220" value="${S.met}" aria-label="Beats a minute" style="width:100%"><div class="beats" id="beats">${'<i></i>'.repeat(S.beats)}</div><div class="row">${seg('Beats in a bar', 'beats', [[2, '2'], [3, '3'], [4, '4'], [6, '6']], S.beats)}${btn('taptempo', 0, 'Tap the tempo')}</div></section>`;
function metTick() {
  const ac = Sound.ctx(); if (metNext < ac.currentTime) metNext = ac.currentTime + .05;
  while (metNext < ac.currentTime + .15) { const b = metN++ % S.beats; Sound.drum(b ? 42 : 37, metNext, b ? .9 : .8); setTimeout(() => $('beats')?.querySelectorAll('i').forEach((e, i) => e.classList.toggle('now', i === b && !!metT)), Math.max(0, (metNext - ac.currentTime) * 1000)); metNext += 60 / S.met; }
}
let micAsk = 0;
// The metronome keeps going from page to page. Only a song, a track or listening for answers stops it.
function metOff() { clearInterval(metT); metT = 0; paintKit(); }
function paintKit() { $('kitb').classList.toggle('on', !!metT); $('kitb').setAttribute('aria-label', metT ? `Tuner and metronome, playing at ${S.met}` : 'Tuner and metronome'); }
function stopTools() { micAsk++; if (mic) { mic.stream.getTracks().forEach(t => t.stop()); cancelAnimationFrame(mic.raf); clearInterval(mic.timer); mic = null; } }
const tuneView = () => `<section class="card"><h2>Tune up</h2><div class="row">${open().map((m, s) => btn('ref', m, stringNames(open())[s], undefined, `aria-label="Play string ${6 - s}"`)).join('')}${btn('mic', 0, mic?.use === 'tune' ? 'Stop listening' : 'Listen with the microphone', mic?.use === 'tune')}</div>${mic?.use === 'tune' ? '<div id="needle"><i></i></div><p id="tune" aria-live="off" style="font-weight:600;font-size:18px">Play one string.</p>' : '<p class="note">Tap a letter to hear it. Nothing is recorded.</p>'}</section>`;
// Autocorrelation pitch finder; returns Hz or 0.
function pitchOf(b, sr) {
  const n = b.length, half = n >> 1; let e = 0, dc = 0; for (let i = 0; i < n; i++) dc += b[i] / n; for (let i = 0; i < n; i++) b[i] -= dc; for (let i = 0; i < n; i++) e += b[i] * b[i]; if (Math.sqrt(e / n) < .008) return 0;
  const lo = Math.floor(sr / 1000), hi = Math.min(half - 1, Math.ceil(sr / 55)), c = new Float32Array(hi + 2);
  for (let k = lo; k <= hi + 1; k++) { let s = 0, m = 0; for (let i = 0; i < half; i++) { s += b[i] * b[i + k]; m += b[i] * b[i] + b[i + k] * b[i + k]; } c[k] = 2 * s / (m || 1); }
  let mx = 0; for (let k = lo; k <= hi; k++) mx = Math.max(mx, c[k]); if (mx < .75) return 0;
  for (let k = lo + 1; k <= hi; k++) if (c[k] > mx * .93 && c[k] >= c[k - 1] && c[k] >= c[k + 1]) { const d = c[k - 1] - 2 * c[k] + c[k + 1]; return sr / (k + (d ? (c[k - 1] - c[k + 1]) / (2 * d) : 0)); }
  return 0;
}
async function listen(use = 'tune') {
  const id = ++micAsk;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    // The answer can come late: after another tap, or after moving on.
    if (id !== micAsk) return stream.getTracks().forEach(t => t.stop());
    const ac = Sound.ctx(), an = ac.createAnalyser(); an.fftSize = 4096; const src = ac.createMediaStreamSource(stream), an2 = ac.createAnalyser(); src.connect(an); an2.fftSize = 16384; an2.smoothingTimeConstant = 0; if (use === 'play') src.connect(an2); mic = { stream, raf: 0, use }; if (use === 'play') deaf(.6); render();
    const buf = new Float32Array(an.fftSize), f = () => {
      if (!mic) return; if (mic.use === 'tune') mic.raf = requestAnimationFrame(f); an.getFloatTimeDomainData(buf); if (mic.use === 'play') return F?.steps[F.i]?.chord ? hearChord(an2, buf, ac.sampleRate) : (hearNote(buf, ac.sampleRate), F && hearTarget(an2, ac.sampleRate)); const hz = pitchOf(buf, ac.sampleRate); if (!hz || !$('tune')) return;
      const m = 69 + 12 * Math.log2(hz / 440), near = open().reduce((a, x) => (Math.abs(x - m) < Math.abs(a - m) ? x : a)), c = Math.round((m - near) * 100), ok = Math.abs(c) < 6;
      $('needle').classList.toggle('ok', ok); $('needle').firstChild.style.left = 50 + Math.max(-48, Math.min(48, c * .48)) + '%';
      $('kit').querySelectorAll('[data-a=ref]').forEach((b, i) => b.classList.toggle('near', i === open().indexOf(near)));
      $('tune').textContent = `String ${6 - open().indexOf(near)}, ${stringNames(open())[open().indexOf(near)]}: ${ok ? 'in tune' : c < 0 ? 'too low, tighten it' : 'too high, loosen it'}`;
    };
    // Listening for answers has its own clock, so it keeps up even when drawing is slow.
    if (use === 'play') mic.timer = setInterval(f, 35); else f();
  } catch { if (id === micAsk) toast(F ? 'The microphone is blocked. Allow it in your browser, then try again.' : use === 'play' ? 'The microphone is blocked. Allow it in your browser, or tap the neck.' : 'The microphone is not available. Allow it in your browser, or tune by ear with the letters.'); }
}

const KEEP = new Set(['showhand', 'viewback', 'video', 'vidclose', 'ytadd', 'ytoff', 'ytnow', 'ytnudge', 'ytline', 'follow', 'fstop', 'fskip', 'fhear', 'kit', 'closekit', 'upclose', 'fx', 'qb', 'label', 'pose', 'guitar', 'hand', 'theme', 'settings', 'closeset', 'playsong', 'ramp', 'mine', 'band', 'click', 'loop', 'under', 'seekbar', 'quiz', 'import', 'more', 'delsong', 'opensong', 'vw', 'aims', 'met', 'beats', 'taptempo', 'ref', 'mic', 'cl', 'step', 'ear']);
const SC = {
  loop(v) { S.loop = +v; applyLoop(); if (!S.loop) S.ramp = false; }, drill(v) { A.drill(v); after(reach); }, chordx(v) { if (v) A.chord(v); },
  track(v) { const p = P.now(); halt(); P.pick(+v); P.pos = p; kept.track = +v; prep(); drawBoard(); reach(); },
  jp(v) { const on = playing === 'jam'; A.style(+v); if (on) jamPlay(0); after(reach); }, jb(v) { sliding = false; S.jb = +v; if (playing === 'jam') J.setSpeed(S.jb / JAMSET[S.jp].bpm); },
  key(v) { const [r, m] = v.split(','); cur.key = kept.key = v === 'auto' ? null : { root: +r, mode: m }; const on = P.on, p = P.now(); prep(); if (!on) P.pos = p; barI = -1; },
};
/* ---------- boot ---------- */
function boot() {
  P = makePlayer(() => { today(); render(); });
  P.onWrap = () => { if (view === 'lesson') today(); if (S.ramp && S.speed < 1) { S.speed = Math.min(1, Math.round(S.speed * 20 + 1) / 20); P.speed = S.speed; P.ext?.speed(S.speed); if ($('speed')) { $('speed').value = S.speed * 100; $('speedv').textContent = speedText(); } } };
  J = makePlayer(() => {}); tab = makeTab($('tabc'), { onSeek: seek }); paintTheme(); loadLib();
  $('file').addEventListener('change', e => { importFile(e.target.files[0]); e.target.value = ''; });
  let over = 0; const isFile = e => e.dataTransfer?.types.includes('Files');
  addEventListener('dragover', e => { if (!isFile(e)) return; e.preventDefault(); document.body.classList.add('drop'); clearTimeout(over); over = setTimeout(() => document.body.classList.remove('drop'), 200); });
  addEventListener('drop', e => { if (!isFile(e)) return; e.preventDefault(); document.body.classList.remove('drop'); importFile(e.dataTransfer.files[0]); });
  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return;
    if (other() && e.key === 'Escape') return act('back', 0);
    if (other() && e.key === ' ' && !e.target.closest?.('button,select,[role=application]')) { e.preventDefault(); return altStrum(); }
    if (!rolling() || e.target.closest?.('button,input,select,a,dialog,[role=application]')) return;
    if (e.key === ' ') { e.preventDefault(); act('playsong', 0); } if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); act('step', e.key === 'ArrowLeft' ? -1 : 1); }
  });
  $('kit').addEventListener('close', () => { if (mic?.use !== 'play') { stopTools(); if (F && !F.done) listen('play'); render(); } });
  $('vid').addEventListener('keydown', e => { if (e.target.id === 'ytlink' && e.key === 'Enter') { e.preventDefault(); act('ytadd', 0); } });
  for (const id of ['dlg', 'more', 'up', 'kit', 'vid']) $(id).addEventListener('click', e => { if (e.target === $(id)) id === 'kit' ? act('closekit', 0) : $(id).close(); });
  document.fonts?.ready.then(() => { dirty = true; thumbs(); });
}
/* ---------- render and events ---------- */
function put(id, h) { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } }
function drawPlay() { render(); }
function render() {
  flatKey = ''; dirty = true; syncHand();
  const l0 = view === 'lesson' && LS, f = document.activeElement?.id, v = F ? followView() : V[view](), roll = rolling();
  $('top').classList.toggle('home', view === 'learn'); $('top').classList.toggle('roll', roll); $('top').classList.toggle('mute', tabTags()); $('top').classList.toggle('tags', !F && ['caged', 'modes', 'build', 'scales', 'chords', 'keys'].includes(shown()) || (view === 'practice' && (S.game !== 'quiz' || S.drill === 'shape')));
  document.querySelectorAll('#tabs a').forEach(a => (a.hash === '#' + (EXPLORE[view] || view === 'build' ? 'scales' : view === 'lesson' ? 'learn' : view) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if ($('title').textContent !== v.title) $('title').textContent = v.title;
  put('nav', F ? '' : l0 ? btn('ex', 'learn', `${BACK}${COURSE.find(c => c.id === l0.g).name}`, undefined, 'class="up"') : EXPLORE[view] ? exploreSeg() : view === 'build' ? buildSteps() : view === 'practice' ? gameSeg() : view === 'caged' ? stepper() : '');
  put('sub', v.sub); put('ctl', v.ctl || ''); put('play', v.play || ''); put('view', v.body); $('tabbox').hidden = !roll; const vid = roll && view === 'songs' && !!Y; $('ytbox').hidden = !vid; $('dock').classList.toggle('vid', vid); $('top').classList.toggle('vid', vid); if (vid) put('ytc', videoBar()); put('vidin', $('vid').open ? videoAsk() : '');
  const v0 = shown(); put('over', F ? (F.steps[0].chord ? '' : optBtn()) : view === 'learn' ? (in3d() ? btn('settings', 1, 'Change guitar') : '') : (game() && !drilling()) || ((EXPLORE[v0] || v0 === 'build') && !naming) || (v0 === 'caged' && !guided()) ? (view === 'lesson' && LS.g === 'theory' ? '' : (game() === 'jam' ? btn('more', 1, jamName(), undefined, `class="quiet" aria-label="${jamName()}. Change style and speed"`) : '') + optBtn()) : '');
  put('set', `<h2>Settings</h2>${N3 ? `<div class="lab"><span>Guitar</span></div><div class="axes" role="group" aria-label="Guitar">${GUITARS.map(g => btn('guitar', g.id, `<svg viewBox="0 0 120 44" aria-hidden="true"><path fill-rule="evenodd" d="${g.icon}"/></svg><b>${g.name}</b>`, g.id === S.guitar)).join('')}</div>` : ''}<div class="opts"><div>Appearance ${seg('Appearance', 'theme', [['', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], S.theme)}</div>
    ${sel('tuning', 'Tuning', Object.entries(TUNINGS).map(([k, t]) => [k, t.name]), S.tuning)}${sel('frets', 'Frets shown', [15, 22, 24].filter(n => !in3d() || n <= fretsOn(S.guitar)).map(n => [n, n]), Math.min(S.frets, in3d() ? fretsOn(S.guitar) : 24))}
    ${N3 ? `<div>View ${viewSeg()}</div>` : ''}<div>Playing hand ${seg('Handedness', 'hand', [['0', 'Right'], ['1', 'Left']], S.lefty ? '1' : '0')}</div><div>Reward sounds ${seg('Reward sounds', 'fx', [['1', 'On'], ['0', 'Off']], S.fx ? '1' : '0')}</div></div><p class="note">CAGED, Modes and songs set their own tuning.</p><p class="note">Recorded bass, piano and organ: <a href="https://github.com/nbrosowsky/tonejs-instruments" target="_blank" rel="noopener">tonejs-instruments</a> by Nicholaus P. Brosowsky, <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>, trimmed, levelled and re-pitched here. <a href="https://github.com/kauyoung/fretboard-trainer#credits" target="_blank" rel="noopener">All credits</a></p><div class="row" style="margin-top:16px;justify-content:flex-end">${btn('closeset', 0, 'Done', undefined, 'class="go"')}</div>`);
  put('kitin', $('kit').open ? `${tuneView()}${metView()}<div class="row" style="justify-content:flex-end">${btn('closekit', 0, 'Done', undefined, 'class="go"')}</div>` : ''); planBar(); quests(); paintLevel(); if (!sliding) put('opt', v.more || (view === 'learn' ? '' : pageOpts()));
  turnWheel(); if (document.body.classList.contains('three') !== !!in3d()) mode(); else { if ((F || (game() && !drilling()) || ['modes', 'build'].includes(shown())) && drawnTo !== nf()) drawBoard(); drawDots(dotsNow()); }
  if (f && document.activeElement?.id !== f) $(f)?.focus({ preventScroll: true });
  thumbs(); restring(); paintTip(); save();
}
// Slide each segmented control's thumb from where it was to where it is now.
const thumbAt = {};
function thumbs() {
  document.querySelectorAll('.seg').forEach(g => {
    const b = g.querySelector('[aria-pressed=true]'), k = g.getAttribute('aria-label'), was = thumbAt[k]; if (!b || !b.offsetWidth) return;
    const now = [b.offsetLeft, b.offsetWidth], set = v => { g.style.setProperty('--x', v[0] + 'px'); g.style.setProperty('--w', v[1] + 'px'); };
    if (was && was.join() === now.join() && g.style.getPropertyValue('--w')) return;
    g.classList.add('still'); set(was || now); g.offsetWidth; g.classList.remove('still'); set(now); thumbAt[k] = now;
    if (g.scrollWidth > g.clientWidth) g.scrollLeft = b.offsetLeft - g.clientWidth / 2 + b.offsetWidth / 2;
  });
}
// Bring the lit part of the neck into view on narrow screens.
function reach(jump) {
  if (rolling()) return N3?.frame(cur.first.map(n => n.f), jump);
  const w = $('wrap'), lit = F ? F.done ? followCells() : F.steps.slice(Math.max(0, F.i - 1), F.i + (F.steps[F.i].chord ? 1 : 3)).flatMap(x => x.chord || [x]) : playing === 'walk' && runShape && innerWidth <= 700 ? runShape.box : game() && !drilling() ? gameList().flatMap(h => h.box) : drilling() && !NOBOX.includes(S.drill) ? bounds().map(f => ({ f })) : dotsNow().filter(c => !c.dim && c.f <= nf());
  if (in3d()) {
    const all = playing === 'prog' ? (k => k.prog.c.flatMap(([i, q]) => (lowest(k.tri[i].pc, q || k.tri[i].q)?.g || []).filter(f => f !== null)))(keyCtx()) : lit.map(c => c.f);
    const st = shown() === 'caged' ? cagedStep() : 0;
    return N3.frame(other() ? (innerWidth > 700 ? cur.alt.list.flatMap(h => h.chord.map(c => c.f)) : lit.map(c => c.f)) : st === 1 ? [0, 5] : st === 2 && innerWidth > 700 ? [0, Math.max(5, S.cf + 4)] : st === 3 ? dotsNow().map(c => c.f) : all, jump);
  }
  if (w.scrollWidth <= w.clientWidth + 4 || !lit.length) return;
  const xs = lit.map(c => geo.cx(c.f)), a = Math.min(...xs), b = Math.max(...xs);
  if (b - a > w.clientWidth) { w.scrollLeft = S.lefty ? geo.W : 0; return; }
  w.scrollTo({ left: (a + b) / 2 - w.clientWidth / 2, behavior: jump || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function runProg() {
  const k = keyCtx(); stop(); playing = 'prog'; bar = 0;
  let beat = 0;
  const tick = () => {
    bar = Math.floor(beat / 4) % k.prog.c.length;
    if (beat % 4 === 0) { render(); reach(); }
    const c = keyChord(k), g = lowest(c.pc, c.q);
    if (g) strum(g.g);
    beat++; later(tick, 60 / S.bpm);
  };
  tick();
}
const halt = () => { stop(); bar = -1; if (E.st !== 'over') E.st = 'idle'; };
const A = {
  cq(v) { S.cq = v; S.cs = S.cs.split('@')[0]; }, cl(v) { S.cl = +v; if (playing) halt(); }, walk(_, was) { if (!was) walk(); },
  // The first tap picks one shape, more taps add to it, and tapping a picked one takes it away.
  pick(v) { S.cs = ''; const had = S.shapes.includes(v); S.shapes = v ? [...'CAGED'].filter(L => (L === v ? !had : S.shapes.includes(L))).join('') : ''; if (S.shapes.length === 5) S.shapes = ''; if (v && !had) after(() => { const h = cagedList().find(x => x.L === v); if (h) strumShape(h); }); },
  shape(v) { if (picking()) { const h = cagedList().find(x => shapeId(x) === v); return S.shapes ? h && strumShape(h) : A.pick(v[0]); } S.cs = v; if (v) after(() => { const h = cagedFocus(cagedList()); if (h) strumShape(h); }); },
  cstep(v) { S.cg = +v; S.cs = ''; if (S.cg === 2) S.cf = 0; if (S.cg === 3) S.ci = 0; drawBoard(); after(S.cg === 2 ? slideDemo : S.cg === 3 ? () => A.strumit() : () => {}); },
  ck(v) { S.ck = v; S.cf = 0; after(() => A.strumit()); }, slide(v) { S.cf = +v; after(() => A.strumit()); },
  link(v) { S.ci = +v; later(() => A.strumit(), .45); }, strumit() { const h = cagedNow(); if (h) strumShape(h); },
  pair() { const { h, n } = chain(); strumShape(h); if (n) later(() => n.chord.forEach((c, i) => { pluck(open()[c.s] + c.f, .032 * i, 1.9); pulse(c.s, c.f, n.color); }), 1.2); },
  drillshape() { S.game = 'quiz'; S.drill = 'shape'; S.heat = false; location.hash = 'practice'; },
  playsong() { metOff(); if (P.on || (Y?.line && VD.running())) P.stop(); else P.play().then(() => { hitFrom = P.pos - .03; render(); }); },
  step(v) { P.step(+v); dirty = true; hitFrom = P.pos; const n = cur.notes.filter(x => Math.abs(x.t - P.pos) < .004 && x.s >= cur.up); after(() => n.forEach(x => pulse(x.s - cur.up, x.f, x.hue))); },
  ramp() {
    S.ramp = !S.ramp; if (!S.ramp) return;
    if (S.speed >= 1) P.setSpeed(S.speed = .6);
    if (asSong() && !S.loop) { S.loop = 2; applyLoop(); }
    toast(`Starting at ${Math.round(S.speed * 100)}%. Each time round adds 5%, up to full speed.`);
  }, mine() { S.mine = P.mine = !S.mine; }, band() { S.band = P.band = !S.band; }, click() { P.band = S.click = S.click === false; }, showhand() { S.showhand = !S.showhand; },
  loop(v) { S.loop = +v; applyLoop(); }, under(v) { S.under = cur.under = v; dirty = true; }, seekbar(v) {
    const b = cur.song.bars[v]; if (!cur.alt) return seek(b.t);
    const p = barSpans(b).find(altKind); P.pos = Math.max(b.t, p.t); barI = +v; cur.span = p; if (S.loop) applyLoop(); altOpen(p); after(() => { reach(); altStrum(); });
  },
  import() { $('vid').close(); $('file').click(); }, more() { $('more').showModal(); after(thumbs); },
  spot() { altOpen(cur.span); N3?.flow([]); after(altStrum); }, place(v) { cur.alt.i = +v; after(altStrum); },
  back() { cur.alt = null; dirty = true; spin(); },
  opensong(v) { halt(); if (v === 'demo') { kept = null; openSongs(); drawBoard(); reach(); } else store('get', v).then(s => importBytes(s.bytes, s.file, v)).catch(e => toast(e.message)); },
  vw(v) { A.pose(v); }, aims(v) { S.aims = v === '1'; }, viewback() { N3?.reset(); }, video() { vidMsg = ''; $('more').close(); $('vid').showModal(); after(() => $('ytlink')?.focus()); }, vidclose() { $('vid').close(); },
  ytadd() { const v = ytId($('ytlink').value); if (!v) { $('yterr').textContent = 'That does not look like a YouTube link. Copy it from the address bar or the Share button.'; return; } S.yt[cur.id] = { v, p: [] }; $('vid').close(); const at = P.now(); P.stop(); P.ext = null; P.pos = Math.max(0, at); attach(); },
  ytoff() { P.stop(); P.ext = null; Y = null; delete S.yt[cur.id]; $('vid').close(); },
  ytnow(v) {
    const y = S.yt[cur.id], t = cur.song.bars[v].t, first = !y.p.length; if (!VD.running() && !VD.now()) return toast('Play the video first.');
    y.p = addPoint(y.p, t, VD.now()); Y.line = false; P.pos = t; hitFrom = t - .03; if (VD.running()) P.track1(); if (S.loop) applyLoop();
    if (first) toast('Lined up. If it drifts later in the song, go to a bar there and line it up again.');
  },
  ytnudge(v) { const y = S.yt[cur.id]; y.p = y.p.map(([t, x]) => [t, x + v * .05]); dirty = true; },
  ytline(v) { const go = P.on, b = cur.song.bars[barAt(P.now())]; P.stop(); Y.line = v === '1'; P.pos = b.t; if (Y.line) { VD.seek(ytMap().video(b.t) - 4); if (go) VD.play(); } },
  delsong(v) { delete S.yt[v]; store('delete', v).then(loadLib).catch(() => {}); },
  lesson(v) { location.hash = 'lesson/' + v; }, unit(v) { S.unit = v; },
  quiz(v) { if (solved) return; if (+v) bad.push(+v); else solved = true; $('live').textContent = solved ? 'Right' : 'Not that one'; },
  done() { const first = !S.done[LS.id]; S.done[LS.id] = 1; S.unit = ''; today(); if (first) { win('Lesson done', 100); gain(100, 2); count('lesson'); } if (onStep()) return planOn(); const n = after1(LS); location.hash = n ? 'lesson/' + n.id : 'learn'; },
  qb(v) { S.qb = v; }, upclose() { $('up').close(); }, fx(v) { S.fx = v === '1'; if (S.fx) riff(2); },
  quest(v) {
    const { m } = QUESTS[v]; if (m === 'plan' || m === 'days' || m === 'sec') { if (planNow()?.done) return A.tojam(); return A.plan('go'); }
    if (m === 'lesson') { const n = nextLesson(); if (n) location.hash = 'lesson/' + n.id; return; } if (m === 'song') { location.hash = 'songs'; return; }
    if (m === 'build') { S.bs = 5; location.hash = 'build'; return; } if (m === 'guitar') { S.bs = 2; location.hash = 'build'; return; } A.game(m); if (m === 'quiz') S.heat = false; location.hash = 'practice';
  },
  plan(v) { if (v === 'stop') S.plan = null; else if (v === 'next') planOn(); else { if (!planNow() || planNow().done) S.plan = makePlan(); openStep(); } },
  met() { if (metT) metOff(); else { if (playing || P.on) halt(); if (mic) stopTools(); metN = 0; metNext = 0; metT = setInterval(metTick, 25); paintKit(); } }, beats(v) { S.beats = +v; metN = 0; },
  taptempo() { const n = performance.now(); if (n - taps[taps.length - 1] > 2000) taps = []; taps.push(n); if (taps.length > 6) taps.shift(); if (taps.length > 1) S.met = Math.max(40, Math.min(220, Math.round(60000 * (taps.length - 1) / (n - taps[0])))); },
  ref(v) { pluck(+v, 0, 3); }, mic() { if (mic?.use === 'play') stopTools(); const on = mic?.use === 'tune'; stopTools(); if (!on) { metOff(); listen(); } },
  root(v) { S.root = +v; mfrom = null; bfrom = null; T = null; S.hl = null; S.grip = Math.max(-1, Math.min(S.grip, 0)); },
  box(v) { S.box = +v; }, only(v) { S.only = S.only.includes(v) ? S.only.filter(x => x !== v) : [...S.only, v]; }, clear() { S.only = []; },
  hl(v) { const [pc, q] = v.split(','); S.hl = S.hl && S.hl.pc === +pc && S.hl.q === q ? null : { pc: +pc, q }; if (S.hl) strumChord(+pc, q); },
  same(v) { const [k, r] = v.split('_'); S.scale = k; S.root = +r; S.hl = null; S.only = []; S.box = 0; },
  chord(v) { S.chord = v; S.grip = 0; after(() => A.strum()); }, grip(v) { S.grip = +v; if (S.grip >= 0) after(() => A.strum()); },
  strum() { const v = chordCtx().gs[Math.max(0, S.grip)]; if (v) strum(v.g); },
  arp(_, was) { const v = chordCtx().gs[Math.max(0, S.grip)]; if (!was && v) playCells(v.g.flatMap((f, s) => f === null ? [] : [[s, f]]), .4); },
  playscale(_, was) { if (was) return; const { bx } = scaleCtx(), b = bx[S.box ? S.box - 1 : 0]; let c = b.cells; const i = c.findIndex(([s, f]) => pcAt(s, f) === S.root); playCells(S.box ? c : c.slice(i), .3); },
  tone(v) { const b = 48 + mod(S.root - 0); pluck(b, 0, .8); pluck(b + +v, .55); },
  int(v) { S.int = +v; A.playint(); },
  playint() { const b = 48 + S.root, h = b + degree(INTERVALS[S.int].d).semi; pluck(b, 0, .7); pluck(h, .6, .7); pluck(b, 1.3); pluck(h, 1.3); },
  key(v) { const [p, m] = v.split(','); S.root = +p; if (m !== S.mode) S.prog = 0; S.mode = m; S.deg = 0; after(chordNow); },
  deg(v) { S.deg = +v; after(chordNow); },
  bar(v) { bar = +v; after(chordNow); },
  game(v) { S.game = v; stopTools(); Q = null; E = { st: 'idle', phrase: [], i: 0, miss: 0 }; if (v === 'jam' && JAMSET[S.jp].q !== S.pq) A.style(JAMSET.findIndex(j => j.q === S.pq)); after(() => { drawBoard(); drawDots(dotsNow()); reach(); }); },
  tojam() { A.game('jam'); location.hash = 'practice'; },
  ps(v) { const had = S.ps.includes(v); S.ps = v ? [...'CAGED'].filter(L => (L === v ? !had : S.ps.includes(L))).join('') : ''; if (S.ps.length === 5) S.ps = ''; },
  pk(v) { S.pk = +v; if (playing === 'jam') jamPlay(J.now()); }, pq(v) { if ((S.game === 'jam' ? jamKind() : S.pq) === v) return; if (v === 'mode') { const on = playing === 'jam', i = JAMSET.findIndex(j => j.mode === S.md); A.style(i < 0 ? 10 : i); if (on) jamPlay(0); return; } S.pq = v; if (S.game !== 'jam') return; const on = playing === 'jam', name = JAMSET[S.jp].name, all = JAMSET.filter(j => j.q === v && !j.mode); A.style(JAMSET.indexOf(all.find(j => j.name === name) || all[0])); if (on) jamPlay(0); }, watch(v) { S.watch = +v; },
  style(v) { S.jp = +v; S.pq = JAMSET[S.jp].q; S.jb = JAMSET[S.jp].bpm; },
  echo(v) { if (v === 'stop') return; if (v === 'new') { const c = echoPool(); E = { st: 'idle', phrase: growPhrase(growPhrase([], c), c), i: 0, miss: 0 }; } after(echoSay); },
  jam(v) { if (v === '1') jamPlay(0); }, ear() { if (mic?.use === 'play') stopTools(); else { stopTools(); metOff(); listen('play'); } },
  jamwith(v) { if (v === 'here') { S.pk = S.root; S.ps = S.shapes; A.style(JAMSET.findIndex(j => j.q === S.cq)); } else { const [j, k, s] = v.split(','); A.style(+j); S.pk = +k; S.ps = s; } S.game = 'jam'; location.hash = 'practice'; },
  jamkey() { S.pk = S.root; S.ps = ''; A.style(JAMSET.findIndex(j => j.q === (S.mode === 'major' ? 'maj' : 'min'))); S.game = 'jam'; location.hash = 'practice'; },
  namer(v) { naming = v === '1' ? Array(6).fill(null) : null; }, nclear() { naming = Array(6).fill(null); }, nstrum() { strum(naming); },
  md(v) { if (v === S.md) return; mfrom = S.md; S.md = v; after(showMoved); }, ms(v) { S.ms = v; },
  playmode(_, was) { if (was === 'mode') return; playing = 'mode'; later(() => { playing = null; render(); }, climb(.1, .3) + .5); },
  // The plain scale first, then the mode, so the changed note stands out.
  cmp(_, was) {
    if (was === 'cmp') return; const like = MODES[S.md].like; playing = 'cmp'; mfrom = null; mref = like; const t = climb(.3, .3, true) + .9;
    later(() => { mref = null; mfrom = like; render(); showMoved(); later(() => { playing = null; render(); }, climb(.7, .3, true) + .5); }, t);
  },
  bk(v) { if (v === S.bk) return; bfrom = S.bk; S.bk = v; T = null; after(() => { const to = modeMoves(bfrom, v).map(x => x[1]); if (S.bs < 5) buildCells().forEach(c => !c.aim && to.includes(c.d) && pulse(c.s, c.f)); }); },
  bs(v) { S.bs = v === 'next' ? S.bs + 1 : +v; T = null; bfrom = null; if (v === 'next') after(() => scrollTo({ top: 0, behavior: 'smooth' })); }, bh(v) { S.bh = v; T = null; if (S.bs === 4) S.bs = 3; }, again() { T = null; },
  playbuild(_, was) { if (!['mode', 'walk'].includes(was)) playBuild(); },
  tobuild() { S.bk = BUILDS[S.scale] ? S.scale : SCALES[S.scale].deg.includes('3') ? 'major' : 'minor'; S.bs = 1; location.hash = 'build'; },
  buildjam() { S.pk = S.root; S.ps = S.bs === 4 ? '' : S.bh; A.style(JAMSET.findIndex(j => (JAMS.scales.some(x => x.mode === S.bk) ? j.mode === S.bk : j.q === B().q))); S.game = 'jam'; location.hash = 'practice'; },
  modejam() { S.pk = S.root; S.ps = S.ms; A.style(JAMSET.findIndex(j => (MODES[S.md].like ? j.mode === S.md : j.q === MODES[S.md].q))); S.game = 'jam'; location.hash = 'practice'; },
  drillmode() { S.game = 'quiz'; S.drill = 'mode'; S.heat = false; location.hash = 'practice'; },
  playprog(_, was) { if (!was) runProg(); },
  guitar(v) { S.guitar = v; S.flat = false; }, pose(v) { S.posed = true; S.flat = v === 'flat'; if (!S.flat) { S.pose = v; N3.pose(v); } mode(); },
  label(v) { S.label = v; if (rolling()) dirty = true; }, hand(v) { S.lefty = v === '1'; drawBoard(); }, theme(v) { S.theme = v; paintTheme(); }, settings() { $('dlg').showModal(); after(thumbs); }, kit() { $('kit').showModal(); }, closekit() { if (mic?.use !== 'play') stopTools(); $('kit').close(); if (F && !F.done && !mic) listen('play'); },
  follow() { follow(); }, fstop() { endFollow(); }, fskip() { if (F && !F.done) followNext(false); },
  fhear() { const x = F.steps[F.i]; deaf(x.chord ? 2.4 : 1.1); if (x.chord) x.chord.forEach((c, i) => { pluck(c.m, .032 * i, 1.9); pulse(c.s, c.f); }); else { pluck(x.m, 0, .8); if (!F.memory) pulse(x.s, x.f); } }, closeset() { $('dlg').close(); $('more').close(); },
  ex(v) { if (v === 'chords') naming = null; if (v === 'caged') S.cg = LS?.id === 'caged1' ? 1 : 5; location.hash = v; },
  drill(v) { S.drill = v; if (!['find', 'degree'].includes(v)) { if (mic?.use === 'play') stopTools(); else if (!mic) micAsk++; } S.heat = false; ask(); }, ans(v) { answerButton(isNaN(v) ? v : +v); }, next() { ask(); if (S.drill === 'ear') hearInt(); if (S.drill === 'mode') hearMode(); },
  reveal() { reveal(); }, hear(_, was) { if (S.drill !== 'mode') hearInt(); else if (was !== 'mode') hearMode(); }, heat(v) { S.heat = v === '1'; },
  reset() { if (sure) { S.stats = {}; run = { n: 0, ok: 0, streak: 0 }; sure = false; S.heat = false; } else sure = true; },
};
let post = null;
const after = fn => { post = fn; };
const chordNow = () => { const c = keyChord(keyCtx()), g = lowest(c.pc, c.q); if (g) strum(g.g); };
const strumChord = (pc, q) => { const v = lowest(pc, q); if (v) v.g.forEach((f, s) => f !== null && pluck(open()[s] + f, s * .032)); };
function act(a, v) {
  const was = playing;
  if (!KEEP.has(a) && !(playing === 'jam' && ['ps', 'pk', 'pq', 'jp'].includes(a))) halt();
  if (a !== 'reset') sure = false;
  A[a](v, was); render();
  if (post) { const p = post; post = null; p(); }
  if (['box', 'grip', 'chord', 'key', 'deg', 'bar', 'root', 'drill', 'next', 'lefty', 'reveal', 'pose', 'vw', 'heat', 'cq', 'shape', 'pick', 'hand', 'cstep', 'ck', 'slide', 'link', 'spot', 'place', 'back', 'game', 'ps', 'pk', 'pq', 'md', 'ms', 'bk', 'bs', 'bh', 'again', 'namer', 'nclear'].includes(a) && !(KEEP.has(a) && rolling())) reach();
}
function tap(s, f) {
  if (F) { deaf(1.2); pluck(open()[s] + f); return pulse(s, f); }
  if (rolling()) { pluck(open()[s] + f); return pulse(s, f); }
  pluck(open()[s] + f);
  if (game() === 'echo') echoNote(open()[s] + f, s, f);
  else if (view === 'chords' && naming) { naming[s] = naming[s] === f ? null : f; render(); $('live').textContent = $('title').textContent; }
  else if (game() === 'jam') {}
  else if (shown() === 'build' && S.bs === 5) { turnTap(s, f); render(); $('live').textContent = turnText(); }
  else if (view === 'practice') { deaf(1.2); answerCell(s, f); render(); $('live').textContent = Q?.msg || ''; if (Q?.done) onward(); }
  else $('live').textContent = `String ${6 - s}, fret ${f}: ${EITHER[pcAt(s, f)]}`;
  pulse(s, f);
}
document.addEventListener('click', e => {
  const c = e.target.closest?.('rect.c'); if (c) return tap(+c.dataset.s, +c.dataset.f);
  const b = e.target.closest?.('[data-a]'); if (b && !b.disabled) act(b.dataset.a, b.dataset.v);
});
document.addEventListener('change', e => {
  const c = e.target.dataset.c; if (!c) return;
  if (SC[c]) { SC[c](e.target.value); render(); if (post) { const p = post; post = null; p(); } return; }
  if (c !== 'frets') halt();
  S[c] = ['frets', 'prog'].includes(c) ? +e.target.value : e.target.value;
  if (c === 'scale') { S.only = []; S.hl = null; S.box = 0; }
  if (c === 'tuning') { S.grip = 0; Q = null; drawBoard(); }
  if (c === 'level' || c === 'range') { ask(); if (S.frets < bounds()[1]) S.frets = 12; }
  if (c === 'frets') drawBoard();
  render(); reach();
});
document.addEventListener('input', e => {
  if (e.target.id === 'speed') { S.speed = +e.target.value / 100; P.setSpeed(S.speed); $('speedv').textContent = speedText(); save(); }
  if (e.target.id === 'met') { S.met = +e.target.value; $('metv').textContent = S.met; save(); }
  if (e.target.id === 'jb') { sliding = true; S.jb = +e.target.value; $('jbv').textContent = S.jb + ' bpm'; if ($('more-1')) $('more-1').textContent = jamName(); if (playing === 'jam') J.setSpeed(S.jb / JAMSET[S.jp].bpm); save(); }
  if (e.target.id === 'bpm') { S.bpm = +e.target.value; $('bpmv').textContent = S.bpm + ' bpm'; save(); } });
let at = [0, 0];
const onKey = e => {
  if (e.target.closest?.('button')) return;
  const x = S.lefty ? -1 : 1, m = { ArrowLeft: [0, -x], ArrowRight: [0, x], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key];
  if (m) { at = [Math.max(0, Math.min(5, at[0] + m[0])), Math.max(0, Math.min(nf(), at[1] + m[1]))]; $('live').textContent = `String ${6 - at[0]}, fret ${at[1]}`; }
  else if (e.key === 'Enter' || e.key === ' ') tap(...at); else return;
  e.preventDefault();
  if (in3d()) return N3.cursor(at);
  $('cur').innerHTML = sq(geo.cx(at[1]), geo.y(at[0]), 20, ' fill="none" stroke="#fff" stroke-width="3" pointer-events="none"');
};
['neck', 'stage'].forEach(id => { $(id).addEventListener('keydown', onKey); $(id).addEventListener('blur', () => { N3?.cursor(null); if ($('cur')) $('cur').innerHTML = ''; }); });
document.addEventListener('keydown', e => { const g = e.target.closest?.('#wheel g[data-a]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(g.dataset.a, g.dataset.v); } });
function go() {
  if (view === 'songs' && kept && cur && P.song === kept.song) kept.pos = Math.max(0, P.now());
  if (cur) cur.alt = null; if ($('more').open) $('more').close();
  if (F) { clearTimeout(F.wrongT); F = null; } halt(); const [h, id] = location.hash.slice(1).split('/'), was = view + (LS?.id || ''), l = h === 'lesson' && LESSONS.find(x => x.id === id);
  if ($('vid').open) $('vid').close(); view = l ? 'lesson' : h === 'lesson' || !VIEWS.includes(h) ? 'learn' : h; LS = l || null; stopTools();
  Q = null; naming = null; mfrom = null; bfrom = null; T = null; E = { st: 'idle', phrase: [], i: 0, miss: 0 };
  if (l) openLesson(l); if (view === 'songs') openSongs();
  N3?.reset(); N3?.hero(view === 'learn'); drawBoard(); render(); reach(was === '');
  if (rolling()) { dirty = true; spin(); } else N3?.flow([]);
  if (was !== view + (LS?.id || '')) scrollTo(0, 0);
}
// If something saved cannot be shown, the settings go back to the start. Progress, songs and videos stay.
function safely(fn) {
  try { fn(); } catch (e) {
    console.warn('Settings were reset', e); const d = JSON.parse(FIRST);
    for (const k in d) if (!['done', 'days', 'xp', 'lv', 'gp', 'yt', 'solo', 'stats', 'tips', 'last', 'theme'].includes(k)) S[k] = d[k];
    fn();
  }
}
addEventListener('hashchange', () => safely(go));
// The microphone never stays on behind another tab or app.
document.addEventListener('visibilitychange', () => { if (document.hidden && (mic || F)) { if (F) act('fstop'); stopTools(); render(); } });
addEventListener('pagehide', stopTools);
let lastW = 0;
new ResizeObserver(() => { thumbs(); const w = $('wrap').clientWidth || $('top').clientWidth; if (w !== lastW) { lastW = w; mode(); requestAnimationFrame(() => reach(true)); } }).observe($('top'));
function mode() {
  document.body.classList.toggle('three', !!in3d()); N3?.show(!flat());
  drawBoard(); drawDots(dotsNow());
}
// The guitar needs WebGL and three.js; without either, the flat neck is used.
// What the fingers can do is shown once per kind of view, until it has been tried.
const tipNow = () => (view === 'learn' ? 'turn' : 'slide');
// The hint shows for a few seconds, once a visit, until the gesture has been used.
const tipOff = {}; let tipT = 0;
function paintTip() { document.body.classList.toggle('lefty', !!S.lefty); const h = $('hint'), k = tipNow(); h.hidden = !N3 || N3 === LATER || flat() || !matchMedia('(pointer:coarse)').matches || S.tips[k] >= 2 || !!P?.on; h.textContent = k === 'turn' ? (S.tips.turn ? 'Pinch to zoom' : 'Drag to turn') : S.tips.slide ? 'Two fingers zoom and turn' : 'Drag to slide along the neck'; if (!h.hidden) { if (tipOff[k]) h.hidden = true; else tipT ||= setTimeout(() => { tipOff[k] = 1; tipT = 0; h.hidden = true; }, 6000); } }
function onView(moved, how) { $('viewback').hidden = !moved; const k = tipNow(), n = how === 'pinch' ? 2 : how ? 1 : 0; if (n > (S.tips[k] || 0)) { S.tips[k] = n; save(); paintTip(); } }
const THREEJS = { src: 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', integrity: 'sha512-dLxUelApnYxpLt6K2iomGngnHO83iUvZytA3YjDUCjT0HDOHKXnVYdf3hU4JjM8uEhxf9nD1/ey98U3t2vZ0qQ==', crossOrigin: 'anonymous' };
function show3D() {
  try { N3 = makeNeck3D({ onView, onTick: () => { if (HAND.on) HAND.it.set(P.now()); }, guitar: S.guitar, canvas: $('gl'), slot: $('stage'), top: $('top'), onTap: tap, onRegion: i => { if (other()) return act('place', i); if (shown() === 'caged') { if (cagedStep() === 3) act('link', S.ci + i); else act('shape', regionsNow()[i].id); } if (view === 'modes') act('ms', regionsNow()[i].letter); if (shown() === 'build' && S.bs < 5) act('bh', regionsNow()[i].letter); } }); } catch (e) { N3 = null; console.warn('3D neck unavailable', e); }
  axe = S.guitar; N3?.pose(S.pose); N3?.hero(view === 'learn'); mode(); render(); reach(true); dirty = true;
}
$('gl').addEventListener('webglcontextlost', () => { N3 = HAND.it = null; HAND.on = false; mode(); render(); });
safely(() => { boot(); mode(); go(); });
// The page shows first; the guitar follows. If three.js is slow or missing, the flat neck steps in.
setTimeout(() => {
  if (window.THREE) return show3D();
  const flatten = () => { if (N3 === LATER) { N3 = null; mode(); render(); reach(true); } };
  document.head.append(Object.assign(document.createElement('script'), THREEJS, { onload: show3D, onerror: flatten })); setTimeout(flatten, 8000);
}, 30);
})();
