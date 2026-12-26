// The shows between the stages, as the player sees them. Their timing, and what changes, is in src/ecs/stageChange.ts.
import type { Group, Object3D } from 'three';
import { boss, showCellar } from './cellar';
import { C1, shutSledWindow, SLED } from './counters';
import { GO_DOWN_AT, LET_GO_AT, SWAP_AT } from './ecs/stageChange';
import type { Showing } from './ecs/stageShow';
import { farmPieces, showFarm } from './farm';
import { hallPieces, showHall } from './hall';
import { korkiStatue, moveKorki } from './korki';
import { marketLooks } from './looks';
import { isStallLit } from './shine/stallLight';
import { player } from './player';
import { houseStage2 } from './ground/herPath';
import { fitRenderer, shadowSize, sun } from './render';
import { furniture, showOpening } from './restaurant';
import { showNewRice } from './rice';
import { showNewCellar } from './ring';
import { react } from './ringSound';
import { fanfare } from './sfx';
import { simulation } from './simulation';
import { setMood, showBelow, STAGE2_ZOOM } from './stage';
import { view } from './stageView';
import { cellarKnown } from './tutorial';
import { banner, confetti, fade, toast } from './ui';
import { money } from './util';
import { closeGap, stage1Only, stage2Only, swapDecks } from './world';

const OVERVIEW = 2.6;
const OUT_DUR  = 0.45;
const IN_DUR   = 0.55;

// When the camera starts back down to the player, and when it's far enough up to change which map it's over.
const COME_BACK_AT = 4.4;
const MAP_SWAP_AT  = 2.2;
const HALF_WAY     = 0.5;

type Axis = 'all' | 'y' | 'x';
interface Anim { o: Object3D; t0: number; out: boolean; axis: Axis }
interface Cue { t: number; run: () => void }
interface How { silent: boolean }

interface Scene {
    show:  Showing;
    anims: Anim[];
    cues:  Cue[];
}

let playing: Scene | null = null;

// ---------- the show ----------
const ease    = (factor: number) => (factor < HALF_WAY ? 2 * factor * factor : 1 - Math.pow(-2 * factor + 2, 2) / 2);
const clamp01 = (factor: number) => Math.min(1, Math.max(0, factor));
const between = (from: number, to: number, factor: number) => from + (to - from) * factor;

function back(factor: number)
{
    const c1 = 1.70158;
    const c3 = c1 + 1;

    return 1 + c3 * Math.pow(factor - 1, 3) + c1 * Math.pow(factor - 1, 2);
}

function setScale(object: Object3D, scale: number, axis: Axis)
{
    const size = Math.max(0.001, scale);

    if (axis === 'all')
    {
        object.scale.setScalar(size);
    }
    else
    {
        object.scale[axis] = size;
    }
}

// Starts drawing the show that has just begun.
function play(scene: Pick<Scene, 'anims' | 'cues'>)
{
    playing = { ...scene, show: simulation.show.now! };
    drawShow();
}

export function drawShow()
{
    if (!playing)
    {
        return;
    }

    const { show } = playing;
    playing.anims.forEach(anim => drawAnim(anim, show.t));
    giveCues(playing);

    if (show.name === 'restaurant')
    {
        drawOverview(show.t);
    }

    if (simulation.show.now !== show)
    {
        playing = null;
    }
}

function drawAnim({ o: object, t0, out, axis }: Anim, time: number)
{
    const factor = clamp01((time - t0) / (out ? OUT_DUR : IN_DUR));
    setScale(object, out ? 1 - ease(factor) : back(factor), axis);

    if (out && factor >= 1)
    {
        object.visible = false;
    }
}

function giveCues({ cues, show }: Scene)
{
    while (cues.length && show.t >= cues[0].t)
    {
        cues.shift()!.run();
    }
}

// Back over the whole map, a while up there, then down to the player again.
function drawOverview(time: number)
{
    if (simulation.show.now === null)
    {
        setMood(1);
        view.k = 0;
        view.zoom = STAGE2_ZOOM;

        return;
    }

    setMood(ease(clamp01((time - SWAP_AT) / 2.6)));
    view.k = time < COME_BACK_AT ? ease(clamp01((time - 0.3) / 2.0)) : 1 - ease(clamp01((time - COME_BACK_AT) / 2.0));
    view.zoom = between(time < MAP_SWAP_AT ? 1 : STAGE2_ZOOM, OVERVIEW, view.k);
}

function cheer({ kicker, title, stage }: { kicker: string; title: string; stage: 1 | 2 | 3 })
{
    banner(kicker, title);
    confetti();
    fanfare(stage);
}

// ---------- the market becomes a restaurant ----------
function widenShadows()
{
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 });
    sun.shadow.camera.updateProjectionMatrix();
    shadowSize.px = 2048;
    fitRenderer();
}

export function showRestaurant(how: How): Object3D[]
{
    showHall();
    showFarm();
    widenShadows();
    const staff = showOpening(how);
    const patch = showNewRice();
    const sign  = shutSledWindow();
    stage2Only.road.visible = true;
    stage2Only.trees.visible = true;
    stage2Only.plants.visible = true;

    if (how.silent)
    {
        leaveMarket();
    }
    else
    {
        play({ anims: [...marketOut(), ...restaurantIn({ staff, patch, sign })], cues: restaurantCues() });
    }

    return [];
}

