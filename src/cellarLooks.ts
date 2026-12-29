import type { Object3D } from 'three';
import { barFrame, parts } from './cellar';
import { belowGround, Person } from './characters';
import { mods } from './economy';
import { currentFight, type Role } from './fight';
import { apart, dice, quietly } from './kit';
import { CELLAR_STAGE, PREP, stage } from './layout';
import { player } from './player';
import { popIn } from './pop';
import { dressCrew } from './ringKitchen';
import { spotlight } from './spotlight';
import { staging } from './stageView';
import { BANDCOLLAR_COUNT, DRESSED_AT_COUNT, DRESSED_AT_COUNT_2, UNIFORM_COUNT, UNIFORM_COUNT_2, seatGroups, tracks } from './cellarMaterials';

export { cellarLooks, looksOf } from './cellarMaterials';
import { buildStreet } from './cellarStreet';
import { RAGS, buildCrew } from './cellarCrew';
import { keepOnBackWall } from './cellarCrew/wainscot';
import { buildBowls } from './soupBar/looks';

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
            person.sew('patchFront', 0x5E4E3C);
            person.sew('patchBack', 0x9A8466);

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
        person.sew('cookCap', 0xF4F6F8);
        person.sew('collar', collar);

        if (count >= UNIFORM_COUNT_2)
        {
            person.sew('medal', 0xD2AA4A);
        }

        return person;
    };
}

const dressedAt = (count: number) =>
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

let dressed = -1;
// ---------- keeping them in step ----------
let made = false;
// Not with a boss in, nor while a scene has the player: then what's new just pops in (as for the cellar's tiles).
const free = () => !currentFight().rush && !player.held && !staging();

export function updCellarLooks()
{
    if (stage.n !== CELLAR_STAGE)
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

    keepOnBackWall();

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
