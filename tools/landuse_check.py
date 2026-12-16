"""Phase 2's landuse check (docs/designs/wienerwald-realism.md): the 40 fixed sample points, each as the orthophoto
round it (120 m, the 20 m cell boxed) next to the class the game paints there. Writes dir/landuse.html for the Map
reviewer, who judges match / no match per point.

    python3.11 tools/landuse_check.py [course] dir
"""
import base64, json, math, os, sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_course as bc  # noqa: E402
import vine_rows as vr  # noqa: E402

CLASS = ['nothing mapped (game: meadow)', 'meadow / grass', 'farmland', 'orchard', 'allotments', 'residential (lawn)']
TONE = ['crop', 'straw', 'earth']


def label(course, lu, x, z):
    """What the game draws at (x, z): vines and woods over the landuse paint (landuse.ts fades it out in woods)."""
    t = course['terrain']
    i = min(max(round((x - t['x0']) / t['cell']), 0), t['nx'] - 1) + min(max(round((z - t['z0']) / t['cell']), 0), t['nz'] - 1) * t['nx']
    bit = lambda key: (base64.b64decode(course['osm'][key])[i >> 3] >> (i & 7)) & 1
    if bit('vines'): return 'vineyard'
    if bit('woods'): return 'wood'
    v = lu[i]; c = v & 7
    return CLASS[c] + (' (%s)' % TONE[(v >> 5) & 3] if c == 2 else '')


def main(cid, out):
    vr.use(cid)
    course = json.load(open('public/courses/%s/course.json' % cid, encoding='utf-8'))
    lu = open('public/courses/%s/%s' % (cid, course['landuse']), 'rb').read()
    pts = json.load(open('tools/courses/%s.samples.json' % cid))['landuse']
    cfg = json.load(open('tools/courses/%s.json' % cid))
    ll = bc.read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in ll) + max(p[0] for p in ll)) / 2; lon0 = (min(p[1] for p in ll) + max(p[1] for p in ll)) / 2
    os.makedirs(out, exist_ok=True)
    m_px = 156543.03392 * math.cos(math.radians(lat0)) / 2 ** vr.Z
    half = int(round(60 / m_px)); tiles, rows = {}, []
    for k, p in enumerate(pts):
        la, lo = bc.tm_inverse(p['x'], -p['z'], lat0, lon0)
        img = Image.fromarray(np.asarray(vr.window(*vr.merc(la, lo), half, tiles, rgb=True), dtype=np.uint8)).resize((360, 360))
        d = ImageDraw.Draw(img); c = 180; b = 10 / 60 * 180         # the 20 m cell round the point
        d.rectangle([c - b, c - b, c + b, c + b], outline=(255, 0, 255), width=2)
        img.save(os.path.join(out, 'lu-%02d.png' % k))
        rows.append((k, p, label(course, lu, p['x'], p['z'])))
    html = ['<meta charset=utf-8><title>landuse check</title><style>body{font:14px sans-serif}div{display:inline-block;margin:6px;width:360px;vertical-align:top}</style>',
            '<h1>40 landuse points: orthophoto (120 m, magenta: the 20 m cell) and what the game paints</h1>']
    html += ['<div><img src="lu-%02d.png"><br>#%d km %.3f, %+d m: <b>%s</b></div>' % (k, k, p['km'], p['offset'], lab) for k, p, lab in rows]
    open(os.path.join(out, 'landuse.html'), 'w').write('\n'.join(html))
    for k, p, lab in rows: print('%2d  km %6.3f %+5d m  %s' % (k, p['km'], p['offset'], lab))


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0] if len(a) > 1 else 'wienerwald', a[-1])
