import { Group, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, type Texture } from 'three';
import { copyOf, type Finished, joined, loadPicture, meshesOf, partOf, pieceOf, tinted, without } from './dockModels';
import { placed, standing, still } from './dockPlaces';
import type { Hatch } from './fugu';
import { plaque } from './korki';
import { priceBoard } from './looks';
import { type OldLook, replaceLooks, type Spot } from './oldLooks';
import { current, type Season } from './season';
import { FY } from './util';

const SLED_PICTURES = new Map([
    [0x7A6FF0, 'purple'], [0x3FA37C, 'green'], [0xE85D75, 'pink'], [0x5B8DEF, 'blue'], [0xF08A4B, 'orange'], [0x9B5DE5, 'violet'], [0x2EC4B6, 'teal'],
]);
const ROAD_TOP                = 0xF2B33D;
const WHEELS                  = ['wheelFrontLeft', 'wheelFrontRight', 'wheelBackLeft', 'wheelBackRight'];
const WINTER: Season[]        = ['winter'];
const OUT_OF_WINTER: Season[] = ['spring', 'summer', 'fall'];

const LOG_TALL     = 0.95;
const TWIST        = 2.4;
const LEAN         = -0.17;
const PLAQUE_FRONT = 0.037;
// Clear of the secret hatch, which the new radio is too big to stand beside.
const RADIO_SPOT = { x: 7.02, y: FY, z: -5.72 };

const pictures = new Map<string, Texture>();

export async function loadStreetPictures()
{
    const files = ['marketStall-yellow'];

    for (const colour of SLED_PICTURES.values())
    {
        files.push(`sled-${colour}`);
    }

    await Promise.all(files.map(async file => pictures.set(file, await loadPicture(`${file}.jpg`))));
}

export function dressStreet()
{
    replaceLooks('fenceLog', putUpFence);
    replaceLooks('marketStall', putUpStall);
    replaceLooks('priceBoard', putUpPrices);
    replaceLooks('sled', dressSled);
    replaceLooks('korkiStatue', putUpStatue);
    replaceLooks('fuguHatch', ({ parent }) => dressHatch(parent as Hatch));
    replaceLooks('radio', putOutRadio);
    replaceLooks('flyer', look => scatter('sheet', look));
    replaceLooks('flyerStack', look => scatter('stack', look));
}

function putUpFence({ parent, spots = [] }: OldLook)
{
    parent.add(still(spots.map(logAt)));
}

function logAt(spot: Spot, i: number)
{
    const { tall = 1, tied, along } = spot;
    const model                     = copyOf('fenceLog');
    const height                    = tall / LOG_TALL;
    const ropes                     = new Group();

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

    ropes.rotation.y = along === 'z' ? -Math.PI / 2 : 0;
    model.add(ropes);

    return placed(model, { ...spot, turn: 0 });
}

function putUpStall({ parent, colour }: OldLook)
{
    const stall = copyOf('marketStall');
    parent.add(colour === ROAD_TOP ? tinted(stall, pictures.get('marketStall-yellow')!) : stall);
}

function putUpPrices(look: OldLook)
{
    const [, , , , face] = priceBoard.mesh.material as unknown as Finished[];
    const screen         = new Mesh(new PlaneGeometry(2.3, 0.58), face);
    look.parent.add(screen);
    standing('priceBoard', { ...look, screen });
}

function putUpStatue({ parent }: OldLook)
{
    const statue = copyOf('korkiStatue');
    const words  = new Mesh(new PlaneGeometry(1.02, 0.24), new MeshBasicMaterial({ map: plaque.tex, transparent: true }));
    words.position.z = PLAQUE_FRONT;
    words.rotation.x = LEAN;
    partOf(statue, 'plaque').add(words);
    parent.add(statue);
}

function putOutRadio(look: OldLook)
{
    look.parent.parent!.position.copy(RADIO_SPOT);
    standing('radio', look);
}

function scatter(part: string, { parent, spots = [] }: OldLook)
{
    for (const spot of spots)
    {
        parent.add(placed(pieceOf('flyerSheet', part), spot));
    }
}

const sleds = new Map<number, Group>();

function dressSled({ parent, colour = 0 }: OldLook)
{
    const made = sleds.get(colour) ?? sledIn(colour);
    sleds.set(colour, made);
    const sled = made.clone();

    for (const part of sled.children)
    {
        const seasons = part.userData.seasons as Season[] | undefined;
        part.visible = seasons?.includes(current()) ?? true;
    }

    parent.add(sled);
}

function sledIn(colour: number)
{
    const picture = pictures.get(`sled-${SLED_PICTURES.get(colour)}`);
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

function dressHatch(hatch: Hatch)
{
    const [lid, lift, shaft, floor] = ['lid', 'lift', 'shaft', 'floor'].map(name => pieceOf('fuguHatch', name));
    hatch.dress({
        lid, lift, shaft, frame: pieceOf('fuguHatch', 'body'), shades: ownMaterials(shaft), floor: ((floor as Mesh).material as Finished).map,
    });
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
