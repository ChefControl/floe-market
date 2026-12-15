import { BufferGeometry, Object3D } from 'three';
import { G, mat } from './render';
import type { Season } from './season';
import type { Style } from './wardrobe';
import { ALL, NOT_SUMMER, PUFF, SLOPE, STRIPE, TOQUE, aliceGeo, beanieGeo, bodyZ, brimGeo, capGeo, cuffGeo, curlsGeo, domeGeo, dotGeo, forearmBoxGeo, furGeo, hairGeo, headbandGeo, lensGeo, pearlsGeo, ringGeo, scarfGeo, shade, shinBoxGeo, skirtGeo } from './characterMeshes';
import { strawHat } from './characterFeatures';
import type { Person } from './person';

export function chefWhites(person: Person)
{
    // (the toque's band, which grows taller, and its puff on top: each hangs from one of its own, which toque() moves)
        if (!person.bones[TOQUE])
        {
            mat(0xFFFFFF); // (made when its meshes once were, so its name's drawn from the same dice)
            const band  = new Object3D();
            const puff = new Object3D();
            band.position.z = puff.position.z = 0.03;
            band.scale.set(0.19, 1, 0.19);
            person.body.add(band, puff);
            person.bones[TOQUE] = band;
            person.bones[PUFF] = puff;
            person.toque({ level: person.toqueLevel, now: true });
        }

        const [cyl, ball] = person.high && person.pleats ? person.pleats : [G.cyl, G.sphere];
        person.piece({ geo: cyl, color: 0xFFFFFF, x: 0, y: 0, z: 0, cast: true, on: person.bones[TOQUE] });

        person.piece({ geo: ball, color: 0xFFFFFF, x: 0, y: 0, z: 0, cast: true, on: person.bones[PUFF] }).scale.set(0.25, 0.16, 0.25);
        const scarf = person.piece({ geo: G.hood, color: 0xE5484D, x: 0, y: 0.88, z: 0.02 });
        scarf.rotation.x = Math.PI / 2;
        scarf.scale.setScalar(1.15);

        // double-breasted: two rows of cloth buttons (on High)
        if (person.high)
        {
            for (const x of [-0.06, 0.06])
            {
                for (const y of [0.76, 0.66, 0.56])
                {
                    person.piece({ geo: dotGeo, color: 0xB8C0C8, x, y, z: bodyZ(x, y) + 0.004, cast: true }).scale.set(0.017, 0.017, 0.01);
                }
            }
        }
    }
export function serverClothes(person: Person)
{
        const part = ({ geo, color: color2, x, y, z, sx, sy, sz }: { geo: BufferGeometry; color: number; x: number; y: number; z: number; sx: number; sy: number; sz: number }) =>
        {
            const object = person.piece({ geo, color: color2, x, y, z, cast: true });
            object.scale.set(sx, sy, sz);

            return object;
        };

        for (const scale2 of [-1, 1])
        {
            part({ geo: G.box, color: 0xF4F1EA, x: scale2 * 0.055, y: 0.8, z: 0.235, sx: 0.05, sy: 0.24, sz: 0.02 }).rotation.set(-0.35, 0, scale2 * 0.5);
        }

        part({ geo: G.cyl, color: 0xC0392B, x: 0, y: 0.44, z: 0, sx: 0.29, sy: 0.1, sz: 0.29 });
        part({ geo: G.box, color: 0xF4F1EA, x: 0, y: 0.27, z: 0.3, sx: 0.34, sy: 0.34, sz: 0.02 }).rotation.x = 0.12;
        person.piece({ geo: hairGeo, color: 0x1E1B1A, x: 0, y: 1.03, z: 0.05, cast: true }).rotation.x = -0.35;
        person.piece({ geo: headbandGeo, color: 0xFFFFFF, x: 0, y: 1.11, z: 0.03 }).rotation.x = Math.PI / 2 - 0.25;

        for (const scale3 of [-1, 1])
        {
            part({ geo: G.box, color: 0xFFFFFF, x: scale3 * 0.04, y: 1.02, z: -0.2, sx: 0.04, sy: 0.12, sz: 0.015 }).rotation.z = scale3 * 0.35;
        }
    }
