"""Prepare a photo for a Home page event card: crop to 10 x 7 and give it the same light warm look
as the other cards. Writes static/photos/<name>-900.jpg and -1600.jpg. Needs: pip install pillow numpy

    python3 scripts/grade_photo.py my-photo.jpg static/photos/youth-retreat X Y [BOTTOM] [GAMMA]

X and Y are the top-left corner of the crop in the original photo (in pixels); BOTTOM is where the crop
ends (default: the bottom of the photo, or - ); GAMMA below 1 brightens dark faces (try 0.8).
"""
import sys, numpy as np
from PIL import Image, ImageFilter
src, out_prefix, x0 = sys.argv[1], sys.argv[2], int(sys.argv[3])
y0 = int(sys.argv[4]) if len(sys.argv) > 4 else 0
y1 = int(sys.argv[5]) if len(sys.argv) > 5 and sys.argv[5] != '-' else None
gamma = float(sys.argv[6]) if len(sys.argv) > 6 else 1.0
im = Image.open(src).convert("RGB")
W, H = im.size
y1 = y1 or H
cw = round((y1 - y0) * 10 / 7)
a = np.asarray(im.crop((x0, y0, x0 + cw, y1))).astype(np.float32) / 255
lum = lambda x: x[..., 0:1] * .2126 + x[..., 1:2] * .7152 + x[..., 2:3] * .0722
# levels: set black and white points from the photo itself, then open shadows if asked
lo, hi = np.percentile(lum(a), .5), np.percentile(lum(a), 99.7)
a = np.clip((a - lo) / (hi - lo), 0, 1) ** gamma
# a little less saturation so bright clothes don't shout
L = lum(a); a = np.clip(L + (a - L) * .8, 0, 1)
# gentle S-curve
a = a + .08 * np.sin(np.pi * a) * (a - .5) * 2
# the shared hue: black maps to a warm dark brown, white to warm cream
shadow = np.array([.075, .055, .04]); light = np.array([.985, .95, .87])
a = shadow + a * (light - shadow)
# soft vignette
h, w = a.shape[:2]
yy, xx = np.mgrid[0:h, 0:w]
r = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h * .45) / (h / 2)) ** 2)
a = a * (1 - .14 * np.clip(r - .55, 0, 1) ** 1.6)[..., None]
base = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
rng = np.random.default_rng(7)
for width in (900, 1600):
    small = base.resize((width, round(width * 7 / 10)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 40, 2))
    s = np.asarray(small).astype(np.float32)
    g = rng.normal(0, 6.5 if width == 1600 else 5, s.shape[:2])
    g = np.asarray(Image.fromarray(np.clip(g + 128, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.45))).astype(np.float32) - 128
    m = s.mean(axis=2, keepdims=True) / 255
    s = np.clip(s + g[..., None] * (0.55 + 0.45 * (1 - np.abs(m - .5) * 2)), 0, 255)
    Image.fromarray(s.astype(np.uint8)).save(f"{out_prefix}-{width}.jpg", quality=84, optimize=True, progressive=True)
