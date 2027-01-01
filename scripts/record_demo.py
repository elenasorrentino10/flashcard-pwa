"""Record docs/type-mode.gif: three real answers in Type mode ("Scrivi"), driven in a browser.

The app is served from src/ exactly as it ships. Math.random is replaced by a seeded
generator (seed 42), so the card order, and therefore the GIF, is the same on every run.
What is typed follows fixed rules, not hand-picked cards:
  1. the answer with "to " in front       -> accepted (the check ignores "to" before verbs)
  2. the second alternative, if any        -> accepted (either form of "a / b" is fine)
  3. the particle swapped for another one  -> not accepted, the card goes back to review

    pip install playwright pillow      # uses the Chrome already installed (channel="chrome")
    python scripts/record_demo.py
"""
import functools
import http.server
import io
import threading
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "type-mode.gif"
DECK = "Inglese: phrasal verbs comuni"
SEEDED_RANDOM = """
(() => { let s = 42; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0;
  let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; localStorage.clear(); })();
"""


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT / "src"))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def typed_answer(rule: int, answer: str) -> str:
    forms = [a.strip() for a in answer.split("/")]
    if rule == 0:
        return "to " + forms[0]
    if rule == 1:
        return forms[1] if len(forms) > 1 else forms[0].upper()
    words = forms[0].split()
    words[-1] = "in" if words[-1] != "in" else "out"
    return " ".join(words)


def main() -> None:
    httpd = serve()
    frames: list[tuple[Image.Image, int]] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        page = browser.new_page(viewport={"width": 640, "height": 560}, device_scale_factor=1.5)
        page.add_init_script(SEEDED_RANDOM)
        page.goto(f"http://127.0.0.1:{httpd.server_port}/index.html")
        page.locator(".deck-main", has_text=DECK).click()
        page.locator("[data-key=mode][data-value=write]").click()

        def snap(ms: int) -> None:
            frames.append((Image.open(io.BytesIO(page.screenshot())).convert("RGB"), ms))

        for rule in range(3):
            page.wait_for_selector("#inp")
            page.wait_for_timeout(300)
            snap(900)
            answer = page.locator(".face.b .big").inner_text()
            text = typed_answer(rule, answer)
            for i in range(1, len(text) + 1):
                page.locator("#inp").fill(text[:i])
                snap(70)
            page.keyboard.press("Enter")
            for _ in range(4):  # the card flips in 0.45 s
                page.wait_for_timeout(120)
                snap(120)
            snap(2200)
            page.keyboard.press("2" if rule < 2 else "1")
        browser.close()
    httpd.shutdown()

    size = (frames[0][0].width // 2 * 2 // 3 * 2, frames[0][0].height // 2 * 2 // 3 * 2)
    imgs = [f.resize(size, Image.LANCZOS).quantize(colors=96, method=Image.Quantize.MEDIANCUT) for f, _ in frames]
    imgs[0].save(OUT, save_all=True, append_images=imgs[1:], duration=[d for _, d in frames], loop=0,
                 optimize=True, disposal=1)
    print(f"wrote {OUT} ({len(imgs)} frames, {OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
