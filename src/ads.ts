import {
    type BufferGeometry, CatmullRomCurve3, DoubleSide, ExtrudeGeometry, Group, type Material, Mesh, MeshBasicMaterial,
    MeshLambertMaterial, type Object3D, PlaneGeometry, Shape, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry,
} from 'three';
import { Person, SUITS } from './characters';
import { C1 } from './counters';
import { glowMats } from './hall';
import { at, Build, detail, quietly, seasonLayer } from './kit';
import { HALL_BOX } from './layout';
import {
    adIcon, aFrame, aFrameSnow, bigPhone, bigTV, billboardFrame, billboardSnow, bloggerCamera, criticChair, criticTable,
    flagPegs, flyerSheet, flyerStack, guidePedestal, lanternTrim, newsBox, newsSnow, phoneSnow, posterTape, rack,
    radioCrate, radioSet, ringStand, rippled, starRow, studioLight, tripod, tvCamera, tvSnow, twoMeshes,
} from './propsAds';
import { bake, CAM_YAW, canvasTex, type Draw, FONT, G, mesh, type Part, rr } from './render';
import { FY, V } from './util';

const FLOATERS_GROUP_COUNT        = 4;
const DRAW_STEP_COUNT             = 5;
const UPD_THRESHOLD               = 0.9;
const UPD_THRESHOLD_2             = 0.12;
const DRAW_STEP_COUNT_2           = 6;
const RING_LIGHT_ROTATION_COUNT   = 3;
const SHOW_THRESHOLD              = 3.6;
const COOKING_SHOW_ROTATION_COUNT = 3;
const NOW_THRESHOLD               = 0.8;
const GOURMET_GUIDE_STEP_COUNT    = 10;
const FLAGS_STEP_COUNT            = 7;
const FLAGS_STEP_COUNT_2          = 3;
const ITEM_X_THRESHOLD            = 0.22;

export interface Ad {
    g:    Group;
    // Animates it while it's up.
    upd?: (dt: number, time2: number) => void;
}

// ---------- helpers ----------
function part({ object, geo, color: color2, x, y, z, sx = 1, sy = 1, sz = 1 }: { object: Object3D; geo: BufferGeometry; color: number | Material; x: number; y: number; z: number; sx?: number; sy?: number; sz?: number })
{
    const mesh2 = mesh({ geo, material: color2, x, y, z, cast: true });
    mesh2.scale.set(sx, sy, sz);
    object.add(mesh2);

    return mesh2;
}

// A picture drawn on a canvas `px` wide; a screen (`lit`) glows instead of taking the light.
function picture({ width: width2, height: height2, px, draw, lit = false }: { width: number; height: number; px: number; draw: Draw; lit?: boolean })
{
    const canvasTex2 = canvasTex(px, Math.round(px * height2 / width2), draw);
    const mesh2      = new Mesh(new PlaneGeometry(width2, height2), lit ? new MeshBasicMaterial({ map: canvasTex2.tex }) : new MeshLambertMaterial({ map: canvasTex2.tex }));

    return { m: mesh2, t: canvasTex2 };
}

