// Drag-anywhere virtual joystick plus WASD/arrow keys.
import { canvas, OFF } from './render';
import { V } from './util';

const INPUT_VEC_DISTANCE_THRESHOLD = 0.12;

const stick = document.getElementById('stick')!;
const knob  = document.getElementById('knob')!;

const joy                           = { id: null as number | null, sx: 0, sy: 0, x: 0, y: 0 };
const keys: Record<string, boolean> = {};

canvas.addEventListener('pointerdown', event =>
{
    joy.id = event.pointerId;
    joy.sx = event.clientX;
    joy.sy = event.clientY;
    joy.x = joy.y = 0;
    stick.style.left = event.clientX + 'px';
    stick.style.top = event.clientY + 'px';
    stick.style.display = 'block';
    knob.style.transform = '';

    try
    {
        canvas.setPointerCapture(event.pointerId);
    }
    catch
    {
        // pointer already gone
    }
});
canvas.addEventListener('pointermove', event =>
{
    if (event.pointerId !== joy.id)
    {
        return;
    }

    let dx         = event.clientX - joy.sx;
    let  dy        = event.clientY - joy.sy;
    const distance = Math.hypot(dx, dy);
    const  right   = 48;

    if (distance > right)
    {
        dx = dx / distance * right;
        dy = dy / distance * right;
    }

    joy.x = dx / right;
    joy.y = dy / right;
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
});

function endJoy(event: PointerEvent)
{
    if (event.pointerId !== joy.id)
    {
        return;
    }

    joy.id = null;
    joy.x = joy.y = 0;
    stick.style.display = 'none';
}

canvas.addEventListener('pointerup', endJoy);
canvas.addEventListener('pointercancel', endJoy);
canvas.addEventListener('lostpointercapture', endJoy);

const forControl = (event: KeyboardEvent) => !!(event.target as Element | null)?.closest?.('input, select, textarea, [role="tablist"]');

const keyOf = (event: KeyboardEvent) => event.code?.startsWith('Key') ? event.code.slice(3).toLowerCase() : event.key.toLowerCase();
window.addEventListener('keydown', event =>
{
    if (forControl(event))
    {
        return;
    }

    keys[keyOf(event)] = true;

    if (event.key.startsWith('Arrow'))
    {
        event.preventDefault();
    }
});
window.addEventListener('keyup', event =>
{
    keys[keyOf(event)] = false;
});

let buyButton = false;

export const holdBuyButton = (on: boolean) =>
{
    buyButton = on;
};

export const keyHeld = (key2: string) => !!keys[key2];

function letGo()
{
    for (const key2 in keys)
    {
        keys[key2] = false;
    }

    buyButton = false;

    if (joy.id !== null)
    {
        endJoy({ pointerId: joy.id } as PointerEvent);
    }
}

window.addEventListener('blur', letGo);
document.addEventListener('visibilitychange', () =>
{
    if (document.hidden)
    {
        letGo();
    }
});

export const buyHeld = () => !!keys['e'] || buyButton;

// Screen-relative directions projected onto the ground, so "up" walks away from the camera.
const camF  = V(-OFF.x, 0, -OFF.z).normalize();
const  camR = V(-camF.z, 0, camF.x);

// World-space movement direction (length ≤ 1), or null when idle.
export function inputVec()
{
    let x  = joy.x;
    let  y = joy.y;

    if (keys['a'] || keys['arrowleft'])
    {
        x -= 1;
    }

    if (keys['d'] || keys['arrowright'])
    {
        x += 1;
    }

    if (keys['w'] || keys['arrowup'])
    {
        y -= 1;
    }

    if (keys['s'] || keys['arrowdown'])
    {
        y += 1;
    }

    const distance = Math.hypot(x, y);

    if (distance < INPUT_VEC_DISTANCE_THRESHOLD)
    {
        return null;
    }

    if (distance > 1)
    {
        x /= distance;
        y /= distance;
    }

    return V(camR.x * x + camF.x * -y, 0, camR.z * x + camF.z * -y);
}
