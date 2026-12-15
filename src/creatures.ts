import { type Group, Vector3 } from 'three';
import { slimeFx } from './fx';
import { K, shade } from './kit';
import { ANIM_PUFF_THRESHOLD, ANIM_RIKISHI_MODEL_AGITATE_THRESHOLD, ANIM_THRESHOLD, BALL, BOX, CONE, CRAB_BUILD_COUNT, FAN, FIN, JAWS_BUILD_COUNT, KEEP_VECTOR2_Y_THRESHOLD, KEEP_VECTOR2_Z_THRESHOLD, KEEP_VECTOR2_Z_THRESHOLD_2, KEEP_VECTOR2_Z_THRESHOLD_3, KEEP_VECTOR2_Z_THRESHOLD_4, PUFFER_VECTOR2_X_THRESHOLD, PUFFER_VECTOR2_X_THRESHOLD_2, PUFFER_VECTOR2_X_THRESHOLD_3, PUFFER_VECTOR2_Y_THRESHOLD, PUFFER_VECTOR2_Y_THRESHOLD_2, PUFFER_VECTOR2_Y_THRESHOLD_3, PUFFER_VECTOR2_Z_THRESHOLD, PUFFER_VECTOR2_Z_THRESHOLD_2, SHARK_BUILD_COUNT, SHARK_BUILD_COUNT_2, SHARK_BUILD_COUNT_3, SMALL, SNAP_THRESHOLD, SPH, SPIKE, TAIL, TAN_VECTOR2_Y_THRESHOLD, TAN_VECTOR2_Z_THRESHOLD, broad, chain, clamp01, dots, eye, glare, hash, lay, orient, point, spots, spread, tint, type Beast, type Kind, type Kit, type Look, type Round } from './creatureParts';

export { type Kind, type Look, LOOKS, SLAPS, type Beast, type Kit } from './creatureParts';

