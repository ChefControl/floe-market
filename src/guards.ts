import { CatmullRomCurve3, Group, MeshBasicMaterial, MeshLambertMaterial, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { Hood } from './family';
import { bake, G, mesh, type Part } from './render';

const BRUTE_TEETH_COUNT = 9;

const SUIT   = 0x24272D;
const LAPEL  = 0x16181C;
const SHIRT  = 0xF2F0EA;
const TIE    = 0x111214;
const SHADES = 0x0F1114;

const put = <Item extends Group | ReturnType<typeof mesh>>(parent: Group, model: Item) =>
{
    parent.add(model);

    return model;
};

const wrapGeo = new TorusGeometry(0.205, 0.034, 6, 24, Math.PI * 0.62);
const GLASS   = new MeshLambertMaterial({ color: SHADES, emissive: 0x0A0C10 });
const GLINT   = new MeshBasicMaterial({ color: 0xBFD3E0 });

export function brute(count: 0 | 1)
{
    const SKIN  = [0x7D90A2, 0x8797A6][count];
    const BELLY = 0xE4E9EC;
    const DARK  = 0x46535F;
    const hood  = new Hood({ coat: SUIT, lapel: LAPEL, shirt: SHIRT, hand: SKIN });
    // big in the shoulder: the body broadened (the head kept its own size), the feet set wider
    hood.body.scale.set(1.16, 1.03, 1.1);
    hood.head.scale.set(1 / 1.16, 1 / 1.03, 1 / 1.1);

    for (const [i, group] of hood.legs.entries())
    {
        group.position.x = (i ? 1 : -1) * 0.12;
    }

    // the narrow black tie, its knot up at the collar
    put(hood.body, mesh({ geo: G.sphere, material: TIE, x: 0, y: 0.74, z: 0.236 })).scale.set(0.026, 0.13, 0.01);
    put(hood.body, mesh({ geo: G.sphere, material: TIE, x: 0, y: 0.865, z: 0.222 })).scale.set(0.03, 0.025, 0.02);

    // hands clasped in front of him, as a doorman stands
    for (const [i, first] of hood.arms.entries())
    {
        const scale2 = i ? 1 : -1;
        first.rotation.set(-0.9, 0, -scale2 * 0.62);
    }

    addMouth();

    function addMouth()
    {
        const head2 = hood.head;
        // the head: long, the snout forward over a wide flat mouth, pale underneath
        put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.2, z: -0.02, cast: true })).scale.set(0.19, 0.21, 0.21);
        put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.245, z: 0.15, cast: true })).scale.set(0.125, 0.1, 0.19);
        put(head2, mesh({ geo: G.sphere, material: BELLY, x: 0, y: 0.125, z: 0.1 })).scale.set(0.135, 0.06, 0.15);
        // the mouth: a wide dark line under the snout, its corners turned down a touch, a row of small teeth along its top
        const mouth = put(head2, mesh({ geo: new TorusGeometry(0.15, 0.012, 5, 18, Math.PI * 0.7), material: 0x1A1418, x: 0, y: 0.165, z: 0.11 }));
        mouth.rotation.set(Math.PI / 2 - 0.25, 0, Math.PI * 0.15);
        mouth.scale.set(1, 0.95, 1);
        const teeth: Part[] = [];

        addWrap();

        function addWrap()
        {
            for (let index = 0; index < BRUTE_TEETH_COUNT; index++)
            {
                const angle = -0.95 + 1.9 * index / 8;
                const x     = Math.sin(angle) * 0.148;
                const z     = 0.11 + Math.cos(angle) * 0.142;
                teeth.push({ geo: G.cone, at: [x, 0.16, z], rot: [Math.PI, 0, 0], scale: [0.011, 0.026, 0.011] });
            }

            put(head2, mesh({ geo: bake(teeth), material: 0xF4F1E6 }));

            // two nostrils on top of the snout
            for (const scale3 of [-1, 1])
            {
                put(head2, mesh({ geo: G.sphere, material: DARK, x: scale3 * 0.04, y: 0.28, z: 0.32 })).scale.set(0.013, 0.008, 0.012);
            }

            // the sunglasses, wrapped round from cheek to cheek, a glint along each side
            const wrap = put(head2, mesh({ geo: wrapGeo, material: GLASS, x: 0, y: 0.285, z: 0.02 }));
            wrap.rotation.set(Math.PI / 2, 0, Math.PI * 0.19);
            wrap.scale.set(1, 1.07, 1.5);

            for (const scale4 of [-1, 1])
            {
                const glint = put(head2, mesh({ geo: G.box, material: GLINT, x: scale4 * 0.1, y: 0.3, z: 0.205 }));
                glint.scale.set(0.05, 0.007, 0.004);
                glint.rotation.set(0, scale4 * 0.5, scale4 * 0.2);
            }

            // gill slits down each side of the neck
            for (const scale5 of [-1, 1])
            {
                for (const z of [-0.07, -0.02, 0.03])
                {
                    const gill = put(head2, mesh({ geo: G.box, material: DARK, x: scale5 * 0.19, y: 0.1, z }));
                    gill.scale.set(0.01, 0.075, 0.016);
                    gill.rotation.z = scale5 * 0.15;
                }
            }
        }

        // the dorsal fin, up off the back of the head and swept back
        const fin = put(head2, mesh({ geo: G.cone, material: SKIN, x: 0, y: 0.44, z: -0.1, cast: true }));
        fin.scale.set(0.022, 0.2, 0.14);
        fin.rotation.x = -0.55;

        if (count === 1)
        {
            // a scar across the snout
            const scar = put(head2, mesh({ geo: G.box, material: 0xE8D8D2, x: 0.035, y: 0.335, z: 0.2 }));
            scar.scale.set(0.014, 0.13, 0.01);
            scar.rotation.set(-0.95, 0, 0.75);
        }
        else
        {
            // the earpiece, its wire curling down behind his jaw into his collar
            put(head2, mesh({ geo: G.sphere, material: 0x1B1D21, x: 0.198, y: 0.24, z: 0.02 })).scale.set(0.022, 0.03, 0.022);
            const wire = new CatmullRomCurve3([new Vector3(0.205, 0.22, 0.01), new Vector3(0.22, 0.13, -0.03), new Vector3(0.2, 0.05, -0.06), new Vector3(0.17, -0.02, -0.08)]);
            put(head2, mesh({ geo: new TubeGeometry(wire, 12, 0.005, 5, false), material: 0xD8DCE0, x: 0, y: 0, z: 0 }));
        }
    }

    return hood;
}

export const guards = [brute(0), brute(1)];
