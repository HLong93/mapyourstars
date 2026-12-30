#!/usr/bin/env python3
"""
MapYourStars V5 — Ruthless Cold-Start Visual, Performance, Print-PDF & Functional QA Audit
Exclusive owner: v5-critic-final

Strictly manages a short-lived local Python http.server inside `try ... finally`
so ZERO background server processes ever remain running.
"""

from __future__ import annotations

import base64
import functools
import http.server
import io
import json
import mimetypes
import os
import re
import socketserver
import sys
import threading
import time
import urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from playwright.sync_api import Page, sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = REPO_ROOT / "dist"
BRAIN_DIR = Path(
    os.environ.get(
        "AUDIT_BRAIN_DIR",
        r"C:\Users\86136\.gemini\antigravity\brain\25c7e6db-1f17-4619-b2fd-bfd2f3b7e7c6",
    )
)

BANNED_PROSE_LITERALS = (
    "Ground note:",
    "Agile Voice in Motion",
)
DOUBLE_AND_RE = re.compile(r"\band\s+and\b", re.IGNORECASE)
DOUBLE_AND_SENTENCE_RE = re.compile(r"\b[A-Za-z]+\s+and\s+[A-Za-z]+\s+and\s+[A-Za-z]+\b")

DEV_ERROR_PATTERNS = (
    "vite_",
    "not configured",
    "env var",
    "missing key",
    "checkout error",
    "failed to initialize",
    "stripe key",
)

SPOT_CHECK_SEO_ROUTES = (
    "/lines/venus-line",
    "/relocation-chart-calculator",
    "/birthday-solar-return-map",
    "/celebrities/taylor-swift",
    "/sample-report",
)


class PrerenderAwareSPAHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args: Any, directory: str, **kwargs: Any) -> None:
        super().__init__(*args, directory=directory, **kwargs)

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        pass

    def do_GET(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlsplit(self.path)
        rel_path = parsed.path.lstrip("/")
        base = Path(self.directory)
        candidate = base / rel_path

        if rel_path == "":
            self.path = "/index.html"
        elif candidate.is_dir() and (candidate / "index.html").is_file():
            self.path = f"/{rel_path.rstrip('/')}/index.html"
        elif not candidate.exists() and "." not in Path(rel_path).name:
            self.path = "/index.html"

        super().do_GET()


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def start_dist_server() -> tuple[ThreadingHTTPServer, str]:
    if not (DIST_DIR / "index.html").is_file():
        raise RuntimeError(f"Missing built dist/index.html at {DIST_DIR}")
    mimetypes.add_type("application/javascript", ".js")
    mimetypes.add_type("text/css", ".css")
    mimetypes.add_type("image/svg+xml", ".svg")
    mimetypes.add_type("image/webp", ".webp")
    mimetypes.add_type("application/xml", ".xml")
    handler = functools.partial(PrerenderAwareSPAHandler, directory=str(DIST_DIR))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{port}"


def stub_blocked_google_fonts(page: Page) -> None:
    """Prevent Playwright screenshot hangs when external Google Fonts CDN is unreachable."""
    page.route(
        re.compile(r"^https://fonts\.(googleapis|gstatic)\.com/"),
        lambda route: route.fulfill(status=200, content_type="text/css", body=""),
    )


RAF_FREEZE_SHIM = """
(() => {
  const realRAF = window.requestAnimationFrame.bind(window);
  const realCAF = window.cancelAnimationFrame.bind(window);
  window.__auditFreeze = false;
  const heldRaf = new Map();
  let nextId = 1000000;
  let lastRun = 0;
  window.requestAnimationFrame = (cb) => {
    if (window.__auditFreeze) {
      const id = ++nextId;
      heldRaf.set(id, cb);
      return id;
    }
    const now = performance.now();
    const wait = Math.max(0, 34 - (now - lastRun));
    if (wait <= 2) {
      lastRun = now;
      return realRAF(cb);
    }
    const id = ++nextId;
    const t = window.setTimeout(() => {
      if (!heldRaf.has(id)) return;
      heldRaf.delete(id);
      if (window.__auditFreeze) {
        heldRaf.set(id, cb);
        return;
      }
      lastRun = performance.now();
      realRAF(cb);
    }, wait);
    heldRaf.set(id, { cb, timer: t });
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (heldRaf.has(id)) {
      const entry = heldRaf.get(id);
      if (entry && entry.timer) window.clearTimeout(entry.timer);
      heldRaf.delete(id);
      return;
    }
    return realCAF(id);
  };
  window.__auditSetFreeze = (freeze) => {
    window.__auditFreeze = freeze;
    if (!freeze && heldRaf.size > 0) {
      const items = [...heldRaf.values()];
      heldRaf.clear();
      for (const item of items) {
        const cb = typeof item === 'function' ? item : item?.cb;
        if (item?.timer) window.clearTimeout(item.timer);
        if (cb) realRAF(cb);
      }
    }
  };
})();
"""

_CDP_SESSIONS: dict[int, Any] = {}


def _get_cdp(page: Page) -> Any:
    key = id(page)
    cdp = _CDP_SESSIONS.get(key)
    if cdp is None:
        cdp = page.context.new_cdp_session(page)
        _CDP_SESSIONS[key] = cdp
    return cdp


def _capture_png_bytes(page: Page, clip: dict[str, float] | None = None) -> bytes:
    cdp = _get_cdp(page)
    params: dict[str, Any] = {"format": "png", "fromSurface": True}
    if clip is not None:
        params["clip"] = {
            "x": clip["x"],
            "y": clip["y"],
            "width": clip["width"],
            "height": clip["height"],
            "scale": 1,
        }
    else:
        try:
            vp = page.viewport_size
            if vp:
                params["clip"] = {"x": 0, "y": 0, "width": vp["width"], "height": vp["height"], "scale": 1}
        except Exception:
            pass
    try:
        page.evaluate("() => window.__auditSetFreeze && window.__auditSetFreeze(true)")
        page.wait_for_timeout(45)
    except Exception:
        pass
    try:
        res = cdp.send("Page.captureScreenshot", params)
    finally:
        try:
            page.evaluate("() => window.__auditSetFreeze && window.__auditSetFreeze(false)")
        except Exception:
            pass
    return base64.b64decode(res["data"])


def save_shot(page: Page, filename: str, full_page: bool = False) -> Path:
    BRAIN_DIR.mkdir(parents=True, exist_ok=True)
    out = BRAIN_DIR / filename
    if full_page:
        page.screenshot(path=str(out), full_page=True, timeout=20000)
    else:
        out.write_bytes(_capture_png_bytes(page))
    return out


def wait_settled(page: Page, ms: int = 900) -> None:
    page.wait_for_timeout(ms)


def grab_clip_rgb(page: Page, clip: dict[str, float]) -> np.ndarray:
    raw = _capture_png_bytes(page, clip=clip)
    return np.asarray(Image.open(io.BytesIO(raw)).convert("RGB"), dtype=np.float32)


def diff_rgb(a: np.ndarray, b: np.ndarray) -> dict[str, float]:
    d = np.abs(a - b)
    per_px = d.mean(axis=2)
    return {
        "mean_abs": round(float(d.mean()), 2),
        "pct_gt8": round(float((per_px > 8.0).mean() * 100.0), 2),
        "pct_gt20": round(float((per_px > 20.0).mean() * 100.0), 2),
    }


def analyze_earth_rendering(img_path: Path) -> dict[str, Any]:
    """Verify Earth renders textured continents / golden city lights (not a flat blue bowling ball)."""
    arr = np.asarray(Image.open(img_path).convert("RGB"), dtype=np.float32)
    # Right side of 1440x900 arrival viewport where the 3D Earth dominates
    crop = arr[140:780, 680:1360]
    r, g, b = crop[:, :, 0], crop[:, :, 1], crop[:, :, 2]
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    # Golden night lights: warm bright pixels where R > G >= B and R > 130
    warm_lights = (r > 130) & (g > 95) & ((r - b) > 30)
    # Midtone textured landmass/ocean variation inside the globe (exclude pure black space)
    globe_mask = lum > 14.0
    globe_pixels = crop[globe_mask]
    std_rgb = (
        [round(float(globe_pixels[:, i].std()), 2) for i in range(3)]
        if len(globe_pixels) > 0
        else [0.0, 0.0, 0.0]
    )
    # Check local spatial gradient energy (textured clouds/continents vs flat smooth sphere)
    gx = np.abs(np.diff(lum, axis=1))
    gy = np.abs(np.diff(lum, axis=0))
    detail_pct = float(((gx[:-1, :] + gy[:, :-1]) > 6.0).mean() * 100.0)
    return {
        "globe_pixel_pct": round(float(globe_mask.mean() * 100.0), 2),
        "warm_night_light_pixels": int(warm_lights.sum()),
        "warm_night_light_pct": round(float(warm_lights.mean() * 100.0), 3),
        "globe_rgb_std": std_rgb,
        "texture_edge_pct": round(detail_pct, 2),
    }


def analyze_2d_top_seam(img_path: Path, top_y: int = 58, band_h: int = 40) -> dict[str, Any]:
    """Detect the V4 `#EFE6D7` beige cutoff seam bug at the top of 2D Atlas."""
    arr = np.asarray(Image.open(img_path).convert("RGB"), dtype=np.float32)
    # Inspect top strip of map area (left of 404px dossier panel: x=20..980)
    band = arr[top_y : top_y + band_h, 20:980]
    target = np.array([239.0, 230.0, 215.0], dtype=np.float32)  # #EFE6D7
    dist_to_beige = np.linalg.norm(band - target, axis=2)
    beige_pct = float((dist_to_beige < 16.0).mean() * 100.0)
    mean_rgb = [round(float(band[:, :, i].mean()), 1) for i in range(3)]
    # Also check for sharp horizontal seam jump across top rows
    row_means = band.mean(axis=(1, 2))
    max_row_jump = round(float(np.abs(np.diff(row_means)).max()), 2) if len(row_means) > 1 else 0.0
    return {
        "top_band_mean_rgb": mean_rgb,
        "beige_efe6d7_pct": round(beige_pct, 2),
        "max_row_luma_jump": max_row_jump,
    }


def scan_banned_prose(text: str) -> dict[str, Any]:
    hits: list[str] = []
    for lit in BANNED_PROSE_LITERALS:
        if lit.lower() in text.lower():
            hits.append(f"literal:{lit}")
    for m in DOUBLE_AND_RE.finditer(text):
        start = max(0, m.start() - 30)
        end = min(len(text), m.end() + 30)
        hits.append(f"double_and:{text[start:end]!r}")
    return {"banned_hits": hits}


def check_overflow(page: Page, label: str, report: dict[str, Any], tolerance: int = 2) -> dict[str, Any]:
    m = page.evaluate(
        """() => ({
            scrollWidth: document.documentElement.scrollWidth,
            bodyScrollWidth: document.body ? document.body.scrollWidth : 0,
            innerWidth: window.innerWidth,
        })"""
    )
    overflow = max(m["scrollWidth"], m["bodyScrollWidth"]) - m["innerWidth"]
    res = {**m, "overflow_px": overflow, "pass": overflow <= tolerance}
    report["overflow"][label] = res
    if overflow > tolerance:
        report["failures"].append(f"Horizontal overflow on {label}: {res}")
    return res


class NetworkTracker:
    def __init__(self, base_url: str, scope: str, report: dict[str, Any]) -> None:
        self.base_url = base_url
        self.scope = scope
        self.report = report
        self.t0 = time.monotonic()
        self.responses: list[dict[str, Any]] = []
        self.console_errors: list[str] = []
        self.page_errors: list[str] = []
        self.http_errors: list[dict[str, Any]] = []
        self.failed_requests: list[dict[str, Any]] = []

    def reset_timer(self) -> None:
        self.t0 = time.monotonic()

    def attach(self, page: Page) -> None:
        def on_console(msg: Any) -> None:
            if msg.type == "error":
                print(f"[CONSOLE ERROR {self.scope}] {msg.text}", flush=True)
                self.console_errors.append(msg.text)
                self.report["console_errors"].append({"scope": self.scope, "text": msg.text})

        def on_pageerror(err: Any) -> None:
            print(f"[PAGE ERROR {self.scope}] {err}", flush=True)
            self.page_errors.append(str(err))
            self.report["page_errors"].append({"scope": self.scope, "text": str(err)})

        def on_response(res: Any) -> None:
            url = res.url
            parsed = urllib.parse.urlsplit(url)
            is_local = url.startswith(self.base_url)
            res_size = 0
            cl = res.headers.get("content-length")
            if cl and cl.isdigit():
                res_size = int(cl)
            elif is_local and res.status == 200:
                # Avoid blocking sync event loop with res.body(); read static file size from disk
                rel = parsed.path.lstrip("/")
                cand = DIST_DIR / (rel or "index.html")
                if cand.is_dir():
                    cand = cand / "index.html"
                if cand.is_file():
                    res_size = cand.stat().st_size
            size = res_size
            rec = {
                "t_ms": round((time.monotonic() - self.t0) * 1000.0, 1),
                "url": url,
                "path": parsed.path,
                "status": res.status,
                "size": size,
                "is_local": is_local,
                "resource_type": res.request.resource_type,
            }
            self.responses.append(rec)
            if is_local and res.status >= 400:
                self.http_errors.append(rec)
                self.report["http_errors"].append({"scope": self.scope, **rec})

        def on_requestfailed(req: Any) -> None:
            if req.url.startswith(self.base_url):
                rec = {"scope": self.scope, "url": req.url, "failure": req.failure}
                self.failed_requests.append(rec)
                self.report["failed_requests"].append(rec)

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("response", on_response)
        page.on("requestfailed", on_requestfailed)


def audit_static_routes(report: dict[str, Any]) -> None:
    sitemap_path = DIST_DIR / "sitemap.xml"
    if not sitemap_path.is_file():
        report["failures"].append("dist/sitemap.xml missing!")
        return

    tree = ET.parse(sitemap_path)
    root = tree.getroot()
    ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    locs = [el.text.strip() for el in root.findall("sm:url/sm:loc", ns) if el.text]
    routes = [urllib.parse.urlsplit(loc).path or "/" for loc in locs]

    missing_files: list[str] = []
    missing_h1: list[str] = []
    missing_canonical: list[str] = []
    missing_jsonld: list[str] = []
    seo_three_leaks: list[str] = []

    for r in routes:
        html_file = DIST_DIR / "index.html" if r == "/" else DIST_DIR / r.lstrip("/") / "index.html"
        if not html_file.is_file():
            missing_files.append(r)
            continue
        html = html_file.read_text(encoding="utf-8", errors="replace")
        if "<h1" not in html.lower():
            missing_h1.append(r)
        if 'rel="canonical"' not in html:
            missing_canonical.append(r)
        if "application/ld+json" not in html:
            missing_jsonld.append(r)
        if r != "/" and "three-vendor" in html:
            seo_three_leaks.append(r)

    # Also verify disk count of dist/**/index.html
    disk_index_files = sorted(
        str(p.relative_to(DIST_DIR)).replace("\\", "/") for p in DIST_DIR.rglob("index.html")
    )

    report["gates"]["gate8_static"] = {
        "sitemap_count": len(routes),
        "disk_index_html_count": len(disk_index_files),
        "missing_files": missing_files,
        "missing_h1": missing_h1,
        "missing_canonical": missing_canonical,
        "missing_jsonld": missing_jsonld,
        "seo_three_leaks": seo_three_leaks,
    }

    # Standalone legal & glossary pages are intentionally outside the canonical article manifest.
    expected_files = (
        {r.lstrip('/') + 'index.html' for r in routes}
        | {'privacy/index.html', 'terms/index.html', 'embed/line-glossary/index.html', 'widgets/line-glossary/index.html'}
    )
    required_routes = {'/compare-cities/', '/help/', '/for-digital-nomads/', '/vs-astro-com/'}
    if len(routes) != len(set(routes)) or not required_routes.issubset(routes) or set(disk_index_files) != expected_files:
        report["failures"].append(
            f"Expected unique sitemap URLs including {sorted(required_routes)} plus legal & glossary files; "
            f"got sitemap={len(routes)}, disk difference={set(disk_index_files) ^ expected_files}"
        )
    if missing_files or missing_h1 or missing_canonical or missing_jsonld or seo_three_leaks:
        report["failures"].append(
            f"Static route HTML check failed: missing={missing_files}, h1={missing_h1}, canonical={missing_canonical}, jsonld={missing_jsonld}, three_leaks={seo_three_leaks}"
        )


def run_audit() -> int:
    server, base_url = start_dist_server()
    report: dict[str, Any] = {
        "base_url": base_url,
        "brain_dir": str(BRAIN_DIR),
        "console_errors": [],
        "page_errors": [],
        "http_errors": [],
        "failed_requests": [],
        "overflow": {},
        "gates": {},
        "screenshots": {},
        "failures": [],
        "warnings": [],
    }

    try:
        audit_static_routes(report)

        with sync_playwright() as p:
            browser = None
            gpu_args = [
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--window-size=1440,900",
                "--disable-backgrounding-occluded-windows",
                "--disable-renderer-backgrounding",
                "--disable-background-timer-throttling",
            ]
            for launch_kw in (
                {"headless": True, "channel": "msedge", "args": gpu_args},
                {"headless": True, "channel": "chrome", "args": gpu_args},
                {
                    "headless": True,
                    "args": gpu_args + [
                        "--enable-unsafe-swiftshader",
                        "--use-gl=angle",
                        "--use-angle=swiftshader-webgl",
                    ],
                },
            ):
                try:
                    browser = p.chromium.launch(**launch_kw)
                    break
                except Exception:
                    continue
            if browser is None:
                raise RuntimeError("Failed to launch Chromium/Edge/Chrome for Playwright audit")

            # =================================================================
            # GATE 1 & 2: COLD LOAD `/`, ASSET HYGIENE & ARRIVAL (1440x900 + 1280x800)
            # =================================================================
            ctx = browser.new_context(
                viewport={"width": 1440, "height": 900},
                device_scale_factor=1,
                permissions=["clipboard-read", "clipboard-write"],
            )
            ctx.add_init_script(RAF_FREEZE_SHIM)
            page = ctx.new_page()
            stub_blocked_google_fonts(page)
            net = NetworkTracker(base_url, "desktop-cold", report)
            net.attach(page)
            net.reset_timer()

            page.goto(base_url, wait_until="load")
            t_load_snap = list(net.responses)
            # Wait 2.5s WITHOUT touching/hovering/focusing any inputs
            wait_settled(page, 2500)
            t_2500_snap = list(net.responses)

            def summarize_assets(snaps: list[dict[str, Any]]) -> dict[str, Any]:
                textures = [r for r in snaps if "/textures/" in r["path"]]
                non_webp_textures = [r["path"] for r in textures if not r["path"].endswith(".webp")]
                tex_bytes = sum(r["size"] for r in textures)
                paths = [r["path"] for r in snaps]
                has_blue_marble = any("earth-blue-marble" in p for p in paths)
                world_land_hits = [
                    {"path": r["path"], "size": r["size"], "t_ms": r["t_ms"]}
                    for r in snaps
                    if "world-land" in r["path"].lower() or "worldland" in r["path"].lower()
                ]
                birthplaces_hits = [
                    {"path": r["path"], "size": r["size"], "t_ms": r["t_ms"]}
                    for r in snaps
                    if "birthplace" in r["path"].lower()
                ]
                return {
                    "textures": [{"path": r["path"], "size": r["size"], "status": r["status"], "t_ms": r["t_ms"]} for r in textures],
                    "texture_total_bytes": tex_bytes,
                    "texture_total_kb": round(tex_bytes / 1024.0, 1),
                    "non_webp_textures": non_webp_textures,
                    "has_blue_marble": has_blue_marble,
                    "world_land_hits": world_land_hits,
                    "birthplaces_hits": birthplaces_hits,
                }

            g1_load = summarize_assets(t_load_snap)
            g1_2500 = summarize_assets(t_2500_snap)

            shot_arrival_1440 = save_shot(page, "v5_01_arrival_1440.png")
            report["screenshots"]["arrival_1440"] = str(shot_arrival_1440)
            earth_stats = analyze_earth_rendering(shot_arrival_1440)

            report["gates"]["gate1_cold_load"] = {
                "at_load": g1_load,
                "at_2500ms": g1_2500,
                "earth_visual": earth_stats,
                "console_errors": len(net.console_errors),
                "page_errors": len(net.page_errors),
                "http_errors": len(net.http_errors),
            }

            if g1_2500["non_webp_textures"]:
                report["failures"].append(f"Gate 1: Non-webp textures downloaded: {g1_2500['non_webp_textures']}")
            if g1_2500["texture_total_bytes"] > 420 * 1024:
                report["failures"].append(
                    f"Gate 1: Cosmos initial textures exceed 420 KB: {g1_2500['texture_total_kb']} KB"
                )
            if g1_2500["has_blue_marble"]:
                report["failures"].append("Gate 1: earth-blue-marble.webp downloaded on initial Cosmos load!")
            if g1_2500["world_land_hits"]:
                report["failures"].append(f"Gate 1: worldLand downloaded on initial Cosmos load: {g1_2500['world_land_hits']}")
            if g1_2500["birthplaces_hits"]:
                report["failures"].append(
                    f"Gate 1: birthplaces chunk downloaded BEFORE focusing input: {g1_2500['birthplaces_hits']}"
                )
            if earth_stats["warm_night_light_pixels"] < 120 or earth_stats["globe_pixel_pct"] < 15.0:
                report["failures"].append(f"Gate 1: Earth appears blank or missing night-lights: {earth_stats}")

            # --- GATE 2: Arrival Hero Ownership & 1280x800 Collision Audit ---
            check_overflow(page, "arrival_1440", report)
            arrival_dom = page.evaluate(
                """() => {
                    const dateVal = document.querySelector('#arrival-birth-date')?.value ?? null;
                    const timeVal = document.querySelector('#arrival-birth-time')?.value ?? null;
                    const placeVal = document.querySelector('#arrival-birthplace')?.value ?? null;
                    const intents = [...document.querySelectorAll('.arrival-intent-pill')].map(b => b.textContent?.trim());
                    const archiveBadge = document.querySelector('.arrival-archive-badge')?.textContent?.trim() ?? null;
                    return { dateVal, timeVal, placeVal, intents, archiveBadge };
                }"""
            )

            expected_intents = [
                "Fresh Start",
                "Love & Magnetism",
                "Career Surge",
                "Abundance",
                "Test a Past City",
            ]
            if arrival_dom["dateVal"] != "" or arrival_dom["timeVal"] != "" or arrival_dom["placeVal"] != "":
                report["failures"].append(f"Gate 2: Arrival form NOT blank on cold load: {arrival_dom}")
            if arrival_dom["intents"] != expected_intents:
                report["failures"].append(
                    f"Gate 2: Chapter Intent pills mismatch. Expected {expected_intents}, got {arrival_dom['intents']}"
                )

            # Resize to 1280x800 and inspect form / CTA / ±15m / TopBar vs Bezel geometry
            page.set_viewport_size({"width": 1280, "height": 800})
            wait_settled(page, 850)
            check_overflow(page, "arrival_1280", report)
            arrival_1280_rects = page.evaluate(
                """() => {
                    const r = (sel) => {
                        const el = document.querySelector(sel);
                        if (!el) return null;
                        const b = el.getBoundingClientRect();
                        return { left: Math.round(b.left), top: Math.round(b.top), right: Math.round(b.right), bottom: Math.round(b.bottom), width: Math.round(b.width), height: Math.round(b.height) };
                    };
                    return {
                        topbar: r('.topbar'),
                        column: r('.arrival-hero__column'),
                        form: r('.arrival-form'),
                        unsureBtn: r('.unsure-toggle'),
                        cta: r('.btn--hero'),
                        stories: r('.arrival-stories'),
                        viewport: { w: window.innerWidth, h: window.innerHeight }
                    };
                }"""
            )
            shot_arrival_1280 = save_shot(page, "v5_02_arrival_1280.png")
            report["screenshots"]["arrival_1280"] = str(shot_arrival_1280)

            report["gates"]["gate2_arrival"] = {
                "dom_initial": arrival_dom,
                "rects_1280x800": arrival_1280_rects,
            }
            if arrival_1280_rects["cta"] and arrival_1280_rects["cta"]["bottom"] > 800:
                report["failures"].append(f"Gate 2: 1280x800 CTA clipped below fold: {arrival_1280_rects['cta']}")

            # Restore 1440x900
            print("[progress] Gate 1+2 complete", flush=True)
            page.set_viewport_size({"width": 1440, "height": 900})
            wait_settled(page, 600)

            # =================================================================
            # GATE 3: CUSTOM BIRTH SUBMIT -> IMMEDIATE TRANSITION -> STUDIO SPATIAL & SMOOTHNESS
            # =================================================================
            date_el = page.locator("#arrival-birth-date")
            date_el.click()
            date_el.fill("1992-05-14")

            time_el = page.locator("#arrival-birth-time")
            time_el.click()
            time_el.fill("09:30")

            bp_el = page.locator("#arrival-birthplace")
            bp_el.click()
            bp_el.fill("London")
            page.wait_for_selector("#arrival-listbox [role='option']", timeout=8000)
            london_opt = page.locator("#arrival-listbox [role='option']", has_text="London, England, GB").first
            if london_opt.count() == 0:
                london_opt = page.locator("#arrival-listbox [role='option']", has_text="London").first
            london_opt.click()
            page.wait_for_timeout(250)

            # No artificial reveal timer. Check the start of the transition
            # separately from fetching and mounting the Studio components.
            page.evaluate("""() => {
                document.addEventListener('submit', () => {
                    const start = performance.now();
                    const observer = new MutationObserver(() => {
                        if (document.querySelector('.arrival-page--exiting, .studio-overlay')) {
                            window.__studioTransitionMs = performance.now() - start;
                            observer.disconnect();
                        }
                    });
                    observer.observe(document.body, {childList: true, subtree: true, attributes: true});
                }, {once: true, capture: true});
            }""")
            page.locator(".arrival-form .btn--hero").click()
            page.wait_for_selector(".studio-hud", state="attached", timeout=20000)
            page.wait_for_selector(".arrival-page", state="detached", timeout=5000)
            transition_ms = page.evaluate("window.__studioTransitionMs")
            post_assembly_dom = page.evaluate(
                """() => ({
                    hasVeil: Boolean(document.querySelector('.arrival-assembly-veil')),
                    hasStudioOverlay: Boolean(document.querySelector('.studio-overlay')),
                    hasStudioHud: Boolean(document.querySelector('.studio-hud')),
                    hasDossier: Boolean(document.querySelector('.dossier-panel')),
                    hasArrival: Boolean(document.querySelector('.arrival-page')),
                    bodyTextHead: (document.body?.innerText || '').slice(0, 220),
                })"""
            )
            print("[progress] studio DOM:", post_assembly_dom, flush=True)
            wait_settled(page, 900)

            check_overflow(page, "studio_cosmos_1440", report)
            shot_studio_cosmos = save_shot(page, "v5_04_studio_cosmos_1440.png")
            report["screenshots"]["studio_cosmos_1440"] = str(shot_studio_cosmos)

            # Measure HUD restraint, capsule count, and duplicate controls inside Layers
            hud_metrics = page.evaluate(
                """() => {
                    const rect = (sel) => {
                        const el = document.querySelector(sel);
                        if (!el) return null;
                        const r = el.getBoundingClientRect();
                        if (r.width === 0 || r.height === 0) return null;
                        return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) };
                    };
                    const boxes = {
                        topbar: rect('.topbar'),
                        searchCapsule: rect('.hud-search-capsule'),
                        lensStrip: rect('.hud-lens-strip'),
                        styleCapsule: rect('.hud-stage-dock'),
                        rail: rect('.hud-instrument-rail'),
                        dossier: rect('.dossier-panel'),
                    };
                    const stageW = boxes.dossier ? boxes.dossier.left : window.innerWidth;
                    const stageH = window.innerHeight - (boxes.topbar ? boxes.topbar.height : 0);
                    const stageArea = Math.max(1, stageW * stageH);
                    const hudEls = ['searchCapsule', 'lensStrip', 'styleCapsule', 'rail'];
                    const hudArea = hudEls.reduce((acc, k) => acc + (boxes[k] ? boxes[k].width * boxes[k].height : 0), 0);
                    const visiblePct = Number((((stageArea - hudArea) / stageArea) * 100).toFixed(2));

                    const overlaps = [];
                    const pairs = [
                        ['searchCapsule', 'lensStrip'],
                        ['lensStrip', 'dossier'],
                        ['styleCapsule', 'rail'],
                        ['rail', 'dossier'],
                        ['styleCapsule', 'dossier'],
                        ['topbar', 'searchCapsule'],
                        ['topbar', 'lensStrip'],
                    ];
                    for (const [a, b] of pairs) {
                        const ra = boxes[a], rb = boxes[b];
                        if (!ra || !rb) continue;
                        const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
                        const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
                        if (ox > 1 && oy > 1) overlaps.push({ pair: `${a} vs ${b}`, ox, oy });
                    }
                    return {
                        boxes,
                        globeStageVisiblePct: visiblePct,
                        searchCapsuleCount: document.querySelectorAll('.hud-search-capsule').length,
                        styleCapsuleCount: document.querySelectorAll('.hud-stage-dock').length,
                        styleCapsuleInBottomAnchor: Boolean(document.querySelector('.hud-bottom-anchor .hud-stage-dock')),
                        overlaps,
                    };
                }"""
            )

            # Open Layers menu and verify NO duplicate Cosmos/Orbit/Atelier or 3D/2D buttons inside it
            layers_btn = page.locator(".hud-instrument-rail button", has_text="Layers").first
            layers_btn.click()
            page.wait_for_timeout(250)
            layers_audit = page.evaluate(
                """() => {
                    const menu = document.querySelector('.hud-layers-menu');
                    if (!menu) return { open: false };
                    const btns = [...menu.querySelectorAll('button')].map(b => b.textContent?.trim() || '');
                    const dupStyles = btns.filter(t => /^(Cosmos|Orbit|Atelier|3D|2D)$/i.test(t));
                    const hasHealing = btns.some(t => t.includes('Healing'));
                    const hasSoulPath = btns.some(t => t.includes('Soul Path'));
                    return { open: true, buttonCount: btns.length, dupStyles, hasHealing, hasSoulPath };
                }"""
            )
            layers_btn.click()
            page.wait_for_timeout(200)

            # Check 1280x800 Studio layout & collisions
            page.set_viewport_size({"width": 1280, "height": 800})
            wait_settled(page, 600)
            check_overflow(page, "studio_1280", report)
            hud_1280 = page.evaluate(
                """() => {
                    const rect = (sel) => {
                        const el = document.querySelector(sel);
                        if (!el) return null;
                        const r = el.getBoundingClientRect();
                        if (r.width === 0 || r.height === 0) return null;
                        return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) };
                    };
                    const boxes = {
                        topbar: rect('.topbar'),
                        searchCapsule: rect('.hud-search-capsule'),
                        lensStrip: rect('.hud-lens-strip'),
                        styleCapsule: rect('.hud-stage-dock'),
                        rail: rect('.hud-instrument-rail'),
                        dossier: rect('.dossier-panel'),
                    };
                    const overlaps = [];
                    const pairs = [
                        ['searchCapsule', 'lensStrip'],
                        ['lensStrip', 'dossier'],
                        ['styleCapsule', 'rail'],
                        ['rail', 'dossier'],
                        ['styleCapsule', 'dossier'],
                    ];
                    for (const [a, b] of pairs) {
                        const ra = boxes[a], rb = boxes[b];
                        if (!ra || !rb) continue;
                        const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
                        const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
                        if (ox > 1 && oy > 1) overlaps.push({ pair: `${a} vs ${b}`, ox, oy });
                    }
                    return { boxes, overlaps };
                }"""
            )
            shot_studio_1280 = save_shot(page, "v5_05_studio_1280.png")
            report["screenshots"]["studio_1280"] = str(shot_studio_1280)
            page.set_viewport_size({"width": 1440, "height": 900})
            wait_settled(page, 600)

            # Switch to Orbit, Atelier, and 2D (in BOTH Cosmos and Atelier!)
            globe_clip = {"x": 30, "y": 100, "width": 940, "height": 680}
            arr_cosmos = grab_clip_rgb(page, globe_clip)

            page.locator(".hud-stage-dock button", has_text="Orbit").click()
            wait_settled(page, 900)
            arr_orbit = grab_clip_rgb(page, globe_clip)
            orbit_diff = diff_rgb(arr_cosmos, arr_orbit)
            blue_marble_loaded_on_orbit = any("earth-blue-marble" in r["path"] for r in net.responses)
            shot_orbit = save_shot(page, "v5_06_studio_orbit.png")
            report["screenshots"]["studio_orbit"] = str(shot_orbit)

            page.locator(".hud-stage-dock button", has_text="Atelier").click()
            wait_settled(page, 950)
            atelier_theme = page.evaluate("() => document.documentElement.getAttribute('data-theme')")
            shot_atelier = save_shot(page, "v5_07_studio_atelier.png")
            report["screenshots"]["studio_atelier"] = str(shot_atelier)

            # Test 2D in Atelier
            page.locator(".hud-stage-dock button", has_text="2D").click()
            wait_settled(page, 700)
            shot_2d_atelier = save_shot(page, "v5_08a_studio_2d_atelier.png")
            report["screenshots"]["studio_2d_atelier"] = str(shot_2d_atelier)
            seam_2d_atelier = analyze_2d_top_seam(shot_2d_atelier)

            # Test 2D in Cosmos (where #EFE6D7 beige cutoff seam would scream!)
            page.locator(".hud-stage-dock button", has_text="Cosmos").click()
            wait_settled(page, 700)
            shot_2d_cosmos = save_shot(page, "v5_08_studio_2d_cosmos.png")
            report["screenshots"]["studio_2d_cosmos"] = str(shot_2d_cosmos)
            seam_2d_cosmos = analyze_2d_top_seam(shot_2d_cosmos)

            # Return to 3D Cosmos
            page.locator(".hud-stage-dock button", has_text="3D").click()
            wait_settled(page, 650)

            # Measure Horological Time Scrubber drag smoothness
            clock_before = page.locator(".rail-time__clock").inner_text().strip()
            arr_scrub_before = grab_clip_rgb(page, globe_clip)
            scrub_perf = page.evaluate(
                """() => new Promise(resolve => {
                    const slider = document.querySelector('.brass-slider');
                    if (!slider) { resolve({ ok: false }); return; }
                    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
                    const values = [-28, -24, -20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 24, 28];
                    const syncDeltas = [];
                    const frameDeltas = [];
                    let i = 0;
                    let lastFrame = performance.now();
                    function step() {
                        const now = performance.now();
                        if (i > 0) frameDeltas.push(now - lastFrame);
                        lastFrame = now;
                        if (i >= values.length) {
                            const avgSync = syncDeltas.reduce((a, b) => a + b, 0) / syncDeltas.length;
                            const maxSync = Math.max(...syncDeltas);
                            const avgFrame = frameDeltas.reduce((a, b) => a + b, 0) / Math.max(1, frameDeltas.length);
                            const maxFrame = frameDeltas.length ? Math.max(...frameDeltas) : 0;
                            resolve({
                                ok: true,
                                steps: syncDeltas.length,
                                avgSyncMs: Number(avgSync.toFixed(2)),
                                maxSyncMs: Number(maxSync.toFixed(2)),
                                avgFrameMs: Number(avgFrame.toFixed(2)),
                                maxFrameMs: Number(maxFrame.toFixed(2)),
                            });
                            return;
                        }
                        const t0 = performance.now();
                        setter.call(slider, String(values[i]));
                        slider.dispatchEvent(new Event('input', { bubbles: true }));
                        slider.dispatchEvent(new Event('change', { bubbles: true }));
                        syncDeltas.push(performance.now() - t0);
                        i++;
                        window.setTimeout(step, 16);
                    }
                    window.setTimeout(step, 16);
                })"""
            )
            page.wait_for_timeout(400)
            clock_after = page.locator(".rail-time__clock").inner_text().strip()
            arr_scrub_after = grab_clip_rgb(page, globe_clip)
            scrub_diff = diff_rgb(arr_scrub_before, arr_scrub_after)

            # Reset scrubber
            reset_btn = page.get_by_role("button", name="Reset time scrubber to exact birth time")
            if reset_btn.count() > 0:
                reset_btn.click()
                page.wait_for_timeout(300)

            report["gates"]["gate3_studio"] = {
                "transition_ms": transition_ms,
                "hud_1440": hud_metrics,
                "hud_1280_overlaps": hud_1280["overlaps"],
                "layers_audit": layers_audit,
                "orbit_diff_vs_cosmos": orbit_diff,
                "blue_marble_loaded_on_orbit": blue_marble_loaded_on_orbit,
                "atelier_theme": atelier_theme,
                "seam_2d_cosmos": seam_2d_cosmos,
                "seam_2d_atelier": seam_2d_atelier,
                "scrubber": {
                    "clock_before": clock_before,
                    "clock_after": clock_after,
                    "perf": scrub_perf,
                    "globe_diff": scrub_diff,
                },
            }

            if transition_ms is None or transition_ms >= 1500 or post_assembly_dom["hasVeil"]:
                report["failures"].append(f"Gate 3: Slow or missing Studio transition ({transition_ms} ms)")
            if hud_metrics["globeStageVisiblePct"] < 80.0:
                report["failures"].append(f"Gate 3: Globe stage visibility < 80%: {hud_metrics['globeStageVisiblePct']}%")
            if hud_metrics["overlaps"]:
                report["failures"].append(f"Gate 3: 1440x900 HUD overlaps: {hud_metrics['overlaps']}")
            if hud_1280["overlaps"]:
                report["failures"].append(f"Gate 3: 1280x800 HUD overlaps: {hud_1280['overlaps']}")
            if layers_audit.get("dupStyles"):
                report["failures"].append(f"Gate 3: Duplicate style/projection controls inside Layers: {layers_audit['dupStyles']}")
            if seam_2d_cosmos["beige_efe6d7_pct"] > 5.0:
                report["failures"].append(f"Gate 3: Beige #EFE6D7 top cutoff seam detected in 2D Cosmos: {seam_2d_cosmos}")
            if not scrub_perf.get("ok") or scrub_perf.get("maxSyncMs", 999) > 150 or scrub_perf.get("maxFrameMs", 999) > 500:
                report["failures"].append(f"Gate 3: Scrubber freeze/jank detected: {scrub_perf}")

            # =================================================================
            # GATE 4: DOSSIER HONESTY, PAST CITY PROOF, LIFESTYLE FILTERS & SCROLL RESET
            # =================================================================
            print("[progress] Gate 3 complete", flush=True)
            # 4A. Check #01 honesty & banned prose on Custom London chart
            destinies_info = page.evaluate(
                """() => {
                    const cards = [...document.querySelectorAll('.city-ledger .city-entry-btn')];
                    const parsed = cards.slice(0, 3).map(c => ({
                        name: c.querySelector('.city-entry__name')?.textContent?.trim() || '',
                        score: c.querySelector('.score-ring__value')?.textContent?.trim() || '',
                        badge: c.querySelector('.city-entry__cue .planet-pill')?.textContent?.trim() || '',
                        km: c.querySelector('.city-entry__km')?.textContent?.trim() || '',
                        isCrucible: Boolean(c.querySelector('.crucible-pill')),
                    }));
                    const visibleText = document.querySelector('.dossier-body')?.innerText || '';
                    return { top3: parsed, visibleText };
                }"""
            )
            prose_destinies = scan_banned_prose(destinies_info["visibleText"])

            # 4B. Test Lifestyle Filters live update
            initial_count_text = page.locator(".lifestyle-match-count").inner_text().strip()
            page.locator(".lifestyle-quick-toggles button", has_text="Walkable & Safe").click()
            page.wait_for_timeout(150)
            after_walkable = page.locator(".lifestyle-match-count").inner_text().strip()

            page.locator(".lifestyle-quick-toggles button", has_text="High Value").click()
            page.wait_for_timeout(150)
            after_high_value = page.locator(".lifestyle-match-count").inner_text().strip()

            page.locator(".lifestyle-filter-toggle").click()
            page.wait_for_timeout(150)
            page.locator(".lifestyle-expanded-rows button", has_text="Coastal").click()
            page.wait_for_timeout(150)
            after_coastal = page.locator(".lifestyle-match-count").inner_text().strip()

            # Reset lifestyle filters
            page.locator(".lifestyle-filter-strip button", has_text="Reset").click()
            page.wait_for_timeout(150)
            after_reset = page.locator(".lifestyle-match-count").inner_text().strip()
            page.locator(".lifestyle-filter-toggle").click()
            page.wait_for_timeout(100)

            lifestyle_audit = {
                "initial": initial_count_text,
                "after_walkable": after_walkable,
                "after_high_value": after_high_value,
                "after_coastal": after_coastal,
                "after_reset": after_reset,
            }

            # 4C. Test Past City Proof Receipt (click "Test My Birthplace")
            page.locator(".past-proof-birth-btn").scroll_into_view_if_needed()
            page.locator(".past-proof-birth-btn").click()
            page.wait_for_selector(".past-proof-receipt", timeout=5000)
            page.wait_for_timeout(350)
            page.locator(".past-proof-feedback button", has_text="Eerily accurate").click()
            page.wait_for_timeout(200)
            past_proof_info = page.evaluate(
                """() => {
                    const r = document.querySelector('.past-proof-receipt');
                    if (!r) return null;
                    return {
                        city: r.querySelector('.past-proof-receipt__city')?.textContent?.trim() || '',
                        headline: r.querySelector('.past-proof-receipt__headline')?.textContent?.trim() || '',
                        verdict: r.querySelector('.past-proof-receipt__verdict')?.textContent?.trim() || '',
                        evidenceRows: r.querySelectorAll('.past-proof-evidence__row').length,
                        feedbackNote: r.querySelector('.past-proof-feedback__note')?.textContent?.trim() || '',
                    };
                }"""
            )
            shot_past_proof = save_shot(page, "v5_09_past_city_proof.png")
            report["screenshots"]["past_city_proof"] = str(shot_past_proof)

            # 4D. Scroll Reset Check (Destinies scrolled -> switch to Compare -> scrollTop === 0)
            scroll_before_compare = page.evaluate(
                """() => {
                    const el = document.querySelector('.dossier-body');
                    if (!el) return -1;
                    el.scrollTop = 720;
                    return el.scrollTop;
                }"""
            )
            page.wait_for_timeout(120)
            page.locator(".dossier-tabs [role='tab']", has_text="Compare").click()
            page.wait_for_timeout(250)
            scroll_after_compare = page.evaluate(
                "() => document.querySelector('.dossier-body')?.scrollTop ?? -1"
            )

            # Switch back to Destinies, scroll down, click #01 city -> verify scrollTop === 0
            page.locator(".dossier-tabs [role='tab']", has_text="Destinies").click()
            page.wait_for_timeout(200)
            scroll_before_place = page.evaluate(
                """() => {
                    const el = document.querySelector('.dossier-body');
                    if (!el) return -1;
                    el.scrollTop = 580;
                    return el.scrollTop;
                }"""
            )
            page.wait_for_timeout(100)
            page.locator(".city-ledger .city-entry-btn").first.click()
            page.wait_for_selector(".place-hero", timeout=5000)
            page.wait_for_timeout(350)
            scroll_after_place = page.evaluate(
                "() => document.querySelector('.dossier-body')?.scrollTop ?? -1"
            )

            # 4E. Place Story Honesty + Relocated Alter-Ego + House Shifts + Touch-Clickable RelocatedWheel
            place_story_info = page.evaluate(
                """() => {
                    const cityName = document.querySelector('.place-hero__name')?.textContent?.trim() || '';
                    const tightestLine = document.querySelector('.orb-list .orb-item__link')?.textContent?.trim() || '';
                    const tightestKm = document.querySelector('.orb-list .orb-item__dist')?.textContent?.trim() || '';
                    const alterEgoBadge = document.querySelector('.alter-ego-card__badge')?.textContent?.trim() || '';
                    const alterEgoHeadline = document.querySelector('.alter-ego-card__headline')?.textContent?.trim() || '';
                    const shiftPills = [...document.querySelectorAll('.house-shift-pill')].map(el => el.textContent?.trim());
                    const wheelSvg = document.querySelector('.relocated-wheel svg');
                    const chordLines = wheelSvg ? wheelSvg.querySelectorAll('g[clip-path*="rw-aspect-clip"] line, g[clip-path*="rw-aspect-clip"] path').length : 0;
                    const clickableNodes = wheelSvg ? wheelSvg.querySelectorAll('[role="button"], g[tabindex="0"]').length : 0;
                    const fullText = document.querySelector('.dossier-body')?.innerText || '';
                    return {
                        cityName,
                        tightestLine,
                        tightestKm,
                        alterEgoBadge,
                        alterEgoHeadline,
                        shiftPillCount: shiftPills.length,
                        shiftPillsSample: shiftPills.slice(0, 4),
                        hasWheelSvg: Boolean(wheelSvg),
                        chordLines,
                        clickableNodes,
                        fullText,
                    };
                }"""
            )
            prose_place = scan_banned_prose(place_story_info["fullText"])

            # Touch/click a planet node on RelocatedWheel to confirm interactive readout
            wheel_node = page.locator(".relocated-wheel svg [role='button']").first
            wheel_pinned_ok = False
            wheel_readout_text = ""
            if wheel_node.count() > 0:
                wheel_node.scroll_into_view_if_needed()
                page.wait_for_timeout(200)
                wheel_node.click(force=True)
                page.wait_for_timeout(250)
                wheel_readout_text = page.evaluate(
                    "() => document.querySelector('.relocated-wheel')?.innerText?.trim() || ''"
                )
                wheel_pinned_ok = len(wheel_readout_text) > 15

            # Scroll to show Alter-Ego + RelocatedWheel cleanly in screenshot
            page.locator(".alter-ego-card").scroll_into_view_if_needed()
            page.wait_for_timeout(250)
            shot_place_wheel = save_shot(page, "v5_10_place_story_wheel.png")
            report["screenshots"]["place_story_wheel"] = str(shot_place_wheel)

            # Check Card-to-Story badge honesty: normalize glyph spacing and compare planet+angle
            card0_badge = destinies_info["top3"][0]["badge"] if destinies_info["top3"] else ""
            story0_line = place_story_info["tightestLine"]
            def strip_planet_key(s: str) -> str:
                m = re.search(r"(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto|Chiron|North Node)\s+(MC|IC|ASC|DSC)", s)
                return f"{m.group(1)} {m.group(2)}" if m else s.strip()

            card_vs_story_match = (
                strip_planet_key(card0_badge) == strip_planet_key(story0_line)
                if (card0_badge and story0_line)
                else True
            )

            # Also check Taylor Swift preset #01 city (ensure Bergen Saturn ASC 16km is NOT #01!)
            page.locator(".dossier-back-btn").click()
            page.wait_for_timeout(200)
            page.locator(".birth-signature").click()
            page.wait_for_selector(".birth-popover", timeout=4000)
            page.locator(".birth-popover button", has_text="Taylor Swift").click()
            page.wait_for_timeout(500)
            page.locator(".birth-popover button", has_text="Done").click()
            page.wait_for_timeout(450)
            ts_top3 = page.evaluate(
                """() => [...document.querySelectorAll('.city-ledger .city-entry-btn')].slice(0, 3).map(c => ({
                    name: c.querySelector('.city-entry__name')?.textContent?.trim() || '',
                    score: c.querySelector('.score-ring__value')?.textContent?.trim() || '',
                    badge: c.querySelector('.city-entry__cue .planet-pill')?.textContent?.trim() || '',
                    km: c.querySelector('.city-entry__km')?.textContent?.trim() || '',
                    isCrucible: Boolean(c.querySelector('.crucible-pill')),
                }))"""
            )
            ts_text = page.evaluate("() => document.querySelector('.dossier-body')?.innerText || ''")
            prose_ts = scan_banned_prose(ts_text)

            report["gates"]["gate4_dossier"] = {
                "custom_london_top3": destinies_info["top3"],
                "taylor_swift_top3": ts_top3,
                "card_badge_matches_place_story": {
                    "card": card0_badge,
                    "story": story0_line,
                    "match": card_vs_story_match,
                },
                "banned_prose_hits": {
                    "destinies_custom": prose_destinies["banned_hits"],
                    "place_story": prose_place["banned_hits"],
                    "destinies_taylor": prose_ts["banned_hits"],
                },
                "past_city_proof": past_proof_info,
                "lifestyle_filters": lifestyle_audit,
                "scroll_reset": {
                    "before_compare": scroll_before_compare,
                    "after_compare": scroll_after_compare,
                    "before_place": scroll_before_place,
                    "after_place": scroll_after_place,
                },
                "place_story_wheel": {
                    "cityName": place_story_info["cityName"],
                    "alterEgoBadge": place_story_info["alterEgoBadge"],
                    "alterEgoHeadline": place_story_info["alterEgoHeadline"],
                    "shiftPillCount": place_story_info["shiftPillCount"],
                    "chordLines": place_story_info["chordLines"],
                    "clickableNodes": place_story_info["clickableNodes"],
                    "wheel_pinned_ok": wheel_pinned_ok,
                    "wheel_readout_sample": wheel_readout_text[:140],
                },
            }

            if ts_top3 and ts_top3[0]["name"].lower() == "bergen":
                report["failures"].append(f"Gate 4: Bergen Saturn ASC is STILL #01 on Taylor Swift chart: {ts_top3[0]}")
            if not card_vs_story_match:
                report["failures"].append(f"Gate 4: #01 Card badge ({card0_badge}) mismatches Place Story tightest line ({story0_line})")
            all_prose_hits = (
                prose_destinies["banned_hits"] + prose_place["banned_hits"] + prose_ts["banned_hits"]
            )
            if all_prose_hits:
                report["failures"].append(f"Gate 4: Banned prose found in visible DOM: {all_prose_hits}")
            if "0 power sanctuaries" in destinies_info["visibleText"].lower():
                report["failures"].append("Gate 4: Custom London chart Cosmic Signature still shows '0 power sanctuaries'!")
            if not past_proof_info or not past_proof_info["headline"]:
                report["failures"].append("Gate 4: Past City Proof receipt did not render")
            if after_walkable == initial_count_text or after_high_value == after_walkable or after_coastal == after_high_value:
                # Check at least some filtering occurred across the 3 toggles
                if len({initial_count_text, after_walkable, after_high_value, after_coastal}) < 3:
                    report["failures"].append(f"Gate 4: Lifestyle filters did not visibly narrow list: {lifestyle_audit}")
            if scroll_after_compare != 0 or scroll_after_place != 0:
                report["failures"].append(
                    f"Gate 4: .dossier-body scrollTop did not reset to 0: compare={scroll_after_compare}, place={scroll_after_place}"
                )
            if not place_story_info["alterEgoHeadline"] or place_story_info["shiftPillCount"] == 0 or place_story_info["chordLines"] == 0 or not wheel_pinned_ok:
                report["failures"].append(f"Gate 4: Place Story Alter-Ego / RelocatedWheel incomplete: {report['gates']['gate4_dossier']['place_story_wheel']}")

            # =================================================================
            # GATE 5: FLIGHTY "CHAPTER 1 FREE" MONOGRAPH + PRINT PDF AUDIT
            # =================================================================
            print("[progress] Gate 4 complete", flush=True)
            page.locator(".chapter-free-btn").first.click()
            page.wait_for_selector(".monograph-backdrop", timeout=6000)
            wait_settled(page, 1300)

            monograph_locked_info = page.evaluate(
                """() => {
                    const cover = document.querySelector('.monograph-cover-plate');
                    const mirror = document.querySelector('.monograph-mirror-box');
                    const ch1 = document.querySelector('#monograph-ch-1');
                    const plateSvg = document.querySelector('#monograph-ch-1 .monograph-map-plate__svg');
                    const platePaths = plateSvg ? plateSvg.querySelectorAll('path').length : 0;
                    const lockVeil = document.querySelector('#monograph-lock-veil');
                    const ch2 = document.querySelector('#monograph-ch-2');
                    const tocRect = document.querySelector('.monograph-toc')?.getBoundingClientRect();
                    return {
                        hasCover: Boolean(cover),
                        coverTitle: document.querySelector('.monograph-cover-title')?.textContent?.trim() || '',
                        hasMirror: Boolean(mirror),
                        hasCh1: Boolean(ch1),
                        hasPlateSvg: Boolean(plateSvg),
                        plateSvgPaths: platePaths,
                        hasLockVeil: Boolean(lockVeil),
                        ch2AbsentWhileLocked: !ch2,
                        tocHeightPx: tocRect ? Math.round(tocRect.height) : null,
                    };
                }"""
            )
            # Scroll to Chapter I regional star-map plate so screenshot shows both Ch1 & engraved SVG plate!
            page.locator("#monograph-ch-1").scroll_into_view_if_needed()
            page.wait_for_timeout(350)
            shot_mg_ch1 = save_shot(page, "v5_11_monograph_ch1_free.png")
            report["screenshots"]["monograph_ch1_free"] = str(shot_mg_ch1)

            # Scroll to lock veil briefly to confirm rendering
            page.locator("#monograph-lock-veil").scroll_into_view_if_needed()
            page.wait_for_timeout(300)
            shot_mg_veil = save_shot(page, "v5_11b_monograph_lock_veil.png")
            report["screenshots"]["monograph_lock_veil"] = str(shot_mg_veil)

            # Emulate Print Media (PDF audit)
            page.evaluate("() => { const s = document.querySelector('.monograph-scroll'); if (s) s.scrollTop = 0; }")
            page.emulate_media(media="print")
            page.wait_for_timeout(450)
            print_audit = page.evaluate(
                """() => {
                    const hidden = (sel) => {
                        const el = document.querySelector(sel);
                        if (!el) return true;
                        return window.getComputedStyle(el).display === 'none';
                    };
                    const coverBg = document.querySelector('.monograph-cover-plate')
                        ? window.getComputedStyle(document.querySelector('.monograph-cover-plate')).backgroundColor
                        : '';
                    const ch1Bg = document.querySelector('#monograph-ch-1')
                        ? window.getComputedStyle(document.querySelector('#monograph-ch-1')).backgroundColor
                        : '';
                    return {
                        topbarHidden: hidden('.topbar'),
                        toolbarHidden: hidden('.monograph-toolbar'),
                        tocHidden: hidden('.monograph-toc'),
                        globeHidden: hidden('.globe-persistent-stage'),
                        studioHidden: hidden('.studio-overlay'),
                        coverBg,
                        ch1Bg,
                        scrollWidth: document.documentElement.scrollWidth,
                        innerWidth: window.innerWidth,
                    };
                }"""
            )
            shot_print_cover = save_shot(page, "v5_12_monograph_print_pdf.png")
            report["screenshots"]["monograph_print_pdf"] = str(shot_print_cover)
            # Also scroll to Ch1 in print media to verify white page + SVG map
            page.locator("#monograph-ch-1").scroll_into_view_if_needed()
            page.wait_for_timeout(250)
            shot_print_ch1 = save_shot(page, "v5_12b_monograph_print_ch1.png")
            report["screenshots"]["monograph_print_ch1"] = str(shot_print_ch1)

            page.emulate_media(media="screen")
            page.wait_for_timeout(250)

            report["gates"]["gate5_monograph_print"] = {
                "locked_preview": monograph_locked_info,
                "print_media": print_audit,
            }
            if (
                not monograph_locked_info["hasCover"]
                or not monograph_locked_info["hasMirror"]
                or not monograph_locked_info["hasPlateSvg"]
                or monograph_locked_info["plateSvgPaths"] < 5
                or not monograph_locked_info["hasLockVeil"]
                or not monograph_locked_info["ch2AbsentWhileLocked"]
            ):
                report["failures"].append(f"Gate 5: Chapter 1 Free Monograph check failed: {monograph_locked_info}")
            if monograph_locked_info.get("tocHeightPx") and monograph_locked_info["tocHeightPx"] > 64:
                report["failures"].append(
                    f"Gate 5: .monograph-toc height is {monograph_locked_info['tocHeightPx']}px (stacked vertically due to CSS collision with app.css:5106 .monograph-toc flex-direction: column!)"
                )
            if (
                not print_audit["topbarHidden"]
                or not print_audit["toolbarHidden"]
                or not print_audit["tocHidden"]
                or not print_audit["globeHidden"]
                or print_audit["scrollWidth"] > print_audit["innerWidth"] + 2
            ):
                report["failures"].append(f"Gate 5: Print PDF formatting failed: {print_audit}")

            # =================================================================
            # GATE 6: COMMISSION MODAL, PERSISTENCE, 20 TOGETHER CITIES, BIRTHDAY, GROUP TRIP & 4 POSTERS
            # =================================================================
            print("[progress] Gate 5 complete", flush=True)
            # Open Commission Modal from inside Monograph lock veil
            page.locator("#monograph-lock-veil button", has_text="Commission Complete 30-Page Edition").click()
            page.wait_for_selector(".mys-unlock-dialog", timeout=5000)
            page.wait_for_timeout(350)

            modal_initial = page.evaluate(
                """() => {
                    const prices = [...document.querySelectorAll('.mys-tier-card__price')].map(el => el.textContent?.trim());
                    const addonCheckbox = document.querySelector('#unlock-birthday-addon');
                    const addonPrice = document.querySelector('.mys-addon-row__price')?.textContent?.trim() || '';
                    const text = document.querySelector('.mys-unlock-dialog')?.innerText || '';
                    return {
                        prices,
                        addonChecked: addonCheckbox ? addonCheckbox.checked : null,
                        addonPrice,
                        text,
                    };
                }"""
            )

            # Click primary CTA to verify ZERO ugly dev error
            page.locator(".mys-unlock-sticky__cta").click()
            page.wait_for_timeout(300)
            modal_after_cta_text = page.locator(".mys-unlock-dialog").inner_text()
            dev_err_hits = [pat for pat in DEV_ERROR_PATTERNS if pat in modal_after_cta_text.lower()]

            shot_commission = save_shot(page, "v5_13_commission_modal.png")
            report["screenshots"]["commission_modal"] = str(shot_commission)

            # Test checking Birthday Add-On (+$7) + selecting Couples ($29) then activating preview
            # (Verifies both unlock persistence AND whether selected tier/addon actually persist!)
            page.locator(".mys-tier-card", has_text="Couples & Co-Founders").click()
            page.wait_for_timeout(120)
            page.locator("#unlock-birthday-addon").check()
            page.wait_for_timeout(120)
            total_with_addon = page.locator(".mys-unlock-sticky__breakdown").inner_text().strip()

            page.locator(".mys-unlock-preview-plate button", has_text="Activate Full 30-Page Interactive Preview").click()
            page.wait_for_selector("#monograph-ch-2", timeout=6000)
            wait_settled(page, 1200)

            saved_unlock_before_reload = page.evaluate(
                "() => window.localStorage.getItem('mapyourstars_v5_unlock')"
            )

            full_monograph_audit = page.evaluate(
                """() => {
                    const hasChapters = [1, 2, 3, 4, 5, 6, 7].map(n => Boolean(document.querySelector(`#monograph-ch-${n}`)));
                    const ch2CityCards = document.querySelectorAll('#monograph-ch-2 .monograph-city-card').length;
                    const ch2HasRank20 = (document.querySelector('#monograph-ch-2')?.innerText || '').includes('#20');
                    const ch3CrucibleCards = document.querySelectorAll('#monograph-ch-3 .monograph-caution-card').length;
                    const ch4Transits = document.querySelectorAll('#monograph-ch-4 .monograph-transit-card').length;
                    const ch4Text = document.querySelector('#monograph-ch-4')?.innerText || '';
                    const ch5TableRows = document.querySelectorAll('#monograph-ch-5 table tbody tr').length;
                    const ch6SolarBanner = document.querySelector('#monograph-ch-6 .monograph-solar-banner')?.innerText?.trim() || '';
                    const ch6BirthdayCards = document.querySelectorAll('#monograph-ch-6 .monograph-birthday-card').length;
                    const lockVeilStillPresent = Boolean(document.querySelector('#monograph-lock-veil'));
                    return {
                        hasChapters,
                        ch2CityCards,
                        ch2HasRank20,
                        ch3CrucibleCards,
                        ch4Transits,
                        ch4Has2026Or2027: /2026|2027/.test(ch4Text),
                        ch5TableRows,
                        ch6SolarBanner,
                        ch6BirthdayCards,
                        lockVeilStillPresent,
                    };
                }"""
            )

            # Screenshot unlocked Monograph Chapter II/V
            page.locator("#monograph-ch-2").scroll_into_view_if_needed()
            page.wait_for_timeout(300)
            shot_mg_unlocked = save_shot(page, "v5_14_monograph_unlocked.png")
            report["screenshots"]["monograph_unlocked"] = str(shot_mg_unlocked)

            # Close Monograph
            page.locator(".monograph-toolbar button", has_text="Close").click()
            page.wait_for_timeout(250)

            # Test localStorage persistence across page.reload()!
            page.reload(wait_until="load")
            wait_settled(page, 1400)
            saved_unlock_after_reload = page.evaluate(
                "() => window.localStorage.getItem('mapyourstars_v5_unlock')"
            )
            # Re-enter Studio using Taylor Swift preset bookmark
            page.locator(".arrival-stories button", has_text="Taylor Swift").click()
            page.wait_for_timeout(200)
            page.locator(".arrival-form .btn--hero").click()
            page.wait_for_selector(".studio-hud", state="attached", timeout=20000)
            wait_settled(page, 1200)

            persisted_destinies = page.evaluate(
                """() => ({
                    cityCount: document.querySelectorAll('.city-ledger .city-entry-btn').length,
                    teaserCount: document.querySelectorAll('.teaser-card').length,
                })"""
            )

            # Print progress inside Gate 6 sub-steps so we see exact timing
            print("[progress] Gate 6a: unlocked monograph + reload persistence done", flush=True)
            # Together Tab: confirm 20 shared cities (not 12!)
            page.locator(".dossier-tabs [role='tab']", has_text="Together").click()
            page.wait_for_timeout(450)
            together_count = page.locator(".city-ledger .city-entry-btn").count()
            shot_together = save_shot(page, "v5_15_together_20.png")
            report["screenshots"]["together_20"] = str(shot_together)

            # 6-Person Group Trip Modal + #trip= / #gift= links
            page.locator(".dossier-panel button", has_text="6-Person Trip").click()
            page.wait_for_selector(".mys-group-dialog", state="attached", timeout=15000)
            page.wait_for_timeout(450)
            # Add companions up to 6 travelers using quick-add buttons or Add Traveler button
            for _ in range(5):
                roster_now = page.locator(".mys-group-member").count()
                if roster_now >= 6:
                    break
                add_btn = page.locator(".mys-group-dialog button", has_text="Add Traveler").first
                if add_btn.count() > 0 and add_btn.is_enabled():
                    add_btn.click()
                    page.wait_for_timeout(180)
                else:
                    q_btn = page.locator(".mys-group-quick__pills button").first
                    if q_btn.count() > 0:
                        q_btn.click()
                        page.wait_for_timeout(180)
                    else:
                        break
            group_trip_audit = page.evaluate(
                """() => {
                    const memberCount = document.querySelectorAll('.mys-group-member').length;
                    const destCount = document.querySelectorAll('.mys-group-dest').length;
                    const tripUrl = document.querySelector('.mys-group-url-box')?.textContent?.trim() || '';
                    return { memberCount, destCount, tripUrl, hasTripHash: tripUrl.includes('#trip=') };
                }"""
            )
            # Switch to Gift tab inside GroupTripModal to verify #gift= link
            gift_tab = page.locator(".mys-group-share-tabs button", has_text="#gift=").first
            gift_url = ""
            if gift_tab.count() > 0:
                gift_tab.click()
                page.wait_for_timeout(200)
                gift_url = page.evaluate(
                    "() => document.querySelector('.mys-group-url-box')?.textContent?.trim() || ''"
                )
            group_trip_audit["giftUrl"] = gift_url
            group_trip_audit["hasGiftHash"] = "#gift=" in gift_url

            shot_group_trip = save_shot(page, "v5_16_group_trip_modal.png")
            report["screenshots"]["group_trip_modal"] = str(shot_group_trip)
            page.evaluate("() => document.querySelector('.mys-group-head button')?.click()")
            page.wait_for_timeout(300)

            # Birthday Map Panel
            page.evaluate("() => [...document.querySelectorAll('.dossier-tabs [role=\"tab\"]')].find(b => b.textContent?.includes('Destinies'))?.click()")
            page.wait_for_timeout(300)
            page.evaluate("() => document.querySelector('.birthday-shortcut-pill')?.click()")
            page.wait_for_selector(".mys-bday-card", state="attached", timeout=15000)
            page.wait_for_timeout(450)
            birthday_audit = page.evaluate(
                """() => ({
                    utcText: document.querySelector('.mys-bday-instant__utc')?.textContent?.trim() || '',
                    sunDeg: document.querySelector('.mys-bday-instant__deg')?.textContent?.trim() || '',
                    cityCount: document.querySelectorAll('.mys-bday-city').length,
                    topCity: document.querySelector('.mys-bday-city__name')?.textContent?.trim() || '',
                })"""
            )
            shot_birthday = save_shot(page, "v5_17_birthday_map.png")
            report["screenshots"]["birthday_map"] = str(shot_birthday)
            page.evaluate("() => document.querySelector('.mys-bday-head button')?.click()")
            page.wait_for_timeout(300)

            # PosterExportModal: 4 viral editions + privacy default (hideBirthDetails ON)
            page.evaluate("() => document.querySelector('.topbar__print-btn')?.click()")
            page.wait_for_selector(".modal-dialog--poster", state="attached", timeout=15000)
            wait_settled(page, 850)

            privacy_switch_aria = page.locator(".mys-pm-privacy").get_attribute("aria-checked")
            edition_btns = page.locator(".mys-pm-edition-btn")
            edition_count = edition_btns.count()
            edition_results: list[dict[str, Any]] = []
            for idx in range(edition_count):
                page.evaluate("(i) => document.querySelectorAll('.mys-pm-edition-btn')[i]?.click()", idx)
                wait_settled(page, 650)
                title = edition_btns.nth(idx).inner_text().strip().replace("\n", " | ")
                canvas_stats = page.evaluate(
                    """() => {
                        const c = document.querySelector('.poster-preview-frame canvas');
                        if (!c) return { ok: false };
                        const ctx2d = c.getContext('2d');
                        const data = ctx2d ? ctx2d.getImageData(0, 0, Math.min(200, c.width), Math.min(200, c.height)).data : null;
                        let sum = 0;
                        if (data) { for (let i = 0; i < data.length; i += 16) sum += data[i] + data[i+1] + data[i+2]; }
                        return { ok: true, width: c.width, height: c.height, sampleLuminanceSum: sum };
                    }"""
                )
                edition_results.append({"index": idx, "title": title, "canvas": canvas_stats})
                if idx == 0:
                    shot_poster_1 = save_shot(page, "v5_18_poster_modal.png")
                    report["screenshots"]["poster_modal"] = str(shot_poster_1)
                elif idx == 3:
                    shot_poster_4 = save_shot(page, "v5_18b_poster_couples.png")
                    report["screenshots"]["poster_couples"] = str(shot_poster_4)

            page.evaluate("() => document.querySelector(\"button[aria-label='Close poster modal']\")?.click()")
            page.wait_for_timeout(200)

            parsed_saved_unlock = None
            try:
                parsed_saved_unlock = json.loads(saved_unlock_after_reload or "null")
            except Exception:
                parsed_saved_unlock = None

            report["gates"]["gate6_monetization_viral"] = {
                "prices": modal_initial["prices"],
                "addon_unchecked_by_default": modal_initial["addonChecked"] is False,
                "addon_price": modal_initial["addonPrice"],
                "total_with_couples_and_addon": total_with_addon,
                "dev_error_hits": dev_err_hits,
                "saved_unlock_before_reload": saved_unlock_before_reload,
                "saved_unlock_after_reload": saved_unlock_after_reload,
                "parsed_saved_unlock": parsed_saved_unlock,
                "full_monograph": full_monograph_audit,
                "persisted_destinies_after_reload": persisted_destinies,
                "together_city_count": together_count,
                "group_trip": group_trip_audit,
                "birthday_map": birthday_audit,
                "poster_modal": {
                    "privacy_show_timestamp_aria_checked": privacy_switch_aria,
                    "hide_birth_details_default_on": privacy_switch_aria == "false",
                    "edition_count": edition_count,
                    "editions": edition_results,
                },
            }

            if modal_initial["prices"] != ["$19", "$29", "$49"]:
                report["failures"].append(f"Gate 6: Commission tiers mismatch: {modal_initial['prices']}")
            if modal_initial["addonChecked"] is not False:
                report["failures"].append("Gate 6: Birthday +$7 add-on was NOT unchecked by default!")
            if dev_err_hits:
                report["failures"].append(f"Gate 6: Dev error text leaked in Commission Modal: {dev_err_hits}")
            if not all(full_monograph_audit["hasChapters"]):
                report["failures"].append(f"Gate 6: Missing chapters in unlocked monograph: {full_monograph_audit['hasChapters']}")
            if full_monograph_audit["ch2CityCards"] != 20 or not full_monograph_audit["ch2HasRank20"]:
                report["failures"].append(f"Gate 6: Chapter II missing 20 cities: {full_monograph_audit}")
            if full_monograph_audit["ch3CrucibleCards"] < 10:
                report["failures"].append(f"Gate 6: Chapter III expected 10 crucible zones, got {full_monograph_audit['ch3CrucibleCards']}")
            if full_monograph_audit["ch4Transits"] == 0 or not full_monograph_audit["ch4Has2026Or2027"]:
                report["failures"].append(f"Gate 6: Chapter IV missing real 2026-2027 transits: {full_monograph_audit}")
            if full_monograph_audit["ch5TableRows"] < 10:
                report["failures"].append(f"Gate 6: Chapter V ±15m stability table missing rows: {full_monograph_audit['ch5TableRows']}")
            if not full_monograph_audit["ch6SolarBanner"] or full_monograph_audit["ch6BirthdayCards"] < 5:
                report["failures"].append(f"Gate 6: Chapter VI Birthday chapter incomplete: {full_monograph_audit}")
            if not saved_unlock_after_reload or persisted_destinies["cityCount"] != 20:
                report["failures"].append(f"Gate 6: Unlock did NOT persist across reload: {persisted_destinies}")
            # Check tier/addon preservation bug in UnlockModal!
            if parsed_saved_unlock and (parsed_saved_unlock.get("tier") != "couples" or parsed_saved_unlock.get("birthdayAddon") is not True):
                report["failures"].append(
                    f"Gate 6: Selected tier ('couples') / birthdayAddon (true) was OVERWRITTEN on preview activation! Saved={parsed_saved_unlock}"
                )
            if together_count != 20:
                report["failures"].append(f"Gate 6: Together tab expected 20 shared cities when unlocked, got {together_count}")
            if birthday_audit["cityCount"] != 5 or "UTC" not in birthday_audit["utcText"]:
                report["failures"].append(f"Gate 6: Birthday Map incomplete: {birthday_audit}")
            if group_trip_audit["memberCount"] != 6 or not group_trip_audit["hasTripHash"] or not group_trip_audit["hasGiftHash"]:
                report["failures"].append(f"Gate 6: Group Trip modal 6-traveler / #trip= / #gift= failed: {group_trip_audit}")
            if edition_count != 4 or privacy_switch_aria != "false" or any(e["canvas"].get("width") != 1080 or e["canvas"].get("height") != 1920 for e in edition_results):
                report["failures"].append(f"Gate 6: PosterExportModal 4 editions or privacy default failed: {report['gates']['gate6_monetization_viral']['poster_modal']}")

            ctx.close()

            # =================================================================
            # GATE 7: MOBILE 390x844 AUDIT
            # =================================================================
            print("[progress] Gate 6 complete", flush=True)
            m_ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                device_scale_factor=2,
                is_mobile=True,
                has_touch=True,
            )
            m_ctx.add_init_script(RAF_FREEZE_SHIM)
            m_page = m_ctx.new_page()
            stub_blocked_google_fonts(m_page)
            m_net = NetworkTracker(base_url, "mobile-390", report)
            m_net.attach(m_page)
            m_page.goto(base_url, wait_until="load")
            wait_settled(m_page, 2200)

            check_overflow(m_page, "mobile_arrival_390", report)
            shot_m_arrival = save_shot(m_page, "v5_19_mobile_arrival.png")
            report["screenshots"]["mobile_arrival"] = str(shot_m_arrival)

            # Enter Studio on mobile via Taylor Swift bookmark
            m_page.locator(".arrival-stories button", has_text="Taylor Swift").click()
            m_page.wait_for_timeout(200)
            m_page.locator(".arrival-form .btn--hero").click()
            m_page.wait_for_selector(".studio-hud", state="attached", timeout=20000)
            wait_settled(m_page, 1400)

            check_overflow(m_page, "mobile_studio_390", report)
            m_studio_metrics = m_page.evaluate(
                """() => {
                    const rect = (sel) => {
                        const el = document.querySelector(sel);
                        if (!el) return null;
                        const st = window.getComputedStyle(el);
                        if (st.display === 'none' || st.visibility === 'hidden') return null;
                        const b = el.getBoundingClientRect();
                        if (b.width === 0 || b.height === 0) return null;
                        return { left: Math.round(b.left), top: Math.round(b.top), right: Math.round(b.right), bottom: Math.round(b.bottom), width: Math.round(b.width), height: Math.round(b.height) };
                    };
                    const badge = document.querySelector('.birth-signature--mobile-visible');
                    const badgeRect = rect('.birth-signature--mobile-visible');
                    return {
                        topbar: rect('.topbar'),
                        hudTop: rect('.studio-hud__top'),
                        badgeRect,
                        badgeText: badge ? badge.textContent?.trim() : null,
                        bottomAnchor: rect('.hud-bottom-anchor'),
                        peekBar: rect('.dossier-mobile-peek'),
                    };
                }"""
            )
            shot_m_studio = save_shot(m_page, "v5_20_mobile_studio.png")
            report["screenshots"]["mobile_studio"] = str(shot_m_studio)

            # Expand mobile sheet & verify zero overlap with bottom rail
            m_page.locator(".dossier-mobile-peek__trigger").click()
            m_page.wait_for_selector(".dossier-panel", timeout=5000)
            m_page.wait_for_timeout(400)
            m_sheet_metrics = m_page.evaluate(
                """() => {
                    const rect = (sel) => {
                        const el = document.querySelector(sel);
                        if (!el) return null;
                        const st = window.getComputedStyle(el);
                        if (st.display === 'none' || st.visibility === 'hidden') return null;
                        const b = el.getBoundingClientRect();
                        if (b.width === 0 || b.height === 0) return null;
                        return { left: Math.round(b.left), top: Math.round(b.top), right: Math.round(b.right), bottom: Math.round(b.bottom), width: Math.round(b.width), height: Math.round(b.height) };
                    };
                    const sheet = rect('.dossier-panel');
                    const rail = rect('.hud-instrument-rail');
                    const bottomAnchor = rect('.hud-bottom-anchor');
                    let overlapsRail = false;
                    if (sheet && rail) {
                        const ox = Math.min(sheet.right, rail.right) - Math.max(sheet.left, rail.left);
                        const oy = Math.min(sheet.bottom, rail.bottom) - Math.max(sheet.top, rail.top);
                        overlapsRail = ox > 1 && oy > 1;
                    }
                    return { sheet, rail, bottomAnchor, overlapsRail };
                }"""
            )
            shot_m_sheet = save_shot(m_page, "v5_21_mobile_sheet_open.png")
            report["screenshots"]["mobile_sheet"] = str(shot_m_sheet)

            # Open Commission Modal on mobile and verify sticky CTA is ABOVE the fold (<= 844px)
            m_page.locator(".teaser-card").first.click(force=True)
            m_page.wait_for_selector(".mys-unlock-dialog", state="attached", timeout=15000)
            m_page.wait_for_timeout(400)
            m_modal_metrics = m_page.evaluate(
                """() => {
                    const cta = document.querySelector('.mys-unlock-sticky__cta');
                    const dialog = document.querySelector('.mys-unlock-dialog');
                    const cr = cta ? cta.getBoundingClientRect() : null;
                    const dr = dialog ? dialog.getBoundingClientRect() : null;
                    return {
                        viewportH: window.innerHeight,
                        ctaRect: cr ? { top: Math.round(cr.top), bottom: Math.round(cr.bottom), height: Math.round(cr.height), width: Math.round(cr.width) } : null,
                        dialogRect: dr ? { top: Math.round(dr.top), bottom: Math.round(dr.bottom), height: Math.round(dr.height) } : null,
                        ctaAboveFold: Boolean(cr && cr.top >= 0 && cr.bottom <= window.innerHeight + 1),
                    };
                }"""
            )
            shot_m_modal = save_shot(m_page, "v5_22_mobile_commission_modal.png")
            report["screenshots"]["mobile_commission_modal"] = str(shot_m_modal)

            report["gates"]["gate7_mobile_390"] = {
                "studio": m_studio_metrics,
                "sheet_open": m_sheet_metrics,
                "commission_modal": m_modal_metrics,
            }

            if not m_studio_metrics["badgeRect"] or not m_studio_metrics["badgeText"]:
                report["failures"].append(f"Gate 7: Mobile active chart badge not visible: {m_studio_metrics}")
            if m_studio_metrics["hudTop"] and m_studio_metrics["hudTop"]["height"] > 105:
                report["failures"].append(f"Gate 7: Mobile top HUD chrome exceeds compact 2-row budget: {m_studio_metrics['hudTop']}")
            if m_sheet_metrics["overlapsRail"]:
                report["failures"].append(f"Gate 7: Mobile expanded sheet overlaps bottom rail: {m_sheet_metrics}")
            if not m_modal_metrics["ctaAboveFold"]:
                report["failures"].append(f"Gate 7: Mobile Commission Modal sticky CTA NOT above fold: {m_modal_metrics}")

            m_ctx.close()

            # =================================================================
            # GATE 8: LIVE SPOT-CHECK OF 5 STATIC PRE-RENDERED SEO ROUTES
            # =================================================================
            print("[progress] Gate 7 complete", flush=True)
            seo_results: dict[str, Any] = {}
            for route in SPOT_CHECK_SEO_ROUTES:
                s_ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
                s_ctx.add_init_script(RAF_FREEZE_SHIM)
                s_page = s_ctx.new_page()
                stub_blocked_google_fonts(s_page)
                s_net = NetworkTracker(base_url, f"seo:{route}", report)
                s_net.attach(s_page)

                resp = s_page.goto(f"{base_url}{route}", wait_until="load")
                wait_settled(s_page, 900)

                ov = check_overflow(s_page, f"seo_{route.strip('/').replace('/', '_')}", report)
                three_loaded = [r["path"] for r in s_net.responses if "three-vendor" in r["path"]]
                dom_info = s_page.evaluate(
                    """() => ({
                        title: document.title,
                        h1: document.querySelector('h1')?.textContent?.trim() || '',
                        wordCount: (document.body?.innerText || '').trim().split(/\s+/).filter(Boolean).length,
                        hasJsonLd: document.querySelectorAll('script[type="application/ld+json"]').length,
                    })"""
                )
                seo_results[route] = {
                    "status": resp.status if resp else None,
                    "console_errors": len(s_net.console_errors),
                    "page_errors": len(s_net.page_errors),
                    "http_errors": len(s_net.http_errors),
                    "three_vendor_loaded": three_loaded,
                    "overflow_px": ov["overflow_px"],
                    **dom_info,
                }
                if route == "/lines/venus-line":
                    shot = save_shot(s_page, "v5_23_seo_venus_line.png")
                    report["screenshots"]["seo_venus_line"] = str(shot)
                elif route == "/celebrities/taylor-swift":
                    shot = save_shot(s_page, "v5_24_seo_taylor_swift.png")
                    report["screenshots"]["seo_taylor_swift"] = str(shot)
                elif route == "/sample-report":
                    shot = save_shot(s_page, "v5_25_seo_sample_report.png")
                    report["screenshots"]["seo_sample_report"] = str(shot)

                if (resp and resp.status != 200) or s_net.console_errors or s_net.page_errors or s_net.http_errors:
                    report["failures"].append(f"Gate 8: Runtime/HTTP error on {route}: {seo_results[route]}")
                if three_loaded:
                    report["failures"].append(f"Gate 8: three-vendor loaded on SEO route {route}: {three_loaded}")
                if not dom_info["h1"]:
                    report["failures"].append(f"Gate 8: Missing visible <h1> on {route}")

                s_ctx.close()

            report["gates"]["gate8_live_spot_checks"] = seo_results
            browser.close()

    finally:
        server.shutdown()
        server.server_close()

    # Global zero-error gate check
    if report["console_errors"] or report["page_errors"] or report["http_errors"] or report["failed_requests"]:
        report["failures"].append(
            f"Global runtime/network errors detected: console={len(report['console_errors'])}, page={len(report['page_errors'])}, http={len(report['http_errors'])}, failed={len(report['failed_requests'])}"
        )

    report_path = BRAIN_DIR / "v5_audit_report.json"
    BRAIN_DIR.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(json.dumps({
        "report_path": str(report_path),
        "failure_count": len(report["failures"]),
        "failures": report["failures"],
        "gate_summary": {
            "gate1": report["gates"].get("gate1_cold_load"),
            "gate2_dom": report["gates"].get("gate2_arrival", {}).get("dom_initial"),
            "gate3_scrubber": report["gates"].get("gate3_studio", {}).get("scrubber"),
            "gate3_seam_2d_cosmos": report["gates"].get("gate3_studio", {}).get("seam_2d_cosmos"),
            "gate4_card_vs_story": report["gates"].get("gate4_dossier", {}).get("card_badge_matches_place_story"),
            "gate4_scroll": report["gates"].get("gate4_dossier", {}).get("scroll_reset"),
            "gate4_ts_top3": report["gates"].get("gate4_dossier", {}).get("taylor_swift_top3"),
            "gate5": report["gates"].get("gate5_monograph_print"),
            "gate6_saved": report["gates"].get("gate6_monetization_viral", {}).get("parsed_saved_unlock"),
            "gate6_counts": {
                "together": report["gates"].get("gate6_monetization_viral", {}).get("together_city_count"),
                "birthday": report["gates"].get("gate6_monetization_viral", {}).get("birthday_map"),
                "group": report["gates"].get("gate6_monetization_viral", {}).get("group_trip"),
            },
            "gate7": report["gates"].get("gate7_mobile_390"),
            "gate8_static": report["gates"].get("gate8_static"),
            "gate8_live": report["gates"].get("gate8_live_spot_checks"),
        },
    }, indent=2))

    return 1 if report["failures"] else 0


if __name__ == "__main__":
    sys.exit(run_audit())
