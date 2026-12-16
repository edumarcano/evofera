import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CodexRunner,
  buildCodexExecArgs,
  parseCodexJsonlOutput,
  type CodexRunnerRequest,
} from '../runners/codex-runner';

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
    runId: 'run-1',
    gate: 'gate-1',
    stage: 'ingest',
    workdir: 'C:\\tmp\\workdir',
    prompt: 'Analyze fossil record',
    timeoutMs: 5_000,
    ...overrides,
  };
}

/**
 * Creates a `spawn`-compatible wrapper that executes an inline Node script
 * instead of the real `codex` binary, while still letting `taskkill` run
 * normally when testing Windows process-tree termination.
 */
function makeNodeScriptSpawn(script: string): typeof spawn {
  return ((command: string, args: readonly string[], options: Parameters<typeof spawn>[2]) => {
    if (command === 'taskkill') {
      return spawn(command, args as string[], options);
    }
    return spawn(process.execPath, ['-e', script], options);
  }) as typeof spawn;
}

describe('buildCodexExecArgs', () => {
  it('includes isolation defaults and passes prompt via stdin', () => {
    const lastMessagePath = 'C:\\tmp\\last-message.txt';
    const args = buildCodexExecArgs(baseRequest(), lastMessagePath);

    expect(args).toEqual([
      'exec',
      '--json',
      '--ephemeral',
      '--skip-git-repo-check',
      '-C',
      'C:\\tmp\\workdir',
      '-s',
      'read-only',
      '-o',
      lastMessagePath,
      '--ignore-user-config',
      '--ignore-rules',
      '-',
    ]);
  });

  it('includes model, reasoningEffort, web_search=live, output-schema, and extraConfig', () => {
    const lastMessagePath = 'C:\\tmp\\last-message.txt';
    const args = buildCodexExecArgs(
      baseRequest({
        model: 'gpt-5.4',
        reasoningEffort: 'medium',
        sandbox: 'workspace-write',
        webSearchMode: 'live',
        outputSchemaPath: 'C:\\tmp\\schema.json',
        extraConfig: ['foo=bar'],
      }),
      lastMessagePath
    );

    expect(args).toContain('--ignore-user-config');
    expect(args).toContain('--ignore-rules');
    expect(args).toContain('--ephemeral');
    expect(args).toContain('--skip-git-repo-check');
    expect(args.slice(args.indexOf('-C'), args.indexOf('-C') + 2)).toEqual([
      '-C',
      'C:\\tmp\\workdir',
    ]);
    expect(args.slice(args.indexOf('-s'), args.indexOf('-s') + 2)).toEqual([
      '-s',
      'workspace-write',
    ]);
    expect(args.slice(args.indexOf('-m'), args.indexOf('-m') + 2)).toEqual([
      '-m',
      'gpt-5.4',
    ]);
    expect(args).toContain('model_reasoning_effort=medium');
    expect(args).toContain('web_search=live');
    expect(args).toContain('foo=bar');
    expect(
      args.slice(args.indexOf('--output-schema'), args.indexOf('--output-schema') + 2)
    ).toEqual(['--output-schema', 'C:\\tmp\\schema.json']);
    expect(args[args.length - 1]).toBe('-');
  });

  it('allows opting out of ignoreUserConfig and ignoreRules', () => {
    const args = buildCodexExecArgs(
      baseRequest({ ignoreUserConfig: false, ignoreRules: false }),
      'C:\\tmp\\last.txt'
    );
    expect(args).not.toContain('--ignore-user-config');
    expect(args).not.toContain('--ignore-rules');
  });
});

