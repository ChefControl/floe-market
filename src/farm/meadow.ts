import { groundPaint } from '../ground/paint';
import type { Finished, Solid } from '../models';
import { PAL } from '../season';

const HEIGHT = `
    above = (modelMatrix * vec4(transformed, 1.0)).y;
    #include <project_vertex>`;

// It fades out at the foot, where the hill meets the ground without a step, and is fainter on snow, which it would make look dirty.
const SHADED = `
    float strength = smoothstep(0.0, 1.2, above) * mix(0.6, 0.2, snowed);
    diffuseColor.rgb *= mix(vec3(1.0), texture2D(shades, vMapUv).rgb, strength);
    #include <alphamap_fragment>`;

// The lawn's own grass and snow, darkened by the hill's grey picture where the hill bends.
export function meadow(hill: Solid)
{
    const paint  = groundPaint(PAL.lawn);
    const shades = (hill.material as Finished).map;

    if (!paint.map || !shades)
    {
        return paint;
    }

    const lawn = paint.onBeforeCompile.bind(paint);

    paint.onBeforeCompile = (shader, renderer) =>
    {
        lawn(shader, renderer);
        shader.uniforms.shades = { value: shades };
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying float above;')
            .replace('#include <project_vertex>', HEIGHT);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform sampler2D shades;\nvarying float above;')
            .replace('#include <alphamap_fragment>', SHADED);
    };

    paint.customProgramCacheKey = () => 'meadow';

    return paint;
}
