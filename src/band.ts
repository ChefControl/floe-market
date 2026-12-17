import { CylinderGeometry, Group, MeshLambertMaterial, type Object3D, SphereGeometry, TorusGeometry } from 'three';
import { CY, parts } from './cellar';
import { BAND, BANDSTAND } from './ecs/cellarPlan';
import { Hood, flatten, settle } from './family';
import { noirHeard } from './music';
import { eighth, NOIR_STEPS, noirScore } from './noir';
import { eye } from './regulars';
import { G, mesh } from './render';

const SEAHORSE_SCALE_COUNT = 4;
const SAX_SCALE_COUNT      = 5;
const CRAB_SCALE_COUNT     = 5;
const SINCE_BACK_LIMIT     = 10;
const TAP_X_S_VALUE        = 6;

const put = <Item extends Object3D>(parent: Object3D, model: Item) =>
{
    parent.add(model);

    return model;
};

const halfBall = new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const BRASS    = new MeshLambertMaterial({ color: 0xD9A93A, emissive: 0x3A2808 });
const TOP      = CY + BANDSTAND.h;

const place = (group: Group, at: { x: number; z: number; face: number }) =>
{
    group.position.set(at.x, TOP, at.z);
    group.rotation.y = at.face;
    parts.den.add(group);

    return group;
};

function trumpet()
{
    const group = new Group();
    const pipe  = put(group, mesh({ geo: G.cyl, material: BRASS, x: 0, y: 0, z: 0.22 }));
    pipe.scale.set(0.012, 0.44, 0.012);
    pipe.rotation.x = Math.PI / 2;
    const back = put(group, mesh({ geo: G.cyl, material: BRASS, x: 0, y: -0.06, z: 0.2 }));
    back.scale.set(0.012, 0.3, 0.012);
    back.rotation.x = Math.PI / 2;

    for (const z of [0.16, 0.2, 0.24])
    {
        put(group, mesh({ geo: G.cyl, material: BRASS, x: 0, y: -0.03, z })).scale.set(0.014, 0.1, 0.014);
    }

    const bell = put(group, mesh({ geo: new CylinderGeometry(0.075, 0.015, 0.2, 16, 1, true), material: BRASS, x: 0, y: 0, z: 0.53 }));
    bell.rotation.x = Math.PI / 2;
    // (the harmon mute: a dark cup stopping the bell, its stem out the front)
    put(group, mesh({ geo: G.sphere, material: 0x6A6E74, x: 0, y: 0, z: 0.6 })).scale.set(0.06, 0.06, 0.035);
    const stem = put(group, mesh({ geo: G.cyl, material: 0x8A8E94, x: 0, y: 0, z: 0.64 }));
    stem.scale.set(0.012, 0.05, 0.012);
    stem.rotation.x = Math.PI / 2;
    put(group, mesh({ geo: G.sphere, material: 0xC9CDD2, x: 0, y: 0, z: 0.003 })).scale.set(0.016, 0.016, 0.012);

    return group;
}

