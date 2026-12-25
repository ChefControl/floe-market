import {
    AdditiveBlending, BufferAttribute, BufferGeometry, Color, MeshLambertMaterial, NormalBlending, Points, PointsMaterial,
} from 'three';
import * as rules from './ecs/season';
import { currentSeason, SEASON_LEN, SEASONS, type Season } from './ecs/season';
import { camera, canvasTex, hemi, scene, sun, sunOff } from './render';
import { simulation } from './simulation';
import { FY, type XZ } from './util';

const EASE_FACTOR_THRESHOLD        = .5;
const HALF_SEASON_K_THRESHOLD      = 0.5;
const UPD_WEATHER_FACTOR_THRESHOLD = 0.01;
const UPD_WEATHER_SCALE_C_VALUE    = 0xFFFFFF;

export { BLEND, SEASON_LEN, SEASONS, type Season } from './ecs/season';

export const { season } = simulation;
export const current    = () => currentSeason(season);
export const setSeason  = (how: Parameters<typeof rules.setSeason>[1]) => rules.setSeason(season, how);

// What each season is called, its icon, and the message when it comes round.
export const SEASON_INFO: Record<Season, { name: string; icon: string; news: string }> = {
    winter: { name: 'Winter', icon: '❄️', news: '❄️ Winter: snow on the ground, parkas on' },
    spring: { name: 'Spring', icon: '🌸', news: '🌸 Spring: the snow melts and the pines get fresh green tips' },
    summer: { name: 'Summer', icon: '☀️', news: '☀️ Summer: T-shirts, shorts and sunglasses' },
    fall:   { name: 'Autumn', icon: '🍂', news: '🍂 Autumn: the leaves turn, out come the woolly hats' },
};

export type Swatch = [winter: number, spring: number, summer: number, fall: number];

export const PAL = {

    ground: [0xF3F8FB, 0x92BC78, 0x7EAA61, 0xB3AE6E],

    lawn: [0xEEF3F6, 0x88B46E, 0x74A158, 0xA9A564],

    path: [0xDAE4EC, 0xBCAE8E, 0xBAAB88, 0xB3A27F],

    drift: [0xFFFFFF, 0xBCE67A, 0x7CC45A, 0x4A8352],

    bush: [0xFFFFFF, 0x6DBA55, 0x579E45, 0xB8642C],

    pine: [0x2E6E5E, 0x3C8E50, 0x2F7D3A, 0x2F6B45],
} satisfies Record<string, Swatch>;

export const FLOE_SIZE: Swatch = [1, 0.5, 0, 0.3];
export const SNOWY: Swatch     = [1, 0, 0, 0];
// Undoes the light on snow painted as it should look, so that it isn't washed out by day and stays cool in the evening.
export const winterLight = new Color(1, 1, 1);
const COOLED             = 1.08;
// The hills' own pictures against the grass below them, out of winter.
const HILLS: Swatch = [0xFFFFFF, 0xC6CAC6, 0xBAC0C0, 0xFFFFFF];
// What the hills' pictures are drawn in: that, and as far as it's winter, winterLight.
export const hillLight = new Color(1, 1, 1);
// Only the colour of winterLight, and only as far as it's winter, for things with snow on them.
export const snowHue = new Color(1, 1, 1);
// For snow lying on something, whose sides get less light than the ground does: winterLight, but not as dark.
export const capLight = new Color(1, 1, 1);
const CAP_DIM         = 0.4;

// How warm the sun is that falls on the snow: above 0 in the evening, and next to nothing when it rains.
export const sunWarmth = { value: 0 };
const FULL_SUN         = 0.6 * Math.PI;

const ease = (factor: number) => factor < EASE_FACTOR_THRESHOLD ? 2 * factor * factor : 1 - Math.pow(-2 * factor + 2, 2) / 2;

export const blendK = () => ease(season.k);

// ---------- what changes with the season ----------
interface Look { m: MeshLambertMaterial; c: Swatch }

const looks: Look[]         = [];
const snowyLooks: Look[]    = [];
const hooks: (() => void)[] = [];
const swaps: (() => void)[] = [];

export function seasonal(swatch: Swatch)
{
    const material = new MeshLambertMaterial({ color: swatch[season.i] });
    looks.push({ m: material, c: swatch });

    return material;
}

// The same for what's white with snow in winter: as cool in the evening as the snow on the ground.
export function seasonalSnow(swatch: Swatch)
{
    const material = new MeshLambertMaterial({ color: swatch[season.i] });
    snowyLooks.push({ m: material, c: swatch });

    return material;
}

