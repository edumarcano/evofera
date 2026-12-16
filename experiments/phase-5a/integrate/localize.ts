import { createRequire } from 'node:module';
import { z } from 'zod';
import type * as ScienceSchemas from '../../../src/lib/schemas/science';
import type * as Phase5aSchemas from '../schemas';
import type { LocalizedText } from '../../../src/lib/schemas/science';
import type { ResearchDraft, VerificationReport } from '../schemas';

const require = createRequire(import.meta.url);
const { ResearchDraftSchema } = require('../schemas.ts') as typeof Phase5aSchemas;
const _science = require('../../../src/lib/schemas/science.ts') as typeof ScienceSchemas;
void _science;

export const StrictChapterLocalizationSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  claims: z.array(z.string()),
  body: z.string().nullable(),
  items: z
    .array(
      z.object({
        label: z.string(),
        metric: z.string(),
        detail: z.string(),
      })
    )
    .nullable(),
  preservedElements: z.string().nullable(),
  inferredElements: z.string().nullable(),
  uncertainQuestions: z.string().nullable(),
  timelineStages: z
    .array(
      z.object({
        label: z.string(),
        detail: z.string(),
      })
    )
    .nullable(),
  ontogenyStages: z
    .array(
      z.object({
        stageName: z.string(),
        estimatedSize: z.string(),
        notes: z.string(),
      })
    )
    .nullable(),
  measurements: z
    .array(
      z.object({
        label: z.string(),
        value: z.string(),
        method: z.string(),
      })
    )
    .nullable(),
  coexistingTaxaNote: z.string().nullable(),
  recoveredSummary: z.string().nullable(),
  reconstructedSummary: z.string().nullable(),
  traitName: z.string().nullable(),
  evolutionaryContext: z.string().nullable(),
});

export const StrictSpecimenLocalizationSchema = z.object({
  id: z.string(),
  localityLabel: z.string(),
  preservedMaterial: z.string(),
  reconstructedNote: z.string(),
  revealsNote: z.string(),
  scientificEvaluationNotes: z.string().nullable(),
});

export const StrictSpanishLocalizationSchema = z.object({
  speciesSlug: z.string(),
  summary: z.object({
    commonLabel: z.string().nullable(),
    cladeLabel: z.string(),
    hook: z.string(),
    distinguishingFeature: z.string(),
    ecologicalSummary: z.string(),
    scientificEvaluationNotes: z.string().nullable(),
  }),
  story: z.object({
    subtitle: z.string(),
    overview: z.string(),
    chapters: z.array(StrictChapterLocalizationSchema),
  }),
  specimens: z.array(StrictSpecimenLocalizationSchema),
});

export type StrictSpanishLocalization = z.infer<typeof StrictSpanishLocalizationSchema>;
export type StrictChapterLocalization = z.infer<typeof StrictChapterLocalizationSchema>;
export type StrictSpecimenLocalization = z.infer<typeof StrictSpecimenLocalizationSchema>;

