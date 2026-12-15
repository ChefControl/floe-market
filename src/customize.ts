import { isHigh, onQuality } from './graphics';
import { openSettings } from './settings';
import { level } from './layout';
import { player } from './player';
import { Mesh, type Object3D, Raycaster, type Vector3 } from 'three';
import { CAM_YAW, camera, OFF, scene } from './render';
import { V } from './util';
import { FRAMES, GREY, HAIR, LEGS, rng, SHOES, SKINS, SKIRTS, type Cheeks, type Cut, type Eyes, type Face, type Mouth } from './wardrobe';

const WOMAN_DICE_THRESHOLD       = 0.5;
const CUSTOMIZE_DICE_THRESHOLD   = 0.25;
const CUSTOMIZE_DICE_THRESHOLD_2 = 0.6;
const CLOSE_UP_NEAR_THRESHOLD    = 0.01;

const INCLUDE_CHILDREN = true;

export interface Choice {
    woman:  boolean;
    skin:   number;
    hair:   number;
    cut:    Cut;
    eyes:   Eyes;
    mouth:  Mouth;
    cheeks: Cheeks;
    face:   Face;

    glasses: number | null;

    top:  number;
    legs: number;

    skirt: number | null;

    shoes: number;
}
type Key = keyof Choice;

export const OPTIONS: { [Item in Key]: readonly Choice[Item][] } = {
    woman:   [false, true],
    skin:    SKINS,
    hair:    [...HAIR, GREY],
    cut:     ['short', 'quiff', 'curly', 'bald', 'long', 'ponytail', 'bun', 'bob'],
    eyes:    ['dot', 'round', 'sparkle', 'happy', 'sleepy', 'lashes', 'angry', 'wink'],
    mouth:   ['none', 'smile', 'grin', 'tongue', 'o', 'flat', 'smirk', 'frown'],
    face:    ['bare', 'mustache', 'beard', 'goatee', 'earrings'],
    glasses: [null, ...FRAMES],
    top:     [0xFF6B4A, 0xF2B33D, 0x3FA37C, 0x2EC4B6, 0x5B8DEF, 0x7A6FF0, 0xE85D75, 0x2C3A47],
    legs:    LEGS,
    skirt:   [null, ...SKIRTS],
    shoes:   SHOES,
    cheeks:  ['plain', 'rosy', 'freckles'],
};

const BASE = { ...player.g.style };

export const DEFAULT: Choice = {
    woman:   false, skin:    BASE.skin, hair:    BASE.hair, cut:     BASE.cut, eyes:    BASE.eyes, mouth:   BASE.mouth, cheeks:  BASE.cheeks, face:    BASE.face,
    glasses: BASE.glasses, top:     player.g.color, legs:    BASE.legs, skirt:   BASE.skirt, shoes:   BASE.shoes,
};

export const choice: Choice = { ...DEFAULT };

export function readLook(raw: unknown): Choice | null
{
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    {
        return null;
    }

    const record  = raw as Record<string, unknown>;
    const record2 = { ...DEFAULT } as Record<Key, unknown>;

    for (const factor of Object.keys(OPTIONS) as Key[])
    {
        if ((OPTIONS[factor] as readonly unknown[]).includes(record[factor]))
        {
            record2[factor] = record[factor];
        }
    }

    return record2 as unknown as Choice;
}

const KEY = 'floe-market-look';

function dressPlayer()
{
    // (and done picking, back in summer clothes if they're down in the cellar, where it's hot: stage.ts's setLevel)
    const { top, ...st } = choice;
    const trying         = !panel.hidden;

    const chooseSeason = () =>
    {
        if (trying)
        {
            return 'spring';
        }

        if (level.down)
        {
            return 'summer';
        }

        return null;
    };

    player.g.season = chooseSeason();
    player.g.restyle(top, { ...BASE, ...st, spring: trying ? 'bare' : BASE.spring });
}

export function setLook(partial: Partial<Choice>)
{
    Object.assign(choice, partial);
    dressPlayer();

    try
    {
        localStorage.setItem(KEY, JSON.stringify(choice));
    }
    catch
    {
        // storage unavailable: it lasts the session
    }

    if (!panel.hidden)
    {
        render();
    }
}

