import { GUS } from './ecs/cellarPlan';
import { CylinderGeometry, DoubleSide, Group, MeshBasicMaterial, MeshLambertMaterial, type Object3D, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { CY } from './cellar';
import { BARMAN, COAT_SPOT, DEN_BAR, LEDGER, SNUG, STAGE } from './ecs/cellarPlan';
import { angler } from './angler';
import { flatten, Hood, settle } from './family';
import { quietly } from './kit';
import { meshesOf, pieceOf } from './models';
import { G, mesh } from './render';

const SQUID_SCALE_COUNT      = 6;
const OCTOPUS_POSITION_COUNT = 6;
const OCTOPUS_SCALE_COUNT    = 10;
const OCTOPUS_SCALE_COUNT_2  = 9;
const JELLY_STEP_COUNT       = 18;
const JELLY_POSITION_COUNT   = 8;
const JELLY_SCALE_COUNT      = 5;

export type Regular = 'al' | 'gus' | 'coat' | 'doc' | 'velvet' | 'inky';

const put = <Item extends Object3D>(parent: Object3D, model: Item) =>
{
    parent.add(model);

    return model;
};

const glowing = (color: number, emissive: number, opacity = 1) =>
    new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1, transparent: opacity < 1, opacity });
const halfBall = new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const frown    = new TorusGeometry(0.07, 0.013, 5, 12, Math.PI);

function eyes({ object, x, y, z, radius, white = 0xEDE3B0 }: { object: Object3D; x: number; y: number; z: number; radius: number; white?: number })
{
    for (const scale2 of [-1, 1])
    {
        put(object, mesh({ geo: G.sphere, material: white, x: scale2 * x, y, z })).scale.setScalar(radius);
        put(object, mesh({ geo: G.sphere, material: 0x111111, x: scale2 * x, y, z: z + radius * 0.8 })).scale.set(radius * 0.45, radius * 0.55, radius * 0.3);
    }
}

const GLINT = new MeshBasicMaterial({ color: 0xFFFFFF });

export function eye({ object, x, y, z, radius, object2 }: { object: Object3D; x: number; y: number; z: number; radius: number; object2: { skin: number; white?: number; iris?: number; lid?: number; tilt?: number; look?: number; bar?: boolean } })
{
    const scale2 = Math.sign(x) || 1;
    const ly     = y + (object2.look ?? 0) * radius;
    put(object, mesh({ geo: G.sphere, material: object2.white ?? 0xF2EEE2, x, y, z })).scale.setScalar(radius);

    if (object2.iris !== undefined)
    {
        put(object, mesh({ geo: G.sphere, material: object2.iris, x, y: ly, z: z + radius * 0.72 })).scale.set(radius * 0.62, radius * 0.62, radius * 0.3);
    }

    // (an octopus's pupil is a bar across)
    put(object, mesh({ geo: G.sphere, material: 0x111111, x, y: ly, z: z + radius * 0.84 })).scale.set(radius * (object2.bar ? 0.5 : 0.32), radius * (object2.bar ? 0.16 : 0.38), radius * 0.2);
    put(object, mesh({ geo: G.sphere, material: GLINT, x: x + radius * 0.22, y: ly + radius * 0.22, z: z + radius * 0.93 })).scale.setScalar(radius * 0.12);
    const lid = put(object, mesh({ geo: halfBall, material: object2.skin, x, y, z }));
    lid.scale.setScalar(radius * 1.18);
    lid.rotation.set(object2.lid ?? -0.4, 0, -scale2 * (object2.tilt ?? 0));
}

const FRONT = new Vector3(0, 0, 1);

function speckle({ object, color, vector, vector2, at, size }: { object: Object3D; color: number; vector: Vector3; vector2: Vector3; at: [number, number][]; size: number })
{
    for (const [angle, y] of at)
    {
        const root = Math.sqrt(Math.max(0, 1 - ((y - vector.y) / vector2.y) ** 2));
        const x    = vector.x + Math.sin(angle) * vector2.x * root;
        const z    = vector.z + Math.cos(angle) * vector2.z * root;
        const sp   = put(object, mesh({ geo: G.sphere, material: color, x, y, z }));
        sp.scale.set(size, size, size * 0.3);
        // (turned to face out along the egg's own normal there: lookAt would take its aim in the world's coordinates)
        sp.quaternion.setFromUnitVectors(FRONT, new Vector3((x - vector.x) / vector2.x ** 2, (y - vector.y) / vector2.y ** 2, (z - vector.z) / vector2.z ** 2).normalize());
    }
}

