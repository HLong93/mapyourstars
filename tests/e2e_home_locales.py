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


def check_navigation(browser, origin, width, height, shots):
    mobile = width < 768
    ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=mobile,
                              has_touch=mobile, locale='es-MX', reduced_motion='reduce')
    ctx.route('https://**/*', lambda route: route.abort())
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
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
    page.locator('.language-hint button').press('Enter')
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
    args = parser.parse_args()
    assert urlsplit(args.origin).hostname in ('localhost', '127.0.0.1')
    with sync_playwright() as engine:
        browser = engine.chromium.launch(args=['--enable-unsafe-swiftshader'])
        check_static(browser, args.origin)
        for size in [(1440, 900), (390, 844)]:
            check_navigation(browser, args.origin, *size, args.shots)
        browser.close()
