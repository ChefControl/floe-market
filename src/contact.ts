// Contact shadows: a soft dark smudge on the floor under something lying or standing on it, so it sits on the floor
// rather than floating over it (the cheapest ambient occlusion there is: a few see-through quads, merged into one mesh,
// drawn once). For loose things the cellar's baked furniture shading (cellar.ts, occlude) doesn't reach.
import { Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex } from './render';

/** One smudge: its middle on the floor, its half-sizes across (`rx`, and `rz`, or round), turned `ry`. */
export interface Smudge { x: number; z: number; rx: number; rz?: number; ry?: number }

let mat: MeshBasicMaterial | null = null;
/** The smudge's look: black, fading from the middle out (made once). */
function smudgeMat() {
  return mat ??= new MeshBasicMaterial({
    map: canvasTex(64, 64, (context, width, height) => {
      const gr = context.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width / 2);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.65)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = gr; context.fillRect(0, 0, width, height);
    }).tex,
    transparent: true, depthWrite: false,
  });
}

/** How far past what's on it a smudge reaches (its sizes are what's on it). */
const REACH = 1.4;
/** The smudges under `spots`, on the floor at `y`, as one mesh, `opacity` dark at their darkest. */
export function contactShadows(spots: Smudge[], y: number, opacity = 0.8) {
  const geos = spots.map(smudge => {
    const geometry = new PlaneGeometry(2 * REACH * smudge.rx, 2 * REACH * (smudge.rz ?? smudge.rx));
    geometry.rotateX(-Math.PI / 2); geometry.rotateY(smudge.ry ?? 0); geometry.translate(smudge.x, y, smudge.z);
    return geometry;
  });
  const material = smudgeMat().clone();
  material.opacity = opacity;
  const mesh = new Mesh(mergeGeometries(geos)!, material);
  mesh.renderOrder = -1;
  geos.forEach(planeGeometry => planeGeometry.dispose());
  return mesh;
}
