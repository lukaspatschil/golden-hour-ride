"""Street photos along a course, as the yardstick for docs/designs/wienerwald-realism.md (Phase 0).

Every 500 m along the route: the nearest photo within 15 m, Panoramax first, Mapillary second (only with
MAPILLARY_TOKEN set in the environment; never in the repo). Flat photos must face within 30 deg of the riding
direction; 360 deg photos are cropped to it later. The repo keeps only the id list (tools/courses/<id>.photos.json):
id, source, author, licence, heading. The photos themselves stay in tools/.cache/photos, never committed or shipped.
Points with no photo are listed as such: there the reviewers judge against the orthophoto only.

    python3 tools/ref_photos.py [course]                 the id list
    python3 tools/ref_photos.py [course] --sheet dir     after e2e/ref-shots.spec.ts wrote dir: dir/index.html,
                                                         reference left (orthophoto where no photo), game right
"""
import json, math, os, sys, urllib.parse, urllib.request

STEP, NEAR, FACE = 500, 15.0, 30.0
PANORAMAX = 'https://api.panoramax.xyz/api/search?bbox=%f,%f,%f,%f&limit=50'
MAPILLARY = 'https://graph.mapillary.com/images?fields=id,compass_angle,is_pano,creator,geometry&bbox=%f,%f,%f,%f&limit=50'
MAPILLARY_LICENCE = 'CC BY-SA 4.0'          # every Mapillary image, by its terms


def points(route, step=STEP):
    """(km, lat, lon, heading deg) every `step` metres along the route; heading 0 = north, clockwise."""
    s, lat, lon, out, nxt = route['s'], route['lat'], route['lon'], [], 0.0
    for i in range(len(s) - 1):
        if s[i] < nxt: continue
        j = i + 1
        dy = (lat[j] - lat[i]) * 111320.0
        dx = (lon[j] - lon[i]) * 111320.0 * math.cos(math.radians(lat[i]))
        out.append((round(s[i] / 1000, 3), lat[i], lon[i], math.degrees(math.atan2(dx, dy)) % 360))
        nxt += step
    return out


def metres(la0, lo0, la1, lo1):
    return math.hypot((la1 - la0) * 111320.0, (lo1 - lo0) * 111320.0 * math.cos(math.radians(la0)))


def turn(a, b):
    return abs((a - b + 180) % 360 - 180)


def licence(feature):
    """A Panoramax item's licence: its own property, else the 'license' link (instances differ), else unknown."""
    p = feature.get('properties', {})
    if p.get('license'): return p['license']
    for l in feature.get('links', []):
        if l.get('rel') == 'license': return l.get('title') or l.get('href') or 'unknown'
    return 'unknown'


def panoramax(feature):
    p = feature.get('properties', {})
    lon, lat = feature['geometry']['coordinates'][:2]
    fov = (p.get('pers:interior_orientation') or {}).get('field_of_view')
    author = ((feature.get('providers') or [{}])[0]).get('name') or p.get('geovisio:producer') or 'unknown'
    return dict(id=feature['id'], source='panoramax', author=author, licence=licence(feature),
                heading=p.get('view:azimuth'), pano=fov == 360, lat=lat, lon=lon)


def mapillary(img):
    lon, lat = img['geometry']['coordinates'][:2]
    return dict(id=str(img['id']), source='mapillary', author=(img.get('creator') or {}).get('username', 'unknown'),
                licence=MAPILLARY_LICENCE, heading=img.get('compass_angle'), pano=bool(img.get('is_pano')), lat=lat, lon=lon)


def best(cands, la, lo, heading):
    """The nearest usable photo within NEAR m: a 360 deg one always faces the road, a flat one must face along it."""
    ok = [c for c in cands if metres(la, lo, c['lat'], c['lon']) <= NEAR
          and (c['pano'] or (c['heading'] is not None and turn(c['heading'], heading) <= FACE))]
    return min(ok, key=lambda c: metres(la, lo, c['lat'], c['lon']), default=None)


def get(url, token=None):
    req = urllib.request.Request(url, headers={'User-Agent': 'course-tools'} | ({'Authorization': 'OAuth ' + token} if token else {}))
    with urllib.request.urlopen(req, timeout=60) as r: return json.load(r)


def main(cid):
    course = json.load(open('public/courses/%s/course.json' % cid, encoding='utf-8'))
    token = os.environ.get('MAPILLARY_TOKEN')
    dla = NEAR / 111320.0
    rows = []
    for km, la, lo, h in points(course['route']):
        dlo = dla / math.cos(math.radians(la)); box = (lo - dlo, la - dla, lo + dlo, la + dla)
        pick = best([panoramax(f) for f in get(PANORAMAX % box).get('features', [])], la, lo, h)
        if not pick and token: pick = best([mapillary(i) for i in get(MAPILLARY % box, token).get('data', [])], la, lo, h)
        rows.append(dict(km=km, heading=round(h, 1), photo={k: pick[k] for k in ('id', 'source', 'author', 'licence', 'heading')} if pick else None))
        print('km %6.3f  %s' % (km, '%s %s' % (pick['source'], pick['id']) if pick else 'no photo'))
    out = 'tools/courses/%s.photos.json' % cid
    json.dump(dict(mapillary=bool(token), points=rows), open(out, 'w'), indent=1)
    print('%d of %d points have a photo%s; wrote %s' % (sum(r['photo'] is not None for r in rows), len(rows),
          '' if token else ' (Panoramax only: no MAPILLARY_TOKEN)', out))


