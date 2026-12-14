"""Churches, wayside shrines and crosses (docs/designs/wienerwald-realism.md Phase 2). Run after dsm.py; writes
course.json `landmarks` (through dsm.py's save()):

  churches: [[wing index, ...], tower x, z, side, ang, body top, spire top]   per mapped church or chapel; the tower stands
            at the surface model's highest point inside the outline, heights above the ground there (m); side 0: no tower
  shrines:  [x, z, ang, kind]   kind 0 a shrine (Marterl), 1 a cross; ang faces the road
  sights:   [kind, style, height, [x, z, ...] outline, [wing index, ...]]   the landmarks the user chose from the sight
            line sweep (tools/sightlines.py): kind LOOKOUT (a tower), RUIN, TEMPLE or CASTLE (a castle stays a house, its walls
            take the style's plaster); the outline as mapped (closed: its first point again at the end); style STONE, TIMBER, ROOFED (a stone base under a roofed lookout), YELLOW or
            WHITE; height over the ground (OSM height, else the DSM peak); the wings it covers in osm.buildings
  aqueduct: [x0, z0, x1, z1, deck, bottom, pier, [arch centres]]   the Aquädukt Mödling (Phase 4): its axis from end to
            end (the OSM way, run EMBED m into the rock each side), the deck's height and the wall's buried foot
            (absolute, m), the piers' width and each arch's centre along the axis (m from x0, z0); the arches are SPAN
            wide, their crowns CROWN under the deck

    python3.11 tools/landmarks.py [course]
"""
import json, math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_course as bc  # noqa: E402
import build_leckhampton_osm as osmlib  # noqa: E402
import dsm  # noqa: E402

TOWER = 4.0           # the peak stands this far over the nave's median roof: a tower or a roof turret
SPIRE = 0.35          # the spire's share of the tower's height
REACH = 300           # shrines and crosses further from the road can't be seen
AQUEDUCT = 26507162   # OSM way: Aquädukt Mödling. de.wikipedia (Stadler 1873): 190 m long, about 28 m high at most and 24 m
SPAN, ARCHES, CROWN = 17.0, 7, 4.0      # clear under the crown, seven arches of about 17 m, the outer ones against the rock
LOOKOUT, RUIN, TEMPLE, CASTLE = 0, 1, 2, 3
STONE, TIMBER, ROOFED, YELLOW, WHITE = 0, 1, 2, 3, 4
SIGHTS = {        # OSM way: (kind, style), as their photos show them (Wikimedia Commons, by their Wikidata items)
    94341826: (CASTLE, WHITE), 223296107: (CASTLE, YELLOW),              # Jagdschloss Gaaden, Schloss Sparbach
    105300901: (RUIN, STONE), 96026541: (RUIN, STONE), 26130045: (RUIN, STONE), 294176588: (RUIN, STONE), 242180592: (RUIN, STONE),
    # Burgruine Mödling, Augengläser, Amphitheater, Römerwand, Pfefferbüchsel
    96026543: (LOOKOUT, STONE), 242921394: (LOOKOUT, STONE), 1120803761: (LOOKOUT, STONE),       # Schwarzer Turm, Wilhelmswarte, a tower
    767325257: (LOOKOUT, TIMBER), 280273683: (LOOKOUT, ROOFED),             # Theresienwarte, Sittnerwarte
    50822629: (TEMPLE, WHITE),                                          # Husarentempel
}
EMBED = 8             # the axis runs on into the rock at each end: 174 m between the rock faces + 2 x 8 = the published 190


def inside(poly, x, z):
    hit = False
    for (x1, z1), (x2, z2) in zip(poly, poly[1:] + poly[:1]):
        if (z1 > z) != (z2 > z) and x < x1 + (z - z1) / (z2 - z1) * (x2 - x1): hit = not hit
    return hit


