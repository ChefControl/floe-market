import {
    BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshBasicMaterial,
    MeshLambertMaterial, Object3D, PlaneGeometry, TorusGeometry, Vector2,
} from 'three';
import { every } from './audio';
import { cheer, chipStack, gamePad, greeting, settleTweens, slide, speaker, Stakes, tally, tween } from './casinoKit';
import { allYear, Person, SUITS } from './characters';
import { GAMES, pushOutOfBox } from './layout';
import { bake, canvasTex, FONT, G, mat, mesh, rr, scene, type Part } from './render';
import { colorOf, multiplier, resultLine, startRound, WHEEL, type Bet, type RouletteRound } from './roulette';
import type { Moves } from './round';
import { lose, tick, win } from './sfx';
import { popText } from './ui';
import { state } from './uiKit';
import { money, V, type XZ } from './util';
import { addMoney, wallet } from './wallet';
import { scoreBet } from './worstBet';

const COUNTERCLOCKWISE = true;

const AT    = GAMES.roulette;
const TABLE = { x: AT.x, y: AT.y + 0.5, z: AT.z - 1.65 };

const TOP      = 0.68;
const HALF     = { x: 0.78, z: 0.82 };
const WHEEL_AT = { z: -0.3 };
// Seconds: the whole spin, and when the ball has dropped into its pocket (it rides there while the wheel stops).
const SPIN_TIME = 5.6;
const LAND      = 4.3;
const TAU       = Math.PI * 2;
const SEG       = TAU / WHEEL.length;
const mod       = (x: number, model: number) => ((x % model) + model) % model;

// ---------- the wheel's face ----------
const POCKET = { red: '#D8394B', black: '#22303C', green: '#2E9E49' };

