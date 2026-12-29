import { AdditiveBlending, CircleGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial } from 'three';
import { CY } from '../cellarFloor';
import { STAGE } from '../ecs/cellarPlan';

const PINK        = { color: 0xFFD2EA, transparent: true, blending: AdditiveBlending, depthWrite: false };
const RADIUS      = 0.55;
const BEAM_HEIGHT = 2.9;
const JUST_OVER   = 0.025;

// On the singer: a beam, and where it falls on the stage.
export function spotlight()
{
    const light = new Group();
    light.position.set(STAGE.x, CY + STAGE.h, STAGE.z + 0.3);

    const pool = new Mesh(new CircleGeometry(RADIUS, 32), new MeshBasicMaterial({ ...PINK, opacity: 0.22 }));
    pool.position.y = JUST_OVER;
    pool.rotation.x = -Math.PI / 2;

    const beam = new Mesh(new CylinderGeometry(0.1, RADIUS, BEAM_HEIGHT, 24, 1, true), new MeshBasicMaterial({ ...PINK, opacity: 0.05, side: DoubleSide }));
    beam.position.y = BEAM_HEIGHT / 2;
    beam.renderOrder = 2;

    return light.add(pool, beam);
}
