# 13 Christmas extras: snowman, Father Christmas, star

Recommendation: **maybe** (pure charm, no risk to the ride; adopt when there is a gap). Effort: **M** (mostly mechanical port into one scene module).

## Goal

On the Christmas ride (`?theme=christmas`):
- Three girls build a snowman by lantern light in the meadow below the first suitable chalet: one lifts the head on, one rolls the next ball, the smallest waves the carrot. Small, slow movement; the lantern flickers.
- Every few minutes Father Christmas crosses the sky far off over the mountains: a spark with a glitter trail, the sleigh and four reindeer as a dark sprite, one long climbing arc that fades out high, the sleigh leaning along its path. Faint sleigh bells cross the sky with him. Not in mist or rain-level fog.
- One Christmas star with a long ray stands over the mountains. It is in view when the ride starts and keeps its place in the sky; it fades in mist.

## Upstream commits

- `36a47bd` Christmas ride: three girls building a snowman by lantern light, below the first chalet
- `5abf1c7` Christmas ride: Father Christmas crosses the sky now and then, a spark and a trail of glitter over the mountains
- `efd3c3b` Christmas ride: faint sleigh bells cross the sky with Father Christmas
- `7ef9c00` Father Christmas climbs in one long arc and fades out high, with the sleigh leaning along its path
- `6dc19b2` Christmas ride: a star over the mountains
- `6c804ea` (only the `st.santaAt` line): screen position of the sleigh, for upstream's video filming. **Skip**: we have no video tooling, and it finds the sprite by its colour.

## Upstream code (verbatim, 4ca39d8)

Upstream's chalet loop now records the road index and side (we push only `[x, z]`, `src/scene/christmas.ts:67`):

`upstream 4ca39d8:index.html L1579–1579`

```js
    chalets.push([x, z, i, side, cx, top + rh * 1.35 + 0.5, cz]); n++;      // and where the top of its chimney is
```

`upstream 4ca39d8:index.html L1619–1676`

