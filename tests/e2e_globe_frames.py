"""After npm run build, run python tests/e2e_globe_frames.py [--channel msedge].

Measure actual WebGL scene clears, not the display's refresh rate. No RAF
throttling or synthetic clock is used. The old bug is stopped at 4 renders
in a single frame so a regression cannot hang the test browser.
"""
import argparse
import functools
import http.server
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright


METER = """
(() => {
  const state = window.frameMeter = {times: [], peak: 0, stopped: false};
  const request = window.requestAnimationFrame.bind(window);
  const proto = WebGL2RenderingContext.prototype;
  const clear = proto.clear;
  let frame, calls = 0, inside = false;
  window.requestAnimationFrame = cb => request(t => {
    if (state.stopped) return;
    if (t !== frame) {
      frame = t;
      calls = 0;
    }
    inside = true;
    try { cb(t); } finally { inside = false; }
  });
  proto.clear = function(mask) {
    if (inside && (mask & this.COLOR_BUFFER_BIT) && this.canvas.isConnected) {
      state.times.push(frame);
      state.peak = Math.max(state.peak, ++calls);
      if (calls >= 4) state.stopped = true;
    }
    return clear.call(this, mask);
  };
})();
"""


class Site(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, url, width, height):
    mobile = width < 768
    ctx = browser.new_context(
        viewport={"width": width, "height": height}, reduced_motion="no-preference",
        is_mobile=mobile, has_touch=mobile, device_scale_factor=2 if mobile else 1,
    )
    try:
        page = ctx.new_page()
        page.add_init_script(METER)
        # External fonts and telemetry are unrelated to the rendering loop.
        page.route("https://**/*", lambda route: route.abort())
        # Hold the interactive CSS. The static home page must paint first.
        pending = []
        page.route("**/assets/index-*.css", lambda route: pending.append(route))
        page.goto(url, wait_until="commit")
        page.wait_for_function("performance.getEntriesByName('first-contentful-paint').length > 0", timeout=10000)
        assert page.locator(".mys-mono-page h1").is_visible(), "Home page cannot paint before the CSS arrives"
        assert len(pending) == 1
        pending.pop().continue_()
        page.locator(".arrival-form").wait_for(state="visible")
        assert page.evaluate("!!document.querySelector('link[data-app-styles]')?.sheet")
        assert not page.evaluate("""performance.getEntriesByType('resource')
            .some(entry => entry.name.includes('/assets/planetPalettes-'))"""), "Extra palette request delays globe"
        if mobile:
            # Mobile Arrival must keep Three.js and WebGL completely off the initial critical path.
            page.wait_for_timeout(800)
            assert not page.evaluate("""performance.getEntriesByType('resource')
                .some(entry => entry.name.includes('/assets/three-vendor-') || entry.name.includes('/assets/CelestialGlobe-'))"""), "Mobile Arrival eagerly loaded 3D globe chunks"
            assert not page.evaluate("performance.getEntriesByType('resource').some(r => r.name.includes('/assets/relocation-cities-'))"), "Mobile Arrival eagerly loaded relocation cities"
            assert page.evaluate("frameMeter.times.length") == 0, "Mobile Arrival ran WebGL frames before Studio entry"
        else:
            # Wait for the WebGL canvas to appear and detect software WebGL (SwiftShader/llvmpipe).
            page.locator(".globe-persistent-stage canvas").first.wait_for(state="attached", timeout=15000)
            is_sw = page.evaluate("""() => {
                const c = document.createElement('canvas');
                const gl = c.getContext('webgl2') || c.getContext('webgl');
                if (!gl) return false;
                const dbg = gl.getExtension('WEBGL_debug_renderer_info');
                const r = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : String(gl.getParameter(gl.RENDERER) || '');
                return /swiftshader|llvmpipe|software|mesa offscreen/i.test(r);
            }""")
            if is_sw:
                page.wait_for_function("frameMeter.stopped || frameMeter.times.length >= 1", polling=80, timeout=20000)
                assert not pending, "Interactive CSS requested twice"
                meter = page.evaluate("frameMeter")
                assert meter["peak"] == 1, f"Rendered {meter['peak']} times in a single display frame"
                page.wait_for_timeout(1200)
                c1 = page.evaluate("frameMeter.times.length")
                page.wait_for_timeout(800)
                c2 = page.evaluate("frameMeter.times.length")
                assert c2 == c1, f"Software WebGL did not settle idle: {c1} -> {c2}"
                rate = 0.0
            else:
                page.wait_for_function("frameMeter.stopped || frameMeter.times.length >= 40", polling=80, timeout=20000)
                assert not pending, "Interactive CSS requested twice"
                meter = page.evaluate("frameMeter")
                assert meter["peak"] == 1, f"Rendered {meter['peak']} times in a single display frame"
                times = meter["times"][-30:]
                rate = 1000 * (len(times) - 1) / (times[-1] - times[0])
                assert rate <= 33, f"Idle globe rendered at {rate:.1f} FPS"
                page.evaluate("window.scrollTo({top: document.body.scrollHeight, behavior:'instant'})")
                page.wait_for_timeout(350)
                count = page.evaluate("frameMeter.times.length")
                page.wait_for_timeout(400)
                assert page.evaluate("frameMeter.times.length") == count, "Covered globe still rendering"
                page.evaluate("window.scrollTo({top:0, behavior:'instant'})")
                page.wait_for_function("n => frameMeter.times.length > n + 5", arg=count, timeout=5000)
                assert page.evaluate("frameMeter.peak") == 1
        assert not pending, "Interactive CSS requested twice"
        # Keep the city index off the landing page until a person starts their form.
        assert not page.evaluate("performance.getEntriesByType('resource').some(r => r.name.includes('/assets/birthplaces-'))")
        assert not page.evaluate("performance.getEntriesByType('resource').some(r => r.name.includes('/assets/studio-'))")
        # Count the extra JavaScript modules needed after the first form interaction.
        studio_scripts = set()

        def record_script(request):
            url = request.url
            if "/assets/" in url and url.endswith(".js") and "/birthplaces-" not in url:
                studio_scripts.add(url)

        page.on("request", record_script)
        city_requests = []
        page.route("**/assets/birthplaces-*.js", lambda route: city_requests.append(route))
        with page.expect_request("**/assets/birthplaces-*.js", timeout=5000):
            page.locator("#arrival-birth-date").focus()
        search = page.locator("#arrival-birthplace")
        search.fill("London")
        options = page.locator("#arrival-listbox [role='option']")
        options.filter(has_text="London, England, GB").first.wait_for(timeout=4000)
        options.filter(has_text="London, Ontario, CA").first.wait_for(timeout=4000)
        assert len(city_requests) == 1
        search.fill("Coventry")
        assert not options.filter(has_text="Coventry,").count()
        city_requests.pop().continue_()
        options.filter(has_text="Coventry,").first.wait_for(timeout=10000)
        assert not city_requests
        options.filter(has_text="Coventry,").first.click()
        assert "Coventry" in search.input_value()
        # Each placeholder switches from plain text to a native control on focus.
        for field, value in (("date", "1992-05-14"), ("time", "09:30")):
            control = page.locator(f"#arrival-birth-{field}")
            control.click()
            assert control.get_attribute("type") == field
            control.fill(value)
            assert control.input_value() == value
        page.locator(".arrival-form .btn--hero").click()
        page.locator(".studio-hud").wait_for(state="attached")
        if mobile:
            page.wait_for_function("frameMeter.stopped || frameMeter.times.length >= 1", polling=80, timeout=15000)
            assert page.evaluate("frameMeter.peak") == 1
            print(f"Mobile Studio lazy-loaded {len(studio_scripts)} extra scripts, excluding the city index")
            print(f"{width}x{height}: zero Arrival WebGL, lazy Studio 3D globe and city lookup OK")
        else:
            assert 1 <= len(studio_scripts) <= 5, f"Unexpected studio request count: {sorted(studio_scripts)}"
            print(f"First chart requested {len(studio_scripts)} extra scripts, excluding the city index")
            print(f"{width}x{height}: {rate:.1f} FPS, single render, pause/resume and city lookup OK")
    finally:
        ctx.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--channel", help="Use a browser channel such as msedge or chrome")
    parser.add_argument("--dist", type=Path, default=Path(__file__).resolve().parents[1] / "dist")
    args = parser.parse_args()
    if not (args.dist / "index.html").is_file():
        parser.error("Missing dist/index.html. Run npm run build first.")
    handler = functools.partial(Site, directory=str(args.dist.resolve()))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = p.chromium.launch(channel=args.channel)
        try:
            for width, height in [(1440, 900), (390, 844)]:
                check(browser, f"http://127.0.0.1:{server.server_port}/", width, height)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
