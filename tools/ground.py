"""Phase 3 (docs/designs/wienerwald-realism.md): the ground's colour near the road from the basemap.at orthophoto.

ground.png: one RGBA texel per 10 m over the terrain grid (texel (i, j) at x0 + 10 i, z0 + 10 j). Each cell's ground
is classed as Phase 2 classes a field (landuse.tone: green - red in the orthophoto): red = 255 for straw or stubble,
green = 255 for bare earth, both 0 for green ground; the game paints Phase 2's straw and earth colours there and its own
meadow elsewhere, at its own golden-hour brightness. Classes, not the photo's colour: the orthophoto is hazy and cool from
the air, and a colour ratio against its median turned green fields brown and straw lavender (Phase 3 round 2).
Midday shadows, roofs and roads are masked and filled from the neighbouring cells first. Alpha is how much of it the
game uses: full to 250 m from the route, none from 300 m, none on woods and vine rows (they keep their own colours).
    python3.11 tools/ground.py [course]      (numpy, PIL; the orthophoto tiles are cached in tools/.cache/ortho)
"""
import base64, io, json, math, os, sys
import numpy as np
from PIL import Image
import build_course as bc
import dsm
import vine_rows as vr
import landuse as lu

STEP = 10                 # metres a texel: 5 m would be 4x the upload before the first frame, over the P3 share
FULL, NONE = 250, 300     # metres from the route
ZOOM = 16                 # about 1.6 m a pixel; a cell's colour is the median of the 5 x 5 pixels round its centre
CAP = 400 * 1024


def classes(rgb):
    """landuse.tone for every cell: 0 green, 1 straw or stubble, 2 bare earth, by green - red."""
    gr = rgb[..., 1] - rgb[..., 0]
    return np.where(gr >= lu.GRASS, 0, np.where(gr >= lu.STRAW, 1, 2))


