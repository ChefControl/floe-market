import {
    Color, CustomBlending, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Object3D, ShaderChunk,
    PlaneGeometry, RepeatWrapping, RingGeometry, ShaderMaterial, SrcColorFactor, Vector3, ZeroFactor,
} from 'three';
import { dice, jitter, quietly } from './kit';
import { canvasTex, scene } from './render';
import { amount, onBlend, SNOWY } from './season';
import { WATER } from './sea/look';
import { seaTime, SHORES, shoreUniforms, TO_LAND } from './sea/shores';

const EDGE_X_THRESHOLD     = 1e-3;
const EDGE_Y_THRESHOLD     = 1e-3;
const FOAM_RING_STEP_COUNT = 4;
const CLOUD_TEX_STEP_COUNT = 9;
const RING_RUNS            = 5;
export const WASH_WIDE     = 0.8;

export const WAVE = 0.06;

// How high the rolling sea lies.
export const SEA_Y = 0.045;

const SWELL = `
uniform float uTime;
varying vec3 vSpot;
${TO_LAND}
float swell(vec2 p, float t) {
  return sin(p.x * 0.8 + t * 1.1) * 0.45 + sin(p.y * 1.25 - t * 0.9 + p.x * 0.5) * 0.35
    + sin((p.x - p.y) * 2.6 + t * 1.9) * 0.2;
}`;

// Its shadows lie a little under the waves: paler than on the ground, their edges swaying.
const SHADOWS = ShaderChunk.lights_fragment_begin.replace(
    /getShadow\( directionalShadowMap\[ i \](.*?)vDirectionalShadowCoord\[ i \] \)/,
    'mix( 0.45, 1.0, getShadow( directionalShadowMap[ i ]$1vDirectionalShadowCoord[ i ] + sway ) )',
);

export function seaGeometry(width2: number, distance: number)
{
    const geometry = new PlaneGeometry(width2, distance, Math.round(width2 / 0.9), Math.round(distance / 0.9));
    const point    = geometry.attributes.position;
    const sx       = width2 / Math.round(width2 / 0.9);
    const sy       = distance / Math.round(distance / 0.9);

    for (let i = 0; i < point.count; i++)
    {
        const x     = point.getX(i);
        const y     = point.getY(i);
        const edgeX = Math.abs(Math.abs(x) - width2 / 2) <= EDGE_X_THRESHOLD;
        const edgeY = Math.abs(Math.abs(y) - distance / 2) <= EDGE_Y_THRESHOLD;

        // (the dice are thrown for a point on an edge all the same, so the scenery after it comes out as it always has)
        if (!edgeX)
        {
            const count2 = jitter(-0.3, 0.3) * sx;

            if (!edgeY)
            {
                point.setX(i, x + count2);
            }
        }

        if (!edgeY)
        {
            const count3 = jitter(-0.3, 0.3) * sy;

            if (!edgeX)
            {
                point.setY(i, y + count3);
            }
        }
    }

    return geometry;
}

// The sea itself: lit like the ground, so that its foam and its glints follow the light.
export function seaMaterial()
{
    return afloat(new MeshLambertMaterial({}), 'sea', `
      diffuseColor.rgb = water(vSpot, land, near);
      float wall = toWall(vSpot.xz);
      float white = max(foam(vSpot.xz, wall, min(land, wall)), wakeFoam(vSpot.xz));
      diffuseColor.rgb = mix(diffuseColor.rgb, FOAM, white);`);
}

// The last thin water, that runs up a bank and back: clear as it thins out, with a white lip.
function washMaterial()
{
    return afloat(new MeshLambertMaterial({ transparent: true, depthWrite: false }), 'wash', `
      vec4 ragged = texture2D(uTile, vSpot.xz / 5.0);
      float reach = 0.30 + 0.12 * sin(uTime * 0.8 + ragged.g * 6.0) + (ragged.r - 0.5) * 0.45;
      float inland = -land;
      diffuseColor.rgb = mix(water(vSpot, 0.0, near), FOAM, smoothstep(reach - 0.17, reach - 0.08, inland));
      diffuseColor.a = mix(1.0, 0.55, smoothstep(0.0, 0.3, inland)) * (1.0 - smoothstep(reach - 0.02, reach + 0.03, inland));`);
}