export function buildSpanishLocalizationPrompt(
  draft: ResearchDraft,
  verificationReport?: VerificationReport
): string {
  if (
    verificationReport &&
    verificationReport.overallVerdict !== 'pass' &&
    verificationReport.overallVerdict !== 'pass_with_caveats'
  ) {
    throw new Error(
      `Cannot localize unverified draft "${draft.speciesSlug}" (verdict: ${verificationReport.overallVerdict}).`
    );
  }

  const sourcePayload = {
    speciesSlug: draft.speciesSlug,
    summary: {
      commonLabel: draft.summary.commonLabel?.en ?? null,
      cladeLabel: draft.summary.cladeLabel.en,
      hook: draft.summary.hook.en,
      distinguishingFeature: draft.summary.distinguishingFeature.en,
      ecologicalSummary: draft.summary.ecologicalSummary.en,
      scientificEvaluationNotes: draft.summary.scientificEvaluation.notes?.en ?? null,
    },
    story: {
      subtitle: draft.story.subtitle.en,
      overview: draft.story.overview.en,
      chapters: draft.story.chapters.map((chapter) => ({
        id: chapter.id,
        kind: chapter.kind,
        title: chapter.title.en,
        summary: chapter.summary.en,
        claims: chapter.claims.map((claim) => claim.text.en),
        body: chapter.kind === 'narrative' ? chapter.body.en : null,
        items:
          chapter.kind === 'comparison'
            ? chapter.items.map((item) => ({
                label: item.label.en,
                metric: item.metric.en,
                detail: item.detail.en,
              }))
            : null,
        preservedElements:
          chapter.kind === 'evidence_breakdown' ? chapter.preservedElements.en : null,
        inferredElements:
          chapter.kind === 'evidence_breakdown' ? chapter.inferredElements.en : null,
        uncertainQuestions:
          chapter.kind === 'evidence_breakdown' ? chapter.uncertainQuestions.en : null,
        timelineStages:
          chapter.kind === 'timeline_sequence'
            ? chapter.stages.map((stage) => ({
                label: stage.label.en,
                detail: stage.detail.en,
              }))
            : null,
        ontogenyStages:
          chapter.kind === 'ontogeny'
            ? chapter.stages.map((stage) => ({
                stageName: stage.stageName.en,
                estimatedSize: stage.estimatedSize.en,
                notes: stage.notes.en,
              }))
            : null,
        measurements:
          chapter.kind === 'biomechanics'
            ? chapter.measurements.map((measurement) => ({
                label: measurement.label.en,
                value: measurement.value.en,
                method: measurement.method.en,
              }))
            : null,
        coexistingTaxaNote:
          chapter.kind === 'ecology' ? chapter.coexistingTaxaNote.en : null,
        recoveredSummary:
          chapter.kind === 'fossil_evidence' ? chapter.recoveredSummary.en : null,
        reconstructedSummary:
          chapter.kind === 'fossil_evidence' ? chapter.reconstructedSummary.en : null,
        traitName: chapter.kind === 'adaptive_trait' ? chapter.traitName.en : null,
        evolutionaryContext:
          chapter.kind === 'adaptive_trait' ? chapter.evolutionaryContext.en : null,
      })),
    },
    specimens: draft.specimens.map((specimen) => ({
      id: specimen.id,
      localityLabel: specimen.localityLabel.en,
      preservedMaterial: specimen.preservedMaterial.en,
      reconstructedNote: specimen.reconstructedNote.en,
      revealsNote: specimen.revealsNote.en,
      scientificEvaluationNotes: specimen.scientificEvaluation.notes?.en ?? null,
    })),
  };

  return [
    'Translate the verified English (en) paleontological content below into natural, scientifically accurate Spanish (es).',
    'Rules:',
    '- Translate ONLY the prose fields into Spanish; keep binomial names, catalog numbers, formation names, and numeric values exact.',
    '- Do NOT invent, strengthen, or weaken any scientific claim or certainty.',
    '- Preserve every chapter id and specimen id verbatim, and set unused chapter-kind fields to null.',
    '- Return JSON matching StrictSpanishLocalizationSchema.',
    '',
    JSON.stringify(sourcePayload, null, 2),
  ].join('\n');
}

function withEs(text: LocalizedText, esValue: string | null, fieldPath: string): LocalizedText {
  if (esValue === null || esValue.trim().length === 0) {
    throw new Error(`Missing Spanish translation for required field "${fieldPath}".`);
  }
  return {
    en: text.en,
    es: esValue.trim(),
  };
}

function withOptionalEs(
  text: LocalizedText | undefined,
  esValue: string | null,
  fieldPath: string
): LocalizedText | undefined {
  if (!text) return undefined;
  return withEs(text, esValue, fieldPath);
}