function blob()
{
    const hood = new Hood({ coat: 0x6B5A48, lapel: 0x544636, shirt: 0xC9B8A0, hand: 0xE3A39C });
    const SKIN = 0xE8A6A0;
    const DEEP = 0xD88C86;
    const PALE = 0xF4C8C0;
    const LIP  = 0xB86A6A;
    const HAT  = 0x3A3430;
    // the tie, pulled loose and askew; a stain; a patch on his left elbow
    const tie = put(hood.body, mesh({ geo: G.sphere, material: 0x3A5A6A, x: 0.025, y: 0.72, z: 0.24 }));
    tie.scale.set(0.03, 0.11, 0.01);
    tie.rotation.z = 0.25;
    put(hood.body, mesh({ geo: G.sphere, material: 0x2E4A58, x: 0.0, y: 0.81, z: 0.235 })).scale.set(0.03, 0.024, 0.015);
    put(hood.body, mesh({ geo: G.sphere, material: 0x4E3F30, x: 0.13, y: 0.52, z: 0.275 })).scale.set(0.045, 0.03, 0.006);
    put(hood.arms[0], mesh({ geo: G.box, material: 0x4E4232, x: 0, y: -0.17, z: -0.055 })).scale.set(0.07, 0.09, 0.012);
    const head2 = hood.head;
    // the head, sagging: a blob, its jowls and its chin all slumping down onto his collar
    put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.2, z: 0.02, cast: true })).scale.set(0.26, 0.19, 0.24);

    dressHead();

    return hood;

    function dressHead()
    {
        for (const sx of [-1, 1])
        {
            put(head2, mesh({ geo: G.sphere, material: SKIN, x: sx * 0.15, y: 0.07, z: 0.08 })).scale.set(0.13, 0.11, 0.12);
        }

        put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.04, z: 0.1 })).scale.set(0.2, 0.08, 0.15);
        speckle({ object: head2, color: PALE, vector: new Vector3(0, 0.2, 0.02), vector2: new Vector3(0.26, 0.19, 0.24), at: [[0.75, 0.31], [-0.85, 0.28], [1.35, 0.2], [-1.45, 0.17]], size: 0.013 });

        // creases in his brow
        addHat2();

        function addHat2()
        {
            addSphere4();

            // a battered bowler, pushed back on his head, a dent in its crown
            const hat = put(head2, new Group());
            hat.position.set(0.02, 0.36, -0.06);
            hat.rotation.set(-0.38, 0, 0.1);
            put(hat, mesh({ geo: halfBall, material: HAT, x: 0, y: 0, z: 0, cast: true })).scale.set(0.15, 0.13, 0.15);
            const brim = put(hat, mesh({ geo: new TorusGeometry(0.16, 0.02, 5, 20), material: HAT, x: 0, y: 0.005, z: 0 }));
            brim.rotation.x = Math.PI / 2;
            brim.scale.set(1, 1.05, 0.6);
            put(hat, mesh({ geo: new CylinderGeometry(0.152, 0.152, 0.025, 18), material: 0x5A4A3A, x: 0, y: 0.02, z: 0 }));
            put(hat, mesh({ geo: G.sphere, material: 0x2A2420, x: 0.04, y: 0.12, z: 0.03 })).scale.set(0.05, 0.015, 0.04);
            // his beer: a glass mug, foam over its top, a handle
            const mug = put(hood.arms[1], new Group());
            mug.position.set(0, -0.38, 0.07);
            put(mug, mesh({ geo: new CylinderGeometry(0.05, 0.045, 0.12, 12), material: glowing(0xE8A83A, 0x5A3200, 0.85), x: 0, y: 0, z: 0 }));
            put(mug, mesh({ geo: G.sphere, material: 0xF6F0E2, x: 0, y: 0.065, z: 0 })).scale.set(0.052, 0.022, 0.052);
            const handle = put(mug, mesh({ geo: new TorusGeometry(0.035, 0.008, 5, 12, Math.PI), material: glowing(0xEADFC8, 0x302010, 0.7), x: 0.05, y: 0, z: 0 }));
            handle.rotation.z = -Math.PI / 2;
            hood.body.rotation.x = 0.2;
            hood.head.rotation.z = 0.12;

            function addSphere4()
            {
                for (const [y, width] of [[0.335, 0.1], [0.358, 0.07]])
                {
                    const mesh2 = put(head2, mesh({ geo: frown, material: 0xDC9892, x: 0, y, z: 0.2 }));
                    mesh2.scale.set(width / 0.07, 0.35, 0.4);
                    mesh2.rotation.x = -0.4;
                }

                // the nose: down from between his eyes, hanging over his mouth, its tip a fat bulb with two nostrils
                put(head2, mesh({ geo: G.sphere, material: DEEP, x: 0, y: 0.17, z: 0.245 })).scale.set(0.075, 0.12, 0.07);
                put(head2, mesh({ geo: G.sphere, material: DEEP, x: 0, y: 0.075, z: 0.275 })).scale.set(0.085, 0.06, 0.065);
                put(head2, mesh({ geo: G.sphere, material: PALE, x: 0.02, y: 0.1, z: 0.33 })).scale.set(0.025, 0.018, 0.01);

                for (const sx of [-1, 1])
                {
                    put(head2, mesh({ geo: G.sphere, material: 0x7A3E3E, x: sx * 0.03, y: 0.04, z: 0.315 })).scale.set(0.013, 0.009, 0.01);
                }

                // the mouth under it: a thick lip turned down at the corners
                const lip = put(head2, mesh({ geo: frown, material: LIP, x: 0, y: -0.03, z: 0.225 }));
                lip.scale.set(1.7, 1.1, 1.6);

                for (const sx of [-1, 1])
                {
                    put(head2, mesh({ geo: G.sphere, material: LIP, x: sx * 0.115, y: -0.04, z: 0.21 })).scale.setScalar(0.019);
                }

                // sad little eyes looking down, heavy lids slanting down at their ends, bags under them, his brows up in the middle
                for (const sx of [-1, 1])
                {
                    eye({ object: head2, x: sx * 0.105, y: 0.27, z: 0.195, radius: 0.034, object2: { skin: SKIN, white: 0xF4EEE6, iris: 0x5A6A8A, lid: 0.05, tilt: -0.4, look: -0.25 } });
                    put(head2, mesh({ geo: G.sphere, material: DEEP, x: sx * 0.105, y: 0.228, z: 0.21 })).scale.set(0.044, 0.017, 0.02);
                    const brow = put(head2, mesh({ geo: G.sphere, material: 0xB87A74, x: sx * 0.1, y: 0.315, z: 0.205 }));
                    brow.scale.set(0.045, 0.01, 0.014);
                    brow.rotation.z = -sx * 0.35;
                }
            }
        }
    }
}

