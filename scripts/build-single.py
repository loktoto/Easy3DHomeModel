#!/usr/bin/env python3
"""Produce one dependency-free HTML file for Convika, email, and offline use.

No private Home_3D_Model data, cloud tokens, cookies, or external scripts.
"""
from pathlib import Path
import base64
import html
import re
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "index.html"
OUT = ROOT / "dist" / "easy-home-3d.html"
OUT.parent.mkdir(parents=True, exist_ok=True)

page = SOURCE.read_text("utf-8")
art = base64.b64encode((ROOT / "studio.webp").read_bytes()).decode("ascii")
page = page.replace('src="./studio.webp"', 'src="data:image/webp;base64,' + art + '"')
css = (ROOT / "style.css").read_text("utf-8")
script_names = ["cloud-config.js", "cloud.js", "i18n.js", "core.js", "renderer.js", "app.js", "ui.js"]
scripts = {name: (ROOT / name).read_text("utf-8") for name in script_names}
scripts["cloud-config.js"] = "window.Easy3DHomeCloudConfig = null;\n"
assert "</style" not in css.lower()
assert all("</script" not in code.lower() for code in scripts.values())
page = page.replace('<link rel="stylesheet" href="./style.css">', "<style>\n" + css + "\n</style>")
for name in script_names:
    page = page.replace(f'<script src="./{name}" defer></script>', "")
inline = [
    ("<script id=\"offline-core\">\n" if name == "core.js" else "<script>\n")
    + scripts[name] + "\n</script>"
    for name in script_names
]
page = page.replace("</body>", "\n".join(inline) + "\n</body>")
assert '<script src="' not in page
assert '<link rel="stylesheet"' not in page
assert len(page.encode("utf-8")) < 2_000_000
OUT.write_bytes(page.encode("utf-8"))

bundle = ROOT / "dist" / "easy-home-3d-convika.zip"
with zipfile.ZipFile(bundle, "w", zipfile.ZIP_DEFLATED) as f:
    f.writestr(zipfile.ZipInfo("index.html"), OUT.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
print("Built", OUT, OUT.stat().st_size, "bytes")
print("ZIP", bundle, bundle.stat().st_size, "bytes")