// ---------- the panel ----------
const elementById                           = (id: string) => document.getElementById(id)!;
const panel                                 = elementById('look');
const tabsEl                                = elementById('lookTabs');
const rowsEl                                = elementById('lookRows');
const TABS: { name: string; rows: Key[] }[] = [
    { name: 'Body', rows: ['woman', 'skin'] },
    { name: 'Face', rows: ['eyes', 'mouth', 'cheeks'] },
    { name: 'Hair', rows: ['cut', 'hair'] },
    { name: 'Extras', rows: ['face', 'glasses'] },
    { name: 'Clothes', rows: ['top', 'legs', 'skirt', 'shoes'] },
];
// What only High graphics draw (graphics.ts): on Low, these rows aren't offered.
const HIGH_ONLY: Key[]            = ['cheeks', 'shoes'];
const LABELS: Record<Key, string> = {
    woman:   'Build', skin:    'Skin', cut:     'Cut', hair:    'Colour', eyes:    'Eyes', mouth:   'Mouth', face:    'Beard, moustache or earrings', glasses: 'Glasses',
    top:     'Top', legs:    'Trousers', skirt:   'Skirt, in spring and summer', shoes:   'Shoes', cheeks:  'Cheeks',
};

const WORDS: Partial<Record<string, string>> = {
    false:    'Man', true:     'Woman',
    short:    'Short', quiff:    'Quiff', curly:    'Curls', bald:     'Bald', long:     'Long', ponytail: 'Ponytail', bun:      'Bun', bob:      'Bob',
    bare:     'None', mustache: 'Moustache', beard:    'Beard', goatee:   'Goatee', earrings: 'Earrings',
    plain:    'Plain', rosy:     'Rosy', freckles: 'Freckles',
};

