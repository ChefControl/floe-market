import {
    AlwaysDepth, AlwaysStencilFunc, type Color, EqualStencilFunc, Group, Mesh,
    MeshLambertMaterial, type Object3D, PlaneGeometry, PointLight, ReplaceStencilOp, RepeatWrapping, ShaderMaterial,
    SpotLight,
} from 'three';
import { hatchParts } from './dock/pieces';
import { figureOf, ownPaints } from './fugu/figure';
import { quietly } from './kit';
import { canvasTex, G, mesh } from './render';

const UPDATE_OPEN_THRESHOLD   = 0.05;
const HATCH_THIS_COUNT        = 7;
const UPDATE_OPEN_THRESHOLD_2 = 0.1;

const SHADES = 0x15181D;

const HEAD_R = 0.3;
const HEAD_Y = 1.13;
// How much bigger his head gets when he puffs up, and how much longer his spines get besides.
const PUFF    = 0.38;
const BRISTLE = 0.3;

// The light on his shades: a little all over, and a streak across the glass (it sweeps over them when they glint).
const shine = canvasTex(64, 32, (context, width, height) =>
{
    context.fillStyle = '#3A3A3A';
    context.fillRect(0, 0, width, height);
    const canvasGradient = context.createLinearGradient(0, 0, width, 0);
    canvasGradient.addColorStop(0.3, 'rgba(255,255,255,0)');
    canvasGradient.addColorStop(0.45, 'rgba(255,255,255,1)');
    canvasGradient.addColorStop(0.52, 'rgba(255,255,255,0.9)');
    canvasGradient.addColorStop(0.58, 'rgba(255,255,255,0)');
    canvasGradient.addColorStop(0.66, 'rgba(255,255,255,0.7)');
    canvasGradient.addColorStop(0.72, 'rgba(255,255,255,0)');
    context.fillStyle = canvasGradient;
    // slanted, like light on glass
    context.setTransform(1, 0, -0.6, 1, height * 0.3, 0);
    context.fillRect(-width, 0, width * 3, height);
}).tex;
// (round and round: a glint carries the streak out one side of the glass and back in the other)
shine.wrapS = RepeatWrapping;

const SHINE_REST = 0.05;

const GLINT = 0.6;

export class Fugu extends Group
{
    private readonly lens = new MeshLambertMaterial({ color: SHADES, emissive: 0xFFFFFF, emissiveMap: shine, emissiveIntensity: 0 });
    private readonly figure = figureOf(this.lens);
    private readonly paints = ownPaints(this.figure.whole, this.lens);
    private readonly pickY = this.figure.pick.position.y;
    readonly arms = this.figure.arms;
    // The pufferfish: everything in it grows when he puffs up.
    readonly head = this.figure.head;
    readonly hat = this.figure.hat;
    // Only his shades showing, catching the light in the dark (see stare()).
    private staring = false;

    puff = 0;
    puffTo = 0;
    talking = false;

    gaze = 0;
    steady = false;
    private time = 0;
    private shakeT = 0;
    private glintT = 0;

    private armT = 0;

    private voice = 0;
    private jaw = 0;
    private open = 0;
    private nod = 0;

    constructor()
    {
        super();
        this.add(this.figure.whole);
        this.update(0);
    }

    shade(factor: number)
    {
        for (const { lights } of this.paints)
        {
            for (const { colour, full } of lights)
            {
                colour.copy(full).multiplyScalar(0.03 + 0.97 * factor);
            }
        }
    }

    stare(on: boolean)
    {
        this.shade(1);

        for (const { material } of this.paints)
        {
            material.visible = !on;
        }

        this.staring = on;
    }

    shake(scale2 = 0.45)
    {
        this.shakeT = scale2;
    }

    glint()
    {
        if (this.glintT > 0)
        {
            return;
        } // (one at a time: a second never cuts the first short)

        this.glintT = GLINT;
    }

    syllable()
    {
        this.voice = 0.16;
    }

    word()
    {
        this.nod = Math.min(1, this.nod + 0.5);
    }

    point()
    {
        this.voice = 0;
        this.nod = 1.6;
    }

    private openMouth(open: number)
    {
        const { lips, gape, pick } = this.figure;
        lips.scale.set(1 + 0.15 * open, 1 + 0.75 * open, 1);
        // (made wide open)
        gape.scale.set((0.3 + 0.9 * open) / 1.2, (0.02 + 0.045 * open) / 0.065, 1);
        gape.visible = open > UPDATE_OPEN_THRESHOLD;
        pick.position.y = this.pickY - 0.03 * open;
        pick.rotation.z = Math.sin(this.time * 3) * 0.12 - 0.15 * open;
    }

