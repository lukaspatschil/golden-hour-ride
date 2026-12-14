"""The realism plan's fixed sample sets (docs/designs/wienerwald-realism.md, Phase 0), drawn once with a fixed seed
before any build and kept for every phase: tools/courses/<id>.samples.json.

- landuse: 40 points within 300 m of the road (Phase 2: landuse class vs the orthophoto).
- buildings: 20 OSM buildings within 40 m of the road, seen from it (Phase 1 storeys, Phase 2 roof colour vs photos).
- tree_windows: 10 windows 100 m along the road, apart from each other; only their middle (km) is fixed here, their
  width across the road, 2(W - 20), is set once W is stored (Phase 1).

    python3 tools/sample_sets.py [course]
"""
import bisect, json, math, random, sys

SEED = 20261214


def draw(route, buildings, seed=SEED):
    """buildings: [(osm way id, x, z)] in course metres. Returns the three sets; the same seed gives the same sets."""
    rng = random.Random(seed)
    s, x, z, L = route['s'], route['x'], route['z'], route['s'][-1]

    def at(m):
        k = min(bisect.bisect(s, m), len(s) - 2)
        dx, dz = x[k + 1] - x[k], z[k + 1] - z[k]; n = math.hypot(dx, dz)
        return x[k], z[k], dz / n, -dx / n                          # position and the left normal

    landuse = []
    for _ in range(40):
        m, off = rng.uniform(0, L), rng.uniform(-300, 300)
        px, pz, nx, nz = at(m)
        landuse.append(dict(km=round(m / 1000, 3), offset=round(off), x=round(px + nx * off, 1), z=round(pz + nz * off, 1)))
    near = []
    for wid, bx, bz in buildings:
        k = min(range(0, len(x), 4), key=lambda i: (x[i] - bx) ** 2 + (z[i] - bz) ** 2)
        if math.hypot(x[k] - bx, z[k] - bz) <= 40: near.append(dict(osm=wid, km=round(s[k] / 1000, 3)))
    picked = sorted(rng.sample(near, min(20, len(near))), key=lambda b: b['km'])
    windows = []
    while len(windows) < 10:
        m = rng.uniform(50, L - 50)
        if all(abs(m - w) >= 100 for w in windows): windows.append(m)
    return dict(seed=seed, landuse=landuse, buildings=picked, buildings_near=len(near),
                tree_windows=[dict(km=round(m / 1000, 3), along=100, across='2(W - 20), set in Phase 1') for m in sorted(windows)])


def main(cid):
    sys.path.insert(0, 'tools')
    from build_course import read_gpx, tm
    course = json.load(open('public/courses/%s/course.json' % cid, encoding='utf-8'))
    cfg = json.load(open('tools/courses/%s.json' % cid))
    ll = read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in ll) + max(p[0] for p in ll)) / 2; lon0 = (min(p[1] for p in ll) + max(p[1] for p in ll)) / 2
    osm = json.load(open('tools/.cache/osm/%s/overpass.json' % cid))
    buildings = []
    for e in osm['elements']:
        if e['type'] != 'way' or 'building' not in e.get('tags', {}) or 'bounds' not in e: continue
        b = e['bounds']
        E, N = tm((b['minlat'] + b['maxlat']) / 2, (b['minlon'] + b['maxlon']) / 2, lat0, lon0)
        buildings.append((e['id'], E, -N))
    sets = draw(course['route'], buildings)
    assert sets == draw(course['route'], buildings), 'the seed must fix the sets'
    out = 'tools/courses/%s.samples.json' % cid
    json.dump(sets, open(out, 'w'), indent=1)
    print('landuse %d, buildings %d of %d near the road, tree windows at km %s; wrote %s' % (
        len(sets['landuse']), len(sets['buildings']), sets['buildings_near'], [w['km'] for w in sets['tree_windows']], out))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