```js
  /* three girls building a snowman in the meadow below one chalet: small, well back from the road, like a page in a picture book */
  {
    const SP = LEN / N, back = Math.round(26 / SP);
    for (const c of chalets) {
      const j = ((c[2] - back) % N + N) % N, sd = c[3], x = P[j].x + R[j].x * sd * 15, z = P[j].z + R[j].z * sd * 15, y = meshH(x, z);
      const sl = Math.hypot(meshH(x + 3, z) - meshH(x - 3, z), meshH(x, z + 3) - meshH(x, z - 3)) / 6;
      if (sl > 0.16 || Math.abs(y - P[j].y) > 2.5) continue;
      snowAt = [x, z, j, sd, y]; break;
    }
  }
  if (snowAt) {
    const [x, z, j, sd, y] = snowAt, G = new THREE.Group(), mat = {}, M = (c, em) => mat[c + (em || '')] ??= new THREE.MeshStandardMaterial({ color: c, roughness: 1, ...(em ? { emissive: em, emissiveIntensity: 5 } : {}) });
    const sph = new THREE.SphereGeometry(1, 20, 14), cyl = new THREE.CylinderGeometry(1, 1, 1, 14), cube = new THREE.BoxGeometry(1, 1, 1), cone = new THREE.ConeGeometry(1, 1, 10);
    const coatG = new THREE.CylinderGeometry(0.13, 0.26, 0.64, 14), capG = new THREE.SphereGeometry(0.146, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), ring = new THREE.TorusGeometry(0.115, 0.045, 8, 16).rotateX(Math.PI / 2);
    const add = (to, geo, col, px, py, pz, sx = 1, sy = sx, sz = sx, em) => { const m = new THREE.Mesh(geo, M(col, em)); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; to.add(m); return m; };
    const SNOW = 0xf2f5fb, SKIN = 0xe9c1a6, BOOT = 0x2c211b, LEG = 0x3b3650;
    const kid = (h, coat, hat, scarf, hair, armL, armR) => {
      const k = new THREE.Group(); k.scale.setScalar(h / 1.36);
      for (const s of [-1, 1]) { add(k, cube, BOOT, s * 0.075, 0.045, 0.02, 0.1, 0.09, 0.19); add(k, cyl, LEG, s * 0.075, 0.23, 0, 0.055, 0.3, 0.055); }
      add(k, coatG, coat, 0, 0.66, 0); add(k, ring, scarf, 0, 0.985, 0);
      add(k, sph, SKIN, 0, 1.12, 0, 0.135); add(k, sph, hair, 0, 1.02, -0.085, 0.12, 0.2, 0.07);
      add(k, capG, hat, 0, 1.15, 0); add(k, ring, hat, 0, 1.16, 0, 1.22, 0.7, 1.22); add(k, sph, 0xf3efe6, 0, 1.325, 0, 0.055);
      [armL, armR].forEach((r, n) => { const a = new THREE.Group(); a.position.set((n ? 1 : -1) * 0.155, 0.93, 0); a.rotation.set(r[0], 0, (n ? 1 : -1) * r[1]); add(a, cyl, coat, 0, -0.18, 0, 0.052, 0.36, 0.052); add(a, sph, hat, 0, -0.39, 0, 0.06); k.add(a); (k.userData.arms ??= []).push(a); });
      return k;
    };
    const put = (o, px, pz, tx, tz) => { o.position.set(px, 0, pz); o.rotation.y = Math.atan2(tx - px, tz - pz); G.add(o); return o; };
    // the snowman so far: two balls, coal buttons, stick arms; the eldest is lifting the head on
    add(G, sph, SNOW, 0, 0.36, 0, 0.44, 0.4, 0.44); add(G, sph, SNOW, 0, 0.93, 0, 0.31, 0.29, 0.31);
    for (const by of [0.86, 1.0]) add(G, sph, 0x1d1a1a, 0, by, 0.3, 0.028);
    for (const s of [-1, 1]) { const b = add(G, cyl, 0x3a271a, s * 0.47, 1.02, 0, 0.014, 0.5, 0.014); b.rotation.z = -s * 1.1; }
    const eldest = put(kid(1.5, 0xa5283a, 0xf0e9dc, 0xf0e9dc, 0x5a3a22, [-2.55, 0.12], [-2.55, 0.12]), 0.66, 0.06, 0, 0);
    const head = add(eldest, sph, SNOW, 0, 1.3, 0.42, 0.2);
    // the middle one rolls the next ball in, leaning into it
    const middle = put(kid(1.28, 0xd49a2c, 0x7a2638, 0x7a2638, 0x6b4526, [-1.15, 0.1], [-1.15, 0.1]), -2.05, 0.75, -1.2, 0.55); middle.rotation.x = 0.3; middle.rotation.order = 'YXZ';
    const ball = add(G, sph, SNOW, -1.48, 0.27, 0.62, 0.29, 0.27, 0.29);
    // the youngest holds the carrot up, ready
    const young = put(kid(1.05, 0x2f807b, 0xd49a2c, 0xf0e9dc, 0x8a5a2e, [-2.7, 0.25], [0.1, 0.12]), 1.5, 0.95, 0.2, 0.2);
    const carrot = add(young, cone, 0xe07a22, -0.2, 1.36, 0.17, 0.03, 0.17, 0.03); carrot.rotation.x = -0.5;
    // a lantern in the snow, and the sledge they came on
    add(G, cube, 0x2a2018, 1.05, 0.03, 1.55, 0.2, 0.05, 0.2); add(G, cube, 0xffc56e, 1.05, 0.17, 1.55, 0.15, 0.23, 0.15, 0xffa040); add(G, cone, 0x2a2018, 1.05, 0.34, 1.55, 0.15, 0.1, 0.15);
    const lamp = new THREE.PointLight(0xffb060, 30, 9, 2); lamp.position.set(1.05, 0.45, 1.55); G.add(lamp);
    const sl = new THREE.Group(); sl.position.set(-3.5, 0, -0.5); sl.rotation.y = 0.5; G.add(sl);
    add(sl, cube, 0x9a6a38, 0, 0.2, 0, 1.0, 0.035, 0.36); for (const s of [-1, 1]) { add(sl, cube, 0x7a2638, 0, 0.03, s * 0.17, 1.15, 0.03, 0.03); for (const lx of [-0.3, 0.3]) add(sl, cube, 0x7a2638, lx, 0.11, s * 0.17, 0.03, 0.16, 0.03); }
    G.position.set(x, y - 0.03, z); G.rotation.y = Math.atan2(-sd * R[j].x, -sd * R[j].z);
    G.updateMatrixWorld(true);
    for (const o of G.children) { const w = o.getWorldPosition(ps); o.position.y += meshH(w.x, w.z) - y; }     // stand each thing on the snow where it is, not on one flat plane
    scene.add(G); window.__snow = { x, z };
    // small, slow movement, so they are alive without pulling the eye: a lift, a push, a wave, a flicker
    const y0 = young.position.y, mx = middle.position.x, bx = ball.position.x;
    snowStep = t => {
      const lift = Math.sin(t * 0.9) * 0.5 + 0.5, push = Math.sin(t * 1.3), hop = Math.max(0, Math.sin(t * 2.6)) ** 2;
      for (const a of eldest.userData.arms) a.rotation.x = -2.4 - lift * 0.22;
      head.position.y = 1.24 + lift * 0.09; head.position.z = 0.44 - lift * 0.03;
      middle.rotation.x = 0.27 + push * 0.06; middle.position.x = mx + push * 0.035; ball.position.x = bx + push * 0.035;
      young.position.y = y0 + hop * 0.05; young.userData.arms[0].rotation.z = -0.25 + Math.sin(t * 5.2) * 0.22 * (0.4 + 0.6 * hop);
      lamp.intensity = 30 * (0.88 + 0.08 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 23.7));
    };
  }
```