export const BEASTS: Record<Kind, (kit: Kit, look: Look) => Beast> = {

    octopus(kit, look)
    {
        const rikishiModel = kit.r;
        const sk           = look.skin;
        const dk           = tint(sk, 0.72);
        const pale         = tint(sk, 1.55);
        const item         = rikishiModel.item;
        kit.part(rikishiModel.neck, build =>
        {
            build.add({ geo: SPH, color: sk, x: 0, y: 0.12, z: 0.02, rot: null, scale: [0.23, 0.21, 0.22] });
            const mantle: Round = { at: [0, 0.37, -0.15], r: [0.25, 0.34, 0.27], rot: [-0.55, 0, 0] };
            build.add({ geo: SPH, color: sk, x: mantle.at[0], y: mantle.at[1], z: mantle.at[2], rot: mantle.rot, scale: mantle.r });
            dots({ build, round2: mantle, count: 12, size: 0.05, color: dk, seed: 3, keep: vector2 => vector2.y > -0.4 });

            for (const scale2 of [-1, 1])
            {
                eye({ build, x: scale2 * 0.125, y: 0.16, z: 0.13, rad: 0.072, skin: sk, bar: true });
            }

            build.add({ geo: K.post, color: sk, x: 0.2, y: 0.06, z: 0.05, rot: [0, 0, -1.15], scale: [0.035, 0.11, 0.035] });
        });
        const arms  = rikishiModel.arms.map(arm => chain({ kit, object: kit.bone({ object: arm.el, x: 0, y: -0.2, z: 0.01 }), count: 4, len: 0.1, r0: 0.07, r1: 0.028, color: sk, object2: { suck: pale } }));
        const skirt = [-150, -100, 100, 150].map((deg, i) =>
        {
            const angle = (deg * Math.PI) / 180;
            const base  = kit.bone({ object: rikishiModel.hips, x: Math.sin(angle) * 0.3 * item, y: -0.1, z: Math.cos(angle) * 0.28 * item, rot: [0, angle, 0] });

            return { js: chain({ kit, object: base, count: 5, len: 0.12, r0: 0.08, r1: 0.026, color: sk, object2: { suck: pale } }), ph: i * 1.7 };
        });

        return {
            hands: false,
            anim(time)
            {
                const low  = clamp01((0.57 - rikishiModel.hips.position.y) * 2.4);
                const wild = 1 + rikishiModel.agitate * 1.5;
                skirt.forEach(time2 => time2.js.forEach((j, index) =>
                {
                    j.rotation.set(-((index ? 0.25 : 0.3) + low * 0.22 + 0.13 * wild * Math.sin(time * 2.6 * wild + index * 0.9 + time2.ph)), 0, 0.08 * Math.sin(time * 1.7 + index + time2.ph));
                }));
                arms.forEach((js, i) => js.forEach((j, index) =>
                {
                    j.rotation.set(-(0.32 + 0.14 * Math.sin(time * 3.1 + index * 0.8 + i * 2)), 0, (i ? 1 : -1) * 0.12 * Math.sin(time * 2.2 + index));
                }));
            },
        };
    },

    crab(kit, look)
    {
        const rikishiModel = kit.r;
        const SH           = look.shell!;
        const TIP          = 0xF4E2C8;
        const item         = rikishiModel.item;
        kit.part(rikishiModel.spine, build =>
        {
            const shell: Round = { at: [0, 0.52, -0.13 * item], r: [0.5 * item + 0.14, 0.34, 0.3 * item] };
            build.add({ geo: SPH, color: SH, x: shell.at[0], y: shell.at[1], z: shell.at[2], rot: null, scale: shell.r });
            dots({ build, round2: shell, count: 8, size: 0.05, color: tint(SH, 0.8), seed: 11, keep: vector2 => vector2.z < KEEP_VECTOR2_Z_THRESHOLD });

            for (let i = -3; i <= CRAB_BUILD_COUNT; i++)
            {
                build.add({ geo: CONE, color: tint(SH, 1.15), x: i * (0.13 * item + 0.045), y: 0.84 - Math.abs(i) * 0.045 - (Math.abs(i) > 2 ? 0.06 : 0), z: -0.1 * item, rot: [0, 0, -i * 0.32], scale: [0.035, 0.11, 0.035] });
            }
        });
        kit.part(rikishiModel.neck, build =>
        {
            build.add({ geo: SPH, color: SH, x: 0, y: 0.09, z: 0.06, rot: null, scale: [0.22, 0.13, 0.19] });

            for (const scale2 of [-1, 1])
            {
                build.add({ geo: K.post, color: SH, x: scale2 * 0.075, y: 0.24, z: 0.12, rot: [0, 0, -scale2 * 0.28], scale: [0.02, 0.16, 0.02] });
                build.add({ geo: SPH, color: 0x15110F, x: scale2 * 0.098, y: 0.33, z: 0.12, rot: null, scale: [0.048, 0.048, 0.048] });
                build.add({ geo: SPH, color: 0xFFFFFF, x: scale2 * 0.105, y: 0.345, z: 0.16, rot: null, scale: [0.012, 0.012, 0.01] });
            }
        });
        const mouth = [-1, 1].map(scale2 =>
        {
            const group = kit.bone({ object: rikishiModel.neck, x: scale2 * 0.035, y: 0.03, z: 0.235 });
            kit.part(group, build => build.add({ geo: BOX, color: TIP, x: 0, y: 0, z: 0, rot: null, scale: [0.05, 0.06, 0.03] }));

            return group;
        });
        // armour on the shoulders, forearms, shins and feet
        broad(kit, 0.14, SH);
        rikishiModel.arms.forEach(arm =>
        {
            kit.part(arm.sh, build => build.add({ geo: SPH, color: SH, x: 0, y: -0.01, z: 0, rot: null, scale: [0.2, 0.15, 0.19] }));
            kit.part(arm.el, build => build.add({ geo: SPH, color: SH, x: 0, y: -0.11, z: 0, rot: null, scale: [0.105, 0.15, 0.105] }));
        });
        rikishiModel.legs.forEach(leg =>
        {
            kit.part(leg.knee, build => build.add({ geo: SPH, color: SH, x: 0, y: -0.11, z: 0, rot: null, scale: [0.15, 0.165, 0.16] }));
            kit.part(leg.foot, build => build.add({ geo: SPH, color: SH, x: 0, y: -0.035, z: 0.05, rot: null, scale: [0.106, 0.05, 0.156] }));
        });
        // the claws: a palm, a fixed finger, and a jaw that snaps; the right one huge
        const jaws = rikishiModel.arms.map((arm, i) =>
        {
            const group = kit.bone({ object: arm.el, x: 0, y: -0.22, z: 0.01, rot: null, scale: i ? 2.2 : 1.15 });
            kit.part(group, build =>
            {
                build.add({ geo: SPH, color: SH, x: 0, y: -0.05, z: 0, rot: null, scale: [0.085, 0.09, 0.075] });
                build.add({ geo: SPH, color: SH, x: 0, y: -0.16, z: 0.03, rot: null, scale: [0.04, 0.11, 0.042] });
                build.add({ geo: SPH, color: TIP, x: 0, y: -0.255, z: 0.035, rot: null, scale: [0.026, 0.04, 0.026] });

                for (let index = 0; index < JAWS_BUILD_COUNT; index++)
                {
                    build.add({ geo: K.dot, color: TIP, x: 0, y: -0.12 - index * 0.04, z: 0, rot: null, scale: [0.012, 0.012, 0.012] });
                }
            });
            const jaw = kit.bone({ object: group, x: 0, y: -0.08, z: -0.025 });
            kit.part(jaw, build =>
            {
                build.add({ geo: SPH, color: SH, x: 0, y: -0.075, z: 0, rot: null, scale: [0.034, 0.09, 0.036] });
                build.add({ geo: SPH, color: TIP, x: 0, y: -0.155, z: 0, rot: null, scale: [0.022, 0.034, 0.022] });
            });

            return jaw;
        });
        // two thin legs a side, out from the belt
        const legs: { root: Group; kn: Group; s: number; ph: number }[] = [];

        for (const scale2 of [-1, 1])
        {
            for (const [z, len, ph] of [[0.06, 1, 0], [-0.16, 0.92, 1.3]])
            {
                const root = kit.bone({ object: rikishiModel.hips, x: scale2 * 0.35 * item, y: 0.03, z: z * item });
                kit.part(root, build => build.add({ geo: SPH, color: SH, x: 0, y: -0.14, z: 0, rot: null, scale: [0.034, 0.16, 0.034] }));
                const kn = kit.bone({ object: root, x: 0, y: -0.28, z: 0 });
                kit.part(kn, build =>
                {
                    build.add({ geo: SPH, color: SH, x: 0, y: -0.22 * len, z: 0, rot: null, scale: [0.027, 0.24 * len, 0.027] });
                    build.add({ geo: SPH, color: TIP, x: 0, y: -0.44 * len, z: 0, rot: null, scale: [0.016, 0.03, 0.016] });
                });
                legs.push({ root, kn, s: scale2, ph: ph + (scale2 > 0 ? 0.6 : 0) });
            }
        }

        return {
            hands: false,
            anim(time, _, pose)
            {
                const low = clamp01((0.57 - rikishiModel.hips.position.y) * 2.4);
                legs.forEach(leg =>
                {
                    leg.root.rotation.z = leg.s * (1.95 - low * 0.35 + 0.08 * Math.sin(time * 7 + leg.ph));
                    leg.kn.rotation.z = -leg.s * (1.55 - low * 0.4 + 0.1 * Math.sin(time * 7 + leg.ph + 1));
                });
                jaws.forEach((j, i) =>
                {
                    const entry = i ? pose.a1e : pose.a0e;
                    const snap  = Math.sin(time * 3.3 + i * 2) > SNAP_THRESHOLD ? 0 : 1;
                    j.rotation.x = (0.08 + 0.55 * clamp01(entry / 1.4)) * snap + 0.05;
                });
                mouth.forEach((group, i) =>
                {
                    group.rotation.x = Math.sin(time * 9 + i * Math.PI) * 0.25;
                });
            },
        };
    },

    catfish(kit, look)
    {
        const rikishiModel = kit.r;
        const sk           = look.skin;
        const dk           = tint(sk, 0.68);
        const item         = rikishiModel.item;
        broad(kit, 0.13, sk);
        kit.part(rikishiModel.neck, build =>
        {
            const head: Round = { at: [0, 0.1, 0.06], r: [0.3, 0.16, 0.27] };
            build.add({ geo: SPH, color: sk, x: head.at[0], y: head.at[1], z: head.at[2], rot: null, scale: head.r });
            dots({ build, round2: head, count: 8, size: 0.06, color: dk, seed: 21, keep: vector2 => vector2.y > 0 });
            build.add({ geo: SPH, color: look.under!, x: 0, y: 0.01, z: 0.12, rot: null, scale: [0.27, 0.08, 0.22] });
            build.add({ geo: SPH, color: tint(look.under!, 1.1), x: 0, y: 0.05, z: 0.2, rot: null, scale: [0.262, 0.036, 0.125] });
            build.add({ geo: SPH, color: 0x2A1E1A, x: 0, y: 0.05, z: 0.205, rot: null, scale: [0.25, 0.02, 0.125] });

            for (const scale2 of [-1, 1])
            {
                build.add({ geo: SPH, color: 0xD8C24A, x: scale2 * 0.215, y: 0.16, z: 0.19, rot: null, scale: [0.042, 0.042, 0.03] });
                build.add({ geo: SPH, color: 0x0E0B09, x: scale2 * 0.225, y: 0.162, z: 0.205, rot: null, scale: [0.024, 0.026, 0.02] });
            }
        });
        kit.part(rikishiModel.chestAt, build => dots({ build, round2: { at: [0, 0, 0], r: [0.44 * item, 0.3, 0.36 * item] }, count: 12, size: 0.08, color: dk, seed: 31, keep: vector2 => vector2.z < KEEP_VECTOR2_Z_THRESHOLD_2 }));
        // whiskers: two long ones from the corners of his mouth, two short under his chin
        const whisk = [-1, 1].flatMap(scale2 => [
            { js: chain({ kit, object: kit.bone({ object: rikishiModel.neck, x: scale2 * 0.24, y: 0.055, z: 0.21, rot: [0, scale2 * 0.3, scale2 * 0.95] }), count: 6, len: 0.095, r0: 0.026, r1: 0.01, color: dk }), s: scale2, ph: scale2, long: true },
            { js: chain({ kit, object: kit.bone({ object: rikishiModel.neck, x: scale2 * 0.07, y: -0.04, z: 0.22, rot: [0, 0, scale2 * 0.3] }), count: 3, len: 0.06, r0: 0.013, r1: 0.006, color: dk }), s: scale2, ph: scale2 + 2, long: false },
        ]);
        // the fin down his back, and his tail
        kit.part(rikishiModel.spine, build => build.add({ geo: SPH, color: dk, x: 0, y: 0.7, z: -0.27 * item, rot: [0.5, 0, 0], scale: [0.022, 0.2, 0.2] }));
        const tail = chain({ kit, object: kit.bone({ object: rikishiModel.hips, x: 0, y: -0.05, z: -0.34 * item, rot: [0.55, 0, 0] }), count: 3, len: 0.17, r0: 0.12, r1: 0.17, color: dk, object2: { flat: true } });
        let drip   = 0;
        const at   = new Vector3();

        return {
            hands: true,
            anim(time: number, dt: number)
            {
                whisk.forEach(winner => winner.js.forEach((j, index) =>
                {
                    j.rotation.set((winner.long ? 0.12 : 0.05) * Math.sin(time * 2 + index * 0.7 + winner.ph) - (winner.long ? 0.12 : 0), 0, winner.s * (winner.long ? 0.06 + 0.06 * Math.sin(time * 1.6 + index + winner.ph) : 0.04));
                }));
                tail.forEach((j, index) =>
                {
                    j.rotation.set(0.18, 0, 0.22 * Math.sin(time * 2.4 - index * 0.8) * (1 + rikishiModel.agitate));
                });
                // slime: a drip off him now and then
                drip -= dt;

                if (drip < 0 && rikishiModel.visible)
                {
                    drip = 0.35 + hash(time) * 0.6;
                    slimeFx((hash(time * 3) > ANIM_THRESHOLD ? rikishiModel.arms[hash(time * 7) > ANIM_THRESHOLD ? 0 : 1].hand : rikishiModel.bellyAt).getWorldPosition(at));
                }
            },
        };
    },

    shark(kit, look)
    {
        const rikishiModel = kit.r;
        const sk           = look.skin;
        const dk           = tint(sk, 0.7);
        const item         = rikishiModel.item;
        broad(kit, 0.15, sk);
        // his head twice a man's, as a shark's is to its body: sat low on his shoulders, no neck
        const head = kit.bone({ object: rikishiModel.neck, x: 0, y: -0.12, z: 0.02, rot: null, scale: 2 });
        kit.part(head, build =>
        {
            // a torpedo of a skull tapering to a pointed snout, white underneath, the mouth slung under the snout
            build.add({ geo: SPH, color: sk, x: 0, y: 0.13, z: 0.04, rot: [0.08, 0, 0], scale: [0.19, 0.16, 0.25] });
            build.add({ geo: SPH, color: sk, x: 0, y: 0.14, z: 0.23, rot: [0.18, 0, 0], scale: [0.1, 0.085, 0.2] });
            build.add({ geo: SPH, color: look.under!, x: 0, y: 0.06, z: 0.11, rot: [0.06, 0, 0], scale: [0.165, 0.07, 0.23] });
            // the grin: a wide open mouth under the snout, rows of teeth top and bottom
            build.add({ geo: SPH, color: 0x3A1418, x: 0, y: 0.08, z: 0.22, rot: [0.1, 0, 0], scale: [0.135, 0.045, 0.11] });

            for (let i = 0; i < SHARK_BUILD_COUNT; i++)
            {
                const x = -0.11 + i * 0.0275;
                const z = 0.22 + 0.105 * Math.sqrt(Math.max(0, 1 - (x / 0.135) ** 2));
                build.add({ geo: CONE, color: 0xFBF8F0, x, y: 0.105, z: z - 0.006, rot: [Math.PI, 0, 0], scale: [0.013, 0.04, 0.013] });

                if (i < SHARK_BUILD_COUNT_2)
                {
                    build.add({ geo: CONE, color: 0xFBF8F0, x: x + 0.014, y: 0.055, z: z - 0.012, rot: null, scale: [0.012, 0.034, 0.012] });
                }
            }

            for (const scale2 of [-1, 1])
            {
                // small black eyes on the sides, a hard ridge over each
                build.add({ geo: SPH, color: 0x0E0B09, x: scale2 * 0.15, y: 0.165, z: 0.16, rot: null, scale: [0.026, 0.028, 0.026] });
                build.add({ geo: SPH, color: sk, x: scale2 * 0.145, y: 0.188, z: 0.165, rot: [0, 0, scale2 * 0.35], scale: [0.045, 0.018, 0.04] });

                // gill slits behind
                for (let index = 0; index < SHARK_BUILD_COUNT_3; index++)
                {
                    build.add({ geo: BOX, color: dk, x: scale2 * 0.185, y: 0.1, z: -0.06 + index * 0.04, rot: [0, 0, scale2 * 0.12], scale: [0.01, 0.09, 0.012] });
                }
            }

            // an old scar across his left eye
            build.add({ geo: BOX, color: 0xE9D4CC, x: 0.155, y: 0.17, z: 0.165, rot: [0.6, 0, 0.2], scale: [0.01, 0.11, 0.013] });
        });
        // grey all over his back, white only down his front (the chest and belly are pale under it)
        kit.part(rikishiModel.chestAt, build => build.add({ geo: SPH, color: sk, x: 0, y: 0.03, z: -0.08, rot: null, scale: [0.45 * item, 0.29, 0.33 * item] }));
        kit.part(rikishiModel.bellyAt, build => build.add({ geo: SPH, color: sk, x: 0, y: 0, z: -0.1, rot: null, scale: [0.43 * item, 0.3, 0.33 * item] }));
        // the fin on his back, standing up off the top of it and swept back
        kit.part(rikishiModel.spine, build => build.add({ geo: FIN, color: sk, x: 0, y: 0.74, z: -0.07 - 0.21 * item, rot: lay(new Vector3(0, -0.42, -0.91), new Vector3(0, 0.91, -0.42)), scale: [0.42, 0.5, 0.045] }));
        // a fin trailing back off each forearm
        rikishiModel.arms.forEach(arm => kit.part(arm.el, build => build.add({ geo: FIN, color: sk, x: arm.s * 0.02, y: -0.12, z: -0.07, rot: lay(new Vector3(0, -1, 0), new Vector3(arm.s * 0.15, 0, -1)), scale: [0.18, 0.13, 0.03] })));
        // and his tail behind the belt: a thick root, the long top lobe and the short bottom one
        const tail = kit.bone({ object: rikishiModel.hips, x: 0, y: -0.03, z: -0.34 * item, rot: [-0.25, 0, 0] });
        kit.part(tail, build =>
        {
            build.add({ geo: SPH, color: sk, x: 0, y: 0, z: -0.08, rot: null, scale: [0.06, 0.08, 0.15] });
            build.add({ geo: TAIL, color: sk, x: 0, y: 0, z: -0.17, rot: lay(new Vector3(0, 0, -1), new Vector3(0, 1, 0)), scale: [0.42, 0.42, 0.035] });
        });

        return {
            hands: true,
            anim(time)
            {
                tail.rotation.y = 0.3 * Math.sin(time * 2.2) * (1 + rikishiModel.agitate);
            },
        };
    },

    puffer(kit, look)
    {
        const rikishiModel = kit.r;
        const item         = rikishiModel.item;
        const sk           = look.skin;
        const bk           = look.back ?? shade(sk, 0.85);
        const pale         = look.under!;
        const SPOT         = 0x2A2116;
        const FINC         = 0xD9CC9C;
        const QUILL        = 0xF3EEE0;
        const IRIS         = 0xE8C640;
        const LIP          = 0xEADCC6;

        const REST = { at: new Vector3(0, 0.38, 0.03), r: new Vector3(0.465 * item, 0.52, 0.425 * item) };
        const PUFF = { at: new Vector3(0, 0.6, 0.06), r: new Vector3(0.6 * item, 0.74, 0.56 * item) };
        const orb  = kit.bone({ object: rikishiModel.spine, x: 0, y: 0, z: 0 });
        kit.part(orb, build =>
        {
            build.add({ geo: BALL, color: pale, x: 0, y: -0.1, z: 0.16, rot: null, scale: [0.92, 0.9, 0.86] });
            build.add({ geo: BALL, color: sk, x: 0, y: 0.03, z: -0.08, rot: null, scale: [1, 0.97, 0.93] });
            build.add({ geo: BALL, color: bk, x: 0, y: 0.13, z: -0.16, rot: null, scale: [0.95, 0.9, 0.86] });
            const tan = (vector2: Vector3) => vector2.z < TAN_VECTOR2_Z_THRESHOLD || vector2.y > TAN_VECTOR2_Y_THRESHOLD;
            spots({ build, round2: { at: [0, 0.06, -0.08], r: [1, 0.95, 0.93] }, count: 46, size: 0.055, color: SPOT, seed: 7, keep: tan });

            // the spines laid flat, pointing down his back as a fish's point to its tail
            for (const vector2 of spread(150))
            {
                if (!tan(vector2) || vector2.y < -0.6 || (Math.abs(vector2.x) > PUFFER_VECTOR2_X_THRESHOLD && Math.abs(vector2.y) < PUFFER_VECTOR2_Y_THRESHOLD && vector2.z > -0.3))
                {
                    continue;
                }

                const point2 = new Vector3(vector2.x, 0.06 + vector2.y * 0.95, -0.08 + vector2.z * 0.93).multiplyScalar(0.99);
                const down   = new Vector3(0, -1, 0).addScaledVector(vector2, vector2.y).normalize().addScaledVector(vector2, 0.28);
                build.add({ geo: SPIKE, color: QUILL, x: point2.x, y: point2.y, z: point2.z, rot: point(down), scale: [0.028, 0.15, 0.028] });
            }
        });
        // and his spines standing out, hidden inside him until he swells
        const PR     = PUFF.r;
        const quills = kit.bone({ object: rikishiModel.spine, x: 0, y: 0, z: 0 });
        kit.part(quills, build =>
        {
            for (const vector2 of spread(150))
            {
                if (vector2.y < -0.5)
                {
                    continue;
                } // the belt

                if (vector2.z > PUFFER_VECTOR2_Z_THRESHOLD && vector2.y > -0.25 && Math.abs(vector2.x) < PUFFER_VECTOR2_X_THRESHOLD_2)
                {
                    continue;
                }

                if (Math.abs(vector2.x) > PUFFER_VECTOR2_X_THRESHOLD_3 && Math.abs(vector2.y) < PUFFER_VECTOR2_Y_THRESHOLD_2)
                {
                    continue;
                } // his arms

                const len    = 0.24 + 0.07 * hash(vector2.x * 31 + vector2.y * 7);
                const point2 = new Vector3(vector2.x * PR.x, vector2.y * PR.y, vector2.z * PR.z).multiplyScalar(0.9);
                const nrm    = new Vector3(vector2.x / PR.x, vector2.y / PR.y, vector2.z / PR.z).normalize();
                build.add({ geo: SPIKE, color: QUILL, x: point2.x, y: point2.y, z: point2.z, rot: point(nrm), scale: [0.032, len, 0.032] });
            }
        });

        return finishHead();

        function finishHead()
        {
            const head      = kit.bone({ object: rikishiModel.neck, x: 0, y: -0.06, z: 0.08 });
            const HD: Round = { at: [0, 0.1, 0], r: [0.6, 0.4, 0.52] };
            kit.part(head, build =>
            {
                build.add({ geo: BALL, color: sk, x: HD.at[0], y: HD.at[1], z: HD.at[2], rot: null, scale: HD.r });
                build.add({ geo: BALL, color: bk, x: 0, y: 0.15, z: -0.07, rot: null, scale: [0.57, 0.36, 0.47] });
                build.add({ geo: BALL, color: pale, x: 0, y: -0.06, z: 0.1, rot: null, scale: [0.55, 0.3, 0.45] });
                spots({ build, round2: HD, count: 22, size: 0.04, color: SPOT, seed: 3, keep: vector2 => vector2.y > KEEP_VECTOR2_Y_THRESHOLD && vector2.z < KEEP_VECTOR2_Z_THRESHOLD_3 });

                for (const vector2 of spread(60))
                {
                    if (vector2.y < PUFFER_VECTOR2_Y_THRESHOLD_3 || vector2.z > PUFFER_VECTOR2_Z_THRESHOLD_2)
                    {
                        continue;
                    }

                    const point2 = new Vector3(vector2.x * 0.6, 0.1 + vector2.y * 0.4, vector2.z * 0.52).multiplyScalar(0.99);
                    const back   = new Vector3(0, 0.15, -1).addScaledVector(vector2, 0.35);
                    build.add({ geo: SPIKE, color: QUILL, x: point2.x, y: point2.y, z: point2.z, rot: point(back), scale: [0.026, 0.13, 0.026] });
                }

                // the blunt snout, and its thick pale lips in a scowl round the beak, the teeth bared between them
                build.add({ geo: SPH, color: pale, x: 0, y: -0.03, z: 0.42, rot: null, scale: [0.25, 0.15, 0.16] });
                build.add({ geo: SMALL, color: 0x2A1414, x: 0, y: -0.02, z: 0.565, rot: null, scale: [0.12, 0.05, 0.03] });

                for (const scale2 of [-1, 1])
                {
                // the lips, thick and drawn back off the teeth, down at the corners
                    build.add({ geo: SMALL, color: LIP, x: scale2 * 0.07, y: 0.035, z: 0.555, rot: [0, scale2 * 0.4, -scale2 * 0.32], scale: [0.09, 0.032, 0.045] });
                    build.add({ geo: SMALL, color: LIP, x: scale2 * 0.065, y: -0.075, z: 0.55, rot: [0, scale2 * 0.4, -scale2 * 0.1], scale: [0.085, 0.034, 0.045] });
                    build.add({ geo: SMALL, color: LIP, x: scale2 * 0.135, y: -0.035, z: 0.515, rot: null, scale: [0.03, 0.045, 0.035] });
                    // and the beak bared between them: two teeth over two, fused, a notch between
                    build.add({ geo: BOX, color: 0xFFFDF5, x: scale2 * 0.027, y: 0.0, z: 0.585, rot: [0, 0, -scale2 * 0.14], scale: [0.05, 0.034, 0.016] });
                    build.add({ geo: BOX, color: 0xFFFDF5, x: scale2 * 0.025, y: -0.045, z: 0.582, rot: [0, 0, scale2 * 0.1], scale: [0.046, 0.03, 0.016] });
                }

                for (const scale3 of [-1, 1])
                {
                    glare({ build, scale: scale3, vector2: new Vector3(scale3 * 0.36, 0.19, 0.31), vector3: new Vector3(scale3 * 0.55, 0.3, 0.78), er: 0.165, skin: sk, brow: shade(bk, 0.7), iris: IRIS });
                }
            });
            const pecs = rikishiModel.arms.map(arm =>
            {
                const at = kit.bone({ object: head, x: arm.s * 0.57, y: 0.04, z: -0.08, rot: orient(new Vector3(arm.s * 0.85, 0.15, -0.5), new Vector3(0, 1, 0)) });
                const fl = kit.bone({ object: at, x: 0, y: 0, z: 0 });
                kit.part(fl, build =>
                {
                    build.add({ geo: FAN, color: FINC, x: 0, y: 0, z: 0, rot: null, scale: [0.34, 0.34, 0.018] });

                    for (const x of [-0.06, 0, 0.06])
                    {
                        build.add({ geo: K.post, color: shade(FINC, 0.85), x, y: 0.12, z: 0, rot: [0, 0, -x * 4], scale: [0.006, 0.2, 0.012] });
                    }
                });

                return { at, fl, s: arm.s };
            });
            // thick arms, spotted, set out on the sides of his body
            const SHX = 0.32 + 0.12 * item + 0.06;
            rikishiModel.arms.forEach((arm, i) =>
            {
                kit.part(arm.sh, build =>
                {
                    const up: Round = { at: [0, -0.11, 0], r: [0.15, 0.2, 0.15] };
                    build.add({ geo: SPH, color: sk, x: up.at[0], y: up.at[1], z: up.at[2], rot: null, scale: up.r });
                    spots({ build, round2: up, count: 5, size: 0.035, color: SPOT, seed: 40 + i, keep: vector2 => vector2.x * arm.s > -0.3 && vector2.z < KEEP_VECTOR2_Z_THRESHOLD_4 });
                });
                kit.part(arm.el, build => build.add({ geo: SPH, color: sk, x: 0, y: -0.1, z: 0, rot: null, scale: [0.115, 0.15, 0.115] }));
            });

            // ---- a small fin low on his back, and his tail behind the belt ----
            const dors = kit.bone({ object: rikishiModel.spine, x: 0, y: 0, z: 0 });
            const DD   = new Vector3(0, -0.3, -1).normalize();
            kit.part(dors, build => build.add({ geo: FAN, color: FINC, x: 0, y: 0, z: 0, rot: orient(new Vector3(0, 0.3, -1), new Vector3(0, 1, 0)), scale: [0.2, 0.16, 0.02] }));
            const tail = kit.bone({ object: rikishiModel.hips, x: 0, y: -0.02, z: -0.33 * item, rot: [-0.15, 0, 0] });
            kit.part(tail, build =>
            {
                build.add({ geo: SPH, color: sk, x: 0, y: 0, z: -0.05, rot: null, scale: [0.08, 0.1, 0.12] });
                build.add({ geo: FAN, color: FINC, x: 0, y: 0, z: -0.1, rot: orient(new Vector3(0, 0.1, -1), new Vector3(0, 1, 0)), scale: [0.36, 0.3, 0.025] });
            });

            const cur = new Vector3();
            const at  = new Vector3();

            return {
                hands: true,
                anim(time: number, dt: number)
                {
                    rikishiModel.puff += (rikishiModel.puffTo - rikishiModel.puff) * Math.min(1, dt * (rikishiModel.puffTo > rikishiModel.puff ? 7 : 2.5));
                    const puff2 = rikishiModel.puff;
                    const br    = Math.sin(time * 1.7);
                    // the trunk: breathing at rest, a ball blown up
                    cur.lerpVectors(REST.r, PUFF.r, puff2).multiplyScalar(1 + 0.012 * br);
                    at.lerpVectors(REST.at, PUFF.at, puff2);
                    orb.position.copy(at);
                    orb.scale.copy(cur);
                    // (and bristling a little while he fights)
                    const group = 0.74 + 0.26 * puff2 + 0.09 * rikishiModel.agitate * (1 - puff2);
                    quills.position.copy(at);
                    placeRikishiModel();

                    function placeRikishiModel()
                    {
                        quills.scale.set((cur.x / PR.x) * group, (cur.y / PR.y) * group, (cur.z / PR.z) * group);
                        quills.visible = puff2 > ANIM_PUFF_THRESHOLD || rikishiModel.agitate > ANIM_RIKISHI_MODEL_AGITATE_THRESHOLD;
                        rikishiModel.chestAt.scale.set(1 + 0.28 * puff2, 1 + 0.6 * puff2, 1 + 0.2 * puff2);
                        rikishiModel.bellyAt.scale.x *= 0.92 + 0.3 * puff2;
                        rikishiModel.bellyAt.scale.z *= 0.9 + 0.3 * puff2;
                        // the head pushed out onto the front of the ball, its fins and his arms out to its sides
                        rikishiModel.neck.position.set(0, 0.74 - 0.12 * puff2 + 0.008 * br, 0.03 + 0.07 * puff2);
                        head.scale.setScalar(1 + 0.4 * puff2);
                        rikishiModel.neck.rotation.x += 0.12 * (1 - puff2); // chin down, glaring up from under his lids
                        rikishiModel.arms.forEach(arm =>
                        {
                            arm.sh.position.x = arm.s * (SHX + 0.26 * puff2);
                        });
                        dors.position.set(at.x + cur.x * DD.x, at.y + cur.y * DD.y, at.z + cur.z * DD.z);
                        // the fins never stop
                        pecs.forEach((pec, i) =>
                        {
                            pec.fl.rotation.x = 0.35 * Math.sin(time * 11 + i * 1.3) + 0.1;
                        });
                        tail.rotation.y = 0.28 * Math.sin(time * 2.3) * (1 + rikishiModel.agitate);
                    }
                },
            };
        }
    },
};
