import { ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Shape, Sprite, SpriteMaterial, TorusGeometry } from 'three';
import { Person, SUITS } from './characters';
import { C1 } from './counters';
import { glowMats } from './hall';
import { HALL_BOX } from './layout';
import { oldLook } from './oldLooks';
import { adIcon, aFrame, aFrameSnow, bigTV, criticChair, criticTable, guidePedestal, lanternTrim, rack, ringStand, starRow, studioLight, tripod, tvCamera, tvSnow, twoMeshes } from './propsAds';
import { CAM_YAW, canvasTex, FONT, G, rr } from './render';
import { FY } from './util';
import { COOKING_SHOW_ROTATION_COUNT, Floaters, GOURMET_GUIDE_STEP_COUNT, NOW_THRESHOLD, RING_LIGHT_ROTATION_COUNT, SHOW_THRESHOLD, billboard, blogger, flyers, highIn, lowIn, newspaper, part, picture, posters, radio, snowy, socialPhone, spot, type Ad, write } from './marketAds';

function tvAd(): Ad
{
    const group = spot({ x: -3.8, y: 0, z: 14.6 });
    const set   = lowIn(group);

    for (const scale2 of [-1, 1])
    {
        part({ object: set, geo: G.box, color: 0x2C3A47, x: scale2 * 0.7, y: 0.55, z: 0, sx: 0.08, sy: 1.1, sz: 0.08 });
        part({ object: set, geo: G.box, color: 0x2C3A47, x: scale2 * 0.7, y: 0.03, z: 0, sx: 0.12, sy: 0.06, sz: 0.5 });
    }

    part({ object: set, geo: G.box, color: 0x1B2430, x: 0, y: 1.6, z: 0, sx: 2.0, sy: 1.18, sz: 0.1 });
    const { m: screen, t: tv } = picture({ width:  1.86, height: 1.04, px:     320, draw:   () =>
    {}, lit:    true });
    screen.position.set(0, 1.6, 0.051);
    group.add(screen);
    const highSet = highIn(group, set, () => snowy(twoMeshes(bigTV()), tvSnow()));
    oldLook('tvAdScreen', { parent: group, old: [set, highSet], screen });
    const SLIDE                                                                                                               = 2.4;
    const slides: ((options: { context: CanvasRenderingContext2D; width: number; height: number; factor: number }) => void)[] = [
        ({ context, width: width2, height: height2, factor }) =>
        {
            const sky = context.createLinearGradient(0, 0, 0, height2);
            sky.addColorStop(0, '#8FD3F4');
            sky.addColorStop(1, '#2E86C1');
            context.fillStyle = sky;
            context.fillRect(0, 0, width2, height2);
            context.fillStyle = '#1E6F9F';
            context.fillRect(0, height2 * 0.72, width2, height2 * 0.28);
            adIcon({ context, icon: '🐟', x: width2 * (0.15 + 0.7 * factor), y: height2 * 0.62 - Math.sin(factor * Math.PI) * height2 * 0.4, size: 64 });
            write({ context, text: 'FRESH FISH!', x: width2 / 2, y: height2 * 0.86, size: 30, color: '#FFFFFF' });
        },
        ({ context, width: width2, height: height2, factor }) =>
        {
            context.fillStyle = '#FFD24A';
            context.fillRect(0, 0, width2, height2);
            write({ context, text: 'ONLY', x: width2 * 0.36, y: height2 * 0.3, size: 30, color: '#23384A' });
            write({ context, text: '$' + C1.price, x: width2 * 0.36, y: height2 * 0.6, size: 70 + Math.sin(factor * 12) * 4, color: '#C0392B' });
            adIcon({ context, icon: '🐟', x: width2 * 0.74, y: height2 * 0.5, size: 80 });
        },
        ({ context, width: width2, height: height2, factor }) =>
        {
            context.fillStyle = '#FFB3C1';
            context.fillRect(0, 0, width2, height2);
            adIcon({ context, icon: '😋', x: width2 * 0.3, y: height2 * 0.5, size: 80 + Math.sin(factor * 10) * 6 });
            write({ context, text: 'So good!', x: width2 * 0.68, y: height2 * 0.38, size: 32, color: '#8E2B2B' });
            starRow({ context, x: width2 * 0.68, y: height2 * 0.62, size: 24 });
        },
        ({ context, width: width2, height: height2 }) =>
        {
            context.fillStyle = '#23384A';
            context.fillRect(0, 0, width2, height2);
            adIcon({ context, icon: '🐟', x: width2 / 2, y: height2 * 0.3, size: 44 });
            write({ context, text: 'Floe Market', x: width2 / 2, y: height2 * 0.58, size: 40, color: '#FFFFFF' });
            write({ context, text: 'On the dock, open now', x: width2 / 2, y: height2 * 0.8, size: 18, color: '#8FB3C9' });
        },
    ];
    let next = 0;

    return {
        g:   group, upd: (_dt, time3) =>
        {
            if (time3 < next)
            {
                return;
            }

            next = time3 + 1 / 8;
            const { ctx: ctx2, canvas: { width: width2, height: height2 } } = tv;
            const count2                                                    = Math.floor(time3 / SLIDE);
            const factor                                                    = (time3 % SLIDE) / SLIDE;
            slides[count2 % slides.length]({ context: ctx2, width: width2, height: height2, factor });
            ctx2.fillStyle = 'rgba(0,0,0,.45)';
            rr({ context: ctx2, x: 8, y: 8, width: 34, height: 20, radius: 5 });
            ctx2.fill();
            write({ context: ctx2, text: 'AD', x: 25, y: 19, size: 13, color: '#FFFFFF' });
            ctx2.fillStyle = 'rgba(0,0,0,.35)';
            ctx2.fillRect(0, height2 - 5, width2, 5);
            ctx2.fillStyle = '#FFD24A';
            ctx2.fillRect(0, height2 - 5, width2 * factor, 5);
            tv.tex.needsUpdate = true;
        },
    };
}

