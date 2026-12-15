// Runs before every test file: gives the game the DOM and browser APIs it expects at import time.
import { afterEach, beforeEach, vi } from 'vitest';
import { resetDom } from './dom';

resetDom();

// Vitest's jsdom environment swaps the typed arrays (and ArrayBuffer) for jsdom's own, from jsdom's realm, and V8 copies
// an array of numbers into another realm's typed array the slow way, item by item: some 25 times as long. three.js does
// that for every shape it builds, so it was most of the time it took to load the game. Node's own are put back
// (structuredClone makes its copy in Node's realm), all of them together so they still go with each other.
for (const uint8ArrayConstructor of [ArrayBuffer, Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array,
  Float32Array, Float64Array]) {
  Object.defineProperty(globalThis, uint8ArrayConstructor.name, { value: structuredClone(new uint8ArrayConstructor(0)).constructor, writable: true, configurable: true });
}

// jsdom has no WebGL, so the renderer is a stub. Everything else in three.js is real.
vi.mock('three', async importOriginal => {
  const three = await importOriginal<typeof import('three')>();
  class WebGLRenderer {
    domElement: HTMLCanvasElement;
    shadowMap = { enabled: false, type: 0 };
    outputColorSpace = '';
    constructor(params: { canvas?: HTMLCanvasElement } = {}) {
      this.domElement = params.canvas ?? document.createElement('canvas');
    }
    setPixelRatio() {}
    setSize() {}
    render() {}
    /** (only for what the chip's called, render.ts `gpu`) */
    getContext() {
      const RENDERER = 0x1F01;
      return { RENDERER, getParameter: (point: number) => (point === RENDERER ? 'Test GPU' : null), getExtension: () => null };
    }
  }
  return { ...three, WebGLRenderer };
});

// jsdom has no 2D canvas either. The game only draws into canvases, so a context that accepts anything will do.
const noop = () => {};
const gradient = () => ({ addColorStop: noop });
const metrics = () => ({ width: 0, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 0, actualBoundingBoxAscent: 0, actualBoundingBoxDescent: 0 });
const ctx2d = new Proxy({ createLinearGradient: gradient, createRadialGradient: gradient, measureText: metrics } as Record<PropertyKey, unknown>, {
  get: (record, key) => (key in record ? record[key] : noop),
  set: (record, key, value2) => { record[key] = value2; return true; },
});
HTMLCanvasElement.prototype.getContext = function (type: string) {
  return type === '2d' ? ctx2d : null;
} as typeof HTMLCanvasElement.prototype.getContext;

/** Small seeded PRNG so fish, customers and orders are the same on every run. */
export function seeded(seed: number) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let time = Math.imul(seed ^ seed >>> 15, 1 | seed);
    time = time + Math.imul(time ^ time >>> 7, 61 | time) ^ time;
    return ((time ^ time >>> 14) >>> 0) / 4294967296;
  };
}

// Each test loads the game afresh (helpers.ts), but the timers an earlier test's game started (the autosave, the
// cloud's syncs) would carry on behind its back, and could save or sync in the middle of a later test. So whatever
// a test starts is stopped when it ends.
const timers = new Set<unknown>();
for (const factor of ['setTimeout', 'setInterval'] as const) {
  const real = globalThis[factor] as (...first: unknown[]) => unknown;
  (globalThis as Record<string, unknown>)[factor] = (...first: unknown[]) => { const id = real(...first); timers.add(id); return id; };
}

beforeEach(() => {
  vi.spyOn(Math, 'random').mockImplementation(seeded(1));
  localStorage.clear();
  // Every test runs on the same ordinary day (the clock moving on from it as ever), so nothing turns on the day the
  // suite happens to run.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 15, 12), shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
  for (const id of timers) clearTimeout(id as number);
  timers.clear();
});
