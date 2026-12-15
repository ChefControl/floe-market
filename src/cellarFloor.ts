import { BoxGeometry, Group, type Material, Mesh, MeshLambertMaterial, type Object3D, Vector3 } from 'three';
import { BIN_PADS } from './cellarPlan';
import { apart, dice } from './kit';
import { ARENA, CELLAR_Y, KITCHEN, LANDING, OFFICE_ROOM, PREP } from './layout';
import { type CanvasTex, canvasTex, type Draw, G, mat, mesh, scene } from './render';

const EARTH_STEP_COUNT                   = 260;
const BOARDS_STEP_COUNT                  = 8;
const FLAGS_ROW_LIMIT                    = 4;
const PARQUET_STEP_COUNT                 = 4;
const DEN_BOARDS_STEP_COUNT              = 12;
const GONE_THRESHOLD                     = 0.965;
const LOO_TILES_THRESHOLD                = 0.86;
export const ON_THRESHOLD                = 0.01;
export const STONE_ROW_LIMIT             = 6;
export const STONE_WALL_STEP_COUNT       = 8;
export const DRAW_STEP_COUNT             = 12;
export const DRAW_STEP_COUNT_2           = 9;
export const DRAW_STEP_COUNT_3           = 4;
export const DIRT_STEP_COUNT             = 140;
export const DIRT_STEP_COUNT_2           = 26;
export const DIRT_STEP_COUNT_3           = 4;
export const DIRT_STEP_COUNT_4           = 44;
export const CHIP_STEP_COUNT             = 5;
export const CELLAR_RADIUS_THRESHOLD     = 0.62;
export const CELLAR_DISTANCE_THRESHOLD   = 0.75;
export const CELLAR_DISTANCE_THRESHOLD_2 = 3.6;
export const CELLAR_THRESHOLD            = 0.8;
export const CELLAR_RADIUS_THRESHOLD_2   = 0.45;
export const CELLAR_TIME_THRESHOLD       = 2.6;
export const CELLAR_HEIGHT_THRESHOLD     = 0.5;
export const CLEAR_THRESHOLD             = 0.2;
export const ACROSS_X_THRESHOLD          = 0.01;
export const CELLAR_SIDE_LIMIT           = 4;
export const CELLAR_BUILD_COUNT          = 5;
export const DIRT_STEP_COUNT_5           = 60;
export const DIRT_STEP_COUNT_6           = 1600;
export const DIRT_STEP_COUNT_7           = 8;
export const DIRT_STEP_COUNT_8           = 9;
export const DIRT_THRESHOLD_VALUE        = 4;
export const BENCH_TOP_STEP_COUNT        = 3;
export const CELLAR_STEP_COUNT           = 4;
export const CELLAR_SCALE_COUNT          = 4;
export const CELLAR_PLACES_COUNT         = 8;
export const CELLAR_STEP_COUNT_2         = 8;
export const FRESCO_STEP_COUNT           = 70;
export const PUFFER_STEP_COUNT           = 18;
export const WOOD_TOP_STEP_COUNT         = 9;
export const CELLAR_SCALE_COUNT_2        = 3;
export const CELLAR_INDEX_LIMIT          = 10;
export const NAME_STEP_COUNT             = 6;
export const FLAP_OPEN_FLAP_K_THRESHOLD  = 0.7;
export const WRAP_STEP_COUNT             = 90;
export const CELLAR_X_THRESHOLD          = 1.06;
export const CELLAR_SCALE_COUNT_3        = 6;
export const TOFU_COLOR_VALUE            = 0xF4F1EA;
export const CELLAR_STEP_COUNT_3         = 18;
export const CELLAR_SCALE_COUNT_4        = 16;
export const CHALK_THRESHOLD_VALUE       = 4;
export const CELLAR_BUILD2_COUNT         = 4;
export const CELLAR_BUILD2_COUNT_2       = 9;
export const CELLAR_BUILD2_COUNT_3       = 5;
export const CELLAR_DZ_THRESHOLD         = 0.5;
export const CELLAR_BUILD_COUNT_2        = 6;
export const CELLAR_BUILD_COUNT_3        = 3;
export const VELVET_STEP_COUNT           = 8;
export const IOU_BOARD_STEP_COUNT        = 14;
export const CELLAR_STEP_COUNT_4         = 0.95;
export const BANQUETTE_POSITION_COUNT    = 7;
export const CELLAR_SCALE_COUNT_5        = 5;
export const CELLAR_ROTATION_COUNT       = 6;
export const CELLAR_SCALE_COUNT_6        = 7;
export const CELLAR_INDEX_LIMIT_2        = 15;
export const CELLAR_STEP_COUNT_5         = 6;
export const CELLAR_INDEX_LIMIT_3        = 4;
export const CELLAR_THRESHOLD_VALUE      = 6;
export const CELLAR_STEP_COUNT_6         = 5;
export const CELLAR_STEP_COUNT_7         = 3;
export const CELLAR_X_THRESHOLD_2        = 0.34;
export const CELLAR_Y_THRESHOLD          = 6.6;
export const SHOW_VENUE_TIME_LIMIT       = 3;
export const WIDE_THRESHOLD              = 0.5;
export const OCCLUDE_NY_THRESHOLD        = 0.7;
export const OCCLUDE_HEIGHT_THRESHOLD    = 0.04;
export { cellarWay, roomAt } from './cellarPlan';
export const CY      = CELLAR_Y;
export const compute = (x: number, y: number, z: number) => new Vector3(x, y, z);
export type Rect = typeof ARENA;
export const RING         = compute(-4.4, CY, -1.4);
export const RING_TOP     = 0.6;
export const RING_HALF    = 3.3;
export const RING_FOOT    = 0.6;
export const RING_R       = 2.6;
export const BEAM_R       = 1.0;
export const LADDER       = compute(LANDING.x1 - BEAM_R - 0.2, CY, (LANDING.z0 + LANDING.z1) / 2);
export const LADDER_PAD   = { x: LADDER.x - 0.75, z: LADDER.z, r: 0.6 };
export const LADDER_FOOT  = compute(LADDER_PAD.x - 0.9, CY, LADDER_PAD.z + 0.4);
export const KITCHEN_BINS = [compute(KITCHEN.x0 + 0.5, CY, KITCHEN.z1 - 0.5), compute(PREP.x1 - 0.55, CY, PREP.z1 - 0.55)];
export const OFFICE       = compute((OFFICE_ROOM.x0 + OFFICE_ROOM.x1) / 2, CY, -7.9);
export const DAIS         = { x0: OFFICE.x - 1.8, x1: OFFICE.x + 1.8, z0: OFFICE_ROOM.z0, z1: OFFICE.z + 0.85, h: 0.18 };
export const VAULT        = compute(OFFICE_ROOM.x1 - 0.75, CY, OFFICE_ROOM.z0 + 0.65);
export const GUESTS       = [{ x: OFFICE.x - 0.75, z: DAIS.z1 + 0.75 }, { x: OFFICE.x + 0.75, z: DAIS.z1 + 0.75 }];
export const CABINET      = { x: OFFICE_ROOM.x1 - 0.45, z: -7.3 };
export const TANK         = { x: OFFICE_ROOM.x0 + 0.45, z: -8.4 };
export const PLANT        = { x: OFFICE_ROOM.x1 - 0.5, z: OFFICE_ROOM.z1 - 0.5 };
export const RACK         = { x: 9.65, z: OFFICE_ROOM.z1 - 0.45 };
export const LIFT_H       = 4.6;
export const LIFT_LOOP    = { front: 0.25, back: -0.25, bottom: 1.6, top: LIFT_H - 0.45 };
export const POT_TOP      = 1.43;
export const SACKS        = { x: PREP.x1 - 0.42, z: (BIN_PADS.rice.z + BIN_PADS.fish.z) / 2 };
// ---------- materials ----------
export const WOOD       = 0x8A5A3B;
export const WOOD_DARK  = 0x5B3424;
export const PILE       = 0x4A3A30;
export const STRAW      = 0xD9C47E;
export const IRON       = 0x2E2E33;
export const STEEL_DARK = 0x4B5257;
// Glowing materials (lanterns, the hearth's fire, the hatch's daylight): lit only in the cellar's light.
export const glow          = (color: number, emissive: number) => new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1 });
export const LANTERN_RED   = glow(0xE0392B, 0xB0250F);
export const LANTERN_PAPER = glow(0xFFF1D6, 0xFFC46A);

