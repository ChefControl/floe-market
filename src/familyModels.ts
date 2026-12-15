import { BufferGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, RepeatWrapping, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { apart, dice, quietly } from './kit';
import { castsWhenSeen } from './levelCull';
import { canvasTex, G, mesh } from './render';
import type { XZ } from './util';

export const MAMA_STEP_COUNT           = 11;
export const FLOWERS_STEP_COUNT        = 5;
export const TIER_DISTANCE_THRESHOLD   = 0.25;
export const TIER_DISTANCE_THRESHOLD_2 = 0.1;
export const TIER_DISTANCE_THRESHOLD_3 = 0.04;
export type Host = 'eddie' | 'harry' | 'tommy';
const GOLD             = 0xF2C14E;
const SHADES           = 0x15181D;
const TROUSERS         = 0x24242C;
const SHOES            = 0x15151A;
const CREASE           = 0x34343F;
const CUFF             = 0x2C2C36;
const SOLE             = 0x0A0A0C;
const POCKET           = 0xF2EEE2;
const coatAt           = (y: number) => (0.3 - (y - 0.3) / 0.6 * 0.08) * 1.05;
export const shapeDice = dice(0x5AD0F);
const fineDice         = dice(0xF1AE);
// High's finer pieces' materials, their own (render.ts' shared ones are made when they always were).
const fineMats                                   = new Map<number, MeshLambertMaterial>();
const [cuffGeo, hemGeo, trouserGeo, cuffRingGeo] = apart(() => [
    new TorusGeometry(0.058, 0.011, 5, 12), new TorusGeometry(0.3, 0.012, 4, 24),
    // (a trouser leg, round, as wide as Low's block at the hip and narrowing a little to the cuff, and the cuff's turn-up)
    new CylinderGeometry(0.072, 0.064, 0.3, 10), new TorusGeometry(0.064, 0.012, 4, 14),
], dice(0xC0FF));
export const lidGeo   = new SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const chainGeo        = new TorusGeometry(0.11, 0.012, 4, 12, Math.PI);
export const frownGeo = new TorusGeometry(0.07, 0.013, 5, 12, Math.PI);
const browGeo         = new TorusGeometry(0.034, 0.0065, 5, 12, Math.PI * 0.7);
const brimGeo         = new CylinderGeometry(0.37, 0.37, 0.025, 16);
const crownGeo        = new CylinderGeometry(0.2, 0.23, 0.2, 14);
const bandGeo         = new CylinderGeometry(0.233, 0.233, 0.05, 14);

export const put = <Item extends Object3D>(parent: Object3D, model: Item) =>
{
    parent.add(model);

    return model;
};

export function cloth(draw: (context: CanvasRenderingContext2D, width: number, height2: number) => void, rx: number, ry: number)
{
    const tex2 = canvasTex(64, 64, draw).tex;
    tex2.wrapS = tex2.wrapT = RepeatWrapping;
    tex2.repeat.set(rx, ry);

    return new MeshLambertMaterial({ map: tex2 });
}

const PINSTRIPE = cloth((context, width, height2) =>
{
    context.fillStyle = '#2C3446';
    context.fillRect(0, 0, width, height2);
    context.fillStyle = '#5E6880';

    for (let x = 4; x < width; x += 16)
    {
        context.fillRect(x, 0, 2, height2);
    }
}, 5, 2);

export const TWEED = cloth((context, width, height2) =>
{
    context.fillStyle = '#6B5236';
    context.fillRect(0, 0, width, height2);
    context.fillStyle = '#7F6545';

    for (let i = 0; i < width; i += 16)
    {
        context.fillRect(i, 0, 3, height2);
        context.fillRect(0, i, width, 3);
    }

    context.fillStyle = '#5A4430';

    for (let i = 8; i < width; i += 16)
    {
        context.fillRect(i, 0, 1, height2);
        context.fillRect(0, i, width, 1);
    }
}, 4, 2);

export const QUEEN = canvasTex(64, 90, (context, width) =>
{
    context.fillStyle = '#F5F0E2';
    context.fillRect(0, 0, width, 90);
    context.fillStyle = '#B23A2E';
    context.font = 'bold 40px Georgia, serif';
    context.textAlign = 'center';
    context.fillText('Q', width / 2, 60);
    context.font = '18px serif';
    context.fillText('♥', 12, 20);
}).tex;
interface Dress { coat: number | MeshLambertMaterial; lapel: number; shirt: number; hand: number }

export class Hood extends Group
{
    readonly head = new Group();
    readonly arms: Group[] = [];
    readonly body = new Group();
    readonly legs: Group[] = [];
    talking = false;

    watch: XZ | null = null;
    private time = 0;
    private turn = 0;

    private talk = 0;
    private lift = 0;
    private bob = 0;
    private said = 0;
    constructor(dress: Dress)
    {
        super();
        // (a few thousand triangles of shadow each: cast only while he could be seen, levelCull.ts)
        castsWhenSeen(this);

        const addCoat = () =>
        {
            for (const scale2 of [-1, 1])
            {
                const group = put(this, new Group());
                group.position.set(scale2 * 0.1, 0.3, 0);
                this.legs.push(group);
                const leg  = put(group, mesh({ geo: G.leg, material: TROUSERS, x: 0, y: -0.15, z: 0, cast: true }));
                const shoe = put(group, mesh({ geo: G.box, material: SHOES, x: 0, y: -0.28, z: 0.04, cast: true }));
                shoe.scale.set(0.13, 0.06, 0.22);
                // (Low's block of a trouser leg and shoe: High's are round, dressLeg)
                leg.userData.lowOnly = shoe.userData.lowOnly = true;
                this.dressLeg({ group, leg, shoe, standing: true });
            }

            this.add(this.body);
            const coat = put(this.body, mesh({ geo: G.body, material: dress.coat, x: 0, y: 0.6, z: 0, cast: true }));
            coat.scale.set(1.12, 1, 1.05);
            put(this.body, mesh({ geo: G.sphere, material: dress.coat, x: 0, y: 0.895, z: 0, cast: true })).scale.set(0.252, 0.085, 0.235);
            put(this.body, mesh({ geo: G.sphere, material: dress.shirt, x: 0, y: 0.77, z: 0.205 })).scale.set(0.07, 0.15, 0.035);

            const addDress = () =>
            {
                for (const scale3 of [-1, 1])
                {
                    const lapel = put(this.body, mesh({ geo: G.sphere, material: dress.lapel, x: scale3 * 0.085, y: 0.76, z: 0.232 }));
                    lapel.scale.set(0.045, 0.15, 0.014);
                    lapel.rotation.set(-0.3, 0, -scale3 * 0.38);
                    const collar = put(this.body, mesh({ geo: G.sphere, material: dress.lapel, x: scale3 * 0.165, y: 0.95, z: 0 }));
                    collar.scale.set(0.04, 0.09, 0.115);
                    collar.rotation.z = scale3 * 0.25;
                    // arms hanging, a little forward, the hands at the coat's hem
                    const first = put(this.body, new Group());
                    first.position.set(scale3 * 0.29, 0.86, 0.02);
                    first.rotation.set(-0.12, 0, scale3 * 0.1);
                    put(first, mesh({ geo: G.sphere, material: dress.coat, x: 0, y: 0, z: 0, cast: true })).scale.setScalar(0.075);
                    put(first, mesh({ geo: G.cyl, material: dress.coat, x: 0, y: -0.16, z: 0, cast: true })).scale.set(0.06, 0.32, 0.06);
                    put(first, mesh({ geo: G.sphere, material: dress.coat, x: 0, y: -0.32, z: 0 })).scale.set(0.066, 0.03, 0.066);
                    put(first, mesh({ geo: G.sphere, material: dress.hand, x: 0, y: -0.36, z: 0.01, cast: true })).scale.setScalar(0.05);
                    this.arms.push(first);
                    // High's: the shirt's cuff showing at the sleeve's end, and a thumb
                    const af = fine(first);
                    finePiece({ to: af, geo: cuffGeo, color: dress.shirt, x: 0, y: -0.335, z: 0 }).rotation.x = Math.PI / 2;
                    finePiece({ to: af, geo: G.sphere, color: dress.hand, x: -scale3 * 0.026, y: -0.352, z: 0.04 }).scale.set(0.02, 0.026, 0.02);
                }
            };

            addDress();
        };

        addCoat();

        this.head.position.set(0, 0.92, 0);
        this.body.add(this.head);
        // High's: the coat's buttons, its front edge and hem, flaps over its pockets and a square in the breast pocket
        const bf   = fine(this.body);
        const trim = dress.lapel;

        placeHem();

        const sq = finePiece({ to: bf, geo: G.box, color: POCKET, x: 0.17, y: 0.81, z: coatAt(0.81) * 0.79 });
        sq.scale.set(0.045, 0.022, 0.01);
        sq.rotation.set(-0.1, 0.62, 0.1);

        function placeHem()
        {
            for (const y of [0.52, 0.62])
            {
                finePiece({ to: bf, geo: G.sphere, color: trim, x: 0, y, z: coatAt(y) + 0.004 }).scale.set(0.017, 0.017, 0.008);
            }

            finePiece({ to: bf, geo: G.box, color: trim, x: 0, y: 0.47, z: coatAt(0.47) - 0.002 }).scale.set(0.007, 0.34, 0.006);
            const hem = finePiece({ to: bf, geo: hemGeo, color: trim, x: 0, y: 0.315, z: 0, cast: true });
            hem.rotation.x = Math.PI / 2;
            hem.scale.set(1.12, 1.05, 1);

            for (const scale4 of [-1, 1])
            {
                const flap = finePiece({ to: bf, geo: G.box, color: trim, x: scale4 * 0.17, y: 0.5, z: coatAt(0.5) * 0.84 });
                flap.scale.set(0.1, 0.022, 0.012);
                flap.rotation.y = scale4 * 0.6;
            }
        }
    }

    private dressLeg({ group, leg, shoe, standing }: { group: Group; leg: Mesh; shoe: Mesh; standing: boolean })
    {
        {
            for (const object of group.children.filter(object => object.userData.fine))
            {
                object.removeFromParent();
            }
        }

        const lf = fine(group);
        leg.updateMatrix();
        shoe.updateMatrix();

        const on = (object: Object3D, at: Object3D) =>
        {
            object.updateMatrix();
            object.applyMatrix4(at.matrix);
        };

        // (in the trouser's own size: a box 0.13 by 0.3 by 0.15)
        placeFinePiece();

        on(finePiece({ to: lf, geo: trouserGeo, color: TROUSERS, x: 0, y: 0, z: 0, cast: true }), leg);
        const cuff = finePiece({ to: lf, geo: cuffRingGeo, color: CUFF, x: 0, y: -0.128, z: 0 });
        cuff.rotation.x = Math.PI / 2;
        on(cuff, leg);
        // (in the shoe's: a box a unit each way)
        const toe = finePiece({ to: lf, geo: G.sphere, color: SHOES, x: 0, y: 0.05, z: 0.04, cast: true });
        toe.scale.set(0.5, 0.62, 0.52);
        on(toe, shoe);
        const sole = finePiece({ to: lf, geo: G.box, color: SOLE, x: 0, y: -0.42, z: 0.02, cast: true });
        sole.scale.set(1.0, 0.24, 1.04);
        on(sole, shoe);

        function placeFinePiece()
        {
            if (standing)
            {
                const crease = finePiece({ to: lf, geo: G.box, color: CREASE, x: 0, y: 0.02, z: 0.068 });
                crease.scale.set(0.006, 0.22, 0.004);
                on(crease, leg);
            }
        }
    }

    sit(height2: number)
    {
        for (const left of this.legs)
        {
            left.rotation.x = -Math.PI / 2;
            left.position.y = height2;
            left.position.z = 0.02;
            const shin = put(left, mesh({ geo: G.leg, material: TROUSERS, x: 0, y: -0.28, z: -0.15, cast: true }));
            shin.rotation.x = Math.PI / 2;
            shin.userData.lowOnly = true;
            const shoe = left.children[1] as Mesh;
            shoe.position.set(0, -0.33, -0.31);
            shoe.rotation.x = Math.PI / 2;
            this.dressLeg({ group: left, leg: shin, shoe, standing: false });
        }

        this.body.position.y = height2 - 0.3;

        return this;
    }

    syllable()
    {
        this.lift = [0.8, 1, 0.6, 0.9][this.said++ % 4];
    }
    update(dt: number)
    {
        this.time += dt;
        // breathing, and a slow shift of weight
        this.body.scale.y = 1 + Math.sin(this.time * 1.7) * 0.012;
        this.body.rotation.z = Math.sin(this.time * 0.55) * 0.02;
        // his head turned to whoever's in front of him (as far as it goes), or back to the room
        let want = 0;

        if (this.watch)
        {
            const vector = this.getWorldPosition(tmp);
            want = Math.atan2(this.watch.x - vector.x, this.watch.z - vector.z) - this.rotation.y;
            want = Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(want), Math.cos(want))));
        }

        this.turn += (want - this.turn) * Math.min(1, dt * 5);
        // talking: his chin lifting on each syllable, and a slow tilt of the head from side to side
        this.talk += ((this.talking ? 1 : 0) - this.talk) * Math.min(1, dt * 4);
        this.lift *= Math.exp(-dt * 9);
        this.bob += (this.lift - this.bob) * Math.min(1, dt * 16);
        this.head.rotation.y = this.turn;
        this.head.rotation.x = -this.bob * 0.1 + this.talk * Math.sin(this.time * 2.3) * 0.025;
        this.head.rotation.z = this.talk * Math.sin(this.time * 1.6) * 0.05;
    }
}
const tmp = new Vector3();

