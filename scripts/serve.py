"""Serve only the static site files on the Cloud preview port."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import unquote, urlsplit

root=Path(__file__).resolve().parents[1]

class Site(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        path=unquote(urlsplit(path).path).lstrip('/') or 'index.html'
        target=(root/path).resolve()
        if (target.parent in (root/'assets',root/'data') or target in
                [root/'index.html',root/'style.css',root/'app.js']) and target.is_file():
            return str(target)
        return str(root/'_not_found_')

    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        super().end_headers()

if __name__=='__main__':
    ThreadingHTTPServer(('0.0.0.0',3000),Site).serve_forever()