function sardine(parent: Object3D, at: Vector3, radius: number)
{
    const SILVER = 0xB8C4CC;
    const BACK   = 0x4E7A8E;
    const BELLY  = 0xE8EEF2;
    const group  = put(parent, new Group());
    group.position.copy(at);
    group.scale.setScalar(radius);
    put(group, mesh({ geo: G.sphere, material: SILVER, x: 0, y: 0, z: 0, cast: true })).scale.set(1, 2.3, 0.92);
    put(group, mesh({ geo: G.sphere, material: BACK, x: 0, y: 0.1, z: -0.25 })).scale.set(0.82, 2.05, 0.72);
    put(group, mesh({ geo: G.sphere, material: BELLY, x: 0, y: -0.15, z: 0.4 })).scale.set(0.68, 1.75, 0.55);

    addSphere3();

    put(group, mesh({ geo: G.sphere, material: 0x2A2A30, x: 0, y: 2.2, z: 0.35 })).scale.set(0.38, 0.22, 0.3);
    const lip = put(group, mesh({ geo: new TorusGeometry(0.34, 0.08, 5, 14), material: 0x9AA8B2, x: 0, y: 2.2, z: 0.35 }));
    lip.rotation.x = Math.PI / 2 - 0.4;
    lip.scale.set(1.05, 0.85, 1);

    return group;

    function addSphere3()
    {
        for (const sx of [-1, 1])
        {
            put(group, mesh({ geo: G.sphere, material: 0xD8E4EA, x: sx * 0.86, y: -0.1, z: 0.25 })).scale.set(0.05, 1.5, 0.1);

            for (const [y, z] of [[-0.95, 0.25], [-0.55, 0.32], [-0.15, 0.36], [0.25, 0.34]])
            {
                const sp = put(group, mesh({ geo: G.sphere, material: 0x24343E, x: sx * 0.88, y, z }));
                sp.scale.set(0.05, 0.12, 0.12);
            }

            const gill = put(group, mesh({ geo: new TorusGeometry(0.5, 0.05, 4, 12, Math.PI), material: 0x6A7A86, x: sx * 0.55, y: 0.85, z: 0.35 }));
            gill.rotation.set(0, sx * 0.9, Math.PI);
            eye({ object: group, x: sx * 0.6, y: 1.25, z: 0.42, radius: 0.38, object2: { skin: SILVER, white: 0xF2F0E8, iris: 0xC9A040, lid: -0.9 } });
        }
    }
}

