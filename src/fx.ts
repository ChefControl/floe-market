import {
    Color, CylinderGeometry, DoubleSide, type BufferGeometry, InstancedMesh, type Material, Matrix4, Mesh,
    MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, Quaternion, RingGeometry, Euler, Vector3,
} from 'three';
import { softPuff } from './fx/softPuff';
import { highBuilt, isHigh, onQuality } from './graphics';
import { jitter, K, quietly } from './kit';
import { scene } from './render';
import type { XZ } from './util';

const BILLOW_FACTOR_THRESHOLD  = 0.8;
const SIZE_AT_FACTOR_THRESHOLD = 0.85;
const SPLASH_FX_DROPS_COUNT    = 24;
const DRIP_FX_DROPS_COUNT      = 7;
const CHIPS_FX_CHIPS_COUNT     = 9;
const COINS_FX_THRESHOLD_LIMIT = 90;
const UNLOCK_FX_SPARKS_COUNT   = 28;
const DUST_FX_THRESHOLD        = 0.5;
const INK_FX_THRESHOLD         = 0.5;
const SALT_FX_DROPS_COUNT      = 18;
const UPD_FX_THRESHOLD         = 0.5;

interface Bit {
    p: Vector3; v: Vector3; life: number; max: number; size: number; spin: Vector3; rot: Euler; grow: number;
}
interface Kind {

    gravity: number;
    // How much of their speed bits keep each second.
    drag:    number;

    sizeAt: (factor: number) => number;
}

const m4        = new Matrix4();
const rotation2 = new Quaternion();
const s3        = new Vector3();
const tint      = new Color();

class Pool
{
    readonly mesh: InstancedMesh;
    private bits:  Bit[] = [];
    private free:  Bit[] = [];
    readonly cap:  number;
    readonly kind: Kind;
    constructor({ geo, material, cap, kind }: { geo: BufferGeometry; material: Material; cap: number; kind: Kind })
    {
        this.kind = kind;

        // (on Potato, which never shows them, no room for any bits: graphics.ts)
        this.cap = cap = highBuilt ? cap : 0;
        this.mesh = new InstancedMesh(geo, material, cap);
        this.mesh.count = 0;
        this.mesh.visible = false;
        this.mesh.frustumCulled = false;
        this.mesh.name = 'fx';

        for (let i = 0; i < cap; i++)
        {
            this.free.push({ p: new Vector3(), v: new Vector3(), life: 0, max: 1, size: 1, spin: new Vector3(), rot: new Euler(), grow: 1 });
            this.mesh.setColorAt(i, tint.setHex(0xFFFFFF));
        }

        scene.add(this.mesh);
    }

