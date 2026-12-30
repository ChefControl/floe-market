import {
    Box3, type BufferGeometry, type Camera, DynamicDrawUsage, Group, InstancedMesh, Material, Mesh, Object3D, type Scene,
    type ShaderMaterial, Sphere, type WebGLRenderer,
} from 'three';
import { dice, quietly } from './kit';
import { hasOwnShader } from './models/underground';
import { type Placed, placementPass, scene as drawnScene } from './render';

// Instances a pool makes room for at first; it doubles when it fills.
const ROOM = 16;

const STRAY = 600;

interface Pool { mesh: InstancedMesh; n: number; src: Material; who: Mesh[]; at: number[]; lo: number; hi: number }

interface Piece {
    m: Mesh; pool: Pool | null; geo?: BufferGeometry; mat?: Material | Material[]; cast: boolean; recv: boolean; order: number;
    clear: boolean; seen: boolean; cuts: number; shadow?: Mesh['onBeforeShadow']; from?: unknown; start: number; count: number;
    flipped: boolean; moved: number;

    placed: Placed | undefined;
}

interface Item { o: Object3D; pieces: Piece[]; placed: Placed | undefined }

const items  = new WeakMap<Object3D, Item>();
const live   = new Set<Item>();
const strays = new Map<Item, number>();
// Each piece's layers when it draws itself (as they were when it was first pooled).
const masks = new WeakMap<Mesh, number>();

const changed = new Set<Object3D>();
const watched = new WeakMap<Object3D, Object3D>();

const pools = new Map<BufferGeometry, Map<Material, Pool[]>>();
const used  = new Set<Pool>();

const copies = new Map<Material, Material>();
// (pools are made as they're first needed, while playing: on dice of their own, so they take nothing from the luck)
const own                 = dice(0x9001ED);
const plain               = Mesh.prototype;
let root: Object3D | null = null;
let drawn: Group;
let walked   = false;
let lastPass = -1;

export function pooled<Item2 extends Object3D>(object: Item2): Item2
{
    if (items.has(object))
    {
        return object;
    }

    const it: Item = { o: object, pieces: [], placed: undefined };
    items.set(object, it);
    it.pieces = piecesOf(object).map(newPiece);
    object.userData.noBatch = true;
    object.addEventListener('added', () => live.add(it));
    object.addEventListener('removed', () =>
    {
        live.delete(it);
        strays.delete(it);
    });

    if (object.parent)
    {
        live.add(it);
    }

    return object;
}

function piecesOf(object: Object3D, object2: Object3D = object, list: Mesh[] = [])
{
    if (object2 !== object && items.has(object2))
    {
        return list;
    }

    if (watched.get(object2) !== object)
    {
        if (!watched.has(object2))
        {
            object2.addEventListener('childadded', heard);
            object2.addEventListener('childremoved', heard);
        }

        watched.set(object2, object);
    }

    if ((object2 as Mesh).isMesh)
    {
        if (!masks.has(object2 as Mesh))
        {
            masks.set(object2 as Mesh, object2.layers.mask);
        }

        list.push(object2 as Mesh);
    }

    for (const object3 of object2.children)
    {
        piecesOf(object, object3, list);
    }

    return list;
}

function heard(this: Object3D)
{
    const object = watched.get(this);

    if (!object || !root)
    {
        return;
    }

    // (one taken out of it earlier, and changed since: no longer its)
    let point: Object3D | null = this.parent;

    while (point && point !== object)
    {
        point = point.parent;
    }

    if (this === object || point)
    {
        changed.add(object);
    }
    else
    {
        watched.delete(this);
    }
}

const newPiece = (mesh2: Mesh): Piece => ({
    m:       mesh2, pool:    null, cast:    false, recv:    false, order:   0, clear:   false, seen:    false, cuts:    0, start:   0, count:   0,
    flipped: false, moved:   NaN, placed:  undefined,
});

