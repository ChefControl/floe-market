import { info, panel, state, type Skin } from './uiKit';

const SKINS: { skin: Skin; name: string; main: string; choices: string[]; plain: string[] }[] = [
    { skin: 'base', name: 'Base', main: 'Buy · $120', choices: ['Body', 'Face', 'Hair'], plain: ['Undo', 'Later'] },
    { skin: 'casino', name: 'Casino', main: 'Spin · $25 on Red', choices: ['$5', '$25', '$100'], plain: ['Hit', 'Stand'] },
    { skin: 'fight', name: 'Fight', main: 'Ring the gong', choices: ['10%', '20%', '30%'], plain: ['Watch', 'Leave'] },
    { skin: 'cooking', name: 'Cooking', main: 'Cook', choices: ['Fish', 'Rice', 'Leeks'], plain: ['Stir', 'Taste'] },
];

const RULES = [
    'One main button a panel: E presses it',
    'Rows are numbered 1–9, left to right',
    'Hold Shift to see the keys on the buttons',
    'Esc closes; walking off closes walk-up cards',
    "Can't afford: grey, price kept, tap shakes cash",
    'Busy: faded. Locked: 🔒 and what opens it',
    'Danger takes two taps',
    'Dims the screen? The game pauses',
    'Captions ≤8 words; numbers go on buttons',
    'Touch: every button at least 44px',
    'A small i says what it does, in short lines',
];

const el = <Item extends keyof HTMLElementTagNameMap>(tag: Item, cls = '', text = '') =>
{
    const elements = document.createElement(tag);

    if (cls)
    {
        elements.className = cls;
    }

    if (text)
    {
        elements.textContent = text;
    }

    return elements;
};

const btn = (cls: string, text: string) =>
{
    const button = el('button', `k-btn ${cls}`, text);
    button.type = 'button';

    return button;
};

function card(scale: (typeof SKINS)[number])
{
    const element = el('div', 'k-panel k-card k-demo');
    element.dataset.skin = scale.skin;
    element.append(el('p', 'k-title', scale.name), el('p', 'k-msg', 'Pick one and go'));
    const pick = el('div', 'k-row k-keys');
    scale.choices.forEach((text2, i) =>
    {
        const button = btn('k-choice', text2);
        button.setAttribute('aria-pressed', String(i === 1));
        button.addEventListener('click', () => pick.querySelectorAll('button').forEach(button2 => button2.setAttribute('aria-pressed', String(button2 === button))));
        pick.append(button);
    });
    const plain = el('div', 'k-row k-keys');

    const applyBusy = () =>
    {
        for (const text2 of scale.plain)
        {
            plain.append(btn('k-plain', text2));
        }

        // the states, side by side: ok, busy (faded), broke (greyed, the price kept), locked (🔒 and what opens it)
        const states = el('div', 'k-row');
        const ok     = btn('k-plain', '🐡 10');
        const busy   = btn('k-plain', '🐡 10');
        const broke  = btn('k-plain', '🐡 400');
        const locked = btn('k-plain', 'Grill');
        state(busy, 'busy');
        state(broke, 'broke');
        state(locked, 'locked', 'Beat Dobu');
        states.append(ok, busy, broke, locked);
        // the danger button: the first tap arms it, the second does it
        const danger = btn('k-danger', 'Sell all');
        let armT     = 0;
        danger.addEventListener('click', () =>
        {
            if (danger.getAttribute('aria-pressed') !== 'true')
            {
                danger.setAttribute('aria-pressed', 'true');
                danger.textContent = 'Tap again to sell';
                armT = window.setTimeout(() =>
                {
                    danger.removeAttribute('aria-pressed');
                    danger.textContent = 'Sell all';
                }, 2500);

                return;
            }

            clearTimeout(armT);
            danger.removeAttribute('aria-pressed');
            danger.textContent = 'Sold';
        });
        const main = btn('k-main', scale.main);
        element.append(pick, plain, el('p', 'k-cap', 'Busy · broke · locked'), states, danger, main);
        // the "i" in its corner: what the panel's for (the Family's, in the Undertow)
        info(element, 'What this card does', ['Up to three lines, 8 words each.', 'Tap i again or ✕ to close it.', 'Shut with the panel. Nothing pauses.']);
    };

    applyBusy();

    return element;
}

function dialog(skin: Skin)
{
    const element = el('div');
    element.hidden = true;
    const sheet = el('div', 'k-sheet');
    const x     = btn('k-plain k-x', '✕');
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', () =>
    {
        element.hidden = true;
    });
    const ok = btn('k-main', 'Done');
    ok.addEventListener('click', () =>
    {
        element.hidden = true;
    });
    sheet.append(x, el('p', 'k-title', 'A dialog'), el('p', 'k-cap', 'The game waits behind it'), ok);
    element.append(sheet);
    element.addEventListener('click', event =>
    {
        if (event.target === element)
        {
            element.hidden = true;
        }
    });
    document.body.append(element);
    panel(element, { place: 'dialog', skin });

    return element;
}

const css = `
#kitShow.k-full, #kitShow.k-full :not(button, button *){ user-select:text; -webkit-user-select:text; }
#kitShow.k-full{ position:fixed; inset:0; z-index:2; display:block; overflow-y:auto; touch-action:pan-y;
  background:var(--bg); padding:calc(env(safe-area-inset-top,0px) + 250px) 16px 40px; box-sizing:border-box; }
#kitShow h1{ margin:0 0 4px; font-size:28px; }
#kitShow .lede{ margin:0 0 18px; font-weight:600; opacity:.8; }
#kitShow ul{ margin:0 0 22px; padding-left:20px; font-weight:700; line-height:1.5; }
#kitShow .grid{ display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:28px 20px; align-items:start; }
#kitShow .k-demo{ position:relative; left:auto; bottom:auto; right:auto; transform:none; width:100%; max-height:none; z-index:auto; }
#kitShow .open{ margin-top:10px; }
#kitShow > .k-paused{ position:fixed; left:auto; right:64px; top:calc(env(safe-area-inset-top,0px) + 16px); }
`;

const page = el('section');
page.id = 'kitShow';
page.setAttribute('aria-label', 'UI kit');
const style = el('style');
style.textContent = css;
const rules = el('ul');

for (const label of RULES)
{
    rules.append(el('li', '', label));
}

const grid = el('div', 'grid');

for (const scale of SKINS)
{
    const col     = el('div');
    const element = dialog(scale.skin);
    const open    = btn('k-plain open', `Open a ${scale.name.toLowerCase()} dialog`);
    open.addEventListener('click', () =>
    {
        element.hidden = false;
        element.querySelector<HTMLButtonElement>('.k-main')?.focus();
    });
    // (the opener's in a plain panel of the skin, so it wears it)
    const wrap = el('div', 'k-panel');
    wrap.dataset.skin = scale.skin;
    wrap.append(open);
    col.append(card(scale), wrap);
    grid.append(col);
}

page.append(style, el('h1', '', 'UI kit'), el('p', 'lede', 'Every piece, in every skin. Hold Shift to see the keys.'), rules, grid);
// (the HUD stays over it, top left: a tap on a greyed button shakes the cash there, as in the game)
document.body.append(page);
// (the page itself is the whole screen: the game holds still behind it, and Esc leaves it be)
panel(page, { place: 'full', forced: true });