export const marketAds: Ad[] = [posters(), flyers(), radio(), socialPhone(), billboard(), blogger(), newspaper(), tvAd()];
const WEST                   = HALL_BOX.x0 + 1.4;
const filming                = (x: number, z: number) => Math.atan2(2.4 - x, 9.0 - z);

export function menuBoard(): Ad
{
    const group  = spot({ x: -1.7, y: 0.02, z: 17.2 });
    const boards = lowIn(group);

    for (const scale2 of [-1, 1])
    {
        const second = part({ object: boards, geo: G.box, color: 0x8A5A3B, x: 0, y: 0.52, z: scale2 * 0.14, sx: 0.72, sy: 1.04, sz: 0.04 });
        second.rotation.x = -scale2 * 0.2;
    }

    const { m: chalk } = picture({ width:  0.6, height: 0.86, px:     128, draw:   (context, width2, height2) =>
    {
        context.fillStyle = '#2D3B36';
        context.fillRect(0, 0, width2, height2);
        write({ context, text: 'MENU', x: width2 / 2, y: 20, size: 22, color: '#F4F1E8' });
        context.fillStyle = '#F4F1E8';
        context.fillRect(width2 * 0.25, 34, width2 * 0.5, 2);
        [['🍣', 'Nigiri'], ['🍙', 'Onigiri'], ['🍤', 'Tempura'], ['🍵', 'Green tea']].forEach(([icon, name], i) =>
        {
            adIcon({ context, icon, x: 20, y: 56 + i * 32, size: 22 });
            context.fillStyle = '#F4F1E8';
            context.font = `700 15px ${FONT}`;
            context.textAlign = 'left';
            context.fillText(name, 36, 57 + i * 32);
        });
    } });
    chalk.position.set(0, 0.54, 0.185);
    chalk.rotation.x = -0.2;
    group.add(chalk);
    highIn(group, boards, () => snowy(twoMeshes(aFrame()), aFrameSnow()));

    return { g: group };
}

