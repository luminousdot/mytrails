"""Local render server for the exercise loops (dev only, never deployed).

Serves the repo root so the page can load three.js from node_modules, and
accepts rendered frames:  POST /frame?loop=stepdown&theme=dark&i=7  (body: PNG
data URL) -> tools/exercise-loops/out/stepdown-dark/007.png

Run from the repo root:  python3 tools/exercise-loops/serve.py   (port 3111)
"""

import base64
import http.server
import pathlib
import re
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "tools" / "exercise-loops" / "out"
SAFE = re.compile(r"^[a-z0-9-]+$")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        # Only what the page needs: no dotfiles (.env.local, .git) or listings.
        path = urllib.parse.urlparse(self.path).path
        if any(part.startswith(".") for part in path.split("/")) or path.endswith("/") and path != "/tools/exercise-loops/":
            self.send_error(404)
            return
        super().do_GET()

    def do_POST(self):
        url = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(url.query)
        loop, theme, i = q.get("loop", [""])[0], q.get("theme", [""])[0], q.get("i", [""])[0]
        if url.path != "/frame" or not (SAFE.match(loop) and SAFE.match(theme) and i.isdigit()):
            self.send_error(400)
            return
        body = self.rfile.read(int(self.headers.get("content-length", 0))).decode()
        png = base64.b64decode(body.split(",", 1)[1])
        folder = OUT / f"{loop}-{theme}"
        folder.mkdir(parents=True, exist_ok=True)
        (folder / f"{int(i):03d}.png").write_bytes(png)
        self.send_response(204)
        self.end_headers()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    http.server.ThreadingHTTPServer(("127.0.0.1", 3111), Handler).serve_forever()
