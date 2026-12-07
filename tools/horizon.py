"""Adds the far country round a built course: a coarse ring of ground out to the skyline, so the hills you see past the
detailed grid are the real ones and the sky no longer shows through between them.

  python3 tools/horizon.py wienerwald        run after build_course.py; rewrites public/courses/<id>/course.json

Needs Pillow and numpy, like tools/vine_rows.py. Heights: BEV ALS DTM (CC BY 4.0) at its 64 m level, through
build_course's reader. Colour: the basemap.at orthophoto (CC BY 4.0) at zoom 13, averaged over each cell, so woods,
fields and towns out there are where they really are. Writes course['far']: a grid like 'terrain' (x0, z0 its
north-west corner, cell, nx, nz, min, max) with heights as base64 little-endian uint16 and colours as base64 RGB bytes.
"""
import base64, json, math, os, struct, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_course import AtDgm, read_gpx, tm_inverse  # noqa: E402
from vine_rows import merc, tile  # noqa: E402

import numpy as np  # noqa: E402

REACH, CELL, LEVEL, ZOOM = 7000, 150, 6, 13       # m past the detailed grid, m a cell, BEV level (64 m), photo zoom


def colour(lat, lon, half_px, cache):
    px, py = merc(lat, lon, ZOOM)
    x0, y0, x1, y1 = int(px - half_px), int(py - half_px), int(px + half_px) + 1, int(py + half_px) + 1
    acc, n = np.zeros(3), 0
    for ty in range(y0 // 256, (y1 - 1) // 256 + 1):
        for tx in range(x0 // 256, (x1 - 1) // 256 + 1):
            if (ty, tx) not in cache: cache[(ty, tx)] = tile(ty, tx, ZOOM, rgb=True)
            t = cache[(ty, tx)]
            a = t[max(y0, ty * 256) - ty * 256:min(y1, ty * 256 + 256) - ty * 256, max(x0, tx * 256) - tx * 256:min(x1, tx * 256 + 256) - tx * 256]
            acc += a.reshape(-1, 3).sum(0); n += a.shape[0] * a.shape[1]
    return acc / max(n, 1)


def main(cid):
    path = 'public/courses/%s/course.json' % cid
    course = json.load(open(path, encoding='utf-8'))
    cfg = json.load(open('tools/courses/%s.json' % cid))
    latlon = read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in latlon) + max(p[0] for p in latlon)) / 2; lon0 = (min(p[1] for p in latlon) + max(p[1] for p in latlon)) / 2
    t = course['terrain']
    x0 = math.floor((t['x0'] - REACH) / CELL) * CELL; z0 = math.floor((t['z0'] - REACH) / CELL) * CELL
    x1 = math.ceil((t['x0'] + (t['nx'] - 1) * t['cell'] + REACH) / CELL) * CELL; z1 = math.ceil((t['z0'] + (t['nz'] - 1) * t['cell'] + REACH) / CELL) * CELL
    nx, nz = (x1 - x0) // CELL + 1, (z1 - z0) // CELL + 1
    print('far ground: %d × %d points, %.1f × %.1f km' % (nx, nz, (x1 - x0) / 1000, (z1 - z0) / 1000))
    dem, cache, hs, cols = AtDgm(), {}, [], bytearray()
    half_px = CELL / 2 / (156543.03392 * math.cos(math.radians(lat0)) / 2 ** ZOOM)
    for iz in range(nz):
        for ix in range(nx):
            la, lo = tm_inverse(x0 + ix * CELL, -(z0 + iz * CELL), lat0, lon0)
            hs.append(dem.at(LEVEL, la, lo))
            cols += bytes(int(round(v)) for v in colour(la, lo, half_px, cache))
        if iz % 20 == 0: print('  row %d / %d' % (iz, nz))
    good = [h for h in hs if h is not None]
    fill = sum(good) / len(good)
    hs = [fill if h is None else h for h in hs]
    lo_h, hi_h = min(hs), max(hs)
    course['far'] = {'cell': CELL, 'nx': nx, 'nz': nz, 'x0': x0, 'z0': z0, 'min': lo_h, 'max': hi_h,
                     'heights': base64.b64encode(struct.pack('<%dH' % len(hs), *[round((h - lo_h) / (hi_h - lo_h) * 65535) for h in hs])).decode(),
                     'colors': base64.b64encode(bytes(cols)).decode()}
    print('heights %.0f to %.0f m, %d without data' % (lo_h, hi_h, len(hs) - len(good)))
    credit = 'Far ground: BEV ALS DTM and basemap.at orthophoto, CC BY 4.0.'
    if credit not in course['credit']: course['credit'] += ' ' + credit
    open(path, 'wb').write(json.dumps(course, separators=(',', ':'), ensure_ascii=False).encode())
    print('wrote', path)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
