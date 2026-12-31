import { resolveText } from '@/content/locales/en';
import { illustrationCopy } from '@/content/locales/illustrations';
import { mediaOrigin } from '@/content/media-origin';
import type { LocaleCode, MediaAssetRecord } from '@/lib/schemas/science';

interface Props {
  asset: MediaAssetRecord;
  locale: LocaleCode;
  layout: 'grid' | 'list' | 'comparison' | 'fossils';
  onError?: () => void;
}

const frame = {
  grid: 'h-[82px] sm:h-[110px] lg:h-[136px]',
  list: 'min-h-14 flex-1 lg:min-h-20',
  comparison: 'aspect-video',
  fossils: 'aspect-[1.6]',
};

export function ReferenceArtwork({ asset, locale, layout, onError }: Props) {
  const source = asset.paleoartSource;
  const image = source ?? asset;
  const origin = mediaOrigin(asset);
  const directory = layout === 'grid' || layout === 'list';
  const Wrapper = directory ? 'span' : 'figure';
  const Caption = directory ? 'span' : 'figcaption';
  return (
    <Wrapper className={`@container flex min-w-0 flex-col ${directory ? 'shrink-0 bg-(--evo-paper)' : ''} ${
      layout === 'list' ? 'w-[32%] self-stretch lg:w-[34%]' : ''
    }`}>
      <span className={`relative isolate block bg-(--evo-paper) ${frame[layout]}`}>
        <img
          src={image.src}
          alt={directory ? '' : resolveText(image.alt, locale)}
          onError={onError}
          className="absolute inset-0 size-full object-contain p-1.5 mix-blend-multiply sm:p-2"
        />
      </span>
      <Caption
        data-media-origin={source ? 'licensed-paleoart' : origin.kind}
        data-needs-review={origin.needsReview || undefined}
        className={`text-center text-[11px] leading-tight text-[#675334] ${directory ? 'px-1 pb-1.5' : 'mt-1 sm:text-xs'}`}
      >
        {source ? (
          <>
            <span className="sr-only @min-[230px]:not-sr-only">{illustrationCopy[locale].original} · </span>
            {source.artist}
          </>
        ) : origin.label[locale]}
      </Caption>
    </Wrapper>
  );
}
