"""After building, run against local Pages: python tests/e2e_angle_guides.py [port]."""
import sys

from playwright.sync_api import expect, sync_playwright


ORIGIN = f'http://127.0.0.1:{int(sys.argv[1]) if len(sys.argv) > 1 else 8788}'
GUIDES = [('Venus', 'DSC'), ('Jupiter', 'ASC'), ('Sun', 'MC'), ('Saturn', 'IC'), ('Pluto', 'MC')]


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
    for planet, angle in GUIDES:
        target = f'/?planet={planet}&angle={angle}'
        path = f'/lines/{planet.lower()}-{angle.lower()}/'
        page.goto(ORIGIN + target)
        check_filter(page, planet, [angle])
        page.locator('[title="2D World Atlas"]').click()
        page.evaluate('window.sameDocument = true')
        page.locator('.topbar__nav a[href="/lines/"]').click()
        page.locator(f'a[href="{path}"]').click()
        expect(page.get_by_role('heading', level=1, name=f'{planet} {angle}')).to_be_visible()
        expect(page.locator('link[rel=canonical]')).to_have_attribute('href', 'https://mapyourstars.com' + path)
        page.locator(f'a[href="{target}"]').click()
        expect(page).to_have_url(ORIGIN + target)
        check_filter(page, planet, [angle])
        assert page.evaluate('window.sameDocument'), 'SPA links must not reload the document'
        print(planet, angle, 'direct + in-app 2D to 3D OK')
    for suffix in ['', '&angle=invalid']:
        page.goto(ORIGIN + '/?planet=Venus' + suffix)
        check_filter(page, 'Venus', ['MC', 'IC', 'ASC', 'DSC'])
    assert not errors, errors
    browser.close()
    print('Legacy and invalid angles OK')
