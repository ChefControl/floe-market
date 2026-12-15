import {
    AdditiveBlending, BackSide, Color, CylinderGeometry, Mesh, ShaderMaterial, Sprite, SpriteMaterial, type Texture, Vector3,
} from 'three';
import { isHigh } from './graphics';
import { quietly } from './kit';
import { canvasTex, scene } from './render';

const PUFF_TEX_STEP_COUNT         = 22;
const HATCH_FX_SCENE_COUNT        = 150;
const BLAST_THIS_COUNT            = 14;
const WARM_THRESHOLD_LIMIT        = 3;
const UPDATE_THIS_SHINE_THRESHOLD = 0.001;
const UPDATE_THIS_FRAMES_VALUE    = 3;

function puffTex(seed: number): Texture
{
    let scale2 = seed * 9301 + 49297;
    const rnd  = () => ((scale2 = (scale2 * 9301 + 49297) % 233280) / 233280);

    return canvasTex(128, 128, (context, width) =>
    {
        for (let i = 0; i < PUFF_TEX_STEP_COUNT; i++)
        {
            const px             = 64 + (rnd() - 0.5) * 56;
            const py             = 64 + (rnd() - 0.5) * 56;
            const radius         = 12 + rnd() * 18;
            const canvasGradient = context.createRadialGradient(px, py, 0, px, py, radius);
            canvasGradient.addColorStop(0, `rgba(255,255,255,${0.22 + rnd() * 0.2})`);
            canvasGradient.addColorStop(0.6, `rgba(255,255,255,${0.08 + rnd() * 0.06})`);
            canvasGradient.addColorStop(1, 'rgba(255,255,255,0)');
            context.fillStyle = canvasGradient;
            context.fillRect(0, 0, width, width);
        }

        context.globalCompositeOperation = 'destination-in';
        const mask = context.createRadialGradient(64, 64, 20, 64, 64, 64);
        mask.addColorStop(0, 'rgba(0,0,0,1)');
        mask.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = mask;
        context.fillRect(0, 0, width, width);
    }).tex;
}

interface Puff {
    s: Sprite; t0: number; life: number; rot: number; p: Vector3; v: Vector3; size: number; grow: number; peak: number; dust: boolean;
}
interface Emit {

    n: number; at?: number; r: number;

    out: [number, number]; up: [number, number]; life: [number, number]; size: [number, number];
    grow: number; peak: number; dust?: boolean;
    // How much less of it heads towards the camera (+z here: the restaurant's side), so it doesn't smother the view.
    toCam?: number;
}

const MOON  = new Color(0x2E3440);
const FIRE  = new Color(0xFF7A36);
const DUST  = new Color(0x6B5A4A);
const tmp   = new Color();
const clamp = (x: number) => Math.min(1, Math.max(0, x));

const ease = (factor: number) =>
{
    factor = clamp(factor);

    return factor * factor * (3 - 2 * factor);
};

export class HatchFx
{
    private readonly puffs:   Puff[] = [];
    private readonly free:    Sprite[] = [];
    private readonly tex:     Texture[];
    private readonly beamMat: ShaderMaterial;
    private readonly beam:    Mesh;
    private time = 0;
    private seed = 7;
    private frames = 0;

    private readonly first: Sprite;

    glow = 0;

    shine = 0;

    constructor(private readonly at: Vector3)
    {
        this.tex = [1, 2, 3, 4].map(puffTex);

        // a pool of puffs (hidden till they're puffed out)
        for (let i = 0; i < HATCH_FX_SCENE_COUNT; i++)
        {
            const sprite = quietly(() => new Sprite(new SpriteMaterial({ map: this.tex[i % 4], transparent: true, depthWrite: false, opacity: 0 })));
            sprite.position.copy(at);
            sprite.visible = i === 0;
            scene.add(sprite);
            this.free.push(sprite);
        }

        this.first = this.free[0];
        this.beamMat = new ShaderMaterial({
            uniforms:     { uI: { value: 0 }, uT: { value: 0 }, uC: { value: new Color(0xFF8A44) } },
            vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
            fragmentShader: `uniform float uI; uniform float uT; uniform vec3 uC; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          float up = pow(1.0 - vUv.y, 1.7);
          float face = pow(abs(dot(vN, vV)), 2.0);
          float rays = 0.75 + 0.25 * sin(vUv.x * 46.0 + uT * 0.7) * sin(vUv.x * 17.0 - uT * 0.4);
          float a = uI * up * face * rays;
          gl_FragColor = vec4(uC * a, a);
        }`,
            transparent: true, depthWrite: false, blending: AdditiveBlending, side: BackSide,
        });
        this.beam = quietly(() => new Mesh(new CylinderGeometry(1.05, 0.5, 4.6, 32, 1, true), this.beamMat));
        this.beam.position.set(at.x, at.y + 2.3, at.z);
        this.beam.renderOrder = 3;
        scene.add(this.beam);
    }

    private rnd()
    {
        return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647;
    }

