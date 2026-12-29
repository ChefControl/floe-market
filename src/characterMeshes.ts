import { type Bone, Box3, BufferAttribute, BufferGeometry, Color, DetachedBindMode, Matrix3, Matrix4, Mesh, MeshDepthMaterial, Object3D, Skeleton, SkinnedMesh, Sphere, Vector3, type Vector4 } from 'three';
import { peoplePaint } from './models/people';
import { MOODS } from './moods';
import { scene } from './render';
import type { Season } from './season';
import { rng } from './wardrobe';

export const characterMeshesState = {
    get dressed()
    {
        return dressed;
    },
    set dressed(value)
    {
        dressed = value;
    },
};
const IS_LIMB_SECOND_LIMIT = 4;
const INDEX_VERTS_LIMIT    = 65535;
const UPDATE_STEP_COUNT    = 16;
const WHOLE                = 65535;
const DARKEST              = 96;
const LIFT                 = 1.5;
export const SUITS         = [0x22303C, 0x3B3F6B, 0x5A2E3A, 0x2F4A44, 0x4A4F57];
export type Look = 'parka' | 'fancy' | 'chef' | 'farmer' | 'waiter' | 'yakuza' | 'hooligan' | 'sea';
// ---------- seasonal clothes ----------
export const ALL: Season[] = ['winter', 'spring', 'summer', 'fall'];
let dressed                = 0;

export function shade(color2: number, factor: number)
{
    const ch = (scale2: number) => Math.min(255, Math.round(((color2 >> scale2) & 255) * factor));

    return ch(16) << 16 | ch(8) << 8 | ch(0);
}

// The picture darkens the folds, so a colour that's nearly black starts a little lighter.
export function lifted(color: number)
{
    const brightest = Math.max(color >> 16, (color >> 8) & 255, color & 255);

    return brightest > 0 && brightest < DARKEST ? shade(color, Math.min(LIFT, DARKEST / brightest)) : color;
}

export const NOT_SUMMER: Season[] = ['winter', 'spring', 'fall'];

export interface Piece {
    part:    string;
    geo:     BufferGeometry;
    c:       number;
    o:       Object3D;
    seasons: Season[];

    bone: number;
}
export const BODY  = 0;
export const TOQUE = 5;
export const PUFF  = 6;
export const TIED  = 7;
// Every face someone can pull hangs from a bone of its own, and only one of them shows.
export const FACE   = 8;
export const BONES  = FACE + 1 + MOODS.length;
export const inMood = (second: number) => second > FACE;
export const isLimb = (second: number) => second >= 1 && second <= IS_LIMB_SECOND_LIMIT;
export const slight = (second: number) => isLimb(second) || second === TOQUE;
export const casts  = (point: Piece) => isLimb(point.bone) || point.o.castShadow;
const dice          = rng(0x5EED);

export function lend()
{
    const luck = Math.random;
    Math.random = dice;

    return luck;
}

export function quietly<Item>(callback: () => Item): Item
{
    const luck = lend();

    try
    {
        return callback();
    }
    finally
    {
        Math.random = luck;
    }
}

const bakes          = new Map<string, BufferGeometry>();
export const NOTHING = new BufferGeometry();

export function baked({ pieces, skin = false, lift }: { pieces: Piece[]; skin?: boolean; lift?: (point: Piece) => Object3D | undefined })
{
    if (!pieces.length)
    {
        return NOTHING;
    }

    const at = pieces.map(point =>
    {
        point.o.updateMatrix();
        const on = lift?.(point);

        if (!on)
        {
            return point.o.matrix;
        }

        on.updateMatrix();

        return new Matrix4().multiplyMatrices(on.matrix, point.o.matrix);
    });
    const key     = (skin ? 'J' : '') + pieces.map((point, i) => `${skin ? `${point.bone},${+point.o.castShadow},` : ''}${point.geo.id},${point.c},${at[i].elements.join()}`).join(';');
    let geometry2 = bakes.get(key);

    if (!geometry2)
    {
        geometry2 = merge(pieces, at, skin);
        bakes.set(key, geometry2);
    }

    return geometry2;
}

const vector = new Vector3();
const nm     = new Matrix3();
const tint   = new Color();