const letGo = (mesh2: Mesh) =>
{
    mesh2.layers.mask = masks.get(mesh2)!;
};

export function drawPooled(scene: Scene)
{
    root = scene;
    walked = scene === drawnScene;
    drawn = quietly(() => new Group(), own);
    drawn.name = 'pooled';
    drawn.matrixAutoUpdate = false;
    scene.add(drawn);
    const before = scene.onBeforeRender;

    scene.onBeforeRender = function (...[renderer, scene2, camera, ...rest])
    {
        before.call(this, renderer, scene2, camera, ...rest);
        fill(renderer, scene2, camera);
    };
}

function inView(object: Object3D)
{
    let point = object;
    let seen  = object.visible;

    for (; point.parent; point = point.parent)
    {
        seen &&= point.parent.visible;
    }

    {
        if (point !== root)
        {
            return -1;
        }

        if (seen)
        {
            return 1;
        }

        return 0;
    }
}

function showing(object: Object3D, object2: Object3D)
{
    let point: Object3D | null = object;

    for (; point && point !== object2; point = point.parent)
    {
        if (!point.visible)
        {
            return false;
        }
    }

    return point === object2;
}

export const lookups = { n: 0 };

function poolFor({ piece, still }: { piece: Piece; still: boolean })
{
    const mesh2      = piece.m;
    const mat        = mesh2.material as Material;
    const geometry2  = mesh2.geometry;
    const drawRange2 = geometry2.drawRange;

    if (geometry2 !== piece.geo || mesh2.material !== piece.mat || mesh2.castShadow !== piece.cast || mesh2.receiveShadow !== piece.recv || mesh2.renderOrder !== piece.order
    || mat.transparent !== piece.clear || mat.visible !== piece.seen || (mat.clippingPlanes?.length ?? 0) !== piece.cuts
    || mesh2.onBeforeShadow !== piece.shadow || mesh2.userData.shadowFrom !== piece.from || drawRange2.start !== piece.start || drawRange2.count !== piece.count)
    {
        const applyPiece = () =>
        {
            piece.geo = geometry2;
            piece.mat = mesh2.material;
            piece.cast = mesh2.castShadow;
            piece.recv = mesh2.receiveShadow;
            piece.order = mesh2.renderOrder;
            piece.clear = mat.transparent;
            piece.seen = mat.visible;
            piece.cuts = mat.clippingPlanes?.length ?? 0;
            piece.shadow = mesh2.onBeforeShadow;
            piece.from = mesh2.userData.shadowFrom;
            piece.start = drawRange2.start;
            piece.count = drawRange2.count;
            piece.pool = poolOf(mesh2);
            still = false;
        };

        applyPiece();
    }

    return finishPiece();

    function finishPiece()
    {
        if (!piece.pool)
        {
            return null;
        }

        // turned inside out (scaled by a negative amount): three.js winds a mesh's triangles the other way, but not an instance's
        if (!still)
        {
            const elements2 = mesh2.matrixWorld.elements;
            piece.flipped = elements2[0] * (elements2[5] * elements2[10] - elements2[6] * elements2[9]) - elements2[4] * (elements2[1] * elements2[10] - elements2[2] * elements2[9]) + elements2[8] * (elements2[1] * elements2[6] - elements2[2] * elements2[5]) < 0;
        }

        return piece.flipped ? null : piece.pool;
    }
}

