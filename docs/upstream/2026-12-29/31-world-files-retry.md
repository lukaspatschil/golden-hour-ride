# 31 · World files: six at a time, with retries

**Effort: S** · **Recommendation: adopt.** One pure helper with tests, one call site.

## Goal

A journey or challenge loads its files (`files.json`, then every file it lists: 12 for the Highland journey, 12 for the downhill today, more with plan 32) **at most six at a time**. A file the server turns away with 429 or a 5xx, or a network error, is asked for again after 0.4, 0.8, 1.6, 3.2, 6.4 s (6 tries in all). Any other status (404, 403, …) fails at once as today, with the same message. **Deliberate difference from upstream:** upstream's `get` throws its own error for a 404 inside the `try`, so its `catch` swallows it and a 404 is retried too (6 tries, ~12 s); ours fails a 4xx at once.

Today `journeyFiles` (`src/ui/journey.ts:15–20` at `77854ab`) starts every fetch at once in one `Promise.all` and fails the whole load on the first refused file. A host with a per-client rate limit (or a short hiccup) then shows the loading error although a retry would work.

## Upstream

`a5cc81f` "Downhill pinewood: TreeGen Scots pines and birches close to the road", the `index.html` part only ("Course files are fetched six at a time and asked for again if the server refuses one"). The TreeGen part is skipped (README).

### Upstream code (verbatim, `git show a5cc81f -- index.html`)

````diff
@@ -796,7 +796,10 @@ const alpY = a => { const v = alpV(a); return (150 + 12 * Math.sin(a * 3 + 1)) *
 const myWorlds = USERW ? await import('./my-worlds.js?v=1') : null, myWorld = USERW ? await myWorlds.get(USERW).catch(() => null) : null;
 if (USERW && !myWorld) { location.replace(location.pathname); await new Promise(() => {}); }
 const journeyFiles = JOURNEY || CHALLENGE ? await (async () => { const base = JOURNEY ? './journeys/' + JOURNEY + '/' : './challenges/' + CHALLENGE + '/', list = await (await fetch(base + 'files.json')).json(), files = {};
-  await Promise.all(list.map(async ([name, type]) => { files[name] = { type, buf: await (await fetch(base + name)).arrayBuffer() }; })); return files; })() : null;
+  // six at a time, and a file the server turns away (too many at once, or a hiccup) is asked for again a little later
+  const get = async name => { for (let k = 0; ; k++) { try { const r = await fetch(base + name); if (r.ok) return r.arrayBuffer(); if (k >= 5 || (r.status < 500 && r.status !== 429)) throw new Error(name + ': ' + r.status); } catch (err) { if (k >= 5) throw err; }
+    await new Promise(ok => setTimeout(ok, 400 * 2 ** k)); } };
+  const todo = list.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { const [name, type] = todo.shift(); files[name] = { type, buf: await get(name) }; } })); return files; })() : null;
 const worldErr = [], worldErrSay = t => { worldErr.push(t); if (window.worldErr) window.worldErr(t); };
 const passW = INWORLD ? await (await import('./world-sandbox.js?v=3')).build({ THREE, scene, camera, renderer, files: USERW ? myWorld.files : journeyFiles, onError: worldErrSay, onLook: l => { if (window.worldLook) window.worldLook(l); } })
   : PASS ? await (await import(GRAVEL ? './alpine-world.js?v=5' : './lakeside-world.js?v=1')).build({ scene, camera, renderer, winter: EVENING }) : null;
````

## Our code today

