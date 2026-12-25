// What the water shows of the fish on High: a soft shadow under each, and the ripple its back makes.
import { Color, InstancedMesh, Matrix4, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import type { Fish } from '../ecs/fishing';
import { apart, detail, dice } from '../kit';
import { scene } from '../render';
import { SEA_Y, WAVE } from '../sea';
import { moonlight, seaTime } from './shores';

const LUCK   = 0xF15A;
const ABOVE  = SEA_Y + WAVE + 0.01;
const SHADOW = { x: 0.34, z: -0.50, long: 1.9, wide: 1.1 };
const RIPPLE = { long: 2.6, wide: 1.5 };
const UP     = new Vector3(0, 1, 0);

const PAINT = `
  vec2 at = (vUv - 0.5) * 2.0;
  float shadow = 1.0 - smoothstep(0.15, 1.0, length(at * vec2(1.0, 1.5)));
  // two lines that trail off its sides, broken into dabs that move back as it swims
  float back = 0.55 - at.x;
  float arm = abs(abs(at.y) - 0.10 - back * 0.34);
  float trail = (1.0 - smoothstep(0.03, 0.09, arm)) * smoothstep(0.0, 0.25, back) * (1.0 - smoothstep(0.55, 1.4, back));
  trail *= 0.65 + 0.35 * sin(back * 14.0 - uTime * 7.0);
  // (the water is pale round it, so a blue fish shows on a blue sea)
  float pale = 1.0 - smoothstep(0.12, 0.85, length(at * vec2(1.0, 1.35)));
  vec3 round = mix(vec3(0.34, 0.74, 0.80), vec3(0.88, 0.97, 0.98), trail);
  diffuseColor.rgb = mix(vec3(0.02, 0.10, 0.17), round, vColor.g);
  // (and at night the water glimmers there)
  totalEmissiveRadiance = round * vColor.g * moonlight * 0.36;
  diffuseColor.a *= vColor.r * mix(shadow * 0.34, max(pale * 0.62, trail * 0.8), vColor.g);`;

const matrix = new Matrix4();
const turned = new Quaternion();
const spot   = new Vector3();
const size   = new Vector3();
const shown  = new Color();

export function fishMarks(most: number)
{
    const marks = apart(() => new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), markMaterial(), most * 2), dice(LUCK));
    marks.setColorAt(0, shown.setRGB(1, 1, 1));
    marks.count = 0;
    marks.frustumCulled = false;
    marks.renderOrder = 1;
    scene.add(marks);
    detail(null, marks);

    return marks;
}

function markMaterial()
{
    const material = new MeshLambertMaterial({ transparent: true, depthWrite: false });
    material.defines = { USE_UV: '' };

    material.onBeforeCompile = shader =>
    {
        Object.assign(shader.uniforms, { uTime: seaTime, moonlight });
        shader.fragmentShader = 'uniform float uTime;\nuniform float moonlight;\n' + shader.fragmentShader.replace('#include <color_fragment>', PAINT);
    };

    material.customProgramCacheKey = () => 'fish marks';

    return material;
}

// Each frame: none, then `markFish` for every fish that's near the surface, then `showMarks`.
export function clearMarks(marks: InstancedMesh)
{
    marks.count = 0;
}

export function markFish(marks: InstancedMesh, { x, z, h: heading }: Fish, strength: number)
{
    if (strength <= 0)
    {
        return;
    }

    turned.setFromAxisAngle(UP, -heading);
    shown.setRGB(strength, 0, 0);
    add(marks, spot.set(x + SHADOW.x, ABOVE, z + SHADOW.z), size.set(SHADOW.long, 1, SHADOW.wide));
    shown.setRGB(strength, 1, 0);
    add(marks, spot.set(x, ABOVE, z), size.set(RIPPLE.long, 1, RIPPLE.wide));
}

function add(marks: InstancedMesh, at: Vector3, scale: Vector3)
{
    marks.setMatrixAt(marks.count, matrix.compose(at, turned, scale));
    marks.setColorAt(marks.count, shown);
    marks.count++;
}

export function showMarks(marks: InstancedMesh)
{
    marks.instanceMatrix.needsUpdate = true;
    marks.instanceColor!.needsUpdate = true;
}
