import { BufferGeometry, Color, Float32BufferAttribute, Points, PointsMaterial } from 'three';
import { apart, dice } from '../kit';
import { TERRACE_Z, TERRACES } from '../layout';
import { sky } from '../render';
import { amount, type Swatch } from '../season';
import { softRound } from './steam';

const LUCK         = 0x5914;
const EACH         = 7;
const LIFE         = 7;
const RISE         = 2;
const DRIFT        = 0.7;
const SIZE         = 5;
const STRONGEST    = 0.6;
const BANK         = 0.5;
const COLD: Swatch = [1, 0, 0, 0];
const WHITE        = new Color(0xFFFFFF);
const NUMBERS      = 4;

interface Wisp { x: number; y: number; z: number; age: number }

const wisps = apart(() => TERRACES.flatMap(overField), dice(LUCK));
const spots = new Float32BufferAttribute(new Float32Array(wisps.length * 3), 3);
// The fourth number is how strongly each one shows.
const looks = new Float32BufferAttribute(new Float32Array(wisps.length * NUMBERS), NUMBERS);

// Thin steam that drifts over the rice in winter, off the hot spring's warm water. All of it is one drawing.
export const mist = apart(() =>
{
    const shape = new BufferGeometry();
    shape.setAttribute('position', spots);
    shape.setAttribute('color', looks);
    const steam = new Points(shape, new PointsMaterial({ map: softRound(), size: SIZE, transparent: true, depthWrite: false, vertexColors: true }));
    steam.frustumCulled = false;
    steam.visible = false;

    return steam;
}, dice(LUCK + 1));

function overField({ x0, x1, top }: typeof TERRACES[number])
{
    const over: Wisp[] = [];

    for (let i = 0; i < EACH; i++)
    {
        const z = TERRACE_Z.z0 + BANK + (i + Math.random()) / EACH * (TERRACE_Z.z1 - TERRACE_Z.z0 - 2 * BANK);
        over.push({ x: x0 + BANK + Math.random() * (x1 - x0 - 2 * BANK), y: top, z, age: Math.random() * LIFE });
    }

    return over;
}

// `lit` is how bright the spring's lantern is, from 0 to 1.
export function updMist(dt: number, lit: number)
{
    const cold = amount(COLD);
    mist.visible = cold > 0;

    if (!mist.visible)
    {
        return;
    }

    mist.material.color.copy(sky.bg).lerp(WHITE, 0.95 - 0.15 * lit);
    wisps.forEach((wisp, i) =>
    {
        wisp.age = (wisp.age + dt) % LIFE;
        const life = wisp.age / LIFE;
        spots.setXYZ(i, wisp.x + life * DRIFT, wisp.y + 0.25 + life * RISE, wisp.z + Math.sin(wisp.age * 0.6 + i) * 0.2);
        looks.setXYZW(i, 1, 1, 1, Math.sin(life * Math.PI) * STRONGEST * cold);
    });
    spots.needsUpdate = true;
    looks.needsUpdate = true;
}
