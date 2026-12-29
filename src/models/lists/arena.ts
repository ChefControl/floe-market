import type { ModelList } from './list';

export const arena: ModelList = {
    folder:      'arena',
    underground: true,
    models:      [
        'arenaBoard', 'arenaCladding', 'arenaClutter', 'arenaPatches', 'barFloorBoards', 'catfishBoss', 'ceilingBeam', 'cellarCrags',
        'chankoCounter', 'chipsCashier', 'crabBoss', 'crateStand', 'crestBanner', 'dohyoRing', 'doorFrame', 'fanClothes',
        'fanTunnel', 'fightGong', 'fuguChipPile', 'gyoji', 'kitchenNoren', 'octopusBoss', 'paperLantern', 'plankWalkway', 'plankWall', 'pufferBoss',
        'pufferLantern', 'refundSign', 'ringBuckets', 'ringCordon', 'ringDrum', 'ringLamp', 'rockKerb', 'roomSign', 'sakeBarrels', 'seatCushion',
        'sharkBoss', 'smokingTray', 'stewBowl', 'sumoWrestler', 'teppoPost', 'timberWall', 'vipBox', 'vipMat',
    ],
    paints: [
        'crestBanner-indigo', 'crestBanner-plum', 'crestBanner-purple', 'fuguChipPile-gold', 'paperLantern-paper', 'seatCushion-purple',
    ],
    repeating: [
        'boards', 'denBoards', 'dirt', 'earth', 'flags', 'looTiles', 'parquet', 'stoneTiles',
    ],
};
