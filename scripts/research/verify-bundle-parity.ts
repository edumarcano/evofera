import fs from 'node:fs';
import path from 'node:path';
import {
  buildContentRegistry,
  CONTENT_REGISTRY,
  type ContentRegistry,
} from '../../src/content/registry';
import {
  SpeciesBundleSchema,
  type MediaAssetRecord,
  type SpeciesBundle,
} from '../../src/lib/schemas/science';

export type ParityDiffKind = 'added' | 'removed' | 'changed';

export interface ParityFieldDiff {
  path: string;
  kind: ParityDiffKind;
  before?: unknown;
  after?: unknown;
}

export interface RegionOrderDiff {
  regionSlug: string;
  before: string[];
  after: string[];
}

export interface RegistryParityReport {
  ok: boolean;
  addedSpecies: string[];
  removedSpecies: string[];
  regionOrderDiffs: RegionOrderDiff[];
  fieldDiffs: ParityFieldDiff[];
}

export interface CompareRegistriesOptions {
  speciesSlugs?: readonly string[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function diffValues(
  basePath: string,
  before: unknown,
  after: unknown,
  diffs: ParityFieldDiff[]
): void {
  if (Object.is(before, after)) {
    return;
  }
  if (before === undefined && after !== undefined) {
    diffs.push({ path: basePath, kind: 'added', after });
    return;
  }
  if (before !== undefined && after === undefined) {
    diffs.push({ path: basePath, kind: 'removed', before });
    return;
  }
  if (Array.isArray(before) && Array.isArray(after)) {
    const maxLen = Math.max(before.length, after.length);
    for (let i = 0; i < maxLen; i += 1) {
      const itemPath = `${basePath}[${i}]`;
      if (i >= before.length) {
        diffs.push({ path: itemPath, kind: 'added', after: after[i] });
      } else if (i >= after.length) {
        diffs.push({ path: itemPath, kind: 'removed', before: before[i] });
      } else {
        diffValues(itemPath, before[i], after[i], diffs);
      }
    }
    return;
  }
  if (isPlainObject(before) && isPlainObject(after)) {
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
    for (const key of keys) {
      const nextPath = `${basePath}.${key}`;
      const bVal = before[key];
      const aVal = after[key];
      if (bVal === undefined && aVal === undefined) {
        continue;
      }
      diffValues(nextPath, bVal, aVal, diffs);
    }
    return;
  }
  diffs.push({ path: basePath, kind: 'changed', before, after });
}

function collectReferencedMediaIdsForSpecies(
  registry: ContentRegistry,
  slug: string
): string[] {
  const ids = new Set<string>();
  const summary = registry.speciesSummaries.find((s) => s.slug === slug);
  if (summary?.heroMediaId) ids.add(summary.heroMediaId);
  if (summary?.silhouetteMediaId) ids.add(summary.silhouetteMediaId);
  const story = registry.speciesStories.find((s) => s.speciesSlug === slug);
  if (story) {
    for (const chapter of story.chapters) {
      if (chapter.mediaId) ids.add(chapter.mediaId);
    }
  }
  for (const spec of registry.specimens) {
    if (spec.speciesSlug === slug && spec.mediaId) {
      ids.add(spec.mediaId);
    }
  }
  return [...ids].sort((a, b) => a.localeCompare(b));
}

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Compares two ContentRegistry snapshots across species membership,
 * region featuredSpeciesSlugs ordering, summaries, stories, specimens,
 * and referenced mediaAssets.
 */
export function compareRegistries(
  baseline: ContentRegistry,
  candidate: ContentRegistry,
  options: CompareRegistriesOptions = {}
): RegistryParityReport {
  const filterSet =
    options.speciesSlugs && options.speciesSlugs.length > 0
      ? new Set(options.speciesSlugs)
      : null;

  const baseSpeciesMap = new Map(
    baseline.speciesSummaries
      .filter((s) => !filterSet || filterSet.has(s.slug))
      .map((s) => [s.slug, s])
  );
  const candSpeciesMap = new Map(
    candidate.speciesSummaries
      .filter((s) => !filterSet || filterSet.has(s.slug))
      .map((s) => [s.slug, s])
  );

  const addedSpecies = [...candSpeciesMap.keys()]
    .filter((slug) => !baseSpeciesMap.has(slug))
    .sort((a, b) => a.localeCompare(b));
  const removedSpecies = [...baseSpeciesMap.keys()]
    .filter((slug) => !candSpeciesMap.has(slug))
    .sort((a, b) => a.localeCompare(b));
  const commonSpecies = [...baseSpeciesMap.keys()]
    .filter((slug) => candSpeciesMap.has(slug))
    .sort((a, b) => a.localeCompare(b));

  const regionOrderDiffs: RegionOrderDiff[] = [];
  const baseRegions = new Map(baseline.regions.map((r) => [r.slug, r]));
  const candRegions = new Map(candidate.regions.map((r) => [r.slug, r]));
  const regionSlugs = [...new Set([...baseRegions.keys(), ...candRegions.keys()])].sort(
    (a, b) => a.localeCompare(b)
  );
  for (const regionSlug of regionSlugs) {
    const baseList = (baseRegions.get(regionSlug)?.featuredSpeciesSlugs ?? []).filter(
      (slug) => !filterSet || filterSet.has(slug)
    );
    const candList = (candRegions.get(regionSlug)?.featuredSpeciesSlugs ?? []).filter(
      (slug) => !filterSet || filterSet.has(slug)
    );
    if (!arraysEqual(baseList, candList)) {
      regionOrderDiffs.push({
        regionSlug,
        before: baseList,
        after: candList,
      });
    }
  }

  const fieldDiffs: ParityFieldDiff[] = [];
  const baseMediaMap = new Map<string, MediaAssetRecord>(
    baseline.mediaAssets.map((m) => [m.id, m])
  );
  const candMediaMap = new Map<string, MediaAssetRecord>(
    candidate.mediaAssets.map((m) => [m.id, m])
  );

  for (const slug of commonSpecies) {
    diffValues(
      `species.${slug}.summary`,
      baseSpeciesMap.get(slug),
      candSpeciesMap.get(slug),
      fieldDiffs
    );

    const baseStory = baseline.speciesStories.find((s) => s.speciesSlug === slug);
    const candStory = candidate.speciesStories.find((s) => s.speciesSlug === slug);
    diffValues(`species.${slug}.story`, baseStory, candStory, fieldDiffs);

    const baseSpecimens = new Map(
      baseline.specimens.filter((s) => s.speciesSlug === slug).map((s) => [s.id, s])
    );
    const candSpecimens = new Map(
      candidate.specimens.filter((s) => s.speciesSlug === slug).map((s) => [s.id, s])
    );
    const specIds = [...new Set([...baseSpecimens.keys(), ...candSpecimens.keys()])].sort(
      (a, b) => a.localeCompare(b)
    );
    for (const specId of specIds) {
      diffValues(
        `species.${slug}.specimens.${specId}`,
        baseSpecimens.get(specId),
        candSpecimens.get(specId),
        fieldDiffs
      );
    }

    const mediaIds = [
      ...new Set([
        ...collectReferencedMediaIdsForSpecies(baseline, slug),
        ...collectReferencedMediaIdsForSpecies(candidate, slug),
      ]),
    ].sort((a, b) => a.localeCompare(b));
    for (const mediaId of mediaIds) {
      diffValues(
        `species.${slug}.mediaAssets.${mediaId}`,
        baseMediaMap.get(mediaId),
        candMediaMap.get(mediaId),
        fieldDiffs
      );
    }
  }

  if (!filterSet) {
    const referencedMedia = new Set<string>();
    for (const slug of commonSpecies) {
      for (const id of collectReferencedMediaIdsForSpecies(baseline, slug)) {
        referencedMedia.add(id);
      }
      for (const id of collectReferencedMediaIdsForSpecies(candidate, slug)) {
        referencedMedia.add(id);
      }
    }
    const unreferencedIds = [
      ...new Set([...baseMediaMap.keys(), ...candMediaMap.keys()]),
    ]
      .filter((id) => !referencedMedia.has(id))
      .sort((a, b) => a.localeCompare(b));
    for (const mediaId of unreferencedIds) {
      diffValues(
        `mediaAssets.${mediaId}`,
        baseMediaMap.get(mediaId),
        candMediaMap.get(mediaId),
        fieldDiffs
      );
    }
  }

  const ok =
    addedSpecies.length === 0 &&
    removedSpecies.length === 0 &&
    regionOrderDiffs.length === 0 &&
    fieldDiffs.length === 0;

  return {
    ok,
    addedSpecies,
    removedSpecies,
    regionOrderDiffs,
    fieldDiffs,
  };
}

interface ParsedParityArgs {
  snapshotOut?: string;
  baseline?: string;
  candidateBundles: string[];
  speciesSlugs: string[];
  json: boolean;
}

export function parseParityArgs(argv: readonly string[]): ParsedParityArgs {
  const parsed: ParsedParityArgs = {
    candidateBundles: [],
    speciesSlugs: [],
    json: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      throw new Error(`Unexpected positional argument "${token}".`);
    }
    const eqIdx = token.indexOf('=');
    const flag = eqIdx >= 0 ? token.slice(2, eqIdx) : token.slice(2);
    const inlineVal = eqIdx >= 0 ? token.slice(eqIdx + 1) : undefined;

    if (flag === 'json') {
      if (inlineVal === undefined || inlineVal === 'true') {
        parsed.json = true;
      } else if (inlineVal === 'false') {
        parsed.json = false;
      } else {
        throw new Error(`Invalid boolean "${inlineVal}" for --json.`);
      }
      continue;
    }

    const value = inlineVal !== undefined ? inlineVal : argv[++i];
    if (value === undefined || (inlineVal === undefined && value.startsWith('--'))) {
      throw new Error(`Flag "--${flag}" requires a value.`);
    }

    switch (flag) {
      case 'snapshot-out':
        parsed.snapshotOut = value;
        break;
      case 'baseline':
        parsed.baseline = value;
        break;
      case 'candidate-bundle':
        parsed.candidateBundles.push(value);
        break;
      case 'species':
        parsed.speciesSlugs.push(value);
        break;
      default:
        throw new Error(`Unknown flag "--${flag}".`);
    }
  }

  return parsed;
}

export function runParityCli(
  argv: readonly string[],
  io: {
    stdout?: (text: string) => void;
    stderr?: (text: string) => void;
  } = {}
): number {
  const stdout = io.stdout ?? ((text: string) => process.stdout.write(text));
  const stderr = io.stderr ?? ((text: string) => process.stderr.write(text));

  let args: ParsedParityArgs;
  try {
    args = parseParityArgs(argv);
  } catch (err) {
    stderr(`${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }

  try {
    if (args.snapshotOut && args.baseline) {
      stderr('Provide either --snapshot-out or --baseline, not both.\n');
      return 1;
    }
    if (args.snapshotOut) {
      const outPath = path.resolve(args.snapshotOut);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, `${JSON.stringify(CONTENT_REGISTRY, null, 2)}\n`, 'utf8');
      const payload = {
        ok: true,
        snapshotPath: outPath,
        speciesCount: CONTENT_REGISTRY.speciesSummaries.length,
        specimensCount: CONTENT_REGISTRY.specimens.length,
        mediaAssetsCount: CONTENT_REGISTRY.mediaAssets.length,
      };
      if (args.json) {
        stdout(`${JSON.stringify(payload, null, 2)}\n`);
      } else {
        stdout(
          `Wrote CONTENT_REGISTRY snapshot to ${outPath} (${payload.speciesCount} species, ${payload.specimensCount} specimens, ${payload.mediaAssetsCount} mediaAssets).\n`
        );
      }
      return 0;
    }

    if (!args.baseline) {
      stderr('Provide either --snapshot-out <path> or --baseline <path>.\n');
      return 1;
    }

    const baselinePath = path.resolve(args.baseline);
    const baseline = JSON.parse(
      fs.readFileSync(baselinePath, 'utf8')
    ) as ContentRegistry;

    let candidate: ContentRegistry = CONTENT_REGISTRY;
    if (args.candidateBundles.length > 0) {
      const bundles: SpeciesBundle[] = args.candidateBundles.map((bundlePath) =>
        SpeciesBundleSchema.parse(
          JSON.parse(fs.readFileSync(path.resolve(bundlePath), 'utf8'))
        )
      );
      candidate = buildContentRegistry(bundles);
    }

    const report = compareRegistries(baseline, candidate, {
      speciesSlugs: args.speciesSlugs.length > 0 ? args.speciesSlugs : undefined,
    });

    if (args.json) {
      stdout(`${JSON.stringify(report, null, 2)}\n`);
    } else if (report.ok) {
      stdout('Registry parity check: OK (0 diffs).\n');
    } else {
      const lines = [
        'Registry parity check: DIFFS FOUND',
        ...(report.addedSpecies.length > 0
          ? [`- Added species: ${report.addedSpecies.join(', ')}`]
          : []),
        ...(report.removedSpecies.length > 0
          ? [`- Removed species: ${report.removedSpecies.join(', ')}`]
          : []),
        ...report.regionOrderDiffs.map(
          (d) =>
            `- Region order diff (${d.regionSlug}): [${d.before.join(', ')}] -> [${d.after.join(', ')}]`
        ),
        ...report.fieldDiffs.map((d) => `- [${d.kind}] ${d.path}`),
      ];
      stdout(`${lines.join('\n')}\n`);
    }

    return report.ok ? 0 : 1;
  } catch (err) {
    stderr(`${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }
}
