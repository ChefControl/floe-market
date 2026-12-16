import { isModOffered } from './ecs/upgrades';
import { simulation } from './simulation';
import { BENCH_PAD } from './ecs/cellarPlan';
import { MARKET_SQUARE, SUSHI_SQUARE } from './ecs/marketPlan';

import { type ModId } from './economy';

import { type StageN } from './layout';

export const SHOPS = [MARKET_SQUARE, SUSHI_SQUARE, { x: BENCH_PAD.x, z: BENCH_PAD.z }];

export interface Square {
    x:     number;
    z:     number;
    stage: StageN;

    title: string;
    // The fertilizer shed's square, which sells only what's bought there (and the upgrade squares, everything else).
    shed:  boolean;

    bench?: boolean;

    label?: string;
}

export const shop: { current: Square | null } = {current: null};

export const atSquare = () => shop.current !== null;

export const modOffered = (id: ModId) => isModOffered(simulation.upgrades, id);
