"""Real heights from BEV's surface model (ALS DSM 1 m), docs/designs/wienerwald-realism.md Phase 1. Run after
build_course.py (and vine_rows.py, horizon.py); adds sidecars next to heights.bin and names them in course.json.

- roofs.bin: per osm.buildings entry (same order), the absolute eaves and ridge from the DSM and the roof kind
  (0 none: keep the guess, 1 flat, 2 pitched). Header: float32 lo, hi (the range the uint16s map to), uint32 count.
- trees.bin: real trees out to W + 20 m from the road (W in course.json dsm.w): uint32 count, then per tree uint16 x, z
  (0.2 m from the terrain's x0, z0), uint8 height and crown radius (0.2 m).

    python3.11 tools/dsm.py [course] [roofs|trees] [--w 150]      (trees need numpy)

After `roofs`, run tools/roof_colour.py: it adds the colour and roof:shape to the kind bytes this writes fresh.

The flight was leaf-on (2026-12-14: closed beech canopy reads 99 % above 10 m), so crowns come straight from the nDSM.
"""
import json, math, os, random, struct, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_course as bc  # noqa: E402

EAVES_T, WALL_T = math.tan(math.radians(12)), math.tan(math.radians(60))
PITCH_MAX = math.radians(55)
NONE, FLAT, PITCHED = 0, 1, 2
AREA = 5      # m2 of an edge's band an eaves fit needs (5, 8 and 12 all read 69-72 % on the tagged houses; 5 fits the most)


