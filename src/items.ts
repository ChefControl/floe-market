import {
    BoxGeometry, type BufferGeometry, CylinderGeometry, type Material, MathUtils, type Mesh, MeshLambertMaterial, Object3D,
} from 'three';
import { cargoOf, labelCargo } from './cargo';
import { isHigh, onQuality } from './graphics';
import { type Build, dice, pack, quietly, rbox } from './kit';
import { pooled } from './pooled';
import { boxLid, boxTray, nigiri as roundNigiri, plate as roundPlate, roundSlice } from './propsKitchen';
import { bakePainted, canvasTex, type Draw, G, mesh, painted, scene } from './render';
import { rand } from './util';
import type { CargoData } from './ecs/goods';
import { valueOf } from './ecs/money';
import { simulation } from './simulation';

const CHIP_FACE_STEP_COUNT   = 8;
const CHIP_FACE_STEP_COUNT_2 = 12;

const GUTTER = 4;
const STRIP  = 8;

function oneSkin({ geo, top, side, width, height, draw }: { geo: BufferGeometry; top: number[]; side: string; width: number; height: number; draw: Draw })
{
    const height2 = height + GUTTER + STRIP;
    const { tex } = canvasTex(width, height2, context =>
    {
        draw(context, width, height);
        context.drawImage(context.canvas, 0, height - 1, width, 1, 0, height, width, GUTTER);
        context.fillStyle = side;
        context.fillRect(0, height + GUTTER, width, STRIP);
    });

    // Canvas row 0 is the texture's top (v = 1), so the picture spans v from 1 - h/H to 1 and the strip 0 to STRIP/H.
    const fit = (geo: BufferGeometry) =>
    {
        const geometry2 = geo.clone();
        const uv        = geometry2.attributes.uv;
        const factor    = height / height2;
        const done      = new Set<number>();

        for (const grp of geometry2.groups)
        {
            const onTop = top.includes(grp.materialIndex ?? 0);

            for (let i = grp.start; i < grp.start + grp.count; i++)
            {
                // a face's triangles share its vertices (but faces don't share theirs), so each is moved once
                const value2 = geometry2.index!.getX(i);

                if (done.has(value2))
                {
                    continue;
                }

                done.add(value2);
                uv.setXY(value2, onTop ? uv.getX(value2) : 0.5, onTop ? 1 - factor + uv.getY(value2) * factor : STRIP / 2 / height2);
            }
        }

        geometry2.clearGroups();

        return geometry2;
    };

    const geometry2 = fit(geo);

    return { geo: geometry2, mat: new MeshLambertMaterial({ map: tex }), fit };
}

interface Look { geo: BufferGeometry; mat: Material }
const wearing = new WeakMap<Object3D, () => void>();

function looks<Item extends Mesh>(model: Item, low: Look, high: Look)
{
    const wear = () =>
    {
        const look = isHigh() ? high : low;

        if (model.geometry !== look.geo)
        {
            model.geometry = look.geo;
            model.material = look.mat;
        }
    };

    wear();
    model.onBeforeRender = wear;
    wearing.set(model, wear);

    return model;
}

onQuality(() => scene.traverse(object => wearing.get(object)?.()));

const filletFace = ({ flesh, deep, line, skin, sheen }: { flesh: string; deep: string; line: string; skin: string; sheen: string }) => (context: CanvasRenderingContext2D, width: number, height: number) =>
{
    context.save();
    context.beginPath();
    context.arc(width / 2, height / 2, width / 2 - 1, 0, Math.PI * 2);
    context.clip();
    const canvasGradient = context.createLinearGradient(0, 0, width, 0);
    canvasGradient.addColorStop(0, deep);
    canvasGradient.addColorStop(0.55, flesh);
    canvasGradient.addColorStop(1, deep);
    context.fillStyle = canvasGradient;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = line;
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    const mid = width * 0.58;

    drawFillStyle();

    function drawFillStyle()
    {
        for (let y = -20; y < height + 40; y += 15)
        {
            context.beginPath();
            context.moveTo(width * 0.22, y + 18);
            context.quadraticCurveTo(mid - 14, y + 4, mid, y);
            context.quadraticCurveTo(mid + 14, y + 6, width, y + 20);
            context.stroke();
        }

        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(mid, 0);
        context.lineTo(mid, height);
        context.stroke();
        context.fillStyle = 'rgba(255,240,242,.85)';
        context.fillRect(width * 0.17, 0, width * 0.05, height);
        context.fillStyle = sheen;
        context.fillRect(width * 0.14, 0, width * 0.035, height);
        context.fillStyle = skin;
        context.fillRect(0, 0, width * 0.145, height);
        context.restore();
    }
};

