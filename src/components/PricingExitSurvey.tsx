import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  CHECKOUT_CLICK_WINDOW_EVENT,
  EXIT_SURVEY_OPTIONS,
  createExitSurveyController,
  shouldTriggerMobileUpwardExit,
  type ExitSurveyReason,
  type PricingSku,
  type PricingSource,
  type PricingSurface,
} from '../lib/pricingMicroscope';

export interface PricingExitSurveyProps {
  surface: PricingSurface;
  path: string;
  source: PricingSource;
  sku?: PricingSku;
  disabled?: boolean;
  /** Keep clear of sticky checkout footer bars inside modal paywalls. */
  placement?: 'page' | 'modal';
  /** Optional inner scrollable element (e.g. UnlockModal body or MonographReader scroll container). */
  scrollContainerRef?: RefObject<HTMLElement | null>;
}

const EXIT_SURVEY_STYLES = `
.mys-exit-survey {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 1200;
  width: min(324px, calc(100vw - 32px));
  padding: 13px 14px 14px;
  border-radius: 12px;
  background: var(--bg-panel-solid, #0b1326);
  border: 1px solid var(--border-brass-strong, rgba(228, 194, 122, 0.46));
  box-shadow: 0 18px 42px rgba(2, 5, 14, 0.56), 0 0 0 1px rgba(244, 239, 228, 0.06);
  color: var(--ink-primary, #f4efe4);
  font-family: var(--font-sans, 'Hanken Grotesk', system-ui, -apple-system, sans-serif);
  animation: mysExitSlideUp 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.mys-exit-survey--modal {
  bottom: 128px;
}

@keyframes mysExitSlideUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.mys-exit-survey__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.mys-exit-survey__title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.38;
  color: var(--ink-primary, #f4efe4);
}

.mys-exit-survey__close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(228, 194, 122, 0.28);
  background: transparent;
  color: var(--ink-muted, rgba(244, 239, 228, 0.72));
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.mys-exit-survey__close:hover {
  border-color: var(--brass, #e4c27a);
  color: var(--ink-primary, #f4efe4);
}

.mys-exit-survey__close:focus-visible,
.mys-exit-survey__pill:focus-visible {
  outline: 2px solid var(--brass, #e4c27a);
  outline-offset: 2px;
}

.mys-exit-survey__pills {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mys-exit-survey__pill {
  width: 100%;
  text-align: left;
  padding: 8px 11px;
  min-height: 36px;
  border-radius: 999px;
  border: 1px solid rgba(228, 194, 122, 0.26);
  background: rgba(244, 239, 228, 0.04);
  color: var(--ink-primary, #f4efe4);
  font-size: 12.2px;
  font-weight: 500;
  line-height: 1.3;
  cursor: pointer;
  transition: border-color 150ms ease, background-color 150ms ease, color 150ms ease;
}

.mys-exit-survey__pill:hover {
  border-color: var(--brass, #e4c27a);
  background: rgba(228, 194, 122, 0.14);
}

.mys-exit-survey__thanks {
  margin: 2px 0 0;
  font-size: 12.8px;
  font-weight: 500;
  color: var(--brass, #e4c27a);
}

@media (max-width: 600px) {
  .mys-exit-survey {
    right: 12px;
    bottom: 12px;
    width: min(312px, calc(100vw - 24px));
  }

  .mys-exit-survey--modal {
    bottom: 146px;
  }
}

@media print {
  .mys-exit-survey {
    display: none !important;
  }
}
`;

