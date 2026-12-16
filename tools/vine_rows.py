"""Measures which way the vine rows run in every vineyard cell of a built course, from basemap.at orthophotos.

  python3 tools/vine_rows.py wienerwald        run after build_course.py; rewrites public/courses/<id>/course.json

Needs Pillow and numpy (unlike build_course.py), e.g. in a venv: python3 -m venv .venv && .venv/bin/pip install pillow numpy.
Tiles: basemap.at orthophoto (CC BY 4.0, Datenquelle: basemap.at), zoom 18 (about 0.4 m a pixel), cached in tools/.cache/ortho/.
Per vineyard cell (osm.vines, in bit order) one byte goes to osm.rows: the rows' direction in degrees, a multiple of STEP,
0 = along +x (east), 90 = along +z (south), plus in the low two bits the alleys' ground as the photo shows it (0 grass,
1 straw, 2 earth); or 255 where the photo shows no rows (a fallow or grass parcel).
The direction is the structure tensor's across 24 m of photo, then averaged with its neighbours (doubled angles,
weighted by how clearly each shows rows), so the road's edge in a cell next to it is outvoted by the rows around,
and rounded to STEP degrees so the cells of one parcel share one lattice.
"""
import base64, io, json, math, os, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_course import read_gpx, tm_inverse  # noqa: E402

import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

Z = 18
# tools/courses/<id>.json 'ortho' -> (Web Mercator tile URL with {z} {x} {y}, cache folder, credit). A new country is a new entry.
ORTHO = {'basemap-at': ('https://maps.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg', 'tools/.cache/ortho',
                        'Datenquelle basemap.at, CC BY 4.0')}
URL, CACHE, SOURCE, CREDIT = None, None, None, None      # set by use(); landuse.py, roof_colour.py and ground.py read the same orthophoto


def use(cid):
    """Point tile() at the course's orthophoto. Every tool that reads the orthophoto calls this first."""
    global URL, CACHE, SOURCE, CREDIT
    URL, CACHE, SOURCE = ORTHO[json.load(open('tools/courses/%s.json' % cid))['ortho']]
    CREDIT = 'Vine rows, fields, roof and ground colours: %s.' % SOURCE
NO_ROWS = 255
FAINT = 0.12                      # coherence below this: no rows to see
BARE_COH, BARE_GREEN = 0.25, 5     # weak rows on brown ground: a bare or tilled strip, not vines
BROWN = -4                         # the middle 12 m browner than this: a bare strip, whatever its edges show...
ROWS_E, RESCUE_E = 0.3, 0.15       # ...unless the photo has the rows' rhythm (2.2-3.6 m) this strongly: dry straw alleys
MEADOW_COH, MEADOW_GREEN = 0.22, 12   # faint rows on clearly green ground: a meadow
ROAD = 15                         # metres from the route
GRASS, STRAW = 10, 2                # the alleys' ground by green - red: grass above GRASS, straw above STRAW, else earth
SMOOTH = 2.5                        # fine texture below this (and no row rhythm): a meadow, though a neighbour's rows reach into the window
STEP = 4                          # degrees: cells of one parcel, a degree or two apart in the photo, share one lattice


def tile(ty, tx, z=Z, rgb=False):
    assert URL, 'vine_rows.use(cid) first: it picks the course\'s orthophoto'
    path = '%s/%d/%d/%d.jpg' % (CACHE, z, ty, tx)
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        req = urllib.request.Request(URL.format(z=z, x=tx, y=ty), headers={'User-Agent': 'golden-hour-ride-course-builder'})
        for attempt in range(4):
            try:
                body = urllib.request.urlopen(req, timeout=30).read(); break
            except OSError:
                if attempt == 3: raise
                time.sleep(2 + attempt * 3)
        open(path, 'wb').write(body); time.sleep(0.05)
    return np.asarray(Image.open(path).convert('RGB' if rgb else 'L'), dtype=np.float32)