export function lanternSigns(): Ad
{
    const group = spot({ x: 0, y: 0, z: HALL_BOX.z1 + 1.0, height: 0 });
    const tex   = canvasTex(256, 128, (context, width2, height2) =>
    {
        context.fillStyle = '#D63A2A';
        context.fillRect(0, 0, width2, height2);
        context.fillStyle = '#1B2430';
        context.fillRect(0, 0, width2, 12);
        context.fillRect(0, height2 - 12, width2, 12);

        for (const x of [width2 * 0.25, width2 * 0.75])
        {
            write({ context, text: '鮨', x, y: height2 / 2 + 4, size: 70, color: '#1B2430', font: 'serif' });
        }
    }).tex;
    const paper = new MeshLambertMaterial({ map: tex, emissive: 0xFFFFFF, emissiveMap: tex, emissiveIntensity: 0.12 });
    glowMats.push(paper);
    const lanterns: Group[] = [];
    // High: ribs round the paper, rimmed caps, a cord and a tassel; one shape shared by all four
    let trim: Mesh | null = null;

    for (const x of [-8.0, -5.4, 5.4, 8.0])
    {
        const left = new Group();
        left.position.set(x, 2.75, 0);
        left.rotation.y = CAM_YAW;
        group.add(left);
        part({ object: left, geo: G.sphere, color: paper, x: 0, y: 0, z: 0, sx: 0.3, sy: 0.42, sz: 0.3 }).castShadow = false;
        const plain = lowIn(left);

        for (const scale2 of [-1, 1])
        {
            part({ object: plain, geo: G.cyl, color: 0x1B2430, x: 0, y: scale2 * 0.4, z: 0, sx: 0.17, sy: 0.06, sz: 0.17 });
        }

        part({ object: plain, geo: G.box, color: 0x1B2430, x: 0, y: 0.75, z: 0, sx: 0.015, sy: 0.7, sz: 0.015 });
        highIn(left, plain, () =>
        {
            if (!trim)
            {
                return (trim = lanternTrim().mesh());
            }

            const mesh2 = new Mesh(trim.geometry, trim.material);
            mesh2.castShadow = mesh2.receiveShadow = true;

            return mesh2;
        });
        lanterns.push(left);
    }

    return { g:   group, upd: (_dt, time3) => lanterns.forEach((group2, i) =>
    {
        group2.rotation.z = Math.sin(time3 * 1.3 + i) * 0.05;
    }) };
}

export function ringLight(): Ad
{
    const group        = spot({ x: 8.9, y: FY, z: 10.4, height: filming(8.9, 10.4) });
    const stand        = lowIn(group);
    const legs: Mesh[] = [];

    for (let i = 0; i < RING_LIGHT_ROTATION_COUNT; i++)
    {
        const angle = i * Math.PI * 2 / 3;
        const leg   = part({ object: stand, geo: G.cyl, color: 0x2C3A47, x: Math.sin(angle) * 0.18, y: 0.3, z: Math.cos(angle) * 0.18, sx: 0.015, sy: 0.64, sz: 0.015 });
        leg.rotation.set(-Math.cos(angle) * 0.5, 0, Math.sin(angle) * 0.5);
        legs.push(leg);
    }

    part({ object: stand, geo: G.cyl, color: 0x2C3A47, x: 0, y: 0.95, z: 0, sx: 0.02, sy: 1.0, sz: 0.02 });
    const ring = new Mesh(new TorusGeometry(0.26, 0.035, 8, 28), new MeshBasicMaterial({ color: 0xFFF8EC }));
    ring.position.y = 1.5;
    group.add(ring);
    part({ object: stand, geo: G.box, color: 0x1B2430, x: 0, y: 1.5, z: 0, sx: 0.13, sy: 0.24, sz: 0.015 });
    const hearts = new Floaters({ group, x: 0, y: 1.85, z: 0, icon: '💗', every: 0.45 });
    highIn(group, stand, () => twoMeshes(ringStand(legs.map(left => ({ at: left.position.toArray(), rot: [left.rotation.x, left.rotation.y, left.rotation.z] })))));

    return { g: group, upd: dt => hearts.update(dt) };
}

