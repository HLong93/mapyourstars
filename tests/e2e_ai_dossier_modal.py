"""Regression test for AiRelocationDossierModal focus containment, single active modal,
lens/async focus stability, background isolation, explicit monograph switch, print, and
embedded sample preservation.

Run after `npm run build` against local Pages preview (`npx wrangler pages dev dist --port 8788`):
  python tests/e2e_ai_dossier_modal.py [port] [--trace-out tests/traces/ai-dossier-modal-trace.json]
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, expect, sync_playwright


AI_DIALOG_SELECTOR = '.ai-dossier-modal-backdrop[role="dialog"]'
MONOGRAPH_DIALOG_SELECTOR = '.monograph-backdrop[role="dialog"]:not(.ai-dossier-modal-backdrop)'
MODAL_DIALOG_SELECTOR = '[role="dialog"][aria-modal="true"]'
ANY_DIALOG_SELECTOR = '[role="dialog"]'
MOBILE_USER_AGENT = (
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) '
    'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
)


def snapshot_state(page: Page) -> dict[str, Any]:
    return page.evaluate(
        """() => {
          const isVisible = (el) => {
            if (!el || !(el instanceof HTMLElement)) return false;
            const style = window.getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          };
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const aiDialog = document.querySelector('.ai-dossier-modal-backdrop[role="dialog"]');
          const monoDialog = document.querySelector('.monograph-backdrop[role="dialog"]:not(.ai-dossier-modal-backdrop)');
          const previewLauncher = Array.from(document.querySelectorAll('button')).find((btn) =>
            (btn.innerText || btn.textContent || '').includes('Preview 3-City Editorial Dossier'),
          ) || null;
          const modalDialogs = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]'))
            .filter(isVisible)
            .map((el) => ({
              className: el.className,
              ariaLabel: el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || '',
            }));
          const visibleDialogs = Array.from(document.querySelectorAll('[role="dialog"]'))
            .filter(isVisible)
            .map((el) => ({
              className: el.className,
              ariaModal: el.getAttribute('aria-modal'),
              ariaLabel: el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || '',
            }));
          const bgNodes = [
            document.querySelector('.topbar'),
            document.querySelector('.studio-overlay'),
            document.querySelector('.globe-persistent-stage'),
          ].filter(Boolean);
          const backgroundIsolated = bgNodes.length > 0 && bgNodes.every(
            (el) => Boolean(el.inert) && el.getAttribute('aria-hidden') === 'true',
          );
          const backgroundRestored = bgNodes.length > 0 && bgNodes.every(
            (el) => !el.inert && el.getAttribute('aria-hidden') !== 'true',
          );
          const text = active ? (active.innerText || active.textContent || '').replace(/\\s+/g, ' ').trim() : '';
          const isBody = Boolean(document.activeElement === document.body);
          const isBrandHomeLink = Boolean(
            active && active.matches('a.brand-mark[aria-label="MapYourStars home"]'),
          );
          const followsPreviewLauncher = Boolean(
            previewLauncher &&
            active &&
            active !== previewLauncher &&
            (previewLauncher.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING),
          );
          return {
            activeTag: active ? active.tagName.toLowerCase() : null,
            activeTagName: active ? active.tagName : null,
            isBody,
            activeText: text.slice(0, 120),
            activeAriaLabel: active ? active.getAttribute('aria-label') : null,
            activeAriaPressed: active ? active.getAttribute('aria-pressed') : null,
            activeClass: active ? active.className : null,
            isBrandHomeLink,
            followsPreviewLauncher,
            inAiModal: Boolean(aiDialog && active && aiDialog.contains(active)),
            inMonographModal: Boolean(monoDialog && active && monoDialog.contains(active)),
            modalDialogCount: modalDialogs.length,
            visibleDialogCount: visibleDialogs.length,
            modalDialogs,
            visibleDialogs,
            backgroundIsolated,
            backgroundRestored,
            bodyOverflow: document.body.style.overflow || '',
          };
        }"""
    )


def is_exact_button_focus(snap: dict[str, Any], expected_text: str) -> bool:
    return bool(
        snap['activeTagName'] == 'BUTTON'
        and snap['isBody'] is False
        and expected_text in snap['activeText']
        and snap['modalDialogCount'] == 0
        and snap['backgroundRestored']
    )


def wait_two_raf(page: Page) -> None:
    page.evaluate(
        "() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))"
    )


def open_launcher_button(page: Page, viewport_width: int) -> None:
    if viewport_width < 1024:
        expand_btn = page.locator('[aria-label="Expand Atlas Folio sheet"]')
        expect(expand_btn.first).to_be_visible(timeout=20000)
        expand_btn.first.click()
    launcher = page.get_by_role('button', name='Preview 3-City Editorial Dossier')
    expect(launcher).to_be_visible(timeout=20000)
    launcher.scroll_into_view_if_needed()
    launcher.click()
    expect(page.locator(AI_DIALOG_SELECTOR)).to_be_visible(timeout=10000)


def run_viewport_suite(
    browser,
    origin: str,
    width: int,
    height: int,
    diagnostic_mode: bool = False,
) -> dict[str, Any]:
    is_mobile = width < 1024
    context_kwargs: dict[str, Any] = {
        'viewport': {'width': width, 'height': height},
        'has_touch': is_mobile,
    }
    if is_mobile:
        context_kwargs['is_mobile'] = True
        context_kwargs['user_agent'] = MOBILE_USER_AGENT
    context = browser.new_context(**context_kwargs)
    page = context.new_page()
    page.set_default_timeout(20000)
    expect.set_options(timeout=20000)
    page.route('https://**/*', lambda route: route.abort())

    # Provide a deterministic, slightly delayed local response for /api/ai-dossier
    # so we can verify async updates never steal focus while the user focuses another control.
    def handle_ai_dossier_api(route):
        if route.request.method != 'POST':
            route.continue_()
            return
        response = route.fetch()
        body = response.body()
        page.wait_for_timeout(180)
        route.fulfill(
            status=response.status,
            headers=response.headers,
            body=body,
        )

    page.route('**/api/ai-dossier', handle_ai_dossier_api)

    page_errors: list[str] = []
    page.on('pageerror', lambda err: page_errors.append(str(err)))

    trace: list[dict[str, Any]] = []
    metrics: dict[str, Any] = {
        'viewport': f'{width}x{height}',
        'focus_escapes': 0,
        'max_active_dialogs': 0,
        'career_focus_steals': 0,
        'async_focus_steals': 0,
        'forward_wrap_ok': False,
        'backward_wrap_ok': False,
        'dynamic_details_wrap_ok': False,
        'background_isolated_while_open': False,
        'background_pointer_blocked': False,
        'escape_closed_only_current': False,
        'escape_restored_launcher': False,
        'background_restored_after_close': False,
        'explicit_switch_single_modal': False,
        'keyboard_switch_return_focus_ok': False,
        'keyboard_switch_next_tab_ok': False,
        'click_switch_return_focus_ok': False,
        'click_switch_next_tab_ok': False,
        'direct_read_ch1_return_focus_ok': False,
        'print_media_ok': False,
        'embedded_sample_ok': False,
        'page_errors': page_errors,
    }

    def record(step: str, extra: dict[str, Any] | None = None) -> dict[str, Any]:
        snap = snapshot_state(page)
        metrics['max_active_dialogs'] = max(
            metrics['max_active_dialogs'],
            snap['modalDialogCount'],
            snap['visibleDialogCount'],
        )
        entry = {'step': step, **snap}
        if extra:
            entry.update(extra)
        trace.append(entry)
        return snap

    # 1. Load /?preset=taylor-swift and open Preview 3-City Editorial Dossier
    resp = page.goto(f'{origin}/?preset=taylor-swift', wait_until='domcontentloaded')
    assert resp is not None and resp.status == 200
    open_launcher_button(page, width)
    page.wait_for_timeout(120)

    s_open = record('open_ai_dossier_modal')
    metrics['background_isolated_while_open'] = bool(
        s_open['backgroundIsolated'] and s_open['bodyOverflow'] == 'hidden'
    )

    # 2. Press Shift+Tab on Close -> must NOT escape to Read Chapter 1 Free
    page.keyboard.press('Shift+Tab')
    page.wait_for_timeout(80)
    s_shift_tab = record('shift_tab_from_close')
    if not s_shift_tab['inAiModal']:
        metrics['focus_escapes'] += 1
        # Reproduce the exact old dual-modal bug if focus escaped to Read Chapter 1 Free
        if 'Read Chapter 1 Free' in s_shift_tab['activeText']:
            page.keyboard.press('Enter')
            page.wait_for_timeout(300)
            record('enter_on_escaped_read_chapter_1_free')
            # Close monograph if accidentally opened so we can continue measuring Career steal
            if page.locator(MONOGRAPH_DIALOG_SELECTOR).count() > 0:
                close_mono = page.locator('[aria-label="Close monograph reader"]')
                if close_mono.count() > 0:
                    close_mono.first.click(force=True)
                    page.wait_for_timeout(150)
    else:
        metrics['backward_wrap_ok'] = 'Review Personal Monograph — $19 once' in s_shift_tab['activeText']
        # Forward Tab from last focusable must wrap dynamically back to Close
        page.keyboard.press('Tab')
        page.wait_for_timeout(80)
        s_wrap_fwd = record('tab_from_last_wraps_to_close')
        if not s_wrap_fwd['inAiModal']:
            metrics['focus_escapes'] += 1
        metrics['forward_wrap_ok'] = (
            s_wrap_fwd['inAiModal']
            and s_wrap_fwd['activeAriaLabel'] == 'Close relocation dossier preview'
        )

        # Dynamic focusable check: expand <details> (which reveals scrollable JSON <pre>)
        # and verify forward Tab traversal through the expanded section still wraps cleanly to Close.
        summary = page.locator(f'{AI_DIALOG_SELECTOR} details summary').first
        summary.focus()
        page.keyboard.press('Enter')
        page.wait_for_timeout(80)
        wrapped_to_close = False
        for step_idx in range(8):
            page.keyboard.press('Tab')
            page.wait_for_timeout(40)
            snap_dyn = record(f'tab_with_expanded_details_{step_idx + 1}')
            if not snap_dyn['inAiModal']:
                metrics['focus_escapes'] += 1
            if snap_dyn['activeAriaLabel'] == 'Close relocation dossier preview':
                wrapped_to_close = True
                break
        metrics['dynamic_details_wrap_ok'] = wrapped_to_close
        # Collapse <details> again
        summary.focus()
        page.keyboard.press('Enter')
        page.wait_for_timeout(60)
        page.locator('[aria-label="Close relocation dossier preview"]').focus()

    # 3. Navigate by Tab inside modal to Career & Calling and activate via keyboard Enter
    if page.locator(AI_DIALOG_SELECTOR).count() > 0:
        found_career = False
        for _ in range(12):
            page.keyboard.press('Tab')
            snap = snapshot_state(page)
            if not snap['inAiModal']:
                metrics['focus_escapes'] += 1
            if 'Career & Calling' in snap['activeText']:
                found_career = True
                break
        if not found_career:
            page.locator(f'{AI_DIALOG_SELECTOR} button', has_text='Career & Calling').focus()
        record('focused_career_lens')
        page.keyboard.press('Enter')
        page.wait_for_timeout(200)
        s_career = record('after_career_keyboard_activate')
        if (
            not s_career['inAiModal']
            or 'Career & Calling' not in s_career['activeText']
            or s_career['activeAriaPressed'] != 'true'
        ):
            metrics['career_focus_steals'] += 1

        # 4. Async live synthesis update must NOT steal focus while user focuses Love & Belonging
        compose_btn = page.locator(
            f'{AI_DIALOG_SELECTOR} button',
            has_text='Compose live AI reading',
        )
        love_btn = page.locator(f'{AI_DIALOG_SELECTOR} button', has_text='Love & Belonging')
        if compose_btn.count() > 0 and love_btn.count() > 0:
            compose_btn.first.click()
            love_btn.first.focus()
            expect(page.locator(f'{AI_DIALOG_SELECTOR} [role="status"]')).to_be_visible(timeout=10000)
            page.wait_for_timeout(120)
            s_async = record('after_async_live_synthesis')
            if not s_async['inAiModal'] or 'Love & Belonging' not in s_async['activeText']:
                metrics['async_focus_steals'] += 1

        # 5. Background mouse & touch interaction must be blocked while modal is open
        pointer_check = page.evaluate(
            """() => {
              const aiDialog = document.querySelector('.ai-dossier-modal-backdrop[role="dialog"]');
              const bgBtn = document.querySelector('.monograph-folio-card__foot button');
              const topbar = document.querySelector('.topbar');
              const points = [];
              if (bgBtn) {
                const r = bgBtn.getBoundingClientRect();
                if (r.width > 0 && r.height > 0) {
                  const x = Math.max(2, Math.min(window.innerWidth - 2, r.left + r.width / 2));
                  const y = Math.max(2, Math.min(window.innerHeight - 2, r.top + r.height / 2));
                  const hit = document.elementFromPoint(x, y);
                  points.push({ target: 'bg_read_ch1', hitInModal: Boolean(aiDialog && hit && aiDialog.contains(hit)) });
                }
              }
              if (topbar) {
                const r = topbar.getBoundingClientRect();
                const x = Math.max(2, Math.min(window.innerWidth - 2, r.left + r.width / 2));
                const y = Math.max(2, Math.min(window.innerHeight - 2, r.top + r.height / 2));
                const hit = document.elementFromPoint(x, y);
                points.push({ target: 'topbar', hitInModal: Boolean(aiDialog && hit && aiDialog.contains(hit)) });
              }
              return {
                points,
                allHitModal: points.length > 0 && points.every((p) => p.hitInModal),
              };
            }"""
        )
        # Attempt real mouse click / touch tap at top-left edge over modal backdrop (where TopBar brand sits behind)
        if width < 1024:
            page.touchscreen.tap(24, 24)
        else:
            page.mouse.click(24, 24)
        page.wait_for_timeout(120)
        s_after_bg_tap = record('after_background_area_pointer_tap', {'pointer_check': pointer_check})
        metrics['background_pointer_blocked'] = bool(
            pointer_check['allHitModal']
            and s_after_bg_tap['modalDialogCount'] == 1
            and page.locator(AI_DIALOG_SELECTOR).is_visible()
            and page.url.startswith(f'{origin}/?preset=taylor-swift')
        )

        # 6. Escape closes ONLY current modal, restores background isolation, returns focus to launcher
        page.keyboard.press('Escape')
        page.wait_for_timeout(150)
        s_escape = record('after_escape_close')
        dossier_still_open = page.locator('.dossier-panel').is_visible()
        metrics['escape_closed_only_current'] = bool(
            s_escape['modalDialogCount'] == 0
            and page.locator(AI_DIALOG_SELECTOR).count() == 0
            and dossier_still_open
        )
        metrics['escape_restored_launcher'] = is_exact_button_focus(
            s_escape,
            'Preview 3-City Editorial Dossier',
        )
        metrics['background_restored_after_close'] = bool(
            s_escape['backgroundRestored'] and s_escape['bodyOverflow'] != 'hidden'
        )

    # 7. Cross-modal switch return-focus matrix (Path A keyboard + Path B click) & direct Read Chapter 1 Free
    if metrics['escape_closed_only_current']:
        launcher = page.get_by_role('button', name='Preview 3-City Editorial Dossier')

        # 7a. Path A (Keyboard switch: Preview -> Shift+Tab on Close -> Enter on Review Personal Monograph — $19 once)
        # Exercises the first (cold <Suspense>) MonographReader handoff as well.
        launcher.scroll_into_view_if_needed()
        launcher.click()
        expect(page.locator(AI_DIALOG_SELECTOR)).to_be_visible(timeout=10000)
        s_kbd_open = record('path_a_open_ai_dossier')
        page.keyboard.press('Shift+Tab')
        page.wait_for_timeout(60)
        s_kbd_target = record('path_a_shift_tab_to_monograph_btn')
        page.keyboard.press('Enter')
        expect(page.locator(MONOGRAPH_DIALOG_SELECTOR)).to_be_visible(timeout=15000)
        expect(page.locator(AI_DIALOG_SELECTOR)).to_have_count(0)
        s_kbd_switch = record('path_a_after_keyboard_switch_to_monograph')

        # Shift+Tab inside MonographReader must stay contained
        page.keyboard.press('Shift+Tab')
        page.wait_for_timeout(60)
        s_mono_shift_tab = record('path_a_monograph_shift_tab_contained')

        # Escape from MonographReader -> verify immediate, 2 rAF, and 300ms exact <button> return focus
        page.keyboard.press('Escape')
        expect(page.locator(MONOGRAPH_DIALOG_SELECTOR)).to_have_count(0)
        s_kbd_esc_imm = record('path_a_monograph_escape_immediate')
        wait_two_raf(page)
        s_kbd_esc_2raf = record('path_a_monograph_escape_2raf')
        page.wait_for_timeout(300)
        s_kbd_esc_300ms = record('path_a_monograph_escape_300ms')

        # Subsequent Tab must advance to a following page control, never resetting to brand home link
        page.keyboard.press('Tab')
        page.wait_for_timeout(60)
        s_kbd_next_tab = record('path_a_after_escape_next_tab')

        metrics['keyboard_switch_return_focus_ok'] = bool(
            s_kbd_open['activeAriaLabel'] == 'Close relocation dossier preview'
            and s_kbd_target['activeTagName'] == 'BUTTON'
            and 'Review Personal Monograph — $19 once' in s_kbd_target['activeText']
            and s_kbd_switch['modalDialogCount'] == 1
            and s_kbd_switch['inMonographModal']
            and s_kbd_switch['activeAriaLabel'] == 'Close monograph reader'
            and s_mono_shift_tab['inMonographModal']
            and is_exact_button_focus(s_kbd_esc_imm, 'Preview 3-City Editorial Dossier')
            and is_exact_button_focus(s_kbd_esc_2raf, 'Preview 3-City Editorial Dossier')
            and is_exact_button_focus(s_kbd_esc_300ms, 'Preview 3-City Editorial Dossier')
        )
        metrics['keyboard_switch_next_tab_ok'] = bool(
            s_kbd_next_tab['isBody'] is False
            and s_kbd_next_tab['isBrandHomeLink'] is False
            and s_kbd_next_tab['activeAriaLabel'] != 'MapYourStars home'
            and s_kbd_next_tab['followsPreviewLauncher']
        )

        # 7b. Path B (Click switch: Preview -> click Review Personal Monograph — $19 once -> Escape)
        launcher.scroll_into_view_if_needed()
        launcher.click()
        expect(page.locator(AI_DIALOG_SELECTOR)).to_be_visible(timeout=10000)
        switch_btn = page.locator(
            f'{AI_DIALOG_SELECTOR} button',
            has_text='Review Personal Monograph — $19 once',
        )
        switch_btn.scroll_into_view_if_needed()
        switch_btn.click()
        expect(page.locator(MONOGRAPH_DIALOG_SELECTOR)).to_be_visible(timeout=15000)
        expect(page.locator(AI_DIALOG_SELECTOR)).to_have_count(0)
        s_click_switch = record('path_b_after_click_switch_to_monograph')

        page.keyboard.press('Escape')
        expect(page.locator(MONOGRAPH_DIALOG_SELECTOR)).to_have_count(0)
        s_click_esc_imm = record('path_b_monograph_escape_immediate')
        wait_two_raf(page)
        s_click_esc_2raf = record('path_b_monograph_escape_2raf')
        page.wait_for_timeout(300)
        s_click_esc_300ms = record('path_b_monograph_escape_300ms')

        page.keyboard.press('Tab')
        page.wait_for_timeout(60)
        s_click_next_tab = record('path_b_after_escape_next_tab')

        metrics['click_switch_return_focus_ok'] = bool(
            s_click_switch['modalDialogCount'] == 1
            and s_click_switch['inMonographModal']
            and s_click_switch['activeAriaLabel'] == 'Close monograph reader'
            and is_exact_button_focus(s_click_esc_imm, 'Preview 3-City Editorial Dossier')
            and is_exact_button_focus(s_click_esc_2raf, 'Preview 3-City Editorial Dossier')
            and is_exact_button_focus(s_click_esc_300ms, 'Preview 3-City Editorial Dossier')
        )
        metrics['click_switch_next_tab_ok'] = bool(
            s_click_next_tab['isBody'] is False
            and s_click_next_tab['isBrandHomeLink'] is False
            and s_click_next_tab['activeAriaLabel'] != 'MapYourStars home'
            and s_click_next_tab['followsPreviewLauncher']
        )

        metrics['explicit_switch_single_modal'] = bool(
            metrics['keyboard_switch_return_focus_ok']
            and metrics['keyboard_switch_next_tab_ok']
            and metrics['click_switch_return_focus_ok']
            and metrics['click_switch_next_tab_ok']
        )

        # 7c. Direct open of Read Chapter 1 Free -> Escape returns focus to Read Chapter 1 Free (no stale ref)
        read_ch1_btn = page.get_by_role('button', name='Read Chapter 1 Free', exact=True)
        expect(read_ch1_btn).to_be_visible(timeout=10000)
        read_ch1_btn.scroll_into_view_if_needed()
        read_ch1_btn.click()
        expect(page.locator(MONOGRAPH_DIALOG_SELECTOR)).to_be_visible(timeout=15000)
        s_direct_mono = record('direct_read_ch1_open_monograph')

        page.keyboard.press('Escape')
        expect(page.locator(MONOGRAPH_DIALOG_SELECTOR)).to_have_count(0)
        s_direct_esc_imm = record('direct_read_ch1_escape_immediate')
        wait_two_raf(page)
        s_direct_esc_2raf = record('direct_read_ch1_escape_2raf')
        page.wait_for_timeout(300)
        s_direct_esc_300ms = record('direct_read_ch1_escape_300ms')

        metrics['direct_read_ch1_return_focus_ok'] = bool(
            s_direct_mono['modalDialogCount'] == 1
            and s_direct_mono['inMonographModal']
            and s_direct_mono['activeAriaLabel'] == 'Close monograph reader'
            and is_exact_button_focus(s_direct_esc_imm, 'Read Chapter 1 Free')
            and is_exact_button_focus(s_direct_esc_2raf, 'Read Chapter 1 Free')
            and is_exact_button_focus(s_direct_esc_300ms, 'Read Chapter 1 Free')
            and 'Preview 3-City Editorial Dossier' not in s_direct_esc_300ms['activeText']
        )

        # 8. Print media preservation inside AiRelocationDossierModal (free Horizon #01 only — no 3-city PDF cannibalization)
        launcher.scroll_into_view_if_needed()
        launcher.click()
        expect(page.locator(AI_DIALOG_SELECTOR)).to_be_visible(timeout=10000)
        has_print_btn = page.locator(
            f'{AI_DIALOG_SELECTOR} button',
            has_text='Print / Save PDF',
        ).count()
        page.emulate_media(media='print')
        print_state = page.evaluate(
            """() => {
              const modal = document.querySelector('.ai-dossier-modal-backdrop');
              const toolbar = modal?.querySelector('.monograph-toolbar');
              const studio = document.querySelector('.studio-overlay');
              const chapters = Array.from(document.querySelectorAll('.ai-dossier-modal-backdrop .ai-dossier-chapter'));
              return {
                modalVisible: Boolean(modal && window.getComputedStyle(modal).display !== 'none'),
                toolbarHidden: Boolean(toolbar && window.getComputedStyle(toolbar).display === 'none'),
                studioHidden: Boolean(studio && window.getComputedStyle(studio).display === 'none'),
                visibleChapters: chapters.filter((el) => window.getComputedStyle(el).display !== 'none').length,
              };
            }"""
        )
        page.emulate_media(media='screen')
        page.keyboard.press('Escape')
        expect(page.locator(AI_DIALOG_SELECTOR)).to_have_count(0)
        record('print_media_check', {'print_state': print_state, 'has_print_btn': has_print_btn})
        metrics['print_media_ok'] = bool(
            has_print_btn == 0
            and print_state['modalVisible']
            and print_state['toolbarHidden']
            and print_state['studioHidden']
            and print_state['visibleChapters'] == 1
        )

    # 9. Embedded sample preservation on /sample-report/
    resp_sample = page.goto(f'{origin}/sample-report/', wait_until='domcontentloaded')
    assert resp_sample is not None and resp_sample.status == 200
    embedded_sheet = page.locator('.ai-dossier-sheet')
    expect(embedded_sheet).to_be_visible(timeout=15000)
    sample_career = embedded_sheet.get_by_role('button', name='Career & Calling')
    sample_career.scroll_into_view_if_needed()
    sample_career.focus()
    page.keyboard.press('Enter')
    page.wait_for_timeout(120)
    sample_state = page.evaluate(
        """() => {
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]').length;
          const anyInert = document.querySelectorAll('[inert]').length;
          return {
            dialogs,
            anyInert,
            activeText: active ? (active.innerText || '').trim() : '',
            activePressed: active ? active.getAttribute('aria-pressed') : null,
          };
        }"""
    )
    record('embedded_sample_report_check', {'sample_state': sample_state})
    metrics['embedded_sample_ok'] = bool(
        sample_state['dialogs'] == 0
        and sample_state['anyInert'] == 0
        and 'Career & Calling' in sample_state['activeText']
        and sample_state['activePressed'] == 'true'
    )

    context.close()

    if not diagnostic_mode:
        assert metrics['focus_escapes'] == 0, f"{width}x{height} focus escaped: {metrics}"
        assert metrics['max_active_dialogs'] == 1, f"{width}x{height} dual modal: {metrics}"
        assert metrics['career_focus_steals'] == 0, f"{width}x{height} Career stole focus: {metrics}"
        assert metrics['async_focus_steals'] == 0, f"{width}x{height} async update stole focus: {metrics}"
        assert metrics['backward_wrap_ok'], f"{width}x{height} Shift+Tab wrap failed: {metrics}"
        assert metrics['forward_wrap_ok'], f"{width}x{height} Tab wrap failed: {metrics}"
        assert metrics['dynamic_details_wrap_ok'], f"{width}x{height} dynamic details wrap failed: {metrics}"
        assert metrics['background_isolated_while_open'], f"{width}x{height} background not isolated: {metrics}"
        assert metrics['background_pointer_blocked'], f"{width}x{height} background pointer not blocked: {metrics}"
        assert metrics['escape_closed_only_current'], f"{width}x{height} Escape did not close only current: {metrics}"
        assert metrics['escape_restored_launcher'], f"{width}x{height} Escape did not return focus to launcher: {metrics}"
        assert metrics['background_restored_after_close'], f"{width}x{height} background not restored after close: {metrics}"
        assert metrics['keyboard_switch_return_focus_ok'], f"{width}x{height} keyboard switch return focus failed: {metrics}"
        assert metrics['keyboard_switch_next_tab_ok'], f"{width}x{height} keyboard switch next Tab reset focus: {metrics}"
        assert metrics['click_switch_return_focus_ok'], f"{width}x{height} click switch return focus failed: {metrics}"
        assert metrics['click_switch_next_tab_ok'], f"{width}x{height} click switch next Tab reset focus: {metrics}"
        assert metrics['explicit_switch_single_modal'], f"{width}x{height} explicit monograph switch failed: {metrics}"
        assert metrics['direct_read_ch1_return_focus_ok'], f"{width}x{height} direct Read Chapter 1 Free return focus failed: {metrics}"
        assert metrics['print_media_ok'], f"{width}x{height} print media broken: {metrics}"
        assert metrics['embedded_sample_ok'], f"{width}x{height} embedded /sample-report/ broken: {metrics}"
        assert not page_errors, f"{width}x{height} page errors: {page_errors}"

    return {'metrics': metrics, 'trace': trace}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('port', nargs='?', type=int, default=8788)
    parser.add_argument('--trace-out', type=str, default='')
    parser.add_argument(
        '--diagnostic',
        action='store_true',
        help='Collect metrics without exiting early on assertions (for baseline capture)',
    )
    args = parser.parse_args()

    origin = f'http://127.0.0.1:{args.port}'
    results: dict[str, Any] = {'origin': origin, 'viewports': {}}

    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
        try:
            for width, height in [(1440, 900), (390, 844)]:
                key = f'{width}x{height}'
                res = run_viewport_suite(
                    browser,
                    origin,
                    width,
                    height,
                    diagnostic_mode=args.diagnostic,
                )
                results['viewports'][key] = res
                m = res['metrics']
                print(
                    f"[{key}] focus_escapes={m['focus_escapes']} "
                    f"max_active_dialogs={m['max_active_dialogs']} "
                    f"career_focus_steals={m['career_focus_steals']} "
                    f"async_focus_steals={m['async_focus_steals']} "
                    f"escape_launcher={m['escape_restored_launcher']} "
                    f"isolated={m['background_isolated_while_open']} "
                    f"restored={m['background_restored_after_close']} "
                    f"switch={m['explicit_switch_single_modal']} "
                    f"kbd_ret={m['keyboard_switch_return_focus_ok']} "
                    f"kbd_tab={m['keyboard_switch_next_tab_ok']} "
                    f"clk_ret={m['click_switch_return_focus_ok']} "
                    f"clk_tab={m['click_switch_next_tab_ok']} "
                    f"ch1_ret={m['direct_read_ch1_return_focus_ok']} "
                    f"print={m['print_media_ok']} "
                    f"sample={m['embedded_sample_ok']}"
                )
        finally:
            browser.close()

    if args.trace_out:
        out_path = Path(args.trace_out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(results, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
        print(f'Wrote trace to {out_path}')

    if args.diagnostic:
        any_failed = any(
            v['metrics']['focus_escapes'] > 0
            or v['metrics']['max_active_dialogs'] > 1
            or v['metrics']['career_focus_steals'] > 0
            or not v['metrics']['escape_restored_launcher']
            or not v['metrics']['explicit_switch_single_modal']
            or not v['metrics']['direct_read_ch1_return_focus_ok']
            for v in results['viewports'].values()
        )
        return 1 if any_failed else 0
    return 0


if __name__ == '__main__':
    sys.exit(main())
