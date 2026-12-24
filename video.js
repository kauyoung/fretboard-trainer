// A YouTube video as the backing for a song. YouTube's own player does all the playing, and the tab follows its clock.
const ytId = s => ((s = String(s).trim()).match(/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})(?![\w-])/) || s.match(/^([\w-]{11})$/) || [])[1] || '';

// Points pair a time in the tab with a time in the video: [[tab, video], ...]. Between two points the tab stretches to fit.
function lineUp(pts) {
  const a = pts[0], z = pts[pts.length - 1], k = z[0] - a[0] >= 40 ? (z[1] - a[1]) / (z[0] - a[0]) : 1;
  const conv = (i, j, out) => x => {
    if (x <= a[i]) return a[j] + (x - a[i]) * out; if (x >= z[i]) return z[j] + (x - z[i]) * out;
    let m = 1; while (pts[m][i] < x) m++; const p = pts[m - 1], q = pts[m]; return p[j] + (x - p[i]) * (q[j] - p[j]) / (q[i] - p[i]);
  };
  return { video: conv(0, 1, k), song: conv(1, 0, 1 / k) };
}
// A new point replaces close ones, and any it cannot agree with.
const addPoint = (pts, t, v) => [...pts.filter(p => { const r = (p[1] - v) / (p[0] - t); return Math.abs(p[0] - t) >= 8 && r > .7 && r < 1.4; }), [t, v]].sort((a, b) => a[0] - b[0]);

let ytLoad = null;
const loadYT = () => ytLoad ||= new Promise((ok, no) => {
  if (window.YT?.Player) return ok(window.YT);
  window.onYouTubeIframeAPIReady = () => ok(window.YT);
  const s = document.createElement('script'), fail = () => { ytLoad = null; s.remove(); no(new Error('YouTube could not load. Check your internet connection and try again.')); };
  s.src = 'https://www.youtube.com/iframe_api'; s.onerror = fail; document.head.append(s); setTimeout(() => window.YT?.Player || fail(), 15000);
});
const YTERR = { 2: 'That link does not lead to a video.', 100: 'That video was removed or is private.', 101: 'The owner of that video only lets it play on YouTube. Try another one.', 153: 'YouTube needs this app to be opened from a website.' };
YTERR[150] = YTERR[101];

// The video's time arrives in small jumps, so a steady clock runs between them and is pulled gently into line.
function makeVideo(box, { onState, onError, onRate }) {
  let yt = null, id = '', st = -1, rate = 1, at = 0, t0 = 0, raw = -1, hold = null, held = 0, want = 1;
  const V = { now: () => (st === 1 && hold === null ? at + (performance.now() - t0) / 1000 * rate : at), running: () => st === 1 };
  const set = v => { at = v; t0 = performance.now(); };
  setInterval(() => {
    if (st !== 1 || !yt?.getCurrentTime) return; const v = yt.getCurrentTime(); if (v === raw) return; raw = v;
    if (hold !== null) { if (Math.abs(v - hold) > 1.5 && performance.now() - held < 4000) return; hold = null; return set(v); }
    const n = V.now(), e = v - n; set(Math.abs(e) > .3 ? v : n + e * .08);
  }, 25);
  V.load = async v => {
    if (v === id || ytId(v) !== v) return; id = v; st = -1; hold = null; set(0);
    try {
      const YT = await loadYT(); if (id !== v) return;
      if (yt) return void (yt.cueVideoById && yt.cueVideoById(v));
      // Our own frame, with only the permissions a video needs, and an address made here from a checked id.
      const el = Object.assign(document.createElement('iframe'), { title: 'YouTube video', allow: 'autoplay; encrypted-media; fullscreen', referrerPolicy: 'strict-origin-when-cross-origin', src: `https://www.youtube-nocookie.com/embed/${v}?enablejsapi=1&playsinline=1&rel=0&origin=${encodeURIComponent(location.origin)}` });
      el.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-presentation'); box.replaceChildren(el);
      yt = new YT.Player(el, { host: 'https://www.youtube-nocookie.com', events: {
        onReady: () => { if (id !== v) yt.cueVideoById(id); yt.setPlaybackRate(want); },
        onStateChange: e => { const n = V.now(); st = e.data; set(st === 1 && hold === null ? yt.getCurrentTime() : n); if (st === 1) yt.setPlaybackRate(want); onState(st); },
        onPlaybackRateChange: e => { const n = V.now(); rate = e.data; set(n); onRate(rate); },
        onError: e => { id = ''; onError(YTERR[e.data] || 'That video could not play. Try another one.', e.data); } } });
    } catch (e) { id = ''; onError(e.message, 0); }
  };
  V.play = () => yt?.playVideo?.();
  V.pause = () => { if (st === 1 || st === 3) yt?.pauseVideo?.(); };
  V.seek = v => { v = Math.max(0, v); set(v); hold = v; held = performance.now(); raw = yt?.getCurrentTime?.() ?? -1; yt?.seekTo?.(v, true); };
  V.rate = r => { want = r; yt?.setPlaybackRate?.(r); };
  return V;
}
