'use client';

import { useId, useState } from 'react';
import { Check } from 'lucide-react';
import { ArtworkCredits } from '@/components/ui/ArtworkCredits';
import { resolveText } from '@/content/locales/en';
import { REFERENCE_OBJECTS } from '@/content/reference-objects';
import { getMediaById, type ContentRegistry } from '@/content/registry';
import { profiles, scaleCopy } from '@/content/species-scale';
import type { LocaleCode, SpeciesCollectionSummary } from '@/lib/schemas/science';

interface Props {
  animals: readonly SpeciesCollectionSummary[];
  locale: LocaleCode;
  registry: ContentRegistry;
}

const colors = ['#103d3d', '#98541e'];
const personHeight = REFERENCE_OBJECTS.adult_human.heightM;
const toggle = 'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653]/40 px-3 text-sm aria-pressed:bg-[#e6e6db]';

export function SpeciesScale({ animals, locale, registry }: Props) {
  const [person, setPerson] = useState(true);
  const [overlay, setOverlay] = useState(false);
  const [failed, setFailed] = useState<string>();
  const id = useId().replace(/:/g, '');
  const copy = scaleCopy[locale];
  const pair = animals.length === 2;
  const rows = animals.flatMap(animal => {
    const profile = profiles[animal.slug];
    const asset = getMediaById(animal.silhouetteMediaId, registry);
    if (!profile || asset?.kind !== 'silhouette' || (asset.src !== `/media/silhouettes/${animal.slug}.svg` && asset.src !== `/media/silhouettes/${animal.slug}.webp`)) return [];
    const [left, right, ground, canvasHeight] = profile.bounds;
    const unit = profile.span / (right - left + 1);
    return [{
      asset, profile, name: animal.binomialName.split(' ')[0],
      width: 2000 * unit, height: canvasHeight * unit, baseline: (ground + 1) * unit,
      offset: (profile.mirror ? 1999 - right : left) * unit,
    }];
  });
  if (!rows.length || rows.length !== animals.length) return null;

  const maxSpan = Math.max(...rows.map(row => row.profile.span));
  const rulerOnly = rows.some(row => row.asset.src === failed);
  const layered = pair && overlay && !rulerOnly;
  const margin = person ? 1.05 : 0.18;
  const width = margin + maxSpan + 0.24;
  const gap = width * 0.035;
  const heights = rows.map(row => Math.max(person ? personHeight : 0, rulerOnly ? 0.3 : row.baseline));
  const height = layered ? Math.max(...heights) + gap : heights.reduce((sum, h) => sum + h + gap, 0);
  const step = maxSpan > 7 ? 2 : 1;
  const ticks = Array.from({ length: Math.floor(maxSpan) + 1 }, (_, i) => i);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });

  return (
    <section aria-labelledby={id} className={pair ? 'col-span-2 border-t border-[#d2cec2] pt-4' : 'border-b border-[#275653]/20 px-5 pt-5 sm:px-10'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="font-display text-2xl font-semibold leading-tight sm:text-3xl">
          {pair ? copy.compare : copy.title.replace('{name}', rows[0].name)}
        </h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={toggle} aria-pressed={person} onClick={() => setPerson(!person)}>
            {person && <Check size={15} aria-hidden="true" />}{copy.person}
          </button>
          {pair && !rulerOnly && (
            <button type="button" className={toggle} aria-pressed={overlay} onClick={() => setOverlay(!overlay)}>
              {overlay && <Check size={15} aria-hidden="true" />}{copy.overlay}
            </button>
          )}
        </div>
      </div>
      <ul className="my-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {rows.map(({ asset, name, profile }, i) => (
          <li key={asset.id} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: colors[i] }} />
            <i>{name}</i> ≈ {number.format(profile.span)} m
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="mx-auto w-full" style={{ maxWidth: Math.min(640, width * 105) }}>
        <svg className="block w-full overflow-visible" viewBox={`0 0 ${width} ${height}`}>
          {ticks.map(tick => (
            <line key={tick} x1={margin + tick} x2={margin + tick} y2={height} stroke="#275653" strokeOpacity=".22"
              strokeWidth={width / 600} strokeDasharray={width / 110} />
          ))}
          {rows.map(({ asset, width: w, height: h, offset, baseline, profile }, i) => {
            const y = layered || i === rows.length - 1 ? height : gap + heights[0];
            const filterId = id + '-ink-' + i;
            return (
              <g key={asset.id}>
                {(!layered || i === 0) && <>
                  <line y1={y} y2={y} x2={width} stroke="#82958c" strokeWidth={width / 500} />
                  {person && (
                    <g transform={`translate(0.28 ${y - personHeight}) scale(${personHeight / 100})`} fill="#af4d26">
                      <circle cx="13" cy="6" r="6" />
                      <path d="M10 11h6l1 4 7 4 2 30-3 4-3-21-1 18 2 45 4 5H14l-1-41-5 36 2 5H0l3-6 2-46 1-19-4 23-2-4 2-28 8-5Z" />
                    </g>
                  )}
                </>}
                {rulerOnly ? <rect x={margin} y={y - 0.2} width={profile.span} height={0.2} fill={colors[i]} /> : (
                  <g transform={`translate(${margin - offset + (profile.mirror ? w : 0)} ${y - baseline}) scale(${profile.mirror ? -1 : 1} 1)`}>
                    <filter id={filterId} colorInterpolationFilters="sRGB">
                      <feFlood floodColor={colors[i]} />
                      <feComposite in2="SourceAlpha" operator="in" />
                    </filter>
                    {/* Keep SVG image dimensions above one user unit, even for Eoraptor. */}
                    <image href={asset.src} width={w * 100} height={h * 100} transform="scale(.01)" filter={`url(#${filterId})`}
                      opacity={layered ? 0.68 : 1} onError={() => setFailed(asset.src)} />
                  </g>
                )}
              </g>
            );
          })}
        </svg>
        <div className="relative mt-1 h-5 text-xs tabular-nums text-[#405b54]">
          {ticks.filter(tick => tick % step === 0).map(tick => (
            <span key={tick} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${100 * (margin + tick) / width}%` }}>{tick}</span>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-xs text-[#375857]">
        <p>{copy.guide}</p>
        <details className="min-w-0 open:basis-full">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold underline underline-offset-4">{copy.credits}</summary>
          <p className="text-sm">{copy.method}</p>
          {rows.map(({ asset, name, profile }) => (
            <div className="my-3 border-t border-[#275653]/20 pt-3 text-sm" key={asset.id}>
              <p><i>{name}</i> · {resolveText(profile.note, locale)}</p>
              <a className="inline-flex min-h-11 items-center underline" href={profile.reference.url}>{copy.reference} · {profile.reference.credit}</a>
              <ArtworkCredits asset={asset} locale={locale} />
            </div>
          ))}
        </details>
      </div>
    </section>
  );
}
