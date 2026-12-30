import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PUBLISHED_SPECIES_BUNDLES } from '../../../src/content/bundles';
import {
  buildContentRegistry,
  type ContentRegistry,
} from '../../../src/content/registry';
import {
  SpeciesBundleSchema,
  type MediaAssetRecord,
  type SpeciesBundle,
} from '../../../src/lib/schemas/science';
import { redactSecrets } from '../ingest/http-cache';
import { SeedDossierSchema, type SeedDossier } from '../schemas/dossier';
import type { ResearchDraft } from '../schemas/draft';
import {
  canonicalSha256,
  ClaimTraceabilitySchema,
  SourcesManifestSchema,
  type ClaimTraceability,
  type SourcesManifest,
} from '../schemas/evidence';
import {
  VerificationReportSchema,
  type VerificationReport,
} from '../schemas/verification';
import { computeSourcesManifestDigest } from '../verify/retrieve';
import { computeVerifiedSourceDigest } from '../verify/verifier';

export const DEFAULT_BUNDLES_DIR = path.resolve(
  process.cwd(),
  'src',
  'content',
  'bundles'
);
export const DEFAULT_EVIDENCE_ROOT = path.resolve(
  process.cwd(),
  'research',
  'evidence'
);
export const DEFAULT_PUBLIC_DIR = path.resolve(process.cwd(), 'public');
export const DEFAULT_PIPELINE_RUNS_DIR = path.resolve(
  process.cwd(),
  'tmp',
  'pipeline-runs'
);
export const DEFAULT_STALE_LOCK_MS = 5 * 60 * 1000;
export const INTEGRATE_LOCK_FILENAME = '.integrate.lock';

export class IntegrationLockError extends Error {
  readonly lockPath: string;
  readonly existingLock?: IntegrationLockRecord;

  constructor(
    message: string,
    lockPath: string,
    existingLock?: IntegrationLockRecord
  ) {
    super(message);
    this.name = 'IntegrationLockError';
    this.lockPath = lockPath;
    this.existingLock = existingLock;
  }
}

export class PromotionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PromotionValidationError';
  }
}

export interface IntegrationLockRecord {
  pid: number;
  startedAt: string;
  speciesSlug: string;
}

export interface PromoteSpeciesInput {
  bundle: SpeciesBundle;
  dossier: SeedDossier;
  claimTraceability: ClaimTraceability;
  verificationReport: VerificationReport;
  sourcesManifest: SourcesManifest;
  draft?: ResearchDraft;
  expectedVerifiedSourceDigest?: string;
}

export interface PromoteSpeciesOptions {
  mode: 'live' | 'stage_only';
  stageDir?: string;
  runId?: string;
  runsRoot?: string;
  bundlesDir?: string;
  evidenceRoot?: string;
  publicDir?: string;
  strictNoCaveats?: boolean;
  allowUpdate?: boolean;
  staleLockMs?: number;
  extraSecrets?: Array<string | undefined>;
  atomicWriteImpl?: (filePath: string, content: string) => void;
}

export interface PromoteSpeciesResult {
  mode: 'live' | 'stage_only';
  speciesSlug: string;
  bundlePath: string;
  indexPath?: string;
  evidenceDir: string;
  evidenceFiles: {
    seedDossierPath: string;
    claimTraceabilityPath: string;
    verificationReportPath: string;
    sourcesManifestPath: string;
  };
  verifiedSourceDigest: string;
  localizedBundleDigest: string;
  registrySpeciesCount: number;
  registry: ContentRegistry;
}

