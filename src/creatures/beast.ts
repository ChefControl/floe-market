import type { Hung } from '../models/jointed';
import type { Pose, RikishiModel } from '../rikishi';

// What a sea creature adds to the wrestler's body.
export interface Beast {
    // The parts of his model that hang elsewhere than a man's, or that a man hasn't got.
    hung: Hung;
    anim(time: number, dt: number, pose: Pose): void;
}

// The parts that hang where a man's do on every creature with a chest and a belly.
export const trunkOf = ({ spine, bellyAt, neck, arms }: RikishiModel): Hung => ({ chest: spine, belly: bellyAt, head: neck, forearmRight: arms[0].el, forearmLeft: arms[1].el });
