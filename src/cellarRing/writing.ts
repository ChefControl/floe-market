import { Mesh, MeshLambertMaterial, PlaneGeometry } from 'three';
import { CY, RING, RING_TOP } from '../cellarFloor';
import { canvasTex, MINCHO } from '../render';

const PIXELS    = 512;
const METRES    = 6.36;
const PER_METRE = PIXELS / METRES;
const ABOVE     = 0.008;

const RED   = 'rgba(200,40,30,.75)';
const CHALK = 'rgba(240,235,225,.6)';

const PUFFER_AT = -2.24;
const SPIKES    = 8;

const TALLIES = { count: 9, inARow: 5, x: 1.47, z: -2.5, apart: 0.11, rows: 0.31, tall: 0.25 };

const at = (metres: number) => PIXELS / 2 + metres * PER_METRE;

// Sprayed and chalked on the dirt, in the corners outside the rope.
export function ringWriting()
{
    const picture = canvasTex(PIXELS, PIXELS, context =>
    {
        sprayName(context);
        chalkPuffer(context);
        chalkTallies(context);
    });
    const sheet = new Mesh(new PlaneGeometry(METRES, METRES), new MeshLambertMaterial({ map: picture.tex, transparent: true, depthWrite: false }));
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.set(RING.x, CY + RING_TOP + ABOVE, RING.z);
    sheet.receiveShadow = true;

    return sheet;
}

function sprayName(context: CanvasRenderingContext2D)
{
    context.save();
    context.translate(at(2.24), at(2.24));
    context.rotate(-0.5);
    context.fillStyle = RED;
    context.font = `800 46px ${MINCHO}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('河豚', 0, 0);
    context.restore();
}

function chalkPuffer(context: CanvasRenderingContext2D)
{
    const middle = at(PUFFER_AT);
    context.strokeStyle = CHALK;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(middle, middle, 22, 0, Math.PI * 2);

    for (let i = 0; i < SPIKES; i++)
    {
        const angle = (i / SPIKES) * Math.PI * 2;
        context.moveTo(middle + Math.cos(angle) * 22, middle + Math.sin(angle) * 22);
        context.lineTo(middle + Math.cos(angle) * 31, middle + Math.sin(angle) * 31);
    }

    context.stroke();
}

function chalkTallies(context: CanvasRenderingContext2D)
{
    const { count, inARow, x, z, apart, rows, tall } = TALLIES;
    context.lineWidth = 3;
    context.beginPath();

    for (let i = 0; i < count; i++)
    {
        const across = i % inARow;
        const top    = z + Math.floor(i / inARow) * rows;
        const left   = x + across * apart;
        const foot   = across === inARow - 1 ? x : left;
        context.moveTo(at(left), at(top));
        context.lineTo(at(foot), at(top + tall));
    }

    context.stroke();
}
