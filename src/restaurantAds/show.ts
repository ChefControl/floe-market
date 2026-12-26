import { type Group, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { quietly } from '../kit';
import { type Ad, Floaters, NOW_THRESHOLD, picture, spot } from '../marketAds';
import { copyOf, meshesOf, partOf, without } from '../models';
import { inFrontOf, placed, standing, still } from '../models/places';
import { CAM_YAW, type CanvasTex, write } from '../render';
import { FY } from '../util';

const LIGHT_AT = { x: -0.75, y: 0, z: -0.5 };
const DARK_RED = 0x5A1A16;

// The heading from (x, z) to the chefs at work.
const filming = (x: number, z: number) => Math.atan2(2.4 - x, 9.0 - z);

export function ringLight(): Ad
{
    const group = spot({ x: 8.9, y: FY, z: 10.4, height: filming(8.9, 10.4) });
    group.add(standing('ringLightStand'));
    const hearts = new Floaters({ group, x: 0, y: 1.85, z: 0, icon: '💗', every: 0.45 });

    return { g: group, upd: dt => hearts.update(dt) };
}

export function cookingShow(): Ad
{
    const group     = spot({ x: 6.7, y: FY, z: 4.3, height: filming(6.7, 4.3) });
    const camera    = quietly(() => addCamera(group));
    const turnOnAir = quietly(() => addLight(group));
    let lit         = true;

    return {
        g:   group, upd: (_dt, time) =>
        {
            const now = time % 1.2 < NOW_THRESHOLD;

            if (now !== lit)
            {
                lit = now;
                camera.turnTally(now);
                turnOnAir(now);
            }

            camera.head.rotation.y = Math.sin(time * 0.5) * 0.12;
        },
    };
}

function addCamera(group: Group)
{
    const model = copyOf('tvCameraTripod');
    const head  = partOf(model, 'head');
    const tally = partOf(model, 'tally');
    head.attach(tally);
    head.removeFromParent();
    group.add(still([model]), head);

    return { head, turnTally: tallySwitch(tally) };
}

function tallySwitch(tally: Object3D)
{
    const off    = new MeshBasicMaterial({ color: DARK_RED });
    const lights = meshesOf(tally).map(mesh => ({ mesh, on: mesh.material }));

    return (isLit: boolean) =>
    {
        for (const { mesh, on } of lights)
        {
            mesh.material = isLit ? on : off;
        }
    };
}

function addLight(group: Group)
{
    const model                   = copyOf('studioLightOnAir');
    const { m: words, t: canvas } = picture({ width: 0.5, height: 0.18, px: 256, draw: context => drawOnAir(context, { isLit: true }), lit: true });
    const sign                    = signOf(model, words);
    group.add(still([placed(model, LIGHT_AT)]), sign);
    sign.position.add(model.position);
    sign.rotation.y = CAM_YAW - group.rotation.y;

    return (isLit: boolean) => redraw(canvas, isLit);
}

function signOf(model: Object3D, words: Mesh)
{
    const sign = partOf(model, 'sign');
    inFrontOf(partOf(model, 'screen'), words);
    without(model, 'screen');
    model.add(words);
    sign.attach(words);
    sign.removeFromParent();

    return sign;
}

function redraw({ ctx, tex }: CanvasTex, isLit: boolean)
{
    drawOnAir(ctx, { isLit });
    tex.needsUpdate = true;
}

function drawOnAir(context: CanvasRenderingContext2D, { isLit }: { isLit: boolean })
{
    const { width, height } = context.canvas;
    context.fillStyle = isLit ? '#E0392B' : '#4A1A16';
    context.fillRect(0, 0, width, height);
    write({ context, text: 'ON AIR', x: width / 2, y: height / 2 + 4, size: 60, color: isLit ? '#FFFFFF' : '#8A5A50' });
}
