import { BufferGeometry, Group } from 'three';
import { G } from './render';
import type { Season } from './season';
import type { Style } from './wardrobe';
import { ALL, DENIM, INK, INSIDE, NOT_SUMMER, SLOPE, SUIT_LEGS, archGeo, ballGeo, bareArmGeo, beardGeo, bodyZ, bootCuffGeo, bootGeo, dotGeo, halfDiscGeo, lensGeo, mix, rimGeo, shade, shinGeo, shoeGeo, shortSleeveGeo, sleeveGeo, trouserGeo } from './characterMeshes';
import type { Person } from './person';

export function strawHat(person: Person, wide: boolean, ribbon: number)
{
        const radius2 = wide ? 0.33 : 0.26;
        const brim    = person.part({ seasons: ['summer'], geo: G.cyl, color: 0xE8CF8A, x: 0, y: 1.17, z: 0.02 });
        brim.scale.set(radius2, 0.02, radius2);
        const crown = person.part({ seasons: ['summer'], geo: G.cyl, color: 0xE8CF8A, x: 0, y: 1.25, z: 0 });
        crown.scale.set(0.18, 0.15, 0.18);
        const band = person.part({ seasons: ['summer'], geo: G.cyl, color: ribbon, x: 0, y: 1.2, z: 0.006 });
        band.scale.set(0.185, 0.045, 0.185);

        for (const object of [brim, crown, band])
        {
            object.rotation.x = -0.25;
        }
    }
export function features(person: Person, { st, shades, dark = false }: { st: Style; shades: boolean; dark?: boolean })
{
        const hair2 = st.hair;

        if (st.face === 'mustache' || st.face === 'beard' || st.face === 'goatee')
        {
            person.part({ seasons: ALL, geo: G.box, color: hair2, x: 0, y: 0.985, z: 0.243 }).scale.set(0.13, 0.032, 0.035);
        }

        if (st.face === 'beard')
        {
            person.part({ seasons: ALL, geo: beardGeo, color: hair2, x: 0, y: 1.03, z: 0.05 });
        }

        if (st.face === 'goatee')
        {
            person.part({ seasons: ALL, geo: G.box, color: hair2, x: 0, y: 0.895, z: 0.2 }).scale.set(0.07, 0.07, 0.04);
        }

        if (st.face === 'earrings')
        {
            for (const scale2 of [-1, 1])
            {
                person.part({ seasons: ALL, geo: G.sphere, color: 0xE8C25A, x: scale2 * 0.2, y: 0.96, z: 0.06 }).scale.setScalar(0.024);
            }
        }

        if (dark)
        {
            for (const scale3 of [-1, 1])
            {
                person.piece({ geo: lensGeo, color: 0x15181D, x: scale3 * 0.07, y: 1.075, z: 0.262 }).rotation.y = scale3 * 0.3;
            }

            person.piece({ geo: G.box, color: 0x15181D, x: 0, y: 1.085, z: 0.272 }).scale.set(0.05, 0.014, 0.014);
        }
        else if (st.glasses !== null)
        {
            const seasons = shades ? ALL.filter(season2 => season2 !== 'summer') : ALL;

            for (const scale4 of [-1, 1])
            {
                person.part({ seasons, geo: rimGeo, color: st.glasses, x: scale4 * 0.07, y: 1.06, z: 0.262 });
            }

            person.part({ seasons, geo: G.box, color: st.glasses, x: 0, y: 1.068, z: 0.268 }).scale.set(0.06, 0.012, 0.012);
        }
    }
