import { Color, type MeshLambertMaterial } from 'three';
import { isHigh, onQuality } from '../graphics';
import { pictureOf } from '../models';
import { sunOff } from '../render';
import { amount, onBlend, seasonal, SNOWY, sunWarmth, type Swatch, winterLight } from '../season';
import { STALL_LIGHT, STALL_UNIFORMS } from '../shine/stallLight';
import { THAW, WARM_UNIFORMS } from './warmPlaces';

const SNOW         = 0xF3F8FB;
const SNOW_SHADE   = 0x9CC8F4;
const GRASS_HOLLOW = 0xCDDEC8;
const THAWED       = 0x757A4C;

const LEAN = `#include <beginnormal_vertex>
    vec3 up = normalize(mat3(modelMatrix) * objectNormal);
    slant   = up.xz / max(up.y, 0.2);`;

const PLACE = `#include <begin_vertex>
    groundAt = (modelMatrix * vec4(transformed, 1.0)).xz;`;

// The picture shades what leans, in blue, so the light falls on all of it as on flat ground. That also hides where a drift ends.
const LIT_FLAT = `transformedNormal = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    #include <normal_vertex>`;

// A shadow on snow is blue, not grey.
const IN_SHADOW = `
    #if NUM_DIR_LIGHTS > 0
        float inSun    = directionalLights[0].color.g * max(dot(normal, directionalLights[0].direction), 0.0) * RECIPROCAL_PI * diffuseColor.g;
        float shadowed = 1.0 - clamp(reflectedLight.directDiffuse.g / max(inSun, 0.001), 0.0, 1.0);
        outgoingLight *= mix(vec3(1.0), vec3(0.82, 0.98, 1.18), shadowed * snowed);
    #endif

    // Beside a lamp the snow keeps its colours, and so its shape, instead of running past white.
    float brightest = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));

    if (snowed > 0.0 && brightest > 0.9)
    {
        float held = 1.0 - 0.1 * exp((0.9 - brightest) / 0.1);
        outgoingLight *= mix(1.0, held / brightest, snowed);
    }
    #include <opaque_fragment>`;

// The season's colour fades from winter's to a green, so what's left of it without winter's share is the green's.
const PAINT = `
    vec3 broad = texture2D(swells, groundAt / 43.0).rgb * 2.0 - 1.0;
    vec3 lie   = lieOfTheLand(broad);
    diffuseColor.rgb = snowLight(lie) * winterLight * snowed;

    if (snowed < 1.0)
    {
        diffuseColor.rgb += texture2D(map, groundAt / 11.0).rgb / 0.9 * grassLight(lie, broad.z) * (diffuse - winter * snowed);
    }

    if (snowed * warmth > 0.0)
    {
        float bare = thaw(groundAt, lie.z * 0.5) * snowed;
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, groundAt / 11.0).rgb / 0.9 * thawed, bare);
    }

    diffuseColor.rgb *= stallLight(groundAt, snowed);
`;

