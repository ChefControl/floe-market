/// <reference types="vite/client" />
import type { Group, Mesh, MeshStandardMaterial, BufferGeometry } from 'three';
import { highBuilt } from './graphics';
import { installDock, type Paint } from './dockModels';

// Export names identify rigid parts. Each top-level Blender collection is one part.
const urls = import.meta.glob<string>('./models/*.glb', { eager: true, query: '?url', import: 'default' });
type Pack = 'service' | 'wardrobe' | 'market' | 'farm' | 'club' | 'soup' | 'arena';
const library = new Map<string, Map<string, Paint[]>>();

export function visualPart(pack: Pack, name: string): Paint[] | undefined {
  return library.get(pack)?.get(name);
}

export function readParts(scene: Group) {
  const parts = new Map<string, Paint[]>();
  for (const part of scene.children) {
    const pieces: Paint[] = [];
    if (!part.name || parts.has(part.name)) throw new Error('Invalid collection name');
    part.traverse(obj => {
      const mesh = obj as Mesh<BufferGeometry, MeshStandardMaterial>;
      if (!mesh.isMesh) return;
      const { geometry: geo, material } = mesh;
      if (!geo.index || !geo.attributes.normal || !geo.attributes.position) throw new Error('Invalid geometry');
      pieces.push({ geo, slot: material.name, c: material.color.getHex() });
    });
    if (!pieces.length) throw new Error('Empty part ' + part.name);
    parts.set(part.name, pieces);
  }
  return parts;
}

async function download([path, url]: [string, string]) {
  const key = path.slice('./models/'.length, -4);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(String(res.status));
    return { key, data: await res.arrayBuffer() };
  } catch (err) {
    console.warn('Using built-in artwork for ' + key, err);
  } finally {
    clearTimeout(timer);
  }
}

// Called once by boot before main. Download in parallel, then parse the self-contained
// GLBs together. Three generates random UUIDs for each mesh, material and group. Give
// those UUIDs private dice so a failed download never changes the game's next catch.
// Do not run the game or wait for network requests with these dice in place.
export async function loadVisualPacks() {
  if (!highBuilt) return;
  const [loader, files] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js').catch(err => {
      console.warn('Using built-in artwork', err);
    }),
    Promise.all(Object.entries(urls).map(download)),
  ]);
  if (!loader) return;
  const luck = Math.random;
  let seed = 0x6d61726b;
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  try {
    await Promise.all(files.map(async file => {
      if (!file) return;
      try {
        const { scene } = await new loader.GLTFLoader().parseAsync(file.data, '');
        const parts = readParts(scene);
        if (file.key === 'dock') installDock(parts);
        else library.set(file.key, parts);
      } catch (err) {
        console.warn('Using built-in artwork for ' + file.key, err);
      }
    }));
  } finally {
    Math.random = luck;
  }
}
