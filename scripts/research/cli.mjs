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

const cliModule = await jiti.import('./cli.ts');

export const main = cliModule.main;
export const parseCliArgs = cliModule.parseCliArgs;
export const runHealthCheck = cliModule.runHealthCheck;
export const CliUsageError = cliModule.CliUsageError;

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === __filename) {
  const exitCode = await cliModule.main(process.argv.slice(2));
  if (typeof exitCode === 'number' && exitCode !== 0) {
    process.exitCode = exitCode;
  }
}
