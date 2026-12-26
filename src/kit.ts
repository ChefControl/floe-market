import { seededLuck } from './ecs/luck';
import {
    Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, CustomBlending, CylinderGeometry, Euler, ExtrudeGeometry,
    type ExtrudeGeometryOptions, Float32BufferAttribute, IcosahedronGeometry, LatheGeometry, type Material, Matrix3, Matrix4,
    Mesh, MeshLambertMaterial, type Object3D, OneFactor, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { highBuilt, isHigh, onQuality } from './graphics';
import { painted } from './render';
import { amount, capLight, onBlend, SNOWY, type Swatch } from './season';

const RBOX_ANGLE_LIMIT                             = 3;
const RBOX_THRESHOLD                               = 0.5;
const POLY_PTS_LENGTH                              = 4;
const XYZ_THRESHOLD_VALUE                          = 3;
const INDEX_VERTS_LIMIT                            = 65535;
const COMPACT_COLOR2_ITEM_SIZE_VALUE               = 3;
const PLAINER_SHAPE_RECORD_WIDTH_SEGMENTS_LIMIT    = 5;
const PLAINER_SHAPE_RECORD_RADIAL_SEGMENTS_LIMIT   = 6;
const PLAINER_SHAPE_RECORD_SEGMENTS_LIMIT          = 6;
const PLAINER_SHAPE_RECORD_RADIAL_SEGMENTS_LIMIT_2 = 3;
const PLAINER_SHAPE_RECORD_TUBULAR_SEGMENTS_LIMIT  = 10;
const PLAINER_SHAPE_RECORD_RADIAL_SEGMENTS_LIMIT_3 = 4;
const PLAINER_SHAPE_THRESHOLD_LIMIT                = 6;
const SEASON_LAYER_STEP_COUNT                      = 4;
const SHOW_FIRST_THRESHOLD                         = 0.01;
const SHOW_FIRST_THRESHOLD_2                       = 0.99;

export function shade(color2: number, factor: number)
{
    const ch = (scale2: number) => Math.min(255, Math.round(((color2 >> scale2) & 255) * factor));

    return ch(16) << 16 | ch(8) << 8 | ch(0);
}

export function mix(color2: number, to: number, factor: number)
{
    const ch = (scale2: number) => Math.round(((color2 >> scale2) & 255) * (1 - factor) + ((to >> scale2) & 255) * factor);

    return ch(16) << 16 | ch(8) << 8 | ch(0);
}

export const dice = seededLuck;

let scenery = dice(0x5CE4E);

export function quietly<Item>(callback: () => Item, callback2: () => number = scenery): Item
{
    const luck = Math.random;
    Math.random = callback2;

    try
    {
        return callback();
    }
    finally
    {
        Math.random = luck;
    }
}

// A number between a and b from the scenery's dice (use inside `quietly`, or anywhere: it never touches the luck).
export const jitter = (first: number, second: number) => first + scenery() * (second - first);

export function apart<Item>(callback: () => Item, callback2: () => number): Item
{
    const theirs = scenery;
    scenery = callback2;

    try
    {
        return quietly(callback, callback2);
    }
    finally
    {
        scenery = theirs;
    }
}

// ---------- shapes ----------
const boxes    = new Map<string, BufferGeometry>();
const bevelled = new WeakMap<BufferGeometry, number[]>();
const corner   = new Vector3();
const e1       = new Vector3();
const e2       = new Vector3();

export function rbox({ width, height: height2, depth: distance, radius: radius2 = 0.03 }: { width: number; height: number; depth: number; radius?: number })
{
    const key       = `${width},${height2},${distance},${radius2}`;
    const cachedBox = boxes.get(key);

    return finishBox();

    function finishBox()
    {
        if (cachedBox)
        {
            return cachedBox;
        }

        const half            = [width / 2, height2 / 2, distance / 2];
        const rr              = Math.min(radius2, ...half) * 0.999;
        const box             = new BoxGeometry(width, height2, distance);
        const position2       = box.attributes.position;
        const normal2         = box.attributes.normal;
        const UV              = box.attributes.uv;
        const pos: number[]   = [];
        const nor: number[]   = [];
        const uv: number[]    = [];
        const index: number[] = [];

        const geometry2 = new BufferGeometry();
        bevelVertices();

        geometry2.addGroup(36, index.length - 36, 0);
        boxes.set(key, geometry2);
        // its shadow is a plain box, a little in from the bevels so they never shade themselves
        bevelled.set(geometry2, [width - rr * 1.2, height2 - rr * 1.2, distance - rr * 1.2]);

        return geometry2;

        function bevelVertices()
        {
            for (let i = 0; i < position2.count; i++)
            {
                for (let angle = 0; angle < RBOX_ANGLE_LIMIT; angle++)
                {
                    const value = position2.getComponent(i, angle);
                    pos.push(Math.abs(normal2.getComponent(i, angle)) > RBOX_THRESHOLD ? value : value * (half[angle] - rr) / half[angle]);
                }

                nor.push(normal2.getX(i), normal2.getY(i), normal2.getZ(i));
                uv.push(UV.getX(i), UV.getY(i));
            }

            for (let index2 = 0; index2 < box.index!.count; index2++)
            {
                index.push(box.index!.getX(index2));
            }

            const poly = (pts: number[][], count2: number[]) =>
            {
                const base = pos.length / 3;

                for (const pt of pts)
                {
                    pos.push(...pt);
                    nor.push(...count2);
                    uv.push(0.5, 0.5);
                }

                e1.fromArray(pts[1]).sub(corner.fromArray(pts[0]));
                e2.fromArray(pts[2]).sub(corner);
                const flip = e1.cross(e2).dot(corner.fromArray(count2)) < 0;
                const tri  = (first: number, second: number, color2: number) => index.push(base + first, ...(flip ? [base + color2, base + second] : [base + second, base + color2]));
                tri(0, 1, 2);

                if (pts.length === POLY_PTS_LENGTH)
                {
                    tri(0, 2, 3);
                }
            };

            const inner = half.map(x => x - rr);
            const s2    = Math.SQRT1_2;
            const s3    = 1 / Math.sqrt(3);

            // the strips along the edges: between the faces on axes a and b, running along the third
            addSetAttribute();

            function addSetAttribute()
            {
                for (const [first, second] of [[0, 1], [0, 2], [1, 2]])
                {
                    const color2 = 3 - first - second;

                    for (const sa of [-1, 1])
                    {
                        for (const sb of [-1, 1])
                        {
                            const at = (va: number, vb: number, vc: number) =>
                            {
                                const point = [0, 0, 0];
                                point[first] = va;
                                point[second] = vb;
                                point[color2] = vc;

                                return point;
                            };

                            const count2 = [0, 0, 0];
                            count2[first] = sa * s2;
                            count2[second] = sb * s2;
                            poly([at(sa * half[first], sb * inner[second], -inner[color2]), at(sa * half[first], sb * inner[second], inner[color2]),
                                at(sa * inner[first], sb * half[second], inner[color2]), at(sa * inner[first], sb * half[second], -inner[color2])], count2);
                        }
                    }
                }

                // and the corners
                for (const sx of [-1, 1])
                {
                    for (const sy of [-1, 1])
                    {
                        for (const sz of [-1, 1])
                        {
                            poly([[sx * half[0], sy * inner[1], sz * inner[2]], [sx * inner[0], sy * half[1], sz * inner[2]], [sx * inner[0], sy * inner[1], sz * half[2]]],
                                [sx * s3, sy * s3, sz * s3]);
                        }
                    }
                }

                geometry2.setAttribute('position', new Float32BufferAttribute(pos, 3));
                geometry2.setAttribute('normal', new Float32BufferAttribute(nor, 3));
                geometry2.setAttribute('uv', new Float32BufferAttribute(uv, 2));
                geometry2.setIndex(index);

                for (const grp of box.groups)
                {
                    geometry2.addGroup(grp.start, grp.count, grp.materialIndex);
                }
            }
        }
    }
}

export const tube = ({ top, bottom, height: height2, sides = 8, open = false }: { top: number; bottom: number; height: number; sides?: number; open?: boolean }) =>
    new CylinderGeometry(top, bottom, height2, sides, 1, open);

const kitShapes = quietly(() => ({
    ball: new SphereGeometry(1, 7, 5),
    dot:  new SphereGeometry(1, 6, 4),
    dome: new SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2),
    post: tube({ top: 1, bottom: 1, height: 1, sides: 8 }),
    ring: new TorusGeometry(1, 0.12, 5, 14),
}));

