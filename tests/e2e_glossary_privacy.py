"""Local Pages dev only. Requires Playwright Chromium, WebKit and Firefox.
python tests/e2e_glossary_privacy.py [http://127.0.0.1:8986] [--tls]
--tls additionally requires openssl for a temporary, untrusted loopback certificate.
"""
import json
import ssl
import subprocess
import sys
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlsplit
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

TLS = '--tls' in sys.argv[1:]
SCHEME = 'https' if TLS else 'http'
BASE = next((arg for arg in sys.argv[1:] if arg != '--tls'), 'http://127.0.0.1:8986').rstrip('/')
assert urlsplit(BASE).hostname in ('localhost', '127.0.0.1')
CARD = '/embed/line-glossary/'
TOOL = '/widgets/line-glossary/'
OUT = Path('test-results/glossary')


class Fixture(BaseHTTPRequestHandler):
    """Real local HTTP, not browser routing. Record only header presence, never values."""
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path == '/article':
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(self.server.article.encode())
        elif self.path == CARD:
            self.server.received.append(('Cookie' in self.headers, 'Referer' in self.headers))
            self.send_response(200)
            for key, value in self.server.card_headers:
                self.send_header(key, value)
            self.end_headers()
            self.wfile.write(self.server.card)
        else:
            self.send_error(404)


def fixture_tls():
    if not TLS:
        return None
    with TemporaryDirectory() as tmp:
        cert, key = Path(tmp) / 'cert.pem', Path(tmp) / 'key.pem'
        subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
                        '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1',
                        '-keyout', str(key), '-out', str(cert)], check=True, stderr=subprocess.PIPE)
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(cert, key)
        return ctx


@contextmanager
def fixture_server(tls):
    with ThreadingHTTPServer(('127.0.0.1', 0), Fixture) as server:
        if tls:
            server.socket = tls.wrap_socket(server.socket, server_side=True)
        server.received = []
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield server
        finally:
            server.shutdown()


def check_preview(engine):
    # Exercise the real Pages functions with a pre-existing, synthetic site session.
    with engine.new_context(viewport={'width': 320, 'height': 844}) as context:
        context.add_cookies([{'name': 'fixture', 'value': 'synthetic', 'url': BASE, 'sameSite': 'Lax', 'httpOnly': True}])
        before = context.cookies()
        assert len(before) == 1
        page = context.new_page()
        page.goto(BASE + '/privacy/')
        requests = []
        page.on('request', lambda req: requests.append(req) if req.resource_type == 'document' else None)
        page.goto(BASE + TOOL)
        frame = page.frame_locator('iframe')
        expect(frame.locator('#planet')).to_be_visible()
        history = page.evaluate('history.length')
        code = page.locator('#code').input_value()
        assert code.startswith('<iframe src="https://mapyourstars.com' + CARD + '"')
        assert 'credentialless' in code and 'sandbox="allow-scripts"' in code
        for theme in ('dark', 'light', 'auto'):
            page.locator('#theme').select_option(theme)
            expect(frame.locator('html')).to_have_attribute('data-theme', theme)
        page.locator('#attribution').select_option('off')
        expect(frame.locator('#credit')).to_be_hidden()
        page.locator('#attribution').select_option('text')
        expect(frame.locator('#credit')).to_be_visible()
        assert page.locator('#code').input_value() == code
        assert [r.url for r in requests] == [BASE + TOOL, BASE + CARD]
        for req in requests:
            response = req.response()
            assert response.status == 200 and 'set-cookie' not in response.all_headers()
        assert context.cookies() == before
        assert page.evaluate('history.length') == history
        page.go_back(timeout=8000)
        expect(page).to_have_url(BASE + '/privacy/')
        print(engine.browser_type.name, 'Pages: no new frame loads, history entries or cookie changes on customization')
        return code


def check(engine, origin, article, receiver, seeded, width):
    context = engine.new_context(viewport={'width': width, 'height': 844}, ignore_https_errors=TLS)
    if seeded:
        context.add_cookies([{'name': '__Host-fixture' if TLS else 'fixture', 'value': 'synthetic',
                              'url': origin + '/', 'sameSite': 'Lax', 'httpOnly': True, 'secure': TLS}])
    before = context.cookies(origin + CARD)
    assert len(before) == int(seeded)
    receiver.received.clear()
    page = context.new_page()
    requests = []
    page.on('request', lambda req: requests.append(req.url))
    page.goto(article)
    frame = page.frame_locator('iframe')
    expect(frame.locator('#line')).to_have_text('Venus · Midheaven')
    assert frame.locator('body').evaluate("window.origin === 'null'")
    assert len(receiver.received) == 1
    cookie, referrer = receiver.received[0]
    assert not referrer and (seeded or not cookie)
    supported = page.evaluate("'credentialless' in HTMLIFrameElement.prototype")
    if supported:
        assert not cookie, 'credentialless did not suppress existing cookies'
    lines = set()
    for planet in range(10):
        frame.locator('#planet').select_option(index=planet)
        for angle in range(4):
            frame.locator('#angle').select_option(index=angle)
            text, fits = frame.locator('#reading').evaluate('''e => [e.innerText,
                document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight]''')
            assert fits, (width, planet, angle)
            lines.add(text)
    assert len(lines) == 40
    frame.locator('#reset').click()
    expect(frame.locator('#line')).to_have_text('Venus · Midheaven')
    assert requests == [article, origin + CARD], requests
    assert context.cookies() == before
    context.close()
    return dict(engine=engine.browser_type.name, version=engine.version, width=width, scheme=SCHEME,
                host=urlsplit(article).hostname, seeded=seeded, credentialless=supported,
                initialCookie=cookie, referrer=referrer, pairs=len(lines), additionalRequests=len(requests)-2)


tls = fixture_tls()
with sync_playwright() as pw, fixture_server(tls) as host, fixture_server(tls) as receiver:
    # Serve the built card and its actual security headers on a recording loopback port.
    with urlopen(BASE + CARD) as card:
        assert 'Set-Cookie' not in card.headers
        receiver.card = card.read()
        receiver.card_headers = [(k, v) for k, v in card.headers.items()
                                 if k.lower() not in ('transfer-encoding', 'connection', 'date', 'server')]
    origin = f'{SCHEME}://127.0.0.1:{receiver.server_port}'
    results = []
    for browser_type in (pw.chromium, pw.webkit, pw.firefox):
        with browser_type.launch() as browser:
            code = check_preview(browser)
            host.article = '<!doctype html><body style="margin:0">' + code.replace('https://mapyourstars.com', origin)
            for name, width in [('localhost', 320), ('127.0.0.1', 390)]:
                for seeded in (False, True):
                    result = check(browser, origin, f'{SCHEME}://{name}:{host.server_port}/article', receiver, seeded, width)
                    results.append(result)
                    print(result)
    OUT.mkdir(exist_ok=True, parents=True)
    (OUT / f'cookie-matrix-{SCHEME}.json').write_text(json.dumps(results, indent=2), encoding='utf-8')
