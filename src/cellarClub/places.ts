import { CY } from '../cellarFloor';
import { DEN, DOORS, LOANS, VIP } from '../layout';
import { RAIL_STOOLS } from '../ecs/cellarFurniture';
import {
    ARCHES, AUDIENCE, AUDIENCE_CHAIRS, BANDSTAND, BAR_STOOLS, BARRELS, BOOTHS, CHAT, CLUB_DOOR, DANCE, DEN_BAR, DEN_TABLES, DESKS, LEDGER, LOUNGE, SNUG, STAGE, WALL_BOOTHS,
} from '../ecs/cellarPlan';

const QUARTER = Math.PI / 2;

// The front of the tall walls, where the bar's shelves, the ledgers and the boards hang.
const NORTH_WALL = DEN.z0 - 0.23;
const LOANS_WALL = LOANS.x0 - 0.03;
const VIP_WALL   = VIP.x0 - 0.03;

const LOW_WALL_TOP = 1.18;
const LINTEL_TOP   = 2.11;
const BOOTH_TOP    = 0.745;
const TABLE        = { half: 0.3, height: 0.74 };
// Where the two talkers hold their glasses, just over it.
const CHAT_TABLE = 0.77;
const RAIL_TABLE = 0.78;
const RAIL_STOOL = 0.93;
const ROPE_OUT   = 0.9;

// Clear of the barman's head on both sides.
const PENDANTS = [0.95, 2.3, 3.65, 5.0];

const { eddie, harry, tommy }                          = DESKS;
const { clerk, desk, safe, files, hats, cooler, kelp } = LEDGER;

// How far above the club's floor, and how many times as wide and as tall as the model.
export interface Place { x: number; z: number; y?: number; turn?: number; wide?: number; tall?: number }

export interface Row { model: string; part?: string; at: Place[] }

const middle     = (from: number, to: number) => (from + to) / 2;
const doorTo     = (room: string) => DOORS.find(({ b }) => b === room)!;
const vipDoor    = middle(doorTo('vip').x0, doorTo('vip').x1);
const barMiddle  = middle(DEN_BAR.x0, DEN_BAR.x1);
const railEnd    = LOUNGE.gaps[LOUNGE.gaps.length - 1][0];
const overDoorTo = (room: string) => ({ x: DEN.x0 - 0.3, y: LINTEL_TOP, z: middle(doorTo(room).z0, doorTo(room).z1), turn: QUARTER });
const tableAt    = ({ x, z }: { x: number; z: number }, half: number, height: number) => ({ x, z, wide: half / TABLE.half, tall: height / TABLE.height });

const BAR: Row[] = [
    { model: 'velvetArches', at: [{ x: ARCHES[1], z: NORTH_WALL }] },
    { model: 'clubBar', at: [{ x: barMiddle, z: DEN_BAR.front - DEN_BAR.d / 2 }] },
    { model: 'clubBackBar', at: [{ x: barMiddle, z: NORTH_WALL }] },
    { model: 'clubStool', at: [...BAR_STOOLS, ...RAIL_STOOLS.map(stool => ({ ...stool, tall: RAIL_STOOL }))] },
    { model: 'clubPendant', at: PENDANTS.map(along => ({ x: DEN_BAR.x0 + along, y: 2.12, z: DEN_BAR.front - 0.25 })) },
];

const FLOOR: Row[] = [
    { model: 'bandstand', at: [STAGE] },
    { model: 'danceFloor', at: [DANCE] },
    { model: 'singerMic', at: [{ x: STAGE.x + 0.32, y: BANDSTAND.h, z: STAGE.z + 0.62 }] },
    { model: 'loungeRail', at: [{ x: middle(LOUNGE.x0, railEnd), z: LOUNGE.z }] },
    { model: 'wallBooth', at: WALL_BOOTHS.map(booth => ({ ...booth, turn: booth.into })) },
    { model: 'docFlask', at: [{ x: SNUG.table.x + 0.12, y: BOOTH_TOP, z: SNUG.table.z - 0.18 }] },
    { model: 'bentwoodChair', at: AUDIENCE_CHAIRS.map(chair => ({ ...chair, turn: chair.face })) },
    { model: 'ironTable', at: [...AUDIENCE.map(table => tableAt(table, table.r, TABLE.height)), tableAt(CHAT, TABLE.half, CHAT_TABLE), tableAt(DEN_TABLES.rail, 0.38, RAIL_TABLE)] },
    { model: 'tableCandleSet', part: 'lamp', at: AUDIENCE.map(({ x, z }) => ({ x, y: TABLE.height, z })) },
    { model: 'tableCandleSet', part: 'drink', at: drinks() },
    { model: 'cornerBarrels', at: [BARRELS] },
    { model: 'membersPlaque', at: [{ x: DEN.x1 + 0.1, y: LOW_WALL_TOP, z: CLUB_DOOR.z0 - 0.45 }] },
];