export function eddie()
{
    const hood   = new Hood({ coat: 0x5E3A7E, lapel: 0x3C2456, shirt: 0x1A1A20, hand: 0x6E7B2C });
    const EEL    = 0x6E7B2C;
    const THROAT = 0x8E9940;
    const SPOT   = 0xD8CF6A;
    const HAT    = 0x18161C;
    const BROW   = 0x3B4614;
    const chain  = put(hood.body, mesh({ geo: chainGeo, material: GOLD, x: 0, y: 0.78, z: 0.24 }));
    chain.rotation.set(-0.3, 0, Math.PI);
    addJaw();

    return hood;

    function addJaw()
    {
        chain.scale.set(0.9, 1.1, 1);
        put(hood.body, mesh({ geo: G.sphere, material: 0xC8323A, x: -0.11, y: 0.835, z: 0.255 })).scale.setScalar(0.026);
        const group = put(hood.head, new Group());
        group.rotation.z = -0.07;
        put(group, mesh({ geo: G.cyl, material: EEL, x: 0, y: 0.17, z: 0, cast: true })).scale.set(0.14, 0.36, 0.13);
        put(group, mesh({ geo: G.cyl, material: THROAT, x: 0, y: 0.15, z: 0.045 })).scale.set(0.1, 0.3, 0.1);
        put(group, mesh({ geo: G.sphere, material: EEL, x: 0, y: 0.39, z: 0.08, cast: true })).scale.set(0.15, 0.135, 0.3);
        const jaw = put(group, mesh({ geo: G.sphere, material: THROAT, x: 0, y: 0.315, z: 0.1 }));
        jaw.scale.set(0.12, 0.046, 0.255);
        jaw.rotation.x = 0.04;

        addHat();

        function addHat()
        {
            addSmirk();

            const hat = put(group, new Group());
            hat.position.set(0, 0.513, 0.06);
            hat.rotation.set(-0.08, 0, 0.1);
            hat.add(mesh({ geo: new CylinderGeometry(0.155, 0.155, 0.012, 24), material: HAT, x: 0, y: 0, z: 0, cast: true }));
            const rim = put(hat, mesh({ geo: new TorusGeometry(0.152, 0.009, 6, 24), material: HAT, x: 0, y: 0.006, z: 0 }));
            rim.rotation.x = Math.PI / 2;
            hat.add(mesh({ geo: new CylinderGeometry(0.096, 0.104, 0.085, 20), material: HAT, x: 0, y: 0.048, z: 0, cast: true }));
            hat.add(mesh({ geo: new CylinderGeometry(0.106, 0.106, 0.024, 20), material: 0x7A4AA0, x: 0, y: 0.02, z: 0 }));
            const pinch = put(hat, mesh({ geo: new TorusGeometry(0.068, 0.011, 6, 20), material: 0x2A2730, x: 0, y: 0.09, z: 0 }));
            pinch.rotation.x = Math.PI / 2;

            function addSmirk()
            {
                for (const [angle, y] of [[0.4, 0.05], [-0.6, 0.12], [1.2, 0.2], [-1.3, 0.02], [2.2, 0.1], [-2.1, 0.18]])
                {
                    const sp = put(group, mesh({ geo: G.sphere, material: SPOT, x: Math.sin(angle) * 0.14, y, z: Math.cos(angle) * 0.13 }));
                    sp.scale.set(0.02, 0.02, 0.006);
                    // (facing straight out from his head: lookAt would take its aim in the world's coordinates, not his head's)
                    sp.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(Math.sin(angle) * 0.14, 0, Math.cos(angle) * 0.13).normalize());
                }

                const smirk = put(group, mesh({ geo: G.sphere, material: 0x2A1414, x: 0, y: 0.337, z: 0.112 }));
                smirk.scale.set(0.127, 0.009, 0.26);
                smirk.rotation.z = -0.1;
                put(group, mesh({ geo: G.sphere, material: new MeshLambertMaterial({ color: 0xE0AA30, emissive: 0x5A3A00 }), x: 0.045, y: 0.3305, z: 0.341 })).scale.set(0.008, 0.0034, 0.004);
                const glint = new MeshBasicMaterial({ color: 0xFFFFFF });

                for (const scale2 of [-1, 1])
                {
                    const x = scale2 * 0.075;
                    put(group, mesh({ geo: G.sphere, material: 0xF0DC6A, x, y: 0.455, z: 0.29 })).scale.setScalar(0.033);
                    put(group, mesh({ geo: G.sphere, material: 0x111111, x: x + 0.005, y: 0.452, z: 0.319 })).scale.set(0.012, 0.015, 0.006);
                    put(group, mesh({ geo: G.sphere, material: glint, x: x + 0.01, y: 0.449, z: 0.323 })).scale.setScalar(0.004);
                    const lid = put(group, mesh({ geo: lidGeo, material: EEL, x, y: 0.455, z: 0.29 }));
                    lid.scale.setScalar(0.041);
                    lid.rotation.x = scale2 < 0 ? -0.42 : -0.32;
                    const brow = put(group, mesh({ geo: browGeo, material: BROW, x, y: scale2 < 0 ? 0.478 : 0.47, z: 0.305 }));
                    brow.rotation.set(-0.35, 0, Math.PI * 0.15 + (scale2 < 0 ? 0 : -0.22));
                }
            }
        }
    }
}

