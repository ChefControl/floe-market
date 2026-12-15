import type { Entity, World } from '../vendor/koota/index';
import { acceptCommitted, cargo, deposit, room, Stack, withdraw } from './inventory';
import { personal, STARTER_RICE } from './personal';
import type { Stores } from './production';

type Sources = Pick<Stores, 'counter' | 'sled' | 'walkCash' | 'sledCash'>;
type Destinations = Pick<Stores, 'tray' | 'pile' | 'register'>;
interface Goods {
  fillets: Entity[];
  bills: Entity[];
}

export function marketLeftovers(stores: Sources): Goods {
  function drain(source: Entity) {
    const items = source.get(Stack)!.landed.slice();
    for (const item of items) if (!withdraw(source, item)) throw Error('Invalid handover');
    return items;
  }
  return {
    fillets: [...drain(stores.counter), ...drain(stores.sled)],
    bills: [...drain(stores.walkCash), ...drain(stores.sledCash)],
  };
}

// A counter can still receive a flight after the stage transition takes its first load.
export function lateHandover(w: World, stores: Sources, transfer: () => void) {
  const transition = personal(w).transition;
  if (transition.duration === 6.6 && transition.t < 1) return;
  if (
    stores.counter.get(Stack)!.landed.length ||
    stores.sled.get(Stack)!.landed.length ||
    stores.walkCash.get(Stack)!.landed.length ||
    stores.sledCash.get(Stack)!.landed.length
  )
    transfer();
}

// Already committed stock is never lost, even if both normal limits have been reached.
export function receiveMarket(
  w: World,
  stores: Destinations,
  left: Goods,
  show?: (item: Entity, to: Entity) => void,
) {
  for (const item of left.fillets) {
    const to = room(stores.tray) ? stores.tray : stores.pile;
    if (!acceptCommitted(w, item, to, 0.6, 1.6, 'fish')) throw Error('Invalid committed fillet');
    show?.(item, to);
  }
  for (const item of left.bills) {
    if (!acceptCommitted(w, item, stores.register, 0.7, 1.6, 'bill')) throw Error('Invalid committed bill');
    show?.(item, stores.register);
  }
}

export function starterRice(w: World, pot: Entity, show?: (item: Entity) => void) {
  for (let i = 0; i < STARTER_RICE && room(pot); i++) {
    const item = cargo(w, 'rice');
    if (!deposit(w, item, pot, 1.2 + i * 0.1, 0.5)) throw Error('Cannot deliver starter rice');
    show?.(item);
  }
}
