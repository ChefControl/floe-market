import { type Object3D, Sprite, SpriteMaterial, Vector3 } from 'three';
import { camera, canvasTex, FONT, rr } from './render';
import { viewSize } from './viewSize';

const winner  = 512;
const height2 = 200;
const FADE    = 0.25;

export const readFor = (text: string) => 2.5 + text.length * 0.1;

const MOST      = 0.13;
const MOST_WIDE = 0.5;
const EDGE      = 0.03;

const WORDS = 34;

export const LEAST_WORDS = (import.meta.env.VITE_FUGU_DEMO === '1' && Number(new URLSearchParams(location.search).get('words'))) || 10;

const placed = new Map<object, { x: number; y: number; hx: number; hy: number }>();

export function newBubbleFrame()
{
    placed.clear();
}

const at  = new Vector3();
const tip = new Vector3();
const fwd = new Vector3();
const up  = new Vector3();

type Bubble = ReturnType<typeof bubble>;

const vendors = new Map<string, Bubble | null>();

export function onlyVendor(where: string, second: Bubble | null)
{
    vendors.set(where, second);
}

const hiddenBy = (second: Bubble) =>
{
    for (const value of vendors.values())
    {
        if (value && value !== second)
        {
            return true;
        }
    }

    return false;
};

function room()
{
    const height3 = viewSize.h || 1;
    let hud       = Math.min(document.getElementById('hud')?.getBoundingClientRect().bottom ?? 0, height3 * 0.14);
    // (and under the fight's strip along the top, while it's up)
    const strip = document.getElementById('rush');

    if (strip && !strip.hidden)
    {
        const dOMRect = strip.getBoundingClientRect();

        if (dOMRect.height && dOMRect.top < height3 * 0.3)
        {
            hud = Math.max(hud, dOMRect.bottom);
        }
    }

    let bottom = height3;
    let close  = false;

    for (const element of document.querySelectorAll<HTMLElement>('.casino:not([hidden])'))
    {
        const dOMRect2 = element.getBoundingClientRect();

        if (!dOMRect2.height)
        {
            continue;
        }

        close = true;

        if (dOMRect2.left < viewSize.w * 0.4)
        {
            bottom = Math.min(bottom, dOMRect2.top);
        }
    }

    return { close, top: 1 - 2 * hud / height3 - EDGE, bottom: 1 - 2 * bottom / height3 + EDGE };
}

