import { Group, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { type Ad, marketAds, restaurantAds, updAds } from './ads';
import { updCellarLooks } from './cellarLooks';
import { C1 } from './counters';
import { showing } from './models/places';
import { mods } from './economy';
import { stage } from './layout';
import { player } from './player';
import { drawIcon } from './icons';
import { popIn } from './pop';
import { chefs, cooks } from './chefs';
import { sacks } from './shed';
import { rail, tags } from './looks/menuTags';
import { spotlight } from './spotlight';
import { lightStall } from './shine/stall';
import { canvasTex, FONT, rr, scene } from './render';

const DRAW_PRICE_LEVEL_LIMIT = 5;

export { marketAds, rail, restaurantAds, tags };

export const marketLooks = new Group();

const restaurantLooks = new Group();
scene.add(marketLooks, restaurantLooks);

// ---------- Fine fillets: the price board ----------
const prices = canvasTex(512, 129, () =>
{
    // drawn once the prices are known
});

export const priceBoard = { mesh: new Mesh(new PlaneGeometry(2.3, 0.58), new MeshLambertMaterial({ map: prices.tex })), t: prices };

{
    const group = new Group();
    group.position.set(3, 0, 8.4);
    marketLooks.add(group);
    group.add(showing('priceBoard', priceBoard.mesh));
    lightStall(group);
}

function drawPrice(price: number, level: number)
{
    const { ctx: ctx2, canvas, tex } = priceBoard.t;
    const width2                     = canvas.width;
    const height2                    = canvas.height;
    ctx2.clearRect(0, 0, width2, height2);
    ctx2.fillStyle = '#23384A';
    ctx2.fillRect(0, 0, width2, height2);
    ctx2.strokeStyle = level >= DRAW_PRICE_LEVEL_LIMIT ? '#F2C14E' : '#8FB3C9';
    ctx2.lineWidth = 8;
    rr({ context: ctx2, x: 10, y: 10, width: width2 - 20, height: height2 - 20, radius: 12 });
    ctx2.stroke();
    // the fish on a cream badge, as it would be lost on the dark board
    ctx2.fillStyle = '#FFF4E6';
    ctx2.beginPath();
    ctx2.arc(70, height2 / 2, 42, 0, 7);
    drawCtx2();

    function drawCtx2()
    {
        ctx2.fill();
        drawIcon({ context: ctx2, icon: '🐟', x: 70, y: height2 / 2, size: 70 });
        ctx2.fillStyle = '#FFF4E6';
        ctx2.font = `800 70px ${FONT}`;
        ctx2.textAlign = 'left';
        ctx2.textBaseline = 'middle';
        ctx2.fillText('$' + price, 122, height2 / 2 + 6);
        ctx2.fillStyle = '#F2C14E';
        ctx2.font = `800 46px ${FONT}`;
        ctx2.textAlign = 'right';
        ctx2.fillText('★'.repeat(Math.min(level, 5)) + (level > DRAW_PRICE_LEVEL_LIMIT ? '+' : ''), width2 - 34, height2 / 2 + 4);
        tex.needsUpdate = true;
    }
}

// ---------- Marketing: the campaigns themselves (ads.ts) ----------
marketAds.forEach(ad => marketLooks.add(ad.g));
restaurantAds.forEach(ad => restaurantLooks.add(ad.g));

// ---------- Chef's specials: menu tags over the kitchen line ----------
restaurantLooks.add(rail);

export const BELTS = [0xF4F4F0, 0xF7D038, 0xF08A24, 0x3FA34D, 0x2F6FD0, 0x7E4CC2, 0x7A4A2A, 0x1E1E1E];

// ---------- keeping them in step ----------
let synced    = false;
let priceKey  = '';
let belt      = -1;
let hat       = 0;
let fillets   = 0;
let crew      = 0;
const groupOf = (ad: Ad) => ad.g;

const fresh: Object3D[] = [];

function showFirst(items: Object3D[], count: number, quiet: boolean)
{
    items.forEach((object, i) =>
    {
        const want = i < count;

        if (want && !object.visible && !quiet)
        {
            popIn(object);
            fresh.push(object);
        }

        object.visible = want;
    });
}

// Brings every upgrade's look up to date. The first call (just after loading) sets them without any pop-ins.
export function updLooks(dt: number)
{
    const quiet = !synced;
    synced = true;
    const key = `${C1.price}|${mods.fillets}`;

    if (key !== priceKey)
    {
        priceKey = key;
        drawPrice(C1.price, mods.fillets);
    }

    if (mods.fillets > fillets && !quiet)
    {
        fresh.push(priceBoard.mesh);
    }

    fillets = mods.fillets;
    showFirst(marketAds.map(groupOf), mods.marketing, quiet);
    showFirst(restaurantAds.map(groupOf), mods.promo, quiet);
    showFirst(tags, mods.specials, quiet);
    showFirst(sacks, mods.fertilizer, quiet);

    addWear();

    crew = mods.crew;

    if (fresh.length)
    {
        spotlight(fresh.splice(0));
    }

    updCellarLooks();
    updAds(dt);

    function addWear()
    {
        if (mods.specials > 0 && !rail.visible)
        {
            rail.visible = true;

            if (!quiet)
            {
                popIn(rail);
            }
        }

        // the restaurant's carry on in stage 3, up above the ring
        restaurantLooks.visible = stage.n >= 2;
        // The headband is the market's crew training: it comes off when the restaurant opens.
        const wear = stage.n === 1 ? mods.training : 0;

        if (wear !== belt)
        {
            belt = wear;
            player.g.headband(belt ? BELTS[Math.min(belt, BELTS.length) - 1] : null);

            if (belt && !quiet)
            {
                popIn(player.g.band!);
                fresh.push(player.g);
            }
        }

        // toques grow up to their new height rather than jumping
        hat = quiet ? mods.crew : Math.min(mods.crew, hat + dt * 2);

        for (const cook of [...chefs, ...cooks])
        {
            cook.g.toque({ level: hat });
        }

        if (mods.crew > crew && !quiet)
        {
            fresh.push(...[...chefs, ...cooks].map(point => point.g));
        }
    }
}
