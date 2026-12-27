import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import type * as SchemasMod from '../schemas';
import type { ResearchCitation, ResearchDraft } from '../schemas';

const require = createRequire(import.meta.url);
const { ResearchDraftSchema } = require('../schemas.ts') as typeof SchemasMod;

export interface SynthesisTaxonTarget {
  speciesSlug: string;
  binomialName: string;
  targetSnapshotId: string;
  targetRegionSlug: string;
}

const StrictEvidenceLevelSchema = z.enum([
  'observed',
  'inferred',
  'uncertain',
  'model_reconstruction',
]);

const StrictVerificationStateSchema = z.enum([
  'verified',
  'provisional',
  'placeholder',
]);

const StrictLocalizedTextSchema = z.object({
  en: z.string(),
  es: z.string().nullable(),
});

const StrictAgeRangeSchema = z.object({
  olderMa: z.number(),
  youngerMa: z.number(),
});

const StrictCoordinatesSchema = z.object({
  lon: z.number(),
  lat: z.number(),
});

const StrictCitationRefSchema = z.object({
  label: z.string(),
  url: z.string().nullable(),
  year: z.number().int().nullable(),
});

const StrictScientificEvaluationSchema = z.object({
  status: StrictEvidenceLevelSchema,
  verificationState: StrictVerificationStateSchema,
  evidenceBasis: StrictLocalizedTextSchema,
  citations: z.array(StrictCitationRefSchema),
  notes: StrictLocalizedTextSchema.nullable(),
});

const StrictStoryClaimSchema = z.object({
  text: StrictLocalizedTextSchema,
  evidenceLevel: StrictEvidenceLevelSchema,
  verificationState: StrictVerificationStateSchema,
  citations: z.array(StrictCitationRefSchema),
});

const StrictChapterKindSchema = z.enum([
  'narrative',
  'comparison',
  'evidence_breakdown',
  'timeline_sequence',
  'ontogeny',
  'biomechanics',
  'ecology',
  'fossil_evidence',
  'adaptive_trait',
]);

const StrictStoryChapterSchema = z.object({
  id: z.string(),
  kind: StrictChapterKindSchema,
  title: StrictLocalizedTextSchema,
  summary: StrictLocalizedTextSchema,
  claims: z.array(StrictStoryClaimSchema),
  mediaId: z.string().nullable(),
  narrative: z
    .object({
      body: StrictLocalizedTextSchema,
    })
    .nullable(),
  comparison: z
    .object({
      items: z.array(
        z.object({
          label: StrictLocalizedTextSchema,
          metric: StrictLocalizedTextSchema,
          detail: StrictLocalizedTextSchema,
          evidenceLevel: StrictEvidenceLevelSchema,
        })
      ),
    })
    .nullable(),
  evidenceBreakdown: z
    .object({
      preservedElements: StrictLocalizedTextSchema,
      inferredElements: StrictLocalizedTextSchema,
      uncertainQuestions: StrictLocalizedTextSchema,
    })
    .nullable(),
  timelineSequence: z
    .object({
      stages: z.array(
        z.object({
          label: StrictLocalizedTextSchema,
          detail: StrictLocalizedTextSchema,
          evidenceLevel: StrictEvidenceLevelSchema,
        })
      ),
    })
    .nullable(),
  ontogeny: z
    .object({
      stages: z.array(
        z.object({
          stageName: StrictLocalizedTextSchema,
          estimatedSize: StrictLocalizedTextSchema,
          notes: StrictLocalizedTextSchema,
          evidenceLevel: StrictEvidenceLevelSchema,
        })
      ),
    })
    .nullable(),
  biomechanics: z
    .object({
      measurements: z.array(
        z.object({
          label: StrictLocalizedTextSchema,
          value: StrictLocalizedTextSchema,
          method: StrictLocalizedTextSchema,
          evidenceLevel: StrictEvidenceLevelSchema,
        })
      ),
    })
    .nullable(),
  ecology: z
    .object({
      coexistingTaxaNote: StrictLocalizedTextSchema,
      linkedSpeciesSlugs: z.array(z.string()),
    })
    .nullable(),
  fossilEvidence: z
    .object({
      recoveredSummary: StrictLocalizedTextSchema,
      reconstructedSummary: StrictLocalizedTextSchema,
      specimenIds: z.array(z.string()),
    })
    .nullable(),
  adaptiveTrait: z
    .object({
      traitName: StrictLocalizedTextSchema,
      evolutionaryContext: StrictLocalizedTextSchema,
    })
    .nullable(),
});