export function bubble(parent: Object3D, width = 2.6)
{
    const said = canvasTex(winner, height2, () =>
    {});
    const mat    = new SpriteMaterial({ map: said.tex, depthTest: false, transparent: true, opacity: 0 });
    const sprite = new Sprite(mat);
    sprite.scale.set(width, width * height2 / winner, 1);
    sprite.renderOrder = 6;
    sprite.visible = false;
    parent.add(sprite);
    let left  = 0;
    let total = 0;

    let tail   = 0;
    let tailUp = false;

    const redraw = (text: string) =>
    {
        draw({ context: said.ctx, text, tail, tailUp });
        said.tex.needsUpdate = true;
    };

    const self = {
        sprite,
        // What it's saying now, or '' while it's quiet.
        text: '',

        say(text: string)
        {
            this.text = text;
            redraw(text);
            left = total = readFor(text);
            sprite.visible = true;
        },

        upd(dt: number)
        {
            if (!sprite.visible)
            {
                return false;
            }

            left -= dt;
            mat.opacity = hiddenBy(self) ? 0 : Math.max(0, Math.min(1, (total - left) / FADE, left / FADE));

            if (left <= 0)
            {
                sprite.visible = false;
                this.text = '';
                placed.delete(self);
            }

            return sprite.visible;
        },

        place({ x, y, z, faceY }: { x: number; y: number; z: number; faceY?: number })
        {
            sprite.position.set(x, y, z);
            sprite.getWorldPosition(at);
            camera.getWorldDirection(fwd);
            const depth  = Math.max(0.1, at.clone().sub(camera.position).dot(fwd));
            const viewH  = 2 * depth * Math.tan(camera.fov * Math.PI / 360);
            const factor = Math.min(1, MOST * viewH / (width * height2 / winner), MOST_WIDE * viewH * camera.aspect / width);
            const width2 = Math.max(width * factor, LEAST_WORDS * height2 / WORDS * viewH / (viewSize.h || 1) * winner / height2);
            const hgt    = width2 * height2 / winner;
            sprite.scale.set(width2, hgt, 1);
            // (in the view's own terms: where it is, how big, and where its tail's tip would be)
            up.set(0, 1, 0).applyQuaternion(camera.quaternion);

            if (faceY === undefined)
            {
                tip.copy(at).addScaledVector(up, -hgt / 2);
            }
            else
            {
                tip.set(x, faceY, z);
                sprite.parent?.localToWorld(tip);
            }

            tip.project(camera);
            const vector = at.clone().project(camera);

            const finishPlaceEnabled = () =>
            {
                if (vector.z > 1)
                {
                    return;
                }

                const hy     = hgt / viewH * 2 / 2;
                const hx     = width2 / (viewH * camera.aspect) * 2 / 2;
                const radius = room();
                // (out in the room, it stays where it is, over the speaker)
                const cx = radius.close ? Math.max(-1 + EDGE + hx, Math.min(1 - EDGE - hx, vector.x)) : vector.x;
                let cy   = radius.close ? Math.max(radius.bottom + hy, Math.min(radius.top - hy, vector.y)) : vector.y;
                // (out from under another one already up this frame: above it if there's room, else below)
                placed.delete(self);

                const placeEnabled = () =>
                {
                    for (const object of hiddenBy(self) || !radius.close ? [] : placed.values())
                    {
                        if (Math.abs(cx - object.x) >= hx + object.hx || Math.abs(cy - object.y) >= hy + object.hy)
                        {
                            continue;
                        }

                        const above = object.y + object.hy + hy;
                        const below = object.y - object.hy - hy;
                        cy = above <= radius.top - hy ? above : below;
                    }

                    if (!hiddenBy(self))
                    {
                        placed.set(self, { x: cx, y: cy, hx, hy });
                    }

                    if (cx !== vector.x || cy !== vector.y)
                    {
                        const moved = new Vector3(cx, cy, vector.z).unproject(camera);
                        sprite.position.copy(sprite.parent ? sprite.parent.worldToLocal(moved) : moved);
                    }

                    // its tail towards where it'd have been: along the bottom, or (the speaker over it, at the top of the view) the top
                    const time    = Math.round(Math.max(-0.75, Math.min(0.75, (tip.x - cx) / hx)) * 10) / 10;
                    const enabled = tip.y > (faceY === undefined ? cy + hy : cy);

                    if (time !== tail || enabled !== tailUp)
                    {
                        tail = time;
                        tailUp = enabled;

                        if (this.text)
                        {
                            redraw(this.text);
                        }
                    }
                };

                placeEnabled();
            };

            return finishPlaceEnabled();
        },

        hush()
        {
            left = 0;
            sprite.visible = false;
            this.text = '';
            placed.delete(self);
        },
    };

    return self;
}

function draw({ context, text, tail = 0, tailUp = false }: { context: CanvasRenderingContext2D; text: string; tail?: number; tailUp?: boolean })
{
    context.clearRect(0, 0, winner, height2);
    context.fillStyle = '#fff';
    const top = tailUp ? 34 : 6;
    rr({ context, x: 6, y: top, width: winner - 12, height: height2 - 40, radius: 36 });
    context.fill();
    const x = winner / 2 + tail * (winner / 2 - 60);
    context.beginPath();

    if (tailUp)
    {
        context.moveTo(x - 18, 36);
        context.lineTo(x, 6);
        context.lineTo(x + 18, 36);
    }
    else
    {
        context.moveTo(x - 18, height2 - 36);
        context.lineTo(x, height2 - 6);
        context.lineTo(x + 18, height2 - 36);
    }

    drawLines();

    function drawLines()
    {
        context.fill();
        context.font = `800 ${WORDS}px ${FONT}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillStyle = '#173042';
        const lines: string[] = [];

        for (const word of text.split(' '))
        {
            const label = lines.length ? `${lines[lines.length - 1]} ${word}` : word;

            if (lines.length && context.measureText(label).width < winner - 60)
            {
                lines[lines.length - 1] = label;
            }
            else
            {
                lines.push(word);
            }
        }

        const factor = Math.min(1, 3 / lines.length);
        const mid    = top + (height2 - 40) / 2;
        const first  = mid - (lines.length - 1) * 19 * factor;
        context.save();
        context.translate(winner / 2, first);
        context.scale(factor, factor);
        lines.forEach((label2, i) => context.fillText(label2, 0, i * 38));
        context.restore();
    }
}
