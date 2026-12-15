import { Group, type Mesh, type Object3D, SphereGeometry } from 'three';
import { type Beast, BEASTS, type Kit, type Look } from './creatures';
import { isHigh, onQuality } from './graphics';
import { Build, dice, K, letGo, quietly, shade } from './kit';

const RIKISHI_MODEL_BUILD_COUNT = 7;
const FINER_BUILD_COUNT         = 4;
const SET_WEIGHT_THRESHOLD      = 1e-6;
const DRESS_AS_THRESHOLD        = 1e-6;

const SKIN = 0xF3C9A4;
const HAIR = 0x15130F;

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
const ROUND        = quietly(() => new SphereGeometry(1, 16, 12));

const add = <Item extends Object3D>(object: Object3D, object2: Item) =>
{
    object.add(object2);

    return object2;
};

// The dice High's finer things are made on: their own, so the scenery's are drawn as they always were.
const fineDice = dice(0xF1E5);

const bone = ({ object, x, y, z }: { object: Object3D; x: number; y: number; z: number }) =>
{
    const group = add(object, new Group());
    group.position.set(x, y, z);

    return group;
};

interface Part { at: Object3D; make: (build: Build) => void; m?: Mesh }
type Recipe = (options: { build: Build; skin: number; belt: number; item: number }) => void;

export class RikishiModel extends Group
{

    readonly legs: { s: number; hip: Group; knee: Group; foot: Group }[] = [];

    readonly arms:  { s: number; sh: Group; el: Group; hand: Group }[] = [];
    readonly hips:  Group;
    readonly spine: Group;
    readonly neck:  Group;

    private body: Group;

    private fringe: Group;

    readonly bellyAt: Group;
    readonly chestAt: Group;
    private parts:    { at: Group; make: Recipe; m?: Mesh }[] = [];
    // High's finer things (graphics.ts), each bone's in a mesh of its own: shown on High only.
    private fines:    { at: Group; make: Recipe; m?: Mesh }[] = [];
    private skin:     number;
    private belt:     number;

    private look:  Look;
    // The creature's own bones and parts (gone when he changes), and what moves them.
    private bones: Group[] = [];
    private extra: Part[] = [];
    private beast: Beast | null = null;
    private clock = 0;

    puff = 0;
    puffTo = 0;
    agitate = 0;

    item = 1;
    private jig = 0;
    private jv = 0;

