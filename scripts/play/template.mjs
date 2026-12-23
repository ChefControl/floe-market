// Copy this to scripts/play/features/<name>.mjs and fill in every line. One feature, one file: leave everybody else's alone.
const PRICE = 500_000;

export const feature = {
    // What players call it.
    name:   'The takeout kiosk',
    // One sentence: what the player does, and what comes of it.
    about:  'The player holds Buy on the kiosk\'s square, pays for it, and it opens.',
    // 'a new game', or the address of a demo game (SKILL.md lists them).
    from:   '?upto=plot3',
    // The panels it opens, by id. Take their lines out of scripts/play/notPlayed.mjs.
    shows:  [],
    // The fault you planted in the game to see this fail. Do it for real, then put the game back.
    broken: 'The kiosk cost $400,000',
    // What a player does, then what must be true afterwards. Check exact amounts, and never what luck decides.
    async play(player, { check })
    {
        await player.walkTo('tile:kiosk');
        const before = await player.waitUntil('now => !now.inFlight', { what: 'the money to land' });
        check('it is for sale', !before.owned.includes('kiosk'));

        await player.holdUntil('e', 'now => now.owned.includes("kiosk")');
        const after = await player.now();
        check('it cost $500,000', before.money - after.money === PRICE);
        await player.shot('kiosk');
    },
};
