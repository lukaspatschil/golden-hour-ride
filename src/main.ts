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
import * as renderer from './scene/renderer';
import * as sky from './scene/sky';
import * as roads from './scene/road';
import * as terrain from './scene/terrain';
import * as grass from './scene/grass';
import * as sheep from './scene/sheep';
import * as pasture from './scene/pasture';
import { buildChalets, buildLights, buildSnowman, type Lights } from './scene/christmas';
import { buildSanta, buildStar } from './scene/christmas-sky';
import * as pines from './scene/pines';
import * as seasons from './scene/seasons';
import * as coastScene from './scene/coast';
import { startYear, startKey, newYear, stepYear, resetYear, movedYear, dials, weatherFor } from './core/seasons';
import * as buildings from './scene/buildings';
import { buildSpatial } from './scene/wienerwald/spatial';
import { buildLandscape } from './scene/wienerwald/landscape';
import { buildBuildings as buildWienerwaldBuildings } from './scene/wienerwald/buildings';
import { buildWoodland } from './scene/wienerwald/woodland';
import { buildRoadside } from './scene/wienerwald/roadside';
import { buildLandmarks } from './scene/wienerwald/landmarks';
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
import { placeWorldSound } from './audio/world';
import { initSound } from './ui/sound';

installGlobalHandlers(window);

/* ---------- what to ride: ?course=leckhampton, ?theme=christmas, ?scenery ---------- */
const params = new URLSearchParams(location.search);
// ?theme=christmas: the same valley under snow at dusk, with lights in the trees and a few chalets
const ENTRY = courseById(params.get('course')), COURSE = ENTRY.id;
const XMAS = params.get('theme') === 'christmas' && ENTRY.scenery.includes('chalets');
// Scenery mode (?scenery): the ride drifts along on its own at a gentle pace with nothing on screen and the weather
// slowly changing, for leaving on in the background. ?scenery=nobars also hides the handlebars.
const SCENERY = params.get('scenery'), scenery = SCENERY !== null;
// the Four Seasons: ?season=spring|summer|autumn|winter or 0–4 is where in the year the ride begins (autumn if none)
const Y0 = ENTRY.scenery.includes('seasons') ? startYear(params.get('season')) : null;
// the Atlantic Coast: the headland in a storm at dusk; ?calm keeps the lightning away unless asked (for tests)
const COAST = ENTRY.scenery.includes('coast');
const WIENERWALD = ENTRY.scenery.includes('wienerwald');

