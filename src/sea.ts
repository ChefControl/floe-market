// The water and the weather on the ground, on High graphics (graphics.ts): a low-poly sea whose facets roll and glint,
// foam that laps the shore and rings the floes and posts, and the shadows of clouds drifting over everything. Low
// keeps the flat sea and its two strips of foam (world.ts).
import {
  Color, CustomBlending, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshPhongMaterial, Object3D,
  PlaneGeometry, RepeatWrapping, RingGeometry, ShaderMaterial, SrcColorFactor, type Texture, Vector3, ZeroFactor,
} from 'three';
import { dice, jitter, quietly } from './kit';
import { canvasTex, scene } from './render';

/** Seconds of play, shared by every shader here. */
const time = { value: 0 };
/** How high the waves roll either side of the sea's level. */
export const WAVE = 0.06;

// The sea's height at a point, in the vertex shader: three swells of different lengths crossing, the shortest giving
// the facets their tilt. (World x and z; `t` is the time.)
const SWELL = /* glsl */`
float swell(vec2 p, float t) {
  return sin(p.x * 0.8 + t * 1.1) * 0.45 + sin(p.y * 1.25 - t * 0.9 + p.x * 0.5) * 0.35
    + sin((p.x - p.y) * 2.6 + t * 1.9) * 0.2;
}`;

/**
 * The sea's surface: a plane cut into small triangles, nudged off the grid so they don't line up, that rolls with the
 * swell. Its edges stay straight, so it meets the shore and the dock where the flat sea did, and the points along them
 * stay on the grid, so another piece of sea cut the same size meets it point to point (world.ts: the bay's in pieces).
 */
export function seaGeometry(width2: number, distance: number) {
  const geometry = new PlaneGeometry(width2, distance, Math.round(width2 / 0.9), Math.round(distance / 0.9));
  const point = geometry.attributes.position, sx = width2 / Math.round(width2 / 0.9), sy = distance / Math.round(distance / 0.9);
  for (let i = 0; i < point.count; i++) {
    const x = point.getX(i), y = point.getY(i), edgeX = Math.abs(Math.abs(x) - width2 / 2) <= 1e-3, edgeY = Math.abs(Math.abs(y) - distance / 2) <= 1e-3;
    // (the dice are thrown for a point on an edge all the same, so the scenery after it comes out as it always has)
    if (!edgeX) { const count2 = jitter(-0.3, 0.3) * sx; if (!edgeY) point.setX(i, x + count2); }
    if (!edgeY) { const count3 = jitter(-0.3, 0.3) * sy; if (!edgeX) point.setY(i, y + count3); }
  }
  return geometry;
}

/**
 * The sea's material: the flat sea's colours (`map`), shaded facet by facet as the swell tilts them, and a glint off
 * the facets that catch the light. The plane lies flat (turned -90° about x), so its own z is up.
 */
export function seaMaterial(map: Texture) {
  const material = new MeshPhongMaterial({ map, flatShading: true, shininess: 30, specular: 0x203038 });
  material.onBeforeCompile = scale2 => {
    scale2.uniforms.uTime = time;
    scale2.vertexShader = `uniform float uTime;\n${SWELL}\n` + scale2.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.z += swell((modelMatrix * vec4(position, 1.0)).xz, uTime) * ${WAVE.toFixed(3)};`);
    scale2.fragmentShader = scale2.fragmentShader.replace('#include <fog_fragment>', `
      // how far this facet tilts off level shades it, and the ones tilted toward the light glint
      vec3 tilt = normal - normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      gl_FragColor.rgb *= 1.0 + dot(tilt, vec3(1.1, 1.4, 0.7)) * 1.5;
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0), smoothstep(0.055, 0.08, dot(tilt, normalize(vec3(-0.5, 0.8, 0.4)))) * 0.6);
      #include <fog_fragment>`);
  };
  material.customProgramCacheKey = () => 'sea';
  return material;
}

/**
 * A strip of foam `len` long, lying flat: its edge wobbles along its length, and with `lap` it slides out and back
 * like a wave washing up the shore, fading as it goes.
 */
