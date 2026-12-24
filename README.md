# Fretboard Trainer

Learn the whole guitar neck with short lessons on a 3D guitar you can turn. Made for beginner and intermediate players. It's one free file that opens in your browser, with no install, no account and no ads.

![The home page, with a blue electric guitar and a button for today's practice](docs/home.png)

## What it does

**Learn**

- **67 short lessons**, from your first notes to solos that connect the whole neck.
- **CAGED, step by step.** See how five open chord shapes cover every fret.
- **See the hand play.** In ten technique lessons, such as slides and bends, a 3D hand shows which finger to use.
- **Scales, chords, intervals, keys and modes**, shown on the neck.

![The open A chord shown on the 3D neck](docs/caged.png)

**Practise**

- **A 10-minute practice** picked for you each day.
- **Quizzes and Echo**, where you hear a phrase and play it back.
- **Backing tracks** to play over.
- **Your own songs.** Open a Guitar Pro file and play along.
- **Use your real guitar.** The app listens and waits for each note.
- **Tuner and metronome** on every page.

**Keep going**

- Earn XP, levels and quests. Miss a day and you lose nothing.

## Use it

**[Open Fretboard Trainer](https://kauyoung.github.io/fretboard-trainer/)** in your browser. There is nothing to install.

Or keep your own copy:

1. Download [`fretboard-trainer.html`](fretboard-trainer.html) with the **Download raw file** button on its page.
2. Open it in your browser.

Stay online for the 3D guitar, song files and recorded backing tracks. Without a connection, you get a flat neck and built-in sounds.

Playing a song along with a YouTube video works on the website only, not from a downloaded file.

The website and a downloaded file each keep their own progress.

## Privacy

Your progress is saved only in your browser. The microphone turns on only when you ask for it, and nothing it hears is recorded or sent.

## Change it

It's plain HTML, CSS and JavaScript. Edit the source files, then run `python build.py` to pack them into `fretboard-trainer.html`. Don't edit that file by hand.

Changes on `main` go to the website by themselves, through `.github/workflows/pages.yml`.

`hand-test/` is where the 3D hand is made and tried out. Open `hand-test.html` to see it play. The app uses its `hand.js` and hand model, so run both `python build.py` and `python hand-test/build.py` after changing them.

## Credits

- 3D: [three.js](https://threejs.org)
- Reading Guitar Pro files: [alphaTab](https://alphatab.net)
- Recorded drums: [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums)
- Recorded instruments: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) by Nicholaus P. Brosowsky, samples under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Hand model: WebXR Input Profiles, under its own [MIT licence](hand-test/left-hand.LICENSE.md)

## Licence

[MIT](LICENSE)
