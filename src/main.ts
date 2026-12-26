// Golden Hour Ride: the start-up order. Diagnostics, course, scene, state, input, UI, then the frame loop.
import * as THREE from 'three';
import { installGlobalHandlers, report } from './diag/ring';
import { createState } from './state';
import { step as physicsStep } from './core/physics';
import { tcxCourse } from './strava/strava';
import { rideToTcx } from './export/tcx';
import { firstVisit } from './storage/prefs';
import { $ } from './ui/dom';
import { initLoading, setLoadMsg, loadingFailed, loadingDone, skipQuote } from './ui/loading';
import { U, loadImages } from './scene/util';
import { realCourse } from './scene/real-course';
import { courseById, laneOf } from './course/registry';
import { loadCourse } from './course/format';
import { townHouses } from './course/placement';
import * as renderer from './scene/renderer';
import * as sky from './scene/sky';
import * as roads from './scene/road';
import * as terrain from './scene/terrain';
import * as grass from './scene/grass';
import * as sheep from './scene/sheep';
import * as pasture from './scene/pasture';
import * as vineyards from './scene/vineyards';
import * as landuse from './scene/landuse';
import * as churches from './scene/churches';
import * as aqueduct from './scene/aqueduct';
import * as sights from './scene/sights';
import { LANDUSE } from './course/format';
import * as tracks from './scene/tracks';
import * as horizon from './scene/horizon';
import { buildChalets, buildLights, buildSnowman, type Lights } from './scene/christmas';
import { buildSanta, buildStar } from './scene/christmas-sky';
import * as pines from './scene/pines';
import * as seasons from './scene/seasons';
import * as coastScene from './scene/coast';
import { startYear, startKey, newYear, stepYear, resetYear, movedYear, dials, weatherFor } from './core/seasons';
import * as buildings from './scene/buildings';
import * as clouds from './scene/clouds';
import * as dust from './scene/dust';
import * as quarry from './scene/quarry-smoke';
import * as weather from './scene/weather';
import * as cockpit from './scene/cockpit';
import * as lens from './scene/lens';
import * as lapPost from './scene/lap-post';
import { buildRider, place, liveRiderRigs } from './scene/riders';
import { opponents, laneAt } from './core/opponents';
import { toast } from './ui/toast';
import { initPlaces, initWeather, initInput, initMenu, setClean } from './ui/menu';
import { setDevices, initDevicesPanel } from './ui/devices-panel';
import { initHelp } from './ui/help';
import { initDone } from './ui/done';
import { initRideLog } from './ui/ride-log';
import { initPacer, updatePacer, pacer } from './ui/pacer';
import { initGhost, updateGhost, ghost } from './ui/ghost';
import { updateNameTags } from './ui/name-tags';
import { updateHud } from './ui/hud';
import { initStream } from './ui/stream';
import { initLaps, updateLaps } from './ui/laps';
import { initMinimap, updateMinimap } from './ui/minimap';
import { initGroupList } from './ui/group-list';
import { initLook } from './ui/look';
import { initAccount } from './ui/title';
import { shouldShowTitle } from './ui/title-logic';
import { online } from './net/auth';
import { startLive, sendPos, liveRiders, peerOf } from './net/live';
import { parseJoin, joinStart, joinCorrect } from './net/join';
import { buildId } from './diag/build-id';
import { initTrainer, cadence } from './devices/trainer';
import { initHeartRate, heartRate } from './devices/heart-rate';
import { initController } from './devices/controller';
import { initVoice } from './voice/voice';
import { initAudio, update as updateAudio, thunder } from './audio/wind';
import { placeChristmasSound } from './audio/christmas';
import { placeWorldSound, worldBed } from './audio/world';
import type { Look } from './course/world-check';
import { initSound } from './ui/sound';

installGlobalHandlers(window);

