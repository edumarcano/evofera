'use client';

import type { LocaleCode, PaleoSnapshotRecord } from '@/lib/schemas/science';
import { getUiCopy } from '@/content/locales/en';

export function TimelineBar({
  snapshots,
  activeMa,
  onSelectEpoch,
  locale = 'en',
}: {
  snapshots: PaleoSnapshotRecord[];
  activeMa: number;
  onSelectEpoch: (ma: number) => void;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);
  const ordered = [...snapshots].sort((a, b) => b.plateModelAgeMa - a.plateModelAgeMa);

  return (
    <nav
      aria-label={copy.timeline.ariaLabel}
      className="relative mx-auto grid w-full max-w-[740px] auto-cols-fr grid-flow-col"
      data-testid="timeline-bar"
    >
      {ordered.map((snap, index) => {
        const age = snap.plateModelAgeMa;
        const active = age === activeMa;
        return (
          <button
            key={snap.id}
            type="button"
            onClick={() => onSelectEpoch(age)}
            aria-pressed={active}
            className="group relative flex min-h-14 flex-col items-center justify-center rounded-lg text-[#c2d6d0] hover:text-[#efc585] focus-visible:outline-2 focus-visible:outline-[#efc585] aria-pressed:text-[#efc585] md:min-h-16"
            data-testid={`timeline-epoch-${age}`}
          >
            {index > 0 && (
              <span aria-hidden="true" className="absolute top-[9px] right-1/2 h-px w-full bg-[#87a89e]/50 md:top-[11px]" />
            )}
            <span
              aria-hidden="true"
              className="absolute top-[5px] z-10 size-[9px] rounded-full border border-[#a5c7bc] bg-[#071e21] ring-3 ring-[#071e21] group-hover:bg-[#efc585] group-aria-pressed:border-[#efc585] group-aria-pressed:bg-[#efc585] group-aria-pressed:outline group-aria-pressed:outline-offset-3 group-aria-pressed:outline-[#efc585] md:top-[7px]"
            />
            <b className="font-display mt-4 text-[19px] leading-[1.1] font-semibold md:text-[23px]">{age} Ma</b>
            <span className="text-[11px] leading-tight max-[350px]:text-[10px] sm:text-xs lg:text-sm">
              {copy.timeline.epochShortLabels[age]}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
