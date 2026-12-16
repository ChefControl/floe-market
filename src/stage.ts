import { emptyArms } from './ecs/stageChange';
import { simulation } from './simulation';
import { CELLAR_ZOOM, staging, view } from './stageView';

export { CELLAR_ZOOM, staging, view } from './stageView';

import { Color } from 'three';
import { CELLAR_SKY, cellarLights, LADDER_FOOT, LADDER_PAD } from './cellar';
import { stowCarried } from './cellarHands';
import { springLamp } from './farm';
import { glowMats, lamps } from './hall';
import { nightSky } from './horizon';
import { CELLAR_STAGE, HATCH_AT, level, stage } from './layout';
import { drawPlayer, player, holdPlayer, placePlayer, releasePlayer } from './player';
import { fog, hemi, scene, sky, sun, sunOff } from './render';
import { mix, onBlend, type Swatch } from './season';
import { fieldStack } from './rice';
import { pile } from './stations';
import { fade } from './ui';
import { d2xz, FY, V } from './util';

const UPD_LADDER_HOP_T_THRESHOLD   = 0.35;
const UPD_LADDER_HOP_T_THRESHOLD_2 = 0.6;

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

export function setMood(factor: number)
{
    mood = factor;

    if (level.down)
    {
        cellarSky();

        return;
    }

    // the clear-weather sky the rain at her house greys out from
    applySky2();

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
    showLevel();
}

function showLevel()
{
    const { down } = level;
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
    placePlayer(FOOT);
    setLevel(true);
    armed = false;
}

// They've been taken down there already.
export function showBelow()
{
    drawPlayer();
    showDock();
    showLevel();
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
    holdPlayer('ladder');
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
                    leaveOnDock();
                }
                else
                {
                    stowCarried();
                }

                const { x, y, z } = activeHop.down ? FOOT : DOCK;
                placePlayer({ x, y, z, h: activeHop.down ? 0 : Math.PI });
                player.g.rotation.y = player.h;
                setLevel(activeHop.down);
                fade({ on: false });
            }

            if (activeHop.t >= UPD_LADDER_HOP_T_THRESHOLD_2)
            {
                hop = null;
                releasePlayer('ladder');
                armed = false;
            }
        };

        placeHop();

        return;
    }

    if (stage.n !== CELLAR_STAGE || staging() || player.held)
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

// What's in their arms stays up there when they go down.
export function leaveOnDock()
{
    emptyArms(simulation);
    showDock();
}

function showDock()
{
    pile.layout();
    fieldStack.layout();
}