function merge(pieces: Piece[], ats: Matrix4[], skin: boolean)
{
    let verts = 0;
    let idx   = 0;

    for (const point of pieces)
    {
        verts += point.geo.attributes.position.count;
        idx += point.geo.index!.count;
    }

    const pos                         = new Float32Array(verts * 3);
    const nor                         = new Int8Array(verts * 3);
    const col                         = new Uint8Array(verts * 3);
    const map                         = new Uint16Array(verts * 2);
    const index                       = verts > INDEX_VERTS_LIMIT ? new Uint32Array(idx) : new Uint16Array(idx);
    const bone                        = skin ? new Uint8Array(verts * 4) : null;
    const weight                      = skin ? new Uint8Array(verts * 4) : null;
    const boxes: (Box3 | undefined)[] = [];
    let at                            = 0;
    let ia                            = 0;

    return finishClothes();

    function finishClothes()
    {
        applyPiece2();

        const geometry2 = new BufferGeometry();
        geometry2.setAttribute('position', new BufferAttribute(pos, 3));
        geometry2.setAttribute('normal', new BufferAttribute(nor, 3, true));
        geometry2.setAttribute('color', new BufferAttribute(col, 3, true));
        geometry2.setAttribute('uv', new BufferAttribute(map, 2, true));

        if (bone)
        {
            geometry2.setAttribute('skinIndex', new BufferAttribute(bone, 4));
            geometry2.setAttribute('skinWeight', new BufferAttribute(weight!, 4, true));
            geometry2.userData.boxes = boxes;
        }

        geometry2.setIndex(new BufferAttribute(index, 1));

        return geometry2;

        function applyPiece2()
        {
            for (const [j, piece2] of pieces.entries())
            {
                const position2       = piece2.geo.attributes.position;
                const normal2         = piece2.geo.attributes.normal;
                const picture         = piece2.geo.attributes.uv;
                const bufferAttribute = piece2.geo.index!;
                const matrix2         = ats[j];
                nm.getNormalMatrix(matrix2);
                const box = skin ? (boxes[piece2.bone] ??= new Box3()) : null;
                tint.setHex(piece2.c);
                const radius2 = Math.round(tint.r * 255);
                const gr      = Math.round(tint.g * 255);
                const second  = Math.round(tint.b * 255);

                const applyBase = () =>
                {
                    for (let i = 0; i < position2.count; i++, at++)
                    {
                        vector.fromBufferAttribute(position2, i).applyMatrix4(matrix2);
                        pos[at * 3] = vector.x;
                        pos[at * 3 + 1] = vector.y;
                        pos[at * 3 + 2] = vector.z;
                        box?.expandByPoint(vector);
                        vector.fromBufferAttribute(normal2, i).applyMatrix3(nm).normalize();
                        nor[at * 3] = Math.round(vector.x * 127);
                        nor[at * 3 + 1] = Math.round(vector.y * 127);
                        nor[at * 3 + 2] = Math.round(vector.z * 127);
                        col[at * 3] = radius2;
                        col[at * 3 + 1] = gr;
                        col[at * 3 + 2] = second;

                        if (bone)
                        {
                            bone[at * 4] = piece2.bone;
                            weight![at * 4] = 255;
                        }
                    }

                    const base = at - position2.count;

                    for (let index2 = 0; index2 < bufferAttribute.count; index2++)
                    {
                        index[ia++] = bufferAttribute.getX(index2) + base;
                    }
                };

                putPicture({ map, picture, at });
                applyBase();
            }
        }
    }
}

function putPicture({ map, picture, at }: { map: Uint16Array; picture: BufferGeometry['attributes'][string]; at: number })
{
    for (let i = 0; i < picture.count; i++)
    {
        map[(at + i) * 2] = Math.round(picture.getX(i) * WHOLE);
        map[(at + i) * 2 + 1] = Math.round(picture.getY(i) * WHOLE);
    }
}

const SWEEP = 5;
let sweepT  = SWEEP;