function afloat(material: MeshLambertMaterial, kind: string, paint: string)
{
    material.onBeforeCompile = shader =>
    {
        Object.assign(shader.uniforms, shoreUniforms);
        shader.vertexShader = `${SWELL}\n` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSpot = (modelMatrix * vec4(position, 1.0)).xyz;
      transformed.z += swell(vSpot.xz, uTime) * ${WAVE.toFixed(3)} * smoothstep(0.0, 1.5, toLand(vSpot.xz));`);
        shader.fragmentShader = `varying vec3 vSpot;\n${SHORES}\n${WATER}\n` + shader.fragmentShader
            .replace('#include <map_fragment>', `
      float land = toLand(vSpot.xz);
      float near = 1.0 - smoothstep(28.0, 46.0, length(vViewPosition));
      vec4 sway = vec4((texture2D(uTile, vSpot.xz / 2.4 + uTime * vec2(0.03, 0.02)).rg - 0.5) * 0.014, 0.0, 0.0);
      ${paint}`)
            .replace('#include <lights_fragment_begin>', SHADOWS);
    };

    material.customProgramCacheKey = () => kind;

    return material;
}

// A strip of that thin water over the edge of a bank, `len` metres along it.
export function washStrip(len: number)
{
    const strip = new Mesh(new PlaneGeometry(len, WASH_WIDE), washMaterial());
    strip.rotation.x = -Math.PI / 2;
    strip.receiveShadow = true;

    return strip;
}

const RINGS                                            = 64;
const rings: { at: Object3D; r: number; ph: number }[] = [];
const ringGeo                                          = quietly(() => new RingGeometry(0.62, 1.3, 26, 1));
// (with dice of its own, so the scenery's are left as they were)
const ringMesh = quietly(() =>
{
    const mat = new MeshLambertMaterial({ color: 0xEDF7FA, transparent: true, depthWrite: false });
    mat.defines = { USE_UV: '' };

    // (its colour isn't one: red says how far its ripple has run out)
    mat.onBeforeCompile = shader =>
    {
        Object.assign(shader.uniforms, shoreUniforms);
        shader.fragmentShader = 'uniform sampler2D uTile;\nuniform float uTime;\nuniform vec3 uSnow;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      vec2 off = (vUv - 0.5) * 2.0;
      float ragged = texture2D(uTile, vUv * 0.45 + uTime * 0.01).r - 0.5;
      float away = length(off) * 1.3 + ragged * 0.22;
      float run = vColor.r;
      float hug = 1.0 - smoothstep(0.03, 0.08, abs(away - 0.86));
      float line = 1.0 - smoothstep(0.015, 0.05, abs(away - 0.92 - run * 0.3));
      diffuseColor.rgb *= uSnow;
      diffuseColor.a *= max(hug * 0.8, line * (1.0 - run) * 0.7);`);
    };

    mat.customProgramCacheKey = () => 'foam ring';
    const instancedMesh = new InstancedMesh(ringGeo, mat, RINGS);
    instancedMesh.setColorAt(0, new Color(1, 1, 1));
    instancedMesh.count = 0;
    instancedMesh.renderOrder = 1;
    instancedMesh.frustumCulled = false; // its rings are all over the map
    scene.add(instancedMesh);

    return instancedMesh;
}, dice(0xF0A3));

export function foamRing(radius: number)
{
    const at = new Object3D();

    // the scenery's dice, as many as the ring's own mesh and material once took, so what's built after looks the same
    for (let i = 0; i < FOAM_RING_STEP_COUNT; i++)
    {
        Math.random();
    }

    rings.push({ at, r: radius, ph: jitter(0, 6) });

    return at;
}

const flat = new Matrix4().makeRotationX(-Math.PI / 2);
const m4   = new Matrix4();
const size = new Vector3();
const fade = new Color();

