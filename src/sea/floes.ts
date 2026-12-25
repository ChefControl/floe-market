import { Group } from 'three';
import { isHigh } from '../graphics';
import { detail, dice, jitter, quietly } from '../kit';
import { type Finished, pieceOf, type Solid } from '../models';
import { scene } from '../render';
import { foamRing, SEA_Y } from '../sea';
import { amount, FLOE_SIZE, onBlend, snowHue } from '../season';
import { rand } from '../util';

const FLOE_COUNT = 9;
const SHAPES     = ['floe1', 'floe2', 'floe3'];
const FLOE_LUCK  = 0xF10E;
const BAY_WIDE   = { from: -20, to: 5 };
const MELTED     = 0.01;

const FLAT_SEA_Y = 0.01;
const AFLOAT     = 0.03;
// Just over the highest wave, or the sea cuts through it.
const FOAM_Y = SEA_Y + 0.06;

// Slabs of ice rocking on the swell, on High in a ring of foam.
const floes: { floe: Group; ice: Solid; phase: number }[] = [];

export function addFloes()
{
    for (let i = 0; i < FLOE_COUNT; i++)
    {
        const along  = Math.random();
        const z      = rand(-30, -16);
        const width  = rand(.5, 1.4);
        const depth  = rand(.4, 1.1);
        const phase  = rand(0, 6);
        const radius = Math.max(width, depth);

        const floe = quietly(() => new Group());
        floe.name = 'floe';
        floe.position.set(acrossTheBay(i, along, radius), 0, z);
        floe.rotation.y = jitter(0, 6);

        const ice = slab(SHAPES[i % SHAPES.length], width, depth);
        floe.add(ice, foamRound(width, depth));
        scene.add(floe);
        floes.push({ floe, ice, phase });
    }

    onBlend(melt);
}

// Each keeps to a strip of the bay of its own, so no two run into each other.
function acrossTheBay(index: number, along: number, radius: number)
{
    const strip = (BAY_WIDE.to - BAY_WIDE.from) / FLOE_COUNT;
    const free  = Math.max(0, strip - radius * 2);

    return BAY_WIDE.from + strip * (index + 0.5) + (along - 0.5) * free;
}

function slab(shape: string, width: number, depth: number)
{
    const ice = quietly(() => pieceOf('iceFloe', shape) as Solid, dice(FLOE_LUCK));
    ice.scale.set(width, 1, depth);
    ice.castShadow = false;
    (ice.material as Finished).color = snowHue;

    return ice;
}

function foamRound(width: number, depth: number)
{
    const radius = Math.max(width, depth);
    const ring   = quietly(() => foamRing(radius * 1.05));
    ring.position.y = FOAM_Y;
    ring.scale.set(width / radius, 1, depth / radius);
    detail(null, ring);

    return ring;
}

// They melt away by summer and start to form again in autumn (season.ts FLOE_SIZE).
function melt()
{
    const factor = amount(FLOE_SIZE);

    for (const { floe } of floes)
    {
        floe.scale.set(factor, 1, factor);
        floe.visible = factor > MELTED;
    }
}

export function rockFloes(time: number)
{
    const sea = isHigh() ? SEA_Y : FLAT_SEA_Y;

    for (const { ice, phase } of floes)
    {
        ice.position.y = sea + AFLOAT + Math.sin(time * 1.3 + phase) * 0.03;
        ice.rotation.x = Math.sin(time * 0.9 + phase * 2) * 0.05;
        ice.rotation.z = Math.cos(time * 1.1 + phase) * 0.05;
    }
}