export function critic(): Ad
{
    const group = spot({ x: WEST, y: FY, z: 11.2, height: 0 });
    const table = lowIn(group);
    part({ object: table, geo: G.cyl, color: 0x5B3424, x: 0.15, y: 0.36, z: 0, sx: 0.05, sy: 0.72, sz: 0.05 });
    part({ object: table, geo: G.cyl, color: 0x7A4A30, x: 0.15, y: 0.74, z: 0, sx: 0.38, sy: 0.05, sz: 0.38 });
    part({ object: table, geo: G.cyl, color: 0xFFFFFF, x: 0.25, y: 0.78, z: 0.12, sx: 0.13, sy: 0.02, sz: 0.13 });
    part({ object: table, geo: G.box, color: 0xFF8A5C, x: 0.22, y: 0.81, z: 0.12, sx: 0.08, sy: 0.03, sz: 0.05 });
    part({ object: table, geo: G.box, color: 0xD8394B, x: 0.3, y: 0.81, z: 0.13, sx: 0.08, sy: 0.03, sz: 0.05 });
    part({ object: table, geo: G.box, color: 0xF4F1E8, x: 0.12, y: 0.78, z: -0.16, sx: 0.16, sy: 0.02, sz: 0.22 });
    part({ object: table, geo: G.box, color: 0x5B3424, x: -0.5, y: 0.25, z: 0, sx: 0.36, sy: 0.5, sz: 0.36 });
    part({ object: table, geo: G.box, color: 0x5B3424, x: -0.7, y: 0.75, z: 0, sx: 0.06, sy: 0.6, sz: 0.36 });
    const person = new Person(SUITS[1], 'fancy');
    person.position.set(-0.52, 0.25, 0);
    person.rotation.y = Math.PI / 2;

    return finishCard();

    function finishCard(): Ad
    {
        group.add(person);
        person.legs.forEach(left =>
        {
            left.rotation.x = -1.45;
        });
        const monocle = new Mesh(new TorusGeometry(0.04, 0.008, 6, 14), new MeshBasicMaterial({ color: 0xF2C14E }));
        monocle.position.set(0.07, 1.06, 0.255);
        person.body.add(monocle);
        // the score card, held up over their head
        const card = new Sprite(new SpriteMaterial({ map: canvasTex(96, 54, (context, width2, height2) =>
        {
            context.fillStyle = '#FFFFFF';
            rr({ context, x: 2, y: 2, width: width2 - 4, height: height2 - 4, radius: 8 });
            context.fill();
            starRow({ context, x: width2 / 2, y: height2 / 2 + 1, size: 16 });
        }).tex }));
        card.scale.set(0.4, 0.22, 1);
        card.position.set(-0.32, 1.42, 0.12);
        card.visible = false;
        person.add(card);
        // High: a round table on a pedestal with a plate of nigiri, chopsticks, the notebook and a pen, and a proper chair
        highIn(group, table, () =>
        {
            const mesh2 = twoMeshes(criticTable());
            mesh2.add(criticChair().mesh());

            return mesh2;
        });

        return {
            g:   group, upd: (_dt, time3) =>
            {
                const show = time3 % 5 > SHOW_THRESHOLD;
                card.visible = show;
                person.arms[0].rotation.x = show ? -2.7 : -1.0;
                person.arms[1].rotation.x = -1.15 + Math.sin(time3 * 14) * 0.08;
            },
        };
    }
}

