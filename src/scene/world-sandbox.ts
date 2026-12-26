/* Your own worlds (upstream world-sandbox.js, plan 26): a world someone made, usually with their own AI from the world kit, runs
   here walled off from the ride. It is drawn in a sandboxed frame underneath the ride's own see-through picture. The frame has no
   address of its own (an opaque origin), so it cannot read anything the ride keeps in the browser, cannot open windows or move the
   page, and its own rules let it fetch nothing but the 3D library from our own /vendor/three/. The ride tells it, each frame, only
   where the rider is, which way they look and how fast they go; it keeps the trainer, physics, laps, numbers and handlebars.
   Everything the frame says back is checked (course/world-check.ts) before it is used. */
import * as THREE from 'three';
import { checkJourney, checkLook, checkRoute, clip, linkModules, type Journey, type Look, type Point3 } from '../course/world-check';

export const KIT_VERSION = 1;
export type WorldFiles = Record<string, { type: string; buf: ArrayBuffer }>;

/** The frame's own page: its rules, the 3D library, and the small piece of code that loads the world and gives it the kit.
 *  Kept as text and handed over as srcdoc, so the browser treats it as a stranger to the ride. origin: where /vendor/three/ is. */
export const frameHtml = (origin: string): string => {
  const V = origin + '/vendor/three/';
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob: ${V}; style-src 'unsafe-inline'; img-src blob: data:; media-src blob: data:; connect-src blob: data:; font-src blob: data:; worker-src blob:">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{display:block;width:100vw;height:100vh}</style>
<script type="importmap">{"imports":{"three":"${V}three.module.js","three/addons/":"${V}jsm/"}}<\/script>
</head><body><script type="module">
const P = parent;                                   // taken now: a world could replace window.parent later
let nonce = null;                                   // from the ride with the files; every message carries it back
const say = m => P.postMessage({ ...m, n: nonce }, '*');
const where = s => { const m = /blob:[^\\s)]+?:(\\d+):(\\d+)/.exec(String(s || '')); return m ? ' (line ' + m[1] + ')' : ''; };
addEventListener('error', e => say({ t: 'error', message: String(e.message || e.error || 'Something went wrong') + (e.lineno ? ' (line ' + e.lineno + ')' : '') }));
addEventListener('unhandledrejection', e => { const r = e.reason; say({ t: 'error', message: String(r && r.message || r) + where(r && r.stack) }); });
const three = import('three');                     // started now, waited for when needed: the files may arrive first
const linkModules = ${linkModules.toString()};
let THREE = null, files = {}, urls = {}, world = null, frame = null, renderFn = null;
const each = [];
const fileUrl = name => { name = String(name).replace(/^\\.?\\//, ''); const f = files[name]; if (!f) return null; return urls[name] || (urls[name] = URL.createObjectURL(new Blob([f.buf], { type: f.type }))); };
addEventListener('message', async e => {
  if (e.source !== P) return;
  const m = e.data;
  if (m.t === 'files') nonce = m.n;
  THREE = THREE || await three;
  if (m.t === 'files') {
    files = m.files; urls = {};
    if (!files['world.js']) { say({ t: 'error', message: 'There is no world.js in this folder.' }); return; }
    const read = f => files[f] ? new TextDecoder().decode(files[f].buf) : undefined;
    world = await import(linkModules(read, 'world.js', text => URL.createObjectURL(new Blob([text], { type: 'text/javascript' }))));
    const route = Array.isArray(world.route) ? world.route.map(p => Array.isArray(p) ? p.map(Number) : [Number(p.x), Number(p.y), Number(p.z)]) : null;
    let journey = null; try { journey = world.journey ? JSON.parse(JSON.stringify(world.journey)) : null; } catch (e) {}
    let look = null; try { look = world.look ? JSON.parse(JSON.stringify(world.look)) : null; } catch (e) {}
    say({ t: 'hello', name: String(world.name || ''), route, look, journey });
  }
  if (m.t === 'init') build(m);
  if (m.t === 'frame') frame = m;
});
const pose = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() });
async function build(m) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(m.fov, innerWidth / innerHeight, 0.1, 20000);
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  const P = m.road, N = P.length / 3, LEN = m.length, pt = i => { i = ((i % N) + N) % N; return new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); };
  const points = Array.from({ length: N }, (_, i) => pt(i)), tang = points.map((_, i) => pt(i + 1).sub(pt(i - 1)).normalize());
  const at = (s, out = pose()) => { const f = (((s % LEN) + LEN) % LEN) / LEN * N, i = Math.floor(f) % N, j = (i + 1) % N, k = f - Math.floor(f);
    out.p.lerpVectors(points[i], points[j], k); out.t.lerpVectors(tang[i], tang[j], k).normalize(); out.r.set(-out.t.z, 0, out.t.x).normalize(); return out; };
  const CELL = 64, grid = new Map(), key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
  points.forEach((p, i) => { const k = key(p.x, p.z); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  const near = (x, z) => { let best = 1e18, bi = 0; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const i of grid.get(key(x + dx * CELL, z + dz * CELL)) || []) { const d = (points[i].x - x) ** 2 + (points[i].z - z) ** 2; if (d < best) { best = d; bi = i; } }
    if (best === 1e18) for (let i = 0; i < N; i += 4) { const d = (points[i].x - x) ** 2 + (points[i].z - z) ** 2; if (d < best) { best = d; bi = i; } }
    const p = points[bi], t = tang[bi], side = Math.sign((x - p.x) * -t.z + (z - p.z) * t.x) || 1; return { d: Math.sqrt(best), s: bi / N * LEN, y: p.y, side }; };
  const state = { s: +m.s || 0, lap: 0, speed: 0, time: 0, dt: 0, gradient: 0 };      // s: where the rider begins (a journey picks up where the last ride stopped)
  const kit = { THREE, scene, camera, renderer, state, version: ${KIT_VERSION},
    road: { points, length: LEN, at, near, lane: m.lane, width: 7 },
    file: fileUrl,
    texture: (name, o = {}) => { const u = fileUrl(name); if (!u) throw new Error('No file called ' + name + ' in the world folder'); const t = new THREE.TextureLoader().load(u);
      if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.repeat) t.repeat.set(...[].concat(o.repeat, o.repeat).slice(0, 2)); t.anisotropy = 8; return t; },
    onFrame: fn => each.push(fn), setRender: fn => { renderFn = fn; },
    random: seed => { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
    light: look => { try { say({ t: 'look', look: JSON.parse(JSON.stringify(look)) }); } catch (e) {} } };
  if (typeof world.default !== 'function') throw new Error('world.js needs an "export default function" that builds the world');
  await world.default(kit);
  say({ t: 'built' });
  let last = performance.now(), fv = 0;
  const tick = now => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (frame) { camera.position.fromArray(frame.p); camera.quaternion.fromArray(frame.q); if (frame.fov !== fv) { fv = camera.fov = frame.fov; camera.updateProjectionMatrix(); }
      Object.assign(state, { s: frame.s, lap: frame.lap, speed: frame.v, time: frame.time, gradient: frame.grade }); }
    state.dt = dt;
    for (const fn of each.slice()) { try { fn(state, dt); } catch (e) { each.splice(each.indexOf(fn), 1); say({ t: 'error', message: 'In onFrame: ' + String(e && e.message || e) + where(e && e.stack) }); } }
    try { renderFn ? renderFn(dt) : renderer.render(scene, camera); } catch (e) { if (renderFn) { renderFn = null; say({ t: 'error', message: 'In setRender: ' + String(e && e.message || e) + where(e && e.stack) }); } }
  };
  requestAnimationFrame(tick);
}
<\/script></body></html>`;
};

/** What the ride asks of a world that brings its own picture (plans 27 and 28 use the same). */
export interface SandboxWorld {
  /** the world's own route, checked, or null for the ride's own road */ route: Point3[] | null;
  journey: Journey | null; name: string;
  /** how the world is lit (the defaults until it says) */ look: Look;
  /** still loading or building: the loading screen waits (up to a minute) */ busy: boolean;
  built: boolean; error: string | null; box: HTMLIFrameElement;
  /** once the road is made: its evenly spaced points, lap length, the rider's lane and where they begin */
  setRoad(P: readonly THREE.Vector3[], len: number, lane: number, start?: number): void;
  /** each frame, after the camera has moved */ step(lap: number, v: number, s: number, time: number, grade: number): void;
  /** a changed world, while riding: 'route' when its route changed (the ride must start again) */ reload(files: WorldFiles): Promise<'route' | 'error' | 'ok'>;
  remove(): void;
}

const LOAD_MS = 20000, BUILD_MS = 60000, MAX_ERRORS = 20;

/** Builds the frame under the ride and hands it the world's files. Resolves once the world has said hello (or failed). */
export async function buildWorld({ camera, files, onError, onLook, origin = location.origin, buildMs = BUILD_MS }: {
  camera: THREE.PerspectiveCamera; files: WorldFiles; onError: (text: string) => void; onLook?: (look: Look) => void; origin?: string;
  /** how long build() may take before it is reported (a long journey may need more) */ buildMs?: number;
}): Promise<SandboxWorld> {
  const box = document.createElement('iframe');
  box.setAttribute('sandbox', 'allow-scripts');          // and nothing else: no same origin, no forms, no pop-ups, no moving the page
  box.setAttribute('referrerpolicy', 'no-referrer'); box.setAttribute('aria-hidden', 'true'); box.tabIndex = -1; box.id = 'world-frame';
  box.allow = "camera 'none'; microphone 'none'; geolocation 'none'; bluetooth 'none'; usb 'none'; serial 'none'; hid 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'";
  document.body.prepend(box);
  document.documentElement.classList.add('inworld');     // the ride's see-through picture and its buttons on top, the frame under them
  let errors = 0;
  const fail = (text: string) => { me.error = text; me.busy = false; if (errors++ < MAX_ERRORS) onError(text); if (!me.built) calm(true); };
  // a world that failed before it drew anything: a quiet evening sky instead of a black screen, while the ride carries on
  const calm = (on: boolean) => { box.style.visibility = on ? 'hidden' : ''; document.documentElement.classList.toggle('calm', on); };
  const setLook = (l: unknown) => { const k = checkLook(l); if (k) { me.look = k; onLook?.(k); } };
  let hello = false, ready = () => {}, init: { t: 'init'; road: Float32Array; length: number; lane: number; fov: number; s: number } | null = null, watchdog = 0;
  const me: SandboxWorld = {
    route: null, journey: null, name: '', look: checkLook({})!, busy: true, built: false, error: null, box,
    setRoad(P, len, lane, start = 0) {
      const a = new Float32Array(P.length * 3); P.forEach((v, i) => { a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; });
      init = { t: 'init', road: a, length: len, lane, fov: camera.fov, s: +start || 0 }; sendInit();
    },
    step(lap, v, s, time, grade) {
      if (pendingLook !== undefined) { setLook(pendingLook); pendingLook = undefined; }
      camera.updateMatrixWorld(); camera.getWorldPosition(p); camera.getWorldQuaternion(q);
      send({ t: 'frame', p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w], fov: camera.fov, s, lap, v, time, grade });
    },
    async reload(next) {
      const was = JSON.stringify(me.route); await start(next);
      if (hello && JSON.stringify(me.route) !== was) return 'route';
      sendInit();
      return me.error ? 'error' : 'ok';
    },
    remove() { clearTimeout(watchdog); box.remove(); removeEventListener('message', listen); },
  };
  const sendInit = () => {
    if (!init) return;
    if (!hello || me.error) { me.busy = false; return; }
    send({ ...init, road: init.road.slice(0) });
    clearTimeout(watchdog); watchdog = window.setTimeout(() => { if (!me.built && !me.error) fail(`The world did not finish building within ${Math.round(buildMs / 1000)} seconds.`); }, buildMs);
  };
  const listen = (e: MessageEvent) => {
    if (e.source !== box.contentWindow || e.origin !== 'null') return;       // only our own frame, and only while it is still a stranger
    const m = e.data as Record<string, unknown> | null; if (!m || typeof m !== 'object' || m['n'] !== nonce) return;      // and only this load of it: a page it navigated to does not know the nonce
    if (m['t'] === 'hello' && !hello) {
      hello = true; me.name = clip(m['name'], 40) || me.name;
      const r = checkRoute(m['route']);
      if (m['route'] && !r) onError('The route in world.js was not used: it needs 8 or more points, each [x, height, z] in metres, within 30 km of the middle. The ride uses its own road instead.');
      me.route = r; me.journey = checkJourney(m['journey'], !!r); setLook(m['look']);
      ready();
    }
    if (m['t'] === 'look') pendingLook = m['look'];        // applied once a frame, in step(), however often the world sends it
    if (m['t'] === 'built' && hello && !me.built) { clearTimeout(watchdog); me.busy = false; me.built = true; calm(false); }
    if (m['t'] === 'error') { fail(clip(m['message'], 1500)); ready(); }
  };
  addEventListener('message', listen);
  const send = (m: object) => box.contentWindow?.postMessage(m, '*');      // '*': the frame has no origin to name
  // the sandbox cannot stop a frame navigating itself, so a page that loads without our asking ends the world there
  // (the request has gone by then: what it can carry is the world's own files and the rider's pose and speed, nothing of the ride's)
  let asked = false, nonce = '', pendingLook: unknown = undefined;
  box.addEventListener('load', () => {
    if (asked) { asked = false; return; }
    asked = true; box.srcdoc = '<!doctype html>'; me.built = false; hello = true;
    fail('The world tried to open a web page, so it was stopped. A world cannot reach the internet.');
  });
  const p = new THREE.Vector3(), q = new THREE.Quaternion();
  // load the frame afresh and hand it the world's files; it answers with the world's name, its route if it has one, and its light
  const start = async (fs: WorldFiles) => {
    hello = false; me.error = null; me.busy = true; me.built = false; errors = 0; clearTimeout(watchdog);
    const helloed = new Promise<void>(r => { ready = r; });
    const loaded = new Promise(r => box.addEventListener('load', r, { once: true })); asked = true; box.srcdoc = frameHtml(origin); await loaded;
    const copy: WorldFiles = {}; for (const [k, f] of Object.entries(fs)) copy[k] = { type: f.type, buf: f.buf.slice(0) };
    nonce = crypto.randomUUID();
    send({ t: 'files', files: copy, n: nonce });
    await Promise.race([helloed, new Promise(r => setTimeout(r, LOAD_MS))]);
    if (!hello && !me.error) fail('world.js did not load within 20 seconds.');
  };
  await start(files);
  return me;
}
