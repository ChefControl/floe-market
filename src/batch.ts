import { BufferAttribute, BufferGeometry, Group, Material, Mesh, MeshLambertMaterial, type Object3D } from 'three';
import { quietly } from './kit';
import { placementPass, scene as drawnScene } from './render';
import { BUDGET, RESTLESS, SETTLED, STILL, TURNS, batches, colourOf, dirty, fits, join, known, leave, members, merge, moved, placed, type Batch, type Member } from './batchGeometry';

let root: Object3D;
let drawn: Group;
let last     = 0;
let scan     = 0;
let rebuilds = 0;
let frame    = 0;
let turns    = 0;
let looks    = 0;
let lastPass = -1;
let walked = false;
export function batchStill(scene: Object3D)
{
    root = scene;
    walked = scene === drawnScene;
    drawn = quietly(() => new Group());
    drawn.name = 'batches';
    drawn.userData.noBatch = true;
    scene.add(drawn);
    scene.onBeforeRender = sync;
}
function discover()
{
    root.traverse(object =>
    {
        if (known.has(object) || !(object as Mesh).isMesh)
        {
            return;
        }

        known.add(object);

        if (!fits(object))
        {
            return;
        }

        const member: Member = {
            o:       object, geo:     object.geometry, mat:     object.material as Material, cast:    object.castShadow, recv:    object.receiveShadow, ver:     -1, at:      [], colour:  0, r:       0, g:       0, b:       0,
            still:   0, moves:   0, strikes: 0, state:   'out', batch:   null, mask:    object.layers.mask, turn:    turns++ % TURNS, since:   0, pass:    -1, placed:  undefined,
        };
        snap(member);
        members.add(member);
    });
}
declare module 'three'
{
    interface BufferGeometry {

