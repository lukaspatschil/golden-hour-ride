import * as THREE from 'three';
import { rnd, U } from './util';
import type { SkyParts } from './sky';
import type { SeasonWeather } from '../core/seasons';

const V3 = THREE.Vector3;

/** One weather: everything the sky, light, road and lens do in it. Arrays are colours. */
export interface Weather {
  sun: number; sunCol: number[]; hemi: number; fog: number; fogCol: number[]; dome: number; domeH: number[]; domeZ: number[];
  cloud: number; cLit: number[]; cDark: number[]; mote: number; rays: number; rain: number; rough: number; tint: number;
  ground: number; paint: number; expo: number; snow: number;
}
export type WeatherName = 'golden' | 'overcast' | 'rain' | 'mist' | 'snow' | 'storm' | SeasonWeather;
const clone = (w: Weather): Weather => JSON.parse(JSON.stringify(w)) as Weather;

interface Parts {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera; sky: SkyParts;
  terrainMat: THREE.MeshStandardMaterial; roadMat: THREE.MeshStandardMaterial; scenery: boolean;
  /** the Four Seasons: only the year's weathers, which have no buttons */ seasons: boolean;
  /** the Atlantic Coast: only its storm at dusk, with no buttons */ coast: boolean;
  /** haze scale: under 1 where the real far country is drawn out to the skyline, so it isn't hidden in haze */ haze?: number;
}

