# In This Town Studio

Vertical 60s blocky R6-style 3D stories (Three.js + Remotion, rendered in software on a 2-core Codespace). See README.md for the layout.

## When the user sends "new episode"

Do all of this without asking questions:

1. **Read `episodes.json` and `story-queue.json`.** Take the first queued idea whose `id` is not used as a `from` in the ledger and whose hook and
   theme fit the rotation below. When the queue is used up, invent one. If
   `data/learned.json` lists winners, prefer them. Every story needs a different premise, twist and hero from every entry.
2. **Write `src/episodes/<name>.js`**, using `src/episodes/promise-threads.js` as the model (`shadow-ahead.js` is a second one). The rules come from
   `research/claude-master-prompt.md` and are enforced by `server/story.mjs`; `npm run produce -- <name> rules` checks them instantly.
   - Required: `id` (same as the file name), `format: 2`, `title`, `narrator`, `targetSeconds: 60`, `hook` (`world` or `town`), `theme`, `premise`,
     `twist`, `ending`, `score`, `youtube: {title, hashtags}`, `cast`, `shots` (each with `beat: 1-9`), and `from` if it came from the queue.
   - **Rule first.** The first line and the YouTube title both start `In this world, <rule>` or `In this town, <rule>`, 11 words or fewer. Alternate
     the two (A/B test) and never use the same `theme` twice running: `emotional`, `superpower`, `horror` (warm payoff), `comedy`.
   - **210-245 spoken words**, short sentences, 14-24 shots, a new picture every 1-5 seconds. `pause: 0.3` on a line only right before the twist.
   - **Nine beats** (start time in seconds): 1 rule 0, 2 consequences 3, 3 hero and flaw 9, 4 inciting event 16, 5 three escalating tries 23,
     6 emotional turning point 37, 7 twist 44, 8 complete resolution 52, 9 a last line people want to answer 57. Some slack is allowed; the check prints it.
   - `score`: honest 1-10 marks with a reason. Under 78/100 is refused. Improve the story, never inflate the marks. It is an opinion, not a forecast.
   - Blocked: "born gray", color/rank/number decides your status, anything close to an earlier premise.
   - Last shot: `overlay: 'THE END'`, `hold: 1.5`. YouTube title under 90 characters. 5-8 hashtags, first one `#shorts`.
   - Only show what the engine has: places and times in `OPTIONS` (`server/director.mjs`), actions in `src/engine/poses.js`, cameras in
     `src/engine/camera.js`, moods and `sfx` in `server/audio.mjs` (`sfx: ['whoosh', ['thunder', 0.5]]` = halfway through the shot), hand props `file`, `phone`,
     `box`, `torch`, `papers` with text, `parcels`, `dogs`, `threads` (glowing ropes), `vehicles` (a truck), `balls`, `things` (`sandwich`, `kite`, `homework`, `fence`, `treehouse` on little legs; `knot`, `loaf`, `table`, `blanket`, `bolt`, undo `button`, `cake`, `bowl`, `phone`, `bunting`, `balloons`, `mirror` (optional `cover`; the reflection is an actor at z - 1.3), `bike`, `pool`, `cat`, `parrot`, `crumbs`; a giant `robot` with poses, see `things.js`), dogs that talk (give them an `id` and use it as the line's `by`; `fat: 1.8` = a very full dog), `hair: 'none'`, a digital `counter`, `reverse: true` (the shot plays backwards), actors that float (`y`, `y2`, `lift`, `float`), actors with `shadow: true` (a living
     shadow), name `tag`s, `glow`, and the `fx` in `stage.js` (`rain`, `snow`, `confetti`, `fireworks`...).
     The `bridge` is 6 wide: keep actors within x -2 to 2. Optional `captions: 'cyan'` or `'plain'` changes the highlight. A new prop or place is welcome if the story needs one, but build and check it first.
   - Family friendly. No real people, brands or existing characters.
3. **`npm run produce -- <name> check`** (about 3-4 minutes the first time, run it detached with a log). It prints the score, the
   real beat times, words per minute and a listening check (a speech recogniser transcribes the finished sound: aim for 95%+ understood). Fix every `TIMING`
   line, because the full render refuses them. Then read `data/review/<name>-check.jpg` and fix staging: faces visible, nobody blocking the camera, nobody cut
   off, captions clear, text readable. Repeat until clean.
4. **`bash server/queue.sh <name> [<name2>]`** (about 30 minutes each). It runs detached, so a dropped connection cannot stop it; follow `data/queue.log`
   for `QUEUE OK <name>` or `QUEUE FAILED <name>`. Do not edit `src/` while it runs: finished segments would be thrown away. It renders in segments, scans every frame, redoes faulty
   segments, and writes `out/<name>.mp4`, `out/<name>.json` and the ledger entry. If it stops, run it again.
5. **Read `data/review/<name>-final.jpg`** as a last visual check (faces and tags present to the end). Fix and rerun if anything is wrong.
6. **Commit and push to `main`** (the user has approved this for every finished episode): the story file, `episodes.json`, and any engine
   fixes made for the episode. Run `npm test` and look at `git status` first, stage only those files, never force-push. If the push fails, say so;
   the episode is still ready.
7. Only then end the message with exactly one line: `EPISODE READY: out/<name>.mp4`
   If it cannot be fixed: `EPISODE FAILED: <reason>`

Never print the READY line before steps 4 and 5 have both passed. Avoid other heavy work while rendering: memory is tight.

## Endings (permanent rule from the user)

Never end a video with "PART 2?", "Part 2", "to be continued" or any cliffhanger or teaser that asks for another part. Every episode is a
full, complete story: the mystery is answered, the hero's problem is solved, no new threat appears in the last shot. `produce.mjs` rejects
stories that break this. (Only the first three episodes have the old teaser; each got a finished `-part2`.)

Only make a Part 2 when the user asks for one: name it `<name>-part2`, open with a one-line recap that still starts with "In this town" or "In this world",
say "Part 2" in the YouTube title, and end the story completely.

## Phone app (port 3000, keep it private)

Tabs: Episodes (queue progress, retry, download, score, copy title), Create (the user's own stories), Results (YouTube Studio numbers).
`server/studio.mjs` reads the queue; `server/analytics.mjs` stores results in `data/analytics.json` and writes proven winners (10+ Shorts per variant)
to `data/learned.json`. Numbers are only typed in or imported from the user's own Studio. Unknown numbers stay empty (pending), never zero.

## Notes

- **The repository is public.** `research/` and `data/` hold the user's name and channel numbers: they are ignored by Git and must stay that way.

- `npm test` checks the parser, the assets and every episode file.
- Never commit API keys, `out/`, `data/` or models.
- Canvas textures must use `willReadFrequently` or they go blank if Chrome's graphics process restarts.
