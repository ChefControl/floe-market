import { CELLAR_ZOOM, staging, view, transition, type Anim, type Axis } from './stageView';

export { CELLAR_ZOOM, staging, view } from './stageView';

import { Color, type Group, type Object3D } from 'three';
import { boss, CELLAR_SKY, cellarLights, LADDER_FOOT, LADDER_PAD, showCellar } from './cellar';
import { stowCarried } from './cellarHands';
import { C1, closeMarket, marketLeftovers, shutSledWindow, SLED } from './counters';
import { farmPieces, showFarm, springLamp } from './farm';
import { front } from './front';
import { glowMats, hallPieces, lamps, showHall } from './hall';
import { nightSky } from './horizon';
import { kindOf } from './items';
import { korkiStatue, moveKorki } from './korki';
import { HATCH_AT, level, stage } from './layout';
import { marketLooks } from './looks';
import { player } from './player';
import { fitRenderer, fog, hemi, scene, shadowSize, sky, sun, sunOff } from './render';
import { buyOut } from './fight';
import { openCellar } from './ring';
import { react } from './ringSound';
import { houseStage2 } from './rain';
import { mix, onBlend, type Swatch } from './season';
import { furniture, handOver, openRestaurant } from './restaurant';
import { fieldStack, plantPatch } from './rice';
import { fanfare } from './sfx';
import { pile } from './stations';
import { cellarKnown } from './tutorial';
import { banner, confetti, fade, toast } from './ui';
import { d2xz, FY, money, V } from './util';
import { addMoney, wallet } from './wallet';
import { closeGap, stage1Only, stage2Only, swapDecks } from './world';

const UPD_LADDER_HOP_T_THRESHOLD   = 0.35;
const UPD_LADDER_HOP_T_THRESHOLD_2 = 0.6;
const UPD_LADDER_STAGE_N_VALUE     = 3;
const EASE_FACTOR_THRESHOLD        = .5;
const UPD_STAGE_ACTIVE_KIND_VALUE  = 3;
const PULL_TIME_THRESHOLD          = 4.4;
const UPD_STAGE_TIME_THRESHOLD     = 2.2;

const DAY = {
    bg:   [0xCFEAF5, 0xD2EEF0, 0xB4DFF6, 0xE4DECB] as Swatch, sky:  [0xEAF7FF, 0xF2FBEF, 0xFFFBEA, 0xFFF1DC] as Swatch,
    grd:  [0xA9BCCB, 0xA8C49C, 0xA2BE8A, 0xB8A585] as Swatch, sun:  [0xFFFFFF, 0xFFFDF2, 0xFFF6DE, 0xFFEACB] as Swatch,
    hemi: 0.78, sunI: 0.62, off:  V(-5, 14, 7), glow: 0.12,
};
const DUSK = {
    bg:   [0xE6C3C6, 0xEBC5D2, 0xF0C8A6, 0xE2B6A2] as Swatch, sky:  [0xFFE4CC, 0xFFE6DC, 0xFFE2BC, 0xFFDABE] as Swatch,
    grd:  [0x9C9FCB, 0xA0A8BC, 0xA49E9C, 0xA2929C] as Swatch, sun:  [0xFFBE86, 0xFFC69C, 0xFFB46E, 0xFFA864] as Swatch,
    hemi: 0.72, sunI: 0.6, off:  V(-14, 11, 6), glow: 1.0,
};

const NIGHT  = { bg: 0x0B1426, sky: 0x4A5A86, grd: 0x14161F, sun: 0xA8BCFF, hemi: 0.4, sunI: 0.36, off: V(-4, 15, -9), glow: 1.0 };
const lerp   = (first: number, second: number, factor: number) => first + (second - first) * factor;
const dayC   = new Color();
const duskC  = new Color();
const nightC = new Color();

const tone = ({ day, dusk, factor, out }: { day: Swatch; dusk: Swatch; factor: number; out: Color }) => out.lerpColors(mix(day, dayC), mix(dusk, duskC), factor);

