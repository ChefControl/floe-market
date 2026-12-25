import { ROULETTE_TABLE } from './ecs/salonPlan';
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, RingGeometry, type Vector3 } from 'three';
import { every } from './audio';
import { cheer, chipStack, gamePad, greeting, settleTweens, slide, speaker, Stakes, tween } from './casinoKit';
import { allYear, Person, SUITS } from './characters';
import { apart, dice } from './kit';
import { GAMES } from './layout';
import { still } from './modelPlaces';
import { copyOf, pieceOf, without } from './models';
import { canvasTex, FONT, mesh, rr, scene } from './render';
import { rouletteLine } from './casinoWords';
import { colorOf, multiplier, spinWheel, SPIN_TIME, WHEEL, type Bet, type RouletteRound } from './ecs/roulette';
import { lose, tick, win } from './sfx';
import { popText } from './ui';
import { state } from './uiKit';
import { money, V } from './util';
import { scoreBet } from './worstBet';
import { simulation } from './simulation';

const COUNTERCLOCKWISE = true;

const AT    = GAMES.roulette;
const TABLE = { ...ROULETTE_TABLE, y: AT.y + 0.5 };

const TOP      = 0.68;
const HALF     = ROULETTE_TABLE.half;
const WHEEL_AT = { y: 0.785, z: -0.3 };

const TABLE_LUCK = 0x7001;
// Seconds: the whole spin, and when the ball has dropped into its pocket (it rides there while the wheel stops).
const LAND = 4.3;
const TAU  = Math.PI * 2;
const SEG  = TAU / WHEEL.length;
const mod  = (x: number, model: number) => ((x % model) + model) % model;

// ---------- the wheel's face ----------
const POCKET = { red: '#D8394B', black: '#22303C', green: '#2E9E49' };

// Pocket 0 at the top, the rest clockwise. Its edge is the ring's own.
function drawWheel(context: CanvasRenderingContext2D, size: number)
{
    context.font = `800 ${Math.round(size * 0.049)}px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    for (const [i, count] of WHEEL.entries())
    {
        context.save();
        context.translate(size / 2, size / 2);
        context.rotate(i * SEG);
        drawPocket(context, count, size / 2);
        context.restore();
    }
}

function drawPocket(context: CanvasRenderingContext2D, count: number, edge: number)
{
    const metre = edge / RING.outer;
    context.fillStyle = POCKET[colorOf(count)];
    sliceOfRing(context, 0, edge);
    // the pocket itself, a shade darker: it's down in the wheel
    context.fillStyle = 'rgba(0,0,0,.28)';
    sliceOfRing(context, 0, RING.ribs * metre);
    context.fillStyle = '#E3B23C';
    context.rotate(-SEG / 2);
    context.fillRect(-RING.line / 2 * metre, -edge, RING.line * metre, edge - RING.ribs * metre);
    context.rotate(SEG / 2);
    context.fillStyle = '#fff';
    context.fillText(String(count), 0, -RING.numbers * metre);
}

function sliceOfRing(context: CanvasRenderingContext2D, from: number, to: number)
{
    context.beginPath();
    context.arc(0, 0, from, -Math.PI / 2 - SEG / 2, -Math.PI / 2 + SEG / 2);
    context.arc(0, 0, to, -Math.PI / 2 + SEG / 2, -Math.PI / 2 - SEG / 2, COUNTERCLOCKWISE);
    context.closePath();
    context.fill();
}

const FACE_R  = 0.4;
const POCKETS = { r0: 0.52, r1: 0.76 };
// In metres: the drawn ring, the ribs' end, and where the numbers stand on it.
const RING = { inner: 0.205, outer: 0.382, ribs: 0.299, numbers: 0.3425, line: 0.004 };

const IN_POCKET = (POCKETS.r0 + POCKETS.r1) / 2;
const ON_RIM    = 1.13;

const BALL = { rim: 0.045, pocket: 0.03 };

// ---------- the layout on the felt ----------
const BETS: { bet: Bet; x: number; label: string }[] = [
    { bet: 'red', x: -0.46, label: 'RED' }, { bet: 'black', x: 0, label: 'BLACK' }, { bet: 'green', x: 0.46, label: '0' },
];
const BOX  = { w: 0.42, d: 0.3, z: 0.5 };
const FELT = 512;

function drawFelt(context: CanvasRenderingContext2D, width: number, height: number)
{
    const factor = width / (2 * HALF.x);
    context.clearRect(0, 0, width, height);

    for (const second of BETS)
    {
        const x = (second.x + HALF.x - BOX.w / 2) * factor;
        const y = (BOX.z + HALF.z - BOX.d / 2) * factor;
        context.fillStyle = POCKET[second.bet];
        rr({ context, x, y, width: BOX.w * factor, height: BOX.d * factor, radius: 14 });
        context.fill();
        context.strokeStyle = '#F2C14E';
        context.lineWidth = 4;
        context.stroke();
        context.fillStyle = '#FFF8EC';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 ${second.bet === 'green' ? 46 : 32}px ${FONT}`;
        context.fillText(second.label, x + BOX.w * factor / 2, y + BOX.d * factor * 0.38);
        context.font = `800 22px ${FONT}`;
        context.fillStyle = '#FFE7A8';
        context.fillText(`×${multiplier(second.bet)}`, x + BOX.w * factor / 2, y + BOX.d * factor * 0.75);
    }
}

