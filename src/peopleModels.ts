import { BufferAttribute, BufferGeometry, MeshLambertMaterial, type MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { meshesOf, plainPicture } from './dockModels';

const FOLDER  = 'models/people/';
const CORNERS = 3;

export type Detail = 'full' | 'light';

// The picture holds only light and shade: each piece's own colour is in its corners (characterMeshes.ts).
export const peoplePaint = new MeshLambertMaterial({ vertexColors: true });

const shapes: Record<Detail, Map<string, BufferGeometry>> = { full: new Map(), light: new Map() };
const standIns                                            = new Map<string, BufferGeometry>();
const mirrored                                            = new Map<BufferGeometry, BufferGeometry>();

export async function loadPeople()
{
    const loader        = new GLTFLoader();
    const [full, light] = await Promise.all([loader.loadAsync(`${FOLDER}people.glb`), loader.loadAsync(`${FOLDER}people-light.glb`)]);

    for (const mesh of meshesOf(full.scene))
    {
        shapes.full.set(mesh.name, mesh.geometry);
        wearPicture(mesh.material as MeshStandardMaterial);
    }

    for (const mesh of meshesOf(light.scene))
    {
        shapes.light.set(mesh.name, mesh.geometry);
    }
}

function wearPicture({ map }: MeshStandardMaterial)
{
    if (map && !peoplePaint.map)
    {
        plainPicture(map);
        peoplePaint.map = map;
        peoplePaint.needsUpdate = true;
    }
}

export function shapeOf(name: string, detail: Detail)
{
    if (!shapes.full.size)
    {
        return standIn(name);
    }

    const shape = shapes[detail].get(name);

    if (!shape)
    {
        throw new Error(`People have no part called ${name}`);
    }

    return shape;
}

// Without the models each part is a shape too small to see, so what someone wears can still be told.
function standIn(name: string)
{
    let shape = standIns.get(name);

    if (!shape)
    {
        shape = new BufferGeometry();
        shape.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
        shape.setAttribute('normal', new BufferAttribute(new Float32Array(9), 3));
        shape.setAttribute('uv', new BufferAttribute(new Float32Array(6), 2));
        shape.setIndex([0, 1, 2]);
        standIns.set(name, shape);
    }

    return shape;
}

// Arms and legs are modelled for one side: the other's is its mirror image.
export function mirrorOf(shape: BufferGeometry)
{
    let copy = mirrored.get(shape);

    if (!copy)
    {
        copy = shape.clone();
        flipAcross(copy, 'position');
        flipAcross(copy, 'normal');
        turnCorners(copy);
        mirrored.set(shape, copy);
    }

    return copy;
}

function flipAcross(shape: BufferGeometry, name: 'position' | 'normal')
{
    const attribute = shape.attributes[name];

    for (let i = 0; i < attribute.count; i++)
    {
        attribute.setX(i, -attribute.getX(i));
    }
}

function turnCorners(shape: BufferGeometry)
{
    const index = shape.index!;

    for (let i = 0; i < index.count; i += CORNERS)
    {
        const second = index.getX(i + 1);
        index.setX(i + 1, index.getX(i + 2));
        index.setX(i + 2, second);
    }
}
