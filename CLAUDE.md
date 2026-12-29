# In This Town Studio

Vertical 60s blocky R6-style 3D stories (Three.js + Remotion, rendered in software on a 2-core Codespace). See README.md for the layout.

## When the user sends "new episode"

Do all of this without asking questions:

1. **Read `episodes.json`.** The new story must have a different premise, twist and hero from every entry. No "assigned X at birth" rehashes.
2. **Write `src/episodes/<name>.js`**, using `src/episodes/color-town.js` as the model. Required: `id` (same as the file name), `title`,
   `narrator`, `targetSeconds: 60`, `premise`, `twist`, `ending`, `youtube: {title, hashtags}`, `cast`, `shots`.
   - Opens with "In this town", hook in the first 3 seconds, 14-16 shots, about 150-165 spoken words, a shocking twist around 65-80%,
     and a real ending that resolves everything. Last shot: `overlay: 'THE END'`.
   - YouTube title under 90 characters and hooky. 5-8 hashtags, first one `#shorts`.
   - Only show what the engine has: places and times in `OPTIONS` (`server/director.mjs`), actions in `src/engine/poses.js`, moods in
     `server/audio.mjs`, hand props `file`, `phone`, `box`, `torch`, `papers` with text, `parcels` (boxes on the ground, can `shake`), `dogs` (a puppy), name `tag`s, `glow`, and the `fx` in `stage.js`. A new prop
     or place is welcome if the story needs one, but build and check it first.
   - Family friendly. No real people, brands or existing characters.
3. **`npm run produce -- <name> check`** (about 1-2 minutes). Read `data/review/<name>-check.jpg` and fix staging: faces visible, nobody
   blocking the camera, nobody cut off, captions clear, text readable. Repeat until clean.
4. **`npm run produce -- <name>`** in the background (about 30-45 minutes). It renders in segments, scans every frame, redoes faulty
   segments, and writes `out/<name>.mp4`, `out/<name>.json` and the ledger entry. If it stops, run it again: finished segments are kept.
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

Only make a Part 2 when the user asks for one: name it `<name>-part2`, open with a one-line recap that still starts with "In this town",
say "Part 2" in the YouTube title, and end the story completely.

## Notes

- `npm test` checks the parser, the assets and every episode file.
- Never commit API keys, `out/`, `data/` or models.
- Canvas textures must use `willReadFrequently` or they go blank if Chrome's graphics process restarts.
