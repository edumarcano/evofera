import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { resolveText } from '@/content/locales/en';
import { illustrationCopy } from '@/content/locales/illustrations';
import { ArtworkCredits } from '@/components/ui/ArtworkCredits';
import { MediaOriginBadge } from '@/components/ui/EvidenceBadge';
import type { LocaleCode, MediaAssetRecord } from '@/lib/schemas/science';

interface Props {
  asset: MediaAssetRecord;
  locale: LocaleCode;
  silhouette?: MediaAssetRecord;
}

export function StoryArtwork({ asset, locale, silhouette }: Props) {
  const [showOriginal, setShowOriginal] = useState(false);
  const source = asset.paleoartSource;
  const original = showOriginal && source;
  const image = original || asset;
  const copy = illustrationCopy[locale];

  return (
    <figure className="min-w-0 bg-[#061415]">
      <img
        key={image.src}
        src={image.src}
        alt={resolveText(image.alt, locale)}
        className={`aspect-video w-full object-contain ${original ? 'bg-white p-2' : ''}`}
      />
      <figcaption className="flex items-center justify-between gap-x-2 px-3 py-1 text-xs">
        <div aria-live="polite" aria-atomic="true" className="flex min-w-0 flex-1 flex-col items-start gap-1 py-1 text-[11px] sm:text-xs [&_[data-media-origin]]:bg-transparent [&_[data-media-origin]]:p-0">
          {original ? <span className="text-[11px] text-[#f5dfb2]">{copy.original}</span> : <MediaOriginBadge asset={asset} locale={locale} />}
          {source && (
            <span className="text-[#cfe1de]">
              {!original && <>{copy.originalLicense} · </>}{source.artist}
            </span>
          )}
        </div>
        {silhouette && (
          <img src={silhouette.src} alt={resolveText(silhouette.alt, locale)}
            title={resolveText(silhouette.legalRights.attributionText, locale)}
            className="h-5 max-w-9 sm:max-w-14 brightness-0 invert" />
        )}
        {source && (
          <button type="button" onClick={() => setShowOriginal(!showOriginal)}
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-[#f5dfb2] underline underline-offset-4 hover:text-white">
            <ArrowLeftRight size={15} aria-hidden="true" />
            {original ? copy.scene : copy.view}
          </button>
        )}
      </figcaption>
    </figure>
  );
}

export function BehindIllustration({ asset, locale }: Props) {
  const source = asset.paleoartSource;
  if (!source) return null;
  const copy = illustrationCopy[locale];
  return (
    <section className="order-3 border-t border-[#275653]/20 px-5 py-6 sm:px-10" aria-labelledby="illustration-title">
      <h2 id="illustration-title" className="font-display text-2xl font-semibold">{copy.heading}</h2>
      <div className="mt-3 grid items-start gap-5 md:grid-cols-[38%_1fr]">
        <figure>
          <img className="max-h-60 w-full rounded-lg bg-white p-3 object-contain"
            src={source.src} alt={resolveText(source.alt, locale)} />
          <figcaption className="mt-2 text-sm text-[#275653]">{copy.original} · <strong>{source.artist}</strong></figcaption>
        </figure>
        <div className="min-w-0">
          <p className="font-semibold text-[#76531f]">{copy.changes}</p>
          <p className="mt-1 leading-relaxed">{resolveText(asset.caption ?? asset.alt, locale)}</p>
          <details className="mt-2 text-sm leading-relaxed text-[#275653]">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">{copy.credits}</summary>
            <ArtworkCredits asset={asset} locale={locale} />
            <a className="inline-flex min-h-11 items-center underline" href="https://github.com/edumarcano/evofera/issues/new">{copy.concerns}</a>
          </details>
        </div>
      </div>
    </section>
  );
}