const svg  = (inner: string) => `<svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const dots = ({ active = true, active2 = true }: { active?: boolean; active2?: boolean } = {}) => (active ? '<circle cx="10" cy="16" r="2.6" fill="currentColor" stroke="none"/>' : '') + (active2 ? '<circle cx="22" cy="16" r="2.6" fill="currentColor" stroke="none"/>' : '');
const big  = (shine: boolean) => [10, 22].map(x => `<circle cx="${x}" cy="16" r="5.4" stroke-width="2"/><circle cx="${x}" cy="16.6" r="2.8" fill="currentColor" stroke="none"/>`
  + (shine ? `<circle cx="${x + 1.2}" cy="15.2" r="1" fill="var(--pill)" stroke="none"/>` : '')).join('');
const smile                                                                                   = '<path d="M9 14 Q16 22 23 14"/>';
const ICONS: { eyes: Record<Eyes, [string, string]>; mouth: Record<Mouth, [string, string]> } = {
    eyes: {
        dot:     ['Dots', dots()],
        round:   ['Round', big(false)],
        sparkle: ['Sparkly', big(true)],
        happy:   ['Happy', '<path d="M6 18 Q10 11 14 18M18 18 Q22 11 26 18"/>'],
        sleepy:  ['Sleepy', '<path d="M5.5 14.5H14.5M17.5 14.5H26.5"/><path d="M7 14.5A3 3 0 0 0 13 14.5ZM19 14.5A3 3 0 0 0 25 14.5Z" fill="currentColor" stroke-width="1"/>'],
        lashes:  ['Lashes', dots() + '<path d="M8 13.4L5.6 10.8M10 13L9.4 10.2M24 13.4L26.4 10.8M22 13L22.6 10.2" stroke-width="1.8"/>'],
        angry:   ['Angry', dots() + '<path d="M5.5 10L14 13M26.5 10L18 13"/>'],
        wink:    ['Wink', dots({ active: true, active2: false }) + '<path d="M18 18 Q22 11 26 18"/>'],
    },
    mouth: {
        none:   ['None', ''],
        smile:  ['Smile', smile],
        grin:   ['Grin', '<path d="M8.5 12.5H23.5A7.5 7.5 0 0 1 8.5 12.5Z" fill="currentColor" stroke-width="1"/><rect x="10.5" y="12.5" width="11" height="2.6" fill="var(--pill)" stroke="none"/>'],
        tongue: ['Tongue out', smile + '<ellipse cx="17.6" cy="19.6" rx="2.6" ry="3" fill="#E8707A" stroke="none"/>'],
        o:      ['Surprised', '<ellipse cx="16" cy="16" rx="3.4" ry="4.2"/>'],
        flat:   ['Flat', '<path d="M10 16H22"/>'],
        smirk:  ['Smirk', '<path d="M12 17 Q18 20 23 13"/>'],
        frown:  ['Frown', '<path d="M9 20 Q16 12 23 20"/>'],
    },
};
let tab = 0;

const hex = (color2: number) => '#' + color2.toString(16).padStart(6, '0');

function render()
{
    tabsEl.querySelectorAll('button').forEach((button, i) =>
    {
        button.setAttribute('aria-selected', String(i === tab));
        button.tabIndex = i === tab ? 0 : -1;
    });

    const collectMap = () =>
    {
        const selected = TABS[tab].rows.filter(row2 => isHigh() || !HIGH_ONLY.includes(row2));

        return selected.map(factor =>
        {
            const row = document.createElement('div');
            row.className = 'lrow';
            const label = document.createElement('span');
            label.className = 'lab';
            label.id = 'look-' + factor;
            label.textContent = LABELS[factor];
            const opts  = document.createElement('div');
            const icons = factor === 'eyes' || factor === 'mouth' ? ICONS[factor] as Record<string, [string, string]> : null;
            opts.className = icons || typeof OPTIONS[factor][1] === 'number' ? 'opts swatches' : 'opts';
            opts.setAttribute('role', 'radiogroup');
            opts.setAttribute('aria-labelledby', label.id);
            OPTIONS[factor].forEach((value, i) =>
            {
                const button = document.createElement('button');
                button.type = 'button';
                button.setAttribute('role', 'radio');
                button.setAttribute('aria-checked', String(choice[factor] === value));
                const word = WORDS[String(value)];
                const icon = icons?.[String(value)];

                applyButton();

                function applyButton()
                {
                    if (icon)
                    {
                        button.className = icon[1] ? 'sw icon' : 'sw none';
                        button.innerHTML = icon[1] && svg(icon[1]);
                        button.setAttribute('aria-label', icon[0]);
                    }
                    else if (word)
                    {
                        button.className = 'word';
                        button.textContent = word;
                    }
                    else if (value === null)
                    {
                        button.className = 'sw none';
                        button.setAttribute('aria-label', 'None');
                    }
                    else
                    {
                        button.className = 'sw';
                        button.style.background = hex(value as number);
                        button.setAttribute('aria-label', `${LABELS[factor]} ${i + 1}`);
                    }
                }

                button.addEventListener('click', () => setLook({ [factor]: value }));
                opts.append(button);
            });
            row.append(label, opts);

            return row;
        });
    };

    rowsEl.replaceChildren(...collectMap());
}

export function openLook({ open }: { open: boolean })
{
    panel.hidden = !open;
    dressPlayer();

    if (open)
    {
        openSettings({ open: false });
        render();
        lookAgain = 0;
    }
}

elementById('lookOpen').addEventListener('click', () => openLook({ open: true }));
elementById('lookDone').addEventListener('click', () => openLook({ open: false }));
tabsEl.querySelectorAll('button').forEach((button, i) => button.addEventListener('click', () =>
{
    tab = i;
    render();
}));
// arrow keys move along the tabs, as in any tab list
tabsEl.addEventListener('keydown', event =>
{
    const chooseDistance = () =>
    {
        if (event.key === 'ArrowRight')
        {
            return 1;
        }

        if (event.key === 'ArrowLeft')
        {
            return -1;
        }

        return 0;
    };

    const distance = chooseDistance();

    if (!distance)
    {
        return;
    }

    tab = (tab + distance + TABS.length) % TABS.length;
    render();
    tabsEl.querySelectorAll('button')[tab].focus();
});
window.addEventListener('keydown', event =>
{
    if (event.key === 'Escape' && !panel.hidden)
    {
        openLook({ open: false });
    }
});
onQuality(() =>
{
    if (!panel.hidden)
    {
        render();
    }
});

const dice = rng(Date.now());
const any  = <Item2>(first: readonly Item2[]) => first[Math.floor(dice() * first.length)];

elementById('lookDice').addEventListener('click', () =>
{
    const woman = dice() < WOMAN_DICE_THRESHOLD;
    setLook({
        woman, skin:    any(OPTIONS.skin), hair:    any(HAIR), top:     any(OPTIONS.top), legs:    any(OPTIONS.legs),
        eyes:    any(OPTIONS.eyes.filter(eyes2 => woman || eyes2 !== 'lashes')), mouth:   any(OPTIONS.mouth),
        cut:     any<Cut>(woman ? ['long', 'ponytail', 'bun', 'bob', 'curly'] : ['short', 'quiff', 'curly', 'bald']),
        face:    any<Face>(woman ? ['bare', 'earrings'] : ['bare', 'mustache', 'beard', 'goatee']),
        glasses: dice() < CUSTOMIZE_DICE_THRESHOLD ? any(FRAMES) : null,
        skirt:   woman && dice() < CUSTOMIZE_DICE_THRESHOLD_2 ? any(SKIRTS) : null,
        shoes:   any(OPTIONS.shoes), cheeks:  any(OPTIONS.cheeks),
    });
});

export function updLook(dt: number)
{
    if (panel.hidden)
    {
        return;
    }

    if (player.moving)
    {
        openLook({ open: false });

        return;
    }

    let distance = CAM_YAW - player.h;
    distance = Math.atan2(Math.sin(distance), Math.cos(distance));
    player.h += distance * Math.min(1, dt * 8);
}

export const CLOSE     = V(0, 0, 0);
export const CLOSE_AIM = 0.6;

const CLOSE_LOW = V(2.2, 3.1, 5.4);

const CLOSE_HIGH = OFF.clone().setLength(CLOSE_LOW.length());
CLOSE.copy(CLOSE_LOW);
const ray   = Object.assign(new Raycaster(), { camera });
const face  = V(0, 0, 0);
const tryAt = V(0, 0, 0);
const want  = V(0, 0, 0);

function inTheWay(object2: Object3D | null)
{
    if (!(object2 instanceof Mesh))
    {
        return false;
    }

    for (; object2; object2 = object2.parent)
    {
        if (!object2.visible || object2 === player.g)
        {
            return false;
        }
    }

    return true;
}

function clearView(into: Vector3)
{
    face.copy(player.g.position);
    face.y += 1.05;

    for (const time of [0, 0.3, 0.6, 0.85])
    {
        tryAt.lerpVectors(CLOSE_LOW, CLOSE_HIGH, time);
        // starting a little way out, past what they're carrying
        ray.set(face, tryAt.clone().normalize());
        ray.near = 0.7;
        ray.far = tryAt.length();

        if (!ray.intersectObject(scene, INCLUDE_CHILDREN).some(intersection => inTheWay(intersection.object)))
        {
            return into.copy(tryAt);
        }
    }

    return into.copy(CLOSE_HIGH);
}

let near      = 0;
let lookAgain = 0;

export function closeUp(dt: number)
{
    const open = !panel.hidden;

    if (open && (lookAgain -= dt) <= 0)
    {
        if (near < CLOSE_UP_NEAR_THRESHOLD)
        {
            CLOSE.copy(clearView(want));
        } // straight there on the way in
        else
        {
            clearView(want);
        }

        lookAgain = 0.3;
    }

    if (open)
    {
        CLOSE.lerp(want, Math.min(1, dt * 4));
    }

    near += ((open ? 1 : 0) - near) * Math.min(1, dt * 5);

    return near * near * (3 - 2 * near);
}

// The device's look, until a save brings its own (save.ts).
try
{
    const kept = readLook(JSON.parse(localStorage.getItem(KEY) ?? 'null'));

    if (kept)
    {
        setLook(kept);
    }
}
catch
{
// nothing kept, or storage unavailable
}