let mood  = 0;
let night = 0;

function setMood(factor: number)
{
    mood = factor;

    if (level.down)
    {
        cellarSky();

        return;
    }

    // the clear-weather sky the rain at her house greys out from
    applySky2();

    function applySky2()
    {
        tone({ day: DAY.bg, dusk: DUSK.bg, factor, out: sky.bg });
        sky.hemi = lerp(DAY.hemi, DUSK.hemi, factor) * Math.PI;
        sky.sun = lerp(DAY.sunI, DUSK.sunI, factor) * Math.PI;
        (scene.background as Color).copy(sky.bg);
        fog.color.copy(sky.bg);
        tone({ day: DAY.sky, dusk: DUSK.sky, factor, out: hemi.color });
        tone({ day: DAY.grd, dusk: DUSK.grd, factor, out: hemi.groundColor });
        hemi.intensity = sky.hemi;
        tone({ day: DAY.sun, dusk: DUSK.sun, factor, out: sun.color });
        sun.intensity = sky.sun;
        sunOff.lerpVectors(DAY.off, DUSK.off, factor);

        applySky();
    }

    function applySky()
    {
        if (night > 0)
        {
            const count = night;

            for (const [color2, hex] of [[sky.bg, NIGHT.bg], [hemi.color, NIGHT.sky], [hemi.groundColor, NIGHT.grd], [sun.color, NIGHT.sun]] as const)
            {
                color2.lerp(nightC.setHex(hex), count);
            }

            sky.hemi = lerp(sky.hemi, NIGHT.hemi * Math.PI, count);
            sky.sun = lerp(sky.sun, NIGHT.sunI * Math.PI, count);
            (scene.background as Color).copy(sky.bg);
            fog.color.copy(sky.bg);
            hemi.intensity = sky.hemi;
            sun.intensity = sky.sun;
            sunOff.lerp(NIGHT.off, count);
        }
    }

    const lit = Math.max(factor, night);
    glowMats.forEach(material =>
    {
        material.emissiveIntensity = lerp(DAY.glow, DUSK.glow, lit);
    });
    [...lamps, springLamp].forEach(pointLight =>
    {
        pointLight.intensity = 9 * lit;
    });
    nightSky(night);
}

export function setNight(factor: number)
{
    night = Math.max(0, Math.min(1, factor));
    setMood(mood);
}

export const nightK = () => night;
onBlend(() => setMood(mood));

function cellarSky()
{
    nightSky(0);
    sky.bg.copy(CELLAR_SKY.bg);
    (scene.background as Color).copy(CELLAR_SKY.bg);
    fog.color.copy(CELLAR_SKY.bg);
    hemi.color.setHex(CELLAR_SKY.sky);
    hemi.groundColor.setHex(CELLAR_SKY.grd);
    hemi.intensity = sky.hemi = CELLAR_SKY.hemi * Math.PI;
    sun.color.setHex(CELLAR_SKY.sun);
    sun.intensity = sky.sun = CELLAR_SKY.sunI * Math.PI;
    sunOff.copy(DAY.off);
}

export function setLevel(down: boolean)
{
    level.down = down;

    player.g.season = down ? 'summer' : null;
    player.g.wear();
    cellarLights(down);
    // the lamps above are off down here (every light costs every material in the scene)
    [...lamps, springLamp].forEach(pointLight =>
    {
        pointLight.visible = !down;
    });
    setMood(mood);

    const chooseZoom = (): number =>
    {
        if (down)
        {
            return CELLAR_ZOOM;
        }

        if (stage.n >= 2)
        {
            return STAGE2_ZOOM;
        }

        return 1;
    };

    view.zoom = chooseZoom();
    view.snap = true;
}

const FOOT = LADDER_FOOT;
const DOCK = V(HATCH_AT.x, FY, HATCH_AT.z + 1.2);

