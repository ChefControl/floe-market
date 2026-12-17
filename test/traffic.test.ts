import { expect, it } from 'vitest';
import { HOUSE_PATH_Z } from '../src/ecs/floorPlan';
import { bought, loadGame } from './helpers';

it('a driver who gets out to shove the player stands with both legs straight, and is back in their seat after', async () =>
{
    const game             = await loadGame({ tiles: bought('pack', 'sled') });
    const { SLED, viewOf } = game.counters;
    game.runUntil(() => SLED.trading.queue.length > 0, 10);
    const [customer] = SLED.trading.queue;
    const driver     = viewOf(customer).driver!;
    const seat       = driver.position.clone();
    game.placePlayer(customer.x, HOUSE_PATH_Z);
    game.runUntil(() => customer.out?.step === 'walk', 20);
    game.run(0.1);
    expect(driver.legs[0].rotation.x).not.toBe(0);
    game.runUntil(() => customer.out?.step === 'shove', 5);
    expect(driver.legs[0].rotation.x).toBeCloseTo(0, 5);
    game.runUntil(() => customer.out?.step === 'in', 5);
    expect(driver.legs[0].rotation.x).toBeCloseTo(0, 5);
    game.runUntil(() => !customer.out, 5);
    expect(driver.position.distanceTo(seat)).toBeLessThan(1e-6);
});
