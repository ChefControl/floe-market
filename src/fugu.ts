import {
    AlwaysDepth, AlwaysStencilFunc, BoxGeometry, type Color, ConeGeometry, CylinderGeometry, EqualStencilFunc, Group, Mesh,
    MeshLambertMaterial, type Object3D, PlaneGeometry, PointLight, Quaternion, ReplaceStencilOp, RepeatWrapping, ShaderMaterial,
    SphereGeometry, SpotLight, type Texture, TorusGeometry, Vector3,
} from 'three';
import { dice, quietly } from './kit';
import { bakePainted, canvasTex, G, mesh, painted } from './render';

const FUGU_HEAD_COUNT         = 26;
const FUGU_LON_THRESHOLD      = 0.75;
const UPDATE_OPEN_THRESHOLD   = 0.05;
const BOARDS_STEP_COUNT       = 6;
const BOARDS_STEP_COUNT_2     = 40;
const HATCH_THIS_COUNT        = 7;
const UPDATE_OPEN_THRESHOLD_2 = 0.1;

const COAT      = 0xC49A5A;
const COAT_DARK = 0x9C7840;
const TROUSERS  = 0x2C3A47;
const FISH      = 0xEBD38E;
const BELLY     = 0xFFF6E0;
const SPOT      = 0x8A6A3A;
const SPINE     = 0xF6E7B4;
const FIN       = 0xD9B866;
const LIPS      = 0xF08A7E;
const HAT       = 0x2E2B33;
const BAND      = 0xA8322D;
const GOLD      = 0xF2C14E;
const SHADES    = 0x15181D;

const HEAD_R = 0.3;
// How much bigger his head gets when he puffs up.
const PUFF     = 0.38;
const bellyGeo = new SphereGeometry(HEAD_R * 1.01, 14, 8, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44);
const spineGeo = new ConeGeometry(0.028, 0.1, 4);
const skirtGeo = new CylinderGeometry(0.3, 0.37, 0.28, 10);
const beltGeo  = new CylinderGeometry(0.285, 0.285, 0.05, 10);
const chainGeo = new TorusGeometry(0.11, 0.012, 4, 12, Math.PI);
const lipsGeo  = new TorusGeometry(0.04, 0.022, 6, 12);
const pickGeo  = new CylinderGeometry(0.008, 0.008, 0.22, 4);
const lensGeo  = new BoxGeometry(0.13, 0.075, 0.03);
const brimGeo  = new CylinderGeometry(0.37, 0.37, 0.025, 16);
const crownGeo = new CylinderGeometry(0.2, 0.23, 0.2, 14);
const bandGeo  = new CylinderGeometry(0.233, 0.233, 0.05, 14);

const armGeo = quietly(() =>
{
    const ball = new SphereGeometry(1, 7, 5);

    return bakePainted([
        { geo: ball, c: COAT, at: [0, -0.005, 0], scale: [0.072, 0.066, 0.072] },
        { geo: new CylinderGeometry(0.062, 0.055, 0.3, 8), c: COAT, at: [0, -0.15, 0] },
        { geo: new CylinderGeometry(0.064, 0.064, 0.045, 8), c: COAT_DARK, at: [0, -0.3, 0] },
        { geo: ball, c: FISH, at: [0, -0.345, 0.005], scale: [0.055, 0.06, 0.055] },
    ]);
}, dice(0xF0A2));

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

const UP = new Vector3(0, 1, 0);

const put = <Item extends Object3D>(parent: Object3D, model: Item) =>
{
    parent.add(model);

    return model;
};

export class Fugu extends Group
{
    readonly legs:           Group[] = [];
    readonly arms:           Group[] = [];
    // The pufferfish: everything in it grows when he puffs up.
    readonly head = new Group();
    readonly hat = new Group();
    private readonly spines: Mesh[] = [];
    private readonly fins:   Mesh[] = [];

    private readonly lips: Mesh;
    private readonly gape: Mesh;
    private readonly pick: Mesh;
    private readonly lens = new MeshLambertMaterial({ color: SHADES, emissive: 0xFFFFFF, emissiveMap: shine, emissiveIntensity: 0 });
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

