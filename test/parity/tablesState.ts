const CARDS = ['rouletteAsk', 'roulette', 'blackjackAsk', 'blackjack', 'slotsAsk', 'slots'];

// What the casino's cards say, which buttons work, what its people say, and what the player's down.
export async function tablesReader()
{
    const { losses, visits }                     = await import('../../src/casinoKit');
    const { croupierSays, chipsOnFelt, ballOff } = await import('../../src/rouletteTable');
    const { dealerSays, onFelt, inShoe }         = await import('../../src/blackjackTable');
    const { signSays }                           = await import('../../src/slotMachine');

    return {
        now: () => ({
            cards: CARDS.map(shown),
            says:  [croupierSays(), dealerSays(), signSays()],
            felt:  [chipsOnFelt(), ballOff(), onFelt(), inShoe().length],
            down:  [losses.down, visits.n],
        }),
    };
}

function shown(id: string)
{
    const card = document.getElementById(id)!;

    return !card.hidden && [card.textContent, [...card.querySelectorAll('button')].map(stateOf)];
}

const stateOf = (button: HTMLButtonElement) => [button.id, button.disabled, button.hidden, button.dataset.state, button.getAttribute('aria-pressed')];
