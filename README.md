# In This Town Studio

Type a story on your phone and get a vertical, voiced, captioned 3D animation in a blocky R6 style.

## Use it from an iPhone

1. Open the Codespace. The studio starts by itself. (Manual start: `npm start`.)
2. Open the **Ports** tab and tap the address for port **3000**. Keep the port private: only you can open it while signed in to GitHub.
3. **Episodes** shows what is rendering and what is ready to download. **Results** keeps your YouTube Studio numbers.
   To make your own video, open **Create**, write a story and tap **Create animation**. The preview runs live on your phone.
4. Fix any scene (place, action, feeling, camera, words) and tap **Update animation**.
5. Tap **Make Full HD MP4**, then **Download MP4** or **Save to Photos**.

Rendering is slow because Codespaces have no graphics card. Your phone can sleep, but the Codespace must stay awake:
raise its idle timeout at github.com/settings/codespaces (up to 240 minutes) before long renders.

## Writing tips

- Dialogue: `"Run!" said Mom.` or `Mayor: You should not be here.`
- Name characters: `a girl named Ruby`.
- Mention places (school, park, bedroom, lab, town hall, hospital, office) and times (night, sunrise) to change the set.
- Narration is English only.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Phone app on port 3000 |
| `npm run episode` | Render episode 1 at 1080x1920 to `out/` |
| `npm run episode -- preview` | Quick 540x960 version |
| `npm run produce -- <name>` | Full checked production of an episode (see `CLAUDE.md`) |
| `npm run stills` | Contact sheet of every scene, `out/sheet.jpg` |
| `npm test` | Story parser and asset checks |
| `npm run studio` | Remotion Studio (needs `npm start` running) |

## Daily episodes

Open Claude Code in this Codespace and send `new episode`. It writes an original story, renders and checks it, and saves
`out/<name>.mp4` with `out/<name>.json` (YouTube title and hashtags). Every episode is a complete story
with a real ending. Finished stories are listed in `episodes.json`.

## Where things are

- `src/episodes/cast.js`: reusable characters. `src/episodes/color-town.js`: episode 1, hand-directed.
- `src/engine/`: town, interiors, characters, faces, poses, cameras, lighting.
- `server/director.mjs`: turns story text into scenes. `server/tts.mjs`: offline AI voices. `server/audio.mjs`: original music and effects.

No API keys are used. Voices are Kokoro-82M (Apache 2.0), downloaded on first use. Remotion is free for individuals and
small teams; larger companies need a licence. This project is not affiliated with Roblox.
