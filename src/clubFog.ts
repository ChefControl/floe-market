import { Color, DataTexture, Group, LinearFilter, Mesh, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, Vector2, Vector4 } from 'three';
import { CY, parts } from './cellar';
import { CLUB_DOOR } from './ecs/cellarPlan';
import { currentFight } from './fight';
import { DEN, LOANS, VIP } from './layout';

const distance = CLUB_DOOR;

const RECT = { x0: LOANS.x0 - 1.1, x1: distance.x - 0.12, z0: DEN.z0 - 0.5, z1: VIP.z1 + 1.1 };

const SHEETS = [0.15, 0.6, 1.1, 1.6, 2.15, 2.65, 3.05];

const LIFT = 5;
const FAR  = Math.hypot(distance.x - RECT.x0, Math.max(distance.z0 - RECT.z0, RECT.z1 - distance.z1)) + 2;

function cloudTex(count = 128)
{
    let color = 0x2F6B3A1;

    const rnd = () =>
    {
        color = color + 0x6D2B79F5 | 0;
        let time = Math.imul(color ^ color >>> 15, 1 | color);
        time = time + Math.imul(time ^ time >>> 7, 61 | time) ^ time;

        return ((time ^ time >>> 14) >>> 0) / 4294967296;
    };

    const values = new Float32Array(count * count);
    const ease   = (time: number) => time * time * (3 - 2 * time);

    for (const [cells, width] of [[4, 0.5], [8, 0.25], [16, 0.15], [32, 0.1]])
    {
        const group = Array.from({ length: cells * cells }, rnd);
        const at    = (i: number, j: number) => group[(j % cells) * cells + (i % cells)];

        const applyEase = () =>
        {
            for (let y = 0; y < count; y++)
            {
                for (let x = 0; x < count; x++)
                {
                    const fx     = x / count * cells;
                    const fy     = y / count * cells;
                    const i      = Math.floor(fx);
                    const j      = Math.floor(fy);
                    const tx     = ease(fx - i);
                    const ty     = ease(fy - j);
                    const top    = at(i, j) + (at(i + 1, j) - at(i, j)) * tx;
                    const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * tx;
                    values[y * count + x] += width * (top + (bottom - top) * ty);
                }
            }
        };

        applyEase();
    }

    const data = new Uint8Array(count * count * 4);

    for (let index = 0; index < count * count; index++)
    {
        const color2 = Math.round(Math.min(1, values[index]) * 255);
        data.set([color2, color2, color2, 255], index * 4);
    }

    const tex = new DataTexture(data, count, count, RGBAFormat);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.magFilter = tex.minFilter = LinearFilter;
    tex.needsUpdate = true;

    return tex;
}

const shared = {
    uCloud: { value: cloudTex() }, uTime:  { value: 0 }, uClear: { value: -2 },
    uDoor:  { value: new Vector2(distance.x, (distance.z0 + distance.z1) / 2) }, uRect:  { value: new Vector4(RECT.x0, RECT.z0, RECT.x1, RECT.z1) },
    uDark:  { value: new Color(0x0B0A10) }, uLight: { value: new Color(0x3A3450) },
};
const vertexShader = `
varying vec2 vXZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vXZ = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const fragmentShader = `
uniform sampler2D uCloud;
uniform float uTime, uClear, uAlpha, uHi;
uniform vec2 uDoor, uSeed;
uniform vec4 uRect;
uniform vec3 uDark, uLight;
varying vec2 vXZ;
void main() {
  float a = texture2D(uCloud, vXZ * 0.07 + uSeed + uTime * vec2(0.006, 0.004)).r;
  float b = texture2D(uCloud, vXZ * 0.17 - uSeed.yx - uTime * vec2(0.009, -0.007)).r;
  float c = a * 0.65 + b * 0.35, wob = (c - 0.5) * 1.6;
  float edge = smoothstep(0.0, 1.0, vXZ.x - uRect.x + wob) * smoothstep(0.0, 0.35, vXZ.y - uRect.y + wob * 0.25)
    * smoothstep(0.0, 1.1, uRect.w - vXZ.y + wob) * smoothstep(0.0, 0.3, uRect.z - vXZ.x);
  float left = smoothstep(uClear - 1.6, uClear, distance(vXZ, uDoor) + wob * 1.4);
  float k = uAlpha * edge * left * (0.7 + 0.6 * c);
  if (k < 0.004) discard;
  gl_FragColor = vec4(mix(uDark, uLight, smoothstep(0.35, 0.8, c) * uHi), min(k, 1.0));
}`;

const fog = new Group();
SHEETS.forEach((height, i) =>
{
    const mat = new ShaderMaterial({
        uniforms:    { ...shared, uAlpha: { value: 0.66 }, uHi: { value: height / SHEETS[SHEETS.length - 1] }, uSeed: { value: new Vector2(i * 0.37, i * 0.61) } },
        vertexShader, fragmentShader, transparent: true, depthWrite:  false,
    });
    const sheet = new Mesh(new PlaneGeometry(RECT.x1 - RECT.x0, RECT.z1 - RECT.z0), mat);
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.set((RECT.x0 + RECT.x1) / 2, CY + height, (RECT.z0 + RECT.z1) / 2);
    sheet.renderOrder = 2 + i;
    fog.add(sheet);
});
parts.den.add(fog);

let factor  = 0;
let lifting = false;

export function liftFog()
{
    lifting = true;
}

export const fogLeft = () => (fog.visible ? 1 - factor : 0);

export function updFog(dt: number)
{
    if (lifting)
    {
        factor = Math.min(1, factor + dt / LIFT);

        if (factor >= 1)
        {
            lifting = false;
        }
    }
    else
    {
        factor = currentFight().den.door ? 1 : 0;
    }

    fog.visible = factor < 1;

    if (!fog.visible)
    {
        return;
    }

    shared.uTime.value += dt;
    // (easing off the doors and across the room, slowing at the far wall)
    shared.uClear.value = -2 + factor * factor * (3 - 2 * factor) * (FAR + 2);
}
