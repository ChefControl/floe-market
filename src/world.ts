// The world is built in the order of these lines, and what stands where hangs on it: every random look comes from one row of dice.
import './backdrop';
import { deck1, deck2 } from './marketGround';
import { fence1, gapLogs, quayLogs } from './dock/fence';
import { road1, road2 } from './ground/roads';
import { trees1, trees2 } from './woods';
import './ground/drifts';
import { wild } from './wild';

export { gapLogs, quayLogs } from './dock/fence';
export { ROAD1_X, ROAD2_X, ROAD_HALF } from './ecs/marketPlan';
export { updFloes } from './marketGround';
export { treeGroup } from './woods';

export const stage1Only = { fence: fence1, road: road1, trees: trees1 };
export const stage2Only = { road: road2, trees: trees2, plants: wild };

export function swapDecks()
{
    deck1.visible = false;
    deck2.visible = true;
}

export const openQuayGap = () => quayLogs.forEach(object =>
{
    object.visible = false;
});

export const closeGap = () => gapLogs.forEach(object =>
{
    object.visible = true;
});
