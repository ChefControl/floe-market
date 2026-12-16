// Draws the bills customers pay with. Which bills there are is decided in src/ecs/money.ts.
import type { Vector3 } from 'three';
import type { Toss } from './ecs/goods';
import { payInto } from './ecs/money';
import type { Holder } from './holder';
import { newBill } from './items';
import { simulation } from './simulation';

export function tossBills({ cash, values, from, toss, gap }: { cash: Holder; values: number[]; from: Vector3; toss: Toss; gap: number })
{
    const bills = payInto({ world: simulation.world, cash: cash.stock, values, toss, gap });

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
