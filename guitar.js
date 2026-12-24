// The guitars, built to real measurements. One unit is 1/40 of a 25.5 inch (648 mm) scale, about 16.2 mm.
// Nut at x = 0, bridge saddles at x = L, treble side +y, player-facing side +z, fretboard surface at z = 0.
// Four original designs share one builder: a spec below gives the outline, colours and parts of each.
const GUITARS = [
  { id: 'modern', name: 'Modern', frets: 24, icon: 'M10.7 23.2L11.1 22.2L11 20.6L11.3 19.9L11.8 19.5L12.4 19.2L14.8 18.8L14.8 18L14.4 17.6L14.3 17.1L14.4 16.7L14.7 16.3L15.2 16.1L15.6 16.2L16.2 16.7L16.3 17.4L15.8 18.1L15.8 18.6L16 18.8L18.7 18.5L18.8 17.6L18.3 17.1L18.3 16.5L18.6 16L19.2 15.7L19.9 15.9L20.3 16.4L20.2 17.1L19.8 17.6L19.9 18.3L22.6 18.1L22.8 18L22.8 17.2L22.3 16.6L22.3 16.1L22.5 15.5L23.2 15.3L23.8 15.4L24.3 16.1L24.2 16.6L23.8 17.2L23.8 18L25.2 18.2L26.4 19.3L26.9 19.6L75.8 19.1L75.9 19L76 18.5L75.9 17.4L75.7 16.7L75.3 16.1L74.8 15.6L73.5 14.8L69.8 13.3L68.9 12.7L68.4 12.1L68.2 11.4L68.3 11L68.8 10.4L69.7 9.9L70.4 9.7L73 9.5L75.5 9.9L78.7 10.8L80.9 11.3L82.7 11.5L84.5 11.4L86.3 10.9L88 10.3L91.8 8.1L93.9 7.2L96 6.6L97.8 6.3L100.4 6.6L101.8 7.1L102.7 7.6L104.5 8.9L106.2 10.9L107.4 13.1L108.4 15.9L109.1 19.1L109.3 22.4L109.1 26.1L108.7 28.7L107.8 31.5L106.6 33.7L105.2 35.4L103.4 36.7L101.3 37.5L99.1 37.8L96.9 37.6L95.5 37.3L91.1 35.5L87.4 33.8L86 33.4L84.2 33.1L82.3 33L80.5 33.2L76.9 34.1L73.4 35.2L69.8 35.7L67.2 35.7L64.3 35.4L63.2 35.1L62.3 34.5L62 33.8L62.1 33.1L63.2 31.7L64.1 31.1L65.8 30.2L70.6 28.4L71.9 27.7L72.8 27.1L73.3 26.5L73.8 25.1L73.7 24.9L26.9 24.4L26.4 24.7L25.2 25.8L23.8 26L23.8 26.8L24.2 27.4L24.3 27.9L23.9 28.5L23.3 28.7L22.6 28.5L22.3 27.9L22.3 27.4L22.8 26.8L22.8 26.1L22.7 25.9L19.9 25.6L19.8 26.4L20.2 26.9L20.3 27.6L19.9 28.1L19.2 28.3L18.6 28L18.3 27.5L18.3 26.9L18.8 26.4L18.7 25.5L16 25.1L15.8 25.3L15.8 25.9L16.3 26.6L16.2 27.3L15.7 27.8L14.9 27.8L14.4 27.4L14.3 27L14.4 26.4L14.8 26L14.7 25L12.8 24.8L11.8 24.5L11.1 24ZM82.8 25.9L83 25.7L83 18.3L82.8 18.1L79.2 18.2L79.1 18.3L79.1 25.7L79.3 25.9ZM88.4 25.9L91.9 25.9L92.1 25.7L92.1 18.3L92 18.2L88.4 18.1L88.2 18.3L88.2 25.7ZM93.9 26L97.9 26L97.9 18L93.9 18Z' },
  { id: 'semi', name: 'Semi-hollow', frets: 22, icon: 'M10 27.3L10 26.6L9.9 26.4L8.4 26.4L7.9 26.3L7.6 26L7.3 24.7L6.1 23.1L5.7 22L6 21L7.2 19.3L7.4 18.3L7.6 17.9L8.3 17.6L9.8 17.6L10 17.5L10 16.8L9.6 16.3L9.5 15.8L9.7 15.2L10.2 14.9L11 15L11.5 15.6L11.5 16.2L11 16.8L11 17.6L11.2 17.7L14.3 17.9L14.3 17.1L13.9 16.6L13.8 16L14.3 15.4L14.9 15.2L15.6 15.5L15.9 16L15.8 16.6L15.4 17.1L15.4 18L18.5 18.3L18.7 18.1L18.7 17.5L18.2 16.8L18.2 16.1L18.8 15.6L19.6 15.6L20 16L20.2 16.4L20.1 17L19.7 17.4L19.7 18.3L21.6 18.6L23.2 19.6L69.8 19.1L69.9 19L70 18.3L69.5 17.1L68.9 16.6L67.4 15.8L65.7 14.6L64.9 13.6L64.3 12.5L64.1 10.9L64.4 9.7L65.2 8.3L66.2 7.5L67.3 7L68.6 6.7L69.8 6.6L71.5 6.7L73.5 7.1L78.6 8.9L80.2 9.4L82.3 9.6L84.7 9.4L86.3 9L87.8 8.3L90.3 6.7L93.6 4.2L96.5 2.6L98.9 1.7L101.3 1.2L102.6 1.2L103.8 1.4L106.1 2.2L108.2 3.6L110.2 5.7L111.6 7.8L112.6 10.5L113.6 14.1L114.1 17.8L114.3 22.8L113.9 27.8L113 32.3L111.7 35.8L110.9 37.3L110 38.6L107.9 40.7L106.9 41.4L105.4 42.1L103.8 42.6L102.6 42.8L100.1 42.6L98.5 42.2L96.9 41.6L93.6 39.8L90.3 37.3L87.8 35.7L86.3 35L84.3 34.5L82.3 34.4L80.2 34.6L78.6 35.1L73.5 36.9L71.5 37.3L69.8 37.4L68.6 37.3L67.3 37L66.2 36.5L65.2 35.7L64.4 34.3L64.1 33.1L64.3 31.5L64.9 30.4L65.7 29.4L67.4 28.2L68.9 27.4L69.5 26.9L70 25.7L69.9 25L69.8 24.9L23.2 24.4L21.5 25.4L19.7 25.7L19.7 26.6L20.1 27L20.2 27.6L19.9 28.2L19.4 28.5L18.7 28.4L18.2 27.8L18.2 27.1L18.7 26.5L18.7 25.9L18.5 25.7L15.4 26L15.4 26.9L15.8 27.3L15.9 27.9L15.6 28.5L15 28.8L14.3 28.6L13.9 28.1L13.9 27.4L14.3 26.9L14.3 26.2L14.2 26.1L11.1 26.3L11 27.2L11.4 27.7L11.6 28.2L11.3 28.8L10.8 29.1L10.1 29.1L9.6 28.5L9.6 27.8ZM98.3 33.7L86.6 31.9L86.1 31L85.7 30.7L85.2 30.8L85 31.2L85 31.5L85.7 32.8L86 33L97.9 34.8L98.7 35.8L99.2 35.8L99.6 35.5L99.6 35L98.6 33.9ZM73.8 25.9L77.3 25.9L77.5 25.7L77.5 18.3L77.3 18.2L73.8 18.1L73.6 18.3L73.6 25.7ZM84.2 25.9L87.6 25.9L87.8 25.7L87.8 18.3L87.7 18.2L84.2 18.1L84 18.3L84 25.7ZM94.7 17.5L94.7 26.5L96 26.5L96 17.5ZM85.8 11.1L85 12.6L85.1 13.1L85.5 13.3L86 13.1L86.6 12.1L98.4 10.3L99.5 9.1L99.6 8.6L99.3 8.2L98.9 8.1L98.6 8.3L97.9 9.2L86.1 11Z' },
  { id: 'single', name: 'Single cut', frets: 22, icon: 'M12.4 27.3L12.4 26.4L11.2 26.4L10.5 26.1L10.1 25.7L8.9 24.1L8.6 23.2L8.6 21.8L8.8 20.2L10.2 18.1L11 17.7L12.5 17.5L12.5 16.8L12.1 16.3L12 15.8L12.2 15.2L12.7 14.9L13.5 15L14 15.6L14 16.2L13.5 16.8L13.5 17.5L13.6 17.7L16.7 17.9L16.8 17.1L16.4 16.6L16.3 16L16.8 15.4L17.4 15.2L18.1 15.5L18.3 16L18.3 16.6L17.8 17.1L17.9 18L20.9 18.3L21.1 18.1L21.1 17.5L20.7 16.8L20.7 16.1L21.2 15.6L22 15.6L22.5 16L22.7 16.4L22.6 17L22.2 17.4L22.2 18.3L24 18.6L25.7 19.6L73 19.1L73.4 18.6L73.9 17.6L73.9 16.9L73.6 16.2L73.2 15.6L72.4 14.9L70.1 13.3L69.7 12.7L69.9 11.6L70.4 11.1L71.2 10.4L72.9 9.8L74.7 9.6L77.2 9.7L80 10.3L82.1 10.6L83.9 10.6L85.3 10.4L87.1 9.9L88.4 9.3L91.5 7.5L95 5.7L96.7 5.1L98.8 4.8L101.3 4.8L103.7 5.5L105.6 6.5L107.5 8.2L108.8 9.9L109.9 12.1L110.8 15.2L111.3 18.1L111.4 22.7L111.2 26.7L110.5 30.2L109.3 33.2L108.6 34.4L107.7 35.6L106.7 36.6L105.6 37.5L104.4 38.2L103.4 38.7L102 39L100.6 39.2L98.1 39.2L95.6 38.6L93.7 37.7L88 34.6L86.3 34L84.9 33.8L83.1 33.7L81 34.1L75.9 36L73.9 36.5L72.4 36.7L71 36.6L69.6 36.4L68.6 36L67.3 35.3L66.3 34.3L65.6 33.1L65.4 32L65.4 30.6L65.6 29.5L66.1 27.8L67.1 25.9L67.3 25L67.1 24.8L25.7 24.4L24 25.4L22.2 25.7L22.2 26.6L22.6 27L22.7 27.6L22.4 28.2L21.9 28.5L21.2 28.4L20.7 27.8L20.7 27.1L21.1 26.5L21.1 25.9L21 25.7L17.9 26L17.8 26.9L18.2 27.3L18.4 27.9L18.1 28.5L17.5 28.8L16.8 28.6L16.3 28.1L16.4 27.4L16.8 26.9L16.8 26.2L16.7 26.1L13.6 26.3L13.5 27.2L13.9 27.7L14 28.2L13.8 28.8L13.3 29.1L12.6 29.1L12.1 28.5L12 27.8ZM79.7 25.9L79.9 25.7L79.9 18.3L79.7 18.1L76.2 18.2L76.1 18.3L76.1 25.7L76.3 25.9ZM86.6 25.9L90.1 25.9L90.3 25.7L90.3 18.3L90.2 18.2L86.6 18.1L86.5 18.3L86.4 25.7ZM97.2 26.5L98.5 26.5L98.5 17.5L97.2 17.5Z' },
  { id: 'whammy', name: 'Whammy bar', frets: 24, icon: 'M10.1 19.6L12.3 18.6L14 18.3L17.4 18.5L23.9 19.4L27.8 19.7L77.8 19.1L77.9 18.6L77.8 17.9L77.4 17.2L76.9 16.7L75.4 15.5L69.6 11.8L68.4 10.8L67.9 10.2L67.9 9.9L68.5 9.5L71.6 9.4L75 10L80.1 11.6L81.6 11.9L84.2 12.1L86.9 11.8L97.3 17.3L97.7 18L95.6 18L95.6 26L99.6 26L99.6 18L98.7 18L97.9 16.7L88 11.4L90.1 10.6L93.7 8.4L95.8 7.5L98 6.8L99.9 6.6L102.2 6.9L103.3 7.3L104.3 7.8L106 9.4L107.5 11.5L108.6 14L109.5 17.7L109.9 21.1L109.9 24.2L109.6 27.2L109.2 29.5L108.3 32L107.2 34L105.9 35.5L104.3 36.5L102.5 37.1L100.6 37.3L98.7 37.1L96.8 36.6L88.8 33L87 32.5L85.1 32.2L83.2 32.1L81.7 32.3L78.7 33L74.3 34.2L70.1 34.8L67.4 34.8L64 34.5L62.1 34.2L61.4 33.9L61.5 33.5L61.7 33.2L62.2 32.6L64 31.2L65.6 30.1L69.4 28.3L74.8 26.4L76.1 25.6L76.4 25.2L76.3 24.9L28.8 24.4L28.4 24.7L27.4 25.9L26.9 26L26.2 26L26.2 26.6L26.6 27.2L26.7 27.7L26.3 28.4L25.6 28.5L25 28.2L24.7 27.7L24.7 27.2L25.2 26.6L25.2 25.7L25 25.5L24 25.2L23.8 25.3L23.7 25.9L24.2 26.4L24.2 27.1L23.7 27.7L22.9 27.8L22.4 27.4L22.2 26.9L22.3 26.3L22.7 25.9L22.6 24.8L21.5 24.5L21.3 24.5L21.3 25.1L21.7 25.7L21.7 26.4L21.2 26.9L20.5 27L20 26.7L19.7 26.2L19.9 25.6L20.3 25.1L20.2 24.1L19 23.7L18.9 23.8L18.8 24.4L19.3 24.9L19.3 25.6L18.8 26.2L18 26.3L17.5 26L17.3 25.4L17.4 24.9L17.8 24.4L17.8 23.4L16.5 23L16.4 23.1L16.3 23.6L16.8 24.3L16.8 25L16.3 25.5L15.5 25.5L15.1 25.2L14.8 24.7L14.9 24.1L15.3 23.7L15.3 22.7L14.1 22.3L13.9 22.4L13.9 22.9L14.4 23.6L14.3 24.2L14 24.6L13.7 24.8L12.9 24.7L12.5 24.4L12.4 23.9L12.5 23.4L12.9 22.9L12.9 21.9L11.9 21.6L11.2 21.1L10.6 20.5ZM80.9 25.9L84.4 25.9L84.5 25.7L84.6 18.3L84.4 18.2L80.9 18.1L80.7 18.3L80.7 25.7ZM86.5 25.9L88.4 25.9L88.5 25.7L88.5 18.3L88.4 18.2L86.5 18.1L86.3 18.3L86.3 25.7ZM90.3 25.9L93.7 25.9L93.9 25.7L93.9 18.3L93.8 18.2L90.3 18.1L90.1 18.3L90.1 25.7Z' },
];
const GUITAR_HEADS = {
  modern: { tilt: .157, posts: [[-2.75, 1.6, 2.36], [-5.15, 1.27, 2.1], [-7.55, .95, 1.84]], shape(s) { s.moveTo(-.28, -1.4); s.bezierCurveTo(-1.1, -1.42, -1.15, -2.36, -2, -2.38); s.bezierCurveTo(-3.6, -2.4, -6.2, -1.95, -8.7, -1.72); s.bezierCurveTo(-9.7, -1.62, -10.15, -1.3, -10.3, -.75); s.bezierCurveTo(-10.05, -.35, -9.95, .1, -10.1, .5); s.bezierCurveTo(-10.3, 1.1, -9.8, 1.66, -8.9, 1.76); s.bezierCurveTo(-6.2, 1.98, -3.6, 2.4, -2, 2.38); s.bezierCurveTo(-1.15, 2.36, -1.1, 1.42, -.28, 1.4); s.closePath(); } },
  crown: { tilt: .26, posts: [[-3, 1.36, 2.2], [-5.6, 1.55, 2.4], [-8.2, 1.74, 2.6]], shape(s) { s.moveTo(-.28, -1.4); s.bezierCurveTo(-1, -1.42, -1.1, -2.04, -1.9, -2.12); s.lineTo(-9.2, -2.68); s.bezierCurveTo(-9.9, -2.72, -10.15, -2.4, -10.1, -1.95); s.bezierCurveTo(-10.1, -1.3, -11, -1, -11.1, 0); s.bezierCurveTo(-11, 1, -10.1, 1.3, -10.1, 1.95); s.bezierCurveTo(-10.15, 2.4, -9.9, 2.72, -9.2, 2.68); s.lineTo(-1.9, 2.12); s.bezierCurveTo(-1.1, 2.04, -1, 1.42, -.28, 1.4); s.closePath(); } },
  clipped: { tilt: .26, posts: [[-3, 1.36, 2.2], [-5.6, 1.55, 2.4], [-8.2, 1.74, 2.6]], shape(s) { s.moveTo(-.28, -1.4); s.bezierCurveTo(-1, -1.42, -1.1, -2.04, -1.9, -2.12); s.lineTo(-8.9, -2.66); s.bezierCurveTo(-9.5, -2.7, -9.8, -2.5, -10.05, -2.1); s.lineTo(-10.7, -1.2); s.bezierCurveTo(-10.95, -.8, -10.95, .8, -10.7, 1.2); s.lineTo(-10.05, 2.1); s.bezierCurveTo(-9.8, 2.5, -9.5, 2.7, -8.9, 2.66); s.lineTo(-1.9, 2.12); s.bezierCurveTo(-1.1, 2.04, -1, 1.42, -.28, 1.4); s.closePath(); } },
  inline: { tilt: .16, lean: -.29, cover: true, posts: [0, 1, 2, 3, 4, 5].map(i => { const x = -2.35 - i * 1.48, e = 2.4 + (x + 1.8) * .3; return [x, e - .98, e]; }), shape(s) { s.moveTo(-.28, -1.4); s.bezierCurveTo(-.9, -1.42, -1, -2.55, -1.75, -2.42); s.lineTo(-10.5, .2); s.bezierCurveTo(-11, .36, -11.5, .9, -11.75, 1.5); s.bezierCurveTo(-11.2, 1.75, -10.4, 2.15, -9.6, 2.2); s.bezierCurveTo(-7.4, 2.25, -5.4, 1.75, -3.4, 1.55); s.bezierCurveTo(-2.2, 1.45, -1.2, 1.4, -.28, 1.4); s.closePath(); } },
};
const mirrored = half => [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [x, -y])];
const GUITAR_SPECS = {
  // 44 mm thick, 315 mm across the lower bout: carved flame maple, 24 frets, two humbuckers, fixed bridge.
  modern: { frets: 24, head: 'modern', TOP: -.62, EDGE: -1.02, BACK: -3.3, RIM: .3, carve: 3.6, box: [20, 50, -10.2, 10.2], tex: [2048, 1392], burst: 4.6, flame: [.42, 1.3], tones: [[4, 11, 28], [9, 58, 116], [44, 132, 186]],
    body: [[28.3, 0], [27.75, -1.75], [27.35, -2.75], [26.2, -3.65], [24.4, -4.3], [22.6, -5.05], [21.2, -5.95], [20.55, -6.95], [21.05, -7.75], [22.6, -8.15], [24.8, -8.3], [27.2, -8], [29.9, -7.2], [32.6, -6.65], [35.4, -6.95], [38.4, -8.25], [41.6, -9.4], [44.6, -9.25], [47, -7.65], [48.55, -4.7], [49.05, -1], [48.75, 2.8], [47.45, 6.3], [45.2, 8.65], [42.2, 9.45], [39, 8.6], [36.2, 7], [33.6, 6.35], [31, 6.65], [28.7, 7.3], [26.7, 7.55], [25.1, 7.25], [24.35, 6.5], [24.7, 5.65], [26, 4.95], [27.6, 4.3], [28.75, 3.35], [29, 2]],
    pickups: [[32.05], [37.55]], knobs: [[42.9, 6.35], [45.5, 4.35]] },
  // 406 mm across the lower bout, 45 mm rims, arched top, set neck.
  semi: { frets: 22, zoom: 1.1, head: 'crown', veneer: 2, inlay: [.6, .6, .68], TOP: -.76, EDGE: -1.4, BACK: -4.2, RIM: .17, carve: 8, deck: 2.6, join: 27, heel: 26.6, bound: 2, box: [23, 55.4, -13.4, 13.4], tex: [1024, 848], burst: 7, flame: [.93, 1.04], tones: [[66, 3, 6], [108, 6, 9], [134, 12, 12]], neck: [[82, 10, 10], [124, 20, 16]], back: [[88, 8, 10], [134, 18, 18]],
    body: mirrored([[27.5, 0], [27.55, 1.5], [27.6, 2.35], [27.15, 3.1], [26, 3.75], [24.85, 4.65], [24.15, 5.9], [24.2, 7.35], [25.05, 8.55], [26.7, 9.2], [28.8, 9.2], [31, 8.55], [33.2, 7.75], [35.3, 7.45], [37.5, 7.85], [39.7, 9.1], [42, 10.8], [44.6, 12.1], [47.4, 12.5], [50.1, 11.5], [52.4, 9], [53.8, 5.1], [54.3, 0]]),
    holes: [[41, 6.75, 1, .2], [41, 6.75, -1, .2]], grid: .12, pickups: [[30.95], [37.2]], ring: 'black', bridge: 'tom', knob: 'black', knobs: [[47.1, 5.7], [47.2, 8.8], [50.3, 4.6], [50.4, 7.5]], toggle: [43, 9.7, 'cream'],
    guard: { mat: 'gloss', edge: true, z: -.4, pts: [[29.6, 2.72], [31, 2.7], [34, 2.7], [37, 2.7], [38.9, 2.72], [39.1, 3], [38.5, 3.5], [37.1, 4.1], [35, 4.6], [32.6, 4.75], [30.8, 4.45], [29.7, 3.8], [29.4, 3.1]], screws: [[30.1, 3.2], [38.2, 3.3]] },
    straps: [[54.3, 0], [27.6, -2.7]], jack: [52.4, 2.2], jackTop: true },
  // 330 mm across the lower bout, 50 mm rims under a deep carve, set neck.
  single: { frets: 22, head: 'clipped', veneer: 1, button: 'cream', inlay: [.78, .54, .7], TOP: -.7, EDGE: -1.5, BACK: -4.6, RIM: .17, carve: 5, deck: 2.4, join: 26.5, heel: 24.9, bound: 1, box: [22.4, 52.2, -11.3, 11.3], tex: [1280, 971], burst: 6.4, flame: [.86, 1.09], tones: [[52, 18, 7], [168, 78, 18], [222, 148, 54]], neck: [[92, 40, 22], [138, 66, 36]], back: [[84, 32, 18], [130, 54, 30]],
    body: [[24.7, 0], [24.55, -1.5], [24.35, -2.4], [23.75, -3.6], [23.35, -5.2], [23.55, -6.8], [24.6, -8.1], [26.3, -8.75], [28.4, -8.75], [30.6, -8.1], [32.7, -7.3], [34.7, -7.05], [36.8, -7.5], [39.2, -8.8], [41.8, -10.05], [44.4, -10.4], [47, -9.7], [49.3, -7.6], [50.7, -4.2], [51.1, 0], [50.7, 4.2], [49.3, 7.6], [47, 9.7], [44.4, 10.4], [41.8, 10.05], [39.2, 8.8], [36.8, 7.45], [34.6, 6.9], [32.4, 7], [30.3, 7.4], [28.4, 7.45], [26.9, 7], [26.05, 6.2], [26, 5.5], [26.6, 4.95], [27.5, 4.35], [28.25, 3.6], [28.5, 2.8], [28.2, 2.1], [27.6, 1.4], [25.4, .9]],
    pickups: [[30.95], [37.2]], ring: 'cream', bridge: 'tom', knob: 'amber', knobs: [[42.2, 5.3], [41.9, 8.1], [45.7, 4.5], [46.1, 7.3]], toggle: [27.3, -5.9, 'cream', true],
    guard: { mat: 'cream', z: -.4, pts: [[29.75, 2.72], [31, 2.7], [34, 2.7], [37, 2.7], [38.7, 2.7], [39, 2.86], [38.6, 3.2], [36.6, 3.9], [34.4, 4.7], [32.4, 5.3], [30.8, 5.35], [29.9, 4.8], [29.6, 3.8]], screws: [[30.3, 3.3], [38, 3.02]] },
    straps: [[51.1, 0], [23.4, -5.2]], jack: [47.6, 9.3] },
  // 300 mm across the lower bout, flat bevelled top, bolt-on neck, floating tremolo.
  whammy: { frets: 24, head: 'inline', metal: '#9b9ea6', paint: '#d0d4d9', TOP: -.86, EDGE: -1.04, BACK: -3.55, RIM: .36, carve: 3, box: [18.6, 49.4, -10.2, 10.2],
    body: [[28.7, 0], [28.3, -1.8], [27.4, -2.55], [25.6, -3.2], [23.6, -3.95], [21.6, -4.95], [20, -6.1], [19.25, -6.85], [19.2, -7.15], [19.55, -7.35], [21.2, -7.6], [23.8, -7.75], [26.8, -7.4], [29.8, -6.55], [32.6, -6.1], [35.2, -6.45], [38, -7.65], [41, -8.95], [43.8, -9.15], [46.2, -7.9], [47.8, -5], [48.4, -1], [48.1, 2.7], [47, 6.2], [44.9, 8.6], [42.1, 9.3], [39.1, 8.4], [36.3, 6.8], [33.6, 6], [31, 6.15], [28.4, 6.95], [26, 7.5], [24.2, 7.6], [23.3, 7.5], [23.05, 7.2], [23.3, 6.8], [24.6, 5.8], [26.4, 4.65], [28, 3.6], [28.95, 2.7], [29.1, 1.6]],
    pickups: [[31.95, 'coil'], [34.85, 'single'], [37.6, 'coil']], bridge: 'trem', knobs: [[43.3, 6.4], [45.8, 4.5]], blade: [40.5, 6.9, .32], straps: [[19.3, -7.2], [48.4, -.6]], jack: [46.3, 7.4] },
};
// Random numbers for the wood grain, worked out once.
let grain = null;
function guitarNoise() { if (!grain) { grain = new Float32Array(65536); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; grain[j << 8 | i] = s - Math.floor(s); } } return grain; }
function buildGuitar(T, { gl, rig, C, paint: draw, L, ZS, fx, ys, half }, id = 'modern') {
  const S = GUITAR_SPECS[id] || GUITAR_SPECS.modern, HEADS = GUITAR_HEADS, model = new T.Group(), used = [];
  const paint = (...a) => { const t = draw(...a); used.push(t); return t; };
  const V2 = (x, y) => new T.Vector2(x, y), mix = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ----- noise and wood ----- */
  const G = guitarNoise(), at4 = (i, j) => G[(j & 255) << 8 | i & 255];
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = at4(i, j), q = at4(i, j + 1), m = p + (at4(i + 1, j) - p) * a; return m + (q + (at4(i + 1, j + 1) - q) * a - m) * b; };
  // Pictures are painted a few rows at a time after everything else is built, so the page stays responsive. fn puts a colour in c.
  const jobs = [], pixels = (w, h, fn) => { const t = paint(w, h, () => {}); jobs.push({ t, w, h, fn }); return t; };
  const door = new MessageChannel(), breathe = () => new Promise(ok => { door.port1.onmessage = ok; door.port2.postMessage(0); }); // back to the browser for a moment
  async function paintAll() {
    let t0 = performance.now(); const c = [0, 0, 0];
    for (const { t, w, h, fn } of jobs) {
      const g = t.image.getContext('2d'), im = g.createImageData(w, h), d = im.data;
      for (let j = 0, k = 0; j < h; j++) {
        for (let i = 0; i < w; i++) { fn(i / w, j / h, c); d[k++] = c[0]; d[k++] = c[1]; d[k++] = c[2]; d[k++] = 255; }
        if (performance.now() - t0 > 24) { await breathe(); t0 = performance.now(); }
      }
      g.putImageData(im, 0, 0); t.needsUpdate = true;
    }
    door.port1.close();
  }
  // Straight-grained wood: long streaks along x, plus short dark pores.
  const small = innerWidth < 700 ? 2 : 1; // a phone shows the guitar small, so only the fretboard needs every pixel
  const wood = (dark, light, streak, pore, less = small) => { const t = pixels(1024 / less, 512 / less, (u, v, c) => {
    const y = v * 60 + noise(u * 5, v * 7) * 1.6, a = noise(u * 3, y) * .6 + noise(u * 7, y * 2.7) * .4, p = noise(u * 46, v * 330) > 1 - pore ? .62 : 1, k = cl(.5 + (a - .5) * streak);
    for (let i = 0; i < 3; i++) c[i] = mix(dark[i], light[i], k) * p;
  }); t.wrapS = t.wrapT = T.MirroredRepeatWrapping; return t; };
  const std = o => new T.MeshPhysicalMaterial(o);
  const M = {
    nickel: std({ color: C(S.metal || '#d9dadc'), metalness: 1, roughness: S.metal ? .24 : .19 }),
    cover: std({ color: C('#cfd0d2'), metalness: 1, roughness: .3 }),
    fret: std({ color: C('#e4e3df'), metalness: 1, roughness: .16 }),
    black: std({ color: C('#121316'), roughness: .38, clearcoat: .5, clearcoatRoughness: .2 }),
    slot: std({ color: C('#0a0a0b'), roughness: .8 }),
    bone: std({ color: C('#efe6d2'), roughness: .38, clearcoat: .3 }),
    maple: S.neck ? std({ map: wood(...S.neck, 1.2, .1), roughness: .4, clearcoat: 1, clearcoatRoughness: .08 }) : std({ map: wood([190, 134, 78], [226, 178, 118], 1.1, .06), roughness: .48, clearcoat: .25, clearcoatRoughness: .4 }),
    back: S.paint ? null : std({ map: wood(...(S.back || [[74, 34, 20], [128, 66, 38]]), 1.4, .16), roughness: .4, clearcoat: 1, clearcoatRoughness: .08 }),
    cream: std({ color: C('#e6d3a4'), roughness: .34, clearcoat: .6, clearcoatRoughness: .15 }),
    amber: std({ color: C('#b8741f'), roughness: .2, clearcoat: 1, clearcoatRoughness: .05 }),
    board: std({ map: wood([27, 15, 11], [66, 38, 27], 1.5, .22, 1), reflectivity: .16, roughness: .6, clearcoat: .05, clearcoatRoughness: .5, envMapIntensity: .5 }),
    pearl: std({ map: pixels(128, 128, (u, v, c) => { const n = noise(u * 5 + noise(v * 6, u * 4) * 2, v * 5), m = noise(u * 9 + 7, v * 7); c[0] = mix(66, 88, n); c[1] = mix(58, 76, m); c[2] = mix(50, 66, 1 - n * .6); }), roughness: .6, clearcoat: 0, envMapIntensity: .35 }),
    wound: std({ color: C('#bdb4a2'), metalness: 1, roughness: .36 }),
  };
  M.maple.uv = [.045, .11]; if (M.back) M.back.uv = [.045, .1]; M.board.uv = [.05, .16]; M.pearl.uv = [1.7, 1.7];
  M.edge = std({ color: C(S.holes ? '#3a0608' : '#000'), roughness: .6 }); M.inside = std({ color: C('#120a07'), roughness: .95, envMapIntensity: .2 });
  M.pearl.color.copy(C(S.inlay ? '#a8a8a8' : '#b4b4b4')); // inlays stay quieter than the notes
  M.gloss = std({ color: C('#0c0c0e'), reflectivity: .05, roughness: .7, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .6 });
  M.shell = std({ color: C('#d8dcd6'), roughness: .3, clearcoat: 1 });

  /* ----- parts collect by material and become one mesh each ----- */
  const bins = new Map(); let base = new T.Matrix4();
  function put(geo, mat, x = 0, y = 0, z = 0, rot) {
    const m = new T.Matrix4(); if (rot) m.makeRotationFromEuler(new T.Euler(...rot)); m.setPosition(x, y, z);
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m.premultiply(base));
    if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(g);
  }
  function finish() {
    bins.forEach((gs, mat) => {
      const n = gs.reduce((a, g) => a + g.attributes.position.count, 0), out = new T.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
      gs.forEach(g => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); if (mat.uv) for (let i = 0, p = g.attributes.position; i < p.count; i++) { U[(o + i) * 2] = p.getX(i) * mat.uv[0]; U[(o + i) * 2 + 1] = (p.getY(i) + p.getZ(i) * .7) * mat.uv[1]; } else if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; });
      out.setAttribute('position', new T.BufferAttribute(P, 3)); out.setAttribute('normal', new T.BufferAttribute(N, 3)); out.setAttribute('uv', new T.BufferAttribute(U, 2));
      const m = new T.Mesh(out, mat); m.castShadow = m.receiveShadow = true; model.add(m);
    });
  }

  /* ----- shapes ----- */
  // A closed outline, evenly spaced and anticlockwise, with inward normals.
  function outline(pts) {
    const area = pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p.x * q.y - q.x * p.y; }, 0); if (area < 0) pts.reverse();
    return pts.map((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: p.x, y: p.y, nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l }; });
  }
  const curve = (list, n) => outline(new T.CatmullRomCurve3(list.map(p => new T.Vector3(p[0], p[1], 0)), true, 'centripetal').getSpacedPoints(n).slice(0, n).map(p => V2(p.x, p.y)));
  const rrect = (w, h, r, k = 8) => { const o = []; [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b], q) => { for (let i = 0; i <= k; i++) { const t = (q + i / k) * Math.PI / 2; o.push(V2(a * (w / 2 - r) + Math.cos(t) * r, b * (h / 2 - r) + Math.sin(t) * r)); } }); return outline(o); };
  // Sweep a [inset, z] profile round an outline, from the top edge down, with smooth normals.
  function sweep(o, prof) {
    const n = o.length, m = prof.length, P = [], N = [], I = [];
    prof.forEach(([e, z], j) => {
      const a = prof[Math.max(0, j - 1)], b = prof[Math.min(m - 1, j + 1)], ox = -(b[0] - a[0]), oz = b[1] - a[1], l = Math.hypot(ox, oz) || 1;
      o.forEach(p => { P.push(p.x + p.nx * e, p.y + p.ny * e, z); N.push(p.nx * oz / l, p.ny * oz / l, ox / l); });
    });
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
  }
  const cap = (o, e, z, down) => { const s = new T.Shape(o.map(p => V2(p.x + p.nx * e, p.y + p.ny * e))), g = new T.ShapeGeometry(s); if (down) g.rotateX(Math.PI).scale(1, -1, 1); g.translate(0, 0, z); if (down) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 0, -1); } return g; };
  const round = (z, r, k = 7) => Array.from({ length: k + 1 }, (_, i) => { const t = i / k * Math.PI / 2; return [r - r * Math.sin(t), z - r + r * Math.cos(t)]; });
  const plate = (o, mat, z0, z1, r, at = [0, 0]) => { put(sweep(o, [...round(z1, r), [0, z0]]), mat, ...at); put(cap(o, r, z1), mat, ...at); };
  // A flat pebble: rounded on both faces, like a cast tuner button.
  const pebble = (o, d, r) => { const p = round(d / 2, r, 8), g = [sweep(o, [...p, ...p.slice().reverse().map(([e, z]) => [e, -z])]), cap(o, r, d / 2), cap(o, r, -d / 2, true)]; return g; };
  // A box with truly round edges.
  function rbox(w, h, d, r, k = 4) {
    const g = new T.BoxGeometry(w, h, d, 2 * k + 2, 2 * k + 2, 2 * k + 2), p = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2], q = [0, 0, 0], c = [0, 0, 0];
    const u = (v, H1) => { const s = 2 * k + 2, i = Math.round((v / H1 + 1) / 2 * s); if (i <= k) return -H1 + r * (1 - Math.cos(i / k * Math.PI / 2 * .999)) * 1; if (i >= s - k) return H1 - r * (1 - Math.cos((s - i) / k * Math.PI / 2 * .999)); return 0; };
    for (let i = 0; i < p.count; i++) {
      [p.getX(i), p.getY(i), p.getZ(i)].forEach((v, a) => { q[a] = u(v, H[a]); c[a] = cl(q[a], -(H[a] - r), H[a] - r); });
      const x = q[0] - c[0], y = q[1] - c[1], z = q[2] - c[2], l = Math.hypot(x, y, z);
      if (l > 1e-6) { p.setXYZ(i, c[0] + x / l * r, c[1] + y / l * r, c[2] + z / l * r); N.setXYZ(i, x / l, y / l, z / l); }
    }
    return g;
  }
  const lathe = (pts, n = 32) => new T.LatheGeometry(pts.map(p => V2(p[0], p[1])), n).rotateX(Math.PI / 2);   // stands on z
  const rod = (a, b, r, n = 10) => { const d = b.clone().sub(a), g = new T.CylinderGeometry(r, r, d.length(), n); g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
  const v = (x, y, z) => new T.Vector3(x, y, z);
  const screw = (x, y, z, r, mat = M.nickel) => { put(lathe([[r, -.04], [r, .02], [r * .75, .05], [0, .06]], 18), mat, x, y, z); put(new T.BoxGeometry(r * 1.3, r * .24, .01), M.slot, x, y, z + .062, [0, 0, x * 7]); put(new T.BoxGeometry(r * .24, r * 1.3, .01), M.slot, x, y, z + .062, [0, 0, x * 7]); };

  /* ----- body ----- */
  const { TOP, EDGE, BACK, RIM, box: [X0, X1, Y0, Y1] } = S;
  const body = curve(S.body, 460);
  const ST = S.grid || .17, NX = Math.ceil((X1 - X0) / ST), NY = Math.ceil((Y1 - Y0) / ST);
  const dist = new Float32Array((NX + 1) * (NY + 1)), near = new Uint16Array(dist.length);
  // The nearest outline point to every grid point. A coarse look first skips the stretches that cannot hold it.
  const JUMP = 10, gap = Math.max(...body.map((p, i) => { const q = body[(i + 1) % body.length]; return Math.hypot(p.x - q.x, p.y - q.y); })) * JUMP;
  for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) {
    const x = X0 + i * ST, y = Y0 + j * ST; let b = 1e9, bi = 0, m = 1e9;
    for (let q = 0; q < body.length; q += JUMP) { const dx = x - body[q].x, dy = y - body[q].y, d = dx * dx + dy * dy; if (d < m) m = d; }
    const lim = (Math.sqrt(m) + gap) ** 2;
    for (let c = 0; c < body.length; c += JUMP) { const ex = x - body[c].x, ey = y - body[c].y; if (ex * ex + ey * ey > lim) continue; for (let q = c; q < c + JUMP && q < body.length; q++) { const dx = x - body[q].x, dy = y - body[q].y, d = dx * dx + dy * dy; if (d < b) { b = d; bi = q; } } }
    const p = body[bi], s = (x - p.x) * p.nx + (y - p.y) * p.ny; dist[k] = b < .6 ? s : Math.sign(s) * Math.sqrt(b); near[k] = bi;
  }
  // Carved top: flat in the middle, falling away to the rim, then smoothed like a sanded surface.
  // Under the pickups and bridge some tops keep a level deck, as the real ones do.
  const deck = S.deck ? (d, k) => { const x = X0 + k % (NX + 1) * ST, y = Math.abs(Y0 + Math.floor(k / (NX + 1)) * ST); return Math.max(d, S.carve * (1 - ss(S.deck, S.deck + 2.6, y)) * ss(S.join, S.join + 3, x) * (1 - ss(43.5, 47.5, x)) * ss(RIM, 3, d)); } : d => d;
  let hgt = dist.map((d, k) => mix(EDGE, TOP, ss(RIM, S.carve, deck(d, k))));
  for (let n = 0; n < 14; n++) { const o = hgt.slice(); for (let j = 1; j < NY; j++) for (let i = 1; i < NX; i++) { const k = j * (NX + 1) + i; if (dist[k] > RIM + .15) o[k] = (hgt[k] * 2 + hgt[k - 1] + hgt[k + 1] + hgt[k - NX - 1] + hgt[k + NX + 1]) / 6; } hgt = o; }
  const at = (F, x, y) => { const a = cl((x - X0) / ST, 0, NX - .001), b = cl((y - Y0) / ST, 0, NY - .001), i = a | 0, j = b | 0, k = j * (NX + 1) + i; return mix(mix(F[k], F[k + 1], a - i), mix(F[k + NX + 1], F[k + NX + 2], a - i), b - j); };
  const topAt = (x, y) => at(hgt, x, y);
  // Book-matched maple under a colour that follows the edge: tones run from the rim to the middle.
  const [c0, c1, c2] = S.tones || [], [f0, f1] = S.flame || [];
  const flame = S.paint ? null : pixels(...S.tex.map(n => n / small), (u, w, c) => {
    const x = mix(X0, X1, u), y = mix(Y1, Y0, w), a = Math.abs(y), d = at(dist, x, y), t = ss(-.2, S.burst, d + noise(x * .5, y * .5) * .5);
    const wob = noise(x * .42, a * .3) * 7 + noise(x * 1.1 + 9, a * .75) * 2.2, s = .5 + .5 * Math.sin(x * 6.6 + a * .55 + wob), band = s * s * (3 - 2 * s), k = band * (.35 + .65 * noise(x * .8 + 4, a * .7)) + .2 * noise(x * 11, a * 1.3);
    const g = 1 + (noise(x * .9 + noise(x * 2, y * 3), y * 44) - .5) * .05, f = mix(f0, f1, cl(k)) * g;
    for (let i = 0; i < 3; i++) c[i] = Math.min(255, (t < .5 ? mix(c0[i], c1[i], t * 2) : mix(c1[i], c2[i], t * 2 - 1)) * f);
  });
  const coat = S.paint ? { color: C(S.paint) } : { map: flame };
  M.top = std({ ...coat, reflectivity: .08, roughness: .6, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .8 });
  M.top.uvAt = (x, y) => [(x - X0) / (X1 - X0), (y - Y0) / (Y1 - Y0)];
  if (S.paint) M.back = M.top;
  M.face = std({ ...coat, color: C(S.paint || '#d5dde6'), reflectivity: .08, roughness: .6, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .8 });
  /* ----- f-holes: a slot with round eyes, open to a dark inside ----- */
  function fhole([cx, cy, side, tilt]) {
    const mid = new T.CatmullRomCurve3([[-3.3, -.62], [-3.75, -.78], [-4.2, -.45], [-4.1, .06], [-3.3, .3], [-1.7, .17], [0, 0], [1.7, -.17], [3.3, -.3], [4.1, -.06], [4.2, .45], [3.75, .78], [3.3, .62]].map(p => new T.Vector3(p[0], p[1], 0)), false, 'centripetal'), n = 120, len = mid.getLength(), A = [], B = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = mid.getPointAt(u), t = mid.getTangentAt(u), s = Math.min(u, 1 - u) * len, eye = s < .76 ? Math.sqrt(Math.max(0, .38 ** 2 - (s - .38) ** 2)) : 0, w = Math.max(eye, s < .38 ? 0 : .19 + .14 * ss(1.2, 4, s));
      A.push([p.x - t.y * w, p.y + t.x * w]); if (i && i < n) B.push([p.x + t.y * w, p.y - t.x * w]);
    }
    const ct = Math.cos(tilt), st = Math.sin(tilt), all = [...A, ...B.reverse()].map(([x, y]) => new T.Vector3(cx + x * ct - y * st, side * (cy + x * st + y * ct), 0));
    const o = outline(even(all, 260)); o.x0 = Math.min(...o.map(p => p.x)) - .4; o.x1 = Math.max(...o.map(p => p.x)) + .4; o.y0 = Math.min(...o.map(p => p.y)) - .4; o.y1 = Math.max(...o.map(p => p.y)) + .4; return o;
  }
  function even(pts, n) { const c = new T.CurvePath(); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if (p.distanceTo(q) > 1e-5) c.add(new T.LineCurve3(p, q)); }); return Array.from({ length: n }, (_, i) => { const p = c.getPointAt(i / n); return V2(p.x, p.y); }); }
  // Signed distance to an opening (negative inside it) and its closest edge point.
  function toEdge(o, x, y) {
    let b = 1e9, p = null, inside = false;
    for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const a = o[i], c = o[j], d = (x - a.x) ** 2 + (y - a.y) ** 2; if (d < b) { b = d; p = a; } if (a.y > y !== c.y > y && x < (c.x - a.x) * (y - a.y) / (c.y - a.y) + a.x) inside = !inside; }
    return [inside ? -Math.sqrt(b) : Math.sqrt(b), p];
  }
  // The cut edge follows the arch; behind it the box opens out and goes down to the back.
  function lineHole(o) {
    const n = o.length, wall = (e0, z0, e1, z1, mat) => { const P = [], N = [], I = []; o.forEach(p => { const z = topAt(p.x, p.y); P.push(p.x - p.nx * e0, p.y - p.ny * e0, z + z0, p.x - p.nx * e1, p.y - p.ny * e1, z + z1); const flat = z0 === z1; for (let k = 0; k < 2; k++) N.push(flat ? 0 : p.nx, flat ? 0 : p.ny, flat ? 1 : 0); }); for (let i = 0; i < n; i++) { const a = i * 2, b = (i + 1) % n * 2; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); put(g, mat); };
    wall(.045, .006, -.012, .006, M.edge); wall(-.012, .006, 0, -.32, M.edge);
  }
  const planar = (g, f = M.top.uvAt) => { const p = g.attributes.position, U = []; for (let i = 0; i < p.count; i++) U.push(...f(p.getX(i), p.getY(i))); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return g; };
  {
    const P = [], N = [], I = [], e = .02, holes = (S.holes || []).map(fhole), open = holes.length ? new Float32Array(dist.length).fill(9) : null;
    for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) {
      let x = X0 + i * ST, y = Y0 + j * ST; const d = dist[k]; if (d < RIM) { const p = body[near[k]], s = RIM - d; x += p.nx * s; y += p.ny * s; }
      let zh = hgt[k]; for (const o of holes) { if (x < o.x0 || x > o.x1 || y < o.y0 || y > o.y1) continue; const [s, p] = toEdge(o, x, y); open[k] = s; if (s < 0) { x = p.x; y = p.y; zh = topAt(x, y); } }
      const h = .12, gx = (topAt(x + h, y) - topAt(x - h, y)) / (2 * h), gy = (topAt(x, y + h) - topAt(x, y - h)) / (2 * h), l = Math.hypot(gx, gy, 1), f = d < RIM + e ? 0 : 1;
      P.push(x, y, d < RIM + e ? EDGE : zh); N.push(-gx * f / l, -gy * f / l, f ? 1 / l : 1);
    }
    const ok = (...z) => z.some(m => dist[m] > RIM) && z.every(m => dist[m] > RIM - .3) && (!open || z.some(m => open[m] > 0));
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = NX + 1, a = j * q + i, b = a + 1, c = a + q, r = c + 1; if (ok(a, b, r)) I.push(a, b, r); if (ok(a, r, c)) I.push(a, r, c); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); put(planar(g), M.top);
if (S.bound) {                                                                                              // cream binding, seen from the front and the side
      const b = S.bound, r = .3, low = b > 1 ? BACK + .5 : BACK;
      put(sweep(body, [[RIM + .12, EDGE - .012], ...round(EDGE, RIM, 6), [0, EDGE - .42]]), M.cream); put(sweep(body, [[0, EDGE - .42], [0, low + (b > 1 ? 0 : r)], ...(b > 1 ? [] : round(0, r, 6).reverse().map(([a, z]) => [a, BACK - z]).slice(1))]), M.back);
      if (b > 1) put(sweep(body, [[0, low], ...round(0, .18, 6).reverse().map(([a, z]) => [a, BACK - z])]), M.cream);
      put(cap(body, b > 1 ? .18 : r, BACK, true), M.back); if (holes.length) { holes.forEach(lineHole); put(cap(body, .3, BACK + .3), M.inside); }
    } else {
    put(planar(sweep(body, [...(S.paint ? [[RIM + .12, EDGE - .012]] : []), ...round(EDGE, RIM, 9)])), M.top);
    put(sweep(body, [[0, EDGE - RIM], [0, EDGE - RIM - .3]]), S.paint ? M.back : M.maple); // natural edge binding
    put(sweep(body, [[0, EDGE - RIM - .3], [0, BACK + .5], ...round(0, .5, 8).reverse().map(([a, z]) => [a, BACK - z]).slice(1)]), M.back);
    put(cap(body, .5, BACK, true), M.back);
    }
  }

  /* ----- neck, 43 mm at the nut, C-shaped back ----- */
  const end = fx(S.frets) + .4;
  {
    const rings = [[-2.6, 1.5, -.98, .3], [-1.9, 1.5, -.82, .52], [-1.2, 1.46, -.66, .78], [-.5, 1.4, -.5, .98], [.3, half(.3), -.36, 1.02]]; for (let i = 1; i <= 14; i++) { const x = .3 + i * 2.05; rings.push([x, half(x), -.36, S.heel ? 1.02 + x * .004 + (S.BACK * -.62 - 1) * ss(S.heel - 2.4, S.heel + .6, x) : x > 25 ? 1.12 + (x - 25) * .22 : 1.02 + x * .004]); }
    const n = 26, P = [], I = [];
    rings.forEach(([x, w, z, d]) => { for (let i = 0; i <= n; i++) { const t = i / n * Math.PI, c = Math.cos(t), s = Math.sin(t); P.push(x, Math.sign(c) * Math.abs(c) ** .82 * w, z - s ** .92 * d); } });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const q = g.attributes.normal; if (q.getZ(Math.floor(n / 2) + 6 * (n + 1)) > 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } g.computeVertexNormals(); }
    put(g, M.maple); if (S.heel) put(rbox(end - 24.6, 2 * half(27) - .06, 1.3, .05), M.maple, (end + 24.5) / 2, 0, -1.03);   // the neck's tongue under the end of the fretboard
  }
  // Fretboard: 12 inch radius, bound edge, bead-topped frets.
  const R = 19, dome = y => -y * y / (2 * R);
  {
    const nx = 60, ny = 14, P = [], N = [], I = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = end * i / nx, y = (j / ny * 2 - 1) * (half(x) - .07); P.push(x, y, dome(y)); N.push(0, y / R, 1); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); put(g, M.board);
    const o = outline([V2(0, -half(0)), V2(end, -half(end)), V2(end, half(end)), V2(0, half(0))].flatMap((p, i, a) => { const q = a[(i + 1) % 4]; return Array.from({ length: 12 }, (_, k) => p.clone().lerp(q, k / 12)); }));
    put(sweep(o, [[.075, dome(half(12)) + .004], [.03, dome(half(12)) - .004], [0, dome(half(12)) - .04], [0, -.38]]), S.paint ? M.black : M.bone);
  }
  for (let f = 1; f <= S.frets; f++) {
    const x = fx(f), w = half(x) - .015, n = 12, pts = Array.from({ length: n + 1 }, (_, i) => { const y = (i / n * 2 - 1) * w; return v(x, y, dome(y) + .012 - (i % n === 0 ? .05 : 0)); });
    put(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, .062, 8), M.fret);
  }
  // Position marks: dots, blocks or trapezoids that follow the curve of the board.
  const slabInlay = (x, a, b, h) => { const n = 12, P = [], N = [], I = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, y = t * h, w = mix(a, b, i / n) / 2; P.push(x - w, y, dome(y) + .009, x + w, y, dome(y) + .009); N.push(0, y / R, 1, 0, y / R, 1); if (i < n) { const q = i * 2; I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); put(g, M.pearl); };
  const dot = new T.CylinderGeometry(.19, .19, .02, 28).rotateX(Math.PI / 2);
  [3, 5, 7, 9, 12, 15, 17, 19, 21, 24].filter(f => f <= S.frets).forEach(f => { const x = (fx(f) + fx(f - 1)) / 2, r = f > 17 ? .8 : 1, w = fx(f) - fx(f - 1); if (S.inlay) return slabInlay(x, w * S.inlay[0], w * S.inlay[1], half(x) * S.inlay[2]); (f % 12 === 0 ? [-1, 1] : [0]).forEach(k => { const y = k * ys(4, x) * .67; put(dot.clone().scale(r, r, 1), M.pearl, x, y, dome(y)); }); });
  put(rbox(.3, 2 * half(0) - .02, .56, .05), M.bone, -.15, 0, -.1);

  /* ----- headstock and tuners ----- */
  const H = HEADS[S.head];
  base = new T.Matrix4().makeRotationY(-H.tilt).setPosition(0, 0, -.3);
  const toHead = p => p.applyMatrix4(base);
  {
    const s = new T.Shape(); H.shape(s);
    const o = outline(s.getSpacedPoints(260).slice(0, 260)), hu = (x, y) => M.top.uvAt(39.5 + x * .85, y + 4.2);
    if (S.veneer) { put(sweep(o, round(0, .09, 5)), S.veneer > 1 ? M.cream : M.gloss); if (S.veneer > 1) put(cap(o, .06, -.004), M.cream); put(cap(o, S.veneer > 1 ? .15 : .09, 0), M.gloss); if (S.veneer > 1) put(cap(curve([[-5.1, 0], [-5.7, .42], [-6.5, 0], [-5.7, -.42]].flatMap((p, i, l) => { const q = l[(i + 1) % 4]; return [0, .25, .5, .75].map(t => [mix(p[0], q[0], t), mix(p[1], q[1], t)]); }), 60), 0, .006), M.shell); }
    else { put(planar(sweep(o, round(0, .09, 5)), hu), M.face); put(planar(cap(o, .09, 0), hu), M.face); }
    put(sweep(o, [[0, -.09], [0, -.84], [.03, -.9], [.09, -.93]]), M.maple); put(cap(o, .09, -.93, true), M.maple);
    // Truss rod cover
    if (H.cover !== false) { const t = curve([[-.62, 0], [-.66, -.5], [-1.2, -.46], [-2, -.26], [-2.45, 0], [-2, .26], [-1.2, .46], [-.66, .5]], 60); plate(t, S.veneer ? M.gloss : M.black, 0, .1, .04); screw(-.86, 0, .1, .07); screw(-2.15, 0, .1, .07); }
  }
  for (let s = 0; s < 6; s++) {
    const line = H.posts.length > 3, side = line || s < 3 ? -1 : 1, i = line || s < 3 ? s : 5 - s, [px, a, e] = H.posts[i], py = a * side, edge = e * side, plain = base, r = .013 + (5 - s) * .0055;
    put(lathe([[.4, 0], [.4, .045], [.36, .07], [.2, .07]], 36), M.nickel, px, py, 0);
    put(new T.CylinderGeometry(.31, .31, .13, 6).rotateX(Math.PI / 2), M.nickel, px, py, .12);
    put(lathe([[.2, 0], [.2, .4], [.155, .46], [.15, .6], [.2, .72], [.2, .98], [.17, 1.02], [0, 1.02]], 26), M.nickel, px, py, 0);
    put(new T.BoxGeometry(.05, .3, .02), M.slot, px, py, 1.022, [0, 0, .5 * side]);
    if (H.lean) base = base.clone().multiply(new T.Matrix4().makeTranslation(px, edge, 0)).multiply(new T.Matrix4().makeRotationZ(H.lean)).multiply(new T.Matrix4().makeTranslation(-px, -edge, 0));
    put(rbox(1.02, 1.1, .5, .12), M.nickel, px, edge - .22 * side, -1.2);
    put(rod(v(px, edge, -1.2), v(px, edge + .85 * side, -1.2), .1, 14), M.nickel); put(rod(v(px, edge + .3 * side, -1.2), v(px, edge + .48 * side, -1.2), .19, 18), M.nickel);
    pebble(outline(Array.from({ length: 56 }, (_, i) => { const t = i / 56 * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), y = Math.sign(q) * Math.abs(q) ** .72 * .42; return V2(Math.sign(c) * Math.abs(c) ** .72 * (.5 + y * side * .16), y); })), .32, .15).forEach(g => put(g, M[S.button] || M.nickel, px, edge + 1.12 * side, -1.2));
    base = plain; const mat = s < 3 ? M.wound : M.fret; for (let k = 0; k < 4; k++) put(new T.TorusGeometry(.155 + r, r, 6, 22), mat, px, py, .5 + k * r * 2.05);
    // String from the nut to its post
    const keep = base, a0 = v(-.28, ys(s, 0), ZS - .015), b0 = toHead(v(px, py - .17 * side, .52)); base = new T.Matrix4(); put(rod(a0, b0, r, 8), mat); put(rod(v(.02, ys(s, 0), ZS), a0, r, 8), mat); base = keep;
  }
  base = new T.Matrix4();

  /* ----- pickups ----- */
  const poles = (x, y0, top, bar) => { for (let i = 0; i < 6; i++) { const y = ys(i, x) * .98, u = x + y0; put(lathe([[.13, -.02], [.13, .015], [.1, .035], [0, .04]], 20), M.nickel, u, y, top); if (bar) put(new T.BoxGeometry(.21, .035, .008), M.slot, u, y, top + .041, [0, 0, i * 1.3]); } };
  S.pickups.forEach(([x, type], b) => {
    const z = topAt(x, 0), top = -.1 + (b ? .03 : 0);
    // Uncovered coils sitting straight in the body.
    if (type) {
      const w = type === 'single' ? 1.25 : 2.5; plate(rrect(w + .16, 4.75, type === 'single' ? .7 : .2), M.slot, z - .1, z + .012, .01, [x, 0]);
      (type === 'single' ? [0] : [-.58, .58]).forEach((u, i) => { plate(rrect(type === 'single' ? 1.05 : 1.08, 4.35, .5), M.black, z - .1, top, .08, [x + u, 0]); poles(x, u, top, i || type === 'single'); });
      [-1, 1].forEach(j => { plate(rrect(.8, .55, .2), M.nickel, z - .05, z + .06, .03, [x, j * 2.6]); screw(x, j * 2.66, z + .06, .1); }); return;
    }
    const ring = M[S.ring] || M.black, o = rrect(2.95, 5.1, .22), hole = rrect(2.4, 4.42, .16);
    put(sweep(o, [...round(z + .22, .07), [0, z - (S.ring ? .9 : .3)]]), ring, x);
    const s = new T.Shape(o.map(p => V2(p.x + p.nx * .07, p.y + p.ny * .07))); s.holes.push(new T.Path(hole.map(p => V2(p.x, p.y)))); put(new T.ShapeGeometry(s), ring, x, 0, z + .22);
    put(rbox(2.26, 4.28, .8, .14, 6), M.cover, x, 0, top - .4);
    poles(x, b ? .55 : -.55, top, true);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => screw(x + i * 1.24, j * 2.36, z + .2, .085)); [-1, 1].forEach(j => screw(x, j * 2.36, z + .2, .1));
  });

  /* ----- bridge ----- */
  if (S.bridge !== 'tom') {
    const trem = S.bridge === 'trem', z = trem ? -.62 : topAt(41, 0), o = rrect(3, 5.15, .2); if (trem) plate(rrect(3.5, 5.75, .3), M.slot, topAt(41, 0) - .1, topAt(41, 0) + .012, .01, [41.1, 0]); plate(o, M.nickel, z - .1, z + .13, .05, [40.95, 0]);
    put(rbox(.2, 5.15, .62, .06), M.nickel, 42.35, 0, z + .33);
    for (let s = 0; s < 6; s++) {
      const y = ys(s, L), r = .013 + (5 - s) * .0055, h = ZS - r;
      put(rbox(1.25, .59, .16, .05), M.cover, 40.42, y, h - .3); put(rbox(.34, .59, .42, .07), M.cover, 39.98, y, h - .2);
      put(new T.CylinderGeometry(.13, .13, .34, 18), M.nickel, L, y, h - .13);
      [-.2, .2].forEach(k => { put(new T.CylinderGeometry(.055, .055, .5, 12).rotateX(Math.PI / 2), M.black, 40.28, y + k, h - .3); put(new T.CylinderGeometry(.03, .03, .01, 6).rotateX(Math.PI / 2), M.slot, 40.28, y + k, h - .046); });
      put(rod(v(41, y, h - .3), v(42.3, y, h - .3), .06), M.nickel); for (let k = 0; k < 9; k++) put(new T.TorusGeometry(.085, .016, 5, 12).rotateY(Math.PI / 2), M.nickel, 41.12 + k * .125, y, h - .3);
      put(lathe([[.13, 0], [.13, .1], [.09, .14], [0, .14]], 16).rotateY(Math.PI / 2), M.nickel, 42.44, y, h - .3);
      put(rod(v(L, y, ZS), v(41.02, y, z + .1), r, 8), s < 3 ? M.wound : M.fret); put(lathe([[.13, 0], [.13, .02], [.07, .03]], 16), M.slot, 41.04, y, z + .13);
    }
    if (trem) tremolo(z); else [[42.05, 2.2], [42.05, -2.2], [42.05, 0]].forEach(([x, y]) => screw(x, y, z + .13, .1));
  }
  // Two pivot studs, and an arm that leaves its collar upright, bends, and rests clear of the strings on the treble side.
  function tremolo(z) {
    [-2.3, 2.3].forEach(y => { put(lathe([[.34, -.5], [.34, .16], [.3, .22], [0, .22]], 30), M.nickel, 39.42, y, z + .06); put(new T.CylinderGeometry(.13, .13, .02, 6).rotateX(Math.PI / 2), M.slot, 39.42, y, z + .285); });
    const x = 41.35, y = 2.28; put(lathe([[.27, 0], [.27, .42], [.22, .5], [.12, .5]], 28), M.nickel, x, y, z + .1);
    const arm = new T.CatmullRomCurve3([[x, y, z + .4], [x, y, z + .95], [x - .12, y + .08, z + 1.4], [x - .6, y + .36, z + 1.68], [x - 1.6, y + .92, z + 1.78], [x - 3.8, y + 2.12, z + 1.8], [x - 6, y + 3.3, z + 1.86], [x - 7.9, y + 4.3, z + 2.05]].map(p => v(...p)), false, 'centripetal');
    put(new T.TubeGeometry(arm, 90, .135, 14), M.nickel);
    const e = arm.getPointAt(1), t = arm.getTangentAt(1), tip = lathe([[.13, -.1], [.2, -.02], [.23, .2], [.24, .8], [.2, 1.05], [.1, 1.16], [0, 1.18]], 24); tip.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 0, 1), t))); put(tip, M.black, e.x, e.y, e.z);
  }
  // A bar of six saddles on two thumbwheels, and a stud tailpiece behind it.
  if (S.bridge === 'tom') {
    const zb = topAt(L, 0), zt = topAt(42.9, 0), tz = zt + .52;
    plate(rrect(.96, 5.7, .46), M.nickel, zb + .22, ZS - .24, .1, [L, 0]);
    [-2.42, 2.42].forEach(y => { put(lathe([[.13, -.2], [.13, .1], [.36, .1], [.38, .13], [.38, .19], [.36, .22], [0, .22]], 30), M.nickel, L, y, zb); put(lathe([[.2, 0], [.2, .03], [.15, .06], [0, .06]], 24), M.nickel, L, y, ZS - .24); put(new T.BoxGeometry(.3, .05, .01), M.slot, L, y, ZS - .176, [0, 0, .5 + y]); });
    for (let s = 0; s < 6; s++) {
      const y = ys(s, L), r = .013 + (5 - s) * .0055, h = ZS - r, mat = s < 3 ? M.wound : M.fret;
      const sad = new T.Shape(); sad.moveTo(-.3, -.3); sad.lineTo(.3, -.3); sad.lineTo(.3, -.13); sad.lineTo(.04, 0); sad.lineTo(-.04, 0); sad.lineTo(-.3, -.13); sad.closePath();
      put(new T.ExtrudeGeometry(sad, { depth: .36, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }).translate(0, 0, -.18).rotateX(Math.PI / 2), M.cover, L, y, h);
      put(lathe([[.1, 0], [.1, .05], [.07, .08], [0, .08]], 16).rotateY(-Math.PI / 2), M.nickel, L - .47, y, ZS - .42);
      put(rod(v(L, y, ZS), v(42.6, y, tz + .06), r, 8), mat); put(new T.CylinderGeometry(.11, .11, .02, 16).rotateZ(Math.PI / 2), M.slot, 42.405, y, tz + .06);
    }
    put(rbox(1, 5.5, .56, .26, 6), M.nickel, 42.9, 0, tz); 
    [-2.68, 2.68].forEach(y => { plate(rrect(1, .98, .48), M.nickel, tz - .2, tz + .2, .1, [42.9, y]); put(lathe([[.36, -.7], [.36, .3], [.32, .36], [0, .38]], 32), M.nickel, 42.9, y, tz); put(new T.BoxGeometry(.66, .09, .012), M.slot, 42.9, y, tz + .378, [0, 0, .3 + y]); });
  }

  /* ----- controls ----- */
  const knob = (() => { const g = lathe([[.5, 0], [.54, .03], [.54, .1], [.5, .12], [.49, .84], [.45, .91], [.3, .955], [0, .97]], 96), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), r = Math.hypot(p.getX(i), p.getY(i)); if (r > .47 && z > .11 && z < .86) { const k = Math.round(Math.atan2(p.getY(i), p.getX(i)) / (Math.PI / 48)) % 2 ? .966 : 1.012; p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); } } g.computeVertexNormals(); return g; })();
  const slope = (x, y) => [Math.atan((topAt(x, y + .3) - topAt(x, y - .3)) / .6), -Math.atan((topAt(x + .3, y) - topAt(x - .3, y)) / .6), 0];
  // Wide-skirted knobs with a metal cap, for the two older designs.
  const skirt = lathe([[.72, .03], [.74, .08], [.72, .2], [.6, .42], [.54, .5], [.52, .92], [.48, .98], [.4, 1]], 48), capTop = lathe([[.41, 1], [.4, .985], [.05, .97], [0, .97]], 36), washer = lathe([[.3, 0], [.3, .03], [0, .03]], 24);
  const toggle = (x, y, mat, lean, plate) => { const z = topAt(x, y); if (plate) put(lathe([[.98, -.05], [.98, .035], [.94, .06], [.3, .06]], 48), mat, x, y, z + .02, slope(x, y)); put(lathe([[.42, -.05], [.42, .05], [.38, .08], [.2, .08], [.2, .22], [.13, .24], [0, .24]], 36), M.nickel, x, y, z + (plate ? .06 : 0)); put(rod(v(x, y, z + .2), v(x - .16 * lean, y + .1, z + .72), .06), M.nickel); put(new T.SphereGeometry(.17, 22, 16).scale(1, 1, 1.45), mat, x - .2 * lean, y + .125, z + .84); };
  S.knobs.forEach(([x, y]) => { const z = topAt(x, y) - .01; if (S.knob) { const q = slope(x, y); put(skirt, M[S.knob], x, y, z, q); put(capTop, M.nickel, x, y, z, q); put(washer, M.nickel, x, y, z, q); return; } const gx = (topAt(x + .3, y) - topAt(x - .3, y)) / .6, gy = (topAt(x, y + .3) - topAt(x, y - .3)) / .6; put(knob, M.nickel, x, y, z, [Math.atan(gy), -Math.atan(gx), 0]); put(new T.BoxGeometry(.3, .045, .012), M.slot, x - .25, y, z + .955); });
  if (S.toggle) toggle(...S.toggle.slice(0, 2), M[S.toggle[2]], 1, S.toggle[3]);
  else if (S.blade) { const [x, y, a] = S.blade, z = topAt(x, y), q = [0, 0, a]; plate(rrect(2.5, .5, .2).map(p => { const c = Math.cos(a), s = Math.sin(a); return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, nx: p.nx * c - p.ny * s, ny: p.nx * s + p.ny * c }; }), M.slot, z - .1, z + .015, .01, [x, y]); [-1.05, 1.05].forEach(k => screw(x + k * Math.cos(a), y + k * Math.sin(a), z + .015, .1)); put(rbox(.2, .12, .7, .04), M.nickel, x + .35, y + .35 * Math.tan(a), z + .3, [0, .25, a]); put(rbox(.5, .3, .42, .12), M.black, x + .46, y + .46 * Math.tan(a), z + .72, [0, .25, a]); }
  else { const x = 40.1, y = 6.55, z = topAt(x, y); put(lathe([[.42, -.05], [.42, .05], [.38, .08], [.2, .08], [.2, .22], [.13, .24], [0, .24]], 36), M.nickel, x, y, z); put(rod(v(x, y, z + .2), v(x - .16, y + .1, z + .72), .06), M.nickel); put(new T.SphereGeometry(.17, 22, 16).scale(1, 1, 1.45), M.bone, x - .2, y + .125, z + .84); }
  const strap = lathe([[.16, 0], [.16, .3], [.36, .42], [.38, .5], [.3, .55], [0, .56]], 28);
  // Raised pickguard, held off the top.
  if (S.guard) { const o = curve(S.guard.pts, 160), z = S.guard.z; plate(o, M[S.guard.mat], z - .1, z, .03); if (S.guard.edge) { put(sweep(o, [[-.05, z - .02], [-.05, z - .1]]), M.cream); put(cap(o, -.05, z - .02), M.cream); } S.guard.screws.forEach(([x, y]) => screw(x, y, z, .1)); }
  const button = (x, y) => { const p = body.reduce((a, b) => Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a), q = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 0, 1), v(-p.nx, -p.ny, 0))); return [q, p]; };
  if (S.straps) { S.straps.forEach(at => { const [q, p] = button(...at); put(strap.clone().applyMatrix4(q), M.nickel, p.x, p.y, (EDGE + BACK) / 2); }); const [q, p] = button(...S.jack); if (S.jackTop) put(lathe([[.5, 0], [.5, .06], [.36, .12], [.34, .2], [.2, .2], [.2, .02], [0, .02]], 32), M.nickel, S.jack[0], S.jack[1], topAt(...S.jack), slope(...S.jack)); else put(strap.clone().scale(1.15, 1.15, .28).applyMatrix4(q), M.nickel, p.x, p.y, (EDGE + BACK) / 2); return done(); }
  put(strap, M.nickel, 20.62, -7.5, -2.1, [0, -Math.PI / 2, 0]); put(strap, M.nickel, 49.18, -.6, -2.1, [0, Math.PI / 2, 0]);
  put(strap.clone().scale(1.15, 1.15, .28), M.nickel, 46.9, 7.55, -2.1, [-Math.PI / 2, .55, 0]);
  return done();
  function done() {
    finish();
    return { ready: paintAll(), group: model, end, frets: S.frets, zoom: S.zoom || 1, dispose() { rig.remove(model); model.children.forEach(m => m.geometry.dispose()); Object.values(M).forEach(m => m && m.dispose()); used.forEach(t => t.dispose()); } };
  }
}
