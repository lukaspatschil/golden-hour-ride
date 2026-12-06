/* Christmas sky: now and then Father Christmas crosses far off over the mountains (a spark, a trail of glitter, and the
   sleigh and reindeer as a small dark shape), and one star stands over the mountains. No lights, and nothing allocated
   per frame. */
import * as THREE from 'three';
import { rnd, canvas2d, U } from './util';
import type { Weather } from './weather';

const V3 = THREE.Vector3;
type Wx = Pick<Weather, 'fog'>;

/** step(t) every frame; go(t, dir) sends him across now (the tests, and every few minutes on its own). onGo: the bells. */
export function buildSanta(scene: THREE.Scene, camera: THREE.PerspectiveCamera, wx: Wx, onGo: (dir: number) => void): { step(t: number): void; go(t: number, d?: number): string } {
  const K = 140, DIST = 3200, LAST = 16, pos = new Float32Array(K * 3), age = new Float32Array(K), ph = new Float32Array(K);
  for (let i = 0; i < K; i++) { age[i] = i / (K - 1); ph[i] = rnd(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aAge', new THREE.BufferAttribute(age, 1)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  const uAmt = { value: 0 };
  const trail = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.time, uAmt, uDpr: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `uniform float uTime, uAmt, uDpr; attribute float aAge, aPh; varying float vA; varying float vHead;
      void main(){
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
        vHead = step(aAge, 0.0001);
        float tw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (5. + aPh * 9.) + aPh * 60.), 3.);
        gl_PointSize = uDpr * mix(2.4 + aPh * 3.2, 13., vHead);
        vA = uAmt * mix(pow(1. - aAge, 1.6) * tw * 0.7, 1., vHead);
      }`,
    fragmentShader: `varying float vA; varying float vHead; void main(){ float r = length(gl_PointCoord - 0.5);
      vec3 c = mix(vec3(1., 0.78, 0.42), vec3(1., 0.93, 0.78), vHead);
      gl_FragColor = vec4(c * vA * (pow(smoothstep(0.5, 0., r), 2.) * 3. + smoothstep(0.22, 0., r) * mix(12., 20., vHead)), 1.); }`,
  }));
  trail.frustumCulled = false; trail.renderOrder = 5; trail.visible = false; scene.add(trail);
  // the sleigh and four reindeer, as one small dark shape against the last of the light
  const [sc, sg] = canvas2d(384, 80); sg.fillStyle = sg.strokeStyle = '#fff'; sg.lineCap = sg.lineJoin = 'round';
  const deer = (x: number, y: number) => {               // one reindeer at full gallop, heading right: legs flung out fore and aft
    sg.beginPath(); sg.ellipse(x, y, 17, 6.5, -0.1, 0, 7); sg.fill();
    sg.lineWidth = 6; sg.beginPath(); sg.moveTo(x + 13, y - 3); sg.lineTo(x + 22, y - 13); sg.stroke();                       // neck
    sg.beginPath(); sg.ellipse(x + 26, y - 15, 6, 3.8, 0.25, 0, 7); sg.fill();                                              // head
    sg.lineWidth = 1.8; sg.beginPath(); sg.moveTo(x + 23, y - 18); sg.lineTo(x + 19, y - 29); sg.lineTo(x + 25, y - 25); sg.moveTo(x + 20, y - 25); sg.lineTo(x + 15, y - 28); sg.stroke();   // antlers
    sg.lineWidth = 3; sg.beginPath(); sg.moveTo(x + 12, y + 3); sg.lineTo(x + 22, y + 9); sg.lineTo(x + 31, y + 7); sg.moveTo(x + 9, y + 4); sg.lineTo(x + 17, y + 14); sg.lineTo(x + 25, y + 15);
    sg.moveTo(x - 12, y + 3); sg.lineTo(x - 23, y + 9); sg.lineTo(x - 31, y + 14); sg.moveTo(x - 9, y + 4); sg.lineTo(x - 17, y + 13); sg.lineTo(x - 27, y + 19); sg.stroke();
    sg.lineWidth = 2.5; sg.beginPath(); sg.moveTo(x - 16, y - 3); sg.lineTo(x - 21, y - 7); sg.stroke();                       // tail
  };
  for (const [dx, dy] of [[330, 30], [262, 36], [194, 32], [126, 38]] as const) deer(dx, dy);
  sg.lineWidth = 1.4; sg.beginPath(); sg.moveTo(318, 28); sg.quadraticCurveTo(200, 40, 84, 42); sg.stroke();                  // the traces
  sg.beginPath(); sg.moveTo(22, 40); sg.quadraticCurveTo(18, 26, 30, 24); sg.lineTo(34, 40); sg.lineTo(74, 40); sg.quadraticCurveTo(86, 40, 88, 28); sg.lineTo(93, 30); sg.quadraticCurveTo(92, 52, 76, 54); sg.lineTo(30, 54); sg.quadraticCurveTo(20, 52, 22, 40); sg.fill();   // the sleigh
  sg.lineWidth = 2.2; sg.beginPath(); sg.moveTo(18, 63); sg.lineTo(84, 63); sg.quadraticCurveTo(98, 62, 98, 50); sg.moveTo(36, 54); sg.lineTo(36, 63); sg.moveTo(72, 54); sg.lineTo(72, 63); sg.stroke();   // runners
  sg.beginPath(); sg.arc(58, 34, 10, 0, 7); sg.fill(); sg.beginPath(); sg.arc(61, 20, 6, 0, 7); sg.fill();                    // Father Christmas
  sg.beginPath(); sg.moveTo(56, 17); sg.quadraticCurveTo(54, 8, 46, 12); sg.lineTo(64, 16); sg.fill();                       // his hat, blown back
  sg.beginPath(); sg.arc(38, 30, 11, 0, 7); sg.fill();                                                                       // the sack
  const stex = new THREE.CanvasTexture(sc), smat = new THREE.SpriteMaterial({ map: stex, color: 0x1b1a2e, transparent: true, fog: false, depthWrite: false, opacity: 0 });
  const sleigh = new THREE.Sprite(smat); sleigh.scale.set(270, 56.25, 1); sleigh.renderOrder = 4; sleigh.visible = false; scene.add(sleigh);
  const TAIL = 20 / 384;                                  // the spark rides at the back of the sleigh, and the glitter falls from there
  let t0 = -1, az0 = 0, dir = 1, next = 45 + rnd() * 60;
  const at = (u: number, out: THREE.Vector3) => {         // up from behind the hills on one side, climbing in one long arc and away over the top
    const da = dir * (u - 0.5) * 1.15, az = az0 + da, el = Math.atan((0.06 + 0.3 * Math.sin(u * Math.PI * 0.62)) * Math.cos(da)) + 0.004 * Math.sin(u * 23);
    return out.set(camera.position.x + Math.sin(az) * Math.cos(el) * DIST, camera.position.y + Math.sin(el) * DIST, camera.position.z + Math.cos(az) * Math.cos(el) * DIST);
  };
  const v = new V3(), f = new V3();
  const go = (t: number, d?: number) => {
    camera.getWorldDirection(f); az0 = Math.atan2(f.x, f.z); dir = d || (rnd() < 0.5 ? -1 : 1); t0 = t;
    stex.repeat.x = dir > 0 ? -1 : 1; stex.offset.x = dir > 0 ? 1 : 0; sleigh.center.set(dir > 0 ? 1 - TAIL : TAIL, 0.4); trail.visible = sleigh.visible = true;
    onGo(dir); return 'Look up';
  };
  const step = (t: number) => {
    if (t0 < 0) { if (t > next && wx.fog < 0.0016) go(t); return; }     // not in mist or rain
    const u = (t - t0) / LAST;
    if (u >= 1.12) { t0 = -1; next = t + 170 + rnd() * 160; trail.visible = sleigh.visible = false; return; }
    const env = Math.max(0, Math.min(1, Math.sin(Math.min(1, u) * Math.PI) * 2.6));
    uAmt.value = env; smat.opacity = env * 0.85;
    for (let i = 0; i < K; i++) { const a = age[i]!, p = ph[i]!; at(Math.max(0, Math.min(1, u) - a * 0.2), v); pos[i * 3] = v.x + (p - 0.5) * 30 * a; pos[i * 3 + 1] = v.y - a * a * 16 - p * 12 * a; pos[i * 3 + 2] = v.z + (ph[(i * 7) % K]! - 0.5) * 30 * a; }
    g.attributes['position']!.needsUpdate = true;
    at(Math.min(1, u), v); sleigh.position.copy(v);
    v.project(camera); at(Math.min(1, u) + 0.012, f).project(camera);             // lean the sleigh along its climb, as the screen shows it
    smat.rotation = Math.atan2(f.y - v.y, Math.abs(f.x - v.x) * camera.aspect) * (f.x < v.x ? -1 : 1);
  };
  return { step, go };
}