function poolOf(mesh2: Mesh)
{
    lookups.n++;
    const mat       = mesh2.material as Material;
    const geometry2 = mesh2.geometry;

    if (Array.isArray(mesh2.material) || mesh2.constructor !== Mesh || mesh2.renderOrder)
    {
        return null;
    }

    if (mat.transparent || !mat.visible || mat.clippingPlanes?.length || (mat as ShaderMaterial).isShaderMaterial
    || hasOwnShader(mat))
    {
        return null;
    }

    return finishByMat();

    function finishByMat()
    {
        if (mesh2.onBeforeShadow !== plain.onBeforeShadow || mesh2.userData.shadowFrom !== undefined)
        {
            return null;
        }

        if (geometry2.drawRange.start || geometry2.drawRange.count !== Infinity || Object.keys(geometry2.morphAttributes).length)
        {
            return null;
        }

        let byMat = pools.get(geometry2);

        if (!byMat)
        {
            pools.set(geometry2, byMat = new Map<Material, Pool[]>());
        }

        let four = byMat.get(mat);

        if (!four)
        {
            byMat.set(mat, four = []);
        }

        const factor = (mesh2.castShadow ? 2 : 0) + (mesh2.receiveShadow ? 1 : 0);

        return four[factor] ??= newPool({ geometry: geometry2, mat, cast: mesh2.castShadow, recv: mesh2.receiveShadow, room: ROOM });
    }
}

function newPool({ geometry: geometry2, mat, cast, recv, room }: { geometry: BufferGeometry; mat: Material; cast: boolean; recv: boolean; room: number }): Pool
{
    const mesh = quietly(() =>
    {
        let copy = copies.get(mat);

        if (!copy)
        {
            copies.set(mat, copy = mat.clone());
        }

        return new InstancedMesh(geometry2, copy, room);
    }, own);
    mesh.name = 'pooled';
    mesh.castShadow = cast;
    mesh.receiveShadow = recv;
    mesh.matrixAutoUpdate = false;

    mesh.frustumCulled = false;
    mesh.boundingBox = new Box3();
    mesh.boundingSphere = new Sphere();

    const first = mesh.instanceMatrix;
    first.setUsage(DynamicDrawUsage);
    first.onUpload(() => first.clearUpdateRanges());

    mesh.raycast = () =>
    {};

    mesh.count = 0;
    mesh.visible = false;
    drawn.add(mesh);

    return { mesh, n: 0, src: mat, who: [], at: [], lo: Infinity, hi: -1 };
}

function grow(point: Pool)
{
    const old      = point.mesh;
    const { mesh } = newPool({ geometry: old.geometry, mat: point.src, cast: old.castShadow, recv: old.receiveShadow, room: old.instanceMatrix.count * 2 });
    mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    drawn.remove(old);
    old.dispose();
    point.mesh = mesh;
}