export interface Piece { geo: BufferGeometry; c: number; m: Matrix4 }

const nm   = new Matrix3();
const tint = new Color();

function xyz(bufferAttribute: BufferGeometry['attributes'][string]): ArrayLike<number>
{
    if ((bufferAttribute as BufferAttribute).isBufferAttribute && bufferAttribute.itemSize === XYZ_THRESHOLD_VALUE && !bufferAttribute.normalized)
    {
        return bufferAttribute.array;
    }

    const out = new Float64Array(bufferAttribute.count * 3);

    for (let i = 0; i < bufferAttribute.count; i++)
    {
        out[i * 3] = bufferAttribute.getX(i);
        out[i * 3 + 1] = bufferAttribute.getY(i);
        out[i * 3 + 2] = bufferAttribute.getZ(i);
    }

    return out;
}

export function pack(pieces: Piece[])
{
    let verts = 0;
    let idx   = 0;

    for (const piece of pieces)
    {
        const count2 = piece.geo.attributes.position.count;
        verts += count2;
        idx += piece.geo.index?.count ?? count2;
    }

    const pos   = new Float32Array(verts * 3);
    const nor   = new Int8Array(verts * 3);
    const col   = new Uint8Array(verts * 3);
    const index = verts > INDEX_VERTS_LIMIT ? new Uint32Array(idx) : new Uint16Array(idx);
    let at      = 0;
    let ia      = 0;

    applyGeo();

    const geometry2 = new BufferGeometry();
    geometry2.setAttribute('position', new BufferAttribute(pos, 3));
    geometry2.setAttribute('normal', new BufferAttribute(nor, 3, true));
    geometry2.setAttribute('color', new BufferAttribute(col, 3, true));
    geometry2.setIndex(new BufferAttribute(index, 1));

    return geometry2;

    function applyGeo()
    {
        for (const point of pieces)
        {
            const position2 = point.geo.attributes.position;
            const index2    = point.geo.index;

            const applyElements2 = () =>
            {
                const ps        = xyz(position2);
                const ns        = xyz(point.geo.attributes.normal);
                const elements2 = point.m.elements;
                const elements3 = nm.getNormalMatrix(point.m).elements;
                tint.setHex(point.c);
                const radius2 = Math.round(tint.r * 255);
                const gr      = Math.round(tint.g * 255);
                const second  = Math.round(tint.b * 255);

                applyBase();

                function applyBase()
                {
                    for (let i = 0; i < position2.count; i++, at++)
                    {
                        const j      = i * 3;
                        const object = at * 3;

                        const applyRound = () =>
                        {
                            const x     = ps[j];
                            const y     = ps[j + 1];
                            const z     = ps[j + 2];
                            const width = 1 / (elements2[3] * x + elements2[7] * y + elements2[11] * z + elements2[15]);
                            pos[object] = (elements2[0] * x + elements2[4] * y + elements2[8] * z + elements2[12]) * width;
                            pos[object + 1] = (elements2[1] * x + elements2[5] * y + elements2[9] * z + elements2[13]) * width;
                            pos[object + 2] = (elements2[2] * x + elements2[6] * y + elements2[10] * z + elements2[14]) * width;
                            const first    = ns[j];
                            const color2   = ns[j + 1];
                            const distance = ns[j + 2];
                            const nx       = elements3[0] * first + elements3[3] * color2 + elements3[6] * distance;
                            const ny       = elements3[1] * first + elements3[4] * color2 + elements3[7] * distance;
                            const nz       = elements3[2] * first + elements3[5] * color2 + elements3[8] * distance;
                            const factor   = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
                            nor[object] = Math.round(nx * factor * 127);
                            nor[object + 1] = Math.round(ny * factor * 127);
                            nor[object + 2] = Math.round(nz * factor * 127);
                            col[object] = radius2;
                            col[object + 1] = gr;
                            col[object + 2] = second;
                        };

                        applyRound();
                    }

                    const base = at - position2.count;

                    if (index2)
                    {
                        { let index3 = 0;

                            for (let  ix = index2.array; index3 < index2.count; index3++)
                            {
                                index[ia++] = ix[index3] + base;
                            }
                        }
                    }
                    else
                    {
                        for (let index4 = 0; index4 < position2.count; index4++)
                        {
                            index[ia++] = base + index4;
                        }
                    }
                }
            };

            applyElements2();
        }
    }
}