const SECRET_QUERY_PARAM_RE =
  /([?&](?:api_?key|token|secret|password|auth|access_token)=)[^&#\s]+/gi;

function sanitizeUrlAndSecrets(
  raw: string,
  extraSecrets: Array<string | undefined> = []
): string {
  const redacted = redactSecrets(raw, extraSecrets);
  return redacted.replace(SECRET_QUERY_PARAM_RE, '$1REDACTED');
}

function sanitizeTextSecrets(
  raw: string,
  extraSecrets: Array<string | undefined> = []
): string {
  return redactSecrets(raw, extraSecrets).replace(
    SECRET_QUERY_PARAM_RE,
    '$1REDACTED'
  );
}

/**
 * Computes the canonical SHA-256 digest of a localized SpeciesBundle,
 * matching `localizeSpeciesToSpanish`.
 */
export function computeLocalizedBundleDigest(bundle: SpeciesBundle): string {
  return canonicalSha256({
    schemaVersion: bundle.schemaVersion,
    speciesSlug: bundle.speciesSlug,
    targetSnapshotId: bundle.targetSnapshotId,
    targetRegionSlug: bundle.targetRegionSlug,
    verifiedSourceDigest: bundle.verifiedSourceDigest,
    verificationVerdict: bundle.verificationVerdict,
    locale: bundle.locale,
    summary: bundle.summary,
    story: bundle.story,
    specimens: bundle.specimens,
    mediaAssets: bundle.mediaAssets,
  });
}

export function sanitizeSeedDossierForEvidence(
  dossier: SeedDossier,
  extraSecrets: Array<string | undefined> = []
): SeedDossier {
  const parsed = SeedDossierSchema.parse(dossier);
  const maxExcerptChars = 1600;
  return SeedDossierSchema.parse({
    ...parsed,
    sources: parsed.sources.map((src) => {
      const cleanedExcerpt = sanitizeTextSecrets(src.excerpt, extraSecrets);
      const boundedExcerpt =
        cleanedExcerpt.length > maxExcerptChars
          ? `${cleanedExcerpt.slice(0, maxExcerptChars - 3).trimEnd()}...`
          : cleanedExcerpt;
      return {
        id: src.id,
        title: sanitizeTextSecrets(src.title, extraSecrets),
        url: sanitizeUrlAndSecrets(src.url, extraSecrets),
        ...(src.doi ? { doi: src.doi } : {}),
        ...(src.year !== undefined ? { year: src.year } : {}),
        ...(src.provider ? { provider: src.provider } : {}),
        oaStatus: src.oaStatus,
        retrievedContentLevel: src.retrievedContentLevel,
        pdfExtractionStatus: src.pdfExtractionStatus,
        accessStatus: src.accessStatus,
        contentSha256: src.contentSha256,
        extractedCharCount: src.extractedCharCount,
        excerpt: boundedExcerpt,
      };
    }),
    occurrenceLeads: parsed.occurrenceLeads.map((occ) => ({
      ...occ,
      sourceUrl: sanitizeUrlAndSecrets(occ.sourceUrl, extraSecrets),
      notes: occ.notes ? sanitizeTextSecrets(occ.notes, extraSecrets) : null,
    })),
    specimenLeads: parsed.specimenLeads.map((spec) => ({
      ...spec,
      sourceUrl: sanitizeUrlAndSecrets(spec.sourceUrl, extraSecrets),
      coordinateProvenance: {
        ...spec.coordinateProvenance,
        sourceUrl: spec.coordinateProvenance.sourceUrl
          ? sanitizeUrlAndSecrets(spec.coordinateProvenance.sourceUrl, extraSecrets)
          : null,
        note: spec.coordinateProvenance.note
          ? sanitizeTextSecrets(spec.coordinateProvenance.note, extraSecrets)
          : null,
      },
    })),
    mediaCandidates: parsed.mediaCandidates.map((media) => ({
      ...media,
      url: sanitizeUrlAndSecrets(media.url, extraSecrets),
      licenseUrl: media.licenseUrl
        ? sanitizeUrlAndSecrets(media.licenseUrl, extraSecrets)
        : null,
      notes: media.notes ? sanitizeTextSecrets(media.notes, extraSecrets) : null,
    })),
  });
}

export function sanitizeSourcesManifestForEvidence(
  manifest: SourcesManifest,
  extraSecrets: Array<string | undefined> = []
): SourcesManifest {
  const parsed = SourcesManifestSchema.parse(manifest);
  return SourcesManifestSchema.parse({
    ...parsed,
    sources: parsed.sources.map((src) => ({
      ...src,
      title: sanitizeTextSecrets(src.title, extraSecrets),
      url: sanitizeUrlAndSecrets(src.url, extraSecrets),
      cacheRelativePath: src.cacheRelativePath,
    })),
  });
}

function toBundleIdentifier(slug: string): string {
  const camel = slug
    .split(/[^a-zA-Z0-9]+/)
    .filter((part) => part.length > 0)
    .map((part, idx) =>
      idx === 0
        ? part.toLowerCase()
        : `${part[0].toUpperCase()}${part.slice(1).toLowerCase()}`
    )
    .join('');
  return `${camel || 'species'}Bundle`;
}

export function renderBundlesIndexTs(slugs: readonly string[]): string {
  const sorted = [...new Set(slugs)].sort((a, b) => a.localeCompare(b));
  if (sorted.length === 0) {
    return [
      "import type { SpeciesBundle } from '@/lib/schemas/science';",
      '',
      'export const PUBLISHED_SPECIES_BUNDLES: SpeciesBundle[] = [];',
      '',
    ].join('\n');
  }

  const imports = sorted.map(
    (slug) => `import ${toBundleIdentifier(slug)} from './${slug}.json';`
  );
  const items = sorted.map((slug) => `  ${toBundleIdentifier(slug)} as SpeciesBundle,`);

  return [
    "import type { SpeciesBundle } from '@/lib/schemas/science';",
    ...imports,
    '',
    'export const PUBLISHED_SPECIES_BUNDLES: SpeciesBundle[] = [',
    ...items,
    '];',
    '',
  ].join('\n');
}

function atomicWriteBufferFile(filePath: string, data: Buffer): void {
  const dirPath = path.dirname(filePath);
  fs.mkdirSync(dirPath, { recursive: true });
  const rand = crypto.randomBytes(6).toString('hex');
  const tmpPath = `${filePath}.tmp.${process.pid}.${rand}`;

  let fd: number | undefined;
  try {
    fd = fs.openSync(tmpPath, 'w');
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Best-effort close on failure.
      }
    }
    try {
      fs.rmSync(tmpPath, { force: true });
    } catch {
      // Best-effort cleanup of temp file.
    }
    throw err;
  }
}

