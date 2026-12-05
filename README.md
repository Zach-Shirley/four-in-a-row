# Four in a Row

**Status: Finished (v1.1, December 2026).** Playable on desktop and phones, installable, plays offline.

A connect-four style game. Take turns dropping discs into a 7×6 grid, and be first to line up four. Play the computer on Easy, Medium or Hard, or a friend on the same screen.

**Play:** https://zach-shirley.github.io/four-in-a-row/

![Four in a Row: a blue grid with red ringed discs and gold discs, and a gold disc waiting above a column](docs/screenshot.png)

## How to play

- Take turns dropping a disc into one of the 7 columns. It falls to the lowest empty space.
- Get four of your discs in a line: across, up and down, or diagonally. If the grid fills first, it's a draw.
- Click or tap a column to drop. Keyboard: **← →** pick a column (or press **1**–**7**), and **Space**, **Enter** or **↓** drops.
- You're the red discs, which have a ring so they're easy to tell apart. The first move swaps each game.
- Against the computer, **Undo** (or Z) takes back your last move. Esc or P pauses. After a game, "Look at the board" shows the winning line.
- Wins, losses and draws, plus your best winning run, are saved for each level.

## Run it locally

```
npm install
npm run dev        # http://127.0.0.1:5661
npm test
npm run build      # base "/"
BASE_PATH=/play/four-in-a-row/ npm run build   # or: npx vite build --base=/play/four-in-a-row/
```

On Git Bash for Windows, set `MSYS_NO_PATHCONV=1` before passing `BASE_PATH`. When previewing a base-path build, pass the same `BASE_PATH` to `vite preview`.

## How it works

Vite and TypeScript with no runtime dependencies, drawn on a 2D canvas.

- `src/engine.ts` holds the rules (dropping, win lines, draws, undo) and the computer player.
  - The computer uses minimax search with alpha-beta pruning. It looks ahead 2 moves on Easy, 4 on Medium and 7 on Hard, trying middle columns first.
  - Positions are scored by counting open lines of two and three, plus discs in the centre column.
  - On Easy, about a third of its moves are random, but it never misses a win that's right there.
- `src/main.ts` draws the grid, with discs that fall and bounce, and handles turns, undo, saving and a demo game behind the menu.

All music and sound effects are synthesised in code with Web Audio (`src/audio.ts`): an easy-going original tune in D minor with soft electric-piano chords and a walking bass, plus disc clunks and win and lose jingles. The live site is built and published to GitHub Pages by `.github/workflows/pages.yml` (tests, then a build with base path `/four-in-a-row/`). `build/pwa-plugin.ts` writes a service worker that precaches the build relative to its own scope.

## Verification

- `npm test` (7 tests):
  - discs stack, and a full column refuses more;
  - wins across, up and down, and on both diagonals;
  - undo;
  - a full board with no line is a draw;
  - the computer takes a win and blocks a loss;
  - Hard beats Easy in 12 of 12 seeded games, and Medium beats Easy in at least 5 of 6;
  - Hard picks a move in under 1.5 s on an empty board.
- Headless Chromium (Playwright):
  - how-to, menu with its demo game, and play at 1280×720, 390×844 and 844×390;
  - a keyboard move and undo;
  - a full win against Easy with real mouse clicks, with the record saved;
  - "Look at the board" and Enter for a new game, where the computer starts the second game;
  - pause holds the computer's move, and Space doesn't unpause;
  - a two-player game by touch;
  - the service worker registers;
  - no console errors.
- A separate AI play-test of the live game played Easy and Hard and two-player games on a phone, and checked undo, pause and the end screen. It found no crashes, double moves or moves during pause. Fixed in v1.1: in two-player games, a tap made while the last disc is still falling is now remembered and played when it lands (it used to be dropped), and the board keeps a margin on narrow phones.
- Not tested: real phones, how the music sounds on phone speakers, and a draw in real play.

## Known limitations

- Hard looks 7 moves ahead but isn't perfect: a strong player can beat it.
- Two-player mode is on one screen only (no online play).

## Story

Part of Foundry's Arcade Classics set: quick, original takes on well-known genres for the Foundry Arcade, a hub of browser games aimed at roughly 11 to 13 year olds. Four-in-a-row games are a familiar genre. This game's own pieces are the three computer levels, the ringed discs for telling colours apart, the look-at-the-board view and the music.

## AI assistance and Zach's role

Claude Code (Anthropic) wrote the code, art, computer player, synthesised audio and tests. Zach Shirley chose to build a quick set of original genre games for his arcade, set the rules for originality and publication, and owns the project.

## Attribution

- No third-party assets. Fonts come from the visitor's own system.

## License

All rights reserved; source is public to read.
