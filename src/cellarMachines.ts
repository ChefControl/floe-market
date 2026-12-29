import { cellar, later, parts } from './cellarFloor';
import { growRoomCorners } from './cellarMachines/growRoom';
import { liftRoom } from './cellarMachines/liftRoom';
import { tallyBoard } from './cellarMachines/tallyBoard';

later(() => cellar.add(liftRoom(), tallyBoard()));
later(() => parts.grow.add(...growRoomCorners()));

export const PORCELAIN = 0xF2EEE6;
export const INDIGO    = 0x2B3A67;