function atomicWriteTextFile(filePath: string, content: string): void {
  atomicWriteBufferFile(filePath, Buffer.from(content, 'utf8'));
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    return code === 'EPERM';
  }
}

function readExistingLock(lockPath: string): {
  record?: IntegrationLockRecord;
  startedMs: number | null;
} {
  try {
    const raw = fs.readFileSync(lockPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<IntegrationLockRecord>;
    if (
      typeof parsed.pid === 'number' &&
      typeof parsed.startedAt === 'string' &&
      typeof parsed.speciesSlug === 'string'
    ) {
      const parsedMs = Date.parse(parsed.startedAt);
      return {
        record: {
          pid: parsed.pid,
          startedAt: parsed.startedAt,
          speciesSlug: parsed.speciesSlug,
        },
        startedMs: Number.isFinite(parsedMs) ? parsedMs : null,
      };
    }
  } catch {
    // Fall through to stat-based age check.
  }
  try {
    const stat = fs.statSync(lockPath);
    return { startedMs: stat.mtimeMs };
  } catch {
    return { startedMs: null };
  }
}

export function acquireIntegrationLock(
  bundlesDir: string,
  speciesSlug: string,
  staleLockMs: number = DEFAULT_STALE_LOCK_MS
): () => void {
  fs.mkdirSync(bundlesDir, { recursive: true });
  const lockPath = path.join(bundlesDir, INTEGRATE_LOCK_FILENAME);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const record: IntegrationLockRecord = {
      pid: process.pid,
      startedAt: new Date().toISOString(),
      speciesSlug,
    };

    try {
      const fd = fs.openSync(lockPath, 'wx');
      try {
        fs.writeFileSync(fd, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }

      return () => {
        try {
          const current = readExistingLock(lockPath);
          if (
            !current.record ||
            (current.record.pid === record.pid &&
              current.record.startedAt === record.startedAt)
          ) {
            fs.rmSync(lockPath, { force: true });
          }
        } catch {
          // Best-effort unlock.
        }
      };
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | undefined)?.code;
      if (code !== 'EEXIST') {
        throw err;
      }

      const existing = readExistingLock(lockPath);
      const ageMs =
        existing.startedMs !== null ? Math.max(0, Date.now() - existing.startedMs) : 0;
      const pidDead = existing.record ? !isPidAlive(existing.record.pid) : false;
      const isAgeStale = existing.startedMs !== null && ageMs > staleLockMs;

      if (!pidDead && !isAgeStale) {
        const holder = existing.record
          ? `pid=${existing.record.pid}, speciesSlug="${existing.record.speciesSlug}", startedAt="${existing.record.startedAt}"`
          : 'unknown holder';
        throw new IntegrationLockError(
          `Integration lock is currently held at "${lockPath}" (${holder}).`,
          lockPath,
          existing.record
        );
      }

      fs.rmSync(lockPath, { force: true });
    }
  }

  throw new IntegrationLockError(
    `Failed to acquire integration lock at "${lockPath}" after breaking stale lock.`,
    lockPath
  );
}

