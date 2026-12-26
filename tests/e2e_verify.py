#!/usr/bin/env python3
"""
MapYourStars Full-Stack E2E & Visual QA Verification Script.
Tests production `dist/` via Vite preview across desktop (1440x900) and mobile (390x844),
verifies all 8 core user flows, zero console/page errors, zero horizontal overflow,
PNG poster export integrity (1080x1920), and captures screenshots for design review.
"""

from __future__ import annotations

import json
import os
import struct
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ARTIFACT_DIR = Path(
    os.environ.get(
        "MYS_ARTIFACT_DIR",
        r"C:\Users\86136\.gemini\antigravity\brain\4e2c5cf7-c637-40bd-ae83-efd8bb3ebbf2",
    )
)
PORT = int(os.environ.get("MYS_PREVIEW_PORT", "4173"))
BASE_URL = f"http://127.0.0.1:{PORT}"


def wait_for_server(url: str, timeout_s: float = 20.0) -> None:
    deadline = time.time() + timeout_s
    last_err = None
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2.0) as resp:
                if resp.status == 200:
                    return
        except Exception as exc:
            last_err = exc
        time.sleep(0.3)
    raise RuntimeError(f"Preview server failed to start at {url}: {last_err}")


def check_no_overflow(page, label: str) -> dict:
    metrics = page.evaluate(
        """() => ({
            innerWidth: window.innerWidth,
            docScrollWidth: document.documentElement.scrollWidth,
            bodyScrollWidth: document.body.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
        })"""
    )
    overflow = max(metrics["docScrollWidth"], metrics["bodyScrollWidth"]) - metrics["clientWidth"]
    if overflow > 1:
        raise AssertionError(f"[{label}] Horizontal overflow detected: {overflow}px ({metrics})")
    return metrics


def parse_png_dimensions(png_bytes: bytes) -> tuple[int, int]:
    if len(png_bytes) < 24 or png_bytes[:8] != b"\x89PNG\r\n\x1a\n":
        raise AssertionError("Downloaded file is not a valid PNG (bad magic header).")
    if png_bytes[12:16] != b"IHDR":
        raise AssertionError("PNG missing IHDR chunk.")
    width, height = struct.unpack(">II", png_bytes[16:24])
    return width, height


