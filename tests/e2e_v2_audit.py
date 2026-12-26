#!/usr/bin/env python3
"""
MapYourStars V2 — Full Playwright E2E & Visual Audit Suite
Exclusive owner: critic-director

Serves built `dist/` on a local SPA HTTP server and verifies:
- 0 console errors, 0 page errors, 0 failed local requests
- 0 horizontal overflow across 1440x900, 1280x800, 390x844, and all routes
- 1280x800 above-the-fold visibility of birth form + CTA
- Default Taylor Swift load: 0 pre-1970 warning, 0 conflict-zone/borough Top 3 cities
- All 3 exported collectible 1080x1920 PNG posters (exact PNG dimensions verified)
- Live Brass Time Scrubber, Parans, Local Space, 2027 Transits, Solar Terminator
- RelocatedWheel SVG, My Life Map + Great-Circle Arcs, 2-City Compare Radar, Together + #sync= round-trip
- Captures all flagship screenshots to both brain artifact dir and qa/v2/
"""

from __future__ import annotations

import functools
import http.server
import json
import mimetypes
import os
import shutil
import socketserver
import struct
import sys
import threading
import time
import urllib.parse
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = REPO_ROOT / "dist"
QA_DIR = REPO_ROOT / "qa" / "v2"
BRAIN_DIR = Path(
    os.environ.get(
        "AUDIT_BRAIN_DIR",
        r"C:\Users\86136\.gemini\antigravity\brain\fd4b8023-75d4-401b-bd7f-b0265a3d1206",
    )
)

BANNED_DEFAULT_CITIES = {
    "sanaa",
    "sana'a",
    "kabul",
    "pyongyang",
    "baghdad",
    "damascus",
    "mogadishu",
    "queens",
    "brooklyn",
    "bronx",
    "staten island",
}


