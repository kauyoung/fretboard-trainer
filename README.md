# Fretboard Trainer

Learn the whole guitar neck with short lessons on a 3D guitar you can turn. Made for beginner and intermediate players. It's one free file that opens in your browser, with no install, no account and no ads.

![The home page, with a blue electric guitar and a button for today's practice](docs/home.png)

## What it does

**Learn**

- **67 short lessons**, from your first notes to solos that connect the whole neck.
- **CAGED, step by step.** See how five open chord shapes cover every fret.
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

1. Download [`fretboard-trainer.html`](fretboard-trainer.html) with the **Download raw file** button on its page.
2. Open it in your browser.

Stay online for the 3D guitar, song files and recorded backing tracks. Without a connection, you get a flat neck and built-in sounds.

Playing a song along with a YouTube video needs the app to be on a website. It doesn't work from a downloaded file.

## Privacy

Your progress is saved only in your browser. The microphone turns on only when you ask for it, and nothing it hears is recorded or sent.

## Change it

It's plain HTML, CSS and JavaScript. Edit the source files, then run `python build.py` to pack them into `fretboard-trainer.html`. Don't edit that file by hand.

`hand-test/` is an experiment: a 3D hand that plays licks on the neck. Open `hand-test.html` to try it.

## Credits

- 3D: [three.js](https://threejs.org)
- Reading Guitar Pro files: [alphaTab](https://alphatab.net)
- Recorded drums: [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) by Versilian Studios and Karoryfer Samples, under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
- Recorded bass, piano and organ: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), edited and packaged by Nicholaus P. Brosowsky, samples under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). It lists the original recordings as Karoryfer Samples (bass) and [VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/) (piano and organ). The app trims them, evens out their volume and shifts their pitch.
- Hand model in `hand-test/`: WebXR Input Profiles, under its own [MIT licence](hand-test/left-hand.LICENSE.md)

## Licence

The app's own code is under the [MIT licence](LICENSE). The recorded sounds are not in this repository. The app loads them from the projects above when a backing track plays, and they keep their own licences.