    emit({ at, vx, vy, vz, life, size, color: color2, spin = 0 }: { at: Vector3; vx: number; vy: number; vz: number; life: number; size: number; color: number; spin?: number })
    {
        const bit = this.free.pop();

        if (!bit)
        {
            return;
        }

        bit.p.copy(at);
        bit.v.set(vx, vy, vz);
        bit.life = bit.max = life;
        bit.size = size;
        bit.spin.set(jitter(-spin, spin), jitter(-spin, spin), jitter(-spin, spin));
        bit.rot.set(jitter(0, 6), jitter(0, 6), 0);
        this.mesh.setColorAt(this.bits.length, tint.setHex(color2));
        this.bits.push(bit);
        this.mesh.instanceColor!.needsUpdate = true;
    }
    update(dt: number)
    {
        const { gravity, drag, sizeAt } = this.kind;
        const keep                      = Math.pow(drag, dt);
        let colours                     = false;

        for (let i = this.bits.length - 1; i >= 0; i--)
        {
            const bit = this.bits[i];

            if ((bit.life -= dt) <= 0)
            {
                // the last bit takes this one's place, colour and all
                const last = this.bits.length - 1;

                if (i !== last)
                {
                    this.bits[i] = this.bits[last];
                    this.mesh.getColorAt(last, tint);
                    this.mesh.setColorAt(i, tint);
                    colours = true;
                }

                this.bits.pop();
                this.free.push(bit);
            }
        }

        const advanceWas = () =>
        {
            for (let i = 0; i < this.bits.length; i++)
            {
                const second = this.bits[i];
                second.v.y -= gravity * dt;
                second.v.multiplyScalar(keep);
                second.p.addScaledVector(second.v, dt);
                second.rot.x += second.spin.x * dt;
                second.rot.y += second.spin.y * dt;
                second.rot.z += second.spin.z * dt;
                const factor = 1 - second.life / second.max;
                const scale2 = second.size * sizeAt(factor);
                this.mesh.setMatrixAt(i, m4.compose(second.p, rotation2.setFromEuler(second.rot), s3.set(scale2, scale2, scale2)));
            }

            if (colours)
            {
                this.mesh.instanceColor!.needsUpdate = true;
            }

            // with nothing in the air it's left out of the drawing altogether, rather than drawn empty
            const was = this.mesh.count;
            this.mesh.count = this.bits.length;
            this.mesh.visible = this.bits.length > 0;

            if (this.bits.length || was)
            {
                this.mesh.instanceMatrix.needsUpdate = true;
            }
        };

        advanceWas();
    }
    clear()
    {
        while (this.bits.length)
        {
            this.free.push(this.bits.pop()!);
        }

        this.mesh.count = 0;
        this.mesh.visible = false;
    }
}

const shrink = (factor: number) => 1 - factor * factor;
const puff   = (factor: number) => Math.min(1, factor * 4) * (1 - factor * 0.35);

const billow = (factor: number) => (0.45 + 1.3 * factor) * Math.min(1, factor * 6) * (factor > BILLOW_FACTOR_THRESHOLD ? (1 - factor) / 0.2 : 1);

interface Ripple { m: Mesh; mat: MeshLambertMaterial; t: number; max: number; r: number }

const position2 = quietly(() =>
{
    const coinGeo  = new CylinderGeometry(1, 1, 0.22, 10).rotateX(Math.PI / 2);
    const lit      = new MeshLambertMaterial({ color: 0xFFFFFF });
    const smokeMat = new MeshLambertMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.55, depthWrite: false });
    const steamMat = new MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.35, depthWrite: false });
    const ringMat  = new MeshLambertMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.8, depthWrite: false, side: DoubleSide });
    const ringGeo  = new RingGeometry(0.8, 1, 24);

    return {
        drops:   new Pool({ geo: K.dot, material: lit, cap: 120, kind: { gravity: 9, drag: 0.6, sizeAt: shrink } }),
        chips:   new Pool({ geo: K.dot, material: lit, cap: 80, kind: { gravity: 9, drag: 0.5, sizeAt: shrink } }),
        coins:   new Pool({ geo: coinGeo, material: lit, cap: 60, kind: { gravity: 7, drag: 0.7, sizeAt: factor => factor < SIZE_AT_FACTOR_THRESHOLD ? 1 : (1 - factor) / 0.15 } }),
        sparks:  new Pool({ geo: new OctahedronGeometry(1, 0), material: new MeshBasicMaterial({ color: 0xFFFFFF }), cap: 120, kind: { gravity: -0.6, drag: 0.25, sizeAt: factor => Math.sin(Math.PI * Math.min(1, factor * 1.2)) } }),
        smoke:   new Pool({ geo: K.ball, material: smokeMat, cap: 90, kind: { gravity: -0.25, drag: 0.7, sizeAt: billow } }),
        dust:    new Pool({ ...softPuff(), cap: 60, kind: { gravity: -0.25, drag: 0.7, sizeAt: billow } }),
        steam:   new Pool({ geo: K.ball, material: steamMat, cap: 60, kind: { gravity: -0.5, drag: 0.6, sizeAt: puff } }),
        ripples: Array.from({ length: 8 }, (): Ripple =>
        {
            const mat   = ringMat.clone();
            const mesh2 = new Mesh(ringGeo, mat);
            mesh2.rotation.x = -Math.PI / 2;
            mesh2.visible = false;
            scene.add(mesh2);

            return { m: mesh2, mat, t: 0, max: 1, r: 1 };
        }),
    };
});
const pools = [position2.drops, position2.chips, position2.coins, position2.sparks, position2.smoke, position2.dust, position2.steam];
onQuality(() =>
{
    if (!isHigh())
    {
        pools.forEach(pool => pool.clear());
        position2.ripples.forEach(ripple2 =>
        {
            ripple2.m.visible = false;
        });
    }
});

