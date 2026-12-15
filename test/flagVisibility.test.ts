import { type BufferGeometry, Mesh, type MeshLambertMaterial, ShaderLib } from 'three';
import { expect, it } from 'vitest';
import { loadGame } from './helpers';

it('keeps the atlas and one strip per quality, tracking only the current player and landed stack on High', async () => {
  const { player, render, items } = await loadGame();
  const { restaurantAds } = await import('../src/ads');
  const { choose } = await import('../src/graphics');
  const flags = restaurantAds[restaurantAds.length - 1].g;
  const [low, high] = flags.children.filter(o => o instanceof Mesh && o.material.map) as Mesh<BufferGeometry, MeshLambertMaterial>[];
  expect(high.material.map).toBe(low.material.map);
  expect(low.material.transparent).toBe(false);
  expect(high.material.transparent && high.material.forceSinglePass).toBe(true);
  const { camera, renderer, scene } = render;
  const shader = { uniforms: {}, fragmentShader: ShaderLib.lambert.fragmentShader } as Parameters<typeof high.material.onBeforeCompile>[0];
  high.material.onBeforeCompile(shader, renderer);
  const draw = () => {
    camera.updateMatrixWorld();
    high.material.onBeforeRender(renderer, scene, camera, high.geometry, high, flags);
  };
  player.g.position.set(-1, 0.15, 11.7);
  player.back.put(items.newFillet());
  player.back.put(items.newFillet());
  camera.position.set(4, 15, 23);
  camera.lookAt(player.g.position);
  draw();
  const { uTop, uBottom, uTorso } = shader.uniforms;
  expect(uTop.value).toEqual(player.back.items[1].position.clone().applyMatrix4(camera.matrixWorldInverse));
  expect(uBottom.value).toEqual(player.back.items[0].position.clone().applyMatrix4(camera.matrixWorldInverse));
  choose('low');
  expect(low.visible && !high.visible).toBe(true);
  player.back.clear();
  camera.position.z -= 3;
  choose('high');
  draw();
  expect(high.visible && !low.visible).toBe(true);
  expect(uTop.value).toEqual(uTorso.value);
  expect(uBottom.value).toEqual(uTorso.value);
});
