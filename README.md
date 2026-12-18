# Ember Lanes

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/eason60547-prog/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/eason60547-prog/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A lane duel of fire, tide, thorn and star. You are the Lantern, facing
**Warden Vex** across three lanes — Ash, Tide and Thorn. Play creatures into
the lanes, cast spells, then end your turn and watch your ready creatures
strike down their lane. Reduce the Warden to zero life before she does the
same to you.

Built for the make.fun **best-card-game-20261218-0000** bounty. Everything is
original: the factions, card names, art (inline SVG), sounds (WebAudio
synth, no audio files) and rules were written for this entry.

## How to play

- **Energy** grows by 1 each round (3, 4, 5 … up to 8) and refills; both
  duelists draw a card each round. Cards cost the gold number in the corner.
- **Creatures** enter an empty lane on your side. Most wake next round;
  **Swift** creatures attack the round they arrive.
- **End turn** and your ready creatures attack: a blocked creature fights
  the blocker (who strikes back), an open lane hits Warden Vex herself.
- Keywords: **Trample** spills excess damage onto the duelist, **Venom**
  destroys any creature it wounds, **Shield** ignores the first damage.
- Four factions, four plans: Ember races, Tide draws and mends, Thorn
  answers giants with venom, Star buffs and shields.
- Warden Vex reads the board — she blocks your biggest ready attacker, saves
  removal for real threats and burns you when you are low. Three
  difficulties: Novice, Adept, Master.
- An empty deck burns: fatigue damage grows with every draw, so duels end.

### Controls

- Mouse: click a card, then a lane or a glowing target; click **End turn**.
- Keyboard: `1`–`7` pick a card, `Q`/`W`/`E` choose a lane, `Enter` ends
  the turn, `Esc` cancels, `H` rules, `M` sound, `R` restart.

## Run it

No build step, no network. Serve the `game/` folder with any static server:

```sh
node serve.ts            # http://localhost:8080
```

Hand the entry in (copies `game/` + `screenshots/` and writes
`dossier.json` with the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the table shell
- `game/css/table.css` — felt, cards, overlays, animations
- `game/js/cards.js` — the original 24-card pool and deck recipe
- `game/js/state.js` — match state and rules (DOM-free)
- `game/js/ai.js` — Warden Vex's lane-reading opponent logic
- `game/js/render.js` — DOM rendering, card faces, title/win/loss screens
- `game/js/audio.js` — WebAudio sound effects, no files
- `game/js/main.js` — boot, mouse/keyboard input, turn flow
- `main.ts` — make.fun hand-in program; `vendor/makefun-game.ts` is the kit's
- `screenshots/` — table (cover), title, victory and defeat renders

## License

MIT — see `LICENSE`.