const at3 = new Vector3();
const on  = () => isHigh();

export function splashFx(at: XZ, y = 0.08)
{
    if (!on())
    {
        return;
    }

    at3.set(at.x, y, at.z);

    for (let i = 0; i < SPLASH_FX_DROPS_COUNT; i++)
    {
        const angle = jitter(0, Math.PI * 2);
        const out   = jitter(0.6, 1.7);
        position2.drops.emit({ at: at3, vx: Math.cos(angle) * out, vy: jitter(2.4, 3.8), vz: Math.sin(angle) * out, life: jitter(0.5, 0.75), size: jitter(0.05, 0.09), color: i % 3 ? 0xFFFFFF : 0xBDEFF8 });
    }

    ripple(at, y + 0.04, 1.1);
}

export function dripFx(at: Vector3)
{
    if (!on())
    {
        return;
    }

    for (let i = 0; i < DRIP_FX_DROPS_COUNT; i++)
    {
        const angle = jitter(0, Math.PI * 2);
        const out   = jitter(0.7, 1.5);
        position2.drops.emit({ at, vx: Math.cos(angle) * out, vy: jitter(0.8, 1.6), vz: Math.sin(angle) * out, life: jitter(0.3, 0.45), size: jitter(0.03, 0.05), color: i % 3 ? 0xFFFFFF : 0xBDEFF8 });
    }
}

function ripple(at: XZ, y: number, radius: number)
{
    const free = position2.ripples.find(x => !x.m.visible) ?? position2.ripples[0];
    free.m.position.set(at.x, y, at.z);
    free.t = 0;
    free.max = 0.9;
    free.r = radius;
    free.m.visible = true;
}

export function chipsFx(at: Vector3)
{
    if (!on())
    {
        return;
    }

    for (let i = 0; i < CHIPS_FX_CHIPS_COUNT; i++)
    {
        const angle = jitter(0, Math.PI * 2);
        const out   = jitter(0.4, 1.0);

        const chooseColor = (): number =>
        {
            if (i % 3 === 0)
            {
                return 0xE8CFA6;
            }

            if (i % 3 === 1)
            {
                return 0xFF8A80;
            }

            return 0xFFFFFF;
        };

        position2.chips.emit({ at, vx:    Math.cos(angle) * out, vy:    jitter(1.2, 2.2), vz:    Math.sin(angle) * out, life:  jitter(0.35, 0.55), size:  jitter(0.02, 0.035),
            color: chooseColor(), spin:  12 });
    }
}

let lastCoins = 0;

export function coinsFx(at: Vector3, count2 = 2)
{
    // a stack of bills arrives a few dozen a second: a hop of coins for every few of them is plenty
    const now = performance.now();

    if (!on() || now - lastCoins < COINS_FX_THRESHOLD_LIMIT)
    {
        return;
    }

    lastCoins = now;

    for (let i = 0; i < count2; i++)
    {
        const angle = jitter(0, Math.PI * 2);
        position2.coins.emit({ at, vx: Math.cos(angle) * 0.5, vy: jitter(2.2, 2.9), vz: Math.sin(angle) * 0.5, life: 0.55, size: 0.075, color: i % 2 ? 0xF2C14E : 0xFFD966, spin: 10 });
    }

    glint(at, 4, 0.35);
}

