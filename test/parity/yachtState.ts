const PANELS = ['bubbly', 'tears', 'shameCard', 'coin', 'gong'];

// The waiter and his champagne, the restroom, the coin toss, and the player through it all.
export async function yachtReader()
{
    const { salonView }                                = await import('../../src/casinoSalon');
    const { restroomView }                             = await import('../../src/casinoRestroom');
    const { losses }                                   = await import('../../src/casinoKit');
    const { simulation: { player, obstacles, hands } } = await import('../../src/simulation');
    const { player: { g: person, back } }              = await import('../../src/player');

    return {
        now: () =>
        {
            const { waiter, drinking, says, staff }    = salonView();
            const { crying, says: sobs, puddle, door } = restroomView();

            return {
                waiter:   [staff[1]?.x, waiter, drinking, says],
                restroom: [crying, sobs, puddle, door, obstacles.boxes.restroom.length],
                panels:   PANELS.map(shown),
                body:     [player.x, player.y, player.z, player.h, player.moving, player.stride, person.position.x, person.position.y],
                scenes:   [[...player.holds], player.tipsy.left, losses.down],
                arms:     [back.totalCount, hands.tossed],
            };
        },
    };
}

function shown(id: string)
{
    const element = document.getElementById(id);

    return element && !element.hidden && [element.textContent, [...element.querySelectorAll('button')].map(button => [button.disabled, button.dataset.state])];
}
