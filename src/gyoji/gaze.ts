import { MathUtils, type Object3D, Vector3 } from 'three';

const PACE      = 8;
const EYES      = 1.1;
const LEAN      = 0.6;
const LEAN_MOST = 0.45;

interface Referee { root: Object3D; body: Object3D }

const seen = new Vector3();

// He turns to the fighter, and leans back to look up at one in the air.
export function watch(referee: Referee, fighter: Object3D, dt: number)
{
    fighter.getWorldPosition(seen).sub(referee.root.position);
    const height = Math.atan2(seen.y - EYES, Math.hypot(seen.x, seen.z));

    turnTo(referee, Math.atan2(seen.x, seen.z), dt);
    leanTo(referee, -MathUtils.clamp(height * LEAN, 0, LEAN_MOST), dt);
}

export function turnTo({ root }: Referee, yaw: number, dt: number)
{
    const left = MathUtils.euclideanModulo(yaw - root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;

    root.rotation.y = MathUtils.damp(root.rotation.y, root.rotation.y + left, PACE, dt);
}

export function leanTo({ body }: Referee, lean: number, dt: number)
{
    body.rotation.x = MathUtils.damp(body.rotation.x, lean, PACE, dt);
}