/* ---------- what to ride: ?course=leckhampton, ?theme=christmas, ?scenery ---------- */
const params = new URLSearchParams(location.search);
// ?theme=christmas: the same valley under snow at dusk, with lights in the trees and a few chalets
// ?world=<id>: one of your own worlds (plan 26), kept in this browser and drawn in a sandboxed frame under the ride. The valley's
// course gives the scene its parts, all hidden; the world's own route, if it has one, is the road.
const WORLD = /^[a-z0-9]{4,12}$/.test(params.get('world') ?? '') ? params.get('world') : null;      // the ids the store gives out
// ?journey=highlands (plan 27): one long open road ridden over several days, a world of ours run in the same sandbox
const JOURNEY = !WORLD && params.get('journey') === 'highlands' ? 'highlands' : null;
// ?challenge=downhill (plan 28): climb to a pass and race down, steering and braking; a world of ours like the journey (&from=top: at the summit)
const CHALLENGE = !WORLD && !JOURNEY && params.get('challenge') === 'downhill' ? 'downhill' : null, TRIP = JOURNEY || CHALLENGE;
const ENTRY = courseById(WORLD || TRIP ? null : params.get('course')), COURSE = ENTRY.id;
const XMAS = !WORLD && !TRIP && params.get('theme') === 'christmas' && ENTRY.scenery.includes('chalets');
// Scenery mode (?scenery): the ride drifts along on its own at a gentle pace with nothing on screen and the weather
// slowly changing, for leaving on in the background. ?scenery=nobars also hides the handlebars.
const SCENERY = params.get('scenery'), scenery = SCENERY !== null;
// the Four Seasons: ?season=spring|summer|autumn|winter or 0–4 is where in the year the ride begins (autumn if none)
const Y0 = ENTRY.scenery.includes('seasons') ? startYear(params.get('season')) : null;
// ?still (tests): the world stands still (wind, clouds, weather, physics, the head's sway), so two shots compare pixel for pixel
const STILL = params.has('still');
// the Atlantic Coast: the headland in a storm at dusk; ?calm keeps the lightning away unless asked (for tests)
const COAST = ENTRY.scenery.includes('coast');