pack.count = (pieces: Piece[]) => pieces.reduce((total, piece) => total + (piece.geo.index?.count ?? piece.geo.attributes.position.count), 0);

export function compact(geometry2: BufferGeometry)
{
    const normal2 = geometry2.attributes.normal;
    const color2  = geometry2.attributes.color;

    if (!normal2 || !color2 || color2.itemSize !== COMPACT_COLOR2_ITEM_SIZE_VALUE || !(normal2.array instanceof Float32Array) || !(color2.array instanceof Float32Array))
    {
        return;
    }

    const ns  = normal2.array;
    const cs  = color2.array;
    const nor = new Int8Array(ns.length);
    const col = new Uint8Array(cs.length);

    for (let i = 0; i < ns.length; i++)
    {
        nor[i] = Math.round(ns[i] * 127);
        col[i] = Math.round(cs[i] * 255);
    }

    geometry2.setAttribute('normal', new BufferAttribute(nor, 3, true));
    geometry2.setAttribute('color', new BufferAttribute(col, 3, true));
}

const SPECK   = 0.07;
const plainer = new WeakMap<BufferGeometry, BufferGeometry | null>();

// The plainer shape `geo` casts its shadow as (itself when it's plain already), made once.
function plainShape(geo: BufferGeometry): BufferGeometry
{
    let point = plainer.get(geo);

    if (point === undefined)
    {
        plainer.set(geo, point = quietly(() => plainerShape(geo)));
    }

    return point ?? geo;
}

