// Draws the fish, the lines they're caught on and the chopping block. What happens to them is decided in src/ecs/fishing.ts.
import type { Goods } from './ecs/goods';
import { type FishLook, newTuna } from './dock/fishing';
import { type BufferGeometry, Group, type Material, type Mesh, Plane, Vector3 } from 'three';
import { CUTS, filletsComing, flownBy, FLIGHT, pileTakesAFish, REACH, type Catch, type CatchSource, type Fish } from './ecs/fishing';
import { HARPOON, NET } from './ecs/marketPlan';
import { clearMarks, fishMarks, markFish, showMarks } from './sea/fishMarks';
import { newFillet } from './items';
import { chipsFx, dripFx, pourFx, splashFx } from './fx';
import { apart, dice } from './kit';
import { casinoBoat, PIER, SHIP } from './layout';
import type { Turret } from './machines';
import { player } from './player';
import { G, mat, mesh, scene } from './render';
import { lay, ropeGeometry } from './rope';
import { cast, chop, flop, splash } from './sfx';
import { simulation } from './simulation';
import { BLADE_HOME, BLADE_Y, blade, CHOP, chopTop, pile } from './stations';
import { FY, type XZ } from './util';
import { gapToYacht, placeYacht, smooth } from './casino/yachtWay';

const LINE_FLOOR_X_THRESHOLD = 7.6;
const DRAW_OTHER_THRESHOLD   = 0.7;

const SWIM_Y   = 0.04;
const SWIM_BOB = 0.03;
const DIP_Y    = -0.16;
const DIP_NEAR = 1.0;

// How far fish dive to pass under the yacht, back fin and all, and how far from her they're down there and start to dive.
const HULL_DIVE = -0.54;
const HULL_NEAR = 1.2;
const HULL_FAR  = 2.2;

const DRIPS_UNTIL = 0.55;
const DRIP_EVERY  = 0.045;
const SETTLES_IN  = 0.26;

// As it waits the harpoon draws back, this long before it fires.
const WIND = 0.2;

interface FishView {
    look: FishLook;
    fish: Fish;
    g:    Group;
    // All of it, within `g`: it sinks to pass under the yacht, while lines and the harpoon keep to `g`.
    body: Group;
    tail: Group;
    // How deep it has dived, from 0 to 1, to swim under the pier.
    dive: number;
    away: boolean;
}

export interface Line {

    geo:      BufferGeometry;
    material: Material;

    draw(options: { time: number; from: Vector3; fish: Vector3; other: number | null }): boolean;

    done(): void;
}

interface CatchView {
    hooked:   Catch;
    f:        FishView;
    rope:     Mesh | null;
    line:     Line | null;
    start:    Vector3;
    airborne: boolean;
    // Which way it was heading when it was pulled out, which comes round to the block's as it flies.
    yaw:      number;
    // Seconds until it next drips.
    drip:     number;
}

const { fishing } = simulation;

export const filletsInProgress = () => filletsComing(fishing);
export const pileHasRoom       = () => pileTakesAFish(fishing);

const views = new Map<Fish, FishView>();
const marks = fishMarks(fishing.fish.length);

export const viewOf = (fish: Fish) => views.get(fish)!;

const yacht = { x: SHIP.x, z: SHIP.z, turn: 0 };

for (const fish of fishing.fish)
{
    const tuna           = newTuna();
    const view: FishView = { ...tuna, body: apart(() => new Group().add(...tuna.g.children), dice(0xD1FE)), fish, dive: 0, away: false };
    view.g.add(view.body);
    scene.add(view.g);
    swimUp(view);
    views.set(fish, view);
}

function swimUp(view: FishView)
{
    const { fish, g: group } = view;
    group.position.set(fish.x, SWIM_Y, fish.z);
    group.scale.setScalar(1);
    group.rotation.set(0, 0, 0);
    group.visible = true;
    view.body.position.y = depthUnderYacht(fish);
    view.dive = underDeck(fish) ? 1 : 0;
    view.away = false;
    // whole again, after being chopped
    view.look.whole();
}

function underDeck(at: XZ)
{
    const near = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) =>
        at.x > x0 - DIP_NEAR && at.x < x1 + DIP_NEAR && at.z > z0 - DIP_NEAR && at.z < z1 + DIP_NEAR;
    const { x0, x1, edge, arm } = PIER;

    return near({ x0, x1, z0: arm.z0, z1: edge }) || near({ x0: arm.x0, x1, z0: arm.z0, z1: arm.z1 });
}

// How far down a fish goes to pass under the yacht, wherever she is on her way in.
function depthUnderYacht(fish: XZ)
{
    if (!casinoBoat.open)
    {
        return 0;
    }

    const near = (HULL_FAR - gapToYacht(yacht, fish)) / (HULL_FAR - HULL_NEAR);

    return HULL_DIVE * smooth(Math.max(0, Math.min(1, near)));
}

