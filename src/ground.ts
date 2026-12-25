import { Float32BufferAttribute, type MeshLambertMaterial, PlaneGeometry, RepeatWrapping } from 'three';
import { apart, dice } from './kit';
import { canvasTex, mesh, scene } from './render';
import { PAL, seasonal } from './season';

const ANGLE_STEP_COUNT   = 70;
const ANGLE_STEP_COUNT_2 = 420;

const ground = mesh({ geo: new PlaneGeometry(220, 220, 55, 55), material: seasonal(PAL.ground) });
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);
const GROUND_TILE = 11;
apart(() =>
{
    const roll  = dice(0x6A0D);
    const angle = canvasTex(256, 256, (context, width, height) =>
    {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, width, height);

        // (each mark drawn again across the edges it runs over, so the tile meets itself)
        const wrap = ({ x, y, radius, callback }: { x: number; y: number; radius: number; callback: (x: number, y: number) => void }) =>
        {
            for (const dx of [-width, 0, width])
            {
                for (const dy of [-height, 0, height])
                {
                    if (x + dx > -radius && x + dx < width + radius && y + dy > -radius && y + dy < height + radius)
                    {
                        callback(x + dx, y + dy);
                    }
                }
            }
        };

        for (let i = 0; i < ANGLE_STEP_COUNT; i++)
        {
            const x      = roll() * width;
            const y      = roll() * height;
            const radius = 8 + roll() * 26;
            const first  = 0.025 + roll() * 0.04;
            wrap({ x, y, radius, callback: (px, py) =>
            {
                const canvasGradient = context.createRadialGradient(px, py, 0, px, py, radius);
                canvasGradient.addColorStop(0, `rgba(70,62,40,${first})`);
                canvasGradient.addColorStop(1, 'rgba(70,62,40,0)');
                context.fillStyle = canvasGradient;
                context.beginPath();
                context.arc(px, py, radius, 0, Math.PI * 2);
                context.fill();
            } });
        }

        // tufts: short strokes leaning this way and that
        context.lineCap = 'round';

        for (let i = 0; i < ANGLE_STEP_COUNT_2; i++)
        {
            const x    = roll() * width;
            const y    = roll() * height;
            const left = 2 + roll() * 4;
            const lean = (roll() - 0.5) * 1.2;
            context.strokeStyle = `rgba(40,58,30,${0.05 + roll() * 0.08})`;
            context.lineWidth = 1 + roll();
            wrap({ x, y, radius:   6, callback: (px, py) =>
            {
                context.beginPath();
                context.moveTo(px, py);
                context.lineTo(px + Math.sin(lean) * left, py - Math.cos(lean) * left);
                context.stroke();
            } });
        }
    });
    angle.tex.wrapS = angle.tex.wrapT = RepeatWrapping;
    angle.tex.repeat.set(220 / GROUND_TILE, 220 / GROUND_TILE);
    angle.tex.anisotropy = 4;
    const material2 = ground.material as MeshLambertMaterial;
    material2.map = angle.tex;
    material2.vertexColors = true;
    // the broad drifts: a coarse grid of heights, smoothed, as how light or dark the ground is at each corner
    const geo           = ground.geometry;
    const pos           = geo.attributes.position;
    const count2        = 12;
    const grid          = Array.from({ length: (count2 + 1) ** 2 }, () => roll());
    const at            = (i: number, j: number) => grid[Math.min(count2, i) * (count2 + 1) + Math.min(count2, j)];
    const col: number[] = [];

    addPos();

    geo.setAttribute('color', new Float32BufferAttribute(col, 3));

    function addPos()
    {
        for (let index = 0; index < pos.count; index++)
        {
            const progress = (pos.getX(index) / 220 + 0.5) * count2;
            const width    = (pos.getY(index) / 220 + 0.5) * count2;
            const i        = Math.floor(progress);
            const j        = Math.floor(width);
            const fu       = progress - i;
            const fw       = width - j;
            const su       = fu * fu * (3 - 2 * fu);
            const sw       = fw * fw * (3 - 2 * fw);
            const factor   = (at(i, j) * (1 - su) + at(i + 1, j) * su) * (1 - sw) + (at(i, j + 1) * (1 - su) + at(i + 1, j + 1) * su) * sw;
            const second   = 0.93 + factor * 0.07;
            col.push(second, second, second * 0.985);
        }
    }
}, dice(0x6A0E));
