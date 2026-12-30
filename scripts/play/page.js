// Runs inside the game's page. It only looks: what the game holds, and a way to walk somewhere. Nothing here changes the game.
(() =>
{
    const STEP  = 0.25;
    const SLACK = 1e-6;
    const ROUND = 100;
    const MOST  = 60_000;

    // A bare '/src/…' can load a second copy of the game, so it's asked for by the address the page itself used.
    function load(name)
    {
        const used = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname === `/src/${name}`);

        return import(used?.name ?? `/src/${name}`);
    }

    const round = value => Math.round(value * ROUND) / ROUND;

    function goodsIn({ landed, inbound })
    {
        const counts = {};

        for (const { cargo: { kind } } of [...landed, ...inbound])
        {
            counts[kind] = (counts[kind] ?? 0) + 1;
        }

        return counts;
    }

    async function state()
    {
        const { simulation: game } = await load('simulation.ts');
        const { player, places }   = game;
        const { fight }            = game.cellar;
        const { inCustomersHands } = await load('ecs/marketSave.ts');
        const { countPrints }      = await load('ground/treads.ts');
        const { whereabouts }      = await load('swarm.ts');

        return {
            stage:         places.stage.n, down:          places.level.down, money:         game.wallet.money, inFlight:      game.wallet.inFlight, seconds:       round(game.clock.time),
            player:        { x: round(player.x), y: round(player.y), z: round(player.z), held: [...player.holds] },
            arms:          goodsIn(game.hands.arms), stores:        allGoods(game.stores), tills:         cashOf(game.tills), withCustomers: inCustomersHands(game.trade.counters.counter),
            reviews:       game.reviews.length, owned:         ownedUpgrades(game.upgrades),
            fight:         { beaten: fight.beaten, phase: fight.bout.phase, t: round(fight.bout.t), win: fight.bout.win, rush: fight.rush && { boss: fight.rush.boss, turned: fight.rush.turned, done: fight.rush.done, win: fight.rush.win } },
            fans:          countFans(whereabouts()),
            prints:        countPrints(), showing:       panelsShowing(), errors:        window.floeErrors ?? ['not recording'],
        };
    }

    function countFans(fans)
    {
        let leaving = 0;

        for (const { out } of fans)
        {
            leaving += out ? 1 : 0;
        }

        return { all: fans.length, leaving };
    }

    function ownedUpgrades(upgrades)
    {
        const ids = [];

        for (const { id, done } of upgrades.all)
        {
            if (done)
            {
                ids.push(id);
            }
        }

        return ids;
    }

    function allGoods(stores)
    {
        const counts = {};

        for (const [name, stock] of Object.entries(stores))
        {
            if (stock?.landed)
            {
                counts[name] = stock.landed.length + stock.inbound.length;
            }
        }

        return counts;
    }

    function cashOf(tills)
    {
        const cash = {};

        for (const [name, till] of Object.entries(tills))
        {
            let sum = 0;

            for (const { cargo: { value } } of [...till.cash.landed, ...till.cash.inbound])
            {
                sum += value ?? 0;
            }

            cash[name] = sum;
        }

        return cash;
    }

    const isSeen = element => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && element.getBoundingClientRect().width > 0;

    function panelsShowing()
    {
        const names = [];

        for (const element of document.querySelectorAll('.k-panel, [role=dialog], [role=alertdialog], section, #settings, #coach, #err, #fightBanner, #finish.on'))
        {
            if (element.id && isSeen(element))
            {
                names.push(element.id);
            }
        }

        return names;
    }

    async function placeAt(file, name)
    {
        const spot = name.split('.').reduce((from, part) => from[part], await load(file));

        return { x: spot.x, z: spot.z };
    }

    async function tileAt(id)
    {
        const { UPGRADES } = await load('ecs/upgradePlan.ts');
        const tile         = UPGRADES.find(upgrade => upgrade.id === id);

        if (!tile)
        {
            throw new Error(`No upgrade tile called ${id}`);
        }

        return { x: tile.x, z: tile.z };
    }

    // Which way each arrow key moves the player, so the keys can be picked for a direction.
    async function keyDirections()
    {
        const { OFF } = await load('render.ts');
        const length  = Math.hypot(OFF.x, OFF.z);
        const up      = { x: -OFF.x / length, z: -OFF.z / length };

        return { up, right: { x: -up.z, z: up.x } };
    }

    // Asks the game's own floor plan and furniture whether somebody could stand there.
    async function standable()
    {
        const [{ simulation: game }, plan, things] = await Promise.all([load('simulation.ts'), load('ecs/floorPlan.ts'), load('ecs/obstacles.ts')]);
        const floors                               = plan.walkable(game.places);

        return spot =>
        {
            const point = { ...spot };
            plan.keepOnFloor(point, floors);

            if (game.places.level.down)
            {
                things.keepClearBelow(point, game.obstacles.cellar, floors);
            }
            else
            {
                things.keepClear(point, game.obstacles, game.places);
            }

            return Math.hypot(point.x - spot.x, point.z - spot.z) < SLACK;
        };
    }

    const keyOf  = ({ i, j }) => `${i},${j}`;
    const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

    // The shortest way there on a fine grid, and how far its end is from where they wanted to be.
    async function route(to)
    {
        const [{ simulation: { player } }, canStand] = await Promise.all([load('simulation.ts'), standable()]);
        const from                                   = { x: player.x, z: player.z };
        const spotOf                                 = ({ i, j }) => ({ x: from.x + i * STEP, z: from.z + j * STEP });
        const away                                   = cell => Math.hypot(spotOf(cell).x - to.x, spotOf(cell).z - to.z);
        const first                                  = { i: 0, j: 0, walked: 0, back: null };
        const reached                                = new Map([[keyOf(first), first]]);
        const open                                   = [first];
        let best                                     = first;

        while (open.length && reached.size < MOST && away(best) > STEP)
        {
            const cell = takeNearest(open, away);

            if (away(cell) < away(best))
            {
                best = cell;
            }

            for (const next of neighbours(cell))
            {
                if ((reached.get(keyOf(next))?.walked ?? Infinity) > next.walked + SLACK && canStand(spotOf(next)))
                {
                    reached.set(keyOf(next), next);
                    open.push(next);
                }
            }
        }

        return { off: round(away(best)), spots: [...corners(best, spotOf), ...(canStand(to) ? [to] : [])] };
    }

    function takeNearest(open, away)
    {
        let at    = 0;
        let least = Infinity;

        for (let i = 0; i < open.length; i++)
        {
            const guess = open[i].walked + away(open[i]);

            if (guess < least)
            {
                least = guess;
                at    = i;
            }
        }

        return open.splice(at, 1)[0];
    }

    function neighbours(cell)
    {
        const cells = [];

        for (const [i, j] of around)
        {
            cells.push({ i: cell.i + i, j: cell.j + j, walked: cell.walked + Math.hypot(i, j) * STEP, back: cell });
        }

        return cells;
    }

    function corners(last, spotOf)
    {
        const spots = [];

        for (let cell = last; cell.back; cell = cell.back)
        {
            spots.unshift(spotOf(cell));
        }

        return spots;
    }

    // Where to click: by selector, or a button by its words. It says why when the player couldn't click it.
    function target(asked)
    {
        const element = findElement(asked);

        if (!element)
        {
            return { problem: `nothing on screen matches ${asked}` };
        }

        element.scrollIntoView({ block: 'nearest' });
        const box = element.getBoundingClientRect();
        const x   = box.x + box.width / 2;
        const y   = box.y + box.height / 2;
        const top = document.elementFromPoint(x, y);

        if (element.disabled)
        {
            return { problem: `${asked} is disabled` };
        }

        if (!top || !(element.contains(top) || top.contains(element)))
        {
            return { problem: `${asked} is covered by ${top?.id || top?.className || 'nothing'}` };
        }

        return { x, y, words: element.textContent.trim() };
    }

    function findElement(asked)
    {
        if (/^[#.[]/.test(asked))
        {
            return [...document.querySelectorAll(asked)].find(isSeen);
        }

        return [...document.querySelectorAll('button, a, [role=button], [role=tab]')].find(element => isSeen(element) && element.textContent.toLowerCase().includes(asked.toLowerCase()));
    }

    function words(selector)
    {
        const element = document.querySelector(selector);

        return element && isSeen(element) ? element.innerText.trim() : null;
    }

    window.floe = { load, state, placeAt, tileAt, keyDirections, route, target, words };
})();
