import { type Material, MeshDepthMaterial, type MeshLambertMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { tintGlow } from '../models/glow';
import { stayAsSoftAs } from '../models/underground';

// A corner's `hinge` is the limb it's on (0 is the body), how high that limb hangs, and the mood it's a face for (0 is none). `limbs` is how far each of the fan's four is swung.
const TURN = `
#include <common>
attribute vec3 hinge;
attribute vec4 limbs;
attribute float mood;

vec3 swung( vec3 at )
{
    float angle = dot( limbs, vec4( equal( vec4( hinge.x ), vec4( 1.0, 2.0, 3.0, 4.0 ) ) ) );
    float s     = sin( angle );
    float c     = cos( angle );

    return vec3( at.x, at.y * c - at.z * s, at.y * s + at.z * c );
}
`;

const TURN_NORMAL = `
#include <beginnormal_vertex>
objectNormal = swung( objectNormal );
`;

const TURN_CORNER = `
#include <begin_vertex>
vec3 hangsFrom = vec3( 0.0, hinge.y, 0.0 );
transformed = swung( transformed - hangsFrom ) + hangsFrom;
transformed *= hinge.z == 0.0 || hinge.z == mood ? 1.0 : 0.0;
`;

// A corner's alpha says whether it's in the fan's own colour.
const COLOUR = `
vColor = vec4( color.rgb, 1.0 );
#ifdef USE_INSTANCING_COLOR
    vColor.rgb = mix( color.rgb, instanceColor.rgb, color.a );
#endif
`;

export function fanPaint(cloth: Material)
{
    const paint = cloth.clone() as MeshLambertMaterial;
    paint.vertexColors = true;

    paint.onBeforeCompile = shader =>
    {
        turnLimbs(shader);
        shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', COLOUR);
        tintGlow(shader);
        stayAsSoftAs(cloth, shader);
    };

    paint.customProgramCacheKey = () => `fan ${cloth.customProgramCacheKey()}`;

    return paint;
}

export function fanShadow()
{
    const shadow = new MeshDepthMaterial();
    shadow.onBeforeCompile = turnLimbs;
    shadow.customProgramCacheKey = () => 'fanShadow';

    return shadow;
}

function turnLimbs(shader: WebGLProgramParametersWithUniforms)
{
    shader.vertexShader = shader.vertexShader
        .replace('#include <common>', TURN)
        .replace('#include <beginnormal_vertex>', TURN_NORMAL)
        .replace('#include <begin_vertex>', TURN_CORNER);
}
