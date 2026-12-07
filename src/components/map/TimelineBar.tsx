'use client';

import type { LocaleCode, PaleoSnapshotRecord } from '@/lib/schemas/science';
import { getUiCopy } from '@/content/locales/en';

export function TimelineBar({
  snapshots,
  activeMa,
  onSelectEpoch,
  hiddenOnMobile = false,
  locale = 'en',
}: {
  snapshots: PaleoSnapshotRecord[];
  activeMa: number;
  onSelectEpoch: (ma: number) => void;
  hiddenOnMobile?: boolean;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);
  // Always display chronologically oldest -> youngest (230 Ma -> 150 Ma -> 70 Ma)
  const ordered = [...snapshots].sort((a, b) => b.plateModelAgeMa - a.plateModelAgeMa);

  return (
    <nav
      aria-label={copy.timeline.ariaLabel}
      className={`pointer-events-auto fixed bottom-3 left-1/2 z-10 -translate-x-1/2 items-center gap-1 rounded-full border border-[#275653]/90 bg-[#0d2829]/92 p-1.5 shadow-xl backdrop-blur-md md:bottom-4 md:left-4 md:translate-x-0 ${
        hiddenOnMobile ? 'hidden md:flex' : 'flex'
      }`}
      data-testid="timeline-bar"
    >
      {ordered.map((snap) => {
        const isActive = snap.plateModelAgeMa === activeMa;
        const shortLabel = copy.timeline.epochShortLabels[snap.plateModelAgeMa];
        return (
          <button
            key={snap.id}
            type="button"
            onClick={() => onSelectEpoch(snap.plateModelAgeMa)}
            aria-pressed={isActive}
            className={`flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] sm:px-3.5 ${
              isActive
                ? 'border-[#B58C4F] bg-[#113536] text-[#F5F1E9]'
                : 'border-transparent text-[#c7dedb] hover:border-[#275653] hover:text-[#F5F1E9]'
            }`}
            data-testid={`timeline-epoch-${snap.plateModelAgeMa}`}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                isActive ? 'bg-[#B58C4F]' : 'bg-[#275653]'
              }`}
              aria-hidden="true"
            />
            <span>{snap.plateModelAgeMa} Ma</span>
            {shortLabel && (
              <span className="hidden text-[11px] font-normal text-[#b8d4d1] lg:inline">
                · {shortLabel}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
