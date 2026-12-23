const A_FEW       = 2;
const KIOSK_PRICE = 500_000;

export const feature = {
    name:   'The sushi kitchen',
    about:  'The player brings fish and rice to the kitchen line, collects what diners paid, and spends it on the next upgrade.',
    from:   '?upto=plot3',
    shows:  ['shop'],
    broken: 'The kiosk cost $400,000',
    async play(player, { check })
    {
        await carry(player, { kind: 'fish', from: 'pile', to: 'fish-tray' });
        await carry(player, { kind: 'rice', from: 'rice-stack', to: 'rice-pot' });

        const before = await player.now();
        await player.walkTo('register');
        await player.waitUntil(`now => now.money > ${before.money} && !now.inFlight`, { what: "the diners' money to be picked up" });

        await buyTheKiosk(player, check);

        await player.walkTo('sushi-square');
        await player.waitUntil('now => now.showing.includes("shop")', { what: 'the list of levels to open' });
        check('the list of levels has Marketing', (await player.words('#shop')).includes('Marketing'));
    },
};

async function carry(player, { kind, from, to })
{
    await player.walkTo(from);
    await player.waitUntil(`now => now.arms.${kind} >= ${A_FEW}`, { what: `${kind} in their arms` });
    await player.walkTo(to);
    await player.waitUntil(`now => !now.arms.${kind}`, { what: `the kitchen to take the ${kind}` });
}

async function buyTheKiosk(player, check)
{
    await player.walkTo('tile:kiosk');
    const before = await player.waitUntil('now => !now.inFlight', { what: 'the money to land' });
    check('the kiosk is for sale', !before.owned.includes('kiosk'));

    await player.holdUntil('e', 'now => now.owned.includes("kiosk")');
    const after = await player.now();
    check('the kiosk cost $500,000', before.money - after.money === KIOSK_PRICE);
    await player.shot('sushi-kitchen');
}
