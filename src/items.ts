import { type BufferGeometry, CylinderGeometry, type Mesh, MeshLambertMaterial, Object3D } from 'three';
import { cargoOf, labelCargo } from './cargo';
import { itemLooks } from './dock/fishing';
import { isHigh, onQuality } from './graphics';
import { FOOD, type Look } from './items/food';
import { roundSlice } from './items/roundSlice';
import { quietly } from './kit';
import { pooled } from './pooled';
import { canvasTex, type Draw, G, mesh, scene } from './render';
import { rand } from './util';
import type { CargoData } from './ecs/goods';
import { valueOf } from './ecs/money';
import { simulation } from './simulation';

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

const cured = oneSkin({ geo: asFillet(G.fillet), top: [1, 2], side: '#7A4626', width: 128, height: 128, draw: filletFace({ flesh: '#AE6A3E', deep: '#8A4E2C', line: 'rgba(242,214,178,.7)', skin: '#2B2622', sheen: '#8A7A6A' }) });

const ROUND = quietly(() => ({
    cured: cured.fit(asFillet(roundSlice({ radius: 0.19, height: 0.08, second: 0.022 }))),
}));

export const CHIP_H = 0.03;

export const newChip = (gold = false) => pooled(mesh({ geo: FOOD.pinkChip.geo, material: gold ? FOOD.goldChip.mat : FOOD.pinkChip.mat }));

export const kindOf = (model: Object3D) => cargoOf(model).kind;

const { fillet, bill } = quietly(itemLooks);

export function newFillet()
{
    return pooled(labelCargo(mesh({ geo: fillet.geo, material: fillet.mat }), { kind: 'fish' }));
}

const shown = ({ geo, mat }: Look) => mesh({ geo, material: mat, cast: true });

export function newRice()
{
    return pooled(labelCargo(looks(shown(FOOD.sack), FOOD.plainSack, FOOD.sack), { kind: 'rice' }));
}

export function newBox({ value, premium }: { value: number; premium: boolean })
{
    return pooled(labelCargo(shown(premium ? FOOD.goldBox : FOOD.box), { kind: 'box', value }));
}

export const newBowl = ({ mush = false }: { mush?: boolean } = {}) => pooled(labelCargo(shown(mush ? FOOD.mushBowl : FOOD.fishBowl), { kind: 'bowl', mush }));

const stemGeo   = new CylinderGeometry(0.035, 0.04, 0.08, 7);
const bigCapGeo = new CylinderGeometry(0.04, 0.13, 0.07, 10);

export const newReadyRice = () => pooled(labelCargo(shown(FOOD.riceBall), { kind: 'rrice' }));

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
    const mesh2 = mesh({ geo: bill.geo, material: bill.mat });
    mesh2.rotation.y = rand(-.15, .15);

    return pooled(labelCargo(mesh2, { kind: 'bill', value: value2 }));
}

export const billValue = (model: Object3D) => valueOf(cargoOf(model));

// The sushi is the plate's child, so it can be eaten off it.
export function newPlate({ value, premium }: { value: number; premium: boolean })
{
    const plate        = shown(premium ? FOOD.goldPlate : FOOD.plate);
    const { geo, mat } = premium ? FOOD.fineSushi : FOOD.sushi;
    plate.add(mesh({ geo, material: mat }));

    return pooled(labelCargo(plate, { kind: 'plate', value }));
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
