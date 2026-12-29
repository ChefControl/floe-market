import { Group } from 'three';
import { pieceOf } from '../models';
import { pooled } from '../pooled';

// One of the lift's trays, pivoting on its front edge, the hall's side.
export const liftPan = () => new Group().add(pooled(pieceOf('dumbwaiterShaft', 'tray')));