        const addLeg = () =>
        {
            for (const scale2 of [-1, 1])
            {
                const group = new Group();
                group.position.set(scale2 * 0.1, 0.3, 0);
                group.add(mesh({ geo: G.leg, material: TROUSERS, x: 0, y: -0.15, z: 0, cast: true }));
                this.add(group);
                this.legs.push(group);
                // hands in his coat pockets (a fist on the end of each sleeve, its turned-back cuff over the wrist)
                const first = new Group();
                first.position.set(scale2 * 0.3, 0.82, 0.02);
                first.rotation.set(0.25, 0, scale2 * 0.12);
                first.add(mesh({ geo: armGeo, material: painted, x: 0, y: 0, z: 0, cast: true }));
                this.add(first);
                this.arms.push(first);
            }

            // the trench coat: down to the knees, belted, collar up, lapels and a gold chain
            this.add(mesh({ geo: G.body, material: COAT, x: 0, y: 0.6, z: 0, cast: true }));
            this.add(mesh({ geo: skirtGeo, material: COAT, x: 0, y: 0.32, z: 0, cast: true }));
            this.add(mesh({ geo: beltGeo, material: 0x5B4636, x: 0, y: 0.5, z: 0 }));
            put(this, mesh({ geo: G.box, material: GOLD, x: 0, y: 0.5, z: 0.285 })).scale.set(0.07, 0.06, 0.02);
        };

        addLeg();

        const addBox = () =>
        {
            for (const scale3 of [-1, 1])
            {
                const lapel = mesh({ geo: G.box, material: COAT_DARK, x: scale3 * 0.07, y: 0.76, z: 0.235 });
                lapel.scale.set(0.06, 0.24, 0.02);
                lapel.rotation.set(-0.3, 0, -scale3 * 0.35);
                const collar = mesh({ geo: G.box, material: COAT, x: scale3 * 0.17, y: 0.97, z: -0.02, cast: true });
                collar.scale.set(0.05, 0.2, 0.22);
                collar.rotation.z = scale3 * 0.25;
                this.add(lapel, collar);
            }
        };

        addBox();

        const addChain = () =>
        {
            const chain = mesh({ geo: chainGeo, material: GOLD, x: 0, y: 0.74, z: 0.255 });
            chain.rotation.set(-0.3, 0, Math.PI);
            this.add(chain);

            // the pufferfish
            this.head.position.set(0, 1.13, 0);
            this.add(this.head);
            const ball = mesh({ geo: G.sphere, material: FISH, x: 0, y: 0, z: 0, cast: true });
            ball.scale.setScalar(HEAD_R);

            const addOnHead = () =>
            {
                this.head.add(ball);
                this.head.add(mesh({ geo: bellyGeo, material: BELLY }));
                const onHead = (lat: number, lon: number, radius = HEAD_R) =>
                    new Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)).multiplyScalar(radius);

                for (const [lat, lon] of [[0.5, 1.4], [0.3, 2.2], [0.6, 2.8], [0.2, -1.5], [0.55, -2.3], [0.15, 3.1], [0.4, -0.9], [0.45, 0.95]])
                {
                    const vector = onHead(lat, lon);
                    const spot   = mesh({ geo: G.sphere, material: SPOT, x: vector.x, y: vector.y, z: vector.z });
                    spot.scale.set(0.035, 0.035, 0.012);
                    spot.lookAt(vector.clone().multiplyScalar(2));
                    this.head.add(spot);
                }