function loadExistingBundles(bundlesDir: string): SpeciesBundle[] {
  if (!fs.existsSync(bundlesDir)) {
    return [];
  }
  const entries = fs.readdirSync(bundlesDir, { withFileTypes: true });
  const bundles: SpeciesBundle[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json') || entry.name.startsWith('.')) {
      continue;
    }
    const fullPath = path.join(bundlesDir, entry.name);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const parsed = SpeciesBundleSchema.parse(JSON.parse(raw));
    const expectedSlug = entry.name.slice(0, -'.json'.length);
    if (parsed.speciesSlug !== expectedSlug) {
      throw new PromotionValidationError(
        `Existing bundle file "${fullPath}" has mismatched speciesSlug "${parsed.speciesSlug}".`
      );
    }
    bundles.push(parsed);
  }

  return bundles.sort((a, b) => a.speciesSlug.localeCompare(b.speciesSlug));
}

// Scientific refreshes may translate prose, but must not silently remove curated
// files, reassign them or replace their attribution chain with a search result.
function protectPublishedArtwork(previous: SpeciesBundle, next: SpeciesBundle): void {
  for (const role of ['heroMediaId', 'silhouetteMediaId'] as const) {
    const prior = previous.mediaAssets.find(asset => asset.id === previous.summary[role]);
    if (!prior?.src.startsWith('/media/')) continue;
    const replacement = next.mediaAssets.find(asset => asset.id === next.summary[role]);
    if (!replacement || artworkIdentity(prior) !== artworkIdentity(replacement)) {
      throw new PromotionValidationError(
        `Scientific update changes published ${role} for "${previous.speciesSlug}". ` +
        'Stage the revision and review the artwork separately using docs/illustrations.md.'
      );
    }
  }
}

function artworkIdentity(asset: MediaAssetRecord): string {
  const { id, kind, src, legalRights, paleoartSource, isConceptIllustration } = asset;
  const { attributionText, rightsNotes, ...rights } = legalRights;
  return canonicalSha256({
    id, kind, src, isConceptIllustration, rights,
    attribution: attributionText.en, changes: rightsNotes?.en,
    original: paleoartSource && { ...paleoartSource, alt: paleoartSource.alt.en },
  });
}

function validateLocalMediaAssetFiles(
  mediaAssets: readonly MediaAssetRecord[],
  publicDir: string
): void {
  for (const asset of mediaAssets) {
    validateFile(asset.id, asset.src);
    if (asset.paleoartSource) validateFile(asset.id, asset.paleoartSource.src);
  }

  function validateFile(id: string, src: string) {
    if (!src.startsWith('/')) {
      return;
    }
    const relPath = src.replace(/^\/+/, '');
    const resolved = path.resolve(publicDir, relPath);
    const relativeToPublic = path.relative(publicDir, resolved);
    if (relativeToPublic.startsWith('..') || path.isAbsolute(relativeToPublic)) {
      throw new PromotionValidationError(
        `Media asset "${id}" path "${src}" escapes public directory.`
      );
    }
    if (!fs.statSync(resolved, { throwIfNoEntry: false })?.isFile()) {
      throw new PromotionValidationError(
        `Media asset "${id}" references missing local file "${src}" (expected at "${resolved}").`
      );
    }
  }
}

