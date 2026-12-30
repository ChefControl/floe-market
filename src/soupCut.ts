import { CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, type Vector3 } from 'three';
import { cellar } from './cellar';
import { POT } from './ecs/cellarPlan';
import { chipsFx } from './fx';
import { apart, dice } from './kit';
import { G, mesh } from './render';
import { V } from './util';
import { BOARD, BROTH_R, BUILD_PATCH_COUNT, CREAM, RING_N, STEW_Y, TAP_COLOR2_SCORE_THRESHOLD, WHIRL_DIP, add, brothMesh, drawn, soupSurfaceState } from './soupSurface';
import { cutNow, type Show } from './ecs/cooking';
import { CUT_V, GOOD, LINES, PIECES, ROW, ROW_FROM, HOP_S } from './ecs/cookingPlan';
import { isCutOver, toKnife } from './ecs/cookingSteps';
import { simulation } from './simulation';
import { band, callout, hops, shape, unlit } from './soupStir';
import { BOARD_TOP, boardThings } from './soupCut/things';
import type { Set, Step } from './soupSeason';

const { watch } = simulation.cooking;

const pieceX = (got: number[], i: number) =>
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

const ZARU = V(BOARD.x - 0.8, BOARD.y + BOARD_TOP, BOARD.z);

export const slot = (i: number) =>
{
    const angle  = i * 2.4;
    const radius = 0.17 * Math.sqrt((i + 0.5) / PIECES.length);

    return V(ZARU.x + Math.cos(angle) * radius, ZARU.y + 0.012 + (i % 3) * 0.025, ZARU.z + Math.sin(angle) * radius * 0.8);
};

export const AIM_DOTS = 22;

export function hop({ object, to, up = 0.16, options: { dur = HOP_S, wait = 0, then } = {} }: { object: Object3D; to: Vector3; up?: number; options?: { dur?: number; wait?: number; then?: () => void } })
{
    const vector = object.getWorldPosition(V(0, 0, 0));
    soupSurfaceState.set!.g.add(object);
    object.position.copy(vector);
    object.visible = true;
    hops.push({ o: object, a: vector, b: to.clone(), t: -wait / dur, up, dur, then });
}

export function build(): Set
{
    const group                                                                = add(cellar, new Group());
    const { stand, basket, knife, ladle, pieces, shakers, mouths, mush, rice } = apart(boardThings, dice(0xC007));
    basket.position.copy(ZARU);
    group.add(stand, basket, knife, ladle, ...shakers, mush, rice);
    group.add(cutMark());

    // the row: the cabbage, the carrot and the tofu, then the block of tuna, end to end, a gold line over each cut
    const row = add(group, new Group());

    for (const [i, piece] of pieces.entries())
    {
        piece.position.set(PIECES[i].x, BOARD_TOP, 0);
        row.add(piece);
    }

    const guides = LINES.map(line => goldLine(row, line, Number(pieces[line.i].userData.top)));

    const target = landingShadow(group);
    const broth  = add(group, brothMesh());
    drawnParts(group);
    const bubbles = bubblesIn(group);
    const fat     = fatOn(group);
    const hand    = add(group, new Group());
    const dots    = aimDots(group);
    group.visible = false;

    return { g: group, knife, row, pieces, guides, target, shakers, mouths, ladle, bubbles, mush, rice, broth, fat, hand, dots };
}

// A red line across the board under the knife: where a gold line wants to be when you tap.
function cutMark()
{
    const mark = mesh({ geo: G.box, material: unlit(0xD9342B), x: BOARD.x, y: BOARD.y + 0.032, z: BOARD.z });
    mark.scale.set(0.01, 0.002, 0.44);

    return mark;
}

function goldLine(row: Group, { i, x }: { i: number; x: number }, top: number)
{
    const depth = ROW[PIECES[i].item].d;
    const line  = add(row, new Group());
    line.position.set(x, top + 0.003, 0);
    // (each line its own paint: it lights up while it's under the knife)
    const paint = unlit(0xE8B84A);

    for (const z of [-depth / 3, 0, depth / 3])
    {
        add(line, mesh({ geo: G.box, material: paint, x: 0, y: 0, z })).scale.set(0.012, 0.004, depth / 4);
    }

    line.userData.paint = paint;

    return line;
}

// Where a throw's going to land, while it's aimed: a shadow on the stew.
function landingShadow(group: Group)
{
    const target = add(group, new Group());
    add(target, mesh({ geo: new CylinderGeometry(0.11, 0.11, 0.004, 20), material: new MeshBasicMaterial({ color: 0x2A1810, transparent: true, opacity: 0.45, depthWrite: false }) }));

    return target;
}

// Chunky ones, of twenty flat faces.
function bubblesIn(group: Group)
{
    const bubble = apart(() => new IcosahedronGeometry(1, 0), dice(0xB0B));

    return Array.from({ length: 12 }, (_, j) =>
    {
        const second = add(group, mesh({ geo: bubble, material: 0xF6E2BE, x: 0, y: 0, z: 0 }));
        second.visible = false;
        second.rotation.y = j * 1.3;
        second.userData.t = Math.random();

        return second;
    });
}

