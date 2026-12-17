import { stat } from 'node:fs/promises';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '../..');
const SHARED_ENTRY = pathToFileURL(resolvePath(REPO_ROOT, 'packages/shared/src/index.ts')).href;

async function isFile(filePath) {
  try {
    const info = await stat(filePath);
    return info.isFile();
  } catch {
    return false;
  }
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === '@aaroh/shared') {
    return { shortCircuit: true, url: SHARED_ENTRY };
  }

  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    const parentPath = context.parentURL ? fileURLToPath(context.parentURL) : REPO_ROOT;
    const base = resolvePath(dirname(parentPath), specifier);
    const candidates = [
      `${base}.ts`,
      `${base}.tsx`,
      `${base}.mjs`,
      `${base}.js`,
      resolvePath(base, 'index.ts'),
      resolvePath(base, 'index.tsx'),
      base,
    ];
    for (const candidate of candidates) {
      if (await isFile(candidate)) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
  }

  return nextResolve(specifier, context);
}
