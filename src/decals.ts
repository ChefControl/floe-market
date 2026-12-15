import { Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { isHigh } from './graphics';
import { drawIcon } from './icons';
import { CAM_YAW, canvasTex, FONT, rr, scene, type CanvasTex, type Draw } from './render';
import { chips, price } from './util';

export interface Decal extends CanvasTex {
    mesh: Mesh;
}

const PX = isHigh() ? 256 : 128;

export function decal(size: number, draw: Draw): Decal
{
    const ct = canvasTex(PX, PX, context =>
    {
        context.scale(PX / 256, PX / 256);
        draw(context, 256, 256);
    });
    const mesh2 = new Mesh(
        new PlaneGeometry(size, size),
        new MeshBasicMaterial({ map: ct.tex, transparent: true, depthWrite: false }),
    );
    // flat on the ground and square with the world (the deck's boards, the walls), like everything else built on it
    mesh2.rotation.set(-Math.PI / 2, 0, 0);
    mesh2.renderOrder = 1;
    scene.add(mesh2);

    return { mesh: mesh2, ...ct };
}

function facingCamera({ context, width, height, callback }: { context: CanvasRenderingContext2D; width: number; height: number; callback: () => void })
{
    context.save();
    context.translate(width / 2, height / 2);
    context.rotate(-CAM_YAW);
    context.translate(-width / 2, -height / 2);
    callback();
    context.restore();
}

function outline(context: CanvasRenderingContext2D, path: () => void)
{
    context.lineWidth = 18;
    context.strokeStyle = 'rgba(20,45,60,.35)';
    path();
    context.stroke();
    context.setLineDash([22, 14]);
    context.lineWidth = 9;
    context.strokeStyle = '#fff';
    path();
    context.stroke();
    context.setLineDash([]);
}

function badge({ context, x, y, radius }: { context: CanvasRenderingContext2D; x: number; y: number; radius: number })
{
    context.fillStyle = 'rgba(255,255,255,.9)';
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.lineWidth = 5;
    context.strokeStyle = 'rgba(20,45,60,.35)';
    context.stroke();
}

const DARK = 'rgba(20,45,60,.3)';

function iconText({ context, width, icon, y, size }: { context: CanvasRenderingContext2D; width: number; icon: string; y: number; size: number })
{
    drawIcon({ context, icon, x: width / 2, y, size });
    // the label or price under it is centred on the same line
    context.textAlign = 'center';
    context.textBaseline = 'middle';
}

export function drawPad({ context, width, height, icon }: { context: CanvasRenderingContext2D; width: number; height: number; icon: string })
{
    context.clearRect(0, 0, width, height);

    const ring = () =>
    {
        context.beginPath();
        context.arc(width / 2, height / 2, width / 2 - 14, 0, Math.PI * 2);
    };

    context.fillStyle = DARK;
    ring();
    context.fill();
    outline(context, ring);
    badge({ context, x: width / 2, y: height / 2, radius: 60 });
    facingCamera({ context, width, height, callback: () => iconText({ context, width, icon, y: height / 2 + 3, size: 76 }) });
}

export function drawMenu({ context, width, height, icon, label }: { context: CanvasRenderingContext2D; width: number; height: number; icon: string; label: string })
{
    context.clearRect(0, 0, width, height);
    const edge = () => rr({ context, x: 12, y: 12, width: width - 24, height: height - 24, radius: 28 });
    context.fillStyle = DARK;
    edge();
    context.fill();
    outline(context, edge);
    facingCamera({ context, width, height, callback: () =>
    {
        badge({ context, x: width / 2, y: height * 0.37, radius: 56 });
        iconText({ context, width, icon, y: height * 0.38, size: 74 });
        context.font = '800 46px ' + FONT;
        context.lineJoin = 'round';
        context.lineWidth = 11;
        context.strokeStyle = 'rgba(20,45,60,.9)';
        context.strokeText(label, width / 2, height * 0.76);
        context.fillStyle = '#fff';
        context.fillText(label, width / 2, height * 0.76);
    } });
}

export function drawTile(
    { context, width, height, progress }: { context: CanvasRenderingContext2D; width: number; height: number; progress: { paid: number; cost: number; icon: string; art?: string; stars?: number; open?: boolean; gold?: boolean; chips?: boolean } },
)
{
    context.clearRect(0, 0, width, height);
    const locked = !!progress.stars && !progress.open;
    const point  = Math.min(1, progress.paid / progress.cost);
    context.fillStyle = progress.gold ? 'rgba(242,193,78,.92)' : DARK;
    rr({ context, x: 10, y: 10, width: width - 20, height: height - 20, radius: 28 });
    context.fill();

    if (point > 0)
    {
        context.save();
        rr({ context, x: 10, y: 10, width: width - 20, height: height - 20, radius: 28 });
        context.clip();
        context.fillStyle = 'rgba(73,194,91,.8)';
        const fh = (height - 20) * point;
        context.fillRect(10, height - 10 - fh, width - 20, fh);
        context.restore();
    }

    outline(context, () => rr({ context, x: 10, y: 10, width: width - 20, height: height - 20, radius: 28 }));
    facingCamera({ context, width, height, callback: () =>
    {
        context.globalAlpha = locked ? 0.6 : 1;
        badge({ context, x: width / 2, y: height * 0.37, radius: 56 });
        context.globalAlpha = locked ? .45 : 1;
        iconText({ context, width, icon: progress.art ?? progress.icon, y: height * 0.38, size: 74 });
        context.globalAlpha = 1;

        if (locked)
        {
            iconText({ context, width, icon: '🔒', y: height * 0.48, size: 54 });
        }

        // (down in the cellar, prices are in Fugu Chips: $1,000 a chip)
        const chooseText = () =>
        {
            if (locked)
            {
                return '★' + progress.stars!.toFixed(1);
            }

            if (progress.chips)
            {
                return chips({ dollars: left, up: true });
            }

            return price(left);
        };

        const left  = Math.max(0, progress.cost - progress.paid);
        const  text = chooseText();
        context.font = '800 58px ' + FONT;
        context.lineJoin = 'round';
        context.lineWidth = 12;
        context.strokeStyle = 'rgba(20,45,60,.9)';
        context.strokeText(text, width / 2, height * 0.76);
        context.fillStyle = locked ? '#FFD24A' : '#fff';
        context.fillText(text, width / 2, height * 0.76);
    } });
}
