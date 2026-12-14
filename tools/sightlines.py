"""Phase 4's visibility sweep (docs/designs/wienerwald-realism.md): from the route, which OSM castles, ruins, towers,
viewpoints and monuments can a rider see? A sight line from 1.5 m over the road every STEP m to the landmark's top
(its highest surface-model pixel), checked against the surface model (BEV ALS DSM 1 m: terrain, houses and trees) every
RAY m. Prints the list that goes to the user before more landmarks are built.

    python3.11 tools/sightlines.py [course]
"""
import json, math, os, sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_course as bc  # noqa: E402

STEP, RAY, FAR = 50, 4.0, 4000       # m between viewpoints, between ray samples; farther than this a landmark is a speck
EYE, CLEAR = 1.5, 0.5                # the rider's eye over the road; a sample this far over the line blocks it


def keep(t):
    return (t.get('historic') in ('castle', 'ruins', 'tower', 'monument', 'memorial') or t.get('man_made') == 'tower'
            or t.get('tourism') == 'viewpoint' or t.get('building') in ('castle', 'tower')) and t.get('tower:type') not in ('communication', 'cooling')


def blocked(dsm, a, b, skip):
    """Whether the surface model rises over the line a -> b (x, z, y), leaving out `skip` m at b (the landmark itself)."""
    d = math.hypot(b[0] - a[0], b[1] - a[1]); n = int((d - skip) / RAY)
    for k in range(2, n):
        f = k * RAY / d; h = dsm(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
        if h is not None and h > a[2] + (b[2] - a[2]) * f + CLEAR: return True
    return False


def runs(kms, step):
    """[(from, to)] stretches of km where consecutive viewpoints see it."""
    out = []
    for k in kms:
        if out and k - out[-1][1] <= step * 1.5 / 1000: out[-1][1] = k
        else: out.append([k, k])
    return out


def main(cid):
    course = json.load(open('public/courses/%s/course.json' % cid, encoding='utf-8'))
    cfg = json.load(open('tools/courses/%s.json' % cid))
    ll = bc.read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in ll) + max(p[0] for p in ll)) / 2; lon0 = (min(p[1] for p in ll) + max(p[1] for p in ll)) / 2
    local = lambda la, lo: (lambda e, n: (e, -n))(*bc.tm(la, lo, lat0, lon0))
    # course metres -> EPSG:3035 by one affine fit over the box (as dsm.py: millimetres apart here)
    L = [(x, z) for x in range(-12000, 12001, 6000) for z in range(-12000, 12001, 6000)]
    EN = [bc.laea(*bc.tm_inverse(x, -z, lat0, lon0)) for x, z in L]
    fwd = np.linalg.lstsq(np.array([[x, z, 1] for x, z in L]), np.array(EN), rcond=None)[0]
    S, G = bc.AtDgm('DSM'), bc.AtDgm('DTM')
    en = lambda x, z: (fwd[0][0] * x + fwd[1][0] * z + fwd[2][0], fwd[0][1] * x + fwd[1][1] * z + fwd[2][1])
    dsm, dtm = lambda x, z: S.px(*en(x, z)), lambda x, z: G.px(*en(x, z))
    r = course['route']; every = max(1, round(STEP / (r['s'][1] - r['s'][0])))
    views = [(r['x'][i], r['z'][i], dtm(r['x'][i], r['z'][i]), r['s'][i] / 1000) for i in range(0, len(r['s']), every)]
    els = [e for e in json.load(open(os.path.join(bc.CACHE, 'osm/%s/overpass.json' % cid)))['elements'] if keep(e.get('tags', {})) and 'geometry' in e]
    rows = []
    for e in els:
        t = e['tags']; g = [local(p['lat'], p['lon']) for p in e['geometry']]
        cx, cz = sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g)
        size = max(math.hypot(p[0] - q[0], p[1] - q[1]) for p in g for q in g)
        top = max(((dsm(cx + u, cz + v) or -1e9), cx + u, cz + v) for u in range(-int(size / 2), int(size / 2) + 1, 2) for v in range(-int(size / 2), int(size / 2) + 1, 2))
        h, tx, tz = top[0], top[1], top[2]
        ground = dtm(tx, tz) or h
        near = min(math.hypot(x - tx, z - tz) for x, z, _, _ in views)
        if near > FAR: continue
        seen = [(km, math.hypot(x - tx, z - tz)) for x, z, y, km in views if y is not None and math.hypot(x - tx, z - tz) <= FAR
                and not blocked(dsm, (x, z, y + EYE), (tx, tz, h), size / 2 + 3)]
        rows.append((t.get('name') or t.get('tower:type') or t.get('building'), e['id'], {k: t[k] for k in ('historic', 'man_made', 'tourism') if k in t},
                     round(h - ground, 1), round(near), len(seen), runs([k for k, _ in seen], STEP), round(min((d for _, d in seen), default=0))))
        print('  %-28s %s' % (rows[-1][0], 'seen from %d viewpoints' % len(seen)))
    rows.sort(key=lambda w: -w[5])
    print('\n%-28s %-12s %6s %7s %6s %7s  %s' % ('landmark', 'OSM way', 'h (m)', 'near', 'seen', 'closest', 'km where seen'))
    for name, i, tags, hh, near, n, rr, closest in rows:
        print('%-28s %-12d %6.1f %6dm %6d %6dm  %s' % (name, i, hh, near, n, closest, ', '.join('%.2f-%.2f' % (a, b) if b > a else '%.2f' % a for a, b in rr) or '-'))
    json.dump([dict(name=w[0], osm_way=w[1], tags=w[2], height=w[3], nearest=w[4], viewpoints=w[5], km=w[6], closest_seen=w[7]) for w in rows],
              open(os.path.join(bc.CACHE, 'sightlines-%s.json' % cid), 'w'), indent=1)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