function seahorse()
{
    const SKIN = 0xE8A03A;
    const DEEP = 0xC97E24;
    const hood = new Hood({ coat: 0x5A1E2E, lapel: 0x3E1420, shirt: 0xF2EEE2, hand: SKIN });
    put(hood.body, mesh({ geo: G.sphere, material: 0x111114, x: 0, y: 0.86, z: 0.225 })).scale.set(0.045, 0.02, 0.02);
    const head2 = hood.head;
    // the head: tall, bent forward over a long tube of a snout, a coronet of knobs on top, ridges down the back of his neck
    put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.2, z: -0.02, cast: true })).scale.set(0.15, 0.2, 0.17);
    const snout = put(head2, mesh({ geo: G.cyl, material: SKIN, x: 0, y: 0.18, z: 0.2, cast: true }));
    snout.scale.set(0.045, 0.24, 0.045);
    snout.rotation.x = Math.PI / 2 - 0.15;
    put(head2, mesh({ geo: G.sphere, material: DEEP, x: 0, y: 0.162, z: 0.32 })).scale.set(0.05, 0.045, 0.02);

    addCone();

    // (his cheeks, puffed out as he blows)
    const cheeks = [-1, 1].map(sx =>
    {
        const mesh2 = put(head2, mesh({ geo: G.sphere, material: SKIN, x: sx * 0.09, y: 0.14, z: 0.1 }));
        mesh2.scale.setScalar(0.05);

        return mesh2;
    });
    const horn = put(head2, trumpet());
    horn.position.set(0, 0.16, 0.33);
    horn.rotation.x = 0.3;

    for (const [i, group] of hood.arms.entries())
    {
        const scale2 = i ? 1 : -1;
        group.rotation.set(-1.45, 0, -scale2 * 0.5);
    }

    return { g: hood, horn, cheeks };

    function addCone()
    {
        for (const [x, y, z] of [[0, 0.42, -0.02], [-0.05, 0.39, -0.06], [0.05, 0.39, -0.06], [0, 0.37, -0.11]])
        {
            put(head2, mesh({ geo: G.cone, material: DEEP, x, y, z })).scale.set(0.025, 0.07, 0.025);
        }

        for (let i = 0; i < SEAHORSE_SCALE_COUNT; i++)
        {
            put(head2, mesh({ geo: G.sphere, material: DEEP, x: 0, y: 0.3 - i * 0.08, z: -0.17 + i * 0.01 })).scale.set(0.03, 0.025, 0.025);
        }

        for (const sx of [-1, 1])
        {
            eye({ object: head2, x: sx * 0.1, y: 0.26, z: 0.1, radius: 0.045, object2: { skin: SKIN, white: 0xF4EEDC, iris: 0x2E5A3A, lid: 0.1, tilt: 0.2 } });
        }
    }
}

function sax()
{
    const group = new Group();
    put(group, mesh({ geo: G.sphere, material: 0x1A1A1E, x: 0, y: 0, z: 0 })).scale.set(0.015, 0.02, 0.03);
    const neck = put(group, mesh({ geo: G.cyl, material: BRASS, x: 0, y: -0.04, z: 0.06 }));
    neck.scale.set(0.012, 0.15, 0.012);
    neck.rotation.x = 1.1;
    put(group, mesh({ geo: new CylinderGeometry(0.03, 0.05, 0.5, 14), material: BRASS, x: 0, y: -0.33, z: 0.12 }));
    const bend = put(group, mesh({ geo: new TorusGeometry(0.075, 0.05, 8, 14, Math.PI), material: BRASS, x: 0, y: -0.58, z: 0.195 }));
    bend.rotation.set(0, Math.PI / 2, Math.PI);
    put(group, mesh({ geo: new CylinderGeometry(0.075, 0.055, 0.24, 14), material: BRASS, x: 0, y: -0.46, z: 0.27 }));
    put(group, mesh({ geo: new CylinderGeometry(0.11, 0.075, 0.06, 16, 1, true), material: BRASS, x: 0, y: -0.32, z: 0.27 }));

    for (let i = 0; i < SAX_SCALE_COUNT; i++)
    {
        put(group, mesh({ geo: G.sphere, material: 0xF2E2B0, x: 0, y: -0.18 - i * 0.07, z: 0.17 })).scale.set(0.018, 0.018, 0.01);
    }

    return group;
}

