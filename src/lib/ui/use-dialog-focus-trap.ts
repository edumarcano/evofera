'use client';

import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function isElementVisible(el: HTMLElement): boolean {
  if (el.hasAttribute('disabled')) return false;
  if (el.closest('[hidden], [aria-hidden="true"]')) return false;
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
  }
  return true;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    isElementVisible
  );
}

export interface UseDialogFocusTrapOptions {
  open: boolean;
  onClose: () => void;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  onAfterClose?: () => void;
}

/**
 * Traps keyboard focus inside an open modal dialog, handles Escape dismissal,
 * and restores focus to the triggering element when the dialog closes.
 */
export function useDialogFocusTrap({
  open,
  onClose,
  containerRef,
  initialFocusRef,
  onAfterClose,
}: UseDialogFocusTrapOptions): void {
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const onAfterCloseRef = useRef(onAfterClose);
  onCloseRef.current = onClose;
  onAfterCloseRef.current = onAfterClose;

  useEffect(() => {
    if (open) {
      if (!wasOpenRef.current) {
        previouslyFocusedRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      wasOpenRef.current = true;

      const container = containerRef.current;
      const preferred = initialFocusRef?.current;
      if (preferred && preferred.isConnected) {
        preferred.focus();
      } else if (container) {
        const focusables = getFocusableElements(container);
        if (focusables.length > 0) {
          focusables[0].focus();
        } else {
          container.focus();
        }
      }

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onCloseRef.current();
          return;
        }
        if (e.key !== 'Tab') return;

        const currentContainer = containerRef.current;
        if (!currentContainer) return;

        const focusables = getFocusableElements(currentContainer);
        if (focusables.length === 0) {
          e.preventDefault();
          currentContainer.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;

        if (e.shiftKey) {
          if (!active || !currentContainer.contains(active) || active === first) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || !currentContainer.contains(active) || active === last) {
          e.preventDefault();
          first.focus();
        }
      };

      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      onAfterCloseRef.current?.();
      const previous = previouslyFocusedRef.current;
      previouslyFocusedRef.current = null;
      if (previous && previous.isConnected) {
        previous.focus();
      }
    }
    return undefined;
  }, [open, containerRef, initialFocusRef]);
}