const VIP_ROOM: Row[] = [
    { model: 'banquette', at: [{ ...eddie, turn: BOOTHS.eddie.face }] },
    { model: 'eddieTable', at: [eddie] },
    { model: 'champagneStand', at: [{ x: eddie.x + 0.25, z: eddie.z + 1 }] },
    { model: 'brassFloorLamp', part: 'creamShade', at: [{ x: VIP.x1 - 0.35, z: VIP.z0 + 0.35 }] },
    { model: 'vipPalm', at: [{ x: VIP.x1 - 0.42, z: VIP.z1 - 0.42 }] },
    { model: 'vipRope', at: [-ROPE_OUT, ROPE_OUT].map(out => ({ x: vipDoor + out, z: DEN.z1 - 0.15 })) },
];

const CARD_ROOM: Row[] = [
    { model: 'monteCardTable', at: [tommy] },
    { model: 'hoopChair', at: [{ ...BOOTHS.tommy, turn: BOOTHS.tommy.face }] },
    { model: 'suitScreen', at: [{ x: tommy.x - 1.32, z: tommy.z, turn: QUARTER }] },
    { model: 'brassFloorLamp', part: 'greenShade', at: [{ x: tommy.x - 0.8, z: tommy.z + 0.95 }] },
    { model: 'brassFloorLamp', part: 'pole', at: [{ x: tommy.x - 0.8, z: tommy.z + 0.95 }, { x: VIP.x1 - 0.35, z: VIP.z0 + 0.35 }] },
];

const LOAN_OFFICE: Row[] = [
    { model: 'loanDeskTable', at: [harry] },
    { model: 'deskHangLamp', at: [{ x: harry.x, y: 2.08, z: harry.z }] },
    { model: 'loanDeskSmall', at: [desk] },
    { model: 'swivelStool', at: [clerk] },
    { model: 'harrySafe', at: [safe] },
    { model: 'ledgerCabinets', at: [{ x: files.x + 0.58, z: files.z }] },
    { model: 'loanClock', at: [{ x: LOANS_WALL, y: 2.15, z: clerk.z - 0.2, turn: QUARTER }] },
    { model: 'hatStand', at: [hats] },
    { model: 'waterCooler', at: [cooler] },
    { model: 'pottedKelp', at: [kelp] },
];

export const FURNITURE = [...BAR, ...FLOOR, ...VIP_ROOM, ...CARD_ROOM, ...LOAN_OFFICE];

const inTheMiddleOf = ({ x0, x1, z0, z1 }: typeof DEN) => ({ x: middle(x0, x1), z: middle(z0, z1) });

export const RUGS: Row[] = [
    { model: 'clubRug', part: 'danceRug', at: [{ x: middle(BANDSTAND.x0 - 0.8, DEN.x1 - 0.5), z: middle(BANDSTAND.z1 + 0.3, LOUNGE.z - 0.25) }] },
    { model: 'clubRug', part: 'loungeRug', at: [{ x: middle(DEN.x0, DEN.x1), z: middle(LOUNGE.z, DEN.z1) }] },
    { model: 'clubRug', part: 'vipRug', at: [inTheMiddleOf(VIP)] },
    { model: 'clubRug', part: 'loanRug', at: [inTheMiddleOf(LOANS)] },
    { model: 'clubRug', part: 'cardRug', at: [{ x: tommy.x - 0.2, z: tommy.z }] },
];

// What the game writes on, and where its words go on it.
export const PLACES_FOR_WORDS = {
    lady:   { model: 'ladyEasel', words: 'ladyWords', at: { x: tommy.x + 0.15, z: tommy.z + 1, turn: 0.87 } },
    debts:  { model: 'iouCorkboard', words: 'iouNotes', at: { x: LOANS_WALL, y: 1.85, z: harry.z, turn: QUARTER } },
    odds:   { model: 'oddsChalkboard', words: 'oddsWords', at: { x: VIP_WALL, y: 1.72, z: eddie.z, turn: QUARTER } },
    // Clear of the hidden door's leaf when it stands open, which would hide it.
    poster: { model: 'showPoster', words: 'posterWords', at: { x: DEN.x1 - 0.5, z: CLUB_DOOR.z0 - 0.85 } },
    loans:  { model: 'frostedDoorPlate', words: 'nameplate', at: overDoorTo('loans') },
    cards:  { model: 'frostedDoorPlate', words: 'nameplate', at: overDoorTo('cards') },
    vip:    { model: 'vipNeon', words: 'vipWords', at: { x: vipDoor, y: LINTEL_TOP, z: DEN.z1 + 0.3 } },
};

export const onFloor = ({ x, y = 0, z, turn }: Place) => ({ x, y: CY + y, z, turn });

// Two to a table, or one here and there.
function drinks()
{
    const places: Place[] = [];

    for (const [i, { x, z }] of AUDIENCE.entries())
    {
        for (const side of i % 3 === 1 ? [1] : [-1, 1])
        {
            places.push({ x: x + side * 0.14, y: TABLE.height, z: z + 0.1 });
        }
    }

    return places;
}
