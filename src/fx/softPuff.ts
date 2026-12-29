import { MeshLambertMaterial, SphereGeometry, type WebGLProgramParametersWithUniforms } from 'three';

const OPACITY = 0.7;

// Thick in the middle and gone at the rim, so a puff has no outline and no corners.
const FADE = `
    diffuseColor.a *= smoothstep( 0.05, 0.95, abs( dot( normalize( normal ), normalize( vViewPosition ) ) ) );
    #include <opaque_fragment>
`;

class SoftPuff extends MeshLambertMaterial
{
    override onBeforeCompile(shader: WebGLProgramParametersWithUniforms)
    {
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', FADE);
    }

    override customProgramCacheKey()
    {
        return 'soft puff';
    }
}

export const softPuff = () => ({ geo: new SphereGeometry(1, 12, 8), material: new SoftPuff({ transparent: true, opacity: OPACITY, depthWrite: false }) });
