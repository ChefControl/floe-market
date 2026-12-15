import { cargo } from '../src/ecs/inventory';
import { collectBill } from '../src/ecs/progress';
import type { Session } from '../src/ecs/session';

// Create an already-earned, in-flight bill for a settlement test.
export function seedBill(game: Session, value: number) {
  collectBill(game.world, cargo(game.world, 'bill', value));
}