        verAt?: number; verNow?: number;
    }
}
function version(geometry2: BufferGeometry)
{
    if (geometry2.verAt === looks)
    {
        return geometry2.verNow!;
    }

    geometry2.verAt = looks;

    return geometry2.verNow = (geometry2.attributes.position as BufferAttribute).version
    + ((geometry2.attributes.normal as BufferAttribute | undefined)?.version ?? 0) + (geometry2.index?.version ?? 0);
}
function snap(member: Member)
{
    const mesh2   = member.o;
    const color2 = (mesh2.material as MeshLambertMaterial).color;
    member.geo = mesh2.geometry;
    member.mat = mesh2.material as Material;
    member.cast = mesh2.castShadow;
    member.recv = mesh2.receiveShadow;
    member.ver = version(member.geo);
    member.at = [...mesh2.matrixWorld.elements];
    member.colour = colourOf(member.mat);

    if (color2)
    {
        member.r = color2.r;
        member.g = color2.g;
        member.b = color2.b;
    }
}
function changed(member: Member)
{
    const mesh2   = member.o;
    const color2 = (member.mat as MeshLambertMaterial).color;

    if (mesh2.geometry !== member.geo || mesh2.material !== member.mat || version(member.geo) !== member.ver)
    {
        return true;
    }

    if (!color2 || (color2.r === member.r && color2.g === member.g && color2.b === member.b))
    {
        return false;
    }

    if (color2.getHex() !== member.colour)
    {
        return true;
    }

    member.r = color2.r;
    member.g = color2.g;
    member.b = color2.b;

    return false;
}
// Whether it's in the scene and showing: null when it's been taken out of the scene.
function shown(object: Object3D)
{
    let seen   = object.visible;
    let point = object;

    for (; point.parent; point = point.parent)
    {
        seen &&= point.parent.visible;
    }

    return point === root ? seen : null;
}
export interface Placed { g: BufferGeometry; own: number; copy: boolean }
function rebuild(second: Batch)
{
    second.now = false;
    rebuilds++;

    if (second.mesh)
    {
        drawn.remove(second.mesh);
        second.mesh.geometry.dispose();
        second.mesh = null;
    }

    if (!second.members.size)
    {
        batches.delete(second.key);

        return 0;
    }

    const parts                   = [...second.members].map(placed);
    const { g: geo, own, shadow } = merge({ parts, cast: second.cast });
    parts.forEach(point => point.g.dispose());
    const mesh = second.mesh = new Mesh(geo, second.mat);
    mesh.castShadow = shadow > 0;
    mesh.receiveShadow = second.recv;
    mesh.matrixAutoUpdate = false;

    addMember();

function addMember()
{
if (second.cast)
    {
        geo.setDrawRange(0, own);
        mesh.onBeforeShadow = () => geo.setDrawRange(own, Infinity);
        mesh.onAfterShadow = () => geo.setDrawRange(0, own);
    }

    drawn.add(mesh);

    for (const member of second.members)
    {
        member.state = 'in';
        member.o.layers.mask = 0;
    }
}

    return geo.attributes.position.count;
}
function sync()
{
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    looks++;

    if ((scan -= dt) <= 0)
    {
        scan = 0.5;
        discover();
    }

    frame = (frame + 1) % TURNS;
    // (`place`'s marks hold only if the scene's just been placed, as it always is before it's drawn, and is showing)
    const fast = walked && placementPass() !== lastPass && root.visible;
    lastPass = placementPass();
    quietly(() =>
    {
        for (const member of members)
        {
            if (member.state === 'out' && member.turn !== frame)
            {
                member.since += dt;
                continue;
            }

            const makeMakeMember = () =>
{
const step   = dt + member.since;
            const makeMember = () =>
{
const mesh2 = member.o;
            member.since = 0;
            member.strikes = Math.max(0, member.strikes - step / 30);
return mesh2;
};
const mesh2 = makeMember();
return { step, mesh2 };
};
const { step, mesh2 } = makeMakeMember();

            let seen: boolean | null = true;
            let move: boolean;
            const makePlaced2 = () =>
{
const placed2 = fast ? member.placed ??= mesh2.placed : undefined;
return placed2;
};
const placed2 = makePlaced2();

            if (placed2 && placed2.walkedAt === placementPass())
            {
                move = changed(member) || (placed2.movedAt > member.pass && moved(member));
            }
            else
            {
                seen = shown(mesh2);

                if (seen === null)
                {
                    const applyDelete = () =>
{
leave(member);
                    members.delete(member);
                    known.delete(mesh2);
};
applyDelete();
                    continue;
                }

                move = changed(member) || moved(member);
            }

            member.pass = placementPass();

            if (!move && seen && (member.o.castShadow !== member.cast || member.o.receiveShadow !== member.recv))
            {
                const applyMember = () =>
{
if (member.state !== 'out')
                {
                    leave(member);
                    member.strikes--;
                }

                snap(member);
                member.still = member.moves ? SETTLED : STILL;
};
applyMember();
                continue;
            }

            if (move || !seen || (member.mat).transparent || !member.mat.visible)
            {
                const applyApplyOut = () =>
{
const applyOut = () =>
{
if (member.state !== 'out')
                {
                    leave(member);
                }

                if (move)
                {
                    snap(member);
                    member.moves++;
                }
};
applyOut();

                member.still = 0;
};
applyApplyOut();
                continue;
            }

            if (member.state !== 'out' || (member.still += step) < (member.moves ? SETTLED : STILL) || member.strikes >= RESTLESS)
            {
                continue;
            }

            join(member);
        }

        applyBudget();

function applyBudget()
{
let budget = BUDGET;

        for (const second of dirty)
        {
            if (!second.now && budget <= 0)
            {
                continue;
            }

            budget -= rebuild(second);
            dirty.delete(second);
        }
}
    });
}
export function batchInfo()
{
    const count2 = { out: 0, joining: 0, in: 0, restless: 0, batches: batches.size, rebuilds };

    for (const member of members)
    {
        count2[member.state]++;

        if (member.strikes >= RESTLESS)
        {
            count2.restless++;
        }
    }

    return count2;
}
