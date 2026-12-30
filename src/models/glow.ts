import type { WebGLProgramParametersWithUniforms } from 'three';

const TINTED = `
#include <emissivemap_fragment>
totalEmissiveRadiance *= vColor.rgb;
`;

// Finishes glow a little by themselves. Without this, a copy in its own colour would glow grey, and look pale.
export function tintGlow(shader: WebGLProgramParametersWithUniforms)
{
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', TINTED);
}