export const onBlend = (callback: () => void) =>
{
    hooks.push(callback);
};

export const onSeason = (callback: () => void) =>
{
    swaps.push(callback);
};

const first  = new Color();
const second = new Color();

export function mix(swatch: Swatch, out: Color)
{
    return out.lerpColors(first.setHex(swatch[season.from]), second.setHex(swatch[season.i]), blendK());
}

export const amount = (swatch: Swatch) => swatch[season.from] + (swatch[season.i] - swatch[season.from]) * blendK();

function paint()
{
    for (const look of looks)
    {
        mix(look.c, look.m.color);
    }

    hooks.forEach(callback => callback());
}

const WHITE   = new Color(1, 1, 1);
const fallsOn = new Color();

function matchLight()
{
    const upward = sunOff.y / sunOff.length();
    fallsOn.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI);
    first.copy(sun.color).multiplyScalar(sun.intensity / Math.PI * upward);
    fallsOn.add(first);
    sunWarmth.value = (sun.color.r - sun.color.b) * Math.min(1, Math.max(0, sun.intensity / FULL_SUN * 1.25 - 0.25));
    const grey = (fallsOn.r + fallsOn.g + fallsOn.b) / 3;
    const dim  = 1 / Math.max(1, grey);
    snowHue.copy(WHITE);

    // (moonlight may stay as blue as it is)
    if (fallsOn.r > fallsOn.b)
    {
        snowHue.setRGB(cooled(grey, fallsOn.r), cooled(grey, fallsOn.g), cooled(grey, fallsOn.b));
    }

    winterLight.copy(snowHue).multiplyScalar(dim);
    capLight.copy(snowHue).multiplyScalar(1 + (dim - 1) * CAP_DIM);
    snowHue.lerpColors(WHITE, snowHue, amount(SNOWY));
    mix(HILLS, hillLight).lerp(winterLight, amount(SNOWY));

    for (const look of snowyLooks)
    {
        mix(look.c, look.m.color).multiply(snowHue);
    }
}

const cooled = (grey: number, part: number) => 1 + (grey / part - 1) * COOLED;

matchLight();

const SPREAD = 16;
const TOP    = 10;
const FLAKES = 900;

const SKY: Record<Season, { n: number; c: number; size: number; fall: number; sway: number; few?: number }> = {
    winter: { n: 900, c: 0xFFFFFF, size: 0.16, fall: 1.4, sway: 0.5 },
    spring: { n: 160, c: 0xE2F2A6, size: 0.12, fall: 0.7, sway: 1.4 },
    summer: { n: 0, c: 0xFFFFFF, size: 0.1, fall: 1, sway: 0 },
    fall:   { n: 90, c: 0xF2B640, size: 0.2, fall: 1.1, sway: 1.4, few: 0xB8642C },
};
const flakes = new Float32Array(FLAKES * 3);

// Spread evenly with a low-discrepancy sequence: no Math.random, so the rest of the game's randomness is untouched.
for (let i = 0; i < FLAKES; i++)
{
    flakes[i * 3] = ((i * 0.7548776662) % 1 * 2 - 1) * SPREAD;
    flakes[i * 3 + 1] = (i * 0.5698402910) % 1 * TOP;
    flakes[i * 3 + 2] = ((i * 0.6180339887) % 1 * 2 - 1) * SPREAD;
}

const flakePos = new Float32Array(FLAKES * 3);
const flakeGeo = new BufferGeometry();
flakeGeo.setAttribute('position', new BufferAttribute(flakePos, 3));
const tints = new BufferAttribute(new Float32Array(FLAKES * 3).fill(1), 3);
flakeGeo.setAttribute('color', tints);
const dot = canvasTex(32, 32, (context, width2, height) =>
{
    const canvasGradient = context.createRadialGradient(16, 16, 1, 16, 16, 15);
    canvasGradient.addColorStop(0, 'rgba(255,255,255,1)');
    canvasGradient.addColorStop(.6, 'rgba(255,255,255,.8)');
    canvasGradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = canvasGradient;
    context.fillRect(0, 0, width2, height);
});
const flakeMat       = new PointsMaterial({ map: dot.tex, transparent: true, depthWrite: false, opacity: 0, blending: NormalBlending, vertexColors: true });
export const weather = new Points(flakeGeo, flakeMat);
weather.frustumCulled = false;
scene.add(weather);
let time = 0;

