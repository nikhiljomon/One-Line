# Draw With One Line

A local two-player pass-and-play drawing game. One player draws a secret word in a single unbroken stroke, and the other gets three guesses to name it.

## Run locally

Because the game uses ES modules, serve the folder over HTTP rather than opening `index.html` directly from `file://`.

With Python:

```bash
python -m http.server 8080
```

With Node:

```bash
npx --yes serve .
```

Then open the printed `http://localhost:...` address in your browser.

## Deploy to GitHub Pages

1. Push these files to a GitHub repository.
2. Open **Settings → Pages**.
3. Set the source to your main branch and root folder (`/`), then save.

No build step or dependencies are required.

## How to play

1. Enter both player names and pick a difficulty (Mixed, Easy, Medium, or Hard).
2. Pass the device to the drawer. Hold the **Hold to reveal word** button (or hold `Space`/`Enter`) to peek at the secret word.
3. Draw the word in one stroke before the 60-second timer ends. Lifting your finger or mouse locks the line. Strokes shorter than 30px count as accidental taps and let you try again.
4. Pass the device to the guesser. Watch the animated replay and enter up to three guesses (case and extra spaces are ignored). The guesser can ask for up to 2 redraws per round; each redraw reduces only the guesser's points for that round by 25% (minimum 1 point on a correct guess), and used guesses still count.
5. Use the small **Pause** and **Finish** buttons in the header to pause (stops the timer and hides the word/canvas; also pauses automatically if the tab is hidden) or end the game and see final scores and the winner.
6. Completed rounds are saved as stroke points in `localStorage` and appear in the **Gallery** on the home screen (latest 50 drawings). Tap any card to open a larger replay view. Starting a new game resets scores and rounds while keeping the gallery.

## Scoring

| Difficulty | 1st guess (Guesser / Drawer) | 2nd guess | 3rd guess |
| --- | --- | --- | --- |
| Easy | 60 / 30 | 40 / 20 | 20 / 10 |
| Medium | 120 / 60 | 80 / 40 | 40 / 20 |
| Hard | 180 / 90 | 120 / 60 | 60 / 30 |
