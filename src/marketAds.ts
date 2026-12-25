import { type BufferGeometry, Group, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, Sprite, SpriteMaterial } from 'three';
import { Person } from './characters';
import { standing, showing } from './modelPlaces';
import { billboardModel, posterModels } from './dockSigns';
import { papers } from './dockStreet';
import { type Build, detail, quietly, seasonLayer } from './kit';
import { adIcon } from './propsAds';
import { CAM_YAW, canvasTex, type Draw, FONT, mesh } from './render';
import { FY } from './util';

const FLOATERS_GROUP_COUNT               = 4;
const UPD_THRESHOLD                      = 0.9;
const UPD_THRESHOLD_2                    = 0.12;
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
    const group  = spot({ x: 0.4, y: 0, z: 8.07, height: 0 });
    const sheets = posterModels();
    sheets.position.set(0, FY + 0.14, -0.04);
    group.add(sheets);

    return { g: group };
}

export function flyers(): Ad
{
    const group  = spot({ x: 3.6, y: 0, z: 15.4, height: Math.atan2(2.9, 2.6) });
    const person = new Person(0x2EC4B6);
    group.add(person);
    person.arms[0].rotation.x = -0.5;
    const inHand = [{ x: 0, y: -0.36, z: 0.05 }];
    person.grips[1].add(papers('sheet', inHand));
    person.grips[0].add(papers('stack', inHand));
    // a few dropped on the snow
    const dropped = [[0.6, 0.3, 0.4], [-0.5, 0.5, 1.2], [0.2, -0.6, 2.3], [-0.7, -0.3, 0.9]];
    group.add(papers('sheet', dropped.map(([x, z, turn]) => ({ x, y: 0.01, z, turn }))));

    return { g:   group, upd: (_dt, time3) =>
    {
        person.arms[1].rotation.x = -1.5 + Math.sin(time3 * 6) * 0.35;
    } };
}

export function radio(): Ad
{
    // (clear of the secret hatch)
    const group = spot({ x: 7.02, y: FY, z: -5.72 });
    const set   = new Group();
    set.position.y = 0.4;
    set.add(standing('radio', [{ x: 0, y: -0.4, z: 0 }]));
    group.add(set);
    const notes = new Floaters({ group, x: 0, y: 1.0, z: 0.1, icon: '🎵', every: 0.6 });

    return { g:   group, upd: (dt, time3) =>
    {
        notes.update(dt);
        set.scale.y = 1 + Math.max(0, Math.sin(time3 * 13)) * 0.05;
    } };
}

export function socialPhone(): Ad
{
    const group                  = spot({ x: -6.9, y: FY, z: -1.5 });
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
    group.add(showing('giantPhone', screen));
    const hearts = new Floaters({ group, x: 0.15, y: 1.6, z: 0.1, icon: '💗', every: 0.5 });
    let t0       = 0;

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
    const group = spot({ x: 13.4, y: 0, z: 8.8 });
    group.add(billboardModel());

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
    person.add(standing('bloggerCamera', [{ x: 0, y: 0.97, z: 0.36 }]));
    const flash = new Sprite(new SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false }));
    flash.position.set(0.04, 1.08, 0.55);
    flash.scale.setScalar(0.9);
    flash.visible = false;
    group.add(flash);

    return { g:   group, upd: (_dt, time3) =>
    {
        flash.visible = time3 % 2.6 < UPD_THRESHOLD_2;
    } };
}

export function newspaper(): Ad
{
    const group = spot({ x: 11.5, y: 0, z: 4.6 });
    group.add(standing('newsBox'));

    return { g: group };
}