export function drawFish(dt: number)
{
    if (casinoBoat.open)
    {
        placeYacht(yacht, casinoBoat.docked ? Infinity : simulation.casino.sailed);
    }

    clearMarks(marks);

    for (const view of views.values())
    {
        if (view.fish.state !== 'swim')
        {
            continue;
        }

        if (view.away)
        {
            swimUp(view);
        }
        else
        {
            drawSwimming(view, simulation.clock.time, dt);
            markFish(marks, view.fish, 1 - Math.max(view.dive, view.body.position.y / HULL_DIVE));
        }
    }

    showMarks(marks);
}

function drawSwimming(view: FishView, time: number, dt: number)
{
    const { fish, g: group, tail } = view;
    view.dive += ((underDeck(fish) ? 1 : 0) - view.dive) * Math.min(1, dt * 5);
    group.position.set(fish.x, SWIM_Y + (DIP_Y - SWIM_Y) * view.dive + Math.sin(time * 3 + fish.speed * 7) * SWIM_BOB, fish.z);
    group.rotation.y = -fish.h;
    view.body.position.y = depthUnderYacht(fish);
    tail.rotation.y = Math.sin(time * 12 + fish.speed * 5) * 0.45;
}

// ---------- catching ----------
const catches: CatchView[]                 = [];
const landed: { f: FishView; t: number }[] = [];

let harpoon: Turret | null = null;

export function showHarpoon(gun: Turret)
{
    harpoon = gun;
}

export const lineFloor = (x: number, z: number) => z > PIER.edge && Math.abs(x) < LINE_FLOOR_X_THRESHOLD ? FY + 0.04 : 0.02;

const GOLD = 0xF2C14E;
const tip  = new Vector3();

function rodLine(count: number): Line & { busy: boolean }
{
    const geo = apart(() => ropeGeometry(0.025), dice(0x20D + count));

    return {
        geo, material: mat(GOLD), busy: false,
        draw({ time: time2, from, fish: fp, other })
        {
            if (other === null)
            {
                const scale2 = time2 / REACH;
                tip.lerpVectors(from, fp, scale2);
                lay({ geometry: geo, from, to: tip, hang: { sag: -0.35 * scale2 * (1 - scale2), wave: 0.12 * (1 - scale2), waves: 1.5, phase: time2 * 46, floor: lineFloor } });

                return true;
            }

            if (other >= DRAW_OTHER_THRESHOLD)
            {
                return false;
            }

            const slack = Math.max(0, (other - 0.3) / 0.4);
            const since = other * FLIGHT;
            lay({ geometry: geo, from, to: fp, hang: { sag: 0.5 * slack * slack, wave: 0.05 * Math.exp(-since / 0.07) * Math.cos(since * 70), phase: -Math.PI / 2, floor: lineFloor } });

            return true;
        },
        done()
        {
            this.busy = false;
        },
    };
}

const rods: ReturnType<typeof rodLine>[] = [];

function freeRod()
{
    let radius = rods.find(x => !x.busy);

    if (!radius)
    {
        rods.push(radius = rodLine(rods.length));
    }

    radius.busy = true;

    return radius;
}

const origin = new Vector3();

// Where a line is thrown from.
function originOf(by: CatchSource)
{
    if (by === 'turret')
    {
        return origin.set(HARPOON.x, FY + 0.6, HARPOON.z);
    }

    const { x, z } = player.g.position;

    return by === 'net' ? origin.set(NET.x, 0.3, NET.z) : origin.set(x, FY + 0.85, z);
}

Object.assign(fishing.watch, {
    caught: hooked =>
    {
        catches.push({ hooked, f: viewOf(hooked.fish), ...lineFor(hooked.by), start: new Vector3(), airborne: false, yaw: 0, drip: 0 });
        cast(originOf(hooked.by), hooked.by);
    },
    fired:    (fish, next) => harpoon?.fired(viewOf(fish).g.position, next),
    chopping: layOnBlock,
    cut:      drawCut,
    chopped:  hide,
} satisfies typeof fishing.watch);

function lineFor(by: CatchSource)
{
    if (by === 'net')
    {
        return { rope: null, line: null };
    }

    const line = by === 'turret' && harpoon ? harpoon.line : freeRod();
    const rope = mesh({ geo: G.rope, material: GOLD });
    letGoOf(line);
    rope.geometry = line.geo;
    rope.material = line.material;
    rope.frustumCulled = false;
    rope.visible = false;
    scene.add(rope);

    return { rope, line };
}

// A line that's still out on an earlier catch lets go of it.
function letGoOf(line: Line)
{
    for (const view of catches)
    {
        if (view.line === line)
        {
            view.rope?.removeFromParent();
            view.rope = view.line = null;
        }
    }
}

const wrap = (first: number) => first - Math.round(first / (Math.PI * 2)) * Math.PI * 2;