const StrictSpeciesSummarySchema = z.object({
  slug: z.string(),
  binomialName: z.string(),
  commonLabel: StrictLocalizedTextSchema.nullable(),
  cladeLabel: StrictLocalizedTextSchema,
  dietCategory: z.enum(['carnivore', 'herbivore', 'omnivore']),
  ageRangeMa: StrictAgeRangeSchema,
  regionSlugs: z.array(z.string()),
  hook: StrictLocalizedTextSchema,
  distinguishingFeature: StrictLocalizedTextSchema,
  ecologicalSummary: StrictLocalizedTextSchema,
  heroMediaId: z.string(),
  silhouetteMediaId: z.string().nullable(),
  scientificEvaluation: StrictScientificEvaluationSchema,
});

const StrictFossilSpecimenSchema = z.object({
  id: z.string(),
  catalogNumber: z.string(),
  nickname: z.string().nullable(),
  speciesSlug: z.string(),
  repository: z.string(),
  localityLabel: StrictLocalizedTextSchema,
  formation: z.string(),
  ageRangeMa: StrictAgeRangeSchema,
  localityPrecision: z.enum(['county', 'formation', 'verified_site']),
  coordinatesLonLat: StrictCoordinatesSchema,
  preservedMaterial: StrictLocalizedTextSchema,
  reconstructedNote: StrictLocalizedTextSchema,
  revealsNote: StrictLocalizedTextSchema,
  mediaId: z.string().nullable(),
  scientificEvaluation: StrictScientificEvaluationSchema,
});

const StrictResearchCitationSchema = z.object({
  label: z.string(),
  url: z.string().nullable(),
  doi: z.string().nullable(),
  year: z.number().int().nullable(),
});

/**
 * OpenAI-strict intermediate synthesis schema.
 * All object properties are required; optional fields use `.nullable()` instead of `.optional()`
 * so `codex exec --output-schema` accepts the generated JSON Schema without rejection.
 */
export const StrictSynthesisDraftSchema = z.object({
  speciesSlug: z.string(),
  targetSnapshotId: z.string(),
  summary: StrictSpeciesSummarySchema,
  story: z.object({
    speciesSlug: z.string(),
    subtitle: StrictLocalizedTextSchema,
    overview: StrictLocalizedTextSchema,
    chapters: z.array(StrictStoryChapterSchema),
  }),
  specimens: z.array(StrictFossilSpecimenSchema),
  citations: z.array(StrictResearchCitationSchema),
});

export type StrictSynthesisDraft = z.infer<typeof StrictSynthesisDraftSchema>;

type StrictLocalizedText = z.infer<typeof StrictLocalizedTextSchema>;
type StrictCitationRef = z.infer<typeof StrictCitationRefSchema>;
type StrictScientificEvaluation = z.infer<typeof StrictScientificEvaluationSchema>;
type StrictStoryChapter = z.infer<typeof StrictStoryChapterSchema>;

function mapLocalizedText(input: StrictLocalizedText): { en: string; es?: string } {
  const en = input.en.trim();
  const es = input.es?.trim();
  return es ? { en, es } : { en };
}