function asFillet(geo: BufferGeometry, radius = 0.19)
{
    const geometry2 = geo.clone();
    const point     = geometry2.attributes.position;
    const normal2   = geometry2.attributes.normal;

    for (let i = 0; i < point.count; i++)
    {
        const x     = point.getX(i);
        const width = 0.85 * (1 - 0.38 * Math.max(0, x / radius));
        point.setXYZ(i, x * 1.12, point.getY(i), point.getZ(i) * width);
        normal2.setXYZ(i, normal2.getX(i) / 1.12, normal2.getY(i), normal2.getZ(i) / width);
    }

    geometry2.normalizeNormals();

    return geometry2;
}

const fillet = oneSkin({ geo: asFillet(G.fillet), top: [1, 2], side: '#C62F48', width: 128, height: 128, draw: filletFace({ flesh: '#E23A57', deep: '#B81F3D', line: 'rgba(255,226,232,.8)', skin: '#16203A', sheen: '#6F8CB8' }) });

const cured = oneSkin({ geo: asFillet(G.fillet), top: [1, 2], side: '#7A4626', width: 128, height: 128, draw: filletFace({ flesh: '#AE6A3E', deep: '#8A4E2C', line: 'rgba(242,214,178,.7)', skin: '#2B2622', sheen: '#8A7A6A' }) });

// box faces: +x, -x, +y (the top), -y, +z, -z
const bill = oneSkin({ geo:    G.bill, top:    [2], side:   '#3FAE52', width:  128, height: 80, draw:   (context, width, height) =>
{
    context.fillStyle = '#55C866';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = '#2E8C40';
    context.lineWidth = 6;
    context.strokeRect(7, 7, width - 14, height - 14);
    context.fillStyle = '#2E8C40';
    context.font = 'bold 48px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('$', width / 2, height / 2 + 3);
} });

const ROUND = quietly(() => ({
    fillet: fillet.fit(asFillet(roundSlice({ radius: 0.19, height: 0.08, second: 0.022 }))),
    cured:  cured.fit(asFillet(roundSlice({ radius: 0.19, height: 0.08, second: 0.022 }))),
    bill:   bill.fit(rbox({ width: 0.4, height: 0.06, depth: 0.24, radius: 0.012 })),
}));

