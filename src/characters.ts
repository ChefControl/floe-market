import {
    type Bone, Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DetachedBindMode, Group, Matrix3, Matrix4, Mesh,
    MeshDepthMaterial, MeshLambertMaterial, Object3D, Skeleton, SkinnedMesh, Sphere, SphereGeometry, TorusGeometry, Vector3, type Vector4,
} from 'three';
import { highBuilt, isHigh, onQuality } from './graphics';
import { pack, type Piece as KitPiece } from './kit';
import { detailMarked, sledParts, sledQuietly } from './propsMachines';
import { G, mat, mesh, painted, scene } from './render';
import { current, onSeason, type Season } from './season';
import type { XZ } from './util';
import { KNITS, plain, rng, type Style } from './wardrobe';

const IS_LIMB_SECOND_LIMIT        = 4;
const INDEX_VERTS_LIMIT           = 65535;
const UPDATE_STEP_COUNT           = 16;
const MOVE_ENT_DISTANCE_THRESHOLD = 0.06;

export const PARKAS = [0xF2B33D, 0x7A6FF0, 0x3FA37C, 0xE85D75, 0x5B8DEF, 0xF08A4B, 0x9B5DE5, 0x2EC4B6];

export const SUITS = [0x22303C, 0x3B3F6B, 0x5A2E3A, 0x2F4A44, 0x4A4F57];

export type Look = 'parka' | 'fancy' | 'chef' | 'farmer' | 'waiter' | 'yakuza' | 'hooligan';

