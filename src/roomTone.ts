import { audioContext, buses, onBroken, panOf, prefs, rnd } from './audio';
import { BAR, onGuestPull, ROW, SPINS } from './casinoSalon';
import { harborK } from './music';
import { player } from './player';
import { aboard, casinoBoat, SHIP } from './layout';
import { FY, type XZ } from './util';
import diningUrl from './sounds/dining.mp3';
import barUrl from './sounds/bar.mp3';
import slotsUrl from './sounds/slots.mp3';

type Room = 'dining' | 'bar';

const ROOMS: Record<Room, { url: string; v: number; lp: number }> = {
    dining: { url: diningUrl, v: 0.08, lp: 420 },
    bar:    { url: barUrl, v: 0.25, lp: 6000 },
};

export const roomTones: Partial<Record<Room, { g: GainNode; pan: StereoPannerNode; src: AudioBufferSourceNode }>> = {};

let slots: AudioBuffer | null = null;
const SLOTS_V                 = 0.15;
const FADE                    = 0.15;
let loading                   = false;

export function loopable(buf: AudioBuffer)
{
    const { length, sampleRate: rate, numberOfChannels: channels } = buf;
    let count                                                      = length;

    while (count > 1 && (count / rate) * rate !== count)
    {
        count--;
    }

    if (count === length)
    {
        return buf;
    }

    const cut = audioContext()!.createBuffer(channels, count, rate);

    for (let column = 0; column < channels; column++)
    {
        cut.getChannelData(column).set(buf.getChannelData(column).subarray(0, count));
    }

    return cut;
}

function play(name: Room, buf: AudioBuffer)
{
    const audio = audioContext()!;
    const src   = audio.createBufferSource();
    const lp    = audio.createBiquadFilter();
    const gain2 = audio.createGain();
    const pan   = audio.createStereoPanner();
    src.buffer = buf;
    src.loop = true;
    lp.type = 'lowpass';
    lp.frequency.value = ROOMS[name].lp;
    gain2.gain.value = 0;
    src.connect(lp);
    lp.connect(gain2);
    gain2.connect(pan);
    pan.connect(buses.amb);
    // each starts somewhere in its loop, so a visit doesn't always open on the same laugh
    src.start(0, rnd() * buf.duration);
    roomTones[name] = { g: gain2, pan, src };
}

function load()
{
    loading = true;

    for (const [name, radius] of Object.entries(ROOMS) as [Room, typeof ROOMS[Room]][])
    {
        fetch(radius.url).then(res => res.arrayBuffer()).then(second => audioContext()!.decodeAudioData(second)).then(buf => play(name, loopable(buf)))
            .catch(() =>
            {
                // offline, or no such file: the yacht without its room tone
            });
    }

    fetch(slotsUrl).then(res => res.arrayBuffer()).then(second => audioContext()!.decodeAudioData(second)).then(buf =>
    {
        slots = buf;
    })
        .catch(() =>
        {
            // the guests' machines spin without it
        });
}

onBroken(bus =>
{
    if (bus !== 'amb')
    {
        return;
    }

    for (const [name, radius] of Object.entries(roomTones) as [Room, NonNullable<typeof roomTones[Room]>][])
    {
        radius.src.stop();
        radius.pan.disconnect();
        play(name, radius.src.buffer!);
    }
});

const closeness = (distance: number) =>
{
    const factor = Math.max(0, Math.min(1, (5 - distance) / 4));

    return factor * factor * (3 - 2 * factor);
};

function nearest(point: XZ, first: XZ, second: XZ): XZ
{
    const dx   = second.x - first.x;
    const dz   = second.z - first.z;
    const len2 = dx * dx + dz * dz;
    const time = len2 ? Math.max(0, Math.min(1, ((point.x - first.x) * dx + (point.z - first.z) * dz) / len2)) : 0;

    return { x: first.x + time * dx, z: first.z + time * dz };
}

const dist = (point: XZ, second: XZ) => Math.hypot(point.x - second.x, point.z - second.z);

const COUNTER = [{ x: SHIP.x + BAR.x, z: SHIP.z + BAR.z0 }, { x: SHIP.x + BAR.x, z: SHIP.z + BAR.z1 }] as const;

const upstairs = (point: { x: number; y: number; z: number }) => aboard(point) && point.y > FY + 1.0;

function set(name: Room, factor: number, from?: XZ)
{
    const radius = roomTones[name];

    if (!radius)
    {
        return;
    }

    const context = audioContext();
    radius.g.gain.setTargetAtTime(ROOMS[name].v * factor, context!.currentTime, 0.4);

    if (from)
    {
        radius.pan.pan.setTargetAtTime(panOf(from), context!.currentTime, 0.2);
    }
}

export function updRoomTone()
{
    if (!audioContext() || !casinoBoat.open || prefs.mute.amb)
    {
        return;
    }

    if (!loading && harborK() > 0)
    {
        load();
    }

    const point = player.g.position;
    set('dining', aboard(point) ? 1 : 0);
    const bar = nearest(point, ...COUNTER);
    set('bar', upstairs(point) ? closeness(dist(point, bar)) : 0, bar);
}

function spin(machine: number, factor: number)
{
    const context = audioContext();

    if (!context || !slots || prefs.mute.amb)
    {
        return;
    }

    const point  = player.g.position;
    const at     = { x: SHIP.x + ROW.x, z: SHIP.z + ROW.zs[machine] };
    const value2 = upstairs(point) ? SLOTS_V * closeness(dist(point, at)) : 0;

    if (value2 <= 0)
    {
        return;
    }

    const activeAudio = context;
    applyAudio();

    function applyAudio()
    {
        const { at: from, len } = SPINS[factor];
        const currentTime2      = activeAudio.currentTime;
        const src               = activeAudio.createBufferSource();
        const lp                = activeAudio.createBiquadFilter();
        const gain2             = activeAudio.createGain();
        const pan               = activeAudio.createStereoPanner();
        src.buffer = slots;
        lp.type = 'lowpass';
        lp.frequency.value = 6000;
        gain2.gain.setValueAtTime(value2, currentTime2);
        gain2.gain.setTargetAtTime(0, currentTime2 + len, FADE / 3);
        pan.pan.value = panOf(at);
        src.connect(lp);
        lp.connect(gain2);
        gain2.connect(pan);
        pan.connect(buses.amb);
        src.start(currentTime2, from, len + FADE);
        src.onended = () => pan.disconnect();
    }
}

onGuestPull.push(spin);
