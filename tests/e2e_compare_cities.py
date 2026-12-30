"""Run after npm run build: python tests/e2e_compare_cities.py [screenshot-directory]."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
from subprocess import check_output
import sys
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'


class LocalSite(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        # Run the site's real plan reader without bindings, credentials or a payment provider.
        if self.path == '/api/pay/plan':
            payload = check_output(['node', '--input-type=module', '-e', """
                import {payment} from './billing/payment.mjs';
                const r = await payment(new Request('http://127.0.0.1/api/pay/plan'), {});
                if (!r.ok) throw Error('local plan reader unavailable');
                process.stdout.write(await r.text());
            """], cwd=ROOT)
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(payload)
            return
        super().do_GET()


def audit(browser, base, width, height, screenshots):
    page = browser.new_page(viewport={'width': width, 'height': height}, timezone_id='Asia/Tokyo')
    page.set_default_timeout(7000)
    issues = []
    page.on('pageerror', lambda _: issues.append('page error'))
    page.on('console', lambda msg: issues.append('console error') if msg.type == 'error' else None)
    page.on('requestfailed', lambda _: issues.append('failed request'))
    page.on('response', lambda r: issues.append(r.status) if r.status >= 400 else None)

    def inspect(req):
        url = urlsplit(req.url)
        font_asset = (url.hostname, req.resource_type) in {('fonts.googleapis.com', 'stylesheet'), ('fonts.gstatic.com', 'font')}
        if (not req.url.startswith(base + '/') and not font_asset) or req.method != 'GET' or req.post_data:
            issues.append('unexpected origin or body')
        if req.resource_type in ('xhr', 'fetch') and (url.path != '/api/pay/plan' or url.query):
            issues.append('unexpected API call')
        if any(marker in req.url for marker in ['2024-11-03', '2024-03-10', '01%3A30', 'PrivateTest']):
            issues.append('form data in URL')

    page.on('request', inspect)
    page.goto(base + '/compare-cities/', wait_until='networkidle')
    loc = page.locator
    click = lambda name: page.get_by_role('button', name=name, exact=True).click()
    scores = lambda: loc('.cc-bar b').all_inner_texts()

    def check_layout():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not page.evaluate('''[...document.querySelectorAll('.cc table, .cc-form, .cc-output')]
            .some(e => e.scrollWidth > e.clientWidth + 1)''')

    def capture(name):
        check_layout()
        if screenshots:
            page.screenshot(path=screenshots / f'{name}-{width}.png', animations='disabled')

    assert loc('h1').count() == 1 and loc('.cc-faq summary').count() == 6
    assert loc('.cc-output h2').inner_text().lower().startswith('fictional sample')
    assert loc('#cc-A option').count() == 292 and loc('#cc-B option').count() == 292
    initial = scores()
    assert initial == ['76', '43', '65', '42', '45', '57', '32', '62']
    capture('comparison')
    click('Try a sample')
    assert scores() == initial
    loc('.cc-output').scroll_into_view_if_needed()
    page.evaluate("document.querySelector('.cc-output').scrollIntoView({block:'start'})")
    capture('sample')
    loc('.cc-scores button').first.click()
    assert loc('.cc-sources').is_visible()
    page.evaluate("document.querySelector('.cc-output').scrollIntoView({block:'start'})")
    capture('sources')
    loc('.cc-output details summary').first.click()
    loc('.cc-output details tbody tr').last.wait_for()
    assert loc('.cc-output details tbody tr').count() == 48
    check_layout()
    loc('.cc-share summary').click()
    assert loc('.cc-share .mono').inner_text() == 'https://mapyourstars.com/compare-cities/'
    loc('.cc-share input').check()
    preview = loc('.cc-share .mono').inner_text()
    assert 'Lisbon' in preview and 'Career: 76 / 43' in preview and 'New York' not in preview
    click('Swap cities')
    assert scores() == [initial[i ^ 1] for i in range(8)]
    assert not loc('.cc-share input').is_checked()
    loc('#cc-A').select_option('lisbon')
    assert not scores() and 'different places' in loc('.cc-form [role=alert]').inner_text()
    loc('#cc-A').select_option('san-miguel-de-allende')
    loc('#cc-B').select_option('zanzibar')
    check_layout()
    loc('#cc-A').select_option('victoria')
    loc('#cc-B').select_option('victoria-sc')
    assert len(scores()) == 8
    loc('#cc-A').select_option('other')
    loc('.field').filter(has=loc('#cc-extra-A-birthplace')).get_by_text('Enter coordinates').click()
    loc('#cc-extra-A-m-name').fill('PrivateTest')
    loc('#cc-extra-A-m-lat').fill('91')
    loc('#cc-extra-A-m-lon').fill('180')
    click('Apply coordinates')
    assert loc('.manual-coords-error').is_visible() and not scores()
    loc('#cc-extra-A-m-lat').fill('0')
    click('Apply coordinates')
    assert len(scores()) == 8
    loc('.cc-share summary').click()
    assert not loc('.cc-share input').count() and 'PrivateTest' not in loc('.cc-share').inner_text()
    loc('#cc-B').select_option('other')
    loc('.field').filter(has=loc('#cc-extra-B-birthplace')).get_by_text('Enter coordinates').click()
    loc('#cc-extra-B-m-lat').fill('0')
    loc('#cc-extra-B-m-lon').fill('-180')
    click('Apply coordinates')
    assert not scores() and 'different places' in loc('.cc-form [role=alert]').inner_text()
    loc('#cc-B').select_option('other')
    loc('#cc-extra-B-birthplace').fill('Sydney')
    loc('#cc-extra-B-listbox [role=option]').filter(has_text='Australia/Sydney').first.click()
    loc('#cc-B:focus').wait_for()
    assert len(scores()) == 8
    click('Clear my data')
    assert not scores() and not loc('#cc-birthplace').input_value()
    click('Compare cities')
    assert 'birth date' in loc('#cc-error').inner_text()
    loc('.cc input[type=date]').fill('2024-03-10')
    loc('.cc input[type=time]').fill('02:30')
    loc('#cc-birthplace').fill('New York')
    loc('#cc-listbox [role=option]').filter(has_text='America/New_York').first.click()
    click('Compare cities')
    assert 'skipped' in loc('#cc-error').inner_text() and not scores()
    loc('.cc input[type=date]').fill('2024-11-03')
    loc('.cc input[type=time]').fill('01:30')
    click('Compare cities')
    assert not scores() and '05:30 UTC' in loc('.cc fieldset').inner_text() and '06:30 UTC' in loc('.cc fieldset').inner_text()
    loc('.cc input[type=radio]').first.check()
    click('Compare cities')
    earlier = loc('.cc-distances').inner_text()
    loc('.cc input[type=radio]').last.check()
    assert not scores()
    click('Compare cities')
    assert loc('.cc-distances').inner_text() != earlier
    loc('#cc-A').select_option('berlin')
    loc('#cc-B').select_option('austin')
    assert len(scores()) == 8 and loc('.cc-city strong').all_inner_texts() == ['Berlin', 'Austin']
    loc('#cc-birthplace').fill('Sydney')
    assert not scores()
    loc('#cc-listbox [role=option]').first.wait_for()
    loc('#cc-birthplace').press('Enter')
    assert loc('.cc-zone').inner_text() == 'Australia/Sydney'
    loc('.cc input[type=date]').fill('1964-02-29')
    loc('.cc input[type=time]').fill('00:00')
    click('Compare cities')
    assert 'Before 1970' in loc('.cc-output').inner_text()
    click('Clear my data')
    assert not scores() and not loc('.cc input[type=date]').input_value() and not loc('.cc input[type=time]').input_value()
    assert page.url == base + '/compare-cities/'
    assert not page.evaluate('''/2024-03-10|2024-11-03|1964-02-29|PrivateTest/.test(JSON.stringify([localStorage,sessionStorage,history.state]))''')
    assert loc('.cc-links a').first.get_attribute('href') == '/?intent=fresh-start'
    assert loc('.cc-links a').last.get_attribute('href') == '/sample-report/'
    page.evaluate("localStorage.setItem('mapyourstars_globe_style_v4', 'atelier')")
    page.reload(wait_until='networkidle')
    assert loc('html').get_attribute('data-theme') == 'parchment' and scores() == initial
    page.evaluate("document.querySelector('.cc-offer').scrollIntoView({block:'center'})")
    capture('offer')
    assert not issues, issues
    page.close()
    print(f'{width}x{height}: form, swap, distances, privacy, DST, both themes, layout and console passed')


def audit_consent(browser, base):
    # Match the analytics origin guard, but intercept every request before it leaves Chromium.
    origin = 'https://mapyourstars.com'
    for choice in [None, 'no', 'yes']:
        page = browser.new_page(service_workers='block')
        events, unexpected = [], []

        def intercept(route):
            req = route.request
            url = urlsplit(req.url)
            if url.hostname == 'fonts.googleapis.com':
                return route.fulfill(content_type='text/css', body='')
            if req.url == origin + '/api/_site/events' and req.method == 'POST':
                events.append(req.post_data_json)
                return route.fulfill(status=204)
            if req.url.startswith(origin + '/') and req.method == 'GET' and (
                url.path.startswith('/assets/') or url.path in ['/compare-cities/', '/api/pay/plan', '/clarity-consent.js']
            ):
                return route.fulfill(response=page.request.get(base + url.path))
            unexpected.append(url.hostname)
            route.abort()

        page.route('**/*', intercept)
        if choice:
            page.add_init_script(f"localStorage.setItem('analytics-choice-v2', '{choice}')")
        page.goto(origin + '/compare-cities/?utm_source=discard', wait_until='networkidle')
        page.get_by_role('button', name='Try a sample').click()
        page.locator('.cc input[type=date]').fill('2000-02-29')
        page.get_by_role('button', name='Compare cities', exact=True).click()
        page.locator('.cc-output h2').filter(has_text='Your comparison').wait_for()
        page.wait_for_load_state('networkidle')
        assert not unexpected, unexpected
        expected = ['page_view', 'task_start', 'task_complete'] if choice == 'yes' else []
        assert [event['name'] for event in events] == expected
        assert all(
            event['path'] == '/compare-cities'
            and event['sid'] == ''
            and set(event['props'].keys()) == {'site_version_id'}
            and bool(re.fullmatch(r'ver_[a-zA-Z0-9_.-]{1,76}', str(event['props']['site_version_id'])))
            for event in events
        ), events
        assert not page.evaluate('Boolean(window.clarity || window.gtag || window.plausible)')
        page.close()
    print('Intercepted local origin: no vendor scripts; first-party events only on explicit opt-in')


def main():
    screenshots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if screenshots:
        screenshots.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(LocalSite, directory=DIST)) as server, sync_playwright() as p:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = p.chromium.launch()
        base = f'http://127.0.0.1:{server.server_port}'
        print('Chromium', browser.version)
        try:
            for width, height in [(1440, 900), (390, 844)]:
                audit(browser, base, width, height, screenshots)
            audit_consent(browser, base)
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    main()
