'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Earth, Info, MapPinned, Minus, Plus } from 'lucide-react';
import { directoryCopy } from '@/content/locales/directories';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { CONTENT_REGISTRY, getSpeciesForRegion } from '@/content/registry';
import type { AncientRegionRecord, PaleoSnapshotRecord } from '@/lib/schemas/science';
import { buildExploreUrl } from '@/lib/state/explore-url';
import { invitationSilhouette } from './ProvenanceModal';
import { TimelineBar } from './TimelineBar';

interface EarthControlsProps {
  snapshot: PaleoSnapshotRecord;
  regions: AncientRegionRecord[];
  locale: LocaleCode;
  selectedRegion?: AncientRegionRecord | null;
  selectRegion: (slug: string, opener?: string) => void;
  adjustZoom: (delta: number) => void;
  onWorld: () => void;
  onSources: () => void;
  onEpoch: (ma: number) => void;
}

const invitationStyle = 'flex min-h-14 w-full max-w-[640px] items-center gap-2 rounded-xl bg-[#123839] px-3 py-2 text-left text-(--evo-paper) inset-ring inset-ring-[#977c50] hover:bg-[#1c4949] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#efc585] md:gap-3 lg:gap-4 lg:px-4 lg:py-3';
const toolStyle = 'min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold hover:bg-white/10 hover:text-[#efc585] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#efc585]';

function RegionInvitation({ region, locale, selectRegion }: {
  region: AncientRegionRecord;
  locale: LocaleCode;
  selectRegion: EarthControlsProps['selectRegion'];
}) {
  const [failed, setFailed] = useState(false);
  const species = getSpeciesForRegion(region.slug);
  const silhouette = invitationSilhouette(species);
  const opener = region.slug === 'western-north-america' ? 'explore-laramidia-pill' : 'explore-region-pill';
  const count = resolveText(species.length === 1 ? directoryCopy.dinosaur : directoryCopy.dinosaurs, locale);
  const format = new Intl.NumberFormat(locale);
  const range = region.ageRangeMa.map((age) => format.format(age)).join('–');
  const copy = getUiCopy(locale);

  return (
    <button
      type="button"
      onClick={() => selectRegion(region.slug, opener)}
      className={invitationStyle}
      data-testid={opener}
    >
      {silhouette && !failed ? (
        <img
          src={silhouette.src}
          alt=""
          title={resolveText(silhouette.legalRights.attributionText, locale)}
          className="h-12 w-[20%] max-w-28 shrink-0 object-contain opacity-85 brightness-0 invert-[96%] sepia-[10%] lg:h-16"
          onError={() => setFailed(true)}
        />
      ) : (
        <MapPinned aria-hidden="true" className="size-8 shrink-0 text-[#bfd6ce] lg:size-11" />
      )}
      <span>
        <span className="block text-[11px] font-semibold text-[#efc585] lg:text-xs">
          {copy.map.fossilDates.replace('{range}', range)}
        </span>
        <strong className="font-display block text-xl leading-[1.08] tracking-tight lg:text-2xl xl:text-[28px]">
          <span className="sr-only">{copy.regionPreview.selectRegionAction} </span>
          {resolveText(region.name, locale)}
        </strong>
        <span className="block text-xs text-[#bfd6ce] lg:text-sm">{count.replace('{count}', String(species.length))}</span>
      </span>
      <span className="ml-auto grid size-9 shrink-0 place-items-center rounded-full bg-[#214b48] text-[#efc585] inset-ring inset-ring-[#987e52] lg:size-11">
        <ArrowRight aria-hidden="true" className="size-5" />
      </span>
    </button>
  );
}

export function EarthControls({
  snapshot, regions, locale, selectedRegion, selectRegion, adjustZoom, onWorld, onSources, onEpoch,
}: EarthControlsProps) {
  const copy = getUiCopy(locale);
  const invite = !selectedRegion && regions.length > 0;

  return (
    <>
      <div
        data-earth-tools
        className={`pointer-events-none fixed top-[calc(var(--header-height)+8px)] left-2 z-10 flex justify-between text-[#d6e7df] md:left-3 ${
          selectedRegion ? 'right-2 md:right-[calc(min(380px,45vw)+24px)] [@media(min-width:568px)_and_(max-height:480px)]:right-[calc(min(380px,45vw)+24px)]' : 'right-2 md:right-3'
        }`}
      >
        {['open-provenance-btn-mobile', 'open-provenance-btn'].map((id, index) => (
          <button
            type="button"
            key={id}
            onClick={onSources}
            aria-haspopup="dialog"
            aria-label={`PALEOMAP · ${copy.map.sources}`}
            title={copy.map.sources}
            data-testid={id}
            className={`${toolStyle} pointer-events-auto bg-[#082426]/95 px-2 text-[#c2d6d0] ${index === 0 ? 'inline-flex lg:hidden' : 'hidden lg:inline-flex'}`}
          >
            <Info aria-hidden="true" className="size-4" />
            PALEOMAP
            <span className="hidden lg:inline">· {copy.header.compactSources}</span>
          </button>
        ))}
        <div className="pointer-events-auto flex rounded-lg bg-[#082426]/95">
          <button type="button" onClick={onWorld} title={copy.controls.resetView} className={`${toolStyle} inline-flex px-2`} data-testid="reset-view-btn">
            <Earth aria-hidden="true" className="size-[18px]" />
            {copy.map.world}
          </button>
          <button type="button" onClick={() => adjustZoom(-0.8)} aria-label={copy.controls.zoomOut} className={`${toolStyle} inline-flex`} data-testid="zoom-out-btn">
            <Minus aria-hidden="true" className="size-5" />
          </button>
          <button type="button" onClick={() => adjustZoom(0.8)} aria-label={copy.controls.zoomIn} className={`${toolStyle} inline-flex`} data-testid="zoom-in-btn">
            <Plus aria-hidden="true" className="size-5" />
          </button>
        </div>
      </div>
      <div data-earth-dock className="fixed inset-x-0 bottom-0 z-10 bg-[#071e21] px-2 py-1 md:px-4">
        <div className={`mx-auto grid max-w-[1360px] items-center justify-items-center gap-2 ${
          invite ? 'pt-1 md:grid-cols-[1.1fr_1fr] md:gap-5 md:py-2 [@media(min-width:568px)_and_(max-height:480px)]:grid-cols-2' : ''
        }`}>
          {invite && (regions.length === 1 ? (
            <RegionInvitation key={regions[0].slug} region={regions[0]} locale={locale} selectRegion={selectRegion} />
          ) : (
            <Link href={buildExploreUrl('/regions', { locale })} className={invitationStyle}>
              <MapPinned aria-hidden="true" />
              {resolveText(directoryCopy.regions, locale)}
              <ArrowRight aria-hidden="true" className="ml-auto" />
            </Link>
          ))}
          <TimelineBar snapshots={CONTENT_REGISTRY.snapshots} activeMa={snapshot.plateModelAgeMa} locale={locale} onSelectEpoch={onEpoch} />
        </div>
      </div>
    </>
  );
}
