import { isChanging } from './ecs/stageShow';
import { simulation } from './simulation';
import { V } from './util';

export const CELLAR_ZOOM = 1.1;

export const view    = { zoom: 1, k: 0, focus: V(-5, 0, 6), close: 1, snap: false, shake: 0 };
export const staging = () => isChanging(simulation.show);
