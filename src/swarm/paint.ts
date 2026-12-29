import { type Material, MeshDepthMaterial, type MeshLambertMaterial, type WebGLProgramParametersWithUniforms } from 'three';

// A corner's `hinge` is the limb it's on (0 is the body) and how high that limb hangs. `limbs` is how far each of the fan's four is swung.
const TURN = `
#include <common>
attribute vec2 hinge;
attribute vec4 limbs;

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
`;

// A corner's alpha says whether it's in the fan's own colour.
const COLOUR = `
vColor = vec4( color.rgb, 1.0 );
#ifdef USE_INSTANCING_COLOR
    vColor.rgb = mix( color.rgb, instanceColor.rgb, color.a );
#endif
`;

// Cloth glows a little by itself: in its own colour, or a crowd's coats turn pale.
const GLOW = `
#include <emissivemap_fragment>
totalEmissiveRadiance *= vColor.rgb;
`;

export function fanPaint(cloth: Material)
{
    const paint = cloth.clone() as MeshLambertMaterial;
    paint.vertexColors = true;

    paint.onBeforeCompile = shader =>
    {
        turnLimbs(shader);
        shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', COLOUR);
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', GLOW);
    };

    paint.customProgramCacheKey = () => 'fan';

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
