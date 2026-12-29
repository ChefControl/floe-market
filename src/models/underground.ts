import { Material, MeshLambertMaterial, MeshPhongMaterial, type WebGLProgramParametersWithUniforms } from 'three';

// Outside there's one sun. Down here up to fourteen lamps each add a bright spot, so every finish keeps only this share of its shine.
const SHINE_KEPT: Record<string, number> = { Wood: 0, Cloth: 0, Plain: 0, Satin: 0.25, Hide: 0.35, Gloss: 0.4, Metal: 0.5, Food: 0.5 };
const SOFTENED                           = new Set(['Wood', 'Cloth', 'Plain', 'Satin', 'Hide', 'Gloss', 'Metal']);

export const shineKept = (finish: string) => SHINE_KEPT[finish] ?? 1;

// Paint that's lighter than the paint around it keeps less than half of the difference: light edges look polished in the dark.
const SOFT_EDGES = `
#ifndef SOFTENS
    #define SOFTENS true
#endif
#include <map_fragment>
#ifdef USE_MAP
    const vec3 brightness = vec3( 0.3, 0.59, 0.11 );
    float light           = dot( sampledDiffuseColor.rgb, brightness );
    float around          = max( dot( textureLod( map, vMapUv, 5.0 ).rgb, brightness ), 0.02 );

    if ( light > around && SOFTENS )
    {
        diffuseColor.rgb *= mix( around, light, 0.45 ) / light;
    }
#endif
`;

function softenEdges(shader: WebGLProgramParametersWithUniforms)
{
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', SOFT_EDGES);
}

// Classes, so that a copy of the material is soft as well.
class SoftMatt extends MeshLambertMaterial
{
    override onBeforeCompile(shader: WebGLProgramParametersWithUniforms)
    {
        softenEdges(shader);
    }

    override customProgramCacheKey()
    {
        return 'soft edges';
    }
}

class SoftShiny extends MeshPhongMaterial
{
    override onBeforeCompile(shader: WebGLProgramParametersWithUniforms)
    {
        softenEdges(shader);
    }

    override customProgramCacheKey()
    {
        return 'soft edges';
    }
}

const isSoft = (material: Material) => material instanceof SoftMatt || material instanceof SoftShiny;

// For a copy with a shader of its own, which would lose the soft edges of the paint it's copied from. Where its SOFTENS is false, there are none.
export function stayAsSoftAs(material: Material, shader: WebGLProgramParametersWithUniforms)
{
    if (isSoft(material))
    {
        softenEdges(shader);
    }
}

export function undergroundPaint(finish: string, isShiny: boolean)
{
    if (SOFTENED.has(finish))
    {
        return isShiny ? new SoftShiny() : new SoftMatt();
    }

    return isShiny ? new MeshPhongMaterial() : new MeshLambertMaterial();
}

// Soft edges only change the colour, so shapes in such paint can still be joined with others.
const JOINS = new Set([Material.prototype.onBeforeCompile, SoftMatt.prototype.onBeforeCompile, SoftShiny.prototype.onBeforeCompile]);

export const hasOwnShader = (material: Material) => !JOINS.has(material.onBeforeCompile);
