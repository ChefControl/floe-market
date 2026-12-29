import { type Material, MeshBasicMaterial, MeshLambertMaterial } from 'three';
import { written } from '../models/words';
import { canvasTex, type Draw, MINCHO } from '../render';
import { barPart } from './parts';

const NAME = 'ちゃんこ';

interface Letters { ink: string; size: number }

// Its name on a red board, lit.
export const redName = () => written(barPart('nameRed'), new MeshBasicMaterial({ map: canvasTex(256, 92, drawRed).tex }));

// On a scrap of cardboard.
export const cardName = () => written(barPart('nameCard'), painted(canvasTex(192, 100, drawCard).tex));

// On a little wooden board.
export const woodName = () => written(barPart('nameWood'), painted(canvasTex(192, 72, drawWood).tex));

const painted = (map: MeshLambertMaterial['map']): Material => new MeshLambertMaterial({ map });

const drawRed: Draw = (context, width, height) =>
{
    context.fillStyle = '#9E2F22';
    context.fillRect(0, 0, width, height);
    stripe(context, { colour: 'rgba(80,50,20,.15)', apart: height / 6, thick: 2 });
    writeName(context, { ink: '#F7EFE0', size: height * 0.55 });
};

const drawCard: Draw = (context, width, height) =>
{
    context.fillStyle = '#B08A5C';
    context.fillRect(0, 0, width, height);
    context.fillStyle = 'rgba(90,60,30,.25)';

    for (let x = 0; x < width; x += 9)
    {
        context.fillRect(x, 0, 3, height);
    }

    writeName(context, { ink: '#1E1612', size: height * 0.44 });
};

const drawWood: Draw = (context, width, height) =>
{
    context.fillStyle = '#C9A877';
    context.fillRect(0, 0, width, height);
    stripe(context, { colour: 'rgba(120,80,40,.18)', apart: height / 7, thick: 2 });
    writeName(context, { ink: '#2A1810', size: height * 0.58 });
};

function stripe(context: CanvasRenderingContext2D, { colour, apart, thick }: { colour: string; apart: number; thick: number })
{
    const { width, height } = context.canvas;
    context.fillStyle = colour;

    for (let y = apart / 2; y < height; y += apart)
    {
        context.fillRect(0, y, width, thick);
    }
}

function writeName(context: CanvasRenderingContext2D, { ink, size }: Letters)
{
    const { width, height } = context.canvas;
    context.fillStyle = ink;
    context.font = `800 ${Math.round(size)}px ${MINCHO}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(NAME, width / 2, height / 2 + 2);
}
