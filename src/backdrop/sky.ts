import { Euler, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { dice } from '../kit';
import { backdrop, PARKED, rad } from '../landscape';
import { many, placed } from '../models/places';
import { copyOf, type Finished, joined, meshesOf, partOf, pieceOf, type Solid } from '../models';
import { C } from '../palette';
import { sky } from '../render';

const CLOUD_COUNT = 11;
// How big each of the two was made, in the sizes the clouds are told in.
const CLOUD_SIZE = { bank: 10.5, small: 5.5 };
// Drawn nearer and smaller, which looks the same from the middle, or the far mountains would cut through them.
const NEARER = 0.6;
// Mostly their own light, or the ground's green shows underneath them.
const CLOUD_GLOW  = 0.75;
const CLOUD_SHADE = 0.5;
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

// Both hold one of each gull.
let bodies: InstancedMesh | undefined;
let wings: InstancedMesh[] = [];

const wing     = new Matrix4();
const matrix   = new Matrix4();
const rotation = new Quaternion();
const point    = new Vector3();
const vector   = new Vector3();
const lean     = new Euler();

export function addClouds()
{
    const roll = dice(0xC10D5);
    const ring = new Group();

    for (let i = 0; i < CLOUD_COUNT; i++)
    {
        const angle  = rad(i * 360 / CLOUD_COUNT + roll() * 16);
        const radius = 128 + roll() * 24;
        // every third a big bank, lower; the rest small, some higher up
        const bank = i % 3 === 0;
        const y    = bank ? 11 + roll() * 4 : 15 + roll() * 16;
        const size = bank ? 9 + roll() * 3 : 4 + roll() * 3;
        // its front or its back to the player, by turns
        const turn  = -angle - Math.PI / 2 + i % 2 * Math.PI;
        const cloud = placed(pieceOf('seaCloud', bank ? 'bank' : 'small'), { x: Math.cos(angle) * radius, y: y + size * 0.08, z: Math.sin(angle) * radius, turn });
        cloud.scale.setScalar(size / (bank ? CLOUD_SIZE.bank : CLOUD_SIZE.small));
        ring.add(cloud);
    }

    ring.scale.setScalar(NEARER);
    const [whole] = meshesOf(joined(ring));
    hangClouds(whole);
}

function hangClouds({ geometry, material }: Solid)
{
    const { map }  = material as Finished;
    const cloudMat = new MeshLambertMaterial({
        map, emissiveMap: map, emissive: 0xFFFFFF, emissiveIntensity: CLOUD_GLOW, fog: false, transparent: true, opacity: 0.9, depthWrite: false,
    });
    const clouds = new Mesh(geometry, cloudMat);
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
    bodies = plumage();
    wings = WINGS.map(({ part }) => many('seagull', part, GULLS.length));
    backdrop.gulls.add(bodies, ...wings);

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
    mat.color.multiplyScalar(CLOUD_SHADE);
    mat.opacity = 0.9 * (1 - factor);
    clouds.visible = factor < CLOUDS_GONE;
}

export function updGulls(time: number)
{
    if (!bodies)
    {
        return;
    }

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

    bodies.instanceMatrix.needsUpdate = true;

    for (const pair of wings)
    {
        pair.instanceMatrix.needsUpdate = true;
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