export function dressUp(person: Person, { st, color, hair }: { st: Style; color: number; hair: boolean })
{
        const part = ({ geo, color: color2, x, y, z, sx, sy, sz }: { geo: BufferGeometry; color: number; x: number; y: number; z: number; sx: number; sy: number; sz: number }) =>
        {
            const object = person.piece({ geo, color: color2, x, y, z, cast: true });
            object.scale.set(sx, sy, sz);

            return object;
        };

        if (hair)
        {
            person.hairdo(st, ALL, ALL);
        }

        const hatC2 = st.hatC;

        if (st.hat === 'top')
        {
            part({ geo: G.cyl, color: hatC2, x: 0, y: 1.2, z: 0.03, sx: 0.26, sy: 0.03, sz: 0.26 });
            part({ geo: G.cyl, color: hatC2, x: 0, y: 1.36, z: 0.03, sx: 0.16, sy: 0.3, sz: 0.16 });
            part({ geo: G.cyl, color: 0xC0392B, x: 0, y: 1.25, z: 0.03, sx: 0.165, sy: 0.05, sz: 0.165 });
        }

        if (st.hat === 'bowler')
        {
            part({ geo: G.cyl, color: hatC2, x: 0, y: 1.17, z: 0.04, sx: 0.25, sy: 0.02, sz: 0.25 });
            part({ geo: domeGeo, color: hatC2, x: 0, y: 1.17, z: 0.04, sx: 0.95, sy: 0.85, sz: 0.95 });
        }

        if (st.hat === 'brim')
        {
            // tipped back, so the camera above still sees her face
            for (const object of [
                part({ geo: G.cyl, color: hatC2, x: 0, y: 1.18, z: 0.02, sx: 0.34, sy: 0.02, sz: 0.34 }),
                part({ geo: domeGeo, color: hatC2, x: 0, y: 1.18, z: 0.02, sx: 0.9, sy: 0.7, sz: 0.9 }),
                part({ geo: G.cyl, color: st.neckC, x: 0, y: 1.2, z: 0.02, sx: 0.182, sy: 0.04, sz: 0.182 }),
            ])
            {
                object.rotation.x = -0.3;
            }

            part({ geo: G.sphere, color: 0xF4F1EA, x: 0.15, y: 1.24, z: -0.04, sx: 0.05, sy: 0.05, sz: 0.05 });
        }

        if (st.hat === 'pillbox')
        {
            part({ geo: G.cyl, color: hatC2, x: 0.07, y: 1.215, z: 0.06, sx: 0.11, sy: 0.08, sz: 0.11 }).rotation.z = -0.3;
            part({ geo: G.cone, color: 0xF4F1EA, x: 0.13, y: 1.3, z: 0.02, sx: 0.025, sy: 0.14, sz: 0.025 }).rotation.z = -0.6;
        }

        const finishPart = () =>
{
if (st.woman)
        {
            part({ geo: skirtGeo, color, x: 0, y: 0.33, z: 0, sx: 1, sy: 1, sz: 1 });
            part({ geo: pearlsGeo, color: 0xF8F4EC, x: 0, y: 0.91, z: 0.03, sx: 1, sy: 1, sz: 1 }).rotation.x = Math.PI / 2;
            // a satin sash at the waist
            const radius2 = 0.26 * 0.9 + 0.006;

            if (person.high)
            {
                part({ geo: ringGeo, color: shade(color, 0.62), x: 0, y: 0.6, z: 0, sx: radius2, sy: 0.05, sz: radius2 });
            }

            return;
        }

        part({ geo: G.box, color: 0xFFFFFF, x: 0, y: 0.74, z: 0.24, sx: 0.14, sy: 0.26, sz: 0.02 });

        // the jacket's lapels either side of the shirt, two buttons, and a white square in the breast pocket
        const onFront = ({ x, y, width, height: height2, color: color2 }: { x: number; y: number; width: number; height: number; color: number }) =>
        {
            const object2 = part({ geo: G.box, color: color2, x, y, z: bodyZ(x, y) + 0.005, sx: width, sy: height2, sz: 0.012 });
            object2.rotation.set(-SLOPE, Math.sign(x) * Math.PI / 10, 0, 'YXZ');

            return object2;
        };

        if (person.high)
        {
            for (const scale2 of [-1, 1])
            {
                onFront({ x: scale2 * 0.088, y: 0.76, width: 0.05, height: 0.24, color: shade(color, 0.72) }).rotation.z = -scale2 * 0.32;
            }

            for (const y of [0.53, 0.45])
            {
                part({ geo: dotGeo, color: shade(color, 0.5), x: 0, y, z: bodyZ(0, y) + 0.004, sx: 0.016, sy: 0.016, sz: 0.01 });
            }

            onFront({ x: -0.145, y: 0.735, width: 0.05, height: 0.03, color: 0xFFFFFF });
        }

        if (st.neck === 'tie')
        {
            part({ geo: G.box, color: st.neckC, x: 0, y: 0.72, z: 0.255, sx: 0.055, sy: 0.22, sz: 0.02 }).rotation.x = -0.12;
            part({ geo: G.box, color: st.neckC, x: 0, y: 0.855, z: 0.245, sx: 0.06, sy: 0.05, sz: 0.03 });
        }
        else
        {
            for (const scale3 of [-1, 1])
            {
                part({ geo: G.cone, color: st.neckC, x: scale3 * 0.05, y: 0.86, z: 0.25, sx: 0.05, sy: 0.07, sz: 0.03 }).rotation.z = scale3 * Math.PI / 2;
            }
        }
};
return finishPart();
    }