def masks(rgb):
    """Cells whose colour is not the ground's: midday shadow (very dark, or dark with a blue cast: blue over green, as
    summer shade under trees reads) and grey tarmac or concrete. Green fields have blue over red, so red is no guide."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    lum = (r + g + b) / 3
    sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1)
    shadow = (lum < 55) | ((b > g) & (lum < 70))      # under 55 green - red is noise: shade, not a field's class
    paved = (sat < 0.1) & (lum > 95)
    return shadow | paved


def fill(rgb, bad, rounds=400):
    """Masked cells take the mean of their unmasked neighbours, ring by ring; whatever is left takes the overall mean."""
    rgb, ok = rgb.astype(np.float32).copy(), ~bad
    for _ in range(rounds):
        if ok.all(): break
        s, n = np.zeros_like(rgb), np.zeros(ok.shape, np.float32)
        P, Q = np.pad(rgb * ok[..., None], ((1, 1), (1, 1), (0, 0))), np.pad(ok, 1)      # padded, not rolled: the grid's edges don't wrap
        for dy in (0, 1, 2):
            for dx in (0, 1, 2):
                if dx != 1 or dy != 1:
                    s += P[dy:dy + ok.shape[0], dx:dx + ok.shape[1]]; n += Q[dy:dy + ok.shape[0], dx:dx + ok.shape[1]]
        new = ~ok & (n > 0)
        rgb[new] = s[new] / n[new][:, None]; ok = ok | new
    if not ok.all(): rgb[~ok] = rgb[ok].mean(0)
    return rgb


def weight(dist):
    """Alpha by distance to the route: 1 to FULL, 0 from NONE."""
    return np.clip((NONE - dist) / (NONE - FULL), 0, 1)


def encode(cls, alpha):
    """RGBA PNG: red 255 on straw, green 255 on bare earth, alpha in 8 steps."""
    a = (np.round(alpha * 7) / 7 * 255).astype(np.uint8)
    img = Image.fromarray(np.dstack([(cls == 1) * 255, (cls == 2) * 255, np.zeros_like(cls), a]).astype(np.uint8), 'RGBA')
    out = io.BytesIO(); img.save(out, 'PNG', optimize=True)
    return out.getvalue()


def main(cid):
    vr.use(cid)
    path = 'public/courses/%s/course.json' % cid
    course = json.load(open(path, encoding='utf-8'))
    cfg = json.load(open('tools/courses/%s.json' % cid))
    ll = bc.read_gpx(open(cfg['source']).read())
    lat0 = (min(p[0] for p in ll) + max(p[0] for p in ll)) / 2; lon0 = (min(p[1] for p in ll) + max(p[1] for p in ll)) / 2
    t = course['terrain']; k = t['cell'] // STEP
    W, H = (t['nx'] - 1) * k + 1, (t['nz'] - 1) * k + 1
    X = t['x0'] + STEP * np.arange(W)[None, :].repeat(H, 0); Z = t['z0'] + STEP * np.arange(H)[:, None].repeat(W, 1)
    # distance to the route, near cells only
    r = course['route']; dist = np.full((H, W), 1e9, np.float32); R = NONE // STEP + 1
    last = None
    for x, z in zip(r['x'], r['z']):
        if last and math.hypot(x - last[0], z - last[1]) < STEP: continue
        last = (x, z); i, j = int(round((x - t['x0']) / STEP)), int(round((z - t['z0']) / STEP))
        a, b, c, d = max(0, j - R), min(H, j + R + 1), max(0, i - R), min(W, i + R + 1)
        dist[a:b, c:d] = np.minimum(dist[a:b, c:d], np.hypot(X[a:b, c:d] - x, Z[a:b, c:d] - z))
    near = dist < NONE + 2 * STEP
    # the orthophoto's colour at each near cell: one mosaic of the tiles the strip touches
    js, is_ = np.nonzero(near)
    pp = np.array([vr.merc(*bc.tm_inverse(X[j, i], -Z[j, i], lat0, lon0), z=ZOOM) for j, i in zip(js, is_)]).astype(int)
    tx0, ty0 = (pp.min(0) - 2) >> 8; tx1, ty1 = (pp.max(0) + 2) >> 8
    mosaic = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256, 3), np.uint8)
    keys = {((y + dy) >> 8, (x + dx) >> 8) for x, y in pp for dx in (-2, 2) for dy in (-2, 2)}
    for ty, tx in keys:
        mosaic[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = vr.tile(ty, tx, z=ZOOM, rgb=True)
    mx, my = pp[:, 0] - tx0 * 256, pp[:, 1] - ty0 * 256
    win = np.stack([mosaic[my + dy, mx + dx] for dy in range(-2, 3) for dx in range(-2, 3)], 1).astype(np.float32)
    rgb = np.zeros((H, W, 3), np.float32); rgb[js, is_] = np.median(win, 1); tiles = keys
    # masks: shadows and pavement by colour; houses (grown 2 m) and the road (8 m) by the map
    bad = masks(rgb) | ~near | (dist < 8)
    for bx, bz, w, d, ang, *_ in course['osm']['buildings']:
        i, j = int(round((bx - t['x0']) / STEP)), int(round((bz - t['z0']) / STEP)); rr = int((max(w, d) / 2 + 2) / STEP) + 1
        a, b, c, e = max(0, j - rr), min(H, j + rr + 1), max(0, i - rr), min(W, i + rr + 1)
        u = (X[a:b, c:e] - bx) * math.cos(ang) + (Z[a:b, c:e] - bz) * math.sin(ang)
        v = -(X[a:b, c:e] - bx) * math.sin(ang) + (Z[a:b, c:e] - bz) * math.cos(ang)
        bad[a:b, c:e] |= (abs(u) < w / 2 + 2) & (abs(v) < d / 2 + 2)
    # woods and vine rows keep their own colours (the 20 m grid's bits, nearest point)
    def bits(s):
        v = np.frombuffer(base64.b64decode(s), np.uint8)
        return np.unpackbits(v, bitorder='little')[:t['nx'] * t['nz']].reshape(t['nz'], t['nx']).astype(bool)
    on20 = lambda m: m[np.clip(np.round(np.arange(H) / k).astype(int), 0, t['nz'] - 1)][:, np.clip(np.round(np.arange(W) / k).astype(int), 0, t['nx'] - 1)]
    keep = on20(bits(course['osm']['woods'])) | (on20(bits(course['osm']['vines'])) if course['osm'].get('vines') else False)
    bad |= keep      # filled from the fields beside them, so a texel's filtering at a wood's edge brings no wood or shade class
    print('ground: %d cells near the route, %.0f %% masked (shadow, pavement, houses, road, woods and vines)' % (near.sum(), 100 * (bad & near).sum() / near.sum()))
    rgb = fill(rgb, bad)
    alpha = weight(dist) * ~keep
    cls = classes(rgb); cls[dist > NONE + STEP] = 0      # past the strip (only a texel's filtering reaches it): green
    g = cls[alpha > 0.5]
    print('ground: %.0f %% green, %.0f %% straw, %.0f %% earth where it is used' % tuple(100 * (g == c).mean() for c in range(3)))
    blob = encode(cls, alpha)
    print('ground.png %d x %d, %d KB, %d orthophoto tiles at zoom %d' % (W, H, len(blob) // 1024, len(tiles), ZOOM))
    if len(blob) > CAP: raise SystemExit('ground.png is over the %d KB cap' % (CAP // 1024))
    course['ground'] = 'ground.png'
    course['credit'] = course['credit'].replace('Vine rows, fields and roof colours:', vr.CREDIT.split(':')[0] + ':')      # the orthophoto's one credit line, now naming the ground too
    if vr.CREDIT not in course['credit']: course['credit'] += ' ' + vr.CREDIT
    dsm.save(path, course, {'ground.png': blob})


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'wienerwald')
