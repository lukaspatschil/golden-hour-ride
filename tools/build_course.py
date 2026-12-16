"""Builds public/courses/<id>/course.json and heights.bin (Format 2) from a GPX track. First used for the Wienerwald.

  python3 tools/build_course.py wienerwald        reads tools/courses/wienerwald.json

Route: the GPX, cleaned, smoothed and resampled every 2 m; a loop whose ends are under 50 m apart is closed.
Local metres: transverse Mercator round the route's middle, x east, z south.
Heights ('at-dgm'): BEV ALS DTM 1 m (CC BY 4.0), read straight from BEV's cloud-optimised GeoTIFFs with HTTP range
  requests and decoded here (LZW, floating-point predictor), so no GDAL is needed. Road at 2 m, ground at 10 m.
OSM: buildings, woods, trees, hedges and bridges from Overpass, through build_leckhampton_osm.layers.
Everything downloaded is cached under tools/.cache/. Standard library only.
"""
import base64, itertools, json, math, os, re, struct, sys, time, urllib.parse, urllib.request, zlib
from array import array

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_leckhampton_osm as osmlib  # noqa: E402

CACHE = 'tools/.cache'
UA = {'User-Agent': 'golden-hour-ride-course-builder'}
LIMIT = 4 * 1024 * 1024          # course.json + heights.bin, bytes
STEP = 2.0                       # route spacing, m

# ---------------------------------------------------------------- route geometry (pure, tested)

def read_gpx(text):
    return [(float(a), float(b)) for a, b in re.findall(r'<trkpt[^>]*lat="([-\d.]+)"[^>]*lon="([-\d.]+)"', text)]

A, F = 6378137.0, 1 / 298.257223563          # WGS84
E2 = 2 * F - F * F

def tm(lat, lon, lat0, lon0):
    """Transverse Mercator (scale 1) round lat0/lon0 -> metres east, north. Good to millimetres over a few km."""
    a, b, n = A, A * (1 - F), F / (2 - F)
    p, d, p0 = math.radians(lat), math.radians(lon - lon0), math.radians(lat0)
    def M(p):
        dp, sp = p - p0, p + p0
        return b * ((1 + n + 1.25 * n * n + 1.25 * n ** 3) * dp - (3 * n + 3 * n * n + 2.625 * n ** 3) * math.sin(dp) * math.cos(sp)
                    + (1.875 * n * n + 1.875 * n ** 3) * math.sin(2 * dp) * math.cos(2 * sp) - (35 / 24) * n ** 3 * math.sin(3 * dp) * math.cos(3 * sp))
    sn, c, t = math.sin(p), math.cos(p), math.tan(p)
    nu = a / math.sqrt(1 - E2 * sn * sn); rho = a * (1 - E2) / (1 - E2 * sn * sn) ** 1.5; eta2 = nu / rho - 1
    N = M(p) + nu / 2 * sn * c * d * d + nu / 24 * sn * c ** 3 * (5 - t * t + 9 * eta2) * d ** 4
    E = nu * c * d + nu / 6 * c ** 3 * (nu / rho - t * t) * d ** 3 + nu / 120 * c ** 5 * (5 - 18 * t * t + t ** 4 + 14 * eta2 - 58 * t * t * eta2) * d ** 5
    return E, N

def tm_inverse(E, N, lat0, lon0):
    """Undo tm by Newton steps (a handful is plenty)."""
    lat, lon = lat0 + N / 111132.0, lon0 + E / (111320.0 * math.cos(math.radians(lat0)))
    for _ in range(6):
        e, n = tm(lat, lon, lat0, lon0)
        lat += (N - n) / 111132.0; lon += (E - e) / (111320.0 * math.cos(math.radians(lat)))
    return lat, lon

