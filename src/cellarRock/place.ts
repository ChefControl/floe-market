import { Matrix4, Quaternion, Vector3 } from 'three';

const UP = new Vector3(0, 1, 0);

interface Placing { x: number; y: number; z: number; turn: number; size: [x: number, y: number, z: number] }

export const placeOf = ({ x, y, z, turn, size }: Placing) =>
    new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(UP, turn), new Vector3(...size));