export const shadowsOf = (...geos: BufferGeometry[]) =>
{
    geos.forEach(plainShape);
};

function plainerShape(geo: BufferGeometry): BufferGeometry | null
{
    const record = (geo as BufferGeometry & { parameters?: Record<string, never> }).parameters ?? {};
    const box    = bevelled.get(geo);

    if (box)
    {
        return new BoxGeometry(...box);
    }

    if (geo instanceof SphereGeometry && record.widthSegments > PLAINER_SHAPE_RECORD_WIDTH_SEGMENTS_LIMIT)
    {
        return new SphereGeometry(record.radius, 5, Math.min(record.heightSegments, record.thetaLength < 2 ? 2 : 3), record.phiStart, record.phiLength, record.thetaStart, record.thetaLength);
    }

    if (geo instanceof CylinderGeometry && record.radialSegments > PLAINER_SHAPE_RECORD_RADIAL_SEGMENTS_LIMIT)
    {
        return new CylinderGeometry(record.radiusTop, record.radiusBottom, record.height, 6, 1, record.openEnded, record.thetaStart, record.thetaLength);
    }

    if (geo instanceof LatheGeometry && record.segments > PLAINER_SHAPE_RECORD_SEGMENTS_LIMIT)
    {
        return new LatheGeometry(record.points, 6, record.phiStart, record.phiLength);
    }

    if (geo instanceof TorusGeometry && (record.radialSegments > PLAINER_SHAPE_RECORD_RADIAL_SEGMENTS_LIMIT_2 || record.tubularSegments > PLAINER_SHAPE_RECORD_TUBULAR_SEGMENTS_LIMIT))
    {
        return new TorusGeometry(record.radius, record.tube, 3, Math.min(record.tubularSegments, 10), record.arc);
    }

    return finishExtrudeGeometryOptions();

    function finishExtrudeGeometryOptions()
    {
        if (geo instanceof TubeGeometry && record.radialSegments > PLAINER_SHAPE_RECORD_RADIAL_SEGMENTS_LIMIT_3)
        {
            return new TubeGeometry(record.path, Math.max(2, Math.ceil(record.tubularSegments / 2)), record.radius, 4, record.closed);
        }

        if (geo instanceof IcosahedronGeometry && record.detail > 0)
        {
            return new IcosahedronGeometry(record.radius, 0);
        }

        const extrudeGeometryOptions = record.options as ExtrudeGeometryOptions | undefined;

        if (geo instanceof ExtrudeGeometry && extrudeGeometryOptions && !extrudeGeometryOptions.extrudePath && (extrudeGeometryOptions.bevelEnabled || (extrudeGeometryOptions.curveSegments ?? 12) > PLAINER_SHAPE_THRESHOLD_LIMIT))
        {
            // square-edged, through the middle of where its bevels were
            const bevel = extrudeGeometryOptions.bevelEnabled ? extrudeGeometryOptions.bevelThickness ?? 0.2 : 0;

            return new ExtrudeGeometry(record.shapes, { ...extrudeGeometryOptions, curveSegments: Math.min(extrudeGeometryOptions.curveSegments ?? 12, 6), bevelEnabled: false, depth: (extrudeGeometryOptions.depth ?? 1) + bevel })
                .translate(0, 0, -bevel / 2);
        }

        return null;
    }
}