export function magazines(): Ad
{
    const group   = spot({ x: -4.9, y: FY, z: 14.9 });
    const shelves = lowIn(group);

    for (const scale2 of [-1, 1])
    {
        part({ object: shelves, geo: G.box, color: 0x7A4A30, x: scale2 * 0.46, y: 0.62, z: 0, sx: 0.04, sy: 1.24, sz: 0.34 });
    }

    for (const y of [0.32, 0.8])
    {
        const second = part({ object: shelves, geo: G.box, color: 0x7A4A30, x: 0, y, z: 0.02, sx: 0.9, sy: 0.03, sz: 0.3 });
        second.rotation.x = 0.25;
    }

    const covers: [string, string, string, string][] = [
        ['SUSHI', '#FFFFFF', '#C0392B', '🍣'], ['GOURMET', '#F2C14E', '#23384A', '🍱'],
        ['TRAVEL', '#2EC4B6', '#FFFFFF', '🏯'], ['CHEFS', '#1B2430', '#F2C14E', '🔪'],
    ];
    const where = covers.map((_, i): [number, number, number] => [(i % 2 ? 1 : -1) * 0.21, i < 2 ? 1.08 : 0.6, 0.06]);
    covers.forEach(([title, bg, ink, icon], i) =>
    {
        const { m } = picture({ width:  0.36, height: 0.46, px:     96, draw:   (context, width2, height2) =>
        {
            context.fillStyle = bg;
            context.fillRect(0, 0, width2, height2);
            write({ context, text: title, x: width2 / 2, y: 16, size: 18, color: ink });
            adIcon({ context, icon, x: width2 / 2, y: height2 * 0.56, size: 52 });
            context.fillStyle = ink;
            context.fillRect(10, height2 - 16, width2 - 20, 4);
        } });
        m.position.set(...where[i]);
        m.rotation.x = -0.25;
        group.add(m);
    });
    highIn(group, shelves, () => twoMeshes(rack(where)));

    return { g: group };
}

export function cookingShow(): Ad
{
    const group        = spot({ x: 6.7, y: FY, z: 4.3, height: filming(6.7, 4.3) });
    const stand        = lowIn(group);
    const legs: Mesh[] = [];

    for (let i = 0; i < COOKING_SHOW_ROTATION_COUNT; i++)
    {
        const angle = i * Math.PI * 2 / 3;
        const leg   = part({ object: stand, geo: G.cyl, color: 0x2C3A47, x: Math.sin(angle) * 0.22, y: 0.55, z: Math.cos(angle) * 0.22, sx: 0.02, sy: 1.15, sz: 0.02 });
        leg.rotation.set(-Math.cos(angle) * 0.38, 0, Math.sin(angle) * 0.38);
        legs.push(leg);
    }

    const head = new Group();
    head.position.y = 1.2;
    group.add(head);
    const body = lowIn(head);
    part({ object: body, geo: G.box, color: 0x3C4C58, x: 0, y: 0.12, z: 0, sx: 0.3, sy: 0.3, sz: 0.55 });
    part({ object: body, geo: G.cyl, color: 0x1B2430, x: 0, y: 0.12, z: 0.36, sx: 0.11, sy: 0.2, sz: 0.11 }).rotation.x = Math.PI / 2;
    part({ object: body, geo: G.box, color: 0x1B2430, x: -0.2, y: 0.22, z: -0.1, sx: 0.1, sy: 0.14, sz: 0.18 });
    const on    = new MeshBasicMaterial({ color: 0xFF3B30 });
    const off   = new MeshBasicMaterial({ color: 0x5A1A16 });
    const tally = part({ object: head, geo: G.sphere, color: on, x: 0.1, y: 0.3, z: 0.2, sx: 0.035, sy: 0.035, sz: 0.035 });

    return finishSign();

    function finishSign(): Ad
    {
        part({ object: stand, geo: G.cyl, color: 0x2C3A47, x: -0.75, y: 0.8, z: -0.5, sx: 0.02, sy: 1.6, sz: 0.02 });
        part({ object: group, geo: G.box, color: 0xFFF8EC, x: -0.75, y: 1.65, z: -0.42, sx: 0.5, sy: 0.42, sz: 0.06 }).material = new MeshBasicMaterial({ color: 0xFFF8EC });
        const { m: sign, t: signTex } = picture({ width:  0.5, height: 0.18, px:     128, draw:   () =>
        {}, lit:    true });

        const drawSign = (lit: boolean) =>
        {
            const { ctx: ctx2, canvas: { width: width2, height: height2 } } = signTex;
            ctx2.fillStyle = lit ? '#E0392B' : '#4A1A16';
            ctx2.fillRect(0, 0, width2, height2);
            write({ context: ctx2, text: 'ON AIR', x: width2 / 2, y: height2 / 2 + 2, size: 30, color: lit ? '#FFFFFF' : '#8A5A50' });
            signTex.tex.needsUpdate = true;
        };

        drawSign(true);
        sign.position.set(-0.75, 2.05, -0.42);
        sign.rotation.y = CAM_YAW - group.rotation.y;
        group.add(sign);

        highIn(group, stand, () =>
        {
            const mesh2 = twoMeshes(tripod(legs.map(left => ({ at: left.position.toArray(), rot: [left.rotation.x, left.rotation.y, left.rotation.z] })), 1.15, 1.17));
            mesh2.add(twoMeshes(studioLight({ x: -0.75, z: -0.42, signAt: sign.position.toArray(), signY: sign.rotation.y })));

            return mesh2;
        });
        highIn(head, body, () => twoMeshes(tvCamera()));
        let lit = true;

        return {
            g:   group, upd: (_dt, time3) =>
            {
                const now = time3 % 1.2 < NOW_THRESHOLD;

                if (now !== lit)
                {
                    lit = now;
                    tally.material = now ? on : off;
                    drawSign(now);
                }

                head.rotation.y = Math.sin(time3 * 0.5) * 0.12;
            },
        };
    }
}