function grouper()
{
    const SKIN  = 0x7A6E44;
    const SPOT  = 0x4E4628;
    const BELLY = 0xC9BE8A;
    const hood  = new Hood({ coat: 0x2E3440, lapel: 0x22272F, shirt: 0xE8E2D4, hand: SKIN });

    // the pinstripes, and a red pocket square
    for (const x of [-0.17, -0.09, 0.09, 0.17])
    {
        put(hood.body, mesh({ geo: G.box, material: 0x4A5260, x, y: 0.6, z: 0.27 })).scale.set(0.006, 0.5, 0.01);
    }

    put(hood.body, mesh({ geo: G.box, material: 0xB8323A, x: 0.15, y: 0.78, z: 0.24 })).scale.set(0.06, 0.03, 0.012);
    const head2 = hood.head;
    // a big heavy head, wider than it's tall, the mouth wide with thick lips that jut out
    put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.2, z: 0.02, cast: true })).scale.set(0.24, 0.2, 0.24);
    put(head2, mesh({ geo: G.sphere, material: BELLY, x: 0, y: 0.1, z: 0.1 })).scale.set(0.18, 0.08, 0.17);
    const lips = put(head2, mesh({ geo: new TorusGeometry(0.11, 0.035, 6, 16), material: 0x9A7E58, x: 0, y: 0.12, z: 0.23 }));
    lips.scale.set(1.15, 0.55, 1);
    put(head2, mesh({ geo: G.sphere, material: 0x2A1E1A, x: 0, y: 0.12, z: 0.235 })).scale.set(0.11, 0.035, 0.02);

    for (const [angle, y] of [[0.6, 0.3], [-0.7, 0.28], [1.2, 0.2], [-1.25, 0.18], [0.2, 0.36], [-0.3, 0.34], [1.5, 0.28], [-1.5, 0.26]])
    {
        put(head2, mesh({ geo: G.sphere, material: SPOT, x: Math.sin(angle) * 0.235, y, z: 0.02 + Math.cos(angle) * 0.22 })).scale.set(0.025, 0.025, 0.02);
    }

    return finishHat();

    function finishHat()
    {
        for (const sx of [-1, 1])
        {
            eye({ object: head2, x: sx * 0.14, y: 0.27, z: 0.15, radius: 0.045, object2: { skin: SKIN, white: 0xEDE3C0, iris: 0xB8862E, lid: 0.15, tilt: -0.2 } });
        }

        // his fedora
        const hat = put(head2, new Group());
        hat.position.set(0, 0.37, -0.01);
        hat.rotation.set(-0.1, 0, -0.08);
        put(hat, mesh({ geo: new CylinderGeometry(0.15, 0.17, 0.14, 18), material: 0x1E1E22, x: 0, y: 0.07, z: 0 }));
        put(hat, mesh({ geo: new CylinderGeometry(0.28, 0.28, 0.015, 22), material: 0x1E1E22, x: 0, y: 0, z: 0 }));
        put(hat, mesh({ geo: new CylinderGeometry(0.172, 0.172, 0.03, 18), material: 0x8E1E2E, x: 0, y: 0.02, z: 0 }));
        const horn = put(hood.body, sax());
        horn.position.set(0.02, 1.04, 0.3);
        horn.rotation.z = 0.3;
        // (the strap, round his neck)
        put(hood.body, mesh({ geo: G.cyl, material: 0x111114, x: 0.0, y: 0.94, z: 0.24 })).scale.set(0.006, 0.12, 0.006);

        return { g: hood, horn };
    }
}

