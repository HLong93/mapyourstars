import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import {
  computeNextFocusTarget,
  getFocusableElements,
  isolateModalBackground,
} from './modalFocus';

const MODAL_DIALOG_SELECTOR = '[role="dialog"][aria-modal="true"]';

export interface UseModalDialogOptions {
  open: boolean;
  dialogRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  skipFocusRestoreRef?: MutableRefObject<boolean>;
  returnFocusRef?: MutableRefObject<HTMLElement | null>;
}

/**
 * Validates that an element is a live, non-body page trigger outside any active modal dialog.
 */
export function isValidModalReturnTarget(
  el: HTMLElement | null | undefined,
  dialog?: HTMLElement | null,
): el is HTMLElement {
  if (!el || typeof document === 'undefined') return false;
  if (!el.isConnected) return false;
  if (el === document.body || el === document.documentElement) return false;
  if (dialog && dialog.contains(el)) return false;
  if (el.closest(MODAL_DIALOG_SELECTOR)) return false;
  return true;
}

/**
 * Synchronously captures the currently focused page trigger before opening a lazy/Suspense modal.
 */
export function captureModalReturnFocus(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  return isValidModalReturnTarget(active) ? active : null;
}

export interface ModalDialogSessionOptions {
  dialog: HTMLElement;
  dialogRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  onCloseRef: MutableRefObject<() => void>;
  skipFocusRestoreRef?: MutableRefObject<boolean>;
  returnFocusRef?: MutableRefObject<HTMLElement | null>;
}

/**
 * Imperative modal dialog session used by `useModalDialog`.
 * Exported so cross-modal return-focus handoff can be unit-tested directly.
 */
export function activateModalDialogSession({
  dialog,
  dialogRef,
  initialFocusRef,
  onCloseRef,
  skipFocusRestoreRef,
  returnFocusRef,
}: ModalDialogSessionOptions): () => void {
  if (skipFocusRestoreRef) {
    skipFocusRestoreRef.current = false;
  }

  let previouslyFocused: HTMLElement | null = null;
  const inheritedTarget = returnFocusRef?.current;

  if (isValidModalReturnTarget(inheritedTarget, dialog)) {
    previouslyFocused = inheritedTarget;
  } else {
    const activeBeforeOpen =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (isValidModalReturnTarget(activeBeforeOpen, dialog)) {
      previouslyFocused = activeBeforeOpen;
      if (returnFocusRef) {
        returnFocusRef.current = activeBeforeOpen;
      }
    } else if (returnFocusRef) {
      returnFocusRef.current = null;
    }
  }

  const restoreBackground = isolateModalBackground(dialog);

  const initialTarget =
    initialFocusRef?.current ?? getFocusableElements(dialog)[0] ?? dialog;
  initialTarget.focus({ preventScroll: true });

  const onKeyDown = (e: KeyboardEvent) => {
    const activeDialog = dialogRef.current;
    if (!activeDialog) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
      return;
    }

    if (e.key !== 'Tab') return;

    const focusables = getFocusableElements(activeDialog);
    const activeEl =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const nextTarget = computeNextFocusTarget<HTMLElement>(
      focusables,
      activeEl,
      activeDialog,
      e.shiftKey,
    );
    if (nextTarget) {
      e.preventDefault();
      nextTarget.focus({ preventScroll: true });
    }
  };

  const onFocusIn = (e: FocusEvent) => {
    const activeDialog = dialogRef.current;
    if (!activeDialog) return;
    const target = e.target as Node | null;
    if (target && !activeDialog.contains(target)) {
      const focusables = getFocusableElements(activeDialog);
      (focusables[0] ?? activeDialog).focus({ preventScroll: true });
    }
  };

  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('focusin', onFocusIn, true);

  return () => {
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('focusin', onFocusIn, true);
    restoreBackground();
    if (skipFocusRestoreRef?.current) {
      // Preserve `returnFocusRef.current` so a successor modal (including across lazy <Suspense>)
      // inherits the original page trigger instead of capturing `document.body`.
      return;
    }
    if (returnFocusRef) {
      returnFocusRef.current = null;
    }
    if (
      previouslyFocused &&
      previouslyFocused.isConnected &&
      !previouslyFocused.closest('[inert]')
    ) {
      previouslyFocused.focus({ preventScroll: true });
    }
  };
}

/**
 * Seek-safe, transition-only modal dialog focus & background isolation hook.
 *
 * Guarantees:
 * - Initial focus and launcher focus restoration happen ONLY on true open/close transitions
 *   (changing `onClose`, switching lenses, or async content updates never steal focus).
 * - Optional shared `returnFocusRef` hands off the originating page trigger across modal-to-modal
 *   transitions (including lazy `<Suspense>` mounts) without ever falling back to `document.body`.
 * - Dynamic bidirectional Tab / Shift+Tab focus loop over currently visible focusables.
 * - Capture-phase Escape closes ONLY the active dialog without leaking to background layers.
 * - Ancestor-sibling `inert` + `aria-hidden="true"` + body scroll lock isolates background
 *   keyboard, mouse, and touch interactions, and lifts cleanly BEFORE restoring focus.
 */
export function useModalDialog({
  open,
  dialogRef,
  initialFocusRef,
  onClose,
  skipFocusRestoreRef,
  returnFocusRef,
}: UseModalDialogOptions): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    return activateModalDialogSession({
      dialog,
      dialogRef,
      initialFocusRef,
      onCloseRef,
      skipFocusRestoreRef,
      returnFocusRef,
    });
  }, [open, dialogRef, initialFocusRef, skipFocusRestoreRef, returnFocusRef]);
}