export function goBelow()
{
    player.g.position.copy(FOOT);
    setLevel(true);
    armed = false;
}

const HATCH_R                                                = 0.55;
const LINGER                                                 = 0.4;
let hop: { t: number; down: boolean; moved: boolean } | null = null;
let linger                                                   = 0;
let armed                                                    = true;

function climb(down: boolean)
{
    hop = { t: 0, down, moved: false };
    player.held = true;
    player.moving = false;
    fade({ on: true });
}

export function updLadder(dt: number)
{
    if (hop)
    {
        hop.t += dt;

        // across while the screen's dark
        const activeHop = hop;

        const placeHop = () =>
        {
            if (activeHop.t >= UPD_LADDER_HOP_T_THRESHOLD && !activeHop.moved)
            {
                activeHop.moved = true;

                // what's in their arms stays on the level they're leaving
                if (activeHop.down)
                {
                    emptyArms();
                }
                else
                {
                    stowCarried();
                }

                player.g.position.copy(activeHop.down ? FOOT : DOCK);
                player.h = activeHop.down ? 0 : Math.PI;
                player.g.rotation.y = player.h;
                setLevel(activeHop.down);
                fade({ on: false });
            }

            if (activeHop.t >= UPD_LADDER_HOP_T_THRESHOLD_2)
            {
                hop = null;
                player.held = false;
                armed = false;
            }
        };

        placeHop();

        return;
    }

    if (stage.n !== UPD_LADDER_STAGE_N_VALUE || staging() || player.held)
    {
        return;
    }

    const point = player.g.position;
    const on    = level.down ? d2xz(point, LADDER_PAD) < LADDER_PAD.r ** 2 : d2xz(point, HATCH_AT) < HATCH_R ** 2;

    // once off the ladder (or out from under the hatch), stepping back on climbs again
    if (!on)
    {
        armed = true;
        linger = 0;

        return;
    }

    if (!armed)
    {
        return;
    }

    linger += dt;

    if (linger >= LINGER)
    {
        linger = 0;
        climb(!level.down);
    }
}

// Stage 2's map is bigger, so the camera sits a little further back.
export const STAGE2_ZOOM = 1.2;

const OVERVIEW = 2.6;

// ---------- timeline ----------
const ease = (factor: number) => factor < EASE_FACTOR_THRESHOLD ? 2 * factor * factor : 1 - Math.pow(-2 * factor + 2, 2) / 2;

const back = (factor: number) =>
{
    const c1 = 1.70158;
    const c3 = c1 + 1;

    return 1 + c3 * Math.pow(factor - 1, 3) + c1 * Math.pow(factor - 1, 2);
};

const clamp01 = (factor: number) => Math.min(1, Math.max(0, factor));
const OUT_DUR = 0.45;
const IN_DUR  = 0.55;
const END     = 6.6;
const END3    = 6.2;

function setScale(object: Object3D, scale2: number, axis: Axis)
{
    scale2 = Math.max(0.001, scale2);

    if (axis === 'all')
    {
        object.scale.setScalar(scale2);
    }
    else if (axis === 'y')
    {
        object.scale.y = scale2;
    }
    else
    {
        object.scale.x = scale2;
    }
}

