import { Color, type MeshLambertMaterial } from 'three';
import { pictureOf } from './models';
import { amount, onBlend, seasonal, SNOWY, type Swatch, winterLight } from './season';

const SNOW_HOLLOW  = 0xD8E6EE;
const GRASS_HOLLOW = 0xDBE4CF;

const PLACE = `#include <begin_vertex>
    groundAt = (modelMatrix * vec4(transformed, 1.0)).xz;`;

// The season's colour fades from winter's to a green, so what's left of it without winter's share is the green's.
const PAINT = `
    float drift = texture2D(drifts, groundAt / 37.0).r;
    vec3 grass  = texture2D(map, groundAt / 11.0).rgb / 0.9 * hollow(grassHollow, drift);
    vec3 snow   = texture2D(snowField, groundAt / 11.0).rgb * hollow(snowHollow, drift) * winterLight;
    diffuseColor.rgb = grass * (diffuse - winter * snowed) + snow * snowed;
`;

const UNIFORMS = `#include <common>
    uniform sampler2D drifts;
    uniform sampler2D snowField;
    uniform vec3 grassHollow;
    uniform vec3 snowHollow;
    uniform vec3 winterLight;
    uniform vec3 winter;
    uniform float snowed;
    varying vec2 groundAt;

    // Darker in the hollows and lighter between them, the same on average.
    vec3 hollow(vec3 tint, float drift)
    {
        return mix(vec3(1.0), tint, drift) / (0.5 + dot(tint, vec3(1.0 / 6.0)));
    }`;

// Snow in winter and grass in the season's colour, laid by where it lies in the world, so that pieces meet without a step.
export function groundPaint(swatch: Swatch): MeshLambertMaterial
{
    const material  = seasonal(swatch);
    const drifts    = pictureOf('drifts');
    const snowField = pictureOf('snowField');
    material.map = pictureOf('grassField');

    if (!material.map || !drifts || !snowField)
    {
        material.map = null;

        return material;
    }

    const snowed   = { value: 0 };
    const uniforms = {
        snowed,
        drifts:      { value: drifts },
        snowField:   { value: snowField },
        grassHollow: { value: new Color(GRASS_HOLLOW) },
        snowHollow:  { value: new Color(SNOW_HOLLOW) },
        winterLight: { value: winterLight },
        winter:      { value: new Color(swatch[0]) },
    };

    const melt = () =>
    {
        snowed.value = amount(SNOWY);
    };

    melt();
    onBlend(melt);

    material.onBeforeCompile = shader =>
    {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec2 groundAt;')
            .replace('#include <begin_vertex>', PLACE);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', UNIFORMS)
            .replace('#include <map_fragment>', PAINT);
    };

    material.customProgramCacheKey = () => 'groundPaint';

    return material;
}
