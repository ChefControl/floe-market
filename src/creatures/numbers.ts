const DEEP     = 2.4;
const STANDING = 0.57;

export const clamp01 = (factor: number) => Math.min(1, Math.max(0, factor));

export const lerp = (first: number, second: number, factor: number) => first + (second - first) * factor;

export function hash(seed: number)
{
    const x = Math.sin(seed * 12.9898 + 0.7) * 43758.5453;

    return x - Math.floor(x);
}

// 0 when he stands, 1 in the deepest squat.
export const crouchOf = (hips: number) => clamp01((STANDING - hips) * DEEP);
