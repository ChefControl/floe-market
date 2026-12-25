import { BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { isHigh, onQuality } from './graphics';
import type { Build } from './kit';
import { scene } from './render';

type V3 = [x: number, y: number, z: number];
const qq = new Quaternion();
const ee = new Euler();
const pp = new Vector3();
const ss = new Vector3();

export function addTurned({ build, geo, color: color2, pos, rot, order, scale = [1, 1, 1] }: { build: Build; geo: BufferGeometry; color: number; pos: V3; rot: V3; order: 'XYZ' | 'YXZ'; scale?: V3 })
{
    qq.setFromEuler(ee.set(rot[0], rot[1], rot[2], order));
    build.pieces.push({ geo, c: color2, m: new Matrix4().compose(pp.set(...pos), qq, ss.set(...scale)) });

    return build;
}

onQuality(() => scene.traverse(object =>
{
    if (object.userData.gfx)
    {
        object.visible = (object.userData.gfx === 'high') === isHigh();
    }
}));