/* ---------- the scene, built in this order: every part draws from one seeded random sequence ---------- */
initLoading(params);
setLoadMsg(`Building ${ENTRY.name}${XMAS ? ' under snow' : ''}…`);
// fetched alongside the images; on failure say why instead of leaving a black screen
const [img, course] = await Promise.all([loadImages(), loadCourse(ENTRY)]).catch((err: Error) => { loadingFailed(err.message); throw err; });
const stored = WORLD ? await import('./storage/my-worlds').then(m => m.get(WORLD)).catch(() => undefined) : undefined;
if (WORLD && !stored) { location.replace('/'); await new Promise(() => {}); }        // gone from this browser: back to the start
if (stored && !(stored.files && typeof stored.files === 'object' && stored.files['world.js']?.buf instanceof ArrayBuffer)) {     // damaged in the store
  loadingFailed('This world is damaged in this browser. Open its folder again from Course → Your worlds…'); await new Promise(() => {});
}
const trip = TRIP ? await import('./ui/journey') : null, dh = CHALLENGE ? await import('./ui/downhill') : null;
if (trip) setLoadMsg(CHALLENGE ? 'Pumping up the tyres…' : 'Packing the panniers…');
const files = stored?.files ?? (trip ? await trip.journeyFiles(JOURNEY ? '/journeys/' + JOURNEY + '/' : '/challenges/' + CHALLENGE + '/').catch((err: Error) => { loadingFailed(err.message); throw err; }) : null);
const { renderer: gl, scene, camera } = renderer.build($<HTMLCanvasElement>('c'), !!files);
const worldSay = (t: string) => void import('./ui/my-worlds').then(m => m.worldError(t));
let lookOf: (l: Look) => void = () => {};
if (stored) setLoadMsg('Opening your world…');
const world = files ? await (await import('./scene/world-sandbox')).buildWorld({ camera, files, onError: worldSay, onLook: l => lookOf(l), ...(TRIP ? { buildMs: 90000 } : {}) }) : null;
const S = sky.build(gl, scene, XMAS);
const real = realCourse(course);
if (real) $('credit').textContent = real.credit + ' ' + real.osm.credit;
initPlaces(COURSE, XMAS, Y0 === null ? null : startKey(Y0), WORLD, JOURNEY ? 'journey' : CHALLENGE ? 'downhill' : null);
const road = roads.line(course.file);       // the scene's road; ride is the one ridden (a world's own, or the same)
const ride = world?.route ? roads.fromPoints(world.route) : road, LEN = ride.len, RIDE_ID = WORLD ? 'world-' + WORLD : JOURNEY ? 'journey-' + JOURNEY : CHALLENGE ? 'challenge-' + CHALLENGE : COURSE;
const open = Y0 === null ? null : seasons.openCountry(road);
const ground = terrain.build(scene, road, real, S, img, XMAS, open, COAST, !!real && ENTRY.scenery.includes('forest'));
if (course.file.far) horizon.build(scene, course.file.far, ground);
if (real?.landuse) { const t0 = performance.now(); landuse.paint(ground, real); console.log(`TIMING P2 landuse ${(performance.now() - t0).toFixed(1)} ms`); }
if (real?.ground) { const t0 = performance.now(); landuse.ground(ground, real, gl); console.log(`TIMING P3 ground ${(performance.now() - t0).toFixed(1)} ms`); }
// fields, villages and allotments (landuse.bin): no meadow tufts, a mown strip by the tarmac
const tilled = real?.landuse ? (x: number, z: number) => { const c = real.use(x, z) & 7; return c === LANDUSE.farmland || c === LANDUSE.residential || c === LANDUSE.allotments; } : null;
const tarmac = roads.build(scene, road, img, XMAS);
const houses = real && ENTRY.scenery.includes('town') ? buildings.drawn(real, road, ground.meshH) : undefined;
const cells = real && ENTRY.scenery.includes('vines') ? vineyards.inRows(real, road, ground.tRoad!) : undefined, rowsAt = cells?.at;
const [inTown, lone] = houses ? townHouses(houses) : [], paved = inTown && buildings.nearHouse(inTown, 18), loneYard = lone && buildings.nearHouse(lone, 18);
const yard = paved && loneYard && ((x: number, z: number) => paved(x, z) || loneYard(x, z));
const kerb = paved && tarmac.pave(paved, ground.meshH);      // town streets have pavements; a lone chapel or hut by the vines doesn't
const mown = rowsAt || yard ? (x: number, z: number) => !!(rowsAt?.(x, z) || yard?.(x, z)) : undefined;      // vine rows, gardens and yards
const onKerb = kerb && ((x: number, z: number) => yard!(x, z) || kerb(x, z));      // no verge tufts on a pavement laid past a park
const verge = grass.build(scene, road, ground, XMAS, real && ENTRY.scenery.includes('forest') ? (x, z) => !!mown?.(x, z) || real.wood(x, z) || !!onKerb?.(x, z) || !!tilled?.(x, z) : mown, onKerb || yard || undefined);
const built: Record<string, unknown> = {};       // build counts, for checking
let stamps: sheep.Stamp[] = [];
if (real && ENTRY.scenery.includes('sheep')) { const sh = sheep.build(scene, road, ground, real); stamps = sh.stamps; Object.assign(built, sh.built); }
const meadow = pasture.build(scene, road, ground, verge, stamps, XMAS, mown, real && ENTRY.scenery.includes('forest') ? (x, z) => real.wood(x, z) || !!tilled?.(x, z) : undefined);     // no meadow tufts on the forest floor, a field or a lawn
const xl: Lights = { p: [], c: [] };
const chalets = XMAS ? buildChalets(scene, road, ground, xl) : [];
if (XMAS) built['chalets'] = chalets.length;
const snow = XMAS ? buildSnowman(scene, road, ground, chalets) : null;
if (snow?.at) built['snowman'] = snow.at;
const trees = COAST ? null : pines.build(scene, road, ground, real, chalets, xl, XMAS, snow?.at ?? null, open, ENTRY.scenery.includes('forest'), houses);
const lane = open && seasons.build(scene, road, open, [ground.mat, verge.mat, meadow], trees!);
const lights = buildLights(scene, xl);
if (lights) built['lights'] = lights;
let vines: ((at: THREE.Vector3) => void) | null = null;
if (real) {
  const house = buildings.build(scene, road, ground, real, ENTRY.scenery.includes('town'), houses);
  if (real.landmarks) { const t0 = performance.now(); built['landmarks'] = churches.build(scene, real, ground.meshH, new Set(houses?.map(h => h.i))); console.log(`TIMING P2 landmarks ${(performance.now() - t0).toFixed(1)} ms`); }
  if (real.landmarks?.aqueduct) { const t0 = performance.now(); built['aqueduct'] = aqueduct.build(scene, real.landmarks.aqueduct); console.log(`TIMING P4 aqueduct ${(performance.now() - t0).toFixed(1)} ms`); }
  if (real.landmarks?.sights) { const t0 = performance.now(); built['sights'] = sights.build(scene, real.landmarks.sights, ground.meshH); console.log(`TIMING P4 sights ${(performance.now() - t0).toFixed(1)} ms`); }
  if (cells) { const v = vineyards.build(scene, road, ground, real, cells, house, tracks.build(scene, real, ground, img)); built['vines'] = v.built; vines = v.update; }
}
clouds.build(scene, S.sunFlat);
dust.build(scene, S.hazeLum);
if (real && ENTRY.scenery.includes('quarry-smoke')) { const smoke = quarry.build(scene, ground, real); if (smoke) built['smoke'] = smoke; }
const sky2 = weather.build({ renderer: gl, scene, camera, sky: S, terrainMat: ground.mat, roadMat: tarmac.mat, scenery, seasons: !!lane, coast: COAST, haze: course.file.far ? 0.3 : 1 });
const { wx, setWeather } = sky2;
initWeather(setWeather, XMAS);
if (COAST) setWeather('storm', true);
const bars = cockpit.build(scene);
const post = lens.build(gl, scene, camera, S.hazeLum, COAST);
const santa = XMAS ? buildSanta(scene, camera, wx, d => st.santaBells?.(d)) : null;     // last: it draws from the seeded sequence

