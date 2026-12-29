import { type Material, MeshPhongMaterial, type Object3D, type Texture } from 'three';
import { type Finished, meshesOf, pictureOf } from '../models';
import { blendK, onBlend, onSeason, season } from '../season';

const OTHER_SEASONS = ['spring', 'summer', 'fall'];

const TWO_PICTURES = `
#ifdef USE_MAP
    diffuseColor *= mix(texture2D(pictureBefore, vMapUv), texture2D(map, vMapUv), seasonTurned);
#endif
`;

// A picture for each season, fading from one to the next. `material` wears winter's, and the others are called <name>-spring and so on.
export function followSeasons(material: Finished, name: string)
{
    if (!material.map)
    {
        return material;
    }

    const winter   = material.map;
    const pictures = [winter, ...OTHER_SEASONS.map(other => pictureOf(`${name}-${other}`) ?? winter)];
    const before   = { value: pictures[season.from] };
    const turned   = { value: 1 };

    fadeBetween(material, before, turned);

    const turn = () =>
    {
        turned.value = blendK();
    };

    const change = () =>
    {
        before.value = pictures[season.from];
        material.map = pictures[season.i];
        turn();
    };

    change();
    onSeason(change);
    onBlend(turn);

    return material;
}

function fadeBetween(material: Finished, pictureBefore: { value: Texture }, seasonTurned: { value: number })
{
    material.onBeforeCompile = shader =>
    {
        Object.assign(shader.uniforms, { pictureBefore, seasonTurned });
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform sampler2D pictureBefore;\nuniform float seasonTurned;')
            .replace('#include <map_fragment>', TWO_PICTURES);
    };

    material.customProgramCacheKey = () => 'followSeasons';
}

// A copy that keeps `share` of its shine, for something flat under a strong lamp, which would turn white all over.
export function lessShiny(material: Finished, share: number)
{
    const copy = material.clone();

    if (copy instanceof MeshPhongMaterial)
    {
        copy.specular.multiplyScalar(share);
    }

    return copy;
}

// Every material that fades with a building, and how solid each is when it's all there.
export interface Fading { mats: Material[]; base: number[] }

// Gives this copy see-through materials of its own, so that fading it leaves the other copies alone.
export function seeThrough(model: Object3D, { mats, base }: Fading)
{
    const own = new Map<Material, Material>();

    for (const mesh of meshesOf(model))
    {
        const from = mesh.material;
        const copy = own.get(from) ?? from.clone();

        if (!own.has(from))
        {
            own.set(from, copy);
            copy.transparent = true;
            mats.push(copy);
            base.push(copy.opacity);
        }

        mesh.material = copy;
    }

    return model;
}
