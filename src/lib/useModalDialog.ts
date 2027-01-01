import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import {
  computeNextFocusTarget,
  getFocusableElements,
  isolateModalBackground,
} from './modalFocus';

export interface UseModalDialogOptions {
  open: boolean;
  dialogRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  skipFocusRestoreRef?: MutableRefObject<boolean>;
}

/**
 * Seek-safe, transition-only modal dialog focus & background isolation hook.
 *
 * Guarantees:
 * - Initial focus and launcher focus restoration happen ONLY on true open/close transitions
 *   (changing `onClose`, switching lenses, or async content updates never steal focus).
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
}: UseModalDialogOptions): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (skipFocusRestoreRef) {
      skipFocusRestoreRef.current = false;
    }

    const activeBeforeOpen =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previouslyFocused =
      activeBeforeOpen && !dialog.contains(activeBeforeOpen) ? activeBeforeOpen : null;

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
      if (
        !skipFocusRestoreRef?.current &&
        previouslyFocused &&
        previouslyFocused.isConnected &&
        !previouslyFocused.closest('[inert]')
      ) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open, dialogRef, initialFocusRef, skipFocusRestoreRef]);
}
