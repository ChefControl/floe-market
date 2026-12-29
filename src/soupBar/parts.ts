import { CY } from '../cellarFloor';
import { BAR } from '../ecs/cellarPlan';
import { pieceOf } from '../models';
import { placed } from '../models/places';

export const BAR_AT = { x: BAR.x, y: CY, z: BAR.z };

export const barPart = (part: string) => placed(pieceOf('chankoCounter', part), BAR_AT);