def main() -> int:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    results: dict = {"checks": {}, "screenshots": [], "warnings": []}

    # Start Vite preview serving dist/
    server_proc = subprocess.Popen(
        [
            "cmd",
            "/c",
            f"npx vite preview --host 127.0.0.1 --port {PORT} --strictPort",
        ],
        cwd=str(PROJECT_ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

    try:
        wait_for_server(BASE_URL)
        results["checks"]["preview_server"] = f"OK ({BASE_URL})"

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)

            # ================================================================
            # PART A: DESKTOP 1440 x 900
            # ================================================================
            context = browser.new_context(
                viewport={"width": 1440, "height": 900},
                accept_downloads=True,
                device_scale_factor=1,
            )
            page = context.new_page()

            console_errors: list[str] = []
            page_errors: list[str] = []
            failed_local_reqs: list[str] = []

            page.on(
                "console",
                lambda msg: console_errors.append(f"{msg.type}: {msg.text}")
                if msg.type == "error"
                else None,
            )
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on(
                "requestfailed",
                lambda req: failed_local_reqs.append(f"{req.url} ({req.failure})")
                if req.url.startswith(BASE_URL)
                else None,
            )

            # --- Flow 1: Default Star Map ---
            page.goto(BASE_URL + "/", wait_until="networkidle")
            page.wait_for_timeout(1200)

            # Check canvas present and non-zero size
            canvas_box = page.locator(".atlas-map-wrap canvas").first.bounding_box()
            assert canvas_box and canvas_box["width"] >= 1200 and canvas_box["height"] >= 700, (
                f"Map canvas bounding box invalid: {canvas_box}"
            )

            # Check 3 free cities displayed unblurred + Birthplace reading
            city_entries = page.locator(".city-entry")
            assert city_entries.count() == 3, f"Expected 3 free cities, got {city_entries.count()}"
            default_cities = [
                city_entries.nth(i).locator(".city-entry__name").inner_text().strip()
                for i in range(3)
            ]
            assert all(len(c) > 0 for c in default_cities), f"Empty city names: {default_cities}"
            assert page.locator(".birthplace-band").is_visible(), "Birthplace reading not visible"

            # Verify 10 planets + 4 angles active = 40 planetary lines
            active_planets = page.locator(".planet-chip--active").count()
            active_angles = page.locator(".angle-chip--active").count()
            assert active_planets == 10 and active_angles == 4, (
                f"Expected 10 active planets x 4 angles, got {active_planets} x {active_angles}"
            )
            renderer_text = page.locator(".datum-bar").inner_text()
            check_no_overflow(page, "desktop_home")

            shot_01 = ARTIFACT_DIR / "01_desktop_home_map.png"
            page.screenshot(path=str(shot_01))
            results["screenshots"].append(str(shot_01))
            results["checks"]["flow_1_default_map"] = {
                "status": "PASS",
                "default_top3": default_cities,
                "active_lines": active_planets * active_angles,
                "datum_bar": renderer_text.replace("\n", " | "),
            }

            # Bonus: click first planetary line pill to test Line Inspector, verify, then close
            first_pill = city_entries.nth(0).locator(".line-pill").first
            first_pill.click()
            page.wait_for_selector(".line-inspector", timeout=8000)
            inspector_title = page.locator(".line-inspector__title").inner_text().strip()
            assert len(inspector_title) > 0
            page.locator('.line-inspector button[aria-label="Close line inspector"]').click()
            page.wait_for_timeout(200)
            results["checks"]["flow_1b_line_inspector"] = f"PASS ({inspector_title})"

            # --- Flow 2: Custom birthday & birthplace autocomplete (Tokyo) ---
            page.fill("#birth-date", "1992-07-14")
            page.fill("#birth-time", "09:30")
            bp_input = page.locator("#primary-birthplace")
            bp_input.click()
            bp_input.fill("")
            bp_input.type("Tokyo", delay=30)
            page.wait_for_selector('#primary-listbox [role="option"]', timeout=8000)

            options = page.locator('#primary-listbox [role="option"]')
            opt_count = options.count()
            assert opt_count > 0, "Autocomplete returned 0 options for Tokyo"
            # Pick Tokyo, JP option
            tokyo_opt = options.filter(has_text="Tokyo").filter(has_text="JP").first
            if tokyo_opt.count() == 0:
                tokyo_opt = options.first
            chosen_label = tokyo_opt.inner_text().replace("\n", " ")
            tokyo_opt.click()
            page.wait_for_timeout(400)

            utc_text = page.locator(".tz-readout__utc").inner_text()
            assert "UTC+09:00" in utc_text or "00:30 UTC" in utc_text, (
                f"Expected Asia/Tokyo UTC+09:00 conversion, got: {utc_text}"
            )
            bp_band_text = page.locator(".birthplace-band__city").inner_text()
            assert "Tokyo" in bp_band_text, f"Birthplace reading did not update to Tokyo: {bp_band_text}"
            tokyo_top3 = [
                page.locator(".city-entry").nth(i).locator(".city-entry__name").inner_text().strip()
                for i in range(3)
            ]
            assert tokyo_top3 != default_cities, (
                f"Top 3 cities did not recalculate after switching to Tokyo: {tokyo_top3}"
            )
            results["checks"]["flow_2_custom_tokyo"] = {
                "status": "PASS",
                "chosen_option": chosen_label,
                "utc_readout": utc_text,
                "tokyo_top3": tokyo_top3,
            }

            # --- Flow 3: Birth Time Sensitivity (±15m) ---
            page.locator('.ledger-tab[role="tab"]', has_text="Sensitivity").click()
            page.wait_for_timeout(250)
            # Click ±15m inside sensitivity tab to activate uncertainty bands too
            page.locator('.ledger-drawer .segmented__btn', has_text="±15m").click()
            page.wait_for_timeout(500)

            band_checkbox = page.locator('.ledger-drawer input[type="checkbox"]')
            assert band_checkbox.is_checked(), "Sensitivity bands checkbox should be active for ±15m"

            sens_rows = page.locator(".sens-table tbody tr")
            assert sens_rows.count() >= 5, f"Expected >=5 sensitivity rows, got {sens_rows.count()}"
            badges = [
                page.locator(".sens-table .stability-badge").nth(i).inner_text().strip().lower()
                for i in range(page.locator(".sens-table .stability-badge").count())
            ]
            assert all(b in ("high", "medium", "sensitive") for b in badges), (
                f"Unexpected stability badges: {badges}"
            )
            rank_cells = [
                sens_rows.nth(i).locator("td").nth(1).inner_text().strip()
                for i in range(sens_rows.count())
            ]
            assert any("–#" in r or r.startswith("#") for r in rank_cells), (
                f"Rank range format invalid: {rank_cells}"
            )
            stat_vals = [
                int(page.locator(".sensitivity-stat__val").nth(i).inner_text().strip())
                for i in range(3)
            ]
            assert sum(stat_vals) == 500, f"Sensitivity summary counts should sum to 500, got {stat_vals}"
            check_no_overflow(page, "desktop_sensitivity")

            shot_02 = ARTIFACT_DIR / "02_desktop_sensitivity.png"
            page.screenshot(path=str(shot_02))
            results["screenshots"].append(str(shot_02))
            results["checks"]["flow_3_sensitivity_15m"] = {
                "status": "PASS",
                "stat_counts_high_med_sens": stat_vals,
                "sample_rank_ranges": rank_cells[:5],
                "sample_badges": badges[:5],
            }

            # --- Flow 4: Compare two cities (5-dim diff) ---
            page.locator('.ledger-tab[role="tab"]', has_text="Compare").click()
            page.wait_for_timeout(300)

            # Filter City A -> Lisbon, City B -> New York
            filter_a = page.locator('input[aria-label="Filter options for City A"]')
            filter_a.fill("Lisbon")
            page.wait_for_timeout(150)
            page.locator("#compare-city-a").select_option(label="Lisbon, Portugal")

            filter_b = page.locator('input[aria-label="Filter options for City B"]')
            filter_b.fill("New York")
            page.wait_for_timeout(150)
            page.locator("#compare-city-b").select_option(label="New York, United States")

            page.locator('button', has_text="Frame both cities on map").click()
            page.wait_for_timeout(700)

            dim_rows = page.locator(".compare-dim-row")
            assert dim_rows.count() == 5, f"Expected 5 dimension rows, got {dim_rows.count()}"
            dim_names = [
                dim_rows.nth(i).locator(".compare-dim-row__name").inner_text().strip()
                for i in range(5)
            ]
            dim_deltas = [
                dim_rows.nth(i).locator(".compare-dim-row__delta").inner_text().strip()
                for i in range(5)
            ]
            assert dim_names == ["Career", "Love", "Wealth", "Peace", "Nomad"], (
                f"Unexpected dimensions: {dim_names}"
            )
            check_no_overflow(page, "desktop_compare")

            shot_03 = ARTIFACT_DIR / "03_desktop_compare.png"
            page.screenshot(path=str(shot_03))
            results["screenshots"].append(str(shot_03))
            results["checks"]["flow_4_compare"] = {
                "status": "PASS",
                "cities": "Lisbon vs New York",
                "deltas": dict(zip(dim_names, dim_deltas)),
            }

            # --- Flow 5: Couples mode (Partner B) ---
            page.locator(".partner-toggle-btn").click()
            page.wait_for_timeout(350)
            assert page.locator(".partner-panel").is_visible(), "Partner B panel did not expand"
            assert page.locator("#partner-date").is_visible()
            # Switch ledger to Shared Cities tab
            page.locator('.ledger-tab[role="tab"]', has_text="Shared Cities").click()
            page.wait_for_timeout(450)
            couple_splits = page.locator(".couple-split")
            assert couple_splits.count() == 3, f"Expected 3 shared couple cities, got {couple_splits.count()}"
            shared_names = [
                page.locator(".city-entry").nth(i).locator(".city-entry__name").inner_text().strip()
                for i in range(3)
            ]
            check_no_overflow(page, "desktop_couples")

            shot_04 = ARTIFACT_DIR / "04_desktop_couples.png"
            page.screenshot(path=str(shot_04))
            results["screenshots"].append(str(shot_04))
            results["checks"]["flow_5_couples_mode"] = {
                "status": "PASS",
                "shared_top3": shared_names,
            }

            # Turn couples mode back off so poster & unlock test standard personal view
            page.locator(".partner-toggle-btn").click()
            page.wait_for_timeout(300)

            # --- Flow 6: Export 9:16 Poster PNG ---
            page.locator('.topbar button', has_text="Export 9:16 poster").click()
            page.wait_for_selector(".modal-dialog--poster", timeout=4000)
            page.wait_for_timeout(500)

            poster_dims = page.evaluate(
                """() => {
                    const c = document.querySelector('.poster-preview-frame canvas');
                    return c ? { width: c.width, height: c.height } : null;
                }"""
            )
            assert poster_dims == {"width": 1080, "height": 1920}, (
                f"Expected poster canvas 1080x1920, got {poster_dims}"
            )

            shot_05 = ARTIFACT_DIR / "05_desktop_poster_modal.png"
            page.screenshot(path=str(shot_05))
            results["screenshots"].append(str(shot_05))

            with page.expect_download(timeout=10000) as dl_info:
                page.locator('.modal-dialog--poster button', has_text="Download 9:16 PNG").click()
            dl = dl_info.value
            poster_out = ARTIFACT_DIR / "05b_exported_poster_1080x1920.png"
            dl.save_as(str(poster_out))
            png_bytes = poster_out.read_bytes()
            w, h = parse_png_dimensions(png_bytes)
            assert (w, h) == (1080, 1920), f"Downloaded PNG dimensions mismatch: {w}x{h}"
            assert len(png_bytes) > 25000, f"Downloaded PNG suspiciously small: {len(png_bytes)} B"
            results["screenshots"].append(str(poster_out))
            results["checks"]["flow_6_poster_export"] = {
                "status": "PASS",
                "filename": dl.suggested_filename,
                "dimensions": f"{w}x{h}",
                "bytes": len(png_bytes),
            }

            page.locator('button[aria-label="Close poster modal"]').click()
            page.wait_for_timeout(200)

            # --- Flow 7: Unlock Modal ($14.90 / $24.90) & jump to /sample-report ---
            page.locator('.ledger-tab[role="tab"]', has_text="Top Cities").click()
            page.wait_for_timeout(200)
            unlock_btn = page.locator('.dossier-gate button', has_text="Unlock 20-city dossier")
            unlock_btn.scroll_into_view_if_needed()
            unlock_btn.click()
            page.wait_for_selector("#unlock-modal-title", timeout=3000)
            page.wait_for_timeout(250)

            unlock_text = page.locator(".modal-dialog").inner_text()
            assert "$14.90" in unlock_text and "$24.90" in unlock_text, (
                f"Unlock modal missing $14.90 or $24.90: {unlock_text}"
            )
            for forbidden in ("paddle", "lemon squeezy", "lemonsqueezy"):
                assert forbidden not in unlock_text.lower(), f"Forbidden term in unlock modal: {forbidden}"

            shot_06 = ARTIFACT_DIR / "06_desktop_unlock_modal.png"
            page.screenshot(path=str(shot_06))
            results["screenshots"].append(str(shot_06))

            # Click "View full sample report" to jump to /sample-report
            page.locator('.modal-dialog button', has_text="View full sample report").click()
            page.wait_for_url("**/sample-report", timeout=5000)
            page.wait_for_selector(".mys-rep", timeout=5000)
            page.wait_for_timeout(400)
            results["checks"]["flow_7_unlock_and_jump"] = {
                "status": "PASS",
                "prices_verified": ["$14.90", "$24.90"],
                "navigated_url": page.url,
            }

            # --- Flow 8: Traverse all 3 SEO pages ---
            # 8a: /sample-report
            rep_text = page.locator(".mys-rep").inner_text()
            assert "Amelia Earhart" in rep_text
            assert "Lisbon vs Tokyo" in rep_text
            assert "Tokyo vs New York" in rep_text
            assert "±15 minutes" in rep_text
            assert "Print / Save PDF" in rep_text
            check_no_overflow(page, "desktop_sample_report")

            shot_07a = ARTIFACT_DIR / "07_desktop_sample_report_top.png"
            page.screenshot(path=str(shot_07a))
            results["screenshots"].append(str(shot_07a))

            # Scroll to first Active Line table to inspect col 3/4 spacing specifically
            first_rep_table = page.locator(".mys-rep-table").first
            first_rep_table.scroll_into_view_if_needed()
            page.wait_for_timeout(250)
            shot_07b = ARTIFACT_DIR / "07b_desktop_sample_report_table.png"
            page.screenshot(path=str(shot_07b))
            results["screenshots"].append(str(shot_07b))

            # Also check stability verification table near bottom
            page.locator("#stability-heading").scroll_into_view_if_needed()
            page.wait_for_timeout(250)
            shot_07c = ARTIFACT_DIR / "07c_desktop_sample_report_stability.png"
            page.screenshot(path=str(shot_07c))
            results["screenshots"].append(str(shot_07c))

            # 8b: /how-to-read-astrocartography-map (via TopBar)
            page.locator('.topbar__nav a', has_text="How to Read").click()
            page.wait_for_url("**/how-to-read-astrocartography-map", timeout=5000)
            page.wait_for_selector(".mys-doc", timeout=5000)
            page.wait_for_timeout(400)
            doc_text = page.locator(".mys-doc").inner_text()
            assert "MC" in doc_text and "IC" in doc_text and "ASC" in doc_text and "DSC" in doc_text
            svg_count = page.locator(".mys-doc svg").count()
            assert svg_count >= 2, f"Expected >=2 SVG schematics on HowToReadPage, got {svg_count}"
            check_no_overflow(page, "desktop_how_to_read")

            shot_08a = ARTIFACT_DIR / "08_desktop_how_to_read_top.png"
            page.screenshot(path=str(shot_08a))
            results["screenshots"].append(str(shot_08a))

            # Scroll down to inspect SVG + tables mid-page and lower orb curve
            page.evaluate("window.scrollTo(0, 950)")
            page.wait_for_timeout(250)
            shot_08b = ARTIFACT_DIR / "08b_desktop_how_to_read_mid.png"
            page.screenshot(path=str(shot_08b))
            results["screenshots"].append(str(shot_08b))

            page.locator("#orb-heading").scroll_into_view_if_needed()
            page.wait_for_timeout(250)
            shot_08c = ARTIFACT_DIR / "08c_desktop_how_to_read_orb.png"
            page.screenshot(path=str(shot_08c))
            results["screenshots"].append(str(shot_08c))

            # 8c: /methodology (also test direct reload for SPA fallback)
            page.locator('.topbar__nav a', has_text="Methodology").click()
            page.wait_for_url("**/methodology", timeout=5000)
            page.wait_for_selector(".mys-meth", timeout=5000)
            page.wait_for_timeout(400)
            meth_text = page.locator(".mys-meth").inner_text()
            assert "astronomy-engine" in meth_text and "VSOP87" in meth_text
            assert "22,926" in meth_text
            check_no_overflow(page, "desktop_methodology")

            shot_09 = ARTIFACT_DIR / "09_desktop_methodology_top.png"
            page.screenshot(path=str(shot_09))
            results["screenshots"].append(str(shot_09))

            # Direct navigation reload test on /methodology and /how-to-read-astrocartography-map
            r1 = page.goto(BASE_URL + "/how-to-read-astrocartography-map", wait_until="networkidle")
            assert r1 and r1.status == 200, f"Direct load /how-to-read HTTP {r1.status if r1 else None}"
            page.wait_for_selector(".mys-doc", timeout=6000)
            r2 = page.goto(BASE_URL + "/methodology", wait_until="networkidle")
            assert r2 and r2.status == 200, f"Direct load /methodology HTTP {r2.status if r2 else None}"
            page.wait_for_selector(".mys-meth", timeout=6000)

            results["checks"]["flow_8_seo_pages"] = {
                "status": "PASS",
                "routes_verified": [
                    "/sample-report",
                    "/how-to-read-astrocartography-map",
                    "/methodology",
                ],
                "how_to_read_svgs": svg_count,
            }

            assert not console_errors, f"Desktop console errors: {console_errors}"
            assert not page_errors, f"Desktop page errors: {page_errors}"
            assert not failed_local_reqs, f"Desktop failed local requests: {failed_local_reqs}"
            results["checks"]["desktop_zero_errors"] = "PASS (0 console, 0 page, 0 local req failures)"

            context.close()

            # ================================================================
            # PART B: MOBILE 390 x 844
            # ================================================================
            m_context = browser.new_context(
                viewport={"width": 390, "height": 844},
                is_mobile=True,
                has_touch=True,
                device_scale_factor=2,
            )
            m_page = m_context.new_page()

            m_console_errors: list[str] = []
            m_page_errors: list[str] = []
            m_failed_local_reqs: list[str] = []

            m_page.on(
                "console",
                lambda msg: m_console_errors.append(f"{msg.type}: {msg.text}")
                if msg.type == "error"
                else None,
            )
            m_page.on("pageerror", lambda err: m_page_errors.append(str(err)))
            m_page.on(
                "requestfailed",
                lambda req: m_failed_local_reqs.append(f"{req.url} ({req.failure})")
                if req.url.startswith(BASE_URL)
                else None,
            )

            m_page.goto(BASE_URL + "/", wait_until="networkidle")
            m_page.wait_for_timeout(1200)
            check_no_overflow(m_page, "mobile_home")

            assert m_page.locator(".mobile-dock").is_visible(), "Mobile bottom dock not visible"
            shot_10 = ARTIFACT_DIR / "10_mobile_home_map.png"
            m_page.screenshot(path=str(shot_10))
            results["screenshots"].append(str(shot_10))

            # Open Atlas ledger bottom drawer
            m_page.locator(".mobile-dock__btn", has_text="Atlas ledger").click()
            m_page.wait_for_selector(".ledger-drawer", timeout=3000)
            m_page.wait_for_timeout(350)
            assert m_page.locator(".city-entry").count() == 3
            check_no_overflow(m_page, "mobile_ledger_open")

            shot_11 = ARTIFACT_DIR / "11_mobile_ledger_open.png"
            m_page.screenshot(path=str(shot_11))
            results["screenshots"].append(str(shot_11))

            # Mobile Line Inspector test: tap a line pill inside ledger -> sheet auto-closes and inspector opens above map
            m_page.locator(".city-entry").nth(0).locator(".line-pill").first.click()
            m_page.wait_for_selector(".line-inspector", timeout=8000)
            m_page.wait_for_timeout(300)
            assert not m_page.locator(".ledger-drawer").is_visible(), (
                "Mobile ledger should auto-close when inspecting a planetary line"
            )
            insp_box = m_page.locator(".line-inspector").bounding_box()
            assert insp_box and insp_box["width"] >= 300 and insp_box["height"] >= 120, (
                f"Invalid mobile line-inspector bounding box: {insp_box}"
            )
            check_no_overflow(m_page, "mobile_line_inspector")
            shot_13 = ARTIFACT_DIR / "13_mobile_line_inspector.png"
            m_page.screenshot(path=str(shot_13))
            results["screenshots"].append(str(shot_13))

            m_page.locator('.line-inspector button[aria-label="Close line inspector"]').click()
            m_page.wait_for_timeout(250)
            m_page.locator(".mobile-dock__btn", has_text="Chart controls").click()
            m_page.wait_for_selector(".control-deck", timeout=3000)
            m_page.wait_for_timeout(350)
            check_no_overflow(m_page, "mobile_controls_open")

            shot_12 = ARTIFACT_DIR / "12_mobile_controls_open.png"
            m_page.screenshot(path=str(shot_12))
            results["screenshots"].append(str(shot_12))

            # Check mobile SEO pages for 0 horizontal overflow
            for route in (
                "/how-to-read-astrocartography-map",
                "/sample-report",
                "/methodology",
            ):
                m_page.goto(BASE_URL + route, wait_until="networkidle")
                m_page.wait_for_timeout(350)
                check_no_overflow(m_page, f"mobile_{route}")

            assert not m_console_errors, f"Mobile console errors: {m_console_errors}"
            assert not m_page_errors, f"Mobile page errors: {m_page_errors}"
            assert not m_failed_local_reqs, f"Mobile failed local requests: {m_failed_local_reqs}"
            results["checks"]["mobile_390x844"] = (
                "PASS (0 console, 0 page, 0 overflow on / and 3 SEO routes)"
            )

            m_context.close()
            browser.close()

        print(json.dumps(results, indent=2, ensure_ascii=False))
        return 0
    finally:
        # Ensure preview server process tree is terminated cleanly on Windows
        try:
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(server_proc.pid)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=False,
            )
        except Exception:
            server_proc.kill()


if __name__ == "__main__":
    sys.exit(main())
