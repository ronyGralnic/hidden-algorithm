"""Hidden Algorithm · tiny local static server for the tools (og.py, build_docs.py, check.py).
Starts the site root on a free port in a background thread; no need to run http.server by hand."""
import threading, functools, http.server, socketserver, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def start():
    handler = functools.partial(_Quiet, directory=str(ROOT))
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/"
