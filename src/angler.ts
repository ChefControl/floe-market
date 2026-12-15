import {
    AdditiveBlending, CatmullRomCurve3, CylinderGeometry, Euler, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial,
    type Object3D, Quaternion, RepeatWrapping, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { Hood } from './family';
import { apart, dice } from './kit';
import { bake, canvasTex, G, mat, mesh, type Part } from './render';

const ANGLER_STEP_COUNT  = 3;
const ANGLER_FANGS_COUNT = 9;

const put = <Item extends Object3D>(parent: Object3D, model: Item) =>
{
    parent.add(model);

    return model;
};

const UP      = new Vector3(0, 1, 0);
const FRONT   = new Vector3(0, 0, 1);
const glowing = (color: number, emissive: number, opacity = 1) =>
    new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1, transparent: opacity < 1, opacity });

const halfBall = new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);

const browGeo = new TorusGeometry(0.05, 0.05 * 0.011 / 0.084, 6, 16, Math.PI * 0.6);
const GLINT   = new MeshBasicMaterial({ color: 0xFFFFFF });

const smooth = new SphereGeometry(1, 36, 22);

const DOT = apart(() => new SphereGeometry(1, 6, 4), dice(0xD07));

const SKIN      = 0x667C90;
const DARK      = 0x4A5D71;
const BELLY     = 0xD3DAD8;
const LIP       = 0x56697D;
const MOUTH     = 0x231820;
const FRECKLE   = 0xB4C6D3;
const SHIRT     = 0xF3EFE6;
const VEST      = 0x7E2236;
const VEST_DARK = 0x5A1726;
const BOW       = 0x1D1A22;
const GARTER    = 0xB0303F;
const GOLD      = 0xE8B94A;

// ---------- his head's shape: a sleek skull, and a broad pale chin jutting a little out under it ----------
interface Egg { c: Vector3; r: Vector3 }
const SKULL: Egg = { c: new Vector3(0, 0.255, 0), r: new Vector3(0.28, 0.235, 0.26) };
const CHIN: Egg  = { c: new Vector3(0, 0.145, 0.05), r: new Vector3(0.205, 0.13, 0.225) };

function reach(egg: Egg, angle: number, y: number)
{
    const right = 1 - ((y - egg.c.y) / egg.r.y) ** 2;

    if (right <= 0)
    {
        return 0;
    }

    const sine     = Math.sin(angle);
    const cosine   = Math.cos(angle);
    const start    = (sine / egg.r.x) ** 2 + (cosine / egg.r.z) ** 2;
    const end2     = -2 * cosine * egg.c.z / egg.r.z ** 2;
    const colors   = (egg.c.z / egg.r.z) ** 2 - right;
    const distance = end2 * end2 - 4 * start * colors;

    return distance < 0 ? 0 : (-end2 + Math.sqrt(distance)) / (2 * start);
}

function skin(angle: number, y: number, out = 0)
{
    const t1     = reach(SKULL, angle, y);
    const t2     = reach(CHIN, angle, y);
    const egg    = t1 >= t2 ? SKULL : CHIN;
    const time   = Math.max(t1, t2);
    const point  = new Vector3(Math.sin(angle) * time, y, Math.cos(angle) * time);
    const vector = new Vector3((point.x - egg.c.x) / egg.r.x ** 2, (point.y - egg.c.y) / egg.r.y ** 2, (point.z - egg.c.z) / egg.r.z ** 2).normalize();

    return { p: point.addScaledVector(vector, out), n: vector };
}

function tube({ parent, material: model, pts, r0, r1, seg = 18, radial = 6, cast = false }: { parent: Object3D; material: number | MeshLambertMaterial; pts: Vector3[]; r0: number; r1: number; seg?: number; radial?: number; cast?: boolean })
{
    const curve   = new CatmullRomCurve3(pts);
    const geo     = new TubeGeometry(curve, seg, 1, radial, false);
    const pos     = geo.attributes.position;
    const vector  = new Vector3();
    const vector2 = new Vector3();

    for (let i = 0; i <= seg; i++)
    {
        curve.getPointAt(i / seg, vector);
        const radius = r0 + (r1 - r0) * i / seg;

        for (let j = 0; j <= radial; j++)
        {
            const factor = i * (radial + 1) + j;
            vector2.fromBufferAttribute(pos, factor).sub(vector).multiplyScalar(radius).add(vector);
            pos.setXYZ(factor, vector2.x, vector2.y, vector2.z);
        }
    }

    return put(parent, mesh({ geo, material: model, x: 0, y: 0, z: 0, cast }));
}