// ---------- the piano: a sea turtle ----------
function turtle()
{
    const SKIN  = 0x7A9A4A;
    const DEEP  = 0x5A7A34;
    const SHELL = 0x5A4A2A;
    const hood  = new Hood({ coat: 0x16161A, lapel: 0x0C0C0E, shirt: 0xF4F1EA, hand: SKIN });
    put(hood.body, mesh({ geo: G.sphere, material: 0x111114, x: 0, y: 0.86, z: 0.225 })).scale.set(0.05, 0.022, 0.02);
    // his shell, on his back under the tux
    const shell = put(hood.body, mesh({ geo: halfBall, material: SHELL, x: 0, y: 0.6, z: -0.17, cast: true }));
    shell.scale.set(0.32, 0.36, 0.2);
    shell.rotation.x = -Math.PI / 2;

    for (const [x, y] of [[0, 0.62], [-0.15, 0.68], [0.15, 0.68], [-0.15, 0.48], [0.15, 0.48], [0, 0.82], [0, 0.42]])
    {
        put(hood.body, mesh({ geo: G.sphere, material: 0x7A6438, x, y, z: -0.36 + Math.abs(x) * 0.25 + Math.abs(y - 0.62) * 0.25 })).scale.set(0.07, 0.06, 0.02);
    }

    const head2 = hood.head;
    put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.17, z: 0.06, cast: true })).scale.set(0.15, 0.15, 0.19);
    put(head2, mesh({ geo: G.sphere, material: DEEP, x: 0, y: 0.12, z: 0.2 })).scale.set(0.08, 0.05, 0.07);
    put(head2, mesh({ geo: G.sphere, material: 0x2E3A1E, x: 0, y: 0.1, z: 0.235 })).scale.set(0.07, 0.008, 0.02);

    addBridge();

    hood.sit(0.47);

    return hood;

    function addBridge()
    {
        for (const [x, y] of [[-0.06, 0.28], [0.07, 0.29], [0, 0.31], [-0.1, 0.22], [0.1, 0.22]])
        {
            put(head2, mesh({ geo: G.sphere, material: DEEP, x, y, z: 0.15 })).scale.set(0.03, 0.025, 0.015);
        }

        for (const sx of [-1, 1])
        {
            eye({ object: head2, x: sx * 0.075, y: 0.2, z: 0.2, radius: 0.03, object2: { skin: SKIN, white: 0xF4EEDC, iris: 0x5A3A1A, lid: 0.25, look: -0.4 } });
            const lens = put(head2, mesh({ geo: new TorusGeometry(0.045, 0.006, 5, 16), material: 0xC9A23A, x: sx * 0.075, y: 0.2, z: 0.235 }));
            lens.rotation.y = sx * 0.1;
        }

        const bridge = put(head2, mesh({ geo: G.cyl, material: 0xC9A23A, x: 0, y: 0.2, z: 0.24 }));
        bridge.scale.set(0.004, 0.06, 0.004);
        bridge.rotation.z = Math.PI / 2;

        for (const [i, group] of hood.arms.entries())
        {
            const scale2 = i ? 1 : -1;
            group.rotation.set(-0.8, 0, -scale2 * 0.22);
        }
    }
}

function upright()
{
    const group = new Group();
    const WOOD  = 0x8A3E1A;
    const DARK  = 0x4A1E0C;
    put(group, mesh({ geo: G.cyl, material: 0x9A9EA4, x: 0, y: 0.1, z: 0 })).scale.set(0.01, 0.2, 0.01);
    put(group, mesh({ geo: G.sphere, material: WOOD, x: 0, y: 0.48, z: 0, cast: true })).scale.set(0.27, 0.28, 0.12);
    put(group, mesh({ geo: G.sphere, material: WOOD, x: 0, y: 0.84, z: 0, cast: true })).scale.set(0.2, 0.2, 0.11);
    put(group, mesh({ geo: G.sphere, material: WOOD, x: 0, y: 0.66, z: 0 })).scale.set(0.17, 0.12, 0.1);

    for (const sx of [-1, 1])
    {
        const mesh2 = put(group, mesh({ geo: G.box, material: DARK, x: sx * 0.09, y: 0.6, z: 0.115 }));
        mesh2.scale.set(0.012, 0.13, 0.01);
        mesh2.rotation.z = -sx * 0.15;
    }

    put(group, mesh({ geo: G.box, material: WOOD, x: 0, y: 1.25, z: -0.02 })).scale.set(0.05, 0.62, 0.05);
    put(group, mesh({ geo: G.box, material: 0x111114, x: 0, y: 1.18, z: 0.02 })).scale.set(0.05, 0.62, 0.012);
    put(group, mesh({ geo: G.sphere, material: WOOD, x: 0, y: 1.6, z: -0.02 })).scale.set(0.035, 0.06, 0.045);
    put(group, mesh({ geo: G.box, material: 0xE8D8B0, x: 0, y: 0.62, z: 0.135 })).scale.set(0.1, 0.06, 0.01);
    put(group, mesh({ geo: G.box, material: 0x111114, x: 0, y: 0.38, z: 0.125 })).scale.set(0.06, 0.16, 0.012);

    for (const x of [-0.021, -0.007, 0.007, 0.021])
    {
        put(group, mesh({ geo: G.box, material: 0xD8D0C0, x, y: 1.0, z: 0.035 })).scale.set(0.003, 1.1, 0.003);
    }

    return group;
}

