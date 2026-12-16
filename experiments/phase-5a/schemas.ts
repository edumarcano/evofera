import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import type * as ScienceSchemas from '../../src/lib/schemas/science';

const require = createRequire(import.meta.url);
const science = require('../../src/lib/schemas/science.ts') as typeof ScienceSchemas;

const {
  EvidenceLevelSchema,
  FossilSpecimenSchema,
  MediaAssetRecordSchema,
  SpeciesCollectionSummarySchema,
  SpeciesStoryRecordSchema,
} = science;

const SlugSchema = z.string().regex(/^[a-z0-9-]+$/);

const HttpUrlSchema = z
  .string()
  .url()
  .refine((val) => val.startsWith('https://') || val.startsWith('http://'), {
    message: 'Expected an HTTP(S) URL',
  });

const DoiSchema = z.string().regex(/^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/, {
  message: 'Expected a valid DOI (e.g. 10.1038/nature12345)',
});

const AgeRangeMaSchema = z
  .tuple([z.number().positive(), z.number().nonnegative()])
  .refine(([olderMa, youngerMa]) => olderMa >= youngerMa, {
    message: 'ageRangeMa must be ordered [olderMa, youngerMa] with olderMa >= youngerMa',
  });

export const SeedSourceEntrySchema = z.object({
  id: SlugSchema,
  title: z.string().min(1),
  url: HttpUrlSchema,
  doi: DoiSchema.optional(),
  year: z.number().int().min(1800).max(2100).optional(),
  accessStatus: z.enum(['open_access', 'paywalled', 'abstract_only']),
  excerpt: z.string().min(1),
});

export const SeedDossierSchema = z.object({
  speciesSlug: SlugSchema,
  binomialName: z.string().min(1),
  targetSnapshotId: SlugSchema,
  targetRegionSlug: SlugSchema,
  ageRangeMa: AgeRangeMaSchema,
  formations: z.array(z.string().min(1)).min(1),
  sources: z.array(SeedSourceEntrySchema).min(1),
  notes: z.string().min(1).optional(),
});
export type SeedDossier = z.infer<typeof SeedDossierSchema>;

export const ResearchCitationSchema = z
  .object({
    label: z.string().min(1),
    url: HttpUrlSchema.optional(),
    doi: DoiSchema.optional(),
    year: z.number().int().min(1800).max(2100).optional(),
  })
  .refine((val) => Boolean(val.url || val.doi), {
    message: 'Citation must provide at least a persistent HTTP(S) URL or a DOI.',
  });
export type ResearchCitation = z.infer<typeof ResearchCitationSchema>;

export const DoiCoverageSchema = z.object({
  totalCitations: z.number().int().nonnegative(),
  citationsWithDoi: z.number().int().nonnegative(),
  citationsWithNonDoiUrl: z.number().int().nonnegative(),
  coverageRatio: z.number().min(0).max(1),
});
export type DoiCoverage = z.infer<typeof DoiCoverageSchema>;

export const ResearchDraftSchema = z.object({
  speciesSlug: SlugSchema,
  targetSnapshotId: SlugSchema,
  summary: SpeciesCollectionSummarySchema,
  story: SpeciesStoryRecordSchema,
  specimens: z.array(FossilSpecimenSchema).min(1),
  citations: z.array(ResearchCitationSchema).min(1),
  doiCoverage: DoiCoverageSchema,
});
export type ResearchDraft = z.infer<typeof ResearchDraftSchema>;

export const VerificationClaimCheckSchema = z.object({
  claimPath: z.string().min(1),
  verdict: z.enum(['supported', 'unsupported', 'uncertain', 'overstated']),
  evidenceLevel: EvidenceLevelSchema,
  notes: z.string().min(1),
});

export const VerificationCitationCheckSchema = z.object({
  label: z.string().min(1),
  resolvable: z.boolean(),
  hasDoi: z.boolean(),
  hasPersistentUrl: z.boolean(),
  notes: z.string().min(1).optional(),
});

export const VerificationReportSchema = z.object({
  speciesSlug: SlugSchema,
  targetSnapshotId: SlugSchema,
  overallVerdict: z.enum(['pass', 'pass_with_caveats', 'fail', 'blocked']),
  snapshotCompatible: z.boolean(),
  claimChecks: z.array(VerificationClaimCheckSchema).min(1),
  citationChecks: z.array(VerificationCitationCheckSchema).min(1),
  blockingIssues: z.array(z.string().min(1)),
  recommendations: z.array(z.string().min(1)),
});
export type VerificationReport = z.infer<typeof VerificationReportSchema>;

export const CandidateSpeciesBundleSchema = z.object({
  speciesSlug: SlugSchema,
  targetSnapshotId: SlugSchema,
  locale: z.enum(['en', 'es', 'en+es']),
  summary: SpeciesCollectionSummarySchema,
  story: SpeciesStoryRecordSchema,
  specimens: z.array(FossilSpecimenSchema).min(1),
  mediaAssets: z.array(MediaAssetRecordSchema),
  verificationVerdict: z.enum(['pass', 'pass_with_caveats']),
});
export type CandidateSpeciesBundle = z.infer<typeof CandidateSpeciesBundleSchema>;

export function exportJsonSchema(
  schema: z.ZodType,
  outPath: string
): Record<string, unknown> {
  const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(jsonSchema, null, 2)}\n`, 'utf8');
  return jsonSchema;
}

export function exportAllPhase5aSchemas(outDir: string): Record<string, string> {
  const targets: Array<[string, z.ZodType, string]> = [
    ['SeedDossierSchema', SeedDossierSchema, 'seed-dossier.schema.json'],
    ['ResearchDraftSchema', ResearchDraftSchema, 'research-draft.schema.json'],
    ['VerificationReportSchema', VerificationReportSchema, 'verification-report.schema.json'],
    [
      'CandidateSpeciesBundleSchema',
      CandidateSpeciesBundleSchema,
      'candidate-species-bundle.schema.json',
    ],
  ];

  const written: Record<string, string> = {};
  for (const [name, schema, fileName] of targets) {
    const outPath = path.join(outDir, fileName);
    exportJsonSchema(schema, outPath);
    written[name] = outPath;
  }
  return written;
}

const isDirectEntry =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectEntry && process.argv.includes('--self-check')) {
  const outDir = path.resolve(process.cwd(), 'tmp', 'phase-5a', 'schemas');
  const written = exportAllPhase5aSchemas(outDir);
  console.log(JSON.stringify({ ok: true, outDir, written }, null, 2));
  process.exit(0);
}