    constructor(belt: number, skin = SKIN)
    {
        super();
        this.skin = skin;
        this.belt = belt;
        this.look = { skin, belt };
        this.body = bone({ object: this, x: 0, y: 0, z: 0 });
        this.hips = bone({ object: this.body, x: 0, y: THIGH + SHIN + ANKLE, z: 0 });

        this.addLegs();

        this.part(this.hips, ({ build, skin: sk, belt: bl, item: item2 }) =>
        {
            const height = 0.19 + 0.06 * (item2 - 1);

            for (const scale3 of [-1, 1])
            {
                build.add({ geo: ROUND, color: sk, x: scale3 * 0.12 * item2, y: -0.09, z: -0.13 * item2, rot: null, scale: [0.2 * item2, 0.2, 0.17 * item2] });
            }

            build.add({ geo: ROUND, color: bl, x: 0, y: -0.01, z: 0, rot: null, scale: [0.42 * item2, height, 0.34 * item2] });
            build.add({ geo: K.post, color: bl, x: 0, y: -0.01, z: 0, rot: null, scale: [0.4 * item2, height + 0.01, 0.32 * item2] });
            build.add({ geo: K.post, color: shade(bl, 0.8), x: 0, y: 0.1, z: 0, rot: null, scale: [0.405 * item2, 0.03, 0.325 * item2] });
            build.add({ geo: ROUND, color: bl, x: 0, y: -0.13, z: 0.33 * item2 - 0.02, rot: null, scale: [0.12, 0.16, 0.06] });
            build.add({ geo: ROUND, color: bl, x: 0, y: 0.05, z: -0.32 * item2, rot: null, scale: [0.13, 0.1, 0.06] });
            build.add({ geo: ROUND, color: bl, x: 0, y: -0.13, z: -0.31 * item2, rot: null, scale: [0.085, 0.2, 0.05] });
        });
        this.fringe = bone({ object: this.hips, x: 0, y: -0.07, z: 0.36 });
        this.part(this.fringe, ({ build, belt: bl }) =>
        {
            for (let i = 0; i < RIKISHI_MODEL_BUILD_COUNT; i++)
            {
                build.add({ geo: K.post, color: shade(bl, 0.9), x: (i - 3) * 0.045, y: -0.135, z: 0, rot: null, scale: [0.012, 0.27, 0.012] });
            }
        });
        this.spine = bone({ object: this.hips, x: 0, y: 0.07, z: 0 });
        this.bellyAt = bone({ object: this.spine, x: 0, y: 0.23, z: 0.1 });
        this.part(this.bellyAt, ({ build, skin: sk, item: item2 }) => build.add({ geo: ROUND, color: this.look.under ?? sk, x: 0, y: 0, z: 0, rot: null, scale: [0.42 * item2, 0.31, 0.38 * item2] }));
        this.chestAt = bone({ object: this.spine, x: 0, y: 0.5, z: 0 });
        this.addChest();

        this.neck = bone({ object: this.spine, x: 0, y: 0.74, z: 0.03 });
        this.part(this.neck, ({ build, skin: sk }) =>
        {
            if (this.look.kind)
            {
                return;
            }

            const champ = this.belt === CHAMP_BELT;
            build.add({ geo: ROUND, color: sk, x: 0, y: 0.13, z: 0, rot: null, scale: [0.21, 0.205, 0.2] });
            build.add({ geo: ROUND, color: HAIR, x: 0, y: 0.18, z: -0.035, rot: null, scale: [0.212, 0.18, 0.19] });

            addPost();

            function addPost()
            {
                for (const scale3 of [-1, 1])
                {
                    build.add({ geo: K.dot, color: 0x1B2733, x: scale3 * 0.07, y: 0.14, z: 0.185, rot: null, scale: [0.026, 0.03, 0.02] });

                    if (champ)
                    {
                        build.add({ geo: K.post, color: HAIR, x: scale3 * 0.074, y: 0.193, z: 0.181, rot: [0, 0, scale3 * 0.1 + Math.PI / 2], scale: [0.021, 0.055, 0.02] });
                    }
                    else
                    {
                        build.add({ geo: K.post, color: HAIR, x: scale3 * 0.075, y: 0.195, z: 0.18, rot: [0, 0, scale3 * -0.25], scale: [0.04, 0.022, 0.02] });
                    }

                    build.add({ geo: K.dot, color: champ ? 0xEDAE98 : 0xF09A86, x: scale3 * 0.13, y: 0.08, z: 0.14, rot: null, scale: champ ? [0.034, 0.022, 0.02] : [0.04, 0.028, 0.02] });
                }

                if (champ)
                {
                // (an easy smile: a wide, shallow curve, drawn in short strokes laid along it on the face)
                    for (let i = -2; i <= 2; i++)
                    {
                        const angle = i * 0.11;
                        const x     = 0.17 * Math.sin(angle);
                        const y     = 0.23 - 0.17 * Math.cos(angle);
                        const z     = 0.2 * Math.sqrt(Math.max(0, 1 - (x / 0.21) ** 2 - ((y - 0.13) / 0.205) ** 2)) + 0.001;
                        build.add({ geo: K.post, color: 0x7A2E26, x, y, z, rot: [0, -x * 2, angle + Math.PI / 2], scale: [0.0085, 0.021, 0.006] });
                    }
                }
                else
                {
                    build.add({ geo: K.post, color: 0x7A2E26, x: 0, y: 0.055, z: 0.19, rot: null, scale: [0.03, 0.014, 0.01] });
                }
            }

            // the topknot: a ginkgo leaf folded forward over the crown, and its white tie
            build.add({ geo: K.post, color: HAIR, x: 0, y: 0.345, z: -0.02, rot: null, scale: [0.028, 0.05, 0.04] });
            build.add({ geo: ROUND, color: HAIR, x: 0, y: 0.36, z: 0.07, rot: null, scale: [0.11, 0.028, 0.075] });
            build.add({ geo: K.post, color: champ ? CHAMP_BELT : 0xF2EEE6, x: 0, y: 0.35, z: 0.015, rot: null, scale: [0.03, 0.03, 0.007] });
        });

        this.addArms();

    }
    private addChest()
    {
        const chest = (sk: number) => (this.look.kind === 'crab' || this.look.kind === 'puffer' || this.look.kind === 'shark' ? this.look.under! : sk);
        this.part(this.chestAt, ({ build, skin: sk, item: item2 }) => build.add({ geo: ROUND, color: chest(sk), x: 0, y: 0, z: 0, rot: null, scale: [0.44 * item2, 0.3, 0.36 * item2] }));
        this.part(this.spine, ({ build, skin: sk }) =>
        {
            for (const scale3 of [-1, 1])
            {
                build.add({ geo: ROUND, color: chest(sk), x: scale3 * 0.17, y: 0.5, z: 0.2, rot: null, scale: [0.16, 0.12, 0.12] });
            }
        });
    }
    private addArms()
    {

        for (const scale3 of [1, -1])
        {
            const sh   = bone({ object: this.spine, x: 0.44 * scale3, y: 0.56, z: 0 });
            const el   = bone({ object: sh, x: 0, y: -0.27, z: 0 });
            const hand = bone({ object: el, x: 0, y: -0.25, z: 0.01 });
            this.part(sh, ({ build, skin: sk }) => build.add({ geo: ROUND, color: sk, x: 0, y: -0.12, z: 0, rot: null, scale: [0.125, 0.18, 0.125] }));
            this.part(el, ({ build, skin: sk }) =>
            {
                build.add({ geo: ROUND, color: sk, x: 0, y: -0.11, z: 0, rot: null, scale: [0.095, 0.14, 0.095] });

                if (this.hands)
                {
                    build.add({ geo: ROUND, color: sk, x: 0, y: -0.25, z: 0.01, rot: null, scale: [0.08, 0.075, 0.07] });
                }
            });
            this.arms.push({ s: scale3, sh, el, hand });
        }

        this.finer();
        onQuality(() =>
        {
            for (const point of this.fines)
            {
                if (point.m)
                {
                    point.m.visible = isHigh();
                }
            }
        });
        this.scale.setScalar(1.05);
        this.setWeight(150);
        this.apply(P0, 0);

    }
    private addLegs()
    {

        for (const scale2 of [1, -1])
        {
            const hip  = bone({ object: this.hips, x: 0.19 * scale2, y: 0, z: 0 });
            const knee = bone({ object: hip, x: 0, y: -THIGH, z: 0 });
            const foot = bone({ object: knee, x: 0, y: -SHIN, z: 0 });
            // the thigh, and the belt round the top of it, so the belt goes with the leg
            this.part(hip, ({ build, skin: sk, belt: bl, item: item2 }) =>
            {
                build.add({ geo: ROUND, color: sk, x: 0, y: -0.12, z: 0, rot: null, scale: [0.19 * item2, 0.2, 0.2 * item2] });
                build.add({ geo: ROUND, color: bl, x: 0, y: -0.05, z: 0, rot: null, scale: [0.205 * item2, 0.12, 0.215 * item2] });
            });
            this.part(knee, ({ build, skin: sk }) => build.add({ geo: ROUND, color: sk, x: 0, y: -0.11, z: 0, rot: null, scale: [0.14, 0.16, 0.15] }));
            this.part(foot, ({ build, skin: sk }) => build.add({ geo: ROUND, color: sk, x: 0, y: -0.035, z: 0.05, rot: null, scale: [0.1, 0.045, 0.15] }));
            this.legs.push({ s: scale2, hip, knee, foot });
        }

    }
    private part(at: Group, make: Recipe)
    {
        this.parts.push({ at, make });
    }
    private fine(at: Group, make: Recipe)
    {
        this.fines.push({ at, make });
    }

