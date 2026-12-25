import { yachtAfloat } from './sea/shores';
import type { Object3D } from 'three';
import { updTweens } from './casinoKit';
import { updRestroom } from './casinoRestroom';
import { updShame } from './wallOfShame';
import { updSalon } from './casinoSalon';
import { buildQuay } from './casino/quay';
import { updCasinoShine } from './shine/casino';
import { buildGangway, buildShip } from './casino/ship';
import { SAIL } from './ecs/casinoBoat';
import { casinoBoat, SHIP } from './layout';
import { player } from './player';
import { scene } from './render';
import { enableRoulette } from './rouletteTable';
import { shipHorn } from './sfx';
import { SPOT, spotlight } from './spotlight';
import { staging } from './stageView';
import { openQuayGap } from './world';
import { placeYacht, smooth } from './casino/yachtWay';
import { simulation } from './simulation';

let ship: ReturnType<typeof buildShip> | null       = null;
let gangway: ReturnType<typeof buildGangway> | null = null;
let pieces: Object3D[]                              = [];

export const casinoPieces = () => pieces;

const ALONGSIDE_AT = SAIL.in + SAIL.alongside;

// When it sounds its horn coming in (how far in); a short one as it moors.
const HORN_IN = 0.6;

const SHOW = { close: 1.3 };

const at = { x: SHIP.x, z: SHIP.z, turn: 0 };

// While it's seen coming in: how far in it was drawn last, and what rides along.
let sailing: { t: number; riders: Object3D[] } | null = null;

function place(time: number)
{
    const group     = ship!.g;
    const { plank } = gangway!;

    placeYacht(at, time);
    group.position.set(at.x, 0, at.z);
    group.rotation.y = at.turn;
    yachtAfloat(at, time);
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
    updCasinoShine(dt, gangway!.plank.visible ? gangway!.plank.scale.z : 0);
}
