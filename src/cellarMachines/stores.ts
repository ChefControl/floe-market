// The rice tub and the fish's ice box, which the chutes fill, and the bales of rice beside them.
import { Group, Mesh, MeshLambertMaterial, PlaneGeometry } from 'three';
import { STORES } from '../ecs/cellarPlan';
import { SACKS } from '../ecs/cellarFurniture';
import { quietly } from '../kit';
import { placed, standing, still } from '../models/places';
import { canvasTex, MINCHO } from '../render';
import { onFloor } from './onFloor';
import { withFace } from './withFace';

const BOARD       = { width: 0.22, height: 0.29 };
const GRAIN_LINES = [12, 30, 49, 67, 84];

export function stores()
{
    return quietly(() => new Group().add(
        still([
            placed(withFace('riceTub', inkBoard('米')), onFloor(STORES.rice)),
            placed(withFace('fishIceBox', inkBoard('魚')), onFloor(STORES.fish)),
        ]),
        standing('riceBales', [onFloor(SACKS)]),
    ));
}

function inkBoard(character: string)
{
    const { tex } = canvasTex(96, 128, (context, width, height) =>
    {
        context.fillStyle = '#E2C9A0';
        context.fillRect(0, 0, width, height);
        drawGrain(context, height);
        context.fillStyle = '#1B1612';
        context.font = `900 72px ${MINCHO}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(character, width / 2, height / 2 - 8);
        context.fillStyle = '#B23A2E';
        context.fillRect(width - 28, height - 30, 16, 16);
    });

    return new Mesh(new PlaneGeometry(BOARD.width, BOARD.height), new MeshLambertMaterial({ map: tex }));
}

function drawGrain(context: CanvasRenderingContext2D, height: number)
{
    context.strokeStyle = 'rgba(140,96,56,.3)';
    context.lineWidth = 2;

    for (const x of GRAIN_LINES)
    {
        context.beginPath();
        context.moveTo(x, 0);
        context.bezierCurveTo(x + 5, height * 0.35, x - 5, height * 0.65, x + 2, height);
        context.stroke();
    }
}
