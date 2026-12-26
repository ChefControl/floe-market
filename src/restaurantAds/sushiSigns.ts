import { Group, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { glowMats } from '../hall';
import { quietly } from '../kit';
import { HALL_BOX } from '../layout';
import { type Ad, spot } from '../marketAds';
import { copyOf, type Finished, meshesOf, partOf } from '../models';
import { inFrontOf, still } from '../models/places';
import { CAM_YAW, canvasTex, write } from '../render';

const HUNG_AT  = 3.66;
const PLACES   = [-8.0, -5.4, 5.4, 8.0];
const DAY_GLOW = 0.12;
// Any brighter and the ribs drown in it at dusk.
const PAPER_GLOW = 0x909090;
const WORD       = { width: 0.34, height: 0.42, pixels: 128 };

export function lanternSigns(): Ad
{
    const group = spot({ x: 0, y: 0, z: HALL_BOX.z1 + 1.0, height: 0 });
    const signs = quietly(() => hungSigns(group));

    return { g:   group, upd: (_dt, time) => signs.forEach((sign, i) =>
    {
        sign.rotation.z = Math.sin(time * 1.3 + i) * 0.05;
    }) };
}

function hungSigns(group: Group)
{
    const sign = sushiSign();

    return PLACES.map(x =>
    {
        const hook  = new Group();
        const swing = sign.clone();
        hook.position.set(x, HUNG_AT, 0);
        hook.rotation.y = CAM_YAW;
        hook.add(swing);
        group.add(hook);

        return swing;
    });
}

function sushiSign()
{
    const model = copyOf('hangingSushiSign');
    const panel = partOf(model, 'panel');
    const word  = inFrontOf(panel, sushiWord());
    const paper = glowingPaper(partOf(model, 'paper'), panel);
    const sign  = still([model]);
    sign.add(paper, word);

    return sign;
}

// The paper and the small board on it, which light up at dusk with the hall's lanterns.
function glowingPaper(...parts: Object3D[])
{
    const [{ material: { map } }] = meshesOf(parts[0]) as Mesh<PlaneGeometry, Finished>[];
    const glowing                 = new MeshLambertMaterial({ map, emissive: PAPER_GLOW, emissiveMap: map, emissiveIntensity: DAY_GLOW });
    glowMats.push(glowing);

    for (const mesh of parts.flatMap(meshesOf))
    {
        mesh.material = glowing;
    }

    const paper = still(parts);

    for (const mesh of meshesOf(paper))
    {
        mesh.castShadow = false;
    }

    return paper;
}

function sushiWord()
{
    const { width, height, pixels } = WORD;
    const { tex }                   = canvasTex(pixels, Math.round(pixels * height / width), (context, wide, high) =>
    {
        write({ context, text: '鮨', x: wide / 2, y: high / 2 + 4, size: wide * 0.84, color: '#1B2430', font: 'serif' });
    });

    return new Mesh(new PlaneGeometry(width, height), new MeshLambertMaterial({ map: tex, transparent: true }));
}