export function harry()
{
    const hood  = new Hood({ coat: PINSTRIPE, lapel: 0x1F2533, shirt: 0xEDE7D6, hand: 0x8A97A2 });
    const SKIN  = 0x8A97A2;
    const BELLY = 0xD5DBDF;
    const DARK  = 0x5A6670;
    put(hood.body, mesh({ geo: G.sphere, material: 0x9B2F2A, x: 0, y: 0.73, z: 0.238 })).scale.set(0.03, 0.12, 0.01);
    put(hood.body, mesh({ geo: G.box, material: GOLD, x: 0, y: 0.74, z: 0.245 })).scale.set(0.06, 0.012, 0.01);
    const head2 = hood.head;
    put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.17, z: 0, cast: true })).scale.set(0.17, 0.27, 0.16);
    addSphere2();

    put(head2, mesh({ geo: G.box, material: SHADES, x: 0, y: 0.39, z: 0.165 })).scale.set(0.58, 0.012, 0.012);
    const frown = put(head2, mesh({ geo: frownGeo, material: 0x24282E, x: 0, y: 0.215, z: 0.168 }));
    frown.scale.set(0.85, 0.32, 1);
    frown.rotation.x = -0.3;
    const hat = put(head2, new Group());
    hat.position.set(0.01, 0.45, -0.01);
    hat.rotation.set(-0.06, 0, 0.12);
    hat.scale.setScalar(0.62);
    hat.add(mesh({ geo: brimGeo, material: 0x2E2B33, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: crownGeo, material: 0x2E2B33, x: 0, y: 0.11, z: 0, cast: true }), mesh({ geo: bandGeo, material: 0x6B6F76, x: 0, y: 0.04, z: 0 }));

    return hood;

    function addSphere2()
    {
        put(head2, mesh({ geo: G.sphere, material: 0x939FA9, x: 0, y: 0.06, z: 0.06 })).scale.set(0.13, 0.14, 0.1);
        put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.37, z: 0.02, cast: true })).scale.set(0.4, 0.075, 0.15);
        put(head2, mesh({ geo: G.sphere, material: BELLY, x: 0, y: 0.335, z: 0.05 })).scale.set(0.34, 0.04, 0.12);

        for (const scale2 of [-1, 1])
        {
            const lens = put(head2, mesh({ geo: G.box, material: SHADES, x: scale2 * 0.355, y: 0.375, z: 0.1 }));
            lens.scale.set(0.1, 0.07, 0.03);
            lens.rotation.y = scale2 * 0.45;

            apart(() =>
            {
                const rim = put(head2, mesh({ geo: G.box, material: 0x4A535C, x: scale2 * 0.355, y: 0.375, z: 0.096 }));
                rim.scale.set(0.112, 0.082, 0.026);
                rim.rotation.y = scale2 * 0.45;
            }, dice(0x4A55 + scale2));
            const brow = put(head2, mesh({ geo: G.box, material: DARK, x: scale2 * 0.33, y: 0.43, z: 0.1 }));
            brow.scale.set(0.12, 0.026, 0.05);
            brow.rotation.z = scale2 * 0.12;

            for (const y of [0.06, 0.12, 0.18])
            {
                const gill = put(head2, mesh({ geo: G.box, material: DARK, x: scale2 * 0.158, y, z: 0.02 }));
                gill.scale.set(0.012, 0.05, 0.05);
                gill.rotation.y = scale2 * 0.3;
            }
        }
    }
}

