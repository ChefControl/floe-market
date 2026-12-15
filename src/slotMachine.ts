import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { every } from './audio';
import { cheer, gamePad, greeting, speaker, Stakes, tally } from './casinoKit';
import { GAMES, pushOutOfBox } from './layout';
import { bake, bakePainted, canvasTex, EMOJI, FONT, G, mesh, painted, rr, scene, type Part } from './render';
import { clack, jackpot, lose, reelStop, win } from './sfx';
import type { Moves } from './round';
import { lineMultiplier, REEL, resultLine, startRound, THREE, TWO_CHERRIES, type SlotsRound } from './slots';
import { popText } from './ui';
import { state } from './uiKit';
import { money, V, type XZ } from './util';
import { addMoney, wallet } from './wallet';
import { scoreBet } from './worstBet';

const SIGN_STEP_COUNT               = 16;
const UPD_SLOTS_SPIN2_STOPPED_LIMIT = 3;
const UPD_SLOTS_SPIN2_STOPPED_VALUE = 3;

const AT = GAMES.slots;

export const BANK = { x: AT.x, z: AT.z - 2.25, gap: 0.85 };
// Seconds until each reel stops.
const STOP  = [1.0, 1.4, 1.8];
const count = REEL.length;
const mod   = (x: number, model: number) => ((x % model) + model) % model;

// ---------- the reels ----------
const winner = 270;
const height = 180;
const CELL   = 60;
const REEL_W = 80;
const GAP    = 15;

export const REELS_PX = { w: winner, h: height };

export function drawReels(context: CanvasRenderingContext2D, pos: readonly number[], lit = false)
{
    context.fillStyle = '#5A1420';
    context.fillRect(0, 0, winner, height);
    pos.forEach((po, index) =>
    {
        const x = GAP / 2 + index * (REEL_W + 5) + 5;
        context.save();
        rr({ context, x, y: 4, width: REEL_W, height: height - 8, radius: 10 });
        context.fillStyle = '#FFF8EC';
        context.fill();
        context.clip();
        context.textAlign = 'center';
        context.textBaseline = 'middle';

        // symbol i sits (p - i) cells below the middle: as p grows, the strip runs down
        drawFont();

        function drawFont()
        {
            for (let i = Math.floor(po) - 2; i <= Math.floor(po) + 2; i++)
            {
                const y   = height / 2 + (po - i) * CELL;
                const sym = REEL[mod(i, count)];

                if (sym === '7')
                {
                    context.font = `800 46px ${FONT}`;
                    context.fillStyle = '#D8394B';
                }
                else
                {
                    context.font = `38px ${EMOJI}`;
                    context.fillStyle = '#000';
                }

                context.fillText(sym, x + REEL_W / 2, y + 2);
            }
        }

        // shading top and bottom, so the reels look round
        const canvasGradient = context.createLinearGradient(0, 0, 0, height);
        canvasGradient.addColorStop(0, 'rgba(40,10,15,.55)');
        canvasGradient.addColorStop(0.3, 'rgba(40,10,15,0)');
        canvasGradient.addColorStop(0.7, 'rgba(40,10,15,0)');
        canvasGradient.addColorStop(1, 'rgba(40,10,15,.55)');
        context.fillStyle = canvasGradient;
        context.fillRect(x, 0, REEL_W, height);
        context.restore();
    });
    context.fillStyle = lit ? '#F2C14E' : 'rgba(255,107,74,.85)';
    context.fillRect(0, height / 2 - 2, winner, 4);

    for (const [x, distance] of [[0, 1], [winner, -1]])
    {
        context.beginPath();
        context.moveTo(x, height / 2 - 10);
        context.lineTo(x + distance * 10, height / 2);
        context.lineTo(x, height / 2 + 10);
        context.closePath();
        context.fill();
    }
}

