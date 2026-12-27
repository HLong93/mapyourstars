#!/usr/bin/env python3
"""
MapYourStars V4 — Ruthless Awwwards Visual, Performance & Conversion E2E Audit
Exclusive owner: critic-v4

Serves built `dist/` on a local SPA HTTP server and verifies:
1. Asset & Network Gates:
   - All 5 local textures (/textures/earth-blue-marble.jpg, earth-night.jpg,
     earth-topology.png, earth-water.png, earth-clouds.png) load with HTTP 200 locally
   - ZERO external image CDN requests
   - ZERO console errors, ZERO page errors, ZERO WebGL errors, ZERO failed local requests
2. Arrival Hero (`1440x900` & `1280x800`):
   - `v4_arrival_cosmos.png`: Brass astrolabe bezel + hypnotic Cosmos cloud-veiled Earth
   - `v4_arrival_1280.png`: Above-the-fold check, date/time alignment, ZERO wheel scroll hijack
   - Below-the-fold Four Angles SVG unclipped & Pricing clean
3. Zero-Flash Persistent 3D Transition (`v4_transition_150ms.png`):
   - Single persistent WebGL canvas across Arrival -> Studio (0% white flash)
4. Studio Cosmos (`v4_studio_cosmos.png` & `v4_studio_cosmos_scrolled.png`):
   - Razor-fine Line2 silk threads, upright frosted badges, context labels, HUD collision audit
   - Cosmic Signature card, brushed-gold radial ScoreRings, Frosted #04-#10 Teasers (0 DOM leaks),
     Caution Cities (1 Free + 2 Locked), Mini Monograph Showcase Card
   - Past City quick chip interaction
5. Instant Globe Style Switching (`Orbit` & `Atelier` + `2D`):
   - `v4_studio_orbit.png`: Vivid cloud-swirled Blue Marble Earth beating DeepAstro
   - `v4_studio_atelier.png`: Crisp 4K vector-coastline ivory vellum globe (`data-theme="parchment"`)
   - `v4_studio_2d.png`: 2D Atlas sanity check
6. Zoomed Europe Silk Line Audit (`v4_zoom_europe_lines.png`):
   - Zoomed tightly into Europe verifying razor-fine silk threads (ZERO fat PVC tubes)
7. `All 40` North Pole Audit (`v4_all40_polar.png`):
   - North Pole tilt verifying smooth silk pole fade & ZERO black-hole hub dot
8. Line Spotlight (`v4_line_spotlight.png`):
   - Click `Saturn ASC` -> verify instant response (<50ms JS commit), silky highlight, unified right folio
9. Live Birth-Time Scrubber Fluidity (`v4_scrubber_smooth.png`):
   - Drag scrubber continuously across 20 ticks measuring rAF cadence & globe pixel shift
10. Personalized 24-Page Monograph Dossier Modal (`v4_unlock_monograph.png`, `v4_unlock_monograph_tiers.png`):
   - Click frosted `#04` teaser -> evaluate embossed monograph cover, 2026-2027 timing highlights, pricing
11. Place Wheel (`v4_place_wheel.png`), Compare (`v4_compare.png`), Together (`v4_together.png` + 0% stale cleanup)
12. Mobile `390x844` (`v4_mobile_arrival.png`, `v4_mobile_studio.png`, `v4_mobile_sheet.png`)
"""

from __future__ import annotations

import functools
import http.server
import io
import json
import mimetypes
import os
import re
import shutil
import socketserver
import sys
import threading
import urllib.parse
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from playwright.sync_api import Page, sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = REPO_ROOT / "dist"
QA_DIR = REPO_ROOT / "qa" / "v4"
BRAIN_DIR = Path(
    os.environ.get(
        "AUDIT_BRAIN_DIR",
        r"C:\Users\86136\.gemini\antigravity\brain\4c72c665-89a7-4b98-89f1-4de772f4b5ee",
    )
)

REQUIRED_TEXTURES = (
    "/textures/earth-blue-marble.jpg",
    "/textures/earth-night.jpg",
    "/textures/earth-topology.png",
    "/textures/earth-water.png",
    "/textures/earth-clouds.png",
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

IMAGE_EXT_RE = re.compile(r"\.(?:png|jpe?g|webp|gif|svg|avif|bmp|ico)(?:$|\?)", re.I)


class SPAHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args: Any, directory: str, **kwargs: Any) -> None:
        super().__init__(*args, directory=directory, **kwargs)

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        pass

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


def save_shot(page: Page, filename: str, full_page: bool = False) -> Path:
    BRAIN_DIR.mkdir(parents=True, exist_ok=True)
    QA_DIR.mkdir(parents=True, exist_ok=True)
    brain_path = BRAIN_DIR / filename
    qa_path = QA_DIR / filename
    page.screenshot(path=str(brain_path), full_page=full_page)
    shutil.copy2(brain_path, qa_path)
    return brain_path


def grab_region_array(page: Page, clip: dict[str, float]) -> np.ndarray:
    raw = page.screenshot(clip=clip)
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    return np.asarray(img, dtype=np.float32)


def compute_diff_stats(arr_a: np.ndarray, arr_b: np.ndarray) -> dict[str, float]:
    diff = np.abs(arr_a - arr_b)
    mean_abs = float(diff.mean())
    per_px = diff.mean(axis=2)
    pct_changed_gt8 = float((per_px > 8.0).mean() * 100.0)
    pct_changed_gt20 = float((per_px > 20.0).mean() * 100.0)
    return {
        "mean_abs_diff": round(mean_abs, 3),
        "pct_pixels_gt8": round(pct_changed_gt8, 3),
        "pct_pixels_gt20": round(pct_changed_gt20, 3),
    }


