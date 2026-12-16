"""Roof colour from the orthophoto and roof:shape where OSM has it (docs/designs/wienerwald-realism.md Phase 2). Run after
`dsm.py roofs` (which writes the kind byte fresh): sets bits 2-4 of each roofs.bin kind byte to a colour class, and the
kind itself to flat where the map tags roof:shape=flat.

Colour: the median of the sunlit half (by brightness) of the orthophoto's pixels in the footprint shrunk by 1.5 m, at
zoom 18 (0.4 m a pixel). The orthophoto leans tall buildings off their footprint; buildings over 12 m are 1 % here and
are sampled where they stand (shortcut: no lean shift, upgrade if their colours come out wrong in the photos).

    python3.11 tools/roof_colour.py [course]
"""
import json, math, os, struct, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_course as bc  # noqa: E402
import dsm  # noqa: E402

# 0 unknown (keep the guess); the palette is src/course/placement.ts ROOF_CLASS
RED, BROWN, ANTHRACITE, GREY = 1, 2, 3, 4
NAMES = ['guess', 'red', 'brown', 'anthracite', 'grey']


def colour_class(rgb):
    """Class of a roof's median sunlit colour (r, g, b, 0-255)."""
    r, g, b = rgb
    lum = (r + g + b) / 3
    if g - r > 20 and g - b > 10: return 0       # green: moss, copper or a tree over the roof, keep the guess
    if r - g >= 18 and r - b >= 30: return RED if lum >= 135 else BROWN       # tiles, fired or weathered
    if r - g >= 8: return BROWN
    return ANTHRACITE if lum < 130 else GREY     # the photo is bright and a little blue: a sunlit anthracite roof reads 105-125


def sample(win, cx, cy, w, d, ang, m_px):
    """The pixels (r, g, b) of the box w x d turned ang round (cx, cy) in the window, shrunk 1.5 m all round."""
    hu, hv = max(1.0, w / 2 - 1.5), max(1.0, d / 2 - 1.5)
    c, s = math.cos(ang), math.sin(ang)
    out = []
    for u in range(-int(hu / m_px), int(hu / m_px) + 1):
        for v in range(-int(hv / m_px), int(hv / m_px) + 1):
            x, y = int(cx + u * c - v * s), int(cy + u * s + v * c)          # pixels: x east, y south, as the course's x, z
            if 0 <= y < win.shape[0] and 0 <= x < win.shape[1]: out.append(win[y, x])
    return out


def roof_class(px):
    """A footprint's class: the sunlit median's, unless a third of the roof (its shaded quarter left out) reads as tiles:
    a pale flat annex, terrace or skylight beside a tiled roof otherwise wins the median."""
    m = sunlit_median(px); base = colour_class(m) if m else 0
    if base not in (ANTHRACITE, GREY): return base
    cls = [colour_class(p) for p in sorted(px, key=lambda p: sum(p))[len(px) // 4:]]
    n = len(cls) - cls.count(0); red, brown = cls.count(RED), cls.count(BROWN)
    return base if not n or red + brown < n / 3 else RED if red >= brown else BROWN


def sunlit_median(px):
    px = sorted(px, key=lambda p: sum(p))[len(px) // 2:]
    return [sorted(p[c] for p in px)[len(px) // 2] for c in range(3)] if px else None


def main(cid):
    import vine_rows as vr
    vr.use(cid)
    path = 'public/courses/%s/course.json' % cid
    course = json.load(open(path, encoding='utf-8'))
    cfg = json.load(open('tools/courses/%s.json' % cid))
    ll = bc.read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in ll) + max(p[0] for p in ll)) / 2; lon0 = (min(p[1] for p in ll) + max(p[1] for p in ll)) / 2
    B = course['osm']['buildings']
    side = os.path.join(os.path.dirname(path), course['dsm']['roofs'])
    raw = bytearray(open(side, 'rb').read())
    if struct.unpack_from('<I', raw, 8)[0] != len(B): raise SystemExit('roofs.bin does not match osm.buildings: run dsm.py roofs first')
    tags = dsm.wings_tags(cid, lat0, lon0, B)
    tiles, fetched, tally, flat = {}, 0, [0] * 5, 0
    for i, (x, z, w, d, ang, *_ ) in enumerate(B):
        la, lo = bc.tm_inverse(x, -z, lat0, lon0)
        px, py = vr.merc(la, lo)
        m_px = 156543.03392 * math.cos(math.radians(la)) / 2 ** vr.Z
        half = int(math.hypot(w, d) / 2 / m_px) + 2
        for ty in range((int(py) - half) // 256, (int(py) + half) // 256 + 1):         # be gentle with basemap.at
            for tx in range((int(px) - half) // 256, (int(px) + half) // 256 + 1):
                if not os.path.exists('%s/%d/%d/%d.jpg' % (vr.CACHE, vr.Z, ty, tx)): time.sleep(0.2); fetched += 1
        win = vr.window(px, py, half, tiles, rgb=True)
        cls = roof_class(sample(win, half + (px - int(px)), half + (py - int(py)), w, d, ang, m_px))
        o = 12 + 5 * i + 4
        kind = raw[o] & 3
        if tags[i] and tags[i].get('roof:shape') == 'flat' and kind == dsm.PITCHED:       # the map's tag over the laser's reading
            kind = dsm.FLAT; raw[o - 2:o] = raw[o - 4:o - 2]; flat += 1     # ridge = eaves: a flat top at the eaves
        raw[o] = kind | cls << 2; tally[cls] += 1
        if len(tiles) > 400: tiles.clear()
        if i % 1000 == 0: print('  %d / %d buildings' % (i, len(B)))
    open(side, 'wb').write(bytes(raw))
    print('roof colours:', ', '.join('%s %d' % (n, c) for n, c in zip(NAMES, tally)), '; roof:shape=flat over pitched: %d; %d tiles fetched' % (flat, fetched))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