export function slotCabinet(screen: MeshBasicMaterial)
{
    const group = new Group();
    group.add(mesh({ geo: new BoxGeometry(0.72, 0.5, 0.6), material: 0x3A1A22, x: 0, y: 0.25, z: 0, cast: true }));
    group.add(mesh({ geo: new BoxGeometry(0.7, 0.95, 0.55), material: 0xC0392B, x: 0, y: 0.97, z: 0, cast: true }));
    group.add(mesh({ geo: new BoxGeometry(0.6, 0.08, 0.2), material: 0xE3B23C, x: 0, y: 0.62, z: 0.32, cast: true }));
    const scr = new Mesh(new PlaneGeometry(0.54, 0.36), screen);
    scr.position.set(0, 1.08, 0.28);
    group.add(scr);
    group.add(mesh({ geo: new BoxGeometry(0.74, 0.3, 0.5), material: 0xE3B23C, x: 0, y: 1.6, z: 0, cast: true }));
    const sign = new Mesh(new PlaneGeometry(0.66, 0.24), new MeshBasicMaterial({ map: SIGN.tex }));
    sign.position.set(0, 1.6, 0.255);
    group.add(sign);
    const pays = new Mesh(new PlaneGeometry(0.6, 0.22), new MeshBasicMaterial({ map: PAYS.tex }));
    pays.position.set(0, 0.77, 0.278);
    group.add(pays);
    group.add(mesh({ geo: new CylinderGeometry(0.06, 0.06, 0.1, 10), material: 0x8A949C, x: 0.39, y: 1.0, z: 0, cast: true }).rotateZ(Math.PI / 2));
    const lever = new Group();
    addKnob();

    function addKnob()
    {
        lever.position.set(0.44, 1.0, 0);
        group.add(lever);
        lever.add(mesh({ geo: new CylinderGeometry(0.022, 0.022, 0.42, 8), material: 0xB9C2C9, x: 0, y: 0.21, z: 0, cast: true }));
        const knob = mesh({ geo: G.sphere, material: 0xD8394B, x: 0, y: 0.44, z: 0, cast: true });
        knob.scale.setScalar(0.06);
        lever.add(knob);
    }

    return { g: group, lever };
}

export function slotRow(xs: number[], screens: MeshBasicMaterial[])
{
    const group                          = new Group();
    const body: (Part & { c: number })[] = [];
    const signs: Part[]                  = [];
    const pays: Part[]                   = [];
    const box                            = (width: number, height2: number, distance: number) => new BoxGeometry(width, height2, distance);
    const shapes                         = { base: box(0.72, 0.5, 0.6), cab: box(0.7, 0.95, 0.55), ledge: box(0.6, 0.08, 0.2), top: box(0.74, 0.3, 0.5), hub: new CylinderGeometry(0.06, 0.06, 0.1, 10) };
    const levers                         = xs.map((x, i) =>
    {
        body.push({ geo: shapes.base, at: [x, 0.25, 0], c: 0x3A1A22 }, { geo: shapes.cab, at: [x, 0.97, 0], c: 0xC0392B },
            { geo: shapes.ledge, at: [x, 0.62, 0.32], c: 0xE3B23C }, { geo: shapes.top, at: [x, 1.6, 0], c: 0xE3B23C },
            { geo: shapes.hub, at: [x + 0.39, 1.0, 0], rot: [0, 0, Math.PI / 2], c: 0x8A949C });
        signs.push({ geo: SIGN_PLANE, at: [x, 1.6, 0.255] });
        pays.push({ geo: PAYS_PLANE, at: [x, 0.77, 0.278] });
        const scr = new Mesh(new PlaneGeometry(0.54, 0.36), screens[i]);
        scr.position.set(x, 1.08, 0.28);
        group.add(scr);
        const lever = new Group();
        lever.position.set(x + 0.44, 1.0, 0);
        group.add(lever);
        lever.add(mesh({ geo: bakePainted([{ geo: LEVER_ROD, at: [0, 0.21, 0], c: 0xB9C2C9 }, { geo: G.sphere, at: [0, 0.44, 0], scale: [0.06, 0.06, 0.06], c: 0xD8394B }]), material: painted, x: 0, y: 0, z: 0, cast: true }));

        return lever;
    });
    group.add(mesh({ geo: bakePainted(body), material: painted, x: 0, y: 0, z: 0, cast: true }));
    group.add(new Mesh(bake(signs), new MeshBasicMaterial({ map: SIGN.tex })), new Mesh(bake(pays), new MeshBasicMaterial({ map: PAYS.tex })));

    return { g: group, levers };
}

