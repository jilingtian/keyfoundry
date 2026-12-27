#!/usr/bin/env python3
"""把 4:3 窗口截图排版成 App Store 要求的 16:10 (2560x1600)。"""
from PIL import Image, ImageDraw, ImageFilter
import sys, os, stat

W, H = 2560, 1600
SHOT_H = 1300
RADIUS = 26
OUT_DIR = os.path.expanduser("~/workspace/claude/typing-tutor/docs/appstore/screenshots")

def gradient(size, top, bottom):
    img = Image.new("RGB", size, top)
    d = ImageDraw.Draw(img)
    for y in range(size[1]):
        t = y / max(size[1] - 1, 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        d.line([(0, y), (size[0], y)], fill=c)
    return img

def rounded(img, radius):
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, img.size[0] - 1, img.size[1] - 1], radius=radius, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out

def compose(src, dst):
    shot = Image.open(src).convert("RGB")
    w = int(shot.width * SHOT_H / shot.height)
    shot = shot.resize((w, SHOT_H), Image.LANCZOS)
    canvas = gradient((W, H), (246, 243, 236), (232, 227, 215)).convert("RGBA")

    # 阴影
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    x = (W - w) // 2
    y = (H - SHOT_H) // 2
    ImageDraw.Draw(shadow).rounded_rectangle(
        [x + 6, y + 22, x + w + 6, y + SHOT_H + 22], radius=RADIUS, fill=(40, 33, 20, 90)
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(28))
    canvas = Image.alpha_composite(canvas, shadow)

    box = rounded(shot, RADIUS)
    canvas.paste(box, (x, y), box)
    os.makedirs(OUT_DIR, exist_ok=True)
    canvas.convert("RGB").save(dst, "PNG", optimize=True)
    print(dst, Image.open(dst).size)

pairs = [
    ("/tmp/kf-1-home.png", f"{OUT_DIR}/01-home.png"),
    ("/tmp/kf-2-practice.png", f"{OUT_DIR}/02-practice.png"),
    ("/tmp/kf-3-progress.png", f"{OUT_DIR}/03-progress.png"),
    ("/tmp/kf-4-cn.png", f"{OUT_DIR}/04-chinese.png"),
]
for s, d in pairs:
    # /tmp 是共享目录：只接受本人拥有的普通文件，拒绝符号链接，
    # 避免把他人放置的图片喂给 PIL 解码器。
    if os.path.exists(s):
        st = os.lstat(s)
        if not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid():
            sys.exit(f"refusing to read {s}: not a regular file owned by you")
        compose(s, d)
