import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AgyRunner,
  DEFAULT_AGY_BIN,
  buildAgyPrintArgs,
  parseAgyModelsOutput,
  parseAgyStreamJson,
  parseAgyUsageJson,
} from '../runners/agy-runner';

describe('buildAgyPrintArgs', () => {
  it('includes --disable-slash-commands by default and formats core print flags', () => {
    const args = buildAgyPrintArgs({
      prompt: 'Summarize Tyrannosaurus rex',
      model: 'gemini-3-pro',
      effort: 'high',
      agent: 'paleo-reviewer',
      mode: 'plan',
      sandbox: true,
      jsonSchema: 'C:\\tmp\\schema.json',
      settingsPath: 'C:\\tmp\\settings.json',
    });

    expect(args).toEqual([
      '-p',
      'Summarize Tyrannosaurus rex',
      '--output-format',
      'stream-json',
      '--model',
      'gemini-3-pro',
      '--effort',
      'high',
      '--agent',
      'paleo-reviewer',
      '--mode',
      'plan',
      '--sandbox',
      '--disable-slash-commands',
      '--json-schema',
      'C:\\tmp\\schema.json',
      '--settings',
      'C:\\tmp\\settings.json',
    ]);
  });

  it('omits --disable-slash-commands when disableSlashCommands is false', () => {
    const args = buildAgyPrintArgs({
      prompt: 'Ping',
      disableSlashCommands: false,
    });

    expect(args).toEqual(['-p', 'Ping', '--output-format', 'stream-json']);
    expect(args).not.toContain('--disable-slash-commands');
  });
});

describe('parseAgyStreamJson', () => {
  it('extracts structured parsedOutput and measured token usage from stream-json', () => {
    const stdout = [
      JSON.stringify({ type: 'init', session_id: 'abc' }),
      JSON.stringify({
        type: 'assistant',
        message: { content: [{ type: 'text', text: '{"species":"Tyrannosaurus rex","valid":true}' }] },
      }),
      JSON.stringify({
        type: 'result',
        result: '{"species":"Tyrannosaurus rex","valid":true}',
        usage: {
          input_tokens: 120,
          output_tokens: 45,
          cache_read_input_tokens: 30,
        },
      }),
    ].join('\n');

    const parsed = parseAgyStreamJson(stdout, '', 0);

    expect(parsed.ok).toBe(true);
    expect(parsed.failureKind).toBe('none');
    expect(parsed.parsedOutput).toEqual({ species: 'Tyrannosaurus rex', valid: true });
    expect(parsed.inputTokens).toBe(120);
    expect(parsed.outputTokens).toBe(45);
    expect(parsed.cachedTokens).toBe(30);
    expect(parsed.measurementSource).toBe('measured');
    expect(parsed.quotaSignal).toEqual({ remainingPct: null, rateLimited: false });
  });

  it('marks measurementSource unavailable when token counts are absent', () => {
    const stdout = [
      'non-json diagnostic line',
      JSON.stringify({ type: 'result', result: 'Plain text answer' }),
    ].join('\n');

    const parsed = parseAgyStreamJson(stdout, '', 0);

    expect(parsed.ok).toBe(true);
    expect(parsed.failureKind).toBe('none');
    expect(parsed.parsedOutput).toBe('Plain text answer');
    expect(parsed.inputTokens).toBeNull();
    expect(parsed.outputTokens).toBeNull();
    expect(parsed.cachedTokens).toBeNull();
    expect(parsed.measurementSource).toBe('unavailable');
  });

  it('classifies Please sign in with non-zero exit as auth failure', () => {
    const parsed = parseAgyStreamJson(
      '',
      'Error: Please sign in to continue. Launch the CLI without arguments to sign in.',
      1
    );

    expect(parsed.ok).toBe(false);
    expect(parsed.failureKind).toBe('auth');
    expect(parsed.error).toContain('Please sign in');
  });

  it('classifies 429 / rate limit signals as rate_limit', () => {
    const stdout = JSON.stringify({
      type: 'error',
      is_error: true,
      message: 'HTTP 429 Too Many Requests: rate limit exceeded',
    });

    const parsed = parseAgyStreamJson(stdout, '', 1);

    expect(parsed.ok).toBe(false);
    expect(parsed.failureKind).toBe('rate_limit');
    expect(parsed.quotaSignal.rateLimited).toBe(true);
  });
});