const chipFace = (face: string, inlay: string, ink: string) => (context: CanvasRenderingContext2D, width: number, height: number) =>
{
    const x     = width / 2;
    const y     = height / 2;
    const right = width / 2;
    context.fillStyle = face;
    context.fillRect(0, 0, width, height);
    context.fillStyle = inlay;

    drawChipRim();

    context.beginPath();
    context.arc(x + 0.04 * right, y, right * 0.28, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = inlay;
    context.beginPath();
    context.arc(x + right * 0.16, y - right * 0.08, right * 0.08, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = ink;
    context.beginPath();
    context.arc(x + right * 0.18, y - right * 0.08, right * 0.04, 0, Math.PI * 2);
    context.fill();

    function drawChipRim()
    {
        for (let i = 0; i < CHIP_FACE_STEP_COUNT; i++)
        {
            context.save();
            context.translate(x, y);
            context.rotate(i * Math.PI / 4);
            context.fillRect(-right * 0.13, -right * 0.99, right * 0.26, right * 0.24);
            context.restore();
        }

        context.strokeStyle = inlay;
        drawLineTo();

        function drawLineTo()
        {
            context.lineWidth = width * 0.035;
            context.beginPath();
            context.arc(x, y, right * 0.64, 0, Math.PI * 2);
            context.stroke();
            // (the puffer: its tail fin, spines all round, the body, an eye)
            context.fillStyle = ink;
            context.beginPath();
            context.moveTo(x - right * 0.22, y);
            context.lineTo(x - right * 0.48, y - right * 0.16);
            context.lineTo(x - right * 0.48, y + right * 0.16);
            context.fill();

            for (let i = 0; i < CHIP_FACE_STEP_COUNT_2; i++)
            {
                const angle    = i * Math.PI / 6;
                const r0       = right * 0.26;
                const r1       = right * 0.38;
                const distance = 0.16;
                context.beginPath();
                context.moveTo(x + 0.04 * right + Math.cos(angle - distance) * r0, y + Math.sin(angle - distance) * r0);
                context.lineTo(x + 0.04 * right + Math.cos(angle) * r1, y + Math.sin(angle) * r1);
                context.lineTo(x + 0.04 * right + Math.cos(angle + distance) * r0, y + Math.sin(angle + distance) * r0);
                context.fill();
            }
        }
    }
};

export const CHIP_R = 0.11;
export const CHIP_H = 0.03;
// (made quietly: these come after the scenery's luck is drawn, and mustn't change it)
const CHIPS = quietly(() =>
{
    const skin = ({ face, inlay, ink, side }: { face: string; inlay: string; ink: string; side: string }) =>
    {
        const factor = oneSkin({ geo: new CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 20), top: [1, 2], side, width: 96, height: 96, draw: chipFace(face, inlay, ink) });

        return { low: factor, high: { geo: factor.fit(roundSlice({ radius: CHIP_R, height: CHIP_H, second: 0.006, seg: 20 })), mat: factor.mat } };
    };

    return { pink: skin({ face: '#E0567F', inlay: '#FFF4F6', ink: '#8E1F45', side: '#D04A72' }), gold: skin({ face: '#F2C14E', inlay: '#FFF8E2', ink: '#8A5A12', side: '#E0AE3C' }) };
});

export function newChip(gold = false)
{
    const factor = gold ? CHIPS.gold : CHIPS.pink;

    return pooled(looks(mesh({ geo: factor.low.geo, material: factor.low.mat }), factor.low, factor.high));
}

export const kindOf = (model: Object3D) => cargoOf(model).kind;

const roundFillet: Look = { geo: ROUND.fillet, mat: fillet.mat };
const roundBill: Look   = { geo: ROUND.bill, mat: bill.mat };

// Every fillet and banknote, those already lying about too, takes the new look as it's next drawn.
export function dressItems(looks2: { fillet: Look; bill: Look })
{
    Object.assign(fillet, looks2.fillet);
    Object.assign(roundFillet, looks2.fillet);
    Object.assign(bill, looks2.bill);
    Object.assign(roundBill, looks2.bill);
}

export function newFillet()
{
    const mesh2 = looks(mesh({ geo: fillet.geo, material: fillet.mat }), fillet, roundFillet);

    return pooled(labelCargo(mesh2, { kind: 'fish' }));
}

const sack = oneSkin({ geo:    new BoxGeometry(0.3, 0.08, 0.24), top:    [2], side:   '#E6DBC0', width:  64, height: 64, draw:   context =>
{
    context.fillStyle = '#F1E8D2';
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = '#C0392B';
    context.fillRect(0, 26, 64, 12);
    context.fillStyle = '#FFFDF5';
    context.font = 'bold 22px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('米', 32, 33);
} });
const roundSack = quietly(() => sack.fit(rbox({ width: 0.3, height: 0.08, depth: 0.24, radius: 0.032 })));

export function newRice()
{
    const mesh2 = looks(mesh({ geo: sack.geo, material: sack.mat, x: 0, y: 0, z: 0, cast: true }), sack, { geo: roundSack, mat: sack.mat });

    return pooled(labelCargo(mesh2, { kind: 'rice' }));
}

const boxGeo = new BoxGeometry(0.34, 0.08, 0.26);
const lidGeo = new BoxGeometry(0.35, 0.025, 0.27);

const baked = (build: Build): Look => ({ geo: pack(build.pieces), mat: painted });
const BOX   = quietly(() => ({
    tray: baked(boxTray()), lid: baked(boxLid(0xC0392B, 0xF4EBDD, 0xC0392B)), gold: baked(boxLid(0xF2C14E, 0xC0392B, 0xF2C14E)),
}));

export function newBox({ value, premium }: { value: number; premium: boolean })
{
    const mesh2 = mesh({ geo: boxGeo, material: 0x22262B, x: 0, y: 0, z: 0, cast: true });
    looks(mesh2, { geo: boxGeo, mat: mesh2.material as Material }, BOX.tray);
    const lid = mesh({ geo: lidGeo, material: premium ? 0xF2C14E : 0xC0392B, x: 0, y: 0.045, z: 0 });
    mesh2.add(looks(lid, { geo: lidGeo, mat: lid.material as Material }, premium ? BOX.gold : BOX.lid));

    return pooled(labelCargo(mesh2, { kind: 'box', value }));
}

const bowlGeo = new CylinderGeometry(0.17, 0.11, 0.1, 14);
const stewGeo = new CylinderGeometry(0.155, 0.155, 0.01, 14);
const bitGeo  = new BoxGeometry(0.05, 0.03, 0.05);
const capGeo  = new CylinderGeometry(0.03, 0.075, 0.05, 9);

export function newBowl({ mush = false }: { mush?: boolean } = {})
{
    const mesh2 = mesh({ geo: bowlGeo, material: 0xA8322D, x: 0, y: 0, z: 0, cast: true });
    // (the stew a little over the bowl's top, not level with it: two faces at one height flicker)
    mesh2.add(mesh({ geo: stewGeo, material: mush ? 0xA8743E : 0xC98A3E, x: 0, y: 0.056, z: 0 }));

    for (const [x, z, color] of [[-0.05, 0.03, 0x6FAF4F], [0.06, -0.02, 0xF4F1EA], [0.0, -0.07, 0xE59A6B]] as const)
    {
        mesh2.add(mesh({ geo: bitGeo, material: color, x, y: 0.068, z }));
    }

    if (mush)
    {
        mesh2.add(mesh({ geo: capGeo, material: 0x7A5236, x: 0.04, y: 0.075, z: 0.06 }));
    }

    return pooled(labelCargo(mesh2, { kind: 'bowl', mush }));
}

const ballGeo   = new CylinderGeometry(0.1, 0.12, 0.09, 10);
const stemGeo   = new CylinderGeometry(0.035, 0.04, 0.08, 7);
const bigCapGeo = new CylinderGeometry(0.04, 0.13, 0.07, 10);

const noriGeo = quietly(() => new BoxGeometry(0.06, 0.092, 0.02), dice(0x2051));

export function newReadyRice()
{
    const mesh2 = mesh({ geo: ballGeo, material: 0xFFFBEF, x: 0, y: 0, z: 0, cast: true });
    // (each used to make its strip's shape afresh, which drew its name from the luck: drawn still, so the luck's the same)
    MathUtils.generateUUID();
    mesh2.add(mesh({ geo: noriGeo, material: 0x2E3A2E, x: 0, y: 0, z: 0.11 }));

    return pooled(labelCargo(mesh2, { kind: 'rrice' }));
}

export function newCuredFish()
{
    const mesh2 = looks(mesh({ geo: cured.geo, material: cured.mat, x: 0, y: 0, z: 0, cast: true }), cured, { geo: ROUND.cured, mat: cured.mat });

    return pooled(labelCargo(mesh2, { kind: 'cfish' }));
}

export function newMushroom()
{
    const mesh2 = mesh({ geo: stemGeo, material: 0xEDE2CC, x: 0, y: 0, z: 0, cast: true });
    mesh2.add(mesh({ geo: bigCapGeo, material: 0x8C6542, x: 0, y: 0.06, z: 0 }));

    return pooled(labelCargo(mesh2, { kind: 'mush' }));
}

export function newBill(value2: number)
{
    const mesh2 = looks(mesh({ geo: bill.geo, material: bill.mat }), bill, roundBill);
    mesh2.rotation.y = rand(-.15, .15);

    return pooled(labelCargo(mesh2, { kind: 'bill', value: value2 }));
}

export const billValue = (model: Object3D) => valueOf(cargoOf(model));

const plateGeo = new CylinderGeometry(0.2, 0.16, 0.035, 16);
const riceGeo  = new BoxGeometry(0.09, 0.055, 0.15);
const fishGeo  = new BoxGeometry(0.1, 0.025, 0.17);
const SALMON   = 0xFF8A5C;
const TUNA     = 0xD8394B;

const nigiri = (tops: number[]) => bakePainted(tops.flatMap((top2, i) =>
{
    const x = (i - (tops.length - 1) / 2) * 0.11;

    return [{ geo: riceGeo, c: 0xFFFDF5, at: [x, 0.045, 0] }, { geo: fishGeo, c: top2, at: [x, 0.085, 0] }];
}));
const NIGIRI = { plain: nigiri([SALMON, SALMON]), premium: nigiri([TUNA, SALMON, TUNA]) };

const PLATE = quietly(() => ({
    plain:         baked(roundPlate(0xF4F7FA, 0x2C4A6B)), premium:       baked(roundPlate(0xF2C14E, 0xB8862A)),
    nigiri:        baked(roundNigiri([SALMON, SALMON])), premiumNigiri: baked(roundNigiri([TUNA, SALMON, TUNA])),
}));

export function newPlate({ value, premium }: { value: number; premium: boolean })
{
    const point = mesh({ geo: plateGeo, material: premium ? 0xF2C14E : 0xF4F7FA, x: 0, y: 0, z: 0, cast: true });
    looks(point, { geo: plateGeo, mat: point.material as Material }, premium ? PLATE.premium : PLATE.plain);
    const mesh2 = mesh({ geo: premium ? NIGIRI.premium : NIGIRI.plain, material: painted });
    point.add(looks(mesh2, { geo: mesh2.geometry, mat: painted }, premium ? PLATE.premiumNigiri : PLATE.nigiri));

    return pooled(labelCargo(point, { kind: 'plate', value }));
}

// A model for any goods there are.
export function newGoods(cargo: CargoData)
{
    const { restaurant: { premium } } = simulation;
    const value                       = valueOf(cargo);

    switch (cargo.kind)
    {
        case 'fish':
            return newFillet();
        case 'rice':
            return newRice();
        case 'rrice':
            return newReadyRice();
        case 'cfish':
            return newCuredFish();
        case 'mush':
            return newMushroom();
        case 'bowl':
            return newBowl({ mush: cargo.mush });
        case 'box':
            return newBox({ value, premium });
        case 'plate':
            return newPlate({ value, premium });
        case 'bill':
            return newBill(value);
    }
}