    update(dt: number)
    {
        this.time += dt;
        this.shakeT = Math.max(0, this.shakeT - dt);
        this.glintT = Math.max(0, this.glintT - dt);
        this.puff += (this.puffTo - this.puff) * Math.min(1, dt * 12);
        const puff2  = this.puff;
        const scale2 = 1 + PUFF * puff2;
        this.head.scale.setScalar(scale2);

        const placeVoice = () =>
        {
            this.figure.spines.scale.setScalar(1 + BRISTLE * puff2);
            this.voice = Math.max(0, this.voice - dt);

            if (this.voice > 0)
            {
                this.jaw += dt * 4.5 * Math.PI * 2;
            }
            else
            {
                this.jaw = 0;
            }
        };

        placeVoice();

        const placeWant = () =>
        {
            const want = this.voice > 0 ? 0.5 - 0.5 * Math.cos(this.jaw) : 0;
            this.open += (want - this.open) * Math.min(1, dt * 16);
            this.nod = Math.max(0, this.nod - dt * 3);
            const open2 = this.open;
            this.openMouth(open2);
            // (peeking from under the lid, he keeps his head still: only the faintest of it)
            const model = this.staring ? 0.15 : 1;
            const sway  = this.steady ? 0.2 : 1;
            const tilt  = this.talking ? Math.sin(this.time * 2.6) * 0.09 * model * (this.steady ? 0.5 : 1) : 0;
            this.head.rotation.set((this.nod * 0.12 - 0.04 * puff2) * model + this.gaze, Math.sin(this.time * 1.3) * 0.08 * model * sway, tilt);
            const jitter = this.shakeT > 0 ? Math.sin(this.time * 90) * 0.035 : 0;
            this.head.position.set(jitter, HEAD_Y + (Math.sin(this.time * 2.4) * 0.012 - this.nod * 0.02) * model + 0.1 * puff2, 0);
            // the hat stays on through all of it
            const top = HEAD_R * scale2 * 0.82;
            this.hat.position.set(jitter - 0.02 - tilt * top, this.head.position.y + top, -0.02 + (this.nod * 0.12 + this.gaze) * top);
            this.hat.rotation.set(-0.06 + this.nod * 0.12 + this.gaze, this.head.rotation.y, 0.14 + tilt);

            for (const [i, fin] of this.figure.fins.entries())
            {
                fin.rotation.y = Math.sin(this.time * (this.talking ? 16 : 9) + i * Math.PI) * 0.5;
            }
        };

        placeWant();

        // a hand comes out of his pocket to talk with; puffed up, he throws both out
        const [left, right] = this.arms;
        const talkArm       = this.talking ? 1 : 0;
        this.armT += (talkArm - this.armT) * Math.min(1, dt * 8);
        right.rotation.set(0.25 - this.armT * (1.25 + Math.sin(this.time * 5) * 0.25), 0, 0.12 + 0.75 * puff2);
        left.rotation.set(0.25 - 0.6 * puff2, 0, -0.12 - 0.75 * puff2);

        const group = this.glintT > 0 ? 1 - this.glintT / GLINT : -1;
        shine.offset.x = SHINE_REST - (group >= 0 ? group * group * (3 - 2 * group) : 0);
        // peeking, the shades shine faintly in the dark
        this.lens.emissiveIntensity = (this.staring ? 0.75 : 0) + (group >= 0 ? Math.sin(group * Math.PI) * 1.4 : 0);
    }
}

const OPEN    = 1.1;
const DEEP    = 2.6;
const HINGE   = 0.575;
const markMat = new ShaderMaterial({
    vertexShader:   'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
    colorWrite:     false, depthWrite:     false,
    stencilWrite:   true, stencilRef:     1, stencilFunc:    AlwaysStencilFunc, stencilZPass:   ReplaceStencilOp,
});
// Then, only there, pushes the depth back to the far plane, so the shaft under the deck can be drawn through it.
const clearMat = new ShaderMaterial({
    vertexShader:   'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); gl_FragDepth = 1.0; }',
    colorWrite:     false, depthFunc:      AlwaysDepth,
    stencilWrite:   true, stencilRef:     1, stencilFunc:    EqualStencilFunc,
});

// Clear of the new floor's boards, which aren't quite flat.
const HOLE_Y = 0.014;

export class Hatch extends Group
{

    readonly lid = new Group();

    readonly lift = new Group();
    readonly light = new PointLight(0xFF5A2A, 0, 7, 1.6);

    readonly spot = new SpotLight(0xFFE6CC, 0, 9, 0.17, 0.7, 1.0);