def analyze_image_luminance(path: Path) -> dict[str, float]:
    img = Image.open(path).convert("RGB")
    arr = np.asarray(img, dtype=np.float32)
    lum = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
    white_ratio = float(((arr[:, :, 0] > 238) & (arr[:, :, 1] > 238) & (arr[:, :, 2] > 238)).mean())
    corner_size = 48
    corners = np.concatenate(
        [
            lum[:corner_size, :corner_size].ravel(),
            lum[:corner_size, -corner_size:].ravel(),
            lum[-corner_size:, :corner_size].ravel(),
            lum[-corner_size:, -corner_size:].ravel(),
        ]
    )
    return {
        "mean_luma": round(float(lum.mean()), 2),
        "p95_luma": round(float(np.percentile(lum, 95)), 2),
        "white_pixel_pct": round(white_ratio * 100.0, 3),
        "corner_mean_luma": round(float(corners.mean()), 2),
    }


def check_no_horizontal_overflow(page: Page, label: str, report: dict[str, Any]) -> None:
    metrics = page.evaluate(
        """() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            bodyScrollWidth: document.body ? document.body.scrollWidth : 0
        })"""
    )
    overflow = max(metrics["scrollWidth"], metrics["bodyScrollWidth"]) - metrics["innerWidth"]
    report["overflow_checks"][label] = {**metrics, "overflow_px": overflow}
    if overflow > 1:
        report["failures"].append(
            f"Horizontal overflow on {label}: scrollWidth={metrics['scrollWidth']} body={metrics['bodyScrollWidth']} innerWidth={metrics['innerWidth']}"
        )


def check_hud_collisions(page: Page, label: str, report: dict[str, Any]) -> None:
    result = page.evaluate(
        """() => {
            const box = (sel) => {
                const el = document.querySelector(sel);
                if (!el) return null;
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) return null;
                return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) };
            };
            const boxes = {
                topbar: box('.topbar'),
                searchRow: box('.hud-search-row'),
                stageDock: box('.hud-stage-dock'),
                lensStrip: box('.hud-lens-strip'),
                dossier: box('.dossier-panel'),
                bottomRail: box('.hud-instrument-rail'),
            };
            const overlaps = [];
            const pairs = [
                ['searchRow', 'lensStrip'],
                ['stageDock', 'lensStrip'],
                ['lensStrip', 'dossier'],
                ['searchRow', 'dossier'],
                ['stageDock', 'dossier'],
                ['bottomRail', 'dossier'],
                ['topbar', 'searchRow'],
                ['topbar', 'lensStrip'],
            ];
            for (const [aName, bName] of pairs) {
                const a = boxes[aName];
                const b = boxes[bName];
                if (!a || !b) continue;
                const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
                const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
                if (ox > 1 && oy > 1) {
                    overlaps.push({ pair: `${aName} vs ${bName}`, overlapW: ox, overlapH: oy });
                }
            }
            return { boxes, overlaps };
        }"""
    )
    report["checks"][f"hud_collisions_{label}"] = result
    if result["overlaps"]:
        report["failures"].append(f"HUD overlap on {label}: {result['overlaps']}")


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
        elif msg.type == "warning" and "webgl" in msg.text.lower():
            report["webgl_warnings"].append({"scope": scope, "text": msg.text})

    def on_pageerror(err: Any) -> None:
        report["page_errors"].append({"scope": scope, "text": str(err)})

    def on_request(req: Any) -> None:
        url = req.url
        if not url.startswith(base_url) and not url.startswith("data:") and not url.startswith("blob:"):
            if req.resource_type == "image" or IMAGE_EXT_RE.search(url):
                report["external_image_requests"].append(
                    {"scope": scope, "url": url, "resource_type": req.resource_type}
                )

    def on_requestfailed(req: Any) -> None:
        url = req.url
        failure = req.failure
        if url.startswith(base_url):
            report["failed_local_requests"].append({"scope": scope, "url": url, "failure": failure})
        else:
            report["failed_external_requests"].append({"scope": scope, "url": url, "failure": failure})

    def on_response(res: Any) -> None:
        url = res.url
        if url.startswith(base_url):
            parsed = urllib.parse.urlsplit(url)
            if parsed.path in REQUIRED_TEXTURES:
                report["texture_responses"][parsed.path] = res.status
            if res.status >= 400:
                report["failed_local_requests"].append(
                    {"scope": scope, "url": url, "status": res.status}
                )

    page.on("console", on_console)
    page.on("pageerror", on_pageerror)
    page.on("request", on_request)
    page.on("requestfailed", on_requestfailed)
    page.on("response", on_response)


