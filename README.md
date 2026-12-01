# EMBERLIGHT — Keeper of the Last Flame

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Tkebun47/best-arcade-game-20261201-2000-entry/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Tkebun47/best-arcade-game-20261201-2000-entry/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Play it here: https://make.fun/r/85mwn9zn

An original arcade game built for the make.fun competition
[best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000)
("Make the best arcade game"). It runs in a desktop browser from static
files — no build step, no network requests, no external assets.

## The game

You are a lantern spirit, the keeper of the last flame, alone in the dark.
Gloom-moths, shade-bats and ember-eaters drift in from the edges of the
screen, drawn to your light. Inside your light they burn — but flame is
fuel. Your light drains as it burns, and if it goes out you are only a
spark in the dark, unable to burn anything until you catch embers again.

- **Burn to score.** Enemies that wander into your light burn for points.
  Burns chained within 2 seconds build a combo multiplier, up to x8.
- **Near misses pay.** An enemy that slips past close without touching you
  is worth bonus points — risk is rewarded.
- **Catch embers.** Every burned enemy drops an ember. Collect it to refill
  your flame.
- **Flare.** Space or click fires a burst that burns everything nearby —
  but it costs flame, so spend it when it counts.
- **Waves escalate.** More enemies, faster, and new kinds from wave 2
  (shade-bats) and wave 3 (ember-eaters, three hit points). Clearing a wave
  pays a bonus.
- **Three lives.** One touch costs a life. Lose all three and the last
  flame goes out.

## Controls

| Key | Action |
| --- | ------ |
| WASD / arrow keys | Move the keeper |
| Mouse (hold button) | Steer toward the pointer |
| Space / click | Flare burst |
| P | Pause |
| M | Mute |
| R | Instant restart |
| Enter / click | Start from the title screen |

## Screenshots

The four screenshots in `screenshots/` are real renders of the game's own
code, staged deterministically with `?shot=start|play|wave5|end&seed=1`
(see `shots.json`).

## Play locally

```sh
node serve.ts
# open http://localhost:8080
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with
`buildDossier` from `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