/* ---------- the scene, built in this order: every part draws from one seeded random sequence ---------- */
initLoading(params);
setLoadMsg(`Building ${ENTRY.name}${XMAS ? ' under snow' : ''}…`);
// fetched alongside the images; on failure say why instead of leaving a black screen
const [img, course] = await Promise.all([loadImages(), loadCourse(ENTRY)]).catch((err: Error) => { loadingFailed(err.message); throw err; });
const { renderer: gl, scene, camera } = renderer.build($<HTMLCanvasElement>('c'));
const S = sky.build(gl, scene, XMAS);
const real = realCourse(course);
if (real) $('credit').textContent = real.credit + ' ' + real.osm.credit;
initPlaces(COURSE, XMAS, Y0 === null ? null : startKey(Y0));
const road = roads.line(course.file), LEN = road.len;
const open = Y0 === null ? null : seasons.openCountry(road);
const ground = terrain.build(scene, road, real, S, img, XMAS, open, COAST);
const wwSpatial = real && WIENERWALD ? buildSpatial(road, ground, real) : null;
const wwLand = real && wwSpatial ? buildLandscape(scene, road, ground, real, wwSpatial) : null;
const tarmac = roads.build(scene, road, img, XMAS, WIENERWALD);
const verge = grass.build(scene, road, ground, XMAS, wwSpatial && wwLand ? (x, z, d, i) => {
  if (wwSpatial.blocked(x, z, 1.4) || wwSpatial.nearCommercial(x, z, 4.8)) return 0;
  const vd = wwSpatial.villageAt(i);
  if (vd >= 3) return d < 5.6 ? 0 : 0.24; // paved Gehsteig clear + neat mown residential lawn
  if (d < 4.15) return 0;                 // clean rural gravel Bankett so Leitpflöcke read clearly
  if (wwLand.isVineyard(x, z)) return d < 6.4 ? 0.42 : 0; // grassy verge along roadside edge before vineyard rows begin
  return real && real.wood(x, z) ? 0.55 : 1;
} : undefined);
const built: Record<string, unknown> = {};       // build counts, for checking
let stamps: sheep.Stamp[] = [];
if (real && ENTRY.scenery.includes('sheep')) { const sh = sheep.build(scene, road, ground, real); stamps = sh.stamps; Object.assign(built, sh.built); }
const meadow = pasture.build(scene, road, ground, verge, stamps, XMAS, wwLand?.suppress);
const xl: Lights = { p: [], c: [] };
const chalets = XMAS ? buildChalets(scene, road, ground, xl) : [];
if (XMAS) built['chalets'] = chalets.length;
const snow = XMAS ? buildSnowman(scene, road, ground, chalets) : null;
if (snow?.at) built['snowman'] = snow.at;
const wwWood = real && wwSpatial ? buildWoodland(scene, road, ground, real, wwSpatial) : null;
const trees = COAST || wwWood ? null : pines.build(scene, road, ground, real, chalets, xl, XMAS, snow?.at ?? null, open);
const lane = open && seasons.build(scene, road, open, [ground.mat, verge.mat, meadow], trees!);
const lights = buildLights(scene, xl);
if (lights) built['lights'] = lights;
if (real && wwSpatial) {
  const wwBuildings = buildWienerwaldBuildings(scene, road, ground, real, wwSpatial);
  const wwRoadside = buildRoadside(scene, road, ground, real, wwSpatial);
  const wwLandmarks = buildLandmarks(scene, road, ground, wwSpatial, img);
  built['wienerwald'] = {
    ...wwBuildings, ...wwWood, ...wwRoadside, ...wwLandmarks,
    droppedRoadOverlap: wwSpatial.droppedRoadOverlap,
    nudgedFromRoad: wwSpatial.nudgedFromRoad,
    vineyards: wwLand?.vineyards,
    horizonTris: wwLand?.horizonTris ?? 0,
  };
} else if (real) buildings.build(scene, road, ground, real);
clouds.build(scene, S.sunFlat);
dust.build(scene, S.hazeLum);
if (real && ENTRY.scenery.includes('quarry-smoke')) { const smoke = quarry.build(scene, ground, real); if (smoke) built['smoke'] = smoke; }
const sky2 = weather.build({ renderer: gl, scene, camera, sky: S, terrainMat: ground.mat, roadMat: tarmac.mat, scenery, seasons: !!lane, coast: COAST });
const { wx, setWeather } = sky2;
initWeather(setWeather, XMAS);
if (COAST) setWeather('storm', true);
const bars = cockpit.build(scene);
const post = lens.build(gl, scene, camera, S.hazeLum, COAST);
const santa = XMAS ? buildSanta(scene, camera, wx, d => st.santaBells?.(d)) : null;     // last: it draws from the seeded sequence

/* ---------- the ride state, input and UI ---------- */
const st = createState(course.file.start);
st.lane = laneOf(ENTRY);
st.haze = S.hazeCol; st.built = built;
st.goNear = (x, z) => {                // for checking: ride to the road nearest a point
  let b = 0, bd = 1e12;
  for (let i = 0; i < road.n; i++) { const p = road.P[i]!, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }
  st.s = Math.max(0, b * LEN / road.n - 60); return Math.round(Math.sqrt(bd));
};
st.weather = (n, i) => setWeather(n, i);
st.weatherNow = sky2.now;
st.lens = () => post.read();
st.hoodX = side => bars.hoodX(side, camera);
initInput(LEN);
// The ride file: a real course also gets its true position, so the ride draws on the map; the invented valley has none to give.
const tcxPlace = tcxCourse(ENTRY.name, course.file, road);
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
initRideLog(ENTRY);
initVoice(setWeather, XMAS);
initAudio(XMAS, COAST);
placeChristmasSound(chalets, camera);
placeWorldSound(camera, road, LEN, COURSE, XMAS, built, lane ? () => st.year ?? 0 : null);
initSound();
const pacerRider = buildRider(scene, false), ghostRider = buildRider(scene, true), liveRigs = liveRiderRigs(scene);
initPacer(pacerRider);
initGhost(ghostRider, COURSE);
initMinimap(road);
// a bare / with a server shows the title screen over the standing scene; any ride parameter rides straight away
const title = online() && shouldShowTitle(location.search);
if (title) skipQuote();
if (!scenery) initAccount(title);
// live riders: on the title screen only who is online; riding, this road's riders too. Never in scenery mode.
if (!scenery) startLive(title ? null : { id: COURSE, version: ENTRY.version, len: LEN }, buildId());
// "Start with X": 5 m behind where X should be now, then once onto X when their first position comes in
const join = scenery ? null : parseJoin(location.search);
if (join) st.s = joinStart(join, Date.now(), LEN);
let joining = !!join;
// the lap post: by course id, so a new course gets the plain kilometre stone until someone picks its own
const marker: lapPost.Marker = XMAS ? 'lantern' : COURSE === 'leckhampton' ? 'milestone' : 'kmstone';
const lapPose = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() };
const gaze = initLook();
if (!scenery) initLaps({ course: COURSE, len: LEN, start: course.file.start, slope: s => road.at(s, lapPose).t.y,
  post: lapPost.build(scene, road, ground.meshH, course.file.start, st.lane <= 0 ? 1 : -1, marker), hoodX: () => bars.hoodX(1, camera) });
