"""Run after build against local Pages: python tests/e2e_city_guides.py [port]."""
import sys
from playwright.sync_api import expect, sync_playwright

origin = f'http://127.0.0.1:{int(sys.argv[1]) if len(sys.argv) > 1 else 8788}'
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    errors = []
    for width in [390, 1440]:
        page = browser.new_page(viewport={'width': width, 'height': 900})
        page.route('https://**/*', lambda route: route.abort())
        page.on('pageerror', lambda error: errors.append(str(error)))
        for city in ['New York', 'London', 'Tokyo', 'Los Angeles', 'Paris',
                     'Miami', 'Singapore', 'Sydney', 'Barcelona', 'Dubai']:
            slug = city.lower().replace(' ', '-')
            assert page.goto(f'{origin}/cities/{slug}/').status == 200
            expect(page.locator('table tbody tr')).to_have_count(3)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.get_by_role('link', name=f'View {city} on the 3D globe').click()
            expect(page).to_have_url(f'{origin}/?city={slug}')
            expect(page.locator('canvas[data-engine]').first).to_be_visible(timeout=20000)
            expect(page.locator('[aria-label="Map projection"] [aria-pressed="true"]')).to_have_text('3D')
            expect(page.locator('body')).to_contain_text(city, timeout=10000)
            print(width, city, 'OK')
        page.close()
    browser.close()
    assert not errors, errors
