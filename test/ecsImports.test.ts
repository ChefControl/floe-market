// @vitest-environment node
import { it, expect } from 'vitest';
import { rolldown } from 'rolldown';
import { relative } from 'node:path';

import { parseSync } from 'rolldown/utils';
import { readFileSync } from 'node:fs';
const platform = new Set([
  'window',
  'document',
  'localStorage',
  'sessionStorage',
  'navigator',
  'requestAnimationFrame',
  'setTimeout',
  'setInterval',
  'performance',
  'globalThis',
  'process',
  'Date',
  'fetch',
  'XMLHttpRequest',
  'Audio',
  'WebSocket',
  'HTMLElement',
  'location',
  'require',
  'eval',
]);
function checkCode(name: string, code: string) {
  const parsed = parseSync(name, code);
  if (parsed.errors.length) throw Error('Parse failed for ' + name);
  // Session selection and lifecycle registries are infrastructure. RED is a fixed roulette lookup.
  const allowed = new Set([
    'src/game.ts:loops',
    'src/ecs/session.ts:current',
    'src/ecs/session.ts:listeners',
    'src/ecs/roulette.ts:RED',
  ]);
  const literals = new Set<string>();
  for (const statement of parsed.program.body) {
    const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
    if (declaration?.type !== 'VariableDeclaration') continue;
    for (const v of declaration.declarations) {
      let init = v.init;
      if (declaration.kind === 'const' && v.init?.type !== 'NewExpression') {
        while (init?.type === 'TSAsExpression' || init?.type === 'TSSatisfiesExpression')
          init = init.expression;
        if (
          v.id.type === 'Identifier' &&
          (init?.type === 'ArrayExpression' || init?.type === 'ObjectExpression')
        )
          literals.add(v.id.name);
        continue;
      }
      const id = v.id.type === 'Identifier' ? v.id.name : '?';
      if (!allowed.has(name + ':' + id)) throw Error('Review module state ' + name + ':' + id);
    }
  }
  function walk(value: unknown) {
    if (!value || typeof value !== 'object') return;
    const node = value as Record<string, unknown>,
      type = node.type;
    if (
      typeof type === 'string' &&
      type.startsWith('TS') &&
      type !== 'TSAsExpression' &&
      type !== 'TSNonNullExpression' &&
      type !== 'TSSatisfiesExpression' &&
      type !== 'TSTypeAssertion'
    )
      return;
    if (type === 'Identifier' && platform.has(String(node.name)))
      throw Error('Platform reference ' + node.name + ' in ' + name);
    if (type === 'ImportExpression' && (node.source as { type: string }).type !== 'Literal')
      throw Error('Unresolved dynamic import in ' + name);
    const callee = node.callee as { property?: { name?: string }; object?: unknown } | undefined;
    let target =
      type === 'AssignmentExpression'
        ? node.left
        : type === 'UpdateExpression' || (type === 'UnaryExpression' && node.operator === 'delete')
          ? node.argument
          : type === 'CallExpression' &&
              [
                'add',
                'set',
                'push',
                'splice',
                'pop',
                'sort',
                'reverse',
                'shift',
                'unshift',
                'fill',
                'clear',
                'delete',
              ].includes(callee?.property?.name ?? '')
            ? callee?.object
            : null;
    while (target && typeof target === 'object' && 'object' in target) target = target.object;
    if (target && typeof target === 'object' && 'name' in target && literals.has(String(target.name)))
      throw Error('Mutation of module data ' + name + ':' + target.name);
    for (const item of Object.values(value)) walk(item);
  }
  walk(parsed.program);
}
it('detects platform calls, untraceable imports and shared mutable state even inside an allowed folder', () => {
  for (const code of [
    'export function f(){ document.title="done" }',
    'let timer=0',
    'const xs=[];export function f(){xs.push(1)}',
    'const shared={n:0};export function f(){shared.n++}',
    'export const table=new Map()',
    'const f=(s:string)=>import(s)',
  ]) {
    expect(() => checkCode('src/ecs/example.ts', code)).toThrow();
  }
  expect(() =>
    checkCode('src/ecs/example.ts', "import type { Material } from 'three'; export const label='window';"),
  ).not.toThrow();
});

it('keeps runtime dependencies of game.ts inside the simulation', async () => {
  const graph = new Map<string, string[]>();
  const build = await rolldown({
    input: 'src/game.ts',
    plugins: [
      {
        name: 'simulation-boundary',
        moduleParsed(module) {
          graph.set(module.id, [...module.importedIds, ...module.dynamicallyImportedIds]);
        },
      },
    ],
  });
  try {
    await build.generate({ format: 'esm' });
    const seen = new Set<string>();
    function visit(id: string, path: string[]) {
      if (seen.has(id)) return;
      seen.add(id);
      const name = relative(process.cwd(), id);
      const chain = [...path, name];
      expect(name, chain.join(' -> ')).toMatch(/^src\/(game\.ts$|ecs\/|runnerEcs\/|vendor\/koota\/)/);
      if (!name.startsWith('src/vendor/') && !name.endsWith('.json')) {
        expect(name).toMatch(/\.[cm]?[jt]sx?$/);
        checkCode(name, readFileSync(id, 'utf8'));
      }
      for (const next of graph.get(id) ?? []) visit(next, chain);
    }
    visit(process.cwd() + '/src/game.ts', []);
    expect(seen.size).toBeGreaterThan(10);
  } finally {
    await build.close();
  }
});