def theil_sen(pts, rng):
    """Robust line h = a + b·t through (t, h) pairs: the median of pairwise slopes, then the median intercept."""
    if len(pts) > 60: pts = rng.sample(pts, 60)
    sl = sorted((h2 - h1) / (t2 - t1) for i, (t1, h1) in enumerate(pts) for t2, h2 in pts[i + 1:] if abs(t2 - t1) > 0.3)
    if not sl: return None
    b = sl[len(sl) // 2]
    a = sorted(h - b * t for t, h in pts)[len(pts) // 2]
    return a, b


def pct(v, q):
    v = sorted(v); return v[min(len(v) - 1, int(q * len(v)))]


def roof(w, d, surface, ground, rng, step=0.5, shift=0):
    """One building box w × d (u along w, v along d, both centred). surface(u, v) / ground(u, v): DSM / DTM height or None.
    Returns (kind, eaves, ridge, ground, why) with absolute heights; kind NONE keeps the game's guess.
    The box can be slid up to `shift` m (1 m steps) to where the roof stands out most from the ring round it: OSM
    outlines sit a metre or two off the laser's. The DSM is sampled every `step` m (each sample its nearest 1 m pixel)."""
    edges = [(1, 0, w / 2, d), (-1, 0, w / 2, d), (0, 1, d / 2, w), (0, -1, d / 2, w)]       # outward normal (nu, nv), half-size along it, length
    grid = [(-w / 2 + (i + 0.5) * w / max(1, round(w / step)), -d / 2 + (j + 0.5) * d / max(1, round(d / step)))
            for i in range(max(1, round(w / step))) for j in range(max(1, round(d / step)))]
    rim = [(nu * (half + o) - nv * t, nv * (half + o) + nu * t, k) for k, (nu, nv, half, length) in enumerate(edges)
           for t in [-length / 2 + (q + 0.5) * length / max(1, round(length)) for q in range(max(1, round(length)))] for o in (1.0, 1.5, 2.0)]
    best = None
    for su in range(-shift, shift + 1):
        for sv in range(-shift, shift + 1):
            a = [h for h in (surface(u + su, v + sv) for u, v in grid[::4]) if h is not None]
            b = [h for h in (surface(u + su, v + sv) for u, v, _ in rim[::3]) if h is not None]
            if len(a) < 4 or len(b) < 4: continue
            score = sum(a) / len(a) - pct(b, 0.5) - 0.05 * (abs(su) + abs(sv))      # ties: stay put
            if best is None or score > best[0]: best = (score, su, sv)
    if not best: return NONE, 0, 0, None, 'nodata'
    _, su, sv = best
    inside, near = [], [[] for _ in edges]
    for u, v in grid:
        h = surface(u + su, v + sv)
        if h is None: continue
        inside.append(h)
        dist = [half - (u * nu + v * nv) for nu, nv, half, _ in edges]
        k = min(range(4), key=dist.__getitem__)
        # clear of the corners: in a corner's wedge a gable's band climbs with the roof and would pass for eaves
        if 1.0 <= dist[k] <= 3.5 and min(dist[j] for j in range(4) if j // 2 != k // 2) >= 3.5: near[k].append((dist[k], h))
    if len(inside) * step * step < 20: return NONE, 0, 0, None, 'small'
    cap = pct(inside, 0.9) + 3                                       # crowns, chimneys and cranes over the roof
    inside = [h for h in inside if h <= cap]
    ridge = pct(inside, 0.97)
    out = [g for g in (ground(u + su, v + sv) for u, v, _ in rim) if g is not None]       # the DTM 1-2 m outside: the real ground
    floor_ = pct(out, 0.5) if out else None
    if floor_ is not None and ridge - floor_ < 2: return NONE, 0, 0, floor_, 'low'        # built after the flight, or not there
    eaves = []
    for k in range(4):
        pts = [(t, h) for t, h in near[k] if h <= cap]
        if len(pts) * step * step < AREA: continue                     # that much roof by this edge, or it's a jog
        f = theil_sen(pts, rng)
        if f and EAVES_T < f[1] < WALL_T: eaves.append(f)             # rises inward: an eaves edge (gables don't count; steeper is a wall, an annexe's step)
    if not eaves:
        top = pct(inside, 0.5)
        if floor_ is not None and top - floor_ < 2: return NONE, 0, 0, floor_, 'low'      # mostly ground: built after the flight
        if pct(inside, 0.9) - pct(inside, 0.1) > 1.5: return NONE, 0, 0, floor_, 'unclear'  # not level, yet no eaves edge fits: keep the guess
        return FLAT, top, top, floor_, 'flat'
    e = sorted(a for a, _ in eaves)[len(eaves) // 2]
    e = max(e, ridge - min(w, d) / 2 * math.tan(PITCH_MAX))          # no roof is steeper than 55° across half the depth
    if floor_ is not None and e - floor_ < 2: return NONE, 0, 0, floor_, 'eaves under a storey'      # a fit through a garden or a step: keep the guess
    if ridge - e < 1: return FLAT, pct(inside, 0.5), pct(inside, 0.5), floor_, 'flat'
    return PITCHED, e, ridge, floor_, 'pitched'


def wings_tags(cid, lat0, lon0, B):
    """OSM tags for each osm.buildings entry, matched by the box build_course made of the way (None where unmatched)."""
    import build_leckhampton_osm as osmlib
    local = lambda la, lo: (lambda e, n: (e, -n))(*bc.tm(la, lo, lat0, lon0))
    at = {(round(b[0], 1), round(b[1], 1)): i for i, b in enumerate(B)}
    tags = [None] * len(B)
    for e in json.load(open('tools/.cache/osm/%s/overpass.json' % cid))['elements']:
        t = e.get('tags', {})
        if e['type'] != 'way' or not t.get('building') or 'geometry' not in e: continue
        for x, z, *_ in osmlib.wings([local(p['lat'], p['lon']) for p in e['geometry']]):
            i = at.get((round(x, 1), round(z, 1)))
            if i is not None: tags[i] = t
    return tags


def check(B, tags, res):
    """The plan's done-when: levels-tagged houses (no roof:levels) within 2 m of levels x 3 + 0.5; height-tagged within 2 m of the ridge."""
    lv, ht = [], []
    for b, t, (kind, eaves, ridge, floor_) in zip(B, tags, res):
        if not t or not kind or floor_ is None: continue
        try:
            if 'building:levels' in t and 'roof:levels' not in t:
                lv.append(abs(eaves - floor_ - (float(t['building:levels']) * 3 + 0.5)) <= 2)
                if os.environ.get('VERBOSE'): print('  lv %s  eaves-ground %5.1f  ridge-ground %5.1f  kind %d  %s %s  %s' % (t['building:levels'], eaves - floor_, ridge - floor_, kind, t.get('building'), t.get('roof:shape', ''), [round(v) for v in b[2:4]]))
            if 'height' in t:
                ht.append(abs(ridge - floor_ - float(t['height'].replace('m', ''))) <= 2)
                if os.environ.get('VERBOSE'): print('  ht %s  ridge-ground %5.1f  eaves-ground %5.1f kind %d  %s %s' % (t['height'], ridge - floor_, eaves - floor_, kind, t.get('building'), [round(v) for v in b[2:4]]))
        except ValueError: pass
    print('levels-tagged: %d of %d within 2 m (%.0f %%); height-tagged: %d of %d' % (sum(lv), len(lv), 100 * sum(lv) / max(1, len(lv)), sum(ht), len(ht)))
    return sum(lv) / max(1, len(lv))


def block_tops(H, E0, N0, masked):
    """Tree tops in one 512 x 512 block of the 1 m nDSM H (pixel (0, 0)'s centre at E0, N0; rows run south), as
    (height, E, N, radius): maxima at 2 m (3x3) above 5 m, posts rejected, crown radius from 8 rays."""
    import numpy as np
    out = []
    H2 = H.reshape(256, 2, 256, 2).max(axis=(1, 3))                        # 2 m
    P = np.pad(H2, 1, constant_values=0)
    M = np.max([P[1 + a:257 + a, 1 + b:257 + b] for a in (-1, 0, 1) for b in (-1, 0, 1)], axis=0)
    for j, i in zip(*np.nonzero((H2 == M) & (H2 > 5))):
        # the 1 m peak inside the 2 m cell
        sub = H[2 * j:2 * j + 2, 2 * i:2 * i + 2]; dj, di = np.unravel_index(np.argmax(sub), sub.shape); y, x = 2 * j + dj, 2 * i + di
        h = float(H[y, x]); E, N = E0 + x, N0 - y
        if masked(E, N): continue
        # its blob above 3 m, flood-filled until it is big enough to pass (a crown in a wood is the whole wood)
        need = max(12, int((h / 4) ** 2) + 1); seen, todo = {(y, x)}, [(y, x)]
        while todo and len(seen) < need:
            cy, cx = todo.pop()
            for ny, nx_ in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= ny < 512 and 0 <= nx_ < 512 and (ny, nx_) not in seen and H[ny, nx_] > 3: seen.add((ny, nx_)); todo.append((ny, nx_))
        if len(seen) < need: continue                                      # a post, a pylon, a lamp
        # crown radius: out along 8 directions until the canopy drops below half the top or rises again
        rs = []
        for ux, uy in ((1, 0), (-1, 0), (0, 1), (0, -1), (.7, .7), (-.7, .7), (.7, -.7), (-.7, -.7)):
            r, last = 0.0, h
            for s_ in range(1, 8):
                yy, xx = round(y + uy * s_), round(x + ux * s_)
                if not (0 <= yy < 512 and 0 <= xx < 512): break
                v = H[yy, xx]
                if v < h * 0.5 or v > last + 0.5: break
                r, last = s_, v
            rs.append(r)
        out.append((h, E, N, max(1.0, min(7.0, sorted(rs)[4] + 0.5))))
    return out


def spaced(cands):
    """Tallest first, then at least 4 m apart; heights at most 28 m."""
    cands = sorted(cands, reverse=True)
    grid, out = {}, []
    for h, E, N, r in cands:
        gx, gy = int(E // 4), int(N // 4)
        if any((E - e) ** 2 + (N - n) ** 2 < 16 for a in (-1, 0, 1) for b in (-1, 0, 1) for e, n in grid.get((gx + a, gy + b), ())): continue
        grid.setdefault((gx, gy), []).append((E, N)); out.append((E, N, min(h, 28.0), r))
    return out


CAP = math.ceil(73503 * 0.3)      # real crowns add at most 30 % to Wienerwald's 73 503 tree instances in Phase 0 (docs/OPEN_ISSUES.md)


def crowns(hs):
    """Crown instances the game draws for trees of these heights: a second one over 18 m (pines.ts realTrees)."""
    return len(hs) + sum(1 for h in hs if h > 18)


def strip_trees(route_en, reach, dsm, dtm, masked):
    """Tree tops in the 1 m nDSM within reach m of the road, as (E, N, height, radius).
    route_en: [(E, N)] along the road; masked(E, N): building footprints and the like, where no tree stands.
    Posts and pylons are rejected first: a top's blob above 3 m covers 12 m2 or more and height / sqrt(area) < 4.
    Then the maxima of the nDSM at 2 m (3x3), above 5 m, at least 4 m apart; crown radius from the blob, at most 7 m;
    heights at most 28 m."""
    import numpy as np
    blocks = set()
    for E, N in route_en:
        for dE in (-reach, 0, reach):
            for dN in (-reach, 0, reach):
                t = dsm.tile(E + dE, N + dN); bx, by = math.floor(E + dE - (t.e0 - 0.5)) >> 9, math.floor((t.n0 + 50000.5) - (N + dN)) >> 9
                blocks.add((t.e0, t.n0, bx, by))
    pts = np.array(route_en)
    cands = []
    for k, (e0, n0, bx, by) in enumerate(sorted(blocks)):
        ts, tg = dsm.tile(e0 + 1, n0 + 1), dtm.tile(e0 + 1, n0 + 1)
        S = np.frombuffer(ts.block(0, bx, by).tobytes(), np.float32).reshape(512, 512)
        G = np.frombuffer(tg.block(0, bx, by).tobytes(), np.float32).reshape(512, 512)
        E0, N0 = e0 - 0.5 + bx * 512 + 0.5, n0 + 50000.5 - by * 512 - 0.5      # pixel (0, 0)'s centre; rows run south
        near = pts[(np.abs(pts[:, 0] - (E0 + 256)) < 256 + reach) & (np.abs(pts[:, 1] - (N0 - 256)) < 256 + reach)]
        if not len(near): continue
        cE, cN = E0 + np.arange(0, 512, 4) + 1.5, N0 - np.arange(0, 512, 4) - 1.5      # route distance on a 4 m grid
        d2 = np.full((128, 128), np.inf)
        for E, N in near: d2 = np.minimum(d2, (cE[None, :] - E) ** 2 + (cN[:, None] - N) ** 2)
        inside = np.repeat(np.repeat(np.sqrt(d2) <= reach, 4, 0), 4, 1)
        if not inside.any(): continue
        H = np.where((S > -100) & (G > -100) & inside, S - G, 0).astype(np.float32)
        cands += block_tops(H, E0, N0, masked)
        if k % 50 == 0: print('  block %d / %d, %d tops' % (k, len(blocks), len(cands)))
    return spaced(cands)


def main(cid, mode='roofs', w=150):
    path = 'public/courses/%s/course.json' % cid
    course = json.load(open(path, encoding='utf-8'))
    cfg = json.load(open('tools/courses/%s.json' % cid))
    ll = bc.read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in ll) + max(p[0] for p in ll)) / 2; lon0 = (min(p[1] for p in ll) + max(p[1] for p in ll)) / 2
    dsm, dtm = bc.AtDgm('DSM'), bc.AtDgm('DTM')
    for E, N in ((4760000, 2780000),):                               # the same grid and release, or stop
        a, b = dsm.tile(E, N), dtm.tile(E, N)
        if [(L['w'], L['tile']) for L in a.levels] != [(L['w'], L['tile']) for L in b.levels]: raise SystemExit('DSM and DTM grids differ')

    def frame(x, z):
        """EPSG:3035 E, N of local x, z, as an affine map round (x, z): good to centimetres across a building."""
        def en(px, pz): return bc.laea(*bc.tm_inverse(px, -pz, lat0, lon0))
        o, ex, ez = en(x, z), en(x + 10, z), en(x, z + 10)
        return lambda dx, dz: (o[0] + (ex[0] - o[0]) * dx / 10 + (ez[0] - o[0]) * dz / 10, o[1] + (ex[1] - o[1]) * dx / 10 + (ez[1] - o[1]) * dz / 10)

    if mode == 'trees': return trees(cid, path, course, lat0, lon0, dsm, dtm, frame, w)
    B, out, tally = course['osm']['buildings'], [], {}
    tags, trial = wings_tags(cid, lat0, lon0, B), os.environ.get('TAGGED')       # TAGGED=1: only the tagged houses, nothing written (for tuning)
    for i, (x, z, w, d, ang, h, r) in enumerate(B):
        if trial and not (tags[i] and ('building:levels' in tags[i] or 'height' in tags[i])): out.append((NONE, 0, 0, None)); continue
        f, c, s = frame(x, z), math.cos(ang), math.sin(ang)
        loc = lambda u, v: f(u * c - v * s, u * s + v * c)
        kind, eaves, ridge, floor_, why = roof(w, d, lambda u, v: dsm.px(*loc(u, v)), lambda u, v: dtm.px(*loc(u, v)), random.Random(i))      # per house: the same answer however many run
        out.append((kind, eaves, ridge, floor_)); tally[why] = tally.get(why, 0) + 1
        if i % 1000 == 0: print('  %d / %d buildings' % (i, len(B)))
    print('roofs:', tally)
    check(B, tags, out)
    if trial: return
    t = course['terrain']
    lo, hi = t['min'], max(t['max'], max((e[2] for e in out if e[0]), default=t['max']))
    q = lambda v: max(0, min(65535, round((v - lo) / (hi - lo) * 65535)))
    blob = struct.pack('<ffI', lo, hi, len(out)) + b''.join(struct.pack('<HHB', q(e), q(r), k) for k, e, r, _ in out)
    course.setdefault('dsm', {})['roofs'] = 'roofs.bin'
    save(path, course, {'roofs.bin': blob})
    print('wrote roofs.bin, %d KB; its roof colours are gone: run tools/roof_colour.py %s next' % (len(blob) // 1024, cid))


CREDIT = ' Roofs and trees: Datenquelle BEV, ALS DSM 1 m, CC BY 4.0.'


def save(path, course, new):
    """course.json with the DSM credit and the new sidecars {name: bytes}, held with heights.bin and the other sidecar
    to build_course's 4 MB; nothing is written if it doesn't fit."""
    if CREDIT.strip() not in course['credit']: course['credit'] += CREDIT
    text = json.dumps(course, separators=(',', ':'), ensure_ascii=False).encode()
    d = os.path.dirname(path)
    side = ['heights.bin'] + [course['dsm'][k] for k in ('roofs', 'trees') if k in course.get('dsm', {})] + ([course['landuse']] if 'landuse' in course else []) + ([course['ground']] if 'ground' in course else [])
    size = len(text) + sum(len(new[f]) if f in new else os.path.getsize(os.path.join(d, f)) for f in side)
    if size > bc.LIMIT: raise SystemExit('course is %.2f MB with the DSM sidecars, over the 4 MB limit' % (size / 2 ** 20))
    for f, b in new.items(): open(os.path.join(d, f), 'wb').write(b)
    open(path, 'wb').write(text)


def spot_hash(x, z):
    """A fixed number in [0, 1) for a spot, as the game's spotRandom (placement.ts), so build and client agree."""
    v = math.sin(x * 12.9898 + z * 78.233) * 43758.5453
    return v - math.floor(v)


def trees(cid, path, course, lat0, lon0, dsm, dtm, frame, W):
    """trees.bin: the DSM's trees out to W + 20 m from the road, and dsm.w = W in course.json."""
    import numpy as np
    t, r = course['terrain'], course['route']
    # course metres <-> EPSG:3035, one affine map for the whole box (the two projections differ by millimetres here)
    xs = [t['x0'] + t['cell'] * t['nx'] * a / 4 for a in range(5)]; zs = [t['z0'] + t['cell'] * t['nz'] * b / 4 for b in range(5)]
    L = [(x, z) for x in xs for z in zs]; EN = [bc.laea(*bc.tm_inverse(x, -z, lat0, lon0)) for x, z in L]
    A = np.array([[e, n, 1] for e, n in EN]); back = np.linalg.lstsq(A, np.array(L), rcond=None)[0]
    to_local = lambda E, N: tuple(np.array([E, N, 1]) @ back)
    fwd = np.linalg.lstsq(np.array([[x, z, 1] for x, z in L]), np.array(EN), rcond=None)[0]
    to_en = lambda x, z: tuple(np.array([x, z, 1]) @ fwd)
    err = max(math.dist(to_local(*to_en(x, z)), (x, z)) for x, z in L)
    if err > 0.05: raise SystemExit('the affine map is %.2f m off' % err)
    route_en = [to_en(x, z) for x, z in zip(r['x'][::4], r['z'][::4])]
    # where no tree stands: building boxes grown by 2 m, the road, the aqueduct, walls (2 m cells)
    block = set()
    def stamp(x, z, hw, hd, ang):
        c, s_ = math.cos(ang), math.sin(ang)
        for u in np.arange(-hw, hw + 0.01, 1.0):
            for v in np.arange(-hd, hd + 0.01, 1.0):
                E, N = to_en(x + u * c - v * s_, z + u * s_ + v * c); block.add((int(E // 2), int(N // 2)))
    for x, z, w_, d, ang, *_ in course['osm']['buildings']: stamp(x, z, w_ / 2 + 2, d / 2 + 2, ang)
    for x1, z1, x2, z2, kind in course['osm']['lines']:
        if kind == 1: stamp((x1 + x2) / 2, (z1 + z2) / 2, math.hypot(x2 - x1, z2 - z1) / 2 + 1, 1.5, math.atan2(z2 - z1, x2 - x1))      # walls
    for x, z in zip(r['x'], r['z']): stamp(x, z, 4.5, 4.5, 0)                       # the road
    aq = course.get('landmarks', {}).get('aqueduct')            # landmarks.py's: its deck reads as a row of 26 m crowns
    if aq: stamp((aq[0] + aq[2]) / 2, (aq[1] + aq[3]) / 2, math.hypot(aq[2] - aq[0], aq[3] - aq[1]) / 2, 4.5, math.atan2(aq[3] - aq[1], aq[2] - aq[0]))
    masked = lambda E, N: (int(E // 2), int(N // 2)) in block
    tops = strip_trees(route_en, W + 20, dsm, dtm, masked)
    # the seam: over W - 20 ... W + 20 the real trees thin out (by a hash of their spot) as the game's scatter fills back in
    rx, rz = np.array(r['x'][::2]), np.array(r['z'][::2])
    t0, faded = [], 0
    for E, N, h, rad in tops:
        x, z = to_local(E, N)
        d = float(np.sqrt(((rx - x) ** 2 + (rz - z) ** 2).min()))
        keep = min(1.0, max(0.0, (W + 20 - d) / 40))
        if spot_hash(x, z) >= keep: faded += 1; continue
        qx, qz = round((x - t['x0']) / 0.2), round((z - t['z0']) / 0.2)
        if 0 <= qx < 65536 and 0 <= qz < 65536: t0.append((qx, qz, min(255, round(h / 0.2)), min(255, round(rad / 0.2))))
    n = crowns([v[2] * 0.2 for v in t0])
    if n > CAP: raise SystemExit('%d crown instances, over the cap of %d: narrow W' % (n, CAP))
    blob = struct.pack('<I', len(t0)) + b''.join(struct.pack('<HHBB', *v) for v in t0)
    course.setdefault('dsm', {}).update(trees='trees.bin', w=W)
    save(path, course, {'trees.bin': blob})
    hs = sorted(v[2] * 0.2 for v in t0)
    print('trees: %d (%d crowns) out to %d m (W %d; %d thinned in the seam), %d KB; heights median %.1f m, radius median %.1f m' % (
        len(t0), n, W + 20, W, faded, len(blob) // 1024, hs[len(hs) // 2] if hs else 0, sorted(v[3] * 0.2 for v in t0)[len(t0) // 2] if t0 else 0))


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0] if a and not a[0].startswith('-') and a[0] not in ('roofs', 'trees') else 'wienerwald',
         'trees' if 'trees' in a else 'roofs', int(a[a.index('--w') + 1]) if '--w' in a else 150)
