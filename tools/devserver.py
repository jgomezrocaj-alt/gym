# Servidor local para probar la app sin caché del navegador.
import http.server
import socketserver


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


http.server.SimpleHTTPRequestHandler.extensions_map['.js'] = 'text/javascript'
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('127.0.0.1', 8765), NoCache) as httpd:
    httpd.serve_forever()
