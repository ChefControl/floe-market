import { BufferGeometry, Float32BufferAttribute, type Matrix4, Mesh, MeshBasicMaterial, type Object3D, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skyLight } from '../cellarGround';
import { copyOf, type Finished, partOf, type Solid } from '../models';

// `light` is how much of its paint's brightness is left where it lies.
export interface Stone { part: string; place: Matrix4; light: number }

// No lamp shines on the ground outside the rooms: its light is worked out here, once.
export function stonesOf(name: string, stones: Stone[])
{
    const model  = copyOf(name);
    const shapes = stones.map(stone => shaded(solidOf(model, stone.part), stone));
    const mesh   = new Mesh(mergeGeometries(shapes), unlit(solidOf(model, stones[0].part)));

    for (const shape of shapes)
    {
        shape.dispose();
    }

    return mesh;
}

const solidOf = (model: Object3D, part: string) => partOf(model, part) as Solid;

const unlit = ({ material }: Solid) => new MeshBasicMaterial({ map: (material as Finished).map, vertexColors: true });

function shaded({ geometry }: Solid, { place, light }: Stone)
{
    const { position, normal, uv } = geometry.attributes;
    const shape                    = new BufferGeometry();
    shape.setAttribute('position', position.clone());
    shape.setAttribute('normal', normal.clone());
    shape.setAttribute('uv', uv.clone());
    shape.setIndex(geometry.index!.clone());
    shape.applyMatrix4(place);
    shape.setAttribute('color', lightOn(shape, light));

    return shape.deleteAttribute('normal');
}

function lightOn({ attributes: { normal } }: BufferGeometry, light: number)
{
    const facing          = new Vector3();
    const greys: number[] = [];

    for (let i = 0; i < normal.count; i++)
    {
        const grey = light * skyLight(facing.fromBufferAttribute(normal, i));
        greys.push(grey, grey, grey);
    }

    return new Float32BufferAttribute(greys, 3);
}
