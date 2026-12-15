import { BackSide, BufferGeometry, Color, ConeGeometry, DoubleSide, Euler, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, RepeatWrapping, SphereGeometry, Vector3 } from 'three';
import { highBuilt, isPotato, onQuality } from './graphics';
import { apart, dice, seasonLayer } from './kit';
import { C } from './palette';
import { canvasTex, scene, sky } from './render';
import { amount, FLOE_SIZE, onBlend, PAL, seasonal } from './season';
import { village } from './village';
import { ACROSS, ANGLE_STEP_COUNT, BACKDROP_NIGHT_FACTOR_THRESHOLD, BACKDROP_NIGHT_FACTOR_THRESHOLD_2, BACKDROP_STEP_COUNT, BACKDROP_Y_THRESHOLD, DASH, FROM, GULLS, HILL_DEPTH, JOIN, PARKED, PLACE_BERGS_FACTOR_THRESHOLD, ROUND, SUMMER, TO, TRI_COL_COUNT, backdrop, evenly, facets, footR, merge, onHills, pave, rad, ridge, ringAt, ringDir, smooth, waves } from './landscape';

export { backdrop, roadOn } from './landscape';

apart(() =>
{
    const matrix   = new Matrix4();
    const rotation = new Quaternion();
    const up       = new Vector3(0, 1, 0);
    const point    = new Vector3();
    const vector   = new Vector3();
    const tmp      = new Color();

    addAddAddAddPine();

    function addAddAddAddPine()
    {
        addAddAddPine();

        function addAddAddPine()
        {
            {
                const right         = 150;
                const geo           = new SphereGeometry(right, 24, 9, 0, Math.PI * 2, 0, Math.PI * 0.58);
                const at            = geo.attributes.position;
                const col: number[] = [];
                const zenith        = new Color(0.66, 0.83, 1);
                const white         = new Color(1, 1, 1);

                for (let i = 0; i < at.count; i++)
                {
                    tmp.copy(white).lerp(zenith, smooth(0.03, 0.8, at.getY(i) / right));
                    col.push(tmp.r, tmp.g, tmp.b);
                }

                geo.setAttribute('color', new Float32BufferAttribute(col, 3));
                const mat  = new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthTest: false, depthWrite: false });
                const dome = new Mesh(geo, mat);
                dome.renderOrder = -1000;
                dome.frustumCulled = false;

                dome.position.y = PARKED;

                dome.onBeforeRender = (_r, sc, cam) =>
                {
                    if (sc.background instanceof Color)
                    {
                        mat.color.copy(sc.background);
                    }

                    dome.matrixWorld.makeTranslation(cam.position.x, cam.position.y, cam.position.z);
                };

                backdrop.sky.add(dome);
            }

            addAddPine();

            function addAddPine()
            {
                {
                    const pos: number[] = [];
                    const col: number[] = [];

                    const corner = (i: number, j: number) =>
                    {
                        // (pushed about a little off the grid, but for the foot and the far side)
                        const inner = j > 0 && j < ACROSS ? 1 : 0;
                        const first = FROM + (TO - FROM) * i / ROUND + inner * 0.55 * Math.sin(j * 1.9 + i * 0.83);
                        const time2 = j / ACROSS + inner * 0.03 * Math.sin(i * 1.3 + j);
                        const shade = j === 0 ? 0.94 : 0.86 + 0.07 * (1 + Math.sin(i * 0.9 + j * 2.3));

                        return { at: onHills(first, time2), shade };
                    };

                    const addCorner = () =>
                    {
                        for (let i = 0; i < ROUND; i++)
                        {
                            for (let j = 0; j < ACROSS; j++)
                            {
                                const first    = corner(i, j);
                                const second   = corner(i + 1, j);
                                const color2   = corner(i, j + 1);
                                const distance = corner(i + 1, j + 1);

                                for (const value of (i + j) % 2 ? [first, second, color2, color2, second, distance] : [first, second, distance, first, distance, color2])
                                {
                                    pos.push(...value.at);
                                    col.push(value.shade, value.shade, value.shade);
                                }
                            }
                        }
                    };

                    addCorner();

                    const mat = seasonal(PAL.ground);
                    mat.vertexColors = true;
                    backdrop.hills.add(new Mesh(facets(pos, col), mat));
                }

                const roll                      = dice(0xB1C4D);
                const tiers                     = [0, 1].map(() => new ConeGeometry(1, 1, 5, 1, true).toNonIndexed());
                const parts: BufferGeometry[][] = [[], []];

                addPine();

                function addPine()
                {
                    const pine = ({ x, y, z, size, turn, shadeOf }: { x: number; y: number; z: number; size: number; turn: number; shadeOf: number }) =>
                    {
                        // (none on a load that starts on Potato, which leaves the far pines out: below)
                        if (!highBuilt)
                        {
                            return;
                        }

                        for (let time2 = 0; time2 < 2; time2++)
                        {
                            rotation.setFromAxisAngle(up, turn * 6 + time2);
                            matrix.compose(point.set(x, y + size * (0.75 + time2 * 0.8), z), rotation, vector.set(size * (0.95 - time2 * 0.3), size * 1.5, size * (0.95 - time2 * 0.3)));
                            parts[(shadeOf + time2) % 2].push(tiers[time2].clone().applyMatrix4(matrix));
                        }
                    };

                    const grove = (first2: number) => 0.07 + 0.93 * smooth(0.4, 0.62, 0.5 + 0.35 * Math.sin(rad(first2) * 9 + 0.7) + 0.2 * Math.sin(rad(first2) * 23 + 2.1));

                    { let angle = FROM + 8;

                        const applyRoll = () =>
                        {
                            for (let  index2 = 0; angle < TO - 8; angle += 0.16, index2++)
                            {
                                if (roll() > grove(angle) * 0.8)
                                {
                                    continue;
                                }

                                // somewhere up the slopes, more of them low down; none where the land's flat (the roads' dips, the foot)
                                const time2     = 0.1 + Math.pow(roll(), 1.3) * 0.82;
                                const aa        = angle + (roll() - 0.5) * 0.6;
                                const [x, y, z] = onHills(aa, time2);
                                const size      = 0.5 + roll() * roll() * 0.9;

                                if (y < BACKDROP_Y_THRESHOLD)
                                {
                                    continue;
                                }

                                pine({ x, y: y - 0.1, z, size, turn: roll(), shadeOf: index2 });

                                // (and often a smaller one beside it)
                                if (index2 % 3 === 0)
                                {
                                    const [x2, y2, z2] = onHills(aa + 0.5, time2 + 0.03);

                                    if (y2 > BACKDROP_Y_THRESHOLD)
                                    {
                                        pine({ x: x2, y: y2 - 0.1, z: z2, size: size * 0.7, turn: (index2 * 0.37) % 1, shadeOf: index2 + 1 });
                                    }
                                }
                            }
                        };

                        applyRoll();
                    }

                    // ---------- the village, east past her house (village.ts) ----------
                    let nth = 0;
                    backdrop.town.add(village((x, z, size) => pine({ x, y: 0, z, size, turn: (nth * 0.37) % 1, shadeOf: nth++ })));
                    // (the pines' own seasonal colours, as world.ts' trees: their needles turn red and orange in autumn)
                    [PAL.pine, PAL.pine2].forEach((color3, i) =>
                    {
                        if (parts[i].length)
                        {
                            backdrop.pines.add(new Mesh(merge(parts[i]), seasonal(color3)));
                        }
                    });
                }
            }
        }

        {
            const pos: number[] = [];
            const col: number[] = [];
            const snow          = new Color(C.ice);
            const near          = new Color(C.steel);
            const far           = new Color(C.steel).lerp(snow, 0.45);
            const tintOf        = (rock: Color) => (factor: number, count2: number) => tmp.copy(rock).lerp(snow, smooth(0.58, 0.74, factor + 0.07 * Math.sin(count2 * 0.011)));
            ridge({ pos, col, seg: 150, callback: first2 => 127 + waves(first2, [[5, 3, 0.4]]), callback2: first2 => 30 + waves(first2, [[8, 4, 2.6], [5, 9, 0.2], [3, 21, 4.0], [2, 37, 1.1]]), depth: 24, tint: tintOf(far) });
            // (the near row stands back from the hills by the width of the valley the road runs in)
            ridge({ pos, col, seg: 170, callback: first2 => footR(first2) + HILL_DEPTH + 4.8 + 20, callback2: first2 => 18 + waves(first2, [[6, 6, 0.9], [3.5, 13, 3.3], [2.5, 27, 1.7], [1.5, 43, 0.3]]), depth: 20, tint: tintOf(near) });
            // the road behind the hills, from where the roads' north ends join it round to where their south ends do
            const ring: [number, number][] = [];

            for (let angle2 = -JOIN; angle2 < JOIN; angle2 += 0.5)
            {
                ring.push(ringAt(angle2));
            }

            ring.push(ringAt(JOIN));
            pave({ pos, col, line: evenly(ring, DASH), dx: 0, startDir: ringDir(-JOIN), endDir: ringDir(JOIN) });
            backdrop.peaks.add(new Mesh(facets(pos, col), new MeshLambertMaterial({ vertexColors: true })));
        }
    }

    {
        const pos: number[] = [];
        const col: number[] = [];

        const addBoat = () =>
        {
            const tri = ({ first2, second2, color: color3, cc }: { first2: number[]; second2: number[]; color: number[]; cc: Color }) =>
            {
                pos.push(...first2, ...second2, ...color3);

                for (let i = 0; i < TRI_COL_COUNT; i++)
                {
                    col.push(cc.r, cc.g, cc.b);
                }
            };

            const paper = new Color(C.paper);
            const wood  = new Color(C.timber);

            const boat = ({ x, z, turn, factor, hc, gaff = false }: { x: number; z: number; turn: number; factor: number; hc: Color; gaff?: boolean }) =>
            {
                const cs      = Math.cos(turn);
                const sn      = Math.sin(turn);
                const compute = (progress: number, y: number, width: number) => [x + (progress * cs - width * sn) * factor, y * factor, z + (progress * sn + width * cs) * factor];
                // a hull drawn in to its bow (+u), a strake in white along it
                const loser  = 1.7;
                const winner = 0.55;
                const hull   = [[-loser, -winner], [0.5, -winner], [loser, 0], [0.5, winner], [-loser, winner]];

                for (let i = 0; i < hull.length; i++)
                {
                    const [u0, w0] = hull[i];
                    const [u1, w1] = hull[(i + 1) % hull.length];
                    tri({ first2: compute(u0, 0.45, w0), second2: compute(u0 * 0.9, 0, w0 * 0.6), color: compute(u1, 0.45, w1), cc: hc });
                    tri({ first2: compute(u1, 0.45, w1), second2: compute(u0 * 0.9, 0, w0 * 0.6), color: compute(u1 * 0.9, 0, w1 * 0.6), cc: hc });
                    tri({ first2: compute(0, 0.45, 0), second2: compute(u0, 0.45, w0), color: compute(u1, 0.45, w1), cc: wood });
                }

                // the mainsail and the jib, both sides
                const sails = ({ at, height, back, fore }: { at: number; height: number; back: number; fore: number }) =>
                {
                    for (const side of [1, -1])
                    {
                        tri({ first2: compute(at - 0.05, 0.6, 0), second2: side > 0 ? compute(at - back, 0.7, 0) : compute(at - 0.05, height, 0), color: side > 0 ? compute(at - 0.05, height, 0) : compute(at - back, 0.7, 0), cc: paper });
                        tri({ first2: compute(at + 0.08, 0.6, 0), second2: side > 0 ? compute(at + 0.08, height * 0.86, 0) : compute(at + fore, 0.6, 0), color: side > 0 ? compute(at + fore, 0.6, 0) : compute(at + 0.08, height * 0.86, 0), cc: paper });
                    }
                };

                sails({ at: 0.1, height: 3.3, back: 1.35, fore: 1.4 });

                if (gaff)
                {
                    sails({ at: -1.0, height: 2.3, back: 0.7, fore: 0.01 });
                }
            };

            // (clear of the casino yacht's way in from the north-west, casino.ts, and of the islands and the icebergs)
            const hulls = [new Color(C.navy), new Color(C.red), new Color(C.paper), new Color(C.slate)];
            boat({ x: -27, z: -44, turn: 0.4, factor: 1.0, hc: hulls[0] });
            boat({ x: -62, z: -24, turn: 2.6, factor: 1.15, hc: hulls[1], gaff: true });
            boat({ x: -6, z: -58, turn: -0.3, factor: 1.0, hc: hulls[2] });
            boat({ x: -46, z: -56, turn: 3.4, factor: 0.9, hc: hulls[3] });
            boat({ x: -80, z: -44, turn: 0.9, factor: 1.2, hc: hulls[0], gaff: true });
            boat({ x: -12, z: -34, turn: 2.2, factor: 0.7, hc: hulls[1] });
            backdrop.boats.add(seasonLayer(new Mesh(facets(pos, col), new MeshLambertMaterial({ vertexColors: true })), SUMMER));
        };

        addBoat();
    }

    addAddLean();

    function addAddLean()
    {
        {
            const roll3    = dice(0x1CEB6);
            const geometry = new IcosahedronGeometry(1, 0);
            const pp       = geometry.attributes.position;
            // (each corner is in several faces: pulled the same way in all of them, so the facets still meet)
            const pulls = new Map<string, number[]>();

            for (let i = 0; i < pp.count; i++)
            {
                const key = `${pp.getX(i).toFixed(3)},${pp.getY(i).toFixed(3)},${pp.getZ(i).toFixed(3)}`;
                let item  = pulls.get(key);

                if (!item)
                {
                    pulls.set(key, item = [1 + roll3() * 0.35, 0.8 + roll3() * 0.5, 1 + roll3() * 0.35]);
                }

                pp.setXYZ(i, pp.getX(i) * item[0], Math.max(-0.3, pp.getY(i)) * item[1], pp.getZ(i) * item[2]);
            }

            geometry.computeVertexNormals();
            const big   = [[-21, -47, 2.6], [-17, -53, 1.6], [-49, -36, 2.2], [-55, -42, 3.0], [-8, -50, 1.4], [-38, -50, 1.9], [-70, -30, 2.4]];
            const spots = big.flatMap(([x, z, sz], i) => [
                { x, z, sz, turn: i * 2.3 + roll3() },
                ...(i % 2 ? [] : [{ x: x + sz * 2.4, z: z + sz * 0.9, sz: sz * 0.34, turn: i + 1.1 }, { x: x - sz * 1.6, z: z + sz * 1.9, sz: sz * 0.22, turn: i + 4.2 }]),
            ]);
            const bergs = new InstancedMesh(geometry, new MeshLambertMaterial({ color: C.ice, flatShading: true }), spots.length);
            bergs.userData.spots = spots;
            backdrop.bergs.add(bergs);
        }

        addLean();

        function addLean()
        {
            if (highBuilt)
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

                    list.push(geometry2.applyMatrix4(matrix.compose(point.set(x, y, z), rotation.setFromAxisAngle(up, yaw), vector.set(width, height, distance2))));
                };

                const addClouds = () =>
                {
                    for (let i = 0; i < BACKDROP_STEP_COUNT; i++)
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

                    const cloudMat = new MeshLambertMaterial({ color: 0xFFFFFF, emissive: 0xFFFFFF, emissiveIntensity: 0.5, fog: false, transparent: true, opacity: 0.9, depthWrite: false });
                    const clouds   = new Mesh(merge(list), cloudMat);
                    clouds.frustumCulled = false;
                    clouds.position.y = PARKED;

                    clouds.onBeforeRender = (_r, _s, cam) =>
                    {
                        clouds.matrixWorld.makeTranslation(cam.position.x, cam.position.y, cam.position.z);
                    };

                    backdrop.clouds.add(clouds);
                };

                addClouds();
            }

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

            const lean = () =>
            {
                backdrop.pines.visible = backdrop.clouds.visible = !isPotato();
            };

            lean();
            onQuality(lean);
        }
    }

    const all = new Group();
    all.name = 'backdrop';
    all.add(...Object.values(backdrop));
    // (and never in a ray's way: the wardrobe's camera looks for what's between it and the player, customize.ts)
    all.traverse(object =>
    {
        if (object instanceof Mesh)
        {
            object.castShadow = false;
            object.receiveShadow = false;

            object.raycast = () =>
            {};

            object.matrixAutoUpdate = false;
            object.updateMatrix();
        }
    });
    scene.add(all);
}, dice(0xBAC4D));
export const RIPPLE_TILE = 18;

