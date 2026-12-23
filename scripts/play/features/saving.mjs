import { sellSomeFish } from './fishingAndSelling.mjs';

const SAVED_WITHIN = 10;
const SLICE_PRICE  = 4;
const AWAY         = { x: 0, z: 2 };

export const feature = {
    name:   'Saving',
    about:  'The game saves itself every few seconds, and opens again just as it was left.',
    from:   'a new game',
    shows:  ['settings'],
    broken: 'The fish pile was lost on reload',
    async play(player, { check })
    {
        await sellSomeFish(player);
        await player.walkTo(AWAY.x, AWAY.z);
        await player.waitUntil('now => JSON.parse(localStorage.getItem("floe-market-v1")).money === now.money', { atMost: SAVED_WITHIN, what: 'the game to save itself' });

        const before = await player.now();
        await player.reload();
        const after = await player.now();
        check('their money is still there', after.money === before.money);
        check('nothing is lost or made', worth(after) === worth(before));
        await player.shot('saving');

        await player.click('#gear');
        await player.click('#restart');
        check('erasing asks a second time', await player.words('#restartText') === 'Tap again to erase progress');
        check('one tap erases nothing', (await player.now()).money === before.money);
    },
};

// Customers go on buying meanwhile, which turns slices into cash, so it's all counted as money.
function worth({ money, inFlight, tills, stores, arms, withCustomers })
{
    const slices = stores.pile + stores.counter + withCustomers + (arms.fish ?? 0);

    return money + inFlight + tills.counter + slices * SLICE_PRICE;
}
