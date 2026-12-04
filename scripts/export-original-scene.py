"""Drive the browser's native SVG/canvas exporter. No raster editing in Python.

Start Vite first; run python3 scripts/export-original-scene.py.
Requires the existing local Playwright installation.
"""
import base64
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

destination = Path(__file__).resolve().parents[1] / 'public/assets/original-scene/v2'
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page()
    page.goto('http://127.0.0.1:5173/', wait_until='domcontentloaded')
    result = page.evaluate("async () => (await import('/scripts/original-scene-export.ts')).exportOriginalScene()")
    for name, encoded in result['files'].items():
        file = destination / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(base64.b64decode(encoded))
    for name in ['manifest', 'validation']:
        (destination / f'{name}.json').write_text(json.dumps(result[name], ensure_ascii=False, indent=2) + '\n')
    # A source import lets Vite refresh registration metadata with the new PNGs.
    (Path(__file__).resolve().parents[1] / 'src/world/originalSceneManifest.generated.json').write_text(json.dumps(result['manifest'], ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(result['validation'], ensure_ascii=False, indent=2))
    browser.close()
