"""After npm run build, run wrangler pages dev dist --local --port 8788,
then python tests/e2e_home_locales.py [--origin http://127.0.0.1:8788] [--shots test-results].
Only test a local build. Do not replace the HTTP 404 check with a client error screen.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright


SITE = 'https://mapyourstars.com'
HOMES = {'en': '/', 'es': '/es/', 'de': '/de/'}
ALTERNATES = {lang: SITE + path for lang, path in {**HOMES, 'x-default': '/'}.items()}


def assert_head(page, path):
    expect(page.locator('link[rel=canonical]')).to_have_attribute('href', SITE + path)
    alternates = page.locator('link[rel=alternate][hreflang]')
    expected = ALTERNATES if path in HOMES.values() else {}
    expect(alternates).to_have_count(len(expected))
    for lang, url in expected.items():
        expect(page.locator(f'link[hreflang="{lang}"]')).to_have_attribute('href', url)


def check_static(browser, origin):
    ctx = browser.new_context(java_script_enabled=False, locale='de-AT')
    ctx.route('https://**/*', lambda route: route.abort())
    page = ctx.new_page()
    tree = ElementTree.fromstring(ctx.request.get(origin + '/sitemap.xml').body())
    paths = {urlsplit(loc.text).path for loc in tree.findall('{*}url/{*}loc')}
    assert len(paths) == 29 and set(HOMES.values()) <= paths
    links = set()
    for path in sorted(paths):
        res = page.goto(origin + path)
        assert res.status == 200 and not res.request.redirected_from, path
        assert_head(page, path)
        expect(page.locator('h1')).to_have_count(1)
        links.update(page.locator('a[href^="/"]').evaluate_all('(a) => a.map(x => x.getAttribute("href"))'))
        if path in ('/es/', '/de/'):
            expect(page.locator('html')).to_have_attribute('lang', path.strip('/'))
            schemas = [json.loads(t) for t in page.locator('script[type="application/ld+json"]').all_text_contents()]
            app, faq = schemas
            assert app['@type'] == 'SoftwareApplication' and app['url'] == SITE + path
            assert app['description'] == page.locator('meta[name=description]').get_attribute('content')
            assert faq['@type'] == 'FAQPage' and len(faq['mainEntity']) == 8
            assert [q['name'] for q in faq['mainEntity']] == page.locator('details summary').all_text_contents()
            assert [q['acceptedAnswer']['text'] for q in faq['mainEntity']] == page.locator('details p').all_text_contents()
    for target in links:
        url = urlsplit(target)
        assert not url.netloc and url.path in paths | {'/privacy/', '/terms/'}, target
        if url.fragment:
            page.goto(origin + target)
            expect(page.locator('#' + url.fragment)).to_have_count(1)
    for path in (paths | {'/terms/', '/privacy/'}) - {'/'}:
        res = ctx.request.get(origin + path.rstrip('/') + '?test=1', max_redirects=0)
        assert res.status == 308 and urljoin(origin, res.headers['location']) == origin + path + '?test=1', path
    for path in ['/es/nonexistent', '/de/missing/', '/fr/', '/assets/absent.js']:
        res = ctx.request.get(origin + path, max_redirects=0)
        assert res.status == 404 and 'id="root"' not in res.text(), path
    for path in HOMES.values():
        bodies = []
        for lang in ['en-US', 'es-MX', 'de-DE']:
            res = ctx.request.get(origin + path, headers={'Accept-Language': lang}, max_redirects=0)
            assert res.status == 200, (lang, path)
            bodies.append(res.body())
        assert len(set(bodies)) == 1, path
    print(f'No JS: {len(paths)} canonicals, {len(links)} internal targets, reciprocal head, FAQs, language headers and 404s OK')
    ctx.close()


def audit_context(ctx, live_fonts):
    ctx.route('https://**/*', lambda route: route.abort())
    if live_fonts:
        for host in ('fonts.googleapis.com', 'fonts.gstatic.com'):
            ctx.route(f'https://{host}/**', lambda route: route.continue_())
    else:
        # Use fallback fonts offline without generating errors by aborting the CSS request.
        ctx.route('https://fonts.googleapis.com/**', lambda route: route.fulfill(content_type='text/css', body=''))
    errors = []
    ctx.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    ctx.on('weberror', lambda event: errors.append(str(event.error)))

    def check_headers(event):
        if any(name.lower() in ('cookie', 'set-cookie') for name in event['headers']):
            errors.append('Unexpected Cookie/Set-Cookie header')

    def watch_headers(page):
        # Chromium's extra-info events include cookie headers hidden from response.headers.
        network = ctx.new_cdp_session(page)
        network.on('Network.requestWillBeSentExtraInfo', check_headers)
        network.on('Network.responseReceivedExtraInfo', check_headers)
        network.send('Network.enable')

    ctx.on('page', watch_headers)
    return errors


def check_dismissal(browser, origin, width, height, lang, preferred, shots, live_fonts):
    mobile = width < 768
    ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=mobile,
                              has_touch=mobile, locale=preferred, reduced_motion='reduce')
    errors = audit_context(ctx, live_fonts)
    ctx.add_init_script('''
        window.writes = [];
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
            window.writes.push(key);
            return write.call(this, key, value);
        };
        const cookie = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
        Object.defineProperty(document, 'cookie', {get: cookie.get, set(value) {
            window.writes.push('cookie');
            cookie.set.call(this, value);
        }});
    ''')
    key = 'mys_locale_bar_dismissed'
    url = origin + HOMES[lang]
    remember = '.language-hint button[aria-describedby="language-storage"]'
    reset = 'footer .home-languages button'

    def check_storage(tab, saved, writes=0):
        assert tab.evaluate('Object.entries(localStorage)') == ([[key, '1']] if saved else [])
        assert tab.evaluate('sessionStorage.length') == 0
        assert tab.evaluate('window.writes') == [key] * writes
        assert not ctx.cookies()

    def check_hidden(tab):
        # A missing hint alone could pass before hydration, or with broken JS.
        expect(tab.locator(reset)).to_be_visible()
        expect(tab.locator('.language-hint')).to_have_count(0)
        check_storage(tab, True)

    page = ctx.new_page()
    page.goto(url)
    expect(page.locator(remember)).to_be_visible()
    if live_fonts:
        page.evaluate('document.fonts.ready')
        assert page.evaluate('Array.from(document.fonts).some(font => font.status === "loaded")')
    check_storage(page, False)
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    expect(page.locator('.localized-hero .atlas-link')).to_be_in_viewport()
    if shots:
        page.screenshot(path=shots / f'hint-{lang}-{width}.png')
    if mobile:
        page.locator(remember).tap()
    else:
        page.locator(remember).press('Enter')
    expect(page.locator('.language-hint')).to_have_count(0)
    expect(page.locator('#home-title')).to_be_focused()
    check_storage(page, True, writes=1)
    page.reload()
    check_hidden(page)
    if shots:
        page.screenshot(path=shots / f'reload-{lang}-{width}.png')
    other = ctx.new_page()
    other.goto(url)
    check_hidden(other)
    page.locator(f'footer a[hreflang={preferred[:2]}]').click()
    expect(page).to_have_url(origin + HOMES[preferred[:2]])
    check_hidden(page)
    page.locator(f'header a[hreflang={lang}]').click()
    expect(page).to_have_url(url)
    check_hidden(page)
    page.locator(reset).click()
    for tab in [page, other]:
        expect(tab.locator(remember)).to_be_visible()
        check_storage(tab, False)
    other.close()
    page.goto(origin + '/')
    expect(page.locator(remember)).to_be_visible()
    check_storage(page, False)
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    page.locator(remember).click()
    check_storage(page, True, writes=1)
    page.reload()
    check_hidden(page)
    ctx.close()
    assert not errors, errors
    print(f'{width}x{height} {preferred} on /{lang}/: clean visit, single write, reload, new tab, switch, '
          'cross-tab reset, English home OK; no cookies or browser errors')


def check_blocked_storage(browser, origin, live_fonts):
    ctx = browser.new_context(locale='de-DE')
    errors = audit_context(ctx, live_fonts)
    ctx.add_init_script('''Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Storage disabled', 'SecurityError'); }
    })''')
    page = ctx.new_page()
    page.goto(origin + '/es/')
    remember = page.locator('.language-hint button[aria-describedby="language-storage"]')
    remember.click()
    expect(page.locator('.language-hint')).to_have_count(0)
    expect(page.locator('#home-title')).to_be_focused()
    page.reload()
    expect(remember).to_be_visible()
    page.locator('header a[hreflang=de]').click()
    expect(page).to_have_url(origin + '/de/')
    assert not ctx.cookies() and page.evaluate('sessionStorage.length') == 0
    ctx.close()
    assert not errors, errors
    print('Blocked localStorage: page-only close, reload and manual switching OK')


def check_navigation(browser, origin, width, height, shots, live_fonts):
    mobile = width < 768
    ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=mobile,
                              has_touch=mobile, locale='es-MX', reduced_motion='reduce')
    errors = audit_context(ctx, live_fonts)
    page = ctx.new_page()
    page.set_default_timeout(12000)

    def follow(selector, target):
        with page.expect_navigation(wait_until='load') as event:
            page.locator(selector).first.click()
        response = event.value
        assert response and response.status == 200 and not response.request.redirected_from, target
        expect(page).to_have_url(origin + target)
        if target in HOMES.values():
            assert 'referer' not in response.request.headers, target

    page.goto(origin + '/de/?utm_source=test#example')
    expect(page.locator('.language-hint a')).to_have_attribute('href', '/es/')
    expect(page).to_have_url(origin + '/de/?utm_source=test#example')
    page.get_by_role('button', name='Cerrar por ahora').press('Enter')
    assert page.evaluate('localStorage.length + sessionStorage.length') == 0
    expect(page.locator('.language-hint')).to_have_count(0)
    expect(page.locator('#home-title')).to_be_focused()
    follow('footer a[hreflang=es]', '/es/')
    for lang in ['es', 'de']:
        if lang == 'de':
            follow('header a[hreflang=de]', '/de/')
            expect(page.locator('.language-hint')).to_be_visible()
        path = HOMES[lang]
        assert_head(page, path)
        expect(page.locator('html')).to_have_attribute('lang', lang)
        expect(page.locator('header [aria-current]')).to_have_attribute('href', path)
        expect(page.locator('.localized-hero .atlas-link')).to_be_in_viewport()
        assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
        assert not page.evaluate('''() => [...document.querySelectorAll('h1,h2,h3,.home-languages a,.atlas-link')]
          .some(e => e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)''')
        if shots:
            page.screenshot(path=shots / f'{lang}-{width}.png')
        page.locator('summary').first.click()
        expect(page.locator('details p').first).to_be_visible()
        assert page.locator('canvas').count() == 0
        follow('.localized-actions a[href="/sample-report/"]', '/sample-report/')
        assert_head(page, '/sample-report/')
        page.go_back()
        expect(page).to_have_url(origin + path)
        follow('a[href="/sample-report/#personal"]', '/sample-report/#personal')
        expect(page.locator('.editorial-page-wrap #personal')).to_contain_text('$19 Personal')
        expect(page.locator('#personal')).to_be_in_viewport()
        assert_head(page, '/sample-report/')
        follow('#personal a[href="/terms/"]', '/terms/')
        expect(page.locator('h1')).to_contain_text('Terms')
        page.goto(origin + path)
        follow('.localized-hero .atlas-link', '/?intent=fresh-start')
        expect(page.locator('.arrival-form')).to_be_visible()
        page.wait_for_function('''() => [...document.querySelectorAll('canvas[data-engine]')]
          .some(c => c.width > 0 && c.height > 0 && c.getContext('webgl2')?.isContextLost() === false)''')
        assert_head(page, '/')
        expect(page.locator('.language-hint a')).to_have_attribute('href', '/es/')
        if shots and lang == 'es':
            page.screenshot(path=shots / f'globe-{width}.png')
        follow('.arrival-footer a[hreflang=es]', '/es/')
    follow('footer a[href="/privacy/"]', '/privacy/')
    expect(page.locator('h1')).to_contain_text('Privacy')
    expect(page.locator('main')).to_contain_text('Show language suggestions')
    page.goto(origin + '/')
    page.locator('.arrival-footer a[href="/lines"]').click()
    assert_head(page, '/lines/')
    page.locator('.editorial-page-wrap a[href="/lines/venus-line/"]').first.click()
    assert_head(page, '/lines/venus-line/')
    expect(page.get_by_role('heading', level=1)).to_contain_text('Venus')
    expect(page.locator('h1')).to_have_count(1)
    page.go_back()
    assert_head(page, '/lines/')
    page.locator('.topbar .brand-mark').click()
    assert_head(page, '/')
    follow('.language-hint a', '/es/')
    assert not errors, errors
    print(f'{width}x{height}: native language, report, legal, WebGL and atlas SPA navigation OK')
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--origin', default='http://127.0.0.1:8788')
    parser.add_argument('--shots', type=Path)
    parser.add_argument('--live-fonts', action='store_true', help='Allow Google Fonts on the local test pages')
    args = parser.parse_args()
    assert urlsplit(args.origin).hostname in ('localhost', '127.0.0.1')
    with sync_playwright() as engine:
        browser = engine.chromium.launch(args=['--enable-unsafe-swiftshader'])
        check_static(browser, args.origin)
        check_blocked_storage(browser, args.origin, args.live_fonts)
        for size in [(1440, 900), (390, 844)]:
            for lang, preferred in [('es', 'de-DE'), ('de', 'es-ES')]:
                check_dismissal(browser, args.origin, *size, lang, preferred, args.shots, args.live_fonts)
            check_navigation(browser, args.origin, *size, args.shots, args.live_fonts)
        browser.close()