function trenchCoat()
{
    const SILVER = 0xB8C4CC;
    const COAT   = 0xA88E5E;
    const TRIM   = 0x8E7548;
    const BUTTON = 0x4A3A26;
    const hood   = new Hood({ coat: COAT, lapel: TRIM, shirt: 0x5E5A50, hand: SILVER });
    put(hood.body, mesh({ geo: G.cyl, material: COAT, x: 0, y: 0.3, z: 0, cast: true })).scale.set(0.3, 0.42, 0.28);
    put(hood.body, mesh({ geo: new TorusGeometry(0.29, 0.025, 5, 20), material: 0x6B5536, x: 0, y: 0.5, z: 0 })).rotation.x = Math.PI / 2;
    put(hood.body, mesh({ geo: G.box, material: 0xB89A4A, x: 0.04, y: 0.5, z: 0.3 })).scale.set(0.07, 0.055, 0.015);
    put(hood.body, mesh({ geo: G.box, material: 0x6B5536, x: 0.04, y: 0.5, z: 0.308 })).scale.set(0.04, 0.03, 0.01);

    // double-breasted: two rows of buttons down the front, on the coat and on down its skirt
    addHood2();

    // (the collar a ring turned up round his neck, open at the front, flaring out a little at its top)
    put(hood.body, mesh({ geo: new CylinderGeometry(0.16, 0.13, 0.17, 20, 1, true, Math.PI * 0.18, Math.PI * 1.64), material: new MeshLambertMaterial({ color: TRIM, side: DoubleSide }), x: 0, y: 0.99, z: 0.0, cast: true }));

    // a cuff round each sleeve, and a sardine looking out of it
    addHat();

    // the tail, forked, out under the hem behind
    for (const sx of [-1, 1])
    {
        const lobe = put(hood, mesh({ geo: G.cone, material: SILVER, x: sx * 0.04, y: 0.05, z: -0.16 }));
        lobe.scale.set(0.05, 0.12, 0.018);
        lobe.rotation.set(2.6, 0, sx * 0.5);
    }

    hood.scale.setScalar(1.12);

    return hood;

    function addHood2()
    {
        for (const sx of [-1, 1])
        {
            for (const [y, z] of [[0.78, 0.25], [0.66, 0.262], [0.4, 0.29], [0.24, 0.29]])
            {
                put(hood.body, mesh({ geo: G.sphere, material: BUTTON, x: sx * 0.075, y, z })).scale.setScalar(0.016);
            }
        }

        // pocket flaps, epaulettes, the collar turned up round his neck, the hem's split at the back
        for (const sx of [-1, 1])
        {
            const flap = put(hood.body, mesh({ geo: G.box, material: TRIM, x: sx * 0.17, y: 0.4, z: 0.27 }));
            flap.scale.set(0.11, 0.025, 0.012);
            flap.rotation.y = sx * 0.55;
            const ep = put(hood.body, mesh({ geo: G.box, material: TRIM, x: sx * 0.24, y: 0.905, z: 0 }));
            ep.scale.set(0.12, 0.02, 0.07);
            ep.rotation.z = -sx * 0.15;
            put(hood.body, mesh({ geo: G.sphere, material: BUTTON, x: sx * 0.19, y: 0.92, z: 0.02 })).scale.setScalar(0.012);
        }
    }

    function addHat()
    {
        for (const arm of hood.arms)
        {
            const cuff = put(arm, mesh({ geo: new TorusGeometry(0.062, 0.014, 4, 14), material: TRIM, x: 0, y: -0.3, z: 0 }));
            cuff.rotation.x = Math.PI / 2;
            // (upside down, his snout out of the cuff, looking out forwards)
            sardine(arm, new Vector3(0, -0.4, 0.03), 0.042).rotation.set(-0.5, 0, Math.PI);
        }

        // the one on top, under the fedora, with his false moustache
        const top = sardine(hood.head, new Vector3(0, 0.23, 0.02), 0.115);
        top.rotation.x = -0.05;

        for (const sx of [-1, 1])
        {
            const tash = put(hood.head, mesh({ geo: G.sphere, material: 0x2A1E16, x: sx * 0.035, y: 0.325, z: 0.125 }));
            tash.scale.set(0.042, 0.013, 0.014);
            tash.rotation.z = sx * 0.3;
            const curlEnd = put(hood.head, mesh({ geo: G.sphere, material: 0x2A1E16, x: sx * 0.075, y: 0.337, z: 0.112 }));
            curlEnd.scale.setScalar(0.011);
        }

        // (sat down over the tip of his snout, so it's on him, not over him)
        const hat = put(hood.head, new Group());
        hat.position.set(0, 0.455, 0.015);
        hat.rotation.set(-0.05, 0, -0.12);
        hat.scale.setScalar(0.5);
        hat.add(mesh({ geo: new CylinderGeometry(0.37, 0.37, 0.025, 20), material: 0x3A3026, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: new CylinderGeometry(0.2, 0.23, 0.2, 16), material: 0x3A3026, x: 0, y: 0.11, z: 0, cast: true }));
        hat.add(mesh({ geo: new CylinderGeometry(0.233, 0.233, 0.05, 16), material: 0x6B2A2A, x: 0, y: 0.04, z: 0 }));
        const pinch = put(hat, mesh({ geo: G.sphere, material: 0x2A221A, x: 0, y: 0.2, z: 0.02 }));
        pinch.scale.set(0.12, 0.02, 0.06);
    }
}

