import type { Object3D } from 'three';
import { look, tracks } from '../cellarMaterials';
import { withoutShadow } from '../cellarWalls/pieces';
import { BAR } from '../ecs/cellarPlan';
import { CY } from '../cellarFloor';
import { standing } from '../models/places';
import { cardName, woodName } from './names';
import { barPart } from './parts';

const TOP_OF_POLES = 2.7;
const ALWAYS       = 99;
const LANTERN_AT   = { x: BAR.x - 1.65, y: CY + 2.6, z: BAR.z + 1.775 };

interface Levels { from: number; to: number }

// What each level of the soup bar's upgrade puts over its counter.
export function buildBowls()
{
    overBar({ from: 1, to: 3 }, barPart('poles'));
    onStrings({ from: 1, to: 2 }, barPart('scraps'), cardName());
    onStrings({ from: 2, to: 3 }, withoutShadow(barPart('white')), woodName());
    overBar({ from: 3, to: ALWAYS }, barPart('timber'), woodName());
    look({ track: tracks.bowls, from: 4, to: ALWAYS, x: BAR.x, y: CY + BAR.top, z: BAR.z })
        .add(withoutShadow(barPart('gold')), withoutShadow(standing('pufferLantern', [LANTERN_AT])));
}

const overBar   = ({ from, to }: Levels, ...things: Object3D[]) => look({ track: tracks.bowls, from, to, x: BAR.x, y: CY, z: BAR.z }).add(...things);
const onStrings = ({ from, to }: Levels, ...things: Object3D[]) => look({ track: tracks.bowls, from, to, x: BAR.x, y: CY + TOP_OF_POLES, z: BAR.z0 }).add(...things);