function crab()
{
    const SHELL = 0xD8542E;
    const DEEP  = 0xA83A1E;
    const hood  = new Hood({ coat: 0x2A3A5A, lapel: 0x1E2A44, shirt: 0x1A1A20, hand: SHELL });
    const head2 = hood.head;
    // a wide flat shell for a head, bumps along its front edge, eyes up on stalks, little mouthparts working under it
    put(head2, mesh({ geo: G.sphere, material: SHELL, x: 0, y: 0.16, z: 0, cast: true })).scale.set(0.3, 0.13, 0.22);

    for (let i = 0; i < CRAB_SCALE_COUNT; i++)
    {
        put(head2, mesh({ geo: G.sphere, material: DEEP, x: -0.2 + i * 0.1, y: 0.17, z: 0.2 - Math.abs(i - 2) * 0.03 })).scale.set(0.03, 0.025, 0.025);
    }

    put(head2, mesh({ geo: G.sphere, material: 0x8A2A14, x: 0, y: 0.08, z: 0.17 })).scale.set(0.07, 0.03, 0.04);

    addBeret();

    const bass = put(hood, upright());
    bass.position.set(-0.08, 0, 0.32);
    bass.rotation.set(-0.16, 0.35, 0.1);
    hood.arms[0].rotation.set(-2.4, 0, 0.55);
    hood.arms[1].rotation.set(-1.1, 0, -0.55);

    return { g: hood, bass };

    function addBeret()
    {
        for (const sx of [-1, 1])
        {
            const stalk = put(head2, mesh({ geo: G.cyl, material: SHELL, x: sx * 0.07, y: 0.31, z: 0.1 }));
            stalk.scale.set(0.018, 0.14, 0.018);
            stalk.rotation.z = -sx * 0.2;
            eye({ object: head2, x: sx * 0.085, y: 0.39, z: 0.1, radius: 0.035, object2: { skin: SHELL, white: 0x16161A, lid: -0.2 } });
        }

        // a black beret, at an angle
        const beret = put(head2, mesh({ geo: G.sphere, material: 0x16161A, x: 0.04, y: 0.27, z: -0.06 }));
        beret.scale.set(0.17, 0.05, 0.15);
        beret.rotation.z = -0.25;

        // a claw for each hand
        for (const first of hood.arms)
        {
            const group = put(first, new Group());
            group.position.set(0, -0.38, 0.02);
            put(group, mesh({ geo: G.sphere, material: SHELL, x: 0, y: 0, z: 0, cast: true })).scale.set(0.06, 0.07, 0.05);
            const top = put(group, mesh({ geo: G.cone, material: SHELL, x: 0.02, y: -0.08, z: 0.02 }));
            top.scale.set(0.025, 0.09, 0.02);
            top.rotation.set(Math.PI, 0, 0.2);
            const low = put(group, mesh({ geo: G.cone, material: DEEP, x: -0.02, y: -0.07, z: 0.02 }));
            low.scale.set(0.02, 0.07, 0.018);
            low.rotation.set(Math.PI, 0, -0.3);
        }
    }
}