// ---------- the board of last numbers ----------
const BOARD = { w: 128, h: 256 };

const BOARD_AT = { x: 0.58, y: TOP + 0.36, z: -0.26, w: 0.2, h: 0.42 };

function drawBoard(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.fillStyle = '#1A0A0F';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = '#E3B23C';
    context.lineWidth = 6;
    context.strokeRect(3, 3, width - 6, height - 6);
    context.textBaseline = 'middle';
    history.slice(0, 7).forEach((count, i) =>
    {
        const chooseX = () =>
        {
            if (col === 'red')
            {
                return 40;
            }

            if (col === 'black')
            {
                return 88;
            }

            return 64;
        };

        const col = colorOf(count);
        const y   = 26 + i * 33;
        const x   = chooseX();
        context.font = `800 ${i ? 26 : 34}px ${FONT}`;
        context.textAlign = 'center';
        context.fillStyle = col === 'black' ? '#D8DEE3' : POCKET[col];
        context.fillText(String(count), x, y);
    });
}

function buildTable()
{
    const group = new Group();
    group.position.set(TABLE.x, AT.y, TABLE.z);
    const { body, face, ball } = apart(rouletteModel, dice(TABLE_LUCK));
    // the ball goes round on its own pivot, in the bowl but not turning with the face
    const pivot = new Object3D().add(ball);
    pivot.position.set(0, TOP + 0.1, WHEEL_AT.z);
    ball.visible = false;
    const { board, boardTex } = lastNumbersBoard();
    const croupier            = allYear(new Person(SUITS[2], 'fancy')).standStill();
    croupier.position.set(0, 0, -1.15);
    group.add(body, feltPrint(), face, pivot, board, croupier);

    return { g: group, face, pivot, ball, board, boardTex, voice: speaker(group, 2.0) };
}

function rouletteModel()
{
    const body = still([without(copyOf('rouletteTable'), 'face', 'numbers', 'ball')]);
    const ball = pieceOf('rouletteTable', 'ball');
    const face = new Group().add(pieceOf('rouletteTable', 'face'), numberRing());
    face.position.set(0, WHEEL_AT.y, WHEEL_AT.z);

    return { body, ball, face };
}

function numberRing()
{
    const drawing = canvasTex(1024, 1024, (context, width) => drawWheel(context, width));
    const flat    = new RingGeometry(RING.inner, RING.outer, 2 * WHEEL.length).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2);
    const ring    = new Mesh(flat, new MeshLambertMaterial({ map: drawing.tex }));
    ring.position.y = 0.001;
    ring.receiveShadow = true;

    return ring;
}

function feltPrint()
{
    const drawing = canvasTex(FELT, Math.round(FELT * HALF.z / HALF.x), drawFelt);
    const print   = new Mesh(new PlaneGeometry(2 * HALF.x, 2 * HALF.z).rotateX(-Math.PI / 2),
        new MeshLambertMaterial({ map: drawing.tex, transparent: true, depthWrite: false }));
    print.position.y = TOP + 0.001;
    print.receiveShadow = true;

    return print;
}

