"""Run after build against local Pages: python tests/e2e_city_guides.py [port]."""
import sys
from playwright.sync_api import expect, sync_playwright

origin = f'http://127.0.0.1:{int(sys.argv[1]) if len(sys.argv) > 1 else 8788}'
coordinates = {
    'Sydney': '33.8678° S, 151.2073° E',
    'Miami': '25.7743° N, 80.1937° W',
    'New York': '40.7143° N, 74.0060° W',
    'London': '51.5085° N, 0.1257° W',
    'Tokyo': '35.6895° N, 139.6917° E',
    'Los Angeles': '34.0522° N, 118.2437° W',
    'Paris': '48.8534° N, 2.3488° E',
    'Singapore': '1.2897° N, 103.8501° E',
    'Barcelona': '41.3888° N, 2.1590° E',
    'Dubai': '25.0772° N, 55.3093° E',
}


def check_coordinates(page, expected):
    lead = page.locator('.city-guide header .mys-mono-lead')
    expect(lead).to_be_visible()
    actual = lead.inner_text().split(' · ')[-1]
    assert actual == expected, (page.url, actual, expected)


with sync_playwright() as p:
    browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    # Check the prerendered HTML before client-side rendering can replace it.
    static = browser.new_page(java_script_enabled=False)
    static.route('https://**/*', lambda route: route.abort())
    for city, expected in coordinates.items():
        slug = city.lower().replace(' ', '-')
        assert static.goto(f'{origin}/cities/{slug}/').status == 200
        check_coordinates(static, expected)
    static.close()
    errors = []
    for width in [390, 1440]:
        page = browser.new_page(viewport={'width': width, 'height': 900})
        page.route('https://**/*', lambda route: route.abort())
        page.on('pageerror', lambda error: errors.append(str(error)))
        for city, expected in coordinates.items():
            slug = city.lower().replace(' ', '-')
            assert page.goto(f'{origin}/cities/{slug}/').status == 200
            expect(page.locator('table tbody tr')).to_have_count(3)
            check_coordinates(page, expected)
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