function tentacle(skin: number, len: number, count = 10)
{
    const group = new Group();

    for (let j = 0; j < count; j++)
    {
        const factor = j / (count - 1);
        const radius = 0.045 * (1 - 0.65 * factor);
        put(group, mesh({ geo: G.sphere, material: skin, x: factor * len, y: 0, z: 0 })).scale.set(radius * 1.4, radius, radius);

        if (j % 2)
        {
            put(group, mesh({ geo: G.sphere, material: 0xF2C8D8, x: factor * len, y: -radius * 0.8, z: 0 })).scale.set(radius * 0.4, radius * 0.25, radius * 0.4);
        }
    }

    return group;
}

function mallet(parent: Object3D, x: number)
{
    put(parent, mesh({ geo: G.cyl, material: 0xD8C8A0, x, y: -0.06, z: 0 })).scale.set(0.006, 0.14, 0.006);
    put(parent, mesh({ geo: G.sphere, material: 0x3A2A5A, x, y: -0.13, z: 0 })).scale.setScalar(0.022);
}

function octopus()
{
    const SKIN = 0x9A4AA0;
    const DEEP = 0x7A3480;
    const hood = new Hood({ coat: 0xE8E2D4, lapel: 0xC9C2B4, shirt: 0x1A1A20, hand: SKIN });

    // a striped shirt: navy hoops round the coat
    addMantle();

    hood.arms[0].rotation.set(-0.85, 0, 0.1);
    hood.arms[1].rotation.set(-0.85, 0, -0.75);
    hood.sit(0.5);

    const drums2 = BAND.drums;
    const vibes2 = BAND.vibes;
    const face2  = drums2.face;
    const reach  = [-0.17, 0.17].map(dz =>
    {
        const wx   = vibes2.x - drums2.x;
        const wz   = vibes2.z + dz - drums2.z;
        const lx   = wx * Math.cos(face2) - wz * Math.sin(face2);
        const lz   = wx * Math.sin(face2) + wz * Math.cos(face2);
        const from = { x: 0.2, y: 0.62, z: 0.12 };
        const dx   = lx - 0.02 - from.x;
        const dzz  = lz - from.z;
        const len  = Math.hypot(dx, dzz);
        const arm  = put(hood, new Group());
        arm.position.set(from.x, from.y, from.z);
        const aim   = Math.atan2(-dzz, dx);
        const group = put(arm, tentacle(SKIN, len));
        mallet(group, len);

        return { arm, aim, len, t: group };
    });
    const hang = [[-0.18, 0.1, 0.9], [-0.05, 0.16, 1.4], [0.08, 0.16, 1.8], [0.2, 0.05, 2.4]].map(([x, z, first2]) =>
    {
        const arm = put(hood, new Group());
        arm.position.set(x, 0.42, z);
        arm.rotation.set(0, -first2 + Math.PI / 2, -1.1);
        put(arm, tentacle(SKIN, 0.42, 7));

        return arm;
    });

    return { g: hood, reach, hang };

    function addMantle()
    {
        for (const y of [0.42, 0.56, 0.7])
        {
            put(hood.body, mesh({ geo: new TorusGeometry(0.27 - (y - 0.42) * 0.12, 0.025, 4, 22), material: 0x2A3A6A, x: 0, y, z: 0 })).rotation.x = Math.PI / 2;
        }

        const head2 = hood.head;
        // the mantle, big and round, leaning back; big eyes with bar pupils; spots
        const mantle = put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.32, z: -0.08, cast: true }));
        mantle.scale.set(0.24, 0.3, 0.26);
        mantle.rotation.x = -0.35;
        put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.12, z: 0.04 })).scale.set(0.2, 0.13, 0.18);

        for (const [x, y, z] of [[0.12, 0.42, 0.1], [-0.1, 0.48, 0.02], [0.05, 0.55, -0.08], [-0.14, 0.32, 0.12]])
        {
            put(head2, mesh({ geo: G.sphere, material: DEEP, x, y, z })).scale.set(0.03, 0.03, 0.015);
        }

        for (const sx of [-1, 1])
        {
            eye({ object: head2, x: sx * 0.1, y: 0.17, z: 0.15, radius: 0.05, object2: { skin: SKIN, white: 0xF2E8C8, iris: 0xC9A23A, lid: -0.1, bar: true } });
        }

        put(head2, mesh({ geo: G.sphere, material: DEEP, x: 0, y: 0.08, z: 0.2 })).scale.set(0.03, 0.02, 0.02);

        // a brush in each hand, on the snare
        for (const first of hood.arms)
        {
            put(first, mesh({ geo: G.cyl, material: 0x2A2A2E, x: 0, y: -0.44, z: 0.02 })).scale.set(0.008, 0.18, 0.008);
            put(first, mesh({ geo: G.cone, material: 0xB9C2C9, x: 0, y: -0.57, z: 0.02 })).scale.set(0.035, 0.1, 0.012);
        }
    }
}

