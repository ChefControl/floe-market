import { Box3, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, Vector3, WebGLRenderTarget } from 'three';
import type { Kind } from './creatures';
import { apart, dice } from './kit';
import { isMissing } from './models';
import { renderer } from './render';
import { CHAMP_BELT, LOCAL_BELTS, pose, RikishiModel } from './rikishi';

export type Who = 'champ' | 'local' | Kind;

const SIZE = 192;

const ROOM = 1.05;
const LIFT = 0.04;

const FACE: Partial<Record<Who, [number, number]>> = { shark: [0, 0.8], puffer: [0.25, 0.95] };

const pics                                                                                               = new Map<Who, string | null>();
let kit: { scene: Scene; cam: PerspectiveCamera; model: RikishiModel; target: WebGLRenderTarget } | null = null;
const at                                                                                                 = new Vector3();
const fwd                                                                                                = new Vector3();
const size                                                                                               = new Vector3();
const box                                                                                                = new Box3();

const able = () => typeof (renderer as { readRenderTargetPixels?: unknown }).readRenderTargetPixels === 'function';

function setUp()
{
    return apart(() =>
    {
        const scene = new Scene();
        // a warm key from up front and to his right, the cellar's lamps; a cool fill from below
        scene.add(new HemisphereLight(0xFFF4E6, 0x50586A, 0.62 * Math.PI));
        const key = new DirectionalLight(0xFFF1DC, 0.5 * Math.PI);
        key.position.set(-1.5, 2.5, 3);
        scene.add(key);
        const model = new RikishiModel(CHAMP_BELT, 170, 'head');
        scene.add(model);
        const cam    = new PerspectiveCamera(30, 1, 0.05, 20);
        const target = new WebGLRenderTarget(SIZE, SIZE, { samples: 4 });

        return { scene, cam, model, target };
    }, dice(0xFACE5));
}

function draw(who: Who): string | null
{
    kit ??= setUp();
    const { scene, cam, model, target } = kit;
    apart(() =>
    {
        if (who === 'champ')
        {
            model.dress(CHAMP_BELT, 170, 'head');
        }
        else if (who === 'local')
        {
            model.dress(LOCAL_BELTS[0], 140);
        }
        else
        {
            model.dressAs(who);
        }
    }, dice(0xFACE5 + who.length));
    model.apply(pose(), 0);
    scene.updateMatrixWorld(true);

    placeBox();

    cam.lookAt(at);
    cam.updateProjectionMatrix();
    // (cleared to nothing, so the face sits on whatever colour the UI gives it)
    const was     = renderer.getRenderTarget();
    const alpha   = renderer.getClearAlpha();
    const shadows = renderer.shadowMap.enabled;
    renderer.setRenderTarget(target);

    return finishCanvas();

    function placeBox()
    {
        model.headBox(box);
        const [lo, hi] = FACE[who] ?? [0, 1];
        const y0       = box.min.y;
        const height2  = box.max.y - y0;
        box.min.y = y0 + height2 * lo;
        box.max.y = y0 + height2 * hi;
        box.getCenter(at);
        box.getSize(size);
        model.getWorldDirection(fwd);
        const tall = Math.max(size.y, Math.min(size.x, size.y * 1.4)) * ROOM;
        const far  = tall / 2 / Math.tan((cam.fov / 2) * Math.PI / 180) + size.z / 2;
        at.y += tall * LIFT;
        cam.position.copy(at).addScaledVector(fwd, far);
    }

    function finishCanvas()
    {
        renderer.setClearAlpha(0);
        renderer.shadowMap.enabled = false;
        renderer.clear();
        renderer.render(scene, cam);
        const px = new Uint8Array(SIZE * SIZE * 4);
        renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, px);
        renderer.setRenderTarget(was);
        renderer.setClearAlpha(alpha);
        renderer.shadowMap.enabled = shadows;
        // (read bottom row first: turned the right way up)
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SIZE;
        const context = canvas.getContext('2d');

        if (!context)
        {
            return null;
        }

        const img = context.createImageData(SIZE, SIZE);
        const row = SIZE * 4;

        for (let y = 0; y < SIZE; y++)
        {
            img.data.set(px.subarray((SIZE - 1 - y) * row, (SIZE - y) * row), y * row);
        }

        context.putImageData(img, 0, 0);

        return canvas.toDataURL('image/png');
    }
}

export function portrait(who: Who): string | null
{
    if (pics.has(who))
    {
        return pics.get(who)!;
    }

    let pic: string | null = null;

    if (able() && !isMissing('sumoWrestler'))
    {
        try
        {
            pic = draw(who);
        }
        catch
        {
            pic = null;
        }
    }

    pics.set(who, pic);

    return pic;
}

export function showFace(el: HTMLElement, who: Who, emoji: string)
{
    if (el.dataset.who === who)
    {
        return;
    }

    el.dataset.who = who;
    const pic = portrait(who);
    el.style.backgroundImage = pic ? `url("${pic}")` : '';
    el.textContent = pic ? '' : emoji;
}