export function drawHooks(dt: number)
{
    // the last one first, as they land in src/ecs/fishing.ts
    for (let i = catches.length - 1; i >= 0; i--)
    {
        const view  = catches[i];
        const flown = Math.min(1, flownBy(view.hooked));

        if (flown < 0)
        {
            drawLine(view, null);

            continue;
        }

        fly(view, flown, dt);

        if (flown >= 1)
        {
            land(view);
            catches.splice(i, 1);
        }
    }

    settleLanded(dt);
}

function drawLine({ hooked, f: fish, rope, line }: CatchView, other: number | null)
{
    if (rope && line)
    {
        rope.visible = line.draw({ time: hooked.t, from: originOf(hooked.by), fish: fish.g.position, other });
    }
}

function fly(view: CatchView, flown: number, dt: number)
{
    const { hooked, start, f: { g: group, tail } } = view;

    if (!view.airborne)
    {
        leaveWater(view);
    }

    group.position.lerpVectors(start, chopTop, flown);
    group.position.y += 2.4 * 4 * flown * (1 - flown);
    const turn = flown * flown * (3 - 2 * flown);
    group.rotation.set(0, view.yaw * (1 - turn), turn * Math.PI * 2);
    tail.rotation.y = Math.sin(hooked.t * 38) * 0.6 * (1 - flown * 0.6);
    view.f.look.turn(turn);
    view.drip -= dt;

    if (flown < DRIPS_UNTIL && view.drip <= 0)
    {
        view.drip = DRIP_EVERY;
        pourFx({ at: group.position, color: 0xBDEFF8, count: 1, size: 0.03 });
    }

    drawLine(view, flown);
}

function leaveWater(view: CatchView)
{
    const { position, rotation } = view.f.g;
    view.airborne = true;
    view.f.body.position.y = 0;
    view.start.copy(position);
    view.yaw = wrap(rotation.y);
    splash(position);
    splashFx(position);
}

// It lands across the block, and waits its turn.
function land({ f: fish, rope, line }: CatchView)
{
    rope?.removeFromParent();
    line?.done();
    fish.g.rotation.set(0, 0, 0);
    fish.tail.rotation.y = 0;
    fish.look.turn(1);
    flop(chopTop);
    dripFx(chopTop);
    landed.push({ f: fish, t: 0 });
}

// A fish that's just landed flattens against the block, springs back a little too far, and settles.
function settleLanded(dt: number)
{
    for (let i = landed.length - 1; i >= 0; i--)
    {
        const left = landed[i];
        left.t += dt;
        const progress = Math.min(1, left.t / SETTLES_IN);
        const squash   = 1 - 0.3 * (1 - progress) ** 2 * Math.cos(progress * Math.PI * 2.5);
        left.f.g.scale.set(1, squash, 1 + (1 - squash) * 0.6);

        if (progress >= 1)
        {
            left.f.g.scale.setScalar(1);
            landed.splice(i, 1);
        }
    }
}

// While it waits the harpoon turns to the fish it'll go for next.
export function drawHarpoon(dt: number)
{
    const gun = fishing.harpoon;

    if (harpoon && gun)
    {
        harpoon.ready(dt, gun.next && viewOf(gun.next).g.position, gun.next ? 1 - gun.t / WIND : 0);
    }
}

// ---------- the chopping block ----------
const cutPlane   = new Plane(new Vector3(1, 0, 0), Infinity);
const chipOrigin = new Vector3();

function layOnBlock(fish: Fish)
{
    const { g: group, look } = viewOf(fish);
    group.position.copy(chopTop);
    group.rotation.set(0, 0, 0);
    cutPlane.constant = Infinity;
    look.turn(1);
    look.slice(cutPlane);
}

function drawCut(cut: number, fillet: Goods)
{
    const x = chopTop.x + CUTS[cut];
    chop(CHOP, cut);
    chipsFx(chipOrigin.set(x, chopTop.y + 0.05, CHOP.z));
    cutPlane.constant = -x;
    viewOf(fishing.block.fish!).look.cutTo(CUTS[cut]);
    const model = newFillet();
    model.position.set(x - 0.15, chopTop.y, CHOP.z);
    pile.show(fillet, model);
}

function hide(fish: Fish)
{
    const view = viewOf(fish);
    view.away = true;
    view.g.visible = false;
}

let cleaverAtWork = false;

export function drawBlock()
{
    const { fish, cutting, through } = fishing.block;

    // the fish has gone by the time its last cut is drawn
    if (fish || cleaverAtWork)
    {
        // the cleaver moves over the next cut and comes down through it
        blade.position.set(chopTop.x + CUTS[cutting], BLADE_Y - Math.sin(through * Math.PI) * 0.36, CHOP.z);
    }
    else
    {
        blade.position.set(BLADE_HOME.x, BLADE_Y, BLADE_HOME.z);
    }

    cleaverAtWork = fish !== null;
}
