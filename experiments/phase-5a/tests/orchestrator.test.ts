import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clampConcurrency,
  OrchestratorEngine,
  ORDERED_STAGES,
  type StageExecutionContext,
  type StageExecutionOutcome,
  type StageExecutor,
} from '../orchestrator/engine';
import {
  createInitialRunState,
  getRunDir,
  getRunStatePath,
  loadRunState,
  saveRunStateAtomic,
} from '../orchestrator/state';
import type { WorkItemStage, WorkItemState } from '../types';

function buildNextWorkItemState(ctx: StageExecutionContext): WorkItemState {
  const now = new Date().toISOString();
  switch (ctx.stage) {
    case 'ingest':
      return {
        status: 'ingested',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        seedDossierPath: `/tmp/${ctx.speciesSlug}/dossier.json`,
        sourceCount: 3,
        updatedAt: now,
      };
    case 'synthesize':
      return {
        status: 'synthesized',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        draftPath: `/tmp/${ctx.speciesSlug}/draft.json`,
        doiCoverageRatio: 0.9,
        updatedAt: now,
      };
    case 'verify':
      return {
        status: 'verified',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        verificationReportPath: `/tmp/${ctx.speciesSlug}/verify.json`,
        claimCount: 12,
        updatedAt: now,
      };
    case 'localize_es':
      return {
        status: 'localized',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        localizedDraftPath: `/tmp/${ctx.speciesSlug}/draft.es.json`,
        locale: 'es',
        updatedAt: now,
      };
    case 'integrate_candidate':
      return {
        status: 'candidate_validated',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        bundlePath: `/tmp/${ctx.speciesSlug}/bundle.json`,
        validatedAt: now,
        updatedAt: now,
      };
  }
}

