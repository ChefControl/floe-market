import {
    BufferAttribute, BufferGeometry, type Color, Group, type Material, Mesh, MeshLambertMaterial, MeshPhongMaterial, type MeshStandardMaterial, NoColorSpace,
    type Object3D, RepeatWrapping, type Texture, TextureLoader,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { note, showErr } from './errors';
import { compact, endPacking } from './models/compact';
import { arena } from './models/lists/arena';
import { beach } from './models/lists/beach';
import { cellar } from './models/lists/cellar';
import { club } from './models/lists/club';
import { dock } from './models/lists/dock';
import { farm } from './models/lists/farm';
import { type ModelList, pictureFile, shapeFile } from './models/lists/list';
import { seaCustomer, singerAndFugu } from './models/lists/people';
import { street } from './models/lists/street';
import { sushi } from './models/lists/sushi';
import { wild } from './models/lists/wild';
import { yacht } from './models/lists/yacht';
import { shineKept, undergroundPaint } from './models/underground';

export const FOLDER = 'models/';

const KEPT     = ['position', 'normal', 'uv'];
const COLOURED = [...KEPT, 'color'];
const SHARPEST = 4;

// Each names only what the game already uses, so a model is listed by whoever puts it in.
const LISTS = [dock, street, yacht, seaCustomer, singerAndFugu, sushi, farm, beach, wild, arena, cellar, club];

interface Finish { shine?: number; sharp?: number; glow?: number; shineColour?: number; noShadow?: boolean }

const FINISHES: Record<string, Finish> = {
    Wood:  { shine: 0.1, sharp: 26, shineColour: 0xFFE8C8 },
    Plain: { shine: 0.04, sharp: 20 },
    Cloth: { shine: 0.08, sharp: 14, glow: 0.1 },
    Hide:  { shine: 0.2, sharp: 36, glow: 0.08 },
    Eye:   { shine: 0.4, sharp: 80, glow: 0.12 },
    Satin: { shine: 0.12, sharp: 22, glow: 0.03 },
    Gloss: { shine: 0.4, sharp: 50, glow: 0.03 },
    Metal: { shine: 0.6, sharp: 28, glow: 0.06 },
    Food:  { shine: 0.5, sharp: 58, glow: 0.11 },
    Snow:  { glow: 0.05 },
    Lamp:  { glow: 0.5, noShadow: true },
    Glass: { shine: 0.9, sharp: 90, noShadow: true },
};

export type Finished = MeshLambertMaterial | MeshPhongMaterial;

const models   = new Map<string, Group>();
const pictures = new Map<string, Texture>();
const loader   = new GLTFLoader();

export interface ModelFile {
    name: string;
    load(): Promise<unknown>;
    // What's done without it.
    missed?(): void;
}

// The names of the files that never came. Without them the game runs, and draws nothing in their place.
const missingModels   = new Set<string>();
const missingPictures = new Set<string>();

export type Solid = Mesh<BufferGeometry, Material>;

export function meshesOf(model: Object3D)
{
    const meshes: Solid[] = [];

    model.traverse(object =>
    {
        if (object instanceof Mesh)
        {
            meshes.push(object as Solid);
        }
    });

    return meshes;
}

// Fetches every model before the game starts, since it puts them down as it builds the world.
export async function loadModels(...others: ModelFile[])
{
    const files  = [...LISTS.flatMap(filesOf), ...others];
    const errors = await Promise.all(files.map(errorOf));
    const missed = files.filter((_, i) => errors[i]);
    endPacking();

    for (const file of missed)
    {
        file.missed?.();
    }

    if (missed.length === files.length)
    {
        note(`The models are missing (npm run art), so what was made in Blender can't be seen: ${errors[0]}`);
    }
    else if (missed.length)
    {
        tellMissing(missed);
    }
}

function filesOf(list: ModelList): ModelFile[]
{
    return [
        ...[...list.models, ...list.joined ?? []].map(name => ({ name: shapeFile(list, name), load: () => loadModel(list, name), missed: () => missingModels.add(name) })),
        ...list.paints.map(name => ({ name: pictureFile(list, name), load: () => loadPicture(list, name), missed: () => missingPictures.add(name) })),
        ...list.repeating.map(name => ({ name: pictureFile(list, name), load: () => loadRepeating(list, name), missed: () => missingPictures.add(name) })),
    ];
}

// What went wrong with a file, or nothing when it came. One that fails is tried once more.
async function errorOf({ load }: ModelFile)
{
    try
    {
        await load().catch(load);

        return '';
    }
    catch (cause)
    {
        return String(cause);
    }
}

function tellMissing(missed: ModelFile[])
{
    note(`Models that didn't load: ${missed.map(({ name }) => name).join(', ')}`);

    if (import.meta.env.PROD)
    {
        showErr("Some things didn't load. Restart to try again.");
    }
}

async function loadModel(list: ModelList, name: string)
{
    const wear      = list.joined?.includes(name) ? plainPicture : compactPicture;
    const { scene } = await loader.loadAsync(FOLDER + shapeFile(list, name));
    const made      = new Map<Material, Finished>();

    for (const mesh of meshesOf(scene))
    {
        const from     = mesh.material as MeshStandardMaterial;
        const material = made.get(from) ?? finished(from, list, wear);
        made.set(from, material);
        mesh.material = material;
        mesh.castShadow = !FINISHES[mesh.material.name]?.noShadow;
        mesh.receiveShadow = true;
    }

    models.set(name, scene);
}

function finished(from: MeshStandardMaterial, list: ModelList, wear: (picture: Texture) => Texture): Finished
{
    const finish                         = finishIn(list, from.name);
    const { side, transparent, opacity } = from;
    const map                            = from.map && wear(from.map);
    const made                           = list.underground ? undergroundPaint(from.name, !!finish.shine) : paintFor(finish);
    made.name = from.name;
    made.color.copy(from.color);
    Object.assign(made, { map, side, transparent, opacity });
    glow(made, finish.glow ?? 0);

    if (made instanceof MeshPhongMaterial)
    {
        made.shininess = finish.sharp ?? made.shininess;
        shine(made.specular, finish);
    }

    return made;
}

function finishIn({ underground }: ModelList, name: string): Finish
{
    const finish = FINISHES[name] ?? {};

    return underground ? { ...finish, shine: (finish.shine ?? 0) * shineKept(name) } : finish;
}

const paintFor = ({ shine: strength }: Finish) => (strength ? new MeshPhongMaterial() : new MeshLambertMaterial());

function shine(specular: Color, { shine: strength = 0, shineColour = 0xFFFFFF }: Finish)
{
    specular.setHex(shineColour).multiplyScalar(strength);
}

function glow(material: Finished, strength: number)
{
    if (strength)
    {
        material.emissive.setScalar(strength);
        material.emissiveMap = material.map;
    }
}

export function plainPicture(picture: Texture)
{
    picture.colorSpace = NoColorSpace;
    picture.anisotropy = SHARPEST;
    picture.needsUpdate = true;

    return picture;
}

export const compactPicture = (picture: Texture) => compact(plainPicture(picture));

async function loadPicture(list: ModelList, name: string)
{
    const picture = await new TextureLoader().loadAsync(FOLDER + pictureFile(list, name));
    picture.flipY = false;
    const kept = compactPicture(picture);
    pictures.set(name, kept);

    return kept;
}

async function loadRepeating(list: ModelList, name: string)
{
    const picture = await loadPicture(list, name);
    picture.wrapS = picture.wrapT = RepeatWrapping;
}

// Tests, and copies of the code without the art, have no models at all.
const bare = () => !models.size;

export const isMissing = (name: string) => bare() || missingModels.has(name);

const NOTHING = new BufferGeometry();
const PLAIN   = new MeshLambertMaterial();
NOTHING.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
NOTHING.setAttribute('normal', new BufferAttribute(new Float32Array(9), 3));
NOTHING.setAttribute('uv', new BufferAttribute(new Float32Array(6), 2));
NOTHING.setIndex([0, 1, 2]);

export function copyOf(name: string)
{
    if (isMissing(name))
    {
        return emptyModel();
    }

    const model = models.get(name);

    if (!model)
    {
        throw new Error(`No model called ${name}`);
    }

    return model.clone();
}

function emptyModel()
{
    const model = new Group();
    model.userData.isEmpty = true;

    return model;
}

export function partOf(model: Object3D, name: string): Object3D
{
    if (model.userData.isEmpty)
    {
        return new Mesh(NOTHING, PLAIN);
    }

    const part = model.getObjectByName(name);

    if (!part)
    {
        throw new Error(`No part called ${name}`);
    }

    return part;
}

export function pictureOf(name: string)
{
    if (bare() || missingPictures.has(name))
    {
        return null;
    }

    const picture = pictures.get(name);

    if (!picture)
    {
        throw new Error(`No picture called ${name}`);
    }

    return picture;
}

// One part of a model by itself, its own middle at the origin.
export function pieceOf(name: string, part: string)
{
    const piece = partOf(copyOf(name), part);
    piece.removeFromParent();
    piece.position.set(0, 0, 0);

    return piece;
}

export function without(model: Object3D, ...names: string[])
{
    for (const name of names)
    {
        partOf(model, name).removeFromParent();
    }

    return model;
}

const repainted = new Map<Texture, Map<Material, Finished>>();

// Copies in the same paint share their materials, so they can be joined.
export function copyIn(name: string, paint: string)
{
    const model   = copyOf(name);
    const picture = pictureOf(`${name}-${paint}`);

    if (!picture)
    {
        return model;
    }

    const made = repainted.get(picture) ?? new Map<Material, Finished>();
    repainted.set(picture, made);

    for (const mesh of meshesOf(model))
    {
        if ((mesh.material as Finished).map)
        {
            mesh.material = painted(mesh.material as Finished, picture, made);
        }
    }

    return model;
}

function painted(from: Finished, picture: Texture, made: Map<Material, Finished>)
{
    const kept = made.get(from);

    if (kept)
    {
        return kept;
    }

    const copy = from.clone();
    copy.map = picture;
    copy.emissiveMap = from.emissiveMap && picture;
    made.set(from, copy);

    return copy;
}

// Everything in `group` as one mesh for each material.
export function joined(group: Object3D)
{
    group.updateMatrixWorld(true);
    const byMaterial = new Map<Material, BufferGeometry[]>();

    for (const mesh of meshesOf(group))
    {
        const list = byMaterial.get(mesh.material) ?? [];
        list.push(placedGeometry(mesh));
        byMaterial.set(mesh.material, list);
    }

    const whole = new Group();

    for (const [material, list] of byMaterial)
    {
        whole.add(solid(mergeGeometries(list), material));
    }

    return whole;
}

function solid(geometry: BufferGeometry, material: Material)
{
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = !FINISHES[material.name]?.noShadow;
    mesh.receiveShadow = true;

    return mesh;
}

function placedGeometry({ geometry, material, matrixWorld }: Solid)
{
    const copy = new BufferGeometry();

    for (const name of material.vertexColors ? COLOURED : KEPT)
    {
        copy.setAttribute(name, geometry.attributes[name].clone());
    }

    copy.setIndex(geometry.index!.clone());

    return copy.applyMatrix4(matrixWorld);
}
