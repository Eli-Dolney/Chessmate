# Chess Academy catalog

The original 96 exercises cover 89 starting positions. The new catalog in
[app/src/data/academy.json](../app/src/data/academy.json) adds 369 distinct boards.
That brings the total to **465 exercises on 458 distinct boards**.

| New material | Quick puzzles | Playable scenarios |
| --- | ---: | ---: |
| Openings | 13 | 47 |
| Tactics | 38 | 47 |
| Strategy | 62 | 8 |
| Endgames | 40 | 18 |
| Checkmates | 10 | 38 |
| Defense | 26 | 22 |
| Total | 189 | 180 |

## Where the positions come from

Opening setups draw on the pinned CC0 Lichess index bundled with Chessmate.
The remaining situations come from original local Stockfish self-play from
that index and a composed queen ending. The puzzles use original teaching
text, including explanations based on the board and sample line. See
[third-party notices](THIRD-PARTY-NOTICES.md) for the dataset revision,
engine sources and licenses. The catalog is a static part of the app.
No player games, accounts, downloads or online searches are needed to use it.

Each quick puzzle targets a particular idea. A playable scenario grades the
goal on the board, so an alternative route can also succeed. A saved line
illustrates one way through the position. Stockfish can choose different replies
during practice. A bonus gives extra credit for a shorter route.

## Recheck the catalog

Run these commands from the `app` folder with the project’s Node 22 on
the path after setup.

~~~sh
node node_modules/vitest/vitest.mjs run tests/academy-catalog.test.ts
node scripts/academy-verify.mjs
~~~

The test checks IDs, duplicate piece placements, coverage for both colors,
and legal moves in every provided answer and example. It replays the example
routes through the scenario grader, including the optional bonus.

The offline verifier runs Stockfish 18 lite single at 525,000 nodes per search.
It compares the leading move with the example’s first move, searching that
move separately when necessary. It flags a reported losing mate, a lost
winning mate, or a drop of more than 85 centipawns. A checkmate lesson must
show a winning mate within the bonus limit or, for quick puzzles, mate in one.
These thresholds screen the examples. They cannot prove uniqueness or
guarantee a particular continuation.

The verifier writes its report to `.runtime/academy-verification.json`.
Pass a comma-separated list of IDs as the first argument for a partial run.
Set `ACADEMY_WORKERS` from 1 to 8 to adjust CPU usage. The default is 4.
Keep exercise IDs stable when editing wording to preserve saved progress.