export function gourmetGuide(): Ad
{
    const group = spot({ x: 9.2, y: FY, z: 14.6 });
    const plain = lowIn(group);
    part({ object: plain, geo: G.box, color: 0xF4F1E8, x: 0, y: 0.47, z: 0, sx: 0.46, sy: 0.94, sz: 0.46 });
    part({ object: plain, geo: G.box, color: 0xF2C14E, x: 0, y: 0.96, z: 0, sx: 0.5, sy: 0.04, sz: 0.5 });
    const book = part({ object: plain, geo: G.box, color: 0xC0392B, x: 0, y: 1.03, z: 0, sx: 0.32, sy: 0.07, sz: 0.42 });
    book.rotation.x = -0.2;
    const gold  = new MeshLambertMaterial({ color: 0xF2C14E, emissive: 0x6A4A00, emissiveIntensity: 0.6 });
    const shape = new Shape();

    for (let i = 0; i < GOURMET_GUIDE_STEP_COUNT; i++)
    {
        const angle  = Math.PI / 2 + i * Math.PI / 5;
        const radius = i % 2 ? 0.055 : 0.13;

        if (i)
        {
            shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        }
        else
        {
            shape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        }
    }

    const geo = new ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
    geo.center();
    const stars = [-0.3, 0, 0.3].map(x => part({ object: plain, geo, color: gold, x, y: 1.5, z: 0 }));
    // High: a fluted pedestal with a moulding and the book with its pages and emblem; the stars bevelled, turning the same
    const round: Mesh[] = [];
    highIn(group, plain, () =>
    {
        const mesh2    = twoMeshes(guidePedestal(shape));
        const bevelled = new ExtrudeGeometry(shape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2, curveSegments: 1 });
        bevelled.center();

        for (const st of stars)
        {
            const mesh3 = new Mesh(bevelled, gold);
            mesh3.position.copy(st.position);
            mesh3.castShadow = true;
            mesh2.add(mesh3);
            round.push(mesh3);
        }

        return mesh2;
    });

    return {
        g:   group, upd: (_dt, time3) => [...stars, ...round].forEach((st, j) =>
        {
            const i = j % 3;
            st.rotation.y = time3 * 2 + i;
            st.position.y = 1.5 + Math.sin(time3 * 2 + i) * 0.05;
        }),
    };
}