/* ---------- the ride state, input and UI ---------- */
const st = createState(world ? 0 : course.file.start);
st.lane = laneOf(ENTRY);
// a journey: this ride begins where the last one stopped (before anything takes st.s as the start); no laps, ghost, minimap or group
const stepTrip = JOURNEY && trip && world?.route ? trip.startJourney(JOURNEY!, world.route.at(-1)!, ride.P, LEN, world.journey ?? { name: '', stages: [] }) : null;
const DH = dh && world?.route ? dh.startDownhill({ ride, end: world.route.at(-1)!, stages: world.journey?.stages ?? [], camera, body: bars.body, fromTop: params.get('from') === 'top' }) : null;
const openRoad = !!(stepTrip || DH);     // one road to its end: no laps, ghost, minimap or group
st.haze = S.hazeCol; st.built = built;
st.goNear = (x, z) => {                // for checking: ride to the road nearest a point
  let b = 0, bd = 1e12;
  for (let i = 0; i < ride.n; i++) { const p = ride.P[i]!, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }
  st.s = Math.max(0, b * LEN / ride.n - 60); return Math.round(Math.sqrt(bd));
};
st.weather = (n, i) => setWeather(n, i);
st.weatherNow = sky2.now;
st.lens = () => post.read();
st.hoodX = side => bars.hoodX(side, camera);
initInput(LEN);
// The ride file: a real course also gets its true position, so the ride draws on the map; the invented valley has none to give.
const PLACE = world ? world.name || stored?.name || 'Highland journey' : ENTRY.name;
const tcxPlace = tcxCourse(PLACE, course.file, ride);
initDone(ride => rideToTcx(ride ?? st, tcxPlace));
st.toast = toast;
initDevicesPanel();
st.setDevices = setDevices;
initMenu();
initStream(params);
initHelp();
initTrainer();
initHeartRate();
initController(setWeather);
initRideLog(world ? { ...ENTRY, id: RIDE_ID, name: PLACE, region: PLACE } : ENTRY);
initVoice(setWeather, XMAS);
initAudio(XMAS, COAST);
placeChristmasSound(chalets, camera);
placeWorldSound(camera, ride, LEN, COURSE, XMAS, built, lane ? () => st.year ?? 0 : null);
if (world) worldBed(world.look?.sounds ?? null);
initSound();
const pacerRider = buildRider(scene, false), ghostRider = buildRider(scene, true), liveRigs = liveRiderRigs(scene);
initPacer(pacerRider);
if (openRoad) { $('minimap').hidden = true; $<HTMLElement>('ghost').closest<HTMLElement>('.row')!.hidden = true; $('laptarget').closest<HTMLElement>('.fold')!.hidden = true; }
else { initGhost(ghostRider, RIDE_ID); initMinimap(ride); }
initGroupList(ride);
// a bare / with a server shows the title screen over the standing scene; any ride parameter rides straight away
const title = online() && shouldShowTitle(location.search);
if (title) skipQuote();
if (!scenery) initAccount(title);
// live riders: on the title screen only who is online; riding, this road's riders too. Never in scenery mode.
if (!scenery && !world) startLive(title ? null : { id: COURSE, version: ENTRY.version, len: LEN }, buildId());
// "Start with X": 5 m behind where X should be now, then once onto X when their first position comes in
const join = scenery || TRIP ? null : parseJoin(location.search);
if (join) st.s = joinStart(join, Date.now(), LEN);
let joining = !!join;
// the lap post: by course id, so a new course gets the plain kilometre stone until someone picks its own
const marker: lapPost.Marker = XMAS ? 'lantern' : COURSE === 'leckhampton' ? 'milestone' : 'kmstone';
const lapPose = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() };
const gaze = initLook();
if (!scenery && !openRoad) initLaps({ course: RIDE_ID, len: LEN, start: world ? 0 : course.file.start, slope: s => ride.at(s, lapPose).t.y,
  post: lapPost.build(scene, ride, ground.meshH, course.file.start, st.lane <= 0 ? 1 : -1, marker), hoodX: () => bars.hoodX(1, camera) });
