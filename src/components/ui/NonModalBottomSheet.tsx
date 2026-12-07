'use client';

import { useRef, type PointerEvent, type ReactNode } from 'react';
import { sheetHeightClass, type MobileSheetState } from '@/components/ui/sheet-snaps';

const SWIPE_THRESHOLD_PX = 32;

/**
 * Truly non-modal 3-state mobile bottom sheet (`Peek -> Half -> Expanded`) that preserves
 * interactive access to the map canvas behind it and never locks keyboard/screen-reader focus
 * away from top-bar controls, SearchDialog, or ProvenanceModal.
 */
export function NonModalBottomSheet({
  open,
  state,
  onStateChange,
  dismissible = false,
  onClose,
  ariaLabel,
  testId,
  children,
}: {
  open: boolean;
  state: MobileSheetState;
  onStateChange: (next: MobileSheetState) => void;
  dismissible?: boolean;
  onClose?: () => void;
  ariaLabel: string;
  testId: string;
  children: ReactNode;
}) {
  const dragStartYRef = useRef<number | null>(null);

  if (!open) return null;

  const handlePointerDown = (e: PointerEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'button, a, input, select, textarea, [data-sheet-no-drag], [data-vaul-no-drag]'
      )
    ) {
      dragStartYRef.current = null;
      return;
    }
    dragStartYRef.current = e.clientY;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic PointerEvents without active pointerId can omit pointer capture cleanly
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic PointerEvents without active capture
    }
    const startY = dragStartYRef.current;
    dragStartYRef.current = null;
    if (startY === null) return;

    const deltaY = e.clientY - startY;
    if (deltaY <= -SWIPE_THRESHOLD_PX) {
      if (state === 'peek') onStateChange('half');
      else if (state === 'half') onStateChange('expanded');
    } else if (deltaY >= SWIPE_THRESHOLD_PX) {
      if (state === 'expanded') onStateChange('half');
      else if (state === 'half') onStateChange('peek');
      else if (dismissible && onClose) onClose();
    }
  };

  return (
    <section
      role="region"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragStartYRef.current = null;
      }}
      className={`fixed inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden rounded-t-2xl border-t border-[#275653] bg-[#0e2d2e]/97 text-[#F5F1E9] shadow-2xl backdrop-blur-md transition-[height] duration-200 ease-out md:hidden ${sheetHeightClass(state)}`}
      data-testid={testId}
      data-sheet-state={state}
    >
      {children}
    </section>
  );
}