    private readonly pit = new MeshLambertMaterial({ color: 0x2A1208, emissive: 0xFFFFFF, emissiveIntensity: 0 });

    // What goes dark in the shaft while the lid's only up a crack.
    private readonly shades: { color: Color }[];

    peek = 0;
    peekTo = 0;

    jolt = 0;
    private readonly puffMat = new MeshLambertMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0, depthWrite: false });
    private readonly steam: { m: Mesh; t: number }[] = [];

    open = 0;
    openTo = 0;

    private bumpT = 0;

    constructor()
    {
        super();
        const { frame, lid, lift, shaft, shades, floor } = quietly(hatchParts);
        this.shades = shades;
        // the shaft, and the hole into it (drawn after the world: renderOrder 1 marks it, 2 draws through it)
        const mark  = new Mesh(new PlaneGeometry(OPEN, OPEN), markMat);
        const clear = new Mesh(new PlaneGeometry(OPEN, OPEN), clearMat);

        const buildHatchShaft = () =>
        {
            for (const [mesh2, order] of [[mark, 1], [clear, 1.5]] as const)
            {
                mesh2.rotation.x = -Math.PI / 2;
                mesh2.position.y = HOLE_Y;
                mesh2.renderOrder = order;
                this.add(mesh2);
            }

            const bottom = new Mesh(new PlaneGeometry(OPEN, OPEN), this.pit);
            bottom.rotation.x = -Math.PI / 2;
            bottom.position.y = -DEEP;
            this.pit.emissiveMap = floor;
            this.lid.position.set(0, 0.03, HINGE);
            this.lid.add(lid);
            this.lift.add(lift);
            this.add(frame, shaft, bottom, this.lid);
        };

        buildHatchShaft();

        const addLift = () =>
        {
            this.lift.visible = false;
            this.add(this.lift);
            this.light.position.set(0, 0.5, 0);

            this.light.visible = false;
            this.add(this.light);
            this.spot.position.set(0.5, 4.4, -1.9);
            this.spot.target.position.set(0, 1.45, 0);
            this.spot.visible = false;
            this.add(this.spot, this.spot.target);

            for (let i = 0; i < HATCH_THIS_COUNT; i++)
            {
                const mesh4 = mesh({ geo: G.sphere, material: this.puffMat.clone(), x: 0, y: 0, z: 0 });
                mesh4.visible = false;
                this.add(mesh4);
                this.steam.push({ m: mesh4, t: i / 7 * 1.6 });
            }
        };

        addLift();

        this.through();
    }

    knock()
    {
        this.bumpT = 0.32;
    }

    lit(on: boolean)
    {
        this.light.visible = this.spot.visible = on;
    }

    through(...also: Object3D[])
    {
        for (const object of [this, ...also])
        {
            object.traverse(object2 =>
            {
                if (object2.renderOrder === 0)
                {
                    object2.renderOrder = 2;
                }
            });
        }
    }

    update(dt: number)
    {
        this.open += (this.openTo - this.open) * Math.min(1, dt * (this.openTo > this.open ? 14 : 9));
        this.bumpT = Math.max(0, this.bumpT - dt);
        const open2 = this.open;
        // two quick knocks, 0.16s apart
        const bump = Math.abs(Math.sin((0.32 - this.bumpT) / 0.16 * Math.PI)) * (this.bumpT > 0 ? 0.12 : 0);
        this.peek += (this.peekTo - this.peek) * Math.min(1, dt * 5);
        this.lid.rotation.x = Math.max(open2 * 1.95, this.peek * 0.17) + bump + this.jolt;
        // lifted a crack, it's black under there (only his shades show); opened, the furnace glow
        const dark = 1 - 0.95 * this.peek * (1 - open2);
        this.pit.emissiveIntensity = (0.35 + 0.4 * open2) * dark * dark;

        for (const shade of this.shades)
        {
            shade.color.setScalar(dark);
        }

        this.light.intensity = open2 * 8;

        for (const scale2 of this.steam)
        {
            scale2.t = (scale2.t + dt) % 1.6;
            const progress = scale2.t / 1.6;
            scale2.m.visible = open2 > UPDATE_OPEN_THRESHOLD_2;
            // wisps curling up round the edge of the hole, not over whoever's standing in it
            const ang = scale2.m.id * 2.1 + scale2.t * 0.6;
            scale2.m.position.set(Math.cos(ang) * 0.5, 0.05 + progress * 0.7, Math.sin(ang) * 0.5);
            scale2.m.scale.setScalar(0.05 + progress * 0.1);
            (scale2.m.material as MeshLambertMaterial).opacity = open2 * 0.22 * Math.sin(progress * Math.PI);
        }
    }
}