/** One star, brighter than a star should be, over the mountains a little right of the road ahead as the ride begins
 *  (wherever that is: the start, a joined rider's place), and in that part of the sky all the way round. It follows the
 *  road's direction while waiting (title screen, the first half second), never the head turned to look around. */
export function buildStar(scene: THREE.Scene, camera: THREE.PerspectiveCamera, wx: Wx, ahead: THREE.Vector3, riding: () => boolean): (t: number) => void {
  const [sc, sg] = canvas2d(256, 256), c = 128;
  const glow = (r: number, a: number) => { const g = sg.createRadialGradient(c, c, 0, c, c, r); g.addColorStop(0, `rgba(255,246,228,${a})`); g.addColorStop(0.25, `rgba(255,236,200,${a * 0.35})`); g.addColorStop(1, 'rgba(255,230,190,0)'); sg.fillStyle = g; sg.fillRect(0, 0, 256, 256); };
  glow(120, 0.16); glow(34, 0.55); glow(9, 1);
  const ray = (len: number, wid: number, a: number, rot: number) => { sg.save(); sg.translate(c, c); sg.rotate(rot); const g = sg.createLinearGradient(0, -len, 0, len); g.addColorStop(0, 'rgba(255,240,215,0)'); g.addColorStop(0.5, `rgba(255,248,235,${a})`); g.addColorStop(1, 'rgba(255,240,215,0)');
    sg.fillStyle = g; sg.beginPath(); sg.moveTo(0, -len); sg.quadraticCurveTo(wid, 0, 0, len); sg.quadraticCurveTo(-wid, 0, 0, -len); sg.fill(); sg.restore(); };
  ray(126, 4.5, 1, 0); ray(72, 4, 0.9, Math.PI / 2); ray(30, 3, 0.5, Math.PI / 4); ray(30, 3, 0.5, -Math.PI / 4);   // a long ray down toward the valley, a shorter one across
  const tex = new THREE.CanvasTexture(sc); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(7, 6.6, 5.9), transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false });
  const star = new THREE.Sprite(mat); star.renderOrder = 3; scene.add(star);
  const DIST = 6000, EL = 0.31;
  let az = 0, fixed = false;
  return t => {
    if (!fixed) { az = Math.atan2(ahead.x, ahead.z) + 0.2; fixed = t >= 0.5 && riding(); }
    star.position.set(camera.position.x + Math.sin(az) * Math.cos(EL) * DIST, camera.position.y + Math.sin(EL) * DIST, camera.position.z + Math.cos(az) * Math.cos(EL) * DIST);
    const tw = 1 + 0.05 * Math.sin(t * 1.7) + 0.035 * Math.sin(t * 4.3 + 1) + 0.02 * Math.sin(t * 9.1);      // it breathes, it does not flash
    star.scale.setScalar(1000 * tw); mat.opacity = Math.max(0, 1 - wx.fog / 0.006) * (0.86 + 0.14 * tw);       // lost in the mist, like everything else
  };
}