// ---------- on the stand ----------
const horn    = seahorse();
const tenor   = grouper();
const keys    = turtle();
const bassist = crab();
const drummer = octopus();
// (each drawn in a few meshes: whatever moves on its own kept apart)
settle({ hood: horn.g, walks: false, keep: [horn.horn, ...horn.cheeks] });
flatten(horn.horn);
settle({ hood: tenor.g, walks: false, keep: [tenor.horn] });
flatten(tenor.horn);
settle({ hood: keys });
settle({ hood: bassist.g, walks: false, keep: [bassist.bass] });
flatten(bassist.bass);

for (const radius of drummer.reach)
{
    flatten(radius.t);
}

for (const group of drummer.hang)
{
    flatten(group);
}

settle({ hood: drummer.g, walks: false, keep: [...drummer.reach.map(radius2 => radius2.arm), ...drummer.hang] });
place(horn.g, BAND.trumpet);
place(tenor.g, BAND.sax);
place(keys, BAND.piano);
place(bassist.g, BAND.bass);
place(drummer.g, BAND.drums);

export const band = { trumpet: horn.g, sax: tenor.g, piano: keys, bass: bassist.g, drums: drummer.g };

// Where the band's got to, in eighths: the music's own place while it's heard, or their own count.
let own = 0;

const ease = { blow: 0, sax: 0, vibes: 0 };

const state            = { bar: 0, s: 0, trumpet: false, sax: false, bridge: false };
export const bandState = () => ({ ...state, sax: ease.sax, vibes: ease.vibes });

export const groove = { beat: 0, sway: 0, bar: 0 };

// Seconds since the last eighth (this one or up to a bar back) that `has` what's asked for: Infinity if none.
function since(has: (sc: ReturnType<typeof noirScore>) => boolean)
{
    const i = Math.floor(own);

    for (let back = 0; back < SINCE_BACK_LIMIT; back++)
    {
        if (has(noirScore((i - back + NOIR_STEPS) % NOIR_STEPS)))
        {
            return (own - i + back) * eighth();
        }
    }

    return Infinity;
}

const struck = (secs: number) => Math.exp(-secs * 14);