export function scarf(person: Person, seasons: Season[], color2: number)
{
        const ring = person.part({ seasons, geo: scarfGeo, color: color2, x: 0, y: 0.9, z: 0.01 });
        ring.rotation.x = Math.PI / 2;
        ring.scale.setScalar(1.12);
        const end = person.part({ seasons, geo: G.box, color: color2, x: 0.08, y: 0.72, z: 0.26 });
        end.scale.set(0.08, 0.24, 0.03);
        end.rotation.set(-0.13, 0, 0.08);
    }
export function hooligan(person: Person, st: Style, color: number)
{
    // (down the outside of the sleeve: High's round one, or Low's block)
        const out   = person.high ? 0.057 : 0.051;
        const slim = st.woman ? 0.9 : 1;

        for (const [i, group] of person.arms.entries())
        {
            person.piece({ geo: G.box, color: STRIPE, x: (i ? 1 : -1) * out, y: -0.15, z: 0, cast: false, on: group }).scale.set(0.006, 0.3, 0.03);
        }

        const zip = person.piece({ geo: G.box, color: STRIPE, x: 0, y: 0.6, z: bodyZ(0, 0.6, slim) + 0.004 });
        zip.scale.set(0.012, 0.5, 0.01);
        zip.rotation.x = -SLOPE;
        const ring = person.piece({ geo: scarfGeo, color, x: 0, y: 0.9, z: 0.01, cast: true });
        ring.rotation.x = Math.PI / 2;
        ring.scale.setScalar(1.12);
        const end = person.piece({ geo: G.box, color, x: 0.08, y: 0.72, z: 0.26, cast: true });
        end.scale.set(0.08, 0.24, 0.03);
        end.rotation.set(-0.13, 0, 0.08);
        const winter2 = st.winter;

        const placePiece = () =>
{
if (winter2 === 'hood')
        {
            person.piece({ geo: G.hoodBack, color, x: 0, y: 1.03, z: -0.04, cast: true });
            person.piece({ geo: G.hood, color, x: 0, y: 1.03, z: 0.1 });
        }
        else if (winter2 === 'bobble')
        {
            person.piece({ geo: beanieGeo, color: 0x23262B, x: 0, y: 1.05, z: 0.04, cast: true }).rotation.x = -0.2;
            person.piece({ geo: cuffGeo, color: 0x23262B, x: 0, y: 1.1, z: 0.05, cast: true }).rotation.x = Math.PI / 2 - 0.2;
        }
        else if (winter2 === 'trapper')
        {
            person.piece({ geo: capGeo, color: 0x1E2A3A, x: 0, y: 1.045, z: 0.04, cast: true }).rotation.x = -0.15;
            person.piece({ geo: brimGeo, color: 0x1E2A3A, x: 0, y: 1.14, z: 0.265, cast: true }).rotation.x = -0.4;
        }
        else if (st.cut !== 'bald')
        {
            person.hairdo(st, ALL, ALL);
        }
};
placePiece();
    }
