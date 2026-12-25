import { type Color, Group, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, type Texture } from 'three';
import { copyOf, type Finished, joined, meshesOf, partOf, pictureOf, pieceOf, tinted, without } from './dockModels';
import { placed, type Spot, still } from './dockPlaces';
import { quietly } from './kit';
import type { Season } from './season';

export interface Log extends Spot {
    tall:  number;
    along: 'x' | 'z';
}

const SLED_PICTURES = new Map([
    [0x7A6FF0, 'purple'], [0x3FA37C, 'green'], [0xE85D75, 'pink'], [0x5B8DEF, 'blue'], [0xF08A4B, 'orange'], [0x9B5DE5, 'violet'], [0x2EC4B6, 'teal'],
]);
const WHEELS                  = ['wheelFrontLeft', 'wheelFrontRight', 'wheelBackLeft', 'wheelBackRight'];
const WINTER: Season[]        = ['winter'];
const OUT_OF_WINTER: Season[] = ['spring', 'summer', 'fall'];

const LOG_TALL     = 0.95;
const TIED_WITHIN  = 0.6;
const TWIST        = 2.4;
const LEAN         = -0.17;
const PLAQUE_FRONT = 0.037;

// A row of logs, each lashed to the next if that's right beside it.
export const fence = (logs: Log[]) => quietly(() => still(logs.map((log, i) => logAt({ log, i, tied: isBeside(log, logs[i + 1]) }))));

function isBeside(log: Log, next: Log | undefined)
{
    return next?.along === log.along && Math.hypot(next.x - log.x, next.z - log.z) < TIED_WITHIN;
}

function logAt({ log, i, tied }: { log: Log; i: number; tied: boolean })
{
    const model  = copyOf('fenceLog');
    const height = log.tall / LOG_TALL;
    const ropes  = new Group();

    for (const name of ['log', 'snow'])
    {
        const part = partOf(model, name);
        part.rotation.y = i * TWIST;
        part.position.y *= height;
    }

    partOf(model, 'log').scale.y = height;
    ropes.add(partOf(model, 'lashing'));

    if (tied)
    {
        ropes.add(partOf(model, 'span'));
    }
    else
    {
        without(model, 'span');
    }

    ropes.rotation.y = log.along === 'z' ? -Math.PI / 2 : 0;
    model.add(ropes);

    return placed(model, log);
}

export const marketStall = () => quietly(() => copyOf('marketStall'));

export function roadStall()
{
    const stall   = marketStall();
    const picture = pictureOf('marketStall-yellow');

    return picture ? quietly(() => tinted(stall, picture)) : stall;
}

export function statueWith(plaque: Texture)
{
    return quietly(() =>
    {
        const statue = copyOf('korkiStatue');
        const words  = new Mesh(new PlaneGeometry(1.02, 0.24), new MeshBasicMaterial({ map: plaque, transparent: true }));
        words.position.z = PLAQUE_FRONT;
        words.rotation.x = LEAN;
        partOf(statue, 'plaque').add(words);

        return statue;
    });
}

export function papers(part: 'sheet' | 'stack', spots: Spot[])
{
    return quietly(() => new Group().add(...spots.map(spot => placed(pieceOf('flyerSheet', part), spot))));
}

const sleds = new Map<number, Group>();

export function sledOf(colour: number)
{
    return quietly(() =>
    {
        const made = sleds.get(colour) ?? sledIn(colour);
        sleds.set(colour, made);

        return made.clone();
    });
}

function sledIn(colour: number)
{
    const picture = pictureOf(`sled-${SLED_PICTURES.get(colour)}`);
    const model   = picture ? tinted(copyOf('sled'), picture) : copyOf('sled');
    const sled    = new Group();
    const wheels  = new Group();

    for (const name of WHEELS)
    {
        wheels.add(partOf(model, name));
    }

    sled.add(onlyIn(joined(wheels), OUT_OF_WINTER), onlyIn(joined(partOf(model, 'skis')), WINTER));
    without(model, 'skis');
    sled.add(joined(model));

    return sled;
}

function onlyIn(part: Object3D, seasons: Season[])
{
    part.userData.seasons = seasons;

    return part;
}

interface HatchParts {
    frame:  Object3D;
    lid:    Object3D;
    lift:   Object3D;
    shaft:  Object3D;
    // What goes dark in the shaft while the lid's only up a crack.
    shades: { color: Color }[];
    floor:  Texture | null;
}

export function hatchParts(): HatchParts
{
    const [frame, lid, lift, shaft, floor] = ['body', 'lid', 'lift', 'shaft', 'floor'].map(name => pieceOf('fuguHatch', name));

    return { frame, lid, lift, shaft, shades: ownMaterials(shaft), floor: ((floor as Mesh).material as Finished).map };
}

// Copies of its own, since the shaft goes dark while the rest of the hatch doesn't.
function ownMaterials(part: Object3D)
{
    const own: Finished[] = [];

    for (const mesh of meshesOf(part))
    {
        const copy = (mesh.material as Finished).clone();
        mesh.material = copy;
        own.push(copy);
    }

    return own;
}
