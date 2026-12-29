import type { LocaleCode } from '@/lib/schemas/science';

export interface ExploreState {
  ma?: number;
  region?: string;
  species?: string;
  specimen?: string;
  section?: string;
  compare?: readonly [string, string];
  locale?: LocaleCode;
}

type SearchParamsInput =
  | URLSearchParams
  | Record<string, string | string[] | undefined>
  | null
  | undefined;

const SLUG_RE = /^[a-z0-9-]+$/;

function isValidMa(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value > 0 && value <= 550;
}

function readParam(input: SearchParamsInput, key: string, unique = false): string | undefined {
  if (!input) return undefined;
  const raw = input instanceof URLSearchParams ? input.getAll(key) : input[key];
  if (Array.isArray(raw)) return unique && raw.length !== 1 ? undefined : raw[0];
  return raw;
}

function sanitizeSlug(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().toLowerCase();
  return SLUG_RE.test(trimmed) ? trimmed : undefined;
}

function sanitizePair(parts?: readonly string[]): ExploreState['compare'] {
  if (parts?.length !== 2) return undefined;
  const left = sanitizeSlug(parts[0]);
  const right = sanitizeSlug(parts[1]);
  return left && right && left !== right ? [left, right] : undefined;
}

export function parseExploreState(input: SearchParamsInput): ExploreState {
  const state: ExploreState = {};

  const maRaw = readParam(input, 'ma') ?? readParam(input, 'fromMa');
  if (maRaw !== undefined) {
    const parsed = Number(maRaw);
    if (isValidMa(parsed)) {
      state.ma = parsed;
    }
  }

  const region = sanitizeSlug(readParam(input, 'region') ?? readParam(input, 'fromRegion'));
  if (region) state.region = region;

  const species = sanitizeSlug(readParam(input, 'species'));
  if (species) state.species = species;

  const specimen = sanitizeSlug(readParam(input, 'specimen'));
  if (specimen) state.specimen = specimen;

  const section = sanitizeSlug(readParam(input, 'section', true));
  if (section) state.section = section;

  const compare = sanitizePair(readParam(input, 'compare', true)?.split(','));
  if (compare) state.compare = compare;

  const localeNormalized = readParam(input, 'locale')?.trim().toLowerCase();
  if (localeNormalized === 'en' || localeNormalized === 'es') {
    state.locale = localeNormalized;
  }

  return state;
}

export function buildExploreUrl(
  basePath: string,
  state: ExploreState,
  options?: { asOriginContext?: boolean }
): string {
  const params = new URLSearchParams();
  const useOriginContext = options?.asOriginContext ?? false;

  if (isValidMa(state.ma)) {
    params.set(useOriginContext ? 'fromMa' : 'ma', String(state.ma));
  }
  const region = sanitizeSlug(state.region);
  if (region) {
    params.set(useOriginContext ? 'fromRegion' : 'region', region);
  }
  const species = sanitizeSlug(state.species);
  if (species) {
    params.set('species', species);
  }
  const specimen = sanitizeSlug(state.specimen);
  if (specimen) {
    params.set('specimen', specimen);
  }
  const section = sanitizeSlug(state.section);
  if (section && /^\/species\/[a-z0-9-]+\/?$/.test(basePath)) {
    params.set('section', section);
  }
  const compare = sanitizePair(state.compare);
  if (compare && /^\/ecosystems\/[a-z0-9-]+\/?$/.test(basePath)) {
    params.set('compare', compare.join(','));
  }
  if (state.locale && state.locale !== 'en') {
    params.set('locale', state.locale);
  }

  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}