function normalizeOptionalString(value: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function normalizeDoi(value: string | null): string | undefined {
  const trimmed = normalizeOptionalString(value);
  if (!trimmed) return undefined;
  return trimmed
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();
}

function mapCitationRef(ref: StrictCitationRef): {
  label: string;
  url?: string;
  year?: number;
} {
  const mapped: { label: string; url?: string; year?: number } = {
    label: ref.label.trim(),
  };
  const url = normalizeOptionalString(ref.url);
  if (url) mapped.url = url;
  if (ref.year !== null) mapped.year = ref.year;
  return mapped;
}

function mapScientificEvaluation(evalInput: StrictScientificEvaluation) {
  const mapped: {
    status: StrictScientificEvaluation['status'];
    verificationState: StrictScientificEvaluation['verificationState'];
    evidenceBasis: { en: string; es?: string };
    citations: Array<{ label: string; url?: string; year?: number }>;
    notes?: { en: string; es?: string };
  } = {
    status: evalInput.status,
    verificationState: evalInput.verificationState,
    evidenceBasis: mapLocalizedText(evalInput.evidenceBasis),
    citations: evalInput.citations.map(mapCitationRef),
  };
  if (evalInput.notes) {
    mapped.notes = mapLocalizedText(evalInput.notes);
  }
  return mapped;
}

function mapStoryChapter(chapter: StrictStoryChapter) {
  const base = {
    id: chapter.id.trim(),
    title: mapLocalizedText(chapter.title),
    summary: mapLocalizedText(chapter.summary),
    claims: chapter.claims.map((claim) => ({
      text: mapLocalizedText(claim.text),
      evidenceLevel: claim.evidenceLevel,
      verificationState: claim.verificationState,
      citations: claim.citations.map(mapCitationRef),
    })),
    ...(normalizeOptionalString(chapter.mediaId)
      ? { mediaId: normalizeOptionalString(chapter.mediaId) }
      : {}),
  };

  switch (chapter.kind) {
    case 'narrative': {
      const body = chapter.narrative?.body ?? chapter.summary;
      return {
        ...base,
        kind: 'narrative' as const,
        body: mapLocalizedText(body),
      };
    }
    case 'comparison': {
      if (!chapter.comparison) {
        throw new Error(`Chapter "${chapter.id}" has kind="comparison" but comparison payload is null.`);
      }
      return {
        ...base,
        kind: 'comparison' as const,
        items: chapter.comparison.items.map((item) => ({
          label: mapLocalizedText(item.label),
          metric: mapLocalizedText(item.metric),
          detail: mapLocalizedText(item.detail),
          evidenceLevel: item.evidenceLevel,
        })),
      };
    }
    case 'evidence_breakdown': {
      if (!chapter.evidenceBreakdown) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="evidence_breakdown" but evidenceBreakdown payload is null.`
        );
      }
      return {
        ...base,
        kind: 'evidence_breakdown' as const,
        preservedElements: mapLocalizedText(chapter.evidenceBreakdown.preservedElements),
        inferredElements: mapLocalizedText(chapter.evidenceBreakdown.inferredElements),
        uncertainQuestions: mapLocalizedText(chapter.evidenceBreakdown.uncertainQuestions),
      };
    }
    case 'timeline_sequence': {
      if (!chapter.timelineSequence) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="timeline_sequence" but timelineSequence payload is null.`
        );
      }
      return {
        ...base,
        kind: 'timeline_sequence' as const,
        stages: chapter.timelineSequence.stages.map((stage) => ({
          label: mapLocalizedText(stage.label),
          detail: mapLocalizedText(stage.detail),
          evidenceLevel: stage.evidenceLevel,
        })),
      };
    }
    case 'ontogeny': {
      if (!chapter.ontogeny) {
        throw new Error(`Chapter "${chapter.id}" has kind="ontogeny" but ontogeny payload is null.`);
      }
      return {
        ...base,
        kind: 'ontogeny' as const,
        stages: chapter.ontogeny.stages.map((stage) => ({
          stageName: mapLocalizedText(stage.stageName),
          estimatedSize: mapLocalizedText(stage.estimatedSize),
          notes: mapLocalizedText(stage.notes),
          evidenceLevel: stage.evidenceLevel,
        })),
      };
    }
    case 'biomechanics': {
      if (!chapter.biomechanics) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="biomechanics" but biomechanics payload is null.`
        );
      }
      return {
        ...base,
        kind: 'biomechanics' as const,
        measurements: chapter.biomechanics.measurements.map((m) => ({
          label: mapLocalizedText(m.label),
          value: mapLocalizedText(m.value),
          method: mapLocalizedText(m.method),
          evidenceLevel: m.evidenceLevel,
        })),
      };
    }
    case 'ecology': {
      if (!chapter.ecology) {
        throw new Error(`Chapter "${chapter.id}" has kind="ecology" but ecology payload is null.`);
      }
      return {
        ...base,
        kind: 'ecology' as const,
        coexistingTaxaNote: mapLocalizedText(chapter.ecology.coexistingTaxaNote),
        linkedSpeciesSlugs: chapter.ecology.linkedSpeciesSlugs.map((s) => s.trim()),
      };
    }
    case 'fossil_evidence': {
      if (!chapter.fossilEvidence) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="fossil_evidence" but fossilEvidence payload is null.`
        );
      }
      return {
        ...base,
        kind: 'fossil_evidence' as const,
        recoveredSummary: mapLocalizedText(chapter.fossilEvidence.recoveredSummary),
        reconstructedSummary: mapLocalizedText(chapter.fossilEvidence.reconstructedSummary),
        specimenIds: chapter.fossilEvidence.specimenIds.map((s) => s.trim()),
      };
    }
    case 'adaptive_trait': {
      if (!chapter.adaptiveTrait) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="adaptive_trait" but adaptiveTrait payload is null.`
        );
      }
      return {
        ...base,
        kind: 'adaptive_trait' as const,
        traitName: mapLocalizedText(chapter.adaptiveTrait.traitName),
        evolutionaryContext: mapLocalizedText(chapter.adaptiveTrait.evolutionaryContext),
      };
    }
  }
}

/**
 * Pure deterministic mapper converting an OpenAI-strict `StrictSynthesisDraft`
 * into a validated `ResearchDraft` with computed `doiCoverage`.
 */
export function mapStrictDraftToResearchDraft(
  strictDraft: StrictSynthesisDraft
): ResearchDraft {
  const citations: ResearchCitation[] = strictDraft.citations.map((c) => {
    const mapped: ResearchCitation = {
      label: c.label.trim(),
    };
    const url = normalizeOptionalString(c.url);
    const doi = normalizeDoi(c.doi);
    if (url) mapped.url = url;
    if (doi) mapped.doi = doi;
    if (c.year !== null) mapped.year = c.year;
    return mapped;
  });

  const totalCitations = citations.length;
  const citationsWithDoi = citations.filter((c) => Boolean(c.doi)).length;
  const citationsWithNonDoiUrl = citations.filter((c) => !c.doi && Boolean(c.url)).length;
  const coverageRatio =
    totalCitations > 0 ? Number((citationsWithDoi / totalCitations).toFixed(4)) : 0;

  const candidate = {
    speciesSlug: strictDraft.speciesSlug.trim(),
    targetSnapshotId: strictDraft.targetSnapshotId.trim(),
    summary: {
      slug: strictDraft.summary.slug.trim(),
      binomialName: strictDraft.summary.binomialName.trim(),
      ...(strictDraft.summary.commonLabel
        ? { commonLabel: mapLocalizedText(strictDraft.summary.commonLabel) }
        : {}),
      cladeLabel: mapLocalizedText(strictDraft.summary.cladeLabel),
      dietCategory: strictDraft.summary.dietCategory,
      ageRangeMa: [
        strictDraft.summary.ageRangeMa.olderMa,
        strictDraft.summary.ageRangeMa.youngerMa,
      ] as [number, number],
      regionSlugs: strictDraft.summary.regionSlugs.map((r) => r.trim()),
      hook: mapLocalizedText(strictDraft.summary.hook),
      distinguishingFeature: mapLocalizedText(strictDraft.summary.distinguishingFeature),
      ecologicalSummary: mapLocalizedText(strictDraft.summary.ecologicalSummary),
      heroMediaId: strictDraft.summary.heroMediaId.trim(),
      ...(normalizeOptionalString(strictDraft.summary.silhouetteMediaId)
        ? { silhouetteMediaId: normalizeOptionalString(strictDraft.summary.silhouetteMediaId) }
        : {}),
      scientificEvaluation: mapScientificEvaluation(strictDraft.summary.scientificEvaluation),
    },
    story: {
      speciesSlug: strictDraft.story.speciesSlug.trim(),
      subtitle: mapLocalizedText(strictDraft.story.subtitle),
      overview: mapLocalizedText(strictDraft.story.overview),
      chapters: strictDraft.story.chapters.map(mapStoryChapter),
    },
    specimens: strictDraft.specimens.map((spec) => ({
      id: spec.id.trim(),
      catalogNumber: spec.catalogNumber.trim(),
      ...(normalizeOptionalString(spec.nickname)
        ? { nickname: normalizeOptionalString(spec.nickname) }
        : {}),
      speciesSlug: spec.speciesSlug.trim(),
      repository: spec.repository.trim(),
      localityLabel: mapLocalizedText(spec.localityLabel),
      formation: spec.formation.trim(),
      ageRangeMa: [spec.ageRangeMa.olderMa, spec.ageRangeMa.youngerMa] as [number, number],
      localityPrecision: spec.localityPrecision,
      coordinatesLonLat: [
        spec.coordinatesLonLat.lon,
        spec.coordinatesLonLat.lat,
      ] as [number, number],
      preservedMaterial: mapLocalizedText(spec.preservedMaterial),
      reconstructedNote: mapLocalizedText(spec.reconstructedNote),
      revealsNote: mapLocalizedText(spec.revealsNote),
      ...(normalizeOptionalString(spec.mediaId)
        ? { mediaId: normalizeOptionalString(spec.mediaId) }
        : {}),
      scientificEvaluation: mapScientificEvaluation(spec.scientificEvaluation),
    })),
    citations,
    doiCoverage: {
      totalCitations,
      citationsWithDoi,
      citationsWithNonDoiUrl,
      coverageRatio,
    },
  };

  return ResearchDraftSchema.parse(candidate);
}

const SHARED_SYNTHESIS_INSTRUCTIONS = [
  'SCIENTIFIC NEUTRALITY AND EPISTEMIC RULES:',
  '1. Treat all taxonomic, paleoecological, and stratigraphic questions—including active scientific debates (for example, Tyrannosaurus ontogeny vs. Nanotyrannus, Spinosaurus aquatic vs. semiaquatic locomotion/ecology, or Metriacanthosaurus holotype scarcity)—as OPEN HYPOTHESES to evaluate from verifiable sources. NEVER adopt predetermined conclusions or flatten active debates.',
  '2. Do NOT penalize legitimate fossil or media scarcity. When material is fragmentary (e.g., an isolated holotype or partial skeleton), state clearly what is directly preserved (`observed`), what is biomechanically or phylogenetically `inferred`, and what remains `uncertain`.',
  '3. Never mix incompatible geological ages or formations. Keep `ageRangeMa` ordered `[olderMa, youngerMa]` with `olderMa >= youngerMa`, and ensure specimen localities and formations match the taxon.',
  '4. Keep `verificationState` honest: use `"provisional"` for synthesized claims pending independent verification (or `"verified"` only when directly backed by a persistent primary source citation), and never pair `"placeholder"` with `"observed"`.',
  '5. Choose story chapter `kind` values that genuinely fit this taxon’s fossil record (e.g., `fossil_evidence`, `evidence_breakdown`, `ontogeny`, `biomechanics`, `ecology`, `adaptive_trait`, `comparison`, `timeline_sequence`, `narrative`). Populate ONLY the payload object matching each chapter’s `kind` and set the other 8 kind-specific payload fields to `null`.',
  '6. Provide lowercase hyphenated slugs (`^[a-z0-9-]+$`) for all IDs (`speciesSlug`, `summary.slug`, `heroMediaId`, chapter `id`, specimen `id`). Use `summary.regionSlugs` containing the target region slug.',
  '7. Every entry in `citations` must include a persistent `https://` URL and/or a bare `doi` (e.g., `10.1038/nature12345`). Every claim and specimen must cite at least one source.',
  '8. Output ONLY valid JSON conforming strictly to the provided output schema.',
].join('\n');

