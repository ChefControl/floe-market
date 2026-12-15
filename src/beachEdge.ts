import {
    BufferGeometry, DataTexture, Float32BufferAttribute, Group, LinearFilter, Mesh, MeshLambertMaterial, PlaneGeometry, RepeatWrapping,
    RGBAFormat, SRGBColorSpace,
} from 'three';
import { highBuilt, isHigh, isPotato, onQuality } from './graphics';
import { dice } from './kit';
import { BAY, BEACH } from './layout';
import { C } from './palette';
import { amount, onBlend, PAL, seasonal, type Swatch } from './season';

const SAND_EDGE_THRESHOLD         = 0.01;
const SAND_EDGE_THRESHOLD_2       = 0.97;
const SAND_EDGE_BLADES_COUNT      = 420;
const SAND_EDGE_SCALE_THRESHOLD   = 0.1;
const SAND_EDGE_SCALE_THRESHOLD_2 = 0.75;
const SAND_EDGE_BLADES_COUNT_2    = 6;
const THAW_FACTOR_THRESHOLD       = 0.01;

const SNOWY: Swatch = [1, 0, 0, 0];

const STEP  = 0.3;
const NORTH = BEACH.z0 - 46;
const FADE  = 1.1;

const KERB = 14.2 - 1.3 - 0.15;

const CUT = 0.92;

function smoothed(dataTexture: DataTexture)
{
    dataTexture.magFilter = dataTexture.minFilter = LinearFilter;
    dataTexture.needsUpdate = true;

    return dataTexture;
}

const smooth = (first: number, second: number, x: number) =>
{
    const factor = Math.max(0, Math.min(1, (x - first) / (second - first)));

    return factor * factor * (3 - 2 * factor);
};