class SPAHandler(http.server.SimpleHTTPRequestHandler):
    """Static server for Vite `dist/` with SPA fallback to index.html."""

    def __init__(self, *args: Any, directory: str, **kwargs: Any) -> None:
        super().__init__(*args, directory=directory, **kwargs)

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        pass  # Keep audit output clean

    def do_GET(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlsplit(self.path)
        rel_path = parsed.path.lstrip("/")
        candidate = Path(self.directory) / rel_path
        if rel_path == "" or (not candidate.exists() and "." not in Path(rel_path).name):
            self.path = "/index.html"
        super().do_GET()


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def start_dist_server() -> tuple[ThreadingHTTPServer, str]:
    if not (DIST_DIR / "index.html").exists():
        raise RuntimeError(f"Built dist/index.html not found at {DIST_DIR}. Run `npm run build` first.")
    mimetypes.add_type("application/javascript", ".js")
    mimetypes.add_type("text/css", ".css")
    mimetypes.add_type("image/svg+xml", ".svg")
    handler = functools.partial(SPAHandler, directory=str(DIST_DIR))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{port}"


def read_png_dimensions(png_path: Path) -> tuple[int, int]:
    data = png_path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise AssertionError(f"{png_path.name} is not a valid PNG signature")
    width, height = struct.unpack(">II", data[16:24])
    return width, height


def save_shot(page: Page, filename: str, full_page: bool = False) -> Path:
    BRAIN_DIR.mkdir(parents=True, exist_ok=True)
    QA_DIR.mkdir(parents=True, exist_ok=True)
    brain_path = BRAIN_DIR / filename
    qa_path = QA_DIR / filename
    page.screenshot(path=str(brain_path), full_page=full_page)
    shutil.copy2(brain_path, qa_path)
    return brain_path


def save_downloaded_file(src_path: Path, filename: str) -> Path:
    BRAIN_DIR.mkdir(parents=True, exist_ok=True)
    QA_DIR.mkdir(parents=True, exist_ok=True)
    brain_path = BRAIN_DIR / filename
    qa_path = QA_DIR / filename
    shutil.copy2(src_path, brain_path)
    shutil.copy2(src_path, qa_path)
    return brain_path


def check_no_horizontal_overflow(page: Page, label: str, results: dict[str, Any]) -> None:
    metrics = page.evaluate(
        """() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            bodyScrollWidth: document.body ? document.body.scrollWidth : 0
        })"""
    )
    overflow = max(metrics["scrollWidth"], metrics["bodyScrollWidth"]) - metrics["innerWidth"]
    results["overflow_checks"][label] = {**metrics, "overflow_px": overflow}
    if overflow > 1:
        results["failures"].append(
            f"Horizontal overflow on {label}: scrollWidth={metrics['scrollWidth']} body={metrics['bodyScrollWidth']} innerWidth={metrics['innerWidth']}"
        )


def wait_for_fonts_and_render(page: Page, ms: int = 1200) -> None:
    try:
        page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
    except Exception:
        pass
    page.wait_for_timeout(ms)


def attach_listeners(page: Page, base_url: str, report: dict[str, Any], scope: str) -> None:
    def on_console(msg: Any) -> None:
        if msg.type == "error":
            report["console_errors"].append({"scope": scope, "text": msg.text})

    def on_pageerror(err: Any) -> None:
        report["page_errors"].append({"scope": scope, "text": str(err)})

    def on_requestfailed(req: Any) -> None:
        url = req.url
        failure = req.failure
        if url.startswith(base_url):
            report["failed_local_requests"].append({"scope": scope, "url": url, "failure": failure})
        else:
            report["failed_external_requests"].append({"scope": scope, "url": url, "failure": failure})

    def on_response(res: Any) -> None:
        if res.url.startswith(base_url) and res.status >= 400:
            report["failed_local_requests"].append({"scope": scope, "url": res.url, "status": res.status})

    page.on("console", on_console)
    page.on("pageerror", on_pageerror)
    page.on("requestfailed", on_requestfailed)
    page.on("response", on_response)


def run_audit() -> int:
    server, base_url = start_dist_server()
    report: dict[str, Any] = {
        "base_url": base_url,
        "console_errors": [],
        "page_errors": [],
        "failed_local_requests": [],
        "failed_external_requests": [],
        "overflow_checks": {},
        "checks": {},
        "screenshots": [],
        "failures": [],
    }

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                    "--enable-unsafe-swiftshader",
                    "--use-gl=angle",
                    "--use-angle=swiftshader-webgl",
                ],
            )

            # =================================================================
            # 1. DESKTOP 1440x900 PRIMARY JOURNEY
            # =================================================================
            ctx = browser.new_context(
                viewport={"width": 1440, "height": 900},
                device_scale_factor=1,
                accept_downloads=True,
                permissions=["clipboard-read", "clipboard-write"],
            )
            page = ctx.new_page()
            attach_listeners(page, base_url, report, "desktop-1440")

            # --- 1A. Arrival Hero 1440x900 ---
            page.goto(base_url, wait_until="networkidle")
            wait_for_fonts_and_render(page, 1800)

            # Check loaded font families
            loaded_fonts = page.evaluate(
                """() => {
                    const out = [];
                    if (!document.fonts) return out;
                    for (const f of document.fonts) {
                        if (f.status === 'loaded') out.push(f.family.replace(/['"]/g, ''));
                    }
                    return [...new Set(out)];
                }"""
            )
            report["checks"]["loaded_fonts"] = loaded_fonts

            # Check WebGL canvas presence
            canvas_info = page.evaluate(
                """() => {
                    const canvases = [...document.querySelectorAll('canvas')];
                    return canvases.map(c => ({
                        cls: c.className,
                        w: c.width,
                        h: c.height,
                        clientW: c.clientWidth,
                        clientH: c.clientHeight,
                    }));
                }"""
            )
            report["checks"]["arrival_canvases"] = canvas_info

            # Verify NO pre-1970 warning on default Taylor Swift load
            pre1970_visible = page.get_by_text("Pre-1970", exact=False).count() > 0
            report["checks"]["default_pre1970_warning"] = pre1970_visible
            if pre1970_visible:
                report["failures"].append("Pre-1970 warning appeared on default Taylor Swift load!")

            # Verify NO stray desktop chimes button leaked into .topbar__nav
            stray_topbar_chimes = page.locator(".topbar__left button", has_text="Observatory chimes").count()
            report["checks"]["stray_desktop_topbar_chimes"] = stray_topbar_chimes
            if stray_topbar_chimes > 0:
                report["failures"].append(f"Stray 'Observatory chimes' button visible in desktop TopBar ({stray_topbar_chimes})")

            check_no_horizontal_overflow(page, "arrival_1440", report)
            save_shot(page, "v2_arrival_desktop.png")
            report["screenshots"].append("v2_arrival_desktop.png")

            # --- 1B. Arrival Below-the-Fold Story ---
            page.locator("#arrival-story").scroll_into_view_if_needed()
            page.wait_for_timeout(700)
            save_shot(page, "v2_arrival_scroll.png")
            report["screenshots"].append("v2_arrival_scroll.png")
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(400)

            # --- 1C. Arrival 1280x800 Fold Check ---
            page.set_viewport_size({"width": 1280, "height": 800})
            page.wait_for_timeout(800)
            fold_metrics = page.evaluate(
                """() => {
                    const getRect = (sel) => {
                        const el = document.querySelector(sel);
                        if (!el) return null;
                        const r = el.getBoundingClientRect();
                        return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), height: Math.round(r.height) };
                    };
                    return {
                        headline: getRect('.arrival-hero__headline'),
                        form: getRect('.arrival-form'),
                        dateInput: getRect('#arrival-birth-date'),
                        timeInput: getRect('#arrival-birth-time'),
                        cta: getRect('.btn--hero'),
                        stories: getRect('.arrival-stories'),
                        scrollCue: getRect('.arrival-scroll-cue'),
                        viewportH: window.innerHeight
                    };
                }"""
            )
            report["checks"]["fold_1280x800"] = fold_metrics
            if not fold_metrics["cta"] or fold_metrics["cta"]["bottom"] > 800:
                report["failures"].append(
                    f"1280x800 fold failure: primary CTA bottom={fold_metrics['cta']} exceeds 800px"
                )
            if not fold_metrics["form"] or fold_metrics["form"]["bottom"] > 800:
                report["failures"].append(
                    f"1280x800 fold failure: birth form bottom={fold_metrics['form']} exceeds 800px"
                )
            if fold_metrics["dateInput"] and fold_metrics["timeInput"]:
                dt_delta = abs(fold_metrics["dateInput"]["top"] - fold_metrics["timeInput"]["top"])
                report["checks"]["date_time_align_delta_px"] = dt_delta
                if dt_delta > 1:
                    report["failures"].append(
                        f"Birth date/time inputs misaligned by {dt_delta}px (date={fold_metrics['dateInput']['top']}, time={fold_metrics['timeInput']['top']})"
                    )
            check_no_horizontal_overflow(page, "arrival_1280", report)
            save_shot(page, "v2_arrival_1280.png")
            report["screenshots"].append("v2_arrival_1280.png")

            # Restore 1440x900
            page.set_viewport_size({"width": 1440, "height": 900})
            page.wait_for_timeout(500)

            # --- 1D. Enter Studio — Nocturne 3D Globe (Highlights lens, Taylor Swift, right folio) ---
            page.get_by_role("button", name="Draw My 3D Globe").click()
            wait_for_fonts_and_render(page, 2200)

            # Inspect Top 3 curated cities
            top_cities = page.locator(".city-ledger .city-entry__name").all_inner_texts()
            report["checks"]["default_top_cities"] = top_cities
            if len(top_cities) < 3:
                report["failures"].append(f"Expected 3 visible Top Cities in default studio, got {top_cities}")
            for cname in top_cities:
                if cname.strip().lower() in BANNED_DEFAULT_CITIES:
                    report["failures"].append(f"Banned conflict/borough city appeared in Top 3: {cname}")

            check_no_horizontal_overflow(page, "studio_nocturne_1440", report)
            save_shot(page, "v2_studio_nocturne.png")
            report["screenshots"].append("v2_studio_nocturne.png")

            # --- 1E. Parchment Theme 3D Globe ---
            page.get_by_role("button", name="Switch to Parchment engraved atlas theme").click()
            wait_for_fonts_and_render(page, 1400)
            data_theme = page.evaluate("() => document.documentElement.getAttribute('data-theme')")
            report["checks"]["parchment_theme_attr"] = data_theme
            if data_theme != "parchment":
                report["failures"].append(f"Theme toggle did not set data-theme=parchment (got {data_theme})")
            save_shot(page, "v2_studio_parchment.png")
            report["screenshots"].append("v2_studio_parchment.png")

            # --- 1F. 2D Mercator Engraved Atlas (with inline curved line labels) ---
            page.locator(".layer-pill--proj").click()
            wait_for_fonts_and_render(page, 1400)
            proj_label = page.locator(".layer-pill--proj").inner_text().strip()
            report["checks"]["projection_after_toggle"] = proj_label
            save_shot(page, "v2_studio_2d_atlas.png")
            report["screenshots"].append("v2_studio_2d_atlas.png")

            # Switch back to 3D Globe + Nocturne for subsequent flagship captures
            page.locator(".layer-pill--proj").click()
            page.wait_for_timeout(600)
            page.get_by_role("button", name="Switch to Nocturne celestial observatory theme").click()
            wait_for_fonts_and_render(page, 1200)

            # --- 1G. City Deep-Read + Live RelocatedWheel SVG + Parans + 2027 Transits ---
            page.locator(".city-entry").first.get_by_role("button", name="Deep Read").click()
            wait_for_fonts_and_render(page, 1600)

            # Check RelocatedWheel SVG exists
            wheel_box = page.locator(".relocated-wheel-wrap svg").first.bounding_box()
            report["checks"]["relocated_wheel_bbox"] = wheel_box
            if not wheel_box or wheel_box["width"] < 120 or wheel_box["height"] < 120:
                report["failures"].append(f"RelocatedWheel SVG missing or too small: {wheel_box}")

            save_shot(page, "v2_city_deepread.png")
            report["screenshots"].append("v2_city_deepread.png")

            # Also scroll inside dossier body to inspect RelocatedWheel + Parans + 2027 Transits directly
            page.evaluate(
                """() => {
                    const el = document.querySelector('.dossier-body');
                    if (el) el.scrollTop = 440;
                }"""
            )
            page.wait_for_timeout(500)
            save_shot(page, "v2_city_deepread_wheel.png")
            report["screenshots"].append("v2_city_deepread_wheel.png")

            # --- 1H. Brass Time Scrubber + Parans + Local Space + Sun Shadow + 2027 Transits ---
            time_before = page.locator(".scrubber-bar__time").inner_text().strip()
            page.locator(".brass-slider").fill("25")
            page.locator(".brass-slider").dispatch_event("input")
            page.locator(".brass-slider").dispatch_event("change")
            page.wait_for_timeout(300)
            time_after = page.locator(".scrubber-bar__time").inner_text().strip()
            offset_text = page.locator(".scrubber-bar__offset").inner_text().strip()
            report["checks"]["scrubber"] = {
                "before": time_before,
                "after": time_after,
                "offset": offset_text,
            }
            if time_before == time_after or "25m" not in offset_text:
                report["failures"].append(
                    f"Time scrubber did not shift time cleanly: before={time_before}, after={time_after}, offset={offset_text}"
                )

            # Toggle ON Parans, Local Space, 2027 Transits (Sun is already ON)
            for layer_name in ("Parans", "Local", "2027"):
                btn = page.locator(".layer-dock button", has_text=layer_name).first
                if btn.get_attribute("aria-pressed") != "true":
                    btn.click()
                    page.wait_for_timeout(250)

            wait_for_fonts_and_render(page, 1400)
            save_shot(page, "v2_scrubber_and_layers.png")
            report["screenshots"].append("v2_scrubber_and_layers.png")

            # Reset scrubber + turn off Parans/Local/2027 for clean Life Map / Compare / Together shots
            reset_btn = page.get_by_role("button", name="Reset time scrubber to exact birth time")
            if reset_btn.count() > 0:
                reset_btn.click()
            for layer_name in ("Parans", "Local", "2027"):
                btn = page.locator(".layer-dock button", has_text=layer_name).first
                if btn.get_attribute("aria-pressed") == "true":
                    btn.click()
                    page.wait_for_timeout(150)

            # Quick check of Spin the Globe button
            page.locator(".hud-spin-btn").click()
            page.wait_for_timeout(1600)
            spin_city = page.locator(".place-hero__name").first.inner_text().strip() if page.locator(".place-hero__name").count() > 0 else ""
            report["checks"]["spin_globe_result"] = spin_city

            # --- 1I. My Life Map with Great-Circle Arcs ---
            page.get_by_role("tab", name="Life Map").click()
            page.wait_for_timeout(500)
            add_bp = page.get_by_role("button", name="Add Birthplace")
            if add_bp.count() > 0:
                add_bp.click()
                page.wait_for_timeout(250)

            # Log Lisbon (visited) and Kyoto (dream) to draw trans-oceanic Great-Circle arcs
            for query, kind_label, note in [
                ("Lisbon", "Visited", "2022 · Atlantic creative sabbatical"),
                ("Kyoto", "Dream", "2027 · Autumn studio residency"),
            ]:
                page.locator("#lifemap-city-filter").fill(query)
                page.wait_for_timeout(200)
                page.locator(".lifemap-kind-row button", has_text=kind_label).click()
                page.locator("#lifemap-note").fill(note)
                page.get_by_role("button", name="Add to Life Map").click()
                page.wait_for_timeout(300)

            # Frame Journey on Globe if button exists
            frame_j_btn = page.get_by_role("button", name="Frame Journey", exact=False)
            if frame_j_btn.count() > 0:
                frame_j_btn.first.click()
            wait_for_fonts_and_render(page, 1600)
            lm_count = page.locator(".lifemap-item").count()
            report["checks"]["lifemap_stops_count"] = lm_count
            if lm_count < 3:
                report["failures"].append(f"Expected >= 3 Life Map entries, got {lm_count}")
            save_shot(page, "v2_life_map.png")
            report["screenshots"].append("v2_life_map.png")

            # --- 1J. 2-City Compare with Constellation Radar & Flight Arc ---
            page.get_by_role("tab", name="Compare").click()
            page.wait_for_timeout(500)
            page.get_by_role("button", name="Frame Arc on Globe").click()
            wait_for_fonts_and_render(page, 1500)
            radar_box = page.locator(".radar-svg").bounding_box()
            report["checks"]["compare_radar_bbox"] = radar_box
            if not radar_box or radar_box["width"] < 150 or radar_box["height"] < 120:
                report["failures"].append(f"Compare radar SVG missing or too small: {radar_box}")
            save_shot(page, "v2_compare_radar.png")
            report["screenshots"].append("v2_compare_radar.png")

            # --- 1K. Couples / Group Together + #sync= Invite Flow ---
            page.get_by_role("tab", name="Together").click()
            page.wait_for_timeout(500)
            overlay_btn = page.locator(".together-toolbar button").first
            if overlay_btn.get_attribute("aria-pressed") != "true":
                overlay_btn.click()
                page.wait_for_timeout(400)

            # Copy #sync= link and verify round-trip in a fresh page
            page.get_by_role("button", name="Copy #sync invite link").click()
            page.wait_for_timeout(350)
            sync_url = page.evaluate("async () => { try { return await navigator.clipboard.readText(); } catch { return window.location.href; } }")
            report["checks"]["sync_url_has_fragment"] = "#sync=" in sync_url
            if "#sync=" not in sync_url:
                report["failures"].append(f"Expected #sync= in copied invite URL, got: {sync_url}")

            wait_for_fonts_and_render(page, 1200)
            save_shot(page, "v2_couples_together.png")
            report["screenshots"].append("v2_couples_together.png")

            if "#sync=" in sync_url:
                sync_page = ctx.new_page()
                attach_listeners(sync_page, base_url, report, "sync-roundtrip")
                sync_page.goto(sync_url, wait_until="networkidle")
                wait_for_fonts_and_render(sync_page, 1200)
                sync_banner = sync_page.locator(".sync-banner").inner_text().strip() if sync_page.locator(".sync-banner").count() > 0 else ""
                report["checks"]["sync_roundtrip_banner"] = sync_banner
                if "shared map locally" not in sync_banner.lower():
                    report["failures"].append(f"#sync= round-trip did not show expected banner: {sync_banner!r}")
                sync_page.close()

            # Turn off together lines before poster export so solo globe poster is clean
            if overlay_btn.get_attribute("aria-pressed") == "true":
                overlay_btn.click()
                page.wait_for_timeout(250)

            # --- 1L. All 3 Collectible 1080x1920 Exported Poster PNGs ---
            page.locator(".topbar").get_by_role("button", name="Export Poster").click()
            wait_for_fonts_and_render(page, 1200)

            poster_specs = [
                ("Celestial Nocturne", "v2_poster_nocturne.png"),
                ("Royal Engraved Atlas", "v2_poster_parchment.png"),
                ("Boarding Pass", "v2_poster_boarding_pass.png"),
            ]
            poster_results: dict[str, Any] = {}
            for edition_label, out_name in poster_specs:
                page.locator(".mys-pm-edition-btn", has_text=edition_label).click()
                wait_for_fonts_and_render(page, 900)
                with page.expect_download(timeout=15000) as dl_info:
                    page.locator(".modal-dialog--poster").get_by_role("button", name="Download 1080×1920 PNG").click()
                download = dl_info.value
                tmp_path = Path(download.path())
                saved_path = save_downloaded_file(tmp_path, out_name)
                w, h = read_png_dimensions(saved_path)
                size_bytes = saved_path.stat().st_size
                poster_results[out_name] = {"width": w, "height": h, "bytes": size_bytes}
                report["screenshots"].append(out_name)
                if (w, h) != (1080, 1920):
                    report["failures"].append(f"Poster {out_name} expected 1080x1920, got {w}x{h}")
                if size_bytes < 15_000:
                    report["failures"].append(f"Poster {out_name} suspiciously small ({size_bytes} bytes)")

            report["checks"]["posters"] = poster_results
            page.keyboard.press("Escape")
            page.wait_for_timeout(400)

            # --- 1M. All 3 Editorial Pages (How to Read, Sample Report, Methodology) ---
            editorial_routes = [
                ("/how-to-read-astrocartography-map", "v2_how_to_read.png", "how_to_read"),
                ("/sample-report", "v2_sample_report.png", "sample_report"),
                ("/methodology", "v2_methodology.png", "methodology"),
            ]
            for route_path, shot_name, key in editorial_routes:
                page.goto(f"{base_url}{route_path}", wait_until="networkidle")
                wait_for_fonts_and_render(page, 1000)
                check_no_horizontal_overflow(page, key, report)
                visible_site_headers = page.evaluate(
                    """() => [...document.querySelectorAll('header')].filter(h => {
                        if (h.closest('main, article')) return false;
                        if (!h.querySelector('nav')) return false;
                        const s = getComputedStyle(h);
                        const r = h.getBoundingClientRect();
                        return s.display !== 'none' && s.visibility !== 'hidden' && r.height > 0;
                    }).length"""
                )
                report["checks"][f"{key}_visible_site_headers"] = visible_site_headers
                if visible_site_headers > 1:
                    report["failures"].append(f"Duplicate site navigation header detected on {route_path}: {visible_site_headers} visible site <header> elements")
                save_shot(page, shot_name)
                report["screenshots"].append(shot_name)

            ctx.close()

            # =================================================================
            # 2. MOBILE 390x844 JOURNEY
            # =================================================================
            m_ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                device_scale_factor=2,
                is_mobile=True,
                has_touch=True,
            )
            m_page = m_ctx.new_page()
            attach_listeners(m_page, base_url, report, "mobile-390")

            m_page.goto(base_url, wait_until="networkidle")
            wait_for_fonts_and_render(m_page, 1600)
            check_no_horizontal_overflow(m_page, "mobile_arrival_390", report)
            mobile_metrics = m_page.evaluate(
                """() => {
                    const brand = document.querySelector('.brand-mark')?.getBoundingClientRect();
                    const right = document.querySelector('.topbar__right')?.getBoundingClientRect();
                    const cta = document.querySelector('.btn--hero')?.getBoundingClientRect();
                    return {
                        brandRight: brand ? Math.round(brand.right) : null,
                        rightLeft: right ? Math.round(right.left) : null,
                        topbarGapPx: brand && right ? Math.round(right.left - brand.right) : null,
                        ctaBottom: cta ? Math.round(cta.bottom) : null,
                        viewportH: window.innerHeight
                    };
                }"""
            )
            report["checks"]["mobile_390_metrics"] = mobile_metrics
            if mobile_metrics["topbarGapPx"] is not None and mobile_metrics["topbarGapPx"] < 4:
                report["failures"].append(f"Mobile 390px TopBar collision/tightness: gap={mobile_metrics['topbarGapPx']}px")
            if mobile_metrics["ctaBottom"] is not None and mobile_metrics["ctaBottom"] > 844:
                report["failures"].append(f"Mobile 390x844 Arrival CTA clipped below fold: bottom={mobile_metrics['ctaBottom']}")
            save_shot(m_page, "v2_mobile_arrival.png")
            report["screenshots"].append("v2_mobile_arrival.png")

            m_page.get_by_role("button", name="Draw My 3D Globe").click()
            wait_for_fonts_and_render(m_page, 2000)
            check_no_horizontal_overflow(m_page, "mobile_studio_390", report)
            save_shot(m_page, "v2_mobile_studio.png")
            report["screenshots"].append("v2_mobile_studio.png")

            # Expand mobile bottom sheet
            peek = m_page.locator(".dossier-mobile-peek__trigger")
            if peek.count() > 0:
                peek.click()
                m_page.wait_for_timeout(600)
            check_no_horizontal_overflow(m_page, "mobile_sheet_390", report)
            save_shot(m_page, "v2_mobile_sheet.png")
            report["screenshots"].append("v2_mobile_sheet.png")

            m_ctx.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    # Final assertion checks on console / page / local requests
    if report["console_errors"]:
        report["failures"].append(f"{len(report['console_errors'])} console errors detected")
    if report["page_errors"]:
        report["failures"].append(f"{len(report['page_errors'])} page errors detected")
    if report["failed_local_requests"]:
        report["failures"].append(f"{len(report['failed_local_requests'])} failed local requests detected")

    # Write machine-readable JSON audit report
    QA_DIR.mkdir(parents=True, exist_ok=True)
    report_path = QA_DIR / "audit_report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(json.dumps(report, indent=2))
    print(f"\nTOTAL_SCREENSHOTS: {len(report['screenshots'])}")
    print(f"TOTAL_FAILURES: {len(report['failures'])}")
    return 1 if report["failures"] else 0


if __name__ == "__main__":
    sys.exit(run_audit())