// Korki's statue goes out with the old stage and comes back in its new spot.
const movers = () => [korkiStatue()].filter((group): group is Group => group !== null);

function marketPieces(): [Object3D, Axis][]
{
    const pieces: [Object3D, Axis][] = [];

    for (const object of [...C1.meshes, ...SLED.meshes])
    {
        if (object.visible && object !== SLED.meshes[0])
        {
            pieces.push([object, 'all']);
        }
    }

    pieces.push([marketLooks, 'y'], [stage1Only.fence, 'y'], [stage1Only.road, 'x'], [stage1Only.trees, 'y']);

    return pieces;
}

function leaveMarket()
{
    for (const [object] of marketPieces())
    {
        object.visible = false;
    }

    isStallLit.value = 0;
    swapMap();
    setMood(1);
    view.zoom = STAGE2_ZOOM;
}

function swapMap()
{
    swapDecks();
    closeGap();
    houseStage2();
    moveKorki();
}

function marketOut()
{
    const pieces = [...marketPieces(), ...movers().map((group): [Object3D, Axis] => [group, 'all'])];

    return pieces.map(([object, axis], i): Anim => ({ o: object, t0: 0.6 + i * 0.06, out: true, axis }));
}

// In order: the floor and furniture, the building round them, the staff and stools, the front, then the farm.
function restaurantIn({ staff, patch, sign }: { staff: Object3D[]; patch: Object3D[]; sign: Object3D | null })
{
    const [floor, ...shell] = hallPieces;
    const anims: Anim[]     = [];
    let t0                  = 1.5;

    const grow = (objects: Object3D[], every: number, axis: Axis = 'all') =>
    {
        for (const object of objects)
        {
            anims.push({ o: object, t0, out: false, axis });
            t0 += every;
        }
    };

    grow([floor, ...furniture, ...shell.slice(0, 3)], 0.12);
    grow(staff, 0.04);
    grow(shell.slice(3), 0.1);
    grow([stage2Only.road], 0.1, 'x');
    grow(farmPieces, 0.14);
    grow([...patch, ...(sign ? [sign] : [])], 0.05);
    grow([stage2Only.trees, stage2Only.plants], 0, 'y');

    return anims;
}

const restaurantCues = (): Cue[] => [
    { t: 0, run: () => cheer({ kicker: 'Stage 1 complete', title: 'Fish Market', stage: 1 }) },
    { t:   SWAP_AT, run: () =>
    {
        swapMap();
        bringBack(movers());
    } },
    { t: 1.7, run: () => banner(null) },
    { t: 2.2, run: () => cheer({ kicker: 'Stage 2', title: 'Floe Sushi', stage: 2 }) },
    { t:   5.4, run: () =>
    {
        banner(null);
        toast('Rice grows on the terrace, out the west door');
    } },
];

function bringBack(groups: Group[])
{
    const { anims } = playing!;

    for (const group of groups)
    {
        anims.splice(anims.findIndex(anim => anim.o === group), 1);
        group.visible = true;
        setScale(group, 0, 'all');
        anims.push({ o: group, t0: 3.2, out: false, axis: 'all' });
    }
}

// ---------- down to the ring ----------
export function showRing({ silent }: How): Object3D[]
{
    showCellar();

    if (!silent)
    {
        showNewCellar();
        play({ anims: [], cues: ringCues() });
    }

    return [];
}

const ringCues = (): Cue[] => [
    { t: 0, run: () => cheer({ kicker: 'Stage 2 complete', title: 'Floe Sushi', stage: 2 }) },
    { t: 1.2, run: () => fade({ on: true }) },
    { t:   GO_DOWN_AT, run: () =>
    {
        banner(null);
        showBelow();
        player.g.rotation.y = 0;
    } },
    { t: 2.0, run: () => fade({ on: false, slow: true }) },
    { t:   2.6, run: () =>
    {
        cheer({ kicker: 'Stage 3', title: 'The Dohyo Below', stage: 3 });
        react('upset');
    } },
    { t:   LET_GO_AT, run: () =>
    {
        banner(null);

        // (a player who's not been down here before has the tutorial to show them round instead)
        if (cellarKnown())
        {
            toast('Rack the rice, salt the fish, then the pot');
        }
    } },
];

// ---------- Mr. Fugu goes ----------
export function showBuyout({ silent }: How): Object3D[]
{
    boss.visible = false;

    if (!silent)
    {
        play({ anims: [], cues: buyoutCues(simulation.show.now!.tillBack) });
    }

    return [];
}

const buyoutCues = (till: number): Cue[] => [
    { t:   0, run: () =>
    {
        cheer({ kicker: 'Stage 3 complete', title: 'The Dohyo Below', stage: 3 });
        react('upset');
    } },
    { t:   3.0, run: () =>
    {
        banner(null);
        toast("Mr. Fugu's gone. The ring is yours.");
    } },
    ...till ? [{ t: 4.2, run: () => toast(`The till's yours again: +${money(till)}`) }] : [],
    { t: 5.5, run: () => toast('He left a matchbook behind. Stage 4 soon.') },
];