    private finer()
    {
        const man = () => !this.look.kind;
        this.fine(this.neck, ({ build, skin: sk }) =>
        {
            if (!man())
            {
                return;
            }

            for (const scale2 of [-1, 1])
            {
                build.add({ geo: K.ball, color: sk, x: scale2 * 0.205, y: 0.13, z: -0.005, rot: null, scale: [0.035, 0.05, 0.03] });
                build.add({ geo: K.dot, color: 0xFFFFFF, x: scale2 * 0.07 + 0.009, y: 0.151, z: 0.2, rot: null, scale: 0.006 });
            }

            build.add({ geo: K.ball, color: shade(sk, 0.94), x: 0, y: 0.105, z: 0.2, rot: null, scale: [0.032, 0.028, 0.03] });
        });
        this.fine(this.bellyAt, ({ build, skin: sk, item: item2 }) =>
        {
            build.add({ geo: K.dot, color: shade(this.look.under ?? sk, 0.72), x: 0, y: -0.04, z: 0.375 * item2, rot: null, scale: [0.018, 0.024, 0.01] });
        });
        this.fine(this.hips, ({ build, belt: bl, item: item2 }) =>
        {
            build.add({ geo: K.post, color: shade(bl, 0.7), x: 0, y: -0.06, z: 0, rot: null, scale: [0.41 * item2, 0.016, 0.33 * item2] });
        });

        for (const leg of this.legs)
        {
            this.fine(leg.foot, ({ build, skin: sk }) =>
            {
                if (!man())
                {
                    return;
                }

                for (let i = 0; i < FINER_BUILD_COUNT; i++)
                {
                    build.add({ geo: K.dot, color: shade(sk, 0.97), x: (i - 1.5) * 0.04 * leg.s, y: -0.055, z: 0.185 - Math.abs(i - 1.5) * 0.01, rot: null, scale: [0.022, 0.02, 0.026] });
                }
            });
        }

        for (const arm of this.arms)
        {
            this.fine(arm.el, ({ build, skin: sk }) =>
            {
                if (this.hands)
                {
                    build.add({ geo: K.ball, color: sk, x: -arm.s * 0.045, y: -0.23, z: 0.06, rot: null, scale: [0.03, 0.04, 0.03] });
                }
            });
        }
    }

