import { paintedStegosaurus } from '@/content/media-origin';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { illustrationCopy } from '@/content/locales/illustrations';
import type { LocaleCode, MediaAssetRecord } from '@/lib/schemas/science';

interface Props {
  asset: MediaAssetRecord;
  locale: LocaleCode;
}

export function SourceLinks({ asset, locale }: Props) {
  const source = asset.paleoartSource;
  const copy = illustrationCopy[locale];
  return (
    <div className="flex flex-wrap items-center gap-x-4 [overflow-wrap:anywhere] [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:underline [&_a]:underline-offset-4">
      <a href={asset.legalRights.sourceUrl} target="_blank" rel="noreferrer">
        {source ? copy.source : getUiCopy(locale).story.drawer.sourceRecordLabel}
      </a>
      {source && <>
        <a href={source.licenseUrl}>{copy.originalLicense} · {source.license}</a>
        {source.previousUrl && <a href={source.previousUrl}>{copy.previous}</a>}
        {source.styleSourceUrl && (
          <p className="basis-full">
            {copy.style} · <a href={paintedStegosaurus}>{copy.styleScene}</a>
            {' · '}<a href={source.styleSourceUrl}>{copy.styleCredit}</a>
          </p>
        )}
      </>}
    </div>
  );
}

export function ArtworkCredits({ asset, locale }: Props) {
  const rights = asset.legalRights;
  return (
    <div className="space-y-1 [overflow-wrap:anywhere]">
      <p>{resolveText(rights.attributionText, locale)}</p>
      {rights.rightsNotes && <p>{resolveText(rights.rightsNotes, locale)}</p>}
      <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={rights.licenseUrl}>
        {asset.paleoartSource && <>{illustrationCopy[locale].sceneLicense} · </>}{rights.license}
      </a>
      <SourceLinks asset={asset} locale={locale} />
    </div>
  );
}