export function foamStrip(len: number, width: number, lap = 0) {
  const material = new MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: lap ? 0.5 : 0.85, depthWrite: false });
  material.onBeforeCompile = scale2 => {
    scale2.uniforms.uTime = time;
    scale2.vertexShader = 'uniform float uTime;\nvarying float vLap;\n' + scale2.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float edge = step(0.0, position.y);
      float wash = ${lap.toFixed(2)} * (0.5 + 0.5 * sin(uTime * 0.9 + position.x * 0.15));
      transformed.y += edge * (sin(position.x * 1.7 + uTime * 1.3) * 0.07 + sin(position.x * 0.55 - uTime * 0.6) * 0.06) + wash;
      vLap = 1.0 - ${lap ? '0.85 * (wash / ' + lap.toFixed(2) + ')' : '0.0'};`);
    scale2.fragmentShader = 'varying float vLap;\n' + scale2.fragmentShader.replace('#include <opacity_fragment>',
      '#include <opacity_fragment>\n      diffuseColor.a *= vLap;');
  };
  material.customProgramCacheKey = () => 'foam' + lap;
  const strip = new Mesh(new PlaneGeometry(len, width, Math.round(len / 0.35), 1), material);
  strip.rotation.x = -Math.PI / 2;
  return strip;
}

// ---------- rings of foam ----------
// Every ring is drawn at once, one copy each of the same ring (they'd be a draw call apiece): each where its marker
// stands, swelling and fading on its own beat, its fade carried in the copy's colour.
const RINGS = 64;
const rings: { at: Object3D; r: number; ph: number }[] = [];
const ringGeo = quietly(() => new RingGeometry(0.86, 1, 22, 1));
// (with dice of its own, so the scenery's are left as they were)
const ringMesh = quietly(() => {
  const mat = new MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, depthWrite: false, side: DoubleSide });
  mat.onBeforeCompile = scale2 => {
    scale2.fragmentShader = scale2.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.a *= vColor.r;');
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
/**
 * A ring of foam round something standing in the water, `r` across; it swells and fades with the swell. Returns its
 * marker, to place where the ring goes: it shows while the marker does.
 */
export function foamRing(radius: number) {
  const at = new Object3D();
  // the scenery's dice, as many as the ring's own mesh and material once took, so what's built after looks the same
  for (let i = 0; i < 4; i++) Math.random();
  rings.push({ at, r: radius, ph: jitter(0, 6) });
  return at;
}
const flat = new Matrix4().makeRotationX(-Math.PI / 2), m4 = new Matrix4(), size = new Vector3(), fade = new Color();
const showing = (object: Object3D) => { for (let index: Object3D | null = object; index; index = index.parent) if (!index.visible) return false; return object.parent !== null; };

// ---------- cloud shadows ----------
/** Soft blobs of shade, tiling seamlessly, for the clouds' shadows. */
const cloudTex = quietly(() => canvasTex(256, 256, (context, width2, height) => {
  context.fillStyle = '#fff'; context.fillRect(0, 0, width2, height);
  for (let i = 0; i < 9; i++) {
    const x = jitter(0, width2), y = jitter(0, height), radius = jitter(34, 70);
    for (const dx of [-width2, 0, width2]) for (const dy of [-height, 0, height]) {
      const canvasGradient = context.createRadialGradient(x + dx, y + dy, radius * 0.2, x + dx, y + dy, radius);
      canvasGradient.addColorStop(0, 'rgba(0,0,0,.55)'); canvasGradient.addColorStop(0.6, 'rgba(0,0,0,.35)'); canvasGradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = canvasGradient; context.beginPath(); context.ellipse(x + dx, y + dy, radius * 1.4, radius, 0.4, 0, 7); context.fill();
    }
  }
}));
cloudTex.tex.wrapS = cloudTex.tex.wrapT = RepeatWrapping;
/** Where the camera looks: the shadows fade out a way from it, before the fog. */
const focus = { value: new Vector3() };
const drift = { value: new Vector3() };
const strength = { value: 0.3 };
const sheets: Mesh[] = [];
/**
 * The clouds' shadows, laid over the ground at height `y`: a sheet that darkens what's under it where the clouds are,
 * sliding with the wind. It follows the camera (updSea), so it only has to cover what's on screen.
 */
export function cloudShadows(y: number, size?: { w: number; d: number }) {
  const material = new ShaderMaterial({
    uniforms: { map: { value: cloudTex.tex }, focus, drift, strength },
    vertexShader: /* glsl */`
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform vec3 focus; uniform vec3 drift; uniform float strength;
      varying vec3 vW;
      void main() {
        float shade = 1.0 - texture2D(map, vW.xz / 28.0 + drift.xy).r;
        float near = 1.0 - smoothstep(16.0, 30.0, distance(vW.xz, focus.xz));
        gl_FragColor = vec4(vec3(1.0 - shade * strength * near), 1.0);
      }`,
    transparent: true, depthWrite: false,
    blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor,
  });
  const sheet = new Mesh(new PlaneGeometry(size?.w ?? 70, size?.d ?? 70), material);
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.y = y;
  sheet.renderOrder = 5;
  sheet.frustumCulled = false;
  if (!size) sheets.push(sheet); // the big one follows the camera; one `size` across stays over what it's laid on
  return sheet;
}

/** Moves the water and the clouds on: `t` is seconds of play, `at` where the camera looks. */
export function updSea(time2: number, at: Vector3) {
  time.value = time2;
  let count2 = 0;
  for (const ring of rings) {
    if (count2 === RINGS || !showing(ring.at)) continue;
    const sine = Math.sin(time2 * 1.4 + ring.ph), scale2 = ring.r * (1.06 + 0.07 * sine);
    ring.at.updateWorldMatrix(true, false);
    ringMesh.setMatrixAt(count2, m4.copy(ring.at.matrixWorld).multiply(flat).scale(size.setScalar(scale2)));
    ringMesh.setColorAt(count2++, fade.setScalar(0.45 + 0.25 * sine));
  }
  ringMesh.count = count2;
  ringMesh.visible = count2 > 0;
  ringMesh.instanceMatrix.needsUpdate = true;
  ringMesh.instanceColor!.needsUpdate = true;
  focus.value.copy(at);
  drift.value.set(time2 * 0.006, time2 * 0.0035, 0);
  for (const sheet2 of sheets) { sheet2.position.x = at.x; sheet2.position.z = at.z; }
}