export function face(person: Person, st: Style)
{
        const feature = ({ geo, color: color2, x, y, z }: { geo: BufferGeometry; color: number; x: number; y: number; z: number }) => person.piece({ geo, color: color2, x, y, z, cast: false, on: person, seasons: ALL });
        const eyes2   = st.eyes;

        const placeWink = () =>
{
for (const scale2 of [-1, 1])
        {
            const x        = scale2 * 0.07;
            const winking = eyes2 === 'wink' && scale2 > 0;
            const placeDot = () =>
{
const dot      = person.piece({ geo: G.eye, color: INK, x, y: 1.06, z: 0.24 });
            // a glint of light in each dot (on High), which makes them look back at you
            const glint = person.high ? person.piece({ geo: dotGeo, color: 0xFFFFFF, x: x + 0.011, y: 1.071, z: 0.264 }) : undefined;
            glint?.scale.setScalar(0.009);

            if (!(eyes2 === 'dot' || eyes2 === 'lashes' || eyes2 === 'angry' || (eyes2 === 'wink' && !winking)))
            {
                dot.userData.disguise = true;

                if (glint)
                {
                    glint.userData.disguise = true;
                }
            }

            if (eyes2 === 'round' || eyes2 === 'sparkle')
            {
                feature({ geo: G.sphere, color: 0xFFFFFF, x, y: 1.06, z: 0.232 }).scale.set(0.042, 0.048, 0.022);
                feature({ geo: G.sphere, color: INK, x, y: 1.055, z: 0.25 }).scale.set(0.024, 0.028, 0.012);

                if (eyes2 === 'sparkle')
                {
                    feature({ geo: G.sphere, color: 0xFFFFFF, x: x + 0.009, y: 1.067, z: 0.26 }).scale.setScalar(0.009);
                }
            }

            if (eyes2 === 'happy' || winking)
            {
                feature({ geo: archGeo, color: INK, x, y: 1.05, z: 0.243 }).scale.setScalar(0.026);
            }

            if (eyes2 === 'sleepy')
            {
                feature({ geo: G.sphere, color: 0xFFFFFF, x, y: 1.052, z: 0.234 }).scale.set(0.04, 0.024, 0.02);
                feature({ geo: G.sphere, color: INK, x, y: 1.05, z: 0.25 }).scale.set(0.02, 0.016, 0.01);
                const lid = feature({ geo: G.box, color: INK, x, y: 1.065, z: 0.247 });
                lid.scale.set(0.088, 0.013, 0.012);
                lid.rotation.z = scale2 * -0.12;
            }
};
placeDot();

            if (eyes2 === 'lashes')
            {
                for (const factor of [0, 1])
                {
                    const object = feature({ geo: G.box, color: INK, x: x + scale2 * (0.028 + factor * 0.01), y: 1.086 - factor * 0.012, z: 0.236 });
                    object.scale.set(0.008, 0.026, 0.008);
                    object.rotation.z = scale2 * -(0.5 + factor * 0.4);
                }
            }

            if (eyes2 === 'angry')
            {
                const second = feature({ geo: G.box, color: st.hair, x, y: 1.097, z: 0.236 });
                second.scale.set(0.075, 0.017, 0.014);
                second.rotation.set(-0.35, 0, scale2 * 0.4);
            }
        }
};
placeWink();

        // Rosy cheeks, turned to lie on the face, or a few freckles across each (on High).
        const onFace = (x: number, y: number) => 0.05 + Math.sqrt(0.04 - x * x - (y - 1.03) ** 2);

        for (const scale3 of person.high ? [-1, 1] : [])
        {
            if (st.cheeks === 'rosy')
            {
                const object2 = feature({ geo: dotGeo, color: mix(st.skin, 0xF0707A, 0.45), x: scale3 * 0.118, y: 0.99, z: onFace(0.118, 0.99) });
                object2.scale.set(0.036, 0.022, 0.012);
                object2.rotation.y = scale3 * 0.64;
            }

            if (st.cheeks === 'freckles')
            {
                for (const [x, y] of [[0.1, 1.0], [0.125, 0.99], [0.106, 0.977], [0.133, 1.005]])
                {
                    feature({ geo: dotGeo, color: shade(st.skin, 0.68), x: scale3 * x, y, z: onFace(x, y) + 0.002 }).scale.setScalar(0.0075);
                }
            }
        }

        // The mouth sits low on the face, tipped to follow it; a beard's in front of it, so it comes out over one.
        const mouth2 = st.mouth;
        const y     = 0.965;
        const z     = st.face === 'beard' ? 0.247 : 0.24;

        const mouth = ({ geo, color: color2, x, dy, dz = 0 }: { geo: BufferGeometry; color: number; x: number; dy: number; dz?: number }) =>
        {
            const object3 = feature({ geo, color: color2, x, y: y + dy, z: z + dz });
            object3.rotation.x = 0.33;

            return object3;
        };

        placeMouth();

function placeMouth()
{
if (mouth2 === 'smile' || mouth2 === 'tongue')
        {
            const object3 = mouth({ geo: archGeo, color: INK, x: 0, dy: 0.02 });
            object3.rotation.z = Math.PI;
            object3.scale.set(0.04, 0.03, 0.03);
        }

        if (mouth2 === 'tongue')
        {
            mouth({ geo: G.sphere, color: 0xE8707A, x: 0.012, dy: -0.017, dz: -0.004 }).scale.set(0.017, 0.02, 0.01);
        }

        if (mouth2 === 'grin')
        {
            mouth({ geo: halfDiscGeo, color: INSIDE, x: 0, dy: 0.012 }).scale.set(0.048, 0.045, 0.012);
            mouth({ geo: G.box, color: 0xFFFFFF, x: 0, dy: 0.005, dz: 0.007 }).scale.set(0.07, 0.012, 0.004);
        }

        if (mouth2 === 'o')
        {
            mouth({ geo: G.sphere, color: INSIDE, x: 0, dy: 0 }).scale.set(0.02, 0.026, 0.012);
        }

        if (mouth2 === 'flat')
        {
            mouth({ geo: G.box, color: INK, x: 0, dy: 0, dz: 0.002 }).scale.set(0.06, 0.012, 0.01);
        }

        if (mouth2 === 'smirk')
        {
            const object4 = mouth({ geo: archGeo, color: INK, x: 0.02, dy: 0.012 });
            object4.rotation.z = Math.PI + 0.35;
            object4.scale.set(0.03, 0.022, 0.03);
        }

        if (mouth2 === 'frown')
        {
            mouth({ geo: archGeo, color: INK, x: 0, dy: -0.022 }).scale.set(0.04, 0.028, 0.03);
        }
}
    }