function aimed({ geo, at, dir, scale, from = UP }: { geo: Part['geo']; at: Vector3; dir: Vector3; scale: [number, number, number]; from?: Vector3 }): Part
{
    const angles = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(from, dir.clone().normalize()));

    return { geo, at: [at.x, at.y, at.z], rot: [angles.x, angles.y, angles.z], scale };
}

function eye({ object, scale: scale2, at, radius, lid }: { object: Object3D; scale: number; at: Vector3; radius: number; lid: number })
{
    const group = put(object, new Group());
    group.position.copy(at);
    group.rotation.set(-0.26, scale2 * 0.34, 0);
    const look = -0.04 * radius;
    group.add(mesh({ geo: G.sphere, material: 0xF4EFDF, x: 0, y: 0, z: 0 }));
    group.children[0].scale.setScalar(radius);
    put(group, mesh({ geo: G.sphere, material: 0xD49A3A, x: scale2 * -0.05 * radius, y: look, z: radius * 0.72 })).scale.set(radius * 0.64, radius * 0.64, radius * 0.3);
    put(group, mesh({ geo: G.sphere, material: 0x111111, x: scale2 * -0.05 * radius, y: look, z: radius * 0.86 })).scale.set(radius * 0.3, radius * 0.36, radius * 0.18);
    put(group, mesh({ geo: G.sphere, material: GLINT, x: scale2 * -0.05 * radius + radius * 0.2, y: look + radius * 0.2, z: radius * 0.95 })).scale.setScalar(radius * 0.11);
    const up = put(group, mesh({ geo: halfBall, material: SKIN, x: 0, y: 0, z: 0 }));
    up.scale.setScalar(radius * 1.16);
    up.rotation.set(lid, 0, -scale2 * 0.12);
    const low = put(group, mesh({ geo: halfBall, material: SKIN, x: 0, y: 0, z: 0 }));
    low.scale.setScalar(radius * 1.12);
    low.rotation.set(Math.PI + 0.95, 0, scale2 * 0.1);

    return { e: group, up };
}

