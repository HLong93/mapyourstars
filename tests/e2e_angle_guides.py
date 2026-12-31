"""After building, run against local Pages: python tests/e2e_angle_guides.py [port]."""
import sys

from playwright.sync_api import expect, sync_playwright


ORIGIN = f'http://127.0.0.1:{int(sys.argv[1]) if len(sys.argv) > 1 else 8788}'
GUIDES = [('Venus', 'DSC'), ('Jupiter', 'ASC'), ('Sun', 'MC'), ('Saturn', 'IC'), ('Pluto', 'MC')]


SCENARIOS = [
    ('/astrocartography-for-career/', 'Sun', 'MC'),
    ('/astrocartography-vs-relocation-chart/', 'Moon', 'IC'),
    ('/astrocartography-for-travel/', 'Venus', 'ASC'),
    ('/best-cities-for-jupiter-line/', 'Jupiter', 'ASC'),
    ('/astrocartography-for-education/', 'Mercury', 'MC'),
]


def check_filter(page, planet, angles):
    expect(page.locator('[aria-label="Map projection"] [aria-pressed="true"]')).to_have_text('3D')
    page.locator('.rail-layers-btn').click()
    grid = page.locator('.layers-disclosure-btn').filter(has_text='Planets & Angles')
    if grid.get_attribute('aria-expanded') == 'false':
        grid.click()
    expect(page.locator('.hud-planet-chip[aria-pressed="true"]')).to_have_text([planet])
    expect(page.locator('.hud-angle-chip[aria-pressed="true"]')).to_have_text(angles)
    page.locator('.rail-layers-btn').click()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1440, 'height': 960})
    page.set_default_timeout(30000)
    expect.set_options(timeout=30000)
    page.route('https://**/*', lambda route: route.abort())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    for width in [390, 1440]:
        static = browser.new_page(java_script_enabled=False, viewport={'width': width, 'height': 900})
        static.route('https://**/*', lambda route: route.abort())
        for path, planet, angle in SCENARIOS:
            assert static.goto(ORIGIN + path).status == 200
            expect(static.locator('h1')).to_have_count(1)
            expect(static.locator('table')).to_be_visible()
            expect(static.locator('.mys-mono-btn-primary')).to_have_attribute('href', f'/?planet={planet}&angle={angle}')
            assert static.evaluate('document.documentElement.scrollWidth <= innerWidth')
        static.close()
    angles = [(f'/lines/{p.lower()}-{a.lower()}/', p, a) for p, a in GUIDES]
    for path, planet, angle in SCENARIOS + angles:
        target = f'/?planet={planet}&angle={angle}'
        page.goto(ORIGIN + target)
        check_filter(page, planet, [angle])
        page.locator('[title="2D World Atlas"]').click()
        page.evaluate('window.sameDocument = true')
        page.locator('.topbar__nav a[href="/lines/"]').click()
        page.locator(f'a[href="{path}"]').click()
        expect(page.locator(f'main a[href="{target}"]')).to_be_visible()
        if path.startswith('/lines/'):
            expect(page.get_by_role('heading', level=1, name=f'{planet} {angle}')).to_be_visible()
        expect(page.locator('link[rel=canonical]')).to_have_attribute('href', 'https://mapyourstars.com' + path)
        page.locator(f'a[href="{target}"]').click()
        expect(page).to_have_url(ORIGIN + target)
        check_filter(page, planet, [angle])
        assert page.evaluate('window.sameDocument'), 'SPA links must not reload the document'
        page.go_back()
        expect(page).to_have_url(ORIGIN + path)
        expect(page.locator('article table')).to_be_visible()
        assert page.evaluate('window.sameDocument')
        print(path, 'direct + in-app 2D to 3D + back OK')
    for suffix in ['', '&angle=invalid']:
        page.goto(ORIGIN + '/?planet=Venus' + suffix)
        check_filter(page, 'Venus', ['MC', 'IC', 'ASC', 'DSC'])
    assert not errors, errors
    browser.close()
    print('Legacy and invalid angles OK')