export function glint(at: Vector3, count2 = 5, spread = 0.3)
{
    if (!on())
    {
        return;
    }

    for (let i = 0; i < count2; i++)
    {
        position2.sparks.emit({ at:    at3.set(at.x + jitter(-spread, spread), at.y + jitter(0, spread), at.z + jitter(-spread, spread)),
            vx:    0, vy:    jitter(0.4, 0.9), vz:    0, life:  jitter(0.4, 0.7), size:  jitter(0.04, 0.07), color: i % 2 ? 0xFFF3B0 : 0xFFFFFF, spin:  3 });
    }
}

export function unlockFx(at: XZ, radius = 1, y = 0.2)
{
    if (!on())
    {
        return;
    }

    for (let i = 0; i < UNLOCK_FX_SPARKS_COUNT; i++)
    {
        const angle = i / 28 * Math.PI * 2 + jitter(-0.1, 0.1);
        const rr    = radius * jitter(0.75, 1.05);
        position2.sparks.emit({ at:    at3.set(at.x + Math.cos(angle) * rr, y + jitter(0, 0.3), at.z + Math.sin(angle) * rr),
            vx:    Math.cos(angle) * 0.3, vy:    jitter(1.2, 2.4), vz:    Math.sin(angle) * 0.3, life:  jitter(0.7, 1.1), size:  jitter(0.05, 0.09), color: i % 3 ? 0xF2C14E : 0xFFFFFF, spin:  4 });
    }

    ripple(at, y, radius * 1.2);
}

// Somewhere that smokes or steams all the time while it's there: `on` says whether it's there now.
interface Source { at: Vector3; kind: 'smoke' | 'steam'; every: number; t: number; on: () => boolean }
const sources: Source[] = [];

export function dustFx({ at, count: count2 = 6, big = 1, tints = [0x9A7A58, 0xB59570] }: { at: Vector3; count?: number; big?: number; tints?: number[] })
{
    if (!on())
    {
        return;
    }

    for (let i = 0; i < count2; i++)
    {
        const angle = jitter(0, Math.PI * 2);
        const sp    = jitter(0.4, 1.1) * big;
        position2.dust.emit({ at, vx: Math.cos(angle) * sp, vy: jitter(0.15, 0.5) * big, vz: Math.sin(angle) * sp, life: jitter(0.6, 1.1), size: jitter(0.07, 0.12) * big, color: jitter(0, 1) < DUST_FX_THRESHOLD ? tints[0] : tints[1], spin: 0.5 });
    }
}

export function inkFx(at: Vector3, count2 = 10)
{
    if (!on())
    {
        return;
    }

    for (let i = 0; i < count2; i++)
    {
        const angle = jitter(0, Math.PI * 2);
        const sp    = jitter(0.3, 0.9);
        position2.smoke.emit({ at, vx: Math.cos(angle) * sp, vy: jitter(0.05, 0.4), vz: Math.sin(angle) * sp, life: jitter(1.0, 1.6), size: jitter(0.09, 0.15), color: jitter(0, 1) < INK_FX_THRESHOLD ? 0x1C1226 : 0x2E2238, spin: 0.5 });
    }
}

export function slimeFx(at: Vector3)
{
    if (!on())
    {
        return;
    }

    position2.drops.emit({ at, vx: jitter(-0.05, 0.05), vy: -0.3, vz: jitter(-0.05, 0.05), life: 0.55, size: jitter(0.02, 0.032), color: 0x56663A });
}

export function saltFx(from: Vector3, to: Vector3)
{
    if (!on())
    {
        return;
    }

    const time = 0.8;

    for (let i = 0; i < SALT_FX_DROPS_COUNT; i++)
    {
        position2.drops.emit({ at: from, vx: (to.x - from.x) / time + jitter(-0.5, 0.5), vy: 3.2 + jitter(-0.6, 0.6), vz: (to.z - from.z) / time + jitter(-0.5, 0.5), life: jitter(0.6, 0.9), size: jitter(0.015, 0.03), color: 0xFFFFFF });
    }
}

