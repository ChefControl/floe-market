import { BufferAttribute, BufferGeometry, Color, FrontSide, Material, Mesh, MeshLambertMaterial, type Object3D, type ShaderMaterial, Vector3 } from 'three';
import { hasOwnShader } from './models/underground';
import { painted, type Placed as PlaceRecord } from './render';
import type { Placed } from './batch';

const MOVED_STEP_COUNT  = 16;
const INDEX_VERTS_LIMIT = 65535;
const CELL              = 12;
export const STILL      = 1;
export const SETTLED    = 20;
export const BUDGET     = 40000;
export const RESTLESS   = 2;
export const TURNS      = 8;
type State = 'out' | 'joining' | 'in';

export interface Member {
    o: Mesh; geo: BufferGeometry; mat: Material; cast: boolean; recv: boolean; ver: number; at: number[];

    colour: number; r: number; g: number; b: number;
    still: number; moves: number; strikes: number; state: State; batch: Batch | null; mask: number;
    // Its turn (of TURNS), and the seconds since it was last looked at.
    turn: number; since: number;

    pass: number; placed: PlaceRecord | undefined;
}
export interface Batch { key: string; mat: Material; cast: boolean; recv: boolean; members: Set<Member>; mesh: Mesh | null; now: boolean }
export const members = new Set<Member>();
export const known   = new WeakSet<Object3D>();
export const batches = new Map<string, Batch>();
export const dirty   = new Set<Batch>();
const plain          = Mesh.prototype;
const centre         = new Vector3();
const tint           = new Color();

// A plain mesh, drawn the ordinary way, that nothing has said must be left alone.
export function fits(object: Object3D): object is Mesh
{
    if (object.constructor !== Mesh)
    {
        return false;
    } // not instanced, skinned or anything else that draws its own way

    const mesh2     = object as Mesh;
    const geometry2 = mesh2.geometry;

    if (Array.isArray(mesh2.material) || !mesh2.frustumCulled || mesh2.renderOrder)
    {
        return false;
    }

    // a shader of its own may work from the mesh's own coordinates (the sea's swell), which merging would move
    const mat = mesh2.material;

    return finishCopy();

    function finishCopy()
    {
        if ((mat as ShaderMaterial).isShaderMaterial || hasOwnShader(mat))
        {
            return false;
        }

        // the kit's baked meshes draw their own shape, and their shadow as a plainer copy after it (kit.ts baked)
        const copy: number | undefined = mesh2.userData.shadowFrom as number | undefined;

        if (mesh2.onBeforeRender !== plain.onBeforeRender || (copy === undefined && mesh2.onBeforeShadow !== plain.onBeforeShadow))
        {
            return false;
        }

        if (geometry2.drawRange.start || geometry2.drawRange.count !== (copy ?? Infinity) || Object.keys(geometry2.morphAttributes).length)
        {
            return false;
        }

        for (let point: Object3D | null = mesh2; point; point = point.parent)
        {
            if (point.userData.noBatch)
            {
                return false;
            }
        }

        return true;
    }
}

function plainColour(mat: Material)
{
    if (!(mat instanceof MeshLambertMaterial) || mat.constructor !== MeshLambertMaterial || mat.vertexColors)
    {
        return false;
    }

    return untextured(mat) && standardSurface(mat);
}

function untextured(left: MeshLambertMaterial)
{
    return !left.map && !left.lightMap && !left.aoMap && !left.emissiveMap && !left.specularMap && !left.alphaMap && !left.envMap && !left.bumpMap
    && !left.normalMap && !left.displacementMap;
}

function standardSurface(left: MeshLambertMaterial)
{
    return left.emissive.getHex() === 0 && left.side === FrontSide && !left.flatShading
    && !left.wireframe && left.fog && left.depthTest && left.depthWrite && left.colorWrite && !left.polygonOffset && !left.alphaTest
    && left.onBeforeCompile === Material.prototype.onBeforeCompile;

}

export const colourOf = (mat: Material) => (mat as MeshLambertMaterial).color?.getHex() ?? -1;

function attributes(member: Member)
{
    const first = member.mat as Material & { map?: unknown; vertexColors?: boolean };
    const names = ['position', 'normal', ...(first.map ? ['uv'] : []), ...(first.vertexColors ? ['color'] : [])];

    for (const name2 of names)
    {
        const at = member.geo.attributes[name2];

        if (!at || 'isInterleavedBufferAttribute' in at)
        {
            return null;
        }
    }

    return names;
}

export function moved(member: Member)
{
    const elements2 = member.o.matrixWorld.elements;
    const at        = member.at;

    for (let i = 0; i < MOVED_STEP_COUNT; i++)
    {
        if (elements2[i] !== at[i])
        {
            return true;
        }
    }

    return false;
}

export function leave(member: Member)
{
    const second = member.batch;

    if (second)
    {
        second.members.delete(member);
        dirty.add(second);

        if (member.state === 'in')
        {
            second.now = true;
            member.o.layers.mask = member.mask;
        }
    }

    if (member.state !== 'out')
    {
        member.strikes++;
    }

    member.state = 'out';
    member.batch = null;
}