```ts
// src/ui/journey.ts:15-20 (origin/main 77854ab)
export async function journeyFiles(base: string): Promise<WorldFiles> {
  const got = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`); return r; };
  const list = fileList(await (await got(base + 'files.json')).json(), base), files: WorldFiles = {};
  await Promise.all(list.map(async ([key, type, url]) => { files[key] = { type, buf: await (await got(url)).arrayBuffer() }; }));
  return files;
}
```

`fileList` (`src/core/journey.ts:16`) already validates every entry and resolves URLs to this site; keep it unchanged.

## Target files

| File | New / change | What |
|---|---|---|
| `src/core/fetch-pool.ts` | new (pure: takes `fetch` and `sleep` as arguments) | `retrying(fetch, sleep)(url)` and `pool(items, n, fn)`. |
| `src/core/fetch-pool.test.ts` | new | Unit tests, 90 % coverage (`src/core/` is in the pure glob). |
| `src/ui/journey.ts` | change | `journeyFiles` uses both. |

## Steps

1. `src/core/fetch-pool.ts`:
   ```ts
   /** Fetching a world's files (upstream a5cc81f, MIT): a refused file (429, 5xx or a network error) is asked for again,
    *  0.4 s, 0.8 s, … later, six tries in all; anything else fails at once. Pure: fetch and sleep are passed in. */
   export const TRIES = 6, FIRST_WAIT = 400;
   export function retrying(f: (url: string) => Promise<Response>, sleep: (ms: number) => Promise<void>) {
     return async (url: string): Promise<Response> => {
       for (let k = 0; ; k++) {
         let r: Response | null = null;
         try { r = await f(url); } catch (err) { if (k >= TRIES - 1) throw err; }
         if (r) { if (r.ok) return r; if (k >= TRIES - 1 || (r.status < 500 && r.status !== 429)) throw new Error(`Could not load ${url} (${r.status})`); }
         await sleep(FIRST_WAIT * 2 ** k);
       }
     };
   }
   /** fn over items, at most n running at once; the results in the items' order. */
   export async function pool<T, R>(items: readonly T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
     const out: R[] = new Array(items.length); let next = 0;
     await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]!); } }));
     return out;
   }
   ```
   (Upstream's error message is `name + ': ' + status`; keep ours, `Could not load <url> (<status>)`, which `loadingFailed` shows and `e2e/journey.spec.ts` may match.)
2. `journeyFiles`:
   ```ts
   const get = retrying(u => fetch(u), ms => new Promise(ok => setTimeout(ok, ms)));
   const list = fileList(await (await get(base + 'files.json')).json(), base), files: WorldFiles = {};
   await pool(list, 6, async ([key, type, url]) => { files[key] = { type, buf: await (await get(url)).arrayBuffer() }; });
   return files;
   ```
3. Nothing else changes: `main.ts:114` still catches the error and calls `loadingFailed`.

## Tests

- **Unit (`fetch-pool.test.ts`)**, with a fake `fetch` returning `new Response(null, { status })` and a `sleep` that records its argument and resolves at once:
  - 200 at once: one call, no sleep.
  - 429, 503, then 200: three calls, sleeps `[400, 800]`.
  - A thrown `TypeError` (network), then 200: two calls.
  - 404: one call, rejects with `Could not load u (404)`, no sleep.
  - Six 503s: six calls, sleeps `[400, 800, 1600, 3200, 6400]`, rejects with `(503)`.
  - Six throws: rejects with the last error.
  - `pool`: with 20 items and n = 6, the maximum number running at once (count up on start, down on finish) is 6; results come back in order; an empty list gives `[]`; a rejecting `fn` rejects the pool.
- **E2E (`e2e/journey.spec.ts`, add one test):** route `**/journeys/highlands/world.js` to answer 429 on the first request and the stand-in world (`e2e/fixtures/worlds/journey/world.js`) after; the journey loads (`#jbar` visible) and no error shows. The 400 ms wait keeps the test fast.

## DESIGN.md

No impact.

## Risks

- Checked: no e2e spec answers journey or world files with a 5xx, 429 or abort (`git grep -n "status: 5\|status: 429\|abort" e2e` finds only `strava.spec.ts:78` for functions, and the host allow-list in `e2e/fixtures/test.ts:34`, which aborts other hosts, never this site). So no existing test starts waiting on back-off.

- A file that is truly missing still fails at once (404), so the loading error is not delayed.
- The worst case for a host that is down is about 12.4 s of back-off per file before the error, in parallel across 6 slots. The loading screen stays meanwhile; acceptable.

## Acceptance

`npm run verify` passes, with `src/core/fetch-pool.ts` at ≥ 90 % coverage.
