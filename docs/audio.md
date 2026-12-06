# Recorded sounds and music

The player (`src/audio/world.ts`) plays recorded world sounds at fixed places on the road and one looping music piece per season. No recordings are committed (licence, see `docs/OPEN_ISSUES.md`). Until some are, the World slider sets only the wind, tyres and rain made in the browser, the Music row stays hidden, "music on" answers "No music yet", and nothing is fetched.

To add recordings:

1. Put the mp3s in `public/audio/`, named as below.
2. List their names, without `.mp3`, in `src/audio/files.json`, e.g. `["birds", "stream", "music-golden"]`. Only listed files are ever requested.

| Name | Where |
|---|---|
| `birds` | under everything on the valley; quieter in rain |
| `stream`, `cowbells`, `pines`, `church` | valley, at 18 %, 45 %, 62 % and 85 % of the loop |
| `skylark` | under everything on Leckhampton |
| `church`, `sheep` | Leckhampton: at 4 %, and at the three biggest flocks |
| `music-golden`, `music-christmas` | music for the summer and Christmas rides |
| `season-spring`, `season-summer`, `season-autumn`, `season-winter` | The Four Seasons: each under its own season, crossing into the next at the turn; quieter in rain |
| `sea` | Atlantic Coast: surf on rocks heard from the clifftop, under everything at full gain; not quieted by the storm's rain |

Places, ranges and loudness are in `src/course/sounds.ts` (upstream 4ca39d8 values). Upstream's takes were made in ElevenLabs with `tools/make-sounds.mjs` on upstream; remake them with our own account rather than copying theirs.