export const add = <Item extends Object3D>(parent: Object3D, object: Item) =>
{
    parent.add(object);

    return object;
};

export const box = ({ parent, color: color2, x, y, z, sx, sy, sz, cast = true }: { parent: Object3D; color: number | Material; x: number; y: number; z: number; sx: number; sy: number; sz: number; cast?: boolean }) =>
{
    const mesh2 = add(parent, mesh({ geo: G.box, material: color2, x, y, z, cast }));
    mesh2.scale.set(sx, sy, sz);

    return mesh2;
};

export const log = ({ parent, color: color2, x, y, z, radius, height, cast = true }: { parent: Object3D; color: number; x: number; y: number; z: number; radius: number; height: number; cast?: boolean }) =>
{
    const mesh2 = add(parent, mesh({ geo: G.log, material: color2, x, y, z, cast }));
    mesh2.scale.set(radius, height, radius);

    return mesh2;
};

export const toBuild: (() => void)[] = [];

export const later = (callback: () => void) =>
{
    toBuild.push(callback);
};

export function tiling(width2: number, height: number, draw: Draw)
{
    let canvasTex2: CanvasTex | null = null;

    return () =>
    {
        if (!canvasTex2)
        {
            canvasTex2 = canvasTex(width2, height, draw);
            canvasTex2.tex.wrapS = canvasTex2.tex.wrapT = 1000;
        } // RepeatWrapping

        return canvasTex2;
    };
}

