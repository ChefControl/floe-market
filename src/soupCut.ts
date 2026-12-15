import { CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, TorusGeometry, Vector3 } from 'three';
import { cellar } from './cellar';
import { POT } from './cellarPlan';
import { chipsFx } from './fx';
import { newMushroom } from './items';
import { apart, dice, rbox } from './kit';
import { canvasTex, G, mesh } from './render';
import { V } from './util';
import { BOARD, BOARD_L, BOARD_R, BROTH_R, BUILD_PATCH_COUNT, BUILD_STEP_COUNT, CLEAN, CREAM, CUT_V, GOOD, LINES, PIECES, RAGGED, RING_N, ROW, STARS, STEW_Y, TAP_CHOP_THRESHOLD, TAP_COLOR2_SCORE_THRESHOLD, UPDATE_THRESHOLD, WHIRL_DIP, add, brothMesh, drawn, soupSurfaceState } from './soupSurface';
import { STEEL, band, callout, driedRice, fit, hops, sakuFace, shape, unlit } from './soupStir';
import type { Cut, Set, Step } from './soupSeason';

export const ROW_FROM = 0.22 - LINES[0].x;
const CUT_S           = (ROW_FROM + LINES[LINES.length - 1].x + RAGGED) / CUT_V;
const pieceX          = (got: number[], i: number) =>
    PIECES[i].x - 0.03 * LINES.filter((left2, j) => got[j] > 0 && left2.i >= i && PIECES[left2.i].item === PIECES[i].item).length;

function drawnParts(group: Group)
{
    apart(() =>
    {
        const callback = dice(0xF0A3);
        const pale     = () => new MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0, depthWrite: false });
        const radius   = band({ callback, r0: 0.86, r1: 1, wob: 0.03, count: 11 });
        const ring     = shape(radius.pos, radius.idx);
        drawn.rings = Array.from({ length: RING_N }, () =>
        {
            const mesh2 = add(group, new Mesh(ring, pale()));
            mesh2.visible = false;
            mesh2.renderOrder = 1;

            return mesh2;
        });
        // (the streaks lie in the dip the whirl makes: sunk by how near the middle they are, the more the harder it whirls)
        const pos: number[] = [];
        const idx: number[] = [];

        for (const [rad, first2, len] of [[0.24, 0.3, 2.0], [0.42, 2.5, 1.7], [0.6, 4.6, 1.5]])
        {
            const scale2 = band({ callback, r0: rad - 0.016, r1: rad + 0.016, wob: 0.006, count: 9, a0: first2, a1: first2 + len, taper: true, dip: x => -WHIRL_DIP * (1 - (x / BROTH_R) ** 2) });
            idx.push(...scale2.idx.map(i => i + pos.length / 3));
            pos.push(...scale2.pos);
        }

        drawn.streaks = add(group, new Mesh(shape(pos, idx), pale()));
        drawn.streaks.position.set(POT.x, STEW_Y + 0.006, POT.z);
        drawn.streaks.renderOrder = 1;
        drawn.streaks.visible = false;
    }, dice(0xF0A3));
}

const ZARU = V(BOARD.x - 0.8, BOARD.y + 0.031, BOARD.z);

export const slot = (i: number) =>
{
    const angle  = i * 2.4;
    const radius = 0.17 * Math.sqrt((i + 0.5) / PIECES.length);
    const object = soupSurfaceState.set!.pieces[i];

    return V(ZARU.x + Math.cos(angle) * radius, ZARU.y + 0.012 + (object.userData.y - 0.031) + (i % 3) * 0.025, ZARU.z + Math.sin(angle) * radius * 0.8);
};

export const AIM_DOTS = 22;

export function hop({ object, to, up = 0.16, options: { dur = 0.34, wait = 0, then } = {} }: { object: Object3D; to: Vector3; up?: number; options?: { dur?: number; wait?: number; then?: () => void } })
{
    const vector = object.getWorldPosition(V(0, 0, 0));
    soupSurfaceState.set!.g.add(object);
    object.position.copy(vector);
    object.visible = true;
    hops.push({ o: object, a: vector, b: to.clone(), t: -wait / dur, up, dur, then });
}