def laea(lat, lon):
    """WGS84/ETRS89 -> EPSG:3035 (ETRS89 Lambert azimuthal equal-area), the grid of BEV's tiles."""
    a, f = 6378137.0, 1 / 298.257222101; e2 = 2 * f - f * f; e = math.sqrt(e2)
    q = lambda p: (1 - e2) * (math.sin(p) / (1 - e2 * math.sin(p) ** 2) - 1 / (2 * e) * math.log((1 - e * math.sin(p)) / (1 + e * math.sin(p))))
    qp = q(math.pi / 2); p0, l0 = math.radians(52), math.radians(10)
    p, l = math.radians(lat), math.radians(lon); B, B1 = math.asin(q(p) / qp), math.asin(q(p0) / qp)
    Rq = a * math.sqrt(qp / 2); D = a * math.cos(p0) / math.sqrt(1 - e2 * math.sin(p0) ** 2) / (Rq * math.cos(B1))
    Bb = Rq * math.sqrt(2 / (1 + math.sin(B1) * math.sin(B) + math.cos(B1) * math.cos(B) * math.cos(l - l0)))
    return 4321000 + Bb * D * math.cos(B) * math.sin(l - l0), 3210000 + Bb / D * (math.cos(B1) * math.sin(B) - math.sin(B1) * math.cos(B) * math.cos(l - l0))