def merc(lat, lon, z=Z):
    """Pixel position at zoom z, x east and y south like the course's x and z."""
    n = 256 * 2 ** z
    return (lon + 180) / 360 * n, (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n


def window(px, py, half, tiles, rgb=False):
    x0, y0 = int(px) - half, int(py) - half
    out = np.empty((2 * half, 2 * half, 3) if rgb else (2 * half, 2 * half), np.float32)
    for ty in range(y0 // 256, (y0 + 2 * half - 1) // 256 + 1):
        for tx in range(x0 // 256, (x0 + 2 * half - 1) // 256 + 1):
            if (ty, tx, rgb) not in tiles: tiles[(ty, tx, rgb)] = tile(ty, tx, rgb=rgb)
            t = tiles[(ty, tx, rgb)]
            ax, ay = max(x0, tx * 256), max(y0, ty * 256)
            bx, by = min(x0 + 2 * half, tx * 256 + 256), min(y0 + 2 * half, ty * 256 + 256)
            out[ay - y0:by - y0, ax - x0:bx - x0] = t[ay - ty * 256:by - ty * 256, ax - tx * 256:bx - tx * 256]
    return out


def tensor(g):
    """Doubled-angle vector of the rows' direction (x east, y south) and the coherence 0..1."""
    gx, gy = np.zeros_like(g), np.zeros_like(g)
    gx[:, 1:-1] = g[:, 2:] - g[:, :-2]; gy[1:-1] = g[2:] - g[:-2]
    jxx, jyy, jxy = float((gx * gx).sum()), float((gy * gy).sum()), float((gx * gy).sum())
    s = jxx + jyy + 1e-9
    coh = math.hypot(jxx - jyy, 2 * jxy) / s
    # the brightness changes most across the rows: the rows run at that angle + 90°, i.e. doubled angle + 180°
    return -(jxx - jyy) / s, -2 * jxy / s, coh


def period(g, m_px):
    """Share of the 1-30 m pattern energy at a vine row spacing of 2.2-3.6 m."""
    n = g.shape[0]; w = np.hanning(n)
    p = np.abs(np.fft.fft2((g - g.mean()) * np.outer(w, w))) ** 2
    f = np.hypot(*np.meshgrid(np.fft.fftfreq(n, m_px), np.fft.fftfreq(n, m_px)))   # cycles a metre
    band = p[(f >= 1 / 30) & (f <= 1)].sum() + 1e-9
    return float(p[(f >= 1 / 3.6) & (f <= 1 / 2.2)].sum() / band)


def fine(g):
    """Mean brightness step over 2 px (0.8 m): vine canopy is busy, a meadow or a tilled strip smooth."""
    return float(np.abs(4 * g[2:-2, 2:-2] - g[:-4, 2:-2] - g[4:, 2:-2] - g[2:-2, :-4] - g[2:-2, 4:]).mean() / 4)


def measure(course, lat0, lon0):
    t = course['terrain']; x0, z0, cell, nx, nz = t['x0'], t['z0'], t['cell'], t['nx'], t['nz']
    bits = base64.b64decode(course['osm']['vines'])
    cells = [i for i in range(nx * nz) if (bits[i >> 3] >> (i & 7)) & 1]
    lat_c = math.radians((course['route']['lat'][0]))
    half = int(round(12 / (156543.03392 * math.cos(lat_c) / 2 ** Z)))         # 24 m of photo
    m_px = 12 / half
    tiles, raw, bare, green, brown, smooth, energy, tone = {}, {}, set(), set(), set(), set(), {}, {}
    for k, i in enumerate(cells):
        ix, iz = i % nx, i // nx
        la, lo = tm_inverse(x0 + ix * cell, -(z0 + iz * cell), lat0, lon0)
        g = window(*merc(la, lo), half, tiles)
        raw[i] = tensor(g); energy[i] = period(g, m_px)
        px = window(*merc(la, lo), half, tiles, rgb=True)
        q = half // 2; c, m = px.reshape(-1, 3).mean(0), px[q:2 * half - q, q:2 * half - q].reshape(-1, 3).mean(0)
        if energy[i] >= ROWS_E: pass                   # the rows' rhythm is there: vines, whatever the colour says
        elif raw[i][2] < BARE_COH and c[1] - c[0] < BARE_GREEN: bare.add(i)
        elif m[1] - m[0] < BROWN: brown.add(i)
        elif fine(g) < SMOOTH: smooth.add(i)
        mid = px[q:2 * half - q, q:2 * half - q].reshape(-1, 3); lit = mid[mid.sum(1) >= np.median(mid.sum(1))].mean(0)
        tone[i] = 0 if lit[1] - lit[0] >= GRASS else 1 if lit[1] - lit[0] >= STRAW else 2      # the middle 12 m's brighter half: the alleys, not the canopy or the road
        if c[1] - c[0] > MEADOW_GREEN: green.add(i)
        if len(tiles) > 500: tiles.clear()
        if k % 2000 == 0: print('  %d / %d cells' % (k, len(cells)))
    for i in brown:      # a weaker rhythm still counts next to a cell with clear rows
        ix = i % nx
        around = [i - nx, i + nx] + [i + d for d in (-1, 1) if 0 <= ix + d < nx]
        if energy[i] >= RESCUE_E and any(energy.get(j, 0) >= ROWS_E for j in around): continue
        bare.add(i)
    # cells within 15 m of the road: its edge, not the rows, sets their tensor, so they take their neighbours' angle
    # (only from the same side of the road: the far side's parcels run their own way)
    road = {}                                          # cell -> (distance, road point, tangent)
    rx, rz = course['route']['x'], course['route']['z']
    for k in range(0, len(rx) - 1, 4):
        x, z, tx, tz = rx[k], rz[k], rx[k + 1] - rx[k], rz[k + 1] - rz[k]
        for dz in range(-2, 3):
            for dx in range(-2, 3):
                ix, iz = round((x - x0) / cell) + dx, round((z - z0) / cell) + dz
                d = math.hypot(x0 + ix * cell - x, z0 + iz * cell - z)
                if 0 <= ix < nx and 0 <= iz < nz and d < ROAD and d < road.get(iz * nx + ix, (99,))[0]: road[iz * nx + ix] = (d, x, z, tx, tz)
    side = lambda r, j: (r[3] * (z0 + j // nx * cell - r[2]) - r[4] * (x0 + j % nx * cell - r[1])) > 0
    out = {}
    for i in cells:
        ix, iz = i % nx, i // nx
        cx, cy, coh = raw[i]
        w = 0 if i in road and coh >= FAINT else 2      # the cell itself counts double, or not at all next to the road
        sx, sy = w * cx * coh, w * cy * coh
        seen = inland = 0
        for dz in (-1, 0, 1):
            for dx in (-1, 0, 1):
                j = (iz + dz) * nx + ix + dx
                if (dx or dz) and j in raw and 0 <= ix + dx < nx:
                    ax, ay, ac = raw[j]
                    if ac < FAINT or j in bare: continue
                    seen += 1
                    if j in road or (i in road and side(road[i], j) != side(road[i], i)): continue
                    sx += ax * ac; sy += ay * ac; inland += 1
        # a faint cell is a fallow parcel, unless it is a lone gap with rows all round it
        if i in smooth and i not in road: out[i] = NO_ROWS; continue
        if i in bare or (energy[i] < ROWS_E and coh < (MEADOW_COH if i in green else FAINT) and seen < 5): out[i] = NO_ROWS; continue
        if not inland and not w: sx, sy = cx, cy        # nothing inland to go by: its own angle after all
        out[i] = round(math.degrees(math.atan2(sy, sx) / 2) / STEP) * STEP % 180
    # a parcel on one lattice: cells within 8° of a seed (the clearest cell not yet taken), reached cell to cell on its own
    # side of the road, share their mean angle, so the rows run on across the parcel instead of breaking at cell edges;
    # a cell never moves more than 8° from what its photo showed (a lone corner cell, below: 16°)
    ad = lambda a, b: min(abs(a - b), 180 - abs(a - b))
    group, size = {}, {}
    for s0 in sorted((i for i in cells if out[i] != NO_ROWS), key=lambda i: (i in road, -raw[i][2])):      # inland cells seed first: a road cell's clarity is the road edge's
        if s0 in group: continue
        members, todo = [], [s0]; group[s0] = s0
        while todo:
            i = todo.pop(); members.append(i); ix = i % nx
            for dz in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    j = i + dz * nx + dx
                    if j in group or not (0 <= ix + dx < nx) or out.get(j, NO_ROWS) == NO_ROWS or ad(out[j], out[s0]) > 2 * STEP: continue
                    if i in road: continue                        # never grow through the road band...
                    if j in road:                                 # ...but a road-side cell joins its own side's parcel
                        if side(road[j], i) == side(road[j], j): group[j] = s0; members.append(j)
                        continue
                    group[j] = s0; todo.append(j)
        size[s0] = len(members)
        if len(members) < 2: continue
        w = lambda i: 0 if i in road else raw[i][2]       # road cells take the parcel's angle and ground, never sway it
        sx = sum(w(i) * math.cos(math.radians(2 * out[i])) for i in members)
        sy = sum(w(i) * math.sin(math.radians(2 * out[i])) for i in members)
        mean = round(math.degrees(math.atan2(sy, sx) / 2) / STEP) * STEP % 180
        for i in members:
            if ad(mean, out[i]) <= 2 * STEP: out[i] = mean
        votes = {}                                       # and one alley ground: the parcel's commonest, by clarity
        for i in members: votes[tone[i]] = votes.get(tone[i], 0) + w(i)
        win = max(votes, key=votes.get)
        for i in members:                                # one step at most: a grass alley stays grass beside earth
            if abs(tone[i] - win) <= 1: tone[i] = win
    # a lone cell at a parcel's corner (its 3×3 blend of two parcels) takes the touching parcel nearest its own photo
    for i in [i for i in cells if out[i] != NO_ROWS and size.get(group.get(i), 0) == 1 and i not in road]:
        own = round(math.degrees(math.atan2(raw[i][1], raw[i][0]) / 2) / STEP) * STEP % 180
        ix = i % nx
        near = [out[j] for j in (i - 1, i + 1, i - nx, i + nx, i - nx - 1, i - nx + 1, i + nx - 1, i + nx + 1)
                if abs(j % nx - ix) <= 1 and out.get(j, NO_ROWS) != NO_ROWS and size.get(group.get(j), 0) > 1]
        if near:
            best = min(near, key=lambda a: ad(a, own))
            if ad(best, own) <= 4 * STEP: out[i] = best
    out = bytearray(out[i] if out[i] == NO_ROWS else out[i] + tone[i] for i in cells)      # the alleys' ground in the low bits
    return out, len(cells)


def main(cid):
    path = 'public/courses/%s/course.json' % cid
    course = json.load(open(path, encoding='utf-8'))
    cfg = json.load(open('tools/courses/%s.json' % cid))
    latlon = read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in latlon) + max(p[0] for p in latlon)) / 2; lon0 = (min(p[1] for p in latlon) + max(p[1] for p in latlon)) / 2
    use(cid); rows, n = measure(course, lat0, lon0)
    bare = sum(r == NO_ROWS for r in rows)
    print('vineyard cells %d: rows seen in %d, none in %d' % (n, n - bare, bare))
    course['osm']['rows'] = base64.b64encode(bytes(rows)).decode()
    if CREDIT not in course['credit']: course['credit'] += ' ' + CREDIT
    open(path, 'wb').write(json.dumps(course, separators=(',', ':'), ensure_ascii=False).encode())
    print('wrote', path)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
