import { Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { cellar, CY, OFFICE } from '../cellarFloor';
import { stands } from '../cellarWalls';
import { OFFICE_ROOM } from '../layout';
import { copyOf, partOf, without } from '../models';
import { inFrontOf, placed, standing, still } from '../models/places';
import { canvasTex } from '../render';
import { withoutShadow } from './pieces';

const WALL_REACH = 0.25;
const HANGS_AT   = OFFICE_ROOM.z0 - 0.15;
const RANKING    = { width: 1.5, height: 1.1, pixels: 160 };

// Its cap overlaps those of the pile walls on both sides, and would blink through them at the same height.
const PROUD   = 0.002;
const WALL_AT = { x: OFFICE.x, y: CY + PROUD, z: OFFICE_ROOM.z0 + PROUD };

const PORTRAIT_AT = { x: OFFICE.x, y: CY + 1.955, z: HANGS_AT };
const CLOCK_AT    = { x: OFFICE.x - 2.3, y: CY + 2.34, z: HANGS_AT };
const RANKING_AT  = { x: OFFICE.x + 2.4, y: CY + 1.83, z: HANGS_AT };

export function officeWall()
{
    stands(OFFICE_ROOM, 'n', WALL_REACH);
    cellar.add(...[standing('officeWall', [WALL_AT]), standing('pufferPortrait', [PORTRAIT_AT]), standing('officeClock', [CLOCK_AT]), rankingList()].map(withoutShadow));
}

function rankingList()
{
    const { width, height } = RANKING;
    const model             = copyOf('banzukeSheet');
    const names             = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map: rankingPicture() }));
    inFrontOf(partOf(model, 'sheet'), names);
    names.position.add(placed(model, RANKING_AT).position);

    return still([without(model, 'sheet')]).add(names);
}

const PAPER   = '#EFE3C4';
const HEADING = '#7A1E1E';
const INK     = '#2A2420';
const COLUMNS = 9;
const NAMES   = 4;

// Columns of brushed names under a heading, too small to read.
function rankingPicture()
{
    return canvasTex(RANKING.width * RANKING.pixels, RANKING.height * RANKING.pixels, (context, width, height) =>
    {
        context.fillStyle = PAPER;
        context.fillRect(0, 0, width, height);
        context.fillStyle = HEADING;
        context.fillRect(width * 0.1, height * 0.07, width * 0.8, height * 0.12);
        context.fillStyle = INK;

        for (let i = 0; i < COLUMNS; i++)
        {
            const x = width * (0.12 + i * 0.095);
            context.fillRect(x - 1, height * 0.28, 2, height * 0.64);

            for (let j = 0; j < NAMES; j++)
            {
                context.fillRect(x + 4, height * (0.32 + j * 0.15), width * 0.05, 5 + ((i + j) % 3) * 3);
            }
        }
    }).tex;
}