`upstream 4ca39d8:index.html L1905–1905`

```js
    if (snowAt && (snowAt[0] - x) ** 2 + (snowAt[1] - z) ** 2 < 9 * 9) continue;   // keep the snowman's meadow clear
```

`upstream 4ca39d8:index.html L2283–2345`

```js
/* ---------- Christmas: now and then Father Christmas crosses the sky far off over the mountains. Only a spark and the
   glitter falling behind it, with the sleigh and reindeer just there if you look ---------- */
if (XMAS) {
  const K = 140, DIST = 3200, LAST = 16, pos = new Float32Array(K * 3), age = new Float32Array(K), ph = new Float32Array(K);
  for (let i = 0; i < K; i++) { age[i] = i / (K - 1); ph[i] = rnd(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aAge', new THREE.BufferAttribute(age, 1)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  const uAmt = { value: 0 };
  const trail = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uAmt, uDpr: { value: Math.min(devicePixelRatio, 2) } },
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
      gl_FragColor = vec4(c * vA * (pow(smoothstep(0.5, 0., r), 2.) * 3. + smoothstep(0.22, 0., r) * mix(12., 20., vHead)), 1.); }`
  }));
  trail.frustumCulled = false; trail.renderOrder = 5; trail.visible = false; scene.add(trail);
  // the sleigh and four pairs of reindeer, as one small dark shape against the last of the light
  const [sc, sg] = canvas2d(384, 80); sg.fillStyle = sg.strokeStyle = '#fff'; sg.lineCap = sg.lineJoin = 'round';
  const deer = (x, y) => {                              // one reindeer at full gallop, heading right: legs flung out fore and aft
    sg.beginPath(); sg.ellipse(x, y, 17, 6.5, -0.1, 0, 7); sg.fill();
    sg.lineWidth = 6; sg.beginPath(); sg.moveTo(x + 13, y - 3); sg.lineTo(x + 22, y - 13); sg.stroke();                       // neck
    sg.beginPath(); sg.ellipse(x + 26, y - 15, 6, 3.8, 0.25, 0, 7); sg.fill();                                              // head
    sg.lineWidth = 1.8; sg.beginPath(); sg.moveTo(x + 23, y - 18); sg.lineTo(x + 19, y - 29); sg.lineTo(x + 25, y - 25); sg.moveTo(x + 20, y - 25); sg.lineTo(x + 15, y - 28); sg.stroke();   // antlers
    sg.lineWidth = 3; sg.beginPath(); sg.moveTo(x + 12, y + 3); sg.lineTo(x + 22, y + 9); sg.lineTo(x + 31, y + 7); sg.moveTo(x + 9, y + 4); sg.lineTo(x + 17, y + 14); sg.lineTo(x + 25, y + 15);
    sg.moveTo(x - 12, y + 3); sg.lineTo(x - 23, y + 9); sg.lineTo(x - 31, y + 14); sg.moveTo(x - 9, y + 4); sg.lineTo(x - 17, y + 13); sg.lineTo(x - 27, y + 19); sg.stroke();
    sg.lineWidth = 2.5; sg.beginPath(); sg.moveTo(x - 16, y - 3); sg.lineTo(x - 21, y - 7); sg.stroke();                       // tail
  };
  [[330, 30], [262, 36], [194, 32], [126, 38]].forEach(d => deer(...d));
  sg.lineWidth = 1.4; sg.beginPath(); sg.moveTo(318, 28); sg.quadraticCurveTo(200, 40, 84, 42); sg.stroke();                  // the traces
  sg.beginPath(); sg.moveTo(22, 40); sg.quadraticCurveTo(18, 26, 30, 24); sg.lineTo(34, 40); sg.lineTo(74, 40); sg.quadraticCurveTo(86, 40, 88, 28); sg.lineTo(93, 30); sg.quadraticCurveTo(92, 52, 76, 54); sg.lineTo(30, 54); sg.quadraticCurveTo(20, 52, 22, 40); sg.fill();   // the sleigh
  sg.lineWidth = 2.2; sg.beginPath(); sg.moveTo(18, 63); sg.lineTo(84, 63); sg.quadraticCurveTo(98, 62, 98, 50); sg.moveTo(36, 54); sg.lineTo(36, 63); sg.moveTo(72, 54); sg.lineTo(72, 63); sg.stroke();   // runners
  sg.beginPath(); sg.arc(58, 34, 10, 0, 7); sg.fill(); sg.beginPath(); sg.arc(61, 20, 6, 0, 7); sg.fill();                    // Father Christmas
  sg.beginPath(); sg.moveTo(56, 17); sg.quadraticCurveTo(54, 8, 46, 12); sg.lineTo(64, 16); sg.fill();                       // his hat, blown back
  sg.beginPath(); sg.arc(38, 30, 11, 0, 7); sg.fill();                                                                       // the sack
  const stex = new THREE.CanvasTexture(sc), smat = new THREE.SpriteMaterial({ map: stex, color: 0x1b1a2e, transparent: true, fog: false, depthWrite: false, opacity: 0 });
  const sleigh = new THREE.Sprite(smat); sleigh.scale.set(270, 56.25, 1); sleigh.renderOrder = 4; sleigh.visible = false; scene.add(sleigh);
  const TAIL = 20 / 384;                               // the spark rides at the back of the sleigh, and the glitter falls from there
  let t0 = -1, az0 = 0, dir = 1, next = 45 + rnd() * 60;
  const at = (u, out) => {                             // where on its way across: up from behind the hills on one side, climbing in one long arc and away over the top
    const da = dir * (u - 0.5) * 1.15, az = az0 + da, el = Math.atan((0.06 + 0.3 * Math.sin(u * Math.PI * 0.62)) * Math.cos(da)) + 0.004 * Math.sin(u * 23);   // drawn as the screen sees it: a quick climb that eases as it goes, cresting near the end and fading out high
    return out.set(camera.position.x + Math.sin(az) * Math.cos(el) * DIST, camera.position.y + Math.sin(el) * DIST, camera.position.z + Math.cos(az) * Math.cos(el) * DIST);
  };
  const v = new V3(), f = new V3();
  santaGo = (t, d) => { camera.getWorldDirection(f); az0 = Math.atan2(f.x, f.z); dir = d || (rnd() < 0.5 ? -1 : 1); t0 = t; stex.repeat.x = dir > 0 ? -1 : 1; stex.offset.x = dir > 0 ? 1 : 0; sleigh.center.set(dir > 0 ? 1 - TAIL : TAIL, 0.4); trail.visible = sleigh.visible = true; if (st.santaBells) st.santaBells(dir); return 'Look up'; };
  santaStep = t => {
    if (t0 < 0) { if (t > next && wx.fog < 0.0016) santaGo(t); return; }
    const u = (t - t0) / LAST;
    if (u >= 1.12) { t0 = -1; next = t + 170 + rnd() * 160; trail.visible = sleigh.visible = false; return; }
    const env = Math.min(1, Math.sin(Math.min(1, u) * Math.PI) * 2.6);
    uAmt.value = Math.max(0, env); smat.opacity = Math.max(0, env) * 0.85;
    for (let i = 0; i < K; i++) { const a = age[i], uu = Math.max(0, Math.min(1, u) - a * 0.2); at(uu, v); pos[i * 3] = v.x + (ph[i] - 0.5) * 30 * a; pos[i * 3 + 1] = v.y - a * a * 16 - ph[i] * 12 * a; pos[i * 3 + 2] = v.z + (ph[(i * 7) % K] - 0.5) * 30 * a; }
    g.attributes.position.needsUpdate = true;
    at(Math.min(1, u), v); sleigh.position.copy(v);
    v.project(camera); at(Math.min(1, u) + 0.012, f).project(camera);             // lean the sleigh along its climb, as the screen shows it
    smat.rotation = Math.atan2(f.y - v.y, Math.abs(f.x - v.x) * camera.aspect) * (f.x < v.x ? -1 : 1);
  };
}
```

`upstream 4ca39d8:index.html L2347–2366`

```js
/* ---------- Christmas: one star, brighter than a star should be, standing over the mountains. It is where you look first
   when the ride begins, and stays in that part of the sky all the way round ---------- */
