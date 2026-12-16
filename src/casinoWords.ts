// How the casino's tables tell what came of a round.
import { isBlackjack, isBust, total, type BlackjackRound } from './ecs/blackjack';
import { colorOf, type RouletteRound } from './ecs/roulette';
import { lineMultiplier, THREE, type SlotsRound } from './ecs/slots';
import { money } from './util';

const VERB = { win: 'wins', push: 'pushes', bust: 'busts', lose: 'loses', blackjack: 'wins', even: 'wins' } as const;

export function blackjackLine(blackjackRound: BlackjackRound)
{
    const dealer2 = blackjackRound.dealer;
    const back    = blackjackRound.paid;

    const chooseLead = () =>
    {
        if (isBust(dealer2))
        {
            return `Dealer busts with ${total(dealer2)}`;
        }

        if (isBlackjack(dealer2))
        {
            return 'Dealer has blackjack';
        }

        return `Dealer has ${total(dealer2)}`;
    };

    const lead = chooseLead();

    if (blackjackRound.hands.length > 1)
    {
        const each = blackjackRound.results.map((x, i) => `hand ${i + 1} ${VERB[x.outcome]}`).join(', ');

        return `${lead}: ${each}. ${back > 0 ? `${money(back)} back.` : 'The house wins.'}`;
    }

    if (blackjackRound.insured)
    {
        return `Dealer has blackjack: insurance pays ${money(blackjackRound.insured)}.`;
    }

    const hand = blackjackRound.hands[0];
    const x    = blackjackRound.results[0];

    switch (x.outcome)
    {
        case 'blackjack':
            return `Blackjack! You win ${money(x.payout)}!`;
        case 'even':
            return `Even money: you win ${money(x.payout)}!`;
        case 'win':
            return isBust(dealer2) ? `Dealer busts with ${total(dealer2)}: you win ${money(x.payout)}!`
                : `${total(hand.cards)} beats ${total(dealer2)}: you win ${money(x.payout)}!`;
        case 'push':
            return `${total(hand.cards)} each: a push, your ${money(hand.stake)} back.`;
        case 'bust':
            return `Bust with ${total(hand.cards)}: the house wins.`;
        case 'lose':
            return isBlackjack(dealer2) ? 'Dealer has blackjack: the house wins.' : `Dealer has ${total(dealer2)}: the house wins.`;
    }
}

export function rouletteLine(rouletteRound: RouletteRound)
{
    const color = colorOf(rouletteRound.pocket);
    const name  = `${rouletteRound.pocket} ${color[0].toUpperCase()}${color.slice(1)}`;

    return rouletteRound.win > 0 ? `${name}: you win ${money(rouletteRound.win)}!` : `${name}: the house wins.`;
}

export function slotsLine(slotsRound: SlotsRound)
{
    const said = slotsRound.line.join(' ');

    if (slotsRound.win <= 0)
    {
        return `${said}: no luck this time.`;
    }

    return lineMultiplier(slotsRound.line) === THREE['7'] ? `Jackpot! You win ${money(slotsRound.win)}!` : `${said}: you win ${money(slotsRound.win)}!`;
}