export function applySpanishLocalization(
  draft: ResearchDraft,
  translations: StrictSpanishLocalization
): ResearchDraft {
  const parsedTranslations = StrictSpanishLocalizationSchema.parse(translations);
  if (parsedTranslations.speciesSlug !== draft.speciesSlug) {
    throw new Error(
      `Localization speciesSlug mismatch: expected "${draft.speciesSlug}", got "${parsedTranslations.speciesSlug}".`
    );
  }

  const next = structuredClone(draft);

  next.summary.commonLabel = withOptionalEs(
    next.summary.commonLabel,
    parsedTranslations.summary.commonLabel,
    'summary.commonLabel'
  );
  next.summary.cladeLabel = withEs(
    next.summary.cladeLabel,
    parsedTranslations.summary.cladeLabel,
    'summary.cladeLabel'
  );
  next.summary.hook = withEs(
    next.summary.hook,
    parsedTranslations.summary.hook,
    'summary.hook'
  );
  next.summary.distinguishingFeature = withEs(
    next.summary.distinguishingFeature,
    parsedTranslations.summary.distinguishingFeature,
    'summary.distinguishingFeature'
  );
  next.summary.ecologicalSummary = withEs(
    next.summary.ecologicalSummary,
    parsedTranslations.summary.ecologicalSummary,
    'summary.ecologicalSummary'
  );
  next.summary.scientificEvaluation.notes = withOptionalEs(
    next.summary.scientificEvaluation.notes,
    parsedTranslations.summary.scientificEvaluationNotes,
    'summary.scientificEvaluation.notes'
  );

  next.story.subtitle = withEs(
    next.story.subtitle,
    parsedTranslations.story.subtitle,
    'story.subtitle'
  );
  next.story.overview = withEs(
    next.story.overview,
    parsedTranslations.story.overview,
    'story.overview'
  );

  const chapterById = new Map(
    parsedTranslations.story.chapters.map((chapter) => [chapter.id, chapter])
  );

  next.story.chapters = next.story.chapters.map((chapter) => {
    const tr = chapterById.get(chapter.id);
    if (!tr) {
      throw new Error(`Missing Spanish translation for story chapter "${chapter.id}".`);
    }
    if (tr.claims.length !== chapter.claims.length) {
      throw new Error(
        `Claim count mismatch in chapter "${chapter.id}": expected ${chapter.claims.length}, got ${tr.claims.length}.`
      );
    }

    const localizedClaims = chapter.claims.map((claim, idx) => ({
      ...claim,
      text: withEs(claim.text, tr.claims[idx] ?? null, `story.chapters.${chapter.id}.claims[${idx}]`),
    }));

    const localizedTitle = withEs(chapter.title, tr.title, `story.chapters.${chapter.id}.title`);
    const localizedSummary = withEs(
      chapter.summary,
      tr.summary,
      `story.chapters.${chapter.id}.summary`
    );

    switch (chapter.kind) {
      case 'narrative':
        return {
          ...chapter,
          title: localizedTitle,
          summary: localizedSummary,
          claims: localizedClaims,
          body: withEs(chapter.body, tr.body, `story.chapters.${chapter.id}.body`),
        };
      case 'comparison': {
        if (!tr.items || tr.items.length !== chapter.items.length) {
          throw new Error(`Comparison items mismatch in chapter "${chapter.id}".`);
        }
        return {
          ...chapter,
          title: localizedTitle,
          summary: localizedSummary,
          claims: localizedClaims,
          items: chapter.items.map((item, idx) => ({
            ...item,
            label: withEs(item.label, tr.items![idx].label, `story.chapters.${chapter.id}.items[${idx}].label`),
            metric: withEs(item.metric, tr.items![idx].metric, `story.chapters.${chapter.id}.items[${idx}].metric`),
            detail: withEs(item.detail, tr.items![idx].detail, `story.chapters.${chapter.id}.items[${idx}].detail`),
          })),
        };
      }
      case 'evidence_breakdown':
        return {
          ...chapter,
          title: localizedTitle,
          summary: localizedSummary,
          claims: localizedClaims,
          preservedElements: withEs(
            chapter.preservedElements,
            tr.preservedElements,
            `story.chapters.${chapter.id}.preservedElements`
          ),
          inferredElements: withEs(
            chapter.inferredElements,
            tr.inferredElements,
            `story.chapters.${chapter.id}.inferredElements`
          ),
          uncertainQuestions: withEs(
            chapter.uncertainQuestions,
            tr.uncertainQuestions,
            `story.chapters.${chapter.id}.uncertainQuestions`
          ),
        };
      case 'timeline_sequence': {
        if (!tr.timelineStages || tr.timelineStages.length !== chapter.stages.length) {
          throw new Error(`Timeline stages mismatch in chapter "${chapter.id}".`);
        }
        return {
          ...chapter,
          title: localizedTitle,
          summary: localizedSummary,
          claims: localizedClaims,
          stages: chapter.stages.map((stage, idx) => ({
            ...stage,
            label: withEs(stage.label, tr.timelineStages![idx].label, `story.chapters.${chapter.id}.stages[${idx}].label`),
            detail: withEs(stage.detail, tr.timelineStages![idx].detail, `story.chapters.${chapter.id}.stages[${idx}].detail`),
          })),
        };
      }
      case 'ontogeny': {
        if (!tr.ontogenyStages || tr.ontogenyStages.length !== chapter.stages.length) {
          throw new Error(`Ontogeny stages mismatch in chapter "${chapter.id}".`);
        }
        return {
          ...chapter,
          title: localizedTitle,
          summary: localizedSummary,
          claims: localizedClaims,
          stages: chapter.stages.map((stage, idx) => ({
            ...stage,
            stageName: withEs(
              stage.stageName,
              tr.ontogenyStages![idx].stageName,
              `story.chapters.${chapter.id}.stages[${idx}].stageName`
            ),
            estimatedSize: withEs(
              stage.estimatedSize,
              tr.ontogenyStages![idx].estimatedSize,
              `story.chapters.${chapter.id}.stages[${idx}].estimatedSize`
            ),
            notes: withEs(
              stage.notes,
              tr.ontogenyStages![idx].notes,
              `story.chapters.${chapter.id}.stages[${idx}].notes`
            ),
          })),
        };
      }
      case 'biomechanics': {
        if (!tr.measurements || tr.measurements.length !== chapter.measurements.length) {
          throw new Error(`Biomechanics measurements mismatch in chapter "${chapter.id}".`);
        }
        return {
          ...chapter,
          title: localizedTitle,
          summary: localizedSummary,
          claims: localizedClaims,
          measurements: chapter.measurements.map((measurement, idx) => ({
            ...measurement,
            label: withEs(
              measurement.label,
              tr.measurements![idx].label,
              `story.chapters.${chapter.id}.measurements[${idx}].label`
            ),
            value: withEs(
              measurement.value,
              tr.measurements![idx].value,
              `story.chapters.${chapter.id}.measurements[${idx}].value`
            ),
            method: withEs(
              measurement.method,
              tr.measurements![idx].method,
              `story.chapters.${chapter.id}.measurements[${idx}].method`
            ),
          })),
        };
      }
      case 'ecology':
        return {
          ...chapter,
          title: localizedTitle,
          summary: localizedSummary,
          claims: localizedClaims,
          coexistingTaxaNote: withEs(
            chapter.coexistingTaxaNote,
            tr.coexistingTaxaNote,
            `story.chapters.${chapter.id}.coexistingTaxaNote`
          ),
        };
      case 'fossil_evidence':
        return {
          ...chapter,
          title: localizedTitle,
          summary: localizedSummary,
          claims: localizedClaims,
          recoveredSummary: withEs(
            chapter.recoveredSummary,
            tr.recoveredSummary,
            `story.chapters.${chapter.id}.recoveredSummary`
          ),
          reconstructedSummary: withEs(
            chapter.reconstructedSummary,
            tr.reconstructedSummary,
            `story.chapters.${chapter.id}.reconstructedSummary`
          ),
        };
      case 'adaptive_trait':
        return {
          ...chapter,
          title: localizedTitle,
          summary: localizedSummary,
          claims: localizedClaims,
          traitName: withEs(
            chapter.traitName,
            tr.traitName,
            `story.chapters.${chapter.id}.traitName`
          ),
          evolutionaryContext: withEs(
            chapter.evolutionaryContext,
            tr.evolutionaryContext,
            `story.chapters.${chapter.id}.evolutionaryContext`
          ),
        };
    }
  });

  const specimenById = new Map(
    parsedTranslations.specimens.map((specimen) => [specimen.id, specimen])
  );

  next.specimens = next.specimens.map((specimen) => {
    const tr = specimenById.get(specimen.id);
    if (!tr) {
      throw new Error(`Missing Spanish translation for specimen "${specimen.id}".`);
    }
    return {
      ...specimen,
      localityLabel: withEs(specimen.localityLabel, tr.localityLabel, `specimens.${specimen.id}.localityLabel`),
      preservedMaterial: withEs(
        specimen.preservedMaterial,
        tr.preservedMaterial,
        `specimens.${specimen.id}.preservedMaterial`
      ),
      reconstructedNote: withEs(
        specimen.reconstructedNote,
        tr.reconstructedNote,
        `specimens.${specimen.id}.reconstructedNote`
      ),
      revealsNote: withEs(specimen.revealsNote, tr.revealsNote, `specimens.${specimen.id}.revealsNote`),
      scientificEvaluation: {
        ...specimen.scientificEvaluation,
        notes: withOptionalEs(
          specimen.scientificEvaluation.notes,
          tr.scientificEvaluationNotes,
          `specimens.${specimen.id}.scientificEvaluation.notes`
        ),
      },
    };
  });

  return ResearchDraftSchema.parse(next);
}

