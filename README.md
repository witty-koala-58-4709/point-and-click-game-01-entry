# The Lantern Keeper's Attic

![Competition badge](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)
[![Rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/witty-koala-58-4709/point-and-click-game-01-entry/rank.svg)](https://make.fun/c/best-point-and-click-game-20261206-2000)
[![Reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/witty-koala-58-4709/point-and-click-game-01-entry/reward.svg)](https://make.fun/c/best-point-and-click-game-20261206-2000)

An original offline browser point-and-click adventure for the make.fun bounty
[Make the best point and click game](https://make.fun/c/best-point-and-click-game-20261206-2000).

## The game

Dusk in Marlow's attic. The old lantern keeper cannot light his lantern:
the brass key lies on the desk, and the oil flask sleeps in the locked chest.
Find the key, open the chest, take the oil, light the lantern — before night
falls.

**What's in the scene:** a painted attic at dusk (moonlit window, slanted roof
beams, plank floor, woven rug), Marlow the keeper with his walking stick,
three glowing hotspots, one line of dialogue, and an inventory strip with two
slots.

**How it plays:** click the glowing things. The game answers in the wrong
order, too — the locked chest asks for something brass, the dry lantern asks
for oil. Marlow speaks when clicked: *"The dark is only a door that hasn't
been opened yet."* Light the lantern and the whole attic warms, the candle
catches, and Marlow smiles.

## Play it

Open `game/index.html` in a desktop browser — no build step, no network, no
libraries. Or serve it: `node serve.ts`, then http://localhost:8080.

Screenshot states (deterministic, the same queries `shots.json` lists):
`?shot=start` (as found), `?shot=play` (key taken, chest open),
`?shot=dialogue` (Marlow speaking), `?shot=end` (lantern lit).

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and
writes `dossier.json` via the vendored `vendor/makefun-game.ts`. Two runs
write byte-identical output.
