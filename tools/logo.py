import sys
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB"); W, H = im.size
G = (18, 140, 101)
# blancheur 0..255 : distance au vert
def white(p):
    r, g, b = p
    return max(0, min(255, int((r - G[0]) / (255 - G[0]) * 255)))
wmask = Image.new("L", (W, H))
px = im.load(); wp = wmask.load()
for y in range(H):
    for x in range(W):
        wp[x, y] = white(px[x, y])
# blanc extérieur (coins) : remplissage depuis les bords
outside = Image.new("L", (W, H), 0)
seed = wmask.point(lambda v: 255 if v > 128 else 0)
for c in [(0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)]:
    ImageDraw.floodfill(seed, c, 100)
sp = seed.load()
pin = Image.new("L", (W, H), 0); pp = pin.load()
for y in range(H):
    for x in range(W):
        if sp[x, y] != 100:
            pp[x, y] = wp[x, y]
# retirer les franges du bord extérieur : on ne garde que la boîte du pin
bbox = pin.point(lambda v: 255 if v > 200 else 0).getbbox()
pinc = pin.crop(bbox)
print("pin bbox", bbox)
def compose(size, pin_h_ratio, bg):
    canvas = Image.new("RGBA", (size, size), bg)
    h = int(size * pin_h_ratio); w = int(pinc.width * h / pinc.height)
    m = pinc.resize((w, h), Image.LANCZOS)
    white_layer = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    canvas.paste(white_layer, ((size - w) // 2, (size - h) // 2), m)
    return canvas
Gc = G + (255,)
compose(1024, 0.70, Gc).convert("RGB").save(f"{out}/icon.png")
compose(1024, 0.50, (0, 0, 0, 0)).save(f"{out}/android-icon-foreground.png")
compose(1024, 0.50, (0, 0, 0, 0)).save(f"{out}/android-icon-monochrome.png")
Image.new("RGB", (1024, 1024), G).save(f"{out}/android-icon-background.png")
compose(1024, 0.62, (0, 0, 0, 0)).save(f"{out}/splash-icon.png")  # pin blanc sur fond vert (splash)
compose(48, 0.72, Gc).save(f"{out}/favicon.png")
