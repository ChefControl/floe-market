// The casino yacht coming in: from the open sea, sideways onto the quay, then its gangway. Nobody boards before that.
import type { Casino } from './casino';

// Seconds for each part.
export const SAIL = { in: 9, alongside: 3, gangway: 0.8 };

const MOORED_AFTER = SAIL.in + SAIL.alongside + SAIL.gangway;

export function setSail(casino: Casino)
{
    Object.assign(casino.places.casinoBoat, { open: true, docked: false });
    casino.sailed = 0;
}

export function moor({ places }: Casino)
{
    Object.assign(places.casinoBoat, { open: true, docked: true });
}

export function sailIn(casino: Casino, dt: number)
{
    const { open, docked } = casino.places.casinoBoat;

    if (open && !docked)
    {
        casino.sailed += dt;

        if (casino.sailed >= MOORED_AFTER)
        {
            moor(casino);
        }
    }
}