const cabbageRib  = new MeshLambertMaterial({ color: 0xE8EFCB });
const cabbageLeaf = new MeshLambertMaterial({ color: 0x8FC46A });
const CARROT      = new MeshLambertMaterial({ color: 0xE8833A });
const TOFU        = new MeshLambertMaterial({ color: 0xF6F0DC });

function piece({ cut2, index: i, len, distance, fish, at }: { cut2: Cut; index: number; len: number; distance: number; fish: (at: number, len: number) => Material[]; at: number })
{
    const group = new Group();
    let y       = 0.066;
    let top     = 0.104;

    addCabbage();

    function addCabbage()
    {
        if (cut2 === 'cabbage')
        {
            add(group, mesh({ geo: rbox({ width: len - 0.004, height: 0.06, depth: distance, radius: 0.02 }), material: cabbageRib, x: 0, y: -0.019, z: 0, cast: true }));
            add(group, mesh({ geo: rbox({ width: len - 0.002, height: 0.034, depth: distance * 0.94, radius: 0.015 }), material: cabbageLeaf, x: 0, y: 0.026, z: -0.004, cast: true }));
            y = 0.08;
            top = 0.126;
        }
        else if (cut2 === 'carrot')
        {
            const [first2, second] = i ? [0.034, 0.043] : [0.022, 0.034];
            const mesh2            = add(group, mesh({ geo: new CylinderGeometry(first2, second, len - 0.004, 12), material: CARROT, x: 0, y: 0, z: 0, cast: true }));
            mesh2.rotation.z = Math.PI / 2;

            if (i)
            {
                add(group, mesh({ geo: new CylinderGeometry(0.012, 0.02, 0.05, 6), material: 0x5E9E3E, x: len / 2 + 0.02, y: 0.004, z: 0 })).rotation.z = Math.PI / 2;
            }

            y = 0.031 + 0.04;
            top = 0.031 + 0.083;
        }
        else if (cut2 === 'tofu')
        {
            add(group, mesh({ geo: rbox({ width: len - 0.006, height: 0.08, depth: distance, radius: 0.012 }), material: TOFU, x: 0, y: 0, z: 0, cast: true }));
            y = 0.071;
            top = 0.111;
        }
        else
        {
            add(group, mesh({ geo: rbox({ width: len, height: 0.07, depth: distance, radius: 0.012 }), material: fish(at, len), x: 0, y: 0, z: 0, cast: true }));
        }
    }

    group.userData = { k: cut2, y, top };

    return group;
}

