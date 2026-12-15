import { type Bone, Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DetachedBindMode, Matrix3, Matrix4, Mesh, MeshDepthMaterial, Object3D, Skeleton, SkinnedMesh, Sphere, SphereGeometry, TorusGeometry, Vector3, type Vector4 } from 'three';
import { painted, scene } from './render';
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
    get coarsening()
    {
        return coarsening;
    },
    set coarsening(value)
    {
        coarsening = value;
    },
};
const IS_LIMB_SECOND_LIMIT               = 4;
const INDEX_VERTS_LIMIT                  = 65535;
const UPDATE_STEP_COUNT                  = 16;
export const MOVE_ENT_DISTANCE_THRESHOLD = 0.06;
export const PARKAS                      = [0xF2B33D, 0x7A6FF0, 0x3FA37C, 0xE85D75, 0x5B8DEF, 0xF08A4B, 0x9B5DE5, 0x2EC4B6];
export const SUITS                       = [0x22303C, 0x3B3F6B, 0x5A2E3A, 0x2F4A44, 0x4A4F57];
export type Look = 'parka' | 'fancy' | 'chef' | 'farmer' | 'waiter' | 'yakuza' | 'hooligan';
// ---------- seasonal clothes ----------
export const ALL: Season[] = ['winter', 'spring', 'summer', 'fall'];
let dressed                = 0;
export const hairGeo       = new SphereGeometry(0.216, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.46);
export const capGeo        = new SphereGeometry(0.217, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.4);
export const beanieGeo     = new SphereGeometry(0.222, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.44);
export const cuffGeo       = new TorusGeometry(0.205, 0.04, 6, 18);
export const brimGeo       = new BoxGeometry(0.2, 0.016, 0.11);
export const lensGeo       = new BoxGeometry(0.085, 0.05, 0.02);
export const scarfGeo      = new TorusGeometry(0.19, 0.065, 6, 14);
// Low graphics (graphics.ts): bare forearms and shins in summer, as blocks over the arm and leg.
export const forearmBoxGeo = new BoxGeometry(0.106, 0.17, 0.126);
export const shinBoxGeo    = new BoxGeometry(0.136, 0.125, 0.156);
export const headbandGeo   = new TorusGeometry(0.195, 0.022, 6, 18);
// The crowd's hair, hats and the like (wardrobe.ts). The head is a 0.2 sphere at (0, 1.03, 0.05); +z is the face.
export const curlsGeo       = new SphereGeometry(0.245, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
export const bobGeo         = new SphereGeometry(0.226, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
export const fringeGeo      = new SphereGeometry(0.212, 14, 6, Math.PI / 2 + 1, Math.PI * 2 - 2, Math.PI * 0.42, Math.PI * 0.18);
export const beardGeo       = new SphereGeometry(0.209, 14, 8, Math.PI / 2 - 1.3, 2.6, Math.PI * 0.52, Math.PI * 0.32);
export const rimGeo         = new TorusGeometry(0.036, 0.008, 4, 12);
export const aliceGeo       = new TorusGeometry(0.224, 0.018, 6, 16, Math.PI);
export const domeGeo        = new SphereGeometry(0.2, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
export const skirtGeo       = new CylinderGeometry(0.29, 0.37, 0.28, 14);
export const pearlsGeo      = new TorusGeometry(0.2, 0.02, 6, 20);
export const furGeo         = new TorusGeometry(0.212, 0.05, 6, 18);
export const INK            = 0x1B2733;
export const INSIDE         = 0x5A1E24;
export const archGeo        = new TorusGeometry(1, 0.3, 4, 12, Math.PI);
export const halfDiscGeo    = new CylinderGeometry(1, 1, 1, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2);
const tube                  = (top: number, bottom: number, height2: number) => new CylinderGeometry(top, bottom, height2, 8, 1, true);
export const sleeveGeo      = tube(0.06, 0.052, 0.3);
export const shortSleeveGeo = tube(0.068, 0.064, 0.12);
export const bareArmGeo     = tube(0.043, 0.039, 0.27);
export const trouserGeo     = tube(0.066, 0.057, 0.27);
export const shinGeo        = tube(0.062, 0.057, 0.13);
export const ballGeo        = new SphereGeometry(1, 7, 5);
export const dotGeo         = new SphereGeometry(1, 6, 4);
export const shoeGeo        = new SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2);
export const bootGeo        = tube(0.068, 0.064, 0.11);
export const bootCuffGeo    = new TorusGeometry(0.068, 0.02, 5, 10);
export const shoulderGeo    = new SphereGeometry(0.22, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2);
// Rings round the body (its hem, a sash): the same ten sides as the body, so they sit flat on it.
export const ringGeo = new CylinderGeometry(1, 1, 1, 10, 1, true);
export const SLOPE   = Math.atan2(0.08, 0.6);
export const DENIM   = 0x3D5A80;

export function bodyZ(x: number, y: number, slim = 1)
{
    const radius2 = (0.3 - (y - 0.3) * 0.08 / 0.6) * slim;
    const seg     = Math.PI / 5;
    const angle   = Math.asin(Math.max(-1, Math.min(1, x / radius2)));
    const off     = ((angle % seg) + seg) % seg - seg / 2;

    return radius2 * Math.cos(seg / 2) / Math.cos(off) * Math.cos(angle);
}

export function shade(color2: number, factor: number)
{
    const ch = (scale2: number) => Math.min(255, Math.round(((color2 >> scale2) & 255) * factor));

    return ch(16) << 16 | ch(8) << 8 | ch(0);
}

export function mix(color2: number, to: number, factor: number)
{
    const ch = (scale2: number) => Math.round(((color2 >> scale2) & 255) * (1 - factor) + ((to >> scale2) & 255) * factor);

    return ch(16) << 16 | ch(8) << 8 | ch(0);
}

export const NOT_SUMMER: Season[] = ['winter', 'spring', 'fall'];

export const LIMBS = {
    sleeve:      sleeveGeo, shortSleeve: shortSleeveGeo, bareArm:     bareArmGeo, trouser:     trouserGeo, shin:        shinGeo,
    hand:        ballGeo, shoe:        shoeGeo, boot:        bootGeo,
};

export interface Piece {
    geo:      BufferGeometry;
    c:        number;
    o:        Object3D;
    // Clothes, hair and the like: worn in these seasons only, and not under a disguise.
    seasons?: Season[];

    bone: number;
}
export const BODY   = 0;
export const TOQUE  = 5;
export const PUFF   = 6;
export const TIED   = 7;
export const BONES  = 8;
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

export const bakes   = new Map<string, BufferGeometry>();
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
    const index                       = verts > INDEX_VERTS_LIMIT ? new Uint32Array(idx) : new Uint16Array(idx);
    const bone                        = skin ? new Uint8Array(verts * 4) : null;
    const weight                      = skin ? new Uint8Array(verts * 4) : null;
    const boxes: (Box3 | undefined)[] = [];
    let at                            = 0;
    let ia                            = 0;

    return finishApplyPiece2();

    function finishApplyPiece2()
    {
        applyPiece2();

        function applyPiece2()
        {
            for (const [j, piece2] of pieces.entries())
            {
                const position2       = piece2.geo.attributes.position;
                const normal2         = piece2.geo.attributes.normal;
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

                applyBase();
            }
        }

        const geometry2 = new BufferGeometry();
        geometry2.setAttribute('position', new BufferAttribute(pos, 3));
        geometry2.setAttribute('normal', new BufferAttribute(nor, 3, true));
        geometry2.setAttribute('color', new BufferAttribute(col, 3, true));

        if (bone)
        {
            geometry2.setAttribute('skinIndex', new BufferAttribute(bone, 4));
            geometry2.setAttribute('skinWeight', new BufferAttribute(weight!, 4, true));
            geometry2.userData.boxes = boxes;
        }

        geometry2.setIndex(new BufferAttribute(index, 1));

        return geometry2;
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
        super(NOTHING, painted);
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
export const BAND      = new TorusGeometry(0.24, 0.035, 6, 18);
export const indices   = (pieces: Piece[]) => pieces.reduce((total, point) => total + point.geo.index!.count, 0);
export const SUIT_LEGS = 0x1E1F26;
export const STRIPE    = 0xEDEAE2;
let coarsening         = false;
export const coarser   = new Map<BufferGeometry, BufferGeometry>();