export function overalls(person: Person)
{
        const flat = ({ width, height: height2, x, y, color: color2 = DENIM }: { width: number; height: number; x: number; y: number; color?: number }) =>
        {
            const object = person.piece({ geo: G.box, color: color2, x, y, z: bodyZ(x, y) + 0.004, cast: true });
            object.scale.set(width, height2, 0.014);
            object.rotation.x = -SLOPE;

            return object;
        };

        flat({ width: 0.22, height: 0.2, x: 0, y: 0.53 });

        for (const scale2 of [-1, 1])
        {
            flat({ width: 0.04, height: 0.3, x: scale2 * 0.075, y: 0.76 });
            flat({ width: 0.028, height: 0.028, x: scale2 * 0.075, y: 0.64, color: 0xE8C25A });
        }
    }
export function limbsFor(person: Person, st: Style, color: number)
{
        const everyday = person.look === 'parka';
        const farmer  = person.look === 'farmer';

        const chooseShoes = () =>
        {
            if (farmer)
            {
                return 0x3F6B3A;
            }

            if (person.look === 'chef')
            {
                return 0x2E3338;
            }

            if (person.look === 'waiter')
            {
                return 0x1F1F1F;
            }

            return st.shoes;
        };

        const shoes = chooseShoes();
        const hand  = ({ group, color: color2, factor, seasons }: { group: Group; color: number; factor: number; seasons?: Season[] }) =>
            person.piece({ geo: ballGeo, color: color2, x: 0, y: -0.315, z: 0.004, cast: true, on: group, seasons }).scale.set(0.05 * factor, 0.056 * factor, 0.05 * factor);

        for (const first of person.arms)
        {
            // the top of the arm, rounded into the shoulder
            person.piece({ geo: ballGeo, color, x: 0, y: -0.005, z: 0, cast: true, on: first }).scale.set(0.064, 0.06, 0.064);

            if (everyday)
            {
                person.piece({ geo: sleeveGeo, color, x: 0, y: -0.14, z: 0, cast: true, on: first, seasons: NOT_SUMMER });
                person.piece({ geo: shortSleeveGeo, color, x: 0, y: -0.045, z: 0, cast: true, on: first, seasons: ['summer'] });
                person.piece({ geo: bareArmGeo, color: st.skin, x: 0, y: -0.15, z: 0, cast: true, on: first, seasons: ['summer'] });
                hand({ group: first, color: st.scarfC, factor: 1.18, seasons: ['winter'] });
                hand({ group: first, color: st.skin, factor: 1, seasons: ['spring', 'summer', 'fall'] });
            }
            else
            {
                person.piece({ geo: sleeveGeo, color, x: 0, y: -0.14, z: 0, cast: true, on: first });
                hand({ group: first, color: st.skin, factor: 1 });
            }
        }

        const placePiece2 = () =>
{
for (const left of person.legs)
        {
            const chooseColor = (): number =>
            {
                if (farmer)
                {
                    return DENIM;
                }

                if (person.look === 'yakuza')
                {
                    return SUIT_LEGS;
                }

                return st.legs;
            };

            person.piece({ geo: trouserGeo, color: chooseColor(), x: 0, y: -0.135, z: 0, cast: true, on: left });
            person.piece({ geo: shoeGeo, color: shoes, x: 0, y: -0.3, z: 0.025, cast: true, on: left }).scale.set(0.068, 0.072, 0.1);

            if (everyday)
            {
                person.piece({ geo: shinGeo, color: st.skin, x: 0, y: -0.19, z: 0, cast: true, on: left, seasons: ['summer'] });
            }

            if (everyday || farmer)
            {
                const boots = farmer ? undefined : ['winter'] as Season[];
                person.piece({ geo: bootGeo, color: shoes, x: 0, y: -0.235, z: 0.004, cast: true, on: left, seasons: boots });

                if (!farmer)
                {
                    person.piece({ geo: bootCuffGeo, color: st.fur, x: 0, y: -0.18, z: 0.004, cast: true, on: left, seasons: boots }).rotation.x = Math.PI / 2;
                }
            }
        }
};
placePiece2();
    }