function squid()
{
    const SKIN  = 0xC77FA6;
    const SPOT  = 0x9E5A80;
    const hood  = new Hood({ coat: 0xD8DDD2, lapel: 0xC2C8BC, shirt: 0x3A6A4A, hand: SKIN });
    const head2 = hood.head;
    put(head2, mesh({ geo: G.cone, material: SKIN, x: 0, y: 0.45, z: -0.01, cast: true })).scale.set(0.17, 0.5, 0.16);
    put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.17, z: 0.02, cast: true })).scale.set(0.17, 0.16, 0.16);

    addSphere2();

    put(head2, mesh({ geo: G.box, material: 0x5A4A2A, x: 0, y: 0.22, z: -0.05 })).scale.set(0.36, 0.025, 0.2);

    for (let i = 0; i < SQUID_SCALE_COUNT; i++)
    {
        const angle = (i / 5 - 0.5) * 1.6;
        const mesh2 = put(head2, mesh({ geo: G.cone, material: SKIN, x: Math.sin(angle) * 0.1, y: -0.02, z: 0.08 + Math.cos(angle) * 0.04 }));
        mesh2.scale.set(0.025, 0.18, 0.025);
        mesh2.rotation.set(Math.PI + 0.25, 0, angle * 0.3);
    }

    return hood;

    function addSphere2()
    {
        for (const scale2 of [-1, 1])
        {
            const fin = put(head2, mesh({ geo: G.sphere, material: SPOT, x: scale2 * 0.1, y: 0.62, z: -0.01 }));
            fin.scale.set(0.1, 0.05, 0.03);
            fin.rotation.z = scale2 * 0.5;
        }

        for (const [x, y] of [[0.06, 0.38], [-0.07, 0.48], [0.03, 0.56], [-0.04, 0.3]])
        {
            put(head2, mesh({ geo: G.sphere, material: SPOT, x, y, z: 0.1 })).scale.set(0.02, 0.02, 0.01);
        }

        eyes({ object: head2, x: 0.085, y: 0.2, z: 0.13, radius: 0.048, white: 0xF4EED8 });

        for (const scale3 of [-1, 1])
        {
            const rim = put(head2, mesh({ geo: new TorusGeometry(0.06, 0.014, 6, 16), material: 0xC9A23A, x: scale3 * 0.085, y: 0.2, z: 0.16 }));
            rim.castShadow = false;
            put(head2, mesh({ geo: new CylinderGeometry(0.055, 0.055, 0.01, 14), material: glowing(0x9BE8D8, 0x1A4A44, 0.45), x: scale3 * 0.085, y: 0.2, z: 0.165 })).rotation.x = Math.PI / 2;
        }
    }
}