export function updBand(dt: number)
{
    const heard = noirHeard();
    own = heard ?? (own + dt / eighth()) % NOIR_STEPS;
    const i  = Math.floor(own) % NOIR_STEPS;
    const sc = noirScore(i);
    Object.assign(state, { bar: sc.bar, s: sc.s, trumpet: sc.trumpet, sax: sc.sax, bridge: sc.bridge });
    // (the sax comes up a beat before the last A, and the vibes arms reach over a beat before the bridge)
    const soon = noirScore((i + 2) % NOIR_STEPS);
    ease.sax += ((sc.sax || soon.sax ? 1 : 0) - ease.sax) * Math.min(1, dt * 4);
    ease.vibes += ((sc.bridge || soon.bridge ? 1 : 0) - ease.vibes) * Math.min(1, dt * 4);
    ease.blow += ((sc.trumpet ? 1 : 0) - ease.blow) * Math.min(1, dt * 10);

    placeHorn();

    function placeHorn()
    {
        for (const hood of [horn.g, tenor.g, keys, bassist.g, drummer.g])
        {
            hood.update(dt);
        }

        // on the beat: lowest on it, up between (a beat's two eighths); once round a bar for the sway
        const beat = (Math.cos(Math.PI * (own % 2)) + 1) / 2;
        const sway = Math.sin(Math.PI * 2 * own / 10);
        Object.assign(groove, { beat, sway, bar: sc.bar });

        const nod = (hood2: Hood, factor: number) =>
        {
            hood2.head.rotation.x += beat * factor;
            hood2.body.rotation.x = beat * factor * 0.25;
        };

        const note   = struck(since(x => x.trumpet));
        const chord  = struck(since(x => x.chord));
        const tap    = struck(since(x => x.chick || (x.swirl && x.s === TAP_X_S_VALUE)));
        const pluck  = struck(since(x => x.beat));
        const mallet = struck(since(x => x.vibes));

        // the trumpet: up at his snout, its bell lifting on each note, his cheeks puffed while he blows
        horn.horn.rotation.x = 0.3 - note * 0.12;

        for (const cheek of horn.cheeks)
        {
            cheek.scale.setScalar(0.05 + ease.blow * 0.025);
        }

        horn.g.body.rotation.y = sway * 0.1;
        nod(horn.g, 0.1);
        // the sax: on its strap at his chest till the last A, then up to his mouth
        tenor.horn.position.set(0.02, 0.92 + ease.sax * 0.12, 0.28 + ease.sax * 0.04);
        tenor.horn.rotation.set(0.25 * (1 - ease.sax), 0, 0.3);

        placeRound();

        function placeRound()
        {
            for (const [count, first] of tenor.g.arms.entries())
            {
                first.rotation.set(-0.5 - ease.sax * 0.55 - (count ? 0 : 0.25), 0, (count ? -1 : 1) * (0.35 + ease.sax * 0.15));
            }

            tenor.g.body.rotation.z = sway * 0.05;
            nod(tenor.g, 0.1);

            // the piano: his hands down on each chord
            for (const [count2, group2] of keys.arms.entries())
            {
                group2.rotation.x = -0.8 + chord * 0.25 * (count2 ? 1 : 0.7);
            }

            nod(keys, 0.08);
            // the bass: slapped on every beat, swaying with him
            bassist.g.arms[1].rotation.x = -1.1 - pluck * 0.45;
            bassist.bass.rotation.z = 0.1 + sway * 0.03;
            nod(bassist.g, 0.1);

            const round = Math.PI * 2 * own / 5;
            drummer.g.arms[0].rotation.set(-0.85 + Math.sin(round) * 0.1, Math.cos(round) * 0.18, 0.1);
            drummer.g.arms[1].rotation.x = -0.85 - tap * 0.35;

            for (const [count3, radius2] of drummer.reach.entries())
            {
                const vibes2 = ease.vibes;
                const strike = count3 === (i & 1) ? mallet : mallet * 0.3;
                radius2.arm.rotation.set(0, radius2.aim * vibes2 + (1 - vibes2) * (0.8 - count3 * 0.3), (1 - vibes2) * -0.9 - strike * 0.25);
                radius2.t.scale.x = 0.35 + 0.65 * vibes2;
            }

            drummer.hang.forEach((group3, index) =>
            {
                group3.rotation.z = -1.1 + Math.sin(Math.PI * 2 * own / 10 + index * 1.3) * 0.15;
            });
            nod(drummer.g, 0.1);
        }
    }
}
