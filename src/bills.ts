// Draws the bills customers pay with. Which bills there are is decided in src/ecs/money.ts.
import type { Vector3 } from 'three';
import type { Holder } from './holder';
import { newBill } from './items';
import type { Entity } from './vendor/koota/index';

// `bills` has one for each value, or nothing where a full till's top bill took the money.
export function showBills({ cash, values, bills, from }: { cash: Holder; values: readonly number[]; bills: readonly (Entity | null)[]; from: Vector3 })
{
    for (const [i, bill] of bills.entries())
    {
        const mesh = newBill(values[i]);
        mesh.position.copy(from);

        if (bill !== null)
        {
            cash.show(bill, mesh);
        }
    }
}