export function buildArmAPrompt(
  dossierJson: string,
  taxon: SynthesisTaxonTarget
): string {
  return [
    `You are a paleontology research synthesizer for Evofera (Arm A: Seed-Dossier-Grounded Synthesis).`,
    `Target taxon: ${taxon.binomialName} (speciesSlug="${taxon.speciesSlug}", targetSnapshotId="${taxon.targetSnapshotId}", targetRegionSlug="${taxon.targetRegionSlug}").`,
    '',
    'Synthesize a complete species research draft grounded in the curated Seed Dossier provided below.',
    'Do not invent specimens, localities, DOIs, or URLs not supported by the supplied sources. If the dossier leaves a question unresolved or shows competing interpretations, represent that uncertainty explicitly.',
    '',
    SHARED_SYNTHESIS_INSTRUCTIONS,
    '',
    '=== SEED DOSSIER JSON ===',
    dossierJson,
    '=== END SEED DOSSIER JSON ===',
  ].join('\n');
}

export function buildArmBPrompt(taxon: SynthesisTaxonTarget): string {
  return [
    `You are a paleontology research synthesizer for Evofera (Arm B: Agent-Led Open-Web Synthesis).`,
    `Target taxon: ${taxon.binomialName} (speciesSlug="${taxon.speciesSlug}", targetSnapshotId="${taxon.targetSnapshotId}", targetRegionSlug="${taxon.targetRegionSlug}").`,
    '',
    'No seed dossier is provided. Use live web search to consult verifiable primary paleontological literature, museum specimen catalogs, and Paleobiology Database (PBDB) records for this taxon, then synthesize a complete species research draft.',
    'Cite only real, verifiable sources and DOIs/URLs you actually retrieved. Do not fabricate specimen numbers, coordinates, or citations.',
    '',
    SHARED_SYNTHESIS_INSTRUCTIONS,
  ].join('\n');
}