interface FileSnapshot {
  filePath: string;
  existed: boolean;
  bytes: Buffer | null;
}

function captureSnapshot(filePath: string): FileSnapshot {
  if (fs.existsSync(filePath)) {
    return {
      filePath,
      existed: true,
      bytes: fs.readFileSync(filePath),
    };
  }
  return {
    filePath,
    existed: false,
    bytes: null,
  };
}

function writeFilesWithRollback(
  writes: ReadonlyArray<{ filePath: string; content: string }>,
  createdDirsToClean: readonly string[],
  writeImpl: (filePath: string, content: string) => void
): void {
  const snapshots = writes.map((w) => captureSnapshot(w.filePath));
  const dirExistedBefore = createdDirsToClean.map((dir) => ({
    dir,
    existed: fs.existsSync(dir),
  }));

  try {
    for (const item of writes) {
      writeImpl(item.filePath, item.content);
    }
  } catch (err) {
    for (let i = snapshots.length - 1; i >= 0; i -= 1) {
      const snap = snapshots[i];
      try {
        if (snap.existed && snap.bytes !== null) {
          atomicWriteBufferFile(snap.filePath, snap.bytes);
        } else {
          fs.rmSync(snap.filePath, { force: true });
        }
      } catch {
        // Best-effort rollback for each file.
      }
    }
    for (const dirInfo of dirExistedBefore) {
      if (!dirInfo.existed && fs.existsSync(dirInfo.dir)) {
        try {
          const remaining = fs.readdirSync(dirInfo.dir);
          if (remaining.length === 0) {
            fs.rmdirSync(dirInfo.dir);
          }
        } catch {
          // Best-effort cleanup of newly created empty directory.
        }
      }
    }
    throw err;
  }
}

function validatePromotionPreconditions(
  input: PromoteSpeciesInput,
  options: PromoteSpeciesOptions
): {
  bundle: SpeciesBundle;
  dossier: SeedDossier;
  claimTraceability: ClaimTraceability;
  verificationReport: VerificationReport;
  sourcesManifest: SourcesManifest;
} {
  const bundle = SpeciesBundleSchema.parse(input.bundle);
  const dossier = sanitizeSeedDossierForEvidence(input.dossier, options.extraSecrets);
  const claimTraceability = ClaimTraceabilitySchema.parse(input.claimTraceability);
  const verificationReport = VerificationReportSchema.parse(input.verificationReport);
  const sourcesManifest = sanitizeSourcesManifestForEvidence(
    input.sourcesManifest,
    options.extraSecrets
  );

  const slug = bundle.speciesSlug;
  if (
    dossier.speciesSlug !== slug ||
    claimTraceability.speciesSlug !== slug ||
    verificationReport.speciesSlug !== slug ||
    sourcesManifest.speciesSlug !== slug
  ) {
    throw new PromotionValidationError(
      `Species slug mismatch across promotion artifacts for "${slug}".`
    );
  }

  if (
    bundle.verificationVerdict !== 'pass' &&
    bundle.verificationVerdict !== 'pass_with_caveats'
  ) {
    throw new PromotionValidationError(
      `Bundle "${slug}" has non-passing verificationVerdict "${bundle.verificationVerdict}".`
    );
  }

  if (verificationReport.verdict !== bundle.verificationVerdict) {
    throw new PromotionValidationError(
      `Bundle verificationVerdict "${bundle.verificationVerdict}" does not match verificationReport.verdict "${verificationReport.verdict}".`
    );
  }

  if (options.strictNoCaveats && bundle.verificationVerdict !== 'pass') {
    throw new PromotionValidationError(
      `Strict mode (--strict-no-caveats) requires verificationVerdict="pass", got "${bundle.verificationVerdict}" for "${slug}".`
    );
  }

  const expectedLocalizedDigest = computeLocalizedBundleDigest(bundle);
  if (bundle.localizedBundleDigest !== expectedLocalizedDigest) {
    throw new PromotionValidationError(
      `localizedBundleDigest mismatch for "${slug}": expected "${expectedLocalizedDigest}", got "${bundle.localizedBundleDigest}".`
    );
  }

  if (
    input.expectedVerifiedSourceDigest &&
    bundle.verifiedSourceDigest !== input.expectedVerifiedSourceDigest
  ) {
    throw new PromotionValidationError(
      `verifiedSourceDigest mismatch for "${slug}": expected "${input.expectedVerifiedSourceDigest}", got "${bundle.verifiedSourceDigest}".`
    );
  }

  if (input.draft) {
    const manifestDigest = computeSourcesManifestDigest(input.sourcesManifest);
    const computedSourceDigest = computeVerifiedSourceDigest(
      input.draft,
      manifestDigest,
      bundle.mediaAssets
    );
    if (bundle.verifiedSourceDigest !== computedSourceDigest) {
      throw new PromotionValidationError(
        `verifiedSourceDigest mismatch against draft + sourcesManifest for "${slug}": expected "${computedSourceDigest}", got "${bundle.verifiedSourceDigest}".`
      );
    }
    const expectedDraftSha = canonicalSha256(input.draft);
    if (claimTraceability.draftSha256 !== expectedDraftSha) {
      throw new PromotionValidationError(
        `claimTraceability.draftSha256 mismatch for "${slug}": expected "${expectedDraftSha}", got "${claimTraceability.draftSha256}".`
      );
    }
  }

  return {
    bundle,
    dossier,
    claimTraceability,
    verificationReport,
    sourcesManifest,
  };
}

