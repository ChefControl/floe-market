import { BufferGeometry, DoubleSide, Euler, Float32BufferAttribute, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { dice } from './kit';
import { backdrop, merge, PARKED, rad } from './landscape';
import { C } from './palette';
import { sky } from './render';

const CLOUD_COUNT = 11;
const GULLS_GONE  = 0.5;
const CLOUDS_GONE = 0.99;

const GULLS = [
    { x: -10, z: -25, r: 7, y: 9.5, turn: 19, at: 0 }, { x: -25, z: -35, r: 9, y: 11.5, turn: -24, at: 2.1 },
    { x: 1, z: -37, r: 6, y: 8.5, turn: 16, at: 4.0 }, { x: -41, z: -23, r: 8, y: 10.5, turn: -21, at: 5.2 },
];

const matrix   = new Matrix4();
const rotation = new Quaternion();
const point    = new Vector3();
const vector   = new Vector3();
const lean     = new Euler();
const UP       = new Vector3(0, 1, 0);

export function addClouds()
{
    const roll4                  = dice(0xC10D5);
    const list: BufferGeometry[] = [];

    const puff = ({ x, y, z, width, height, distance2, yaw }: { x: number; y: number; z: number; width: number; height: number; distance2: number; yaw: number }) =>
    {
        const geometry2 = new IcosahedronGeometry(1, 1);
        const at        = geometry2.attributes.position;

        // (flat underneath)
        for (let i = 0; i < at.count; i++)
        {
            if (at.getY(i) < -0.3)
            {
                at.setY(i, -0.3);
            }
        }

        list.push(geometry2.applyMatrix4(matrix.compose(point.set(x, y, z), rotation.setFromAxisAngle(UP, yaw), vector.set(width, height, distance2))));
    };

    for (let i = 0; i < CLOUD_COUNT; i++)
    {
        const angle3 = rad(i * 360 / 11 + roll4() * 16);
        const right2 = 128 + roll4() * 24;
        const cx     = Math.cos(angle3) * right2;
        const cz     = Math.sin(angle3) * right2;
        // every third a big bank, lower; the rest small, some higher up
        const bank   = i % 3 === 0;
        const y      = bank ? 11 + roll4() * 4 : 15 + roll4() * 16;
        const size   = bank ? 9 + roll4() * 3 : 4 + roll4() * 3;
        const count2 = bank ? 4 : 2;

        for (let j = 0; j < count2; j++)
        {
            const along  = (j - (count2 - 1) / 2) * size * 1.25;
            const factor = 1 - Math.abs(j - (count2 - 1) / 2) / count2 * 0.9;
            // along the bank, across the line of sight
            puff({ x: cx - Math.sin(angle3) * along, y: y + size * 0.3 * factor, z: cz + Math.cos(angle3) * along, width: size * 1.5 * factor, height: size * 0.62 * factor, distance2: size * factor, yaw: -angle3 });
        }
    }

    hangClouds(merge(list));
}

function hangClouds(shape: BufferGeometry)
{
    const cloudMat = new MeshLambertMaterial({ color: 0xFFFFFF, emissive: 0xFFFFFF, emissiveIntensity: 0.5, fog: false, transparent: true, opacity: 0.9, depthWrite: false });
    const clouds   = new Mesh(shape, cloudMat);
    clouds.frustumCulled = false;
    clouds.position.y = PARKED;

    clouds.onBeforeRender = (_r, _s, cam) =>
    {
        clouds.matrixWorld.makeTranslation(cam.position.x, cam.position.y, cam.position.z);
    };

    backdrop.clouds.add(clouds);
}

export function addGulls()
{
    const span = 0.6;
    const lift = 0.2;
    // two wings up from the body to their tips, swept back a little, and a stub of a tail
    const wings = [[0, 0, 0.18], [0, 0, -0.14], [span, lift, -0.02], [0, 0, 0.18], [-span, lift, -0.02], [0, 0, -0.14], [0, 0, -0.14], [0.06, 0, -0.34], [-0.06, 0, -0.34]];
    const geo   = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(wings.flat(), 3));
    geo.computeVertexNormals();
    const gulls = new InstancedMesh(geo, new MeshBasicMaterial({ color: C.paper, side: DoubleSide }), GULLS.length);
    gulls.frustumCulled = false;
    backdrop.gulls.add(gulls);
}

export function skyNight(factor: number)
{
    backdrop.gulls.visible = factor < GULLS_GONE;
    const clouds = backdrop.clouds.children[0] as Mesh | undefined;

    if (!clouds)
    {
        return;
    }

    const mat = clouds.material as MeshLambertMaterial;
    mat.color.setHex(C.snow).lerp(sky.bg, 0.3);
    mat.emissive.copy(mat.color);
    mat.opacity = 0.9 * (1 - factor);
    clouds.visible = factor < CLOUDS_GONE;
}

export function updGulls(time: number)
{
    const gulls = backdrop.gulls.children[0] as InstancedMesh;
    GULLS.forEach((group, i) =>
    {
        const angle = group.at + time * Math.PI * 2 / group.turn;
        const way   = Math.sign(group.turn);
        // flapping while this slow wave's up, gliding (wings a little raised) while it's down
        const flapping = Math.max(0, Math.sin(time * 0.6 + group.at * 2));
        const beat     = Math.sin(time * 9 + group.at * 5);
        // (its nose along the way it's going, the wing on the inside of the turn down)
        rotation.setFromEuler(lean.set(0, way > 0 ? -angle : Math.PI - angle, way * 0.35, 'YXZ'));
        gulls.setMatrixAt(i, matrix.compose(
            point.set(group.x + Math.cos(angle) * group.r, group.y + Math.sin(time * 0.4 + group.at) * 0.6, group.z + Math.sin(angle) * group.r), rotation, vector.set(1, 0.6 + flapping * beat * 1.6, 1)));
    });
    gulls.instanceMatrix.needsUpdate = true;
}
