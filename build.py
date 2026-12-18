"""Inline the offline application. No third-party build dependencies."""
from pathlib import Path
root = Path(__file__).resolve().parent
src = root / "src"
html = (src / "index.html").read_text(encoding="utf-8")
for file in ("style.css", "engine.js", "scene.js", "app.js"):
    key = "/*" + Path(file).stem.upper() + "*/"
    assert html.count(key) == 1
    html = html.replace(key, (src / file).read_text(encoding="utf-8"))
(root / "DiceTwin.html").write_text(html, encoding="utf-8")
