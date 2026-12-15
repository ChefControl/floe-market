// Runs before every test file: gives the game the DOM and browser APIs it expects at import time.
import { afterEach, beforeEach, vi } from 'vitest';
import { resetDom } from './dom';

resetDom();

for (const uint8ArrayConstructor of [ArrayBuffer, Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array,
    Float32Array, Float64Array])
{
    Object.defineProperty(globalThis, uint8ArrayConstructor.name, { value: structuredClone(new uint8ArrayConstructor(0)).constructor, writable: true, configurable: true });
}

// jsdom has no WebGL, so the renderer is a stub. Everything else in three.js is real.
vi.mock('three', async importOriginal =>
{
    const three = await importOriginal<typeof import('three')>();
    class WebGLRenderer
    {
        domElement: HTMLCanvasElement;
        shadowMap = { enabled: false, type: 0 };
        outputColorSpace = '';
        constructor(params: { canvas?: HTMLCanvasElement } = {})
        {
            this.domElement = params.canvas ?? document.createElement('canvas');
        }
        setPixelRatio()
        {}
        setSize()
        {}
        render()
        {}
        // (only for what the chip's called, render.ts `gpu`)
        getContext()
        {
            const RENDERER = 0x1F01;

            return { RENDERER, getParameter: (point: number) => (point === RENDERER ? 'Test GPU' : null), getExtension: () => null };
        }
    }

    return { ...three, WebGLRenderer };
});

// jsdom has no 2D canvas either. The game only draws into canvases, so a context that accepts anything will do.
const noop = () =>
{};

const gradient = () => ({ addColorStop: noop });
const metrics  = () => ({ width: 0, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 0, actualBoundingBoxAscent: 0, actualBoundingBoxDescent: 0 });
const ctx2d    = new Proxy<Record<PropertyKey, unknown>>({ createLinearGradient: gradient, createRadialGradient: gradient, measureText: metrics }, {
    get: (record, key) => (key in record ? record[key] : noop),
    set: (record, key, value2) =>
    {
        record[key] = value2;

        return true;
    },
});
HTMLCanvasElement.prototype.getContext = function (type: string)
{
    return type === '2d' ? ctx2d : null;
} as typeof HTMLCanvasElement.prototype.getContext;

// Small seeded PRNG so fish, customers and orders are the same on every run.
export function seeded(seed: number)
{
    return () =>
    {
        seed = seed + 0x6D2B79F5 | 0;
        let time = Math.imul(seed ^ seed >>> 15, 1 | seed);
        time = time + Math.imul(time ^ time >>> 7, 61 | time) ^ time;

        return ((time ^ time >>> 14) >>> 0) / 4294967296;
    };
}

const timers = new Set<unknown>();

for (const factor of ['setTimeout', 'setInterval'] as const)
{
    const real = globalThis[factor] as (...first: unknown[]) => unknown;

    (globalThis as Record<string, unknown>)[factor] = (...first: unknown[]) =>
    {
        const id = real(...first);
        timers.add(id);

        return id;
    };
}

beforeEach(() =>
{
    vi.spyOn(Math, 'random').mockImplementation(seeded(1));
    localStorage.clear();

    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 15, 12), shouldAdvanceTime: true });
});

afterEach(() =>
{
    vi.useRealTimers();

    for (const id of timers)
    {
        clearTimeout(id as number);
    }

    timers.clear();
});
