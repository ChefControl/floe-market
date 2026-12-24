import { type BufferGeometry, Group, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, Sprite, SpriteMaterial } from 'three';
import { Person } from './characters';
import { at, Build, detail, quietly, seasonLayer } from './kit';
import { oldLook } from './oldLooks';
import { adIcon, bigPhone, billboardFrame, billboardSnow, bloggerCamera, flyerSheet, flyerStack, newsBox, newsSnow, phoneSnow, posterTape, radioCrate, radioSet, twoMeshes } from './propsAds';
import { CAM_YAW, canvasTex, type Draw, FONT, G, mesh, rr } from './render';
import { BILLBOARD_WORDS, POSTER_WORDS } from './signWords';
import { FY } from './util';

const FLOATERS_GROUP_COUNT               = 4;
const DRAW_STEP_COUNT                    = 5;
const UPD_THRESHOLD                      = 0.9;
const UPD_THRESHOLD_2                    = 0.12;
const DRAW_STEP_COUNT_2                  = 6;
export const RING_LIGHT_ROTATION_COUNT   = 3;
export const SHOW_THRESHOLD              = 3.6;
export const COOKING_SHOW_ROTATION_COUNT = 3;
export const NOW_THRESHOLD               = 0.8;
export const GOURMET_GUIDE_STEP_COUNT    = 10;
export const FLAGS_STEP_COUNT            = 7;
export const FLAGS_STEP_COUNT_2          = 3;
export const ITEM_X_THRESHOLD            = 0.22;

export interface Ad {
    g:    Group;
    // Animates it while it's up.
    upd?: (dt: number, time2: number) => void;
}

// ---------- helpers ----------
export function part({ object, geo, color: color2, x, y, z, sx = 1, sy = 1, sz = 1 }: { object: Object3D; geo: BufferGeometry; color: number | Material; x: number; y: number; z: number; sx?: number; sy?: number; sz?: number })
{
    const mesh2 = mesh({ geo, material: color2, x, y, z, cast: true });
    mesh2.scale.set(sx, sy, sz);
    object.add(mesh2);

    return mesh2;
}

// A picture drawn on a canvas `px` wide; a screen (`lit`) glows instead of taking the light.
export function picture({ width: width2, height: height2, px, draw, lit = false }: { width: number; height: number; px: number; draw: Draw; lit?: boolean })
{
    const canvasTex2 = canvasTex(px, Math.round(px * height2 / width2), draw);
    const mesh2      = new Mesh(new PlaneGeometry(width2, height2), lit ? new MeshBasicMaterial({ map: canvasTex2.tex }) : new MeshLambertMaterial({ map: canvasTex2.tex }));

    return { m: mesh2, t: canvasTex2 };
}