export function whisker({ parent, material: material2, pts, radius: radius2 }: { parent: Object3D; material: MeshLambertMaterial; pts: Vector3[]; radius: number })
{
    for (let i = 0; i < pts.length - 1; i++)
    {
        const vector = pts[i];
        const second = pts[i + 1];
        const width  = radius2 * (1 - 0.65 * i / (pts.length - 1));
        const seg    = put(parent, mesh({ geo: G.cyl, material: material2, x: (vector.x + second.x) / 2, y: (vector.y + second.y) / 2, z: (vector.z + second.z) / 2 }));
        seg.scale.set(width, vector.distanceTo(second), width);
        seg.quaternion.setFromUnitVectors(UP, second.clone().sub(vector).normalize());
    }
}

const UP = new Vector3(0, 1, 0);

export const curl = ({ scale: scale2, x0, y0, z0, len, drop, waves }: { scale: number; x0: number; y0: number; z0: number; len: number; drop: number; waves: number }) =>
    Array.from({ length: 9 }, (_, i) =>
    {
        const time2 = i / 8;

        return new Vector3(scale2 * (x0 + len * time2), y0 - drop * (1.4 * time2 - time2 * time2) + 0.014 * Math.sin(time2 * Math.PI * waves) * time2, z0 + 0.03 * Math.sin(time2 * Math.PI) - 0.04 * time2);
    });

// The finer pieces only High draws: a group of them, under `parent` (merged with it by flatten, into High's mesh).
export function fine(parent: Object3D)
{
    const group = quietly(() => new Group(), fineDice);
    group.userData.fine = true;
    parent.add(group);

    return group;
}

export function finePiece({ to, geo, color: color2, x, y, z, cast = false }: { to: Object3D; geo: BufferGeometry; color: number; x: number; y: number; z: number; cast?: boolean })
{
    return quietly(() =>
    {
        let material2 = fineMats.get(color2);

        if (!material2)
        {
            fineMats.set(color2, material2 = new MeshLambertMaterial({ color: color2 }));
        }

        const mesh2 = new Mesh(geo, material2);
        mesh2.position.set(x, y, z);
        mesh2.castShadow = cast;
        to.add(mesh2);

        return mesh2;
    }, fineDice);
}