export function angler(): { g: Hood; lure: Object3D; lids: Object3D[] }
{
    const hood   = new Hood({ coat: VEST, lapel: VEST_DARK, shirt: SHIRT, hand: SKIN });
    const second = hood.body;
    const kids   = second.children;
    // a waistcoat over a shirt: shirt shoulders, a shirt collar, shirt sleeves and cuffs
    (kids[1] as Mesh).material = mat(SHIRT);
    (kids[4] as Mesh).material = mat(SHIRT);
    (kids[7] as Mesh).material = mat(SHIRT);

    addAddOnVest();

    function addAddOnVest()
    {
        for (const arm of hood.arms)
        {
            for (let i = 0; i < ANGLER_STEP_COUNT; i++)
            {
                (arm.children[i] as Mesh).material = mat(SHIRT);
            }
        }

        // a fuller shirt front in the waistcoat's V
        put(second, mesh({ geo: G.sphere, material: SHIRT, x: 0, y: 0.8, z: 0.19 })).scale.set(0.1, 0.13, 0.055);

        // sleeve garters round each upper arm
        addOnVest();

        function addOnVest()
        {
            for (const first of hood.arms)
            {
                const band = put(first, mesh({ geo: new TorusGeometry(0.062, 0.011, 6, 18), material: GARTER, x: 0, y: -0.1, z: 0 }));
                band.rotation.x = Math.PI / 2;
            }

            // the waistcoat's buttons, two welt pockets, and the watch chain draped from a button into the right-hand pocket
            const vz = (y: number) => (0.22 + (0.9 - y) / 0.6 * 0.08) * 1.05;
            const vx = (y: number) => (0.22 + (0.9 - y) / 0.6 * 0.08) * 1.12;

            const facet   = (first2: number) => Math.cos(Math.PI / 10) / Math.cos(((first2 % (Math.PI / 5)) + Math.PI / 5) % (Math.PI / 5) - Math.PI / 10);
            const onVest  = (angle: number, y: number, out = 0) => new Vector3(Math.sin(angle) * (vx(y) * facet(angle) + out), y, Math.cos(angle) * (vz(y) * facet(angle) + out));
            const buttons = bake([0.42, 0.5, 0.58].map(y => ({ geo: DOT, at: onVest(0, y, 0.004).toArray(), scale: [0.016, 0.016, 0.01] as [number, number, number] })));
            put(second, mesh({ geo: buttons, material: GOLD }));
            const welts = bake([-1, 1].map(scale2 => aimed({ geo: DOT, at: onVest(scale2 * 0.6, 0.5, 0.002), dir: new Vector3(Math.sin(scale2 * 0.6), 0, Math.cos(scale2 * 0.6)), scale: [0.055, 0.011, 0.012], from: FRONT })));
            put(second, mesh({ geo: welts, material: VEST_DARK }));
            tube({ parent: second, material: GOLD, pts: [onVest(0, 0.5, 0.008), onVest(0.18, 0.455, 0.012), onVest(0.38, 0.45, 0.012), onVest(0.55, 0.485, 0.008), onVest(0.6, 0.5, -0.004)], r0: 0.0055, r1: 0.0055, seg: 20, radial: 5 });
            // the watch's bow and crown peeking out of the pocket
            put(second, mesh({ geo: new TorusGeometry(0.012, 0.004, 5, 12), material: GOLD, ...positionAt(onVest(0.6, 0.512, 0.004).toArray()) })).rotation.y = 0.6;
            // the waistcoat's piped top edge, round the back and sides from lapel to lapel, where it meets the shirt's shoulders
            const pipeGeo = new TorusGeometry(0.2225 * 0.985, 0.011, 6, 30, Math.PI * 2 - 1.1);
            pipeGeo.rotateZ(Math.PI / 2 + 0.55);
            const pipe = put(second, mesh({ geo: pipeGeo, material: VEST_DARK, x: 0, y: 0.878, z: 0 }));
            pipe.rotation.x = Math.PI / 2;
            pipe.scale.set(1.12, 1.05, 1);
            // a cinch strap and buckle across the waistcoat's back
            put(second, mesh({ geo: G.sphere, material: VEST_DARK, x: 0, y: 0.48, z: -vz(0.48) + 0.004 })).scale.set(0.11, 0.02, 0.016);
            put(second, mesh({ geo: G.sphere, material: GOLD, x: 0, y: 0.48, z: -vz(0.48) - 0.01 })).scale.set(0.022, 0.024, 0.01);
        }

        // the bow tie
        for (const scale2 of [-1, 1])
        {
            const wing = put(second, mesh({ geo: G.sphere, material: BOW, x: scale2 * 0.045, y: 0.875, z: 0.232 }));
            wing.scale.set(0.05, 0.03, 0.013);
            wing.rotation.z = scale2 * 0.12;
        }
    }

    put(second, mesh({ geo: G.sphere, material: 0x2C2733, x: 0, y: 0.875, z: 0.244 })).scale.set(0.017, 0.021, 0.013);

    const group = put(hood.head, new Group());
    group.rotation.x = -0.1;
    put(group, mesh({ geo: smooth, material: SKIN, x: SKULL.c.x, y: SKULL.c.y, z: SKULL.c.z, cast: true })).scale.copy(SKULL.r);
    put(group, mesh({ geo: smooth, material: BELLY, x: CHIN.c.x, y: CHIN.c.y, z: CHIN.c.z, cast: true })).scale.copy(CHIN.r);

    return finishAddAlong();

    function finishAddAlong()
    {
        addAlong();

        function addAlong()
        {
            const smileY = (first2: number) => 0.205 + 0.05 * Math.abs(first2 / 1.1) ** 2.6 + (first2 > 0 ? 0.012 * (first2 / 1.1) ** 3 : 0);
            const along  = ({ count, a0, a1, callback }: { count: number; a0: number; a1: number; callback: (first2: number) => Vector3 }) => Array.from({ length: count }, (_, i) => callback(a0 + (a1 - a0) * i / (count - 1)));
            tube({ parent: group, material: MOUTH, pts: along({ count: 13, a0: -1.1, a1: 1.1, callback: first2 => skin(first2, smileY(first2), 0.0).p }), r0: 0.0085, r1: 0.0085, seg: 40, radial: 6 });
            tube({ parent: group, material: LIP, pts: along({ count: 13, a0: -1.06, a1: 1.06, callback: first2 => skin(first2, smileY(first2) + 0.017, 0.0).p }), r0: 0.012, r1: 0.012, seg: 40, radial: 6 });
            const fangs: Part[] = [];

            for (let i = 0; i < ANGLER_FANGS_COUNT; i++)
            {
                const first2   = -0.74 + 1.48 * i / 8;
                const { p, n } = skin(first2, smileY(first2) - 0.02, 0.005);
                const len      = 0.026;
                const dir      = UP.clone().multiplyScalar(0.92).addScaledVector(n, 0.3).normalize();
                fangs.push(aimed({ geo: G.cone, at: p.clone().addScaledVector(dir, len / 2), dir, scale: [0.0068, len, 0.0068] }));
            }

            put(group, mesh({ geo: bake(fangs), material: new MeshLambertMaterial({ color: 0xF5F0DE, emissive: 0x2A2620 }) }));

            // the handlebar: two fleshy barbels from under his snout, out along his upper lip and curling up at the ends
            for (const scale3 of [-1, 1])
            {
                const pts = [skin(scale3 * 0.02, 0.268, -0.006).p, skin(scale3 * 0.22, 0.262, 0.008).p, skin(scale3 * 0.5, 0.262, 0.016).p, skin(scale3 * 0.78, 0.275, 0.04).p];
                const end = pts[3];
                const out = new Vector3(scale3, 0, 0.3).normalize();
                pts.push(end.clone().addScaledVector(out, 0.045).add(new Vector3(0, 0.03, 0)), end.clone().addScaledVector(out, 0.04).add(new Vector3(0, 0.07, -0.005)), end.clone().addScaledVector(out, 0.015).add(new Vector3(0, 0.075, 0.0)));
                tube({ parent: group, material: DARK, pts, r0: 0.022, r1: 0.008, seg: 30, radial: 7 });
                put(group, mesh({ geo: G.sphere, material: DARK, ...positionAt(pts[pts.length - 1].toArray()) })).scale.setScalar(0.0105);
            }
        }

        // two small nostrils over the moustache
        put(group, mesh({ geo: bake([-1, 1].map(scale4 =>
        {
            const { p, n } = skin(scale4 * 0.07, 0.305, -0.002);

            return aimed({ geo: DOT, at: p, dir: n, scale: [0.009, 0.012, 0.005], from: FRONT });
        })), material: DARK }));
        // big half-lidded eyes, and brows, the right one a little raised
        const lids: Object3D[] = [];

        for (const scale4 of [-1, 1])
        {
            const radius    = 0.072;
            const { p, n }  = skin(scale4 * 0.38, 0.385, 0);
            const { e, up } = eye({ object: group, scale: scale4, at: p.addScaledVector(n, -0.45 * radius), radius, lid: scale4 > 0 ? -0.1 : -0.02 });
            lids.push(up);
            // a brow: a ridge laid right along the top of his lid (the right one cocked up a little at its outer end)
            const ridge = put(e, mesh({ geo: browGeo, material: DARK, x: 0, y: 0, z: 0 }));
            ridge.scale.setScalar(radius * 1.17 / 0.05);
            ridge.rotation.set(scale4 > 0 ? 0.5 : 0.62, 0, Math.PI * 0.2 + scale4 * (scale4 > 0 ? 0.12 : 0.04));
        }

        // the freckles: across his cheeks under the eyes, and over his crown and down the back of his head
        const dots: Part[] = [];

        const spot = (first3: number, y: number, size: number) =>
        {
            const { p, n } = skin(first3, y, -0.001);
            dots.push(aimed({ geo: DOT, at: p, dir: n, scale: [size, size, size * 0.3], from: FRONT }));
        };

        for (const scale5 of [-1, 1])
        {
            for (const [first3, y, z] of [[0.62, 0.31, 0.009], [0.7, 0.29, 0.007], [0.55, 0.29, 0.007], [0.78, 0.32, 0.008], [0.66, 0.335, 0.006]])
            {
                spot(scale5 * first3, y, z);
            }
        }

        return finishLure();

        function finishLure()
        {
            for (const [first4, y, z] of [[0.3, 0.47, 0.01], [-0.35, 0.48, 0.009], [0.9, 0.44, 0.011], [-0.95, 0.42, 0.01], [1.6, 0.4, 0.012], [-1.7, 0.43, 0.011], [2.3, 0.42, 0.012], [-2.4, 0.38, 0.011], [3.0, 0.45, 0.012], [2.7, 0.3, 0.01], [-2.8, 0.27, 0.01], [1.9, 0.27, 0.009], [-1.4, 0.3, 0.009], [3.1, 0.22, 0.01]])
            {
                spot(first4, y, z);
            }

            put(group, mesh({ geo: bake(dots), material: FRECKLE }));
            // gill slits, and small rounded pectoral fins low on each side of his head
            put(group, mesh({ geo: bake([-1, 1].map(scale6 =>
            {
                const { p } = skin(scale6 * 1.55, 0.2, -0.004);

                return { geo: new TorusGeometry(0.05, 0.007, 5, 12, Math.PI * 0.8), at: p.toArray(), rot: [0, scale6 * Math.PI / 2, Math.PI * 0.6], scale: [1, 1, 1] as [number, number, number] };
            })), material: DARK }));

            for (const scale6 of [-1, 1])
            {
                const { p } = skin(scale6 * 1.75, 0.13, -0.02);
                const fin   = put(group, mesh({ geo: G.sphere, material: DARK, x: p.x, y: p.y, z: p.z }));
                fin.scale.set(0.09, 0.055, 0.018);
                fin.rotation.set(0, scale6 * 1.35, scale6 * 0.5);
                const edge = put(group, mesh({ geo: G.sphere, material: LIP, x: p.x + scale6 * 0.01, y: p.y, z: p.z - 0.005 }));
                edge.scale.set(0.075, 0.045, 0.02);
                edge.rotation.copy(fin.rotation);
            }

            const lure = put(group, new Group());
            lure.position.set(0, SKULL.c.y + SKULL.r.y * Math.sqrt(1 - (0.08 / SKULL.r.z) ** 2) - 0.01, 0.08);
            put(lure, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0, z: 0 })).scale.set(0.028, 0.02, 0.028);
            const tip = new Vector3(0, 0.335, 0.24);
            drawTip();

            function drawTip()
            {
                tube({ parent: lure, material: SKIN, pts: [new Vector3(0, -0.01, 0), new Vector3(0, 0.15, -0.02), new Vector3(0, 0.3, 0.03), new Vector3(0, 0.385, 0.12), new Vector3(0, 0.375, 0.2), tip], r0: 0.013, r1: 0.007, seg: 30, radial: 6 });
                const shade = put(lure, mesh({ geo: halfBall, material: DARK, x: tip.x, y: tip.y - 0.006, z: tip.z }));
                shade.scale.set(0.034, 0.024, 0.034);
                put(lure, mesh({ geo: new CylinderGeometry(0.012, 0.016, 0.014, 10), material: new MeshLambertMaterial({ color: GOLD, emissive: 0x4A3000 }), x: tip.x, y: tip.y - 0.01, z: tip.z }));
                const bulb = put(lure, mesh({ geo: G.sphere, material: glowing(0xFFF6D6, 0xFFC860), x: tip.x, y: tip.y - 0.045, z: tip.z }));
                bulb.scale.set(0.036, 0.042, 0.036);
                const halo = put(lure, mesh({ geo: G.sphere, material: new MeshBasicMaterial({ color: 0xFFC860, transparent: true, opacity: 0.22, blending: AdditiveBlending, depthWrite: false }), x: tip.x, y: tip.y - 0.045, z: tip.z }));
                halo.scale.setScalar(0.08);

                // ---------- a tumbler and a striped bar cloth in his right hand ----------
                const hold = put(hood.arms[1], new Group());
                hold.position.set(0, -0.36, 0.01);
                hold.rotation.x = 0.45;
                put(hold, mesh({ geo: new CylinderGeometry(0.036, 0.031, 0.095, 14), material: glowing(0xD4EAF0, 0x1E2E36, 0.72), x: 0, y: 0.035, z: 0.055 }));
                put(hold, mesh({ geo: new CylinderGeometry(0.031, 0.031, 0.012, 14), material: glowing(0xBFD8E0, 0x1E2E36, 0.85), x: 0, y: -0.006, z: 0.055 }));
                const stripes = canvasTex(32, 32, (context, width, hh) =>
                {
                    context.fillStyle = '#ECE6D6';
                    context.fillRect(0, 0, width, hh);
                    context.fillStyle = '#A8303F';
                    context.fillRect(0, 10, width, 4);
                    context.fillRect(0, 20, width, 2);
                }).tex;
                stripes.wrapS = stripes.wrapT = RepeatWrapping;
                const cloth = new MeshLambertMaterial({ map: stripes });
                put(hold, mesh({ geo: G.sphere, material: cloth, x: 0, y: 0.005, z: 0.03 })).scale.set(0.066, 0.042, 0.06);
                const tail = put(hold, mesh({ geo: G.sphere, material: cloth, x: -0.012, y: -0.06, z: 0.0 }));
                tail.scale.set(0.045, 0.075, 0.016);
                tail.rotation.z = 0.15;
            }

            return { g: hood, lure, lids };
        }
    }
}

function positionAt([x, y, z]: number[])
{
    return { x, y, z };
}
