"""After npm run build and wrangler pages dev dist --port 8986:
python tests/e2e_line_glossary.py [http://127.0.0.1:8986]   (Python Playwright + Chromium)
"""
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8986').rstrip('/')
assert urlsplit(BASE).hostname in ('localhost', '127.0.0.1')
SITE = 'https://mapyourstars.com'
WIDGET = '/embed/line-glossary/'
GENERATOR = '/widgets/line-glossary/'
OUT = Path('test-results/glossary')
OUT.mkdir(exist_ok=True, parents=True)
navigation = []


def check_source(request):
    sitemap = ElementTree.fromstring(request.get(BASE + '/sitemap.xml').body())
    urls = [x.text for x in sitemap.findall('.//{*}loc')]
    assert len(urls) == len(set(urls)) == 36 and not any('/embed/' in u or '/widgets/' in u for u in urls)
    assert SITE + '/methodology/' in urls
    for url in urls:
        response = request.get(BASE + urlsplit(url).path, max_redirects=0)
        assert response.status == 200, (url, response.status)
        html = response.text()
        assert len(re.findall(r'<h1\b', html, re.I)) == 1, url
        assert re.findall(r'<link rel="canonical" href="([^"]+)"', html) == [url], url
        schemas = [json.loads(x) for x in re.findall(r'<script[^>]+type="application/ld\+json"[^>]*>(.*?)</script>', html, re.S)]
        assert schemas, url
        if url.endswith('/methodology/'):
            assert [s['url'] for s in schemas if s['@type'] == 'AboutPage'] == [url]
    for path in [WIDGET, GENERATOR]:
        clean = request.get(BASE + path, max_redirects=0)
        assert clean.status == 200 and 'set-cookie' not in clean.headers
        html = clean.text()
        fixture = {'Cookie': 'fixture=synthetic', 'Authorization': 'Bearer fixture'}
        for method in ('GET', 'HEAD'):
            seeded = request.fetch(BASE + path + '?probe=1', method=method, headers=fixture, max_redirects=0)
            assert seeded.status == 200 and 'set-cookie' not in seeded.headers
            assert seeded.headers['content-security-policy'] == clean.headers['content-security-policy']
            assert seeded.body() == (clean.body() if method == 'GET' else b'')
        assert 'rel="canonical"' not in html and 'application/ld+json' not in html
        assert len(re.findall(r'<h1\b', html, re.I)) == 1 and 'id="root"' not in html
        probe = request.post(BASE + path)
        assert probe.status == 405 and probe.headers.get('allow') == 'GET, HEAD', path
    for path in ['/no-page-here/', '/lines/missing', '/embed/not-a-glossary/', '/widgets/missing/',
                 '/methodology/missing/', '/assets/missing.js']:
        response = request.get(BASE + path)
        assert response.status == 404 and 'id="root"' not in response.text(), path
        assert 'frame-ancestors *' not in response.headers.get('content-security-policy', '')
    print('36 canonical source pages, unique H1, JSON-LD, methodology AboutPage, 6 real 404s')


def activate(link, width):
    if width == 320:
        link.press('Enter')
    elif width == 390:
        link.tap()
    else:
        link.click()


def open_document(page, width, name, path, heading, status=200):
    # SSR uses a div. Wait for the live React click handler on main before activating.
    link = page.locator('main.editorial-page-wrap').get_by_role('link', name=name, exact=True)
    expect(link).to_have_attribute('href', path)
    link.scroll_into_view_if_needed()
    if path in (WIDGET, GENERATOR):
        page.screenshot(path=OUT / f'{path.split("/")[1]}-entry-{width}.png')
    source = urlsplit(page.url).path
    with page.expect_response(lambda r: r.url == BASE + path and r.request.is_navigation_request()
                              and r.frame == page.main_frame, timeout=8000) as document:
        activate(link, width)
    assert document.value.status == status
    expect(page).to_have_url(BASE + path)
    expect(page.locator('h1')).to_have_text(heading)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    navigation.append(dict(width=width, action={320: 'Enter', 390: 'tap', 1440: 'click'}[width],
                           source=source, link=name, document=urlsplit(document.value.url).path,
                           status=document.value.status, heading=page.locator('h1').inner_text()))
    return document.value


