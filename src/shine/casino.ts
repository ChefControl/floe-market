// The yacht's own light in the evening: her windows, sign, bulbs, door and gangway, and the water beside her.
import type { Group, Object3D } from 'three';
import { salonView } from '../casinoSalon';
import { apart, dice } from '../kit';
import { DECKS, hullHalf, SALON, UPPER } from '../layout';
import { placed } from '../models/places';
import { copyOf, meshesOf, partOf } from '../models';
import { salonGuestsState } from '../salonGuests';
import { bulbsOn, SIGN, stringBulbs } from '../salonWalls';
import { amount, SNOWY } from '../season';
import { card, halo, type Lamp, lightBehind, lightOn, noShine, type Shine, shineLevel, shineMesh } from '../shine';
import { flowStreaks, streaks } from './streaks';
import { V } from '../util';

const SHINE_LUCK = 0x5419F;

// (the bulbs hang just under the wire)
const BULB_DOWN = 0.1;
const BULB_HALO = { reach: 0.27, power: 0.75, cover: 0.9 };

// Behind the hull's dark windows, the bridge's and the salon's. The ceiling's makes them amber, brighter towards the top.
const HULL_LAMPS: Row    = { first: -7.2, apart: 1.45, count: 7, y: 1.55, z: 2.8, reach: V(0.6, 0.5, 0.6), power: 1.1, cover: 1 };
const FRONT_LAMP: Lamp   = { at: V(3.4, 1.55, 0.9), reach: V(1, 0.5, 0.9), power: 1.1, cover: 1 };
const HULL_CEILING: Lamp = { at: V(0, 3.5, 0), reach: V(40, 3.4, 40), power: 3.2, cover: 1 };
const PORTHOLES: Lamp    = { at: V(0, -0.6, 0), reach: V(40, 1.65, 40), power: 3, cover: 1 };
const BRIDGE: Lamp       = { at: V(1.4, 6.5, 0), reach: V(40, 1.95, 40), power: 3.2, cover: 1, follows: 'roof' };
const SALON_LAMPS: Row   = {
    first: -7.55, apart: 1.3, count: 9, y: UPPER + SALON.h - 0.3, z: SALON.side - 0.1, reach: V(1.1, 1.7, 1), power: 0.8, cover: 0.7, follows: 'walls',
};

const DOOR: Lamp    = { at: V(DECKS.front + 0.2, UPPER + 1.1, 0), reach: V(4.6, 5, 2.8), power: 0.85 };
const DOORWAY       = { at: V(DECKS.front, UPPER + 1, 0), across: V(0, 0, -1.5), up: V(0, 1.3, 0), power: 1, cover: 0.8 };
const GANGWAY       = { x: DECKS.gangway, y: 0, z: hullHalf(DECKS.gangway) - 0.2 };
const GANGWAY_LIGHT = { at: V(GANGWAY.x, 1.7, GANGWAY.z + 0.9), reach: V(1.4, 3.5, 1.8), power: 1 };

// A glow above the CASINO sign and one below it, each with its own row of bulbs.
const SIGN_GLOW = { across: V(SIGN.w * 0.72, 0, 0), up: V(0, 0.8, 0), power: 1.2, cover: 0.85, z: SIGN.out - 0.03 };

const DIM_ROW  = 0.35;
const BLINKING = 14;

interface Row extends Omit<Lamp, 'at'> { first: number; apart: number; count: number; y: number; z: number }

export function lightYacht(yacht: Group)
{
    const lights = apart(() =>
    {
        const shine = noShine();
        const model = copyOf('yachtHull');
        model.updateMatrixWorld(true);
        shineThroughWindows(shine, model);
        shineRoundSign(shine);
        shineFromDoor(shine, model);
        shineOnGangway(shine);

        for (const at of stringBulbs())
        {
            halo(shine, { at: at.setY(at.y - BULB_DOWN), ...BULB_HALO, follows: 'roof' });
        }

        return [shineMesh(shine), streaks()];
    }, dice(SHINE_LUCK));

    yacht.add(...lights);
}

const finishedIn = (part: Object3D, finish: string) => meshesOf(part).filter(({ material }) => material.name === finish);

function shineThroughWindows(shine: Shine, yacht: Object3D)
{
    const hull   = finishedIn(partOf(yacht, 'body'), 'Gloss');
    const salon  = finishedIn(partOf(yacht, 'wallQuay'), 'Glass');
    const bridge = finishedIn(partOf(yacht, 'roof'), 'Gloss');

    for (const lamp of [HULL_CEILING, PORTHOLES, FRONT_LAMP, ...inARow(HULL_LAMPS)])
    {
        lightBehind(shine, hull, lamp);
    }

    for (const lamp of inARow(SALON_LAMPS))
    {
        lightBehind(shine, salon, lamp);
    }

    lightBehind(shine, bridge, BRIDGE);
}

function inARow({ first, apart: step, count, y, z, ...lamp }: Row): Lamp[]
{
    return Array.from({ length: count }, (_, i) => ({ ...lamp, at: V(first + i * step, y, z) }));
}

function shineRoundSign(shine: Shine)
{
    const { z, ...glow } = SIGN_GLOW;
    card(shine, { ...glow, at: V(SIGN.x, SIGN.y + SIGN.h / 2, z), follows: 'topBulbs' });
    card(shine, { ...glow, at: V(SIGN.x, SIGN.y - SIGN.h / 2, z), follows: 'bottomBulbs' });
}

// Out of the door at the head of the stairs, down them and over the deck.
function shineFromDoor(shine: Shine, yacht: Object3D)
{
    card(shine, { ...DOORWAY, follows: 'walls' });
    lightOn(shine, finishedIn(partOf(yacht, 'body'), 'Wood'), DOOR);
}

function shineOnGangway(shine: Shine)
{
    const gangway = placed(copyOf('yachtGangway'), GANGWAY);
    gangway.updateMatrixWorld(true);
    lightOn(shine, meshesOf(gangway), { ...GANGWAY_LIGHT, follows: 'gangway' });
}

let topRow    = 1;
let bottomRow = 1;

// `gangway` is how far it's out: 0 to 1.
export function updCasinoShine(dt: number, gangway: number)
{
    const { roof } = salonView();
    const isTopLit = salonGuestsState.salon?.chase[0].material === bulbsOn;
    const step     = Math.min(1, dt * BLINKING);
    topRow += ((isTopLit ? 1 : DIM_ROW) - topRow) * step;
    bottomRow += ((isTopLit ? DIM_ROW : 1) - bottomRow) * step;

    shineLevel('topBulbs', topRow);
    shineLevel('bottomBulbs', bottomRow);
    shineLevel('snow', amount(SNOWY));
    shineLevel('roof', Math.max(0, roof * 2 - 1));
    shineLevel('walls', roof * roof);
    shineLevel('gangway', gangway * gangway);
    flowStreaks(dt);
}