/** The overcast lid, rain and snow, the five weathers, and the slow change from one to the next. */
export function build({ renderer, scene, camera, sky: S, terrainMat, roadMat, scenery, seasons, coast, haze = 1 }: Parts) {
  const { hazeCol, hazeLum } = S;
  // An overcast lid: a dome that greys out the clear sky by a chosen amount.
  const domeU = { uH: { value: new V3() }, uZ: { value: new V3() }, uA: { value: 0 }, uPaint: { value: 0 }, uGain: { value: hazeLum * 1.5 }, uTime: U.time };
  // the coast's storm sky (upstream 4ca39d8 L2511, L2699–2701): the last light where the sun went into the sea, a moon on the dark side, Orion in the east
  const storm = { uSunD: { value: new V3(S.sunFlat.x, 0.015, S.sunFlat.z).normalize() }, uG: { value: new V3(4.2, 1.5, 0.45).multiplyScalar(hazeLum) }, uFlash: { value: 0 }, uStars: { value: 1 },
    uMoonD: { value: new V3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 15), THREE.MathUtils.degToRad(S.sunAz + 128)) },
    uOri: { value: new V3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 11.5), THREE.MathUtils.degToRad(S.sunAz + 172)) } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false,
    uniforms: coast ? { ...domeU, ...storm } : domeU,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uH, uZ; uniform float uA, uPaint, uGain, uTime; varying vec3 vDir;${coast ? '\n    uniform vec3 uSunD, uG, uMoonD, uOri; uniform float uFlash, uStars;' : ''}
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0., a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
    vec3 starry(vec3 d){                                  // a night sky in thick, flowing strokes, after Van Gogh
      vec2 p = d.xz / (1.15 + d.y) * 1.6;
      float t = uTime * 0.03;
      vec2 q = p - vec2(0.25, -0.35); float r = length(q), tw = 2.6 * exp(-r * r * 6.);       // the great swirl
      p = mat2(cos(tw), -sin(tw), sin(tw), cos(tw)) * q + vec2(0.25, -0.35);
      vec2 w = vec2(fbm(p * 1.6 + t), fbm(p * 1.6 + 5.2 - t));
      float f = fbm(p * 2.2 + w * 2.4), band = 0.5 + 0.5 * sin(f * 46. + w.x * 6.);           // bands of paint along the flow
      vec3 col = mix(vec3(0.03, 0.07, 0.28), vec3(0.10, 0.25, 0.72), band);
      col = mix(col, vec3(0.45, 0.62, 0.9), smoothstep(0.62, 0.9, fbm(p * 3.1 - w * 2.)) * band);
      for (int i = 0; i < 11; i++) {                      // stars as glowing discs with rings
        vec2 s = vec2(h(vec2(float(i), 1.7)), h(vec2(float(i), 9.1))) * 2.6 - 1.3;
        float dd = length(p - s), rad = 0.07 + 0.06 * h(vec2(float(i), 4.));
        col = mix(col, vec3(1., 0.85, 0.25) * (0.6 + 0.4 * sin(dd * 160. - uTime * 1.5)), exp(-dd * dd / (rad * rad)) * 0.85);
        col += vec3(1., 0.95, 0.6) * smoothstep(rad * 0.28, 0., dd);
      }
      vec2 m = p - vec2(-0.85, 0.6); float md = length(m);                                     // a crescent moon in its halo
      col = mix(col, vec3(1., 0.8, 0.2) * (0.65 + 0.35 * sin(md * 120. - uTime)), exp(-md * md / 0.035) * 0.9);
      col += vec3(1.2, 0.9, 0.3) * smoothstep(0.075, 0.06, md) * smoothstep(0.05, 0.065, length(m - vec2(0.03, 0.012)));
      return col;
    }
    void main(){
      vec3 col = mix(uH, uZ, smoothstep(0.2, 0.9, vDir.y));${coast ? STORM_SKY : ''}
      if (uPaint > 0.01) col = mix(col, starry(normalize(vDir)) * uGain, uPaint);
      gl_FragColor = vec4(col, uA);
    }`,
  }));
  dome.renderOrder = 1; dome.frustumCulled = false; scene.add(dome);

  // Rain: short streaks in a box that travels with the rider; they slant against your speed.
  const rainU = { uTime: U.time, uRain: U.rain, uVel: { value: new V3() }, uCol: { value: new V3(0.9, 0.95, 1).multiplyScalar(hazeLum) } };
  const rainMesh = (() => {
    const n = 16000, a = new Float32Array(n * 6), e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = rnd() * 30, y = rnd() * 30, z = rnd() * 30; a.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(e, 1));
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: rainU,
      vertexShader: `uniform float uTime; uniform vec3 uVel; attribute float aEnd; varying float vA;
      void main(){
        vec3 fall = ${coast ? 'vec3(4.5, -15., 2.2)' : 'vec3(1.5, -13., 0.8)'};${coast ? '            // a storm drives it in at a slant' : ''}
        vec3 p = mod(position + fall * uTime - cameraPosition, 30.) - 15. + cameraPosition;
        p += (fall - uVel) * ${coast ? '0.013' : '0.03'} * aEnd;
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        vA = smoothstep(15., 9., -mv.z) * (1. - aEnd * 0.6)${coast ? ' * 0.19 * smoothstep(3., 9., -mv.z)' : ''};${coast ? '      // fine rain: short faint streaks, none right in front of the lens' : ''}
      }`,
      fragmentShader: 'uniform vec3 uCol; uniform float uRain; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA * 0.3 * uRain); }',
    }));
    m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m);
    return m;
  })();

  // Snow: soft flakes drifting down in a box that travels with the rider.
  const uSnow = { value: 0 };
  const snowMesh = (() => {
    const n = 9000, a = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) a[i] = rnd() * 40;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: U.time, uPx: U.px, uSnow, uCol: { value: new V3(1, 1.02, 1.08).multiplyScalar(hazeLum * 2.4) } },
      vertexShader: `uniform float uTime, uPx; varying float vA;
      void main(){
        vec3 p = position + vec3(sin(uTime * 0.6 + position.y * 1.7) * 0.5 + uTime * 0.45, -uTime * 1.5, cos(uTime * 0.5 + position.x * 1.3) * 0.5);
        p = mod(p - cameraPosition, 40.) - 20. + cameraPosition;
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        float d = -mv.z; gl_PointSize = clamp(0.05 * uPx / d, 1.3, 9.);
        vA = smoothstep(20., 13., d) * smoothstep(0.4, 1.6, d);
      }`,
      fragmentShader: 'uniform vec3 uCol; uniform float uSnow; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uCol, smoothstep(0.5, 0.15, r) * vA * 0.8 * uSnow); }',
    }));
    m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m);
    return m;
  })();

  const hz = [hazeCol.r, hazeCol.g, hazeCol.b], grey = (r: number, g: number, b: number) => [r * hazeLum, g * hazeLum, b * hazeLum];
  const warmLit = grey(2.6, 1.75, 1.05), warmDark = grey(0.42, 0.45, 0.58);
  const WEATHER: Record<'golden' | 'overcast' | 'rain' | 'mist' | 'snow', Weather> = {
    golden:   { sun: 10,  sunCol: [1, 0.69, 0.44], hemi: 2.2, fog: 0.0007, fogCol: hz, dome: 0, domeH: hz, domeZ: hz,
                cloud: 1, cLit: warmLit, cDark: warmDark, mote: 1, rays: 1, rain: 0, rough: 1, tint: 1, ground: 1, paint: 0, expo: 0.33, snow: 0 },
    overcast: { sun: 1.5, sunCol: [1, 1, 1], hemi: 7, fog: 0.0008, fogCol: grey(0.8, 0.83, 0.88), dome: 1, domeH: grey(0.8, 0.83, 0.88), domeZ: grey(0.5, 0.53, 0.6),
                cloud: 1, cLit: grey(0.98, 1, 1.04), cDark: grey(0.5, 0.53, 0.6), mote: 0, rays: 0, rain: 0, rough: 0.9, tint: 0.9, ground: 0.95, paint: 0, expo: 0.5, snow: 0 },
    rain:     { sun: 0, sunCol: [1, 1, 1], hemi: 5.3, fog: 0.0016, fogCol: grey(0.5, 0.54, 0.6), dome: 1, domeH: grey(0.5, 0.54, 0.6), domeZ: grey(0.36, 0.39, 0.45),
                cloud: 1, cLit: grey(0.56, 0.6, 0.66), cDark: grey(0.3, 0.33, 0.39), mote: 0, rays: 0, rain: 1, rough: 0.32, tint: 0.55, ground: 0.72, paint: 0, expo: 0.5, snow: 0 },
    mist:     { sun: 5,   sunCol: [1, 0.8, 0.6], hemi: 2.6, fog: 0.0075, fogCol: hz.map(v => v * 0.95), dome: 0.6, domeH: hz, domeZ: hz.map(v => v * 0.8),
                cloud: 0.3, cLit: warmLit, cDark: warmDark, mote: 1, rays: 1.8, rain: 0, rough: 0.7, tint: 0.85, ground: 0.95, paint: 0, expo: 0.33, snow: 0 },
    // Christmas dusk: the last low sun, a blue sky closing in, light snow falling.
    snow:     { sun: 5, sunCol: [1, 0.64, 0.46], hemi: 2.5, fog: 0.0015, fogCol: [hz[0]! * 0.8, hz[1]! * 0.86, hz[2]! * 1.05], dome: 0.4, domeH: hz, domeZ: grey(0.26, 0.33, 0.62),
                cloud: 0.8, cLit: grey(1.7, 1.2, 1.05), cDark: grey(0.34, 0.4, 0.62), mote: 0, rays: 0.8, rain: 0, rough: 0.5, tint: 0.62, ground: 1, paint: 0, expo: 0.38, snow: 1 },
  };
  // the Four Seasons' weathers (upstream 4ca39d8 L2706–2712; the first snow is upstream's alpsnow, without lying snow)
  const G = WEATHER.golden, YEAR: Record<SeasonWeather, Weather> = {
    spring: { ...G, sun: 9, sunCol: [1, 0.86, 0.68], hemi: 3.3, fog: 0.001, dome: 0.3, domeZ: grey(0.3, 0.45, 0.8), mote: 1.3, rays: 1.7, expo: 0.41 },
    summer: { ...G, sun: 11, sunCol: [1, 0.82, 0.56], hemi: 3.4, fog: 0.001, dome: 0.5, domeZ: grey(0.16, 0.36, 0.9), cLit: grey(2.4, 2.2, 2.0), mote: 1.6, rays: 2.0, expo: 0.42 },
    autumn: { ...G, sunCol: [1, 0.8, 0.58], hemi: 3.3, fog: 0.0008, fogCol: [hz[0]! * 1.02, hz[1]! * 0.95, hz[2]! * 0.85], dome: 0.9, domeH: grey(0.42, 0.66, 1.05),
      domeZ: grey(0.08, 0.27, 0.9), cloud: 0.35, rays: 1.1, mote: 1.6, expo: 0.44 },
    shower: { ...WEATHER.rain, sun: 1.2, sunCol: [1, 0.9, 0.78], hemi: 5.6, fog: 0.0013, fogCol: grey(0.6, 0.64, 0.68), domeH: grey(0.62, 0.66, 0.7), domeZ: grey(0.42, 0.46, 0.52),
      cLit: grey(0.7, 0.73, 0.78), rough: 0.36, tint: 0.72, ground: 0.8, expo: 0.47 },       // a soft spring shower: grey but bright, the lane shining
    automist: { ...WEATHER.mist, sun: 6, sunCol: [1, 0.78, 0.55], fog: 0.0062, mote: 1.6, rays: 2.0, expo: 0.36 },   // an autumn morning: low sun through mist
    firstsnow: { ...G, sun: 6, sunCol: [1, 0.8, 0.62], hemi: 3.6, fog: 0.00085, fogCol: [hz[0]! * 0.92, hz[1]! * 0.95, hz[2]! * 1.04], dome: 0.35, domeH: hz,
      domeZ: grey(0.5, 0.55, 0.68), cloud: 0.9, mote: 0, rays: 0.5, rough: 0.6, tint: 0.75, expo: 0.36, snow: 1 },
    winter: { ...G, sun: 8, sunCol: [1, 0.78, 0.6], hemi: 3.0, fog: 0.0009, mote: 0.5 },
  };
  // the coast at dusk with a storm coming in (upstream 4ca39d8 L2649): no sun, a lid of dark cloud, one band of last light along the sea
  const STORM: Weather = { ...WEATHER.rain, sun: 0, hemi: 0.62, fog: 0.00075, fogCol: grey(0.1, 0.115, 0.17), dome: 1, domeH: grey(0.15, 0.155, 0.21), domeZ: grey(0.035, 0.04, 0.065),
    cloud: 1, cLit: grey(0.5, 0.36, 0.34), cDark: grey(0.07, 0.08, 0.12), mote: 0, rays: 0, rain: 1, rough: 0.16, tint: 0.5, ground: 0.6, paint: 0, expo: 0.56 };
  const ALL: Record<WeatherName, Weather> = { ...WEATHER, ...YEAR, storm: STORM };
  const wx = clone(WEATHER.golden);
  let target = WEATHER.golden, now = 'golden';
  // on the lane only the year's weathers, so voice, keys and the phone cannot fight the season; elsewhere only this season's buttons
  const allowed = (n: string): n is WeatherName => coast ? n === 'storm' : seasons ? Object.keys(YEAR).includes(n) : n in WEATHER && !!document.querySelector(`#wx [data-w="${n}"]`);

  /** Change the weather, at once or over a moment. Only the weathers this season offers (its buttons) are taken. */
  function setWeather(name: string, instant?: boolean) {
    if (!allowed(name)) return;
    target = ALL[name]; now = name;
    if (instant) Object.assign(wx, clone(target));
    // re-bake what the road and bike reflect, using the new sky
    const u = domeU, was = [u.uA.value, u.uH.value.clone(), u.uZ.value.clone(), u.uPaint.value] as const;
    u.uA.value = target.dome; u.uH.value.fromArray(target.domeH); u.uZ.value.fromArray(target.domeZ); u.uPaint.value = target.paint;
    S.envScene.add(S.sky, dome);
    const rt = S.pmrem.fromScene(S.envScene, 0, 0.1, 20000);
    scene.add(S.sky, dome);
    S.env.rt.dispose(); S.env.rt = rt; scene.environment = rt.texture;
    u.uA.value = was[0]; u.uH.value.copy(was[1]); u.uZ.value.copy(was[2]); u.uPaint.value = was[3];
    document.querySelectorAll<HTMLElement>('#wx button').forEach(b => b.classList.toggle('on', b.dataset['w'] === name));
  }

  /** Ease toward the chosen weather; scenery mode changes slowly. */
  function stepWeather(dt: number) {
    const k = Math.min(1, dt * (scenery ? 0.07 : 1.2));
    const w = wx as unknown as Record<string, number | number[]>, t = target as unknown as Record<string, number | number[]>;
    for (const key in w) {
      const a = w[key]!, b = t[key]!;
      if (Array.isArray(a)) for (let i = 0; i < a.length; i++) a[i]! += ((b as number[])[i]! - a[i]!) * k;
      else w[key] = a + ((b as number) - a) * (key === 'dome' ? Math.min(1, dt * (scenery ? 0.25 : 4)) : k);      // the cloud lid closes fast, so the sun doesn't linger
    }
    S.sun.intensity = wx.sun; S.sun.color.setRGB(wx.sunCol[0]!, wx.sunCol[1]!, wx.sunCol[2]!, THREE.SRGBColorSpace);
    S.hemi.intensity = wx.hemi;
    S.fog.density = wx.fog * haze; S.fog.color.fromArray(wx.fogCol);
    domeU.uA.value = wx.dome; domeU.uH.value.fromArray(wx.domeH); domeU.uZ.value.fromArray(wx.domeZ); domeU.uPaint.value = wx.paint;
    dome.position.copy(camera.position);
    U.cloud.value = wx.cloud; U.mote.value = wx.mote; U.lid.value = wx.dome; U.sunAmt.value = Math.min(1, wx.sun / 10);
    U.cloudLit.value.fromArray(wx.cLit); U.cloudDark.value.fromArray(wx.cDark); U.cloudHaze.value.fromArray(wx.fogCol);
    terrainMat.color.setScalar(wx.ground);                                          // wet ground is darker
    U.rain.value = wx.rain; rainMesh.visible = wx.rain > 0.01;
    uSnow.value = wx.snow; snowMesh.visible = wx.snow > 0.01;
    roadMat.roughness = wx.rough; roadMat.color.setScalar(wx.tint);     // wet tarmac: darker and glossier
    renderer.toneMappingExposure = wx.expo;
  }
  return { wx, setWeather, stepWeather, rainVel: rainU.uVel.value, now: () => now, dome, storm };
}
export type WeatherParts = ReturnType<typeof build>;

