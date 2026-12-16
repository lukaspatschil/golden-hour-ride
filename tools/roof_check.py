"""Phase 2's roof check (docs/designs/wienerwald-realism.md): the 20 fixed photo buildings, each as the orthophoto
round it (50 m, the OSM outline in magenta) with the game's roof form (from the DSM) and colour class (from the
orthophoto), per wing the game draws. Writes dir/roofs.html; the street photo and game shot of each are the ref sheet's km-<km> pair.

    python3.11 tools/roof_check.py [course] dir
"""
import json, math, os, struct, sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_course as bc  # noqa: E402
import vine_rows as vr  # noqa: E402
from roof_colour import NAMES  # noqa: E402
from landmarks import inside  # noqa: E402

FORM = ['guess (DSM: none)', 'flat', 'pitched']


def main(cid, out):
    vr.use(cid)
    course = json.load(open('public/courses/%s/course.json' % cid, encoding='utf-8'))
    raw = open('public/courses/%s/%s' % (cid, course['dsm']['roofs']), 'rb').read()
    lo, hi, n = struct.unpack_from('<ffI', raw)
    B = course['osm']['buildings']
    cfg = json.load(open('tools/courses/%s.json' % cid))
    ll = bc.read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in ll) + max(p[0] for p in ll)) / 2; lon0 = (min(p[1] for p in ll) + max(p[1] for p in ll)) / 2
    local = lambda la, lo_: (lambda e, nn: (e, -nn))(*bc.tm(la, lo_, lat0, lon0))
    ways = {e['id']: e for e in json.load(open(os.path.join(bc.CACHE, 'osm/%s/overpass.json' % cid)))['elements'] if e['type'] == 'way'}
    m_px = 156543.03392 * math.cos(math.radians(lat0)) / 2 ** vr.Z
    half = int(round(25 / m_px)); tiles, rows = {}, []
    os.makedirs(out, exist_ok=True)
    for k, s in enumerate(json.load(open('tools/courses/%s.samples.json' % cid))['buildings']):
        g = ways[s['osm']]['geometry']; poly = [local(p['lat'], p['lon']) for p in g]
        cx, cz = sum(p[0] for p in poly[:-1]) / (len(poly) - 1), sum(p[1] for p in poly[:-1]) / (len(poly) - 1)
        wings = [j for j in range(len(B)) if abs(B[j][0] - cx) < 60 and abs(B[j][1] - cz) < 60 and inside(poly[:-1], B[j][0], B[j][1])]
        wings = wings or [min(range(len(B)), key=lambda j: math.hypot(B[j][0] - cx, B[j][1] - cz))]
        def roof(j):
            e, r, byte = struct.unpack_from('<HHB', raw, 12 + 5 * j)
            return '%s, %s, %.1f m eaves-ridge' % (FORM[byte & 3], NAMES[byte >> 2], (r - e) / 65535 * (hi - lo))
        la, lo_ = bc.tm_inverse(cx, -cz, lat0, lon0); px, py = vr.merc(la, lo_)
        img = Image.fromarray(np.asarray(vr.window(px, py, half, tiles, rgb=True), dtype=np.uint8))
        f = 300 / img.width; img = img.resize((300, 300)); d = ImageDraw.Draw(img)
        pts = [((lambda a, b: ((a - px + half) * f, (b - py + half) * f))(*vr.merc(p['lat'], p['lon']))) for p in g]
        d.line(pts, fill=(255, 0, 255), width=2)
        img.save(os.path.join(out, 'roof-%02d.png' % k))
        lab = ' | '.join(('wing %d (%.0f m2): ' % (j, B[j][2] * B[j][3]) if len(wings) > 1 else '') + roof(j) for j in wings)      # an L or T is drawn as wings, each read on its own
        rows.append((k, s, lab))
    html = ['<meta charset=utf-8><title>roof check</title><style>body{font:14px sans-serif}div{display:inline-block;margin:6px;width:300px;vertical-align:top}</style>',
            '<h1>20 photo buildings: orthophoto (50 m, OSM outline magenta) and the game roof; photo and game in the ref sheet at the km</h1>']
    html += ['<div><img src="roof-%02d.png"><br>#%d OSM %d, km %.1f, %d m ahead, %+d m side:<br><b>%s</b></div>' % (k, k, s['osm'], s['km'], s['ahead'], s['side'], lab) for k, s, lab in rows]
    open(os.path.join(out, 'roofs.html'), 'w').write('\n'.join(html))
    for k, s, lab in rows: print('%2d  km %4.1f  ahead %3d side %+4d  %s' % (k, s['km'], s['ahead'], s['side'], lab))


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0] if len(a) > 1 else 'wienerwald', a[-1])
