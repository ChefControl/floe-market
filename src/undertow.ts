import { updBand } from './band';
import { CY, parts } from './cellar';
import { updCrowd } from './crowd';
import { updClub } from './club';
import { updDoorway } from './doorway';
import { type Booth, BOOTH_PADS, BOOTHS, GUARDS } from './ecs/cellarPlan';
import { chatter } from './chatter';
import { decal, drawPad } from './decals';
import { eddieSays, updEddie } from './eddie';
import { family, settle } from './family';
import { guards } from './guards';
import { found, inUndertow, level, VIP } from './layout';
import { harrySays, updLoans } from './loanDesk';
import { meetTalking, met, updMeet } from './meet';
import { tommySays, updMonte } from './monteTable';
import { player } from './player';
import { bubble, onlyVendor } from './speech';
import { d2xz } from './util';

export const GUARD_LINES = ["Mr. Eddie'll see you now.", "Hands where I can see 'em.", "Easy, pal. Nobody's in a hurry in here."];

export const LINES: Record<Booth, string[]> = {
    eddie: [
        'Slick Eddie. I fix things. Boss fights, mostly.',
        'Small fix, small risk. Big fix… well.',
        'Everybody owes Eddie. You will too.',
    ],
    harry: [
        "Hammerhead Harry. Samehada's uncle, God help me.",
        'Short of chips? I lend. Friendly terms.',
        'No hurry. I just take my cut.',
    ],
    tommy: [
        'Three-Card Tommy. Nobody ever follows the lady.',
        'Find the queen, I pay half again.',
        "Honest game. The trick's in my hands.",
    ],
};

const ICONS: Record<Booth, string> = { eddie: '🤝', harry: '💰', tommy: '🃏' };

const WATCH = 4.5;

const booths = (Object.keys(BOOTHS) as Booth[]).map(booth =>
{
    const pad  = BOOTH_PADS[booth];
    const mark = decal(1.2, (context, width, height) => drawPad({ context, width, height, icon: ICONS[booth] }));
    mark.mesh.position.set(pad.x, CY + 0.035, pad.z);
    parts.den.add(mark.mesh);

    const point = BOOTHS[booth];
    const host  = family[booth];
    const talk  = bubble(parts.den, 2.3);
    host.position.set(point.x, CY, point.z);
    host.rotation.y = point.face;

    if (booth === 'eddie')
    {
        host.sit(0.51);
    }

    if (booth === 'tommy')
    {
        host.sit(0.5);
    }

    settle({ hood: host });
    parts.den.add(host);
    const voice = chatter();

    return { k: booth, pad, host, talk, voice, near: false, next: 0, say(text: string)
    {
        talk.say(text);
        voice.say(text);
    } };
});

guards.forEach((hood, i) =>
{
    hood.position.set(GUARDS[i].x, CY, GUARDS[i].z);
    hood.rotation.y = GUARDS[i].face;
    settle({ hood });
    parts.den.add(hood);
});
const guardTalk  = bubble(parts.den, 2.3);
const guardVoice = chatter();
let inVip        = false;
let guardNext    = 0;

// What each is saying now ('' while he's quiet), for tests.
export const undertowSays = (booth: Booth) => booths.find(second => second.k === booth)!.talk.text;

export const guardSays = () => guardTalk.text;
tommySays(text => booths.find(booth => booth.k === 'tommy')!.say(text));
eddieSays(text => booths.find(booth => booth.k === 'eddie')!.say(text));
harrySays(text => booths.find(booth => booth.k === 'harry')!.say(text));

const inDen = inUndertow;

const TALK_Y: Record<Booth, number>        = { eddie: 0.95, harry: 0.72, tommy: 2.15 };
const FACE: Partial<Record<Booth, number>> = { eddie: 1.35, harry: 1.15 };
// Each host's controls, open while the player's sat at his table.
const PANELS: Record<Booth, HTMLElement> = { eddie: document.getElementById('eddie')!, harry: document.getElementById('loans')!, tommy: document.getElementById('monte')! };

export function updUndertow({ dt, held = false }: { dt: number; held?: boolean })
{
    updDoorway(dt);

    if (!held)
    {
        updMonte(dt);
        updEddie(dt);
        updLoans(dt);
    }

    updClub(dt);

    if (!found.den)
    {
        return;
    }

    updMeet(dt);
    updBand(dt);
    updCrowd(dt);
    const point = player.g.position;
    const here  = level.down && inDen(point);
    // (sat at a host's table, his controls open, his bubble's the only one up: speech.ts)
    advanceBooth();

    const vip = level.down && point.x > VIP.x0 && point.x < VIP.x1 && point.z > VIP.z0 && point.z < VIP.z1;

    placeGuardTalk();

    function advanceBooth()
    {
        onlyVendor('family', booths.find(booth => !PANELS[booth.k].hidden)?.talk ?? null);

        for (const booth of booths)
        {
            const on = level.down && d2xz(point, booth.pad) < booth.pad.r * booth.pad.r;

            if (on && !booth.near && !held && met(booth.k))
            {
                booth.say(LINES[booth.k][booth.next++ % LINES[booth.k].length]);
            }

            booth.near = on;

            if (booth.talk.upd(dt))
            {
                const { x, y, z } = booth.host.position;
                const face        = FACE[booth.k];
                booth.talk.place({ x, y: y + TALK_Y[booth.k], z, faceY: face === undefined ? undefined : y + face });
            }

            if (booth.voice.upd(dt))
            {
                booth.host.syllable();
            }

            booth.host.talking = booth.voice.talking || meetTalking(booth.k);
            booth.host.watch = here && d2xz(point, booth.host.position) < WATCH * WATCH ? point : null;
            booth.host.update(dt);
        }
    }

    function placeGuardTalk()
    {
        if (vip && !inVip)
        {
            const line = GUARD_LINES[guardNext++ % GUARD_LINES.length];
            guardTalk.say(line);
            guardVoice.say(line);
        }

        inVip = vip;

        if (guardTalk.upd(dt))
        {
            guardTalk.place({ x: guards[0].position.x, y: guards[0].position.y + 2.2, z: guards[0].position.z });
        }

        if (guardVoice.upd(dt))
        {
            guards[0].syllable();
        }

        guards[0].talking = guardVoice.talking;

        for (const guard of guards)
        {
            guard.watch = vip ? point : null;
            guard.update(dt);
        }
    }
}
