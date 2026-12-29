import { BufferGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, type Object3D, TorusGeometry, Vector3 } from 'three';
import { apart, dice, quietly } from './kit';
import { castsWhenSeen } from './levelCull';
import { canvasTex, G, mesh } from './render';
import type { XZ } from './util';

export const TIER_DISTANCE_THRESHOLD   = 0.25;
export const TIER_DISTANCE_THRESHOLD_2 = 0.1;
export const TIER_DISTANCE_THRESHOLD_3 = 0.04;
export type Host = 'eddie' | 'harry' | 'tommy';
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

export const put = <Item extends Object3D>(parent: Object3D, model: Item) =>
{
    parent.add(model);

    return model;
};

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
    // Without a dress he's only bones, for a model to hang on (family/wear.ts).
    constructor(dress?: Dress)
    {
        super();
        // (a few thousand triangles of shadow each: cast only while he could be seen, levelCull.ts)
        castsWhenSeen(this);

        if (!dress)
        {
            this.addBones();

            return;
        }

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

    private addBones()
    {
        this.add(this.body);
        this.body.add(this.head);
        this.head.position.y = 0.92;

        for (const side of [-1, 1])
        {
            const leg = put(this, new Group());
            const arm = put(this.body, new Group());
            leg.position.set(side * 0.1, 0.3, 0);
            arm.position.set(side * 0.29, 0.86, 0.02);
            this.legs.push(leg);
            this.arms.push(arm);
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
