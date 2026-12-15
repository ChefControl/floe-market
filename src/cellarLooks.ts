import type { Object3D } from 'three';
import { barFrame, parts } from './cellar';
import { belowGround, Person } from './characters';
import { mods } from './economy';
import { currentFight, type Role } from './fight';
import { apart, dice, K, quietly } from './kit';
import { PREP, stage } from './layout';
import { player } from './player';
import { popIn } from './pop';
import { G } from './render';
import { dressCrew } from './ringKitchen';
import { spotlight } from './spotlight';
import { staging } from './stageView';
import { BANDCOLLAR_COUNT, DRESSED_AT_COUNT, DRESSED_AT_COUNT_2, UNIFORM_COUNT, UNIFORM_COUNT_2, UPD_CELLAR_LOOKS_STAGE_N_VALUE, seatGroups, tracks } from './cellarMaterials';

export { cellarLooks, looksOf } from './cellarMaterials';
import { buildStreet } from './cellarStreet';
import { COLLAR, RAGS, buildBowls, buildCrew, wear } from './cellarCrew';

function uniform(count: number): ((role: Role) => Person) | null
{
    if (count <= 0)
    {
        return null;
    }

    if (count === 1)
    {
        return role =>
        {
            const [shirt, rag] = RAGS[role];
            const person       = belowGround(new Person(shirt));
            person.headband(rag);
            // patches sewn on, front and back
            wear({ person, geo: G.box, color: 0x5E4E3C, x: 0.09, y: 0.64, z: 0.255, scale: [0.1, 0.09, 0.02] });
            wear({ person, geo: G.box, color: 0x9A8466, x: -0.1, y: 0.5, z: -0.27, scale: [0.11, 0.1, 0.02] });

            return person;
        };
    }

    if (count < UNIFORM_COUNT)
    {
        return () =>
        {
            const person = belowGround(new Person(0x6A7A8C));
            person.headband(0xF4F1EA);

            return person;
        };
    }

    const [band, collar] = count < BANDCOLLAR_COUNT ? [0x2B3A67, 0x2B3A67] : [0x5B2A86, 0x5B2A86];

    return () =>
    {
        const person = belowGround(new Person(0xF4F6F8));
        person.headband(band);
        wear({ person, geo: G.cyl, color: 0xF4F6F8, x: 0, y: 1.21, z: 0.02, scale: [0.18, 0.12, 0.18] });
        wear({ person, geo: COLLAR(), color: collar, x: 0, y: 0.9, z: 0.02, scale: [1, 1, 1], rx: Math.PI / 2 });

        if (count >= UNIFORM_COUNT_2)
        {
            wear({ person, geo: K.dot, color: 0xD2AA4A, x: 0.08, y: 0.72, z: 0.265, scale: [0.035, 0.035, 0.012] });
        }

        return person;
    };
}

const dressedAt = (count: number) =>
{
    const chooseDressedAt = () =>
    {
        if (count <= 0)
        {
            return 0;
        }

        if (count === 1)
        {
            return 1;
        }

        if (count < DRESSED_AT_COUNT)
        {
            return 2;
        }

        if (count < DRESSED_AT_COUNT_2)
        {
            return 6;
        }

        return 8;
    };

    return (chooseDressedAt());
};

let dressed = -1;
// ---------- keeping them in step ----------
let made = false;
// Not with a boss in, nor while a scene has the player: then what's new just pops in (as for the cellar's tiles).
const free = () => !currentFight().rush && !player.held && !staging();

export function updCellarLooks()
{
    if (stage.n !== UPD_CELLAR_LOOKS_STAGE_N_VALUE)
    {
        return;
    }

    if (!made)
    {
        made = true;
        apart(() =>
        {
            buildStreet();
            buildBowls();
            buildCrew();
        }, dice(0x100C5));
    }

    for (const seatGroup of seatGroups)
    {
        seatGroup.g.visible = seatGroup.part === 'base' || parts[seatGroup.part].visible;
    }

    for (const track of Object.values(tracks))
    {
        const count = mods[track.id];

        if (count === track.at)
        {
            continue;
        }

        const up              = track.at >= 0 && count > track.at;
        const lit: Object3D[] = [];

        const addTrack = () =>
        {
            for (const left of track.looks)
            {
                const want = left.from <= count && count < left.to;

                if (want && !left.o.visible && up)
                {
                    popIn(left.o);
                    lit.push(left.o);
                }

                left.o.visible = want;
            }

            if (track.id === 'bowls')
            {
                barFrame.visible = count === 0;
            }

            if (track.id === 'cellarcrew' && dressedAt(count) !== dressed)
            {
            // (in their own clothes to begin with: nothing to change; and clothes made off the game's luck, as scenery is)
                const first = dressed < 0;
                dressed = dressedAt(count);
                const hires = first && !dressed ? [] : quietly(() => dressCrew(uniform(dressed)));

                // (the spotlight's on the prep hall's own, if any are hired)
                if (up)
                {
                    const here = hires.filter(object => object.position.x > PREP.x0 && object.position.x < PREP.x1);
                    lit.push(...(here.length ? here : hires));
                }
            }
        };

        addTrack();

        track.at = count;

        if (up && lit.length && free())
        {
            spotlight(lit, { close: track.close(Math.min(count, 8)), when: free });
        }
    }
}
