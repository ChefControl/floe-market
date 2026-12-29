import { AdditiveBlending, Group, Mesh, MeshBasicMaterial } from 'three';
import { Hood } from './family';
import { wear } from './family/wear';
import { quietly } from './kit';
import { G } from './render';

const HALO_SIZE = 0.088;

export const angler = () => quietly(() =>
{
    const hood = new Hood();
    const lids = new Group();
    const lure = new Group();
    const glow = new Group();
    glow.add(halo());
    lure.add(glow);
    hood.head.add(lids, lure);
    wear(hood, 'anglerBarman', { head: hood.head, armRight: hood.arms[1], lids, lure, glow });

    return { g: hood, lure, lids };
});

function halo()
{
    const mesh = new Mesh(G.sphere, new MeshBasicMaterial({ color: 0xFFC860, transparent: true, opacity: 0.22, blending: AdditiveBlending, depthWrite: false }));
    mesh.scale.setScalar(HALO_SIZE);

    return mesh;
}