export function write({ context, text, x, y, size, color, font = FONT }: { context: CanvasRenderingContext2D; text: string; x: number; y: number; size: number; color: string; font?: string })
{
    context.fillStyle = color;
    context.font = `800 ${size}px ${font}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, x, y);
}

// A group standing at (x, y, z), turned to the camera unless it's given a heading. Hidden until bought.
export function spot({ x, y, z, height: height2 = CAM_YAW }: { x: number; y: number; z: number; height?: number })
{
    const group = new Group();
    group.position.set(x, y, z);
    group.rotation.y = height2;
    group.visible = false;

    return group;
}

// A group in `to` for the plain parts that show on Low only, made off the game's luck (kit.ts).
export function lowIn(to: Object3D)
{
    const group = quietly(() => new Group());
    to.add(group);

    return group;
}

export function highIn(to: Object3D, low: Object3D | null, build: () => Object3D)
{
    const object = quietly(build);
    to.add(object);
    detail(low, object);

    return object;
}

const SNOWY: [number, number, number, number] = [1, 0, 0, 0];

export function snowy(object: Object3D, snow: Build)
{
    object.add(seasonLayer(snow.mesh({ cast: false }), SNOWY));

    return object;
}

const glowTex = canvasTex(64, 64, (context, width2) =>
{
    const canvasGradient = context.createRadialGradient(width2 / 2, width2 / 2, 0, width2 / 2, width2 / 2, width2 / 2);
    canvasGradient.addColorStop(0, 'rgba(255,255,255,1)');
    canvasGradient.addColorStop(0.4, 'rgba(255,250,220,.8)');
    canvasGradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = canvasGradient;
    context.fillRect(0, 0, width2, width2);
}).tex;

export class Floaters
{
    private readonly ps:    { s: Sprite; age: number }[] = [];
    private time2 = 0;
    private readonly every: number;
    private readonly z:     number;
    private readonly y:     number;
    private readonly x:     number;
    constructor({ group, x, y, z, icon, every }: { group: Group; x: number; y: number; z: number; icon: string; every: number })
    {
        this.every = every;
        this.z = z;
        this.y = y;
        this.x = x;

        const tex = canvasTex(64, 64, context => adIcon({ context, icon, x: 32, y: 34, size: 50 })).tex;

        for (let i = 0; i < FLOATERS_GROUP_COUNT; i++)
        {
            const sprite = new Sprite(new SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
            sprite.scale.setScalar(0.3);
            sprite.visible = false;
            group.add(sprite);
            this.ps.push({ s: sprite, age: -1 });
        }
    }
    update(dt: number)
    {
        this.time2 += dt;
        const free = this.ps.find(point => point.age < 0);

        if (this.time2 >= this.every && free)
        {
            this.time2 = 0;
            free.age = 0;
            free.s.visible = true;
        }

        for (const point of this.ps)
        {
            if (point.age < 0)
            {
                continue;
            }

            point.age += dt;
            const factor = point.age / 1.8;
            point.s.position.set(this.x + Math.sin(point.age * 4) * 0.1, this.y + factor * 1.1, this.z);
            point.s.material.opacity = 1 - factor;

            if (factor >= 1)
            {
                point.age = -1;
                point.s.visible = false;
            }
        }
    }
}
// ======================= the market (stage 1) =======================

export function posters(): Ad
{
    const group           = spot({ x: 0.4, y: 0, z: 8.07, height: 0 });
    const designs: Draw[] = [
        (context, width2, height2) =>
        {
            context.fillStyle = '#5BC0EB';
            context.fillRect(0, 0, width2, height2);
            write({ context, text: POSTER_WORDS[0][0], x: width2 / 2, y: height2 * 0.15, size: 30, color: '#C0392B' });
            adIcon({ context, icon: '🐟', x: width2 / 2, y: height2 * 0.5, size: 64 });
            write({ context, text: POSTER_WORDS[0][1], x: width2 / 2, y: height2 * 0.85, size: 30, color: '#FFFFFF' });
        },
        (context, width2, height2) =>
        {
            context.fillStyle = '#FFD24A';
            context.fillRect(0, 0, width2, height2);
            write({ context, text: POSTER_WORDS[1][0], x: width2 / 2, y: height2 * 0.15, size: 28, color: '#23384A' });
            write({ context, text: POSTER_WORDS[1][1], x: width2 / 2, y: height2 * 0.33, size: 28, color: '#23384A' });
            adIcon({ context, icon: '🎣', x: width2 / 2, y: height2 * 0.68, size: 58 });
        },
        (context, width2, height2) =>
        {
            context.fillStyle = '#E85D75';
            context.fillRect(0, 0, width2, height2);
            write({ context, text: POSTER_WORDS[2][0], x: width2 / 2, y: height2 * 0.17, size: 32, color: '#FFF4E6' });
            write({ context, text: POSTER_WORDS[2][1], x: width2 / 2, y: height2 * 0.35, size: 25, color: '#FFF4E6' });
            adIcon({ context, icon: '🐠', x: width2 / 2, y: height2 * 0.7, size: 58 });
        },
    ];
    const tilt               = [0.05, -0.04, 0.07];
    const sheets: Object3D[] = [];
    designs.forEach((draw2, i) =>
    {
        const { m } = picture({ width:  0.46, height: 0.6, px:     128, draw:   (context, width2, height2) =>
        {
            draw2(context, width2, height2);
            context.strokeStyle = '#FFFFFF';
            context.lineWidth = 6;
            context.strokeRect(3, 3, width2 - 6, height2 - 6);
        } });
        m.position.set((i - 1) * 0.6, FY + 0.47, 0);
        m.rotation.z = tilt[i];
        group.add(m);
        sheets.push(m);
    });
    const tape = highIn(group, null, () => posterTape(tilt.map((rz, i) => [(i - 1) * 0.6, FY + 0.47, rz]), 0.46, 0.6).mesh({ cast: false }));
    oldLook('adPosters', { parent: group, old: [...sheets, tape], spots: [{ x: 0, y: FY + 0.14, z: -0.04 }] });

    return { g: group };
}

export function flyers(): Ad
{
    const group  = spot({ x: 3.6, y: 0, z: 15.4, height: Math.atan2(2.9, 2.6) });
    const person = new Person(0x2EC4B6);
    group.add(person);
    const waved   = lowIn(person.arms[1]);
    const held    = lowIn(person.arms[0]);
    const dropped = lowIn(group);
    part({ object: waved, geo: G.box, color: 0xFFFFFF, x: 0, y: -0.36, z: 0.05, sx: 0.2, sy: 0.02, sz: 0.28 });
    part({ object: held, geo: G.box, color: 0xF4F1E8, x: 0, y: -0.36, z: 0.05, sx: 0.2, sy: 0.08, sz: 0.28 });
    person.arms[0].rotation.x = -0.5;
    // a few dropped on the snow
    const lying = [[0.6, 0.3, 0.4], [-0.5, 0.5, 1.2], [0.2, -0.6, 2.3], [-0.7, -0.3, 0.9]];

    for (const [x, z, radius] of lying)
    {
        part({ object: dropped, geo: G.box, color: 0xFFFFFF, x, y: 0.01, z, sx: 0.2, sy: 0.01, sz: 0.28 }).rotation.y = radius;
    }

    const highWaved = highIn(person.arms[1], waved, () =>
    {
        const mesh2 = flyerSheet({ width: 0.2, distance: 0.28, time: 0.02 }).mesh({ cast: false });
        mesh2.position.set(0, -0.36, 0.05);

        return mesh2;
    });
    const highHeld    = highIn(person.arms[0], held, () => flyerStack().mesh({ cast: false }));
    const highDropped = highIn(group, dropped, () =>
    {
        const second = new Build();

        for (const [x, z, radius2] of lying)
        {
            second.addAll(flyerSheet(), at({ x, y: 0.01, z, ry: radius2 }));
        }

        return second.mesh({ cast: false });
    });
    const inHand = [{ x: 0, y: -0.36, z: 0.05 }];
    oldLook('flyer', { parent: person.arms[1], old: [waved, highWaved], spots: inHand });
    oldLook('flyerStack', { parent: person.arms[0], old: [held, highHeld], spots: inHand });
    oldLook('flyer', { parent: group, old: [dropped, highDropped], spots: lying.map(([x, z, turn]) => ({ x, y: 0.01, z, turn })) });

    return { g:   group, upd: (_dt, time3) =>
    {
        person.arms[1].rotation.x = -1.5 + Math.sin(time3 * 6) * 0.35;
    } };
}

export function radio(): Ad
{
    const group = spot({ x: 6.4, y: FY, z: -5.4 });
    const crate = lowIn(group);
    part({ object: crate, geo: G.box, color: 0x9C6644, x: 0, y: 0.2, z: 0, sx: 0.55, sy: 0.4, sz: 0.45 });
    const set = new Group();
    set.position.y = 0.4;
    group.add(set);
    const box = lowIn(set);
    part({ object: box, geo: G.box, color: 0xC0392B, x: 0, y: 0.18, z: 0, sx: 0.62, sy: 0.36, sz: 0.26 });
    const { m: front } = picture({ width:  0.56, height: 0.3, px:     128, draw:   (context, width2, height2) =>
    {
        context.fillStyle = '#E9D9C0';
        context.fillRect(0, 0, width2, height2);
        context.fillStyle = '#5B3424';
        context.beginPath();
        context.arc(height2 / 2, height2 / 2, height2 * 0.38, 0, 7);
        context.fill();
        context.fillStyle = '#8A5A3B';

        for (let i = 0; i < DRAW_STEP_COUNT; i++)
        {
            context.fillRect(height2 * 0.2, height2 * 0.28 + i * height2 * 0.1, height2 * 0.6, 2);
        }

        context.fillStyle = '#23384A';
        rr({ context, x: width2 * 0.52, y: height2 * 0.25, width: width2 * 0.4, height: height2 * 0.22, radius: 4 });
        context.fill();
        context.fillStyle = '#FFD24A';
        context.fillRect(width2 * 0.62, height2 * 0.27, 3, height2 * 0.18);
        context.fillStyle = '#5B3424';

        for (const x of [0.6, 0.82])
        {
            context.beginPath();
            context.arc(width2 * x, height2 * 0.72, height2 * 0.12, 0, 7);
            context.fill();
        }
    } });
    front.position.set(0, 0.18, 0.131);
    set.add(front);
    part({ object: box, geo: G.box, color: 0x2B1A14, x: 0, y: 0.4, z: 0, sx: 0.36, sy: 0.04, sz: 0.04 });
    part({ object: box, geo: G.cyl, color: 0xB8C4CC, x: 0.24, y: 0.6, z: 0, sx: 0.012, sy: 0.5, sz: 0.012 }).rotation.z = -0.4;
    const notes = new Floaters({ group, x: 0, y: 1.0, z: 0.1, icon: '🎵', every: 0.6 });

    const highCrate = highIn(group, crate, () => twoMeshes(radioCrate()));
    const highBox   = highIn(set, box, () => twoMeshes(radioSet()));
    oldLook('radio', { parent: set, old: [crate, highCrate, box, highBox, front], spots: [{ x: 0, y: -0.4, z: 0 }] });

    return { g:   group, upd: (dt, time3) =>
    {
        notes.update(dt);
        set.scale.y = 1 + Math.max(0, Math.sin(time3 * 13)) * 0.05;
    } };
}

export function socialPhone(): Ad
{
    const group = spot({ x: -6.9, y: FY, z: -1.5 });
    const stand = lowIn(group);
    part({ object: stand, geo: G.box, color: 0x23384A, x: 0, y: 0.03, z: 0, sx: 0.5, sy: 0.06, sz: 0.32 });
    part({ object: stand, geo: G.cyl, color: 0x23384A, x: 0, y: 0.3, z: 0, sx: 0.04, sy: 0.55, sz: 0.04 });
    part({ object: stand, geo: G.box, color: 0x1B2430, x: 0, y: 1.12, z: 0, sx: 0.64, sy: 1.12, sz: 0.06 });
    let likes                    = 128;
    const { m: screen, t: post } = picture({ width:  0.56, height: 1.0, px:     128, draw:   () =>
    {}, lit:    true });

    const draw = () =>
    {
        const { ctx: ctx2, canvas: { width: width2, height: height2 } } = post;
        ctx2.fillStyle = '#FFFFFF';
        ctx2.fillRect(0, 0, width2, height2);
        ctx2.fillStyle = '#5B8DEF';
        ctx2.beginPath();
        ctx2.arc(18, 20, 11, 0, 7);
        ctx2.fill();
        ctx2.fillStyle = '#23384A';
        ctx2.font = `800 14px ${FONT}`;
        ctx2.textAlign = 'left';
        ctx2.textBaseline = 'middle';
        ctx2.fillText('floe.market', 34, 20);
        const sky = ctx2.createLinearGradient(0, 38, 0, 160);
        sky.addColorStop(0, '#9ED8F0');
        sky.addColorStop(1, '#3A9BC8');
        drawCtx2();

        function drawCtx2()
        {
            ctx2.fillStyle = sky;
            ctx2.fillRect(0, 38, width2, 122);
            adIcon({ context: ctx2, icon: '🐟', x: width2 / 2, y: 100, size: 66 });
            adIcon({ context: ctx2, icon: '💗', x: 18, y: 178, size: 18 });
            ctx2.fillStyle = '#23384A';
            ctx2.font = `800 14px ${FONT}`;
            ctx2.textAlign = 'left';
            ctx2.fillText(likes.toLocaleString('en-US') + ' likes', 32, 178);
            ctx2.fillStyle = '#C9D3DA';
            ctx2.fillRect(10, 198, width2 - 30, 6);
            ctx2.fillRect(10, 211, width2 - 56, 6);
            post.tex.needsUpdate = true;
        }
    };

    draw();
    screen.position.set(0, 1.12, 0.031);
    group.add(screen);
    const hearts    = new Floaters({ group, x: 0.15, y: 1.6, z: 0.1, icon: '💗', every: 0.5 });
    const highStand = highIn(group, stand, () => snowy(twoMeshes(bigPhone()), phoneSnow()));
    oldLook('giantPhone', { parent: group, old: [stand, highStand], screen });
    let t0 = 0;

    return {
        g:   group, upd: (dt, time3) =>
        {
            hearts.update(dt);

            if (time3 - t0 > UPD_THRESHOLD)
            {
                t0 = time3;
                likes += 7 + Math.floor((time3 * 13) % 9);
                draw();
            }
        },
    };
}

export function billboard(): Ad
{
    const group      = spot({ x: 13.4, y: 0, z: 8.8 });
    const { m: art } = picture({ width:  2.7, height: 1.35, px:     512, draw:   (context, width2, height2) =>
    {
        drawSky();

        context.translate(width2 * 0.22, height2 * 0.48);
        context.rotate(-0.35);
        adIcon({ context, icon: '🐟', x: 0, y: 0, size: 140 });
        context.restore();
        context.lineJoin = 'round';
        context.lineWidth = 10;
        context.strokeStyle = '#23384A';
        context.font = `800 66px ${FONT}`;
        context.textAlign = 'center';
        context.strokeText(BILLBOARD_WORDS.name, width2 * 0.66, height2 * 0.36);
        write({ context, text: BILLBOARD_WORDS.name, x: width2 * 0.66, y: height2 * 0.36, size: 66, color: '#FFFFFF' });
        write({ context, text: BILLBOARD_WORDS.line, x: width2 * 0.66, y: height2 * 0.62, size: 34, color: '#FFD24A' });

        function drawSky()
        {
            const sky = context.createLinearGradient(0, 0, 0, height2);
            sky.addColorStop(0, '#8FD3F4');
            sky.addColorStop(1, '#3A9BC8');
            context.fillStyle = sky;
            context.fillRect(0, 0, width2, height2);
            context.fillStyle = '#1E6F9F';
            context.fillRect(0, height2 * 0.78, width2, height2 * 0.22);
            context.fillStyle = '#FFFFFF';
            context.beginPath();
            context.ellipse(width2 * 0.22, height2 * 0.8, width2 * 0.16, height2 * 0.06, 0, 0, 7);
            context.fill();
            context.save();
        }
    } });
    art.position.set(0, 2.05, 0.04);
    group.add(art);
    const board = lowIn(group);
    part({ object: board, geo: G.box, color: 0xF4F1E8, x: 0, y: 2.05, z: 0, sx: 2.85, sy: 1.5, sz: 0.06 });

    for (const scale2 of [-1, 1])
    {
        part({ object: board, geo: G.cyl, color: 0x6B4A35, x: scale2 * 1.15, y: 0.7, z: -0.08, sx: 0.06, sy: 1.4, sz: 0.06 });
        const lamp = part({ object: board, geo: G.box, color: 0x23384A, x: scale2 * 0.7, y: 2.85, z: 0.22, sx: 0.2, sy: 0.06, sz: 0.12 });
        lamp.rotation.x = 0.5;
    }

    const highBoard = highIn(group, board, () => snowy(twoMeshes(billboardFrame()), billboardSnow()));
    oldLook('billboard', { parent: group, old: [art, board, highBoard] });

    return { g: group };
}

export function blogger(): Ad
{
    const group  = spot({ x: -0.9, y: 0, z: 11.2, height: Math.atan2(3.9, -3.25) });
    const person = new Person(0x9B5DE5);
    group.add(person);
    person.arms.forEach(first =>
    {
        first.rotation.x = -1.55;
    });
    const camera = lowIn(person);
    part({ object: camera, geo: G.box, color: 0x1B2430, x: 0, y: 1.06, z: 0.36, sx: 0.28, sy: 0.18, sz: 0.12 });
    part({ object: camera, geo: G.cyl, color: 0x2C3A47, x: 0.04, y: 1.05, z: 0.45, sx: 0.06, sy: 0.1, sz: 0.06 }).rotation.x = Math.PI / 2;
    const flash = new Sprite(new SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false }));
    flash.position.set(0.04, 1.08, 0.55);
    flash.scale.setScalar(0.9);
    flash.visible = false;
    group.add(flash);
    const highCamera = highIn(person, camera, () => twoMeshes(bloggerCamera()));
    oldLook('bloggerCamera', { parent: person, old: [camera, highCamera], spots: [{ x: 0, y: 0.97, z: 0.36 }] });

    return { g:   group, upd: (_dt, time3) =>
    {
        flash.visible = time3 % 2.6 < UPD_THRESHOLD_2;
    } };
}

export function newspaper(): Ad
{
    const group = spot({ x: 11.5, y: 0, z: 4.6 });
    const box   = lowIn(group);

    for (const x of [-0.2, 0.2])
    {
        for (const z of [-0.15, 0.15])
        {
            part({ object: box, geo: G.box, color: 0x2C3A47, x, y: 0.08, z, sx: 0.05, sy: 0.16, sz: 0.05 });
        }
    }

    part({ object: box, geo: G.box, color: 0x2F6FD0, x: 0, y: 0.58, z: 0, sx: 0.56, sy: 0.84, sz: 0.46 });
    part({ object: box, geo: G.box, color: 0xF4F1E8, x: 0, y: 1.03, z: 0.02, sx: 0.42, sy: 0.06, sz: 0.32 });
    const { m: page } = picture({ width:  0.42, height: 0.5, px:     128, draw:   (context, width2, height2) =>
    {
        context.fillStyle = '#F4F1E8';
        context.fillRect(0, 0, width2, height2);
        write({ context, text: 'The Floe Times', x: width2 / 2, y: 14, size: 15, color: '#1B2430', font: 'Georgia,serif' });
        context.fillStyle = '#1B2430';
        context.fillRect(6, 26, width2 - 12, 2);
        write({ context, text: 'BEST FISH', x: width2 / 2, y: 44, size: 20, color: '#1B2430' });
        write({ context, text: 'IN TOWN!', x: width2 / 2, y: 64, size: 20, color: '#1B2430' });
        context.fillStyle = '#7FB8D6';
        context.fillRect(8, 78, width2 * 0.55, 56);
        adIcon({ context, icon: '🐟', x: 8 + width2 * 0.275, y: 106, size: 38 });
        context.fillStyle = '#B8BEC4';

        for (let i = 0; i < DRAW_STEP_COUNT_2; i++)
        {
            context.fillRect(width2 * 0.62, 80 + i * 9, width2 * 0.32, 4);
        }

        for (let i = 0; i < 2; i++)
        {
            context.fillRect(8, 140 + i * 8, width2 - 16, 4);
        }
    } });
    page.position.set(0, 0.66, 0.231);
    group.add(page);
    part({ object: box, geo: G.box, color: 0x23384A, x: 0, y: 0.3, z: 0.232, sx: 0.3, sy: 0.05, sz: 0.01 });
    const highNews = highIn(group, box, () => snowy(twoMeshes(newsBox()), newsSnow()));
    oldLook('newsBox', { parent: group, old: [box, page, highNews] });

    return { g: group };
}