const SIGN_PLANE = new PlaneGeometry(0.66, 0.24);
const PAYS_PLANE = new PlaneGeometry(0.6, 0.22);
const LEVER_ROD  = new CylinderGeometry(0.022, 0.022, 0.42, 8);

const SIGN = canvasTex(256, 96, (context, width, height2) =>
{
    context.fillStyle = '#2A0F16';
    context.fillRect(0, 0, width, height2);
    context.fillStyle = '#FFD24A';

    for (let i = 0; i < SIGN_STEP_COUNT; i++)
    {
        context.beginPath();
        context.arc(8 + i * 16, 7, 4, 0, Math.PI * 2);
        context.arc(8 + i * 16, height2 - 7, 4, 0, Math.PI * 2);
        context.fill();
    }

    context.font = `800 58px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#FF6B4A';
    context.fillText('7 7 7', width / 2, height2 / 2 + 4);
});

const PAYTABLE = [...Object.entries(THREE).map(([text2, model]) => [[text2, text2, text2], model] as const), [['🍒', '🍒'], TWO_CHERRIES] as const];
const PAYS     = canvasTex(330, 120, (context, width, height2) =>
{
    context.fillStyle = '#2A0F16';
    context.fillRect(0, 0, width, height2);
    context.strokeStyle = '#E3B23C';
    context.lineWidth = 4;
    context.strokeRect(2, 2, width - 4, height2 - 4);
    context.textBaseline = 'middle';
    PAYTABLE.forEach(([syms, model], i) =>
    {
        const x = 12 + (i % 3) * 106;
        const y = 22 + Math.floor(i / 3) * 38;
        context.font = `17px ${EMOJI}`;
        context.textAlign = 'left';
        context.fillStyle = '#fff';
        context.fillText(syms.join(''), x, y + 2);
        context.font = `800 18px ${FONT}`;
        context.fillStyle = '#F2C14E';
        context.textAlign = 'right';
        context.fillText(`×${model}`, x + 98, y + 2);
    });
});

function buildBank()
{
    const live = new CanvasTexture(reels.canvas);
    const side = (pos: number[]) => new MeshBasicMaterial({ map: canvasTex(winner, height, context => drawReels(context, pos)).tex });

    const at = (color: ReturnType<typeof slotCabinet>, x: number) =>
    {
        color.g.position.set(x, AT.y, BANK.z);

        return color;
    };

    const mid   = at(slotCabinet(new MeshBasicMaterial({ map: live })), BANK.x);
    const group = new Group();
    group.add(at(slotCabinet(side([3, 9, 15])), BANK.x - BANK.gap).g, mid.g, at(slotCabinet(side([11, 1, 6])), BANK.x + BANK.gap).g);

    // the middle machine's sign calls out a jackpot or three of a kind
    return { g: group, lever: mid.lever, live, sign: speaker(mid.g, 2.2) };
}

// ---------- state ----------
let bank: ReturnType<typeof buildBank> | null = null;
let pos                                       = [0, 7, 13];
interface Spin { t: number; from: number[]; to: number[]; round: SlotsRound; stopped: number }
let spin: Spin | null = null;

let owed = 0;

let lastSym = [0, 0, 0];

// ---------- panel ----------
const elementById = (id: string) => document.getElementById(id)!;
const panel       = elementById('slots');
const msg         = elementById('slotsMsg');
const pullBtn     = elementById('pull') as HTMLButtonElement;
const reels       = canvasTex(winner, height, () =>
{});
const stakes = new Stakes({ el: panel.querySelector<HTMLElement>('.stakes')!, busy: () => !!spin, picked: () => refresh() });

// what pays, for screen readers (it's on the machine's glass)
elementById('pays').replaceChildren(...PAYTABLE
    .map(([syms, model]) =>
    {
        const el = document.createElement('span');
        el.textContent = `${syms.join('')} ×${model}`;

        return el;
    }));

function redraw(lit = false)
{
    drawReels(reels.ctx, pos, lit);

    if (bank)
    {
        bank.live.needsUpdate = true;
    }
}

function refresh()
{
    stakes.refresh(!!spin);
    state(pullBtn, stakes.play({ busy: !!spin }));
    pullBtn.textContent = spin ? 'Spinning…' : `Pull · ${stakes.label}`;
}

// Applies the money a round moves to the wallet. What it owes is in flight, so a save mid-spin keeps a win.
function apply(moves2: Moves)
{
    tally(moves2);

    if (moves2.take)
    {
        wallet.money -= moves2.take;
    }

    if (moves2.owed !== undefined)
    {
        wallet.inFlight += moves2.owed - owed;
        owed = moves2.owed;
    }

    if (moves2.pay)
    {
        addMoney(moves2.pay);
    }
}

function startSpin()
{
    if (spin)
    {
        return;
    }

    const started = startRound(stakes.value, wallet.money, Math.random);

    if (!started)
    {
        return;
    }

    const { round } = started;
    apply(started.moves);
    const from = pos.map(Math.round);
    spin = { t: 0, from, to: from.map((item, i) => item + (3 + i) * count + mod(round.stops[i] - item, count)), round, stopped: 0 };
    played = true;
    msg.textContent = 'Round and round…';
    refresh();
}

pullBtn.addEventListener('click', startSpin);

// Whether the player has pulled yet: until then the panel greets them.
let played = false;

function settle()
{
    const spin2 = spin!;
    spin = null;
    pos = [...spin2.to];
    const { line: syms, win: won } = spin2.round;
    apply(spin2.round.settle());
    scoreBet({ game: 'slots', staked: spin2.round.stake, paid: won });

    if (won > 0)
    {
        popText('+' + money(won), { x: BANK.x, y: AT.y + 1.9, z: BANK.z });

        if (lineMultiplier(syms) === THREE['7'])
        {
            jackpot();
        }
        else
        {
            win();
        }

        cheer();

        if (syms.every(x => x === syms[0]))
        {
            bank!.sign.say(syms[0] === '7' ? 'JACKPOT!' : `${syms.join('')}!`);
        }
    }
    else
    {
        lose();
    }

    msg.textContent = resultLine(spin2.round);
    redraw(won > 0);
    refresh();
}

const pad = gamePad({ at:     AT, icon:   '🎰', panel, height: {
    opened()
    {
        if (!played)
        {
            msg.textContent = greeting('Pick a stake and pull');
        }

        redraw();
        refresh();
    },
    closed()
    {
        if (spin)
        {
            settle();
        }
    },
    greet()
    {},
    live: () => !!spin,
    say:  text => bank!.sign.say(text),
    away: 'Still spinning!',
    ask:  elementById('slotsAsk'),
}, view: {
    at: V(BANK.x + 0.08, AT.y + 1.1, BANK.z + 0.3), from: V(0, 0.4, 1).normalize(), wide: 1.0, tall: 1.35,
} });

export function enableSlots()
{
    bank = buildBank();
    scene.add(bank.g);
    redraw();
    pad.enable();

    return bank.g;
}

export const signSays = () => bank?.sign.text ?? '';

export function collideSlots(point: XZ)
{
    if (bank)
    {
        pushOutOfBox({ point, cx: BANK.x, cz: BANK.z, hx: BANK.gap + 0.37 + 0.3, hz: 0.3 + 0.3 });
    }
}

export function updSlots(dt: number)
{
    if (!bank)
    {
        return;
    }

    pad.upd(dt);
    bank.sign.upd(dt);
    const spin2 = spin;

    if (!spin2)
    {
        return;
    }

    spin2.t += dt;
    // the lever goes down and comes back up
    bank.lever.rotation.x = Math.sin(Math.min(1, spin2.t / 0.4) * Math.PI) * 1.1;
    pos = spin2.from.map((item, i) =>
    {
        const factor = Math.min(1, spin2.t / STOP[i]);

        return item + (spin2.to[i] - item) * (1 - Math.pow(1 - factor, 3));
    });
    const syms = pos.map(Math.floor);

    if (syms.some((sym, i) => sym !== lastSym[i]) && every('reel', 0.05))
    {
        clack();
    }

    lastSym = syms;

    while (spin2.stopped < UPD_SLOTS_SPIN2_STOPPED_LIMIT && spin2.t >= STOP[spin2.stopped])
    {
        spin2.stopped++;
        reelStop();
    }

    if (spin2.stopped === UPD_SLOTS_SPIN2_STOPPED_VALUE)
    {
        settle();
    }
    else
    {
        redraw();
    }
}
