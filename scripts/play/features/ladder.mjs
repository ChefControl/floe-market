const CLIMB_TAKES = 5;

export const feature = {
    name:   'The ladder to the cellar',
    about:  'The player stands in the circle in front of the ladder and comes out on the dock, then goes down the hatch again.',
    from:   '?stage3=on&cellar&beaten=1&full',
    shows:  [],
    broken: 'Standing at the ladder didn\'t start the climb',
    async play(player, { check })
    {
        const start = await player.now();
        check('they start in the cellar', start.down);

        await player.walkTo('ladder');
        const above = await player.waitUntil('now => !now.down && !now.player.held.length', { atMost: CLIMB_TAKES, what: 'the climb up' });
        check('they come out on the dock', above.player.y > start.player.y);
        await player.shot('up-the-ladder');

        await player.walkTo('hatch');
        const below = await player.waitUntil('now => now.down && !now.player.held.length', { atMost: CLIMB_TAKES, what: 'the climb down' });
        check('they are back in the cellar', below.player.y === start.player.y);
    },
};