function fatOn(group: Group)
{
    const paint = new MeshLambertMaterial({ color: 0xF5C858 });
    const patch = patchOfFat();

    return Array.from({ length: 16 }, (_, j) =>
    {
        const mesh2 = add(group, mesh({ geo: patch, material: paint, x: 0, y: 0, z: 0 }));
        const width = 0.016 + ((j * 0.37) % 1) * 0.03;
        mesh2.scale.set(width, 1, width * 0.85);
        mesh2.rotation.y = j * 1.9;
        mesh2.receiveShadow = false;
        mesh2.userData = { a: j * 2.4, r: 0.1 + ((j * 0.61) % 1) * 0.6, v: (j % 2 ? 1 : -1) * (0.02 + (j % 5) * 0.01) };

        return mesh2;
    });
}

function patchOfFat()
{
    const edge            = dice(0xFA7);
    const patch: number[] = [0, 0, 0];
    const fan: number[]   = [];

    for (let i = 0; i < BUILD_PATCH_COUNT; i++)
    {
        const angle  = (i + (edge() - 0.5) * 0.5) / 6 * Math.PI * 2;
        const radius = 0.7 + edge() * 0.5;
        patch.push(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
        fan.push(0, 1 + (i + 1) % 6, 1 + i);
    }

    return shape(patch, fan);
}

// The arc's dots: cream while it'd land in the pot, red while it'd miss.
function aimDots(group: Group)
{
    const dotIn = new MeshBasicMaterial({ color: 0xFFF8E6, transparent: true, opacity: 0.95, depthWrite: false });

    return Array.from({ length: AIM_DOTS }, () =>
    {
        const mesh2 = add(group, new Mesh(G.sphere, dotIn));
        mesh2.visible = false;
        mesh2.renderOrder = 3;
        mesh2.userData.out = new MeshBasicMaterial({ color: 0xE0533F, transparent: true, opacity: 0.95, depthWrite: false });
        mesh2.userData.in = dotIn;

        return mesh2;
    });
}

export const shake = { t: 0 };

export function cutStep(values: Set, { cut }: Show): Step
{
    const { got } = cut;
    const off     = PIECES.map(() => false);
    const knifeX  = BOARD.x;
    const rowX    = () => BOARD.x + ROW_FROM - CUT_V * cut.time;
    const SAY     = V(knifeX - 0.24, BOARD.y + 0.2, BOARD.z - 0.04);

    const toBasket = (i: number) =>
    {
        if (!off[i])
        {
            off[i] = true;
            hop({ object: values.pieces[i], to: slot(i) });
        }
    };

    watch.missed = () => callout({ text: 'Missed', at: SAY, score: 0 });

    watch.cut = hit =>
    {
        if (!hit)
        {
            callout({ text: 'Miss', at: SAY, score: 0 });

            return;
        }

        callout({ text: praise(hit.score), at: SAY, score: hit.score, big: hit.score === 1 });
        chipsFx(V(knifeX, BOARD.y + 0.12, BOARD.z));
        shake.t = 0.12;
        values.guides[hit.line].visible = false;
    };

    return {
        kanji: '切', cap: 'Tap when a gold line lights up', shot: 'cut',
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
                group.visible = got[j] < 0;
            });
            values.row.position.set(rowX(), BOARD.y, BOARD.z);
            values.knife.position.set(knifeX, BOARD.y + 0.2, BOARD.z);
        },
        draw()
        {
            values.row.position.x = rowX();
            slideRow();
            // the knife comes down and goes back up
            values.knife.position.y = BOARD.y + 0.035 + 0.17 * (1 - Math.sin((1 - cut.chop) * Math.PI) * (cut.chop > 0 ? 1 : 0));
            lightLines();

            // the last line done, what's left on the board is swept into the basket too
            if (isCutOver(cut))
            {
                PIECES.forEach((_, i) => toBasket(i));
            }
        },
        down: () => cutNow(simulation.cooking),
    };

    function slideRow()
    {
        for (const [i, object] of values.pieces.entries())
        {
            if (off[i])
            {
                continue;
            }

            object.position.x = pieceX(got, i);

            if (rowX() + object.position.x < knifeX - 0.42)
            {
                toBasket(i);
            }
        }
    }

    // A line under the knife, near enough for a good cut, lights up and stands out: tap now.
    function lightLines()
    {
        for (const [j, group] of values.guides.entries())
        {
            const lit = got[j] < 0 && Math.abs(toKnife(cut, j)) < GOOD;
            (group.userData.paint as MeshBasicMaterial).color.setHex(lit ? 0xFFF8DC : 0xE8B84A);
            group.scale.set(lit ? 1.8 : 1, lit ? 2.5 : 1, 1);
        }
    }
}

function praise(score: number)
{
    if (score === 1)
    {
        return 'Clean!';
    }

    return score > TAP_COLOR2_SCORE_THRESHOLD ? 'Good' : 'Ragged';
}
