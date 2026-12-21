# Makes the two painted codes scan, changing as little as possible: finds the module grid, lifts the paper, darkens the
# roofs, and paints a small tile only where a module's centre still reads wrong.  python repair.py
import json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
rows = json.load(open('../../v6/qr-matrix.json'))['rows']; n = len(rows)
M = np.array([[v == '1' for v in r] for r in rows])
def grid(L):
    best = (0,)
    I = L.cumsum(0).cumsum(1)
    def score(u, ox, oy):
        c = ox + (np.arange(n) + .5) * u; r = oy + (np.arange(n) + .5) * u; h = int(u * .2)
        x0, x1, y0, y1 = (c - h).astype(int), (c + h).astype(int), (r - h).astype(int), (r + h).astype(int)
        if x0[0] < 1 or y0[0] < 1 or x1[-1] >= L.shape[1] or y1[-1] >= L.shape[0]: return 0
        V = (I[np.ix_(y1, x1)] - I[np.ix_(y0, x1)] - I[np.ix_(y1, x0)] + I[np.ix_(y0, x0)]) / (2 * h) ** 2
        return V[~M].mean() - V[M].mean()
    for u in np.arange(24, 26.6, .1):
        for ox in range(84, 120, 2):
            for oy in range(80, 120, 2): best = max(best, (score(u, ox, oy), u, ox, oy))
    s, u, ox, oy = best
    for du in np.arange(-.1, .11, .02):
        for dx in np.arange(-2, 2.1, .5):
            for dy in np.arange(-2, 2.1, .5): best = max(best, (score(u + du, ox + dx, oy + dy), u + du, ox + dx, oy + dy))
    return best
HALL = np.array([.5, .62, .86])
raw = im = Image.open('city-raw.png').convert('RGB'); a = np.asarray(im).astype(float)
L = a.mean(2) / 255; s, u, ox, oy = grid(L); print('city grid', round(s, 3), round(u, 2), ox, oy)
# a smooth curve on brightness only (colours keep their hue): paper lifts, roofs stay
l = a.mean(2, keepdims=True) / 255; k = np.clip((l - .24) / .36, 0, 1); k = k * k * (3 - 2 * k)
b = a * (1 - k) + (a * .22 + np.array([250, 247, 241]) * .78) * k
im = Image.fromarray(np.clip(b, 0, 255).astype('uint8')); PAPER = (249, 246, 239)
eye = lambda r, c: (r < 7 and c < 7) or (r < 7 and c >= n - 7) or (r >= n - 7 and c < 7)
def soft(im, shapes, colour, blur):  # paint shapes through a blurred mask, so nothing has a pasted edge
    m = Image.new('L', im.size, 0); dm = ImageDraw.Draw(m)
    for s in shapes: dm.rectangle(s, fill=255)
    return Image.composite(Image.new('RGB', im.size, colour), im, m.filter(ImageFilter.GaussianBlur(blur)))
L = np.asarray(im.convert('L').filter(ImageFilter.BoxBlur(3))) / 255.; light, dark = [], []
for r in range(n):
    for c in range(n):
        x, y = ox + (c + .5) * u, oy + (r + .5) * u; v = L[int(y), int(x)]; q = u * .34
        if not eye(r, c) and (v > .5 if M[r, c] else v < .55): (dark if M[r, c] else light).append([x - q, y - q, x + q, y + q])