// On its post beside the wheel, low enough to stay in view at the table.
function lastNumbersBoard()
{
    const boardTex = canvasTex(BOARD.w, BOARD.h, drawBoard);
    const board    = new Group();
    const post     = BOARD_AT.y - BOARD_AT.h / 2 - TOP;
    board.position.set(BOARD_AT.x, 0, BOARD_AT.z);
    board.rotation.y = -0.25;
    board.add(mesh({ geo: new CylinderGeometry(0.02, 0.02, post, 8), material: 0x8A949C, x: 0, y: TOP + post / 2, z: 0 }));
    board.add(mesh({ geo: new CylinderGeometry(0.06, 0.07, 0.02, 12), material: 0x8A949C, x: 0, y: TOP + 0.01, z: 0, cast: true }));
    board.add(mesh({ geo: new BoxGeometry(BOARD_AT.w, BOARD_AT.h, 0.05), material: 0x2A0F16, x: 0, y: BOARD_AT.y, z: 0, cast: true }));
    const screen = new Mesh(new PlaneGeometry(BOARD_AT.w - 0.02, 2 * (BOARD_AT.w - 0.02)), new MeshBasicMaterial({ map: boardTex.tex }));
    screen.position.set(0, BOARD_AT.y, 0.027);
    board.add(screen);

    return { board, boardTex };
}

// ---------- state ----------
let table: ReturnType<typeof buildTable> | null = null;
let bet: Bet                                    = 'red';

let angle = 0;
interface Spin { from: number; to: number; round: RouletteRound; chips: Group }
let spin: Spin | null = null;

let lastPocket          = 0;
const history: number[] = [];

const stacks = new Set<Group>();

// ---------- controls ----------
const elementById = (id: string) => document.getElementById(id)!;
const panel       = elementById('roulette');
const msg         = elementById('rouletteMsg');
const historyEl   = elementById('history');
const spinBtn     = elementById('spin') as HTMLButtonElement;

const LABELS: Record<Bet, string> = { red: 'Red', black: 'Black', green: 'Green' };
const stakes                      = new Stakes({ el: panel.querySelector<HTMLElement>('.stakes')!, busy: () => !!spin, picked: () => refresh() });

function refresh()
{
    panel.querySelectorAll<HTMLButtonElement>('[data-bet]').forEach(button =>
    {
        button.setAttribute('aria-pressed', String(button.dataset.bet === bet));
        button.disabled = !!spin;
    });
    stakes.refresh(!!spin);
    state(spinBtn, stakes.play({ busy: !!spin }));
    spinBtn.textContent = spin ? 'Spinning…' : `Spin · ${stakes.label} on ${LABELS[bet]}`;
}

elementById('betKinds').addEventListener('click', event =>
{
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-bet]');

    if (!button || spin)
    {
        return;
    }

    bet = button.dataset.bet as Bet;
    refresh();
});
spinBtn.addEventListener('click', startSpin);

const boxAt = (pocketColor: Bet) => V(BETS.find(x => x.bet === pocketColor)!.x, TOP, BOX.z);

function startSpin()
{
    if (spin || !table)
    {
        return;
    }

    const round = spinWheel(simulation.casino, { bet, stake: stakes.value });

    if (!round)
    {
        return;
    }

    const factor = WHEEL.indexOf(round.pocket as typeof WHEEL[number]);
    // the chips go down on the box first
    const chips = chipStack(round.stake);
    chips.position.copy(boxAt(bet)).setZ(HALF.z + 0.3);
    table.g.add(chips);
    stacks.add(chips);
    slide({ object: chips, to: boxAt(bet), dur: 0.35, lift: 0.05 });
    spin = { from: angle, to: angle + 5 * TAU + mod(-factor * SEG - angle, TAU), round, chips };
    table.ball.visible = true;
    msg.textContent = 'No more bets…';
    refresh();
}

function placeBall(spin2: Spin, time: number)
{
    const second = table!.ball;
    const factor = Math.min(1, time / LAND);
    // the winning pocket's place round the bowl, as the wheel turns: it ends up at the pivot's +x
    const pocket = -WHEEL.indexOf(spin2.round.pocket as typeof WHEEL[number]) * SEG - angle;
    const behind = -9 * TAU * Math.pow(1 - factor, 2);
    table!.pivot.rotation.y = pocket + behind;
    const drop   = Math.min(1, Math.max(0, (factor - 0.62) / 0.38));
    const inward = Math.min(1, drop * 1.6);
    const radius = ON_RIM + (IN_POCKET - ON_RIM) * inward;
    const hop    = Math.abs(Math.sin(drop * Math.PI * 3)) * 0.04 * (1 - drop);
    second.position.set(radius * FACE_R, BALL.rim + (BALL.pocket - BALL.rim) * inward + hop, 0);

    return behind;
}

