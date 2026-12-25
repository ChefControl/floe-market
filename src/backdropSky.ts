import { type BufferGeometry, Euler, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { dice } from './kit';
import { backdrop, merge, PARKED, rad } from './landscape';
import { many } from './modelPlaces';
import { copyOf, joined, meshesOf, partOf, pieceOf, type Solid } from './models';
import { C } from './palette';
import { sky } from './render';

const CLOUD_COUNT = 11;
const GULLS_GONE  = 0.5;
const CLOUDS_GONE = 0.99;

interface Gull { x: number; z: number; r: number; y: number; turn: number; at: number }

const GULLS: Gull[] = [
    { x: -10, z: -25, r: 7, y: 9.5, turn: 19, at: 0 }, { x: -25, z: -35, r: 9, y: 11.5, turn: -24, at: 2.1 },
    { x: 1, z: -37, r: 6, y: 8.5, turn: 16, at: 4.0 }, { x: -41, z: -23, r: 8, y: 10.5, turn: -21, at: 5.2 },
];

const WINGS = [{ part: 'wingLeft', side: 1 }, { part: 'wingRight', side: -1 }];
const GLIDE = 0.2;
const FLAP  = 1.6 / 3;

const shoulders = [new Vector3(), new Vector3()];

const wing     = new Matrix4();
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
    const bird = copyOf('seagull');
    backdrop.gulls.add(plumage(), ...WINGS.map(({ part }) => many('seagull', part, GULLS.length)));

    for (const [i, { part }] of WINGS.entries())
    {
        shoulders[i].copy(partOf(bird, part).position);
    }

    for (const gulls of backdrop.gulls.children as InstancedMesh[])
    {
        gulls.frustumCulled = false;
    }
}

// Beak, eyes and feet share the body's picture, and at this distance its finish too.
function plumage()
{
    const [body, ...rest] = meshesOf(pieceOf('seagull', 'body')).sort((first, second) => size(second) - size(first));

    for (const mesh of rest)
    {
        mesh.material = body.material;
    }

    const [whole] = meshesOf(joined(new Group().add(body, ...rest)));

    return new InstancedMesh(whole.geometry, body.material.clone(), GULLS.length);
}

const size = ({ geometry }: Solid) => geometry.attributes.position.count;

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
    const [bodies, ...wings] = backdrop.gulls.children as InstancedMesh[];

    for (let i = 0; i < GULLS.length; i++)
    {
        bodies.setMatrixAt(i, placeGull(GULLS[i], time));
        const lift = wingLift(GULLS[i], time);

        for (let j = 0; j < wings.length; j++)
        {
            wing.makeRotationZ(lift * WINGS[j].side).setPosition(shoulders[j]);
            wings[j].setMatrixAt(i, wing.premultiply(matrix));
        }
    }

    for (const gulls of backdrop.gulls.children as InstancedMesh[])
    {
        gulls.instanceMatrix.needsUpdate = true;
    }
}

function placeGull(gull: Gull, time: number)
{
    const angle = gull.at + time * Math.PI * 2 / gull.turn;
    const way   = Math.sign(gull.turn);
    // (its nose along the way it's going, the wing on the inside of the turn down)
    rotation.setFromEuler(lean.set(0, way > 0 ? -angle : Math.PI - angle, way * 0.35, 'YXZ'));
    point.set(gull.x + Math.cos(angle) * gull.r, gull.y + Math.sin(time * 0.4 + gull.at) * 0.6, gull.z + Math.sin(angle) * gull.r);

    return matrix.compose(point, rotation, vector.setScalar(1));
}

// Flapping while a slow wave's up, gliding while it's down. The model's own wings are in the glide.
function wingLift(gull: Gull, time: number)
{
    const flapping = Math.max(0, Math.sin(time * 0.6 + gull.at * 2));
    const beat     = Math.sin(time * 9 + gull.at * 5);

    return Math.atan(GLIDE + flapping * beat * FLAP) - Math.atan(GLIDE);
}