export function PricingExitSurvey({
  surface,
  path,
  source,
  sku,
  disabled = false,
  placement = 'page',
  scrollContainerRef,
}: PricingExitSurveyProps) {
  const controllerRef = useRef<ReturnType<typeof createExitSurveyController> | null>(null);
  const mountedAtRef = useRef<number>(0);
  const hideTimerRef = useRef<number | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    controllerRef.current?.setSku(sku);
  }, [sku]);

  useEffect(() => {
    mountedAtRef.current = Date.now();
    controllerRef.current = createExitSurveyController({
      path,
      surface,
      source,
      sku,
    });
    const controller = controllerRef.current;

    const onCheckoutClick = () => {
      controller.markCheckoutClicked();
      setOpen(false);
    };

    window.addEventListener(CHECKOUT_CLICK_WINDOW_EVENT, onCheckoutClick);
    if (disabled) {
      setOpen(false);
      return () => {
        window.removeEventListener(CHECKOUT_CLICK_WINDOW_EVENT, onCheckoutClick);
        window.clearTimeout(hideTimerRef.current);
      };
    }

    const trigger = () => {
      const elapsed = Date.now() - mountedAtRef.current;
      if (controller.tryTrigger(elapsed)) {
        setOpen(true);
      }
    };

    const onMouseOut = (event: MouseEvent) => {
      if (!event.relatedTarget && event.clientY <= 12) trigger();
    };

    const onMouseLeave = (event: MouseEvent) => {
      if (event.clientY <= 12) trigger();
    };

    const attachScrollWatcher = (target: Window | HTMLElement) => {
      const readY = () => (target === window ? window.scrollY || 0 : (target as HTMLElement).scrollTop || 0);
      let maxScrollY = readY();
      let lastScrollY = maxScrollY;
      let upwardBurstPx = 0;

      const onScroll = () => {
        const currentScrollY = readY();
        if (currentScrollY > maxScrollY) maxScrollY = currentScrollY;
        if (currentScrollY < lastScrollY) {
          upwardBurstPx += lastScrollY - currentScrollY;
          if (shouldTriggerMobileUpwardExit({ maxScrollY, currentScrollY, upwardBurstPx })) {
            trigger();
          }
        } else if (currentScrollY > lastScrollY) {
          upwardBurstPx = 0;
        }
        lastScrollY = currentScrollY;
      };

      target.addEventListener('scroll', onScroll, { passive: true });
      return () => target.removeEventListener('scroll', onScroll);
    };

    document.addEventListener('mouseout', onMouseOut);
    document.addEventListener('mouseleave', onMouseLeave);
    const detachWindowScroll = attachScrollWatcher(window);
    const scrollEl = scrollContainerRef?.current;
    const detachContainerScroll = scrollEl ? attachScrollWatcher(scrollEl) : undefined;

    return () => {
      window.removeEventListener(CHECKOUT_CLICK_WINDOW_EVENT, onCheckoutClick);
      document.removeEventListener('mouseout', onMouseOut);
      document.removeEventListener('mouseleave', onMouseLeave);
      detachWindowScroll();
      detachContainerScroll?.();
      window.clearTimeout(hideTimerRef.current);
    };
  }, [disabled, path, scrollContainerRef, source, surface]);

  if (!open || disabled) return null;

  const handleDismiss = () => {
    window.clearTimeout(hideTimerRef.current);
    controllerRef.current?.dismiss();
    setOpen(false);
  };

  const handlePick = (reason: ExitSurveyReason) => {
    const ok = controllerRef.current?.submit(reason);
    if (!ok) return;
    setSubmitted(true);
    hideTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 1500);
  };

  return (
    <aside
      className={`mys-exit-survey no-print${placement === 'modal' ? ' mys-exit-survey--modal' : ''}`}
      role="region"
      aria-label="Quick 1-tap question"
      data-pricing-exit-survey="open"
    >
      <style>{EXIT_SURVEY_STYLES}</style>
      <div className="mys-exit-survey__head">
        <p className="mys-exit-survey__title">Quick 1-tap question: What held you back?</p>
        <button
          type="button"
          className="mys-exit-survey__close"
          aria-label="Dismiss question"
          onClick={handleDismiss}
        >
          ×
        </button>
      </div>
      {submitted ? (
        <p className="mys-exit-survey__thanks" role="status">
          Thanks — noted!
        </p>
      ) : (
        <div className="mys-exit-survey__pills">
          {EXIT_SURVEY_OPTIONS.map((opt) => (
            <button
              key={opt.reason}
              type="button"
              className="mys-exit-survey__pill"
              data-exit-reason={opt.reason}
              onClick={() => handlePick(opt.reason)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}

export default PricingExitSurvey;