function write({ context, text, x, y, size, color, font = FONT }: { context: CanvasRenderingContext2D; text: string; x: number; y: number; size: number; color: string; font?: string })
{
    context.fillStyle = color;
    context.font = `800 ${size}px ${font}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, x, y);
}

// A group standing at (x, y, z), turned to the camera unless it's given a heading. Hidden until bought.
function spot({ x, y, z, height: height2 = CAM_YAW }: { x: number; y: number; z: number; height?: number })
{
    const group = new Group();
    group.position.set(x, y, z);
    group.rotation.y = height2;
    group.visible = false;

    return group;
}

// A group in `to` for the plain parts that show on Low only, made off the game's luck (kit.ts).
function lowIn(to: Object3D)
{
    const group = quietly(() => new Group());
    to.add(group);

    return group;
}

function highIn(to: Object3D, low: Object3D | null, build: () => Object3D)
{
    const object = quietly(build);
    to.add(object);
    detail(low, object);

    return object;
}

const SNOWY: [number, number, number, number] = [1, 0, 0, 0];

function snowy(object: Object3D, snow: Build)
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

class Floaters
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

function posters(): Ad
{
    const group           = spot({ x: 0.4, y: 0, z: 8.07, height: 0 });
    const designs: Draw[] = [
        (context, width2, height2) =>
        {
            context.fillStyle = '#5BC0EB';
            context.fillRect(0, 0, width2, height2);
            write({ context, text: 'FRESH', x: width2 / 2, y: height2 * 0.15, size: 30, color: '#C0392B' });
            adIcon({ context, icon: '🐟', x: width2 / 2, y: height2 * 0.5, size: 64 });
            write({ context, text: 'FISH', x: width2 / 2, y: height2 * 0.85, size: 30, color: '#FFFFFF' });
        },
        (context, width2, height2) =>
        {
            context.fillStyle = '#FFD24A';
            context.fillRect(0, 0, width2, height2);
            write({ context, text: 'OPEN', x: width2 / 2, y: height2 * 0.15, size: 28, color: '#23384A' });
            write({ context, text: 'DAILY', x: width2 / 2, y: height2 * 0.33, size: 28, color: '#23384A' });
            adIcon({ context, icon: '🎣', x: width2 / 2, y: height2 * 0.68, size: 58 });
        },
        (context, width2, height2) =>
        {
            context.fillStyle = '#E85D75';
            context.fillRect(0, 0, width2, height2);
            write({ context, text: 'FLOE', x: width2 / 2, y: height2 * 0.17, size: 32, color: '#FFF4E6' });
            write({ context, text: 'MARKET', x: width2 / 2, y: height2 * 0.35, size: 25, color: '#FFF4E6' });
            adIcon({ context, icon: '🐠', x: width2 / 2, y: height2 * 0.7, size: 58 });
        },
    ];
    const tilt = [0.05, -0.04, 0.07];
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
    });
    highIn(group, null, () => posterTape(tilt.map((rz, i) => [(i - 1) * 0.6, FY + 0.47, rz]), 0.46, 0.6).mesh({ cast: false }));

    return { g: group };
}

function flyers(): Ad
{
    const group  = spot({ x: 3.6, y: 0, z: 15.4, height: Math.atan2(2.9, 2.6) });
    const person = new Person(0x2EC4B6);
    group.add(person);
    const waved    = lowIn(person.arms[1]);
    const  held    = lowIn(person.arms[0]);
    const  dropped = lowIn(group);
    part({ object: waved, geo: G.box, color: 0xFFFFFF, x: 0, y: -0.36, z: 0.05, sx: 0.2, sy: 0.02, sz: 0.28 });
    part({ object: held, geo: G.box, color: 0xF4F1E8, x: 0, y: -0.36, z: 0.05, sx: 0.2, sy: 0.08, sz: 0.28 });
    person.arms[0].rotation.x = -0.5;
    // a few dropped on the snow
    const lying = [[0.6, 0.3, 0.4], [-0.5, 0.5, 1.2], [0.2, -0.6, 2.3], [-0.7, -0.3, 0.9]];

    for (const [x, z, radius] of lying)
    {
        part({ object: dropped, geo: G.box, color: 0xFFFFFF, x, y: 0.01, z, sx: 0.2, sy: 0.01, sz: 0.28 }).rotation.y = radius;
    }

    highIn(person.arms[1], waved, () =>
    {
        const mesh2 = flyerSheet({ width: 0.2, distance: 0.28, time: 0.02 }).mesh({ cast: false });
        mesh2.position.set(0, -0.36, 0.05);

        return mesh2;
    });
    highIn(person.arms[0], held, () => flyerStack().mesh({ cast: false }));
    highIn(group, dropped, () =>
    {
        const second = new Build();

        for (const [x, z, radius2] of lying)
        {
            second.addAll(flyerSheet(), at({ x, y: 0.01, z, ry: radius2 }));
        }

        return second.mesh({ cast: false });
    });

    return { g:   group, upd: (_dt, time3) =>
    {
        person.arms[1].rotation.x = -1.5 + Math.sin(time3 * 6) * 0.35;
    } };
}

function radio(): Ad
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

    highIn(group, crate, () => twoMeshes(radioCrate()));
    highIn(set, box, () => twoMeshes(radioSet()));

    return { g:   group, upd: (dt, time3) =>
    {
        notes.update(dt);
        set.scale.y = 1 + Math.max(0, Math.sin(time3 * 13)) * 0.05;
    } };
}

function socialPhone(): Ad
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
    const hearts = new Floaters({ group, x: 0.15, y: 1.6, z: 0.1, icon: '💗', every: 0.5 });
    highIn(group, stand, () => snowy(twoMeshes(bigPhone()), phoneSnow()));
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

function billboard(): Ad
{
    const group      = spot({ x: 13.4, y: 0, z: 8.8 });
    const { m: art } = picture({ width:  2.7, height: 1.35, px:     512, draw:   (context, width2, height2) =>
    {
        drawSky();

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
        context.translate(width2 * 0.22, height2 * 0.48);
        context.rotate(-0.35);
        adIcon({ context, icon: '🐟', x: 0, y: 0, size: 140 });
        context.restore();
        context.lineJoin = 'round';
        context.lineWidth = 10;
        context.strokeStyle = '#23384A';
        context.font = `800 66px ${FONT}`;
        context.textAlign = 'center';
        context.strokeText('Floe Market', width2 * 0.66, height2 * 0.36);
        write({ context, text: 'Floe Market', x: width2 * 0.66, y: height2 * 0.36, size: 66, color: '#FFFFFF' });
        write({ context, text: 'Fresh off the ice!', x: width2 * 0.66, y: height2 * 0.62, size: 34, color: '#FFD24A' });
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

    highIn(group, board, () => snowy(twoMeshes(billboardFrame()), billboardSnow()));

    return { g: group };
}

function blogger(): Ad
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
    highIn(person, camera, () => twoMeshes(bloggerCamera()));

    return { g:   group, upd: (_dt, time3) =>
    {
        flash.visible = time3 % 2.6 < UPD_THRESHOLD_2;
    } };
}

function newspaper(): Ad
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
    highIn(group, box, () => snowy(twoMeshes(newsBox()), newsSnow()));

    return { g: group };
}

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
    highIn(group, set, () => snowy(twoMeshes(bigTV()), tvSnow()));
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
            const  factor                                                   = (time3 % SLIDE) / SLIDE;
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

const WEST = HALL_BOX.x0 + 1.4;

const filming = (x: number, z: number) => Math.atan2(2.4 - x, 9.0 - z);

function menuBoard(): Ad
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

function lanternSigns(): Ad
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

function ringLight(): Ad
{
    const group         = spot({ x: 8.9, y: FY, z: 10.4, height: filming(8.9, 10.4) });
    const stand         = lowIn(group);
    const  legs: Mesh[] = [];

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

function critic(): Ad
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

function magazines(): Ad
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

function cookingShow(): Ad
{
    const group         = spot({ x: 6.7, y: FY, z: 4.3, height: filming(6.7, 4.3) });
    const stand         = lowIn(group);
    const  legs: Mesh[] = [];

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
    const  off  = new MeshBasicMaterial({ color: 0x5A1A16 });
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

function gourmetGuide(): Ad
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
        const angle   = Math.PI / 2 + i * Math.PI / 5;
        const  radius = i % 2 ? 0.055 : 0.13;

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

function worldFlags(): Ad
{
    const group         = spot({ x: 0, y: FY, z: 13.0, height: 0 });
    const winner        = 64;
    const  height2      = 42;
    const flags: Draw[] = [
        context =>
        {
            context.fillStyle = '#FFFFFF';
            context.fillRect(0, 0, winner, height2);
            context.fillStyle = '#C0392B';
            context.beginPath();
            context.arc(winner / 2, height2 / 2, 11, 0, 7);
            context.fill();
        },
        context =>
        {
            ['#1F4E9C', '#FFFFFF', '#D63A2A'].forEach((label, i) =>
            {
                context.fillStyle = label;
                context.fillRect(i * winner / 3, 0, winner / 3 + 1, height2);
            });
        },
        context =>
        {
            ['#2F8F46', '#FFFFFF', '#D63A2A'].forEach((label, i) =>
            {
                context.fillStyle = label;
                context.fillRect(i * winner / 3, 0, winner / 3 + 1, height2);
            });
        },
        context =>
        {
            ['#1B1B1B', '#D63A2A', '#F2C14E'].forEach((label, i) =>
            {
                context.fillStyle = label;
                context.fillRect(0, i * height2 / 3, winner, height2 / 3 + 1);
            });
        },
        context =>
        {
            context.fillStyle = '#2F8F46';
            context.fillRect(0, 0, winner, height2);
            context.fillStyle = '#F2C14E';
            context.beginPath();
            context.moveTo(winner / 2, 4);
            context.lineTo(winner - 6, height2 / 2);
            context.lineTo(winner / 2, height2 - 4);
            context.lineTo(6, height2 / 2);
            context.fill();
            context.fillStyle = '#1F4E9C';
            context.beginPath();
            context.arc(winner / 2, height2 / 2, 9, 0, 7);
            context.fill();
        },
        context =>
        {
            for (let i = 0; i < FLAGS_STEP_COUNT; i++)
            {
                context.fillStyle = i % 2 ? '#FFFFFF' : '#C0392B';
                context.fillRect(0, i * height2 / 7, winner, height2 / 7 + 1);
            }

            context.fillStyle = '#1F3A7A';
            context.fillRect(0, 0, winner * 0.42, height2 * 0.57);
        },
        context =>
        {
            context.fillStyle = '#D63A2A';
            context.fillRect(0, 0, winner, height2);
            context.fillStyle = '#FFFFFF';
            context.fillRect(winner / 4, 0, winner / 2, height2);
            context.fillStyle = '#D63A2A';
            context.fillRect(winner / 2 - 6, height2 / 2 - 8, 12, 16);
        },
        context =>
        {
            context.fillStyle = '#1F5FA8';
            context.fillRect(0, 0, winner, height2);
            context.fillStyle = '#F2C14E';
            context.fillRect(winner * 0.3, 0, 9, height2);
            context.fillRect(0, height2 / 2 - 4, winner, 9);
        },
        // Israel's: two blue stripes and the Star of David between them, two triangles
        context =>
        {
            context.fillStyle = '#FFFFFF';
            context.fillRect(0, 0, winner, height2);
            context.fillStyle = context.strokeStyle = '#0038B8';

            for (const factor of [-1, 1])
            {
                context.fillRect(0, height2 / 2 + factor * height2 * 0.335 - height2 * 0.075, winner, height2 * 0.15);
            }

            context.lineWidth = height2 * 0.045;
            context.lineJoin = 'miter';

            for (const turn of [0, Math.PI])
            {
                context.beginPath();

                for (let i = 0; i < FLAGS_STEP_COUNT_2; i++)
                {
                    const angle = turn - Math.PI / 2 + i * Math.PI * 2 / 3;
                    context.lineTo(winner / 2 + Math.cos(angle) * height2 * 0.2, height2 / 2 + Math.sin(angle) * height2 * 0.2);
                }

                context.closePath();
                context.stroke();
            }
        },
    ];

    const ROUND   = 8;
    const  ISRAEL = 8;
    const atlas   = canvasTex(winner * 4, height2 * 3, context => flags.forEach((draw2, i) =>
    {
        context.save();
        context.translate((i % 4) * winner, Math.floor(i / 4) * height2);
        context.beginPath();
        context.rect(0, 0, winner, height2);
        context.clip();
        draw2(context, winner, height2);
        context.restore();
    })).tex;

    // each flag design is a little plane whose texture coordinates pick its cell of the atlas
    const cell = (planeGeometry: PlaneGeometry, i: number) =>
    {
        const uv  = planeGeometry.attributes.uv;
        const  u0 = (i % 4) / 4;
        const  v0 = 1 - (Math.floor(i / 4) + 1) / 3;

        for (let j = 0; j < uv.count; j++)
        {
            uv.setXY(j, u0 + uv.getX(j) / 4, v0 + uv.getY(j) / 3);
        }

        return planeGeometry;
    };

    const cells         = flags.map((_, i) => cell(new PlaneGeometry(0.32, 0.21), i));
    const offsetX       = HALL_BOX.x1 - 0.3;
    const  y            = (x: number) => 3.2 - 0.5 * (1 - (x / offsetX) ** 2);
    const parts: Part[] = [];
    let i               = 0;

    const order: number[] = [];

    addStrung();

function addStrung()
{
for (let x = -offsetX + 0.3; x < offsetX - 0.2; x += 0.44, i++)
    {
        const item = Math.abs(x) < ITEM_X_THRESHOLD ? ISRAEL : (i * 3) % ROUND;
        order.push(item);
        parts.push({ geo: cells[item], at: [x, y(x) - 0.12, 0] });
    }

    const strung = new Mesh(bake(parts), new MeshLambertMaterial({ map: atlas, side: DoubleSide }));
    group.add(strung);
    const string = new CatmullRomCurve3([-offsetX, -offsetX / 2, 0, offsetX / 2, offsetX].map(x => V(x, y(x), 0)));
    group.add(mesh({ geo: new TubeGeometry(string, 40, 0.012, 4), material: 0xF4F1E8 }));
    // High: the same flags rippling, pegged to the string, which is tied off on a bracket at each wall
    highIn(group, strung, () =>
    {
        const waving = flags.map((_, index) => rippled(cell(new PlaneGeometry(0.32, 0.21, 8, 2), index), 0.32));
        const mesh2  = new Mesh(bake(parts.map((point, index) => ({ ...point, geo: waving[order[index]] }))), strung.material);
        mesh2.add(flagPegs({ at: parts.map(point => [point.at[0], point.at[1] + 0.105]), offsetX, y: y(offsetX), wall: HALL_BOX.x1 }).mesh({ cast: false }));

        return mesh2;
    });
}

    return { g: group };
}

export const restaurantAds: Ad[] = [menuBoard(), lanternSigns(), ringLight(), critic(), magazines(), cookingShow(), gourmetGuide(), worldFlags()];

let time = 0;

export function updAds(dt: number)
{
    time += dt;

    for (const ad of [...marketAds, ...restaurantAds])
    {
        if (ad.upd && ad.g.visible && ad.g.parent?.visible)
        {
            ad.upd(dt, time);
        }
    }
}