function octopus()
{
    const SKIN      = 0xD9774A;
    const SPOT      = 0xEC9A6C;
    const SUCKER    = 0xF0C0A0;
    const SHIRT     = 0xEDEAE0;
    const VEST      = 0x5A3E28;
    const VEST_EDGE = 0x4A3220;
    const hood      = new Hood({ coat: SHIRT, lapel: SHIRT, shirt: SHIRT, hand: SKIN });

    // shirtsleeves, and the garters holding them up
    addHood();

    const front = (y: number) => 0.95 * (0.262 + (0.93 - y) / 0.42 * 0.056);

    return finishMantle();

    function addHood()
    {
        for (const arm of hood.arms)
        {
            const garter = put(arm, mesh({ geo: G.cyl, material: 0x2E3A5A, x: 0, y: -0.1, z: 0 }));
            garter.scale.set(0.066, 0.025, 0.066);
        }

        put(hood.body, mesh({ geo: new CylinderGeometry(0.31, 0.345, 0.23, 16), material: 0x34343C, x: 0, y: 0.4, z: 0, cast: true })).scale.set(1, 1, 0.96);
        const belt = put(hood.body, mesh({ geo: new TorusGeometry(0.29, 0.016, 4, 24), material: 0x1E1E22, x: 0, y: 0.515, z: 0 }));
        belt.rotation.x = Math.PI / 2;
        belt.scale.set(1.1, 1.06, 1);
        put(hood.body, mesh({ geo: new CylinderGeometry(0.262, 0.318, 0.42, 16), material: VEST, x: 0, y: 0.72, z: 0, cast: true })).scale.set(1, 1, 0.95);
        put(hood.body, mesh({ geo: G.sphere, material: SHIRT, x: 0, y: 0.82, z: 0.255 })).scale.set(0.075, 0.11, 0.03);
        put(hood.body, mesh({ geo: G.sphere, material: 0x6A2A2A, x: 0, y: 0.8, z: 0.282 })).scale.set(0.022, 0.085, 0.01);
        put(hood.body, mesh({ geo: G.sphere, material: 0x5A2222, x: 0, y: 0.895, z: 0.258 })).scale.set(0.022, 0.018, 0.014);

        for (const sx of [-1, 1])
        {
            const edge = put(hood.body, mesh({ geo: G.sphere, material: VEST_EDGE, x: sx * 0.06, y: 0.81, z: 0.262 }));
            edge.scale.set(0.02, 0.12, 0.012);
            edge.rotation.z = -sx * 0.32;
            const point = put(hood.body, mesh({ geo: G.cone, material: VEST, x: sx * 0.07, y: 0.47, z: 0.315 }));
            point.scale.set(0.07, 0.08, 0.02);
            point.rotation.x = Math.PI;
        }
    }

    function finishMantle()
    {
        for (const y of [0.56, 0.62, 0.68, 0.74])
        {
            put(hood.body, mesh({ geo: G.sphere, material: 0xC9A23A, x: 0, y, z: front(y) + 0.004 })).scale.setScalar(0.012);
        }

        const chain = put(hood.body, mesh({ geo: new TorusGeometry(0.075, 0.005, 4, 14, Math.PI), material: 0xE0B040, x: 0.075, y: 0.66, z: front(0.64) + 0.004 }));
        chain.rotation.z = Math.PI;
        const head2 = hood.head;
        // the mantle, leaning back, and the lower face it grows out of, freckled all over
        const mantle = put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.38, z: -0.08, cast: true }));
        mantle.scale.set(0.23, 0.3, 0.25);
        mantle.rotation.x = -0.35;
        put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.17, z: 0.03, cast: true })).scale.set(0.2, 0.15, 0.19);
        speckle({ object: head2, color: SPOT, vector: new Vector3(0, 0.38, -0.08), vector2: new Vector3(0.23, 0.3, 0.25), at: [[0.4, 0.5], [-0.6, 0.45], [0.1, 0.6], [0.75, 0.4], [-0.85, 0.42], [-0.2, 0.36]], size: 0.02 });

        // big bulging eyes, low on either side, heavy-lidded from a day of sums; the siphon at his side, the pencil behind it
        for (const sx of [-1, 1])
        {
            put(head2, mesh({ geo: G.sphere, material: SKIN, x: sx * 0.12, y: 0.22, z: 0.11 })).scale.setScalar(0.068);
            eye({ object: head2, x: sx * 0.125, y: 0.23, z: 0.165, radius: 0.06, object2: { skin: SKIN, white: 0xF2E8C8, iris: 0xC9A23A, lid: -0.55, tilt: 0.1, bar: true } });
        }

        return finishSiphon();

        function finishSiphon()
        {
            const siphon = put(head2, mesh({ geo: G.cyl, material: SKIN, x: 0.19, y: 0.12, z: 0.0 }));
            siphon.scale.set(0.035, 0.09, 0.035);
            siphon.rotation.z = -0.9;
            put(head2, mesh({ geo: G.sphere, material: 0x8A3A22, x: 0.225, y: 0.14, z: 0.0 })).scale.set(0.02, 0.012, 0.02);
            const pencil = put(head2, mesh({ geo: G.cyl, material: 0xE8B83A, x: 0.2, y: 0.32, z: 0.0 }));
            pencil.scale.set(0.009, 0.16, 0.009);
            pencil.rotation.set(0.15, 0, 1.25);
            const tip = put(head2, mesh({ geo: G.cone, material: 0xE8D2A8, x: 0.277, y: 0.348, z: 0.012 }));
            tip.scale.set(0.009, 0.03, 0.009);
            tip.rotation.set(0.15, 0, 1.25 - Math.PI);

            const band = put(head2, mesh({ geo: new TorusGeometry(1, 0.06, 5, 28), material: 0x1E5A34, x: 0, y: 0.35, z: -0.03 }));
            band.rotation.x = Math.PI / 2 - 0.12;
            band.scale.set(0.215, 0.215, 0.3);
            const brim = put(head2, mesh({ geo: new CylinderGeometry(0.31, 0.31, 0.012, 24, 1, false, -Math.PI / 2, Math.PI), material: glowing(0x6ADB8A, 0x0E4A24, 0.72), x: 0, y: 0.35, z: 0.0 }));
            brim.rotation.x = 0.18;
            put(head2, mesh({ geo: new TorusGeometry(0.31, 0.008, 4, 24, Math.PI), material: 0x2E7A44, x: 0, y: 0.35, z: 0 })).rotation.set(Math.PI / 2 + 0.18, 0, 0);
            // the six arms out over his desk: tapering, curling up at their tips, a row of suckers under each
            const arms: Group[] = [];

            addSphere();

            return { g: hood, arms };

            function addSphere()
            {
                for (let i = 0; i < OCTOPUS_POSITION_COUNT; i++)
                {
                    const group  = put(hood.body, new Group());
                    const scale2 = i % 2 ? 1 : -1;
                    const factor = Math.floor(i / 2);
                    group.position.set(scale2 * (0.12 + factor * 0.06), 0.56, 0.24);
                    group.rotation.set(-1.2 + factor * 0.12, scale2 * (0.25 + factor * 0.3), 0);
                    const curl = put(group, new Group());

                    for (let j = 0; j < OCTOPUS_SCALE_COUNT; j++)
                    {
                        const time   = j / 9;
                        const radius = 0.042 * (1 - 0.72 * time);
                        const y      = -0.42 * time;
                        const z      = 0.07 * Math.sin(Math.PI * time * 0.9) + 0.06 * time * time;
                        put(curl, mesh({ geo: G.sphere, material: SKIN, x: 0, y, z })).scale.set(radius, radius * 1.4, radius);

                        if (j % 2 && j < OCTOPUS_SCALE_COUNT_2)
                        {
                            put(curl, mesh({ geo: G.sphere, material: SUCKER, x: 0, y, z: z - radius * 0.85 })).scale.set(radius * 0.45, radius * 0.45, radius * 0.2);
                        }
                    }

                    if (factor === 0)
                    {
                        const pen = put(curl, mesh({ geo: G.cyl, material: 0xE8B83A, x: 0, y: -0.42, z: 0.11 }));
                        pen.scale.set(0.008, 0.12, 0.008);
                        pen.rotation.x = 0.6;
                    }

                    arms.push(group);
                }
            }
        }
    }
}