describe('parseCodexJsonlOutput', () => {
  it('extracts measured token counts, tool calls, and structured JSON output', () => {
    const jsonl = [
      'non-json diagnostic banner',
      JSON.stringify({ type: 'thread.started', thread_id: 't-1' }),
      JSON.stringify({
        type: 'item.started',
        item: { id: 'ws-1', type: 'web_search', query: 'Tyrannosaurus rex' },
      }),
      JSON.stringify({
        type: 'item.completed',
        item: { id: 'ws-1', type: 'web_search', query: 'Tyrannosaurus rex' },
      }),
      JSON.stringify({
        type: 'item.completed',
        item: { id: 'cmd-1', type: 'command_execution', command: 'ls' },
      }),
      JSON.stringify({
        type: 'item.completed',
        item: { id: 'msg-1', type: 'agent_message', text: '{"ok":true,"count":2}' },
      }),
      JSON.stringify({
        type: 'turn.completed',
        usage: { input_tokens: 1200, cached_input_tokens: 400, output_tokens: 350 },
      }),
      '{malformed json line',
    ].join('\n');

    const parsed = parseCodexJsonlOutput(jsonl);
    expect(parsed.measurementSource).toBe('measured');
    expect(parsed.inputTokens).toBe(1200);
    expect(parsed.cachedTokens).toBe(400);
    expect(parsed.outputTokens).toBe(350);
    expect(parsed.parsedOutput).toEqual({ ok: true, count: 2 });
    expect(parsed.toolCalls).toEqual({
      webSearchCount: 1,
      commandExecCount: 1,
      otherToolCallCount: 0,
      totalToolCalls: 2,
    });
    expect(parsed.rateLimited).toBe(false);
    expect(parsed.authError).toBe(false);
  });

  it('prefers lastMessageText over JSONL agent_message when provided', () => {
    const jsonl = JSON.stringify({
      type: 'item.completed',
      item: { id: 'msg-1', type: 'agent_message', text: '{"from":"jsonl"}' },
    });
    const parsed = parseCodexJsonlOutput(jsonl, '{"from":"last-message-file"}');
    expect(parsed.parsedOutput).toEqual({ from: 'last-message-file' });
  });

  it('sets measurementSource to unavailable when token usage is omitted', () => {
    const jsonl = JSON.stringify({
      type: 'item.completed',
      item: { id: 'msg-1', type: 'agent_message', text: 'plain text response' },
    });
    const parsed = parseCodexJsonlOutput(jsonl);
    expect(parsed.measurementSource).toBe('unavailable');
    expect(parsed.inputTokens).toBeNull();
    expect(parsed.outputTokens).toBeNull();
    expect(parsed.cachedTokens).toBeNull();
    expect(parsed.parsedOutput).toBeUndefined();
    expect(parsed.lastAssistantMessage).toBe('plain text response');
  });

  it('detects rate-limit and auth failure signals in JSONL events', () => {
    const rateLimitJsonl = JSON.stringify({
      type: 'turn.failed',
      error: { message: 'HTTP 429 Too Many Requests: rate limit exceeded' },
    });
    const rateParsed = parseCodexJsonlOutput(rateLimitJsonl);
    expect(rateParsed.rateLimited).toBe(true);
    expect(rateParsed.authError).toBe(false);
    expect(rateParsed.errorMessages).toContain(
      'HTTP 429 Too Many Requests: rate limit exceeded'
    );

    const authJsonl = JSON.stringify({
      type: 'error',
      message: '401 Unauthorized: invalid API key',
    });
    const authParsed = parseCodexJsonlOutput(authJsonl);
    expect(authParsed.authError).toBe(true);
    expect(authParsed.rateLimited).toBe(false);
  });
});