export const seaRipples = apart(() =>
{
    const roll  = dice(0x51AEA);
    const angle = canvasTex(256, 256, (context, width, height) =>
    {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, width, height);

        for (let i = 0; i < ANGLE_STEP_COUNT; i++)
        {
            const x     = roll() * width;
            const y     = roll() * height;
            const len   = 26 + roll() * 60;
            const thick = 1.2 + roll() * 2.2;
            context.fillStyle = `rgba(8,44,74,${0.07 + roll() * 0.1})`;

            // (drawn again across the edges it runs over, so the tile meets itself)
            for (const dx of [-width, 0, width])
            {
                for (const dy of [-height, 0, height])
                {
                    context.beginPath();
                    context.ellipse(x + dx, y + dy, len, thick, 0, 0, Math.PI * 2);
                    context.fill();
                }
            }
        }
    });
    angle.tex.wrapS = angle.tex.wrapT = RepeatWrapping;

    return angle.tex;
}, dice(0x51AEB));

function placeBergs()
{
    const factor = amount(FLOE_SIZE);
    const bergs  = backdrop.bergs.children[0] as InstancedMesh;
    (bergs.userData.spots as { x: number; z: number; sz: number; turn: number }[]).forEach(({ x, z, sz, turn }, i) =>
    {
        q2.setFromAxisAngle(UP, turn);
        bergs.setMatrixAt(i, m2.compose(p2.set(x, 0, z), q2, s2.set(sz * 1.6 * factor, sz * factor, sz * 1.3 * factor)));
    });
    bergs.instanceMatrix.needsUpdate = true;
    bergs.computeBoundingSphere();
    backdrop.bergs.visible = factor > PLACE_BERGS_FACTOR_THRESHOLD;
}