const wrap = (value: number) => value - 2 * SPREAD * Math.floor((value + SPREAD) / (2 * SPREAD));

export interface Shelter { x0: number; x1: number; z0: number; z1: number; top: number; on: () => boolean }
const shelters: Shelter[] = [];

export const shelter = (shelter2: Shelter) =>
{
    shelters.push(shelter2);
};

const over = (shelter2: Shelter, x: number, z: number) => x > shelter2.x0 && x < shelter2.x1 && z > shelter2.z0 && z < shelter2.z1;

const ONE_IN = 6;

// All in one colour, and one in so many in the other.
function dye(most: number, few = most)
{
    if (flakeMat.color.getHex() === most)
    {
        return;
    }

    flakeMat.color.setHex(most);
    first.setHex(few);

    for (let i = 0; i < FLAKES; i += ONE_IN)
    {
        tints.setXYZ(i, first.r / flakeMat.color.r, first.g / flakeMat.color.g, first.b / flakeMat.color.b);
    }

    tints.needsUpdate = true;
}

function updWeather(dt: number, at: XZ, clear: number)
{
    time += dt;
    const half   = season.k < HALF_SEASON_K_THRESHOLD;
    const scale  = SKY[SEASONS[half ? season.from : season.i]];
    const factor = (half ? 1 - season.k * 2 : season.k * 2 - 1) * (1 - clear);
    flakeMat.opacity = 0.9 * factor;
    weather.visible = scale.n > 0 && factor > UPD_WEATHER_FACTOR_THRESHOLD;

    if (!weather.visible)
    {
        return;
    }

    dye(scale.c, scale.few);
    flakeMat.size = scale.size;
    flakeMat.blending = scale.c === UPD_WEATHER_SCALE_C_VALUE ? AdditiveBlending : NormalBlending;
    const roofs = shelters.filter(shelter2 => shelter2.on());

    const indoors   = roofs.find(shelter2 => over(shelter2, at.x, at.z));
    const position2 = camera.position;
    flakeGeo.setDrawRange(0, scale.n);

    advancePosition2();

    flakeGeo.attributes.position.needsUpdate = true;

    function advancePosition2()
    {
        for (let i = 0; i < scale.n; i++)
        {
            let y = flakes[i * 3 + 1] - scale.fall * dt * (0.7 + (i % 7) * 0.08);

            if (y < 0)
            {
                y += TOP;
            }

            flakes[i * 3 + 1] = y;
            const ph = time * 1.3 + i;
            const x  = at.x + wrap(flakes[i * 3] + Math.sin(ph) * scale.sway - at.x);
            const z  = at.z + wrap(flakes[i * 3 + 2] + Math.cos(ph * 0.8) * scale.sway * 0.6 - at.z);
            // under a roof: down out of sight, below the ground
            let inside = roofs.some(shelter2 => y < shelter2.top && over(shelter2, x, z));

            if (indoors && !inside && position2.y > y)
            {
                const time2 = (position2.y - FY) / (position2.y - y); // where the camera's line of sight through the flake meets the floor
                inside = over(indoors, position2.x + (x - position2.x) * time2, position2.z + (z - position2.z) * time2);
            }

            flakePos[i * 3] = x;
            flakePos[i * 3 + 1] = inside ? -5 : y;
            flakePos[i * 3 + 2] = z;
        }
    }
}

// ---------- the HUD chip ----------
const chip     = document.getElementById('season')!;
const chipIc   = document.getElementById('seasonIc')!;
const chipName = document.getElementById('seasonName')!;
const chipBar  = document.getElementById('seasonBar')!;
let shownPct   = -1;

function showChip()
{
    const scale = SEASON_INFO[current()];
    chip.dataset.season = current();
    chipIc.textContent = scale.icon;
    chipName.textContent = scale.name;
    shownPct = -1;
}

// How far the turn from one season to the next was as it was last painted.
let paintedK = 1;

season.watch.set = () =>
{
    showChip();
    swaps.forEach(callback => callback());
    paint();
    paintedK = season.k;
};

export function drawSeason(dt: number, at: XZ, clear: number)
{
    if (season.k !== paintedK)
    {
        paint();
        paintedK = season.k;
    }

    matchLight();
    const pct = Math.floor(season.t / SEASON_LEN * 100);

    if (pct !== shownPct)
    {
        shownPct = pct;
        chipBar.style.width = pct + '%';
    }

    updWeather(dt, at, clear);
}

showChip();