if (XMAS) {
  const [sc, sg] = canvas2d(256, 256), c = 128;
  const glow = (r, a) => { const g = sg.createRadialGradient(c, c, 0, c, c, r); g.addColorStop(0, `rgba(255,246,228,${a})`); g.addColorStop(0.25, `rgba(255,236,200,${a * 0.35})`); g.addColorStop(1, 'rgba(255,230,190,0)'); sg.fillStyle = g; sg.fillRect(0, 0, 256, 256); };
  glow(120, 0.16); glow(34, 0.55); glow(9, 1);
  const ray = (len, wid, a, rot) => { sg.save(); sg.translate(c, c); sg.rotate(rot); const g = sg.createLinearGradient(0, -len, 0, len); g.addColorStop(0, 'rgba(255,240,215,0)'); g.addColorStop(0.5, `rgba(255,248,235,${a})`); g.addColorStop(1, 'rgba(255,240,215,0)');
    sg.fillStyle = g; sg.beginPath(); sg.moveTo(0, -len); sg.quadraticCurveTo(wid, 0, 0, len); sg.quadraticCurveTo(-wid, 0, 0, -len); sg.fill(); sg.restore(); };
  ray(126, 4.5, 1, 0); ray(72, 4, 0.9, Math.PI / 2); ray(30, 3, 0.5, Math.PI / 4); ray(30, 3, 0.5, -Math.PI / 4);   // a long ray down toward the valley, a shorter one across
  const tex = new THREE.CanvasTexture(sc); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(7, 6.6, 5.9), transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false });
  const star = new THREE.Sprite(mat); star.renderOrder = 3; scene.add(star);
  const DIST = 6000, EL = 0.31, f = new V3(); let az = null;
  starStep = t => {
    if (az === null) { if (t < 0.5) return; camera.getWorldDirection(f); az = Math.atan2(f.x, f.z) + 0.2; }
    star.position.set(camera.position.x + Math.sin(az) * Math.cos(EL) * DIST, camera.position.y + Math.sin(EL) * DIST, camera.position.z + Math.cos(az) * Math.cos(EL) * DIST);
    const tw = 1 + 0.05 * Math.sin(t * 1.7) + 0.035 * Math.sin(t * 4.3 + 1) + 0.02 * Math.sin(t * 9.1);      // it breathes, it does not flash
    star.scale.setScalar(1000 * tw); mat.opacity = Math.max(0, 1 - wx.fog / 0.006) * (0.86 + 0.14 * tw);       // lost in the mist, like everything else
  };
}
```

`upstream 4ca39d8:index.html L4132–4132`

```js
    crunch: bus(0.05), sleigh: bus(0.35), santa: bus(1.0, 0.3), church: bus(0.9, 0.25), house: bus(0.12),
