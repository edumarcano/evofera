import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface IsolatedWorkspace {
  runId: string;
  workdir: string;
}

const WORKSPACE_ROOT_NAME = 'evofera-phase5a';

export function getWorkspaceBaseDir(): string {
  return path.join(os.tmpdir(), WORKSPACE_ROOT_NAME);
}

export function createIsolatedWorkspace(runId: string): IsolatedWorkspace {
  const trimmed = runId.trim();
  if (!trimmed || !/^[a-zA-Z0-9._-]+$/.test(trimmed) || trimmed === '.' || trimmed === '..') {
    throw new Error(`Invalid runId for isolated workspace: "${runId}"`);
  }

  const baseDir = path.resolve(getWorkspaceBaseDir());
  fs.mkdirSync(baseDir, { recursive: true });
  if (fs.lstatSync(baseDir).isSymbolicLink()) {
    throw new Error(`Refusing to use symbolic-link workspace base: "${baseDir}"`);
  }
  const realBase = fs.realpathSync(baseDir);
  const realTmp = fs.realpathSync(os.tmpdir());
  if (realBase !== realTmp && !realBase.startsWith(`${realTmp}${path.sep}`)) {
    throw new Error(`Workspace base resolved outside os.tmpdir(): "${realBase}"`);
  }

  const workdir = path.join(baseDir, trimmed);
  if (fs.existsSync(workdir)) {
    if (fs.lstatSync(workdir).isSymbolicLink()) {
      throw new Error(`Refusing to reuse symbolic-link workspace: "${workdir}"`);
    }
    const realWorkdir = fs.realpathSync(workdir);
    if (!realWorkdir.startsWith(`${realBase}${path.sep}`)) {
      throw new Error(`Workspace resolved outside ${realBase}: "${realWorkdir}"`);
    }
  } else {
    fs.mkdirSync(workdir, { recursive: true });
  }
  return { runId: trimmed, workdir };
}

export function cleanupWorkspace(workdir: string): void {
  const baseDir = path.resolve(getWorkspaceBaseDir());
  const resolved = path.resolve(workdir);

  if (resolved === baseDir || !resolved.startsWith(`${baseDir}${path.sep}`)) {
    throw new Error(
      `Refusing to clean up path outside ${baseDir}: "${resolved}"`
    );
  }

  if (!fs.existsSync(resolved)) {
    return;
  }

  if (fs.lstatSync(baseDir).isSymbolicLink() || fs.lstatSync(resolved).isSymbolicLink()) {
    throw new Error(`Refusing to clean up symbolic link: "${resolved}"`);
  }

  const realBase = fs.realpathSync(baseDir);
  const realTarget = fs.realpathSync(resolved);
  if (realTarget === realBase || !realTarget.startsWith(`${realBase}${path.sep}`)) {
    throw new Error(
      `Refusing to clean up realpath outside ${realBase}: "${realTarget}"`
    );
  }

  fs.rmSync(realTarget, { recursive: true, force: true });
}

export interface ConfigEntryFingerprint {
  exists: boolean;
  sha256: string | null;
  size: number | null;
}

export interface AuthConfigSnapshot {
  capturedAt: string;
  homeDir: string;
  entries: Record<string, ConfigEntryFingerprint>;
}

const AUTH_CONFIG_RELATIVE_PATHS = [
  '.codex/config.toml',
  '.codex/auth.json',
  '.gemini/GEMINI.md',
  '.gemini/settings.json',
  '.t3/antigravity-cli/settings.json',
  '.t3/settings.json',
] as const;

function fingerprintFile(filePath: string): ConfigEntryFingerprint {
  if (!fs.existsSync(filePath)) {
    return { exists: false, sha256: null, size: null };
  }

  const stat = fs.statSync(filePath);
  if (!stat.isFile()) {
    return { exists: true, sha256: null, size: stat.size };
  }

  const content = fs.readFileSync(filePath);
  const sha256 = crypto.createHash('sha256').update(content).digest('hex');
  return { exists: true, sha256, size: stat.size };
}

export function snapshotAuthConfigState(
  homeDir: string = os.homedir()
): AuthConfigSnapshot {
  const entries: Record<string, ConfigEntryFingerprint> = {};
  for (const relPath of AUTH_CONFIG_RELATIVE_PATHS) {
    const absPath = path.join(homeDir, ...relPath.split('/'));
    entries[relPath] = fingerprintFile(absPath);
  }

  return {
    capturedAt: new Date().toISOString(),
    homeDir,
    entries,
  };
}

export function assertConfigUnchanged(
  before: AuthConfigSnapshot,
  after: AuthConfigSnapshot = snapshotAuthConfigState(before.homeDir)
): void {
  const diffs: string[] = [];

  const allKeys = new Set([
    ...Object.keys(before.entries),
    ...Object.keys(after.entries),
  ]);

  for (const key of allKeys) {
    const prev = before.entries[key];
    const curr = after.entries[key];
    if (
      !prev ||
      !curr ||
      prev.exists !== curr.exists ||
      prev.sha256 !== curr.sha256 ||
      prev.size !== curr.size
    ) {
      diffs.push(
        `${key}: before=${JSON.stringify(prev)} after=${JSON.stringify(curr)}`
      );
    }
  }

  if (diffs.length > 0) {
    throw new Error(
      `Auth/CLI config mutation detected across ${diffs.length} path(s):\n${diffs.join('\n')}`
    );
  }
}