const sizes = new WeakMap<BufferGeometry, Vector3>();
const span  = new Vector3();

function shadowOf(pieces: Piece[])
{
    const out: Piece[] = [];

    for (const piece of pieces)
    {
        let size = sizes.get(piece.geo);

        if (!size)
        {
            sizes.set(piece.geo, size = new Box3().setFromBufferAttribute(piece.geo.attributes.position as BufferAttribute).getSize(new Vector3()));
        }

        const elements2 = piece.m.elements;
        span.set(size.x * Math.hypot(elements2[0], elements2[1], elements2[2]), size.y * Math.hypot(elements2[4], elements2[5], elements2[6]), size.z * Math.hypot(elements2[8], elements2[9], elements2[10]));

        if (Math.max(span.x, span.y, span.z) < SPECK)
        {
            continue;
        }

        out.push({ ...piece, geo: plainShape(piece.geo) });
    }

    return out;
}

export function baked({ pieces, cast, material = painted }: { pieces: Piece[]; cast: boolean; material?: Material })
{
    if (!cast)
    {
        const mesh2 = new Mesh(pack(pieces), material);
        mesh2.receiveShadow = true;
        mesh2.userData.baked = true;

        return mesh2;
    }

    const geometry2 = pack([...pieces, ...shadowOf(pieces)]);
    const own       = pack.count(pieces);
    const mesh3     = new Mesh(geometry2, material);
    mesh3.receiveShadow = true;
    mesh3.userData.baked = true;
    castFromRest(mesh3, own);

    return mesh3;
}

// Draws the first `own` corners of its shape, and throws its shadow from the plainer shape after them.
export function castFromRest(mesh2: Mesh, own: number)
{
    const { geometry } = mesh2;
    geometry.setDrawRange(0, own);
    mesh2.castShadow = true;
    mesh2.userData.shadowFrom = own; // where its shadow's copy starts (batch.ts keeps it when it merges this)
    mesh2.onBeforeShadow = () => geometry.setDrawRange(own, Infinity);
    mesh2.onAfterShadow = () => geometry.setDrawRange(0, own);
}

type V3 = [x: number, y: number, z: number];
const rotation = new Quaternion();
const angles   = new Euler();
const p3       = new Vector3();
const s3       = new Vector3();

export class Build
{
    readonly pieces: Piece[] = [];

