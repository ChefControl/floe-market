import type { Entity, World } from '../vendor/koota/index';
import { acceptCommitted, Cargo, cargo, deposit, Flight, LocatedIn, room, select } from './inventory';
import { frontRules } from './front';

// In V7 only settled bills can absorb change. A full till whose bills are
// still airborne must accept the committed payment as a separate flight.
export function admitBill(
  w: World,
  to: Entity,
  bill: Entity,
  duration: number,
  arc: number,
  overflow: number,
) {
  const value = bill.get(Cargo)?.value;
  if (
    !w.has(to) ||
    !w.has(bill) ||
    bill.get(Cargo)?.kind !== 'bill' ||
    bill.has(Flight) ||
    bill.targetFor(LocatedIn) !== undefined ||
    value === undefined ||
    !Number.isFinite(value) ||
    value < 0 ||
    !Number.isFinite(arc) ||
    !Number.isFinite(duration) ||
    duration < 0 ||
    !Number.isFinite(overflow) ||
    overflow < 0
  )
    throw Error('Invalid bill transfer');
  if (room(to)) {
    if (!deposit(w, bill, to, duration, arc)) throw Error('Rejected bill');
  } else {
    const top = select(to);
    if (top !== undefined) {
      const data = top.get(Cargo)!;
      if (data.kind !== 'bill' || data.value === undefined || !Number.isFinite(data.value + value))
        throw Error('Invalid till merge');
      data.value += value;
      bill.destroy();
      return false;
    }
    if (!acceptCommitted(w, bill, to, overflow, arc, 'bill')) throw Error('Invalid committed bill');
  }
  return true;
}

export function issueBills(w: World, to: Entity, all: number[], restaurant: boolean) {
  const values = frontRules(w).toTill(all);
  const seconds = restaurant ? 0.6 : 0.35,
    stagger = restaurant ? 0.05 : 0.04,
    arc = restaurant ? 1.6 : 1;
  const arrivals: Entity[] = [];
  for (const [index, value] of values.entries()) {
    const bill = cargo(w, 'bill', value);
    if (admitBill(w, to, bill, seconds + index * stagger, arc, seconds)) arrivals.push(bill);
  }
  return { arrivals, total: values.reduce((n, v) => n + v, 0) };
}
export type Receipt = ReturnType<typeof issueBills>;