def check_navigation(page, width):
    source = BASE + '/methodology/'
    page.goto(source)
    main = page.locator('main.editorial-page-wrap')
    index = main.get_by_role('link', name='full index of 48 lines', exact=True)
    # Observe React's decision after the root handler but suppress actual tab opens/downloads.
    assert index.evaluate('''link => {
        const native = (init = {}, attrs = {}) => {
            const a = link.cloneNode(true);
            for (const [name, value] of Object.entries(attrs)) a.setAttribute(name, value);
            link.after(a);
            let unhandled;
            document.addEventListener('click', e => {
                unhandled = !e.defaultPrevented;
                e.preventDefault();
            }, {once: true});
            a.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true, ...init}));
            a.remove();
            return unhandled;
        };
        return ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'].every(k => native({[k]: true})) &&
            native({button: 1}) && native({}, {download: ''}) && native({}, {target: '_blank'}) &&
            native({}, {href: '/lines/#angles'});
    }''')
    # The atlas control must stay in the same document.
    index.evaluate('() => { window.originalDocument = document; }')
    activate(index, width)
    expect(page).to_have_url(BASE + '/lines/')
    expect(main.get_by_role('heading', name=re.compile('^All 48 astrocartography lines'))).to_be_visible()
    assert page.evaluate('window.originalDocument === document')
    page.go_back()
    index.evaluate("a => a.setAttribute('href', '/lines/?from=guide?tab=all')")
    activate(index, width)
    expect(page).to_have_url(BASE + '/lines/?from=guide?tab=all')
    assert page.evaluate('window.originalDocument === document')
    page.go_back()
    for name, path, heading in [
        ('planet line glossary', WIDGET, 'Planet line glossary'),
        ('privacy policy', '/privacy/', 'Privacy policy'),
        ('Privacy', '/privacy/', 'Privacy policy'),
        ('Terms & refunds', '/terms/', 'Terms and refunds'),
    ]:
        expect(page).to_have_url(source)
        open_document(page, width, name, path, heading)
        if path == WIDGET:
            expect(page.locator('#planet')).to_be_visible()
        page.screenshot(path=OUT / f'{path.split("/")[1]}-{width}.png')
        assert page.reload().status == 200
        expect(page.locator('h1')).to_have_text(heading)
        page.go_back()
    # Exercise a genuinely unregistered target, not just a list of exceptions.
    index.evaluate("a => a.setAttribute('href', '/lines/missing/')")
    open_document(page, width, 'full index of 48 lines', '/lines/missing/', 'Page not found', 404)
    print(f'{width}px: live methodology links, reload/back, same-document index and native 404')


def copy_and_paste(page):
    page.locator('#copy').click()
    expect(page.locator('#status')).to_contain_text('Copied.')
    page.evaluate("document.body.appendChild(document.createElement('textarea')).id = 'paste-test'")
    paste = page.locator('#paste-test')
    paste.press('ControlOrMeta+v')
    value = paste.input_value()
    paste.evaluate('e => e.remove()')
    assert value == page.locator('#code').input_value()
    return value


