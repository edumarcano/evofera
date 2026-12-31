import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_BUDGET_CAPS,
  DEFAULT_MAX_CONCURRENCY,
  DEFAULT_MAX_FOLLOW_UP_REQUESTS,
  DEFAULT_MAX_FOLLOW_UP_ROUNDS,
  DEFAULT_MAX_REVISIONS,
  resolveModelConfig,
  resolvePipelineConfig,
} from '../../../scripts/research/config/defaults';
import {
  CodexRunner,
  buildCodexExecArgs,
  parseCodexJsonlOutput,
  type CodexRunnerRequest,
} from '../../../scripts/research/runners/codex-runner';
import {
  invokeWithRetry,
  type HeadlessRunner,
  type HeadlessRunnerRequest,
  type HeadlessRunnerResult,
} from '../../../scripts/research/runners/types';
import { SeedDossierSchema } from '../../../scripts/research/schemas/dossier';
import {
  ResearchDraftSchema,
  StrictSynthesisDraftSchema,
  mapStrictDraftToResearchDraft,
  type StrictSynthesisDraft,
} from '../../../scripts/research/schemas/draft';
import {
  AuditReportSchema,
  ClaimTraceabilitySchema,
  SourcesManifestSchema,
  canonicalSha256,
} from '../../../scripts/research/schemas/evidence';
import { StrictSpanishLocalizationSchema } from '../../../scripts/research/schemas/localization';
import {
  toStrictOpenAiJsonSchema,
  verifyStrictJsonSchema,
} from '../../../scripts/research/schemas/strict';
import { StrictVerificationReportSchema } from '../../../scripts/research/schemas/verification';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

function baseRequest(overrides: Partial<CodexRunnerRequest> = {}): CodexRunnerRequest {
  return {
    runId: 'run-5b-1',
    stage: 'synthesize',
    role: 'research',
    speciesSlug: 'albertosaurus-sarcophagus',
    prompt: 'Synthesize species draft from seed dossier',
    timeoutMs: 5_000,
    ...overrides,
  };
}

function makeNodeScriptSpawn(
  script: string,
  capture?: { command?: string; args?: string[]; cwd?: string }
): typeof spawn {
  return ((command: string, args: readonly string[], options: Parameters<typeof spawn>[2]) => {
    if (command === 'taskkill') {
      return spawn(command, args as string[], options);
    }
    if (capture) {
      capture.command = command;
      capture.args = [...args];
      capture.cwd = typeof options?.cwd === 'string' ? options.cwd : undefined;
    }
    return spawn(process.execPath, ['-e', script], options);
  }) as typeof spawn;
}