def ortho(lat, lon, heading, look, half_m=150):
    """An orthophoto square round (lat, lon), turned so the riding direction is up; a dot for the rider,
    a line for where the shot looks."""
    import numpy as np
    from PIL import Image, ImageDraw
    from vine_rows import merc, window
    m_px = 156543.03392 * math.cos(math.radians(lat)) / 2 ** 18
    half = int(half_m / m_px * 1.42)                   # room for the turn
    im = Image.fromarray(window(*merc(lat, lon), half, {}, rgb=True).astype(np.uint8)).rotate(heading)
    c, h = half, int(half_m / m_px)
    im = im.crop((c - h, c - h, c + h, c + h)).resize((480, 480))
    d, a = ImageDraw.Draw(im), math.radians(-look)
    d.line((240, 240, 240 + 120 * math.sin(a), 240 - 120 * math.cos(a)), fill=(255, 220, 0), width=3)
    d.ellipse((234, 234, 246, 246), fill=(255, 40, 40))
    return im


def photo(p, heading, yaw, path):
    """A Mapillary photo, cached in tools/.cache/photos (never committed): a flat one as it is; a 360 deg one cut to the
    game's view (about 94 x 53 deg, 16:9) round the shot's look direction. Needs MAPILLARY_TOKEN.
    shortcut: Mapillary only; Panoramax had no photo on the route (2026-12-14), add its download if one turns up."""
    from PIL import Image
    raw = 'tools/.cache/photos/%s.jpg' % p['id']
    meta = 'tools/.cache/photos/%s.json' % p['id']
    if not os.path.exists(raw):
        token = os.environ.get('MAPILLARY_TOKEN')
        if not token: return False
        os.makedirs(os.path.dirname(raw), exist_ok=True)
        m = get('https://graph.mapillary.com/%s?fields=thumb_2048_url,is_pano,compass_angle' % p['id'], token)
        with urllib.request.urlopen(m['thumb_2048_url'], timeout=60) as r: open(raw, 'wb').write(r.read())
        json.dump(m, open(meta, 'w'))
    m, im = json.load(open(meta)), Image.open(raw).convert('RGB')
    if m.get('is_pano'):
        W, H = im.size
        cx = (W / 2 + ((heading - yaw - m['compass_angle'] + 180) % 360 - 180) / 360 * W) % W
        w, h = W * 94 / 360, W * 94 / 360 * 9 / 16
        im = Image.fromarray(__import__('numpy').roll(__import__('numpy').asarray(im), int(W / 2 - cx), axis=1))   # look direction to the middle
        im = im.crop((int(W / 2 - w / 2), int(H / 2 - h / 2), int(W / 2 + w / 2), int(H / 2 + h / 2)))
    im.save(path)
    return True


def sheet(cid, out):
    import bisect
    __import__('vine_rows').use(cid)
    route = json.load(open('public/courses/%s/course.json' % cid, encoding='utf-8'))['route']
    P = json.load(open('tools/courses/%s.photos.json' % cid))
    photos, views = {p['km']: p['photo'] for p in P['points']}, P.get('views', {})       # views: a fixed view's own photo, picked by hand
    rows = []
    for name, km, yaw, pitch in json.load(open(os.path.join(out, 'shots.json'))):
        k = min(bisect.bisect(route['s'], km * 1000), len(route['s']) - 2)
        la, lo = route['lat'][k], route['lon'][k]
        h = math.degrees(math.atan2((route['lon'][k + 1] - lo) * math.cos(math.radians(la)), route['lat'][k + 1] - la)) % 360
        ortho(la, lo, h, yaw, 250 if name.startswith('church') else 150).save(os.path.join(out, 'ortho-%s.png' % name))
        p = views.get(name) or photos.get(km)
        got = bool(p) and photo(p, h, yaw, os.path.join(out, 'photo-%s.jpg' % name))
        rows.append('<tr><td>%s</td><td><img src="ortho-%s.png"></td><td><img src="%s.png"></td></tr><tr><th colspan=3>%s: km %.3f, look %+d deg, up %d%s</th></tr>'
                    % ('<img src="photo-%s.jpg">' % name if got else '', name, name, name, km, yaw, pitch,
                       ', photo: %s %s by %s, %s' % (p['source'], p['id'], p['author'], p['licence']) if got else ', no street photo: orthophoto only (riding direction up)'))
    open(os.path.join(out, 'index.html'), 'w').write(
        '<!doctype html><meta charset=utf-8><title>%s reference</title><style>body{font:14px sans-serif;background:#222;color:#ddd}'
        'img{height:300px}th{text-align:left;padding:4px 0 24px}</style><p>Street photos: Mapillary, CC BY-SA 4.0, authors as named. Orthophoto: %s.</p>'
        '<table>%s</table>' % (cid, __import__('vine_rows').SOURCE, ''.join(rows)))
    print('wrote', os.path.join(out, 'index.html'))


if __name__ == '__main__':
    args = sys.argv[1:]
    cid = args[0] if args and not args[0].startswith('--') else 'wienerwald'
    sheet(cid, args[args.index('--sheet') + 1]) if '--sheet' in args else main(cid)