const m2 = new Matrix4();
const q2 = new Quaternion();
const p2 = new Vector3();
const s2 = new Vector3();
const UP = new Vector3(0, 1, 0);
placeBergs();
onBlend(placeBergs);

export function backdropNight(factor: number)
{
    backdrop.gulls.visible = factor < BACKDROP_NIGHT_FACTOR_THRESHOLD;
    const clouds = backdrop.clouds.children[0] as Mesh | undefined;

    if (!clouds)
    {
        return;
    }

    const mat = clouds.material as MeshLambertMaterial;
    mat.color.setHex(C.snow).lerp(sky.bg, 0.3);
    mat.emissive.copy(mat.color);
    mat.opacity = 0.9 * (1 - factor);
    clouds.visible = factor < BACKDROP_NIGHT_FACTOR_THRESHOLD_2;
}

const e2 = new Euler();

export function updBackdrop(time: number)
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
        q2.setFromEuler(e2.set(0, way > 0 ? -angle : Math.PI - angle, way * 0.35, 'YXZ'));
        gulls.setMatrixAt(i, m2.compose(
            p2.set(group.x + Math.cos(angle) * group.r, group.y + Math.sin(time * 0.4 + group.at) * 0.6, group.z + Math.sin(angle) * group.r), q2, s2.set(1, 0.6 + flapping * beat * 1.6, 1)));
    });
    gulls.instanceMatrix.needsUpdate = true;
}
