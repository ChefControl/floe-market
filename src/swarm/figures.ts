import { type BufferAttribute, type BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import { CY } from '../cellar';
import { MAX_FANS, OURS } from '../fanPaths';
import { isHigh, onQuality } from '../graphics';
import { dice, quietly } from '../kit';
import { scene } from '../render';
import { KINDS, LOOKS } from './kinds';
import { fanPaint, fanShadow } from './paint';
import { shapeOfFan } from './shape';

const LUCK  = 0xFA45;
const LIMBS = 4;
const HIPS  = 0.3;
const SEAT  = 0.02;
const UP    = new Vector3(0, 1, 0);

// A crowd's kinds are uneven: the most of one kind in 520 fans was 66.
export const ROOM = Math.ceil(MAX_FANS / LOOKS * 2);

export interface Figures {
    drawn:  InstancedMesh<BufferGeometry, Material>;
    limbs:  InstancedBufferAttribute;
    moods:  InstancedBufferAttribute;
    height: number;
}

let figures: Figures[] | null = null;
let shadows                   = true;

export const figuresNow  = () => figures ?? [];
export const castShadows = () => shadows;

export function makeFigures()
{
    figures ??= quietly(() =>
    {
        const shadow = fanShadow();
        const paints = new Map<Material, Material>();

        return KINDS.map(kind =>
        {
            const { shape, material } = shapeOfFan(kind);
            const paint               = paints.get(material) ?? fanPaint(material);
            paints.set(material, paint);

            return figuresOf({ shape, paint, shadow, height: kind.height });
        });
    }, dice(LUCK));
}

function figuresOf({ shape, paint, shadow, height }: { shape: BufferGeometry; paint: Material; shadow: Material; height: number }): Figures
{
    const drawn = new InstancedMesh(shape, paint, ROOM);
    const limbs = new InstancedBufferAttribute(new Float32Array(ROOM * LIMBS), LIMBS);
    limbs.setUsage(DynamicDrawUsage);
    shape.setAttribute('limbs', limbs);
    const moods = new InstancedBufferAttribute(new Float32Array(ROOM), 1);
    moods.setUsage(DynamicDrawUsage);
    shape.setAttribute('mood', moods);
    drawn.instanceMatrix.setUsage(DynamicDrawUsage);
    drawn.setColorAt(0, OURS);
    drawn.count = 0;
    drawn.customDepthMaterial = shadow;
    drawn.castShadow = shadows && isHigh();
    drawn.frustumCulled = false;
    // Only ever in the cellar, so hidden while the player's upstairs (levelCull.ts).
    drawn.userData.below = true;
    scene.add(drawn);

    return { drawn, limbs, moods, height };
}

export function setShadows(on: boolean)
{
    shadows = on;
    updateShadows();
}

function updateShadows()
{
    for (const { drawn } of figuresNow())
    {
        drawn.castShadow = shadows && isHigh();
    }
}

onQuality(updateShadows);

export function clearFigures()
{
    for (const { drawn } of figuresNow())
    {
        drawn.count = 0;
    }
}

// How a fan holds themselves this frame. Filled in again for each, so nothing new is made.
export const pose = { x: 0, y: 0, z: 0, turn: 0, sit: 0, limbs: [0, 0, 0, 0], colour: [0, 0, 0], mood: [0] };

const place    = new Matrix4();
const at       = new Vector3();
const rotation = new Quaternion();
const size     = new Vector3();

export function drawFan(look: number)
{
    const kind = kindWithRoom(look);

    if (!kind)
    {
        return;
    }

    const { drawn, limbs, moods, height } = kind;
    const index                           = drawn.count++;
    // Sat down, the hips come down onto the seat.
    at.set(pose.x, CY + pose.y + (SEAT - HIPS * height) * pose.sit, pose.z);
    rotation.setFromAxisAngle(UP, pose.turn);
    place.compose(at, rotation, size.setScalar(height));

    write(drawn.instanceMatrix, index, place.elements);
    write(limbs, index, pose.limbs);
    write(moods, index, pose.mood);
    write(drawn.instanceColor!, index, pose.colour);
}

function kindWithRoom(look: number)
{
    for (let i = 0; i < LOOKS; i++)
    {
        const kind = figures![(look + i) % LOOKS];

        if (kind.drawn.count < ROOM)
        {
            return kind;
        }
    }

    return null;
}

// Sent to the graphics chip only when something in it is new.
function write(attribute: BufferAttribute, index: number, values: readonly number[])
{
    const { array, itemSize } = attribute;
    const first               = index * itemSize;
    let isNew                 = false;

    for (let i = 0; i < itemSize; i++)
    {
        const value = Math.fround(values[i]);

        if (array[first + i] !== value)
        {
            array[first + i] = value;
            isNew = true;
        }
    }

    if (isNew)
    {
        attribute.needsUpdate = true;
    }
}
