import { BoxGeometry, BufferGeometry, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLUB_WAY, TUNNEL_D, TUNNEL_W, TUNNELS } from './ecs/cellarPlan';
import { ARENA, CARDS, DEN, GROW, LIFT_ROOM, LOANS, OFFICE_ROOM, ROOMS, VIP } from './layout';
import { OFF } from './render';
import { CELLAR_DISTANCE_THRESHOLD, CELLAR_DISTANCE_THRESHOLD_2, CELLAR_HEIGHT_THRESHOLD, CELLAR_RADIUS_THRESHOLD, CELLAR_RADIUS_THRESHOLD_2, CELLAR_THRESHOLD, CELLAR_TIME_THRESHOLD, CLEAR_THRESHOLD, CY, add, cellar, later, parts } from './cellarFloor';
import { GROUND, bake, dirt, dug, ground, type Box, within } from './cellarGround';

later(() =>
{

    const EARTH = new MeshBasicMaterial({ map: dirt().tex, vertexColors: true, side: DoubleSide });
    const rooms = [...Object.values(ROOMS), LIFT_ROOM, CLUB_WAY];
    const holes = rooms.map(dug);
    const grow  = holes[rooms.indexOf(GROW)];
    const den   = [DEN, CLUB_WAY, LOANS, VIP, CARDS].map(radius => holes[rooms.indexOf(radius)]);
    const box2  = dug(ARENA);
    const box4  = dug(OFFICE_ROOM);

    const secrets = [{ holes: [grow], open: parts.grow, shut: parts.hidden }, { holes: den, open: parts.den, shut: parts.denHidden }];

    const bores: Box[] = TUNNELS.map(time =>
    {
        const a0     = time.at - TUNNEL_W / 2 - 0.35;
        const a1     = time.at + TUNNEL_W / 2 + 0.35;
        const object = TUNNEL_D + 0.3;

        return time.side === 'w' ? { x0: ARENA.x0 - object, x1: box2.x0, z0: a0, z1: a1 } : { x0: a0, x1: a1, z0: ARENA.z0 - object, z1: box2.z0 };
    });

    const banks: Box[] = [
        { x0: -Infinity, x1: box2.x0, z0: -Infinity, z1: ARENA.z1 + 0.3 }, { x0: -Infinity, x1: Infinity, z0: -Infinity, z1: box2.z0 },
        { x0: box4.x0, x1: box4.x1, z0: -Infinity, z1: box4.z0 },
    ];

    const top = (x: number, z: number, shut = false) =>
    {
        if (holes.some(second => !(shut && den.includes(second)) && within(second, x, z)))
        {
            return null;
        }

        if (banks.some(second => within(second, x, z)))
        {
            return GROUND.bank;
        }

        return GROUND.cut;
    };

    const secretAt = (x: number, z: number) =>
        secrets.find(secret2 => secret2.holes.some(second => within(second, x, z)) && !holes.some(second => !secret2.holes.includes(second) && within(second, x, z))) ?? null;
    const secret = (x: number, z: number) => secretAt(x, z) !== null;
    const bored  = (x: number, z: number) => bores.some(second => within(second, x, z));
    const bb     = holes.reduce((second, box5) => ({ x0: Math.min(second.x0, box5.x0), x1: Math.max(second.x1, box5.x1), z0: Math.min(second.z0, box5.z0), z1: Math.max(second.z1, box5.z1) }));

    const off = (second: Box, x: number, z: number) => Math.hypot(Math.max(second.x0 - x, 0, x - second.x1), Math.max(second.z0 - z, 0, z - second.z1));

    const nearest = (bs: Box[], x: number, z: number) =>
    {
        let distance2 = Infinity;

        for (const second of bs)
        {
            distance2 = Math.min(distance2, off(second, x, z));
        }

        return distance2;
    };

    drawOnce();

    function drawOnce()
    {
        const fromRoom = (x: number, z: number) => nearest(holes, x, z);
        const fromBank = (x: number, z: number) => nearest(banks, x, z);

        const once = (callback: (x: number, z: number) => number) =>
        {
            const seen = new Map<number, Map<number, number>>();

            return (x: number, z: number) =>
            {
                let row = seen.get(x);

                if (!row)
                {
                    seen.set(x, row = new Map<number, number>());
                }

                let value = row.get(z);

                if (value === undefined)
                {
                    row.set(z, value = callback(x, z));
                }

                return value;
            };
        };

        const ease = (first2: number, second: number, value: number) =>
        {
            const time = Math.min(1, Math.max(0, (value - first2) / (second - first2)));

            return time * time * (3 - 2 * time);
        };

        // Smooth noise from 0 to 1, on a fixed hash (never Math.random: that's the game's), in two sizes of lump.
        const hash2 = (i: number, j: number) =>
        {
            const sine = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;

            return sine - Math.floor(sine);
        };

        const noise = (x: number, z: number) =>
        {
            const i         = Math.floor(x);
            const j         = Math.floor(z);
            const progress  = ease(0, 1, x - i);
            const value     = ease(0, 1, z - j);
            const first2    = hash2(i, j);
            const second    = hash2(i + 1, j);
            const color2    = hash2(i, j + 1);
            const distance2 = hash2(i + 1, j + 1);

            return first2 + (second - first2) * progress + (color2 - first2) * value + (first2 - second - color2 + distance2) * progress * value;
        };

        const lumps = (x: number, z: number) => noise(x / 1.6, z / 1.6) * 0.7 + noise(x / 0.55 + 40, z / 0.55) * 0.3;

        const rough = once((x, z) => ease(0.35, 2.5, fromRoom(x, z)) * ease(0.3, 1.2, fromBank(x, z)));

        const roughHidden = (x: number, z: number) =>
        {
            const collectMap2 = () =>
            {
                const result = [];

                for (const second of holes.filter(second => within(second, x, z)))
                {
                    result.push(Math.min(x - second.x0, second.x1 - x, z - second.z0, second.z1 - z));
                }

                return result;
            };

            return ease(0.35, 2.5, Math.max(0, ...collectMap2()));
        };

        const lit     = holes.filter(second => second !== grow);
        const litShut = lit.filter(second => !den.includes(second));

        const SLOPE = 0.7;
        const FRONT = 10;
        const yaw   = Math.atan2(-OFF.x, -OFF.z);
        const FAN   = [-48, -36, -24, -12, 0, 12, 24, 36, 48].map(first2 => yaw + first2 * Math.PI / 180);
        const seen  = new Map<number, number>();

        drawShading();

        function drawShading()
        {
            const before = (x: number, z: number) =>
            {
                const key = Math.round(x * 100) * 100003 + Math.round(z * 100);
                let time  = seen.get(key);

                if (time === undefined)
                {
                    const hit = (angle: number, most: number) =>
                    {
                        const dx = Math.sin(angle);
                        const dz = Math.cos(angle);

                        for (let distance2 = 0; distance2 < most; distance2 += 0.25)
                        {
                            for (const second of lit)
                            {
                                if (within(second, x + dx * distance2, z + dz * distance2))
                                {
                                    return distance2;
                                }
                            }
                        }

                        return Infinity;
                    };

                    time = Math.min(...FAN.slice(3, 6).map(first2 => hit(first2, FRONT)));

                    if (time < Infinity)
                    {
                        for (const first2 of FAN)
                        {
                            time = Math.min(time, hit(first2, time));
                        }
                    }

                    seen.set(key, time);
                }

                return time;
            };

            const rise = once((x, z) =>
            {
                const time = before(x, z);

                if (time === Infinity)
                {
                    return 0;
                }

                const up = Math.max(0, time - 1) * SLOPE * ease(1, 3, time) * (0.65 + 0.35 * lumps(x * 0.6 + 21, z * 0.6 - 7));

                return Math.min(up, 3.8 + 1.2 * lumps(x * 0.4 - 5, z * 0.4 + 13));
            });

            const lift = ({ x, z, height, inGrow = false }: { x: number; z: number; height: number; inGrow?: boolean }) =>
                height === GROUND.cut ? height + (inGrow ? roughHidden(x, z) : rough(x, z)) * (lumps(x, z) - 0.32) * 1.1 + (inGrow ? 0 : rise(x, z)) : height;

            const DARK    = 4;
            const fromLit = (x: number, z: number, found: boolean) => nearest(found ? lit : litShut, x, z);
            const shading = (found: boolean) => once((x, z) =>
            {
                const factor = 1 - ease(0, DARK, fromLit(x, z, found));
                const time   = before(x, z);
                const near   = factor * factor * (0.75 + 0.5 * lumps(x + 9, z - 4)) * 0.45;

                return time === Infinity ? near : Math.max(near, 0.2 * ease(1.5, 4, time) * (0.7 + 0.6 * lumps(x - 3, z + 8)));
            });
            const shadeShut  = shading(false);
            const shadeFound = shading(true);
            const shade      = (x: number, z: number, found = false) => (found ? shadeFound : shadeShut)(x, z);

            const STEP  = 0.5;
            const NEAR  = DARK + 1;
            const RINGS = [12, 18, 25, 33, 42];
            const every = (a0: number, a1: number) => Array.from({ length: Math.floor((a1 - a0 + NEAR + FRONT) / STEP) + 1 }, (_, i) => Math.round((a0 - NEAR) / STEP) * STEP + i * STEP);

            const edges = (first2: number[]) =>
            {
                const collectMap3 = (): Iterable<number> | null | undefined =>
                {
                    const result = [];

                    for (const value of first2.filter(Number.isFinite))
                    {
                        result.push(Math.round(value * 1000) / 1000);
                    }

                    return result;
                };

                return [...new Set(collectMap3())].sort((point, other) => point - other);
            };

            const xs = edges([...holes, ...bores, ...banks].flatMap(second => [second.x0, second.x1]).concat(RINGS.flatMap(distance2 => [bb.x0 - distance2, bb.x1 + distance2]), every(bb.x0, bb.x1)));
            const zs = edges([...holes, ...bores, ...banks].flatMap(second => [second.z0, second.z1]).concat(RINGS.flatMap(distance2 => [bb.z0 - distance2, bb.z1 + distance2]), every(bb.z0, bb.z1)));

            const sheet = ({ inGrow = false, denFound = false }: { inGrow?: boolean; denFound?: boolean } = {}) =>
            {
                const pos: number[] = [];
                const uv: number[]  = [];
                const col: number[] = [];

                const quad = (other: number[][], count2: number[]) =>
                {
                    for (const i of [0, 1, 2, 0, 2, 3])
                    {
                        const [x, y, z] = other[i];
                        const factor    = shade(x, z, denFound);
                        pos.push(x, y, z);
                        col.push(factor, factor, factor);
                        uv.push((count2[0] ? z : x) / 3, (count2[1] ? z : y) / 3);
                    }
                };

                return {

                    flat: ({ x0, x1, z0, z1, height }: { x0: number; x1: number; z0: number; z1: number; height: number }) =>
                        quad([[x0, CY + lift({ x: x0, z: z0, height, inGrow }), z0], [x0, CY + lift({ x: x0, z: z1, height, inGrow }), z1], [x1, CY + lift({ x: x1, z: z1, height, inGrow }), z1], [x1, CY + lift({ x: x1, z: z0, height, inGrow }), z0]], [0, 1, 0]),

                    face: ({ onX, at, a0, a1, y0, y1, scale: scale2 }: { onX: boolean; at: number; a0: number; a1: number; y0: number; y1: number; scale: number }) =>
                    {
                        const [point, other] = scale2 > 0 ? [a1, a0] : [a0, a1];
                        const vector         = (first2: number, y: number) => onX ? [at, CY + y, first2] : [first2, CY + y, at];
                        quad(onX ? [vector(point, y0), vector(other, y0), vector(other, y1), vector(point, y1)] : [vector(other, y0), vector(point, y0), vector(point, y1), vector(other, y1)], onX ? [scale2, 0, 0] : [0, 0, scale2]);
                    },
                    mesh: (parent: Object3D) =>
                    {
                        const geometry2 = new BufferGeometry();
                        geometry2.setAttribute('position', new Float32BufferAttribute(pos, 3));
                        geometry2.setAttribute('uv', new Float32BufferAttribute(uv, 2));
                        geometry2.setAttribute('color', new Float32BufferAttribute(col, 3));
                        bake(geometry2);

                        return add(parent, new Mesh(geometry2, EARTH));
                    },
                };
            };

            const hiddenSheets = new Map(secrets.map(secret2 => [secret2, sheet({ inGrow: true })]));

            drawKerb();

            function drawKerb()
            {
                const far     = sheet();
                const lit2    = sheet({ inGrow: false, denFound: true });
                const dark2   = sheet();
                const nearDen = (x: number, z: number) => nearest(den, x, z) < DARK + 0.5;
                const open    = {
                    flat: ({ x0, x1, z0, z1, height }: { x0: number; x1: number; z0: number; z1: number; height: number }) =>
                    {
                        for (const sh of nearDen((x0 + x1) / 2, (z0 + z1) / 2) ? [lit2, dark2] : [far])
                        {
                            sh.flat({ x0, x1, z0, z1, height });
                        }
                    },
                    face: ({ onX, at, a0, a1, y0, y1, scale: scale2 }: { onX: boolean; at: number; a0: number; a1: number; y0: number; y1: number; scale: number }) =>
                    {
                        const [x, z] = onX ? [at, (a0 + a1) / 2] : [(a0 + a1) / 2, at];

                        for (const sh of nearDen(x, z) ? [lit2, dark2] : [far])
                        {
                            sh.face({ onX, at, a0, a1, y0, y1, scale: scale2 });
                        }
                    },
                };

                const rocks = makeRocks();

                const kerbs = new Map<Object3D, BufferGeometry[]>([[cellar, []], [parts.grow, []], [parts.den, []], [parts.denHidden, []]]);

                for (const hole of holes)
                {
                    const chooseOwn = () =>
                    {
                        if (hole === grow)
                        {
                            return parts.grow;
                        }

                        if (den.includes(hole))
                        {
                            return parts.den;
                        }

                        return cellar;
                    };

                    const own = chooseOwn();

                    for (const side of ['n', 's', 'w', 'e'] as const)
                    {
                        const alongX = side === 'n' || side === 's';
                        const scale3 = side === 'n' || side === 'w' ? -1 : 1;

                        const drawEdge = () =>
                        {
                            const chooseEdge = () =>
                            {
                                if (side === 'n')
                                {
                                    return hole.z0;
                                }

                                if (side === 's')
                                {
                                    return hole.z1;
                                }

                                if (side === 'w')
                                {
                                    return hole.x0;
                                }

                                return hole.x1;
                            };

                            const edge = chooseEdge();
                            // (the courses along x run on past the corners, to close them)
                            const [a0, a1] = alongX ? [hole.x0 - 0.46, hole.x1 + 0.46] : [hole.z0, hole.z1];
                            const o0       = edge + scale3 * 0.1;
                            const o1       = edge + scale3 * 0.46;

                            { let angle = a0;

                                const drawRound = () =>
                                {
                                    for (let  i = 0; angle < a1 - 0.15; i++)
                                    {
                                        const radius3 = hash2(Math.round(angle * 10) + i, Math.round(edge * 10) + 77);
                                        const len     = Math.min(a1 - angle, 0.5 + radius3 * 0.4);
                                        const b0      = angle + 0.02;
                                        const b1      = angle + len - 0.02;
                                        angle += len;
                                        const at    = (progress: number, value: number) => alongX ? [progress, value] : [value, progress];
                                        const clear = (shut: boolean) => [at(b0, o0), at(b1, o0), at(b0, o1), at(b1, o1)].every(([x, z]) => top(x, z, shut) === GROUND.cut && !bored(x, z) && fromBank(x, z) >= CLEAR_THRESHOLD);

                                        const chooseInto = () =>
                                        {
                                            if (clear(false))
                                            {
                                                return kerbs.get(own)!;
                                            }

                                            if (own === cellar && clear(true))
                                            {
                                                return kerbs.get(parts.denHidden)!;
                                            }

                                            return null;
                                        };

                                        const into = chooseInto();

                                        if (!into)
                                        {
                                            continue;
                                        }

                                        const drawGeometry3 = () =>
                                        {
                                            const ht          = 0.16 + radius3 * 0.06;
                                            const [cx, cz]    = at((b0 + b1) / 2, (o0 + o1) / 2);
                                            const boxGeometry = alongX ? new BoxGeometry(b1 - b0, ht, o1 - o0 - scale3 * 0.03 * radius3) : new BoxGeometry(o1 - o0, ht, b1 - b0);
                                            const geometry3   = boxGeometry.toNonIndexed();
                                            boxGeometry.dispose();
                                            geometry3.translate(cx, CY + GROUND.cut + 0.02 + radius3 * 0.05 - ht / 2, cz);
                                            geometry3.setAttribute('color', new Float32BufferAttribute(new Array<number>(geometry3.attributes.position.count * 3).fill(0.7 + 0.25 * hash2(i, Math.round(edge * 10))), 3));
                                            bake(geometry3);
                                            into.push(geometry3);
                                        };

                                        drawGeometry3();
                                    }
                                };

                                drawRound();
                            }
                        };

                        drawEdge();
                    }
                }

                const KERB                                = new MeshBasicMaterial({ color: 0x6E6458, vertexColors: true });
                const [kerb, growKerb, denKerb, shutKerb] = [...kerbs].map(([parent, gs]) =>
                {
                    const mesh2 = add(parent, new Mesh(mergeGeometries(gs), KERB));
                    gs.forEach(geometry4 => geometry4.dispose());

                    return mesh2;
                });
                const [hidden, denHidden] = secrets.map(secret2 => hiddenSheets.get(secret2)!.mesh(secret2.shut));
                Object.assign(ground, { open: far.mesh(cellar), nearDen: lit2.mesh(parts.den), nearDenShut: dark2.mesh(parts.denHidden), hidden, denHidden, rocks, kerb, growKerb, denKerb, shutKerb });

                function makeRocks()
                {
                    for (let i = 0; i < xs.length - 1; i++)
                    {
                        for (let j = 0; j < zs.length - 1; j++)
                        {
                            const applyOpen = () =>
                            {
                                const x      = (xs[i] + xs[i + 1]) / 2;
                                const z      = (zs[j] + zs[j + 1]) / 2;
                                const height = top(x, z);
                                const scale2 = height === null ? secretAt(x, z) : null;

                                if (height !== null)
                                {
                                    open.flat({ x0: xs[i], x1: xs[i + 1], z0: zs[j], z1: zs[j + 1], height });
                                }
                                else if (scale2)
                                {
                                    hiddenSheets.get(scale2)!.flat({ x0: xs[i], x1: xs[i + 1], z0: zs[j], z1: zs[j + 1], height: GROUND.cut });
                                }

                                for (const [onX, x2, z2, at, a0, a1] of [[true, (xs[i + 1] + xs[i + 2]) / 2, z, xs[i + 1], zs[j], zs[j + 1]], [false, x, (zs[j + 1] + zs[j + 2]) / 2, zs[j + 1], xs[i], xs[i + 1]]] as const)
                                {
                                    if (Number.isNaN(x2) || Number.isNaN(z2))
                                    {
                                        continue;
                                    }

                                    const h2 = top(x2, z2);

                                    if (height !== null && h2 !== null)
                                    {
                                        if (height !== h2)
                                        {
                                            open.face({ onX, at, a0, a1, y0: Math.min(height, h2), y1: Math.max(height, h2), scale: height > h2 ? 1 : -1 });
                                        }
                                    }
                                    else if (height === GROUND.bank && !bored(x, z))
                                    {
                                        open.face({ onX, at, a0, a1, y0: 0, y1: height, scale: 1 });
                                    }
                                    else if (h2 === GROUND.bank && !bored(x2, z2))
                                    {
                                        open.face({ onX, at, a0, a1, y0: 0, y1: h2, scale: -1 });
                                    }
                                }
                            };

                            applyOpen();
                        }
                    }

                    const stones: BufferGeometry[] = [];

                    drawRound2();

                    const crags: BufferGeometry[] = [];

                    drawRound3();

                    const rocks = add(cellar, new Mesh(mergeGeometries(crags), new MeshBasicMaterial({ map: dirt().tex, vertexColors: true })));
                    crags.forEach(geometry3 => geometry3.dispose());

                    return rocks;

                    function drawRound2()
                    {
                        for (let x = bb.x0 - 4; x <= bb.x1 + 4; x += 0.9)
                        {
                            for (let z = bb.z0 - 4; z <= bb.z1 + 4; z += 0.9)
                            {
                                const radius    = hash2(Math.round(x * 10), Math.round(z * 10));
                                const px        = x + (hash2(Math.round(z * 10), 7) - 0.5) * 0.6;
                                const pz        = z + (radius - 0.5) * 0.6;
                                const distance2 = fromRoom(px, pz);

                                if (radius < CELLAR_RADIUS_THRESHOLD || distance2 < CELLAR_DISTANCE_THRESHOLD || distance2 > CELLAR_DISTANCE_THRESHOLD_2 || top(px, pz) !== GROUND.cut || fromBank(px, pz) < CELLAR_THRESHOLD || secret(px, pz) || bored(px, pz))
                                {
                                    continue;
                                }

                                const size   = 0.16 + hash2(Math.round(px * 10), Math.round(pz * 10)) * 0.32 * Math.min(1, distance2 / 2);
                                const second = new IcosahedronGeometry(1, 0);
                                second.scale(size * 1.25, size * 0.75, size);
                                second.rotateY(radius * 9);
                                second.translate(px, CY + lift({ x: px, z: pz, height: GROUND.cut }) + size * 0.35, pz);
                                // (as dark as the ground it lies on)
                                const factor = Math.min(1, shade(px, pz) * 1.3);
                                second.setAttribute('color', new Float32BufferAttribute(new Array<number>(second.attributes.position.count * 3).fill(factor), 3));
                                bake(second);
                                stones.push(second);
                            }
                        }

                        if (stones.length)
                        {
                            add(cellar, new Mesh(mergeGeometries(stones), new MeshBasicMaterial({ color: 0x5A5047, vertexColors: true })));
                            stones.forEach(geometry2 => geometry2.dispose());
                        }
                    }

                    function drawRound3()
                    {
                        for (let x = bb.x0 - 2; x <= bb.x1 + FRONT; x += 1.5)
                        {
                            for (let z = bb.z0; z <= bb.z1 + FRONT; z += 1.5)
                            {
                                const radius2 = hash2(Math.round(x * 10) + 501, Math.round(z * 10) - 77);
                                const px      = x + (hash2(Math.round(z * 10), 31) - 0.5) * 1.2;
                                const pz      = z + (radius2 - 0.5) * 1.2;
                                const time    = before(px, pz);

                                if (radius2 < CELLAR_RADIUS_THRESHOLD_2 || time < CELLAR_TIME_THRESHOLD || time > FRONT || top(px, pz) !== GROUND.cut || bored(px, pz) || secret(px, pz))
                                {
                                    continue;
                                }

                                const width2  = 0.5 + hash2(Math.round(px * 10), Math.round(pz * 10)) * 0.5 + time * 0.06;
                                const base    = lift({ x: px, z: pz, height: GROUND.cut });
                                const height2 = Math.min(0.8 + radius2 * 2.4, SLOPE * (time - width2) - 0.2 - (base - GROUND.cut));

                                if (height2 < CELLAR_HEIGHT_THRESHOLD)
                                {
                                    continue;
                                }

                                const drawFactor3 = () =>
                                {
                                    const geometry2 = new IcosahedronGeometry(1, 1);
                                    const point     = geometry2.attributes.position;

                                    for (let i = 0; i < point.count; i++)
                                    {
                                        // (each corner pushed in or out on the hash, the same where faces share it, so it stays whole)
                                        const factor2 = 0.8 + 0.4 * hash2(Math.round(point.getX(i) * 50) + Math.round(point.getZ(i) * 50) * 7 + Math.round(radius2 * 999), Math.round(point.getY(i) * 50));
                                        point.setXYZ(i, point.getX(i) * factor2, point.getY(i) * factor2, point.getZ(i) * factor2);
                                    }

                                    geometry2.scale(width2, height2 / 2, width2 * 0.8);
                                    geometry2.rotateZ((radius2 - 0.7) * 0.4);
                                    geometry2.rotateY(radius2 * 11);
                                    geometry2.translate(px, CY + base + height2 / 2 - 0.25, pz);
                                    const factor3 = 0.3 * ease(1.5, 4, time) * (0.8 + 0.5 * radius2);
                                    geometry2.setAttribute('color', new Float32BufferAttribute(new Array<number>(point.count * 3).fill(factor3), 3));
                                    bake(geometry2);
                                    crags.push(geometry2);
                                };

                                drawFactor3();
                            }
                        }
                    }
                }
            }
        }
    }
});