export function join(member: Member)
{
    const names = attributes(member);

    if (!names)
    {
        member.strikes = Infinity;

        return;
    }

    const sphere = member.geo.boundingSphere ?? (member.geo.computeBoundingSphere(), member.geo.boundingSphere!);
    centre.copy(sphere.center).applyMatrix4(member.o.matrixWorld);
    const sig = names.map(label =>
    {
        const bufferAttribute = member.geo.attributes[label];

        return `${label}${bufferAttribute.itemSize}${bufferAttribute.array.constructor.name}${bufferAttribute.normalized}`;
    });
    const paint = plainColour(member.mat);
    const key   = `${paint ? 'paint' : member.mat.uuid}|${member.cast}|${member.recv}|${sig}|${Math.floor(centre.x / CELL)},${Math.floor(centre.z / CELL)}`;
    let second  = batches.get(key);

    if (!second)
    {
        batches.set(key, second = { key, mat: paint ? painted : member.mat, cast: member.cast, recv: member.recv, members: new Set(), mesh: null, now: false });
    }

    second.members.add(member);
    member.batch = second;
    member.state = 'joining';
    member.mask = member.o.layers.mask;
    dirty.add(second);
}

export function placed(member: Member): Placed
{
    const geometry2 = new BufferGeometry();
    const count2    = member.geo.attributes.position.count;

    for (const first of attributes(member)!)
    {
        geometry2.setAttribute(first, member.geo.attributes[first].clone());
    }

    geometry2.setIndex(member.geo.index ? member.geo.index.clone() : new BufferAttribute(Uint32Array.from({ length: count2 }, (_, i) => i), 1));

    placeTint();

    geometry2.applyMatrix4(member.o.matrixWorld);

    // turned inside out (scaled by a negative amount): wind its triangles the other way, as three.js would to draw it
    if (member.o.matrixWorld.determinant() < 0)
    {
        const ix = geometry2.index!;

        for (let i = 0; i + 2 < ix.count; i += 3)
        {
            const time = ix.getX(i + 1);
            ix.setX(i + 1, ix.getX(i + 2));
            ix.setX(i + 2, time);
        }
    }

    const copy: number | undefined = member.o.userData.shadowFrom as number | undefined;

    return { g: geometry2, own: copy ?? geometry2.index!.count, copy: copy !== undefined };

    function placeTint()
    {
        if (member.batch!.mat === painted && member.mat !== painted)
        {
            // its colour, a byte a channel (a colour from hex is a whole number of 255ths, so nothing's lost)
            tint.set(colourOf(member.mat));
            const count3     = geometry2.attributes.position.count;
            const uint8Array = new Uint8Array(count3 * 3);
            const radius     = Math.round(tint.r * 255);
            const gr         = Math.round(tint.g * 255);
            const second     = Math.round(tint.b * 255);

            for (let i = 0; i < count3; i++)
            {
                uint8Array[i * 3] = radius;
                uint8Array[i * 3 + 1] = gr;
                uint8Array[i * 3 + 2] = second;
            }

            geometry2.setAttribute('color', new BufferAttribute(uint8Array, 3, true));
        }
    }
}

export function merge({ parts, cast }: { parts: Placed[]; cast: boolean })
{
    let verts  = 0;
    let own    = 0;
    let shadow = 0;

    for (const part of parts)
    {
        verts += part.g.attributes.position.count;
        own += part.own;

        if (cast)
        {
            shadow += part.copy ? part.g.index!.count - part.own : part.own;
        }
    }

    const geometry2 = new BufferGeometry();

    applyAttributes();

    placePart2();

    return { g: geometry2, own, shadow };

    function applyAttributes()
    {
        for (const [label, a0] of Object.entries(parts[0].g.attributes) as [string, BufferAttribute][])
        {
            const Typed = a0.array.constructor as new (count2: number) => typeof a0.array;
            const out   = new Typed(verts * a0.itemSize);
            let at      = 0;

            for (const point of parts)
            {
                const first = point.g.attributes[label].array;
                out.set(first, at);
                at += first.length;
            }

            geometry2.setAttribute(label, new BufferAttribute(out, a0.itemSize, a0.normalized));
        }
    }

    function placePart2()
    {
        const index = verts > INDEX_VERTS_LIMIT ? new Uint32Array(own + shadow) : new Uint16Array(own + shadow);
        let base    = 0;
        let i       = 0;
        let j       = own;

        for (const part2 of parts)
        {
            const ix = part2.g.index!.array;

            for (let index2 = 0; index2 < part2.own; index2++)
            {
                index[i++] = ix[index2] + base;
            }

            if (cast)
            {
                { let index3 = part2.copy ? part2.own : 0;

                    for (let  end = part2.copy ? ix.length : part2.own; index3 < end; index3++)
                    {
                        index[j++] = ix[index3] + base;
                    }
                }
            }

            base += part2.g.attributes.position.count;
        }

        geometry2.setIndex(new BufferAttribute(index, 1));
    }
}