```

`upstream 4ca39d8:index.html L4171–4178`

```js
function santaBells(dir) {                                  // Father Christmas, far off: the same bells at a steady trot, faint and mostly echo, crossing the sky with him
  const ac = audio.ac, t0 = ac.currentTime + 0.4, len = 15, from = 0.6 * dir, { g, p } = xmas.santa;
  g.gain.cancelScheduledValues(t0); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.3, t0 + len * 0.4); g.gain.linearRampToValueAtTime(0.3, t0 + len * 0.6); g.gain.linearRampToValueAtTime(0, t0 + len);
  p.pan.cancelScheduledValues(t0); p.pan.setValueAtTime(from, t0); p.pan.linearRampToValueAtTime(-from, t0 + len);
  for (let t = t0; t < t0 + len; t += 0.21 * (0.96 + Math.random() * 0.08))
    for (let k = 2 + Math.random() * 3 | 0; k > 0; k--) strike(t + Math.random() * 0.03, 2500 + Math.random() * 800, SLEIGH, 0.03, g);
  return 'Bells';
}
```

`upstream 4ca39d8:index.html L4315–4316`

```js
st.santaBells = d => audio && xmas && snd.world ? santaBells(d) : null;
st.santa = d => santaGo ? santaGo(uTime.value, d) : 'Christmas ride only';
```

`upstream 4ca39d8:index.html L4953–4953`

```js
  uTime.value += dt; if (snowStep) snowStep(uTime.value); if (santaStep) santaStep(uTime.value); if (starStep) starStep(uTime.value);
