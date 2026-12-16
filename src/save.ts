// Keeps the game on this device: what's written where, and drawing a game that has just been loaded. What a save holds is in src/ecs/save.ts.
import { SAVE_KEY, deviceStore, isStale, markStale, onSaveRequest } from './deviceSave';
import { choice, readLook, setLook, type Choice } from './customize';
import { restore, saveGame } from './ecs/save';
import * as data from './ecs/saveData';
import { keepStage3 } from './flags';
import { showStocked } from './holder';
import { newGoods } from './items';
import { CELLAR_STAGE, level, stage } from './layout';
import { showAnswer } from './offer';
import { redrawPresentTile, showPresents } from './presents';
import { showLoadedCellar } from './ring';
import { simulation } from './simulation';
import { showBelow } from './stage';
import { readDevice } from './tutorial';
import { redrawCellarTiles, redrawTile, tiles } from './unlocks';

export { SAVE_KEY, deviceStore, isStale, replaceSave, wipeSave } from './deviceSave';

// An unreadable save is copied here before starting over, so it can still be recovered by hand.
export const BACKUP_KEY = 'floe-market-backup';

// With how the player looks. Older saves have none, and keep the device's.
export type SaveData = data.SaveData & { look?: Choice };

export function migrate(raw: unknown): SaveData
{
    const saved = data.migrate(raw);

    return { ...saved, look: readLook((raw as { look?: unknown }).look) ?? undefined };
}

let lastSeen: string | null = null;

// Asks the browser not to evict our storage when space runs low. Some browsers ask the player.
let askedPersist = false;

function requestPersistentStorage()
{
    askedPersist = true;
    const storage2 = navigator.storage;

    if (storage2?.persisted && storage2.persist)
    {
        storage2.persisted().then(point => point || storage2.persist()).catch(() =>
        {});
    }
}

// ---------- save / load ----------
export function save()
{
    if (isStale())
    {
        return;
    }

    if (deviceStore.read() !== lastSeen)
    {
        markStale();

        return;
    }

    if (!askedPersist && (tiles.some(tile => tile.paid > 0) || simulation.presents.given > 0))
    {
        requestPersistentStorage();
    }

    const raw = JSON.stringify(saveGame(simulation, { savedAt: Date.now(), look: { ...choice } }));

    if (deviceStore.write(raw))
    {
        lastSeen = raw;
    }
}

// Restores saved progress; returns false when starting fresh.
export function load()
{
    const saved = readSave();

    if (!saved)
    {
        tiles.forEach(redrawTile);

        return false;
    }

    if (saved.look)
    {
        setLook(saved.look);
    }

    // (a game that's met Mr. Fugu keeps stage 3 open on this device, flag or no flag: flags.ts)
    if (saved.fugu)
    {
        keepStage3();
    }

    readDevice();
    restore(simulation, saved);
    drawLoaded();

    return true;
}

function readSave()
{
    lastSeen = deviceStore.read();

    if (lastSeen === null)
    {
        return null;
    }

    try
    {
        return migrate(JSON.parse(lastSeen));
    }
    catch
    {
        deviceStore.write(lastSeen, BACKUP_KEY);

        return null;
    }
}

// What was bought is built already, as it was given back (unlocks.ts).
function drawLoaded()
{
    showPresents({ silent: true });
    redrawPresentTile();
    tiles.forEach(redrawTile);
    showStocked(newGoods);
    showAnswer();

    if (stage.n === CELLAR_STAGE)
    {
        showLoadedCellar();
        redrawCellarTiles();
    }

    if (level.down)
    {
        showBelow();
    }
}

export function startAutosave()
{
    setInterval(save, 2500);
    document.addEventListener('visibilitychange', () =>
    {
        if (document.hidden)
        {
            save();
        }
    });
    // pagehide is the reliable "leaving" signal on iOS; beforeunload covers older desktop browsers.
    window.addEventListener('pagehide', save);
    window.addEventListener('beforeunload', save);
    window.addEventListener('storage', storageEvent =>
    {
        if ((storageEvent.key === SAVE_KEY || storageEvent.key === null) && storageEvent.newValue !== lastSeen)
        {
            markStale();
        }
    });
    document.querySelector('#stale button')?.addEventListener('click', () => location.reload());

    save();
}

onSaveRequest(save);
