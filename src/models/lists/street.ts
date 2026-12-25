import type { ModelList } from './list';

export const street: ModelList = {
    folder: 'street',
    models: [
        'road', 'herPath', 'hills',
        'herHouse', 'streetLamp', 'mailbox', 'picketFence', 'villageHouse', 'chapel', 'presentBox', 'pineTree', 'snowBush',
        'iceFloe', 'iceberg', 'seagull', 'lighthouse', 'farIsland', 'sailboat', 'seaCloud',
    ],
    paints: [
        'hills-far',
        'villageHouse-white', 'villageHouse-sand', 'villageHouse-blue', 'villageHouse-cream', 'villageHouse-paper',
        'pineTree-spring', 'pineTree-summer', 'pineTree-fall',
        'snowBush-spring', 'snowBush-summer', 'snowBush-fall',
        'sailboat-red', 'sailboat-white', 'sailboat-slate',
    ],
    repeating: ['path-winter', 'snowRidge', 'snowGrain', 'grassField', 'hillside-spring', 'hillside-summer', 'hillside-fall'],
};
