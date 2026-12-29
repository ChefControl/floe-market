import { Group, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { joined, partOf, without } from '../models';
import { castNone, inFrontOf } from '../models/places';
import { canvasTex, type Draw, FONT } from '../render';

interface Paper { pixels: [number, number]; size: [number, number]; draw: Draw }

const QUARTER = Math.PI / 2;
const INK     = '#1E1812';
const SEAL    = '#C0392B';
const STAMP   = '#A32A1E';

const LEDGER: Paper = { pixels: [64, 96], size: [0.18, 0.26], draw: drawLedger };
const NOTICE: Paper = { pixels: [64, 96], size: [0.22, 0.33], draw: drawNotice };
const CRATE: Paper  = { pixels: [128, 48], size: [0.6, 0.18], draw: drawStamp };

// How far each crate is turned in its pile.
const CRATE_TURNS = { labelA: 0, labelB: 0.03, labelC: -0.04, labelD: -0.02, labelE: 0.08 };
const LEDGER_TURN = 0.2;

export function ledgerCover(things: Object3D)
{
    const cover = written(LEDGER);
    cover.rotation.set(-QUARTER, 0, LEDGER_TURN);

    return hung(things, 'cover', cover);
}

export function notice(board: Object3D)
{
    const sheet = written(NOTICE);
    sheet.rotation.y = QUARTER;

    return hung(board, 'sheet', sheet);
}

export function stamps(crates: Object3D)
{
    const first = written(CRATE);
    const all   = new Group();

    for (const [label, turn] of Object.entries(CRATE_TURNS))
    {
        const stamp = first.clone();
        stamp.rotation.y = turn;
        all.add(hung(crates, label, stamp));
    }

    return castNone(joined(all));
}

function written({ pixels, size, draw }: Paper)
{
    const paper = new Mesh(new PlaneGeometry(...size), new MeshLambertMaterial({ map: canvasTex(...pixels, draw).tex }));
    paper.receiveShadow = true;

    return paper;
}

// In place of the empty paper on a model that's been put down.
function hung(model: Object3D, part: string, words: Mesh)
{
    inFrontOf(partOf(model, part), words).position.add(model.position);
    without(model, part);

    return words;
}

function drawLedger(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.fillStyle = '#E6D6AE';
    context.fillRect(0, 0, width, height);
    context.fillStyle = INK;
    context.font = `800 22px ${FONT}`;
    writeDown(context, '大福帳', { x: width / 2, y: 20, step: 27 });
}

// 火の用心: mind the fire.
function drawNotice(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.fillStyle = '#EFE6CF';
    context.fillRect(0, 0, width, height);
    context.fillStyle = 'rgba(120,90,50,.18)';
    context.fillRect(0, height - 10, width, 10);
    context.fillStyle = INK;
    context.font = `800 19px ${FONT}`;
    writeDown(context, '火の用心', { x: width / 2 - 4, y: 14, step: 20 });
    context.fillStyle = SEAL;
    context.fillRect(width - 16, height - 22, 10, 10);
}

function writeDown(context: CanvasRenderingContext2D, words: string, { x, y, step }: { x: number; y: number; step: number })
{
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    for (let i = 0; i < words.length; i++)
    {
        context.fillText(words[i], x, y + i * step);
    }
}

function drawStamp(context: CanvasRenderingContext2D, width: number, height: number)
{
    const middle = height / 2;
    drawSlats(context, width, height);
    context.strokeStyle = STAMP;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(width / 2, middle, 17, 0, Math.PI * 2);
    context.stroke();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = STAMP;
    context.font = `800 26px ${FONT}`;
    context.fillText('器', width / 2, middle + 1);
    context.fillStyle = '#2A1A12';
    context.font = `800 15px ${FONT}`;
    context.fillText('有田', 22, middle + 1);
    context.fillText('瀬戸', width - 22, middle + 1);
}

function drawSlats(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.fillStyle = '#B88A5C';
    context.fillRect(0, 0, width, height);
    context.fillStyle = 'rgba(70,40,20,.35)';

    for (const y of [15, 31])
    {
        context.fillRect(0, y, width, 2);
    }
}
