#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');

const jiti = createJiti(import.meta.url, {
  alias: {
    '@': path.resolve(repoRoot, 'src'),
  },
});

const parityModule = await jiti.import('./verify-bundle-parity.ts');

export const compareRegistries = parityModule.compareRegistries;
export const parseParityArgs = parityModule.parseParityArgs;
export const runParityCli = parityModule.runParityCli;

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === __filename) {
  const exitCode = parityModule.runParityCli(process.argv.slice(2));
  if (typeof exitCode === 'number' && exitCode !== 0) {
    process.exitCode = exitCode;
  }
}