export function build(): Set
{
    const group = add(cellar, new Group());
    // the prep stand and its long hinoki board, in front of the ledge
    const mid = BOARD.x + (BOARD_L + BOARD_R) / 2;
    const len = BOARD_R - BOARD_L;
    add(group, mesh({ geo: rbox({ width: len - 0.3, height: 0.86, depth: 0.38, radius: 0.04 }), material: 0x5E3B2C, x: mid, y: BOARD.y - 0.46, z: BOARD.z, cast: true }));
    add(group, mesh({ geo: rbox({ width: len, height: 0.06, depth: 0.46, radius: 0.025 }), material: 0xBF9A64, x: mid, y: BOARD.y - 0.0, z: BOARD.z, cast: true }));
    add(group, mesh({ geo: rbox({ width: len - 0.16, height: 0.012, depth: 0.03, radius: 0.005 }), material: 0xC9AE7A, x: mid, y: BOARD.y + 0.031, z: BOARD.z + 0.19 }));
    // a red line across the board under the knife: where a gold line wants to be when you tap
    const mark = add(group, mesh({ geo: G.box, material: unlit(0xD9342B), x: BOARD.x, y: BOARD.y + 0.032, z: BOARD.z }));
    mark.scale.set(0.01, 0.002, 0.44);
    // the knife: a long steel blade along the board's depth, its wooden handle towards the camera
    const knife = add(group, new Group());
    add(knife, mesh({ geo: rbox({ width: 0.022, height: 0.13, depth: 0.34, radius: 0.008 }), material: STEEL, x: 0, y: 0.065, z: -0.04, cast: true }));
    add(knife, mesh({ geo: rbox({ width: 0.024, height: 0.014, depth: 0.34, radius: 0.004 }), material: 0x9AA4AC, x: 0, y: 0.13, z: -0.04 }));
    add(knife, mesh({ geo: rbox({ width: 0.03, height: 0.04, depth: 0.03, radius: 0.008 }), material: 0x3E3E44, x: 0, y: 0.075, z: 0.145 }));
    add(knife, mesh({ geo: rbox({ width: 0.034, height: 0.046, depth: 0.17, radius: 0.016 }), material: 0x5B3424, x: 0, y: 0.075, z: 0.245, cast: true }));
    // the row: the cabbage, the carrot and the tofu, then the block of tuna, end to end, a gold line over each cut
    const row = add(group, new Group());

    return finishFinishPieces();

    function finishFinishPieces()
    {
        const { tex } = canvasTex(256, 64, sakuFace);
        const side    = new MeshLambertMaterial({ color: 0x7A4626 });
        const front   = new MeshLambertMaterial({ color: 0x8A4E2C });
        const block   = ROW[3].lens.reduce((total2, left2) => total2 + left2, 0);

        const fish = (at: number, len: number) =>
        {
            const canvasTexture = tex.clone();
            canvasTexture.repeat.set(len / block, 1);
            canvasTexture.offset.set(at / block, 0);
            canvasTexture.needsUpdate = true;

            return [side, side, new MeshLambertMaterial({ map: canvasTexture }), side, front, side];
        };

        return finishPieces();

        function finishPieces()
        {
            const pieces = PIECES.map(point =>
            {
                const radius = ROW[point.item];
                const group2 = add(row, piece({ cut2: radius.k, index: point.n, len: point.len, distance: radius.d, fish, at: radius.lens.slice(0, point.n).reduce((total2, left2) => total2 + left2, 0) }));
                group2.position.set(point.x, Number(group2.userData.y), 0);

                return group2;
            });
            const guides = LINES.map(left2 =>
            {
                const radius = ROW[PIECES[left2.i].item];
                const gl     = add(row, new Group());
                gl.position.set(left2.x, Number(pieces[left2.i].userData.top) + 0.003, 0);
                // (each line its own paint: it lights up while it's under the knife)
                const paint = unlit(0xE8B84A);

                for (const z of [-radius.d / 3, 0, radius.d / 3])
                {
                    add(gl, mesh({ geo: G.box, material: paint, x: 0, y: 0, z })).scale.set(0.012, 0.004, radius.d / 4);
                }

                gl.userData.paint = paint;

                return gl;
            });
            // the bamboo basket at the board's left end
            const zaru = add(group, new Group());
            zaru.position.copy(ZARU);
            add(zaru, mesh({ geo: new CylinderGeometry(0.26, 0.2, 0.07, 24, 1, true), material: new MeshLambertMaterial({ color: 0xC9A86A, side: DoubleSide }), x: 0, y: 0.035, z: 0, cast: true }));
            add(zaru, mesh({ geo: new CylinderGeometry(0.2, 0.2, 0.008, 24), material: 0xB8955A, x: 0, y: 0.004, z: 0 }));
            add(zaru, mesh({ geo: new TorusGeometry(0.26, 0.013, 5, 28), material: 0xA27B45, x: 0, y: 0.07, z: 0 })).rotation.x = Math.PI / 2;

            for (let index = 0; index < BUILD_STEP_COUNT; index++)
            {
                add(zaru, mesh({ geo: new TorusGeometry(0.205 + index * 0.009, 0.003, 3, 28), material: 0xA9874F, x: 0, y: 0.012 + index * 0.01, z: 0 })).rotation.x = Math.PI / 2;
            }

            // where a throw's going to land, while it's aimed: a shadow on the stew
            const target = add(group, new Group());
            add(target, mesh({ geo: new CylinderGeometry(0.11, 0.11, 0.004, 20), material: new MeshBasicMaterial({ color: 0x2A1810, transparent: true, opacity: 0.45, depthWrite: false }) }));
            // the seasonings: a salt shaker, a bottle of soy, a tub of miso with its paddle
            const salt = new Group();
            add(salt, mesh({ geo: new CylinderGeometry(0.055, 0.06, 0.17, 12), material: 0xF4F1EA, x: 0, y: 0, z: 0, cast: true }));
            add(salt, mesh({ geo: new CylinderGeometry(0.058, 0.058, 0.04, 12), material: 0x8A99A6, x: 0, y: 0.1, z: 0 }));
            const soy = new Group();
            add(soy, mesh({ geo: new CylinderGeometry(0.055, 0.06, 0.2, 12), material: 0x3A1E14, x: 0, y: 0, z: 0, cast: true }));
            add(soy, mesh({ geo: new CylinderGeometry(0.025, 0.045, 0.06, 10), material: 0x3A1E14, x: 0, y: 0.13, z: 0 }));
            add(soy, mesh({ geo: new CylinderGeometry(0.03, 0.03, 0.04, 10), material: 0xC0392B, x: 0, y: 0.18, z: 0 }));

            return finishHandle();

            function finishHandle()
            {
                add(soy, mesh({ geo: new CylinderGeometry(0.0565, 0.0605, 0.08, 12), material: 0xF4EEDF, x: 0, y: 0.0, z: 0 }));
                const miso = new Group();
                add(miso, mesh({ geo: new CylinderGeometry(0.1, 0.09, 0.09, 14), material: 0xB5844A, x: 0, y: 0, z: 0, cast: true }));
                add(miso, mesh({ geo: new CylinderGeometry(0.092, 0.092, 0.01, 14), material: 0xC98A3C, x: 0, y: 0.04, z: 0 }));
                add(miso, mesh({ geo: rbox({ width: 0.03, height: 0.2, depth: 0.012, radius: 0.005 }), material: 0x8A5A3B, x: 0.03, y: 0.1, z: 0 })).rotation.z = -0.3;
                const shakers = [salt, soy, miso].map(group2 => add(group, group2));
                // a ladle of its own, to stir with (the pot's own one is put away while the show's on)
                const ladle = add(group, new Group());
                add(ladle, mesh({ geo: G.sphere, material: 0x9AA4AC, x: 0, y: 0, z: 0 })).scale.set(0.13, 0.06, 0.13);
                const handle = add(ladle, mesh({ geo: G.rope, material: 0x8A5A3B, x: 0, y: 0.45, z: 0 }));
                handle.scale.set(1.3, 0.95, 1.3);
                // the stew's top and what's drawn on it, and bubbles: chunky ones, of twenty flat faces
                const broth = add(group, brothMesh());
                drawnParts(group);
                const bubble  = apart(() => new IcosahedronGeometry(1, 0), dice(0xB0B));
                const bubbles = Array.from({ length: 12 }, (_, j) =>
                {
                    const second = add(group, mesh({ geo: bubble, material: 0xF6E2BE, x: 0, y: 0, z: 0 }));
                    second.visible = false;
                    second.rotation.y = j * 1.3;
                    second.userData.t = Math.random();

                    return second;
                });

                const fatMat          = new MeshLambertMaterial({ color: 0xF5C858 });
                const edge            = dice(0xFA7);
                const patch: number[] = [0, 0, 0];
                const fan: number[]   = [];

                return finishDisc();

                function finishDisc()
                {
                    for (let index2 = 0; index2 < BUILD_PATCH_COUNT; index2++)
                    {
                        const angle  = (index2 + (edge() - 0.5) * 0.5) / 6 * Math.PI * 2;
                        const radius = 0.7 + edge() * 0.5;
                        patch.push(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
                        fan.push(0, 1 + (index2 + 1) % 6, 1 + index2);
                    }

                    const disc = shape(patch, fan);
                    const fat  = Array.from({ length: 16 }, (_, j) =>
                    {
                        const mesh2 = add(group, mesh({ geo: disc, material: fatMat, x: 0, y: 0, z: 0 }));
                        const width = 0.016 + ((j * 0.37) % 1) * 0.03;
                        mesh2.scale.set(width, 1, width * 0.85);
                        mesh2.rotation.y = j * 1.9;
                        mesh2.receiveShadow = false;
                        mesh2.userData = { a: j * 2.4, r: 0.1 + ((j * 0.61) % 1) * 0.6, v: (j % 2 ? 1 : -1) * (0.02 + (j % 5) * 0.01) };

                        return mesh2;
                    });
                    // the mushroom and the handful of dried rice that are thrown in after the rest
                    const mush = add(group, fit({ object: newMushroom(), width: 0.2, height: 0.17, depth: 0.2 }));
                    const rice = add(group, driedRice());

                    for (const object of [mush, rice])
                    {
                        object.visible = false;
                        object.userData.sc = object.scale.clone();
                        object.userData.ry = object.rotation.y;
                    }

                    const hand = add(group, new Group());
                    // (the arc's dots: cream while it'd land in the pot, red while it'd miss)
                    const dotIn = new MeshBasicMaterial({ color: 0xFFF8E6, transparent: true, opacity: 0.95, depthWrite: false });
                    const dots  = Array.from({ length: AIM_DOTS }, () =>
                    {
                        const mesh2 = add(group, new Mesh(G.sphere, dotIn));
                        mesh2.visible = false;
                        mesh2.renderOrder = 3;
                        mesh2.userData.out = new MeshBasicMaterial({ color: 0xE0533F, transparent: true, opacity: 0.95, depthWrite: false });
                        mesh2.userData.in = dotIn;

                        return mesh2;
                    });
                    group.visible = false;

                    return { g: group, knife, row, pieces, guides, target, shakers, ladle, bubbles, mush, rice, broth, fat, hand, dots };
                }
            }
        }
    }
}

export const shake = { t: 0 };

export function cutStep(values: Set, got: number[]): Step
{
    for (let j = got.length; j < LINES.length; j++)
    {
        got.push(-1);
    }

    const cuts = LINES.map((_, j) => ({ done: got[j] >= 0, cut: got[j] > 0, score: Math.max(0, got[j]) }));

    const mark = (j: number, score: number) =>
    {
        const color2 = cuts[j];
        color2.done = true;
        color2.cut = score > 0;
        color2.score = score;
        got[j] = score;
    };

    const off    = PIECES.map(() => false);
    let time     = 0;
    let chop     = 0;
    let end      = 0;
    let swept    = false;
    const knifeX = BOARD.x;
    const rowX   = () => BOARD.x + ROW_FROM - CUT_V * time;
    const lineX  = (j: number) => rowX() + LINES[j].x;

    const toBasket = (i: number) =>
    {
        if (!off[i])
        {
            off[i] = true;
            hop({ object: values.pieces[i], to: slot(i) });
        }
    };

    const SAY = V(knifeX - 0.24, BOARD.y + 0.2, BOARD.z - 0.04);

    function tap()
    {
        if (chop > TAP_CHOP_THRESHOLD)
        {
            return;
        }

        chop = 1;

        const collectFilter = () =>
        {
            const result = [];

            for (const x of cuts.map((cut2, j) => ({ c: cut2, j })))
            {
                if (!x.c.done)
                {
                    result.push(x);
                }
            }

            return result;
        };

        const open = collectFilter();

        if (!open.length)
        {
            return;
        }

        let best = open[0];
        let err  = Infinity;

        for (const object of open)
        {
            const entry = Math.abs(lineX(object.j) - knifeX);

            if (entry < err)
            {
                err = entry;
                best = object;
            }
        }

        const at = V(knifeX, BOARD.y + 0.12, BOARD.z);

        return finishBest();

        function finishBest()
        {
            if (err >= RAGGED)
            {
                callout({ text: 'Miss', at: SAY, score: 0 });

                return;
            }

            const color2 = best.c;

            const chooseMark = (): number =>
            {
                if (err < CLEAN)
                {
                    return 1;
                }

                if (err < GOOD)
                {
                    return 0.6;
                }

                return 0.2;
            };

            mark(best.j, chooseMark());

            const chooseText = (): string =>
            {
                if (color2.score === 1)
                {
                    return 'Clean!';
                }

                if (color2.score > TAP_COLOR2_SCORE_THRESHOLD)
                {
                    return 'Good';
                }

                return 'Ragged';
            };

            callout({ text: chooseText(), at: SAY, score: color2.score, big: color2.score === 1 });
            chipsFx(at);
            shake.t = 0.12;
            values.guides[best.j].visible = false;
        }
    }

    return {
        name: 'Cut', kanji: '切', cap: 'Tap when a gold line lights up', shot: 'cut', stars: 0, done: false,
        start()
        {
            values.row.visible = values.knife.visible = true;
            values.pieces.forEach((object, i) =>
            {
                values.row.add(object);
                object.visible = true;
                object.position.set(pieceX(got, i), Number(object.userData.y), 0);
                object.rotation.set(0, 0, 0);
            });
            values.guides.forEach((group, j) =>
            {
                group.visible = !cuts[j].done;
            });
            values.row.position.set(rowX(), BOARD.y, BOARD.z);
            values.knife.position.set(knifeX, BOARD.y + 0.2, BOARD.z);
        },
        update(dt)
        {
            time += dt;
            chop = Math.max(0, chop - dt * 5.5);
            values.row.position.x = rowX();

            values.pieces.forEach((object, i) =>
            {
                if (off[i])
                {
                    return;
                }

                object.position.x = pieceX(got, i);

                if (rowX() + object.position.x < knifeX - 0.42)
                {
                    toBasket(i);
                }
            });
            // the knife comes down and goes back up
            values.knife.position.y = BOARD.y + 0.035 + 0.17 * (1 - Math.sin((1 - chop) * Math.PI) * (chop > 0 ? 1 : 0));
            cuts.forEach((cut2, j) =>
            {
                if (!cut2.done && lineX(j) < knifeX - RAGGED)
                {
                    mark(j, 0);
                    callout({ text: 'Missed', at: SAY, score: 0 });
                }
            });
            // a line under the knife, near enough for a good cut, lights up and stands out: tap now
            values.guides.forEach((group, j) =>
            {
                const lit = !cuts[j].done && Math.abs(lineX(j) - knifeX) < GOOD;
                (group.userData.paint as MeshBasicMaterial).color.setHex(lit ? 0xFFF8DC : 0xE8B84A);
                group.scale.set(lit ? 1.8 : 1, lit ? 2.5 : 1, 1);
            });

            if (time > CUT_S + 0.3)
            {
                cuts.forEach((cut2, j) =>
                {
                    if (!cut2.done)
                    {
                        mark(j, 0);
                    }
                });
            }

            // the last line done, what's left on the board is swept into the basket too
            if (cuts.every(cut2 => cut2.done))
            {
                if (!swept)
                {
                    swept = true;
                    PIECES.forEach((_, i) => toBasket(i));
                }

                if ((end += dt) > UPDATE_THRESHOLD)
                {
                    this.done = true;
                }
            }

            if (this.done)
            {
                this.stars = STARS[0](got);
            }
        },
        down: tap,
    };
}
