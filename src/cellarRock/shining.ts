import { AdditiveBlending, type Material, type Mesh } from 'three';

// Drawn over a shape that's already there, it only adds its light to it.
export function shining(mesh: Mesh)
{
    const paint = (mesh.material as Material).clone();
    Object.assign(paint, { blending: AdditiveBlending, transparent: true, depthWrite: false });
    mesh.material = paint;

    return mesh;
}