    private hands = true;

    private bakeAll()
    {
        quietly(() =>
        {
            // the last creature's bones and parts go, and he stands as a man again
            for (const bone2 of this.bones)
            {
                bone2.removeFromParent();
            }

            for (const point of this.extra)
            {
                point.at.remove(point.m!);
                point.m!.geometry.dispose();
            }

            this.bones = [];
            this.extra = [];
            this.beast = null;
            this.hands = true;
            this.neck.position.set(0, 0.74, 0.03);
            this.chestAt.scale.set(1, 1, 1);
            this.arms.forEach(arm =>
            {
                arm.sh.position.x = arm.s * (0.32 + 0.12 * this.item);
            });
            const kind = this.look.kind;

            const addPart2 = () =>
            {
                if (kind)
                {
                    const kit: Kit = {
                        r:    this,
                        bone: ({ object, x, y, z, rot, scale }) =>
                        {
                            const group = bone({ object, x, y, z });

                            if (rot)
                            {
                                group.rotation.set(...rot);
                            }

                            if (scale)
                            {
                                group.scale.setScalar(scale);
                            }

                            this.bones.push(group);

                            return group;
                        },
                        part: (at, make) =>
                        {
                            const build = new Build();
                            make(build);
                            this.extra.push({ at, make, m: add(at, build.mesh({ cast: true })) });
                        },
                    };
                    this.beast = BEASTS[kind](kit, this.look);
                    this.hands = this.beast.hands;
                }

                for (const part2 of this.parts)
                {
                    if (part2.m)
                    {
                        part2.at.remove(part2.m);
                        part2.m.geometry.dispose();
                        part2.m = undefined;
                    }

                    const build = new Build();
                    part2.make({ build, skin: this.skin, belt: this.belt, item: this.item });

                    if (!build.empty)
                    {
                        part2.m = add(part2.at, build.mesh({ cast: true }));
                    }
                }
            };

            addPart2();
        });
        // (High's finer things: small, so they cast no shadow)
        quietly(() =>
        {
            for (const point of this.fines)
            {
                if (point.m)
                {
                    point.at.remove(point.m);
                    point.m.geometry.dispose();
                    point.m = undefined;
                }

                const build = new Build();
                point.make({ build, skin: this.skin, belt: this.belt, item: this.item });

                if (!build.empty)
                {
                    point.m = add(point.at, build.mesh({ cast: false }));
                    point.m.visible = isHigh();
                    letGo(point.m);
                }
            }
        }, fineDice);
    }

    get kind()
    {
        return this.look.kind;
    }

    get girth()
    {
        return this.item * (1 + 0.32 * this.puff);
    }

    setWeight(kg: number)
    {
        const item2 = 0.9 + (kg - 110) / 140;

        if (Math.abs(item2 - this.item) < SET_WEIGHT_THRESHOLD && this.parts[0].m)
        {
            return;
        }

        this.weigh(item2);
        this.bakeAll();
    }
    private weigh(item2: number)
    {
        this.item = item2;
        this.legs.forEach(leg =>
        {
            leg.hip.position.x = leg.s * 0.19 * item2;
        });
        this.fringe.position.z = 0.35 * item2 + 0.01;
        this.bellyAt.position.z = 0.05 + 0.05 * item2;
    }

    dress(belt: number, skin = SKIN)
    {
        this.dressAs({ skin, belt });
    }

    dressAs(look: Look, kg?: number)
    {
        const item2 = kg === undefined ? this.item : 0.9 + (kg - 110) / 140;

        if (look.kind === this.look.kind && look.skin === this.skin && look.belt === this.belt && Math.abs(item2 - this.item) < DRESS_AS_THRESHOLD)
        {
            return;
        }

        this.look = look;
        this.skin = look.skin;
        this.belt = look.belt;
        this.puff = this.puffTo = 0;

        if (kg !== undefined)
        {
            this.weigh(item2);
        }

        this.bakeAll();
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

        const applyBeast = () =>
        {
            if (this.beast)
            {
                this.beast.anim?.(this.clock, dt, point);
            }
            else
            {
                this.idle(this.clock);
            }
        };

        applyBeast();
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