export function yakuza(person: Person, st: Style)
{
        person.piece({ geo: G.box, color: st.neckC, x: 0, y: 0.76, z: 0.245, cast: true }).scale.set(0.15, 0.22, 0.02);

        const placeTie = () =>
{
for (const scale2 of [-1, 1])
        {
            person.piece({ geo: G.cone, color: st.neckC, x: scale2 * 0.07, y: 0.87, z: 0.24 }).scale.set(0.05, 0.08, 0.025);
        }

        if (st.neck === 'tie')
        {
            person.piece({ geo: pearlsGeo, color: 0xE8C25A, x: 0, y: 0.9, z: 0.04 }).rotation.x = Math.PI / 2 + 0.25;
        }
};
placeTie();

        const color2 = st.cut === 'curly' ? 0x15130F : st.hair;

        if (st.woman)
        {
            person.hairdo(st, ALL, ALL);

            return;
        }

        if (st.cut === 'bald')
        {
            return;
        }

        if (st.cut === 'curly')
        {
            // the punch perm: tight black curls, close to the head
            const perm = person.piece({ geo: curlsGeo, color: color2, x: 0, y: 1.05, z: 0.04, cast: true });
            perm.scale.setScalar(0.92);
            perm.rotation.x = -0.25;

            return;
        }

        person.piece({ geo: hairGeo, color: color2, x: 0, y: 1.03, z: 0.04, cast: true }).rotation.x = -0.5;

        if (st.cut === 'quiff')
        {
            const object = person.piece({ geo: G.sphere, color: color2, x: 0, y: 1.21, z: 0.17, cast: true });
            object.scale.set(0.15, 0.08, 0.12);
            object.rotation.x = -0.3;
        }
    }
