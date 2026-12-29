import { type Box3, Group, type Object3D, Vector3 } from 'three';
import { BEASTS, type Kind } from './creatures';
import type { Beast } from './creatures/beast';
import { boneAt } from './creatures/bones';
import { quietly } from './kit';
import { letGoOf } from './models/jointed';
import { boxUnder, figureOf, type Worn } from './rikishi/figure';
import { type Head, type Man, wornByMan } from './rikishi/man';
import { itemOf, shoulderOf } from './rikishi/weight';

export const CHAMP      = 'Chunkos';
export const CHAMP_BELT = 0xE0552F;

export const LOCAL_BELTS = [0x2C3A6B, 0x2F6B4F, 0x6B4A2C, 0x3A6B7A, 0x8A3A6B];

export interface Pose {
    bend: number; twist: number; side: number; head: number;
    l0x: number; l0z: number; l0k: number; l1x: number; l1z: number; l1k: number;
    a0x: number; a0z: number; a0e: number; a1x: number; a1z: number; a1e: number;
    up: number; sq: number; pitch: number; roll: number; seat: number;
}
const P0: Pose = {
    bend:  0.06, twist: 0, side:  0, head:  0, l0x:   0, l0z:   0.14, l0k:   0, l1x:   0, l1z:   0.14, l1k:   0,
    a0x:   0, a0z:   0, a0e:   0.15, a1x:   0, a1z:   0, a1e:   0.15, up:    0, sq:    1, pitch: 0, roll:  0, seat:  0,
};

export const pose = (partial: Partial<Pose> = {}): Pose => ({ ...P0, ...partial });

export function mixPose(first: Pose, second: Pose, factor: number): Pose
{
    const radius = { ...first };

    for (const key in P0)
    {
        const count = key as keyof Pose;
        radius[count] = first[count] + (second[count] - first[count]) * factor;
    }

    return radius;
}

export const THIGH = 0.26;
export const SHIN  = 0.24;
export const ANKLE = 0.07;
const HIPS_UP      = THIGH + SHIN + ANKLE;
const SPINE_UP     = 0.07;
const NECK         = { up: 0.74, out: 0.03 };
const SAME         = 1e-6;

const toNeck = quietly(() => new Vector3(0, -HIPS_UP - SPINE_UP - NECK.up, -NECK.out));

interface Creature { kind: Kind; kg: number }
type Look = Man | Creature;

export class RikishiModel extends Group
{
    // The first of each pair is on his left hand's side, at +x, which the models call Right.
    readonly legs:    { s: number; hip: Group; knee: Group; foot: Group }[];
    readonly arms:    { s: number; sh: Group; el: Group; hand: Group }[];
    readonly hips:    Group;
    readonly spine:   Group;
    readonly neck:    Group;
    readonly bellyAt: Group;
    readonly chestAt: Group;
    readonly fringe:  Group;

    private readonly body: Group;
    // Every bone a man has: what else hangs on them belongs to the creature he is.
    private readonly bones = new Set<Object3D>();

    private look:   Look;
    private worn:   Worn | null = null;
    private beast:  Beast | null = null;
    private figure: Group | null = null;
    private clock = 0;

    puff = 0;
    puffTo = 0;
    agitate = 0;

    item = 1;
    private jig = 0;
    private jv = 0;

    constructor(belt: number, kg: number, head: Head = 'headRival')
    {
        super();
        this.look = { belt, kg, head };
        this.body = boneAt(this, [0, 0, 0]);
        this.hips = boneAt(this.body, [0, HIPS_UP, 0]);
        this.fringe = boneAt(this.hips, [0, -0.07, 0.36]);
        this.spine = boneAt(this.hips, [0, SPINE_UP, 0]);
        this.bellyAt = boneAt(this.spine, [0, 0.23, 0.1]);
        this.chestAt = boneAt(this.spine, [0, 0.5, 0]);
        this.neck = boneAt(this.spine, [0, NECK.up, NECK.out]);
        this.legs = [1, -1].map(side => this.legOn(side));
        this.arms = [1, -1].map(side => this.armOn(side));
        this.traverse(object => this.bones.add(object));
        this.scale.setScalar(1.05);
        this.become(this.look);
        this.apply(P0, 0);
    }

    private legOn(side: number)
    {
        const hip  = boneAt(this.hips, [0.19 * side, 0, 0]);
        const knee = boneAt(hip, [0, -THIGH, 0]);
        const foot = boneAt(knee, [0, -SHIN, 0]);

        return { s: side, hip, knee, foot };
    }

    private armOn(side: number)
    {
        const sh   = boneAt(this.spine, [0.44 * side, 0.56, 0]);
        const el   = boneAt(sh, [0, -0.27, 0]);
        const hand = boneAt(el, [0, -0.25, 0.01]);

        return { s: side, sh, el, hand };
    }

    get kind()
    {
        return 'kind' in this.look ? this.look.kind : undefined;
    }

    get girth()
    {
        return this.item * (1 + 0.32 * this.puff);
    }

    dress(belt: number, kg: number, head: Head = 'headRival')
    {
        this.change({ belt, kg, head });
    }

    dressAs(kind: Kind, kg = BEASTS[kind].kg)
    {
        this.change({ kind, kg });
    }

    private change(look: Look)
    {
        if (!isSame(look, this.look))
        {
            this.become(look);
        }
    }

