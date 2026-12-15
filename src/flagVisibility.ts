import { type MeshLambertMaterial, Vector3 } from 'three';
import { player } from './player';

// The Lambert shader already has the ray from each fragment to the eye. Measure the
// distance from that sightline to the body or stack in metres, independent of zoom.
const sightline = /* glsl */`
uniform vec3 uTorso, uHood, uBottom, uTop;
float cover(vec3 ray, vec3 a, vec3 b, float radius) {
  vec3 segment = b - a;
  vec3 across = segment - ray * dot(segment, ray);
  float t = clamp(-dot(a, across) / max(dot(across, across), 0.000001), 0.0, 1.0);
  vec3 nearest = a + segment * t;
  float depth = dot(nearest, ray);
  float distanceToRay = length(nearest - ray * depth);
  float inFront = smoothstep(0.0, 0.25, depth - length(vViewPosition));
  return inFront * (1.0 - smoothstep(radius, radius + 0.22, distanceToRay));
}
`;

/** One draw for the rippled strip. Low keeps the original opaque material and both use the same atlas. */
export function flagCloth(plain: MeshLambertMaterial) {
  const cloth = plain.clone();
  cloth.transparent = true;
  cloth.forceSinglePass = true;
  cloth.depthWrite = false;
  const torso = new Vector3(), hood = new Vector3(), bottom = new Vector3(), top = new Vector3();
  cloth.onBeforeRender = (_renderer, _scene, camera) => {
    // Read the actual landed items, including turns and changes in carrying height.
    // No persistent fade state to reset when the strip comes back into view.
    const { g, back } = player, view = camera.matrixWorldInverse;
    torso.copy(g.position).y += 0.42 * g.scale.y;
    hood.copy(g.position).y += 1.08 * g.scale.y;
    torso.applyMatrix4(view);
    hood.applyMatrix4(view);
    const items = back.items;
    if (items.length) {
      bottom.copy(items[0].position).applyMatrix4(view);
      top.copy(items[items.length - 1].position).applyMatrix4(view);
    } else {
      bottom.copy(torso);
      top.copy(torso);
    }
  };
  cloth.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      uTorso: { value: torso }, uHood: { value: hood }, uBottom: { value: bottom }, uTop: { value: top },
    });
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', sightline + 'void main() {')
      .replace('#include <opaque_fragment>', `
        vec3 ray = -normalize(vViewPosition);
        float mask = max(cover(ray, uTorso, uHood, 0.4), cover(ray, uBottom, uTop, 0.24));
        diffuseColor.a *= 1.0 - 0.92 * mask;
        #include <opaque_fragment>`);
  };
  cloth.customProgramCacheKey = () => 'flagCloth';
  return cloth;
}