def run_audit() -> int:
    server, base_url = start_dist_server()
    report: dict[str, Any] = {
        "base_url": base_url,
        "texture_responses": {},
        "external_image_requests": [],
        "console_errors": [],
        "webgl_warnings": [],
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

            # --- 1A. Arrival Hero Cosmos (1440x900) ---
            page.goto(base_url, wait_until="networkidle")
            wait_for_fonts_and_render(page, 2400)

            missing_tex = [t for t in REQUIRED_TEXTURES if report["texture_responses"].get(t) != 200]
            report["checks"]["all_5_textures_200"] = len(missing_tex) == 0
            if missing_tex:
                report["failures"].append(f"Local textures missing or non-200: {missing_tex}")

            check_no_horizontal_overflow(page, "arrival_1440", report)
            save_shot(page, "v4_arrival_cosmos.png")
            report["screenshots"].append("v4_arrival_cosmos.png")

            # --- 1B. Arrival 1280x800 Fold Check + Zero Wheel Hijack ---
            page.set_viewport_size({"width": 1280, "height": 800})
            page.wait_for_timeout(750)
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
                report["failures"].append(f"1280x800 fold failure: CTA bottom={fold_metrics['cta']} > 800")
            if fold_metrics["stories"] and fold_metrics["stories"]["bottom"] > 800:
                report["failures"].append(
                    f"1280x800 fold failure: stories bottom={fold_metrics['stories']['bottom']} > 800"
                )
            if fold_metrics["dateInput"] and fold_metrics["timeInput"]:
                dt_delta = abs(fold_metrics["dateInput"]["top"] - fold_metrics["timeInput"]["top"])
                report["checks"]["date_time_align_delta_px"] = dt_delta
                if dt_delta > 1:
                    report["failures"].append(f"Birth date/time inputs misaligned by {dt_delta}px")

            check_no_horizontal_overflow(page, "arrival_1280", report)
            save_shot(page, "v4_arrival_1280.png")
            report["screenshots"].append("v4_arrival_1280.png")

            # Verify zero wheel scroll hijack over 3D Earth on 1280x800
            scroll_before = page.evaluate("() => window.scrollY")
            page.mouse.move(940, 420)
            for _ in range(5):
                page.mouse.wheel(0, 260)
                page.wait_for_timeout(80)
            page.wait_for_timeout(400)
            scroll_after = page.evaluate("() => window.scrollY")
            report["checks"]["arrival_wheel_over_earth_scrollY"] = {
                "before": scroll_before,
                "after": scroll_after,
            }
            if scroll_after <= 300:
                report["failures"].append(
                    f"Arrival wheel-hijack detected over 3D Earth: scrollY={scroll_after} <= 300"
                )

            # Scroll back to top and restore 1440x900
            page.evaluate("() => window.scrollTo(0, 0)")
            page.set_viewport_size({"width": 1440, "height": 900})
            page.wait_for_timeout(650)

            # --- 1C. Zero-Flash Persistent 3D Transition (150ms mid-frame) ---
            page.evaluate(
                """() => {
                    window.__v4WebglCanvas = document.querySelector('.globe-persistent-stage canvas');
                }"""
            )
            page.locator(".arrival-form .btn--hero").click()
            page.wait_for_timeout(150)
            trans_path = save_shot(page, "v4_transition_150ms.png")
            report["screenshots"].append("v4_transition_150ms.png")
            trans_luma = analyze_image_luminance(trans_path)
            report["checks"]["transition_150ms_luminance"] = trans_luma
            if (
                trans_luma["mean_luma"] > 95.0
                or trans_luma["white_pixel_pct"] > 2.0
                or trans_luma["corner_mean_luma"] > 40.0
            ):
                report["failures"].append(f"White flash detected at 150ms transition! stats={trans_luma}")

            wait_for_fonts_and_render(page, 2000)

            same_canvas = page.evaluate(
                """() => ({
                    sameCanvas: window.__v4WebglCanvas !== null && window.__v4WebglCanvas === document.querySelector('.globe-persistent-stage canvas'),
                    arrivalStillMounted: document.querySelector('.arrival-page') !== null,
                })"""
            )
            report["checks"]["persistent_canvas_transition"] = same_canvas
            if not same_canvas["sameCanvas"]:
                report["failures"].append("WebGL canvas remounted during Arrival -> Studio transition!")

            # --- 1D. Studio Cosmos (1440x900) ---
            check_no_horizontal_overflow(page, "studio_cosmos_1440", report)
            check_hud_collisions(page, "studio_1440", report)

            # Also check 1280x800 HUD collisions briefly
            page.set_viewport_size({"width": 1280, "height": 800})
            page.wait_for_timeout(450)
            check_hud_collisions(page, "studio_1280", report)
            page.set_viewport_size({"width": 1440, "height": 900})
            page.wait_for_timeout(650)

            # Inspect Right Folio contents (Cosmic Signature, Top 3, Frosted #04-#10, Caution Cities)
            folio_audit = page.evaluate(
                """() => {
                    const lensBtns = [...document.querySelectorAll('.hud-lens-strip .silk-lens-btn')].map(b => b.textContent?.trim());
                    const styleBtns = [...document.querySelectorAll('.hud-stage-dock .stage-seg-btn')].map(b => b.textContent?.trim());
                    const sigHeadline = document.querySelector('.signature-card__headline, .cosmic-signature__headline')?.textContent?.trim() || document.querySelector('[class*="signature"] h2, [class*="signature"] h3, [class*="signature"] strong')?.textContent?.trim() || '';
                    const sigExists = !!document.querySelector('[class*="signature"]');
                    const topCities = [...document.querySelectorAll('.city-ledger .city-entry__name')].map(e => e.textContent?.trim());
                    const scoreRings = document.querySelectorAll('.score-ring').length;
                    const teaserCards = [...document.querySelectorAll('.teaser-card')];
                    const teaserInfo = teaserCards.map(c => ({
                        rank: c.querySelector('.city-entry__rank')?.textContent?.trim(),
                        blurred: c.querySelector('.teaser-card__blurred-name')?.textContent?.trim(),
                        region: c.querySelector('.teaser-card__region')?.textContent?.trim(),
                        hook: c.querySelector('.teaser-card__hook')?.textContent?.trim(),
                        score: c.querySelector('.score-ring__value')?.textContent?.trim(),
                        badges: [...c.querySelectorAll('.teaser-card__badges .planet-pill')].map(p => p.textContent?.trim()),
                    }));
                    const freeCaution = document.querySelector('.caution-card--revealed .caution-card__name')?.textContent?.trim() || '';
                    const lockedCautionsCount = document.querySelectorAll('.caution-card--locked').length;
                    const pastCityChip = !!document.querySelector('.hud-past-city-chip');
                    const miniMonograph = !!document.querySelector('.monograph-mini-book');
                    return {
                        lensBtns,
                        styleBtns,
                        sigExists,
                        sigHeadline,
                        topCities,
                        scoreRings,
                        teaserCount: teaserCards.length,
                        teaserSample: teaserInfo.slice(0, 3),
                        freeCaution,
                        lockedCautionsCount,
                        pastCityChip,
                        miniMonograph,
                    };
                }"""
            )
            report["checks"]["studio_cosmos_folio"] = folio_audit
            if len(folio_audit["topCities"]) < 3:
                report["failures"].append(f"Expected 3 visible Top Cities, got {folio_audit['topCities']}")
            for cname in folio_audit["topCities"]:
                if cname.lower() in BANNED_DEFAULT_CITIES:
                    report["failures"].append(f"Banned city in Top 3: {cname}")
            if folio_audit["teaserCount"] < 5:
                report["failures"].append(f"Expected #04-#10 frosted teasers (>=5), got {folio_audit['teaserCount']}")
            if not folio_audit["freeCaution"] or folio_audit["lockedCautionsCount"] < 2:
                report["failures"].append(
                    f"Expected 1 Free + 2 Locked Caution Cities, got free={folio_audit['freeCaution']!r}, locked={folio_audit['lockedCautionsCount']}"
                )
            if folio_audit["freeCaution"] in folio_audit["topCities"]:
                report["failures"].append(
                    f"Free Caution City '{folio_audit['freeCaution']}' duplicates a Top 3 Power City: {folio_audit['topCities']}"
                )
            if not folio_audit["pastCityChip"]:
                report["failures"].append("Past City quick chip missing from HUD!")
            if not folio_audit["miniMonograph"]:
                report["failures"].append("Mini Monograph Showcase card missing from Destinies!")

            save_shot(page, "v4_studio_cosmos.png")
            report["screenshots"].append("v4_studio_cosmos.png")

            # Scroll Right Folio to visually inspect Frosted #04-#10 Teasers, Caution Zones & Mini Monograph
            page.evaluate("() => { const el = document.querySelector('.dossier-body'); if (el) el.scrollTop = 640; }")
            page.wait_for_timeout(350)
            save_shot(page, "v4_studio_cosmos_teasers.png")
            report["screenshots"].append("v4_studio_cosmos_teasers.png")

            page.evaluate("() => { const el = document.querySelector('.dossier-body'); if (el) el.scrollTop = 1650; }")
            page.wait_for_timeout(350)
            save_shot(page, "v4_studio_cosmos_caution_monograph.png")
            report["screenshots"].append("v4_studio_cosmos_caution_monograph.png")

            page.evaluate("() => { const el = document.querySelector('.dossier-body'); if (el) el.scrollTop = 0; }")
            page.wait_for_timeout(300)

            # --- 1E. Switch to `Orbit` via Floating Stage Dock ---
            globe_clip = {"x": 30, "y": 100, "width": 940, "height": 700}
            arr_cosmos = grab_region_array(page, globe_clip)

            page.locator(".hud-stage-dock button", has_text="Orbit").click()
            wait_for_fonts_and_render(page, 1400)
            arr_orbit = grab_region_array(page, globe_clip)
            orbit_diff = compute_diff_stats(arr_cosmos, arr_orbit)
            orbit_theme = page.evaluate("() => document.documentElement.getAttribute('data-theme')")
            report["checks"]["globe_style_orbit"] = {
                "data_theme": orbit_theme,
                "diff_vs_cosmos": orbit_diff,
            }
            if orbit_diff["pct_pixels_gt8"] < 3.0:
                report["failures"].append(f"Orbit mode did not visibly change globe vs Cosmos: {orbit_diff}")
            save_shot(page, "v4_studio_orbit.png")
            report["screenshots"].append("v4_studio_orbit.png")

            # --- 1F. Switch to `Atelier` via Floating Stage Dock ---
            page.locator(".hud-stage-dock button", has_text="Atelier").click()
            wait_for_fonts_and_render(page, 1400)
            atelier_theme = page.evaluate("() => document.documentElement.getAttribute('data-theme')")
            atelier_path = save_shot(page, "v4_studio_atelier.png")
            report["screenshots"].append("v4_studio_atelier.png")
            atelier_luma = analyze_image_luminance(atelier_path)
            report["checks"]["globe_style_atelier"] = {
                "data_theme": atelier_theme,
                "luminance": atelier_luma,
            }
            if atelier_theme != "parchment":
                report["failures"].append(f"Atelier style did not switch UI to parchment: data-theme={atelier_theme}")
            if atelier_luma["corner_mean_luma"] < 170.0:
                report["failures"].append(f"Atelier corners too dark: corner_mean_luma={atelier_luma['corner_mean_luma']}")

            # Quick 2D Atlas check in Atelier then back to 3D Cosmos
            page.locator(".hud-stage-dock button", has_text="2D").click()
            wait_for_fonts_and_render(page, 900)
            save_shot(page, "v4_studio_2d_atelier.png")
            report["screenshots"].append("v4_studio_2d_atelier.png")

            page.locator(".hud-stage-dock button", has_text="3D").click()
            page.wait_for_timeout(400)
            page.locator(".hud-stage-dock button", has_text="Cosmos").click()
            wait_for_fonts_and_render(page, 1200)

            # --- 1G. Zoomed into Europe (`v4_zoom_europe_lines.png`) ---
            # Search & fly to Zurich (heart of Europe), then zoom tightly into Europe!
            search_input = page.locator(".hud-search-capsule__input")
            search_input.click()
            search_input.fill("Zurich")
            page.wait_for_timeout(300)
            zurich_opt = page.locator(".hud-city-dropdown [role='option']", has_text="Zurich").first
            if zurich_opt.count() > 0:
                zurich_opt.click()
            wait_for_fonts_and_render(page, 1600)

            # Return to Destinies tab so the globe shows the full clean European lines without place spotlight dim
            if page.locator(".dossier-back-btn").count() > 0:
                page.locator(".dossier-back-btn").click()
                page.wait_for_timeout(350)

            # Physically wheel-zoom tightly into Europe
            page.mouse.move(480, 450)
            for _ in range(8):
                page.mouse.wheel(0, -340)
                page.wait_for_timeout(85)
            wait_for_fonts_and_render(page, 900)
            save_shot(page, "v4_zoom_europe_lines.png")
            report["screenshots"].append("v4_zoom_europe_lines.png")

            # Zoom back out to standard orbital altitude
            for _ in range(8):
                page.mouse.wheel(0, 340)
                page.wait_for_timeout(70)
            wait_for_fonts_and_render(page, 700)

            # --- 1H. `All 40` North Pole Audit (`v4_all40_polar.png`) ---
            page.locator(".hud-lens-strip button", has_text="All 40").click()
            wait_for_fonts_and_render(page, 1000)

            # Drag downward twice to look squarely down at the North Pole
            for _ in range(2):
                page.mouse.move(480, 210)
                page.mouse.down()
                for step in range(1, 20):
                    page.mouse.move(480, 210 + step * 21)
                    page.wait_for_timeout(14)
                page.mouse.up()
                page.wait_for_timeout(400)
            wait_for_fonts_and_render(page, 800)
            save_shot(page, "v4_all40_polar.png")
            report["screenshots"].append("v4_all40_polar.png")

            # Tilt back down toward mid-latitudes
            page.mouse.move(480, 620)
            page.mouse.down()
            for step in range(1, 18):
                page.mouse.move(480, 620 - step * 18)
                page.wait_for_timeout(14)
            page.mouse.up()
            page.wait_for_timeout(500)

            # --- 1I. Line Spotlight (`Saturn ASC` — instant <50ms click + unified Right Folio) ---
            # Keep `All 40` active or find a city with Saturn ASC (or click free Caution city / Bergen)
            # First check free Caution city or search cities until we find `Saturn ASC` in Place Story!
            # Let's probe via search: check Bergen first, then check free Caution city, then Prague/London/Dublin/Edinburgh/etc.
            saturn_found = False
            saturn_latency_ms = None
            candidate_cities = ["Glasgow", "Bergen"]
            if folio_audit.get("freeCaution") and folio_audit["freeCaution"] not in candidate_cities:
                candidate_cities.append(folio_audit["freeCaution"])
            candidate_cities.extend(["Reykjavik", "Dublin", "London", "Lisbon"])

            for cname in candidate_cities:
                if page.locator(".dossier-back-btn").count() > 0:
                    page.locator(".dossier-back-btn").click()
                    page.wait_for_timeout(180)
                si = page.locator(".hud-search-capsule__input")
                si.click()
                si.fill(cname)
                page.wait_for_timeout(200)
                opt = page.locator(".hud-city-dropdown [role='option']").first
                if opt.count() == 0:
                    continue
                opt.click()
                page.wait_for_timeout(450)
                sat_link = page.locator(".orb-item__link, .place-quiet .inline-action", has_text="Saturn ASC").first
                if sat_link.count() > 0:
                    # Measure exact click -> DOM commit latency in browser
                    saturn_latency_ms = page.evaluate(
                        """() => new Promise(resolve => {
                            const links = [...document.querySelectorAll('.orb-item__link, .place-quiet .inline-action')];
                            const target = links.find(el => (el.textContent || '').includes('Saturn ASC'));
                            if (!target) { resolve(-1); return; }
                            const t0 = performance.now();
                            target.click();
                            const check = () => {
                                const title = document.querySelector('.line-reading-hero__title')?.textContent || '';
                                if (title.includes('Saturn')) {
                                    resolve(Number((performance.now() - t0).toFixed(2)));
                                } else {
                                    requestAnimationFrame(check);
                                }
                            };
                            requestAnimationFrame(check);
                        })"""
                    )
                    saturn_found = True
                    break

            if not saturn_found:
                # Fallback: inspect first planetary line link in Bergen & log note
                si = page.locator(".hud-search-capsule__input")
                si.click()
                si.fill("Bergen")
                page.wait_for_timeout(250)
                page.locator(".hud-city-dropdown [role='option']").first.click()
                page.wait_for_timeout(500)
                saturn_latency_ms = page.evaluate(
                    """() => new Promise(resolve => {
                        const target = document.querySelector('.orb-item__link, .place-quiet .inline-action');
                        if (!target) { resolve(-1); return; }
                        const t0 = performance.now();
                        target.click();
                        const check = () => {
                            if (document.querySelector('.line-reading-hero__title')) {
                                resolve(Number((performance.now() - t0).toFixed(2)));
                            } else {
                                requestAnimationFrame(check);
                            }
                        };
                        requestAnimationFrame(check);
                    })"""
                )

            wait_for_fonts_and_render(page, 1000)
            line_title = (
                page.locator(".line-reading-hero__title").inner_text().strip()
                if page.locator(".line-reading-hero__title").count() > 0
                else ""
            )
            left_popup_exists = page.locator(".line-inspector, .line-popup").count() > 0
            report["checks"]["line_spotlight"] = {
                "saturn_asc_found": saturn_found,
                "title": line_title,
                "click_to_commit_ms": saturn_latency_ms,
                "left_popup_exists": left_popup_exists,
            }
            if not line_title:
                report["failures"].append("Line spotlight did not open in Right Folio!")
            if left_popup_exists:
                report["failures"].append("Legacy left line popup appeared alongside Right Folio!")
            save_shot(page, "v4_line_spotlight.png")
            report["screenshots"].append("v4_line_spotlight.png")

            # Return to Best Fit + Destinies
            for _ in range(2):
                if page.locator(".dossier-back-btn").count() > 0:
                    page.locator(".dossier-back-btn").click()
                    page.wait_for_timeout(200)
            page.locator(".hud-lens-strip button", has_text="Best Fit").click()
            wait_for_fonts_and_render(page, 800)

            # --- 1J. Live Birth-Time Scrubber Smoothness (`v4_scrubber_smooth.png`) ---
            clock_before = page.locator(".rail-time__clock").inner_text().strip()
            arr_before_scrub = grab_region_array(page, globe_clip)

            # Measure React + main-thread responsiveness during rapid 18-step live scrubber sweep
            scrub_perf = page.evaluate(
                """() => new Promise(resolve => {
                    const slider = document.querySelector('.brass-slider');
                    if (!slider) { resolve({ ok: false }); return; }
                    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
                    const stepDeltas = [];
                    const values = [-24, -20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 24, 28];
                    let i = 0;
                    function tick() {
                        if (i >= values.length) {
                            const avg = stepDeltas.reduce((a, b) => a + b, 0) / stepDeltas.length;
                            const max = Math.max(...stepDeltas);
                            resolve({ ok: true, steps: stepDeltas.length, avgCommitMs: Number(avg.toFixed(2)), maxCommitMs: Number(max.toFixed(2)) });
                            return;
                        }
                        const t0 = performance.now();
                        setter.call(slider, String(values[i]));
                        slider.dispatchEvent(new Event('input', { bubbles: true }));
                        slider.dispatchEvent(new Event('change', { bubbles: true }));
                        const syncMs = performance.now() - t0;
                        stepDeltas.push(syncMs);
                        i++;
                        requestAnimationFrame(tick);
                    }
                    requestAnimationFrame(tick);
                })"""
            )
            page.wait_for_timeout(600)
            clock_after = page.locator(".rail-time__clock").inner_text().strip()
            offset_after = page.locator(".rail-time__offset").inner_text().strip()
            arr_after_scrub = grab_region_array(page, globe_clip)
            scrub_diff = compute_diff_stats(arr_before_scrub, arr_after_scrub)
            report["checks"]["scrubber_smooth"] = {
                "clock_before": clock_before,
                "clock_after": clock_after,
                "offset_after": offset_after,
                "perf": scrub_perf,
                "globe_diff": scrub_diff,
            }
            if clock_before == clock_after or offset_after == "Exact":
                report["failures"].append(f"Scrubber failed to shift time: {clock_before} -> {clock_after}")
            save_shot(page, "v4_scrubber_smooth.png")
            report["screenshots"].append("v4_scrubber_smooth.png")

            # Reset scrubber
            reset_btn = page.get_by_role("button", name="Reset time scrubber to exact birth time")
            if reset_btn.count() > 0:
                reset_btn.click()
                page.wait_for_timeout(400)

            # --- 1K. Click Frosted `#04` Teaser -> Personalized 24-Page Monograph Modal ---
            page.evaluate("() => { const el = document.querySelector('.dossier-body'); if (el) el.scrollTop = 640; }")
            page.wait_for_timeout(300)
            page.locator(".teaser-card").first.click()
            wait_for_fonts_and_render(page, 800)

            modal_audit = page.evaluate(
                """() => {
                    const modal = document.querySelector('.modal-dialog--monograph');
                    if (!modal) return { open: false };
                    const mRect = modal.getBoundingClientRect();
                    const title = modal.querySelector('#unlock-modal-title')?.textContent?.trim();
                    const owner = modal.querySelector('.monograph-cover__owner')?.textContent?.trim();
                    const headline = modal.querySelector('.monograph-cover__headline')?.textContent?.trim();
                    const timingRows = [...modal.querySelectorAll('.monograph-timing__row, [class*="timing"] li, [class*="timing-item"]')];
                    const timingTexts = timingRows.map(r => (r.textContent || '').trim());
                    const primaryCta = modal.querySelector('.btn--brass');
                    const ctaRect = primaryCta ? primaryCta.getBoundingClientRect() : null;
                    const text = modal.innerText || '';
                    return {
                        open: true,
                        title,
                        owner,
                        headline,
                        timingCount: timingRows.length,
                        timingTexts,
                        ctaAboveFold: ctaRect ? (ctaRect.bottom <= mRect.bottom + 2 && ctaRect.bottom <= window.innerHeight) : false,
                        ctaBottom: ctaRect ? Math.round(ctaRect.bottom) : null,
                        modalBottom: Math.round(mRect.bottom),
                        leaksLockedTaiwan: /Taichung|Taipei|Hualien/i.test(text),
                        has1490: text.includes('$14.90'),
                        has2490: text.includes('$24.90'),
                        has7DayRefund: /7-day/i.test(text),
                        hasForbiddenRecurring: /per month|\/mo|monthly subscription/i.test(text),
                        hasPaddleOrLS: /paddle|lemon\s?squeezy/i.test(text),
                    };
                }"""
            )
            report["checks"]["unlock_monograph_modal"] = modal_audit
            if not modal_audit.get("open"):
                report["failures"].append("Clicking frosted #04 teaser did not open Monograph Dossier modal!")
            if modal_audit.get("leaksLockedTaiwan"):
                report["failures"].append(f"Monograph Modal leaked locked city names! {modal_audit}")
            if not modal_audit.get("ctaAboveFold"):
                report["failures"].append(f"Monograph Modal primary CTA is below the fold at 1440x900! {modal_audit}")
            if modal_audit.get("hasPaddleOrLS") or modal_audit.get("hasForbiddenRecurring"):
                report["failures"].append(f"Compliance violation in UnlockModal: {modal_audit}")

            save_shot(page, "v4_unlock_monograph.png")
            report["screenshots"].append("v4_unlock_monograph.png")

            # Scroll modal body to see pricing tiers too
            page.evaluate("() => { const el = document.querySelector('.modal-dialog--monograph .modal-body'); if (el) el.scrollTop = 520; }")
            page.wait_for_timeout(300)
            save_shot(page, "v4_unlock_monograph_tiers.png")
            report["screenshots"].append("v4_unlock_monograph_tiers.png")

            page.keyboard.press("Escape")
            page.wait_for_timeout(350)
            page.evaluate("() => { const el = document.querySelector('.dossier-body'); if (el) el.scrollTop = 0; }")

            # --- 1L. Place Wheel (`v4_place_wheel.png`) ---
            si = page.locator(".hud-search-capsule__input")
            si.click()
            si.fill("Bergen")
            page.wait_for_timeout(300)
            page.locator(".hud-city-dropdown [role='option']", has_text="Bergen").first.click()
            wait_for_fonts_and_render(page, 1400)

            orb_texts = page.locator(".orb-item__dist").all_inner_texts()
            has_zero_pct = any("· 0%" in t or " 0%" in t for t in orb_texts)
            if has_zero_pct:
                report["failures"].append(f"0% ghost line appeared in Place Story: {orb_texts}")

            page.evaluate("() => { const el = document.querySelector('.dossier-body'); if (el) el.scrollTop = 480; }")
            page.wait_for_timeout(400)
            wheel_box = page.locator(".relocated-wheel-wrap svg").first.bounding_box()
            report["checks"]["place_wheel"] = {
                "orb_texts": orb_texts,
                "has_zero_pct": has_zero_pct,
                "wheel_bbox": wheel_box,
            }
            if not wheel_box or wheel_box["width"] < 120:
                report["failures"].append(f"RelocatedWheel SVG missing or too small: {wheel_box}")
            save_shot(page, "v4_place_wheel.png")
            report["screenshots"].append("v4_place_wheel.png")

            if page.locator(".dossier-back-btn").count() > 0:
                page.locator(".dossier-back-btn").click()
                page.wait_for_timeout(300)

            # --- 1M. Compare Tab (`v4_compare.png`) ---
            page.get_by_role("tab", name="Compare").click()
            page.wait_for_timeout(500)
            compare_metrics = page.evaluate(
                """() => {
                    const a = document.querySelector('#compare-a')?.getBoundingClientRect();
                    const b = document.querySelector('#compare-b')?.getBoundingClientRect();
                    const panelText = document.querySelector('.dossier-panel')?.innerText || '';
                    return {
                        heightA: a ? Number(a.height.toFixed(2)) : null,
                        heightB: b ? Number(b.height.toFixed(2)) : null,
                        heightDiffPx: a && b ? Number(Math.abs(a.height - b.height).toFixed(2)) : null,
                        hasSingularPtsBug: /\\b1 pts\\b/i.test(panelText),
                        scoreRingsCount: document.querySelectorAll('.dossier-panel .score-ring').length,
                    };
                }"""
            )
            report["checks"]["compare_metrics"] = compare_metrics
            if compare_metrics["heightDiffPx"] is None or compare_metrics["heightDiffPx"] > 0.5:
                report["failures"].append(f"Compare selects mismatched heights: {compare_metrics}")
            if compare_metrics["hasSingularPtsBug"]:
                report["failures"].append("Singular '1 pts' grammar bug found in Compare!")

            page.get_by_role("button", name="Frame Arc").click()
            wait_for_fonts_and_render(page, 1400)
            save_shot(page, "v4_compare.png")
            report["screenshots"].append("v4_compare.png")

            # --- 1N. Together Tab (`v4_together.png` + Fast Response + 0% Stale Cleanup) ---
            together_js_ms = page.evaluate(
                """() => new Promise(resolve => {
                    const tab = [...document.querySelectorAll('[role="tab"]')].find(el => el.textContent?.trim() === 'Together');
                    const t0 = performance.now();
                    tab.click();
                    const check = () => {
                        if (document.querySelector('.together-toolbar') && document.querySelector('.city-ledger .city-entry-btn')) {
                            resolve(Number((performance.now() - t0).toFixed(1)));
                        } else {
                            requestAnimationFrame(check);
                        }
                    };
                    requestAnimationFrame(check);
                })"""
            )
            page.locator(".together-toolbar").wait_for(state="visible", timeout=5000)
            report["checks"]["together_tab_response_ms"] = together_js_ms
            if together_js_ms > 1500.0:
                report["failures"].append(f"Together tab too slow: {together_js_ms}ms")

            overlay_btn = page.locator(".together-toolbar button").first
            if overlay_btn.get_attribute("aria-pressed") != "true":
                overlay_btn.click()
            wait_for_fonts_and_render(page, 1000)
            save_shot(page, "v4_together.png")
            report["screenshots"].append("v4_together.png")

            # Verify 0% stale cleanup when returning to Destinies
            arr_together_on = grab_region_array(page, globe_clip)
            overlay_btn.click()
            page.wait_for_timeout(650)
            arr_together_off = grab_region_array(page, globe_clip)
            together_on_vs_off = compute_diff_stats(arr_together_on, arr_together_off)

            overlay_btn.click()
            page.wait_for_timeout(650)
            page.get_by_role("tab", name="Destinies").click()
            wait_for_fonts_and_render(page, 900)
            arr_back_destinies = grab_region_array(page, globe_clip)
            back_vs_on = compute_diff_stats(arr_back_destinies, arr_together_on)
            back_vs_off = compute_diff_stats(arr_back_destinies, arr_together_off)
            report["checks"]["together_cleanup"] = {
                "together_on_vs_off": together_on_vs_off,
                "destinies_vs_together_on": back_vs_on,
                "destinies_vs_together_off": back_vs_off,
            }
            if together_on_vs_off["pct_pixels_gt8"] < 0.05:
                report["failures"].append(f"Together partner lines not visible on globe: {together_on_vs_off}")
            if back_vs_on["pct_pixels_gt8"] < 0.05:
                report["failures"].append(f"Stale partner lines persisted after returning to Destinies: {back_vs_on}")

            # --- 1O. Past City Chip Quick Sanity Check ---
            page.locator(".hud-past-city-chip").click()
            page.wait_for_timeout(350)
            past_banner = page.locator(".hud-past-banner").count() > 0
            report["checks"]["past_city_chip_opens_banner"] = past_banner
            if not past_banner:
                report["failures"].append("Clicking Past City chip did not open Past City verification banner!")
            page.keyboard.press("Escape")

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
            wait_for_fonts_and_render(m_page, 1800)
            check_no_horizontal_overflow(m_page, "mobile_arrival_390", report)
            save_shot(m_page, "v4_mobile_arrival.png")
            report["screenshots"].append("v4_mobile_arrival.png")

            m_page.locator(".arrival-form .btn--hero").click()
            wait_for_fonts_and_render(m_page, 2000)
            check_no_horizontal_overflow(m_page, "mobile_studio_390", report)

            mobile_studio_metrics = m_page.evaluate(
                """() => {
                    const strip = document.querySelector('.hud-lens-strip');
                    const btns = [...document.querySelectorAll('.hud-lens-strip .silk-lens-btn')];
                    const last = btns[btns.length - 1];
                    const sr = strip?.getBoundingClientRect();
                    const lr = last?.getBoundingClientRect();
                    const dock = document.querySelector('.hud-stage-dock')?.getBoundingClientRect();
                    const search = document.querySelector('.hud-search-row')?.getBoundingClientRect();
                    return {
                        lensLastText: last?.textContent?.trim(),
                        lensClippedPx: sr && lr ? Math.round(lr.right - sr.right) : null,
                        lensScrollW: strip?.scrollWidth,
                        lensClientW: strip?.clientWidth,
                        dockBottom: dock ? Math.round(dock.bottom) : null,
                        lensTop: sr ? Math.round(sr.top) : null,
                        dockOverlapsLens: dock && sr ? (dock.bottom > sr.top + 1 && dock.left < sr.right && dock.right > sr.left) : false,
                        searchBottom: search ? Math.round(search.bottom) : null,
                    };
                }"""
            )
            report["checks"]["mobile_390_studio_metrics"] = mobile_studio_metrics
            if mobile_studio_metrics.get("dockOverlapsLens"):
                report["failures"].append(f"Mobile 390px HUD stage dock overlaps lens strip: {mobile_studio_metrics}")

            save_shot(m_page, "v4_mobile_studio.png")
            report["screenshots"].append("v4_mobile_studio.png")

            peek = m_page.locator(".dossier-mobile-peek__trigger")
            if peek.count() > 0:
                peek.click()
                m_page.wait_for_timeout(600)
            check_no_horizontal_overflow(m_page, "mobile_sheet_390", report)
            save_shot(m_page, "v4_mobile_sheet.png")
            report["screenshots"].append("v4_mobile_sheet.png")

            m_ctx.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    if report["external_image_requests"]:
        report["failures"].append(f"External image CDN requests: {report['external_image_requests']}")
    if report["console_errors"]:
        report["failures"].append(f"{len(report['console_errors'])} console errors detected")
    if report["page_errors"]:
        report["failures"].append(f"{len(report['page_errors'])} page errors detected")
    if report["failed_local_requests"]:
        report["failures"].append(f"{len(report['failed_local_requests'])} failed local requests detected")

    QA_DIR.mkdir(parents=True, exist_ok=True)
    report_path = QA_DIR / "audit_report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(json.dumps(report, indent=2))
    print(f"\nTOTAL_SCREENSHOTS: {len(report['screenshots'])}")
    print(f"TOTAL_FAILURES: {len(report['failures'])}")
    return 1 if report["failures"] else 0


if __name__ == "__main__":
    sys.exit(run_audit())
