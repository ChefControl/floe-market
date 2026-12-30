// Draws the restaurant's diners. What they do is decided in src/ecs/diners.ts.
import { Sprite, SpriteMaterial, type Mesh } from 'three';
import { showBills } from './bills';
import { drawBubble, patienceStep } from './bubble';
import { animPerson, Person, SUITS } from './characters';
import { isSeated, type Diner } from './ecs/diners';
import { PATIENCE } from './ecs/restaurantPlan';
import { fly, keepModel, modelOf } from './holder';
import { inHall } from './layout';
import { canvasTex, scene, type CanvasTex } from './render';
import { clink, review, till } from './sfx';
import { simulation } from './simulation';
import { register, REGISTER } from './sushiBar';
import { popStars, popText } from './ui';
import { Expression, type Feeling } from './moods';
import { FY, money, pick, V } from './util';
import { crowd, DRESSES } from './wardrobe';

// The share of a diner's patience that's left when it starts to show.
const RUNNING_OUT = 0.5;

interface DinerView {
    diner:  Diner;
    g:      Person;
    bubble: Sprite;
    paper:  CanvasTex;
    // What the bubble shows now, so it's only redrawn when that changes.
    drawn:  number;
    // Whether they were on their feet when last drawn.
    afoot:  boolean;
    // Empty plates in front of them.
    stack:  Mesh[];
    face:   Expression;
}

// The rules keep a plate's middle, and the model stands on its foot.
const PLATE_DROP     = 0.02;
const { restaurant } = simulation;
const views          = new Map<Diner, DinerView>();

export const viewOf = (diner: Diner) => views.get(diner)!;

Object.assign(restaurant.watch, {
    came:    diner => views.set(diner, newView(diner)),
    started: (diner, plate) =>
    {
        const i     = viewOf(diner).stack.length;
        const model = modelOf(plate);
        model.scale.setScalar(1);
        fly({ object: model, toFn: () => ledgeAt(diner, i), dur: 0.35, arc: 0.5 });
    },
    brought: (diner, plate, i) =>
    {
        const ledge = ledgeAt(diner, 0);
        const model = modelOf(plate);
        model.scale.setScalar(1);
        fly({ object: model, toFn: () => ledge, dur: 0.3 + i * 0.08, arc: 0.5, done: () => clink(ledge) });
    },
    ate: (diner, plate) =>
    {
        const model = keepModel(plate);
        model.clear();
        viewOf(diner).stack.push(model);
    },
    paid: ({ diner, values, bills }) =>
    {
        showBills({ cash: register, values, bills, from: V(diner.x, 1.3, diner.z) });
        popText('+' + money(values.reduce((total, value) => total + value, 0)), REGISTER);
        till(REGISTER);
    },
    left: (diner, stars) =>
    {
        const view = viewOf(diner);
        view.bubble.visible = false;
        popStars(stars, view.g.position);
        review(stars, view.g.position);
        view.stack.forEach(plate => scene.remove(plate));
        view.stack = [];
    },
    gone: takeAway,
} satisfies typeof restaurant.watch);

function newView(diner: Diner): DinerView
{
    const who    = { ...crowd(), hasMoods: true };
    const person = new Person(pick(who.woman ? DRESSES : SUITS), 'fancy', who);
    person.position.set(diner.x, 0, diner.z);
    scene.add(person);
    const paper  = canvasTex(128, 128, (context, width, height) => drawBubble({ context, width, height, count: diner.want, left: 1, icon: 'sushi' }));
    const bubble = new Sprite(new SpriteMaterial({ map: paper.tex, depthTest: false }));
    bubble.scale.set(0.8, 0.8, 1);
    bubble.position.set(0, 1.95, 0);
    bubble.renderOrder = 5;
    bubble.visible = false;
    person.add(bubble);

    return { diner, g: person, bubble, paper, drawn: -1, afoot: true, stack: [], face: new Expression() };
}

const ledgeAt = ({ seat: { ledge } }: Diner, i: number) => V(ledge.x, ledge.y - PLATE_DROP + i * 0.04, ledge.z);

function takeAway(diner: Diner)
{
    const { g: person, paper, bubble } = viewOf(diner);
    scene.remove(person);
    paper.tex.dispose();
    bubble.material.dispose();
    views.delete(diner);
}

export function drawDiners(dt: number)
{
    for (const diner of restaurant.diners)
    {
        drawDiner(viewOf(diner), dt);
    }
}

function drawDiner(view: DinerView, dt: number)
{
    const { diner, g: person } = view;
    const afoot                = !isSeated(diner);

    if (view.afoot)
    {
        // once more as they sit down, which puts their body straight
        person.position.set(diner.x, afoot ? groundUnder(diner) : diner.seat.pos.y, diner.z);
        person.rotation.y = diner.h;
        animPerson({ person, moving: diner.moving, dt, carrying: false });
    }
    else if (!afoot)
    {
        drawSeated(view);
        showOrder(view);
    }

    view.afoot = afoot;

    if (view.face.update(feelingOf(diner), dt))
    {
        person.showFace(view.face.look);
    }
}

function feelingOf({ state, bill, wait }: Diner): Feeling
{
    switch (state)
    {
        case 'walk':  return 'calm';
        case 'wait':  return 1 - wait / PATIENCE < RUNNING_OUT ? 'impatient' : 'waiting';
        case 'eat':   return 'served';
        case 'leave': return bill.length ? 'served' : 'letDown';
    }
}

const groundUnder = (diner: Diner) => (inHall(diner) ? FY : 0);

// Legs forward, hands on the counter, or fork to mouth while eating.
function drawSeated({ diner, g: person, bubble }: DinerView)
{
    person.rotation.y = diner.h;
    bubble.visible = diner.state === 'wait';

    for (const leg of person.legs)
    {
        leg.rotation.x = -1.45;
    }

    person.arms[0].rotation.x = diner.state === 'eat' ? -1.9 + Math.sin(diner.t * 14) * 0.35 : -0.6;
    person.arms[1].rotation.x = -0.6;
}

function showOrder(view: DinerView)
{
    const { diner, paper } = view;
    const left             = 1 - diner.wait / PATIENCE;
    const wanting          = diner.want - diner.bill.length;
    const key              = wanting * 100 + patienceStep(left);

    if (diner.state === 'wait' && key !== view.drawn)
    {
        view.drawn = key;
        drawBubble({ context: paper.ctx, width: 128, height: 128, count: wanting, left, icon: 'sushi' });
        paper.tex.needsUpdate = true;
    }
}