// the first time someone opens the ride in this browser, Devices opens by itself as the "get ready" step
if (!scenery && firstVisit()) setDevices(true);
if (scenery) { setClean(true); st.target = st.power = 90; if (SCENERY === 'nobars') bars.rig.visible = false; }
// your own world: it brings its own ground, sky, light and weather, so the valley's parts are hidden and only the handlebars, the
// riders and the lights stay, lit as the world says; the road goes to it once it is made, and in Chrome and Edge its folder is watched
if (world) {
  const keep = new Set<THREE.Object3D>([camera, bars.body, pacerRider.rig, ghostRider.rig]);
  for (const o of scene.children) if (!keep.has(o) && !(o instanceof THREE.Light)) o.visible = false;
  scene.environment = null; scene.fog = null;
  $('wx').replaceChildren(); $('wx').parentElement!.hidden = true;     // no weather of ours
  const worldFog = new THREE.FogExp2(0, 0);       // one fog, updated as the look changes
  lookOf = l => {
    if (l.sun) S.sunDir.set(...l.sun).normalize();
    S.sun.color.set(l.sunColour); S.sun.intensity = 9 * l.sunStrength; S.sun.castShadow = false;
    S.hemi.color.set(l.sky); S.hemi.groundColor.set(l.ground); S.hemi.intensity = 2 * Math.max(0.25, l.sunStrength);
    if (l.fog && l.fogDensity) { worldFog.color.set(l.fog); worldFog.density = l.fogDensity; scene.fog = worldFog; } else scene.fog = null;
  };
  lookOf(world.look);
  world.setRoad(ride.P, LEN, st.lane, st.s);
  st.world = world;                                                      // for testing
  if (stored) $('course').textContent = PLACE + ' ▾';
  if (stored) void import('./ui/my-worlds').then(m => m.watchWorld(stored, async files => {
    $('world-err').hidden = true;
    const how = await world.reload(files);
    if (how === 'route') { toast('The route changed: starting the ride again'); setTimeout(() => location.reload(), 1200); }
    else if (how === 'ok') toast('World reloaded');
  }));
}

/* ---------- the frame loop ---------- */
const clock = new THREE.Clock(), view = cockpit.createView(camera, ride, bars.body, gaze), pose = view.pose;
if (DH) view.steer = DH.view;
// last of the scene: it draws from the seeded sequence
const shore = COAST ? coastScene.build({ renderer: gl, scene, camera, road, ground, roadMat: tarmac.mat, sky: S, dome: sky2.dome, storm: sky2.storm, lensU: post.lensU,
  pose, calm: params.has('calm'), thunder }) : null;
if (shore) { built['coast'] = shore.built; st.flash = shore.flash; }
// the star: over the road ahead where the ride begins (after the title screen, or at a joined rider), then fixed in the sky
const star = XMAS ? buildStar(scene, camera, wx, pose.t, () => $('title').hidden === true) : null;
st.santa = d => santa ? santa.go(U.time.value, d) : 'Christmas ride only';
// scenery mode's weather, in order, and how many seconds each one stays
const SCENE_PLAN: [string, number][] = XMAS ? [['snow', 280], ['mist', 100], ['snow', 180], ['golden', 95]] : [['golden', 200], ['mist', 110], ['rain', 130], ['overcast', 70], ['golden', 90]];
let sceneT = 0, sceneI = 0, first = true, frameFailed = false, year = '';
const yearRide = newYear(Y0 ?? 0);
st.yearReset = () => resetYear(yearRide);