/**
 * Validates and promotes (or stages) a verified bilingual SpeciesBundle and its
 * sanitized scientific evidence artifacts.
 */
export function promoteVerifiedSpecies(
  input: PromoteSpeciesInput,
  options: PromoteSpeciesOptions
): PromoteSpeciesResult {
  const bundlesDir = options.bundlesDir ?? DEFAULT_BUNDLES_DIR;
  const evidenceRoot = options.evidenceRoot ?? DEFAULT_EVIDENCE_ROOT;
  const publicDir = options.publicDir ?? DEFAULT_PUBLIC_DIR;
  const writeImpl = options.atomicWriteImpl ?? atomicWriteTextFile;

  const validated = validatePromotionPreconditions(input, options);
  const slug = validated.bundle.speciesSlug;

  const targetEvidenceDir =
    options.mode === 'stage_only'
      ? options.stageDir ??
        path.join(
          options.runsRoot ?? DEFAULT_PIPELINE_RUNS_DIR,
          options.runId ?? `stage-${slug}`,
          'staged',
          slug
        )
      : path.join(evidenceRoot, slug);

  const normalizedBundleEvidenceDir =
    options.mode === 'live'
      ? path.posix.join('research', 'evidence', slug)
      : validated.bundle.evidenceDir;

  const candidateBundle: SpeciesBundle = SpeciesBundleSchema.parse({
    ...validated.bundle,
    evidenceDir: normalizedBundleEvidenceDir,
  });

  const executeValidatedWrite = (): PromoteSpeciesResult => {
    const existingBundles = loadExistingBundles(bundlesDir);
    const previous = existingBundles.find((b) => b.speciesSlug === slug);
    if (previous && !options.allowUpdate) {
      throw new PromotionValidationError(
        `Bundle "${slug}" already exists in "${bundlesDir}". Pass --allow-update to overwrite.`
      );
    }

    if (previous && options.mode === 'live') protectPublishedArtwork(previous, candidateBundle);
    validateLocalMediaAssetFiles(candidateBundle.mediaAssets, publicDir);

    const nextBundles = [
      ...existingBundles.filter((b) => b.speciesSlug !== slug),
      candidateBundle,
    ].sort((a, b) => a.speciesSlug.localeCompare(b.speciesSlug));

    // When promoting or staging against an isolated temp bundlesDir, shadow-validate
    // against currently published bundles too so migrated species remain present.
    const isCustomBundlesDir =
      path.resolve(bundlesDir) !== path.resolve(DEFAULT_BUNDLES_DIR);
    const shadowBundles = isCustomBundlesDir
      ? [
          ...PUBLISHED_SPECIES_BUNDLES.filter(
            (b) =>
              b.speciesSlug !== slug &&
              !existingBundles.some((e) => e.speciesSlug === b.speciesSlug)
          ),
          ...nextBundles,
        ].sort((a, b) => a.speciesSlug.localeCompare(b.speciesSlug))
      : nextBundles;

    const shadowRegistry = buildContentRegistry(shadowBundles);

    const bundleJson = `${JSON.stringify(candidateBundle, null, 2)}\n`;
    const dossierJson = `${JSON.stringify(validated.dossier, null, 2)}\n`;
    const traceabilityJson = `${JSON.stringify(validated.claimTraceability, null, 2)}\n`;
    const reportJson = `${JSON.stringify(validated.verificationReport, null, 2)}\n`;
    const manifestJson = `${JSON.stringify(validated.sourcesManifest, null, 2)}\n`;

    const evidenceFiles = {
      seedDossierPath: path.join(targetEvidenceDir, 'seed-dossier.json'),
      claimTraceabilityPath: path.join(targetEvidenceDir, 'claim-traceability.json'),
      verificationReportPath: path.join(targetEvidenceDir, 'verification-report.json'),
      sourcesManifestPath: path.join(targetEvidenceDir, 'sources-manifest.json'),
    };

    if (options.mode === 'stage_only') {
      const stagedBundlePath = path.join(targetEvidenceDir, 'bundle.json');
      writeFilesWithRollback(
        [
          { filePath: stagedBundlePath, content: bundleJson },
          { filePath: evidenceFiles.seedDossierPath, content: dossierJson },
          { filePath: evidenceFiles.claimTraceabilityPath, content: traceabilityJson },
          { filePath: evidenceFiles.verificationReportPath, content: reportJson },
          { filePath: evidenceFiles.sourcesManifestPath, content: manifestJson },
        ],
        [targetEvidenceDir],
        writeImpl
      );

      return {
        mode: 'stage_only',
        speciesSlug: slug,
        bundlePath: stagedBundlePath,
        evidenceDir: targetEvidenceDir,
        evidenceFiles,
        verifiedSourceDigest: candidateBundle.verifiedSourceDigest,
        localizedBundleDigest: candidateBundle.localizedBundleDigest,
        registrySpeciesCount: shadowRegistry.speciesSummaries.length,
        registry: shadowRegistry,
      };
    }

    const liveBundlePath = path.join(bundlesDir, `${slug}.json`);
    const indexPath = path.join(bundlesDir, 'index.ts');
    const indexContent = renderBundlesIndexTs(nextBundles.map((b) => b.speciesSlug));

    writeFilesWithRollback(
      [
        { filePath: liveBundlePath, content: bundleJson },
        { filePath: indexPath, content: indexContent },
        { filePath: evidenceFiles.seedDossierPath, content: dossierJson },
        { filePath: evidenceFiles.claimTraceabilityPath, content: traceabilityJson },
        { filePath: evidenceFiles.verificationReportPath, content: reportJson },
        { filePath: evidenceFiles.sourcesManifestPath, content: manifestJson },
      ],
      [targetEvidenceDir],
      writeImpl
    );

    return {
      mode: 'live',
      speciesSlug: slug,
      bundlePath: liveBundlePath,
      indexPath,
      evidenceDir: targetEvidenceDir,
      evidenceFiles,
      verifiedSourceDigest: candidateBundle.verifiedSourceDigest,
      localizedBundleDigest: candidateBundle.localizedBundleDigest,
      registrySpeciesCount: shadowRegistry.speciesSummaries.length,
      registry: shadowRegistry,
    };
  };

  if (options.mode === 'stage_only') {
    return executeValidatedWrite();
  }

  const releaseLock = acquireIntegrationLock(
    bundlesDir,
    slug,
    options.staleLockMs ?? DEFAULT_STALE_LOCK_MS
  );
  try {
    return executeValidatedWrite();
  } finally {
    releaseLock();
  }
}
