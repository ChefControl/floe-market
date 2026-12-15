// The Blender collections in art/dock.blend are rigid parts, in model space.
// Keep only their indexed geometry and paint. The game bakes them into its
// own skinned characters, pooled fish and static batches.
import type { BufferGeometry } from 'three';

const parts = ['parka', 'hood', 'armL', 'armR', 'legL', 'legR', 'expression', 'bench', 'counter', 'tray', 'fish', 'tail'] as const;
type Part = typeof parts[number];
export type Paint = { geo: BufferGeometry; slot: string; c: number };
type Models = Record<Part, Paint[]>;
export let dockModels: Models | undefined;

// Publish all rigid parts together. A partial dock cannot dress a complete character.
export function installDock(collections: Map<string, Paint[]>) {
  const models = {} as Models;
  for (const name of parts) {
    const pieces = collections.get(name);
    if (!pieces?.length) throw new Error('Missing dock part ' + name);
    models[name] = pieces;
  }
  dockModels = models;
}
