// Holding Buy without a keyboard. What each new press does, the page decides as it draws, so here it's done at the same moments.
import { throwAway } from '../src/ecs/bins';
import type { DrawingSteps, Game, TickInput } from '../src/ecs/game';
import { isAtGong, strikeGong } from '../src/ecs/gong';

const nothing = () =>
{};

const NOTHING_DRAWN: DrawingSteps = {
    beforeCooking:  nothing, afterCooking:   nothing, beforePlayer:   nothing, beforeHands:    nothing, afterPickUp:    nothing, afterPutDown:   nothing, beforePaying:   nothing,
    afterHands:     nothing, afterReeling:   nothing, afterCasino:    nothing, beforeRunners:  nothing, afterRunners:   nothing, afterCellar:    nothing, afterTables:    nothing,
    afterClub:      nothing, afterCustomers: nothing, afterFlights:   nothing, afterSeasons:   nothing, afterShow:      nothing, afterLessons:   nothing, afterOffer:     nothing,
};

export class Buyer
{
    readonly input: TickInput;

    holding = false;

    constructor(game: Game)
    {
        this.input = {
            steer:     () => null,
            buying:    () => this.holding,
            hurry:     () => false,
            sees:      () => true,
            listening: () => true,
            drawing:   {
                ...NOTHING_DRAWN,
                beforePaying: this.onPress(() => throwAway(game)),
                afterClub:    this.onPress(() => ringIfThere(game)),
            },
        };
    }

    private onPress(act: () => void)
    {
        let wasHolding = false;

        return () =>
        {
            if (this.holding && !wasHolding)
            {
                act();
            }

            wasHolding = this.holding;
        };
    }
}

function ringIfThere(game: Game)
{
    if (isAtGong(game.cellar))
    {
        strikeGong(game, { isHurried: false });
    }
}
