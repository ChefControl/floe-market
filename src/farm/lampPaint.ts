import { MeshLambertMaterial } from 'three';
import type { Finished, Solid } from '../models';

const BY_DAY = 0.12;

// A lantern's own paint, so that it can light up at dusk by itself.
export const lampPaint = (lamp: Solid, glow: number) => new MeshLambertMaterial({ map: (lamp.material as Finished).map, emissive: glow, emissiveIntensity: BY_DAY });