export function updStage(dt: number)
{
    if (!transition.active)
    {
        return;
    }

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const time   = transition.active.t += reduce ? dt * 3 : dt;

    const timeline = transition.active;
    advanceCues();

    function advanceCues()
    {
        for (const anim of timeline.anims)
        {
            const factor = clamp01((time - anim.t0) / (anim.out ? OUT_DUR : IN_DUR));
            setScale(anim.o, anim.out ? 1 - ease(factor) : back(factor), anim.axis);

            if (anim.out && factor >= 1)
            {
                anim.o.visible = false;
            }
        }

        const cues = timeline.cues.filter(cue => time >= cue.t);
        timeline.cues = timeline.cues.filter(cue => time < cue.t);

        for (const cue of cues)
        {
            cue.run();
        }
    }

    if (transition.active.kind === UPD_STAGE_ACTIVE_KIND_VALUE)
    {
        if (time >= END3)
        {
            transition.active = null;
        }

        return;
    }

    setMood(ease(clamp01((time - 1.4) / 2.6)));
    // pull back over the map, hold, then come back down to the player
    const pull = time < PULL_TIME_THRESHOLD ? ease(clamp01((time - 0.3) / 2.0)) : 1 - ease(clamp01((time - 4.4) / 2.0));
    view.k = pull;
    view.zoom = lerp(time < UPD_STAGE_TIME_THRESHOLD ? 1 : STAGE2_ZOOM, OVERVIEW, pull);

    if (time >= END)
    {
        transition.active = null;
        view.k = 0;
        view.zoom = STAGE2_ZOOM;
    }
}

function widenShadows()
{
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 });
    sun.shadow.camera.updateProjectionMatrix();
    shadowSize.px = 2048;
    fitRenderer();
}

export function enterStage2({ silent, onMove = () =>
{} }: { silent: boolean; onMove?: () => void })
{
    stage.n = 2;
    closeMarket();
    showHall();
    showFarm();
    widenShadows();
    const staff = openRestaurant({ silent });
    const patch = plantPatch();
    // Korki's statue goes out with the old stage and comes back in its new spot.
    const movers = [korkiStatue()].filter((group): group is Group => group !== null);

    const move = () =>
    {
        moveKorki();
        onMove();
    };

    const sign = shutSledWindow();

    const collectMap = () =>
    {
        const result = [];

        for (const object of [...C1.meshes, ...SLED.meshes].filter(object => object.visible && object !== SLED.meshes[0]))
        {
            result.push([object, 'all'] as [Object3D, Axis]);
        }

        return result;
    };

    const outs: [Object3D, Axis][] = [
        ...collectMap(),
        [marketLooks, 'y'], [stage1Only.fence, 'y'], [stage1Only.road, 'x'], [stage1Only.trees, 'y'],
        ...movers.map((group): [Object3D, Axis] => [group, 'all']),
    ];

    const swap = () =>
    {
        swapDecks();
        closeGap();
        houseStage2();
    };

    stage2Only.road.visible = true;
    stage2Only.trees.visible = true;

    return finishShell();

    function finishShell()
    {
        if (silent)
        {
            outs.forEach(([object]) =>
            {
                object.visible = false;
            });
            movers.forEach(group =>
            {
                group.visible = true;
            });
            swap();
            move();
            handOver(marketLeftovers());
            setMood(1);
            view.zoom = STAGE2_ZOOM;

            return;
        }

        const anims: Anim[] = outs.map(([object, axis], i) => ({ o: object, t0: 0.6 + i * 0.06, out: true, axis }));
        // in order: the floor and furniture, the building round them, the staff and stools, the front, then the farm
        const [floor, ...shell]               = hallPieces;
        const ins: [Object3D, Axis, number][] = [
            ...[floor, ...furniture, ...shell.slice(0, 3)].map((group): [Object3D, Axis, number] => [group, 'all', 0.12]),
            ...staff.map((object): [Object3D, Axis, number] => [object, 'all', 0.04]),
            ...shell.slice(3).map((group): [Object3D, Axis, number] => [group, 'all', 0.1]),
            [stage2Only.road, 'x', 0.1],
            ...farmPieces.map((group): [Object3D, Axis, number] => [group, 'all', 0.14]),
            ...patch.map((group): [Object3D, Axis, number] => [group, 'all', 0.05]),
            ...(sign ? [[sign, 'all', 0.05] as [Object3D, Axis, number]] : []),
            [stage2Only.trees, 'y', 0],
        ];
        let t0 = 1.5;

        for (const [object, axis, step] of ins)
        {
            setScale(object, 0, axis);
            anims.push({ o: object, t0, out: false, axis });
            t0 += step;
        }

        transition.active = {
            t:    0, anims, kind: 2,
            cues: [
                { t:   0, run: () =>
                {
                    banner('Stage 1 complete', 'Fish Market');
                    confetti();
                    fanfare(1);
                } },
                { t: 1.0, run: () => handOver(marketLeftovers()) },
                {
                    t:   1.4, run: () =>
                    {
                        swap();
                        move();
                        transition.active!.anims = transition.active!.anims.filter(anim => !(movers as Object3D[]).includes(anim.o));

                        for (const mover of movers)
                        {
                            mover.visible = true;
                            setScale(mover, 0, 'all');
                            transition.active!.anims.push({ o: mover, t0: 3.2, out: false, axis: 'all' });
                        }
                    },
                },
                { t: 1.7, run: () => banner(null) },
                { t:   2.2, run: () =>
                {
                    banner('Stage 2', 'Floe Sushi');
                    confetti();
                    fanfare(2);
                } },
                { t:   5.4, run: () =>
                {
                    banner(null);
                    toast('Rice grows on the terrace, out the west door');
                } },
            ],
        };
        updStage(0);
    }
}