```

Identifier map: `XMAS` → `XMAS` (`src/main.ts:52`); `P`, `R`, `N`, `LEN` → `road.P`, `road.R`, `road.n`, `road.len` (`src/course/route.ts`); `meshH` → `terrain.meshH` (as in `buildChalets`); `ps` → the `ps` vector already in `buildChalets` (`christmas.ts:15`); `rnd`, `canvas2d` → `src/scene/util.ts`; `uTime` → `U.time`; `wx.fog` → `wx.fog` from `weather.build` (`main.ts:86`); `camera` → from `renderer.build`; `window.__snow` → `built['snowman']` (our check object, `main.ts:70`); `audio`/`xmas`/`strike`/`SLEIGH` → module locals in `src/audio/christmas.ts`; `snd.world` → plan 12's `soundState().world` (leave the gate out if plan 12 is not adopted).

## Where "below the first chalet" lands in our data

The valley course is `public/courses/valley/course.json` (`features: {}`); chalets are not course data, they are placed at load by `buildChalets` (`src/scene/christmas.ts:13`) from the seeded `rnd()`. The snowman needs each chalet's road index `i` and `side`, which the loop already has (L49) but drops. So:
- `buildChalets` pushes `[x, z, i, side]` (upstream L1579 also adds the chimney top; we do not need it).
- The snowman search walks the chalets in placement order, steps 26 m back along the road from the chalet's index, 15 m out on the same side, and takes the first spot with slope ≤ 0.16 and within 2.5 m of road height (upstream L1621–1628). Same seed, same chalets, so the same place every load. No `course.json` change.

## Target files

| path | new/changed | what |
|---|---|---|
| `src/scene/christmas.ts` | changed | `Chalet` type `[x, z, i, side]`; `buildChalets` returns `Chalet[]`; new `buildSnowman(scene, road, terrain, chalets)` returning `{ at: [x, z] | null, step(t) }` (upstream L1619–1676) |
| `src/scene/christmas-sky.ts` | new | `buildSanta(scene, camera, wx, onGo)` (L2283–2345) and `buildStar(scene, camera, wx)` (L2347–2366), each returning `step(t)`; Santa also returns `go(t, dir?)` |
| `src/scene/pines.ts` | changed | `build(..., chalets, xl, xmas, snowAt)`: skip trees within 9 m of the snowman (upstream L1905), next to the chalet check at L105; param type `readonly (readonly number[])[]` or `Chalet[]` |
| `src/audio/christmas.ts` | changed | `santa: bus(1.0, 0.3)` in `startChristmas` (L4132), `santaBells(dir)` (L4171–4178); `placeChristmasSound` accepts `Chalet[]` (uses `c[0]`, `c[1]` only) |
| `src/audio/wind.ts` | changed | `initAudio` sets `st.santaBells` like `st.sleigh` (L27) |
| `src/main.ts` | changed | snowman after `buildChalets` (L75) and before `pines.build` (L77); Santa and star after `lens.build` (L88); steps in `frame()` next to `U.time.value += dt` (L129); `st.santa` |
| `src/state.ts` | changed | `santa?`, `santaBells?` in `RideState` and its doc comment |
| `README.md` | changed | three feature lines (upstream README lines from 36a47bd, efd3c3b, 6dc19b2) |
| `docs/designs/group-riding.md` | changed | "Modulstruktur": `scene/christmas-sky.ts` |

## Steps

1. `src/scene/christmas.ts`: `export type Chalet = [x: number, z: number, i: number, side: number]`. In `buildChalets` push `[x, z, i, side]`. Update `pines.build` and `placeChristmasSound` signatures to take `Chalet[]` (both only read `c[0]`, `c[1]`). `main.ts:75` `const chalets: Chalet[] = XMAS ? ... : []`.
2. Add `buildSnowman(scene, road, terrain, chalets)` to `christmas.ts`: the search block (L1620–1628) and the build block (L1629–1676) unchanged except names (step "Identifier map"). It uses no `rnd()`, so the seeded sequence is untouched. Return `{ at: [x, z] | null, step }`; `step` is upstream's `snowStep`. Replace `window.__snow = { x, z }` with the caller writing `built['snowman'] = at`.
3. `src/scene/pines.ts`: add a `snowAt: [number, number] | null` parameter and the 9 m check (L1905). Note: an extra `continue` makes the tree loop draw more `rnd()` values on the Christmas ride, so everything built after pines (buildings, clouds, dust) shifts on `?theme=christmas` only. Upstream accepted the same. The `/` first-frame baseline (`e2e/frame.spec.ts`, `first-frame-baseline.json`) is not affected.
4. `src/scene/christmas-sky.ts` (new): port Santa (L2284–2344) and the star (L2348–2365).
   - Santa's build uses `rnd()` for `ph[i]` and `next`; the star does not. Build both **after** `lens.build` in `main.ts` so no earlier seeded builder shifts. (Upstream built them after the lights.)
   - Santa's `santaGo` calls `if (st.santaBells) st.santaBells(dir)` (L2332). Keep that: scene code calls the audio hook through `st`, so `scene/` does not import `audio/`.
   - `smat.rotation` uses `camera.aspect` (L2343): our camera is a `PerspectiveCamera`, fine.
   - Export `{ step(t), go(t, d?) }` for Santa and `{ step(t) }` for the star.
5. `src/main.ts`: `const snow = XMAS ? buildSnowman(scene, road, ground, chalets) : null; if (snow?.at) built['snowman'] = snow.at;` before `pines.build(..., snow?.at ?? null)`. After `const post = lens.build(...)`: `const santa = XMAS ? buildSanta(scene, camera, wx) : null, star = XMAS ? buildStar(scene, camera, wx) : null;`. In `frame()` after `U.time.value += dt`: `snow?.step(U.time.value); santa?.step(U.time.value); star?.step(U.time.value);`. Set `st.santa = d => santa ? santa.go(U.time.value, d) : 'Christmas ride only'` (L4316).
6. `src/audio/christmas.ts`: add `santa: bus(1.0, 0.3)` to the `Christmas` interface and `startChristmas` (L4132). Port `santaBells(dir)` (L4171–4178) next to `sleighBy`, returning `'Bells'`.
7. `src/audio/wind.ts` `initAudio`: `st.santaBells = d => playing() && (soundState?.().world ?? true) ? santaBells(d) : null` (upstream L4315; the World gate only with plan 12).
8. `src/state.ts`: `santa?: (dir?: 1 | -1) => string; santaBells?: (dir: number) => string | null;` and add both to the "for the tests" list in the doc comment.

## Tests

- No new pure module, so no `PURE` change. All new code is three.js or Web Audio.
- `e2e/christmas.spec.ts` (new, fixtures from `e2e/fixtures/test.ts`, `waitForFirstFrame`):
  - `/?theme=christmas`: `ride.built.snowman` is a pair of numbers; `ride.goNear(x, z)` returns under 20 (the snowman is near the road); no page errors.
  - `ride.santa(1)` returns `'Look up'`; on `/` it returns `'Christmas ride only'`.
  - After a click (audio starts), `ride.santaBells(1)` returns `'Bells'`.
  - The star: after 1 s, a screenshot of `#c` on `/?theme=christmas` at start has a bright spot in the upper half (use `e2e/fixtures/pixels.ts`; a max-luma check in the top half is enough). Skip if flaky in headless WebGL.
