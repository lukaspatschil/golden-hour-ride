"""The realism plan's fixed sample sets (docs/designs/wienerwald-realism.md, Phase 0), drawn once with a fixed seed
before any build and kept for every phase: tools/courses/<id>.samples.json.

- landuse: 40 points within 300 m of the road, at least 15 m off every stretch of it and 50 m apart (Phase 2).
- buildings: 20 OSM buildings 10-100 m ahead of a 500 m reference shot and within 35 deg of its view (Phase 1
  storeys, Phase 2 roof colour and roof form vs photos).
- tree_windows: 10 windows 100 m along the road, apart from each other; only their middle (km) is fixed here, their
  width across the road, 2(W - 20), is set once W is stored (Phase 1).

    python3 tools/sample_sets.py [course]
"""
import bisect, json, math, random, sys

SEED = 20261214
STEP = 500                        # the reference shots' spacing (ref_photos.py)


def draw(route, buildings, seed=SEED):
    """buildings: [(osm way id, x, z)] in course metres. Returns the three sets; the same seed gives the same sets.
    Each set draws from its own stream, so redrawing one leaves the others where they are."""
    rng = lambda name: random.Random('%d-%s' % (seed, name))
    s, x, z, L = route['s'], route['x'], route['z'], route['s'][-1]

    def at(m):
        k = min(bisect.bisect(s, m), len(s) - 2)
        dx, dz = x[k + 1] - x[k], z[k + 1] - z[k]; n = math.hypot(dx, dz)
        return k, x[k], z[k], dx / n, dz / n

    def off_road(px, pz):
        return all((x[i] - px) ** 2 + (z[i] - pz) ** 2 > 15 ** 2 for i in range(len(x)))

    landuse, r = [], rng('landuse')
    while len(landuse) < 40:          # on land, not on another stretch of the road, and not the same spot twice
        m, off = r.uniform(0, L), r.uniform(-300, 300)
        _, px, pz, dx, dz = at(m)
        lx, lz = px + dz * off, pz - dx * off                        # off > 0: left of the riding direction
        if off_road(lx, lz) and all(math.hypot(lx - p['x'], lz - p['z']) >= 50 for p in landuse):
            landuse.append(dict(km=round(m / 1000, 3), offset=round(off), x=round(lx, 1), z=round(lz, 1)))
    # photo buildings: in view of a 500 m reference shot (10-100 m ahead, within 35 deg of the riding direction)
    shots = [at(m) for m in range(0, int(L), STEP)]
    seen = []
    for wid, bx, bz in buildings:
        for k, px, pz, dx, dz in shots:
            ahead, side = (bx - px) * dx + (bz - pz) * dz, abs((bx - px) * dz - (bz - pz) * dx)
            if 10 <= ahead <= 100 and side <= ahead * math.tan(math.radians(35)):
                seen.append(dict(osm=wid, km=round(s[k] / 1000, 3), ahead=round(ahead), side=round(side))); break
    picked = sorted(rng('buildings').sample(seen, min(20, len(seen))), key=lambda b: b['km'])
    windows, r = [], rng('windows')
    while len(windows) < 10:
        m = r.uniform(50, L - 50)
        if all(abs(m - w) >= 100 for w in windows): windows.append(m)
    return dict(seed=seed, landuse=landuse, buildings=picked, buildings_in_view=len(seen),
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
    print('landuse %d, buildings %d of %d in view, tree windows at km %s; wrote %s' % (
        len(sets['landuse']), len(sets['buildings']), sets['buildings_in_view'], [w['km'] for w in sets['tree_windows']], out))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
