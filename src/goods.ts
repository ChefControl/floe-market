import type { CargoKind } from './ecs/inventory';
import type { Object3D } from 'three';

// Decorative props use the same mesh builders as stock. Only create a live
// entity when the game admits the good, or bind the one a recipe already made.
type Good = Readonly<{ kind: CargoKind; value?: number; mush: boolean }>;
const descriptions = new WeakMap<Object3D, Good>();
export function describe<T extends Object3D>(view: T, kind: CargoKind, value?: number, mush = false) {
  descriptions.set(view, { kind, value, mush });
  return view;
}
export const description = (view: Object3D) => descriptions.get(view);
