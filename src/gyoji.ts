import { CylinderGeometry, Group, Matrix4, SphereGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { Build, detail, dice, K, quietly, rbox, shade, tube } from './kit';
import { G } from './render';

const GYOJI_MODEL_ROW_LIMIT = 3;
const ARMS_STEP_COUNT       = 8;

const ROBE_C  = 0x24325E;
const PATTERN = 0xF2EEE2;
const GOLD    = 0xF2C14E;
const FAN     = 0x15141A;

const SLEEVE  = 0.4;
const SKIN    = 0xF0C6A0;
const INK     = 0x1B2733;
const LACQUER = 0x111014;
const WHITE   = 0xF4F1EA;

const HEAD = { y: 1.03, z: 0.05 };

const put    = ({ build, geo, color, matrix }: { build: Build; geo: BufferGeometry; color: number; matrix: Matrix4 }) => build.pieces.push({ geo, c: color, m: matrix });
const turned = ({ x, y, z, ry, rx, sx, sy, sz }: { x: number; y: number; z: number; ry: number; rx: number; sx: number; sy: number; sz: number }) =>
    new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationY(ry)).multiply(new Matrix4().makeRotationX(rx)).multiply(new Matrix4().makeScale(sx, sy, sz));

const HAKAMA = { top: 0.58, rt: 0.25, rb: 0.36 };

const ROBE = { y0: 0.42, y1: 0.92, rb: 0.27, rt: 0.235 };