function fill(renderer: WebGLRenderer, scene: Scene, camera: Camera)
{
    const fast = makeFast();

    for (const it of live)
    {
        const object2 = it.o;
        const placed2 = fast ? it.placed ??= object2.placed : undefined;
        const value   = placed2 && placed2.walkedAt === placementPass() ? 1 : inView(object2);

        if (value < 0)
        {
            // (in a group that's out of the scene: let go of after a while, so a group thrown away isn't kept for good)
            const applyStrays = () =>
            {
                const count2 = (strays.get(it) ?? 0) + 1;

                if (count2 < STRAY)
                {
                    strays.set(it, count2);
                }
                else
                {
                    strays.delete(it);
                    live.delete(it);

                    for (const piece of it.pieces)
                    {
                        letGo(piece.m);
                    }
                }
            };

            applyStrays();

            continue;
        }

        if (strays.size)
        {
            strays.delete(it);
        }

        if (!value)
        {
            continue;
        }

        const addPool2 = () =>
        {
            for (const piece2 of it.pieces)
            {
                const mesh3   = piece2.m;
                const placed3 = fast ? piece2.placed ??= mesh3.placed : undefined;
                const marked  = placed3 !== undefined && placed3.walkedAt === placementPass();

                if (!marked && !showing(mesh3, object2))
                {
                    continue;
                }

                // (what it does as it's drawn: its look for the graphics, items.ts, and anything put on top of that)
                const makePool2 = () =>
                {
                    if (mesh3.onBeforeRender !== plain.onBeforeRender)
                    {
                        mesh3.onBeforeRender(renderer, scene, camera, mesh3.geometry, mesh3.material as Material, null!);
                    }

                    // (its world matrix not worked out since it was last looked at: `place`'s marks hold only for what it walked)
                    const pool2 = poolFor({ piece: piece2, still: marked && placed3.movedAt === piece2.moved });
                    piece2.moved = marked ? placed3.movedAt : NaN;

                    return pool2;
                };

                const pool2 = makePool2();

                if (!pool2)
                {
                    letGo(mesh3);
                    continue;
                }

                mesh3.layers.mask = 0;

                if (pool2.n === pool2.mesh.instanceMatrix.count)
                {
                    grow(pool2);
                }

                // the same piece in the same place as when it was last put there, and not moved since: it's there already
                const factor = pool2.n++;
                used.add(pool2);

                if (marked && pool2.who[factor] === mesh3 && placed3.movedAt <= pool2.at[factor])
                {
                    continue;
                }

                const applyPool2 = () =>
                {
                    pool2.mesh.instanceMatrix.array.set(mesh3.matrixWorld.elements, factor * 16);
                    pool2.who[factor] = mesh3;
                    pool2.at[factor] = marked ? placementPass() : -Infinity;

                    if (factor < pool2.lo)
                    {
                        pool2.lo = factor;
                    }

                    if (factor > pool2.hi)
                    {
                        pool2.hi = factor;
                    }
                };

                applyPool2();
            }
        };

        addPool2();
    }

    applyPool3();

    function makeFast()
    {
        for (const point of used)
        {
            point.n = 0;
        }

        for (const object of changed)
        {
            const it  = items.get(object)!;
            const was = new Map(it.pieces.map(piece => [piece.m, piece]));
            const now = piecesOf(object).map(mesh2 =>
            {
                const piece = was.get(mesh2);
                was.delete(mesh2);

                return piece ?? newPiece(mesh2);
            });

            for (const mesh2 of was.keys())
            {
                letGo(mesh2);

                if (watched.get(mesh2) === object)
                {
                    watched.delete(mesh2);
                }
            }

            it.pieces = now;
        }

        changed.clear();

        const fast = walked && placementPass() !== lastPass && root!.visible;
        lastPass = placementPass();

        return fast;
    }

    function applyPool3()
    {
        for (const pool3 of used)
        {
            const mesh  = pool3.mesh;
            const first = mesh.instanceMatrix;
            mesh.count = pool3.n;
            mesh.visible = pool3.n > 0;

            // (three.js clears what's to be sent once it's sent it: one not sent yet, the pool not drawn since, is widened)
            if (pool3.hi >= pool3.lo)
            {
                const radius = first.updateRanges[0];
                const start  = pool3.lo * 16;
                const end    = (pool3.hi + 1) * 16;

                if (radius)
                {
                    const was = radius.start + radius.count;
                    radius.start = Math.min(radius.start, start);
                    radius.count = Math.max(was, end) - radius.start;
                }
                else
                {
                    first.addUpdateRange(start, end - start);
                }

                first.needsUpdate = true;
            }

            pool3.lo = Infinity;
            pool3.hi = -1;
            // (what was in the places not drawn now isn't kept: what's thrown away goes)
            pool3.who.length = pool3.at.length = pool3.n;

            if (!pool3.n)
            {
                used.delete(pool3);
            }
        }
    }
}

export function poolsNow()
{
    const out: { geo: BufferGeometry; mat: Material; cast: boolean; recv: boolean; n: number; mesh: InstancedMesh }[] = [];

    for (const [geo, byMat] of pools)
    {
        for (const [mat, four] of byMat)
        {
            for (const point of four)
            {
                if (point)
                {
                    out.push({ geo, mat, cast: point.mesh.castShadow, recv: point.mesh.receiveShadow, n: point.mesh.count, mesh: point.mesh });
                }
            }
        }
    }

    return out;
}
