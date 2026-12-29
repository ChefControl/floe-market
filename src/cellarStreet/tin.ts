import type { Object3D } from 'three';
import { hash, onBack } from '../cellarMaterials';
import { withoutShadow } from '../cellarWalls/pieces';
import { pieceOf } from '../models';
import { still } from '../models/places';

type Sheet = 'tinSmall' | 'tinMiddle' | 'tinTall' | 'tinWide';

interface Patch { side: 'n' | 'w'; along: number; y: number; sheet: Sheet; onItsSide?: boolean }

const ON_THE_RAILS = -0.07;
const MOST_ASKEW   = 0.08;
const QUARTER      = Math.PI / 2;

const PATCHES: Patch[] = [
    { side: 'n', along: -9.9, y: 1.6, sheet: 'tinTall' },
    { side: 'n', along: -8.0, y: 2.9, sheet: 'tinMiddle' },
    { side: 'n', along: -6.6, y: 1.3, sheet: 'tinWide' },
    { side: 'n', along: -2.8, y: 1.7, sheet: 'tinTall' },
    { side: 'n', along: -1.0, y: 3.4, sheet: 'tinMiddle' },
    { side: 'n', along: 0.9, y: 1.5, sheet: 'tinWide' },
    { side: 'n', along: 2.7, y: 2.6, sheet: 'tinTall' },
    { side: 'n', along: -13.3, y: 2.2, sheet: 'tinSmall' },
    { side: 'n', along: -4.6, y: 4.9, sheet: 'tinSmall', onItsSide: true },
    { side: 'w', along: -8.5, y: 1.8, sheet: 'tinTall' },
    { side: 'w', along: -6.4, y: 3.2, sheet: 'tinMiddle' },
    { side: 'w', along: -4.0, y: 1.5, sheet: 'tinWide' },
    { side: 'w', along: -1.4, y: 2.6, sheet: 'tinTall' },
    { side: 'w', along: 1.3, y: 1.6, sheet: 'tinWide' },
    { side: 'w', along: 3.6, y: 2.9, sheet: 'tinMiddle' },
];

// Scrap nailed up over the arena's two tall walls.
export const tinPatches = () => withoutShadow(still(PATCHES.map(nailedUp)));

function nailedUp({ side, along, y, sheet, onItsSide }: Patch, i: number): Object3D
{
    const [x, height, z, turn] = onBack({ side, first2: along, y, out: ON_THE_RAILS });
    const piece                = pieceOf('arenaPatches', sheet);
    piece.position.set(x, height, z);
    piece.rotation.set(0, turn, (hash(i) - 0.5) * MOST_ASKEW + (onItsSide ? QUARTER : 0));

    return piece;
}
