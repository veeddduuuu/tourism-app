import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SHOWCASE } from '../../apps/frontend/constants/showcase';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const FRONTEND_APP_DIR = join(REPO_ROOT, 'apps/frontend/app');
const BACKEND_ROUTES_INDEX = join(REPO_ROOT, 'apps/backend/src/routes/index.ts');
const ENDPOINTS_DIR = join(REPO_ROOT, 'apps/frontend/services/endpoints');

function walkFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (/\.(tsx?|jsx?)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function resolveExpoRoute(route) {
  const clean = new URL(route, 'https://aaroh.test').pathname.replace(/^\/+|\/+$/g, '');
  const candidates = [
    join(FRONTEND_APP_DIR, `${clean}.tsx`),
    join(FRONTEND_APP_DIR, clean, 'index.tsx'),
    join(FRONTEND_APP_DIR, `${clean.replace(/^\([^)]+\)\//, '')}.tsx`),
    join(FRONTEND_APP_DIR, '(tabs)', `${clean}.tsx`),
    join(FRONTEND_APP_DIR, '(auth)', `${clean}.tsx`),
  ];
  if (candidates.some((p) => existsSync(p) && statSync(p).isFile())) return true;

  const segments = clean.split('/');
  return walkFiles(FRONTEND_APP_DIR).some((file: string) => {
    const routeSegments = file.slice(FRONTEND_APP_DIR.length + 1)
      .replace(/\.(tsx?|jsx?)$/, '')
      .split('/')
      .filter((segment) => !/^\(.*\)$/.test(segment));
    if (routeSegments.at(-1) === 'index') routeSegments.pop();
    return routeSegments.length === segments.length && routeSegments.every(
      (segment, index) => segment === segments[index] || /^\[[^.[\]]+\]$/.test(segment)
    );
  });
}

test('SHOWCASE routes resolve to existing Expo Router screen files', () => {
  const routesWithTargets = SHOWCASE.filter((item) => Boolean(item.route));
  assert.ok(routesWithTargets.length >= 15, 'Expected substantial SHOWCASE route entries');
  for (const item of routesWithTargets) {
    assert.ok(
      resolveExpoRoute(item.route),
      `Showcase feature "${item.id}" route "${item.route}" has no matching screen under apps/frontend/app`
    );
  }
});

const indexSrc = readFileSync(BACKEND_ROUTES_INDEX, 'utf8');
const routerModules = new Map<string, string>();
for (const [, bindings, file] of indexSrc.matchAll(/import\s+([\w\s,{}]+?)\s+from\s+['"](\.[^'"]+)['"]/g)) {
  const target = resolve(dirname(BACKEND_ROUTES_INDEX), `${file}.ts`);
  for (const binding of bindings.replace(/[{}]/g, '').split(',')) {
    routerModules.set(binding.trim().split(/\s+as\s+/).at(-1)!, target);
  }
}
const mounts = [...indexSrc.matchAll(/router\.use\(\s*['"]([^'"]+)['"]\s*,\s*(\w+)(?:\(\))?\s*\)/g)];
const prefixlessRouters = [...indexSrc.matchAll(/router\.use\(\s*(\w+)\s*\)/g)]
  .filter(([, handler]) => handler !== 'apiLimiter');

test('Backend API router mounts handlers from existing route modules', () => {
  assert.ok(mounts.length >= 18, 'Expected all /api sub-routers mounted in routes/index.ts');

  for (const [, prefix] of mounts) {
    assert.ok(prefix.startsWith('/'), `Mounted prefix "${prefix}" should begin with '/'`);
  }
  for (const handler of [...mounts.map(([, , name]) => name), ...prefixlessRouters.map(([, name]) => name)]) {
    const module = routerModules.get(handler);
    assert.ok(module && existsSync(module), `Mounted handler "${handler}" must match an imported route module`);
  }
});

test('Every frontend endpoint API path targets a mounted backend router prefix', () => {
  const mountedPrefixes = new Set(mounts.map(([, prefix]) => prefix));
  for (const [, handler] of prefixlessRouters) {
    const module = routerModules.get(handler);
    assert.ok(module, `Missing module for ${handler}`);
    const source = readFileSync(module, 'utf8');
    for (const [, prefix] of source.matchAll(/router\.(?:get|post|patch|delete|put|use)\(\s*['"](\/[^/'"]+)/g)) {
      mountedPrefixes.add(prefix);
    }
  }

  const files = readdirSync(ENDPOINTS_DIR).filter((f) => f.endsWith('.ts'));
  const checkedPaths = [];

  for (const file of files) {
    const src = readFileSync(join(ENDPOINTS_DIR, file), 'utf8');
    // Match static path literals or template strings passed to apiGet/apiPost/apiPatch/apiDelete
    const calls = src.matchAll(/\bapi(?:Get|Post|Patch|Delete|Put)(?:<[^>]*>)?\(\s*(['"`])(\/[^'"`]+)\1/g);
    for (const [, , apiPath] of calls) {
      const cleanPath = apiPath.split('${')[0].split('?')[0];
      const topSegment = '/' + cleanPath.replace(/^\/+/, '').split('/')[0];
      checkedPaths.push(`${file}:${apiPath}`);
      assert.ok(
        mountedPrefixes.has(topSegment),
        `Frontend endpoint ${file} calls "${apiPath}" (prefix "${topSegment}"), which is not mounted in apps/backend/src/routes/index.ts`
      );
    }
  }

  assert.ok(checkedPaths.length >= 25, `Expected >=25 frontend endpoint paths verified, saw ${checkedPaths.length}`);
});

test('Configured test files in backend and frontend package.json exist on disk', () => {
  for (const pkgPath of ['apps/backend/package.json', 'apps/frontend/package.json']) {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, pkgPath), 'utf8'));
    const testScript = pkg.scripts?.test ?? '';
    const testFiles = testScript.split(/\s+/).filter((token) => token.endsWith('.test.ts'));
    assert.ok(testFiles.length >= 10, `Expected >=10 tests configured in ${pkgPath}`);
    for (const rel of testFiles) {
      const abs = join(REPO_ROOT, dirname(pkgPath), rel);
      assert.ok(existsSync(abs), `Missing test file declared in ${pkgPath}: ${rel}`);
    }
  }
});

test('Frontend and backend maintain zero unguarded TODO/FIXME/HACK/@ts-ignore markers', () => {
  const dirs = [
    join(REPO_ROOT, 'apps/backend/src'),
    join(REPO_ROOT, 'apps/frontend/app'),
    join(REPO_ROOT, 'apps/frontend/lib'),
    join(REPO_ROOT, 'apps/frontend/services'),
    join(REPO_ROOT, 'packages/shared/src'),
  ];
  const badPattern = /\b(TODO|FIXME|HACK|XXX)\b|@ts-ignore|@ts-expect-error/;
  const hits = [];

  for (const dir of dirs) {
    for (const file of walkFiles(dir)) {
      const content = readFileSync(file, 'utf8');
      if (badPattern.test(content)) {
        hits.push(file);
      }
    }
  }
  assert.deepEqual(hits, [], `Unexpected TODO/FIXME/HACK/@ts-ignore found in: ${hits.join(', ')}`);
});

test('Privacy and baseline gate invariants remain explicitly documented in active contracts/services', () => {
  const contracts = readFileSync(join(REPO_ROOT, 'apps/frontend/services/contracts.ts'), 'utf8');
  const passportService = readFileSync(join(REPO_ROOT, 'apps/backend/src/services/passport.ts'), 'utf8');
  const telemetryBackend = readFileSync(join(REPO_ROOT, 'apps/backend/src/services/telemetry.ts'), 'utf8');
  const backendEntry = readFileSync(join(REPO_ROOT, 'apps/backend/src/index.ts'), 'utf8');

  assert.match(contracts, /export interface PassportPolicy/);
  assert.match(contracts, /provisional:\s*boolean/);
  assert.match(passportService, /PASSPORT_RULE_VERSION\s*=\s*'v0-provisional'/);
  assert.match(backendEntry, /morgan/);
  assert.match(backendEntry, /lat|lng/i);
  assert.ok(telemetryBackend.length > 0);
});