function settle()
{
    const spin2 = spin!;
    spin = null;
    angle = mod(spin2.to, TAU);

    if (table)
    {
        table.face.rotation.y = -angle;
        placeBall(spin2, SPIN_TIME);
    }

    const { pocket, win: won, bet: on } = spin2.round;
    scoreBet({ game: 'roulette', staked: spin2.round.stake, paid: won, on });

    applyHistory();

    msg.textContent = rouletteLine(spin2.round);
    refresh();

    function applyHistory()
    {
        if (won > 0)
        {
            popText('+' + money(won), TABLE);
            win();
            cheer();
        }
        else
        {
            lose();
        }

        if (won > 0 && on === 'green')
        {
            table!.voice.say('Green!');
        }

        payChips(spin2);
        history.unshift(pocket);
        history.length = Math.min(history.length, 10);
        historyEl.replaceChildren(...history.map(count =>
        {
            const el = document.createElement('span');
            el.className = 'pocket ' + colorOf(count);
            el.textContent = String(count);

            return el;
        }));

        if (table)
        {
            drawBoard(table.boardTex.ctx, BOARD.w, BOARD.h);
            table.boardTex.tex.needsUpdate = true;
        }
    }
}

// Chips fly over the wheel to and from the croupier's hands.
const CROUPIER   = V(0, TOP + 0.2, -0.75);
const OVER_WHEEL = 0.22;
const LOW        = 0.05;

function payChips({ chips, round }: Spin)
{
    stacks.add(chips);

    if (!round.win)
    {
        takeAway(chips, CROUPIER, OVER_WHEEL);

        return;
    }

    const paid = chipStack(round.win - round.stake);
    paid.position.copy(CROUPIER);
    table!.g.add(paid);
    stacks.add(paid);
    slide({ object: paid, to:     chips.position.clone().setX(chips.position.x + 0.12), dur:    0.45, lift:   OVER_WHEEL,
        done:   () => tween(0.5, () =>
        {}, () =>
        {
            takeAway(paid, paid.position.clone().setZ(HALF.z + 0.3), LOW);
            takeAway(chips, chips.position.clone().setZ(HALF.z + 0.3), LOW);
        }) });
}

function takeAway(chips: Group, to: Vector3, lift: number)
{
    slide({ object: chips, to, dur:    0.45, lift, done:   () =>
    {
        table!.g.remove(chips);
        stacks.delete(chips);
    } });
}

const game = simulation.casino.roulette;

const pad = gamePad({
    seat: game.seat, at:   AT, icon: '🎡', panel,
    game: {
        opened()
        {
            if (!history.length)
            {
                msg.textContent = greeting('Pick a colour and spin');
            }

            refresh();
        },
        greet()
        {
            table!.voice.say('Welcome aboard!');
        },
        say:  text => table!.voice.say(text),
        away: 'Still rolling!',
        ask:  elementById('rouletteAsk'),
    },
    view: {
        at: V(TABLE.x, AT.y + TOP + 0.12, TABLE.z - 0.02), from: V(0, 1.7, 1).normalize(), wide: 1.6, tall: 1.25,
    } });

export function enableRoulette()
{
    table = buildTable();
    scene.add(table.g);
    pad.enable();

    return [table.g, pad.mark];
}

game.watch.turning = () =>
{
    if (game.spin)
    {
        drawSpin(game.spin.t);
    }
};

export const updCroupier = (dt: number) => table?.voice.upd(dt);

game.watch.landed = (_, { rushed }) =>
{
    settle();

    if (rushed)
    {
        settleTweens();
    }
};

function drawSpin(time: number)
{
    const { from, to } = spin!;
    const factor       = Math.min(1, time / SPIN_TIME);
    angle = from + (to - from) * (1 - Math.pow(1 - factor, 3));
    table!.face.rotation.y = -angle;
    // the ball clatters past the pockets, slower and slower, until it's in
    const pocket = Math.floor(placeBall(spin!, time) / SEG);

    if (time < LAND && pocket !== lastPocket && every('pocket', 0.035))
    {
        tick();
    }

    lastPocket = pocket;
}

export const croupierSays = () => table?.voice.text ?? '';
// For tests: how far round the bowl the ball is from the last result's pocket (0 when it's in it).
export const ballOff = () => table ? mod(table.pivot.rotation.y + angle + WHEEL.indexOf(history[0] as typeof WHEEL[number]) * SEG + Math.PI, TAU) - Math.PI : 0;

export const chipsOnFelt = () => stacks.size;

export const lastNumbers = () => table?.board;
