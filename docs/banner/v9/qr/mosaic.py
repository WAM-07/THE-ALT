"""v3's glazed mosaic in the poster's colours, without the ornamental border: the tiles only. The three corners stay empty
for the app logos (art.mjs, logoEyes), laid over by samples.mjs.  python mosaic.py <pixels per module> <out.png>"""
import sys; from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'v3')); sys.dont_write_bytecode = True
import qr; from wall import lin
qr.BLUE, qr.GREEN, qr.RUST, qr.TEAL, qr.INK = lin('#2348D6'), lin('#0B7A41'), lin('#CF2A66'), lin('#5B35CF'), lin('#0D1530')
qr.IVORY = lin('#FFFFFF'); qr.QUIET, qr.BAND, qr.EDGE = 3, 0, 3
base = qr.pieces
def pieces():
    out, rings = base(); n = qr.N; lo, hi = 0, n
    inside = lambda p: min(x for x, _ in p) > -1 and max(x for x, _ in p) < n + 1 and min(y for _, y in p) > -1 and max(y for _, y in p) < n + 1
    corner = lambda p: any(abs(sum(x for x, _ in p) / len(p) - (c + 3.5)) < 1 and abs(sum(y for _, y in p) / len(p) - (r + 3.5)) < 1 for r, c in ((0, 0), (0, n - 7), (n - 7, 0)))
    return [(p, c) for p, c in out if inside(p) and not corner(p)], rings[3:]
qr.pieces = pieces; px = int(sys.argv[1]); im = qr.mosaic(px)
c = px // 2; im = im.crop((c, c, im.width - c, im.height - c))  # v3 draws a gold line at the edge; keep 2.5 modules
im.save(sys.argv[2]); print(im.size)