function canonicalJson(val: unknown): string {
  if (Array.isArray(val)) {
    return `[${val.map((item) => canonicalJson(item)).join(',')}]`;
  }
  if (val !== null && typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(val);
}

function assertByteEqual(label: string, beforeVal: unknown, afterVal: unknown): void {
  const beforeJson = canonicalJson(beforeVal);
  const afterJson = canonicalJson(afterVal);
  if (beforeJson !== afterJson) {
    throw new Error(
      `Localization structural invariance violated for "${label}": before=${beforeJson}, after=${afterJson}`
    );
  }
}

export function assertLocalizationStructuralInvariance(
  beforeDraft: ResearchDraft,
  afterDraft: ResearchDraft
): void {
  assertByteEqual('targetSnapshotId', beforeDraft.targetSnapshotId, afterDraft.targetSnapshotId);
  assertByteEqual('speciesSlug', beforeDraft.speciesSlug, afterDraft.speciesSlug);
  assertByteEqual('summary.ageRangeMa', beforeDraft.summary.ageRangeMa, afterDraft.summary.ageRangeMa);
  assertByteEqual(
    'summary.scientificEvaluation.evidenceLevel',
    beforeDraft.summary.scientificEvaluation.status,
    afterDraft.summary.scientificEvaluation.status
  );
  assertByteEqual(
    'summary.scientificEvaluation.verificationState',
    beforeDraft.summary.scientificEvaluation.verificationState,
    afterDraft.summary.scientificEvaluation.verificationState
  );
  assertByteEqual(
    'summary.scientificEvaluation.citations',
    beforeDraft.summary.scientificEvaluation.citations,
    afterDraft.summary.scientificEvaluation.citations
  );
  assertByteEqual('citations', beforeDraft.citations, afterDraft.citations);

  assertByteEqual('story.chapters.length', beforeDraft.story.chapters.length, afterDraft.story.chapters.length);
  for (let i = 0; i < beforeDraft.story.chapters.length; i += 1) {
    const beforeChapter = beforeDraft.story.chapters[i];
    const afterChapter = afterDraft.story.chapters[i];
    assertByteEqual(`story.chapters[${i}].id`, beforeChapter.id, afterChapter.id);
    assertByteEqual(`story.chapters[${i}].kind`, beforeChapter.kind, afterChapter.kind);
    assertByteEqual(
      `story.chapters[${i}].claims.length`,
      beforeChapter.claims.length,
      afterChapter.claims.length
    );

    for (let j = 0; j < beforeChapter.claims.length; j += 1) {
      const beforeClaim = beforeChapter.claims[j];
      const afterClaim = afterChapter.claims[j];
      assertByteEqual(
        `story.chapters[${i}].claims[${j}].evidenceLevel`,
        beforeClaim.evidenceLevel,
        afterClaim.evidenceLevel
      );
      assertByteEqual(
        `story.chapters[${i}].claims[${j}].verificationState`,
        beforeClaim.verificationState,
        afterClaim.verificationState
      );
      assertByteEqual(
        `story.chapters[${i}].claims[${j}].citations`,
        beforeClaim.citations,
        afterClaim.citations
      );
    }

    if (beforeChapter.kind === 'fossil_evidence' && afterChapter.kind === 'fossil_evidence') {
      assertByteEqual(
        `story.chapters[${i}].specimenIds`,
        beforeChapter.specimenIds,
        afterChapter.specimenIds
      );
    }
    if (beforeChapter.kind === 'comparison' && afterChapter.kind === 'comparison') {
      assertByteEqual(
        `story.chapters[${i}].items.evidenceLevel`,
        beforeChapter.items.map((item) => item.evidenceLevel),
        afterChapter.items.map((item) => item.evidenceLevel)
      );
    }
    if (beforeChapter.kind === 'timeline_sequence' && afterChapter.kind === 'timeline_sequence') {
      assertByteEqual(
        `story.chapters[${i}].stages.evidenceLevel`,
        beforeChapter.stages.map((stage) => stage.evidenceLevel),
        afterChapter.stages.map((stage) => stage.evidenceLevel)
      );
    }
    if (beforeChapter.kind === 'ontogeny' && afterChapter.kind === 'ontogeny') {
      assertByteEqual(
        `story.chapters[${i}].stages.evidenceLevel`,
        beforeChapter.stages.map((stage) => stage.evidenceLevel),
        afterChapter.stages.map((stage) => stage.evidenceLevel)
      );
    }
    if (beforeChapter.kind === 'biomechanics' && afterChapter.kind === 'biomechanics') {
      assertByteEqual(
        `story.chapters[${i}].measurements.evidenceLevel`,
        beforeChapter.measurements.map((m) => m.evidenceLevel),
        afterChapter.measurements.map((m) => m.evidenceLevel)
      );
    }
  }

  assertByteEqual('specimens.length', beforeDraft.specimens.length, afterDraft.specimens.length);
  for (let i = 0; i < beforeDraft.specimens.length; i += 1) {
    const beforeSpec = beforeDraft.specimens[i];
    const afterSpec = afterDraft.specimens[i];
    assertByteEqual(`specimens[${i}].id`, beforeSpec.id, afterSpec.id);
    assertByteEqual(`specimens[${i}].ageRangeMa`, beforeSpec.ageRangeMa, afterSpec.ageRangeMa);
    assertByteEqual(
      `specimens[${i}].coordinatesLonLat`,
      beforeSpec.coordinatesLonLat,
      afterSpec.coordinatesLonLat
    );
    assertByteEqual(
      `specimens[${i}].scientificEvaluation.evidenceLevel`,
      beforeSpec.scientificEvaluation.status,
      afterSpec.scientificEvaluation.status
    );
    assertByteEqual(
      `specimens[${i}].scientificEvaluation.verificationState`,
      beforeSpec.scientificEvaluation.verificationState,
      afterSpec.scientificEvaluation.verificationState
    );
    assertByteEqual(
      `specimens[${i}].scientificEvaluation.citations`,
      beforeSpec.scientificEvaluation.citations,
      afterSpec.scientificEvaluation.citations
    );
  }
}