export function gyojiModel()
{
    const root     = new Group();
    const body     = new Group();
    const hakama   = new Group();
    const crownGeo = new SphereGeometry(0.21, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.3);
    const dotGeo   = new SphereGeometry(1, 6, 4);
    const cordGeo  = new TorusGeometry(0.2, 0.008, 4, 14, Math.PI);
    const gourdGeo = new CylinderGeometry(1, 1, 1, 18);
    const neckGeo  = new CylinderGeometry(1, 1, 1, 12);
    root.add(hakama, body);
    const robe   = ROBE_C;
    const dark   = shade(robe, 0.72);
    const lining = shade(robe, 1.25);

    // ---- the hakama and the tabi ----
    const build = new Build();
    const slope = Math.atan2(HAKAMA.rb - HAKAMA.rt, HAKAMA.top);
    build.add({ geo: tube({ top: HAKAMA.rt, bottom: HAKAMA.rb, height: HAKAMA.top - 0.02, sides: 14 }), color: robe, x: 0, y: HAKAMA.top / 2 + 0.01, z: 0 });

    // (the pleats down its front and back, darker folds, lying on the flare)
    addRobe();

    // ---- the arms: wide square sleeves, hanging behind and under them; a hand out of each ----
    const arms = [1, -1].map(scale5 =>
    {
        const group = new Group();
        group.position.set(scale5 * 0.29, 0.84, 0.02);
        body.add(group);
        const ab = new Build();
        ab.add({ geo: K.ball, color: robe, x: 0, y: -0.005, z: 0, rot: null, scale: [0.075, 0.07, 0.075] });
        ab.add({ geo: tube({ top: 0.065, bottom: 0.06, height: 0.3, sides: 8, open: true }), color: robe, x: 0, y: -0.15, z: 0 });
        // the sleeve: a long flat panel, its lining showing at the cuff, a tassel at its corner
        const loser = SLEEVE;
        ab.add({ geo: rbox({ width: 0.07, height: loser, depth: 0.31, radius: 0.02 }), color: robe, x: scale5 * 0.02, y: -loser / 2 + 0.02, z: -0.06, rot: [0, 0, scale5 * 0.1] });
        ab.add({ geo: rbox({ width: 0.074, height: 0.04, depth: 0.315, radius: 0.01 }), color: lining, x: scale5 * (0.02 + loser * 0.05), y: -loser + 0.03, z: -0.06, rot: [0, 0, scale5 * 0.1] });
        ab.add({ geo: dotGeo, color: GOLD, x: scale5 * 0.04, y: -loser + 0.06, z: -0.2, rot: null, scale: [0.025, 0.035, 0.025] });

        addBall();

        group.add(ab.mesh({ cast: true }));
        // (and on High, a thumb)
        const thumb = quietly(() => new Build().add({ geo: K.ball, color: SKIN, x: -scale5 * 0.035, y: -0.32, z: 0.07, rot: null, scale: [0.022, 0.03, 0.022] }).mesh({ cast: false }), dice(0x6502 + scale5));
        group.add(thumb);
        detail(null, thumb);

        return group;

        function addBall()
        {
            for (const [y, z] of [[-0.1, -0.03], [-0.22, -0.13]])
            {
                ab.add({ geo: G.box, color: PATTERN, x: scale5 * 0.037, y, z, rot: [Math.PI / 4, 0, 0], scale: [0.006, 0.03, 0.03] });
            }

            ab.add({ geo: new TorusGeometry(0.04, 0.007, 4, 14), color: WHITE, x: scale5 * 0.037, y: -0.17, z: -0.08, rot: [0, Math.PI / 2, 0] });
            ab.add({ geo: dotGeo, color: GOLD, x: scale5 * 0.039, y: -0.17, z: -0.08, rot: null, scale: [0.008, 0.022, 0.024] });
            ab.add({ geo: K.ball, color: SKIN, x: 0, y: -0.33, z: 0.03, rot: null, scale: [0.05, 0.056, 0.05] });

            if (scale5 < 0)
            {
            // the gunbai, its handle in his fist and the gourd-shaped blade out past it, its face to the front
                ab.add({ geo: tube({ top: 0.016, bottom: 0.016, height: 0.22, sides: 6 }), color: 0x3A2A20, x: 0, y: -0.43, z: 0.03 });
                ab.add({ geo: K.ball, color: GOLD, x: 0, y: -0.32, z: 0.03, rot: null, scale: 0.022 });
                ab.add({ geo: neckGeo, color: GOLD, x: 0, y: -0.56, z: 0.03, rot: [Math.PI / 2, 0, 0], scale: [0.06, 0.02, 0.05] });
                ab.add({ geo: gourdGeo, color: GOLD, x: 0, y: -0.71, z: 0.03, rot: [Math.PI / 2, 0, 0], scale: [0.135, 0.022, 0.15] });
                ab.add({ geo: gourdGeo, color: FAN, x: 0, y: -0.71, z: 0.03, rot: [Math.PI / 2, 0, 0], scale: [0.118, 0.028, 0.133] });
                // (the house's puffer on its face, spines out)
                ab.add({ geo: dotGeo, color: GOLD, x: 0, y: -0.71, z: 0.048, rot: null, scale: [0.06, 0.055, 0.01] });

                for (let index = 0; index < ARMS_STEP_COUNT; index++)
                {
                    const angle = index / 8 * Math.PI * 2;
                    ab.add({ geo: dotGeo, color: GOLD, x: Math.cos(angle) * 0.075, y: -0.71 + Math.sin(angle) * 0.07, z: 0.046, rot: null, scale: 0.011 });
                }

                // the cord off the handle, and its tassel
                ab.add({ geo: tube({ top: 0.005, bottom: 0.005, height: 0.16, sides: 4 }), color: GOLD, x: 0.03, y: -0.62, z: -0.02, rot: [0, 0, 0.25] });
                ab.add({ geo: tube({ top: 0.012, bottom: 0.025, height: 0.07, sides: 6 }), color: GOLD, x: 0.05, y: -0.72, z: -0.02 });
            }
        }
    });

    return { root, body, hakama, arms };

    function addRobe()
    {
        for (const back of [0, Math.PI])
        {
            for (const first of [-0.5, -0.25, 0, 0.25, 0.5])
            {
                const radius = (HAKAMA.rt + HAKAMA.rb) / 2 + 0.003;
                put({ build, geo: G.box, color: dark, matrix: turned({ x: Math.sin(first + back) * radius, y: HAKAMA.top / 2, z: Math.cos(first + back) * radius, ry: first + back, rx: -slope, sx: 0.012, sy: HAKAMA.top - 0.06, sz: 0.01 }) });
            }
        }

        // (the hem, a shade darker)
        build.add({ geo: tube({ top: HAKAMA.rb + 0.004, bottom: HAKAMA.rb + 0.008, height: 0.04, sides: 14, open: true }), color: dark, x: 0, y: 0.04, z: 0 });

        for (const scale of [-1, 1])
        {
            build.add({ geo: dotGeo, color: WHITE, x: scale * 0.1, y: 0.0, z: 0.35, rot: null, scale: [0.06, 0.05, 0.09] });
        }

        hakama.add(build.mesh({ cast: true }));

        // ---- the robe, collar, sash and tassels ----
        const second = new Build();
        second.add({ geo: tube({ top: ROBE.rt, bottom: ROBE.rb, height: ROBE.y1 - ROBE.y0, sides: 10 }), color: robe, x: 0, y: (ROBE.y0 + ROBE.y1) / 2, z: 0 });
        second.add({ geo: K.dome, color: robe, x: 0, y: ROBE.y1, z: 0, rot: null, scale: [ROBE.rt, 0.09, ROBE.rt] });
        const lean = Math.atan2(ROBE.rb - ROBE.rt, ROBE.y1 - ROBE.y0);

        addHead();

        const fine = quietly(() =>
        {
            const build2 = new Build();

            for (const scale5 of [-1, 1])
            {
                build2.add({ geo: K.ball, color: shade(PATTERN, 0.8), x: scale5 * 0.045, y: HAKAMA.top + 0.025, z: 0.285, rot: [0, 0, scale5 * 0.5], scale: [0.04, 0.022, 0.014] });
                build2.add({ geo: G.box, color: shade(PATTERN, 0.8), x: scale5 * 0.03, y: HAKAMA.top - 0.05, z: 0.288, rot: [0, 0, scale5 * 0.15], scale: [0.022, 0.1, 0.008] });
            }

            build2.add({ geo: K.ball, color: WHITE, x: 0, y: 0.93, z: -0.18, rot: null, scale: [0.08, 0.025, 0.03] });

            return build2.mesh({ cast: false });
        }, dice(0x6501));
        body.add(fine);
        detail(null, fine);

        function addHead()
        {
            const front = ({ geo, color, x, y, rz, sx, sy, sz, out = 0.006 }: { geo: BufferGeometry; color: number; x: number; y: number; rz: number; sx: number; sy: number; sz: number; out?: number }) =>
            {
                const radius2 = ROBE.rt + (ROBE.y1 - y) / (ROBE.y1 - ROBE.y0) * (ROBE.rb - ROBE.rt);
                const z       = Math.sqrt(Math.max(0, radius2 * radius2 - x * x)) + out;
                put({ build:  second, geo, color, matrix: new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationY(Math.asin(x / radius2))).multiply(new Matrix4().makeRotationX(-lean))
                    .multiply(new Matrix4().makeRotationZ(rz)).multiply(new Matrix4().makeScale(sx, sy, sz)) });
            };

            addFront();

            // Mr. Fugu's crest on the chest: a puffer in a white ring
            front({ geo: new TorusGeometry(0.045, 0.008, 4, 16), color: WHITE, x: 0.12, y: 0.84, rz: 0, sx: 1, sy: 1, sz: 1, out: 0.01 });
            front({ geo: dotGeo, color: GOLD, x: 0.12, y: 0.84, rz: 0, sx: 0.026, sy: 0.024, sz: 0.01, out: 0.012 });
            // ---- the head: as the people's ----
            second.add({ geo: G.head, color: SKIN, x: 0, y: HEAD.y, z: HEAD.z });

            for (const scale4 of [-1, 1])
            {
                second.add({ geo: G.eye, color: INK, x: scale4 * 0.07, y: 1.06, z: 0.24 });
                second.add({ geo: dotGeo, color: 0xFFFFFF, x: scale4 * 0.07 + 0.011, y: 1.071, z: 0.264, rot: null, scale: 0.009 });
                second.add({ geo: dotGeo, color: SKIN, x: scale4 * 0.197, y: 1.02, z: 0.045, rot: null, scale: [0.032, 0.048, 0.038] });
                // (brows, set: he's seen it all)
                second.add({ geo: G.box, color: 0x2A2226, x: scale4 * 0.07, y: 1.105, z: 0.232, rot: [-0.35, 0, scale4 * 0.12], scale: [0.07, 0.016, 0.014] });
            }

            second.add({ geo: dotGeo, color: shade(SKIN, 0.93), x: 0, y: 1.008, z: 0.247, rot: null, scale: [0.03, 0.026, 0.026] });
            second.add({ geo: G.box, color: 0x7A3A30, x: 0, y: 0.955, z: 0.235, rot: [-0.3, 0, 0], scale: [0.05, 0.012, 0.01] });
            // ---- the eboshi: a tall black lacquered cap, leaning back, tied under the chin ----
            second.add({ geo: crownGeo, color: LACQUER, x: 0, y: HEAD.y + 0.01, z: HEAD.z - 0.015 });
            put({ build: second, geo: tube({ top: 0.075, bottom: 0.115, height: 0.28, sides: 12 }), color: LACQUER, matrix: turned({ x: 0, y: HEAD.y + 0.27, z: HEAD.z - 0.08, ry: 0, rx: -0.36, sx: 1, sy: 1, sz: 0.7 }) });
            put({ build: second, geo: K.ball, color: LACQUER, matrix: turned({ x: 0, y: HEAD.y + 0.4, z: HEAD.z - 0.13, ry: 0, rx: -0.36, sx: 0.075, sy: 0.04, sz: 0.053 }) });
            // (its fold, a crease down the front, and the cords from it down the cheeks, tied under the chin)
            put({ build: second, geo: G.box, color: 0x2E2C34, matrix: turned({ x: 0, y: HEAD.y + 0.27, z: HEAD.z - 0.012, ry: 0, rx: -0.36, sx: 0.012, sy: 0.24, sz: 0.01 }) });
            put({ build: second, geo: cordGeo, color: shade(robe, 0.6), matrix: turned({ x: 0, y: HEAD.y - 0.03, z: HEAD.z + 0.02, ry: 0, rx: Math.PI, sx: 1.04, sy: 1.12, sz: 1 }) });
            body.add(second.mesh({ cast: true }));

            function addFront()
            {
                for (const scale2 of [-1, 1])
                {
                    const x0    = scale2 * 0.11;
                    const y0    = 0.91;
                    const x1    = -scale2 * 0.02;
                    const y1    = 0.6;
                    const count = 4;
                    const len   = Math.hypot(x1 - x0, y1 - y0) / count;
                    const rz    = Math.atan2(x0 - x1, y0 - y1);

                    for (let i = 0; i < count; i++)
                    {
                        const time = (i + 0.5) / count;
                        front({ geo: G.box, color: WHITE, x: x0 + (x1 - x0) * time, y: y0 + (y1 - y0) * time, rz: -rz, sx: 0.045, sy: len + 0.01, sz: 0.012, out: scale2 > 0 ? 0.012 : 0.006 });
                    }
                }

                // the pattern over it: small diamonds, in rows
                for (let row = 0; row < GYOJI_MODEL_ROW_LIMIT; row++)
                {
                    for (const x of [-0.16, 0.16])
                    {
                        front({ geo: G.box, color: PATTERN, x: x + (row % 2 ? 0.04 : -0.04), y: 0.84 - row * 0.12, rz: Math.PI / 4, sx: 0.03, sy: 0.03, sz: 0.008 });
                    }
                }

                // the sash at the waist, and the hakama's tie knotted at the front
                second.add({ geo: tube({ top: ROBE.rb - 0.012, bottom: ROBE.rb - 0.008, height: 0.07, sides: 10, open: true }), color: PATTERN, x: 0, y: HAKAMA.top + 0.02, z: 0, rot: null, scale: [1.06, 1, 1.06] });
                second.add({ geo: rbox({ width: 0.1, height: 0.05, depth: 0.04, radius: 0.012 }), color: shade(PATTERN, 0.8), x: 0, y: HAKAMA.top + 0.02, z: 0.27 });

                // two tassels on the chest, on cords
                for (const scale3 of [-1, 1])
                {
                    front({ geo: dotGeo, color: GOLD, x: scale3 * 0.13, y: 0.72, rz: 0, sx: 0.032, sy: 0.04, sz: 0.03, out: 0.02 });
                }
            }
        }
    }
}