// the first time someone opens the ride in this browser, Devices opens by itself as the "get ready" step
if (!scenery && firstVisit()) setDevices(true);
if (scenery) { setClean(true); st.target = st.power = 90; if (SCENERY === 'nobars') bars.rig.visible = false; }

/* ---------- the frame loop ---------- */
const clock = new THREE.Clock(), view = cockpit.createView(camera, road, bars.body, gaze), pose = view.pose;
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
  U.time.value += dt;
  road.at(st.s, pose);
  physicsStep(st, dt, { slope: pose.t.y, scenery });
  if (lane) {                                    // the year: one season a lap, the weather with it
    const y = st.year = stepYear(yearRide, st.s, course.file.start, LEN), w = weatherFor(y);
    lane.update(dials(y));
    if (w !== year) { setWeather(w, !year); year = w; }
  } else if (scenery) {
    sceneT += dt;
    if (sceneT >= SCENE_PLAN[sceneI]![1]) { sceneT = 0; sceneI = (sceneI + 1) % SCENE_PLAN.length; setWeather(SCENE_PLAN[sceneI]![0]); }
  }
  if (!st.stopped && st.time - st.sampled >= 1 && st.track.length < 43200) {          // one point a second for the ride file, up to twelve hours
    st.sampled = st.time; st.track.push([Date.now(), pose.p.x, pose.p.y, pose.p.z, st.dist, st.v, st.power, st.s, heartRate(), cadence()]);
    sendPos(st.trainer ? 'trainer' : 'slider');                                       // and where you are to the others, as often
  }
  st.s = (st.s + st.v * dt) % LEN;
  st.grade += (pose.t.y * 100 - st.grade) * Math.min(1, dt * 2);

  view.follow(st.s, st.v, st.power, dt);
  U.meadow.value.set(pose.p.x + pose.t.x * 78, pose.p.z + pose.t.z * 78);      // most of the meadow sits in front of you
  snow?.step(U.time.value); santa?.step(U.time.value); star?.(U.time.value);
  updatePacer(road, dt);
  updateGhost(dt);
  if (!scenery) updateLaps(dt, !!(gaze.yaw || gaze.pitch));
  const now = Date.now(), them = join && joining ? peerOf(join.uid) : undefined;
  if (them) { joining = false; const s = joinCorrect(st.s, them, now, LEN); if (s !== null) { st.s = s; movedYear(yearRide); } }
  const list = opponents(st.s, pacer, ghost, liveRiders(now), LEN);
  for (const o of list) if (o.kind !== 'peer') {                                  // the pacer and the ghost, on their lines
    const r = o.kind === 'pacer' ? pacerRider : ghostRider;
    road.at(o.s, r.pose); place(r, laneAt(st.lane, o.lane));
  }
  updateNameTags(camera, liveRigs(road, list, st.lane, dt));
  sky2.stepWeather(dt);
  sky2.rainVel.copy(pose.t).multiplyScalar(st.v);
  // sun shadow box travels with the rider, pushed forward into the view
  S.sun.target.position.copy(pose.p).addScaledVector(pose.t, 70);
  S.sun.position.copy(S.sun.target.position).addScaledVector(S.sunDir, 350);
  verge.update(camera.position);
  post.aim(S.sunDir, wx, st.v);
  updateAudio(dt, wx.rain);
  updateHud(dt, bars.drawHeadUnit, list, () => bars.hoodX(-1, camera), !!(gaze.yaw || gaze.pitch));
  updateMinimap(list);
  shore?.step();
  post.composer.render();
}

function tick() {
  try {                                // one bad frame must not stop the ride
    const t0 = performance.now();
    frame(Math.min(clock.getDelta(), 0.05));
    st.frameMs = performance.now() - t0;          // for the frame-time test
    if (first && loadingDone(performance.now(), title)) first = false;
  } catch (err) {
    report('frame', err);
    if (!frameFailed) { frameFailed = true; setTimeout(() => { throw err; }); }   // surface the first one as an uncaught error, so tests and devtools see it
  }
  requestAnimationFrame(tick);
}
tick();
