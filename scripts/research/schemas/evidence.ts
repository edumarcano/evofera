import crypto from 'node:crypto';
import { z } from 'zod';
import { EvidenceLevelSchema } from '../../../src/lib/schemas/science';
import {
  AccessStatusSchema,
  OaStatusSchema,
  PdfExtractionStatusSchema,
  RetrievedContentLevelSchema,
} from './dossier';
import {
  ClaimVerificationStatusSchema,
  VerificationVerdictSchema,
} from './verification';

const SlugSchema = z.string().regex(/^[a-z0-9-]+$/);
const Sha256HexSchema = z.string().regex(/^[a-f0-9]{64}$/);

const HttpUrlSchema = z
  .string()
  .url()
  .refine((val) => val.startsWith('https://') || val.startsWith('http://'), {
    message: 'Expected an HTTP(S) URL',
  });

const DoiSchema = z.string().regex(/^10\.\d{4,9}\/[-._;()/:A-Za-z0-9[\]]+$/, {
  message: 'Expected a valid DOI (e.g. 10.1038/nature12345)',
});

function canonicalizeValue(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => (item === undefined ? null : canonicalizeValue(item)));
  }
  const obj = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    const entry = obj[key];
    if (entry !== undefined) {
      sorted[key] = canonicalizeValue(entry);
    }
  }
  return sorted;
}

/**
 * Computes a deterministic SHA-256 hex digest over any JSON-serializable value
 * by sorting object keys lexicographically at every depth.
 */
export function canonicalSha256(value: unknown): string {
  const canonicalJson = JSON.stringify(canonicalizeValue(value));
  return crypto.createHash('sha256').update(canonicalJson, 'utf8').digest('hex');
}

export const ClaimTraceabilityEntrySchema = z.object({
  claimId: z.string().min(1),
  claimPath: z.string().min(1),
  claimTextEn: z.string().min(1),
  evidenceLevel: EvidenceLevelSchema,
  verificationStatus: ClaimVerificationStatusSchema,
  recommendedEvidenceLevel: EvidenceLevelSchema,
  citedUrls: z.array(HttpUrlSchema),
  citedDois: z.array(DoiSchema),
  inspectedSourceIds: z.array(z.string().min(1)),
  sourceSha256s: z.array(Sha256HexSchema),
});

export const ClaimTraceabilitySchema = z.object({
  schemaVersion: z.literal(1),
  speciesSlug: SlugSchema,
  targetSnapshotId: SlugSchema,
  generatedAt: z.string().min(1),
  draftSha256: Sha256HexSchema,
  claims: z.array(ClaimTraceabilityEntrySchema).min(1),
});

export type ClaimTraceability = z.infer<typeof ClaimTraceabilitySchema>;

export const SourcesManifestEntrySchema = z.object({
  id: SlugSchema,
  title: z.string().min(1),
  url: HttpUrlSchema,
  doi: DoiSchema.optional(),
  year: z.number().int().min(1800).max(2100).optional(),
  authors: z.array(z.string().min(1)).optional(),
  citationLabel: z.string().min(1).optional(),
  oaStatus: OaStatusSchema,
  accessStatus: AccessStatusSchema,
  retrievedContentLevel: RetrievedContentLevelSchema,
  pdfExtractionStatus: PdfExtractionStatusSchema,
  contentSha256: Sha256HexSchema.nullable(),
  extractedCharCount: z.number().int().nonnegative(),
  cacheRelativePath: z.string().min(1).nullable(),
  retrievedAt: z.string().min(1),
});

export const SourcesManifestSchema = z.object({
  schemaVersion: z.literal(1),
  speciesSlug: SlugSchema,
  generatedAt: z.string().min(1),
  sources: z.array(SourcesManifestEntrySchema),
});

export type SourcesManifest = z.infer<typeof SourcesManifestSchema>;

export const WorkflowKindSchema = z.enum([
  'add_species',
  'batch_add',
  'audit_existing',
  'investigate_paper',
]);

export const AuditFindingSchema = z.object({
  severity: z.enum(['blocking', 'warning', 'info']),
  area: z.enum([
    'taxonomy',
    'stratigraphy',
    'geography',
    'provenance',
    'evidence_calibration',
    'media_licensing',
    'localization',
  ]),
  path: z.string().min(1),
  message: z.string().min(1),
});

export const AuditReportSchema = z.object({
  schemaVersion: z.literal(1),
  workflow: WorkflowKindSchema,
  speciesSlug: SlugSchema,
  targetSnapshotId: SlugSchema,
  auditedAt: z.string().min(1),
  verdict: VerificationVerdictSchema,
  updateJustified: z.boolean(),
  verifiedSourceDigest: Sha256HexSchema,
  provenanceSummary: z.object({
    passed: z.boolean(),
    totalCitations: z.number().int().nonnegative(),
    groundedCitations: z.number().int().nonnegative(),
    ungroundedCitations: z.number().int().nonnegative(),
    coordinateErrors: z.number().int().nonnegative(),
    snapshotCompatible: z.boolean(),
    geoCompatible: z.boolean(),
  }),
  findings: z.array(AuditFindingSchema),
  summary: z.string().min(1),
});

export type AuditReport = z.infer<typeof AuditReportSchema>;
