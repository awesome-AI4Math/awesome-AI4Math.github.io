"""Usage: python tools/build_previews.py [--url http://localhost:5173/] [--ffmpeg PATH] [--cover-only]

Redraws the images and videos in the hero's directory band:
  assets/previews/paper-cover.webp      page 1 of assets/ai4math.pdf
  assets/previews/map-tour-{theme}.mp4  a short tour of the paper map, light and dark
  assets/previews/map-{theme}.webp      the tour's first frame, its poster

The tours need the development server (npm run dev), ffmpeg and Playwright
for Python with Microsoft Edge or Chrome:
  python -m pip install pymupdf pillow playwright
Run it after rebuilding the PDF or data/map.json. The tour frames come from
the browser's DevTools screencast, timed by their own timestamps.
"""
import asyncio
import base64
import io
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import pymupdf
from PIL import Image

root = Path(__file__).resolve().parents[1]
out = root / "assets" / "previews"
out.mkdir(parents=True, exist_ok=True)
arg = lambda name, default=None: sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default
url = arg("--url", "http://localhost:5173/").rstrip("/")
ffmpeg = arg("--ffmpeg") or shutil.which("ffmpeg")

# The cover: page 1, 340 px wide, shown at up to 112 CSS pixels.
page = pymupdf.open(root / "assets" / "ai4math.pdf")[0]
cover = Image.open(io.BytesIO(page.get_pixmap(dpi=110).tobytes("png"))).convert("RGB")
cover = cover.resize((340, round(cover.height * 340 / cover.width)), Image.LANCZOS)
cover.save(out / "paper-cover.webp", "WEBP", quality=86, method=6)
print("paper-cover.webp", cover.size)
if "--cover-only" in sys.argv:
    sys.exit()
if not ffmpeg:
    sys.exit("ffmpeg not found: install it or pass --ffmpeg PATH")

from playwright.async_api import async_playwright  # noqa: E402

nodes = json.loads((root / "data" / "map.json").read_text(encoding="utf-8"))["nodes"]
TARGET = "hubert2025alphaproof"

# Headless browsers draw no pointer, so the tour brings its own, with a ring
# for each click.
CURSOR = """
(() => {
  const add = () => {
    if (document.getElementById('tour-cursor')) return
    const c = document.createElement('div')
    c.id = 'tour-cursor'
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M4 2.5v18.2l4.6-4.4 3 6.6 3.3-1.5-3-6.5h6.4Z" fill="#fff" stroke="#16163a" stroke-width="1.6" stroke-linejoin="round"/></svg>'
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);filter:drop-shadow(0 2px 3px rgba(0,0,30,.35))'
    const ring = document.createElement('div')
    ring.style.cssText = 'position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2px solid #8a7cf0;z-index:2147483646;pointer-events:none;opacity:0'
    document.documentElement.append(c, ring)
    addEventListener('mousemove', e => { c.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 3}px)` }, true)
    addEventListener('mousedown', e => {
      ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px'
      ring.animate([{ opacity: .9, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 500, easing: 'ease-out' })
    }, true)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add()
})()
"""


