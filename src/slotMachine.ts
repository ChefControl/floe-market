import { SLOT_BANK as BANK } from './ecs/salonPlan';

export { SLOT_BANK as BANK } from './ecs/salonPlan';
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, type Object3D } from 'three';
import { every } from './audio';
import { cheer, gamePad, greeting, speaker, Stakes } from './casinoKit';
import { apart, dice } from './kit';
import { GAMES } from './layout';
import { placed, still } from './modelPlaces';
import { copyOf, pieceOf, without } from './models';
import { bake, canvasTex, EMOJI, FONT, rr, scene } from './render';
import { clack, jackpot, lose, reelStop, win } from './sfx';
import { slotsLine } from './casinoWords';
import { lineMultiplier, pullLever, REEL, REELS_STOP, THREE, TWO_CHERRIES, type SlotsRound } from './ecs/slots';
import { popText } from './ui';
import { state } from './uiKit';
import { money, V } from './util';
import { scoreBet } from './worstBet';
import { simulation } from './simulation';

const SIGN_STEP_COUNT = 16;

const AT = GAMES.slots;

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

        // shading top and bottom, so the reels look round
        const canvasGradient = context.createLinearGradient(0, 0, 0, height);
        canvasGradient.addColorStop(0, 'rgba(40,10,15,.55)');
        canvasGradient.addColorStop(0.3, 'rgba(40,10,15,0)');
        canvasGradient.addColorStop(0.7, 'rgba(40,10,15,0)');
        canvasGradient.addColorStop(1, 'rgba(40,10,15,.55)');
        context.fillStyle = canvasGradient;
        context.fillRect(x, 0, REEL_W, height);
        context.restore();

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

// The model's flat parts, which the game's own lit pictures take the place of.
const FLATS = {
    reels:    { width: 0.54, height: 0.36, y: 1.08, z: 0.28 },
    sign:     { width: 0.66, height: 0.24, y: 1.6, z: 0.255 },
    paytable: { width: 0.6, height: 0.22, y: 0.77, z: 0.278 },
};
const LEVER_AT    = { x: 0.43, y: 1 };
const machineLuck = dice(0x777);

interface Place { x: number; z: number; turn: number }

// Machines in a row, each with a screen and a lever of its own.
export const slotMachines = (row: Place[], screens: CanvasTexture[]) => apart(() => lineUp(row, screens), machineLuck);

function lineUp(row: Place[], screens: CanvasTexture[])
{
    const bodies: Object3D[] = [];
    const levers: Object3D[] = [];
    const lit: Mesh[]        = [];

    for (const [i, place] of row.entries())
    {
        bodies.push(placed(without(copyOf('slotMachine'), 'lever', ...Object.keys(FLATS)), { ...place, y: 0 }));
        levers.push(leverAt(place));
        lit.push(litFlat('reels', [place], screens[i]));
    }

    const group = still(bodies);
    group.add(...levers, ...lit, litFlat('sign', row, SIGN.tex), litFlat('paytable', row, PAYS.tex));

    return { g: group, levers };
}

// Pulled about its own axle, whichever way its machine is turned.
function leverAt({ x, z, turn }: Place)
{
    const lever = pieceOf('slotMachine', 'lever');
    lever.rotation.order = 'YXZ';

    return placed(lever, { x: x + LEVER_AT.x * Math.cos(turn), y: LEVER_AT.y, z: z - LEVER_AT.x * Math.sin(turn), turn });
}

function litFlat(name: keyof typeof FLATS, row: Place[], picture: CanvasTexture)
{
    const { width: wide, height: tall, y, z: out } = FLATS[name];
    const geo                                      = new PlaneGeometry(wide, tall);
    const sheets                                   = row.map(({ x, z, turn }) => ({ geo, at: [x + out * Math.sin(turn), y, z + out * Math.cos(turn)] as [number, number, number], rot: [0, turn, 0] as [number, number, number] }));

    return new Mesh(bake(sheets), new MeshBasicMaterial({ map: picture }));
}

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
    const live                 = new CanvasTexture(reels.canvas);
    const stopped              = (at: number[]) => canvasTex(winner, height, context => drawReels(context, at)).tex;
    const { g: group, levers } = slotMachines([-BANK.gap, 0, BANK.gap].map(x => ({ x, z: 0, turn: 0 })), [stopped([3, 9, 15]), live, stopped([11, 1, 6])]);
    group.position.set(BANK.x, AT.y, BANK.z);

    // the middle machine's sign calls out a jackpot or three of a kind
    return { g: group, lever: levers[1], live, sign: speaker(group, 2.2) };
}

// ---------- state ----------
let bank: ReturnType<typeof buildBank> | null = null;
let pos                                       = [0, 7, 13];
interface Spin { from: number[]; to: number[]; round: SlotsRound; stopped: number }
let spin: Spin | null = null;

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

function startSpin()
{
    if (spin)
    {
        return;
    }

    const round = pullLever(simulation.casino, stakes.value);

    if (!round)
    {
        return;
    }

    const from = pos.map(Math.round);
    spin = { from, to: from.map((item, i) => item + (3 + i) * count + mod(round.stops[i] - item, count)), round, stopped: 0 };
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

    msg.textContent = slotsLine(spin2.round);
    redraw(won > 0);
    refresh();
}

const game = simulation.casino.slots;

const pad = gamePad({
    seat: game.seat, at:   AT, icon: '🎰', panel,
    game: {
        opened()
        {
            if (!played)
            {
                msg.textContent = greeting('Pick a stake and pull');
            }

            redraw();
            refresh();
        },
        greet()
        {},
        say:  text => bank!.sign.say(text),
        away: 'Still spinning!',
        ask:  elementById('slotsAsk'),
    },
    view: {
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

game.watch.turning = dt =>
{
    bank?.sign.upd(dt);

    if (game.pull)
    {
        drawPull(game.pull.t);
    }
};

game.watch.stopped = settle;

function drawPull(time: number)
{
    const spin2 = spin!;
    // the lever goes down and comes back up
    bank!.lever.rotation.x = Math.sin(Math.min(1, time / 0.4) * Math.PI) * 1.1;
    pos = spin2.from.map((item, i) =>
    {
        const factor = Math.min(1, time / REELS_STOP[i]);

        return item + (spin2.to[i] - item) * (1 - Math.pow(1 - factor, 3));
    });
    const syms = pos.map(Math.floor);

    if (syms.some((sym, i) => sym !== lastSym[i]) && every('reel', 0.05))
    {
        clack();
    }

    lastSym = syms;

    while (spin2.stopped < REELS_STOP.length && time >= REELS_STOP[spin2.stopped])
    {
        spin2.stopped++;
        reelStop();
    }

    if (spin2.stopped < REELS_STOP.length)
    {
        redraw();
    }
}
