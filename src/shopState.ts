








import { BENCH_PAD } from './cellarPlan';



import { MOD, type ModId } from './economy';

import { shedYard, type StageN } from './layout';









import { isDone } from './upgradeTiles';







export const SHOPS = [{ x: 0.9, z: 5.4 }, { x: -3.6, z: 5.0 }, { x: BENCH_PAD.x, z: BENCH_PAD.z }];
export interface Square {
  x: number;
  z: number;
  stage: StageN;
  
  title: string;
  // The fertilizer shed's square, which sells only what's bought there (and the upgrade squares, everything else).
  shed: boolean;
  
  bench?: boolean;
  
  label?: string;
}

export const shop: { current: Square | null } = {current: null};

export const atSquare = () => shop.current !== null;

export const modOffered = (id: ModId) => (!MOD[id].shed || shedYard.open) && (!MOD[id].needs || isDone(MOD[id].needs));