describe('Packet 4A: Resumable TypeScript Orchestrator', () => {
  let tmpRunsDir: string;

  beforeEach(() => {
    tmpRunsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'evofera-orch-test-'));
  });

  afterEach(() => {
    fs.rmSync(tmpRunsDir, { recursive: true, force: true });
  });

  it('creates atomic checkpoints in state.json with no leftover .tmp files', () => {
    const initial = createInitialRunState({
      runId: 'run-atomic-01',
      provider: 'codex',
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });

    const savedPath = saveRunStateAtomic(initial, tmpRunsDir);
    const expectedPath = getRunStatePath('run-atomic-01', tmpRunsDir);
    expect(savedPath).toBe(expectedPath);
    expect(fs.existsSync(expectedPath)).toBe(true);

    const runDir = getRunDir('run-atomic-01', tmpRunsDir);
    const files = fs.readdirSync(runDir);
    expect(files).toEqual(['state.json']);
    expect(files.some((name) => name.includes('.tmp'))).toBe(false);

    const loaded = loadRunState('run-atomic-01', tmpRunsDir);
    expect(loaded).not.toBeNull();
    expect(loaded?.runId).toBe('run-atomic-01');
    expect(loaded?.provider).toBe('codex');
    expect(loaded?.species['tyrannosaurus-rex']?.workItem.status).toBe('pending');
  });

  it('bounds concurrency to [1, 2] across multiple species', async () => {
    expect(clampConcurrency(undefined)).toBe(2);
    expect(clampConcurrency(0)).toBe(1);
    expect(clampConcurrency(-3)).toBe(1);
    expect(clampConcurrency(1)).toBe(1);
    expect(clampConcurrency(2)).toBe(2);
    expect(clampConcurrency(8)).toBe(2);

    let inFlight = 0;
    let maxInFlight = 0;

    const instrumentedExecutor: StageExecutor = async (
      ctx
    ): Promise<StageExecutionOutcome> => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 15));
      inFlight -= 1;
      return {
        ok: true,
        nextState: buildNextWorkItemState(ctx),
        durationMs: 15,
      };
    };

    const engine = new OrchestratorEngine(instrumentedExecutor);
    const result = await engine.run({
      runId: 'run-concurrency-01',
      provider: 'codex',
      maxConcurrency: 5, // must clamp to 2
      runsDir: tmpRunsDir,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
        { speciesSlug: 'triceratops-horridus', targetSnapshotId: 'maastrichtian-70ma' },
        { speciesSlug: 'allosaurus-fragilis', targetSnapshotId: 'late-jurassic-150ma' },
        { speciesSlug: 'coelophysis-bauri', targetSnapshotId: 'late-triassic-230ma' },
      ],
    });

    expect(result.status).toBe('completed');
    expect(maxInFlight).toBeLessThanOrEqual(2);
    expect(maxInFlight).toBe(2);
    expect(result.executedStages).toHaveLength(4 * ORDERED_STAGES.length);
  });

  it('halts on simulateInterruptAfterStage and resumes with 0 duplicate stage executions', async () => {
    const executionCounts = new Map<string, number>();

    const countingExecutor: StageExecutor = async (
      ctx
    ): Promise<StageExecutionOutcome> => {
      const key = `${ctx.speciesSlug}:${ctx.stage}`;
      executionCounts.set(key, (executionCounts.get(key) ?? 0) + 1);
      return {
        ok: true,
        nextState: buildNextWorkItemState(ctx),
        durationMs: 1,
      };
    };

    const engine = new OrchestratorEngine(countingExecutor);

    // Run 1: sequential (maxConcurrency: 1) so interrupt point is deterministic across species.
    const firstRun = await engine.run({
      runId: 'run-resume-01',
      provider: 'codex',
      maxConcurrency: 1,
      runsDir: tmpRunsDir,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
        { speciesSlug: 'triceratops-horridus', targetSnapshotId: 'maastrichtian-70ma' },
      ],
      simulateInterruptAfterStage: {
        speciesSlug: 'tyrannosaurus-rex',
        stage: 'synthesize',
      },
    });

    expect(firstRun.status).toBe('interrupted');
    expect(firstRun.interruptedAtStage).toEqual({
      speciesSlug: 'tyrannosaurus-rex',
      stage: 'synthesize',
    });

    const persistedMidRun = loadRunState('run-resume-01', tmpRunsDir);
    expect(persistedMidRun?.interruptedAtStage).toEqual({
      speciesSlug: 'tyrannosaurus-rex',
      stage: 'synthesize',
    });
    expect(persistedMidRun?.species['tyrannosaurus-rex']?.completedStages).toEqual([
      'ingest',
      'synthesize',
    ]);
    expect(persistedMidRun?.species['triceratops-horridus']?.completedStages).toEqual([]);

    // Run 2: resume from checkpoint.
    const resumedRun = await engine.run({
      runId: 'run-resume-01',
      provider: 'codex',
      resume: true,
      maxConcurrency: 2,
      runsDir: tmpRunsDir,
    });

    expect(resumedRun.status).toBe('completed');
    expect(resumedRun.state.interruptedAtStage).toBeUndefined();

    // Every (species, stage) pair must have executed exactly once across both runs.
    for (const slug of ['tyrannosaurus-rex', 'triceratops-horridus']) {
      for (const stage of ORDERED_STAGES) {
        expect(executionCounts.get(`${slug}:${stage}`)).toBe(1);
      }
      expect(resumedRun.state.species[slug]?.completedStages).toEqual([...ORDERED_STAGES]);
      expect(resumedRun.state.species[slug]?.workItem.status).toBe('candidate_validated');
    }
  });

  it('supports runtime provider switching (codex -> antigravity) on resume while preserving completed stages', async () => {
    const observedCalls: Array<{
      speciesSlug: string;
      stage: WorkItemStage;
      provider: string;
    }> = [];

    const executor: StageExecutor = async (ctx): Promise<StageExecutionOutcome> => {
      observedCalls.push({
        speciesSlug: ctx.speciesSlug,
        stage: ctx.stage,
        provider: ctx.provider,
      });
      return {
        ok: true,
        nextState: buildNextWorkItemState(ctx),
        durationMs: 2,
      };
    };

    const engine = new OrchestratorEngine(executor);

    // Phase 1: run with 'codex' until 'verify' completes.
    const interrupted = await engine.run({
      runId: 'run-switch-01',
      provider: 'codex',
      maxConcurrency: 1,
      runsDir: tmpRunsDir,
      items: [
        { speciesSlug: 'velociraptor-mongoliensis', targetSnapshotId: 'maastrichtian-70ma' },
      ],
      simulateInterruptAfterStage: {
        speciesSlug: 'velociraptor-mongoliensis',
        stage: 'verify',
      },
    });

    expect(interrupted.status).toBe('interrupted');
    expect(interrupted.state.provider).toBe('codex');

    // Phase 2: resume with 'antigravity' for remaining stages.
    const resumed = await engine.run({
      runId: 'run-switch-01',
      provider: 'antigravity',
      resume: true,
      maxConcurrency: 1,
      runsDir: tmpRunsDir,
    });

    expect(resumed.status).toBe('completed');
    expect(resumed.state.provider).toBe('antigravity');

    const history = resumed.state.species['velociraptor-mongoliensis']?.stageHistory ?? [];
    expect(history.map((h) => [h.stage, h.provider])).toEqual([
      ['ingest', 'codex'],
      ['synthesize', 'codex'],
      ['verify', 'codex'],
      ['localize_es', 'antigravity'],
      ['integrate_candidate', 'antigravity'],
    ]);

    expect(observedCalls).toEqual([
      { speciesSlug: 'velociraptor-mongoliensis', stage: 'ingest', provider: 'codex' },
      { speciesSlug: 'velociraptor-mongoliensis', stage: 'synthesize', provider: 'codex' },
      { speciesSlug: 'velociraptor-mongoliensis', stage: 'verify', provider: 'codex' },
      { speciesSlug: 'velociraptor-mongoliensis', stage: 'localize_es', provider: 'antigravity' },
      { speciesSlug: 'velociraptor-mongoliensis', stage: 'integrate_candidate', provider: 'antigravity' },
    ]);

    const runDir = getRunDir('run-switch-01', tmpRunsDir);
    expect(fs.readdirSync(runDir)).toEqual(['state.json']);
  });
});