# gardens standing on a light module fade towards the paper and skylights on a dark one dim; both stay visible
def tint(im, shapes, colour, p): return Image.blend(im, soft(im, shapes, colour, 2), p)
im = tint(tint(im, light, PAPER, .72), dark, (22, 36, 84), .72); print('city modules tinted', len(light) + len(dark))
# finders: straight palace walls (the painted towers hid the shape scanners look for), shaded like the other roofs
for r0, c0 in [(0, 0), (0, n - 7), (n - 7, 0)]:
    x, y, e = ox + c0 * u, oy + r0 * u, u / 2
    # the hall comes from the painting itself, deeper, and fitted to its three modules
    hx = raw.crop([round(v) for v in (x + 1.6 * u, y + 1.6 * u, x + 5.4 * u, y + 5.4 * u)]); A = np.asarray(hx).astype(float)
    blue = (A[..., 2] - A[..., 0]) > 45; ys, xs = np.where(blue); cut = lambda v: (int(np.percentile(v, 2)), int(np.percentile(v, 98)))
    (xa, xb), (ya, yb) = cut(xs), cut(ys); hall = Image.fromarray((A[ya:yb, xa:xb] * HALL).clip(0, 255).astype('uint8')).resize((round(3 * u), round(3 * u)), Image.LANCZOS)
    o = [1.05 * u if t else 1.8 * u for t in (c0, r0)]; f = [1.8 * u if c0 else 1.05 * u, 1.8 * u if r0 else 1.05 * u]
    im = soft(im, [[x - o[0], y - o[1], x + 7 * u + f[0], y + 7 * u + f[1]]], PAPER, 2)
    X, Y = x + 7 * u, y + 7 * u
    im = soft(im, [[X - 4, y + 10, X + 7, Y + 7], [x + 10, Y - 4, X + 7, Y + 7]], (196, 188, 176), 4)  # cast shadow
    d = ImageDraw.Draw(im); T, Lf, R, B = (44, 72, 156), (34, 57, 132), (24, 41, 100), (19, 33, 82)
    for k, cols in ((0, (T, Lf, R, B)), (e, (B, R, Lf, T))):  # the two slopes either side of the ridge
        a0, a1, b0, b1 = x + k, x + k + e, y + k, y + k + e; A0, A1, B0, B1 = X - k, X - k - e, Y - k, Y - k - e
        d.polygon([(a0, b0), (A0, b0), (A1, b1), (a1, b1)], fill=cols[0]); d.polygon([(a0, b0), (a1, b1), (a1, B1), (a0, B0)], fill=cols[1])
        d.polygon([(A0, b0), (A0, B0), (A1, B1), (A1, b1)], fill=cols[2]); d.polygon([(a0, B0), (a1, B1), (A1, B1), (A0, B0)], fill=cols[3])
    im = soft(im, [[x + 5 * u - 3, y + 2 * u + 8, x + 5 * u + 5, y + 5 * u + 5], [x + 2 * u + 8, y + 5 * u - 3, x + 5 * u + 5, y + 5 * u + 5]], (206, 199, 187), 3)
    im.paste(hall, (round(x + 2 * u), round(y + 2 * u)))
e = .9 * u; Z = im.size[0]  # one even paper margin all round
im = soft(im, [[0, 0, Z, oy - e], [0, oy + n * u + e, Z, Z], [0, 0, ox - e, Z], [ox + n * u + e, 0, Z, Z]], PAPER, 5)
q = 2.6 * u; box = [ox - q, oy - q, ox + n * u + q, oy + n * u + q]
im.crop([round(v) for v in box]).resize((1600, 1600), Image.LANCZOS).save('samples/city.png')
# leaves: clear the specks round the finders and crop to an even margin
g = json.load(open('../../v7/ai/grid.json')); u, ox, oy = g['u'], g['ox'], g['oy']
im = Image.open('samples/leaves-blue.png').convert('RGB'); d = ImageDraw.Draw(im); P = (243, 241, 236)
for r0, c0 in [(0, 0), (0, n - 7), (n - 7, 0)]:
    x, y = ox + c0 * u, oy + r0 * u
    d.rectangle([x - (u if c0 else 0) - (0 if c0 else 2 * u), y - (u if r0 else 2 * u), x + 7 * u + (u if not c0 else 2 * u), y + 7 * u + (u if not r0 else 2 * u)], fill=P)
    for k, col in ((0, (13, 24, 74)), (1, P), (2, (47, 91, 234))): d.rounded_rectangle([x + k * u, y + k * u, x + (7 - k) * u, y + (7 - k) * u], radius=u * (2.1 - .55 * k), fill=col)
q = 2.5 * u; im.crop([round(v) for v in (ox - q, oy - q, ox + n * u + q, oy + n * u + q)]).resize((1600, 1600), Image.LANCZOS).save('samples/leaves.png')