    add({ geo, color: color2, x, y, z, rot, scale }: { geo: BufferGeometry; color: number; x: number; y: number; z: number; rot?: V3 | null; scale?: V3 | number })
    {
        const sc = typeof scale === 'number' ? [scale, scale, scale] as V3 : scale ?? [1, 1, 1];
        rotation.setFromEuler(angles.set(...(rot ?? [0, 0, 0])));
        this.pieces.push({ geo, c: color2, m: new Matrix4().compose(p3.set(x, y, z), rotation, s3.set(...sc)) });

        return this;
    }

    addAll(build: Build, matrix: Matrix4)
    {
        for (const piece of build.pieces)
        {
            this.pieces.push({ ...piece, m: matrix.clone().multiply(piece.m) });
        }

        return this;
    }
    get empty()
    {
        return !this.pieces.length;
    }

    mesh({ cast = true, material = painted }: { cast?: boolean; material?: MeshLambertMaterial } = {})
    {
        return baked({ pieces: this.pieces, cast, material });
    }
}

export const at = ({ x, y, z, ry = 0 }: { x: number; y: number; z: number; ry?: number }) =>
    new Matrix4().compose(p3.set(x, y, z), rotation.setFromEuler(angles.set(0, ry, 0)), s3.set(1, 1, 1));

export function detail(low: Object3D | null, high: Object3D | null)
{
    if (high)
    {
        letGo(high);
    }

    const show = () =>
    {
        const enabled = isHigh();

        if (low)
        {
            low.visible = !enabled;
        }

        if (high)
        {
            high.visible = enabled;
        }
    };

    show();
    onQuality(show);
}

// Adds what's drawn only on High (graphics.ts) to `to`, built off the game's luck, with its Low version (if any).
export function high(to: Object3D, build: () => Object3D, low?: Object3D | null)
{
    const object = quietly(build);
    to.add(object);
    detail(low ?? null, object);

    return object;
}

let nothing: BufferGeometry | undefined;

export function letGo(high: Object3D)
{
    if (highBuilt)
    {
        return;
    }

    nothing ??= quietly(() => new BufferGeometry().setAttribute('position', new Float32BufferAttribute([], 3)), dice(0x5907A70));
    high.traverse(object =>
    {
        if (!(object instanceof Mesh && object.userData.baked))
        {
            return;
        }

        object.geometry = nothing!;
        object.onBeforeShadow = Mesh.prototype.onBeforeShadow;
        object.onAfterShadow = Mesh.prototype.onAfterShadow;
    });
}

const layers = new Map<Material, Map<string, MeshLambertMaterial>>();

export function seasonLayer(mesh2: Mesh, swatch: Swatch)
{
    const base  = mesh2.material as MeshLambertMaterial;
    const kinds = layers.get(base) ?? new Map<string, MeshLambertMaterial>();
    layers.set(base, kinds);
    let material = kinds.get(`${swatch}`);

    if (material)
    {
        for (let i = 0; i < SEASON_LAYER_STEP_COUNT; i++)
        {
            Math.random();
        }
    } // the dice its own copy once took, so what's built after looks the same
    else
    {
        kinds.set(`${swatch}`, material = base.clone());
    }

    mesh2.material = material;

    return fadeWithSeasons(mesh2, material, swatch);
}

// Shows a mesh as far as `swatch` says for the season. Its material is its own, or shared with what fades the same way.
export function fadeWithSeasons(mesh2: Mesh, material: Material, swatch: Swatch)
{
    // three.js would compile it as solid while it's all there, and then it never fades: it goes in one frame
    material.blending = CustomBlending;
    material.blendSrcAlpha = OneFactor;

    const show = () =>
    {
        const first = amount(swatch);
        mesh2.visible = first > SHOW_FIRST_THRESHOLD;
        material.transparent = first < SHOW_FIRST_THRESHOLD_2;
        material.opacity = first;
    };

    show();
    onBlend(show);

    return mesh2;
}

// Snow on something: there in winter only, and as cool in the evening as the snow on the ground.
export function snowLayer(snow: Mesh)
{
    const layer = seasonLayer(snow, SNOWY);
    (layer.material as MeshLambertMaterial).color = capLight;

    return layer;
}

export { kitShapes as K };