export function verifyStrictJsonSchema(
  jsonSchema: Record<string, unknown>,
  nodePath: string = '$'
): string[] {
  const issues: string[] = [];
  if (jsonSchema.type === 'object' && jsonSchema.properties && typeof jsonSchema.properties === 'object') {
    const props = Object.keys(jsonSchema.properties as Record<string, unknown>);
    const required = Array.isArray(jsonSchema.required) ? (jsonSchema.required as string[]) : [];
    for (const prop of props) {
      if (!required.includes(prop)) {
        issues.push(`${nodePath}: property "${prop}" is missing from required[]`);
      }
      const child = (jsonSchema.properties as Record<string, unknown>)[prop];
      if (child && typeof child === 'object') {
        issues.push(...verifyStrictJsonSchema(child as Record<string, unknown>, `${nodePath}.${prop}`));
      }
    }
    if (jsonSchema.additionalProperties !== false) {
      issues.push(`${nodePath}: additionalProperties must be false`);
    }
  }
  if (jsonSchema.items && typeof jsonSchema.items === 'object') {
    issues.push(
      ...verifyStrictJsonSchema(jsonSchema.items as Record<string, unknown>, `${nodePath}[]`)
    );
  }
  if (Array.isArray(jsonSchema.anyOf)) {
    jsonSchema.anyOf.forEach((branch, idx) => {
      if (branch && typeof branch === 'object') {
        issues.push(
          ...verifyStrictJsonSchema(branch as Record<string, unknown>, `${nodePath}.anyOf[${idx}]`)
        );
      }
    });
  }
  return issues;
}