                // spines all over, except his face and under the hat
                for (let i = 0; i < FUGU_HEAD_COUNT; i++)
                {
                    const lat = -0.75 + (i % 6) * 0.25;
                    const lon = (i * 2.399) % (Math.PI * 2) - Math.PI;

                    if (Math.abs(lon) < FUGU_LON_THRESHOLD && lat > -0.45)
                    {
                        continue;
                    }

                    const vector2 = onHead(lat, lon, 1);
                    const sp      = mesh({ geo: spineGeo, material: SPINE, x: vector2.x * HEAD_R, y: vector2.y * HEAD_R, z: vector2.z * HEAD_R });
                    sp.quaternion.copy(new Quaternion().setFromUnitVectors(UP, vector2));
                    sp.userData.n = vector2;
                    this.head.add(sp);
                    this.spines.push(sp);
                }
            };

            addOnHead();

            for (const scale4 of [-1, 1])
            {
                const fin = mesh({ geo: G.cone, material: FIN, x: scale4 * (HEAD_R + 0.03), y: -0.06, z: 0.02 });
                fin.scale.set(0.06, 0.12, 0.02);
                fin.rotation.z = -scale4 * Math.PI / 2;
                this.head.add(fin);
                this.fins.push(fin);
                const lens = mesh({ geo: lensGeo, material: this.lens, x: scale4 * 0.09, y: 0.05, z: HEAD_R - 0.02 });
                lens.rotation.y = scale4 * 0.28;
                this.head.add(lens);
                put(this.head, mesh({ geo: G.box, material: SHADES, x: scale4 * 0.22, y: 0.06, z: 0.16 })).scale.set(0.012, 0.012, 0.18);
            }
        };

        addChain();

        put(this.head, mesh({ geo: G.box, material: SHADES, x: 0, y: 0.07, z: HEAD_R + 0.005 })).scale.set(0.06, 0.014, 0.014);
        this.lips = mesh({ geo: lipsGeo, material: LIPS, x: 0, y: -0.1, z: HEAD_R - 0.01 });
        this.head.add(this.lips);
        this.gape = mesh({ geo: G.sphere, material: 0x3A1518, x: 0, y: -0.1, z: HEAD_R - 0.02 });
        this.gape.scale.set(0.035, 0.02, 0.01);
        this.head.add(this.gape);
        this.pick = mesh({ geo: pickGeo, material: 0xE3C26B, x: 0.1, y: -0.12, z: HEAD_R + 0.01 });
        this.pick.rotation.set(0.3, 0, 1.25);
        this.head.add(this.pick);

        // the fedora, worn at an angle; it rides up when he puffs
        this.hat.add(mesh({ geo: brimGeo, material: HAT, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: crownGeo, material: HAT, x: 0, y: 0.11, z: 0, cast: true }), mesh({ geo: bandGeo, material: BAND, x: 0, y: 0.04, z: 0 }));
        this.hat.rotation.set(-0.06, 0, 0.14);
        this.add(this.hat);
        this.update(0);
    }

    private own: { m: MeshLambertMaterial; c: number }[] | null = null;

    shade(factor: number)
    {
        if (!this.own)
        {
            this.own = [];
            this.traverse(object =>
            {
                const mesh2 = object as Mesh;

                if (!mesh2.isMesh || mesh2.material === this.lens)
                {
                    return;
                }

                const mat = (mesh2.material as MeshLambertMaterial).clone();
                mesh2.material = mat;
                this.own!.push({ m: mat, c: mat.color.getHex() });
            });
        }

        for (const { m, c } of this.own)
        {
            m.color.setHex(c).multiplyScalar(0.03 + 0.97 * factor);
        }
    }

    stare(on: boolean)
    {
        this.shade(1);

        for (const { m } of this.own!)
        {
            m.visible = !on;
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
            for (const sp of this.spines)
            {
                sp.scale.set(1, 1 + 1.4 * puff2, 1);
                const vector = sp.userData.n as Vector3;
                sp.position.copy(vector).multiplyScalar(HEAD_R + 0.035 * (1 + 1.4 * puff2));
            }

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
            this.lips.scale.set(1 + 0.15 * open2, 1 + 0.75 * open2, 1);
            this.gape.scale.set(0.035 * (0.3 + 0.9 * open2), 0.02 + 0.045 * open2, 0.012);
            this.gape.visible = open2 > UPDATE_OPEN_THRESHOLD;
            this.pick.position.y = -0.12 - 0.03 * open2;
            this.pick.rotation.z = 1.25 + Math.sin(this.time * 3) * 0.12 - 0.15 * open2;
            // (peeking from under the lid, he keeps his head still: only the faintest of it)
            const model = this.staring ? 0.15 : 1;
            const sway  = this.steady ? 0.2 : 1;
            const tilt  = this.talking ? Math.sin(this.time * 2.6) * 0.09 * model * (this.steady ? 0.5 : 1) : 0;
            this.head.rotation.set((this.nod * 0.12 - 0.04 * puff2) * model + this.gaze, Math.sin(this.time * 1.3) * 0.08 * model * sway, tilt);
            const jitter = this.shakeT > 0 ? Math.sin(this.time * 90) * 0.035 : 0;
            this.head.position.set(jitter, 1.13 + (Math.sin(this.time * 2.4) * 0.012 - this.nod * 0.02) * model + 0.1 * puff2, 0);
            // the hat stays on through all of it
            const top = HEAD_R * scale2 * 0.82;
            this.hat.position.set(jitter - 0.02 - tilt * top, this.head.position.y + top, -0.02 + (this.nod * 0.12 + this.gaze) * top);
            this.hat.rotation.set(-0.06 + this.nod * 0.12 + this.gaze, this.head.rotation.y, 0.14 + tilt);

            for (const [i, mesh2] of this.fins.entries())
            {
                mesh2.rotation.y = Math.sin(this.time * (this.talking ? 16 : 9) + i * Math.PI) * 0.5;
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

const OPEN   = 1.1;
const DEEP   = 2.6;
const boards = canvasTex(128, 256, (context, width, height) =>
{
    context.fillStyle = '#5A3A24';
    context.fillRect(0, 0, width, height);

    for (let i = 0; i < BOARDS_STEP_COUNT; i++)
    {
        context.fillStyle = ['#4E321F', '#5F3E27', '#553622'][i % 3];
        context.fillRect(i * 21.3 + 1, 0, 19.3, height);
        context.fillStyle = '#1E120A';
        context.fillRect(i * 21.3, 0, 1.5, height);
    }

    for (let j = 0; j < BOARDS_STEP_COUNT_2; j++)
    {
        context.fillStyle = 'rgba(20,10,4,0.25)';
        context.fillRect((j * 37) % width, (j * 71) % height, 1, 8 + (j * 13) % 30);
    }
});
boards.tex.wrapS = boards.tex.wrapT = RepeatWrapping;
boards.tex.repeat.set(1, 2);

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

export interface HatchParts {
    frame:  Object3D;
    lid:    Object3D;
    lift:   Object3D;
    shaft:  Object3D;
    shades: { color: Color }[];
    floor:  Texture | null;
}

export class Hatch extends Group
{

    readonly lid = new Group();

    readonly lift = new Group();
    readonly light = new PointLight(0xFF5A2A, 0, 7, 1.6);

    readonly spot = new SpotLight(0xFFE6CC, 0, 9, 0.17, 0.7, 1.0);

    private readonly pit = new MeshLambertMaterial({ color: 0x2A1208, emissive: 0xFF5A1C, emissiveIntensity: 0 });

    private readonly wall = new MeshLambertMaterial({ map: boards.tex });
    private readonly rail = new MeshLambertMaterial({ color: 0x6E4B2E });
    private readonly shaft = new Group();
    private readonly hole: Mesh[] = [];
    // What goes dark in the shaft while the lid's only up a crack.
    private shades:        { color: Color }[] = [this.wall];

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
        const winner = 1.15;
        // the shaft, and the hole into it (drawn after the world: renderOrder 1 marks it, 2 draws through it)
        const mark  = new Mesh(new PlaneGeometry(OPEN, OPEN), markMat);
        const clear = new Mesh(new PlaneGeometry(OPEN, OPEN), clearMat);

        const buildHatchShaft = () =>
        {
            for (const [mesh2, order] of [[mark, 1], [clear, 1.5]] as const)
            {
                mesh2.rotation.x = -Math.PI / 2;
                mesh2.position.y = 0.006;
                mesh2.renderOrder = order;
                this.add(mesh2);
                this.hole.push(mesh2);
            }

            const addShaft = () =>
            {
                const shaft = this.shaft;
                const wall  = this.wall;

                for (const [x, z, ry] of [[0, -OPEN / 2, 0], [0, OPEN / 2, Math.PI], [-OPEN / 2, 0, Math.PI / 2], [OPEN / 2, 0, -Math.PI / 2]])
                {
                    const mesh3 = new Mesh(new PlaneGeometry(OPEN, DEEP), wall);
                    mesh3.position.set(x, -DEEP / 2, z);
                    mesh3.rotation.y = ry;
                    shaft.add(mesh3);
                }

                const floor = new Mesh(new PlaneGeometry(OPEN, OPEN), this.pit);
                floor.rotation.x = -Math.PI / 2;
                floor.position.y = -DEEP;
                shaft.add(floor);

                for (const sx of [-0.3, 0.3])
                {
                    put(shaft, mesh({ geo: new BoxGeometry(0.045, DEEP, 0.045), material: this.rail, x: sx, y: -DEEP / 2, z: -OPEN / 2 + 0.07 }));
                }

                for (let y = -0.35; y > -DEEP; y -= 0.3)
                {
                    put(shaft, mesh({ geo: new BoxGeometry(0.6, 0.035, 0.035), material: this.rail, x: 0, y, z: -OPEN / 2 + 0.07 }));
                }

                this.add(shaft);

                for (const [x, z, sx, sz] of [[0, -winner / 2, winner + 0.16, 0.08], [0, winner / 2, winner + 0.16, 0.08], [-winner / 2, 0, 0.08, winner], [winner / 2, 0, 0.08, winner]])
                {
                    put(this, mesh({ geo: G.box, material: 0x4A3220, x, y: 0.02, z })).scale.set(sx, 0.05, sz);
                }

                // the top of a ladder, sticking up out of the hole
                for (const scale2 of [-1, 1])
                {
                    put(this, mesh({ geo: G.box, material: 0x6E4B2E, x: scale2 * 0.3, y: -0.05, z: -winner / 2 + 0.12 })).scale.set(0.045, 0.4, 0.045);
                }
            };

            addShaft();

            put(this, mesh({ geo: G.box, material: 0x6E4B2E, x: 0, y: 0.0, z: -winner / 2 + 0.12 })).scale.set(0.6, 0.035, 0.035);
            this.lid.position.set(0, 0.03, winner / 2);
            const plank = mesh({ geo: G.box, material: 0x8A5A36, x: 0, y: 0.03, z: -winner / 2, cast: true });
            plank.scale.set(winner - 0.04, 0.06, winner - 0.04);
            this.lid.add(plank);

            for (const x of [-0.18, 0.18])
            {
                put(this.lid, mesh({ geo: G.box, material: 0x6E4B2E, x, y: 0.062, z: -winner / 2 })).scale.set(0.025, 0.01, winner - 0.1);
            }
        };

        buildHatchShaft();

        const ring = mesh({ geo: new TorusGeometry(0.08, 0.016, 6, 14), material: 0x3A3F45, x: 0, y: 0.07, z: 0.2 - winner });
        ring.rotation.x = Math.PI / 2;
        this.lid.add(ring);
        this.add(this.lid);
        // (its plank clear of the ladder's top, at the hole's far edge)
        const LW = winner - 0.12;
        const LD = winner - 0.38;
        const LZ = 0.12;
        put(this.lift, mesh({ geo: G.box, material: 0x8A5A36, x: 0, y: -0.03, z: LZ, cast: true })).scale.set(LW, 0.06, LD);

        for (const x of [-0.25, 0, 0.25])
        {
            put(this.lift, mesh({ geo: G.box, material: 0x6E4B2E, x, y: 0.002, z: LZ })).scale.set(0.02, 0.005, LD - 0.06);
        }

        const addLift = () =>
        {
            for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
            {
                put(this.lift, mesh({ geo: G.box, material: 0x4A3220, x: x * (LW / 2 - 0.05), y: -0.45, z: LZ + z * (LD / 2 - 0.05) })).scale.set(0.06, 0.8, 0.06);
            }

            for (const y of [-0.3, -0.75])
            {
                put(this.lift, mesh({ geo: G.box, material: 0x4A3220, x: 0, y, z: LZ + LD / 2 - 0.05 })).scale.set(LW - 0.06, 0.05, 0.04);
                put(this.lift, mesh({ geo: G.box, material: 0x4A3220, x: 0, y, z: LZ - LD / 2 + 0.05 })).scale.set(LW - 0.06, 0.05, 0.04);
            }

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

    dress({ frame, lid, lift, shaft, shades, floor }: HatchParts)
    {
        this.remove(...this.children.filter(object => (object as Mesh).geometry === G.box));
        this.shaft.remove(...this.shaft.children.filter(object => (object as Mesh).material !== this.pit));

        for (const hole of this.hole)
        {
            hole.position.y = HOLE_Y;
        }

        this.pit.emissive.setHex(0xFFFFFF);
        this.pit.emissiveMap = floor;
        this.pit.needsUpdate = true;
        this.shades = shades;
        this.shaft.add(shaft);
        this.lid.clear().add(lid);
        this.lift.clear().add(lift);
        this.add(frame);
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

        this.rail.color.setHex(0x6E4B2E).multiplyScalar(dark);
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