// The whole cellar, hidden until stage 3. Everything in it is placed in world coordinates (y from CY).
export const cellar = new Group();
cellar.visible = false;
cellar.userData.below = true;
scene.add(cellar);

export const parts = {
    bleachers: new Group(), tier: new Group(), vip: new Group(), drums: new Group(), grow: new Group(), hidden: new Group(),

    ...apart(() => ({ den: new Group(), denHidden: new Group() }), dice(0xDE4)),
};
Object.values(parts).forEach(group =>
{
    group.visible = false;
    cellar.add(group);
});
parts.hidden.visible = parts.denHidden.visible = true;

// ---------- the rooms ----------
export const earth = tiling(256, 256, (context, width2, height) =>
{
    context.fillStyle = '#6A5444';
    context.fillRect(0, 0, width2, height);

    const hash = (i: number) =>
    {
        const x = Math.sin(i * 12.9898) * 43758.5453;

        return x - Math.floor(x);
    };

    for (let i = 0; i < EARTH_STEP_COUNT; i++)
    {
        context.fillStyle = i % 2 ? 'rgba(40,28,20,.16)' : 'rgba(150,120,90,.10)';
        context.beginPath();
        context.arc(hash(i) * width2, hash(i + 500) * height, 3 + hash(i + 1000) * 12, 0, Math.PI * 2);
        context.fill();
    }
});

export const boards = tiling(256, 256, (context, width2, height) =>
{
    for (let i = 0; i < BOARDS_STEP_COUNT; i++)
    {
        context.fillStyle = ['#8A6244', '#93694A', '#80593D', '#8E6546'][i % 4];
        context.fillRect(0, i * height / 8, width2, height / 8);
        context.fillStyle = 'rgba(40,24,14,.5)';
        context.fillRect(0, i * height / 8, width2, 2);
        context.fillRect(((i * 97) % 200) + 20, i * height / 8, 2, height / 8);
    }
});

export const flags = tiling(256, 256, (context, width2, height) =>
{
    context.fillStyle = '#2E2A26';
    context.fillRect(0, 0, width2, height);

    const hash = (i: number) =>
    {
        const x = Math.sin(i * 91.17) * 43758.5453;

        return x - Math.floor(x);
    };

    const ROW = height / 4;

    { let row2 = 0;

        for (let  i = 0; row2 < FLAGS_ROW_LIMIT; row2++)
        {
            // each row's joints, staggered, wrapping round so the texture tiles
            let x = (row2 % 2) * 40;

            while (x < width2 + (row2 % 2) * 40)
            {
                const len   = 52 + Math.floor(hash(i++) * 40);
                const group = 90 + Math.floor(hash(i++) * 24);
                context.fillStyle = `rgb(${group + 4},${group - 2},${group - 12})`;

                for (const off of [0, -width2])
                {
                    context.fillRect(x + off + 2, row2 * ROW + 2, len - 4, ROW - 4);
                }

                context.fillStyle = 'rgba(255,255,255,.06)';

                for (const off of [0, -width2])
                {
                    context.fillRect(x + off + 2, row2 * ROW + 2, len - 4, 3);
                }

                x += len;
            }
        }
    }
});

