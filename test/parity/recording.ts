import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const FOLDER      = `${process.cwd()}/test/parity/recordings`;
const HASH_LENGTH = 8;
const PRECISION   = 1_000_000;

export const recordingNow = process.env.PARITY_RECORD === '1';

interface Recording {
    ticks:   number;
    hashes:  string;
    details: Record<string, unknown>;
}

interface Spacing {
    // Ticks from one hash to the next. Each hash covers every tick before it.
    hashEvery:   number;
    detailEvery: number;
}

export class Recorder
{
    private ticks                            = 0;
    private chain                            = '';
    private hashes                           = '';
    private details: Record<string, unknown> = {};
    private spacing: Spacing;

    constructor(spacing: Spacing)
    {
        this.spacing = spacing;
    }

    add(state: unknown)
    {
        const text = JSON.stringify(state, rounded);
        this.chain = createHash('sha256').update(this.chain + text).digest('hex');
        this.ticks++;

        if (this.ticks % this.spacing.hashEvery === 0)
        {
            this.hashes += this.chain.slice(0, HASH_LENGTH);
        }

        if (this.ticks % this.spacing.detailEvery === 0)
        {
            this.details[this.ticks] = JSON.parse(text);
        }
    }

    recording(): Recording
    {
        return { ticks: this.ticks, hashes: this.hashes, details: this.details };
    }

    // Nothing when they match. Otherwise when they part, and the next detailed state of each, for a readable diff.
    differenceFrom(recorded: Recording)
    {
        const hash = firstDifferentHash(this.hashes, recorded.hashes);

        if (hash < 0 && this.ticks === recorded.ticks)
        {
            return null;
        }

        const { hashEvery, detailEvery } = this.spacing;
        const noLaterThanTick            = (hash + 1) * hashEvery;
        const detailTick                 = Math.ceil(noLaterThanTick / detailEvery) * detailEvery;

        return {
            noLaterThanTick, ticks: [this.ticks, recorded.ticks], detailTick, now: this.details[detailTick], recorded: recorded.details[detailTick],
        };
    }
}

// Computers disagree about the last digits of a sine or an angle.
export function rounded(_: string, value: unknown)
{
    return typeof value === 'number' ? Math.round(value * PRECISION) / PRECISION : value;
}

function firstDifferentHash(hashes: string, recorded: string)
{
    for (let i = 0; i < Math.max(hashes.length, recorded.length); i += HASH_LENGTH)
    {
        if (hashes.slice(i, i + HASH_LENGTH) !== recorded.slice(i, i + HASH_LENGTH))
        {
            return i / HASH_LENGTH;
        }
    }

    return -1;
}

export function writeRecording(name: string, recording: Recording)
{
    writeFileSync(fileOf(name), JSON.stringify(recording) + '\n');
}

export function readRecording(name: string)
{
    return JSON.parse(readFileSync(fileOf(name), 'utf8')) as Recording;
}

function fileOf(name: string)
{
    return `${FOLDER}/${name.replace(/ /g, '-')}.json`;
}