describe('parseAgyUsageJson & parseAgyModelsOutput', () => {
  it('parses usage JSON and auth failure', () => {
    const okUsage = parseAgyUsageJson(
      JSON.stringify({ remainingPct: 72.5 }),
      '',
      0
    );
    expect(okUsage.ok).toBe(true);
    expect(okUsage.failureKind).toBe('none');
    expect(okUsage.quotaSignal.remainingPct).toBe(72.5);

    const authUsage = parseAgyUsageJson(
      '',
      'Error: Please sign in to view account usage.',
      1
    );
    expect(authUsage.ok).toBe(false);
    expect(authUsage.failureKind).toBe('auth');
  });

  it('parses models list output and auth failure', () => {
    const okModels = parseAgyModelsOutput(
      'Fetching available models...\ngemini-3-pro (Gemini 3 Pro)\ngemini-3-flash\n',
      '',
      0
    );
    expect(okModels.ok).toBe(true);
    expect(okModels.models).toEqual([
      { id: 'gemini-3-pro', label: 'Gemini 3 Pro' },
      { id: 'gemini-3-flash' },
    ]);

    const authModels = parseAgyModelsOutput(
      'Fetching available models...\n',
      'Error: Please sign in to view available models.',
      1
    );
    expect(authModels.ok).toBe(false);
    expect(authModels.failureKind).toBe('auth');
    expect(authModels.models).toEqual([]);
  });
});

describe('AgyRunner.invoke', () => {
  it('writes transient --settings file in os.tmpdir() and deletes it in finally', async () => {
    const script = [
      'const fs = require("node:fs");',
      'const args = process.argv.slice(1);',
      'const idx = args.indexOf("--settings");',
      'const settingsPath = idx >= 0 ? args[idx + 1] : "";',
      'const content = settingsPath ? JSON.parse(fs.readFileSync(settingsPath, "utf8")) : null;',
      'console.log(JSON.stringify({ type: "result", result: JSON.stringify({ settingsPath, content }), usage: { input_tokens: 10, output_tokens: 5 } }));',
    ].join(' ');

    const runner = new AgyRunner({
      binPath: process.execPath,
      commandPrefixArgs: ['-e', script, '--'],
      transientSettings: { theme: 'warm-paper', telemetry: false },
    });

    expect(runner.provider).toBe('antigravity');
    expect(DEFAULT_AGY_BIN).toBe('C:\\Users\\eduma\\.gemini\\bin\\agy.exe');

    const result = await runner.invoke({
      runId: 'run-settings-test',
      gate: 'gate-1',
      stage: 'ingest',
      workdir: process.cwd(),
      prompt: 'test',
      timeoutMs: 5_000,
    });

    expect(result.ok).toBe(true);
    expect(result.failureKind).toBe('none');
    expect(result.measurementSource).toBe('measured');
    expect(result.inputTokens).toBe(10);
    expect(result.outputTokens).toBe(5);

    const output = result.parsedOutput as {
      settingsPath: string;
      content: Record<string, unknown>;
    };
    expect(output.content).toEqual({ theme: 'warm-paper', telemetry: false });
    expect(path.dirname(output.settingsPath)).toBe(os.tmpdir());
    expect(fs.existsSync(output.settingsPath)).toBe(false);
  });

  it('enforces timeoutMs and cleans up transient --settings file on timeout', async () => {
    const markerFile = path.join(
      os.tmpdir(),
      `agy-timeout-marker-${process.pid}-${Date.now()}.txt`
    );
    const script = [
      'const fs = require("node:fs");',
      'const args = process.argv.slice(1);',
      'const idx = args.indexOf("--settings");',
      'const settingsPath = idx >= 0 ? args[idx + 1] : "";',
      `fs.writeFileSync(${JSON.stringify(markerFile)}, settingsPath, "utf8");`,
      'setInterval(() => {}, 1000);',
    ].join(' ');

    const runner = new AgyRunner({
      binPath: process.execPath,
      commandPrefixArgs: ['-e', script, '--'],
      transientSettings: { timeoutProbe: true },
    });

    try {
      const result = await runner.invoke({
        runId: 'run-timeout-test',
        gate: 'gate-1',
        stage: 'ingest',
        workdir: process.cwd(),
        prompt: 'hang',
        timeoutMs: 250,
      });

      expect(result.ok).toBe(false);
      expect(result.failureKind).toBe('timeout');
      expect(result.error).toContain('timed out');

      const recordedSettingsPath = fs.readFileSync(markerFile, 'utf8').trim();
      expect(path.dirname(recordedSettingsPath)).toBe(os.tmpdir());
      expect(fs.existsSync(recordedSettingsPath)).toBe(false);
    } finally {
      fs.rmSync(markerFile, { force: true });
    }
  });
});
