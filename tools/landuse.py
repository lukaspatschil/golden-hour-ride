"""What OSM already knows about the ground (docs/designs/wienerwald-realism.md Phase 2). Run after build_course.py and
dsm.py; adds landuse.bin next to heights.bin and names it in course.json (dsm.py's save(): credit-free, size-checked).

landuse.bin: one byte per terrain grid point (row by row from x0, z0, as heights.bin):
  bits 0-2: the landuse class, LANDUSE below (0: none mapped)
  bit 3:    in a wood mapped leaf_type=needleleaved;  bit 4: in one mapped broadleaved (mixed and untagged: neither)
  bits 5-6: the ground in the orthophoto at a farmland cell: 0 green crop, 1 straw or stubble, 2 bare earth

    python3.11 tools/landuse.py [course]      (numpy, for the orthophoto)
"""
import base64, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_course as bc  # noqa: E402
import build_leckhampton_osm as osmlib  # noqa: E402
import dsm  # noqa: E402

# later ones win where two overlap: a meadow or a field inside a village's residential outline is the meadow or the field
LANDUSE = [('residential', 5), ('meadow', 1), ('grass', 1), ('farmland', 2), ('orchard', 3), ('allotments', 4)]
NEEDLE, BROAD = 8, 16
GRASS, STRAW = 10, 2       # a field's ground by green - red in the orthophoto, as vine_rows.py reads the alleys
ZOOM = 16                  # about 1.6 m a pixel: a field's colour, not its rows, so a sixteenth of zoom 18's tiles
QUERY = '[out:json][timeout:180];(way["landuse"~"^(meadow|farmland|grass|orchard|residential|allotments)$"]({b});relation["landuse"~"^(meadow|farmland|grass|orchard|residential|allotments)$"]({b}););out geom;'


def rings(el):
    """Outer and inner rings of a way or multipolygon, as lists of (lat, lon)."""
    if el['type'] == 'way': return ([[(p['lat'], p['lon']) for p in el['geometry']]] if 'geometry' in el else []), []
    parts = lambda inner: bc.join_rings([[(p['lat'], p['lon']) for p in m['geometry']] for m in el.get('members', []) if 'geometry' in m and (m.get('role') == 'inner') == inner])
    return parts(False), parts(True)


def grid(polys, t):
    """The cells polys cover, as a 0/1 bytearray (wood_bits' scanline fill)."""
    outer, inner = [p for o, _ in polys for p in o], [p for _, i in polys for p in i]
    bits = base64.b64decode(osmlib.wood_bits(outer, inner, t['x0'], t['z0'], t['cell'], t['nx'], t['nz'])[0])
    return bytearray((bits[i >> 3] >> (i & 7)) & 1 for i in range(t['nx'] * t['nz']))


def tone(rgb):
    """A field's ground from its pixels' median colour (r, g, b): 0 crop, 1 straw or stubble, 2 bare earth."""
    gr = rgb[1] - rgb[0]
    return 0 if gr >= GRASS else 1 if gr >= STRAW else 2


def build(els, woods, t, local, colour=None):
    """landuse.bin's bytes from the landuse elements and the wood elements (OSM JSON), local(lat, lon) -> (x, z);
    colour(x, z) -> (r, g, b) from the orthophoto, for the fields' ground (None: all crop)."""
    loc = lambda rs: [[local(a, b) for a, b in r] for r in rs if len(r) >= 4]
    out = bytearray(t['nx'] * t['nz'])
    for tag, cls in LANDUSE:
        polys = [tuple(map(loc, rings(e))) for e in els if e.get('tags', {}).get('landuse') == tag]
        for i, v in enumerate(grid(polys, t)):
            if v: out[i] = (out[i] & ~7) | cls
    if colour:          # per cell, not per polygon: one mapped farmland often holds several fields, green, stubble and ploughed
        for i, v in enumerate(out):
            if v & 7 == 2: out[i] |= tone(colour(t['x0'] + (i % t['nx']) * t['cell'], t['z0'] + (i // t['nx']) * t['cell'])) << 5
    for leaf, bit in (('needleleaved', NEEDLE), ('broadleaved', BROAD)):
        polys = [tuple(map(loc, rings(e))) for e in woods if e.get('tags', {}).get('leaf_type') == leaf]
        for i, v in enumerate(grid(polys, t)):
            if v: out[i] |= bit
    return bytes(out)


def main(cid):
    path = 'public/courses/%s/course.json' % cid
    course = json.load(open(path, encoding='utf-8'))
    cfg = json.load(open('tools/courses/%s.json' % cid))
    ll = bc.read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in ll) + max(p[0] for p in ll)) / 2; lon0 = (min(p[1] for p in ll) + max(p[1] for p in ll)) / 2
    local = lambda lat, lon: (lambda e, n: (e, -n))(*bc.tm(lat, lon, lat0, lon0))
    t = course['terrain']
    x1, z1 = t['x0'] + t['cell'] * (t['nx'] - 1), t['z0'] + t['cell'] * (t['nz'] - 1)
    co = [bc.tm_inverse(x, -z, lat0, lon0) for x in (t['x0'], x1) for z in (t['z0'], z1)]
    box = '%.5f,%.5f,%.5f,%.5f' % (min(a for a, _ in co), min(b for _, b in co), max(a for a, _ in co), max(b for _, b in co))
    # shortcut: cached only (overpass-api.de bans this machine; the cache came from one fetch, logged): a fresh course needs a working mirror here
    els = json.loads(bc.fetch('https://overpass.kumi.systems/api/interpreter', 'osm/%s/landuse.json' % cid,
                              data=bc.urllib.parse.urlencode({'data': QUERY.replace('{b}', box)}).encode()))['elements']
    woods = [e for e in json.load(open(os.path.join(bc.CACHE, 'osm/%s/overpass.json' % cid)))['elements']
             if e.get('tags', {}).get('landuse') == 'forest' or e.get('tags', {}).get('natural') == 'wood']
    import vine_rows as vr
    vr.use(cid)
    tiles = {}
    def colour(x, z):        # the mean of 7 x 7 pixels (11 m) round the spot
        px, py = vr.merc(*bc.tm_inverse(x, -z, lat0, lon0), z=ZOOM)
        a = []
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                X, Y = int(px) + dx, int(py) + dy
                if (Y >> 8, X >> 8) not in tiles: tiles[(Y >> 8, X >> 8)] = vr.tile(Y >> 8, X >> 8, z=ZOOM, rgb=True)
                a.append(tiles[(Y >> 8, X >> 8)][Y & 255, X & 255])
        return [sum(p[c] for p in a) / len(a) for c in range(3)]
    blob = build(els, woods, t, local, colour)
    print('fields: %d crop, %d straw, %d earth cells; %d orthophoto tiles at zoom %d' % tuple(
        [sum(1 for v in blob if v & 7 == 2 and (v >> 5) & 3 == k) for k in range(3)] + [len(tiles), ZOOM]))
    names = ['none', 'meadow', 'farmland', 'orchard', 'allotments', 'residential']
    n = len(blob); km2 = lambda f: sum(1 for v in blob if f(v)) * t['cell'] ** 2 / 1e6
    print('landuse:', ', '.join('%s %.1f km2' % (names[c], km2(lambda v, c=c: v & 7 == c)) for c in range(1, 6)),
          '; woods needleleaved %.2f km2, broadleaved %.2f km2' % (km2(lambda v: v & NEEDLE), km2(lambda v: v & BROAD)), '; %d KB' % (n // 1024))
    course['landuse'] = 'landuse.bin'
    dsm.save(path, course, {'landuse.bin': blob})


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