const showing = (object: Object3D) =>
{
    for (let index: Object3D | null = object; index; index = index.parent)
    {
        if (!index.visible)
        {
            return false;
        }
    }

    return object.parent !== null;
};

const cloudTex = quietly(() => canvasTex(256, 256, (context, width2, height) =>
{
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width2, height);

    for (let i = 0; i < CLOUD_TEX_STEP_COUNT; i++)
    {
        const x      = jitter(0, width2);
        const y      = jitter(0, height);
        const radius = jitter(34, 70);

        for (const dx of [-width2, 0, width2])
        {
            for (const dy of [-height, 0, height])
            {
                const canvasGradient = context.createRadialGradient(x + dx, y + dy, radius * 0.2, x + dx, y + dy, radius);
                canvasGradient.addColorStop(0, 'rgba(0,0,0,.55)');
                canvasGradient.addColorStop(0.6, 'rgba(0,0,0,.35)');
                canvasGradient.addColorStop(1, 'rgba(0,0,0,0)');
                context.fillStyle = canvasGradient;
                context.beginPath();
                context.ellipse(x + dx, y + dy, radius * 1.4, radius, 0.4, 0, 7);
                context.fill();
            }
        }
    }
}));
cloudTex.tex.wrapS = cloudTex.tex.wrapT = RepeatWrapping;

const focus          = { value: new Vector3() };
const drift          = { value: new Vector3() };
const STRONGEST      = 0.2;
const strength       = { value: STRONGEST };
const sheets: Mesh[] = [];

export function cloudShadows(y: number, size?: { w: number; d: number })
{
    const material = new ShaderMaterial({
        uniforms:     { map: { value: cloudTex.tex }, focus, drift, strength },
        vertexShader: `
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `
      uniform sampler2D map; uniform vec3 focus; uniform vec3 drift; uniform float strength;
      varying vec3 vW;
      void main() {
        float shade = 1.0 - texture2D(map, vW.xz / 28.0 + drift.xy).r;
        float near = 1.0 - smoothstep(16.0, 30.0, distance(vW.xz, focus.xz));
        gl_FragColor = vec4(vec3(1.0 - shade * strength * near), 1.0);
      }`,
        transparent: true, depthWrite:  false,
        blending:    CustomBlending, blendSrc:    ZeroFactor, blendDst:    SrcColorFactor,
    });
    const sheet = new Mesh(new PlaneGeometry(size?.w ?? 70, size?.d ?? 70), material);
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.y = y;
    sheet.renderOrder = 5;
    sheet.frustumCulled = false;

    // Grey on white snow looks like dirt, so there are none in winter.
    const fade = () =>
    {
        strength.value = STRONGEST * (1 - amount(SNOWY));
        sheet.visible = strength.value > 0;
    };

    fade();
    onBlend(fade);

    if (!size)
    {
        sheets.push(sheet);
    } // the big one follows the camera; one `size` across stays over what it's laid on

    return sheet;
}

export function updSea(time2: number, at: Vector3)
{
    seaTime.value = time2;
    let count2 = 0;

    for (const ring of rings)
    {
        if (count2 === RINGS || !showing(ring.at))
        {
            continue;
        }

        ring.at.updateWorldMatrix(true, false);
        ringMesh.setMatrixAt(count2, m4.copy(ring.at.matrixWorld).multiply(flat).scale(size.setScalar(ring.r * 1.06)));
        ringMesh.setColorAt(count2++, fade.setScalar((time2 / RING_RUNS + ring.ph) % 1));
    }

    ringMesh.count = count2;
    ringMesh.visible = count2 > 0;
    ringMesh.instanceMatrix.needsUpdate = true;
    ringMesh.instanceColor!.needsUpdate = true;
    focus.value.copy(at);
    drift.value.set(time2 * 0.006, time2 * 0.0035, 0);

    for (const sheet2 of sheets)
    {
        sheet2.position.x = at.x;
        sheet2.position.z = at.z;
    }
}
