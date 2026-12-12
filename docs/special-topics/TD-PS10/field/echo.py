"""给第 15 页的 k6 检查提供一个本机只读端点。"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/read":
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", "5")
        self.end_headers()
        self.wfile.write(b"ready")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        print(f"export PS10_READ_URL=http://127.0.0.1:{server.server_port}/read", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
