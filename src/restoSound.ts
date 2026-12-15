import { audioContext, buses, noise, prefs, rnd, tone } from './audio';
import { CY } from './cellar';
import { level, LOO, RESTO, WING } from './layout';
import { player } from './player';
import { loopable } from './roomTone';
import diningUrl from './sounds/dining.mp3';

const DINERS = 0.11;
const  DRIP  = { x: -1.6, y: CY + 0.1, z: 10.9 };
const  CREAK = { x: 6.2, y: CY + 0.2, z: 14.2 };
const inside = (point: { x: number; z: number }) =>
    [RESTO, WING, LOO].some(radius => point.x > radius.x0 - 0.2 && point.x < radius.x1 + 0.2 && point.z > radius.z0 - 0.2 && point.z < radius.z1 + 0.2);

let diners: { g: GainNode; src: AudioBufferSourceNode } | null = null;
let  loading                                                   = false;
let  dripT                                                     = 1;
let  creakT                                                    = 5;

function load()
{
    loading = true;
    fetch(diningUrl).then(response => response.arrayBuffer()).then(second => audioContext()!.decodeAudioData(second)).then(buf =>
    {
        const audio  = audioContext()!;
        const  src   = audio.createBufferSource();
        const  lp    = audio.createBiquadFilter();
        const  gain2 = audio.createGain();
        src.buffer = loopable(buf);
        src.loop = true;
        lp.type = 'lowpass';
        lp.frequency.value = 2400;
        gain2.gain.value = 0;
        src.connect(lp);
        lp.connect(gain2);
        gain2.connect(buses.amb);
        src.start(0, rnd() * buf.duration);
        diners = { g: gain2, src };
    }).catch(() =>
    {
        // offline: a quiet restaurant
    });
}

export function updRestoSound({ dt, open, busy }: { dt: number; open: boolean; busy: number })
{
    const context = audioContext();

    if (!context || prefs.mute.amb)
    {
        return;
    }

    const here = level.down && inside(player.g.position);

    if (here && !loading)
    {
        load();
    }

    diners?.g.gain.setTargetAtTime(here && open ? DINERS * (0.35 + 0.65 * busy) : 0, context.currentTime, 0.6);

    if (!here || open)
    {
        return;
    }

    // shut: a drip, slow and uneven; and the boards, once in a while
    if ((dripT -= dt) <= 0)
    {
        dripT = 1.4 + rnd() * 2.6;
        tone({ f: 1500 + rnd() * 300, f2: 650, a: 0.005, d: 0.08, v: 0.05, at: DRIP });
        tone({ t: 0.05, f: 900, f2: 500, a: 0.005, d: 0.06, v: 0.02, at: DRIP });
    }

    if ((creakT -= dt) <= 0)
    {
        creakT = 7 + rnd() * 9;
        noise({ f: 340, f2: 240, q: 7, a: 0.12, d: 0.55, v: 0.035, at: CREAK });
        tone({ f: 95, f2: 72, a: 0.1, d: 0.5, v: 0.025, at: CREAK, vib: [11, 6] });
    }
}