def check_generator(page, width):
    response = page.goto(BASE + WIDGET)
    assert response.status == 200 and 'set-cookie' not in response.headers
    assert response.headers['x-robots-tag'] == 'noindex, nofollow'
    csp = response.headers['content-security-policy']
    assert "connect-src 'none'" in csp and 'frame-ancestors *' in csp and 'unsafe-inline' not in csp
    assert 'sandbox allow-scripts;' in csp and 'clipboard-write=()' in response.headers['permissions-policy']
    assert page.evaluate("window.origin === 'null'")
    expect(page.locator('#line')).to_have_text('Venus · Midheaven')
    expect(page.locator('a', has_text='mapyourstars.com')).to_have_attribute('href', SITE + '/')
    page.locator(f'a[href="{GENERATOR}"]').click()
    expect(page).to_have_url(BASE + GENERATOR)
    page.goto(BASE + '/lines/')
    expect(page.locator('main.editorial-page-wrap h1')).to_contain_text('All 48 astrocartography lines')
    # The atlas may already have saved display preferences. The tool must not change them.
    snapshot = 'JSON.stringify([localStorage, sessionStorage])'
    before = page.evaluate(snapshot)
    generator = open_document(page, width, 'Embed the planet line glossary', GENERATOR, 'Embed a planet line glossary')
    headers = generator.headers
    assert "frame-ancestors 'none'" in headers['content-security-policy']
    assert 'clipboard-write=(self)' in headers['permissions-policy'] and 'set-cookie' not in headers
    assert headers['x-robots-tag'] == 'noindex, follow'
    preview = page.frame_locator('#preview iframe')
    expect(preview.locator('#line')).to_have_text('Venus · Midheaven')
    expect(preview.locator('a, #copy')).to_have_count(0)
    expect(page.locator('#copy')).to_be_visible()
    expect(page.locator('#copy')).to_have_attribute('aria-describedby', 'loading-note')
    expect(page.locator('#loading-note')).to_contain_text('may send existing MapYourStars cookies')
    expect(page.locator('#source a')).to_have_attribute('href', SITE + '/')
    assert page.evaluate(snapshot) == before
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.screenshot(path=OUT / f'generator-{width}.png', full_page=True)
    code = copy_and_paste(page)
    page.locator('#preview iframe').scroll_into_view_if_needed()
    page.screenshot(path=OUT / f'copied-{width}.png', full_page=True)
    assert f'src="{SITE}{WIDGET}"' in code and '<a ' not in code
    assert 'sandbox="allow-scripts"' in code and 'credentialless' in code
    page.locator('#width').select_option('320')
    expect(page.locator('#status')).to_be_empty()
    page.locator('#theme').select_option('dark')
    expect(preview.locator('html')).to_have_attribute('data-theme', 'dark')
    page.locator('#height').select_option('512')
    assert 'height="512"' in page.locator('#code').input_value()
    assert page.locator('iframe').bounding_box()['height'] == 512
    page.locator('#height').select_option('416')
    page.locator('#attribution').select_option('off')
    expect(preview.locator('#credit')).to_be_hidden()
    plain = copy_and_paste(page)
    assert 'credit=off' in plain and '<a ' not in plain
    page.locator('#attribution').select_option('linked')
    linked = copy_and_paste(page)
    assert '#theme=dark&amp;credit=off' in linked and 'width="320"' in linked
    assert linked.count('<a ') == 1 and 'rel="nofollow noopener noreferrer"' in linked
    page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: undefined})")
    page.locator('#copy').click()
    expect(page.locator('#status')).to_contain_text('Ctrl/Cmd+C')
    assert page.locator('#code').evaluate('e => e.selectionStart === 0 && e.selectionEnd === e.value.length')
    page.locator('#preview iframe').scroll_into_view_if_needed()
    page.screenshot(path=OUT / f'fallback-{width}.png', full_page=True)
    assert page.evaluate(snapshot) == before
    assert page.reload().status == 200
    expect(page.locator('#copy')).to_be_visible()
    page.go_back()
    expect(page).to_have_url(BASE + '/lines/')
    expect(page.locator('main.editorial-page-wrap h1')).to_contain_text('All 48 astrocartography lines')
    return code, plain, linked


def check_frame(page, snippet, width, credit='text'):
    # A different origin serves the publisher HTML. Only the widget URL is localized.
    host = 'http://publisher.test/'
    markup = snippet.replace(SITE + WIDGET, BASE + WIDGET)
    page.route(host, lambda route: route.fulfill(content_type='text/html', body=(
        f'<!doctype html><body style="margin:0;max-width:{width}px">{markup}</body>'
    )), times=1)
    requests = []
    def record(request):
        requests.append(request)
    page.on('request', record)
    page.goto(host)
    frame = page.frame_locator('iframe')
    expect(frame.locator('#planet')).to_be_visible()
    expect(frame.locator('#install, a')).to_have_count(0)
    assert frame.locator('body').evaluate("window.origin === 'null'")
    assert frame.locator('#credit').is_visible() == (credit == 'text')
    expect(page.locator('a')).to_have_count(1 if credit == 'linked' else 0)
    if credit == 'linked':
        expect(page.locator('a')).to_have_attribute('href', SITE + '/')
        expect(frame.locator('html')).to_have_attribute('data-theme', 'dark')
    assert page.locator('iframe').bounding_box()['width'] == width
    frame.locator('#planet').press('Home')
    seen = set()
    for i in range(10):
        if i:
            frame.locator('#planet').press('ArrowDown')
        frame.locator('#angle').press('Home')
        for j in range(4):
            if j:
                frame.locator('#angle').press('ArrowDown')
            title, meaning, prompt, overflow, height = frame.locator('#reading').evaluate('''e => [
                e.querySelector('#line').textContent, e.querySelector('#meaning').textContent,
                e.querySelector('#prompt').textContent, document.documentElement.scrollWidth > innerWidth,
                document.documentElement.scrollHeight
            ]''')
            assert 0 < len(meaning) <= 150 and 0 < len(prompt) <= 100 and not overflow, title
            if width >= 320:
                assert height == 416, (title, height)
            seen.add((meaning, prompt))
            if title == 'Saturn · Imum Coeli':
                assert 'family duties' in meaning and 'Venus' not in meaning
                page.locator('iframe').screenshot(path=OUT / f'saturn-{width}-{credit}.png')
    assert len(seen) == 40
    frame.locator('#angle').evaluate('''e => {
        e.add(new Option('Unknown', 'unknown')); e.value = 'unknown'; e.dispatchEvent(new Event('change', {bubbles:true}));
    }''')
    expect(frame.locator('#line')).to_have_text('Meaning unavailable. Choose another line.')
    expect(frame.locator('#meaning')).to_be_empty()
    frame.locator('#reset').press('Enter')
    expect(frame.locator('#line')).to_have_text('Venus · Midheaven')
    page.remove_listener('request', record)
    assert len(requests) == 2, [r.url for r in requests]
    headers = requests[-1].all_headers()
    assert 'cookie' not in headers and 'referer' not in headers
    assert 'set-cookie' not in requests[-1].response().all_headers()
    print(f'{width}px frame: 40 keyboard pairs + reset; only host and frame, no cookie/referrer')