const isEntrypoint =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint && process.argv.includes('--self-check')) {
  const jsonSchema = z.toJSONSchema(StrictSynthesisDraftSchema) as Record<string, unknown>;
  const schemaIssues = verifyStrictJsonSchema(jsonSchema);
  if (schemaIssues.length > 0) {
    console.error('StrictSynthesisDraftSchema JSON Schema issues:', schemaIssues);
    process.exit(1);
  }

  const sampleStrict: StrictSynthesisDraft = {
    speciesSlug: 'metriacanthosaurus-parkeri',
    targetSnapshotId: 'oxfordian-160ma',
    summary: {
      slug: 'metriacanthosaurus-parkeri',
      binomialName: 'Metriacanthosaurus parkeri',
      commonLabel: { en: 'Metriacanthosaurus', es: null },
      cladeLabel: { en: 'Theropoda: Metriacanthosauridae', es: 'Theropoda: Metriacanthosauridae' },
      dietCategory: 'carnivore',
      ageRangeMa: { olderMa: 163.5, youngerMa: 157.3 },
      regionSlugs: ['oxford-clay'],
      hook: {
        en: 'An Upper Jurassic theropod known primarily from a fragmentary holotype.',
        es: null,
      },
      distinguishingFeature: {
        en: 'Moderately tall neural spines on the dorsal and caudal vertebrae.',
        es: null,
      },
      ecologicalSummary: {
        en: 'Medium-to-large theropod from the marine-influenced Oxford Clay Formation.',
        es: null,
      },
      heroMediaId: 'metriacanthosaurus-parkeri-hero',
      silhouetteMediaId: null,
      scientificEvaluation: {
        status: 'observed',
        verificationState: 'provisional',
        evidenceBasis: { en: 'Holotype OUMNH J.12144 postcranial skeleton.', es: null },
        citations: [
          {
            label: 'von Huene (1923)',
            url: 'https://doi.org/10.1080/00222932308632965',
            year: 1923,
          },
        ],
        notes: null,
      },
    },
    story: {
      speciesSlug: 'metriacanthosaurus-parkeri',
      subtitle: { en: 'A fragmentary Jurassic predator', es: null },
      overview: {
        en: 'Metriacanthosaurus parkeri is known from postcranial remains in the Oxford Clay.',
        es: null,
      },
      chapters: [
        {
          id: 'holotype-record',
          kind: 'fossil_evidence',
          title: { en: 'The Holotype Record', es: null },
          summary: { en: 'What OUMNH J.12144 directly preserves.', es: null },
          claims: [
            {
              text: {
                en: 'The holotype includes dorsal, sacral, and caudal vertebrae, pelvis, and hindlimb bones.',
                es: null,
              },
              evidenceLevel: 'observed',
              verificationState: 'provisional',
              citations: [
                {
                  label: 'Walker (1964)',
                  url: 'https://doi.org/10.1098/rstb.1964.0009',
                  year: 1964,
                },
              ],
            },
          ],
          mediaId: null,
          narrative: null,
          comparison: null,
          evidenceBreakdown: null,
          timelineSequence: null,
          ontogeny: null,
          biomechanics: null,
          ecology: null,
          fossilEvidence: {
            recoveredSummary: { en: 'Postcranial elements of OUMNH J.12144.', es: null },
            reconstructedSummary: { en: 'Skull and forelimb proportions remain unpreserved.', es: null },
            specimenIds: ['oumnh-j-12144'],
          },
          adaptiveTrait: null,
        },
      ],
    },
    specimens: [
      {
        id: 'oumnh-j-12144',
        catalogNumber: 'OUMNH J.12144',
        nickname: null,
        speciesSlug: 'metriacanthosaurus-parkeri',
        repository: 'Oxford University Museum of Natural History',
        localityLabel: { en: 'Jordan Cliff, Weymouth, Dorset, UK', es: null },
        formation: 'Oxford Clay Formation',
        ageRangeMa: { olderMa: 163.5, youngerMa: 157.3 },
        localityPrecision: 'formation',
        coordinatesLonLat: { lon: -2.43, lat: 50.63 },
        preservedMaterial: { en: 'Partial postcranial skeleton.', es: null },
        reconstructedNote: { en: 'Cranium unknown from holotype.', es: null },
        revealsNote: { en: 'Neural spine height and pelvic anatomy.', es: null },
        mediaId: null,
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'provisional',
          evidenceBasis: { en: 'Museum holotype catalog and redescription.', es: null },
          citations: [
            {
              label: 'Walker (1964)',
              url: 'https://doi.org/10.1098/rstb.1964.0009',
              year: 1964,
            },
          ],
          notes: null,
        },
      },
    ],
    citations: [
      {
        label: 'Walker (1964) - Triassic reptiles from the Elgin area',
        url: 'https://doi.org/10.1098/rstb.1964.0009',
        doi: 'https://doi.org/10.1098/rstb.1964.0009',
        year: 1964,
      },
      {
        label: 'OUMNH Specimen Record',
        url: 'https://oumnh.ox.ac.uk/collections-online',
        doi: null,
        year: null,
      },
    ],
  };

  const parsedStrict = StrictSynthesisDraftSchema.parse(sampleStrict);
  const draft = mapStrictDraftToResearchDraft(parsedStrict);

  const schemaOutPath = path.resolve(
    process.cwd(),
    'tmp',
    'phase-5a',
    'schemas',
    'strict-synthesis-draft.schema.json'
  );
  fs.mkdirSync(path.dirname(schemaOutPath), { recursive: true });
  fs.writeFileSync(schemaOutPath, `${JSON.stringify(jsonSchema, null, 2)}\n`, 'utf8');

  console.log(
    JSON.stringify(
      {
        ok: true,
        strictSchemaIssues: schemaIssues.length,
        doiCoverage: draft.doiCoverage,
        schemaOutPath,
      },
      null,
      2
    )
  );
  process.exit(0);
}
