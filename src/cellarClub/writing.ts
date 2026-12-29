import { FACE } from '../icons/bosses';
import { canvasTex, type Draw, FONT } from '../render';

const GOLD  = '#C9A23A';
const CHALK = '#E8E4D8';
const RED   = '#B23A2E';

const NOTES = 14;

const TONIGHT = [
    { text: 'TONIGHT', size: 18, colour: '#F2E2B0', y: 38 },
    { text: 'VELVET', size: 34, colour: '#FF7AB8', y: 96 },
    { text: '& THE', size: 16, colour: '#F2E2B0', y: 134 },
    { text: 'LOW TIDE', size: 28, colour: '#F2E2B0', y: 166 },
    { text: 'NO COVER · NO QUESTIONS', size: 14, colour: GOLD, y: 226 },
];

interface Writing { width: number; height: number; draw: Draw }

export const CELLS = { across: 2, down: 3 };
const CELL         = { width: 384, height: 264 };

export const SHEETS = {
    lady:   { width: 128, height: 80, draw: ladyCard },
    debts:  { width: 180, height: 100, draw: debts },
    odds:   { width: 178, height: 114, draw: odds },
    poster: { width: 184, height: 264, draw: tonight },
    loans:  { width: 256, height: 53, draw: nameplate('H. HAMMERHEAD · LOANS') },
    cards:  { width: 256, height: 53, draw: nameplate('THREE-CARD TOMMY') },
} satisfies Record<string, Writing>;

export type Sheet = keyof typeof SHEETS;

// All of them on one picture, each stretched over a cell of its own.
export function clubWriting()
{
    return canvasTex(CELL.width * CELLS.across, CELL.height * CELLS.down, context =>
    {
        for (const [i, { width, height, draw }] of Object.values(SHEETS).entries())
        {
            context.save();
            context.translate((i % CELLS.across) * CELL.width, Math.floor(i / CELLS.across) * CELL.height);
            context.beginPath();
            context.rect(0, 0, CELL.width, CELL.height);
            context.clip();
            context.scale(CELL.width / width, CELL.height / height);
            draw(context, width, height);
            context.restore();
        }
    }).tex;
}

function centred(context: CanvasRenderingContext2D, colour: string)
{
    context.fillStyle = colour;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
}

function ladyCard(context: CanvasRenderingContext2D, width: number)
{
    centred(context, '#2A1E18');
    context.font = `800 18px ${FONT}`;
    context.fillText('FIND', width / 2, 22);
    context.fillText('THE LADY', width / 2, 46);
    context.fillStyle = RED;
    context.font = '16px serif';
    context.fillText('♥', width / 2, 67);
}

function debts(context: CanvasRenderingContext2D, width: number, height: number)
{
    for (let i = 0; i < NOTES; i++)
    {
        context.save();
        context.translate(26 + scattered(i) * (width - 52), 19 + scattered(i + 20) * (height - 38));
        context.rotate((scattered(i + 40) - 0.5) * 0.5);
        note(context, i);
        context.restore();
    }
}

function note(context: CanvasRenderingContext2D, i: number)
{
    context.fillStyle = i % 3 ? '#F4F1EA' : '#E8DDB8';
    context.fillRect(-18, -13, 36, 26);
    centred(context, '#4A3A30');
    context.font = `700 9px ${FONT}`;
    context.fillText('IOU', 0, -4);
    context.fillStyle = '#9B2F2A';
    context.font = `700 8px ${FONT}`;
    context.fillText(`🐡${(1 + Math.floor(scattered(i + 60) * 9)) * 10}`, 0, 6);
    context.fillStyle = '#C0392B';
    context.beginPath();
    context.arc(0, -10, 2.4, 0, Math.PI * 2);
    context.fill();
}

// The same every time, from 0 to 1.
function scattered(i: number)
{
    const x = Math.sin(i * 45.7) * 43758.5453;

    return x - Math.floor(x);
}

function odds(context: CanvasRenderingContext2D, width: number)
{
    centred(context, CHALK);
    context.font = `800 17px ${FONT}`;
    context.fillText('THE CARD', width / 2, 13);
    context.fillRect(13, 25, width - 26, 1.5);
    context.font = `600 14px ${FONT}`;
    context.textAlign = 'left';

    for (const [i, line] of [`${FACE.octopus} 2-1`, `${FACE.crab} 3-1`, `${FACE.catfish} 4-1`, `${FACE.shark} 6-1`, `${FACE.puffer} 10-1`].entries())
    {
        context.fillText(line, 15 + (i % 2) * 82, 41 + Math.floor(i / 2) * 24);
    }
}

function tonight(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.fillStyle = '#1A1218';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = GOLD;
    context.lineWidth = 4;
    context.strokeRect(8, 8, width - 16, height - 16);

    for (const { text, size, colour, y } of TONIGHT)
    {
        centred(context, colour);
        context.font = `800 ${size}px ${FONT}`;
        context.fillText(text, width / 2, y);
    }
}

function nameplate(name: string): Draw
{
    return (context, width, height) =>
    {
        context.fillStyle = '#B9C6C2';
        context.fillRect(0, 0, width, height);
        context.fillStyle = 'rgba(255,255,255,.25)';
        context.fillRect(0, 0, width, height / 2);
        centred(context, GOLD);
        context.font = `800 22px ${FONT}`;
        context.fillText(name, width / 2, height / 2 + 1);
    };
}

// Pink tubes in the dark, with their glow round them.
export function vipSign()
{
    return canvasTex(160, 64, (context, width, height) =>
    {
        centred(context, '#FFB0D6');
        context.font = `800 40px ${FONT}`;
        context.shadowColor = '#FF2E86';
        context.shadowBlur = 14;
        context.fillText('VIP', width / 2, height / 2 + 2);
        context.fillText('VIP', width / 2, height / 2 + 2);
    }).tex;
}

const HEAD = 128;

export function bandName()
{
    return canvasTex(HEAD, HEAD, context =>
    {
        const middle = HEAD / 2;
        centred(context, '#F2EEE2');
        context.beginPath();
        context.arc(middle, middle, middle, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#8E1E2E';
        context.lineWidth = 5;
        context.beginPath();
        context.arc(middle, middle, middle - 9, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = '#8E1E2E';
        context.font = `800 15px ${FONT}`;
        context.fillText('THE', middle, middle - 22);
        context.font = `800 26px ${FONT}`;
        context.fillText('LOW', middle, middle + 2);
        context.fillText('TIDE', middle, middle + 28);
    });
}