- `e2e/smoke.spec.ts` already rides `/?theme=christmas` with no page errors; it must stay green.

## DESIGN.md impact

None. Every colour is scene or canvas colour (snowman materials `0xf2f5fb`, `0xa5283a` …, sleigh sprite `0x1b1a2e`, star gradients `rgba(255,246,228,…)`, trail shader colours), which DESIGN.md exempts. No DOM, no CSS.

## window.ride / DOM IDs

- Add `ride.santa(dir?)` and `ride.santaBells(dir)`: tests need them, because Santa otherwise first appears after 45–105 s and then every 170–330 s. Document both in `src/state.ts`.
- Skip `ride.santaAt` (filming only).
- `ride.built.snowman` added (check object, not a stable interface).
- No DOM IDs. `remote-hooks.spec.ts` unchanged.

## Roadmap conflicts

- M6b minimap: none (sky objects are not on the map).
- M7 title screen: the star picks its azimuth from the camera direction at `t ≥ 0.5 s` (L2361). If the title screen moves the camera (orbit, flyover), the star lands where the title camera looked, not the rider. When M7 lands, start the star's clock when riding starts, or fix the azimuth from the course start direction (`road.at(course.file.start).t`).
- M8 live riders: none.
- M6d Wienerwald: no chalets scenery, so none of this runs.

## Risks

- Seeded scenery shift on `?theme=christmas` (step 3). Visual only; no test pins Christmas pixels.
- Cost: the snowman is ~60 small meshes and one `PointLight` (an extra light makes every lit material's shader a bit heavier). Upstream ships it; watch the frame time on the Christmas ride.
- The trail is additive and bright (`mix(12., 20., vHead)` in the fragment shader); with our bloom (`scene/lens.ts`) it may bloom more than upstream. Check by eye; lower the factor if needed.
- `santaGo` sets `stex.repeat.x = -1` to mirror the sprite: needs `stex.wrapS` to allow it; upstream works the same way with the default texture, so keep it verbatim.

## Acceptance

- `npm run verify` passes.
- `e2e/christmas.spec.ts` passes.
- Manual on `/?theme=christmas`: the star is in view at the start, slightly right of ahead, and fades in Mist; the snowman scene is visible from the road below the first chalet that has a flat meadow, lantern flickering; `ride.santa()` sends the sleigh across in one climbing arc with faint bells, leaning along its path, gone after ~18 s; it also comes by itself within two minutes.
- Manual on `/` and `/?course=leckhampton`: none of it appears, no errors.
