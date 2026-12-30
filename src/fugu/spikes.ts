import { type BufferAttribute, type BufferGeometry, Float32BufferAttribute, type Object3D, Vector3 } from 'three';
import { quietly } from '../kit';
import { isMissing, meshesOf } from '../models';

// From the middle of his head: where his skin is, and how far out a spike's tip gets.
const SKIN    = 0.3;
const TIP_OUT = 0.55;
// How much of its thickness a spike keeps at its foot when it's out.
const SLIM = 0.5;
const SAME = 10_000;

type Spike = number[];

// Makes his spikes able to shoot out, and gives back what does it: 0 is resting on his skin, 1 is all the way out.
export function sharpened(spines: Object3D, model: string)
{
    if (isMissing(model))
    {
        return () => undefined;
    }

    const meshes = meshesOf(spines);

    for (const mesh of meshes)
    {
        mesh.geometry = quietly(() => ableToGrow(mesh.geometry));
        mesh.updateMorphTargets();
    }

    return (out: number) =>
    {
        for (const mesh of meshes)
        {
            mesh.morphTargetInfluences![0] = out;
        }
    };
}

function ableToGrow(geometry: BufferGeometry)
{
    const shape = geometry.clone();
    const moves = new Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3);

    for (const spike of spikesIn(shape))
    {
        growInto(moves, shape.attributes.position as BufferAttribute, spike);
    }

    shape.morphAttributes.position = [moves];
    shape.morphTargetsRelative = true;

    return shape;
}

// Its foot stays under the skin, its tip goes out, and it's a straight cone in between.
function growInto(moves: Float32BufferAttribute, position: BufferAttribute, spike: Spike)
{
    const { foot, along, length, thick } = measured(position, spike);
    const under                          = SKIN - foot.length();
    const longer                         = TIP_OUT - foot.length();
    const corner                         = new Vector3();
    const side                           = new Vector3();

    for (const i of spike)
    {
        side.fromBufferAttribute(position, i).sub(foot);
        const up    = side.dot(along);
        const grown = up < under ? up : under + (up - under) * (longer - under) / (length - under);
        side.addScaledVector(along, -up);
        side.setLength(side.length() && thick * SLIM * (1 - grown / longer));
        corner.copy(foot).addScaledVector(along, grown).add(side).sub(side.fromBufferAttribute(position, i));
        moves.setXYZ(i, corner.x, corner.y, corner.z);
    }
}

function measured(position: BufferAttribute, spike: Spike)
{
    const corners = placesOf(position, spike);
    corners.sort((one, other) => one.length() - other.length());
    const lowest = corners[0].length();
    const tip    = corners[corners.length - 1];
    const foot   = new Vector3();
    let feet     = 0;

    for (const corner of corners)
    {
        if (corner.length() < lowest + 1 / SAME)
        {
            foot.add(corner);
            feet++;
        }
    }

    foot.divideScalar(feet);

    return { foot, along: tip.clone().sub(foot).normalize(), length: tip.distanceTo(foot), thick: corners[0].distanceTo(foot) };
}

// Each place once, however many corners meet there.
function placesOf(position: BufferAttribute, spike: Spike)
{
    const places = new Map(spike.map(i => [nameAt(position, i), new Vector3().fromBufferAttribute(position, i)]));

    return [...places.values()];
}

const nameAt = (position: BufferAttribute, i: number) => [position.getX(i), position.getY(i), position.getZ(i)].map(value => Math.round(value * SAME)).join();

// The corners of each spike: those that hang together.
function spikesIn({ attributes: { position }, index }: BufferGeometry)
{
    const groupOf = new Map<string, Spike>();
    const nameOf  = (i: number) => nameAt(position as BufferAttribute, i);

    for (let i = 0; i < position.count; i++)
    {
        const group = groupOf.get(nameOf(i)) ?? [];
        group.push(i);
        groupOf.set(nameOf(i), group);
    }

    for (let i = 0; i < index!.count; i += 3)
    {
        const first = groupOf.get(nameOf(index!.getX(i)))!;

        for (const corner of [index!.getX(i + 1), index!.getX(i + 2)])
        {
            const other = groupOf.get(nameOf(corner))!;

            if (other !== first)
            {
                first.push(...other);
                other.forEach(moved => groupOf.set(nameOf(moved), first));
            }
        }
    }

    return new Set(groupOf.values());
}
