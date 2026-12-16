"""Phase 1's tree check (docs/designs/wienerwald-realism.md): the 10 orthophoto windows from the sample sets, each
100 m along the road x 2(W - 20) m across, riding direction up, with the placed real trees drawn on (circle = crown
radius, label = height). The Map reviewer marks the crowns they see and counts recall and precision by eye.

    python3.11 tools/tree_windows.py [course] dir      writes dir/trees-<km>.png and dir/trees.html
"""
import bisect, json, math, os, struct, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def main(cid, out):
    import numpy as np
    from PIL import Image, ImageDraw
    import vine_rows as vr
    from vine_rows import merc, window
    vr.use(cid)
    c = json.load(open('public/courses/%s/course.json' % cid, encoding='utf-8'))
    r, t, W = c['route'], c['terrain'], c['dsm']['w']
    raw = open('public/courses/%s/%s' % (cid, c['dsm']['trees']), 'rb').read()
    n, = struct.unpack_from('<I', raw)
    T = [(t['x0'] + qx * 0.2, t['z0'] + qz * 0.2, h * 0.2, rad * 0.2) for qx, qz, h, rad in struct.iter_unpack('<HHBB', raw[4:4 + 6 * n])]
    along, across, S = 100, W - 20, 5                                 # metres; 5 px a metre
    os.makedirs(out, exist_ok=True); rows = []
    for win in json.load(open('tools/courses/%s.samples.json' % cid))['tree_windows']:
        k = min(bisect.bisect(r['s'], win['km'] * 1000), len(r['s']) - 2)
        la, lo, x, z = r['lat'][k], r['lon'][k], r['x'][k], r['z'][k]
        head = math.degrees(math.atan2(r['x'][k + 1] - x, -(r['z'][k + 1] - z))) % 360      # local x east, z south
        m_px = 156543.03392 * math.cos(math.radians(la)) / 2 ** 18
        half = int(math.hypot(along / 2, across) / m_px) + 4
        im = Image.fromarray(window(*merc(la, lo), half, {}, rgb=True).astype(np.uint8))
        f = S * m_px; im = im.resize((round(im.width * f), round(im.height * f)))
        cx, cy = im.width / 2, im.height / 2
        d = ImageDraw.Draw(im)
        for j in range(max(0, k - 200), min(len(r['x']) - 1, k + 200)):          # the route, as the game has it
            d.line((cx + (r['x'][j] - x) * S, cy + (r['z'][j] - z) * S, cx + (r['x'][j + 1] - x) * S, cy + (r['z'][j + 1] - z) * S), fill=(255, 60, 60), width=2)
        got = 0
        for tx, tz, h, rad in T:
            if abs(tx - x) > half * m_px or abs(tz - z) > half * m_px: continue
            px, py = cx + (tx - x) * S, cy + (tz - z) * S
            d.ellipse((px - rad * S, py - rad * S, px + rad * S, py + rad * S), outline=(255, 230, 0), width=2)
            d.text((px + 3, py - 6), '%d' % round(h), fill=(255, 255, 255)); got += 1
        im = im.rotate(head, center=(cx, cy))                         # riding direction up
        im = im.crop((round(cx - across * S), round(cy - along / 2 * S), round(cx + across * S), round(cy + along / 2 * S)))
        name = 'trees-%.3f.png' % win['km']; im.save(os.path.join(out, name))
        rows.append('<h3>km %.3f</h3><img src="%s">' % (win['km'], name))
    open(os.path.join(out, 'trees.html'), 'w').write(
        '<!doctype html><meta charset=utf-8><style>body{font:14px sans-serif;background:#222;color:#ddd}</style>'
        '<p>%s: W = %d, windows 100 m along x %d m across, riding direction up. Yellow: placed real trees (crown radius, '
        'height in m). Red: the route. Orthophoto: %s.</p>%s' % (cid, W, 2 * across, vr.SOURCE, ''.join(rows)))
    print('wrote', os.path.join(out, 'trees.html'))


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0] if len(a) > 1 else 'wienerwald', a[-1])
