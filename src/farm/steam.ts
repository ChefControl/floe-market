import { Color, type Object3D, Sprite, SpriteMaterial } from 'three';
import { apart, dice } from '../kit';
import { canvasTex, sky } from '../render';
import { amount, type Swatch } from '../season';

const LUCK          = 0x5912;
const COUNT         = 14;
const LIFE          = 4.2;
const RISE          = 3.4;
const THICK: Swatch = [1.5, 1, 0.75, 1.1];
const WHITE         = new Color(0xFFFFFF);

interface Puff { sprite: Sprite; age: number; angle: number; out: number }

const puffs: Puff[] = [];

// Soft puffs from all over the pool, whose middle is at (0, 0, 0) in `over`.
export function addSteam(over: Object3D)
{
    apart(() =>
    {
        const map  = softRound();
        const luck = dice(LUCK);

        for (let i = 0; i < COUNT; i++)
        {
            const sprite = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
            over.add(sprite);
            puffs.push({ sprite, age: i / COUNT * LIFE, angle: luck() * Math.PI * 2, out: Math.sqrt(luck()) * 0.8 });
        }
    }, dice(LUCK + 1));
}

export function softRound()
{
    return canvasTex(64, 64, (context, width, height) =>
    {
        const fade = context.createRadialGradient(32, 32, 2, 32, 32, 30);
        fade.addColorStop(0, 'rgba(255,255,255,.9)');
        fade.addColorStop(0.5, 'rgba(255,255,255,.35)');
        fade.addColorStop(1, 'rgba(255,255,255,0)');
        context.fillStyle = fade;
        context.fillRect(0, 0, width, height);
    }).tex;
}

// `lit` is how bright the lantern beside it is, from 0 to 1.
export function updSteam(dt: number, lit: number)
{
    const thick = amount(THICK);

    for (const puff of puffs)
    {
        puff.age = (puff.age + dt) % LIFE;
        movePuff(puff);
        const life = puff.age / LIFE;
        puff.sprite.material.opacity = 0.34 * thick * Math.sin(Math.min(1, life * 4) * Math.PI / 2) * (1 - life) ** 1.3;
        // It takes the dusk's light, rather than standing out white against it.
        puff.sprite.material.color.copy(sky.bg).lerp(WHITE, 0.55 - 0.2 * lit);
    }
}

function movePuff({ sprite, age, angle, out }: Puff)
{
    const life = age / LIFE;
    sprite.position.set(
        Math.cos(angle) * out * 1.7 + Math.sin(age * 0.9 + angle) * 0.25 + life * life * 0.9,
        0.25 + life * RISE,
        Math.sin(angle) * out * 1.35 + Math.cos(age * 0.7 + angle) * 0.2,
    );
    sprite.scale.setScalar(0.9 + life * 2.4);
}
