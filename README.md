# Chessmate

Play Stockfish, explore moves with a coach and practice 458 positions. Chessmate runs locally after setup, with no account or subscription.

## Get started

[Download the latest ZIP](https://github.com/Eli-Dolney/Chessmate/archive/refs/heads/main.zip) and extract the **whole folder** somewhere you can write to. Keep `Launchers` and `app` together. Open the folder for your computer and run **Setup** once while online.

| Computer | Open this folder | First time | To play | To stop |
| --- | --- | --- | --- | --- |
| Windows x64 | [Launchers → Windows](Launchers/Windows/) | Setup Chessmate.cmd | Launch Chessmate.cmd | Stop Chessmate.cmd |
| Mac, including M4 and Intel | [Launchers → macOS](Launchers/macOS/) | Setup Chessmate.command | Launch Chessmate.command | Stop Chessmate.command |

Launch opens [Chessmate on this computer](http://127.0.0.1:4173/). It works offline. Use **Stop** to shut down the local server after playing. Closing the browser leaves it running.

**Upgrading from a previous version?** Back up your progress and stop the old copy before switching. Run Setup in the updated folder, then Launch. Point any existing shortcut at the new Launch file. Use the same browser and profile to keep your progress.

[Mac setup and Terminal help](#start-on-your-mac-including-m4) · [Windows setup](#start-from-github-windows) · [Move your progress](#move-progress-from-windows-to-mac) · [Academy](docs/ACADEMY.md) · [Tests](docs/TEST-RESULTS.md)

## What stays on your computer

Setup checks the downloaded Node.js archive against its pinned SHA-256 checksum, installs dependencies and builds the app in `app/`. It uses a project-local runtime. During play, the server listens only on `127.0.0.1`. Your browser stores games, settings and progress locally. Other people who download the repository get their own copy of the app. Keep JSON backups and PGNs private unless you want to share them.

## New in 1.15.0 — choose a practice partner

Open **New game → Practice partner**. Use the arrows to move one step at a time, or pick any level in the list. You'll see your record and a practice idea for that opponent. **Start practicing** confirms the choice and saves your previous game if you made any moves. After a win, you can preview the next opponent from Game Results.

| Level | Partner | Stockfish skill | Time per reply |
| --- | --- | --- | --- |
| 1 | Starter | 0, wider move choice | 650 ms |
| 2 | Gentle (default) | 0 | 650 ms |
| 3 | Casual | 2 | 650 ms |
| 4 | Steady | 5 | 650 ms |
| 5 | Focused | 8 | 650 ms |
| 6 | Challenging | 12 | 650 ms |
| 7 | Expert | 15 | 900 ms |
| 8 | Elite | 18 | 1,300 ms |
| 9 | Maximum | 20 | 2,000 ms |

Gentle, Steady and Challenging keep their original game settings. Starter gives Stockfish up to 16 candidates to choose from instead of the usual four at reduced skill. This gives it more opportunities to miss a tactic. Even Starter can find strong moves, especially when there are few legal choices.

Stockfish's [skill scale](https://github.com/official-stockfish/Stockfish/blob/sf_18/src/search.h#L172-L197) uses a computer chess benchmark. There is no reliable conversion to your online rating. Your results against one partner over several games are a better guide to when to step up.

Live games, **Computer reply once** in exploration, and playable Academy drills use the current game's partner. Hints, calculated lines and game reviews use full skill at every level. **My Stats** lets you filter by all nine partners. Update your other computer before restoring a backup that includes a new partner.

## New in 1.14.0 — learn from your games

### Find a finished game

Open **My Stats → Game history** and select **Results** to see the final board, the result, and your record against that Stockfish level. Choose **Review** to go straight to the moves. For the game you just finished, choose **Review this game** on the results screen.

Your first result counts once. You can undo moves while playing. After a win, loss, or draw, **Undo / retry ending** lets you practice a different finish without changing the original moves or your record. Unfinished games, imported PGNs, and practice stay outside the win, loss, and draw totals.

Chessmate checks completed games in your existing browser save when it opens the new version. A win against Gentle counts if the current game or archive still contains the finished moves. An old finish that was already undone cannot be reconstructed from an incomplete move list.

Refresh any tabs still running the older app before playing. When two updated tabs make changes, the first save wins. The other tab offers **Download recovery backup** for its unsaved changes and **Reload latest** to return to the saved game. Restoring a backup deliberately replaces local progress.

The earliest v1 and v2 saves did not mark imported PGNs. The migration treats an archived White game on Gentle with identical creation and update times, no pending move, and no coaching moments as an import. It stays in the library.

### Review and retry

Opening a review starts Stockfish on any missing decisions for your side. Imported games ask which color to review. **Cancel analysis** keeps the moves already checked. Choose **Resume analysis** or reopen the review to continue. Opening Game Results or My Stats alone starts no review search.

1. **Highlights** shows up to three moments to study. Try a move on the board before opening **Reveal comparison**.
2. **Watch line** plays a possible continuation. Look for a shorter checkmate or a way to simplify a win, such as exchanging queens to remove a checking threat. A better engine score alone cannot tell you how soon a game will end.
3. **Review every move** lets you step through both sides or replay the game from your selected move.
4. **Practice now** starts a short drill with the original position and related exercises. **Back to review** takes you back to that move. **Save for later** gives the idea priority in a future guided session. Extra saves stay queued, and saving twice keeps one copy.

Use **Back to results** for the finished game you reviewed. If you have a live game, **Back to my game** restores it. A move awaiting your approval stays on the board with Stockfish paused. Choose **Let the computer reply** when ready.

### Follow your progress

**My Stats** shows your record, win rate, current and longest winning streaks, and recent results. Filter by difficulty or color. Choose an opening to narrow the game history to that opening. The opening names come from the last recognized board in each game.

Check the number of analyzed decisions before drawing conclusions. **What your games show** links strong moves, missed ideas, and finishing chances to actual positions. A repeated mistake in two different completed games can become a recurring practice theme. Reviewing the same game twice still counts as one game.

### Try the Academy

Open **Opening practice → Browse academy**. Search by name or idea, choose a topic, and switch between **Quick puzzles** and **Playable scenarios**. The Academy has **465 exercises on 458 distinct starting boards**. It retains all 96 original lessons and adds 189 quick puzzles and 180 playable scenarios.

- **Quick puzzles** ask for a particular move or idea. Other moves can still be playable.
- **Playable scenarios** let you make several decisions as local Stockfish replies. Any route that meets the stated goal counts. You can try for a faster finish without losing credit or changing your next practice date.
- **Try it.** Search for **Leave no escape**. Give checkmate in two White moves or fewer, then try for the one-move bonus. If you reach stalemate, retry and count the king’s escape squares.
- **Resume drill** picks up a paused Academy drill. **Resume guided practice** keeps your separate guided queue. **Revisit due** appears when exercises are ready to repeat. The Academy progress section in My Stats counts goals and bonuses separately from your game record.

### Keep your saves

**Back up your progress** exports a version 4 JSON file with games and results, settings, exploration, reviews, practice queues, and Academy progress. Version 1–3 backups migrate when loaded. Keep an older backup if you might go back to a previous release, since older versions cannot read version 4. **Restoring a backup replaces the destination browser’s Chessmate data.**

Use the same browser profile and `http://127.0.0.1:4173/` each time. New installations and existing saves use the same `ltw-chess` IndexedDB database. Your files and progress stay on your device.

<details>
<summary>Earlier features and release notes, versions 1.3 to 1.13</summary>

## New in 1.13.0 — quick replay

When the coach pauses after your move, choose **Watch my line**. The board starts just before your move and plays both sides automatically. **Compare with …** starts the suggested line from the same position. The two buttons inside the replay let you switch back and forth. If the coach picked your move too, there’s only one line to watch.

Each move gets a short caption. Pick **Slow**, **Quick** (one second per turn), or **Fast**. Click a move in the sequence to pause there, or use the left and right arrow keys to step. The summary points out captures and checks. If the last capture can be answered immediately, it gives one legal recapture. These are possible continuations, and a legal recapture can still be a poor choice.

**Back to my game** or **Escape** returns to the unchanged decision. **Explore this line** opens a separate study at the step you’re viewing. You can then experiment and explicitly choose an alternative first move. No imagined replies are added to your live game.

The quick replay uses the displayed moves from local analysis, up to 10 individual turns for a coach line. **Why this move?** shows the clickable notation, search depth and practice shortcut. **More coaching tools** opens additional questions. For a longer line, use the existing 5- or 10-move controls in exploration. You’ll also see **Watch line** beside analyzed candidates and revealed game review lines.

Choose **Full coaching** or enable **Customize help → Pause after my moves** to get the move review. **Just play** continues to reply automatically.

## New in 1.12.0 — ten piece sets and live opening names

Open **Style studio → Pieces** to compare all six pieces in each set. Switch the preview between White and Black. Galaxy pawns have tilted planetary rings, while Carved wood uses broad turned bases and visible grain. Each set has its own drawings for the flat board and sculpted forms for the table. In 3D, try **Player view** or **Overhead** to reset the camera to a familiar angle.

**Style studio → Looks** applies a board, pieces, room, and lighting in one click. Try **Orbital** and **Hearthside** for the Galaxy and Carved wood sets. You can also mix pieces and boards independently, including the new Royal Delft, Cherry Blossom, and Jade Pavilion boards. Sound, motion, and your 2D or 3D view stay as you set them.

In **Just play**, the opening card follows the moves without pausing the game. It identifies named positions using the offline catalog, shows White’s setup and Black’s response, and labels the most recent match when you move beyond it. If a side’s setup has no reliable separate name, the card can show the actual move instead. The three-character ECO code identifies the opening family.

Open **What are both sides setting up?** to read the plans. **Explore replies here** lets you try alternatives, and **Replay this opening** follows the moves you actually played up to the last match. Use **Back to my game** to continue. Switch **Customize help → Live opening names** off for a quieter board. This setting is independent of the coaching level.

## New in 1.11.2 — final polish and reliability pass

Choosing a learning module now takes you straight to its exercises, with keyboard focus on the heading. Tablet lesson cards use two columns, and the mobile Style studio keeps its close button visible. Searching for a different opening clears the previous preview. New-game, imported-game color, and promotion dialogs support keyboard focus, Tab wrapping, and Escape to cancel.

Exploring a lesson after solving it keeps the review interval you earned. Cached review analysis is reused only for the same starting position and move history. Restored backups require complete legal position histories; valid version 1–3 backups remain supported. New-game defaults also follow the color and difficulty in a restored backup.

Import and storage problems now have their own recovery actions, separate from engine restart. A failed load keeps the original stored data intact, and its recovery message stays visible when navigating. Windows Stop handles stale PID files and checks the exact owned server command before stopping a process. All existing local/offline operation, room presets, and separate Mac launchers remain available.

## New in 1.11.1 — clearer pieces

All ten piece finishes received a readability pass. Filled, outlined king crosses stay visible on light and dark squares, knight eyes have their own contrasting color, and pale galaxy, crystal, gilded, and neon pieces have clearer edges and internal details. The changes also apply to Style studio and promotion choices, including when shadows are off.

The 3D sets have a continuous horse-shaped knight, recessed rook crowns, visible bishop seams, and a clearer king cross. Metallic and gilded pieces use a small, locally generated reflection texture to keep their contours visible. Porcelain uses ivory and ink tones in both views. Choose any set in **Style studio → Your pieces**; existing games, saved looks, and controls work as before.

## New in 1.11 — build your chess room

Open **Style studio** to combine a **Cozy study**, **Space platform**, **Rainy window**, or **Tournament room** with any board palette. **Original room** keeps the familiar look. Choose **Preview 3D** to look around the local scene, or **Preview 2D** for a flat-board preview. The preview never changes your game. Choose **3D · Table view** on the playing board to use the room while playing; orbit, zoom, and keyboard camera controls still work.

**Board material** is independent of the palette: choose smoked glass, marble, walnut, glowing crystal, or the original palette material. Four new piece finishes—**Carved wood**, **Frosted glass**, **Metallic**, and **Futuristic**—join the six existing sets. Original local SVG and procedural textures supply every finish; no texture downloads, paid assets, or accounts are needed.

Adjust **Light color**, **Lighting brightness**, **Soft shadows**, and **Atmospheric effects**. The flat board uses a light tint and material shading; the 3D scene uses actual lights and shadows. Room details are static in 3D so rendering runs only when needed; subtle rain effects on the page respect reduced motion and the Smooth moves toggle. You can turn decorative effects and shadows off independently. Changing a material or room preserves the 3D camera pose.

Optional **Gentle rain**, **Fireplace**, and **Space hum** are synthesized on your device. Select a sound or use **Resume ambience** to start; **Pause ambience** stops it. Sound stays off until requested and requires Resume after reopening. Background tabs suspend the sound. The ambient volume control is separate from the existing move-sound checkbox.

Under **Your saved looks**, name and save up to twelve combinations. **Load** restores the complete appearance, including room, materials, pieces, view, lighting, and sound settings; **Delete** removes only that preset. Saved looks travel with your JSON backup. **Reset appearance** restores the original defaults while retaining your saved looks and chess progress. Your appearance and game history stay with your browser profile.

## New in 1.10 — try defenses from your current position

Turn on **Opening help**, then choose **Try defenses from here** in Coach assistance. The opening defense lab starts at the board you are viewing, preserving its full move history. If the computer has just replied, **Try another opponent reply** opens the position before that reply and keeps the actual reply as a saved branch.

Search the local reference choices by name, ECO code, or move. Choose a defense or setup to save its continuation and play the first move. Play legal moves for either side, step with **Next / Previous**, request one computer reply, or use **Play out 5 / 10 moves** to extend the line with Stockfish. **Back to starting position** lets you try another defense without deleting earlier branches. The reference list folds after a move; expand it or type a filter to browse continuations from the new position. **Try your own move** and **Find engine alternatives** remain available outside the catalog.

The move coach opens with longer explanations for both sides. Its opening setup advice follows the actual pawns and pieces, with examples such as c6 supporting d5, central tension, pawn-chain bases, and fianchetto preparation. Checks and concrete capture concerns take priority. Board facts, general setup ideas, catalog reference lines, and calculated options are labeled separately; none claims to know an opponent's intentions. The existing explanation toggles remain available.

Your real game stays paused during the lab. **Back to my game** restores the original position and any pending feedback. **Use this move** is available only when the lab began at your current live decision; it applies just the first tested move. Exploring a different opponent reply never rewrites the game. Lab branches and cursor survive reopening and JSON backup restoration; older studies and version 3 backups remain compatible.

The pinned CC0 opening catalog now also supplies a locally generated index of **5,579 positions and 8,192 legal next-move references**, recognizing transpositions by board state. The lazy-loaded index requires no online service and contains no popularity or win-rate claims. `npm run build:openings` regenerates both catalog files; `npm run build:opening-choices` rebuilds only this index. Existing glass boards, pieces, launchers, and browser origin are unchanged.

## New in 1.9 — choose how much coaching you want

Use **Play & coaching** above the board at any point, including halfway through a game:

- **Just play** hides coaching and lets the computer reply automatically.
- **Opening help** shows recognized opening names and ideas for both sides while play continues.
- **Full coaching** shows move explanations and planning ideas, and pauses after your moves so you can inspect or retry. Suggested moves still need an explicit reveal.

Open **Customize help** to choose short or longer explanations and independently select opening help, threats, position plans, suggested moves, capture inspection, move commentary, and pausing after your moves. **Your move coach** can explain the live game as well as exploration lines. Its **Longer explanations** checkbox uses the same saved preference: short mode shows the main change and possible purpose; longer mode adds both sides' possible plans and saved-line context where available.

Changing help keeps your game and move history. During exploration or a lesson the live game stays paused. Use **Back to my game** to return to the original move. A pending decision waits for you. Automatic reply modes skip the per-move coaching search. Opening review starts the remaining analysis. Preferences survive reopening and JSON backups.

## New in 1.8 — a coach for every move in the line

**Your line coach** appears beside the board during exploration. With **Explain each move** enabled, it follows automatic playback, manual steps, and branch changes. For the selected move, it shows **What changed**, a **Possible purpose**, separate possible plans for White and Black, and the next reply in the saved line. Expand each side's saved continuation for more detail about its upcoming move. Terminal positions explain the result instead of inventing another plan.

Board facts come from the current legal position and full move history. Purposes and setup ideas are conditional advice; a saved continuation may come from the engine or your own exploration and is not described as a forced prediction. No chatbot or additional installation is required, and commentary makes no remote requests or extra engine searches.

Playback now starts at **Coach pace · 6s**. Choose another speed above the board or select **Pause to read**. Clicking **Show … on board** pauses playback and highlights relevant squares in either 2D or 3D. Navigation clears previous markings immediately. **Clear coach markings** removes the highlights. The independent **Explain each move** toggle is remembered and included in backups; older saves default to enabled. Your live game and pending move remain unchanged. Backup version and launchers stay the same.

## New in 1.7 — play out the possibilities

In exploration, choose **Play out 5 moves** or **Play out 10 moves** above the board. In the original-move comparison panel, the same buttons appear separately for **Original** and **Alternative**, even before requesting an explanation. Each choice builds up to 10 or 20 half-moves from the decision position (five or ten moves per side, including the starting move). Existing moves in the selected line are retained; the full-strength local engine extends short lines using complete position history. The line stops early for mate, stalemate, repetition, or another game-ending condition. These are possible continuations, not guaranteed predictions.

Playback starts when the continuation is ready. The controls above the board let you **Pause**, step **Previous / Next**, **Reset position**, **See final position**, and **Replay**. Choose quick, normal, or thoughtful playback speed. A short board-fact note follows the move and an arrow points to the next saved move during playback. Both 2D and 3D views work. You can pause and play your own move to create another branch.

Generation has visible progress and **Cancel line generation**. Navigating, switching branches, returning to the game, or restarting the engine cancels obsolete results. Completed lines and the current step survive reopening and JSON backup; reopening leaves playback paused. Your live game and pending original move stay untouched. **Play this alternative** still applies only the first move, never the imagined replies. No backup schema or launcher changes are required.

## New in 1.6 — a real table and remembered moves

Choose **3D · Table view** above the board for a locally rendered scene with sculpted pieces, board materials, lighting, and shadows. Drag to orbit, scroll or pinch to zoom, or use the camera buttons. With the canvas focused, arrow keys rotate, +/− zoom, and Home resets. **Flip board** also resets the camera for your color. Click a piece and then a destination to move; legal highlights and promotion work in both views. Choose **2D · Flat board** for keyboard square navigation or manual arrows. The view choice is included in backups and survives reopening. No remote models, textures, or fonts are needed. WebGL failure offers a flat-board fallback; actual M4/macOS graphics testing remains unverified.

After a pending move, choose **Try a different move** (or **Compare with…**). Your original is retained as a saved branch. Play an alternative, then select **Explain the difference** in the coach panel for two local searches with full position history. **Show both move arrows** returns to the decision position: gold is your original and aqua is the alternative. Click moves in either calculated line to inspect the position and a pink possible reply arrow. Scores are approximate; close searches are not called a clear improvement.

**Play this alternative** applies only the selected branch's first move through normal coaching. **Keep my original move** returns to the untouched pending game. Hypothetical replies never become actual game moves. Branches and the original reference survive reopening and JSON backup; comparison analysis can be requested again. Historical exploration cannot rewrite the game. These studies travel with JSON backups.

## New in 1.5 — more room, more purposeful practice

The play area now uses the available desktop width. On wide screens, the board grows with the viewport and the coach and move notebook sit side by side. Lessons, review, and the learning library also expand while phone layouts remain stacked.

In **Opening practice → Practice with a purpose**, choose one of twelve openings for a focused session, or choose **Defend your king**, **Find a tactic**, **Finish the attack**, **Build a better position**, **Convert the endgame**, or **Defend against traps**. Sessions contain up to six positions from your chosen focus, with due reviews first and less-practiced positions next. Hints, retry, exploration, saved progress, and spaced repetition work just as in balanced sessions. A visible replacement warning appears if another session is paused; recorded results stay saved.

The original library contains **96 authored exercises across 21 modules**. Twelve new positions cover check responses, mate in one, and promotion decisions for both colors. The previous opening lessons and exercise IDs are preserved. Existing backups migrate as before; the optional session label is included in version 3 backups.

## New in 1.4 — a room of your own

Style studio now has eight boards and six piece sets, with a large live preview. New boards: **Ember**, **Deep Sea**, **Walnut**, and **Neon**. New pieces: **Porcelain** (distinct sculpted shapes), **Gilded**, and **Neon**. All artwork and materials are original SVG/CSS and work offline.

Changing boards now keeps your chosen pieces. Use **Use matching pieces** for the board's recommended pairing, or mix freely. **Reset appearance** restores Nebula/Galaxy, smooth moves on, and sounds off. Saved games and learning progress are unaffected. Existing appearance settings and backups remain supported.

## New in 1.3 — understand, practice, review

- **Coach assistance** now leads with What changed?, Check this threat, and Consider this plan. Click attacker, target, or defender labels to highlight the corresponding square; use Clear coach highlights to remove them. A legal recapture is not proof that a capture is safe.
- **Check this capture** lets you choose a legal capture and inspect a full-strength local engine reply without playing it. Explore this capture opens a separate branch. Suggested moves still require an explicit reveal unless you previously enabled them.
- **Opening practice → Start guided practice** builds a six-position session: two due reviews, two positions from your games, and two authored lessons, filling gaps with due items and new lessons. Authored topics rotate through openings, tactics, strategy, and endgames. Sessions, answers, hints, and exploration branches save automatically. Use Resume guided practice after reopening.
- Missed or answer-revealed guided positions return next session even if you solve them afterward. Successful positions use the existing 1, 3, 7, and 14-day spacing. Skipping alone does not change a schedule. The first two hints offer ideas; the third reveals the move.
- **Your library → Review** opens a separate game review; it never replaces your live game. Imported games ask which color to review. Opening review calculates missing positions and saves each completed comparison. Cancel or leave and resume later. Up to three distinct moments are ranked by evaluation loss; retry before revealing the comparison, explore either line, or save the position for practice. Matching positions are saved only once. Recorded reviews use full history and approximately one second per search; scores are approximate, not human accuracy ratings.

Chessmate 1.3 introduced **version 3** backups with guided sessions and review analysis. Versions 1 and 2 migrate automatically, retaining games, styles, practice, and exploration. Older application versions cannot restore version 3 backups. The browser address and internal database name are unchanged.

</details>

## Start on your Mac (including M4)

Open **Launchers → macOS** in the extracted folder. Use the Mac launchers on Apple Silicon and Intel Macs.

1. Run **Setup Chessmate.command** once while online. It selects Apple Silicon (arm64) or Intel (x64), verifies the official Node 22.23.4 archive checksum, installs project dependencies, and builds Chessmate. It does not change system Node or require Homebrew.
2. Open **Launch Chessmate.command** to play at **http://127.0.0.1:4173/** in your default browser. Subsequent launches work offline.
3. Use **Stop Chessmate.command** to stop this copy's background server. Closing the browser does not stop it.

If a downloaded command is not executable, open Terminal and type `cd ` with a trailing space. Drag the extracted folder containing `app` and `Launchers` into Terminal and press Return. Run the following commands.

```sh
bash app/scripts/setup-macos.sh
bash app/scripts/launch-macos.sh
# Later, to stop:
bash app/scripts/stop-macos.sh
```

Setup also sets executable permissions on the three `.command` launchers. macOS may ask you to approve downloaded software; review its normal security prompt for this project. These scripts do not remove quarantine flags or disable security settings. The `.cmd` launchers are for Windows; `.command` launchers are for macOS.

Mac scripts passed shell syntax and mocked architecture, checksum-failure, port, health, and process-ownership checks on Windows. **Execution on an actual M4 Mac has not yet been verified.** The browser app and single-threaded WASM engine are shared across platforms.

## Move progress from Windows to Mac

In Windows Chessmate, choose **Back up your progress**. Transfer that JSON file to your Mac, launch Chessmate there, and choose **Restore a backup**. Restoration replaces the destination browser's Chessmate data, including games, appearance, practice, saved branches, guided sessions, and reviews. If the Mac already has progress you want to retain, export its backup first. Keep using the same browser and `127.0.0.1:4173` address on each device. There is no automatic sync; PGN transfers games only.


## Start from GitHub (Windows)

1. On Windows x64, extract the complete ZIP and open **Launchers → Windows**.
2. Double-click **Setup Chessmate.cmd** once. It downloads a verified, project-local Node 22 runtime, installs dependencies, and builds the app. Internet is needed for this setup.
3. Double-click **Launch Chessmate.cmd**. Play at **http://127.0.0.1:4173/** in the same browser each time. No internet, login, subscription, or paid API is needed after setup.
4. Double-click **Stop Chessmate.cmd** to stop the background server when you are finished. Closing the browser leaves the server running.

<details>
<summary>Earlier features and release notes, versions 1.1 to 1.2.1</summary>

## Chessmate 1.2.1

The app, launchers, and exported filenames now use **Chessmate**. Existing games, styles, lessons, explorations, and older backups continue to work: the browser address and internal `ltw-chess` database name intentionally stay the same. The original LTW shortcuts were retired when the launchers moved to `Launchers/`. The `CHESSMATE_PORT` and `CHESSMATE_TEST_URL` overrides accept the old `LTW_` names as fallbacks; the normal launcher always uses port 4173.

The Git repository contains source, local engine assets, lesson content, tests, and license notices. Generated builds, the downloaded Node runtime, dependencies, test/browser profiles, logs, and personal backups are excluded. The source archive for the bundled Stockfish engine is retained in `app/vendor/`.

## New in 1.2 — try an idea, understand the reply

**Try moves** opens a separate exploration board and pauses the real game. Move either color, use Previous / Next, click move chips, or Reset position. Step back and choose another move to keep a new alternative. Choose between alternatives in the dropdown; all are saved automatically in **Your library → Saved explorations** and JSON backups.

- **Computer reply once** makes one move at your selected opponent difficulty. You decide when to request another reply.
- **Compare alternatives from here** lets you select up to three legal moves, including your saved alternatives. Each receives a full-strength local search. Open a possible line to try its replies; scores are from White's perspective and are not guaranteed outcomes.
- **Back to my game** restores your unchanged game, including a move awaiting your approval. **Use this move** is available only at your current decision: it applies the first move of your selected alternative through normal coaching. Historical exploration cannot rewrite the game.
- **Practice this position** saves an engine-backed candidate to your practice queue. The saved move is a candidate to study, not a claim that every other move is wrong.
- **Coach assistance** expands above the coach. Toggle opponent threats, opening ideas, position plans, and suggested moves independently. Ideas appear before answers by default. **Reveal suggested moves** enables calculated candidates and board arrows. Coaching follows the visible board and always uses full strength, independently of opponent difficulty.
- **Opening practice** now includes 12 opening modules, six foundation modules, and three situation modules: 96 authored exercises in total. Filter by Openings or Chess foundations. The searchable offline explorer contains 3,865 named reference lines, with transposition recognition and no invented win-rate statistics.

Opening modules: Italian, Caro-Kann, Queen's Gambit Declined, Ruy Lopez, Scotch, Sicilian, French, Scandinavian, London, Queen's Gambit Accepted, Slav, and King's Indian. Foundations cover threats, forks/pins, safe captures, piece activity, pawn breaks/king safety, and basic endgames. The original 24 exercise IDs and practice history are preserved.

Version 2 backups introduced saved explorations. Chessmate 1.14 can import them. Engine restart preserves the exploration board. Board moves remain available during analysis; moving or navigating cancels outdated results.

## New in 1.1 — your own chess atmosphere

Open **Style studio** at the top right to choose Nebula Glass, Aurora Glass, Obsidian, or the original Classic board. Choose Galaxy, Crystal, or Classic pieces independently. The new default is Nebula Glass with Galaxy pieces. Preferences save automatically. Older saves and backups receive appearance defaults without changing games or practice records.

- **Draw arrows:** right-drag between two squares. Right-click a square to circle it. Draw the same marking again to remove it. On a touchscreen, enable **Draw arrows**, then drag or tap. Turn drawing off to move pieces. **Clear markings** removes drawings; changing position clears them automatically.
- **Visual hints:** hint two highlights a piece to investigate; hint three adds an arrow for the suggested move. Coaching facts with board locations have a **Show on board** button.
- **Explore at your pace:** use **Play line / Pause line** to watch a variation, or click its move chips to jump around. **Back to my game** returns to your untouched game.
- **Smooth moves and sounds:** the style studio includes optional motion and move sounds. Sound is synthesized locally and is off by default. Your device's reduced-motion preference disables animations even if smooth moves is enabled.

All finishes, stars, gradients, pieces, and audio are generated by local SVG/CSS/Web Audio code; there are no image downloads or remote services.

</details>

## Practice

- Play either color against any of nine local Stockfish partners. Try Casual after Gentle or choose Starter for more room to experiment.
- Move by clicking a piece and destination, or dragging. After your move, inspect the feedback and choose **Let the computer reply**, or **Undo / retry**.
- Ask for three levels of hints, compare up to three lines, or inspect what changed. Exploring keeps your original move unless you explicitly choose a different first move. Click **Back to my game** to return.
- The engine's lines are possibilities, not predictions. Scores are approximate and depend on search depth. Board facts and general planning advice are labeled separately.
- The original three opening modules have eight exercises each; nine additional openings and six foundation modules have four each. Exercises ask for particular plans; a different legal move is not automatically bad.
- Missed exercises return in a new practice session. Successful exercises return after 1, 3, 7, and 14 days. Use **Start a new practice session** to begin a new session without closing the app.
- Open a finished game’s review for up to three highlights and an optional walkthrough of every move. Starting another game archives the current game in **Your library**.

## Save your work

Progress is stored in IndexedDB in your browser. Export a JSON backup from the sidebar or library periodically: clearing browser data deletes local progress. Restoring a validated backup replaces the app's current games, settings, practice records, and saved explorations. PGN imports add a single game to the library; exports use standard PGN. Exploration branches are retained in JSON backups, not game PGN exports. No data is sent off your PC.

## Develop and verify

Run development commands from the [app folder](app/). On Windows, use `.runtime/node-v22.23.4-win-x64/node.exe` and put that directory first on PATH when running npm. On Mac, put `.runtime/node-v22.23.4-darwin-arm64/bin` (or `darwin-x64/bin`) first. Run `npm run dev`, `npm run build`, `npm test`, and `npm run test:browser` (Edge required). Run `powershell -ExecutionPolicy Bypass -File scripts/test-windows-launchers.ps1` for isolated Windows launcher checks. Run `python scripts/test-macos-launchers.py` for portable mocked launcher checks (Git Bash on Windows). The production launcher uses a small local-only static server rather than the development server.

Implementation: React + TypeScript, chess.js for rules and history, Stockfish.js 18.0.8 lite single-threaded WASM in a worker, IndexedDB for persistence. The coach uses explicit rules and authored lessons, not generated chat. Analysis is serialized; changing positions cancels queued work and destroys the old worker so stale results cannot update a different game.

Known boundaries: no online play, cloud sync, general conversational coach, calibrated human opponent model, or exhaustive opening book. Chess.js's automatic threefold/fifty-move draw behavior is used for this training app. The training engine does not use endgame tablebases. PGN import is one main-line game at a time; comments and side variations are not retained. Browser-local storage is not a substitute for an exported backup.

See the [third-party notices](docs/THIRD-PARTY-NOTICES.md), [license](LICENSE) and [test results](docs/TEST-RESULTS.md).

## Preview

![Chessmate with the Nebula Glass board and Galaxy pieces](docs/chessmate.png)