function frame(dt: number) {
  const wdt = STILL ? 0 : dt;          // the world's time, and the camera's sway and lean with it
  U.time.value += wdt;
  ride.at(st.s, pose);
  if (!STILL) physicsStep(st, dt, { slope: pose.t.y, scenery, speed: DH && (v => DH.speed(v, pose.t.y, dt)) });
  if (lane) {                                    // the year: one season a lap, the weather with it
    const y = st.year = stepYear(yearRide, st.s, course.file.start, LEN), w = weatherFor(y);
    lane.update(dials(y));
    if (w !== year) { setWeather(w, !year); year = w; }
  } else if (scenery) {
    sceneT += wdt;
    if (sceneT >= SCENE_PLAN[sceneI]![1]) { sceneT = 0; sceneI = (sceneI + 1) % SCENE_PLAN.length; setWeather(SCENE_PLAN[sceneI]![0]); }
  }
  if (!st.stopped && st.time - st.sampled >= 1 && st.track.length < 43200) {          // one point a second for the ride file, up to twelve hours
    st.sampled = st.time; st.track.push([Date.now(), pose.p.x, pose.p.y, pose.p.z, st.dist, st.v, st.power, st.s, heartRate(), cadence()]);
    sendPos(st.trainer ? 'trainer' : 'slider');                                       // and where you are to the others, as often
  }
  st.s = (st.s + st.v * wdt) % LEN;
  stepTrip?.(dt);
  DH?.step(dt);
  st.grade += (pose.t.y * 100 - st.grade) * Math.min(1, dt * 2);

  view.follow(st.s, st.v, st.power, wdt);
  U.meadow.value.set(pose.p.x + pose.t.x * 78, pose.p.z + pose.t.z * 78);      // most of the meadow sits in front of you
  snow?.step(U.time.value); santa?.step(U.time.value); star?.(U.time.value);
  updatePacer(ride, dt);
  if (!openRoad) updateGhost(dt);
  if (!scenery && !openRoad) updateLaps(dt, !!(gaze.yaw || gaze.pitch));
  const now = Date.now(), them = join && joining ? peerOf(join.uid) : undefined;
  if (them) { joining = false; const s = joinCorrect(st.s, them, now, LEN); if (s !== null) { st.s = s; movedYear(yearRide); } }
  const list = opponents(st.s, pacer, ghost, liveRiders(now), LEN);
  for (const o of list) if (o.kind !== 'peer') {                                  // the pacer and the ghost, on their lines
    const r = o.kind === 'pacer' ? pacerRider : ghostRider;
    ride.at(o.s, r.pose); place(r, laneAt(st.lane, o.lane));
  }
  updateNameTags(camera, liveRigs(ride, list, st.lane, dt));
  if (!world) sky2.stepWeather(wdt);
  sky2.rainVel.copy(pose.t).multiplyScalar(st.v);
  // sun shadow box travels with the rider, pushed forward into the view
  S.sun.target.position.copy(pose.p).addScaledVector(pose.t, 70);
  S.sun.position.copy(S.sun.target.position).addScaledVector(S.sunDir, 350);
  verge.update(camera.position);
  vines?.(camera.position);
  post.aim(S.sunDir, wx, st.v);
  updateAudio(dt, wx.rain);
  updateHud(dt, bars.drawHeadUnit, list, () => bars.hoodX(-1, camera), !!(gaze.yaw || gaze.pitch));
  if (!openRoad) updateMinimap(list);
  if (!STILL) shore?.step();
  if (world) { world.step(st.dist / LEN, STILL ? 0 : st.v, st.s, st.time, st.grade); gl.setClearColor(0x000000, 0); gl.clear(); gl.render(scene, camera); }
  else post.composer.render();
}

function tick() {
  try {                                // one bad frame must not stop the ride
    const t0 = performance.now();
    frame(Math.min(clock.getDelta(), 0.05));
    st.frameMs = performance.now() - t0;          // for the frame-time test
    if (first && !(world?.busy && performance.now() < (TRIP ? 90000 : 60000)) && loadingDone(performance.now(), title)) first = false;      // a world may take up to a minute to build (a journey a minute and a half)
  } catch (err) {
    report('frame', err);
    if (!frameFailed) { frameFailed = true; setTimeout(() => { throw err; }); }   // surface the first one as an uncaught error, so tests and devtools see it
  }
  requestAnimationFrame(tick);
}
tick();
