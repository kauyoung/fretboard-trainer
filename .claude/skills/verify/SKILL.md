---
name: verify
description: Check that Fretboard Trainer still works after a change. Use after changing any of the app's scripts, index.html, build.py or hand-test, before committing, and before sending fretboard-trainer.html to the user. Not for edits to notes only.
---

Keep usage low: make all the edits first, then do this once.

## 1. Quick check (a few seconds)

```bash
python .claude/skills/verify/check.py
```

It checks every script for syntax errors, rebuilds `fretboard-trainer.html` and `hand-test.html`, and looks for personal details, keys and em dashes that should not be there.

## 2. Open every page

Start `guitar` from `.claude/launch.json` in the built-in browser and use `http://127.0.0.1:<port>/fretboard-trainer.html`, with the port it reports (8732, or another if that is taken). Never use `localhost:8732`: that is the user's own tab, with their progress. Open the built file, not `index.html`, so the security policy is tested too.

Run this in the page. `bad` should be empty. A new main page must be added to `pages` (the list is `VIEWS` in `app.js`):

```js
const bad = [], h1 = () => document.getElementById('title').textContent, at = () => location.hash;
addEventListener('error', e => bad.push(at() + ': ' + e.message));
const warn = console.warn; console.warn = (...a) => { bad.push(at() + ': ' + a.join(' ')); warn(...a); };
location.hash = 'learn'; await new Promise(r => setTimeout(r, 300)); const home = h1();
const pages = ['caged', 'songs', 'scales', 'chords', 'intervals', 'keys', 'modes', 'build', 'practice', ...LESSONS.map(l => 'lesson/' + l.id)];
for (const v of pages) {
  location.hash = v; await new Promise(r => setTimeout(r, 60));
  if (h1() === home) bad.push(v + ': did not open');
}
console.warn = warn; location.hash = 'learn'; ({ opened: pages.length, bad })
```

Then read the console for errors. "Settings were reset" means a page crashed and was rescued: treat it as a bug.

## 3. Try what changed

Use the changed part as a player would, at 390 x 844 and at full width, in light and dark if it can be seen. One screenshot at the end is enough. Also check whichever of these the change could affect ("Easy to break" in `CLAUDE.md`):

- **Sound or playing:** it starts, stops, and stops when the page changes.
- **Tuner or "Use my guitar":** the microphone is off after closing.
- **Saved settings:** a new one is declared in `S` and survives a reload.
- **The neck:** a one-finger drag slides, up and down scrolls the page, and it still fits on a phone.
- **`hand-test/`:** open `hand-test.html`, play one piece, and check the hand is perfectly still when stopped.

## Report

Say in plain words what was checked and what was not. How it sounds, how it feels, a real guitar and a real phone always need a person.
