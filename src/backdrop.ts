import { BackSide, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, RepeatWrapping, SphereGeometry } from 'three';
import { addHills, addMountains } from './backdrop/land';
import { addBergs, addBoats } from './backdrop/sea';
import { addClouds, addGulls } from './backdrop/sky';
import { addFarWoods } from './backdrop/woods';
import { highBuilt, isPotato, onQuality } from './graphics';
import { apart, dice } from './kit';
import { backdrop, PARKED, smooth } from './landscape';
import { canvasTex, scene } from './render';

const RIPPLE_COUNT = 46;

export { backdrop, roadOn } from './landscape';

// What each of these makes hangs on the ones before it: they share a row of dice.
apart(() =>
{
    addDome();
    addHills();
    addFarWoods();
    addMountains();
    addBoats();
    addBergs();

    if (highBuilt)
    {
        addClouds();
    }

    addGulls();
    lean();
    onQuality(lean);
    hangUp();
}, dice(0xBAC4D));

function addDome()
{
    const tmp           = new Color();
    const right         = 150;
    const geo           = new SphereGeometry(right, 24, 9, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const at            = geo.attributes.position;
    const col: number[] = [];
    const zenith        = new Color(0.66, 0.83, 1);
    const white         = new Color(1, 1, 1);

    for (let i = 0; i < at.count; i++)
    {
        tmp.copy(white).lerp(zenith, smooth(0.03, 0.8, at.getY(i) / right));
        col.push(tmp.r, tmp.g, tmp.b);
    }

    geo.setAttribute('color', new Float32BufferAttribute(col, 3));
    const mat  = new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthTest: false, depthWrite: false });
    const dome = new Mesh(geo, mat);
    dome.renderOrder = -1000;
    dome.frustumCulled = false;

    dome.position.y = PARKED;

    dome.onBeforeRender = (_r, sc, cam) =>
    {
        if (sc.background instanceof Color)
        {
            mat.color.copy(sc.background);
        }

        dome.matrixWorld.makeTranslation(cam.position.x, cam.position.y, cam.position.z);
    };

    backdrop.sky.add(dome);
}

function lean()
{
    backdrop.pines.visible = backdrop.clouds.visible = !isPotato();
}

function hangUp()
{
    const all = new Group();
    all.name = 'backdrop';
    all.add(...Object.values(backdrop));
    // (and never in a ray's way: the wardrobe's camera looks for what's between it and the player, customize.ts)
    all.traverse(object =>
    {
        if (object instanceof Mesh)
        {
            object.castShadow = false;
            object.receiveShadow = false;

            object.raycast = () =>
            {};

            object.matrixAutoUpdate = false;
            object.updateMatrix();
        }
    });
    scene.add(all);
}

export const RIPPLE_TILE = 18;

export const seaRipples = apart(() =>
{
    const roll  = dice(0x51AEA);
    const angle = canvasTex(256, 256, (context, width, height) =>
    {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, width, height);

        for (let i = 0; i < RIPPLE_COUNT; i++)
        {
            const x     = roll() * width;
            const y     = roll() * height;
            const len   = 26 + roll() * 60;
            const thick = 1.2 + roll() * 2.2;
            context.fillStyle = `rgba(8,44,74,${0.07 + roll() * 0.1})`;

            // (drawn again across the edges it runs over, so the tile meets itself)
            for (const dx of [-width, 0, width])
            {
                for (const dy of [-height, 0, height])
                {
                    context.beginPath();
                    context.ellipse(x + dx, y + dy, len, thick, 0, 0, Math.PI * 2);
                    context.fill();
                }
            }
        }
    });
    angle.tex.wrapS = angle.tex.wrapT = RepeatWrapping;

    return angle.tex;
}, dice(0x51AEB));