def tower(poly, ndsm):
    """(x, z, side, body, top) of the tower in a church's outline from ndsm(x, z) (height over the ground), or None.
    The peak is the tower's top; its side is the square root of the area within 6 m of it standing over the
    nave's roof; the spire takes SPIRE of the height."""
    xs, zs = [p[0] for p in poly], [p[1] for p in poly]
    pts = [(x + 0.5, z + 0.5) for x in range(math.floor(min(xs)), math.ceil(max(xs))) for z in range(math.floor(min(zs)), math.ceil(max(zs))) if inside(poly, x + 0.5, z + 0.5)]
    hs = [(ndsm(x, z), x, z) for x, z in pts]
    hs = [h for h in hs if h[0] is not None]
    if len(hs) < 20: return None
    roof = sorted(h for h, _, _ in hs)[len(hs) // 2]
    top, tx, tz = max(hs)
    if top - roof < TOWER: return None
    near = [(x, z) for h, x, z in hs if math.hypot(x - tx, z - tz) < 6 and h > roof + 1.5]
    cx, cz = sum(x for x, _ in near) / len(near), sum(z for _, z in near) / len(near)
    side = max(3.0, min(9.0, math.sqrt(len(near))))
    return cx, cz, side, round(top * (1 - SPIRE), 1), round(top, 1)


def arches(ground, length, deck, road=None):
    """(pier width, arch centres) for ARCHES arches of SPAN on piers between the valley's walls, ground(t) the ground at
    t m along the axis: the outer arches spring where the rock reaches their springing line, CROWN + SPAN / 2 under the deck.
    road: where the road passes under (m along the axis); the row slides so that arch is centred on it (the piers'
    places aren't published, but the road runs through an arch), at most half a pier + 2 m."""
    spring = deck - CROWN - SPAN / 2
    low = min(range(int(length) + 1), key=ground)
    a = next(t for t in range(low, -1, -1) if ground(t) >= spring)
    b = next(t for t in range(low, int(length) + 1) if ground(t) >= spring)
    pier = (b - a - ARCHES * SPAN) / (ARCHES - 1)
    if pier < 1: raise SystemExit('the valley is %d m wide at the springing line: too narrow for %d arches' % (b - a, ARCHES))
    centres = [a + SPAN / 2 + k * (SPAN + pier) for k in range(ARCHES)]
    if road is not None:
        shift = road - min(centres, key=lambda c: abs(c - road))
        if abs(shift) > pier / 2 + 2: raise SystemExit('the road passes %.1f m off its arch\'s centre: check the layout' % shift)
        centres = [c + shift for c in centres]
    return pier, centres


def aqueduct(cid, local, en, S, G, route):
    way = json.loads(bc.fetch('https://api.openstreetmap.org/api/0.6/way/%d/full.json' % AQUEDUCT, 'osm/%s/aqueduct.json' % cid))
    nodes = {e['id']: e for e in way['elements'] if e['type'] == 'node'}
    w = next(e for e in way['elements'] if e['type'] == 'way')
    (x0, z0), (x1, z1) = local(nodes[w['nodes'][0]]['lat'], nodes[w['nodes'][0]]['lon']), local(nodes[w['nodes'][-1]]['lat'], nodes[w['nodes'][-1]]['lon'])
    n = math.hypot(x1 - x0, z1 - z0); ux, uz = (x1 - x0) / n, (z1 - z0) / n
    x0, z0, x1, z1, L = x0 - ux * EMBED, z0 - uz * EMBED, x1 + ux * EMBED, z1 + uz * EMBED, n + 2 * EMBED
    at = lambda t: (x0 + ux * t, z0 + uz * t)
    ground = lambda t: G.px(*en(*at(t)))
    deck = sorted(S.px(*en(*at(t))) for t in range(EMBED + 20, int(L) - EMBED - 20, 2))[-len(range(EMBED + 20, int(L) - EMBED - 20, 2)) // 2]      # the deck: the surface model's median along the middle
    near = [p for p in route if math.hypot(p[0] - (x0 + x1) / 2, p[1] - (z0 + z1) / 2) < L]
    gap = lambda t: min(math.hypot(p[0] - at(t)[0], p[1] - at(t)[1]) for p in near)
    road = min(range(int(L)), key=gap) if near else None
    road = road if road is not None and gap(road) < 3 else None       # the road passes under, not beside
    pier, centres = arches(ground, L, deck, road)
    bottom = min(ground(t) for t in range(int(L))) - 4
    print('  aqueduct %.0f m (OSM %.0f + %d m into the rock each side), deck %.1f, %.1f m over the valley floor, piers %.1f m, road under it at %s m' % (L, n, EMBED, deck, deck - bottom - 4, pier, road))
    return [round(v, 2) for v in (x0, z0, x1, z1, deck, bottom, pier)] + [[round(c, 2) for c in centres]]


def sights(ways, local, en, S, G, B, T):
    out = []
    on_grid = lambda x, z: T['x0'] + 40 < x < T['x0'] + (T['nx'] - 1) * T['cell'] - 40 and T['z0'] + 40 < z < T['z0'] + (T['nz'] - 1) * T['cell'] - 40
    for i, (kind, style) in SIGHTS.items():
        e = ways[i]; t = e['tags']
        g = [local(p['lat'], p['lon']) for p in e['geometry']]
        if not all(on_grid(*p) for p in g):      # past the terrain grid only the coarse far ring stands, which a tower would float over
            print('  %-24s off the terrain grid, left out' % t.get('name', i)); continue
        ring = g[:-1] if e['nodes'][0] == e['nodes'][-1] else g
        xs, zs = [p[0] for p in ring], [p[1] for p in ring]
        top = max(((S.px(*en(x + 0.5, z + 0.5)) or -1e9), x + 0.5, z + 0.5) for x in range(math.floor(min(xs)), math.ceil(max(xs)))
                  for z in range(math.floor(min(zs)), math.ceil(max(zs))) if len(ring) < 3 or inside(ring, x + 0.5, z + 0.5) or len(ring) == len(g))
        h = float(t['height']) if t.get('height', '').replace('.', '').isdigit() else top[0] - (G.px(*en(top[1], top[2])) or top[0])
        wings = [j for j, b in enumerate(B) if abs(b[0] - xs[0]) < 120 and abs(b[1] - zs[0]) < 120 and len(ring) < len(g) and inside(ring, b[0], b[1])]      # a closed outline only: an open wall has no inside
        out.append([kind, style, round(h, 1), [round(v, 1) for p in g for v in p], wings])      # g: a closed outline repeats its first point
        print('  %-24s kind %d style %d, %.1f m, %d points, wings %s' % (t.get('name', i), kind, style, h, len(ring), wings))
    return out


def main(cid):
    path = 'public/courses/%s/course.json' % cid
    course = json.load(open(path, encoding='utf-8'))
    cfg = json.load(open('tools/courses/%s.json' % cid))
    ll = bc.read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in ll) + max(p[0] for p in ll)) / 2; lon0 = (min(p[1] for p in ll) + max(p[1] for p in ll)) / 2
    local = lambda la, lo: (lambda e, n: (e, -n))(*bc.tm(la, lo, lat0, lon0))
    en = lambda x, z: bc.laea(*bc.tm_inverse(x, -z, lat0, lon0))
    S, G = bc.AtDgm('DSM'), bc.AtDgm('DTM')
    def ndsm(x, z):
        s, g = S.px(*en(x, z)), G.px(*en(x, z))
        return None if s is None or g is None else s - g
    B = course['osm']['buildings']
    at = {(round(b[0], 1), round(b[1], 1)): i for i, b in enumerate(B)}
    r = course['route']; R = list(zip(r['x'][::5], r['z'][::5]))
    road = lambda x, z: min(math.hypot(x - a, z - b) for a, b in R)
    churches, shrines = [], []
    for e in json.load(open(os.path.join(bc.CACHE, 'osm/%s/overpass.json' % cid)))['elements']:
        t = e.get('tags', {})
        if e['type'] == 'way' and t.get('building') in ('church', 'chapel') and 'geometry' in e:
            poly = [local(p['lat'], p['lon']) for p in e['geometry']][:-1]
            idx = [at[k] for k in ((round(x, 1), round(z, 1)) for x, z, *_ in osmlib.wings(poly + poly[:1])) if k in at]
            if not idx: continue
            tw = tower(poly, ndsm)
            ang = max((B[i] for i in idx), key=lambda b: b[2] * b[3])[4]
            churches.append([idx] + ([round(tw[0], 1), round(tw[1], 1), round(tw[2], 1), round(ang, 3), tw[3], tw[4]] if tw else [0, 0, 0, 0, 0, 0]))
            print('  %-28s wings %s  tower %s' % (t.get('name', t['building']), idx, tw and ' '.join('%.1f' % v for v in tw)))
        elif t.get('historic') in ('wayside_shrine', 'wayside_cross'):
            if e['type'] == 'node': x, z = local(e['lat'], e['lon'])
            elif 'geometry' in e:
                g = [local(p['lat'], p['lon']) for p in e['geometry']]; x, z = sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g)
            else: continue
            if road(x, z) > REACH: continue
            nx, nz = min(R, key=lambda p: math.hypot(p[0] - x, p[1] - z))
            shrines.append([round(x, 1), round(z, 1), round(math.atan2(nz - z, nx - x), 3), int(t['historic'] == 'wayside_cross')])
    ways = {e['id']: e for e in json.load(open(os.path.join(bc.CACHE, 'osm/%s/overpass.json' % cid)))['elements'] if e['type'] == 'way'}
    course['landmarks'] = {'churches': churches, 'shrines': shrines, 'aqueduct': aqueduct(cid, local, en, S, G, list(zip(r['x'], r['z']))),
                           'sights': sights(ways, local, en, S, G, B, course['terrain'])}
    dsm.save(path, course, {})
    print('churches %d (%d with a tower), shrines and crosses %d within %d m' % (len(churches), sum(1 for c in churches if c[3]), len(shrines), REACH))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