function drawWheel(context: CanvasRenderingContext2D, size: number)
{
    const model = size / 2;
    const right = model - 4;
    context.clearRect(0, 0, size, size);
    context.fillStyle = '#6B3E26';
    context.beginPath();
    context.arc(model, model, right, 0, TAU);
    context.fill();
    context.font = `800 ${Math.round(size * 0.048)}px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    drawLine();

    function drawLine()
    {
        const line = (first: number, r0: number, r1: number) =>
        {
            context.beginPath();
            context.moveTo(model + Math.cos(first) * right * r0, model + Math.sin(first) * right * r0);
            context.lineTo(model + Math.cos(first) * right * r1, model + Math.sin(first) * right * r1);
            context.stroke();
        };

        WHEEL.forEach((count, i) =>
        {
            const first = i * SEG - Math.PI / 2;
            const col   = POCKET[colorOf(count)];
            context.fillStyle = col;
            context.beginPath();
            context.moveTo(model, model);
            context.arc(model, model, right * 0.97, first - SEG / 2, first + SEG / 2);
            context.closePath();
            context.fill();
            // the pocket itself, a shade darker: it's down in the wheel
            context.fillStyle = 'rgba(0,0,0,.28)';
            context.beginPath();
            context.arc(model, model, POCKETS.r1 * right, first - SEG / 2, first + SEG / 2);
            drawPockets();

            function drawPockets()
            {
                context.arc(model, model, POCKETS.r0 * right, first + SEG / 2, first - SEG / 2, COUNTERCLOCKWISE);
                context.closePath();
                context.fill();
                context.strokeStyle = '#E3B23C';
                context.lineWidth = size * 0.004;
                line(first - SEG / 2, POCKETS.r1, 0.97);
                context.save();
                context.translate(model, model);
                context.rotate(first + Math.PI / 2);
                context.fillStyle = '#fff';
                context.fillText(String(count), 0, -right * 0.87);
                context.restore();
            }
        });
        context.strokeStyle = '#E3B23C';
        context.lineWidth = size * 0.006;
        context.beginPath();
        context.arc(model, model, right * 0.97, 0, TAU);
        context.stroke();
        context.fillStyle = '#C3875D';
        context.beginPath();
        context.arc(model, model, right * POCKETS.r0, 0, TAU);
        context.fill();
    }
}

const FACE_R  = 0.4;
const POCKETS = { r0: 0.52, r1: 0.76 };

const IN_POCKET = (POCKETS.r0 + POCKETS.r1) / 2;
const ON_RIM    = 1.13;

const BALL = { r: 0.026, rim: 0.045, pocket: 0.03 };

// ---------- the layout on the felt ----------
const BETS: { bet: Bet; x: number; label: string }[] = [
    { bet: 'red', x: -0.46, label: 'RED' }, { bet: 'black', x: 0, label: 'BLACK' }, { bet: 'green', x: 0.46, label: '0' },
];
const BOX  = { w: 0.42, d: 0.3, z: 0.5 };
const FELT = 512;

function drawFelt(context: CanvasRenderingContext2D, width: number, height: number)
{
    const factor = width / (2 * HALF.x);
    context.fillStyle = '#2E7D4F';
    context.fillRect(0, 0, width, height);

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
    group.add(mesh({ geo: new BoxGeometry(1.4, 0.62, 1.5), material: 0x6B3E26, x: 0, y: 0.31, z: 0, cast: true }));
    group.add(mesh({ geo: new BoxGeometry(2 * HALF.x + 0.12, 0.05, 2 * HALF.z + 0.12), material: 0x8A5A3B, x: 0, y: TOP - 0.03, z: 0, cast: true }));
    const felt = new Mesh(new PlaneGeometry(2 * HALF.x, 2 * HALF.z).rotateX(-Math.PI / 2),
        new MeshLambertMaterial({ map: canvasTex(FELT, Math.round(FELT * HALF.z / HALF.x), drawFelt).tex }));
    felt.position.y = TOP + 0.001;
    felt.receiveShadow = true;
    group.add(felt);

    return finishBowl();

    function finishBowl()
    {
        const bowl = new Group();
        bowl.position.set(0, TOP, WHEEL_AT.z);
        group.add(bowl);
        bowl.add(mesh({ geo: new CylinderGeometry(0.5, 0.46, 0.08, 36), material: 0x6B3E26, x: 0, y: 0.04, z: 0, cast: true }));
        const track = new Mesh(new LatheGeometry([new Vector2(0.4, 0.108), new Vector2(0.49, 0.132)], 48),
            new MeshLambertMaterial({ color: 0x3A2014, side: DoubleSide }));
        track.receiveShadow = true;
        bowl.add(track);
        const rim = mesh({ geo: new TorusGeometry(0.49, 0.02, 8, 48), material: 0xE3B23C, x: 0, y: 0.132, z: 0 });
        rim.rotation.x = Math.PI / 2;
        bowl.add(rim);
        const faceTex = canvasTex(512, 512, (context, width) => drawWheel(context, width));
        const face    = new Mesh(new CylinderGeometry(FACE_R, FACE_R, 0.03, 37), [mat(0x5B3A26), new MeshLambertMaterial({ map: faceTex.tex }), mat(0x5B3A26)]);
        face.position.y = 0.09;
        face.receiveShadow = true;
        const up    = 0.015;
        const right = FACE_R * 0.984;

        return finishWall();

        function finishWall()
        {
            const r0            = POCKETS.r0 * right;
            const r1            = POCKETS.r1 * right;
            const FRET_H        = 0.03;
            const frets: Part[] = WHEEL.map((_, index) =>
            {
                const second = -(index + 0.5) * SEG;
                const rm     = (r0 + r1) / 2;

                return { geo: G.box, at: [rm * Math.cos(second), up + FRET_H / 2, -rm * Math.sin(second)], rot: [0, second, 0], scale: [r1 - r0, FRET_H, 0.007] };
            });
            face.add(mesh({ geo: bake(frets), material: 0xE3B23C, x: 0, y: 0, z: 0, cast: true }));
            const wall = mesh({ geo: new TorusGeometry(r1, 0.006, 6, 74), material: 0xE3B23C, x: 0, y: up + 0.006, z: 0 });
            wall.rotation.x = Math.PI / 2;
            face.add(wall);
            face.add(mesh({ geo: new CylinderGeometry(r0 * 0.6, r0, 0.045, 37), material: 0xC3875D, x: 0, y: up + 0.0225, z: 0, cast: true }));
            face.add(mesh({ geo: new ConeGeometry(0.05, 0.1, 8), material: 0xF2C14E, x: 0, y: up + 0.045 + 0.05, z: 0, cast: true }));
            const cross = new BoxGeometry(0.15, 0.012, 0.012);
            face.add(mesh({ geo: cross, material: 0xF2C14E, x: 0, y: up + 0.13, z: 0 }), mesh({ geo: cross, material: 0xF2C14E, x: 0, y: up + 0.13, z: 0 }).rotateY(Math.PI / 2));
            bowl.add(face);
            // the ball goes round on its own pivot, in the bowl but not turning with the face: bright white, so it shows
            const pivot = new Object3D();
            pivot.position.y = 0.1;
            bowl.add(pivot);
            const ball = new Mesh(G.sphere, new MeshLambertMaterial({ color: 0xFFFFFF, emissive: 0x8A8A8A }));
            ball.castShadow = true;

            return finishBoard();

            function finishBoard()
            {
                ball.scale.setScalar(BALL.r);
                pivot.add(ball);
                ball.visible = false;
                // the board of last numbers on its post, beside the wheel and low enough to stay in view at the table
                const boardTex = canvasTex(BOARD.w, BOARD.h, drawBoard);
                const board    = new Group();
                board.position.set(BOARD_AT.x, 0, BOARD_AT.z);
                group.add(board);
                const post = BOARD_AT.y - BOARD_AT.h / 2 - TOP;
                board.add(mesh({ geo: new CylinderGeometry(0.02, 0.02, post, 8), material: 0x8A949C, x: 0, y: TOP + post / 2, z: 0 }));
                board.add(mesh({ geo: new CylinderGeometry(0.06, 0.07, 0.02, 12), material: 0x8A949C, x: 0, y: TOP + 0.01, z: 0, cast: true }));
                board.add(mesh({ geo: new BoxGeometry(BOARD_AT.w, BOARD_AT.h, 0.05), material: 0x2A0F16, x: 0, y: BOARD_AT.y, z: 0, cast: true }));
                const screen = new Mesh(new PlaneGeometry(BOARD_AT.w - 0.02, 2 * (BOARD_AT.w - 0.02)), new MeshBasicMaterial({ map: boardTex.tex }));
                screen.position.set(0, BOARD_AT.y, 0.027);
                board.add(screen);
                board.rotation.y = -0.25;
                const croupier = allYear(new Person(SUITS[2], 'fancy')).standStill();
                croupier.position.set(0, 0, -1.15);
                group.add(croupier);
                const voice = speaker(group, 2.0);

                return { g: group, face, pivot, ball, board, boardTex, voice };
            }
        }
    }
}

// ---------- state ----------
let table: ReturnType<typeof buildTable> | null = null;
let bet: Bet                                    = 'red';

let angle = 0;
interface Spin { t: number; from: number; to: number; round: RouletteRound; chips: Group }
let spin: Spin | null = null;

let lastPocket          = 0;
const history: number[] = [];

let owed = 0;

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
    if (spin || !table)
    {
        return;
    }

    const started = startRound({ bet, stake: stakes.value, cash: wallet.money, rng: Math.random });

    if (!started)
    {
        return;
    }

    const { round } = started;
    apply(started.moves);
    const factor = WHEEL.indexOf(round.pocket as typeof WHEEL[number]);
    // the chips go down on the box first
    const chips = chipStack(round.stake);
    chips.position.copy(boxAt(bet)).setZ(HALF.z + 0.3);
    table.g.add(chips);
    stacks.add(chips);
    slide({ object: chips, to: boxAt(bet), dur: 0.35, lift: 0.05 });
    spin = { t: 0, from: angle, to: angle + 5 * TAU + mod(-factor * SEG - angle, TAU), round, chips };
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
    apply(spin2.round.settle());
    scoreBet({ game: 'roulette', staked: spin2.round.stake, paid: won, on });

    applyHistory();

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

    msg.textContent = resultLine(spin2.round);
    refresh();
}

function payChips(spin2: Spin)
{
    const group               = table!.g;
    const chips               = spin2.chips;
    const { win: won, stake } = spin2.round;
    const away                = (group2: Group, z: number) => slide({ object: group2, to:     group2.position.clone().setZ(z), dur:    0.45, lift:   0.05, done:   () =>
    {
        group.remove(group2);
        stacks.delete(group2);
    } });
    stacks.add(chips);

    if (!won)
    {
        away(chips, -0.75);

        return;
    }

    const paid = chipStack(won - stake);
    paid.position.set(chips.position.x, TOP, -0.75);
    group.add(paid);
    stacks.add(paid);
    slide({ object: paid, to:     chips.position.clone().setX(chips.position.x + 0.12), dur:    0.45, lift:   0.05,
        done:   () => tween(0.5, () =>
        {}, () =>
        {
            away(paid, HALF.z + 0.3);
            away(chips, HALF.z + 0.3);
        }) });
}

const pad = gamePad({ at:     AT, icon:   '🎡', panel, height: {
    opened()
    {
        if (!history.length)
        {
            msg.textContent = greeting('Pick a colour and spin');
        }

        refresh();
    },
    closed()
    {
        if (spin)
        {
            settle();
            settleTweens();
        }
    }, // still spinning when the wait for the player ran out: pay out now
    greet()
    {
        table!.voice.say('Welcome aboard!');
    },
    live: () => !!spin,
    say:  text => table!.voice.say(text),
    away: 'Still rolling!',
    ask:  elementById('rouletteAsk'),
}, view: {
    at: V(TABLE.x, AT.y + TOP + 0.12, TABLE.z - 0.02), from: V(0, 1.7, 1).normalize(), wide: 1.6, tall: 1.25,
} });

export function enableRoulette()
{
    table = buildTable();
    scene.add(table.g);
    pad.enable();

    return [table.g, pad.mark];
}

export function collideRoulette(point: XZ)
{
    if (table)
    {
        pushOutOfBox({ point, cx: TABLE.x, cz: TABLE.z, hx: HALF.x + 0.06 + 0.3, hz: HALF.z + 0.06 + 0.3 });
    }
}

export function updRoulette(dt: number)
{
    if (!table)
    {
        return;
    }

    pad.upd(dt);

    if (spin)
    {
        spin.t += dt;
        const factor = Math.min(1, spin.t / SPIN_TIME);
        angle = spin.from + (spin.to - spin.from) * (1 - Math.pow(1 - factor, 3));
        table.face.rotation.y = -angle;
        // the ball clatters past the pockets, slower and slower, until it's in
        const behind = placeBall(spin, spin.t);
        const pocket = Math.floor(behind / SEG);

        if (spin.t < LAND && pocket !== lastPocket && every('pocket', 0.035))
        {
            tick();
        }

        lastPocket = pocket;

        if (factor >= 1)
        {
            settle();
        }
    }

    table.voice.upd(dt);
}

export const croupierSays = () => table?.voice.text ?? '';
// For tests: how far round the bowl the ball is from the last result's pocket (0 when it's in it).
export const ballOff = () => table ? mod(table.pivot.rotation.y + angle + WHEEL.indexOf(history[0] as typeof WHEEL[number]) * SEG + Math.PI, TAU) - Math.PI : 0;

export const chipsOnFelt = () => stacks.size;

export const lastNumbers = () => table?.board;