// ---------- seasonal clothes ----------
const ALL: Season[] = ['winter', 'spring', 'summer', 'fall'];
let dressed         = 0;
const hairGeo       = new SphereGeometry(0.216, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.46);
const capGeo        = new SphereGeometry(0.217, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.4);
const beanieGeo     = new SphereGeometry(0.222, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.44);
const cuffGeo       = new TorusGeometry(0.205, 0.04, 6, 18);
const brimGeo       = new BoxGeometry(0.2, 0.016, 0.11);
const lensGeo       = new BoxGeometry(0.085, 0.05, 0.02);
const scarfGeo      = new TorusGeometry(0.19, 0.065, 6, 14);
// Low graphics (graphics.ts): bare forearms and shins in summer, as blocks over the arm and leg.
const forearmBoxGeo = new BoxGeometry(0.106, 0.17, 0.126);
const shinBoxGeo    = new BoxGeometry(0.136, 0.125, 0.156);
const headbandGeo   = new TorusGeometry(0.195, 0.022, 6, 18);
// The crowd's hair, hats and the like (wardrobe.ts). The head is a 0.2 sphere at (0, 1.03, 0.05); +z is the face.
const curlsGeo = new SphereGeometry(0.245, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
const bobGeo   = new SphereGeometry(0.226, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);

const fringeGeo = new SphereGeometry(0.212, 14, 6, Math.PI / 2 + 1, Math.PI * 2 - 2, Math.PI * 0.42, Math.PI * 0.18);
const beardGeo  = new SphereGeometry(0.209, 14, 8, Math.PI / 2 - 1.3, 2.6, Math.PI * 0.52, Math.PI * 0.32);
const rimGeo    = new TorusGeometry(0.036, 0.008, 4, 12);

const aliceGeo  = new TorusGeometry(0.224, 0.018, 6, 16, Math.PI);
const domeGeo   = new SphereGeometry(0.2, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
const skirtGeo  = new CylinderGeometry(0.29, 0.37, 0.28, 14);
const pearlsGeo = new TorusGeometry(0.2, 0.02, 6, 20);

const furGeo = new TorusGeometry(0.212, 0.05, 6, 18);

const INK         = 0x1B2733;
const  INSIDE     = 0x5A1E24;
const archGeo     = new TorusGeometry(1, 0.3, 4, 12, Math.PI);
const halfDiscGeo = new CylinderGeometry(1, 1, 1, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2);

const tube           = (top: number, bottom: number, height2: number) => new CylinderGeometry(top, bottom, height2, 8, 1, true);
const sleeveGeo      = tube(0.06, 0.052, 0.3);
const shortSleeveGeo = tube(0.068, 0.064, 0.12);
const bareArmGeo     = tube(0.043, 0.039, 0.27);
const trouserGeo     = tube(0.066, 0.057, 0.27);

const shinGeo = tube(0.062, 0.057, 0.13);

const ballGeo = new SphereGeometry(1, 7, 5);

const dotGeo = new SphereGeometry(1, 6, 4);

const shoeGeo     = new SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2);
const bootGeo     = tube(0.068, 0.064, 0.11);
const bootCuffGeo = new TorusGeometry(0.068, 0.02, 5, 10);

const shoulderGeo = new SphereGeometry(0.22, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2);
// Rings round the body (its hem, a sash): the same ten sides as the body, so they sit flat on it.
const ringGeo = new CylinderGeometry(1, 1, 1, 10, 1, true);

const SLOPE = Math.atan2(0.08, 0.6);
const DENIM = 0x3D5A80;

function bodyZ(x: number, y: number, slim = 1)
{
    const radius2 = (0.3 - (y - 0.3) * 0.08 / 0.6) * slim;
    const  seg    = Math.PI / 5;
    const angle   = Math.asin(Math.max(-1, Math.min(1, x / radius2)));
    const off     = ((angle % seg) + seg) % seg - seg / 2;

    return radius2 * Math.cos(seg / 2) / Math.cos(off) * Math.cos(angle);
}

export function shade(color2: number, factor: number)
{
    const ch = (scale2: number) => Math.min(255, Math.round(((color2 >> scale2) & 255) * factor));

    return ch(16) << 16 | ch(8) << 8 | ch(0);
}

function mix(color2: number, to: number, factor: number)
{
    const ch = (scale2: number) => Math.round(((color2 >> scale2) & 255) * (1 - factor) + ((to >> scale2) & 255) * factor);

    return ch(16) << 16 | ch(8) << 8 | ch(0);
}

const NOT_SUMMER: Season[] = ['winter', 'spring', 'fall'];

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

const BODY   = 0;
const  TOQUE = 5;
const  PUFF  = 6;
const  TIED  = 7;
const  BONES = 8;
const isLimb = (second: number) => second >= 1 && second <= IS_LIMB_SECOND_LIMIT;

const slight = (second: number) => isLimb(second) || second === TOQUE;

const casts = (point: Piece) => isLimb(point.bone) || point.o.castShadow;

const dice = rng(0x5EED);

function lend()
{
    const luck = Math.random;
    Math.random = dice;

    return luck;
}

function quietly<Item>(callback: () => Item): Item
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

const bakes   = new Map<string, BufferGeometry>();
const NOTHING = new BufferGeometry();

function baked({ pieces, skin = false, lift }: { pieces: Piece[]; skin?: boolean; lift?: (point: Piece) => Object3D | undefined })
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
const  nm    = new Matrix3();
const  tint  = new Color();

function merge(pieces: Piece[], ats: Matrix4[], skin: boolean)
{
    let verts = 0;
    let  idx  = 0;

    for (const point of pieces)
    {
        verts += point.geo.attributes.position.count;
        idx += point.geo.index!.count;
    }

    const pos                         = new Float32Array(verts * 3);
    const  nor                        = new Int8Array(verts * 3);
    const  col                        = new Uint8Array(verts * 3);
    const index                       = verts > INDEX_VERTS_LIMIT ? new Uint32Array(idx) : new Uint16Array(idx);
    const bone                        = skin ? new Uint8Array(verts * 4) : null;
    const  weight                     = skin ? new Uint8Array(verts * 4) : null;
    const boxes: (Box3 | undefined)[] = [];
    let at                            = 0;
    let  ia                           = 0;

    return finishApplyPiece2();

function finishApplyPiece2()
{
applyPiece2();

function applyPiece2()
{
for (const [j, piece2] of pieces.entries())
    {
        const position2        = piece2.geo.attributes.position;
        const  normal2         = piece2.geo.attributes.normal;
        const  bufferAttribute = piece2.geo.index!;
        const  matrix2         = ats[j];
        nm.getNormalMatrix(matrix2);
        const box = skin ? (boxes[piece2.bone] ??= new Box3()) : null;
        tint.setHex(piece2.c);
        const radius2 = Math.round(tint.r * 255);
        const  gr     = Math.round(tint.g * 255);
        const  second = Math.round(tint.b * 255);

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
    const worn  = new Set<BufferGeometry>();
    const  here = new Set<Skeleton>();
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
const drawn = new Set<Joints>();

const depthOfJointed = quietly(() => new MeshDepthMaterial());
const ONE            = new Matrix4();
const  boneAt        = new Matrix4();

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

class Jointed extends SkinnedMesh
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

export class Person extends Group
{

    readonly body = new Group();
    readonly legs: Group[] = [];
    readonly arms: Group[] = [];
    phase = 0;
    // Seconds of breathing, from somewhere different for each of them, so a queue doesn't breathe as one.
    breath:        number;

    still = false;

    toqueLevel = 0;
    // A headband, once one's been tied on: what it hangs from (popped in, looks.ts), and its colour while it's on.
    band?:             Group;
    private bandColor: number | null = null;
    // The toque's band and puff on High, when it's pleated (pleat()).
    pleats?:   [BufferGeometry, BufferGeometry];

    private extras: Mesh[] = [];

    disguised = false;

    season: Season | null = null;

    private pieces:     Piece[] = [];
    private limbPieces: Piece[][] = [[], [], [], []];

    readonly bones: (Object3D | undefined)[] = [];
    // Everything they wear in one mesh, while they move;
    private joint!:         Jointed;
    // and while they stand still for good, the body's two meshes and the arms' and legs' (the first thing on each pivot).
    private shell = mesh({ geo: NOTHING, material: painted, x: 0, y: 0, z: 0, cast: true });
    private trim = mesh({ geo: NOTHING, material: painted });
    private limbs:          Mesh[] = [];

    style: Style;

    color: number;

    private readonly wardrobeIndex: number;

    private mixed: boolean;

    high = true;

    constructor(color: number, readonly look: Look = 'parka', style?: Style)
    {
    // (the fields' meshes are made as super() returns, so the dice go in first)
        const luck = lend();
        super();

        try
        {
            this.wardrobeIndex = dressed++;
            this.userData.noBatch = true; // always on the move (batch.ts)
            this.color = color;
            this.style = style ?? plain(this.wardrobeIndex);
            this.mixed = !!style;
            this.breath = this.wardrobeIndex * 1.37;
            this.add(this.body);

            const addBody = () =>
{
for (const scale2 of [-1, 1])
            {
                const group = new Group();
                group.position.set(scale2 * 0.1, 0.3, 0);
                this.body.add(group);
                this.legs.push(group);
                const first = new Group();
                first.position.set(scale2 * this.armSpread, 0.82, 0.02);
                this.body.add(first);
                this.arms.push(first);
            }

            for (const left of [...this.arms, ...this.legs])
            {
                const mesh2 = mesh({ geo: NOTHING, material: painted, x: 0, y: 0, z: 0, cast: true });
                left.add(mesh2);
                this.limbs.push(mesh2);
            }
};
addBody();

            this.bones.push(this.body, ...this.arms, ...this.legs);
            this.bones.length = BONES;
            this.joint = new Jointed(this.bones);
            this.body.add(this.shell, this.trim, this.joint);
            this.dress();
        }
        finally
        {
            Math.random = luck;
        }
    }

    standStill()
    {
        this.still = true;
        delete this.userData.noBatch;
        this.wear();

        return this;
    }

    get limbShadows()
    {
        return this.joint.limbShadows;
    }
    set limbShadows(on: boolean)
    {
        this.joint.limbShadows = on;
    }

    get armSpread()
    {
        return this.style.woman ? 0.28 : 0.3;
    }

    restyle(color: number, style: Style)
    {
        this.color = color;
        this.style = style;
        this.mixed = true;

        // the singer's look sets the arms itself, and puts them back from armSpread
        if (!this.disguised)
        {
            this.arms.forEach(group =>
            {
                group.position.x = Math.sign(group.position.x) * this.armSpread;
            });
        }

        this.redress();
    }

    redress()
    {
        this.pieces = [];
        this.limbPieces = [[], [], [], []];
        quietly(() => this.dress());
    }

    get upToDate()
    {
        return this.high === isHigh();
    }

    private dress()
    {
        const { look, wardrobeIndex, color } = this;
        const  st                            = this.style;
        // women are a little slimmer
        const slim = st.woman ? 0.9 : 1;
        const high = this.high = isHigh();
        const body = this.piece({ geo: G.body, color, x: 0, y: 0.6, z: 0, cast: true });
        body.scale.set(slim, 1, slim);
        body.userData.own = true;
        this.piece({ geo: G.head, color: st.skin, x: 0, y: 1.03, z: 0.05 }).userData.own = true;

        const placePiece3 = () =>
{
if (high)
        {
            limbsFor(this, st, color);
            const shoulders = this.piece({ geo: shoulderGeo, color, x: 0, y: 0.9, z: 0, cast: true });
            shoulders.scale.set(slim, 0.42, slim);
            shoulders.userData.own = true;

            // ears, and a nose a shade darker than the face
            for (const scale2 of [-1, 1])
            {
                const ear = this.piece({ geo: dotGeo, color: st.skin, x: scale2 * 0.197, y: 1.02, z: 0.045 });
                ear.scale.set(0.032, 0.048, 0.038);
                ear.userData.own = true;
            }

            const nose = this.piece({ geo: dotGeo, color: shade(st.skin, 0.93), x: 0, y: 1.008, z: 0.247 });
            nose.scale.set(0.03, 0.026, 0.026);
            nose.userData.own = true;
        }
        else
        {
            // Low: blocks for arms and legs, in the shirt's colour and the trousers'
            for (const first of this.arms)
            {
                this.piece({ geo: G.arm, color, x: 0, y: -0.15, z: 0, cast: true, on: first });
            }

            for (const left of this.legs)
            {
                this.piece({ geo: G.leg, color: look === 'yakuza' ? SUIT_LEGS : st.legs, x: 0, y: -0.15, z: 0, cast: true, on: left });
            }
        }
};
placePiece3();

        face(this, st);

        const placeFancy = () =>
{
if (look === 'fancy')
        {
            dressUp(this, { st, color, hair: this.mixed });
        }

        if (look === 'waiter')
        {
            serverClothes(this);
        }

        if (look === 'chef')
        {
            chefWhites(this);
        }

        if (look === 'farmer')
        {
            this.piece({ geo: G.cone, color: 0xE3C26B, x: 0, y: 1.27, z: 0.03, cast: true }).scale.set(0.36, 0.17, 0.36);

            if (high)
            {
                overalls(this);
            }
        }

        if (look === 'parka')
        {
            everyday(this, st, color);
        }

        if (look === 'yakuza')
        {
            yakuza(this, st);
        }

        if (look === 'hooligan')
        {
            hooligan(this, st, color);
        }

        if (this.mixed)
        {
            features(this, { st, shades: look === 'parka' && st.summer === 'shades', dark: look === 'yakuza' && st.summer !== 'sunhat' });
        }

        // a scarf for the cold, over the suit or the farmer's shirt
        if (look === 'fancy' || look === 'farmer')
        {
            scarf(this, ['winter', 'fall'], look === 'fancy' ? 0xF4EBDD : KNITS[wardrobeIndex % KNITS.length]);
        }
};
placeFancy();

        if (this.bandColor !== null)
        {
            this.tied(this.bandColor);
        }

        for (const extra of this.extras)
        {
            this.pieces.push({ geo: extra.geometry, c: (extra.material as MeshLambertMaterial).color.getHex(), o: extra, bone: BODY });
        }

        this.scale.setScalar(st.height);
        this.wear();
    }

    piece({ geo, color: color2, x, y, z, cast = false, on = this, seasons }: { geo: BufferGeometry; color: number; x: number; y: number; z: number; cast?: boolean; on?: Object3D; seasons?: Season[] })
    {
        const object = new Object3D();
        object.position.set(x, y, z);
        object.castShadow = cast;
        const bone = Math.max(BODY, this.bones.indexOf(on));
        (isLimb(bone) ? this.limbPieces[bone - 1] : this.pieces).push({ geo: coarsening ? coarse(geo) : geo, c: color2, o: object, seasons, bone });

        return object;
    }

    // A piece of clothing (which casts a shadow) worn in `seasons` only, on `parent` (the body, an arm or a leg).
    part({ seasons, geo, color: color2, x, y, z, parent = this }: { seasons: Season[]; geo: BufferGeometry; color: number; x: number; y: number; z: number; parent?: Object3D })
    {
        return this.piece({ geo, color: color2, x, y, z, cast: true, on: parent, seasons });
    }

    hairdo(st: Style, top: Season[], hang: Season[])
    {
        const hair2 = st.hair;

        if (st.cut === 'bald')
        {
            this.part({ seasons: top, geo: fringeGeo, color: hair2, x: 0, y: 1.03, z: 0.05 });

            return;
        }

        if (st.cut === 'curly')
        {
            this.part({ seasons: top, geo: curlsGeo, color: hair2, x: 0, y: 1.04, z: 0.04 }).rotation.x = -0.3;

            return;
        }

        if (st.cut === 'bob')
        {
            this.part({ seasons: top, geo: bobGeo, color: hair2, x: 0, y: 1.03, z: 0.04 }).rotation.x = -0.6;

            return;
        }

        this.part({ seasons: top, geo: hairGeo, color: hair2, x: 0, y: 1.03, z: 0.05 }).rotation.x = -0.35;

        if (st.cut === 'quiff')
        {
            const object = this.part({ seasons: top, geo: G.sphere, color: hair2, x: 0.03, y: 1.215, z: 0.15 });
            object.scale.set(0.12, 0.055, 0.09);
            object.rotation.z = -0.2;
        }

        const placePart = () =>
{
if (st.cut === 'bun')
        {
            this.part({ seasons: top, geo: G.sphere, color: hair2, x: 0, y: 1.2, z: -0.12 }).scale.setScalar(0.085);
        }

        if (st.cut === 'long')
        {
            const left = this.part({ seasons: hang, geo: G.sphere, color: hair2, x: 0, y: 0.93, z: -0.09 });
            left.scale.set(0.215, 0.21, 0.12);
            left.rotation.x = 0.15;
        }

        if (st.cut === 'ponytail')
        {
            const object2 = this.part({ seasons: hang, geo: G.sphere, color: hair2, x: 0, y: 0.94, z: -0.2 });
            object2.scale.set(0.06, 0.15, 0.06);
            object2.rotation.x = 0.4;
            this.part({ seasons: hang, geo: G.sphere, color: hair2, x: 0, y: 1.07, z: -0.17 }).scale.setScalar(0.05);
        }
};
placePart();
    }

    

    

    

    

    

    

    

    

    

    

    baked()
    {
        const { shell, trim, limbs } = quietly(() => this.inPieces(this.worn()));

        return {
            body:  [shell, trim].filter(geometry2 => geometry2 !== NOTHING), arm:   limbs[0], leg:   limbs[2],
            // (what of the body casts a shadow: the trim, the small things on it, doesn't)
            casts: shell,
        };
    }

    // Puts on the clothes for the season (none of them while disguised), and bakes what's worn.
    wear()
    {
        quietly(() => this.bake());
    }

    private bake()
    {
        const worn   = this.worn();
        const  still = this.still;
        const parts  = still ? this.inPieces(worn) : { shell: NOTHING, trim: NOTHING, limbs: this.limbs.map(() => NOTHING) };

        const put = (mesh2: Mesh, geometry2: BufferGeometry) =>
        {
            mesh2.geometry = geometry2;
            mesh2.visible = geometry2 !== NOTHING;
        };

        put(this.shell, parts.shell);
        put(this.trim, parts.trim);
        this.limbs.forEach((mesh2, i) => put(mesh2, parts.limbs[i]));

        const j      = this.joint;
        const  off   = worn.filter(point => !casts(point));
        const  limbs = worn.filter(point => casts(point) && slight(point.bone));
        const order  = still ? [] : [...off, ...limbs, ...worn.filter(point => casts(point) && !slight(point.bone))];
        put(j, baked({ pieces: order, skin: true }));

        if (j.visible)
        {
            Object.assign(j.geometry.userData, { casts: indices(off), bodyCasts: indices(off) + indices(limbs) });
        }

        j.castShadow = order.length > off.length;
    }

    private inPieces(worn: Piece[])
    {
        const body  = worn.filter(point => !isLimb(point.bone));
        const  lift = (point: Piece) => (point.bone > BODY ? this.bones[point.bone] : undefined);

        return {
            shell: baked({ pieces: body.filter(point => point.o.castShadow), skin: false, lift }),
            trim:  baked({ pieces: body.filter(point => !point.o.castShadow), skin: false, lift }),
            limbs: [1, 2, 3, 4].map(second => baked({ pieces: worn.filter(point => point.bone === second) })),
        };
    }

    worn()
    {
        const season2 = this.season ?? current();

        return [...this.pieces, ...(this.disguised ? this.limbPieces.slice(2) : this.limbPieces).flat()].filter(point => point.o.userData.disguise
            ? this.disguised
            : !(this.disguised && (!!point.o.userData.own || point.seasons)) && (!point.seasons || point.seasons.includes(season2)));
    }

    

    

    

    pleat(band: BufferGeometry, puff: BufferGeometry)
    {
        this.pleats = [band, puff];

        if (this.high)
        {
            this.redress();
        } // (on Low, the graphics going High dresses them again)
    }

    toque({ level, now = false }: { level: number; now?: boolean })
    {
        if (level === this.toqueLevel && !now)
        {
            return;
        }

        this.toqueLevel = level;
        const band  = this.bones[TOQUE];
        const  puff = this.bones[PUFF];

        if (!band || !puff)
        {
            return;
        }

        const height2 = 0.12 + level * 0.06;
        band.scale.y = height2;
        band.position.y = 1.16 + height2 / 2;
        puff.position.y = 1.16 + height2 + 0.08;

        // (one standing still is baked as they stand, toque and all)
        if (this.still && !now)
        {
            this.wear();
        }
    }

    headband(color: number | null)
    {
        quietly(() => this.tie(color));
    }

    // The headband's colour, while one's on.
    get bandOn()
    {
        return this.bandColor;
    }

    private tie(color: number | null)
    {
        this.bandColor = color;
        this.pieces = this.pieces.filter(point => point.bone !== TIED);

        if (color === null)
        {
            if (this.band)
            {
                this.band.visible = false;
            }
        }
        else
        {
            if (!this.band)
            {
                this.band = new Group();
                this.band.position.set(0, 1.1, 0.0);
                this.body.add(this.band);
                this.bones[TIED] = this.band;
            }

            this.band.visible = true;
            mat(color); // (made when its meshes' material once was, so its name's drawn from the same dice)
            this.tied(color);
        }

        this.bake();
    }

    private tied(color: number)
    {
        this.piece({ geo: BAND, color, x: 0, y: 0, z: 0, cast: false, on: this.band }).rotation.x = Math.PI / 2;

        for (const scale2 of [-1, 1])
        {
            const end = this.piece({ geo: G.box, color, x: scale2 * 0.06, y: -0.08, z: -0.27, cast: false, on: this.band });
            end.scale.set(0.06, 0.16, 0.025);
            end.rotation.z = scale2 * 0.35;
        }
    }

    sew(mesh2: Mesh)
    {
        this.extras.push(mesh2);
        this.redress();
    }
}

const BAND = new TorusGeometry(0.24, 0.035, 6, 18);

const indices = (pieces: Piece[]) => pieces.reduce((total, point) => total + point.geo.index!.count, 0);

const SUIT_LEGS = 0x1E1F26;
const  STRIPE   = 0xEDEAE2;

// Shows a vehicle part only in `seasons` (skis in winter, wheels the rest of the year).
function onlyIn(object: Object3D, seasons: Season[])
{
    object.userData.seasons = seasons;
    object.visible = seasons.includes(current());

    return object;
}

// Everyone changes clothes when the season does, and the snowmobiles swap their skis for wheels and back.
onSeason(() => scene.traverse(object =>
{
    if (object instanceof Person)
    {
        object.wear();
    }
    else if (object.userData.bySeason)
    {
        (object.userData.bySeason as () => void)();
    }
    else if (object.userData.seasons)
    {
        object.visible = (object.userData.seasons as Season[]).includes(current());
    }
}));
// Everyone on the scene redrawn in the new graphics' detail; anyone off it is when they're next walked (animPerson).
onQuality(() =>
{
    const people: Person[] = [];
    scene.traverse(object =>
    {
        if (object instanceof Person && !object.upToDate)
        {
            people.push(object);
        }
    });

    for (const person of people)
    {
        person.redress();
    }
});

export function allYear<Item extends Person>(point: Item)
{
    point.season = 'spring';
    point.wear();

    return point;
}

export const belowGround = allYear;

export const SHIRT = 0xFF00FF;

export function crowdModel(style: Style, look: Look)
{
    const count3 = dressed;
    coarsening = true;
    const person = new Person(SHIRT, look, style);
    coarsening = false;
    dressed = count3;

    return person;
}

let coarsening = false;
const coarser  = new Map<BufferGeometry, BufferGeometry>();

function coarse(geo: BufferGeometry)
{
    let geometry2 = coarser.get(geo);

    if (geometry2)
    {
        return geometry2;
    }

    const less = (count3: number, min: number) => Math.max(min, Math.round(count3 * 0.6));

    if (geo instanceof SphereGeometry)
    {
        const point = geo.parameters;
        geometry2 = new SphereGeometry(point.radius, less(point.widthSegments, 5), less(point.heightSegments, 3), point.phiStart, point.phiLength, point.thetaStart, point.thetaLength);
    }
    else if (geo instanceof TorusGeometry)
    {
        const parameters2 = geo.parameters;
        geometry2 = new TorusGeometry(parameters2.radius, parameters2.tube, less(parameters2.radialSegments, 3), less(parameters2.tubularSegments, 6), parameters2.arc);
    }
    else if (geo instanceof ConeGeometry)
    {
        geometry2 = geo;
    }
    else if (geo instanceof CylinderGeometry)
    {
        const parameters3 = geo.parameters;
        geometry2 = new CylinderGeometry(parameters3.radiusTop, parameters3.radiusBottom, parameters3.height, less(parameters3.radialSegments, 6), parameters3.heightSegments, parameters3.openEnded);
    }
    else
    {
        geometry2 = geo;
    }

    coarser.set(geo, geometry2);

    return geometry2;
}

const LEAN    = 0.07;
const  ROCK   = 0.035;
const  BREATH = 0.012;

export function animPerson({ person, moving, dt, carrying }: { person: Person; moving: boolean; dt: number; carrying: boolean })
{
    applyPerson();

function applyPerson()
{
if (!person.upToDate)
    {
        person.redress();
    } // back on the scene after the graphics changed

    if (moving)
    {
        person.phase += dt * 11;
    }
    else
    {
        person.phase = 0;
    }
}

    person.breath += dt;
    const sine   = Math.sin(person.phase);
    const  swing = sine * 0.7;
    person.legs[0].rotation.x = swing;
    person.legs[1].rotation.x = -swing;

    if (carrying)
    {
        person.arms[0].rotation.x = person.arms[1].rotation.x = -1.25;
    }
    else
    {
        person.arms[0].rotation.x = -sine * 0.5;
        person.arms[1].rotation.x = sine * 0.5;
    }

    person.arms[0].rotation.z = -0.08;
    person.arms[1].rotation.z = 0.08;
    const second = person.body;
    second.position.y = -0.3 * (1 - Math.cos(swing));
    second.rotation.x += ((moving ? LEAN : 0) - second.rotation.x) * Math.min(1, dt * 8);
    second.rotation.z = moving ? sine * ROCK : 0;
    second.scale.y = moving || person.still ? 1 : 1 + Math.sin(person.breath * 2.4) * BREATH;
}

const glass = new MeshLambertMaterial({ color: 0xBDEBFA, transparent: true, opacity: .65 });
const SKI   = new BoxGeometry(0.1, 0.06, 2.1);
const TYRE  = new CylinderGeometry(0.17, 0.17, 0.12, 14);
const  HUB  = new CylinderGeometry(0.08, 0.08, 0.13, 10);
// shared by every sled: one built per sled stayed on the GPU after it drove off
const HULL                    = new BoxGeometry(0.9, 0.38, 1.5);
const  NOSE                   = new BoxGeometry(0.86, 0.24, 0.5);
const SCREEN                  = new BoxGeometry(0.78, 0.36, 0.05);
const  SEAT                   = new BoxGeometry(0.82, 0.08, 0.62);
const OUT_OF_WINTER: Season[] = ['spring', 'summer', 'fall'];

const tinted = (color2: number, factor: number) =>
{
    const ch = (scale2: number) => Math.round(((color2 >> scale2) & 255) * ((factor >> scale2) & 255) / 255);

    return ch(16) << 16 | ch(8) << 8 | ch(0);
};

function solidsOf(low: Object3D, winter: boolean)
{
    low.updateMatrixWorld(true);
    const out: { cast: KitPiece[]; off: KitPiece[] } = { cast: [], off: [] };
    low.traverse(object =>
    {
        if (!(object instanceof Mesh) || object.material === glass)
        {
            return;
        }

        for (let point: Object3D | null = object; point && point !== low; point = point.parent)
        {
            if ((point.userData.seasons as Season[] | undefined)?.includes(winter ? 'winter' : 'summer') === false)
            {
                return;
            }
        }

        (object.castShadow ? out.cast : out.off).push({ geo: (object as Mesh).geometry, c: (object.material as MeshLambertMaterial).color.getHex(), m: object.matrixWorld.clone() });
    });

    return out;
}

function sledBake({ key, pieces, copy }: { key: string; pieces: KitPiece[] | { cast: KitPiece[]; off: KitPiece[] }; copy: boolean })
{
    let geometry2 = bakes.get(key);

    if (geometry2)
    {
        return geometry2;
    }

    if (Array.isArray(pieces))
    {
        geometry2 = pack(pieces);
    }
    else
    {
        const all  = [...pieces.cast, ...pieces.off];
        const  own = pack.count(all);
        geometry2 = pack(copy ? [...all, ...pieces.cast] : all);

        if (copy)
        {
            geometry2.userData.own = own;
            geometry2.setDrawRange(0, own);
        }
    }

    bakes.set(key, geometry2);

    return geometry2;
}

function sledBody(bake: (winter: boolean) => BufferGeometry)
{
    const mesh2 = new Mesh(NOTHING, painted);
    mesh2.castShadow = mesh2.receiveShadow = true;

    const bySeason = () =>
    {
    // (baked on the sleds' own dice: a season changing never draws on the luck)
        const geometry2 = mesh2.geometry = sledQuietly(() => bake(current() === 'winter'));
        const  own      = geometry2.userData.own as number | undefined;

        if (own === undefined)
        {
            return;
        }

        mesh2.userData.shadowFrom = own; // (where its shadow's copy starts, as kit.ts has it)
        mesh2.onBeforeShadow = () => geometry2.setDrawRange(own, Infinity);
        mesh2.onAfterShadow = () => geometry2.setDrawRange(0, own);
    };

    mesh2.userData.bySeason = bySeason;
    bySeason();

    return mesh2;
}

export function makeSled(color: number, driverColor: number, style?: Style)
{
    const group = new Group();
    const low   = sledQuietly(() => new Group());
    group.add(low);
    low.add(mesh({ geo: HULL, material: color, x: 0, y: 0.34, z: 0, cast: true }));
    low.add(mesh({ geo: NOSE, material: color, x: 0, y: 0.28, z: 0.95, cast: true }));

    addWinter();

function addWinter()
{
for (const scale2 of [-1, 1])
    {
        low.add(onlyIn(mesh({ geo: SKI, material: 0x2C3A47, x: scale2 * 0.38, y: 0.05, z: 0.15 }), ['winter']));
    }

    for (const scale3 of [-1, 1])
    {
        for (const z of [-0.5, 0.85])
        {
            const group2 = new Group();
            group2.position.set(scale3 * 0.46, 0.17, z);
            group2.rotation.z = Math.PI / 2;
            group2.add(mesh({ geo: TYRE, material: 0x1F262E, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: HUB, material: 0xC9D1D8 }));
            low.add(onlyIn(group2, OUT_OF_WINTER));
        }
    }
}

    const ws = mesh({ geo: SCREEN, material: glass, x: 0, y: 0.68, z: 0.62 });
    ws.rotation.x = -0.45;
    low.add(ws);
    low.add(mesh({ geo: SEAT, material: 0x5B4636, x: 0, y: 0.56, z: -0.52 }));
    sledQuietly(() =>
    {

        const [winter, rest] = [true, false].map(enabled => solidsOf(low, enabled));
        low.clear();
        low.add(ws, sledBody(enabled => sledBake({ key: `sled low ${color} ${enabled}`, pieces: enabled ? winter : rest, copy: true })));
        // High's: the bodywork painted the sled's colour, the trim, and the skis or the wheels (not made on Potato, kit.ts letGo)
        const parts  = sledParts();
        const  high  = new Group();
        const screen = mesh({ geo: parts.screen, material: glass, x: 0, y: 0.68, z: 0.62 });
        screen.rotation.x = -0.45;
        high.add(screen);
        const paint = parts.paint.map(point => ({ ...point, c: tinted(point.c, color) }));

        if (highBuilt)
        {
            high.add(sledBody(enabled => sledBake({ key: `sled high ${color} ${enabled}`, pieces: [...paint, ...parts.trim, ...(enabled ? parts.skis : parts.wheels)], copy: false })));
        }

        group.add(high);
        detailMarked(low, high);
    });
    const person = new Person(driverColor, 'parka', style);
    person.scale.setScalar(0.85 * person.style.height);
    person.position.set(0, 0.28, 0.1);
    person.arms.forEach(first => first.rotation.x = -1.1);
    group.add(person);

    return group;
}

export interface Walker {
    g:      Object3D;
    h:      number;
    speed:  number;
    moving: boolean;
}

export function moveEnt(walker: Walker, tgt: XZ, dt: number)
{
    const point    = walker.g.position;
    const dx       = tgt.x - point.x;
    const  dz      = tgt.z - point.z;
    const distance = Math.hypot(dx, dz);

    if (distance < MOVE_ENT_DISTANCE_THRESHOLD)
    {
        walker.moving = false;

        return true;
    }

    const st = Math.min(distance, walker.speed * dt);
    point.x += dx / distance * st;
    point.z += dz / distance * st;
    walker.h = Math.atan2(dx, dz);
    walker.moving = true;

    return false;
}

function chefWhites(person: Person)
{
    // (the toque's band, which grows taller, and its puff on top: each hangs from one of its own, which toque() moves)
        if (!person.bones[TOQUE])
        {
            mat(0xFFFFFF); // (made when its meshes once were, so its name's drawn from the same dice)
            const band  = new Object3D();
            const  puff = new Object3D();
            band.position.z = puff.position.z = 0.03;
            band.scale.set(0.19, 1, 0.19);
            person.body.add(band, puff);
            person.bones[TOQUE] = band;
            person.bones[PUFF] = puff;
            person.toque({ level: person.toqueLevel, now: true });
        }

        const [cyl, ball] = person.high && person.pleats ? person.pleats : [G.cyl, G.sphere];
        person.piece({ geo: cyl, color: 0xFFFFFF, x: 0, y: 0, z: 0, cast: true, on: person.bones[TOQUE] });

        person.piece({ geo: ball, color: 0xFFFFFF, x: 0, y: 0, z: 0, cast: true, on: person.bones[PUFF] }).scale.set(0.25, 0.16, 0.25);
        const scarf = person.piece({ geo: G.hood, color: 0xE5484D, x: 0, y: 0.88, z: 0.02 });
        scarf.rotation.x = Math.PI / 2;
        scarf.scale.setScalar(1.15);

        // double-breasted: two rows of cloth buttons (on High)
        if (person.high)
        {
            for (const x of [-0.06, 0.06])
            {
                for (const y of [0.76, 0.66, 0.56])
                {
                    person.piece({ geo: dotGeo, color: 0xB8C0C8, x, y, z: bodyZ(x, y) + 0.004, cast: true }).scale.set(0.017, 0.017, 0.01);
                }
            }
        }
    }

function serverClothes(person: Person)
{
        const part = ({ geo, color: color2, x, y, z, sx, sy, sz }: { geo: BufferGeometry; color: number; x: number; y: number; z: number; sx: number; sy: number; sz: number }) =>
        {
            const object = person.piece({ geo, color: color2, x, y, z, cast: true });
            object.scale.set(sx, sy, sz);

            return object;
        };

        for (const scale2 of [-1, 1])
        {
            part({ geo: G.box, color: 0xF4F1EA, x: scale2 * 0.055, y: 0.8, z: 0.235, sx: 0.05, sy: 0.24, sz: 0.02 }).rotation.set(-0.35, 0, scale2 * 0.5);
        }

        part({ geo: G.cyl, color: 0xC0392B, x: 0, y: 0.44, z: 0, sx: 0.29, sy: 0.1, sz: 0.29 });
        part({ geo: G.box, color: 0xF4F1EA, x: 0, y: 0.27, z: 0.3, sx: 0.34, sy: 0.34, sz: 0.02 }).rotation.x = 0.12;
        person.piece({ geo: hairGeo, color: 0x1E1B1A, x: 0, y: 1.03, z: 0.05, cast: true }).rotation.x = -0.35;
        person.piece({ geo: headbandGeo, color: 0xFFFFFF, x: 0, y: 1.11, z: 0.03 }).rotation.x = Math.PI / 2 - 0.25;

        for (const scale3 of [-1, 1])
        {
            part({ geo: G.box, color: 0xFFFFFF, x: scale3 * 0.04, y: 1.02, z: -0.2, sx: 0.04, sy: 0.12, sz: 0.015 }).rotation.z = scale3 * 0.35;
        }
    }

function dressUp(person: Person, { st, color, hair }: { st: Style; color: number; hair: boolean })
{
        const part = ({ geo, color: color2, x, y, z, sx, sy, sz }: { geo: BufferGeometry; color: number; x: number; y: number; z: number; sx: number; sy: number; sz: number }) =>
        {
            const object = person.piece({ geo, color: color2, x, y, z, cast: true });
            object.scale.set(sx, sy, sz);

            return object;
        };

        if (hair)
        {
            person.hairdo(st, ALL, ALL);
        }

        const hatC2 = st.hatC;

        if (st.hat === 'top')
        {
            part({ geo: G.cyl, color: hatC2, x: 0, y: 1.2, z: 0.03, sx: 0.26, sy: 0.03, sz: 0.26 });
            part({ geo: G.cyl, color: hatC2, x: 0, y: 1.36, z: 0.03, sx: 0.16, sy: 0.3, sz: 0.16 });
            part({ geo: G.cyl, color: 0xC0392B, x: 0, y: 1.25, z: 0.03, sx: 0.165, sy: 0.05, sz: 0.165 });
        }

        if (st.hat === 'bowler')
        {
            part({ geo: G.cyl, color: hatC2, x: 0, y: 1.17, z: 0.04, sx: 0.25, sy: 0.02, sz: 0.25 });
            part({ geo: domeGeo, color: hatC2, x: 0, y: 1.17, z: 0.04, sx: 0.95, sy: 0.85, sz: 0.95 });
        }

        if (st.hat === 'brim')
        {
            // tipped back, so the camera above still sees her face
            for (const object of [
                part({ geo: G.cyl, color: hatC2, x: 0, y: 1.18, z: 0.02, sx: 0.34, sy: 0.02, sz: 0.34 }),
                part({ geo: domeGeo, color: hatC2, x: 0, y: 1.18, z: 0.02, sx: 0.9, sy: 0.7, sz: 0.9 }),
                part({ geo: G.cyl, color: st.neckC, x: 0, y: 1.2, z: 0.02, sx: 0.182, sy: 0.04, sz: 0.182 }),
            ])
            {
                object.rotation.x = -0.3;
            }

            part({ geo: G.sphere, color: 0xF4F1EA, x: 0.15, y: 1.24, z: -0.04, sx: 0.05, sy: 0.05, sz: 0.05 });
        }

        if (st.hat === 'pillbox')
        {
            part({ geo: G.cyl, color: hatC2, x: 0.07, y: 1.215, z: 0.06, sx: 0.11, sy: 0.08, sz: 0.11 }).rotation.z = -0.3;
            part({ geo: G.cone, color: 0xF4F1EA, x: 0.13, y: 1.3, z: 0.02, sx: 0.025, sy: 0.14, sz: 0.025 }).rotation.z = -0.6;
        }

        const finishPart = () =>
{
if (st.woman)
        {
            part({ geo: skirtGeo, color, x: 0, y: 0.33, z: 0, sx: 1, sy: 1, sz: 1 });
            part({ geo: pearlsGeo, color: 0xF8F4EC, x: 0, y: 0.91, z: 0.03, sx: 1, sy: 1, sz: 1 }).rotation.x = Math.PI / 2;
            // a satin sash at the waist
            const radius2 = 0.26 * 0.9 + 0.006;

            if (person.high)
            {
                part({ geo: ringGeo, color: shade(color, 0.62), x: 0, y: 0.6, z: 0, sx: radius2, sy: 0.05, sz: radius2 });
            }

            return;
        }

        part({ geo: G.box, color: 0xFFFFFF, x: 0, y: 0.74, z: 0.24, sx: 0.14, sy: 0.26, sz: 0.02 });

        // the jacket's lapels either side of the shirt, two buttons, and a white square in the breast pocket
        const onFront = ({ x, y, width, height: height2, color: color2 }: { x: number; y: number; width: number; height: number; color: number }) =>
        {
            const object2 = part({ geo: G.box, color: color2, x, y, z: bodyZ(x, y) + 0.005, sx: width, sy: height2, sz: 0.012 });
            object2.rotation.set(-SLOPE, Math.sign(x) * Math.PI / 10, 0, 'YXZ');

            return object2;
        };

        if (person.high)
        {
            for (const scale2 of [-1, 1])
            {
                onFront({ x: scale2 * 0.088, y: 0.76, width: 0.05, height: 0.24, color: shade(color, 0.72) }).rotation.z = -scale2 * 0.32;
            }

            for (const y of [0.53, 0.45])
            {
                part({ geo: dotGeo, color: shade(color, 0.5), x: 0, y, z: bodyZ(0, y) + 0.004, sx: 0.016, sy: 0.016, sz: 0.01 });
            }

            onFront({ x: -0.145, y: 0.735, width: 0.05, height: 0.03, color: 0xFFFFFF });
        }

        if (st.neck === 'tie')
        {
            part({ geo: G.box, color: st.neckC, x: 0, y: 0.72, z: 0.255, sx: 0.055, sy: 0.22, sz: 0.02 }).rotation.x = -0.12;
            part({ geo: G.box, color: st.neckC, x: 0, y: 0.855, z: 0.245, sx: 0.06, sy: 0.05, sz: 0.03 });
        }
        else
        {
            for (const scale3 of [-1, 1])
            {
                part({ geo: G.cone, color: st.neckC, x: scale3 * 0.05, y: 0.86, z: 0.25, sx: 0.05, sy: 0.07, sz: 0.03 }).rotation.z = scale3 * Math.PI / 2;
            }
        }
};
return finishPart();
    }

function scarf(person: Person, seasons: Season[], color2: number)
{
        const ring = person.part({ seasons, geo: scarfGeo, color: color2, x: 0, y: 0.9, z: 0.01 });
        ring.rotation.x = Math.PI / 2;
        ring.scale.setScalar(1.12);
        const end = person.part({ seasons, geo: G.box, color: color2, x: 0.08, y: 0.72, z: 0.26 });
        end.scale.set(0.08, 0.24, 0.03);
        end.rotation.set(-0.13, 0, 0.08);
    }

function hooligan(person: Person, st: Style, color: number)
{
    // (down the outside of the sleeve: High's round one, or Low's block)
        const out   = person.high ? 0.057 : 0.051;
        const  slim = st.woman ? 0.9 : 1;

        for (const [i, group] of person.arms.entries())
        {
            person.piece({ geo: G.box, color: STRIPE, x: (i ? 1 : -1) * out, y: -0.15, z: 0, cast: false, on: group }).scale.set(0.006, 0.3, 0.03);
        }

        const zip = person.piece({ geo: G.box, color: STRIPE, x: 0, y: 0.6, z: bodyZ(0, 0.6, slim) + 0.004 });
        zip.scale.set(0.012, 0.5, 0.01);
        zip.rotation.x = -SLOPE;
        const ring = person.piece({ geo: scarfGeo, color, x: 0, y: 0.9, z: 0.01, cast: true });
        ring.rotation.x = Math.PI / 2;
        ring.scale.setScalar(1.12);
        const end = person.piece({ geo: G.box, color, x: 0.08, y: 0.72, z: 0.26, cast: true });
        end.scale.set(0.08, 0.24, 0.03);
        end.rotation.set(-0.13, 0, 0.08);
        const winter2 = st.winter;

        const placePiece = () =>
{
if (winter2 === 'hood')
        {
            person.piece({ geo: G.hoodBack, color, x: 0, y: 1.03, z: -0.04, cast: true });
            person.piece({ geo: G.hood, color, x: 0, y: 1.03, z: 0.1 });
        }
        else if (winter2 === 'bobble')
        {
            person.piece({ geo: beanieGeo, color: 0x23262B, x: 0, y: 1.05, z: 0.04, cast: true }).rotation.x = -0.2;
            person.piece({ geo: cuffGeo, color: 0x23262B, x: 0, y: 1.1, z: 0.05, cast: true }).rotation.x = Math.PI / 2 - 0.2;
        }
        else if (winter2 === 'trapper')
        {
            person.piece({ geo: capGeo, color: 0x1E2A3A, x: 0, y: 1.045, z: 0.04, cast: true }).rotation.x = -0.15;
            person.piece({ geo: brimGeo, color: 0x1E2A3A, x: 0, y: 1.14, z: 0.265, cast: true }).rotation.x = -0.4;
        }
        else if (st.cut !== 'bald')
        {
            person.hairdo(st, ALL, ALL);
        }
};
placePiece();
    }

function yakuza(person: Person, st: Style)
{
        person.piece({ geo: G.box, color: st.neckC, x: 0, y: 0.76, z: 0.245, cast: true }).scale.set(0.15, 0.22, 0.02);

        const placeTie = () =>
{
for (const scale2 of [-1, 1])
        {
            person.piece({ geo: G.cone, color: st.neckC, x: scale2 * 0.07, y: 0.87, z: 0.24 }).scale.set(0.05, 0.08, 0.025);
        }

        if (st.neck === 'tie')
        {
            person.piece({ geo: pearlsGeo, color: 0xE8C25A, x: 0, y: 0.9, z: 0.04 }).rotation.x = Math.PI / 2 + 0.25;
        }
};
placeTie();

        const color2 = st.cut === 'curly' ? 0x15130F : st.hair;

        if (st.woman)
        {
            person.hairdo(st, ALL, ALL);

            return;
        }

        if (st.cut === 'bald')
        {
            return;
        }

        if (st.cut === 'curly')
        {
            // the punch perm: tight black curls, close to the head
            const perm = person.piece({ geo: curlsGeo, color: color2, x: 0, y: 1.05, z: 0.04, cast: true });
            perm.scale.setScalar(0.92);
            perm.rotation.x = -0.25;

            return;
        }

        person.piece({ geo: hairGeo, color: color2, x: 0, y: 1.03, z: 0.04, cast: true }).rotation.x = -0.5;

        if (st.cut === 'quiff')
        {
            const object = person.piece({ geo: G.sphere, color: color2, x: 0, y: 1.21, z: 0.17, cast: true });
            object.scale.set(0.15, 0.08, 0.12);
            object.rotation.x = -0.3;
        }
    }

function everyday(person: Person, st: Style, color: number)
{
        const winter2 = st.winter;

        const placeWinter = () =>
{
if (winter2 === 'hood')
        {
            person.part({ seasons: ['winter'], geo: G.hoodBack, color, x: 0, y: 1.03, z: -0.04 });
            person.part({ seasons: ['winter'], geo: G.hood, color: st.fur, x: 0, y: 1.03, z: 0.1 }).castShadow = false;
        }

        if (winter2 === 'earmuffs')
        {
            person.part({ seasons: ['winter'], geo: aliceGeo, color: 0x3A3A3A, x: 0, y: 1.03, z: 0.05 }).scale.setScalar(1.02);

            for (const scale2 of [-1, 1])
            {
                person.part({ seasons: ['winter'], geo: G.sphere, color: st.winterC, x: scale2 * 0.215, y: 1.0, z: 0.05 }).scale.set(0.05, 0.085, 0.085);
            }
        }

        if (winter2 === 'trapper')
        {
            const object = person.part({ seasons: ['winter'], geo: domeGeo, color: st.winterC, x: 0, y: 1.06, z: 0.03 });
            object.scale.set(1.15, 0.85, 1.15);
            object.rotation.x = -0.15;
            const brim = person.part({ seasons: ['winter'], geo: furGeo, color: st.fur, x: 0, y: 1.11, z: 0.04 });
            brim.rotation.x = Math.PI / 2 - 0.2;

            for (const scale3 of [-1, 1])
            {
                const object2 = person.part({ seasons: ['winter'], geo: G.box, color: st.fur, x: scale3 * 0.215, y: 0.98, z: 0.04 });
                object2.scale.set(0.05, 0.17, 0.17);
                object2.rotation.z = scale3 * 0.1;
            }
        }
};
placeWinter();

        const bareHead = winter2 === 'earmuffs' ? ['winter'] as Season[] : [];
        const out      = winter2 === 'hood' ? [] : ['winter'] as Season[];
        person.hairdo(st, ['spring', 'summer', ...bareHead], ['spring', 'summer', 'fall', ...out]);

        if (st.spring === 'cap')
        {
            person.part({ seasons: ['spring'], geo: capGeo, color: st.springC, x: 0, y: 1.045, z: 0.04 }).rotation.x = -0.15;
            person.part({ seasons: ['spring'], geo: brimGeo, color: st.springC, x: 0, y: 1.14, z: 0.265 }).rotation.x = -0.4;
        }

        if (st.spring === 'band')
        {
            person.part({ seasons: ['spring'], geo: aliceGeo, color: st.springC, x: 0, y: 1.035, z: 0.07 }).rotation.x = -0.35;
        }

        if (st.summer === 'shades')
        {
            for (const scale4 of [-1, 1])
            {
                person.part({ seasons: ['summer'], geo: lensGeo, color: 0x1B2430, x: scale4 * 0.07, y: 1.075, z: 0.262 }).rotation.y = scale4 * 0.3;
            }

            person.part({ seasons: ['summer'], geo: G.box, color: 0x1B2430, x: 0, y: 1.085, z: 0.272 }).scale.set(0.05, 0.014, 0.014);
        }
        else
        {
            strawHat(person, st.summer === 'sunhat', st.summerC);
        }

        const placeFall = () =>
{
const placeSummer = () =>
{
if (!person.high)
        {
            for (const first of person.arms)
            {
                person.part({ seasons: ['summer'], geo: forearmBoxGeo, color: st.skin, x: 0, y: -0.245, z: 0, parent: first });
            }

            for (const left of person.legs)
            {
                person.part({ seasons: ['summer'], geo: shinBoxGeo, color: st.skin, x: 0, y: -0.19, z: 0, parent: left });
            }
        }

        const slim = st.woman ? 0.9 : 1;

        if (person.high)
        {
            person.part({ seasons: NOT_SUMMER, geo: ringGeo, color: shade(color, 0.8), x: 0, y: 0.325, z: 0 }).scale.set(0.3 * slim + 0.006, 0.05, 0.3 * slim + 0.006);
            const zip = person.part({ seasons: NOT_SUMMER, geo: G.box, color: shade(color, 0.68), x: 0, y: 0.6, z: bodyZ(0, 0.6, slim) + 0.003 });
            zip.scale.set(0.016, 0.5, 0.01);
            zip.rotation.x = -SLOPE;

            for (const scale5 of [-1, 1])
            {
                const x      = scale5 * 0.13 * slim;
                const  point = person.part({ seasons: ['winter'], geo: G.box, color: shade(color, 0.86), x, y: 0.45, z: bodyZ(x, 0.45, slim) + 0.004 });
                point.scale.set(0.085, 0.07, 0.014);
                point.rotation.set(-SLOPE, scale5 * Math.PI / 10, 0, 'YXZ');
            }
        }

        if (st.skirt !== null)
        {
            person.part({ seasons: ['spring', 'summer'], geo: skirtGeo, color: st.skirt, x: 0, y: 0.33, z: 0 });
        }
};
placeSummer();

        const knit = st.fallC;

        if (winter2 === 'bobble')
        {
            bobble(person, ['winter'], st.winterC);
        }

        if (st.fall === 'bobble')
        {
            bobble(person, ['fall'], knit);
        }

        if (st.fall === 'beret')
        {
            const second = person.part({ seasons: ['fall'], geo: G.sphere, color: knit, x: 0.03, y: 1.19, z: 0.02 });
            second.scale.set(0.245, 0.075, 0.245);
            second.rotation.z = 0.2;
            person.part({ seasons: ['fall'], geo: G.sphere, color: knit, x: 0.06, y: 1.27, z: 0.02 }).scale.setScalar(0.025);
        }

        if (st.fall === 'flatcap')
        {
            const object3 = person.part({ seasons: ['fall'], geo: domeGeo, color: knit, x: 0, y: 1.1, z: 0.04 });
            object3.scale.set(1.08, 0.55, 1.12);
            object3.rotation.x = 0.12;
            person.part({ seasons: ['fall'], geo: brimGeo, color: knit, x: 0, y: 1.13, z: 0.255 }).rotation.x = -0.15;
        }
};
placeFall();

        scarf(person, ['fall', ...out], st.scarfC);
    }

function bobble(person: Person, seasons: Season[], color2: number)
{
        person.part({ seasons, geo: beanieGeo, color: color2, x: 0, y: 1.05, z: 0.04 }).rotation.x = -0.2;
        person.part({ seasons, geo: cuffGeo, color: color2, x: 0, y: 1.1, z: 0.05 }).rotation.x = Math.PI / 2 - 0.2;
        person.part({ seasons, geo: G.sphere, color: 0xF4F1EA, x: 0, y: 1.28, z: 0.0 }).scale.setScalar(0.065);
    }

function strawHat(person: Person, wide: boolean, ribbon: number)
{
        const radius2 = wide ? 0.33 : 0.26;
        const brim    = person.part({ seasons: ['summer'], geo: G.cyl, color: 0xE8CF8A, x: 0, y: 1.17, z: 0.02 });
        brim.scale.set(radius2, 0.02, radius2);
        const crown = person.part({ seasons: ['summer'], geo: G.cyl, color: 0xE8CF8A, x: 0, y: 1.25, z: 0 });
        crown.scale.set(0.18, 0.15, 0.18);
        const band = person.part({ seasons: ['summer'], geo: G.cyl, color: ribbon, x: 0, y: 1.2, z: 0.006 });
        band.scale.set(0.185, 0.045, 0.185);

        for (const object of [brim, crown, band])
        {
            object.rotation.x = -0.25;
        }
    }

function features(person: Person, { st, shades, dark = false }: { st: Style; shades: boolean; dark?: boolean })
{
        const hair2 = st.hair;

        if (st.face === 'mustache' || st.face === 'beard' || st.face === 'goatee')
        {
            person.part({ seasons: ALL, geo: G.box, color: hair2, x: 0, y: 0.985, z: 0.243 }).scale.set(0.13, 0.032, 0.035);
        }

        if (st.face === 'beard')
        {
            person.part({ seasons: ALL, geo: beardGeo, color: hair2, x: 0, y: 1.03, z: 0.05 });
        }

        if (st.face === 'goatee')
        {
            person.part({ seasons: ALL, geo: G.box, color: hair2, x: 0, y: 0.895, z: 0.2 }).scale.set(0.07, 0.07, 0.04);
        }

        if (st.face === 'earrings')
        {
            for (const scale2 of [-1, 1])
            {
                person.part({ seasons: ALL, geo: G.sphere, color: 0xE8C25A, x: scale2 * 0.2, y: 0.96, z: 0.06 }).scale.setScalar(0.024);
            }
        }

        if (dark)
        {
            for (const scale3 of [-1, 1])
            {
                person.piece({ geo: lensGeo, color: 0x15181D, x: scale3 * 0.07, y: 1.075, z: 0.262 }).rotation.y = scale3 * 0.3;
            }

            person.piece({ geo: G.box, color: 0x15181D, x: 0, y: 1.085, z: 0.272 }).scale.set(0.05, 0.014, 0.014);
        }
        else if (st.glasses !== null)
        {
            const seasons = shades ? ALL.filter(season2 => season2 !== 'summer') : ALL;

            for (const scale4 of [-1, 1])
            {
                person.part({ seasons, geo: rimGeo, color: st.glasses, x: scale4 * 0.07, y: 1.06, z: 0.262 });
            }

            person.part({ seasons, geo: G.box, color: st.glasses, x: 0, y: 1.068, z: 0.268 }).scale.set(0.06, 0.012, 0.012);
        }
    }

function face(person: Person, st: Style)
{
        const feature = ({ geo, color: color2, x, y, z }: { geo: BufferGeometry; color: number; x: number; y: number; z: number }) => person.piece({ geo, color: color2, x, y, z, cast: false, on: person, seasons: ALL });
        const eyes2   = st.eyes;

        const placeWink = () =>
{
for (const scale2 of [-1, 1])
        {
            const x        = scale2 * 0.07;
            const  winking = eyes2 === 'wink' && scale2 > 0;
            const placeDot = () =>
{
const dot      = person.piece({ geo: G.eye, color: INK, x, y: 1.06, z: 0.24 });
            // a glint of light in each dot (on High), which makes them look back at you
            const glint = person.high ? person.piece({ geo: dotGeo, color: 0xFFFFFF, x: x + 0.011, y: 1.071, z: 0.264 }) : undefined;
            glint?.scale.setScalar(0.009);

            if (!(eyes2 === 'dot' || eyes2 === 'lashes' || eyes2 === 'angry' || (eyes2 === 'wink' && !winking)))
            {
                dot.userData.disguise = true;

                if (glint)
                {
                    glint.userData.disguise = true;
                }
            }

            if (eyes2 === 'round' || eyes2 === 'sparkle')
            {
                feature({ geo: G.sphere, color: 0xFFFFFF, x, y: 1.06, z: 0.232 }).scale.set(0.042, 0.048, 0.022);
                feature({ geo: G.sphere, color: INK, x, y: 1.055, z: 0.25 }).scale.set(0.024, 0.028, 0.012);

                if (eyes2 === 'sparkle')
                {
                    feature({ geo: G.sphere, color: 0xFFFFFF, x: x + 0.009, y: 1.067, z: 0.26 }).scale.setScalar(0.009);
                }
            }

            if (eyes2 === 'happy' || winking)
            {
                feature({ geo: archGeo, color: INK, x, y: 1.05, z: 0.243 }).scale.setScalar(0.026);
            }

            if (eyes2 === 'sleepy')
            {
                feature({ geo: G.sphere, color: 0xFFFFFF, x, y: 1.052, z: 0.234 }).scale.set(0.04, 0.024, 0.02);
                feature({ geo: G.sphere, color: INK, x, y: 1.05, z: 0.25 }).scale.set(0.02, 0.016, 0.01);
                const lid = feature({ geo: G.box, color: INK, x, y: 1.065, z: 0.247 });
                lid.scale.set(0.088, 0.013, 0.012);
                lid.rotation.z = scale2 * -0.12;
            }
};
placeDot();

            if (eyes2 === 'lashes')
            {
                for (const factor of [0, 1])
                {
                    const object = feature({ geo: G.box, color: INK, x: x + scale2 * (0.028 + factor * 0.01), y: 1.086 - factor * 0.012, z: 0.236 });
                    object.scale.set(0.008, 0.026, 0.008);
                    object.rotation.z = scale2 * -(0.5 + factor * 0.4);
                }
            }

            if (eyes2 === 'angry')
            {
                const second = feature({ geo: G.box, color: st.hair, x, y: 1.097, z: 0.236 });
                second.scale.set(0.075, 0.017, 0.014);
                second.rotation.set(-0.35, 0, scale2 * 0.4);
            }
        }
};
placeWink();

        // Rosy cheeks, turned to lie on the face, or a few freckles across each (on High).
        const onFace = (x: number, y: number) => 0.05 + Math.sqrt(0.04 - x * x - (y - 1.03) ** 2);

        for (const scale3 of person.high ? [-1, 1] : [])
        {
            if (st.cheeks === 'rosy')
            {
                const object2 = feature({ geo: dotGeo, color: mix(st.skin, 0xF0707A, 0.45), x: scale3 * 0.118, y: 0.99, z: onFace(0.118, 0.99) });
                object2.scale.set(0.036, 0.022, 0.012);
                object2.rotation.y = scale3 * 0.64;
            }

            if (st.cheeks === 'freckles')
            {
                for (const [x, y] of [[0.1, 1.0], [0.125, 0.99], [0.106, 0.977], [0.133, 1.005]])
                {
                    feature({ geo: dotGeo, color: shade(st.skin, 0.68), x: scale3 * x, y, z: onFace(x, y) + 0.002 }).scale.setScalar(0.0075);
                }
            }
        }

        // The mouth sits low on the face, tipped to follow it; a beard's in front of it, so it comes out over one.
        const mouth2 = st.mouth;
        const  y     = 0.965;
        const  z     = st.face === 'beard' ? 0.247 : 0.24;

        const mouth = ({ geo, color: color2, x, dy, dz = 0 }: { geo: BufferGeometry; color: number; x: number; dy: number; dz?: number }) =>
        {
            const object3 = feature({ geo, color: color2, x, y: y + dy, z: z + dz });
            object3.rotation.x = 0.33;

            return object3;
        };

        placeMouth();

function placeMouth()
{
if (mouth2 === 'smile' || mouth2 === 'tongue')
        {
            const object3 = mouth({ geo: archGeo, color: INK, x: 0, dy: 0.02 });
            object3.rotation.z = Math.PI;
            object3.scale.set(0.04, 0.03, 0.03);
        }

        if (mouth2 === 'tongue')
        {
            mouth({ geo: G.sphere, color: 0xE8707A, x: 0.012, dy: -0.017, dz: -0.004 }).scale.set(0.017, 0.02, 0.01);
        }

        if (mouth2 === 'grin')
        {
            mouth({ geo: halfDiscGeo, color: INSIDE, x: 0, dy: 0.012 }).scale.set(0.048, 0.045, 0.012);
            mouth({ geo: G.box, color: 0xFFFFFF, x: 0, dy: 0.005, dz: 0.007 }).scale.set(0.07, 0.012, 0.004);
        }

        if (mouth2 === 'o')
        {
            mouth({ geo: G.sphere, color: INSIDE, x: 0, dy: 0 }).scale.set(0.02, 0.026, 0.012);
        }

        if (mouth2 === 'flat')
        {
            mouth({ geo: G.box, color: INK, x: 0, dy: 0, dz: 0.002 }).scale.set(0.06, 0.012, 0.01);
        }

        if (mouth2 === 'smirk')
        {
            const object4 = mouth({ geo: archGeo, color: INK, x: 0.02, dy: 0.012 });
            object4.rotation.z = Math.PI + 0.35;
            object4.scale.set(0.03, 0.022, 0.03);
        }

        if (mouth2 === 'frown')
        {
            mouth({ geo: archGeo, color: INK, x: 0, dy: -0.022 }).scale.set(0.04, 0.028, 0.03);
        }
}
    }

function overalls(person: Person)
{
        const flat = ({ width, height: height2, x, y, color: color2 = DENIM }: { width: number; height: number; x: number; y: number; color?: number }) =>
        {
            const object = person.piece({ geo: G.box, color: color2, x, y, z: bodyZ(x, y) + 0.004, cast: true });
            object.scale.set(width, height2, 0.014);
            object.rotation.x = -SLOPE;

            return object;
        };

        flat({ width: 0.22, height: 0.2, x: 0, y: 0.53 });

        for (const scale2 of [-1, 1])
        {
            flat({ width: 0.04, height: 0.3, x: scale2 * 0.075, y: 0.76 });
            flat({ width: 0.028, height: 0.028, x: scale2 * 0.075, y: 0.64, color: 0xE8C25A });
        }
    }

function limbsFor(person: Person, st: Style, color: number)
{
        const everyday = person.look === 'parka';
        const  farmer  = person.look === 'farmer';

        const chooseShoes = () =>
        {
            if (farmer)
            {
                return 0x3F6B3A;
            }

            if (person.look === 'chef')
            {
                return 0x2E3338;
            }

            if (person.look === 'waiter')
            {
                return 0x1F1F1F;
            }

            return st.shoes;
        };

        const shoes = chooseShoes();
        const hand  = ({ group, color: color2, factor, seasons }: { group: Group; color: number; factor: number; seasons?: Season[] }) =>
            person.piece({ geo: ballGeo, color: color2, x: 0, y: -0.315, z: 0.004, cast: true, on: group, seasons }).scale.set(0.05 * factor, 0.056 * factor, 0.05 * factor);

        for (const first of person.arms)
        {
            // the top of the arm, rounded into the shoulder
            person.piece({ geo: ballGeo, color, x: 0, y: -0.005, z: 0, cast: true, on: first }).scale.set(0.064, 0.06, 0.064);

            if (everyday)
            {
                person.piece({ geo: sleeveGeo, color, x: 0, y: -0.14, z: 0, cast: true, on: first, seasons: NOT_SUMMER });
                person.piece({ geo: shortSleeveGeo, color, x: 0, y: -0.045, z: 0, cast: true, on: first, seasons: ['summer'] });
                person.piece({ geo: bareArmGeo, color: st.skin, x: 0, y: -0.15, z: 0, cast: true, on: first, seasons: ['summer'] });
                hand({ group: first, color: st.scarfC, factor: 1.18, seasons: ['winter'] });
                hand({ group: first, color: st.skin, factor: 1, seasons: ['spring', 'summer', 'fall'] });
            }
            else
            {
                person.piece({ geo: sleeveGeo, color, x: 0, y: -0.14, z: 0, cast: true, on: first });
                hand({ group: first, color: st.skin, factor: 1 });
            }
        }

        const placePiece2 = () =>
{
for (const left of person.legs)
        {
            const chooseColor = (): number =>
            {
                if (farmer)
                {
                    return DENIM;
                }

                if (person.look === 'yakuza')
                {
                    return SUIT_LEGS;
                }

                return st.legs;
            };

            person.piece({ geo: trouserGeo, color: chooseColor(), x: 0, y: -0.135, z: 0, cast: true, on: left });
            person.piece({ geo: shoeGeo, color: shoes, x: 0, y: -0.3, z: 0.025, cast: true, on: left }).scale.set(0.068, 0.072, 0.1);

            if (everyday)
            {
                person.piece({ geo: shinGeo, color: st.skin, x: 0, y: -0.19, z: 0, cast: true, on: left, seasons: ['summer'] });
            }

            if (everyday || farmer)
            {
                const boots = farmer ? undefined : ['winter'] as Season[];
                person.piece({ geo: bootGeo, color: shoes, x: 0, y: -0.235, z: 0.004, cast: true, on: left, seasons: boots });

                if (!farmer)
                {
                    person.piece({ geo: bootCuffGeo, color: st.fur, x: 0, y: -0.18, z: 0.004, cast: true, on: left, seasons: boots }).rotation.x = Math.PI / 2;
                }
            }
        }
};
placePiece2();
    }
