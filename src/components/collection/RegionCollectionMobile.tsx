'use client';

import { Layers, Maximize2, Minimize2, X } from 'lucide-react';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { RegionPickerList, type RegionPickerProps } from './RegionCollectionDesktop';
import { NonModalBottomSheet } from '@/components/ui/NonModalBottomSheet';
import { useSidePicker, type MobileSheetState } from '@/components/ui/sheet-snaps';

export type { MobileSheetState };

const nextState = { peek: 'half', half: 'expanded', expanded: 'peek' } as const;

export function RegionCollectionMobile({
  state, onStateChange, ...props
}: RegionPickerProps & {
  state: MobileSheetState;
  onStateChange: (state: MobileSheetState) => void;
}) {
  const { region, species, locale = 'en', onClose } = props;
  const copy = getUiCopy(locale).regionPreview;
  const name = resolveText(region.name, locale);
  const Icon = { peek: Layers, half: Maximize2, expanded: Minimize2 }[state];
  const action = { peek: copy.sheetExplore, half: copy.sheetFullView, expanded: copy.sheetPeek }[state];
  if (useSidePicker()) return null;

  return (
    <NonModalBottomSheet
      open
      earthPicker
      state={state}
      onStateChange={onStateChange}
      dismissible
      onClose={onClose}
      ariaLabel={`${name} ${copy.mobileSheetAriaSuffix}`}
      testId="region-collection-mobile"
    >
      <div data-sheet-handle className="shrink-0 cursor-grab touch-none px-3 py-2 select-none active:cursor-grabbing">
        <div className="mx-auto mb-1 h-1 w-11 rounded-full bg-[#78918a]" aria-hidden="true" />
        <div className="flex items-center gap-1">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold tracking-widest text-[#efc585] uppercase">
              {species.length} {copy.speciesCountSuffix}
            </p>
            <h2 className="font-display text-[22px] leading-none font-bold text-balance">{name}</h2>
          </div>
          <button
            type="button"
            onClick={() => onStateChange(nextState[state])}
            aria-label={`${action}. ${copy.switchSheetAriaPrefix} ${copy.sheetStateLabels[state]})`}
            title={action}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-full border border-[#78918a] px-2 text-xs font-semibold hover:bg-white/10 focus-visible:outline-[#efc585]"
            data-testid="mobile-sheet-toggle"
          >
            <Icon className="size-4 max-[359px]:hidden" aria-hidden="true" />
            {action}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeDrawerAria}
            className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10 focus-visible:outline-[#efc585]"
            data-testid="close-region-collection-mobile"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      {state !== 'peek' && <RegionPickerList {...props} layout={state} />}
    </NonModalBottomSheet>
  );
}
