"""Churches, wayside shrines and crosses (docs/designs/wienerwald-realism.md Phase 2). Run after dsm.py; writes
course.json `landmarks` (through dsm.py's save()):

  churches: [[wing index, ...], tower x, z, side, ang, body top, spire top]   per mapped church or chapel; the tower stands
            at the surface model's highest point inside the outline, heights above the ground there (m); side 0: no tower
  shrines:  [x, z, ang, kind]   kind 0 a shrine (Marterl), 1 a cross; ang faces the road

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
    course['landmarks'] = {'churches': churches, 'shrines': shrines}
    dsm.save(path, course, {})
    print('churches %d (%d with a tower), shrines and crosses %d within %d m' % (len(churches), sum(1 for c in churches if c[3]), len(shrines), REACH))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
