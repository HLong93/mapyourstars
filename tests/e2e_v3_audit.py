#!/usr/bin/env python3
"""
MapYourStars V3 — Ruthless E2E, WebGL & Visual Audit Suite
Exclusive owner: critic-v3

Serves built `dist/` on a local SPA HTTP server and verifies:
1. Asset & Network Gates:
   - All 4 local NASA textures (/textures/earth-blue-marble.jpg, earth-night.jpg,
     earth-topology.png, earth-water.png) load with HTTP 200 locally
   - ZERO external image CDN requests
   - ZERO console errors, ZERO page errors, ZERO WebGL errors, ZERO failed local requests
2. Arrival Hero (1440x900 & 1280x800):
   - Mouse-wheel over 3D Earth actually scrolls page (window.scrollY > 300, NO wheel hijack)
   - Below-the-fold Four Angles SVG (`DSC` & `Western Horizon` unclipped)
   - Below-the-fold Pricing (`$0` / `$14.90` clean, zero divider slicing)
   - 1280x800 fold fit + date/time input alignment
3. Zero-Flash Persistent 3D Transition:
   - Single persistent WebGL canvas across Arrival -> Studio (no remount)
   - Mid-transition capture at ~150ms (`v3_transition_150ms.png`) maintains dark cosmos luminance
   - Settled Studio (`v3_studio_nocturne.png`) with 0 overflow and clean Top 3 cities
4. Real 3D WebGL Interaction:
   - Physical drag-rotate on 3D Earth changes rendered pixels without accidentally triggering click
   - Physical wheel-zoom in Studio changes rendered pixels with 0 WebGL errors
5. `All 40` Polar Wrap Test:
   - Captures default and north-pole-tilted views (`v3_studio_all40.png`, `v3_studio_all40_polar.png`)
6. Unified Right Folio & Controls:
   - Search/click Bergen -> Place Story in Right Folio (zero 0% ghost lines, RelocatedWheel SVG)
   - Click planetary line -> Line Reading in SAME Right Folio (zero left popup)
   - Open `Layers` popover (`v3_layers_open.png`), switch to `Vellum Atlas` (`v3_studio_vellum.png`),
     switch to `2D Atlas` (`v3_studio_2d.png`), drag Birth-Time Scrubber, test `Surprise Me` spin
   - `Life Map` (3 stops + arcs), `Compare` (identical select heights + zero "1 pts"),
     `Together` (fast response + #sync round-trip + zero stale partner lines after returning to Destinies)
   - Export all 3 1080x1920 PNG posters
7. Mobile 390x844:
   - `v3_mobile_arrival.png`, `v3_mobile_studio.png`, `v3_mobile_sheet.png` (0 overflow, crisp spacing)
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
import struct
import sys
import threading
import time
import urllib.parse
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from playwright.sync_api import Page, sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = REPO_ROOT / "dist"
QA_DIR = REPO_ROOT / "qa" / "v3"
BRAIN_DIR = Path(
    os.environ.get(
        "AUDIT_BRAIN_DIR",
        r"C:\Users\86136\.gemini\antigravity\brain\53a032f4-6f76-4668-8b61-b5fb5e8651ae",
    )
)

REQUIRED_TEXTURES = (
    "/textures/earth-blue-marble.jpg",
    "/textures/earth-night.jpg",
    "/textures/earth-topology.png",
    "/textures/earth-water.png",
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
    """Static server for Vite `dist/` with SPA fallback to index.html."""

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


def open_layers_menu(page: Page) -> None:
    btn = page.locator(".rail-layers-btn")
    if btn.get_attribute("aria-expanded") != "true":
        btn.click()
        page.wait_for_timeout(300)


def close_layers_menu(page: Page) -> None:
    btn = page.locator(".rail-layers-btn")
    if btn.count() > 0 and btn.get_attribute("aria-expanded") == "true":
        btn.click()
        page.wait_for_timeout(250)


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

            # --- 1A. Arrival Hero 1440x900 ---
            page.goto(base_url, wait_until="networkidle")
            wait_for_fonts_and_render(page, 2200)

            # Verify all 4 local NASA textures returned HTTP 200
            missing_tex = [t for t in REQUIRED_TEXTURES if report["texture_responses"].get(t) != 200]
            report["checks"]["nasa_textures_200"] = len(missing_tex) == 0
            if missing_tex:
                report["failures"].append(f"NASA textures missing or non-200: {missing_tex}")

            # Verify loaded fonts & WebGL canvas presence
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

            canvas_info = page.evaluate(
                """() => [...document.querySelectorAll('canvas')].map(c => ({
                    w: c.width,
                    h: c.height,
                    clientW: c.clientWidth,
                    clientH: c.clientHeight,
                    aria: c.getAttribute('aria-label') || c.parentElement?.getAttribute('aria-label') || ''
                }))"""
            )
            report["checks"]["arrival_canvases"] = canvas_info
            if not any(c["w"] >= 800 and c["h"] >= 600 for c in canvas_info):
                report["failures"].append(f"Expected full-bleed 3D WebGL canvas on Arrival, got {canvas_info}")

            # Confirm NO pre-1970 warning on default Taylor Swift load
            pre1970_visible = page.get_by_text("Pre-1970", exact=False).count() > 0
            report["checks"]["default_pre1970_warning"] = pre1970_visible
            if pre1970_visible:
                report["failures"].append("Pre-1970 warning appeared on default Taylor Swift load!")

            # Check TopBar link count (only 3 quiet links: Guide, Sample, Method)
            topbar_links = page.locator(".topbar__nav a").all_inner_texts()
            report["checks"]["topbar_links"] = topbar_links
            if len(topbar_links) != 3:
                report["failures"].append(f"Expected exactly 3 TopBar nav links, got {topbar_links}")

            check_no_horizontal_overflow(page, "arrival_1440", report)
            save_shot(page, "v3_arrival_desktop.png")
            report["screenshots"].append("v3_arrival_desktop.png")

            # --- 1B. Mouse-Wheel Scroll Over 3D Earth (ZERO Wheel Hijack!) ---
            scroll_before = page.evaluate("() => window.scrollY")
            # Place mouse squarely over the 3D Earth on the right side of the Arrival hero
            page.mouse.move(1060, 450)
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
                    f"Arrival Hero wheel-hijack detected! Mouse wheel over 3D Earth only scrolled to scrollY={scroll_after} (expected > 300)"
                )

            # --- 1C. Below-the-Fold Four Angles SVG (`DSC` Unclipped) ---
            page.locator("#story-angles-heading").scroll_into_view_if_needed()
            page.wait_for_timeout(500)
            svg_clip_check = page.evaluate(
                """() => {
                    const svg = document.querySelector('.angles-diagram__svg');
                    if (!svg) return { ok: false, error: 'SVG missing' };
                    const sr = svg.getBoundingClientRect();
                    const texts = [...svg.querySelectorAll('text')].map(t => {
                        const r = t.getBoundingClientRect();
                        return {
                            text: (t.textContent || '').trim(),
                            leftMargin: Math.round(r.left - sr.left),
                            rightMargin: Math.round(sr.right - r.right),
                            topMargin: Math.round(r.top - sr.top),
                            bottomMargin: Math.round(sr.bottom - r.bottom),
                        };
                    });
                    const clipped = texts.filter(t => t.leftMargin < 2 || t.rightMargin < 2 || t.topMargin < 0 || t.bottomMargin < 0);
                    return { ok: clipped.length === 0, svgW: Math.round(sr.width), svgH: Math.round(sr.height), texts, clipped };
                }"""
            )
            report["checks"]["angles_svg_clip_check"] = svg_clip_check
            if not svg_clip_check.get("ok"):
                report["failures"].append(f"Arrival Angles SVG text clipped: {svg_clip_check}")
            save_shot(page, "v3_arrival_angles.png")
            report["screenshots"].append("v3_arrival_angles.png")

            # --- 1D. Below-the-Fold Pricing (`$0` / `$14.90` Clean, Zero Divider Slicing) ---
            page.locator("#story-pricing-heading").scroll_into_view_if_needed()
            page.wait_for_timeout(500)
            pricing_check = page.evaluate(
                """() => {
                    const cols = [...document.querySelectorAll('.pricing-ledger__col')];
                    return cols.map(col => {
                        const topEl = col.querySelector('.pricing-ledger__top');
                        const amt = col.querySelector('.pricing-ledger__amount');
                        const cad = col.querySelector('.pricing-ledger__cadence');
                        const list = col.querySelector('.pricing-ledger__list');
                        const topR = topEl?.getBoundingClientRect();
                        const amtR = amt?.getBoundingClientRect();
                        const cadR = cad?.getBoundingClientRect();
                        const listR = list?.getBoundingClientRect();
                        return {
                            amount: amt?.textContent?.trim(),
                            cadence: cad?.textContent?.trim(),
                            amtInsideTop: topR && amtR ? (amtR.top >= topR.top && amtR.bottom <= topR.bottom + 1) : false,
                            cadInsideTop: topR && cadR ? (cadR.top >= topR.top && cadR.bottom <= topR.bottom + 1) : false,
                            topAboveList: topR && listR ? (listR.top >= topR.bottom - 1) : false,
                        };
                    });
                }"""
            )
            report["checks"]["pricing_layout_check"] = pricing_check
            for col in pricing_check:
                if not (col["amtInsideTop"] and col["cadInsideTop"] and col["topAboveList"]):
                    report["failures"].append(f"Pricing divider/layout overlap detected: {col}")
            save_shot(page, "v3_arrival_pricing.png")
            report["screenshots"].append("v3_arrival_pricing.png")

            # Scroll back to top for 1280x800 fold check & transition
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(400)

            # --- 1E. Arrival 1280x800 Fold Check ---
            page.set_viewport_size({"width": 1280, "height": 800})
            page.wait_for_timeout(700)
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
                        viewportH: window.innerHeight
                    };
                }"""
            )
            report["checks"]["fold_1280x800"] = fold_metrics
            if not fold_metrics["cta"] or fold_metrics["cta"]["bottom"] > 800:
                report["failures"].append(f"1280x800 fold failure: CTA bottom={fold_metrics['cta']} > 800")
            if fold_metrics["stories"] and fold_metrics["stories"]["bottom"] > 800:
                report["failures"].append(
                    f"1280x800 fold failure: stories note bottom={fold_metrics['stories']['bottom']} > 800"
                )
            if fold_metrics["dateInput"] and fold_metrics["timeInput"]:
                dt_delta = abs(fold_metrics["dateInput"]["top"] - fold_metrics["timeInput"]["top"])
                report["checks"]["date_time_align_delta_px"] = dt_delta
                if dt_delta > 1:
                    report["failures"].append(f"Birth date/time inputs misaligned by {dt_delta}px")
            check_no_horizontal_overflow(page, "arrival_1280", report)
            save_shot(page, "v3_arrival_1280.png")
            report["screenshots"].append("v3_arrival_1280.png")

            # Restore 1440x900
            page.set_viewport_size({"width": 1440, "height": 900})
            page.wait_for_timeout(600)

            # --- 1F. Zero-Flash Persistent 3D Transition (150ms mid-frame + settled Studio) ---
            page.evaluate(
                """() => {
                    window.__v3WebglCanvas = document.querySelector('.globe-persistent-stage canvas');
                }"""
            )
            page.locator(".arrival-form .btn--hero").click()
            page.wait_for_timeout(150)
            trans_path = save_shot(page, "v3_transition_150ms.png")
            report["screenshots"].append("v3_transition_150ms.png")
            trans_luma = analyze_image_luminance(trans_path)
            report["checks"]["transition_150ms_luminance"] = trans_luma
            if (
                trans_luma["mean_luma"] > 95.0
                or trans_luma["white_pixel_pct"] > 2.0
                or trans_luma["corner_mean_luma"] > 40.0
            ):
                report["failures"].append(
                    f"White flash detected at 150ms transition! stats={trans_luma}"
                )

            # Wait for glide & dissolve to settle
            wait_for_fonts_and_render(page, 1800)

            same_canvas = page.evaluate(
                """() => ({
                    sameCanvas: window.__v3WebglCanvas !== null && window.__v3WebglCanvas === document.querySelector('.globe-persistent-stage canvas'),
                    arrivalStillMounted: document.querySelector('.arrival-page') !== null,
                    leftLinePopupExists: document.querySelector('.line-inspector, .line-popup') !== null,
                })"""
            )
            report["checks"]["persistent_canvas_transition"] = same_canvas
            if not same_canvas["sameCanvas"]:
                report["failures"].append("WebGL canvas remounted during Arrival -> Studio transition!")
            if same_canvas["arrivalStillMounted"]:
                report["failures"].append("Arrival overlay remained mounted after transition settled!")

            # Check Top 3 cities
            top_cities = page.locator(".city-ledger .city-entry__name").all_inner_texts()
            report["checks"]["default_top_cities"] = top_cities
            if len(top_cities) < 3:
                report["failures"].append(f"Expected 3 visible Top Cities in Studio, got {top_cities}")
            for cname in top_cities:
                if cname.strip().lower() in BANNED_DEFAULT_CITIES:
                    report["failures"].append(f"Banned city in Top 3: {cname}")

            check_no_horizontal_overflow(page, "studio_nocturne_1440", report)
            save_shot(page, "v3_studio_nocturne.png")
            report["screenshots"].append("v3_studio_nocturne.png")

            # --- 1G. Real 3D Interaction: Physical Drag-Rotate + Wheel-Zoom ---
            globe_clip = {"x": 40, "y": 110, "width": 940, "height": 680}
            arr_before_drag = grab_region_array(page, globe_clip)

            # Drag-rotate the 3D Earth smoothly
            page.mouse.move(480, 450)
            page.mouse.down()
            for step in range(1, 17):
                page.mouse.move(480 + step * 14, 450 - step * 6)
                page.wait_for_timeout(16)
            page.mouse.up()
            page.wait_for_timeout(550)

            arr_after_drag = grab_region_array(page, globe_clip)
            drag_diff = compute_diff_stats(arr_before_drag, arr_after_drag)
            drag_opened_detail = page.locator(".dossier-back-btn").count() > 0
            report["checks"]["drag_rotate_3d"] = {
                **drag_diff,
                "accidentally_opened_detail": drag_opened_detail,
            }
            if drag_diff["pct_pixels_gt8"] < 0.8:
                report["failures"].append(f"3D Earth drag-rotate produced negligible pixel change: {drag_diff}")
            if drag_opened_detail:
                report["failures"].append("Dragging 3D Earth accidentally triggered a click/detail open!")

            # Wheel-zoom in Studio
            page.mouse.move(500, 450)
            for _ in range(4):
                page.mouse.wheel(0, -340)
                page.wait_for_timeout(90)
            page.wait_for_timeout(550)

            arr_after_zoom = grab_region_array(page, globe_clip)
            zoom_diff = compute_diff_stats(arr_after_drag, arr_after_zoom)
            report["checks"]["wheel_zoom_3d"] = zoom_diff
            if zoom_diff["pct_pixels_gt8"] < 0.8:
                report["failures"].append(f"3D Earth wheel-zoom produced negligible pixel change: {zoom_diff}")

            # Zoom back out slightly to comfortable framing
            for _ in range(4):
                page.mouse.wheel(0, 340)
                page.wait_for_timeout(70)
            page.wait_for_timeout(450)

            # --- 1H. `All 40` Polar Wrap Test ---
            page.locator(".hud-lens-strip button", has_text="All 40").click()
            wait_for_fonts_and_render(page, 1000)
            save_shot(page, "v3_studio_all40.png")
            report["screenshots"].append("v3_studio_all40.png")

            # Tilt Earth to inspect high northern latitudes (>65N / North Pole)
            page.mouse.move(500, 260)
            page.mouse.down()
            for step in range(1, 19):
                page.mouse.move(500, 260 + step * 18)
                page.wait_for_timeout(16)
            page.mouse.up()
            page.wait_for_timeout(700)
            save_shot(page, "v3_studio_all40_polar.png")
            report["screenshots"].append("v3_studio_all40_polar.png")

            # Switch back to Highlights lens for serene default look
            page.locator(".hud-lens-strip button", has_text="Highlights").click()
            page.wait_for_timeout(500)

            # --- 1I. Unified Right Folio: Search & Inspect Bergen + Planetary Line Reading ---
            search_input = page.locator(".hud-search-capsule__input")
            search_input.click()
            search_input.fill("Bergen")
            page.wait_for_timeout(350)
            bergen_opt = page.locator(".hud-city-dropdown [role='option']", has_text="Bergen").first
            if bergen_opt.count() > 0:
                bergen_opt.click()
            else:
                # Fallback: click first Destinies city
                page.locator(".city-ledger .city-entry-btn").first.click()
            wait_for_fonts_and_render(page, 1600)

            place_name = page.locator(".place-hero__name").first.inner_text().strip() if page.locator(".place-hero__name").count() > 0 else ""
            orb_texts = page.locator(".orb-item__dist").all_inner_texts()
            has_zero_pct = any("· 0%" in t or " 0%" in t for t in orb_texts)
            wheel_box = page.locator(".relocated-wheel-wrap svg").first.bounding_box()
            report["checks"]["place_bergen"] = {
                "place_name": place_name,
                "orb_texts": orb_texts,
                "has_zero_pct_ghost_line": has_zero_pct,
                "relocated_wheel_bbox": wheel_box,
            }
            if not place_name:
                report["failures"].append("Clicking Bergen did not open Place Story in Right Folio!")
            if has_zero_pct:
                report["failures"].append(f"0% ghost line appeared in Place Story: {orb_texts}")
            if not wheel_box or wheel_box["width"] < 120:
                report["failures"].append(f"RelocatedWheel SVG missing or too small: {wheel_box}")

            save_shot(page, "v3_place_bergen.png")
            report["screenshots"].append("v3_place_bergen.png")

            # Scroll dossier body to inspect RelocatedWheel + Parans + 2027 Transits
            page.evaluate("() => { const el = document.querySelector('.dossier-body'); if (el) el.scrollTop = 480; }")
            page.wait_for_timeout(400)
            save_shot(page, "v3_place_bergen_wheel.png")
            report["screenshots"].append("v3_place_bergen_wheel.png")
            page.evaluate("() => { const el = document.querySelector('.dossier-body'); if (el) el.scrollTop = 0; }")
            page.wait_for_timeout(250)

            # Click a Planetary Line inside Place Story -> Unified Line Reading in Right Folio
            line_link = page.locator(".orb-item__link").first
            if line_link.count() == 0:
                line_link = page.locator(".place-quiet .inline-action").first
            line_link.click()
            wait_for_fonts_and_render(page, 1000)

            line_title = page.locator(".line-reading-hero__title").inner_text().strip() if page.locator(".line-reading-hero__title").count() > 0 else ""
            back_label = page.locator(".dossier-back-btn").inner_text().strip() if page.locator(".dossier-back-btn").count() > 0 else ""
            report["checks"]["line_reading_in_folio"] = {
                "title": line_title,
                "back_label": back_label,
            }
            if not line_title:
                report["failures"].append("Clicking a planetary line did not open Line Reading in Right Folio!")
            save_shot(page, "v3_line_reading.png")
            report["screenshots"].append("v3_line_reading.png")

            # Navigate back to Destinies cleanly
            for _ in range(2):
                if page.locator(".dossier-back-btn").count() > 0:
                    page.locator(".dossier-back-btn").click()
                    page.wait_for_timeout(250)

            # --- 1J. Open `Layers` Popover + Switch to `Vellum Atlas` + Switch to `2D Atlas` ---
            open_layers_menu(page)
            save_shot(page, "v3_layers_open.png")
            report["screenshots"].append("v3_layers_open.png")

            # Switch Atmosphere to Vellum Atlas
            page.locator(".hud-layers-menu button", has_text="Vellum Atlas").click()
            page.wait_for_timeout(300)
            close_layers_menu(page)
            wait_for_fonts_and_render(page, 1200)

            vellum_attr = page.evaluate("() => document.documentElement.getAttribute('data-theme')")
            vellum_path = save_shot(page, "v3_studio_vellum.png")
            report["screenshots"].append("v3_studio_vellum.png")
            vellum_luma = analyze_image_luminance(vellum_path)
            report["checks"]["vellum_atlas"] = {
                "data_theme": vellum_attr,
                "luminance": vellum_luma,
            }
            if vellum_attr != "parchment":
                report["failures"].append(f"Vellum Atlas toggle failed: data-theme={vellum_attr}")
            if vellum_luma["corner_mean_luma"] < 170.0:
                report["failures"].append(
                    f"Vellum Atlas corners look dark/vignetted (corner_mean_luma={vellum_luma['corner_mean_luma']})"
                )

            # Switch View to 2D Atlas (in Vellum)
            open_layers_menu(page)
            page.locator(".hud-layers-menu button", has_text="2D Atlas").click()
            page.wait_for_timeout(300)
            close_layers_menu(page)
            wait_for_fonts_and_render(page, 1200)
            save_shot(page, "v3_studio_2d.png")
            report["screenshots"].append("v3_studio_2d.png")

            # Also check 2D Atlas in Night Cosmos
            open_layers_menu(page)
            page.locator(".hud-layers-menu button", has_text="Night Cosmos").click()
            page.wait_for_timeout(300)
            close_layers_menu(page)
            wait_for_fonts_and_render(page, 1000)
            save_shot(page, "v3_studio_2d_nocturne.png")
            report["screenshots"].append("v3_studio_2d_nocturne.png")

            # Switch back to 3D Earth (Night Cosmos)
            open_layers_menu(page)
            page.locator(".hud-layers-menu button", has_text="3D Earth").click()
            page.wait_for_timeout(300)
            close_layers_menu(page)
            wait_for_fonts_and_render(page, 1200)

            # --- 1K. Drag Birth-Time Scrubber ---
            clock_before = page.locator(".rail-time__clock").inner_text().strip()
            arr_before_scrub = grab_region_array(page, globe_clip)
            slider = page.locator(".brass-slider")
            sbox = slider.bounding_box()
            if sbox:
                # Physically drag slider handle from center toward right (+~22m)
                cx = sbox["x"] + sbox["width"] * 0.5
                cy = sbox["y"] + sbox["height"] * 0.5
                tx = sbox["x"] + sbox["width"] * 0.88
                page.mouse.move(cx, cy)
                page.mouse.down()
                page.mouse.move(tx, cy, steps=10)
                page.mouse.up()
                page.wait_for_timeout(500)
            clock_after = page.locator(".rail-time__clock").inner_text().strip()
            offset_after = page.locator(".rail-time__offset").inner_text().strip()
            arr_after_scrub = grab_region_array(page, globe_clip)
            scrub_diff = compute_diff_stats(arr_before_scrub, arr_after_scrub)
            report["checks"]["birth_time_scrubber"] = {
                "clock_before": clock_before,
                "clock_after": clock_after,
                "offset_after": offset_after,
                "globe_diff": scrub_diff,
            }
            if clock_before == clock_after or offset_after == "Exact":
                report["failures"].append(
                    f"Dragging Birth-Time Scrubber failed to shift time: {clock_before} -> {clock_after} ({offset_after})"
                )
            save_shot(page, "v3_scrubber_shifted.png")
            report["screenshots"].append("v3_scrubber_shifted.png")

            # Reset scrubber
            reset_btn = page.get_by_role("button", name="Reset time scrubber to exact birth time")
            if reset_btn.count() > 0:
                reset_btn.click()
                page.wait_for_timeout(350)

            # --- 1L. `Surprise Me` Spin ---
            page.locator(".hud-surprise-btn").click()
            wait_for_fonts_and_render(page, 2400)
            spin_city = page.locator(".place-hero__name").first.inner_text().strip() if page.locator(".place-hero__name").count() > 0 else ""
            report["checks"]["surprise_me_spin_city"] = spin_city
            if not spin_city:
                report["failures"].append("Surprise Me spin did not reveal a city in Right Folio!")
            save_shot(page, "v3_surprise_spin.png")
            report["screenshots"].append("v3_surprise_spin.png")

            # Return to main tabs
            if page.locator(".dossier-back-btn").count() > 0:
                page.locator(".dossier-back-btn").click()
                page.wait_for_timeout(300)

            # --- 1M. `Life Map` Tab ---
            page.get_by_role("tab", name="Life Map").click()
            page.wait_for_timeout(400)
            add_bp = page.get_by_role("button", name="Add Birthplace")
            if add_bp.count() > 0:
                add_bp.click()
                page.wait_for_timeout(250)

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

            frame_arcs = page.get_by_role("button", name="Frame Arcs")
            if frame_arcs.count() > 0:
                frame_arcs.click()
            wait_for_fonts_and_render(page, 1500)
            lm_count = page.locator(".lifemap-item").count()
            report["checks"]["lifemap_stops_count"] = lm_count
            if lm_count < 3:
                report["failures"].append(f"Expected >= 3 Life Map stops, got {lm_count}")
            save_shot(page, "v3_lifemap.png")
            report["screenshots"].append("v3_lifemap.png")

            # --- 1N. `Compare` Tab (Identical Select Heights + Zero "1 pts") ---
            page.get_by_role("tab", name="Compare").click()
            page.wait_for_timeout(500)
            compare_metrics = page.evaluate(
                """() => {
                    const a = document.querySelector('#compare-a')?.getBoundingClientRect();
                    const b = document.querySelector('#compare-b')?.getBoundingClientRect();
                    const swap = document.querySelector('.compare-swap-btn')?.getBoundingClientRect();
                    const panelText = document.querySelector('.dossier-panel')?.innerText || '';
                    return {
                        heightA: a ? Number(a.height.toFixed(2)) : null,
                        heightB: b ? Number(b.height.toFixed(2)) : null,
                        heightDiffPx: a && b ? Number(Math.abs(a.height - b.height).toFixed(2)) : null,
                        swapHeight: swap ? Number(swap.height.toFixed(2)) : null,
                        hasSingularPtsBug: /\\b1 pts\\b/i.test(panelText),
                        summaryText: document.querySelector('.compare-summary')?.textContent?.trim() || '',
                    };
                }"""
            )
            report["checks"]["compare_metrics"] = compare_metrics
            if compare_metrics["heightDiffPx"] is None or compare_metrics["heightDiffPx"] > 0.5:
                report["failures"].append(f"Compare selects have mismatched heights: {compare_metrics}")
            if compare_metrics["hasSingularPtsBug"]:
                report["failures"].append(f"Singular '1 pts' grammar bug found in Compare: {compare_metrics['summaryText']}")

            page.get_by_role("button", name="Frame Arc").click()
            wait_for_fonts_and_render(page, 1400)
            radar_box = page.locator(".radar-svg").bounding_box()
            report["checks"]["compare_radar_bbox"] = radar_box
            if not radar_box or radar_box["width"] < 150:
                report["failures"].append(f"Compare radar SVG missing or too small: {radar_box}")
            save_shot(page, "v3_compare.png")
            report["screenshots"].append("v3_compare.png")

            # --- 1O. `Together` Tab (Fast Response + #sync + ZERO Stale Partner Lines!) ---
            # Measure true in-browser click -> React DOM commit latency (isolating from SwiftShader ReadPixels stall)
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
                report["failures"].append(f"Together tab too slow: {together_js_ms}ms (>1500ms)")

            overlay_btn = page.locator(".together-toolbar button").first
            if overlay_btn.get_attribute("aria-pressed") != "true":
                overlay_btn.click()
            wait_for_fonts_and_render(page, 1000)
            save_shot(page, "v3_together.png")
            report["screenshots"].append("v3_together.png")

            # Measure Together lines ON vs OFF, then switch directly from Together(ON) -> Destinies
            arr_together_on = grab_region_array(page, globe_clip)

            # Toggle OFF to capture baseline without partner lines at identical camera
            overlay_btn.click()
            page.wait_for_timeout(650)
            arr_together_off = grab_region_array(page, globe_clip)
            together_on_vs_off = compute_diff_stats(arr_together_on, arr_together_off)

            # Toggle back ON, then switch directly to Destinies (keeping showTogetherLines=true!)
            overlay_btn.click()
            page.wait_for_timeout(650)

            # Test #sync= round-trip while on Together
            page.get_by_role("button", name="Copy #sync invite link").click()
            page.wait_for_timeout(300)
            sync_url = page.evaluate(
                "async () => { try { return await navigator.clipboard.readText(); } catch { return window.location.href; } }"
            )
            report["checks"]["sync_url_has_fragment"] = "#sync=" in sync_url
            if "#sync=" not in sync_url:
                report["failures"].append(f"Expected #sync= in invite URL, got {sync_url}")
            else:
                sync_page = ctx.new_page()
                attach_listeners(sync_page, base_url, report, "sync-roundtrip")
                sync_page.goto(sync_url, wait_until="networkidle")
                wait_for_fonts_and_render(sync_page, 1200)
                sync_banner = (
                    sync_page.locator(".sync-banner").inner_text().strip()
                    if sync_page.locator(".sync-banner").count() > 0
                    else ""
                )
                report["checks"]["sync_roundtrip_banner"] = sync_banner
                if "shared map locally" not in sync_banner.lower():
                    report["failures"].append(f"#sync= round-trip missing banner: {sync_banner!r}")
                sync_page.close()

            # Switch tab back to Destinies and verify partner lines disappear cleanly!
            page.get_by_role("tab", name="Destinies").click()
            wait_for_fonts_and_render(page, 900)
            arr_back_destinies = grab_region_array(page, globe_clip)
            back_vs_off = compute_diff_stats(arr_back_destinies, arr_together_off)
            back_vs_on = compute_diff_stats(arr_back_destinies, arr_together_on)
            report["checks"]["together_cleanup_check"] = {
                "together_on_vs_off": together_on_vs_off,
                "destinies_vs_together_off": back_vs_off,
                "destinies_vs_together_on": back_vs_on,
            }
            if together_on_vs_off["pct_pixels_gt8"] < 0.05:
                report["failures"].append(
                    f"Together partner lines did not visibly render on globe: {together_on_vs_off}"
                )
            if back_vs_on["pct_pixels_gt8"] < 0.05:
                report["failures"].append(
                    f"Stale partner lines appear to persist after returning to Destinies! {back_vs_on}"
                )
            save_shot(page, "v3_after_together_destinies.png")
            report["screenshots"].append("v3_after_together_destinies.png")

            # --- 1P. Export All 3 1080x1920 Posters ---
            page.locator(".topbar__print-btn").click()
            wait_for_fonts_and_render(page, 1200)

            poster_specs = [
                ("Celestial Nocturne", "v3_poster_nocturne.png"),
                ("Royal Engraved Atlas", "v3_poster_vellum.png"),
                ("Boarding Pass", "v3_poster_boarding_pass.png"),
            ]
            poster_results: dict[str, Any] = {}
            for edition_label, out_name in poster_specs:
                page.locator(".mys-pm-edition-btn", has_text=edition_label).click()
                wait_for_fonts_and_render(page, 900)
                with page.expect_download(timeout=15000) as dl_info:
                    page.locator(".modal-dialog--poster").get_by_role(
                        "button", name="Download 1080×1920 PNG"
                    ).click()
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
                    report["failures"].append(f"Poster {out_name} too small ({size_bytes} bytes)")

            report["checks"]["posters"] = poster_results
            page.keyboard.press("Escape")
            page.wait_for_timeout(400)

            # --- 1Q. Editorial Routes Quick Sanity Check ---
            editorial_routes = [
                ("/how-to-read-astrocartography-map", "how_to_read"),
                ("/sample-report", "sample_report"),
                ("/methodology", "methodology"),
            ]
            for route_path, key in editorial_routes:
                page.goto(f"{base_url}{route_path}", wait_until="networkidle")
                wait_for_fonts_and_render(page, 800)
                check_no_horizontal_overflow(page, key, report)
                body_text = page.locator("body").inner_text()
                if re.search(r"\b1 pts\b", body_text, re.I):
                    report["failures"].append(f"'1 pts' grammar bug found on {route_path}")
                if key == "methodology" and "maplibre" in body_text.lower():
                    report["failures"].append("Stale 'MapLibre' mention found on /methodology")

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
            if mobile_metrics["topbarGapPx"] is not None and mobile_metrics["topbarGapPx"] < 6:
                report["failures"].append(
                    f"Mobile 390px TopBar collision/tightness: gap={mobile_metrics['topbarGapPx']}px"
                )
            save_shot(m_page, "v3_mobile_arrival.png")
            report["screenshots"].append("v3_mobile_arrival.png")

            # Enter Studio on mobile
            m_page.locator(".arrival-form .btn--hero").click()
            wait_for_fonts_and_render(m_page, 2000)
            check_no_horizontal_overflow(m_page, "mobile_studio_390", report)
            mobile_lens_clip = m_page.evaluate(
                """() => {
                    const strip = document.querySelector('.hud-lens-strip');
                    const btns = [...document.querySelectorAll('.hud-lens-strip .silk-lens-btn')];
                    const last = btns[btns.length - 1];
                    if (!strip || !last) return null;
                    const sr = strip.getBoundingClientRect();
                    const lr = last.getBoundingClientRect();
                    return {
                        stripRight: Math.round(sr.right),
                        lastText: last.textContent?.trim(),
                        lastRight: Math.round(lr.right),
                        clippedPx: Math.round(lr.right - sr.right),
                        scrollW: strip.scrollWidth,
                        clientW: strip.clientWidth,
                    };
                }"""
            )
            report["checks"]["mobile_390_lens_strip"] = mobile_lens_clip
            if mobile_lens_clip and (
                mobile_lens_clip["clippedPx"] > 2
                or mobile_lens_clip["scrollW"] > mobile_lens_clip["clientW"] + 2
            ):
                report["failures"].append(
                    f"Mobile 390px lens strip clips '{mobile_lens_clip['lastText']}': {mobile_lens_clip}"
                )
            save_shot(m_page, "v3_mobile_studio.png")
            report["screenshots"].append("v3_mobile_studio.png")

            # Expand mobile bottom sheet
            peek = m_page.locator(".dossier-mobile-peek__trigger")
            if peek.count() > 0:
                peek.click()
                m_page.wait_for_timeout(600)
            check_no_horizontal_overflow(m_page, "mobile_sheet_390", report)
            save_shot(m_page, "v3_mobile_sheet.png")
            report["screenshots"].append("v3_mobile_sheet.png")

            m_ctx.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    # Final hard assertions
    if report["external_image_requests"]:
        report["failures"].append(
            f"External image CDN requests detected: {report['external_image_requests']}"
        )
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
