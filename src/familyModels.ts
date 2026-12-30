import { Group, type Object3D, Vector3 } from 'three';
import { castsWhenSeen } from './levelCull';
import { canvasTex } from './render';
import type { XZ } from './util';

export type Host = 'eddie' | 'harry' | 'tommy';

const put = <Item extends Object3D>(parent: Object3D, model: Item) =>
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

    // Only bones, for a model to hang on (family/wear.ts).
    constructor()
    {
        super();
        // (a few thousand triangles of shadow each: cast only while he could be seen, levelCull.ts)
        castsWhenSeen(this);
        this.addBones();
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
