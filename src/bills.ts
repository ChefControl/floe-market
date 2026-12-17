// Draws the bills customers pay with. Which bills there are is decided in src/ecs/money.ts.
import type { Goods } from './ecs/goods';
import type { Vector3 } from 'three';
import type { Holder } from './holder';
import { newBill } from './items';

// `bills` has one for each value, or nothing where a full till's top bill took the money.
export function showBills({ cash, values, bills, from }: { cash: Holder; values: readonly number[]; bills: readonly (Goods | null)[]; from: Vector3 })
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