def close_loop(pts, gap=50.0):
    """A loop's points with the ends joined: drop the tail where it overlaps the start. Fails if the ends are gap m or more apart."""
    tail = range(max(1, len(pts) // 2), len(pts))              # the end may run on past the start along the same road:
    cut = min(tail, key=lambda i: math.dist(pts[0], pts[i]))   # stop at the tail point nearest the start
    pts = pts[:cut + 1]
    d = math.dist(pts[0], pts[-1])
    if d >= gap: raise ValueError('the track is not a loop: its ends are %.0f m apart (the limit is %.0f m)' % (d, gap))
    while len(pts) > 3 and math.dist(pts[0], pts[-1]) < 0.5: pts = pts[:-1]
    return pts

def resample(pts, step):
    """Points every `step` m round a closed loop (the last one joins back to the first), and the loop length."""
    ring = pts + [pts[0]]
    cum = [0.0]
    for a, b in zip(ring, ring[1:]): cum.append(cum[-1] + math.dist(a, b))
    L = cum[-1]; n = max(3, round(L / step)); out, j = [], 0
    for k in range(n):
        s = k * L / n
        while cum[j + 1] < s: j += 1
        seg = cum[j + 1] - cum[j] or 1; u = (s - cum[j]) / seg
        out.append(tuple(a + (b - a) * u for a, b in zip(ring[j], ring[j + 1])))
    return out, L

def smooth_loop(vals, half):
    """Moving average over 2·half + 1 values round a closed loop."""
    n, w = len(vals), 2 * half + 1
    return [sum(vals[(i + k) % n] for k in range(-half, half + 1)) / w for i in range(n)]

def median_loop(vals, half):
    n = len(vals)
    return [sorted(vals[(i + k) % n] for k in range(-half, half + 1))[half] for i in range(n)]

def bridge_fill(ys, on_bridge):
    """Straight lines over each run of bridge points, from the last point before it to the first after (round the loop)."""
    n = len(ys); ys = list(ys)
    if all(on_bridge) or not any(on_bridge): return ys
    start = next(i for i in range(n) if not on_bridge[i])    # walk from a point on solid ground
    i = 0
    while i < n:
        k = (start + i) % n
        if not on_bridge[k]: i += 1; continue
        j = i
        while on_bridge[(start + j) % n]: j += 1
        a, b = (start + i - 1) % n, (start + j) % n
        for m in range(i, j): ys[(start + m) % n] = ys[a] + (ys[b] - ys[a]) * (m - i + 1) / (j - i + 1)
        i = j
    return ys

def seg_dist(px, pz, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz or 1
    u = max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / L2))
    return math.hypot(px - ax - u * dx, pz - az - u * dz)

def check_course(c, heights_len):
    """The same checks the browser makes (src/course/format.ts parseCourse). Raises ValueError."""
    def bad(why): raise ValueError('course.json: ' + why)
    if c.get('format') != 2: bad('not format 2')
    r = c['route']; n = len(r['s'])
    if n < 3: bad('too few points')
    for k in ('x', 'y', 'z', 'lat', 'lon'):
        if r[k] is not None and len(r[k]) != n: bad('route.%s length' % k)
    if any(not b > a for a, b in zip(r['s'], r['s'][1:])): bad('route.s does not rise')
    for k in ('x', 'y', 'z'):
        if any(not math.isfinite(v) for v in r[k]): bad('route.%s not finite' % k)
    if not c['length'] > r['s'][-1]: bad('length shorter than the route')
    if not isinstance(c.get('features'), dict): bad('features must be an object')
    t = c['terrain']
    if t:
        if not (isinstance(t['nx'], int) and isinstance(t['nz'], int) and t['nx'] > 0 and t['nz'] > 0): bad('terrain size')
        if heights_len != t['nx'] * t['nz'] * 2: bad('heights.bin is %d bytes, not %d' % (heights_len, t['nx'] * t['nz'] * 2))

# ---------------------------------------------------------------- downloads

def fetch(url, path, rng=None, data=None):
    path = os.path.join(CACHE, path)
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        h = dict(UA, **({'Range': 'bytes=%d-%d' % rng} if rng else {}))
        for attempt in range(6):
            try: body = urllib.request.urlopen(urllib.request.Request(url, data=data, headers=h), timeout=180).read(); break
            except Exception:
                if attempt == 5: raise
                time.sleep(5 + attempt * 5)
        open(path + '.part', 'wb').write(body); os.replace(path + '.part', path)
    return open(path, 'rb').read()

# ---------------------------------------------------------------- the at-dgm adapter: BEV ALS DTM 1 m

BEV_DATE = '20250915'
BEV_URL = 'https://data.bev.gv.at/download/ALS/%s/%s/ALS_%s_CRS3035RES50000mN%dE%d.tif'          # product (DTM ground, DSM surface), date, product, N, E

def lzw(data):
    """TIFF LZW (MSB first, early change)."""
    data = bytes(data) + b'\0\0\0'; out = bytearray(); tbl = [bytes([i]) for i in range(256)] + [b'', b'']
    pos, width, prev, end = 0, 9, None, (len(data) - 3) * 8
    while pos + width <= end:
        v = (int.from_bytes(data[pos >> 3:(pos >> 3) + 3], 'big') >> (24 - (pos & 7) - width)) & ((1 << width) - 1); pos += width
        if v == 256: del tbl[258:]; width = 9; prev = None; continue
        if v == 257: break
        if prev is None: e = tbl[v]
        else:
            e = tbl[v] if v < len(tbl) else prev + prev[:1]
            tbl.append(prev + e[:1])
        out += e; prev = e
        if len(tbl) + 1 >= (1 << width) and width < 12: width += 1
    return bytes(out)

def unpredict_float(raw, w, h):
    """Undo TIFF predictor 3 for float32 rows -> array('f')."""
    out = bytearray(len(raw)); rb = 4 * w
    for y in range(h):
        row = bytes(x & 255 for x in itertools.accumulate(raw[y * rb:(y + 1) * rb]))
        for k in range(4): out[y * rb + 3 - k:(y + 1) * rb:4] = row[k * w:(k + 1) * w]    # byte planes, most significant first
    a = array('f'); a.frombytes(bytes(out))
    if sys.byteorder == 'big': a.byteswap()
    return a

class BevTile:
    """One 50 km BEV ALS tile (DTM ground or DSM surface), read a 512-pixel block at a time. level 0 is 1 m, each level up halves it."""
    def __init__(self, e0, n0, product='DTM'):
        self.url = BEV_URL % (product, BEV_DATE, product, n0, e0)
        self.key = 'at-dgm/%s_%d_%d' % (BEV_DATE, e0, n0) if product == 'DTM' else 'at-dsm/%s_%d_%d' % (BEV_DATE, e0, n0)      # the DTM's cache names stay
        b = fetch(self.url, self.key + '_head.bin', (0, 262143))
        self.levels = []; off = struct.unpack_from('<Q', b, 8)[0]
        while off:
            n = struct.unpack_from('<Q', b, off)[0]; t = {}
            for i in range(n):
                o = off + 8 + i * 20; tag, typ, cnt = struct.unpack_from('<HHQ', b, o); t[tag] = (typ, cnt, o + 12)
            fmt = lambda tag: {3: 'H', 4: 'I', 16: 'Q'}[t[tag][0]]
            def arr(tag):                         # BigTIFF: values up to 8 bytes sit in the entry, longer lists elsewhere
                typ, cnt, at = t[tag]; f = fmt(tag)
                if cnt * struct.calcsize(f) > 8: at = struct.unpack_from('<Q', b, at)[0]
                return struct.unpack_from('<%d%s' % (cnt, f), b, at)
            val = lambda tag: arr(tag)[0]
            if val(259) != 5 or val(317) != 3 or val(339) != 3: raise ValueError('BEV tile: expected LZW, float predictor, float32')
            self.levels.append({'w': val(256), 'tile': val(322), 'offs': arr(324), 'cnts': arr(325)})
            off = struct.unpack_from('<Q', b, off + 8 + n * 20)[0]
        self.e0, self.n0, self.blocks = e0, n0, {}
    def block(self, lv, bx, by):
        k = (lv, bx, by)
        if k not in self.blocks:
            L = self.levels[lv]; across = math.ceil(L['w'] / L['tile']); i = by * across + bx
            path = os.path.join(CACHE, '%s_L%d_%d_%d.f32z' % (self.key, lv, bx, by))
            if os.path.exists(path): a = array('f'); a.frombytes(zlib.decompress(open(path, 'rb').read()))
            else:
                o, c = L['offs'][i], L['cnts'][i]
                a = unpredict_float(lzw(fetch(self.url, '%s_L%d_%d_%d.lzw' % (self.key, lv, bx, by), (o, o + c - 1))), L['tile'], L['tile'])
                open(path, 'wb').write(zlib.compress(a.tobytes(), 1)); os.remove(os.path.join(CACHE, '%s_L%d_%d_%d.lzw' % (self.key, lv, bx, by)))
            self.blocks[k] = a
        return self.blocks[k]
    def px(self, E, N):
        """The 1 m pixel's height at EPSG:3035 E, N (nearest, no blending), or None for no data."""
        jx, jy = math.floor(E - (self.e0 - 0.5)), math.floor((self.n0 + 50000.5) - N)
        if not (0 <= jx < 50001 and 0 <= jy < 50001): return None
        h = self.block(0, jx >> 9, jy >> 9)[((jy & 511) << 9) + (jx & 511)]
        return h if -100 < h < 4000 else None
    def at(self, lv, E, N):
        """Bilinear height at EPSG:3035 E, N, or None for no data."""
        L = self.levels[lv]; ps = 50001 / L['w']; T = L['tile']
        fx, fy = (E - (self.e0 - 0.5)) / ps - 0.5, ((self.n0 + 50000.5) - N) / ps - 0.5
        ix, iy = math.floor(fx), math.floor(fy); u, v = fx - ix, fy - iy; q = []
        for jy, jx in ((iy, ix), (iy, ix + 1), (iy + 1, ix), (iy + 1, ix + 1)):
            if not (0 <= jx < L['w'] and 0 <= jy < L['w']): return None
            h = self.block(lv, jx // T, jy // T)[(jy % T) * T + jx % T]
            if not -100 < h < 4000: return None
            q.append(h)
        return (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[2] * (1 - u) + q[3] * u) * v

class AtDgm:
    """Heights for WGS84 points from whichever BEV tiles they fall in; product='DSM' for the surface (roofs, crowns)."""
    def __init__(self, product='DTM'): self.tiles, self.product = {}, product
    def tile(self, E, N):
        k = (int(E // 50000) * 50000, int(N // 50000) * 50000)
        if k not in self.tiles: self.tiles[k] = BevTile(*k, self.product)
        return self.tiles[k]
    def at(self, lv, lat, lon):
        E, N = laea(lat, lon)
        return self.tile(E, N).at(lv, E, N)
    def px(self, E, N): return self.tile(E, N).px(E, N)
    def same_grid(self, other, lat, lon):
        """True when this and other (DSM and DTM) come from one grid and release at lat, lon."""
        E, N = laea(lat, lon); a, b = self.tile(E, N), other.tile(E, N)
        return [(L['w'], L['tile']) for L in a.levels] == [(L['w'], L['tile']) for L in b.levels]

# tools/courses/<id>.json 'heights' -> a class taking product 'DTM' (ground) or 'DSM' (surface) with at(lv, lat, lon)
# (lv: overview level, 0 = 1 m, each level up doubles the cell: horizon.py reads level 6, 64 m),
# px(E, N) in EPSG:3035 (1 m, None where no data) and same_grid(other, lat, lon). A new country is a new entry here.
HEIGHTS = {'at-dgm': AtDgm}
def dem(cfg, product='DTM'): return HEIGHTS[cfg['heights']](product)

# ---------------------------------------------------------------- OSM

def overpass(cid, s, w, n, e):
    q = ('[out:json][timeout:180];(way["building"]({b});node["natural"="tree"]({b});way["natural"="wood"]({b});way["landuse"="forest"]({b});'
         'relation["natural"="wood"]({b});relation["landuse"="forest"]({b});way["barrier"~"^(hedge|wall|retaining_wall)$"]({b});'
         'way["highway"]["bridge"]({b}););out geom;').replace('{b}', '%.5f,%.5f,%.5f,%.5f' % (s, w, n, e))
    body = fetch('https://overpass-api.de/api/interpreter', 'osm/%s/overpass.json' % cid, data=urllib.parse.urlencode({'data': q}).encode())
    return {(el['type'], el['id']): el for el in json.loads(body)['elements']}

def building_relations(cid, s, w, n, e):
    """Multipolygon buildings (schools, halls with courtyards); a query of its own so the main cache stays."""
    q = '[out:json][timeout:180];relation["building"]({b});out geom;'.replace('{b}', '%.5f,%.5f,%.5f,%.5f' % (s, w, n, e))
    body = fetch('https://overpass-api.de/api/interpreter', 'osm/%s/building_relations.json' % cid, data=urllib.parse.urlencode({'data': q}).encode())
    return {(el['type'], el['id']): el for el in json.loads(body)['elements']}

def vineyards(cid, s, w, n, e, tag='"landuse"="vineyard"', cache='vineyards'):
    """Outlines of one area tag (landuse=vineyard; natural=scrub for thickets), outer and inner rings as lists of (lat, lon);
    a query of its own so the main cache stays."""
    q = '[out:json][timeout:180];(way[{t}]({b});relation[{t}]({b}););out geom;'.replace('{t}', tag).replace('{b}', '%.5f,%.5f,%.5f,%.5f' % (s, w, n, e))
    body = fetch('https://overpass-api.de/api/interpreter', 'osm/%s/%s.json' % (cid, cache), data=urllib.parse.urlencode({'data': q}).encode())
    outer, inner = [], []
    for el in json.loads(body)['elements']:
        if el['type'] == 'way' and 'geometry' in el: outer.append([(p['lat'], p['lon']) for p in el['geometry']])
        for role, out in (('outer', outer), ('inner', inner)):         # whole multipolygon rings, as for the woods
            out += join_rings([[(p['lat'], p['lon']) for p in m['geometry']] for m in el.get('members', []) if 'geometry' in m and (m.get('role') == 'inner') == (role == 'inner')])
    return outer, inner

def vine_tracks(cid, box, local, vines, x0, z0, cell, nx, nz):
    """The farm tracks through the vineyards (highway=track, Weingartenwege), as flat [x, z, x, z, ...] lines in local metres,
    points at least 3 m apart; a track is kept when a third of its points lie in or beside vineyard cells, grass ones never."""
    q = '[out:json][timeout:180];way["highway"="track"]({b});out geom;'.replace('{b}', '%.5f,%.5f,%.5f,%.5f' % box)
    body = fetch('https://overpass-api.de/api/interpreter', 'osm/%s/tracks.json' % cid, data=urllib.parse.urlencode({'data': q}).encode())
    def vine(x, z):                 # the mapped vineyards stop at a track's edge: a cell beside it counts
        ix, iz = round((x - x0) / cell), round((z - z0) / cell)
        return any(0 <= ix + dx < nx and 0 <= iz + dz < nz and (vines[((iz + dz) * nx + ix + dx) >> 3] >> (((iz + dz) * nx + ix + dx) & 7)) & 1
                   for dx in (-1, 0, 1) for dz in (-1, 0, 1))
    out = []
    for el in json.loads(body)['elements']:
        if 'geometry' not in el: continue
        tags = el.get('tags', {})
        if tags.get('tracktype') == 'grade5' or tags.get('surface') == 'grass': continue      # a grass headland, no gravel in the photo
        pts = [local(p['lat'], p['lon']) for p in el['geometry']]
        if sum(vine(x, z) for x, z in pts) * 3 < len(pts): continue
        line = [pts[0]]
        for x, z in pts[1:]:
            if math.hypot(x - line[-1][0], z - line[-1][1]) >= 3: line.append((x, z))
        if len(line) >= 2: out.append([round(v, 1) for p in line for v in p])
    return out

def join_rings(ways):
    """Member ways of a multipolygon joined end to end into rings."""
    ways = [list(w) for w in ways]; rings = []
    while ways:
        r = ways.pop()
        while r[0] != r[-1]:
            for i, w in enumerate(ways):
                if w[0] == r[-1]: r += w[1:]; break
                if w[-1] == r[-1]: r += w[-2::-1]; break
            else: break                     # an open ring (cut off by the query box): close it straight
            ways.pop(i)
        rings.append(r)
    return rings

# ---------------------------------------------------------------- build

def build(cid):
    cfg = json.load(open('tools/courses/%s.json' % cid))
    latlon = read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in latlon) + max(p[0] for p in latlon)) / 2; lon0 = (min(p[1] for p in latlon) + max(p[1] for p in latlon)) / 2
    local = lambda lat, lon: (lambda e, n: (e, -n))(*tm(lat, lon, lat0, lon0))
    pts = []
    for la, lo in latlon:                                  # drop GPS jitter while standing
        x, z = local(la, lo)
        if not pts or math.dist(pts[-1][:2], (x, z)) >= 1.0: pts.append((x, z, la, lo))
    pts = close_loop(pts)
    pts, _ = resample(pts, STEP)
    xs, zs = smooth_loop([p[0] for p in pts], 4), smooth_loop([p[1] for p in pts], 4)   # ±8 m: GPS wobble, not bends
    pts, L = resample([(x, z, p[2], p[3]) for x, z, p in zip(xs, zs, pts)], STEP)
    n = len(pts); print('route: %d points, %.0f m' % (n, L))

    ground_src = dem(cfg)
    def ground(lv, x, z):
        return ground_src.at(lv, *tm_inverse(x, -z, lat0, lon0))
    ys = []
    for k, (x, z, _, _) in enumerate(pts):                 # the road surface: the flattest spot across the track, at 2 m
        a, b = pts[k - 1], pts[(k + 1) % n]; dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz) or 1; rx, rz = -dz / l, dx / l
        best = None
        for off in range(-6, 7):
            h0, h1, h2 = (ground(1, x + rx * o, z + rz * o) for o in (off - 1.5, off, off + 1.5))
            if None in (h0, h1, h2): continue
            flat = abs(h2 - h0) + abs(off) * 0.03
            if best is None or flat < best[0]: best = (flat, h1)
        ys.append(best[1] if best else None)
    miss = sum(y is None for y in ys)
    if miss == n: raise ValueError('no heights along the route')
    for k in range(n):
        if ys[k] is None: ys[k] = ys[k - 1] if ys[k - 1] is not None else next(y for y in ys if y is not None)
    ele = [float(v) for v in re.findall(r'<ele>([-\d.]+)</ele>', open(cfg['source']).read())]
    print('road heights %.0f to %.0f m (GPX elevation %.0f to %.0f m), %d missing' % (min(ys), max(ys), min(ele or [0]), max(ele or [0]), miss))

    # the ground grid: 10 m, a margin round the route, its north-west corner at x0, z0
    cell, margin = cfg['cell'], cfg['margin']
    x0 = math.floor((min(p[0] for p in pts) - margin) / cell) * cell; x1 = math.ceil((max(p[0] for p in pts) + margin) / cell) * cell
    z0 = math.floor((min(p[1] for p in pts) - margin) / cell) * cell; z1 = math.ceil((max(p[1] for p in pts) + margin) / cell) * cell
    nx, nz = int((x1 - x0) / cell) + 1, int((z1 - z0) / cell) + 1
    print('terrain: %d × %d points, %.1f × %.1f km' % (nx, nz, (x1 - x0) / 1000, (z1 - z0) / 1000))
    LAT = 200                                              # lat/lon on a 200 m lattice, linear between (the projection bends far less than that)
    lx, lz = int((x1 - x0) / LAT) + 2, int((z1 - z0) / LAT) + 2
    lattice = [[tm_inverse(x0 + i * LAT, -(z0 + j * LAT), lat0, lon0) for i in range(lx)] for j in range(lz)]
    lv = 3                                                 # about 8 m
    grid, holes = [], 0
    for iz in range(nz):
        fz = iz * cell / LAT; j = int(fz); v = fz - j
        for ix in range(nx):
            fx = ix * cell / LAT; i = int(fx); u = fx - i
            a, b, c, d = lattice[j][i], lattice[j][i + 1], lattice[j + 1][i], lattice[j + 1][i + 1]
            la = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (c[0] * (1 - u) + d[0] * u) * v
            lo = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (c[1] * (1 - u) + d[1] * u) * v
            h = ground_src.at(lv, la, lo)
            if h is None: holes += 1
            grid.append(h)
    fill = sum(ys) / n
    for k in range(len(grid)):
        if grid[k] is None: grid[k] = grid[k - 1] if k % nx and grid[k - 1] is not None else (grid[k - nx] if k >= nx and grid[k - nx] is not None else fill)
    lo_h, hi_h = min(grid), max(grid)
    print('terrain heights %.1f to %.1f m, %d without data' % (lo_h, hi_h, holes))
    heights = struct.pack('<%dH' % len(grid), *[round((h - lo_h) / (hi_h - lo_h) * 65535) for h in grid])

    # OSM: everything near the grid, then bridges for the road heights
    corners = [tm_inverse(x, -z, lat0, lon0) for x in (x0, x1) for z in (z0, z1)]
    els = overpass(cid, min(c[0] for c in corners), min(c[1] for c in corners), max(c[0] for c in corners), max(c[1] for c in corners))
    els.update(building_relations(cid, min(c[0] for c in corners), min(c[1] for c in corners), max(c[0] for c in corners), max(c[1] for c in corners)))
    from collections import defaultdict
    hashed = defaultdict(list)
    for x, z, _, _ in pts: hashed[(int(x // 50), int(z // 50))].append((x, z))
    def road_dist(x, z):
        cx, cz = int(x // 50), int(z // 50); best = 1e9
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for px, pz in hashed.get((cx + dx, cz + dz), ()): best = min(best, (px - x) ** 2 + (pz - z) ** 2)
        return math.sqrt(best) if best < 1e9 else 1e4     # beyond 50 m the exact figure doesn't matter to layers' cut-offs past 400 m
    def road_dist_far(x, z):
        d = road_dist(x, z)
        return d if d < 1e4 else math.sqrt(min((px - x) ** 2 + (pz - z) ** 2 for px, pz, _, _ in pts[::25]))
    inside = lambda x, z, m=0: x0 + m < x < x1 - m and z0 + m < z < z1 - m
    for e in els.values():                                  # whole multipolygons, not loose member ways
        if e['type'] == 'relation' and 'members' in e:
            for role in ('outer', 'inner'):
                ws = [[(p['lat'], p['lon']) for p in m['geometry']] for m in e['members'] if m.get('type') == 'way' and 'geometry' in m and (m.get('role') == 'inner') == (role == 'inner')]
                e['members'] = [m for m in e['members'] if not (m.get('type') == 'way' and 'geometry' in m and (m.get('role') == 'inner') == (role == 'inner'))] + \
                    [{'type': 'way', 'role': role, 'geometry': [{'lat': a, 'lon': b} for a, b in r]} for r in join_rings(ws)]
    buildings, trees, lines, woods, wholes = osmlib.layers(els, local, inside, road_dist_far)
    box = (min(c[0] for c in corners), min(c[1] for c in corners), max(c[0] for c in corners), max(c[1] for c in corners))
    woods_b64, km2 = osmlib.wood_bits(woods, wholes, x0, z0, cell, nx, nz)
    loc = lambda rs: [[local(a, b) for a, b in r] for r in rs if len(r) >= 4]
    if cfg.get('scrub'):         # thickets and copses read as woodland from the road; a mask of their own, ORed in, so neither's holes cut the other
        so, si = vineyards(cid, *box, tag='"natural"="scrub"', cache='scrub')
        scrub_b64, skm2 = osmlib.wood_bits(loc(so), loc(si), x0, z0, cell, nx, nz)
        woods_b64 = base64.b64encode(bytes(a | b for a, b in zip(base64.b64decode(woods_b64), base64.b64decode(scrub_b64)))).decode(); km2 += skm2
    print('buildings %d, trees %d, hedge/wall pieces %d, woodland %.1f km2' % (len(buildings), len(trees), len(lines), km2))
    vo, vi = vineyards(cid, *box)
    vines_b64, vkm2 = osmlib.wood_bits(loc(vo), loc(vi), x0, z0, cell, nx, nz)
    print('vineyards %.1f km2' % vkm2)
    tracks = vine_tracks(cid, box, local, base64.b64decode(vines_b64), x0, z0, cell, nx, nz) if vkm2 > 0 else []
    print('vineyard tracks %d' % len(tracks))
    spans = []
    for e in els.values():
        t = e.get('tags', {})
        if e['type'] == 'way' and t.get('highway') and t.get('bridge') not in (None, 'no') and 'geometry' in e:
            g = [local(p['lat'], p['lon']) for p in e['geometry']]; spans += list(zip(g, g[1:]))
    on_bridge = [any(seg_dist(x, z, a[0], a[1], b[0], b[1]) < 4 for a, b in spans) for x, z, _, _ in pts]
    print('bridges: %d route points over %d mapped bridge segments' % (sum(on_bridge), len(spans)))
    ys = bridge_fill(ys, on_bridge)
    ys = median_loop(ys, 6)                                 # robust smoothing: median of 25 m, then two passes of a 38 m average
    for _ in range(2): ys = smooth_loop(ys, 9)

    r2 = lambda v: round(v, 2)
    course = {
        'format': 2, 'id': cid, 'version': cfg['version'], 'length': round(L, 3), 'start': cfg['start'], 'credit': cfg['credit'],
        'route': {'s': [round(k * L / n, 2) for k in range(n)], 'x': [r2(p[0]) for p in pts], 'y': [r2(y) for y in ys], 'z': [r2(p[1]) for p in pts],
                  'lat': [round(p[2], 6) for p in pts], 'lon': [round(p[3], 6) for p in pts]},
        'terrain': {'cell': cell, 'nx': nx, 'nz': nz, 'x0': x0, 'z0': z0, 'min': lo_h, 'max': hi_h, 'heights': 'heights.bin'},
        'features': {},
        'osm': {'buildings': buildings, 'trees': trees, 'lines': lines, 'woods': woods_b64, 'vines': vines_b64, 'tracks': tracks, 'credit': osmlib.CREDIT},
    }
    text = json.dumps(course, separators=(',', ':'), ensure_ascii=False).encode()
    check_course(course, len(heights))
    print('size: course.json %d KB (osm %d KB), heights.bin %d KB' % (len(text) // 1024, len(json.dumps(course['osm'])) // 1024, len(heights) // 1024))
    if len(text) + len(heights) > LIMIT: raise SystemExit('course is %.2f MB, over the 4 MB limit' % ((len(text) + len(heights)) / 2 ** 20))
    out = 'public/courses/%s' % cid; os.makedirs(out, exist_ok=True)
    open(out + '/course.json', 'wb').write(text); open(out + '/heights.bin', 'wb').write(heights)
    print('wrote', out)
    if os.path.exists(out + '/roofs.bin'): print('now run tools/dsm.py %s roofs and trees: this course.json has no DSM sidecars, credit or their size check yet' % cid)

if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
