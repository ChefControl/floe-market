import { type Color, type MeshLambertMaterial, MeshPhongMaterial } from 'three';

// The farm's waters, and what each shines with by day. In the dead of night the moon would turn them white, and they'd light up by themselves.
const waters: { material: Water; specular?: Color; emissive: Color }[] = [];
const AT_NIGHT                                                         = 0.06;

type Water = MeshLambertMaterial | MeshPhongMaterial;

export function darkAtNight<Kind extends Water>(material: Kind)
{
    waters.push({ material, specular: material instanceof MeshPhongMaterial ? material.specular.clone() : undefined, emissive: material.emissive.clone() });

    return material;
}

export function nightOnWater(night: number)
{
    const shine = 1 - night * (1 - AT_NIGHT);

    for (const { material, specular, emissive } of waters)
    {
        material.emissive.copy(emissive).multiplyScalar(shine);

        if (specular && material instanceof MeshPhongMaterial)
        {
            material.specular.copy(specular).multiplyScalar(shine);
        }
    }
}
