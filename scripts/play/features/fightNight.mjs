const PRIZE        = 250_000;
const WALKS_IN     = 40;
const CROWD_IS_FED = 120;
const FIGHT_TAKES  = 60;

export const feature = {
    name:   'Fight night',
    about:  'Down in the cellar the player rings the gong, a boss walks in with his crowd, they all watch him thrown, and a win beats him and pays his prize.',
    from:   '?stage3=on&cellar&beaten=1&full&gong',
    shows:  ['gong', 'watchWrap'],
    broken: "The gong's button couldn't be clicked; the fans walked out as the winning throw started",
    async play(player, { check })
    {
        await player.walkTo('gong');
        const card = await player.words('#gong');
        check('the card names the next boss', card.includes('Yokobashiri'));
        check('the card gives your chances', card.includes('Your chances'));

        const before = await player.now();
        await player.click('#gongGo');
        await player.waitUntil('now => now.fight.rush', { atMost: WALKS_IN, what: 'the boss to come' });
        await player.waitUntil('now => now.fight.phase === "fight" && now.showing.includes("watchWrap")', { atMost: CROWD_IS_FED, what: 'the fight to start' });
        await player.shot('fight-night');

        const thrown = await player.waitUntil('now => now.fight.phase === "pay" && now.fight.t > 1', { atMost: FIGHT_TAKES, what: 'the throw' });
        await player.shot('the-throw');
        check('the fans stay for the throw', thrown.fans.all > 0 && thrown.fans.leaving === 0);

        const after = await player.waitUntil('now => !now.fight.rush && !now.inFlight', { atMost: FIGHT_TAKES, what: 'the fight to end' });
        check('he counts as beaten', after.fight.beaten === before.fight.beaten + 1);
        check('his prize is paid', after.money - before.money === PRIZE);
    },
};
