import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '..');

export function readJson(...segments) {
  return JSON.parse(fs.readFileSync(path.join(root, ...segments), 'utf8'));
}

export function readText(...segments) {
  return fs.readFileSync(path.join(root, ...segments), 'utf8').replace(/\r\n/g, '\n');
}

export function loadCatalog() {
  const catalog = readJson('config', 'intent-catalog.json');
  const manifests = catalog.tools.map(tool => {
    const file = path.join('src', 'copilotComponents', tool.folder, `${tool.component}CopilotComponent.manifest.json`);
    return { tool, file, manifest: readJson(file) };
  });
  return { catalog, manifests };
}

export { assert };