export function everyday(person: Person, st: Style, color: number)
{
        const winter2 = st.winter;

        const placeWinter = () =>
{
if (winter2 === 'hood')
        {
            person.part({ seasons: ['winter'], geo: G.hoodBack, color, x: 0, y: 1.03, z: -0.04 });
            person.part({ seasons: ['winter'], geo: G.hood, color: st.fur, x: 0, y: 1.03, z: 0.1 }).castShadow = false;
        }

        if (winter2 === 'earmuffs')
        {
            person.part({ seasons: ['winter'], geo: aliceGeo, color: 0x3A3A3A, x: 0, y: 1.03, z: 0.05 }).scale.setScalar(1.02);

            for (const scale2 of [-1, 1])
            {
                person.part({ seasons: ['winter'], geo: G.sphere, color: st.winterC, x: scale2 * 0.215, y: 1.0, z: 0.05 }).scale.set(0.05, 0.085, 0.085);
            }
        }

        if (winter2 === 'trapper')
        {
            const object = person.part({ seasons: ['winter'], geo: domeGeo, color: st.winterC, x: 0, y: 1.06, z: 0.03 });
            object.scale.set(1.15, 0.85, 1.15);
            object.rotation.x = -0.15;
            const brim = person.part({ seasons: ['winter'], geo: furGeo, color: st.fur, x: 0, y: 1.11, z: 0.04 });
            brim.rotation.x = Math.PI / 2 - 0.2;

            for (const scale3 of [-1, 1])
            {
                const object2 = person.part({ seasons: ['winter'], geo: G.box, color: st.fur, x: scale3 * 0.215, y: 0.98, z: 0.04 });
                object2.scale.set(0.05, 0.17, 0.17);
                object2.rotation.z = scale3 * 0.1;
            }
        }
};
placeWinter();

        const bareHead = winter2 === 'earmuffs' ? ['winter'] as Season[] : [];
        const out      = winter2 === 'hood' ? [] : ['winter'] as Season[];
        person.hairdo(st, ['spring', 'summer', ...bareHead], ['spring', 'summer', 'fall', ...out]);

        if (st.spring === 'cap')
        {
            person.part({ seasons: ['spring'], geo: capGeo, color: st.springC, x: 0, y: 1.045, z: 0.04 }).rotation.x = -0.15;
            person.part({ seasons: ['spring'], geo: brimGeo, color: st.springC, x: 0, y: 1.14, z: 0.265 }).rotation.x = -0.4;
        }

        if (st.spring === 'band')
        {
            person.part({ seasons: ['spring'], geo: aliceGeo, color: st.springC, x: 0, y: 1.035, z: 0.07 }).rotation.x = -0.35;
        }

        if (st.summer === 'shades')
        {
            for (const scale4 of [-1, 1])
            {
                person.part({ seasons: ['summer'], geo: lensGeo, color: 0x1B2430, x: scale4 * 0.07, y: 1.075, z: 0.262 }).rotation.y = scale4 * 0.3;
            }

            person.part({ seasons: ['summer'], geo: G.box, color: 0x1B2430, x: 0, y: 1.085, z: 0.272 }).scale.set(0.05, 0.014, 0.014);
        }
        else
        {
            strawHat(person, st.summer === 'sunhat', st.summerC);
        }

        const placeFall = () =>
{
const placeSummer = () =>
{
if (!person.high)
        {
            for (const first of person.arms)
            {
                person.part({ seasons: ['summer'], geo: forearmBoxGeo, color: st.skin, x: 0, y: -0.245, z: 0, parent: first });
            }

            for (const left of person.legs)
            {
                person.part({ seasons: ['summer'], geo: shinBoxGeo, color: st.skin, x: 0, y: -0.19, z: 0, parent: left });
            }
        }

        const slim = st.woman ? 0.9 : 1;

        if (person.high)
        {
            person.part({ seasons: NOT_SUMMER, geo: ringGeo, color: shade(color, 0.8), x: 0, y: 0.325, z: 0 }).scale.set(0.3 * slim + 0.006, 0.05, 0.3 * slim + 0.006);
            const zip = person.part({ seasons: NOT_SUMMER, geo: G.box, color: shade(color, 0.68), x: 0, y: 0.6, z: bodyZ(0, 0.6, slim) + 0.003 });
            zip.scale.set(0.016, 0.5, 0.01);
            zip.rotation.x = -SLOPE;

            for (const scale5 of [-1, 1])
            {
                const x      = scale5 * 0.13 * slim;
                const point = person.part({ seasons: ['winter'], geo: G.box, color: shade(color, 0.86), x, y: 0.45, z: bodyZ(x, 0.45, slim) + 0.004 });
                point.scale.set(0.085, 0.07, 0.014);
                point.rotation.set(-SLOPE, scale5 * Math.PI / 10, 0, 'YXZ');
            }
        }

        if (st.skirt !== null)
        {
            person.part({ seasons: ['spring', 'summer'], geo: skirtGeo, color: st.skirt, x: 0, y: 0.33, z: 0 });
        }
};
placeSummer();

        const knit = st.fallC;

        if (winter2 === 'bobble')
        {
            bobble(person, ['winter'], st.winterC);
        }

        if (st.fall === 'bobble')
        {
            bobble(person, ['fall'], knit);
        }

        if (st.fall === 'beret')
        {
            const second = person.part({ seasons: ['fall'], geo: G.sphere, color: knit, x: 0.03, y: 1.19, z: 0.02 });
            second.scale.set(0.245, 0.075, 0.245);
            second.rotation.z = 0.2;
            person.part({ seasons: ['fall'], geo: G.sphere, color: knit, x: 0.06, y: 1.27, z: 0.02 }).scale.setScalar(0.025);
        }

        if (st.fall === 'flatcap')
        {
            const object3 = person.part({ seasons: ['fall'], geo: domeGeo, color: knit, x: 0, y: 1.1, z: 0.04 });
            object3.scale.set(1.08, 0.55, 1.12);
            object3.rotation.x = 0.12;
            person.part({ seasons: ['fall'], geo: brimGeo, color: knit, x: 0, y: 1.13, z: 0.255 }).rotation.x = -0.15;
        }
};
placeFall();

        scarf(person, ['fall', ...out], st.scarfC);
    }
function bobble(person: Person, seasons: Season[], color2: number)
{
        person.part({ seasons, geo: beanieGeo, color: color2, x: 0, y: 1.05, z: 0.04 }).rotation.x = -0.2;
        person.part({ seasons, geo: cuffGeo, color: color2, x: 0, y: 1.1, z: 0.05 }).rotation.x = Math.PI / 2 - 0.2;
        person.part({ seasons, geo: G.sphere, color: 0xF4F1EA, x: 0, y: 1.28, z: 0.0 }).scale.setScalar(0.065);
    }