    emit(emit2: Emit)
    {
        const count = isHigh() ? emit2.n : Math.ceil(emit2.n / 2);

        for (let i = 0; i < count; i++)
        {
            const sprite = this.free.pop();

            if (!sprite)
            {
                return;
            }

            const angle  = this.rnd() * Math.PI * 2;
            const out    = (emit2.out[0] + this.rnd() * (emit2.out[1] - emit2.out[0])) * (Math.sin(angle) > 0 ? emit2.toCam ?? 1 : 1);
            const radius = emit2.r * this.rnd();
            this.puffs.push({
                s:    sprite, t0:   this.time + (emit2.at ?? 0), life: emit2.life[0] + this.rnd() * (emit2.life[1] - emit2.life[0]), rot:  (this.rnd() - 0.5) * 0.6,
                p:    new Vector3(this.at.x + Math.cos(angle) * radius, this.at.y + 0.02, this.at.z + Math.sin(angle) * radius),
                v:    new Vector3(Math.cos(angle) * out, emit2.up[0] + this.rnd() * (emit2.up[1] - emit2.up[0]), Math.sin(angle) * out),
                size: emit2.size[0] + this.rnd() * (emit2.size[1] - emit2.size[0]), grow: emit2.grow, peak: emit2.peak, dust: !!emit2.dust,
            });
        }
    }

    dust(hard: boolean)
    {
        this.emit(hard
            ? { n: 18, r: 0.6, out: [1.6, 2.8], up: [0.4, 1.2], life: [1.1, 1.9], size: [0.15, 0.3], grow: 1.2, peak: 0.65, dust: true }
            : { n: 12, r: 0.6, out: [1.2, 2.2], up: [0.3, 0.9], life: [0.9, 1.6], size: [0.12, 0.22], grow: 0.9, peak: 0.55, dust: true });
    }

    blast()
    {
        this.emit({ n: 60, r: 0.5, out: [0.6, 3.0], up: [1.4, 4.4], life: [2.6, 4.6], size: [0.6, 1.1], grow: 1.5, peak: 0.78, toCam: 0.45 });
        this.emit({ n: 26, at: 0.05, r: 0.7, out: [2.0, 4.5], up: [0.1, 0.6], life: [1.4, 2.6], size: [0.5, 0.9], grow: 1.6, peak: 0.7, toCam: 0.6 });

        for (let index = 0; index < BLAST_THIS_COUNT; index++)
        {
            this.emit({ n: 2, at: 0.25 + index * 0.18, r: 0.45, out: [0.2, 0.7], up: [1.0, 2.2], life: [2.4, 3.8], size: [0.5, 0.9], grow: 1.1, peak: 0.5 - index * 0.022, toCam: 0.3 });
        }
    }

    update(dt: number)
    {
        this.time += dt;
        const time2 = this.time;
        const at    = this.at;

        const addPuff = () =>
        {
            for (let i = this.puffs.length - 1; i >= 0; i--)
            {
                const puff           = this.puffs[i];
                const first2         = time2 - puff.t0;
                const spriteMaterial = puff.s.material;

                if (first2 < 0)
                {
                    continue;
                }

                if (first2 > puff.life)
                {
                    spriteMaterial.opacity = 0;
                    puff.s.visible = false;
                    this.free.push(puff.s);
                    this.puffs.splice(i, 1);
                    continue;
                }

                const placePuff = () =>
                {
                    puff.s.visible = true;
                    // drag: they burst out, then hang and drift off on the night air (east, and up)
                    const distance = (1 - Math.exp(-first2 * 1.6)) / 1.6;
                    puff.s.position.set(puff.p.x + puff.v.x * distance + first2 * 0.28, puff.p.y + puff.v.y * distance + first2 * 0.22, puff.p.z + puff.v.z * distance - first2 * 0.05);
                    puff.s.scale.setScalar(puff.size * (1 + puff.grow * Math.sqrt(first2) * 1.4));
                    spriteMaterial.rotation = puff.rot * (first2 + 3);
                    const progress = first2 / puff.life;
                    let op         = puff.peak * Math.min(1, first2 / 0.08) * Math.pow(1 - progress, 1.6);

                    // the smoke between the camera and him thins as he rises, so he reads as a shape against the light
                    if (puff.s.position.z > at.z + 0.35)
                    {
                        op *= 1 - 0.7 * ease((first2 - 0.8) / 0.8);
                    }

                    spriteMaterial.opacity = op;

                    const rr  = Math.hypot(puff.s.position.x - at.x, puff.s.position.z - at.z);
                    const lit = Math.min(1, this.glow * clamp(1 - (rr - 0.35) / 1.0) * (0.35 + 0.65 * clamp(1 - (puff.s.position.y - at.y) / 4.5)));
                    tmp.copy(puff.dust ? DUST : MOON).lerp(FIRE, lit).multiplyScalar(0.7 + 1.3 * lit + (puff.dust ? 0.3 : 0));
                    spriteMaterial.color.copy(tmp);
                };

                placePuff();
            }
        };

        addPuff();

        this.beamMat.uniforms.uT.value = time2;
        this.beamMat.uniforms.uI.value = this.shine;
        // (each drawn the first frame, unseen, then only while it's showing)
        const warm = ++this.frames < WARM_THRESHOLD_LIMIT;
        this.beam.visible = warm || this.shine > UPDATE_THIS_SHINE_THRESHOLD;

        if (this.frames === UPDATE_THIS_FRAMES_VALUE && !this.puffs.some(puff2 => puff2.s === this.first))
        {
            this.first.visible = false;
        }
    }
}
