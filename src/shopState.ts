import type { ShopSquare } from './ecs/shopPlan';
import { isModOffered } from './ecs/upgrades';
import { simulation } from './simulation';

import { type ModId } from './economy';

export interface Square extends ShopSquare {
    title: string;

    bench?: boolean;

    label?: string;
}

export const shop: { current: Square | null } = {current: null};

export const atSquare = () => shop.current !== null;

export const modOffered = (id: ModId) => isModOffered(simulation.upgrades, id);