async def record(theme, frames_dir):
    """Tour the expanded map: hover and zoom into AlphaProof, open it, follow
    a paper cited with it, close the pane and return to the overview."""
    async with async_playwright() as p:
        for channel in ("msedge", "chrome", None):
            try:
                browser = await (p.chromium.launch(channel=channel) if channel else p.chromium.launch())
                break
            except Exception:  # noqa: BLE001
                continue
        ctx = await browser.new_context(viewport={"width": 1000, "height": 625}, device_scale_factor=2,
                                        color_scheme=theme, reduced_motion="no-preference")
        await ctx.add_init_script(f"try{{localStorage.setItem('ai4math-theme','{theme}')}}catch(e){{}}")
        await ctx.add_init_script(CURSOR)
        tab = await ctx.new_page()
        await tab.goto(url + "/map/", wait_until="networkidle")
        await tab.wait_for_timeout(1200)
        await tab.click("#large")
        await tab.mouse.move(930, 600)
        await tab.wait_for_timeout(900)
        r = await tab.evaluate("(() => { const b = document.querySelector('#network').getBoundingClientRect(); return {x:b.left, y:b.top, w:b.width, h:b.height} })()")
        # The map's fit view, as map.js computes it for a landscape canvas.
        base = min(r["w"] / 1160, r["h"] / 570)
        vx, vy = r["w"] / 2 - 580 * base, r["h"] / 2 - 285 * base
        tx, ty = r["x"] + nodes[TARGET]["x"] * base + vx, r["y"] + nodes[TARGET]["y"] * base + vy

        frames = []
        cdp = await ctx.new_cdp_session(tab)

        def on_frame(params):
            frames.append((params["metadata"]["timestamp"], params["data"]))
            asyncio.ensure_future(cdp.send("Page.screencastFrameAck", {"sessionId": params["sessionId"]}))
        cdp.on("Page.screencastFrame", on_frame)
        await cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92, "maxWidth": 2000, "maxHeight": 1250, "everyNthFrame": 1})

        pos = [930.0, 600.0]

        async def glide(x, y, ms=900):
            steps = max(12, int(ms / 16))
            sx, sy = pos
            for i in range(1, steps + 1):
                t = i / steps
                e = t * t * (3 - 2 * t)
                await tab.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e)
                await tab.wait_for_timeout(ms / steps)
            pos[:] = [x, y]

        async def click():
            await tab.mouse.down()
            await tab.mouse.up()

        async def press(selector, ms=750):
            b = await tab.locator(selector).bounding_box()
            await glide(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, ms)
            await tab.wait_for_timeout(200)
            await click()

        await tab.wait_for_timeout(900)
        await glide(tx - 60, ty - 70, 1000)
        await glide(tx, ty, 500)
        await tab.wait_for_timeout(250)
        for _ in range(14):  # zooming at the cursor keeps the paper under it
            await tab.mouse.wheel(0, -60)
            await tab.wait_for_timeout(45)
        await tab.wait_for_timeout(450)
        await glide(tx + 22, ty + 16, 300)
        await glide(tx, ty, 300)
        await tab.wait_for_timeout(1300)
        await click()
        await tab.wait_for_timeout(2200)
        pill = tab.locator("#inspect .related .pill").nth(1)
        if await pill.count():
            box = await tab.locator("#inspect").bounding_box()
            await glide(box["x"] + box["width"] * .6, box["y"] + box["height"] * .55, 700)
            for _ in range(8):
                await tab.mouse.wheel(0, 70)
                await tab.wait_for_timeout(60)
            await tab.wait_for_timeout(500)
            await pill.scroll_into_view_if_needed()
            await tab.wait_for_timeout(300)
            b = await pill.bounding_box()
            await glide(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, 800)
            await tab.wait_for_timeout(250)
            await click()
            await tab.wait_for_timeout(2400)
        await press("#dismiss", 700)
        await tab.wait_for_timeout(500)
        await press("#fit", 800)
        await tab.wait_for_timeout(600)
        await glide(930, 600, 900)
        await tab.wait_for_timeout(700)
        await cdp.send("Page.stopScreencast")
        await tab.wait_for_timeout(200)
        await browser.close()

    t0 = frames[0][0]
    lines = []
    for i, (stamp, data) in enumerate(frames):
        (frames_dir / f"f{i:05d}.jpg").write_bytes(base64.b64decode(data))
        nxt = frames[i + 1][0] if i + 1 < len(frames) else stamp + .5
        lines.append(f"file 'f{i:05d}.jpg'\nduration {max(nxt - stamp, 1 / 120):.5f}")
    lines.append(f"file 'f{len(frames) - 1:05d}.jpg'")
    (frames_dir / "list.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return len(frames), frames[-1][0] - t0


for theme in ("light", "dark"):
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        count, seconds = asyncio.run(record(theme, tmp))
        video = out / f"map-tour-{theme}.mp4"
        subprocess.run([ffmpeg, "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(tmp / "list.txt"),
                        "-vf", "fps=30,scale=800:500:flags=lanczos,format=yuv420p",
                        "-c:v", "libx264", "-preset", "veryslow", "-crf", "30", "-tune", "animation",
                        "-movflags", "+faststart", "-an", str(video)], check=True)
        poster = Image.open(tmp / "f00000.jpg").convert("RGB").resize((800, 500), Image.LANCZOS)
        poster.save(out / f"map-{theme}.webp", "WEBP", quality=82, method=6)
        print(f"map-tour-{theme}.mp4: {count} frames, {seconds:.1f} s, {video.stat().st_size // 1024} KB")
