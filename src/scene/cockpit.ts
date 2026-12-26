import * as THREE from 'three';
import { canvas2d } from './util';
import { st } from '../state';
import type { Route } from '../course/route';
import { stepGaze, type Gaze } from '../core/gaze';

const V3 = THREE.Vector3;

/** The handlebars, front tyre and head unit, on the body: the body faces up the road and the head (the camera) turns on top of it. */
export function build(scene: THREE.Scene) {
  const rig = new THREE.Group(), body = new THREE.Group();
  rig.position.set(0, -0.33, -0.5);
  scene.add(body); body.add(rig);
  const [huC, huG] = canvas2d(128, 224);
  const huTex = new THREE.CanvasTexture(huC); huTex.colorSpace = THREE.SRGBColorSpace;
  const half = [[.205, -.135, .05], [.21, -.13, -.05], [.21, -.07, -.105], [.205, -.005, -.085], [.19, 0, -.02], [.14, 0, 0], [0, 0, 0]] as const;
  const pts = [...half, ...half.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2]] as const)].map(p => new V3(...p));
  const tape = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.82 });
  const gloss = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.35, metalness: 0.3 });
  rig.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, 0.0135, 12), tape));
  for (const sx of [-1, 1]) {                              // brake hoods: short and low, a rounded end to each side of the bar, not a post
    const hood = new THREE.Mesh(new THREE.CapsuleGeometry(0.0165, 0.03, 6, 14), gloss);
    hood.position.set(sx * 0.208, -0.002, -0.108); hood.rotation.x = -1.35; rig.add(hood);
  }
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.03, 0.12), gloss); stem.position.set(0, -0.004, 0.06); rig.add(stem);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.009, 0.085), gloss); arm.position.set(0, 0.012, -0.036); arm.rotation.x = 0.33; rig.add(arm);   // the out-front mount, from the bar to the computer
  const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.03, 16).rotateZ(Math.PI / 2), gloss); rig.add(clamp);
  const unit = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.012, 0.092), gloss); unit.position.set(0, 0.03, -0.075); unit.rotation.x = 0.4; rig.add(unit);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.047, 0.083).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: huTex }));
  screen.position.y = 0.0065; unit.add(screen);
  const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.014, 10, 72), tape); tyre.rotation.y = Math.PI / 2; tyre.position.set(0, -0.66, -0.12); rig.add(tyre);
  rig.traverse(o => { if (o instanceof THREE.Mesh && o !== screen) o.receiveShadow = true; });

  /** The head unit's screen: speed and watts. */
  function drawHeadUnit(kmh: number, w: number) {
    huG.fillStyle = '#d9dccf'; huG.fillRect(0, 0, 128, 224);
    huG.fillStyle = '#16181a'; huG.textAlign = 'center';
    huG.font = '600 58px Helvetica, Arial, sans-serif'; huG.fillText(kmh.toFixed(0), 64, 82);
    huG.font = '600 13px Helvetica, Arial, sans-serif'; huG.fillText('KM/H', 64, 104);
    huG.fillRect(14, 122, 100, 2);
    huG.font = '600 40px Helvetica, Arial, sans-serif'; huG.fillText(w.toFixed(0), 64, 176);
    huG.font = '600 13px Helvetica, Arial, sans-serif'; huG.fillText('WATTS', 64, 198);
    huTex.needsUpdate = true;
  }
  const edge = new V3();
  /** The outer edge of a hood (-1 left, 1 right) on screen, CSS px from the left, so the numbers can keep clear of it. */
  function hoodX(side: -1 | 1, camera: THREE.Camera): number {
    rig.updateWorldMatrix(true, false);
    edge.set(side * 0.225, 0.015, -0.108); rig.localToWorld(edge).project(camera);
    return (edge.x * 0.5 + 0.5) * innerWidth;
  }
  return { rig, body, drawHeadUnit, hoodX };
}

const UP_AXIS = new V3(0, 1, 0);

/** The rider's eye: follow the lane, look down the road, lean into bends, rock with the pedals; then the head turns where the gaze says. */
export function createView(camera: THREE.PerspectiveCamera, road: Route<THREE.Vector3>, body: THREE.Object3D, gaze: Gaze) {
  const mk = () => ({ p: new V3(), t: new V3(), r: new V3() });
  const pose = mk(), ahead = mk(), probe = mk(), look = new V3();
  let lean = 0, phase = 0;
  return {
    pose,
    /** a course's own view on top of ours, before the bike and the gaze follow it (the downhill) */
    steer: null as ((pose: ReturnType<typeof mk>, dt: number) => void) | null,
    follow(s: number, v: number, power: number, dt: number) {
      road.at(s, pose); road.at(s + 9, ahead); road.at(s + 4, probe);
      const kappa = -(pose.t.z * probe.t.x - pose.t.x * probe.t.z) / 4;
      lean += (Math.atan(v * v * kappa / 9.81) * 0.55 - lean) * Math.min(1, dt * 3);
      const effort = Math.min(1, power / 300);
      phase += dt * Math.PI * 2 * (power > 5 ? 60 + Math.min(40, power / 8) : 0) / 60;
      const sway = Math.sin(phase);
      camera.position.copy(pose.p).addScaledVector(pose.r, st.lane + sway * 0.004 * effort);
      camera.position.y += 1.52;
      look.copy(ahead.p).addScaledVector(ahead.r, st.lane); look.y += 0.3;
      camera.lookAt(look);
      camera.rotateZ(-lean);
      this.steer?.(pose, dt);
      body.position.copy(camera.position); body.quaternion.copy(camera.quaternion);       // the bike stays facing the road
      stepGaze(gaze, dt, performance.now());
      if (gaze.yaw || gaze.pitch) { camera.rotateOnWorldAxis(UP_AXIS, gaze.yaw); camera.rotateX(gaze.pitch); }
      camera.updateMatrixWorld();                     // name tags and the lens project with this frame's head, not the last
      const fov = 62 + Math.min(v, 20) * 0.75;
      if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
  };
}