def check_fallbacks(browser):
    context = browser.new_context(java_script_enabled=False, viewport={'width': 320, 'height': 416})
    page = context.new_page()
    page.goto(BASE + WIDGET)
    expect(page.locator('#meaning')).to_contain_text('creative visibility')
    assert 'Enable JavaScript' in page.locator('body').inner_text()
    expect(page.locator('#reset')).to_be_hidden()
    expect(page.locator('a')).to_have_count(0)
    context.close()

    # A CMS dropping the sandbox attribute must not grant same-origin access.
    context = browser.new_context()
    page = context.new_page()
    page.goto(BASE + GENERATOR)
    expect(page.frame_locator('iframe').locator('#planet')).to_be_visible()
    assert not page.evaluate('localStorage.length + sessionStorage.length')
    page.route(BASE + '/test-article/', lambda route: route.fulfill(content_type='text/html', body=(
        f'<iframe src="{WIDGET}#theme=dark&theme=light&credit=off&credit=off"></iframe>'
    )))
    page.goto(BASE + '/test-article/')
    card = page.frame_locator('iframe')
    expect(card.locator('#credit')).to_be_visible()
    expect(card.locator('html')).to_have_attribute('data-theme', 'auto')
    assert page.locator('iframe').evaluate('e => e.contentDocument === null')
    assert card.locator('body').evaluate("window.origin === 'null'")
    context.close()
    print('No-JS fallback, duplicate fragment defaults and response sandbox without iframe attributes')


def check_atlas(page, width):
    page.goto(BASE + '/methodology/')
    expect(page.locator('.editorial-page-wrap .mys-method')).to_be_visible()
    expect(page.locator('h1')).to_have_count(1)
    expect(page.locator('link[rel=canonical]')).to_have_attribute('href', SITE + '/methodology/')
    assert any(s.get('@type') == 'AboutPage' for s in map(json.loads, page.locator('script[type="application/ld+json"]').all_text_contents()))
    page.screenshot(path=OUT / f'methodology-{width}.png')
    page.locator('.mys-method summary').click()
    expect(page.locator('.mys-method table')).to_have_count(2)
    assert page.locator('.mys-method').evaluate('e => e.scrollWidth <= e.clientWidth')
    page.locator('.mys-method table').first.scroll_into_view_if_needed()
    page.screenshot(path=OUT / f'weights-{width}.png')
    page.goto(BASE + '/')
    globe = page.locator('[aria-label="Interactive 3D Celestial Astrocartography Earth"] canvas')
    globe.wait_for(state='visible', timeout=20000)
    assert globe.evaluate('c => c.width > 0 && c.height > 0 && !c.getContext("webgl2").isContextLost()')
    page.screenshot(path=OUT / f'globe-{width}.png')
    print(f'{width}px: generator, clipboard + fallback, live AboutPage, tables, WebGL2 canvas')


with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    print('Chromium', browser.version)
    check_source(browser.new_context().request)
    check_fallbacks(browser)
    for width, height in [(1440, 900), (390, 844), (320, 844)]:
        context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=width == 390,
                                      color_scheme='dark' if width == 1440 else 'light')
        context.grant_permissions(['clipboard-write'], origin=BASE)
        context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE + '/') else r.abort())
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        check_navigation(page, width)
        default, plain, linked = check_generator(page, width)
        assert not context.cookies()
        context.add_cookies([{'name': 'fixture', 'value': 'synthetic', 'url': BASE, 'sameSite': 'Lax'}])
        check_frame(page, default, min(480, width))
        if width == 390:
            check_frame(page, plain, 320, credit='off')
            check_frame(page, linked, 320, credit='linked')
            check_frame(page, default, 280)
        context.clear_cookies()
        check_atlas(page, width)
        assert not errors, errors
        context.close()
    browser.close()
    (OUT / 'navigation.json').write_text(json.dumps(navigation, indent=2), encoding='utf-8')
