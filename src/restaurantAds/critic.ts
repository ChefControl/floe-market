import { Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, TorusGeometry } from 'three';
import { Person, SUITS } from '../characters';
import { quietly } from '../kit';
import { HALL_BOX } from '../layout';
import { type Ad, SHOW_THRESHOLD, spot } from '../marketAds';
import { copyOf, type Finished, meshesOf, partOf, without } from '../models';
import { inFrontOf, placed, still } from '../models/places';
import { starRow } from '../propsAds';
import { CAM_YAW, canvasTex } from '../render';
import { FY } from '../util';

const WEST      = HALL_BOX.x0 + 1.4;
const SCORE     = { width: 0.34, height: 0.15, pixels: 400 };
const CARD_AT   = { x: -0.44, y: 1.29, z: 0.33 };
const CARD_LEAN = -0.26;
const STARS     = ['starLeft', 'starMiddle', 'starRight'];
const STAR_Y    = 1.5;
const STAR_GLOW = 0x4A3400;

export function critic(): Ad
{
    const group  = spot({ x: WEST, y: FY, z: 11.2, height: 0 });
    const person = seatedCritic();
    const card   = scoreCard();
    group.add(diningSet(), person, card);

    return {
        g:   group, upd: (_dt, time) =>
        {
            const show = time % 5 > SHOW_THRESHOLD;
            card.visible = show;
            person.arms[0].rotation.x = show ? -2.7 : -1.0;
            person.arms[1].rotation.x = -1.15 + Math.sin(time * 14) * 0.08;
        },
    };
}

const diningSet = () => quietly(() => still([
    placed(copyOf('criticTable'), { x: 0.15, y: 0, z: 0 }),
    placed(copyOf('criticChair'), { x: -0.6, y: 0, z: 0, turn: Math.PI / 2 }),
]));

function seatedCritic()
{
    const person = new Person(SUITS[1], 'fancy');
    person.position.set(-0.52, 0.25, 0);
    person.rotation.y = Math.PI / 2;

    for (const leg of person.legs)
    {
        leg.rotation.x = -1.45;
    }

    const monocle = quietly(() => new Mesh(new TorusGeometry(0.04, 0.008, 6, 14), new MeshBasicMaterial({ color: 0xF2C14E })));
    monocle.position.set(0.07, 1.06, 0.255);
    person.body.add(monocle);

    return person;
}

// Held up in the critic's raised hand, for the player to read.
const scoreCard = () => quietly(() =>
{
    const model = copyOf('criticScoreCard');
    const stars = inFrontOf(partOf(model, 'stars'), scoreStars());
    const card  = still([without(model, 'stars')]);
    card.add(stars);
    card.position.set(CARD_AT.x, CARD_AT.y, CARD_AT.z);
    card.rotation.set(CARD_LEAN, CAM_YAW, 0, 'YXZ');
    card.visible = false;

    return card;
});

function scoreStars()
{
    const { width, height, pixels } = SCORE;
    const { tex }                   = canvasTex(pixels, Math.round(pixels * height / width), (context, wide, high) =>
    {
        starRow({ context, x: wide / 2, y: high / 2, size: wide * 0.19 });
    });

    return new Mesh(new PlaneGeometry(width, height), new MeshLambertMaterial({ map: tex, transparent: true }));
}

export function gourmetGuide(): Ad
{
    const group = spot({ x: 9.2, y: FY, z: 14.6 });
    const stars = quietly(() => addPedestal(group));

    return {
        g:   group, upd: (_dt, time) => stars.forEach((star, i) =>
        {
            star.rotation.y = time * 2 + i;
            star.position.y = STAR_Y + Math.sin(time * 2 + i) * 0.05;
        }),
    };
}

function addPedestal(group: Group)
{
    const model = copyOf('gourmetPedestal');
    const stars = STARS.map(name => partOf(model, name));
    group.add(...stars);
    group.add(still([model]));
    stars.forEach(shineGold);

    return stars;
}

function shineGold(star: Object3D)
{
    for (const mesh of meshesOf(star))
    {
        const gold = (mesh.material as Finished).clone();
        gold.emissive.setHex(STAR_GLOW);
        gold.emissiveMap = null;
        mesh.material = gold;
    }
}