export function enterStage3({ silent }: { silent: boolean })
{
    stage.n = 3;
    showCellar();

    if (silent)
    {
        return;
    }

    // what stage 2 made stays upstairs, in the till: the ring is played from no chips (it comes back at the buyout)
    front.till += wallet.money;
    wallet.money = 0;
    openCellar();
    player.held = true;
    player.moving = false;
    transition.active = {
        t:     0, anims: [], kind:  3,
        cues:  [
            { t:   0, run: () =>
            {
                banner('Stage 2 complete', 'Floe Sushi');
                confetti();
                fanfare(2);
            } },
            { t: 1.2, run: () => fade({ on: true }) },
            {
                t:   1.7, run: () =>
                {
                    banner(null);
                    emptyArms();
                    player.g.position.copy(FOOT);
                    player.h = 0;
                    player.g.rotation.y = 0;
                    setLevel(true);
                    armed = false;
                },
            },
            { t: 2.0, run: () => fade({ on: false, slow: true }) },
            { t:   2.6, run: () =>
            {
                banner('Stage 3', 'The Dohyo Below');
                confetti();
                fanfare(3);
                react('upset');
            } },
            {
                t:   5.6, run: () =>
                {
                    banner(null);
                    player.held = false;

                    // (a player who's not been down here before has the tutorial to show them round instead)
                    if (cellarKnown())
                    {
                        toast('Rack the rice, salt the fish, then the pot');
                    }
                },
            },
        ],
    };
    updStage(0);
}

function emptyArms()
{
    for (const mesh of player.back.items.splice(0))
    {
        const to = kindOf(mesh) === 'rice' ? fieldStack : pile;

        if (to.hasRoom())
        {
            to.put(mesh);
        }
        else
        {
            scene.remove(mesh);
        }
    }
}

export function finishStage3({ silent }: { silent: boolean })
{
    buyOut();
    front.boughtOut = true;
    boss.visible = false;
    const till = front.till;

    if (till)
    {
        addMoney(till);
        front.till = 0;
    }

    if (silent)
    {
        return;
    }

    transition.active = {
        t:     0, anims: [], kind:  3,
        cues:  [
            { t:   0, run: () =>
            {
                banner('Stage 3 complete', 'The Dohyo Below');
                confetti();
                fanfare(3);
                react('upset');
            } },
            { t:   3.0, run: () =>
            {
                banner(null);
                toast("Mr. Fugu's gone. The ring is yours.");
            } },
            ...till ? [{ t: 4.2, run: () => toast(`The till's yours again: +${money(till)}`) }] : [],
            { t: 5.5, run: () => toast('He left a matchbook behind. Stage 4 soon.') },
        ],
    };
    updStage(0);
}
