import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  activateModalDialogSession,
  captureModalReturnFocus,
  isValidModalReturnTarget,
} from '../src/lib/useModalDialog';

type ListenerEntry = {
  type: string;
  listener: (event: unknown) => void;
  capture: boolean;
};

class FakeElement {
  readonly tagName: string;
  parentElement: FakeElement | null = null;
  readonly children: FakeElement[] = [];
  readonly attrs = new Map<string, string>();
  inert = false;
  disabled = false;
  readonly style: { overflow: string } = { overflow: '' };
  readonly focusCalls: number[] = [];
  private readonly doc: FakeDocument;

  constructor(tagName: string, doc: FakeDocument, attrs?: Record<string, string>) {
    this.tagName = tagName.toUpperCase();
    this.doc = doc;
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        this.attrs.set(k, v);
      }
    }
  }

  get isConnected(): boolean {
    let cur: FakeElement | null = this;
    while (cur) {
      if (cur === this.doc.documentElement) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  appendChild(child: FakeElement): FakeElement {
    if (child.parentElement) {
      child.remove();
    }
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  remove(): void {
    const parent = this.parentElement;
    if (!parent) return;
    const idx = parent.children.indexOf(this);
    if (idx >= 0) parent.children.splice(idx, 1);
    this.parentElement = null;
    if (this.doc.activeElement && this.contains(this.doc.activeElement)) {
      this.doc.activeElement = this.doc.body;
    }
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, String(value));
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  contains(node: unknown): boolean {
    if (!(node instanceof FakeElement)) return false;
    let cur: FakeElement | null = node;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  matches(selector: string): boolean {
    const parts = selector.split(',').map((s) => s.trim());
    return parts.some((part) => {
      if (part === '[role="dialog"][aria-modal="true"]') {
        return this.getAttribute('role') === 'dialog' && this.getAttribute('aria-modal') === 'true';
      }
      if (part === '[inert]') return this.inert || this.hasAttribute('inert');
      if (part === '[hidden]') return this.hasAttribute('hidden');
      if (part === '[aria-hidden="true"]') return this.getAttribute('aria-hidden') === 'true';
      return false;
    });
  }

  closest(selector: string): FakeElement | null {
    let cur: FakeElement | null = this;
    while (cur) {
      if (cur.matches(selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  querySelectorAll(_selector: string): FakeElement[] {
    const out: FakeElement[] = [];
    const visit = (node: FakeElement) => {
      for (const child of node.children) {
        const isButton = child.tagName === 'BUTTON' && !child.disabled && !child.hasAttribute('disabled');
        const isAnchor = child.tagName === 'A' && child.hasAttribute('href');
        const hasTabIndex =
          child.hasAttribute('tabindex') && child.getAttribute('tabindex') !== '-1';
        if (isButton || isAnchor || hasTabIndex) {
          out.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return out;
  }

  focus(): void {
    if (!this.isConnected) return;
    if (this.closest('[inert]')) return;
    this.focusCalls.push(this.doc.nextFocusSeq());
    this.doc.activeElement = this;
  }
}

class FakeDocument {
  readonly documentElement: FakeElement;
  readonly body: FakeElement;
  activeElement: FakeElement;
  private listeners: ListenerEntry[] = [];
  private focusSeq = 0;

  constructor() {
    this.documentElement = new FakeElement('html', this);
    this.body = new FakeElement('body', this);
    this.documentElement.appendChild(this.body);
    this.activeElement = this.body;
  }

  nextFocusSeq(): number {
    this.focusSeq += 1;
    return this.focusSeq;
  }

  createElement(tag: string, attrs?: Record<string, string>): FakeElement {
    return new FakeElement(tag, this, attrs);
  }

  addEventListener(type: string, listener: (event: unknown) => void, capture = false): void {
    this.listeners.push({ type, listener, capture: Boolean(capture) });
  }

  removeEventListener(type: string, listener: (event: unknown) => void, capture = false): void {
    this.listeners = this.listeners.filter(
      (entry) =>
        !(entry.type === type && entry.listener === listener && entry.capture === Boolean(capture)),
    );
  }

  dispatchKeyDown(key: string, shiftKey = false): { defaultPrevented: boolean; propagationStopped: boolean } {
    const event = {
      key,
      shiftKey,
      defaultPrevented: false,
      propagationStopped: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation() {
        this.propagationStopped = true;
      },
    };
    for (const entry of [...this.listeners]) {
      if (entry.type === 'keydown') {
        entry.listener(event);
      }
    }
    return {
      defaultPrevented: event.defaultPrevented,
      propagationStopped: event.propagationStopped,
    };
  }
}

function setupFakeDom() {
  const doc = new FakeDocument();
  vi.stubGlobal('HTMLElement', FakeElement);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', {
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
  });

  const appShell = doc.createElement('div', { class: 'app-shell' });
  doc.body.appendChild(appShell);

  const topbar = doc.createElement('header', { class: 'topbar' });
  const brandLink = doc.createElement('a', {
    href: '/',
    class: 'brand-mark',
    'aria-label': 'MapYourStars home',
  });
  topbar.appendChild(brandLink);
  appShell.appendChild(topbar);

  const studio = doc.createElement('main', { class: 'studio-overlay' });
  const previewBtn = doc.createElement('button', { 'data-id': 'preview-3-city' });
  const readChapter1Btn = doc.createElement('button', { 'data-id': 'read-ch1-free' });
  studio.appendChild(previewBtn);
  studio.appendChild(readChapter1Btn);
  appShell.appendChild(studio);

  const createModal = (label: string, extraButtonId?: string) => {
    const dialog = doc.createElement('div', {
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': label,
      tabindex: '-1',
    });
    const closeBtn = doc.createElement('button', { 'aria-label': `Close ${label}` });
    dialog.appendChild(closeBtn);
    let extraBtn: FakeElement | null = null;
    if (extraButtonId) {
      extraBtn = doc.createElement('button', { 'data-id': extraButtonId });
      dialog.appendChild(extraBtn);
    }
    return { dialog, closeBtn, extraBtn };
  };

  return { doc, appShell, topbar, studio, brandLink, previewBtn, readChapter1Btn, createModal };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useModalDialog cross-modal return-focus handoff', () => {
  it('restores focus to originating page button and clears returnFocusRef on direct Escape close', () => {
    const { doc, appShell, topbar, studio, previewBtn, createModal } = setupFakeDom();
    const returnFocusRef = { current: null as HTMLElement | null };

    previewBtn.focus();
    returnFocusRef.current = captureModalReturnFocus();
    expect(returnFocusRef.current).toBe(previewBtn);

    const { dialog, closeBtn } = createModal('relocation dossier preview', 'inspect-monograph');
    appShell.appendChild(dialog);

    let closed = false;
    const skipFocusRestoreRef = { current: false };
    const cleanup = activateModalDialogSession({
      dialog: dialog as unknown as HTMLElement,
      dialogRef: { current: dialog as unknown as HTMLElement },
      initialFocusRef: { current: closeBtn as unknown as HTMLElement },
      onCloseRef: { current: () => { closed = true; } },
      skipFocusRestoreRef,
      returnFocusRef,
    });

    expect(doc.activeElement).toBe(closeBtn);
    expect(studio.inert).toBe(true);
    expect(topbar.inert).toBe(true);
    expect(doc.body.style.overflow).toBe('hidden');

    const escResult = doc.dispatchKeyDown('Escape');
    expect(escResult.defaultPrevented).toBe(true);
    expect(escResult.propagationStopped).toBe(true);
    expect(closed).toBe(true);

    cleanup();
    dialog.remove();

    expect(studio.inert).toBe(false);
    expect(topbar.inert).toBe(false);
    expect(doc.body.style.overflow).toBe('');
    expect(returnFocusRef.current).toBeNull();
    expect(doc.activeElement).toBe(previewBtn);
    expect(doc.activeElement.tagName).toBe('BUTTON');
    expect(doc.activeElement).not.toBe(doc.body);
  });

  it('hands off returnFocusRef from Modal A to Modal B across unmount and lazy Suspense gap without falling back to body', () => {
    const { doc, appShell, studio, previewBtn, createModal } = setupFakeDom();
    const returnFocusRef = { current: null as HTMLElement | null };

    // 1. Open Modal A (AiRelocationDossierModal) from Preview 3-City button
    previewBtn.focus();
    returnFocusRef.current = captureModalReturnFocus();
    const modalA = createModal('relocation dossier preview', 'inspect-monograph');
    appShell.appendChild(modalA.dialog);

    const skipA = { current: false };
    const cleanupA = activateModalDialogSession({
      dialog: modalA.dialog as unknown as HTMLElement,
      dialogRef: { current: modalA.dialog as unknown as HTMLElement },
      initialFocusRef: { current: modalA.closeBtn as unknown as HTMLElement },
      onCloseRef: { current: () => {} },
      skipFocusRestoreRef: skipA,
      returnFocusRef,
    });

    // Shift+Tab from Close wraps to Inspect full 30-page monograph button inside Modal A
    doc.dispatchKeyDown('Tab', true);
    expect(doc.activeElement).toBe(modalA.extraBtn);

    // 2. Activate switch to Modal B: skip focus restore on Modal A, unmount Modal A.
    // Removing Modal A drops document.activeElement to document.body (simulating lazy Suspense gap).
    skipA.current = true;
    cleanupA();
    modalA.dialog.remove();

    expect(doc.activeElement).toBe(doc.body);
    expect(returnFocusRef.current).toBe(previewBtn);

    // 3. Modal B (MonographReader) mounts later while document.activeElement is document.body
    const modalB = createModal('monograph reader');
    appShell.appendChild(modalB.dialog);

    const skipB = { current: false };
    const cleanupB = activateModalDialogSession({
      dialog: modalB.dialog as unknown as HTMLElement,
      dialogRef: { current: modalB.dialog as unknown as HTMLElement },
      initialFocusRef: { current: modalB.closeBtn as unknown as HTMLElement },
      onCloseRef: { current: () => {} },
      skipFocusRestoreRef: skipB,
      returnFocusRef,
    });

    expect(doc.activeElement).toBe(modalB.closeBtn);
    expect(studio.inert).toBe(true);

    // 4. Close Modal B with Escape -> restores focus directly to Preview 3-City <button>
    cleanupB();
    modalB.dialog.remove();

    expect(studio.inert).toBe(false);
    expect(returnFocusRef.current).toBeNull();
    expect(doc.activeElement).toBe(previewBtn);
    expect(doc.activeElement.tagName).toBe('BUTTON');
    expect(doc.activeElement).not.toBe(doc.body);
  });

  it('does not leak stale returnFocusRef when opening Read Chapter 1 Free directly afterwards', () => {
    const { doc, appShell, previewBtn, readChapter1Btn, createModal } = setupFakeDom();
    const returnFocusRef = { current: previewBtn as unknown as HTMLElement | null };

    // Direct open from Read Chapter 1 Free refreshes returnFocusRef synchronously
    readChapter1Btn.focus();
    returnFocusRef.current = captureModalReturnFocus();
    expect(returnFocusRef.current).toBe(readChapter1Btn);

    const modalB = createModal('monograph reader');
    appShell.appendChild(modalB.dialog);

    const cleanupB = activateModalDialogSession({
      dialog: modalB.dialog as unknown as HTMLElement,
      dialogRef: { current: modalB.dialog as unknown as HTMLElement },
      initialFocusRef: { current: modalB.closeBtn as unknown as HTMLElement },
      onCloseRef: { current: () => {} },
      skipFocusRestoreRef: { current: false },
      returnFocusRef,
    });

    expect(doc.activeElement).toBe(modalB.closeBtn);
    cleanupB();
    modalB.dialog.remove();

    expect(doc.activeElement).toBe(readChapter1Btn);
    expect(doc.activeElement).not.toBe(previewBtn);
    expect(returnFocusRef.current).toBeNull();
  });

  it('clears returnFocusRef when leaving MonographReader toward a non-useModalDialog flow (onRequestUnlock)', () => {
    const { doc, appShell, previewBtn, createModal } = setupFakeDom();
    const returnFocusRef = { current: null as HTMLElement | null };

    previewBtn.focus();
    returnFocusRef.current = captureModalReturnFocus();

    const modalB = createModal('monograph reader', 'unlock-cta');
    appShell.appendChild(modalB.dialog);
    const skipB = { current: false };
    const cleanupB = activateModalDialogSession({
      dialog: modalB.dialog as unknown as HTMLElement,
      dialogRef: { current: modalB.dialog as unknown as HTMLElement },
      initialFocusRef: { current: modalB.closeBtn as unknown as HTMLElement },
      onCloseRef: { current: () => {} },
      skipFocusRestoreRef: skipB,
      returnFocusRef,
    });

    // MonographReader.handleRequestVerifiedUnlock skips restore AND clears returnFocusRef
    skipB.current = true;
    returnFocusRef.current = null;
    cleanupB();
    modalB.dialog.remove();

    expect(returnFocusRef.current).toBeNull();
    expect(doc.activeElement).toBe(doc.body);

    // Later programmatic open from body must not resurrect previewBtn
    const modalC = createModal('monograph reader');
    appShell.appendChild(modalC.dialog);
    const cleanupC = activateModalDialogSession({
      dialog: modalC.dialog as unknown as HTMLElement,
      dialogRef: { current: modalC.dialog as unknown as HTMLElement },
      initialFocusRef: { current: modalC.closeBtn as unknown as HTMLElement },
      onCloseRef: { current: () => {} },
      skipFocusRestoreRef: { current: false },
      returnFocusRef,
    });
    cleanupC();
    modalC.dialog.remove();

    expect(doc.activeElement).toBe(doc.body);
    expect(returnFocusRef.current).toBeNull();
  });

  it('rejects body, documentElement, detached nodes, and elements inside modal dialogs', () => {
    const { doc, appShell, createModal } = setupFakeDom();

    doc.activeElement = doc.body;
    expect(captureModalReturnFocus()).toBeNull();
    expect(isValidModalReturnTarget(doc.body as unknown as HTMLElement)).toBe(false);
    expect(isValidModalReturnTarget(doc.documentElement as unknown as HTMLElement)).toBe(false);

    const detachedBtn = doc.createElement('button');
    expect(isValidModalReturnTarget(detachedBtn as unknown as HTMLElement)).toBe(false);

    const modalA = createModal('relocation dossier preview', 'inside-btn');
    appShell.appendChild(modalA.dialog);
    modalA.extraBtn!.focus();
    expect(captureModalReturnFocus()).toBeNull();
    expect(isValidModalReturnTarget(modalA.extraBtn as unknown as HTMLElement)).toBe(false);

    // Stale detached node in returnFocusRef is cleared instead of restored
    const returnFocusRef = { current: detachedBtn as unknown as HTMLElement | null };
    const cleanup = activateModalDialogSession({
      dialog: modalA.dialog as unknown as HTMLElement,
      dialogRef: { current: modalA.dialog as unknown as HTMLElement },
      initialFocusRef: { current: modalA.closeBtn as unknown as HTMLElement },
      onCloseRef: { current: () => {} },
      skipFocusRestoreRef: { current: false },
      returnFocusRef,
    });
    expect(returnFocusRef.current).toBeNull();
    cleanup();
    modalA.dialog.remove();
  });

  it('preserves handed-off launcher across React StrictMode double-mount cycle', () => {
    const { doc, appShell, previewBtn, createModal } = setupFakeDom();
    const returnFocusRef = { current: previewBtn as unknown as HTMLElement | null };

    // Simulate document.activeElement on body after Modal A unmounted during handoff
    doc.activeElement = doc.body;

    const modalB = createModal('monograph reader');
    appShell.appendChild(modalB.dialog);
    const skipB = { current: false };
    const opts = {
      dialog: modalB.dialog as unknown as HTMLElement,
      dialogRef: { current: modalB.dialog as unknown as HTMLElement },
      initialFocusRef: { current: modalB.closeBtn as unknown as HTMLElement },
      onCloseRef: { current: () => {} },
      skipFocusRestoreRef: skipB,
      returnFocusRef,
    };

    // StrictMode pass 1 mount -> immediate cleanup -> pass 2 mount
    const cleanupPass1 = activateModalDialogSession(opts);
    expect(doc.activeElement).toBe(modalB.closeBtn);
    cleanupPass1();
    expect(doc.activeElement).toBe(previewBtn);

    const cleanupPass2 = activateModalDialogSession(opts);
    expect(doc.activeElement).toBe(modalB.closeBtn);
    expect(returnFocusRef.current).toBe(previewBtn);

    // Real Escape close
    cleanupPass2();
    modalB.dialog.remove();

    expect(doc.activeElement).toBe(previewBtn);
    expect(returnFocusRef.current).toBeNull();
  });
});
