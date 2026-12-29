import { AdditiveBlending, ConeGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial } from 'three';
import { litUp } from '../cellarWalls/lamplight';
import { standing } from '../models/places';

const HANGS_AT = 5.525;
const BEAM     = { radius: 3.3, tall: 5.5, top: 5.55 };

// The dish lamp on its chain, and its light on the clay. From the ring's middle.
export function ringLamp()
{
    return new Group().add(litUp(standing('ringLamp', [{ x: 0, y: HANGS_AT, z: 0 }])), beam());
}

function beam()
{
    const light = new MeshBasicMaterial({ color: 0xFFE2A0, transparent: true, opacity: 0.045, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
    const cone  = new Mesh(new ConeGeometry(BEAM.radius, BEAM.tall, 32, 1, true), light);
    cone.position.y = BEAM.top - BEAM.tall / 2;
    cone.renderOrder = 2;

    return cone;
}
