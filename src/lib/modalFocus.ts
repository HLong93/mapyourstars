const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  'iframe',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

const SKIP_ISOLATION_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'LINK',
  'META',
  'TEMPLATE',
  'NOSCRIPT',
]);

function isInsideClosedDetails(el: HTMLElement, stopAt: HTMLElement): boolean {
  let current: HTMLElement | null = el;
  while (current && current !== stopAt) {
    const parent: HTMLElement | null = current.parentElement;
    if (parent && parent.tagName === 'DETAILS' && !parent.hasAttribute('open')) {
      const isDirectSummary =
        current.tagName === 'SUMMARY' &&
        Array.from(parent.children).find((child) => child.tagName === 'SUMMARY') === current;
      if (!isDirectSummary) return true;
    }
    current = parent;
  }
  return false;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  const checkLayoutRects =
    typeof container.getClientRects === 'function' && container.getClientRects().length > 0;

  return candidates.filter((el) => {
    if (el.hasAttribute('disabled') || (el as HTMLButtonElement).disabled) return false;
    if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') return false;
    if (el.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
    if (isInsideClosedDetails(el, container)) return false;

    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
    }
    if (checkLayoutRects && typeof el.getClientRects === 'function' && el.getClientRects().length === 0) {
      return false;
    }
    return true;
  });
}

export interface FocusContainer<T> {
  contains(node: T | null): boolean;
}

/**
 * Pure bidirectional Tab wrap helper.
 * Returns the element to focus (caller should preventDefault + focus it),
 * or `null` to let the browser handle native movement inside the dialog.
 */
export function computeNextFocusTarget<T>(
  focusables: readonly T[],
  activeElement: T | null,
  container: T & Partial<FocusContainer<T>>,
  shiftKey: boolean,
): T | null {
  if (focusables.length === 0) {
    return container;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const activeInside =
    activeElement != null &&
    (activeElement === container ||
      (typeof container.contains === 'function'
        ? container.contains(activeElement)
        : focusables.includes(activeElement)));

  if (shiftKey) {
    if (!activeInside || activeElement === first || activeElement === container) {
      return last;
    }
    return null;
  }

  if (!activeInside || activeElement === last) {
    return first;
  }
  return null;
}

interface SavedSiblingState {
  element: HTMLElement;
  hadInert: boolean;
  prevAriaHidden: string | null;
}

/**
 * Isolates all background siblings along the dialog's ancestor chain up to `document.body`
 * with both `inert` and `aria-hidden="true"`, and locks body scroll.
 * Returns an idempotent restore callback that reinstates every element's exact prior state.
 */
export function isolateModalBackground(dialog: HTMLElement): () => void {
  if (typeof document === 'undefined') return () => {};

  const saved: SavedSiblingState[] = [];
  let node: HTMLElement | null = dialog;

  while (node && node !== document.body && node !== document.documentElement) {
    const parent: HTMLElement | null = node.parentElement;
    if (!parent) break;
    for (const child of Array.from(parent.children)) {
      if (child === node) continue;
      if (!(child instanceof HTMLElement)) continue;
      if (SKIP_ISOLATION_TAGS.has(child.tagName)) continue;
      saved.push({
        element: child,
        hadInert: Boolean(child.inert),
        prevAriaHidden: child.getAttribute('aria-hidden'),
      });
      child.inert = true;
      child.setAttribute('aria-hidden', 'true');
    }
    node = parent;
  }

  const prevBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';

  let restored = false;
  return () => {
    if (restored) return;
    restored = true;
    for (const item of saved) {
      item.element.inert = item.hadInert;
      if (item.prevAriaHidden === null) {
        item.element.removeAttribute('aria-hidden');
      } else {
        item.element.setAttribute('aria-hidden', item.prevAriaHidden);
      }
    }
    document.body.style.overflow = prevBodyOverflow;
  };
}
