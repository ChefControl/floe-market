import type { Object3D } from 'three';
import { updTweens } from './casinoKit';
import { updRestroom } from './casinoRestroom';
import { updShame } from './wallOfShame';
import { course } from './course';
import { updSalon } from './casinoSalon';
import { buildQuay } from './casinoQuay';
import { buildGangway, buildShip } from './casinoShip';
import { SAIL } from './ecs/casinoBoat';
import { casinoBoat, SHIP } from './layout';
import { player } from './player';
import { scene } from './render';
import { enableRoulette } from './rouletteTable';
import { shipHorn } from './sfx';
import { SPOT, spotlight } from './spotlight';
import { staging } from './stageView';
import { V } from './util';
import { openQuayGap } from './world';
import { simulation } from './simulation';

let ship: ReturnType<typeof buildShip> | null       = null;
let gangway: ReturnType<typeof buildGangway> | null = null;
let pieces: Object3D[]                              = [];

export const casinoPieces = () => pieces;

const ALONGSIDE_AT = SAIL.in + SAIL.alongside;

const OFF = 3;

const IN = course([V(SHIP.x - 18, 0, -27), V(SHIP.x - 18, 0, SHIP.z - OFF - 3), V(SHIP.x - 9, 0, SHIP.z - OFF), V(SHIP.x, 0, SHIP.z - OFF)]);
// When it sounds its horn coming in (how far in); a short one as it moors.
const HORN_IN = 0.6;

const SHOW   = { close: 1.3 };
const smooth = (factor: number) => factor * factor * (3 - 2 * factor);

// While it's seen coming in: how far in it was drawn last, and what rides along.
let sailing: { t: number; riders: Object3D[] } | null = null;

function place(time: number)
{
    const group     = ship!.g;
    const { plank } = gangway!;

    if (time < SAIL.in)
    {
    // in at a steady speed, easing off as it lines up
        const { x, z, dx, dz } = IN(1 - (1 - time / SAIL.in) ** 2);
        group.position.set(x, 0, z);
        group.rotation.y = Math.atan2(-dz, dx); // its bow's to the east (+x) as it's built
    }
    else
    {
        group.position.set(SHIP.x, 0, SHIP.z - OFF * (1 - smooth(Math.min(1, (time - SAIL.in) / SAIL.alongside))));
        group.rotation.y = 0;
    }

    plank.scale.z = Math.max(0.01, smooth(Math.min(1, Math.max(0, time - ALONGSIDE_AT) / SAIL.gangway)));
    plank.visible = time > ALONGSIDE_AT;
    gangway!.ropes.visible = time >= ALONGSIDE_AT;
}

function showMoored()
{
    place(Infinity);
    ship!.g.updateMatrixWorld(true);
    sailing?.riders.forEach(object => scene.attach(object));
    sailing = null;
}

function showSailing({ t: before }: { t: number })
{
    if (casinoBoat.docked)
    {
        showMoored();

        return;
    }

    const { sailed } = simulation.casino;
    const past       = (time: number) => before < time && sailed >= time;
    sailing!.t = sailed;
    place(sailed);

    if (past(HORN_IN * SAIL.in))
    {
        shipHorn({ at: ship!.g.position, long: true });
    }

    if (past(ALONGSIDE_AT))
    {
        shipHorn({ at: ship!.g.position, long: false });
    }
}

export function enableCasino({ silent = false }: { silent?: boolean } = {}): Object3D[]
{
    openQuayGap();
    const quay     = buildQuay();
    const roulette = enableRoulette();
    gangway = buildGangway();
    ship = buildShip();
    pieces = [quay, gangway.g, ship.g];

    if (silent)
    {
        showMoored();

        return [];
    }

    const show = spotlight([ship.g], {
        close: SHOW.close, wait: 0, hold: ALONGSIDE_AT + SAIL.gangway - SPOT.over, leave: () => player.moving,
    });

    if (!show)
    {
        showMoored();

        return [...pieces, ...roulette];
    }

    roulette.forEach(group => ship!.g.attach(group));
    sailing = { t: 0, riders: roulette };
    place(0);

    return [quay];
}

export function updCasino(dt: number)
{
    if (!ship)
    {
        return;
    }

    if (sailing)
    {
        showSailing(sailing);
    }

    updSalon(dt, player.g.position, staging());
    updRestroom(dt);
    updShame(dt);
    updTweens(dt);
}