const RIBBON = glowing(0xFFC8E0, 0xB03070, 0.7);

function jelly()
{
    const group = new Group();
    const bell  = put(group, new Group());
    put(bell, mesh({ geo: halfBall, material: glowing(0xFFB0D2, 0xC23A7A, 0.82), x: 0, y: 0, z: 0 })).scale.set(0.34, 0.3, 0.34);
    put(bell, mesh({ geo: G.sphere, material: glowing(0xFFE0EE, 0xFF7AB8), x: 0, y: 0.08, z: 0 })).scale.set(0.16, 0.12, 0.16);
    const rim = put(bell, mesh({ geo: new TorusGeometry(0.33, 0.035, 6, 28), material: glowing(0xFF9AC8, 0xE0458E), x: 0, y: 0, z: 0 }));
    rim.rotation.x = Math.PI / 2;

    for (let i = 0; i < JELLY_STEP_COUNT; i++)
    {
        const angle = i / 18 * Math.PI * 2;
        put(bell, mesh({ geo: G.sphere, material: 0xF6F0E6, x: Math.sin(angle) * 0.36, y: -0.03, z: Math.cos(angle) * 0.36 })).scale.setScalar(0.022);
    }

    for (const scale2 of [-1, 1])
    {
        put(bell, mesh({ geo: G.sphere, material: 0x2A1020, x: scale2 * 0.09, y: 0.12, z: 0.29 })).scale.set(0.028, 0.012, 0.012);
        const lash = put(bell, mesh({ geo: G.box, material: 0x2A1020, x: scale2 * 0.12, y: 0.13, z: 0.285 }));
        lash.scale.set(0.03, 0.006, 0.006);
        lash.rotation.z = -scale2 * 0.5;
    }

    put(bell, mesh({ geo: G.sphere, material: 0xD0203E, x: 0, y: 0.05, z: 0.31 })).scale.set(0.04, 0.018, 0.012);
    const ribbons: Group[] = [];

    addSeg();

    return { g: group, bell, ribbons };

    function addSeg()
    {
        for (let i = 0; i < JELLY_POSITION_COUNT; i++)
        {
            const first  = i / 8 * Math.PI * 2;
            const group2 = put(group, new Group());
            group2.position.set(Math.sin(first) * 0.22, -0.02, Math.cos(first) * 0.22);

            for (let index = 0; index < JELLY_SCALE_COUNT; index++)
            {
                const seg = put(group2, mesh({ geo: G.box, material: RIBBON, x: 0, y: -0.1 - index * 0.18, z: 0 }));
                seg.scale.set(0.05 - index * 0.006, 0.18, 0.012);
                seg.rotation.y = first;
            }

            ribbons.push(group2);
        }
    }
}

// ---------- in the room ----------
const al        = angler();
const gus       = blob();
const coat      = trenchCoat();
const doc       = squid();
const velvet    = jelly();
const inky      = octopus();
const STOOL_TOP = 0.85;

const SING_Y = STAGE.h + 1.05;
// Al stands on the duckboard behind his bar (cellar.ts), so he's seen over his counter; and he's a big fish.
export const DUCKBOARD = 0.22;
al.g.position.set(BARMAN.x, CY + DUCKBOARD, BARMAN.z);
al.g.scale.setScalar(1.1);
gus.position.set(GUS.x, CY, GUS.z);
gus.sit(STOOL_TOP);
coat.position.set(COAT_SPOT.x, CY, COAT_SPOT.z);
coat.rotation.y = COAT_SPOT.face;
doc.position.set(SNUG.x, CY, SNUG.z);
doc.rotation.y = SNUG.face;
doc.sit(0.51);
velvet.g.position.set(STAGE.x, CY + SING_Y, STAGE.z + 0.3);

inky.g.position.set(LEDGER.clerk.x, CY, LEDGER.clerk.z);
inky.g.rotation.y = Math.PI / 2;
inky.g.sit(0.5);
const swivel = new Group();
swivel.position.set(LEDGER.clerk.x, CY, LEDGER.clerk.z);
put(swivel, mesh({ geo: new CylinderGeometry(0.2, 0.2, 0.06, 14), material: 0x3A2618, x: 0, y: 0.47, z: 0 }));
put(swivel, mesh({ geo: G.cyl, material: 0x262E33, x: 0, y: 0.23, z: 0 })).scale.set(0.03, 0.44, 0.03);
put(swivel, mesh({ geo: new CylinderGeometry(0.2, 0.22, 0.03, 12), material: 0x262E33, x: 0, y: 0.015, z: 0 }));
// (each drawn in a few meshes rather than dozens: whatever moves on its own kept apart)
settle({ hood: al.g, walks: false, keep: [al.lure, ...al.lids] });
flatten(al.lure);
settle({ hood: gus });
settle({ hood: coat });
settle({ hood: doc });