const UNIFORMS = `#include <common>
    uniform sampler2D swells;
    uniform sampler2D grains;
    uniform vec3 snowColour;
    uniform vec3 snowShade;
    uniform vec3 grassHollow;
    uniform vec3 winterLight;
    uniform vec3 winter;
    uniform vec3 sunFrom;
    uniform float sunWarmth;
    uniform float snowed;
    varying vec2 groundAt;
    varying vec2 slant;
    ${STALL_LIGHT}
    ${THAW}
    uniform vec3 thawed;
    float farOut()
    {
        return smoothstep(34.0, 48.0, distance(groundAt, vec2(0.0, 8.0)));
    }

    // How steeply it falls to +x and +z, and how high it lies: broad drifts, and on snow also smaller ones, lumps and dents.
    // Far out it's flat, so that no line shows where the hills begin.
    vec3 lieOfTheLand(vec3 broad)
    {
        vec3 lie = broad * 0.70;

        if (snowed > 0.0)
        {
            vec3 small = texture2D(swells, groundAt / 16.7 + 0.37).rgb * 2.0 - 1.0;
            vec3 grain = texture2D(grains, groundAt / 7.3).rgb * 2.0 - 1.0;
            lie       += (small * 0.80 + grain * 0.30) * snowed;
        }

        return lie * (1.0 - farOut()) + vec3(slant * 0.6, 0.0);
    }

    // Above 0 where it leans to the sun, and below 0 where it leans away.
    float sunward(vec3 lie)
    {
        return dot(lie.xy, normalize(sunFrom).xz) * 1.9;
    }

    #ifdef GLINTS
    // A few grains that catch the light, each from its own side.
    float glint()
    {
        vec2 grain  = groundAt * 24.0;
        float luck  = fract(sin(dot(floor(grain), vec2(127.1, 311.7))) * 43758.5453);
        float turn  = sin(luck * 900.0 + dot(cameraPosition.xz - groundAt, vec2(1.3, 0.9)));
        float speck = 1.0 - smoothstep(0.1, 0.5, distance(fract(grain), vec2(0.5)));

        return step(0.988, luck) * speck * smoothstep(0.55, 1.0, turn);
    }
    #endif

    vec3 snowLight(vec3 lie)
    {
        float lit   = sunward(lie);
        // Peach in the evening, when the sun's low and warm.
        vec3 sunGlow = sunWarmth * vec3(0.2, 0.0, -0.22);
        float shade = clamp(-lit - 0.03, 0.0, 1.0) + clamp(-lie.z * 0.12, 0.0, 0.35);
        vec3 snow   = mix(snowColour, snowShade, min(shade, 1.0)) + clamp(lit, 0.0, 1.0) * (vec3(0.06, 0.045, 0.02) + sunGlow);
        #ifdef GLINTS
        snow += glint() * 0.4;
        #endif

        return snow;
    }

    // A few broad, darker patches, where it lies low.
    vec3 grassLight(vec3 lie, float high)
    {
        float low = mix(1.0 - smoothstep(-0.4, 0.24, high), 0.4, farOut());

        return mix(vec3(1.05), grassHollow, low) * (1.0 + clamp(sunward(lie), -0.6, 0.6) * vec3(0.12, 0.1, 0.1));
    }`;

// Snow in winter and grass in the season's colour, laid by where it lies in the world, so that pieces meet without a step.
export function groundPaint(swatch: Swatch): MeshLambertMaterial
{
    const material = seasonal(swatch);
    const swells   = pictureOf('snowRidge');
    const grains   = pictureOf('snowGrain');
    material.map = pictureOf('grassField');

    if (!material.map || !swells || !grains)
    {
        material.map = null;

        return material;
    }

    const snowed   = { value: 0 };
    const uniforms = {
        snowed,
        swells:      { value: swells },
        grains:      { value: grains },
        snowColour:  { value: new Color(SNOW) },
        snowShade:   { value: new Color(SNOW_SHADE) },
        grassHollow: { value: new Color(GRASS_HOLLOW) },
        winterLight: { value: winterLight },
        thawed:      { value: new Color(THAWED) },
        winter:      { value: new Color(swatch[0]) },
        sunFrom:     { value: sunOff },
        sunWarmth,
        ...STALL_UNIFORMS,
        ...WARM_UNIFORMS,
    };

    const melt = () =>
    {
        snowed.value = amount(SNOWY);
    };

    melt();
    onBlend(melt);

    const fit = () =>
    {
        material.defines = isHigh() ? { GLINTS: '' } : {};
        material.needsUpdate = true;
    };

    fit();
    onQuality(fit);

    material.onBeforeCompile = shader =>
    {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec2 groundAt;\nvarying vec2 slant;')
            .replace('#include <beginnormal_vertex>', LEAN)
            .replace('#include <normal_vertex>', LIT_FLAT)
            .replace('#include <begin_vertex>', PLACE);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', UNIFORMS)
            .replace('#include <map_fragment>', PAINT)
            .replace('#include <opaque_fragment>', IN_SHADOW);
    };

    material.customProgramCacheKey = () => 'groundPaint';

    return material;
}
