const HER_YARD = { x: 20, z: 4.2 };

export const feature = {
    name:   'Footprints in the snow',
    about:  'In winter whoever walks over snow leaves footprints, and the player finds their own in her yard.',
    from:   '?stage=1',
    shows:  [],
    broken: 'leaveSteps (ground/footprints.ts) returned at once: "Waited 30 s in the game for footprints in the snow"',
    async play(player, { check })
    {
        await player.walkTo(HER_YARD.x, HER_YARD.z);
        const { prints } = await player.waitUntil('now => now.prints > 0', { what: 'footprints in the snow' });
        check(`there are ${prints} prints in the snow`, prints > 0);
        await player.shot('footprints');
    },
};