for (const arm of inky.arms)
{
    flatten(arm.children[0]);
}

settle({ hood: inky.g, walks: false, keep: inky.arms });
flatten(velvet.bell);

for (const ribbon of velvet.ribbons)
{
    flatten(ribbon);
}

const flask = new Group();
flask.position.set(SNUG.table.x + 0.12, CY + 0.75, SNUG.table.z - 0.18);
put(flask, mesh({ geo: G.sphere, material: glowing(0x9CFFB0, 0x2EC050, 0.85), x: 0, y: 0.07, z: 0 })).scale.setScalar(0.07);
put(flask, mesh({ geo: G.cyl, material: glowing(0xCFFFE0, 0x1A6030, 0.6), x: 0, y: 0.17, z: 0 })).scale.set(0.02, 0.1, 0.02);
const bubbles = Array.from({ length: 4 }, (_, i) =>
{
    const second = put(flask, mesh({ geo: G.sphere, material: glowing(0xD8FFE0, 0x5AE080, 0.8), x: 0, y: 0.2, z: 0 }));
    second.scale.setScalar(0.012);
    second.userData.t = i / 4;

    return second;
});

export const glass = quietly(() => pieceOf('clubDrinks', 'barGlass'));

for (const piece of meshesOf(glass))
{
    piece.castShadow = false;
}

glass.visible = false;
glass.position.set(BARMAN.x, CY + DEN_BAR.h + 0.005, DEN_BAR.front - 0.2);

export const regulars: Record<Exclude<Regular, 'velvet'>, Hood> = { al: al.g, gus, coat, doc, inky: inky.g };
export const regularParts: Object3D[]                           = [al.g, gus, coat, doc, velvet.g, flask, glass, inky.g, swivel];

export const BUBBLE_Y: Record<Regular, number> = { al: 2.1, gus: 1.85, coat: 2.4, doc: 2.0, velvet: 0.75, inky: 1.95 };

export const where = (regular: Regular) => (regular === 'velvet' ? velvet.g : regulars[regular]).position;

export const velvetAt = velvet.g;

// Al's blinks: how long one takes, and the gaps between them (a few seconds, never quite the same, going round).
const BLINK      = 0.18;
const BLINK_GAPS = [3.4, 5.1, 2.6, 6.2, 4.0, 1.1, 4.6];

const lidOpen = al.lids.map(object => object.rotation.x);
let time      = 0;
let blinkIn   = BLINK_GAPS[0];
let blinkN    = 0;

export function updRegulars(dt: number)
{
    time += dt;

    for (const hood of Object.values(regulars))
    {
        hood.update(dt);
    }

    al.lure.rotation.x = Math.sin(time * 1.3) * 0.12;
    al.g.arms[1].rotation.x = -0.9 + Math.sin(time * 5) * 0.12;
    al.g.arms[1].rotation.z = 0.25 + Math.cos(time * 5) * 0.1;

    // (his lids down over his eyes and up again)
    if ((blinkIn -= dt) <= -BLINK)
    {
        blinkIn = BLINK_GAPS[++blinkN % BLINK_GAPS.length];
    }

    const shut = blinkIn < 0 ? Math.sin(-blinkIn / BLINK * Math.PI) : 0;
    al.lids.forEach((object, i) =>
    {
        object.rotation.x = lidOpen[i] + (Math.PI / 2 - lidOpen[i]) * shut;
    });
    velvet.g.position.y = CY + SING_Y + Math.sin(time * 0.9) * 0.07;
    velvet.bell.scale.set(1 + Math.sin(time * 1.8) * 0.04, 1 - Math.sin(time * 1.8) * 0.05, 1 + Math.sin(time * 1.8) * 0.04);
    velvet.ribbons.forEach((group, i) =>
    {
        group.rotation.x = Math.sin(time * 1.4 + i) * 0.18;
        group.rotation.z = Math.cos(time * 1.1 + i * 0.7) * 0.15;
    });
    inky.arms.forEach((group, i) =>
    {
        group.rotation.z = Math.sin(time * (3.1 + i * 0.4) + i) * 0.12;
        group.children[0].position.x = Math.sin(time * 7 + i * 2) * 0.01;
    });

    for (const bubble of bubbles)
    {
        bubble.userData.t = (bubble.userData.t + dt * 0.6) % 1;
        bubble.position.set(Math.sin(bubble.userData.t * 9 + bubble.id) * 0.015, 0.2 + bubble.userData.t * 0.3, 0);
        bubble.scale.setScalar(0.012 * (1 - bubble.userData.t * 0.5));
    }
}
