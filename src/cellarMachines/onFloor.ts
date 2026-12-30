import { CELLAR_Y } from '../layout';
import type { Spot } from '../models/places';
import type { XZ } from '../util';

export const onFloor = ({ x, z }: XZ): Spot => ({ x, y: CELLAR_Y, z });
