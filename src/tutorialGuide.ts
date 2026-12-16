import { Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { detail, quietly } from './kit';
import { guideArrow, softRing } from './propsWorld';
import { bakePainted, G, painted, scene } from './render';

// ---------- what it looks like ----------
const GOLD    = 0xFFC34A;
const arrowLo = new Mesh(bakePainted([
    { geo: G.cone, at: [0, 0.25, 0], rot: [Math.PI, 0, 0], scale: [0.42, 0.5, 0.42], c: GOLD },
    { geo: G.cyl, at: [0, 0.75, 0], scale: [0.16, 0.5, 0.16], c: GOLD },
]), painted);
export const ringMat = new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.7, depthWrite: false });
// just outside the spot's edge, a little over the deck's markings
const ringLo       = new Mesh(new RingGeometry(1, 1.14, 40), ringMat);
export const guide = new Group();

export const [arrow, ring, ringHiMat] = quietly(() =>
{
    const group    = new Group();
    const group2   = new Group();
    const material = new MeshBasicMaterial({ color: GOLD, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false });
    const ah       = guideArrow(GOLD).mesh({ cast: false });
    const rh       = new Mesh(softRing(), material);
    group.add(arrowLo, ah);
    group2.add(ringLo, rh);
    detail(arrowLo, ah);
    detail(ringLo, rh);

    return [group, group2, material] as const;
});
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.03;
guide.add(arrow, ring);
guide.visible = false;
scene.add(guide);
export const TIP    = 1.2;
export const OVER   = 2.1;
export const bubble = document.getElementById('coach')!;
export const head   = bubble.querySelector('b')!;
export const more   = bubble.querySelector('small')!;
export const dir    = bubble.querySelector<HTMLElement>('.dir')!;
export const stars  = document.getElementById('stars')!;
export const power  = document.getElementById('power')!;
