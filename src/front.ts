// The takings of the game being played (src/ecs/takings.ts), for the parts that haven't moved to src/ecs.
import * as rules from './ecs/takings';
import { stage } from './layout';
import { reviews } from './rating';
import { simulation } from './simulation';

export { TRICKLE } from './ecs/takings';

export const front = simulation.takings;
front.mode = readMode();

function readMode(): rules.RentMode
{
    // (a playtest switch: the live game is always rent)
    if (!import.meta.env.DEV && import.meta.env.MODE !== 'demo')
    {
        return 'rent';
    }

    try
    {
        return new URLSearchParams(location.search).get('front') === 'trickle' ? 'trickle' : 'rent';
    }
    catch
    {
        return 'rent';
    }
}

export const tillShare   = () => rules.shareOf(front, stage.n);
export const tillRate    = () => rules.takingsRate(front);
export const toTill      = (values: number[]) => rules.takeIn(front, values, stage.n);
export const frontReview = (stars: number) => rules.reviewMarket(reviews, stars, stage.n);