export function updBakes(dt: number)
{
    if ((sweepT -= dt) > 0)
    {
        return;
    }

    sweepT = SWEEP;
    const worn = new Set<BufferGeometry>();
    const here = new Set<Skeleton>();
    scene.traverse(object =>
    {
        if (!(object instanceof Mesh))
        {
            return;
        }

        worn.add((object as Mesh).geometry);

        if (object instanceof Jointed)
        {
            here.add(object.skeleton);
        }
    });

    for (const [key2, geometry2] of bakes)
    {
        if (!worn.has(geometry2))
        {
            geometry2.dispose();
            bakes.delete(key2);
        }
    }

    // (and the graphics chip's copy of where the arms and legs of anyone gone are: sent again if they come back)
    for (const j of drawn)
    {
        if (!here.has(j))
        {
            j.boneTexture?.dispose();
            drawn.delete(j);
        }
    }
}

export const bakesKept = () => bakes.size;
// Those drawn as one (Jointed) since the last sweep, whose bones the graphics chip holds.
const drawn          = new Set<Joints>();
const depthOfJointed = quietly(() => new MeshDepthMaterial());
const ONE            = new Matrix4();
const boneAt         = new Matrix4();
class Joints extends Skeleton
{
    constructor(private readonly at: (Object3D | undefined)[])
    {
        super(new Array<Bone>(BONES));
        this.computeBoneTexture();

        for (let i = 0; i < BONES; i++)
        {
            ONE.toArray(this.boneMatrices!, i * 16);
        }
    }
    override update()
    {
        const values = this.boneMatrices!;
        let moved    = false;

        for (let i = 1; i < BONES; i++)
        {
            const object = this.at[i];

            if (!object)
            {
                continue;
            }

            const elements2 = object.matrix.elements;

            { let index2 = 0;

                for (let  index3 = i * 16; index2 < UPDATE_STEP_COUNT; index2++, index3++)
                {
                    const x = Math.fround(elements2[index2]);

                    if (values[index3] !== x)
                    {
                        values[index3] = x;
                        moved = true;
                    }
                }
            }
        }

        if (moved)
        {
            this.boneTexture!.needsUpdate = true;
        }

        drawn.add(this);
    }
}

export class Jointed extends SkinnedMesh
{
    limbShadows = true;
    private readonly box = new Box3();
    constructor(private readonly at: (Object3D | undefined)[])
    {
        super(NOTHING, peoplePaint);
        this.bindMode = DetachedBindMode;
        this.skeleton = new Joints(at);
        this.castShadow = this.receiveShadow = true;

        this.customDepthMaterial = depthOfJointed;
        // (round all they could reach: their arms up, the tallest toque)
        this.boundingSphere = new Sphere(new Vector3(0, 1, 0), 1.4);
        // placed as anything else is (render.ts place): its bind matrices never change, so it needn't invert one each frame
        this.updateMatrixWorld = Object3D.prototype.updateMatrixWorld;

        this.onBeforeShadow = (...[_r, _s, _c, _l, geometry2]) =>
        {
            geometry2.setDrawRange(Number(this.limbShadows ? geometry2.userData.casts : geometry2.userData.bodyCasts), Infinity);
        };

        this.onAfterShadow = (...[_r, _s, _c, _l, geometry2]) =>
        {
            geometry2.setDrawRange(0, Infinity);
        };
    }

    override applyBoneTransform(index: number, target: Vector3): Vector3;
    override applyBoneTransform(index: number, target: Vector4): Vector4;
    override applyBoneTransform(index: number, target: Vector3 | Vector4)
    {
        const second = this.geometry.attributes.skinIndex.getX(index);

        if (second)
        {
            (target as Vector3).applyMatrix4(boneAt.fromArray(this.skeleton.boneMatrices!, second * 16));
        }

        return target;
    }

    boxWhereStands()
    {
        const boxes = this.geometry.userData.boxes as (Box3 | undefined)[] | undefined;
        this.box.makeEmpty();
        boxes?.forEach((bounds, i) =>
        {
            if (!bounds)
            {
                return;
            }

            const on = i ? this.at[i] : undefined;
            part.copy(bounds);

            if (on)
            {
                part.applyMatrix4(boneAt.compose(on.position, on.quaternion, on.scale));
            }

            this.box.union(part);
        });

        return this.box;
    }
}
const part = new Box3();
// (its box is worked out from where its bones are each time it's asked for: three.js keeps the first it's worked out)
Object.defineProperty(Jointed.prototype, 'boundingBox', { get(this: Jointed)
{
    return this.boxWhereStands();
}, set()
{} });
export const indices = (pieces: Piece[]) => pieces.reduce((total, point) => total + point.geo.index!.count, 0);