    private become(look: Look)
    {
        quietly(() =>
        {
            this.undress();
            this.look = look;
            this.puff = this.puffTo = 0;

            if ('kind' in look)
            {
                this.wearCreature(look);
            }
            else
            {
                this.weigh(look.kg);
                this.worn = wornByMan(this, look);
            }

            this.figure = figureOf(this.worn!, { home: this, bones: this.bones });
        });
    }

    // The last creature's bones and parts go, and he stands as a man again.
    private undress()
    {
        if (this.figure)
        {
            letGoOf(this.figure);
        }

        for (const own of this.bones)
        {
            own.remove(...own.children.filter(child => !this.bones.has(child)));
        }

        this.beast = null;
        this.neck.position.set(0, NECK.up, NECK.out);
        this.neck.rotation.set(0, 0, 0);
        this.chestAt.scale.set(1, 1, 1);
    }

    private wearCreature({ kind, kg }: Creature)
    {
        const { model, broad, grow } = BEASTS[kind];
        this.weigh(kg, broad);
        this.beast = grow(this);
        this.worn = { model, hung: this.beast.hung };
    }

    private weigh(kg: number, broad = 0)
    {
        const item = itemOf(kg);
        this.item = item;
        this.fringe.position.z = 0.35 * item + 0.01;
        this.bellyAt.position.z = 0.05 + 0.05 * item;

        for (const { s: side, hip } of this.legs)
        {
            hip.position.x = side * 0.19 * item;
        }

        for (const { s: side, sh } of this.arms)
        {
            sh.position.x = side * (shoulderOf(item) + broad);
        }
    }

    // What his head takes up, with all that hangs on it.
    headBox(box: Box3)
    {
        return boxUnder(this.neck, this.worn!, box).translate(toNeck).applyMatrix4(this.neck.matrixWorld);
    }

    kick(value: number)
    {
        this.jv += value;
    }

    apply(point: Pose, dt: number)
    {
    // the pelvis takes part of the bend, lean and turn, and the belt with it; the legs are set against it
        const placeTilt = () =>
        {
            const tilt = Math.max(-0.3, Math.min(0.55, point.bend * 0.5));
            const lean = point.side * 0.4;
            const turn = point.twist * 0.4;
            let drop   = 0;
            this.legs.forEach((leg, i) =>
            {
                const x      = i ? point.l1x : point.l0x;
                const z      = i ? point.l1z : point.l0z;
                const factor = i ? point.l1k : point.l0k;
                leg.hip.rotation.set(-x - tilt, -turn, leg.s * z - lean);
                leg.knee.rotation.x = factor;
                leg.foot.rotation.set(x - factor, 0, -leg.s * z * 0.85);
                drop = Math.max(drop, (THIGH * Math.cos(x) + SHIN * Math.cos(x - factor)) * Math.cos(z) + ANKLE);
            });
            this.hips.position.y = drop + (0.21 - drop) * point.seat;
            this.hips.rotation.set(tilt, turn, lean);
            this.spine.rotation.set(point.bend - tilt, point.twist - turn, point.side - lean);
            this.neck.rotation.x = point.head;
            this.arms.forEach((arm, i) =>
            {
                arm.sh.rotation.set(-(i ? point.a1x : point.a0x), 0, arm.s * (0.2 + (i ? point.a1z : point.a0z)));
                arm.el.rotation.x = -(i ? point.a1e : point.a0e);
                arm.sh.scale.set(1, 1, 1);
            });
            const wide = 1 + (1 - point.sq) * 0.6;
            this.body.scale.set(wide, point.sq, wide);
            this.body.rotation.set(point.pitch, 0, point.roll);
            this.body.position.y = point.up;
            // the belly: a spring, set off by every knock
            this.jv += (-this.jig * 260 - this.jv * 10) * dt;
            this.jig += this.jv * dt;
            this.bellyAt.scale.set(1 - this.jig * 0.45, 1 + this.jig, 1);
            // the fringe hangs plumb, swinging a little with the belly
            this.fringe.rotation.set(Math.max(-1.2, Math.min(1.2, -(tilt + point.pitch))) + this.jig * 1.5, 0, -lean - point.roll * 0.8);
            // and the creature's own parts: tentacles, whiskers, claws, tails, a puffer's swelling
            this.clock += dt;
        };

        placeTilt();

        if (this.beast)
        {
            this.beast.anim(this.clock, dt, point);
        }
        else
        {
            this.idle(this.clock);
        }
    }

    private idle(time: number)
    {
        const sine = Math.sin(time * 1.7);
        this.chestAt.scale.set(1 + 0.012 * sine, 1 + 0.035 * sine, 1 + 0.025 * sine);
        this.bellyAt.scale.z *= 1 + 0.025 * sine;
        this.neck.position.y = 0.74 + 0.012 * sine;
        this.neck.rotation.y = 0.28 * Math.sin(time * 0.45) * Math.sin(time * 0.13 + 1);
        this.arms.forEach(arm =>
        {
            arm.sh.rotation.z += arm.s * 0.035 * sine;
        });
    }
}

function isSame(first: Look, second: Look)
{
    if (Math.abs(first.kg - second.kg) > SAME)
    {
        return false;
    }

    if ('kind' in first || 'kind' in second)
    {
        return 'kind' in first && 'kind' in second && first.kind === second.kind;
    }

    return first.belt === second.belt && first.head === second.head;
}