// The storm branch of the dome (upstream 4ca39d8 L2541–2573, MIT): three decks of cloud each on its own wind, the last light
// under the cloud, rain shafts out at sea, the moon, stars and Orion in the gaps, and the lightning's glow in the cloud.
const STORM_SKY = `
      vec3 dn = normalize(vDir); float sg = max(dot(dn, uSunD), 0.);
      {
        float up = max(dn.y, 0.); vec2 q0 = dn.xz / (up + 0.2) * 1.5, q = q0 + uTime * vec2(0.009, 0.005), q2 = q0 * 2.3 + 9. + uTime * vec2(0.05, -0.014);
        float cl = fbm(q), tear = smoothstep(0.52, 0.8, fbm(q2));
        col = mix(uH, uZ, smoothstep(0.0, 0.42, up)) * (0.5 + 1.0 * cl) + uH * tear * 0.5 * smoothstep(0.05, 0.5, up);
        float scud = smoothstep(0.52, 0.74, fbm(q0 * 1.25 + 31. + uTime * vec2(-0.085, 0.05))) * smoothstep(0.02, 0.2, up);
        col *= 1. - 0.4 * scud;
        col += uG * exp(-up * 15.) * (0.07 + 1.5 * pow(sg, 7.)) * (0.55 + 0.8 * cl) + uG * 0.12 * pow(sg, 3.) * tear * exp(-up * 3.5);
        { vec2 ts = normalize(uSunD.xz); float under = clamp((cl - fbm(q + ts * 0.22)) * 4.2, 0., 1.), under2 = clamp((fbm(q2) - fbm(q2 + ts * 0.3)) * 3., 0., 1.);
          col += uG * (under * 0.3 + under2 * 0.13) * exp(-up * 3.4) * (0.05 + 1.2 * pow(sg, 4.)) * smoothstep(0.0, 0.07, up); }
        { vec2 cz = normalize(dn.xz), lean = cz + vec2(-cz.y, cz.x) * (up * 1.1 + (n(cz * 9. + up * 14.) - 0.5) * 0.035);
          float cells = n(lean * 4.3 + 3.7), shaft = smoothstep(0.56, 0.74, cells) + 0.7 * smoothstep(0.6, 0.76, n(lean * 9.5 + 11.));
          float strands = 0.3 + 0.7 * smoothstep(0.25, 0.75, fbm(lean * 34. + uTime * 0.005));
          float body = smoothstep(0.2, 0.05, up + (cl - 0.5) * 0.08) * smoothstep(-0.012, 0.012, dn.y);
          float veil = clamp(shaft, 0., 1.) * body;
          vec3 rainCol = uZ * 1.9 + uH * 0.25 + uG * 0.05 * pow(sg, 3.) * strands;
          col = mix(col, rainCol, veil * (0.38 + 0.42 * strands)); }
        { float md = distance(dn, uMoonD), veil = smoothstep(0.3, 0.72, cl + tear * -0.25);
          vec2 mq = (dn.xz - uMoonD.xz) * 46.; float face = 0.78 + 0.3 * fbm(mq * 1.3 + 2.) - 0.22 * smoothstep(0.55, 0.75, fbm(mq * 0.7 + 7.));
          col += vec3(0.96, 0.94, 0.86) * uGain * 7.5 * face * smoothstep(0.0215, 0.0195, md) * (1. - 0.82 * veil);
          col += vec3(0.55, 0.62, 0.8) * uGain * (exp(-md * 26.) * 0.9 * (1. - 0.5 * veil) + exp(-md * 6.) * 0.2 * (0.4 + 0.9 * cl)); }
        { float cover = max(max(smoothstep(0.6, 0.76, cl), smoothstep(0.45, 1., tear)), smoothstep(0.25, 1., scud));
          float clear = (1. - cover) * smoothstep(0.03, 0.14, up) * (1. - uFlash) * uStars;
          vec3 sg3 = floor(dn * 230.), sf = fract(dn * 230.) - 0.5; float sh = h(sg3.xy + sg3.z * 17.3);
          col += vec3(0.85, 0.9, 1.) * uGain * step(0.9935, sh) * smoothstep(0.3, 0., length(sf)) * (0.35 + 1.6 * h(sg3.xy * 1.7 + sg3.z)) * (0.95 + 0.05 * sin(uTime * (0.6 + sh * 1.2) + sh * 90.)) * clear;
          vec3 orr = normalize(cross(uOri, vec3(0., 1., 0.))), oru = cross(orr, uOri);
          const vec4 OR[9] = vec4[9](vec4(-4.7, 8.6, 1.5, 1.), vec4(2.8, 7.5, 0.8, 0.), vec4(-1.15, -0.74, 0.85, 0.), vec4(0., 0., 0.9, 0.), vec4(1.05, 0.9, 0.75, 0.), vec4(-2.9, -8.5, 0.7, 0.), vec4(5.4, -7.0, 1.7, 2.), vec4(0.2, -4.2, 0.4, 0.), vec4(0.2, 11.1, 0.35, 0.));
          for (int i = 0; i < 9; i++) { vec2 o = OR[i].xy * 0.0135; o = vec2(o.x * 0.74 + o.y * 0.67, o.y * 0.74 - o.x * 0.67);
            float d = distance(dn, normalize(uOri + orr * o.x + oru * o.y));
            vec3 tint = OR[i].w > 1.5 ? vec3(0.8, 0.88, 1.) : OR[i].w > 0.5 ? vec3(1., 0.72, 0.5) : vec3(0.92, 0.95, 1.);
            col += tint * uGain * OR[i].z * (smoothstep(0.0024, 0.0006, d) * 4.6 + exp(-d * 420.) * 0.3) * clear * (0.97 + 0.03 * sin(uTime * 0.9 + float(i) * 2.3)); } }
        col += vec3(0.6, 0.66, 0.95) * uGain * uFlash * (0.15 + 1.6 * cl * cl) * smoothstep(-0.05, 0.3, dn.y);
      }`;