export function sandEdge(lo: Mesh, hi: Mesh, wetStrip: Mesh)
{
    const roll = dice(0x5A4DE);
    // a line that wanders: offsets a couple of metres apart, smoothed between (-0.5 to 0.5)
    const wob = Array.from({ length: 96 }, () => roll() - 0.5);

    const wander = (z: number, every: number, from = 0) =>
    {
        const progress = (z - NORTH) / every;
        const i        = Math.floor(progress);
        const item     = progress - i;
        const scale    = item * item * (3 - 2 * item);

        return wob[(i + from) % 96] * (1 - scale) + wob[(i + 1 + from) % 96] * scale;
    };

    const edgeX = (z: number) =>
    {
        const factor = smooth(BEACH.z0 - 1, BEACH.z0 - 30, z);
        const beach  = BEACH.x1 - 0.5 + wander(z, 2.3) * 0.8 + wander(z, 0.7, 40) * 0.18;
        const coast  = BAY.x1 + 1.5 + wander(z, 3.1, 20) * 1.2;

        return beach * (1 - factor) + coast * factor;
    };

    const sand = (x: number, z: number) => (1 - smooth(-FADE * 0.25, FADE * 0.75, x - edgeX(z))) * (1 - smooth(KERB - 0.25, KERB, x));

    // ---- the beach's own sand, cut to that line: where there's less than CUT of it, it's not drawn ----
    const width    = BEACH.x1 - BEACH.x0;
    const distance = BEACH.z1 - BEACH.z0;

    return finishGeo();

    function finishGeo()
    {
        applyCutData();

        function applyCutData()
        {
            const CW      = 64;
            const CH      = 256;
            const cutData = new Uint8Array(CW * CH * 4);

            for (let row = 0; row < CH; row++)
            {
                for (let px = 0; px < CW; px++)
                {
                    const first = Math.round(sand(BEACH.x0 + (px + 0.5) / CW * width, BEACH.z1 - (row + 0.5) / CH * distance) * 255);
                    const i     = (row * CW + px) * 4;
                    cutData[i] = cutData[i + 1] = cutData[i + 2] = first;
                    cutData[i + 3] = 255;
                }
            }

            const cut = smoothed(new DataTexture(cutData, CW, CH, RGBAFormat));

            for (const mesh of [lo, hi])
            {
                // (a copy: Low's sand is the palette's shared colour)
                const mat = (mesh.material as MeshLambertMaterial).clone();
                mat.alphaMap = cut;
                mat.alphaTest = CUT;
                mesh.material = mat;
            }
        }

        // the beach's High picture carries on north in the soft sand (its ripples and grains at the same size)
        const picture = (hi.material as MeshLambertMaterial).map!;
        picture.wrapS = picture.wrapT = RepeatWrapping;
        picture.needsUpdate = true;

        // ---- the soft sand: a grid of little squares, each corner as sandy as the place says, wet by the water ----
        const pos: number[] = [];
        const col: number[] = [];
        const uv: number[]  = [];
        const inBeach       = (x: number, z: number) => x > BEACH.x0 && x < BEACH.x1 && z > BEACH.z0 && z < BEACH.z1;

        addCorner();

        function addCorner()
        {
            const corner = (x: number, z: number) =>
            {
                pos.push(x, 0, z);
                col.push(1, 1, 1, sand(x, z));
                uv.push((x - BEACH.x0) / width, 1 - (z - BEACH.z0) / distance);
            };

            for (let z = NORTH; z < BEACH.z1; z += STEP)
            {
                for (let x = BAY.x1; x < KERB; x += STEP)
                {
                    const x1    = Math.min(KERB, x + STEP);
                    const z1    = Math.min(BEACH.z1, z + STEP);
                    const scale = [sand(x, z), sand(x1, z), sand(x, z1), sand(x1, z1)];

                    if (Math.max(...scale) < SAND_EDGE_THRESHOLD)
                    {
                        continue;
                    }

                    // (not where the beach's own sand lies whole over it)
                    if (Math.min(...scale) > SAND_EDGE_THRESHOLD_2 && inBeach(x, z) && inBeach(x1, z1))
                    {
                        continue;
                    }

                    for (const [px, pz] of [[x, z], [x, z1], [x1, z1], [x, z], [x1, z1], [x1, z]])
                    {
                        corner(px, pz);
                    }
                }
            }
        }

        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
        geo.setAttribute('color', new Float32BufferAttribute(col, 4));
        geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
        const mat  = new MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false });
        const soft = new Mesh(geo, mat);

        return finishLook();

        function finishLook()
        {
            soft.position.y = 0.0035;
            soft.renderOrder = -1;
            soft.receiveShadow = true;

            // as the beach's sand is on each setting: its picture on High, the plain colour on Low
            const look = () =>
            {
                mat.map = isHigh() ? picture : null;
                mat.color.setHex(isHigh() ? 0xFFFFFF : C.sand);
                mat.needsUpdate = true;
            };

            look();
            onQuality(look);

            const WET_W  = 2.0;
            const wetLen = BEACH.shore - NORTH;

            const lap     = (z: number) => 1.0 + wander(z, 1.9, 60) * 0.6 + Math.abs(Math.sin(z * 0.9 + wander(z, 4.3, 10) * 3)) * 0.3;
            const WW      = 32;
            const WH      = 1024;
            const wetData = new Uint8Array(WW * WH * 4);

            const { wetMat, wet } = makeWet();

            function makeWet()
            {
                applyWetSand();

                function applyWetSand()
                {
                    for (let row = 0; row < WH; row++)
                    {
                        // (rows from the south end up, as above)
                        const z     = BEACH.shore - (row + 0.5) / WH * wetLen;
                        const reach = lap(z);

                        for (let px = 0; px < WW; px++)
                        {
                            const out = (px + 0.5) / WW * WET_W;
                            const i   = (row * WW + px) * 4;
                            // wet through by the water, drying out over the last stretch of its reach; and only where there's sand
                            const first2 = (1 - smooth(reach * 0.55, reach, out)) * sand(BAY.x1 + out, z) * smooth(NORTH, NORTH + 4, z);
                            wetData[i] = C.wetSand >> 16;
                            wetData[i + 1] = C.wetSand >> 8 & 255;
                            wetData[i + 2] = C.wetSand & 255;
                            wetData[i + 3] = Math.round(first2 * 255);
                        }
                    }
                }

                const wetTex = smoothed(new DataTexture(wetData, WW, WH, RGBAFormat));
                wetTex.colorSpace = SRGBColorSpace;
                const wetMat = new MeshLambertMaterial({ map: wetTex, transparent: true, depthWrite: false });
                const wet    = new Mesh(new PlaneGeometry(WET_W, wetLen), wetMat);
                wet.rotation.x = -Math.PI / 2;
                wet.position.set(BAY.x1 + WET_W / 2, wetStrip.position.y, NORTH + wetLen / 2);
                // (after the soft sand, before anything else see-through)
                wet.renderOrder = -0.5;
                wet.receiveShadow = true;
                wetStrip.visible = false;

                return { wetMat, wet };
            }

            return finishGrassGeo();

            function finishGrassGeo()
            {
                const blades: number[] = [];

                addRoll();

                function addRoll()
                {
                    for (let i = 0; highBuilt && i < SAND_EDGE_BLADES_COUNT; i++)
                    {
                        const z      = NORTH + 4 + roll() * (BEACH.z1 - NORTH - 5);
                        const x      = edgeX(z) + (roll() - 0.3) * 1.1;
                        const scale2 = sand(x, z);

                        if (x < BAY.x1 + 0.7 || x > KERB - 0.1 || scale2 < SAND_EDGE_SCALE_THRESHOLD || scale2 > SAND_EDGE_SCALE_THRESHOLD_2)
                        {
                            continue;
                        }

                        for (let index = 0; index < SAND_EDGE_BLADES_COUNT_2; index++)
                        {
                            const angle  = roll() * Math.PI * 2;
                            const lean   = 0.12 + roll() * 0.12;
                            const height = 0.28 + roll() * 0.22;
                            const wdt    = 0.035;
                            const bx     = x + Math.cos(angle) * 0.06;
                            const bz     = z + Math.sin(angle) * 0.06;
                            const tx     = bx + Math.cos(angle) * lean;
                            const tz     = bz + Math.sin(angle) * lean;
                            const px     = -Math.sin(angle) * wdt;
                            const pz     = Math.cos(angle) * wdt;
                            // both faces, so it shows from either side
                            blades.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, tx, height, tz, bx + px, 0, bz + pz, bx - px, 0, bz - pz, tx, height, tz);
                        }
                    }
                }

                const grassGeo = new BufferGeometry();
                grassGeo.setAttribute('position', new Float32BufferAttribute(blades, 3));
                grassGeo.computeVertexNormals();
                // (dry straw through the snow and in autumn, green like the bushes in between)
                const grass = new Mesh(grassGeo, seasonal([C.rope, PAL.bush[1], PAL.bush[2], C.rope]));

                const group = new Group();
                group.name = 'beachEdge';
                group.add(soft, wet, grass);

                for (const mesh2 of [soft, wet, grass])
                {
                    mesh2.raycast = () =>
                    {};
                }

                const lean = () =>
                {
                    grass.visible = !isPotato();
                };

                lean();
                onQuality(lean);

                // under the snow in winter, like the rest of the ground
                const thaw = () =>
                {
                    const factor = 1 - amount(SNOWY);
                    mat.opacity = wetMat.opacity = factor;
                    soft.visible = wet.visible = factor > THAW_FACTOR_THRESHOLD;
                };

                thaw();
                onBlend(thaw);

                return group;
            }
        }
    }
}