export function pourFx({ at, color, count: count2 = 2, size = 0.02 }: { at: Vector3; color: number; count?: number; size?: number })
{
    if (!on())
    {
        return;
    }

    for (let i = 0; i < count2; i++)
    {
        position2.drops.emit({ at, vx: jitter(-0.12, 0.12), vy: jitter(-0.6, -0.2), vz: jitter(-0.12, 0.12), life: jitter(0.45, 0.6), size: size * jitter(0.7, 1.3), color });
    }
}

export function steamFx(at: Vector3, count2 = 1)
{
    if (!on())
    {
        return;
    }

    for (let i = 0; i < count2; i++)
    {
        position2.steam.emit({ at: at3.set(at.x + jitter(-0.3, 0.3), at.y, at.z + jitter(-0.3, 0.3)), vx: jitter(-0.05, 0.05), vy: jitter(0.4, 0.7), vz: jitter(-0.05, 0.05), life: jitter(0.9, 1.4), size: jitter(0.08, 0.14), color: 0xFFFFFF });
    }
}

// A chimney at `at` that smokes while `on()`: a puff every so often, drifting up and away with the wind.
export const chimney = (at: Vector3, on: () => boolean = () => true) =>
{
    sources.push({ at, kind: 'smoke', every: 0.22, t: 0, on });
};

// Steam rising from a pot at `at` while `on()`.
export const steamer = (at: Vector3, on: () => boolean = () => true) =>
{
    sources.push({ at, kind: 'steam', every: 0.3, t: 0, on });
};

const from = new Vector3();
let clock  = 0;

export function updFx(dt: number)
{
    if (!on())
    {
        return;
    }

    clock += dt;
    // the wind comes and goes, so a chimney's smoke sways rather than standing in a column
    const gust = Math.sin(clock * 0.5) * 0.12 + Math.sin(clock * 1.3 + 1) * 0.05;

    advanceJitter();

    pools.forEach(pool => pool.update(dt));

    for (const ripple2 of position2.ripples)
    {
        if (!ripple2.m.visible)
        {
            continue;
        }

        ripple2.t += dt;
        const factor = ripple2.t / ripple2.max;

        if (factor >= 1)
        {
            ripple2.m.visible = false;
            continue;
        }

        ripple2.m.scale.setScalar(ripple2.r * (0.3 + factor * 0.9));
        ripple2.mat.opacity = 0.8 * (1 - factor);
    }

    function advanceJitter()
    {
        for (const source of sources)
        {
            if (!source.on() || (source.t -= dt) > 0)
            {
                continue;
            }

            if (source.kind === 'smoke')
            {
                source.t = source.every * jitter(0.5, 1.5);
                from.set(source.at.x + jitter(-0.07, 0.07), source.at.y, source.at.z + jitter(-0.07, 0.07));
                position2.smoke.emit({ at:    from, vx:    0.18 + gust + jitter(-0.09, 0.09), vy:    jitter(0.4, 0.65), vz:    jitter(-0.16, 0.12), life:  jitter(2.6, 3.6), size:  jitter(0.11, 0.18),
                    color: jitter(0, 1) < UPD_FX_THRESHOLD ? 0xE9EDF0 : 0xD7DDE2, spin:  0.6 });
                continue;
            }

            source.t = source.every * jitter(0.7, 1.3);
            position2.steam.emit({ at: source.at, vx: jitter(-0.05, 0.05), vy: jitter(0.35, 0.5), vz: jitter(-0.05, 0.05), life: jitter(1.0, 1.5), size: jitter(0.06, 0.1), color: 0xFFFFFF });
        }
    }
}

export const FX_KINDS = ['splash', 'chips', 'coins', 'unlock', 'glint'] as const;