describe('CodexRunner execution and classification', () => {
  it('enforces timeoutMs and kills timed-out child processes cleanly', async () => {
    const workdir = makeTempDir('evofera-codex-timeout-');
    const runner = new CodexRunner({
      spawnFn: makeNodeScriptSpawn('setTimeout(() => {}, 30000);'),
    });

    const result = await runner.invoke(
      baseRequest({
        workdir,
        timeoutMs: 150,
      })
    );

    expect(result.ok).toBe(false);
    expect(result.failureKind).toBe('timeout');
    expect(result.error).toMatch(/timed out/i);
  });

  it('classifies non-zero exit codes for rate_limit, auth, and unknown failures', async () => {
    const workdir = makeTempDir('evofera-codex-exit-');

    const rateRunner = new CodexRunner({
      spawnFn: makeNodeScriptSpawn(
        'console.error("429 rate limit exceeded"); process.exit(1);'
      ),
    });
    const rateResult = await rateRunner.invoke(baseRequest({ workdir }));
    expect(rateResult.ok).toBe(false);
    expect(rateResult.failureKind).toBe('rate_limit');
    expect(rateResult.exitCode).toBe(1);
    expect(rateResult.quotaSignal.rateLimited).toBe(true);

    const authRunner = new CodexRunner({
      spawnFn: makeNodeScriptSpawn(
        'console.error("401 Unauthorized: login required"); process.exit(1);'
      ),
    });
    const authResult = await authRunner.invoke(baseRequest({ workdir }));
    expect(authResult.ok).toBe(false);
    expect(authResult.failureKind).toBe('auth');
    expect(authResult.exitCode).toBe(1);

    const unknownRunner = new CodexRunner({
      spawnFn: makeNodeScriptSpawn('console.error("unexpected crash"); process.exit(2);'),
    });
    const unknownResult = await unknownRunner.invoke(baseRequest({ workdir }));
    expect(unknownResult.ok).toBe(false);
    expect(unknownResult.failureKind).toBe('unknown');
    expect(unknownResult.exitCode).toBe(2);
  });

  it('pipes long prompts over stdin and parses JSONL + schema output', async () => {
    const workdir = makeTempDir('evofera-codex-stdin-');
    const schemaPath = path.join(workdir, 'schema.json');
    fs.writeFileSync(schemaPath, '{}', 'utf8');

    const longPrompt = 'A'.repeat(40_000);
    const script = [
      'let data = "";',
      'process.stdin.setEncoding("utf8");',
      'process.stdin.on("data", (c) => { data += c; });',
      'process.stdin.on("end", () => {',
      '  const msg = JSON.stringify({ promptLength: data.length });',
      '  console.log(JSON.stringify({ type: "item.completed", item: { id: "m1", type: "agent_message", text: msg } }));',
      '  console.log(JSON.stringify({ type: "turn.completed", usage: { input_tokens: 100, output_tokens: 20, cached_input_tokens: 10 } }));',
      '});',
    ].join('\n');

    const runner = new CodexRunner({
      spawnFn: makeNodeScriptSpawn(script),
    });
    const result = await runner.invoke(
      baseRequest({
        workdir,
        prompt: longPrompt,
        outputSchemaPath: schemaPath,
      })
    );

    expect(result.ok).toBe(true);
    expect(result.failureKind).toBe('none');
    expect(result.parsedOutput).toEqual({ promptLength: 40_000 });
    expect(result.measurementSource).toBe('measured');
    expect(result.inputTokens).toBe(100);
    expect(result.outputTokens).toBe(20);
    expect(result.cachedTokens).toBe(10);
  });

  it('returns schema failure when outputSchemaPath is set and output is not JSON', async () => {
    const workdir = makeTempDir('evofera-codex-schema-');
    const schemaPath = path.join(workdir, 'schema.json');
    fs.writeFileSync(schemaPath, '{}', 'utf8');

    const runner = new CodexRunner({
      spawnFn: makeNodeScriptSpawn(
        'console.log(JSON.stringify({ type: "item.completed", item: { id: "m1", type: "agent_message", text: "not json" } }));'
      ),
    });
    const result = await runner.invoke(
      baseRequest({ workdir, outputSchemaPath: schemaPath })
    );

    expect(result.ok).toBe(false);
    expect(result.failureKind).toBe('schema');
  });

  it('reports healthCheck success and failure cleanly', async () => {
    const okRunner = new CodexRunner({
      spawnFn: makeNodeScriptSpawn('console.log("codex-cli 0.178.0");'),
    });
    const okHealth = await okRunner.healthCheck();
    expect(okHealth).toEqual({ ok: true, detail: 'codex-cli 0.178.0' });

    const failRunner = new CodexRunner({
      spawnFn: makeNodeScriptSpawn('console.error("missing"); process.exit(1);'),
    });
    const failHealth = await failRunner.healthCheck();
    expect(failHealth.ok).toBe(false);
    expect(failHealth.detail).toContain('missing');
  });
});
