import { Vector3 } from 'three';
import type { Drag, Place } from './scenarios';

const OVERHEAD = new Vector3(0, 12, 9);
const NOWHERE  = new Vector3();
const look     = new Vector3();

const PANELS = [
    'offerSay', 'offerPick', 'offerCaption', 'waySay', 'wayLook', 'meetSay', 'eddie', 'loans', 'iou', 'monteAsk', 'monte', 'denBar', 'denGus',
    'cook', 'showIntro', 'showCard', 'showSteps', 'showMeter', 'showBoil', 'potBonus', 'coach', 'goal', 'toast', 'banner',
];

// What the scenes' people say, what their cards show, where each scene is, and the lesson on the screen.
export async function scenesReader()
{
    const { offer, offerPlaying }                 = await import('../../src/offer');
    const { wayState, wayCam }                    = await import('../../src/southDoor');
    const { meetState, meetCam }                  = await import('../../src/meet');
    const { showCam, showState }                  = await import('../../src/chanko');
    const { camera }                              = await import('../../src/render');
    const { monteNow }                            = await import('../../src/monteTable');
    const { drawTutorial, learntLessons, lesson } = await import('../../src/tutorial');
    const { simulation: { player } }              = await import('../../src/simulation');

    // Over the player, or where the cooking show has it.
    const film = () =>
    {
        const cooking = showCam.k > 0;

        camera.position.copy(cooking ? showCam.pos : OVERHEAD).add(cooking ? NOWHERE : player);
        camera.lookAt(cooking ? showCam.look : look.set(player.x, player.y, player.z));
        camera.updateMatrixWorld();
    };

    const onScreen = (place: Place) =>
    {
        const point = new Vector3(...place).project(camera);

        return { x: (point.x + 1) / 2 * innerWidth, y: (1 - point.y) / 2 * innerHeight };
    };

    return {
        drag: ({ over, from, to, share }: Drag) =>
        {
            const start = onScreen(from);
            const aim   = onScreen(to);

            const point = (type: string, along: number) => document.querySelector(over)!.dispatchEvent(new PointerEvent(type, {
                pointerId: 5, clientX: start.x + (aim.x - start.x) * along, clientY: start.y + (aim.y - start.y) * along, bubbles: true,
            }));

            point('pointerdown', 0);
            point('pointermove', share);
            point('pointerup', share);
        },
        after: (seconds: number) =>
        {
            // the lessons count the time they're on the screen, so they go on as it's drawn
            film();
            drawTutorial(seconds);

            return {
                panels:  PANELS.map(shown),
                offer:   [offer.answer, offerPlaying()],
                way:     [wayState(), wayCam.k],
                meet:    [meetState(), meetCam.k],
                show:    cooking(showState()),
                monte:   monteNow(),
                lessons: [learntLessons(), lesson.now?.id, lesson.viewed, lesson.goal],
                holds:   [[...player.holds], player.tipsy.left],
            };
        },
    };
}

// Without the colours, which aren't anybody's score.
function cooking(show: ReturnType<typeof import('../../src/chanko').showState>)
{
    return show && { phase: show.phase, step: show.step, stars: show.stars, run: show.run };
}

function shown(id: string)
{
    const element = document.getElementById(id);

    return element && !element.hidden && [element.className, element.textContent];
}
