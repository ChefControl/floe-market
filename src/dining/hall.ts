import type { Object3D } from 'three';
import { CY } from '../cellar';
import { withoutShadow } from '../cellarWalls/pieces';
import { STOOLS, TABLE_SEAT, TABLES } from '../ecs/cellarPlan';
import type { Spot as Place } from '../ecs/marketPlan';
import { quietly } from '../kit';
import { copyOf } from '../models';
import { placed, still } from '../models/places';
import { joinedPieces, onFloor, type Piece, pieceAt, piecesAt } from './pieces';

export const TABLE_TOP: Piece   = { name: 'diningTable', part: 'top' };
export const TABLE_LEG: Piece   = { name: 'diningTable', part: 'leg' };
export const TABLE_STOOL: Piece = { name: 'diningStool', part: 'tableStool' };
export const BAR_STOOL: Piece   = { name: 'diningStool', part: 'barStool' };
const TABLE_CLOTH: Piece        = { name: 'diningTable', part: 'cloth' };

const TOP_MIDDLE   = 0.715;
export const TABLE = 0.75;
const POT_SCALE    = 0.72;
const BOWL         = { x: 0.27, z: 0.06 };

// The tables that are crates when it reopens.
const CRATES               = [3, 5, 7];
export const CRATE_TABLES  = CRATES.map(i => TABLES[i]);
export const PROPER_TABLES = TABLES.filter(table => !CRATE_TABLES.includes(table));

const seatsAt = ({ x, z }: Place) => [{ x: x - TABLE_SEAT, z }, { x: x + TABLE_SEAT, z }];

const stoolsRound = (table: Place) => seatsAt(table).map(seat => pieceAt(TABLE_STOOL, onFloor(seat)));

export const counterStools = () => piecesAt(BAR_STOOL, STOOLS.map(stool => onFloor(stool)));

export const tablesAt = (tables: Place[]) => joinedPieces(() => tables.flatMap(table => [
    pieceAt(TABLE_TOP, onFloor(table, TOP_MIDDLE)), pieceAt(TABLE_LEG, onFloor(table)), ...stoolsRound(table),
]));

export const crateTables = () => joinedPieces(() => CRATE_TABLES.flatMap(table => [placed(copyOf('crateTable'), onFloor(table)), ...stoolsRound(table)]));

export const tableCloths = () => withoutShadow(piecesAt(TABLE_CLOTH, TABLES.map(table => onFloor(table))));

export function meals(newBowl: () => Object3D)
{
    const group = quietly(() => still(TABLES.map(potOn)));

    for (const { x, z } of TABLES)
    {
        for (const side of [-1, 1])
        {
            const bowl = newBowl();
            bowl.position.set(x + side * BOWL.x, CY + TABLE, z + BOWL.z);
            group.add(bowl);
        }
    }

    return group;
}

function potOn(table: Place)
{
    const pot = placed(copyOf('nabePot'), onFloor(table, TABLE));
    pot.scale.setScalar(POT_SCALE);

    return pot;
}