describe('Phase 5B Packet 2A: Config Defaults & Strict Schemas', () => {
  it('resolves calibrated model and budget defaults and honors env/JSON/explicit overrides', () => {
    expect(DEFAULT_MAX_REVISIONS).toBe(2);
    expect(DEFAULT_MAX_FOLLOW_UP_ROUNDS).toBe(1);
    expect(DEFAULT_MAX_FOLLOW_UP_REQUESTS).toBe(3);
    expect(DEFAULT_MAX_CONCURRENCY).toBe(2);
    expect(DEFAULT_BUDGET_CAPS).toEqual({
      maxCalls: 24,
      maxTokens: 1_500_000,
    });

    expect(resolveModelConfig('research', undefined, { env: {} })).toEqual({
      provider: 'codex',
      model: 'gpt-6.3-astra',
      reasoningEffort: 'medium',
    });
    expect(resolveModelConfig('verify', undefined, { env: {} })).toEqual({
      provider: 'codex',
      model: 'gpt-6.3-astra',
      reasoningEffort: 'medium',
    });
    expect(resolveModelConfig('localize', undefined, { env: {} })).toEqual({
      provider: 'codex',
      model: 'gpt-6-luna',
      reasoningEffort: 'medium',
    });

    const fromEnv = resolveModelConfig('verify', undefined, {
      env: {
        EVOFERA_VERIFY_MODEL: 'gpt-6.3-astra',
        EVOFERA_VERIFY_REASONING_EFFORT: 'high',
      },
    });
    expect(fromEnv.reasoningEffort).toBe('high');

    const fromExplicit = resolveModelConfig(
      'research',
      { model: 'custom-model', reasoningEffort: 'xhigh' },
      {
        env: { EVOFERA_RESEARCH_MODEL: 'env-model' },
        json: JSON.stringify({ research: { model: 'json-model' } }),
      }
    );
    expect(fromExplicit).toEqual({
      provider: 'codex',
      model: 'custom-model',
      reasoningEffort: 'xhigh',
    });

    const pipeline = resolvePipelineConfig({
      maxRevisions: 1,
      budget: { maxCalls: 10, maxTokens: 50_000 },
    });
    expect(pipeline.maxRevisions).toBe(1);
    expect(pipeline.budget).toEqual({ maxCalls: 10, maxTokens: 50_000 });
  });

  it('produces valid strict OpenAI JSON schemas for all strict schemas and rejects unsupported keywords', () => {
    const strictTargets = [
      ['StrictSynthesisDraftSchema', StrictSynthesisDraftSchema],
      ['StrictVerificationReportSchema', StrictVerificationReportSchema],
      ['StrictSpanishLocalizationSchema', StrictSpanishLocalizationSchema],
    ] as const;

    for (const [name, schema] of strictTargets) {
      const jsonSchema = toStrictOpenAiJsonSchema(schema);
      const result = verifyStrictJsonSchema(jsonSchema);
      expect(result, `${name} strict verification`).toEqual({
        valid: true,
        errors: [],
      });
    }

    const invalid = verifyStrictJsonSchema({
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { oneOf: [{ type: 'string' }, { type: 'null' }] },
      },
      required: ['a'],
      additionalProperties: true,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('validates SeedDossierSchema, evidence schemas, canonicalSha256, and StrictSynthesisDraft mapping', () => {
    expect(canonicalSha256({ b: 2, a: { y: true, x: false } })).toBe(
      canonicalSha256({ a: { x: false, y: true }, b: 2 })
    );

    const dossier = SeedDossierSchema.parse({
      speciesSlug: 'albertosaurus-sarcophagus',
      binomialName: 'Albertosaurus sarcophagus',
      targetSnapshotId: 'maastrichtian-70ma',
      targetRegionSlug: 'western-north-america',
      ageRangeMa: [71.5, 68.5],
      ageStats: {
        fullSpanMa: [73, 66],
        primaryWindowMa: [71.5, 68.5],
        outlierCount: 1,
      },
      geoCompatibility: {
        status: 'compatible',
        matchedCountries: ['Canada'],
        matchedFormations: ['Horseshoe Canyon Formation'],
        paleoWithinBounds: true,
        reason: 'Occurrences cluster within Western Interior Basin paleobounds.',
      },
      formations: ['Horseshoe Canyon Formation'],
      occurrenceLeads: [],
      specimenLeads: [],
      sources: [
        {
          id: 'currie-2000',
          title: 'Albertosaurus bonebed monograph',
          url: 'https://doi.org/10.1139/e00-001',
          doi: '10.1139/e00-001',
          year: 2000,
          oaStatus: 'open',
          retrievedContentLevel: 'full_text',
          pdfExtractionStatus: 'extracted_full_text',
          accessStatus: 'open_access',
          contentSha256: 'a'.repeat(64),
          extractedCharCount: 4200,
          excerpt: 'Dry Island Buffalo Jump bonebed preserves multiple individuals.',
        },
      ],
      mediaCandidates: [],
    });
    expect(dossier.sources[0]?.oaStatus).toBe('open');

    const strictDraft: StrictSynthesisDraft = {
      speciesSlug: 'albertosaurus-sarcophagus',
      targetSnapshotId: 'maastrichtian-70ma',
      summary: {
        slug: 'albertosaurus-sarcophagus',
        binomialName: 'Albertosaurus sarcophagus',
        commonLabel: null,
        nameDetails: null,
        cladeLabel: { en: 'Tyrannosauridae', es: null },
        dietCategory: 'carnivore',
        ageRangeMa: [71.5, 68.5],
        regionSlugs: ['western-north-america'],
        hook: { en: 'Slender tyrannosaurid from Alberta.', es: null },
        wowFact: null,
        quickStats: null,
        distinguishingFeature: { en: 'Prominent lacrimal crests.', es: null },
        ecologicalSummary: { en: 'Coastal floodplain apex predator.', es: null },
        heroMediaId: null,
        silhouetteMediaId: null,
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'provisional',
          evidenceBasis: { en: 'Museum bonebed collections.', es: null },
          citations: [
            {
              label: 'Currie 2000',
              url: null,
              doi: '10.1139/e00-001',
              year: 2000,
            },
          ],
          notes: null,
        },
      },
      story: {
        speciesSlug: 'albertosaurus-sarcophagus',
        subtitle: { en: 'Floodplain tyrannosaurid', es: null },
        overview: { en: 'Known from Horseshoe Canyon bonebeds.', es: null },
        heroWidgets: null,
        chapters: [
          {
            id: 'ecology-chapter',
            kind: 'ecology',
            title: { en: 'Coexisting Fauna', es: null },
            shortTitle: null,
            summary: { en: 'Shared floodplains with hadrosaurs.', es: null },
            claims: [
              {
                text: { en: 'Recovered alongside diverse hadrosaurids.', es: null },
                evidenceLevel: 'observed',
                verificationState: 'provisional',
                citations: [
                  {
                    label: 'Currie 2000',
                    url: 'https://doi.org/10.1139/e00-001',
                    doi: '10.1139/e00-001',
                    year: 2000,
                  },
                ],
              },
            ],
            mediaId: null,
            widgets: null,
            narrative: null,
            comparison: null,
            evidenceBreakdown: null,
            timelineSequence: null,
            ontogeny: null,
            biomechanics: null,
            ecology: {
              coexistingTaxaNote: { en: 'Co-occurs with Edmontosaurus.', es: null },
              linkedSpeciesSlugs: [],
            },
            fossilEvidence: null,
            adaptiveTrait: null,
          },
        ],
      },
      specimens: [
        {
          id: 'tmp-81-10-1',
          catalogNumber: 'TMP 1981.010.0001',
          nickname: null,
          speciesSlug: 'albertosaurus-sarcophagus',
          repository: 'Royal Tyrrell Museum of Palaeontology',
          localityLabel: { en: 'Red Deer River, Alberta', es: null },
          formation: 'Horseshoe Canyon Formation',
          ageRangeMa: [71.5, 68.5],
          localityPrecision: 'unmapped',
          coordinatesLonLat: null,
          coordinateProvenance: {
            basis: 'unavailable',
            sourceUrl: null,
            note: 'Exact quarry coordinates withheld in catalog.',
          },
          preservedMaterial: { en: 'Partial skull and hindlimb', es: null },
          reconstructedNote: { en: 'Distal caudal vertebrae inferred.', es: null },
          revealsNote: { en: 'Gracile hindlimb proportions.', es: null },
          mediaId: null,
          scientificEvaluation: {
            status: 'observed',
            verificationState: 'provisional',
            evidenceBasis: { en: 'Museum catalog record.', es: null },
            citations: [
              {
                label: 'RTMP Catalog',
                url: 'https://tyrrellmuseum.com/collections/tmp-81-10-1',
                doi: null,
                year: 2024,
              },
            ],
            notes: null,
          },
        },
      ],
      citations: [
        {
          label: 'Currie 2000',
          url: 'https://doi.org/10.1139/e00-001',
          doi: '10.1139/e00-001',
          year: 2000,
        },
      ],
    };

    const mapped = mapStrictDraftToResearchDraft(strictDraft);
    expect(mapped.summary.heroMediaId).toBeUndefined();
    expect(mapped.specimens[0]?.coordinatesLonLat).toBeUndefined();
    expect(mapped.specimenCoordinateProvenance?.[0]?.coordinateProvenance.basis).toBe(
      'unavailable'
    );

    const mappedEmptySpecimens = mapStrictDraftToResearchDraft({
      ...strictDraft,
      specimens: [],
    });
    expect(mappedEmptySpecimens.specimens).toEqual([]);

    const badCitationDraft = structuredClone(strictDraft);
    badCitationDraft.story.chapters[0]!.claims[0]!.citations[0] = {
      label: 'Missing locator',
      url: null,
      doi: null,
      year: 2020,
    };
    expect(() => mapStrictDraftToResearchDraft(badCitationDraft)).toThrow(
      /non-null url or doi/i
    );

    // Mapped specimen missing coordinateProvenance.sourceUrl or using basis='unavailable' must be rejected
    const mappedMissingUrlDraft = structuredClone(strictDraft);
    mappedMissingUrlDraft.specimens[0]!.localityPrecision = 'county';
    mappedMissingUrlDraft.specimens[0]!.coordinatesLonLat = [-112.5, 51.8];
    mappedMissingUrlDraft.specimens[0]!.coordinateProvenance = {
      basis: 'pbdb_verified',
      sourceUrl: null,
      note: 'PBDB locality missing URL.',
    };
    expect(() => mapStrictDraftToResearchDraft(mappedMissingUrlDraft)).toThrow(
      /coordinateProvenance\.sourceUrl/i
    );

    const mappedUnavailableBasisDraft = structuredClone(strictDraft);
    mappedUnavailableBasisDraft.specimens[0]!.localityPrecision = 'verified_site';
    mappedUnavailableBasisDraft.specimens[0]!.coordinatesLonLat = [-112.5, 51.8];
    mappedUnavailableBasisDraft.specimens[0]!.coordinateProvenance = {
      basis: 'unavailable',
      sourceUrl: 'https://paleobiodb.org/classic/displaySpecimen?specimen_no=123',
      note: 'Invalid unavailable basis for mapped specimen.',
    };
    expect(() => mapStrictDraftToResearchDraft(mappedUnavailableBasisDraft)).toThrow(
      /unavailable/i
    );

    const validMappedDraft = structuredClone(strictDraft);
    validMappedDraft.specimens[0]!.localityPrecision = 'verified_site';
    validMappedDraft.specimens[0]!.coordinatesLonLat = [-112.5, 51.8];
    validMappedDraft.specimens[0]!.coordinateProvenance = {
      basis: 'pbdb_verified',
      sourceUrl: 'https://paleobiodb.org/classic/displaySpecimen?specimen_no=123',
      note: 'PBDB specimen record.',
    };
    const validMappedResearchDraft = mapStrictDraftToResearchDraft(validMappedDraft);
    expect(validMappedResearchDraft.specimens[0]?.coordinatesLonLat).toEqual([-112.5, 51.8]);

    // Direct ResearchDraftSchema rejection when specimenCoordinateProvenance is missing or unavailable
    const badResearchDraftMissingProv = structuredClone(validMappedResearchDraft);
    badResearchDraftMissingProv.specimenCoordinateProvenance = [];
    expect(() => ResearchDraftSchema.parse(badResearchDraftMissingProv)).toThrow(
      /specimenCoordinateProvenance/i
    );

    const badResearchDraftNullUrl = structuredClone(validMappedResearchDraft);
    badResearchDraftNullUrl.specimenCoordinateProvenance![0]!.coordinateProvenance.sourceUrl = null;
    expect(() => ResearchDraftSchema.parse(badResearchDraftNullUrl)).toThrow(
      /coordinateProvenance\.sourceUrl/i
    );

    expect(
      ClaimTraceabilitySchema.parse({
        schemaVersion: 1,
        speciesSlug: 'albertosaurus-sarcophagus',
        targetSnapshotId: 'maastrichtian-70ma',
        generatedAt: '2026-12-16T00:00:00Z',
        draftSha256: 'b'.repeat(64),
        claims: [
          {
            claimId: 'ecology-chapter:0',
            claimPath: 'story.chapters[0].claims[0]',
            claimTextEn: 'Recovered alongside diverse hadrosaurids.',
            evidenceLevel: 'observed',
            verificationStatus: 'verified_supported',
            recommendedEvidenceLevel: 'observed',
            citedUrls: ['https://doi.org/10.1139/e00-001'],
            citedDois: ['10.1139/e00-001'],
            inspectedSourceIds: ['currie-2000'],
            sourceSha256s: ['a'.repeat(64)],
          },
        ],
      }).claims
    ).toHaveLength(1);

    expect(
      SourcesManifestSchema.parse({
        schemaVersion: 1,
        speciesSlug: 'albertosaurus-sarcophagus',
        generatedAt: '2026-12-16T00:00:00Z',
        sources: [
          {
            id: 'currie-2000',
            title: 'Albertosaurus bonebed monograph',
            url: 'https://doi.org/10.1139/e00-001',
            doi: '10.1139/e00-001',
            year: 2000,
            oaStatus: 'open',
            accessStatus: 'open_access',
            retrievedContentLevel: 'full_text',
            pdfExtractionStatus: 'extracted_full_text',
            contentSha256: 'a'.repeat(64),
            extractedCharCount: 4200,
            cacheRelativePath: 'sources/currie-2000.txt',
            retrievedAt: '2026-12-16T00:00:00Z',
          },
        ],
      }).sources
    ).toHaveLength(1);

    expect(
      AuditReportSchema.parse({
        schemaVersion: 1,
        workflow: 'audit_existing',
        speciesSlug: 'albertosaurus-sarcophagus',
        targetSnapshotId: 'maastrichtian-70ma',
        auditedAt: '2026-12-16T00:00:00Z',
        verdict: 'pass',
        updateJustified: false,
        verifiedSourceDigest: 'c'.repeat(64),
        provenanceSummary: {
          passed: true,
          totalCitations: 1,
          groundedCitations: 1,
          ungroundedCitations: 0,
          coordinateErrors: 0,
          snapshotCompatible: true,
          geoCompatible: true,
        },
        findings: [],
        summary: 'Existing bundle remains consistent with current literature.',
      }).updateJustified
    ).toBe(false);
  });
});

describe('Phase 5B Packet 2A: CodexRunner & invokeWithRetry', () => {
  it('builds exact isolated CLI args and creates an isolated os.tmpdir()/evofera-research-* workspace', async () => {
    const fakeHome = makeTempDir('evofera-fake-home-');
    fs.mkdirSync(path.join(fakeHome, '.codex'), { recursive: true });
    fs.writeFileSync(path.join(fakeHome, '.codex', 'auth.json'), '{"token":"ok"}\n');
    fs.writeFileSync(path.join(fakeHome, '.codex', 'config.toml'), 'model = "gpt"\n');

    const schemaFile = path.join(makeTempDir('evofera-schema-'), 'strict.json');
    fs.writeFileSync(schemaFile, '{"type":"object"}', 'utf8');

    const args = buildCodexExecArgs(
      {
        model: 'gpt-6-luna',
        reasoningEffort: 'high',
        outputSchemaPath: schemaFile,
      },
      'C:\\tmp\\evofera-research-abc\\workspace',
      'C:\\tmp\\evofera-research-abc\\last-message.txt'
    );

    expect(args).toEqual([
      'exec',
      '--json',
      '--ephemeral',
      '--skip-git-repo-check',
      '-C',
      'C:\\tmp\\evofera-research-abc\\workspace',
      '-s',
      'read-only',
      '-o',
      'C:\\tmp\\evofera-research-abc\\last-message.txt',
      '--ignore-user-config',
      '--ignore-rules',
      '--output-schema',
      schemaFile,
      '-m',
      'gpt-6-luna',
      '-c',
      'model_reasoning_effort=high',
      '-',
    ]);

    const captured: { command?: string; args?: string[]; cwd?: string } = {};
    const script = [
      'let prompt = "";',
      'process.stdin.setEncoding("utf8");',
      'process.stdin.on("data", (c) => { prompt += c; });',
      'process.stdin.on("end", () => {',
      '  console.log(JSON.stringify({ type: "item.completed", item: { id: "m1", type: "agent_message", text: JSON.stringify({ ok: true, len: prompt.length }) } }));',
      '  console.log(JSON.stringify({ type: "turn.completed", usage: { input_tokens: 1500, cached_input_tokens: 500, output_tokens: 250 } }));',
      '});',
    ].join('\n');

    const runner = new CodexRunner({
      homeDir: fakeHome,
      spawnFn: makeNodeScriptSpawn(script, captured),
    });

    const result = await runner.invoke(
      baseRequest({
        outputSchemaPath: schemaFile,
      })
    );

    expect(captured.command).toBe('codex');
    expect(captured.cwd).toBeDefined();
    expect(captured.cwd).toContain('evofera-research-');
    expect(captured.cwd!.startsWith(path.resolve(process.cwd()))).toBe(false);
    expect(captured.args).toContain('--ignore-user-config');
    expect(captured.args).toContain('--ignore-rules');
    expect(captured.args?.[captured.args.length - 1]).toBe('-');

    // Workspace temp root is cleaned up after invoke finishes.
    expect(fs.existsSync(path.dirname(captured.cwd!))).toBe(false);

    expect(result.ok).toBe(true);
    expect(result.failureKind).toBe('none');
    expect(result.parsedOutput).toEqual({
      ok: true,
      len: 'Synthesize species draft from seed dossier'.length,
    });
    expect(result.inputTokens).toBe(1500);
    expect(result.cachedTokens).toBe(500);
    expect(result.outputTokens).toBe(250);
    expect(result.totalTokens).toBe(1750);
    expect(result.measurementSource).toBe('measured');
    expect(result.configUnchanged).toBe(true);
    expect(result.ownerInterventionRequired).toBe(false);
  });

  it('detects ~/.codex config mutations via configUnchanged=false', async () => {
    const fakeHome = makeTempDir('evofera-mutated-home-');
    const codexDir = path.join(fakeHome, '.codex');
    fs.mkdirSync(codexDir, { recursive: true });
    const configTomlPath = path.join(codexDir, 'config.toml');
    fs.writeFileSync(configTomlPath, 'model = "before"\n', 'utf8');

    const mutatingScript = [
      `const fs = require('node:fs');`,
      `fs.writeFileSync(${JSON.stringify(configTomlPath)}, 'model = "after"\\n', 'utf8');`,
      `console.log(JSON.stringify({ type: 'item.completed', item: { id: 'm1', type: 'agent_message', text: '{"ok":true}' } }));`,
    ].join('\n');

    const runner = new CodexRunner({
      homeDir: fakeHome,
      spawnFn: makeNodeScriptSpawn(mutatingScript),
    });

    const result = await runner.invoke(baseRequest());
    expect(result.configUnchanged).toBe(false);
    expect(result.ownerInterventionRequired).toBe(true);
  });

  it('classifies auth_error (401/403), rate_limit (429), transient_transport, schema_error, and timeout', async () => {
    const fakeHome = makeTempDir('evofera-classify-home-');

    const cases: Array<{
      name: string;
      script: string;
      req?: Partial<CodexRunnerRequest>;
      expectedKind: HeadlessRunnerResult['failureKind'];
      expectedOwner: boolean;
    }> = [
      {
        name: '401 auth_error',
        script: 'console.error("HTTP 401 Unauthorized"); process.exit(1);',
        expectedKind: 'auth_error',
        expectedOwner: true,
      },
      {
        name: '403 auth_error',
        script: 'console.error("HTTP 403 Forbidden"); process.exit(1);',
        expectedKind: 'auth_error',
        expectedOwner: true,
      },
      {
        name: '429 rate_limit',
        script: 'console.error("HTTP 429 Too Many Requests"); process.exit(1);',
        expectedKind: 'rate_limit',
        expectedOwner: true,
      },
      {
        name: 'transient_transport',
        script: 'console.error("ECONNRESET socket hang up"); process.exit(1);',
        expectedKind: 'transient_transport',
        expectedOwner: false,
      },
      {
        name: 'schema_error',
        script:
          'console.log(JSON.stringify({ type: "item.completed", item: { id: "m1", type: "agent_message", text: "not-json" } }));',
        req: { outputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false } },
        expectedKind: 'schema_error',
        expectedOwner: false,
      },
      {
        name: 'timeout',
        script: 'setTimeout(() => {}, 30000);',
        req: { timeoutMs: 120 },
        expectedKind: 'timeout',
        expectedOwner: false,
      },
    ];

    for (const c of cases) {
      const runner = new CodexRunner({
        homeDir: fakeHome,
        spawnFn: makeNodeScriptSpawn(c.script),
      });
      const result = await runner.invoke(baseRequest(c.req));
      expect(result.ok, c.name).toBe(false);
      expect(result.failureKind, c.name).toBe(c.expectedKind);
      expect(result.ownerInterventionRequired, c.name).toBe(c.expectedOwner);
    }
  });

  it('parses JSONL telemetry even with malformed lines and aggregates multiple turns', () => {
    const jsonl = [
      'banner text',
      JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 10 } }),
      '{bad json',
      JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 50, cached_input_tokens: 10, output_tokens: 20 } }),
      JSON.stringify({ type: 'item.completed', item: { id: 'm1', type: 'agent_message', text: '{"done":true}' } }),
    ].join('\n');

    const parsed = parseCodexJsonlOutput(jsonl);
    expect(parsed.inputTokens).toBe(150);
    expect(parsed.cachedTokens).toBe(50);
    expect(parsed.outputTokens).toBe(30);
    expect(parsed.totalTokens).toBe(180);
    expect(parsed.measurementSource).toBe('measured');
    expect(parsed.parsedOutput).toEqual({ done: true });
  });

  it('invokeWithRetry retries only transient_transport up to maxRetries = 1', async () => {
    const req: HeadlessRunnerRequest = baseRequest();
    const makeResult = (
      ok: boolean,
      failureKind: HeadlessRunnerResult['failureKind']
    ): HeadlessRunnerResult => ({
      ok,
      failureKind,
      exitCode: ok ? 0 : 1,
      durationMs: 5,
      rawStdout: '',
      rawStderr: '',
      inputTokens: null,
      outputTokens: null,
      cachedTokens: null,
      totalTokens: null,
      quotaSignal: { remainingPct: null, rateLimited: failureKind === 'rate_limit' },
      measurementSource: 'unavailable',
      configUnchanged: true,
      ownerInterventionRequired: failureKind === 'auth_error' || failureKind === 'rate_limit',
      ...(ok ? {} : { error: failureKind }),
    });

    let transientCalls = 0;
    const transientRunner: HeadlessRunner = {
      provider: 'codex',
      healthCheck: async () => ({ ok: true, detail: 'ok' }),
      invoke: async () => {
        transientCalls += 1;
        return transientCalls === 1
          ? makeResult(false, 'transient_transport')
          : makeResult(true, 'none');
      },
    };
    const retried = await invokeWithRetry(transientRunner, req, 1);
    expect(retried.attempts).toBe(2);
    expect(retried.result.ok).toBe(true);

    for (const nonRetryable of [
      'auth_error',
      'rate_limit',
      'schema_error',
      'timeout',
    ] as const) {
      let calls = 0;
      const runner: HeadlessRunner = {
        provider: 'codex',
        healthCheck: async () => ({ ok: true, detail: 'ok' }),
        invoke: async () => {
          calls += 1;
          return makeResult(false, nonRetryable);
        },
      };
      const outcome = await invokeWithRetry(runner, req, 1);
      expect(calls, nonRetryable).toBe(1);
      expect(outcome.attempts, nonRetryable).toBe(1);
      expect(outcome.result.failureKind).toBe(nonRetryable);
    }
  });
});
