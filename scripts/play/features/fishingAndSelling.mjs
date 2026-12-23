const FIRST_LOAD    = 6;
const A_FEW         = 4;
const SLICE_PRICE   = 4;
const FISHING_TAKES = 90;
const SELLING_TAKES = 60;

export const feature = {
    name:   'Fishing and selling',
    about:  'A new player hooks fish, carries the slices to the counter, and picks up the cash customers leave.',
    from:   'a new game',
    shows:  ['coach'],
    broken: 'Fish sold for $5 a slice',
    async play(player, { check })
    {
        check('the first lesson says where to fish', (await player.words('#coach'))?.includes('Stand here to fish'));
        const carried = await sellSomeFish(player);

        const { money, inFlight, tills, stores, withCustomers } = await player.now();
        const sold                                              = carried - stores.counter - withCustomers;
        check(`${sold} slices sold for $4 each`, money + inFlight + tills.counter === sold * SLICE_PRICE);
        await player.shot('fishing-and-selling');
    },
};

// A new game has no crew, so all of this is the player's doing. Says how many slices they brought.
export async function sellSomeFish(player)
{
    await player.walkTo('fishing');
    await player.waitUntil(`now => now.stores.pile >= ${FIRST_LOAD}`, { atMost: FISHING_TAKES, what: 'the player to catch fish' });

    await player.walkTo('pile');
    await player.waitUntil(`now => now.arms.fish >= ${A_FEW}`, { what: 'fish in their arms' });

    await player.walkTo('counter');
    const { arms, stores, withCustomers } = await player.now();
    await player.waitUntil('now => !now.arms.fish', { what: 'the fish to go on the counter' });
    await player.waitUntil(`now => now.tills.counter >= ${2 * SLICE_PRICE}`, { atMost: SELLING_TAKES, what: 'customers to buy' });

    await player.walkTo('counter-cash');
    await player.waitUntil('now => now.money > 0 && !now.inFlight', { what: 'the cash to be picked up' });

    return (arms.fish ?? 0) + stores.counter + withCustomers;
}
