const FIRST_CHIP  = 25;
const SECOND_CHIP = 100;

export const feature = {
    name:   'The casino',
    about:  "On the riverboat the player steps onto a game's pad, chooses to play, sets a stake, and wins or loses the market's money.",
    from:   '?stage=1',
    shows:  ['slotsAsk', 'slots', 'rouletteAsk', 'roulette'],
    broken: "The slots didn't take the stake",
    async play(player, { check })
    {
        await sitDownAt(player, 'slots');
        await playRound(player, { check, button: '#pull', says: '#slotsMsg', stake: FIRST_CHIP });

        await sitDownAt(player, 'roulette');
        await player.click('[data-bet=red]');
        await player.click('#roulette [data-stake="2"]');
        await playRound(player, { check, button: '#spin', says: '#rouletteMsg', stake: FIRST_CHIP + SECOND_CHIP });
        await player.shot('casino');
    },
};

async function sitDownAt(player, game)
{
    await player.walkTo(game);
    await player.waitUntil(`now => now.showing.includes("${game}Ask") && !now.showing.includes("${game}")`, { what: `${game} to ask first` });
    await player.click('Play');
    await player.waitUntil(`now => now.showing.includes("${game}") && !now.showing.includes("${game}Ask")`, { what: `${game} to open` });
}

// Luck is new on every visit, so what's checked is the sum and never who wins.
async function playRound(player, { check, button, says, stake })
{
    const { money } = await player.now();
    check(`the button says $${stake}`, (await player.words(button)).includes(`$${stake}`));
    await player.click(button);
    await player.waitUntil(`now => now.money === ${money - stake}`, { what: `the $${stake} to be taken` });
    await player.waitUntil(`() => /you win|no luck|house wins/i.test(floe.words("${says}") ?? "")`, { what: 'the round to end' });

    const result = await player.words(says);
    const won    = Number(/you win \$([\d,]+)/i.exec(result)?.[1].replaceAll(',', '') ?? 0);
    const now    = await player.waitUntil('now => !now.inFlight', { what: 'the winnings to land' });
    check(`"${result}" is what was paid`, now.money === money - stake + won);
}