export const parquet = tiling(256, 256, (context, width2, height) =>
{
    context.fillStyle = '#2E180F';
    context.fillRect(0, 0, width2, height);
    const state = 64;
    const time  = state / 4;
    const tones = ['#5C3322', '#53301F', '#64392A', '#4E2C1D'];

    for (let gy = 0; gy < height / state; gy++)
    {
        for (let gx = 0; gx < width2 / state; gx++)
        {
            const across = (gx + gy) % 2 === 0;

            for (let index2 = 0; index2 < PARQUET_STEP_COUNT; index2++)
            {
                context.fillStyle = tones[(index2 + gx * 3 + gy) % 4];

                if (across)
                {
                    context.fillRect(gx * state + 1, gy * state + index2 * time + 1, state - 2, time - 2);
                }
                else
                {
                    context.fillRect(gx * state + index2 * time + 1, gy * state + 1, time - 2, state - 2);
                }
            }
        }
    }
});

export const denBoards = tiling(256, 256, (context, width2, height) =>
{
    for (let i = 0; i < DEN_BOARDS_STEP_COUNT; i++)
    {
        context.fillStyle = ['#1C1D22', '#211F24', '#19191E', '#1F1E22'][i % 4];
        context.fillRect(0, i * height / 12, width2, height / 12);
        context.fillStyle = 'rgba(0,0,0,.7)';
        context.fillRect(0, i * height / 12, width2, 2);
        context.fillRect(((i * 97) % 200) + 20, i * height / 12, 2, height / 12);
        context.fillStyle = 'rgba(140,210,210,.06)';
        context.fillRect(((i * 53) % 180) + 30, i * height / 12 + 6, 80, 3);
    }
});

export const looTiles = tiling(256, 256, (context, width2, height) =>
{
    const count2 = 8;
    const time   = width2 / count2;

    const hash = (i: number) =>
    {
        const x = Math.sin(i * 51.37) * 43758.5453;

        return x - Math.floor(x);
    };

    for (let y = 0; y < count2; y++)
    {
        for (let x = 0; x < count2; x++)
        {
            const i    = y * count2 + x;
            const gone = hash(i) > GONE_THRESHOLD;

            const chooseFillStyle = (): string | CanvasGradient | CanvasPattern =>
            {
                if (gone)
                {
                    return '#6A5A48';
                }

                if ((x + y) % 2)
                {
                    return '#2E8A7E';
                }

                return '#EDEBE2';
            };

            context.fillStyle = chooseFillStyle();
            context.fillRect(x * time, y * time, time, time);

            const drawHash3 = () =>
            {
                if (!gone)
                {
                    context.fillStyle = 'rgba(70,60,40,.10)';
                    context.fillRect(x * time + time * hash(i + 9) * 0.5, y * time + time * hash(i + 3) * 0.5, time * 0.5, time * 0.4);
                }

                // (a crack across it, now and then)
                if (!gone && hash(i + 40) > LOO_TILES_THRESHOLD)
                {
                    context.strokeStyle = 'rgba(40,34,28,.65)';
                    context.lineWidth = 1.5;
                    context.beginPath();
                    context.moveTo(x * time + time * hash(i + 1), y * time);
                    context.lineTo(x * time + time * hash(i + 2), y * time + time * 0.5);
                    context.lineTo(x * time + time * hash(i + 5), y * time + time);
                    context.stroke();
                }
            };

            drawHash3();
        }
    }

    context.fillStyle = 'rgba(60,52,40,.55)';

    for (let index2 = 0; index2 <= count2; index2++)
    {
        context.fillRect(index2 * time - 1, 0, 2, height);
        context.fillRect(0, index2 * time - 1, width2, 2);
    }
});
const SIDE = mat(0x3A2C22);

export function floor({ radius, tex, pad = 0.3, parent = cellar }: { radius: Rect; tex: CanvasTex; pad?: number; parent?: Object3D })
{
    const width2        = radius.x1 - radius.x0 + pad * 2;
    const distance2     = radius.z1 - radius.z0 + pad * 2;
    const canvasTexture = tex.tex.clone();
    canvasTexture.repeat.set(width2 / 4, distance2 / 4);
    canvasTexture.needsUpdate = true;
    const mesh2 = add(parent, new Mesh(new BoxGeometry(width2, 0.4, distance2), [SIDE, SIDE, new MeshLambertMaterial({ map: canvasTexture }), SIDE, SIDE, SIDE]));
    mesh2.position.set((radius.x0 + radius.x1) / 2, CY - 0.2, (radius.z0 + radius.z1) / 2);
    mesh2.receiveShadow = true;
}

export type Side = 'n' | 's' | 'e' | 'w';
