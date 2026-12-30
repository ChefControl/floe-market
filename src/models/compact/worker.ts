import { type Level, Packer } from './packer';

export interface Order { id: number; bitmap: ImageBitmap }
export interface Answer { id: number; levels: Level[] }

// More than these would take too much memory at once.
const MOST_WAITING = 48;

const packer                                            = new Packer(new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false })!);
const waiting: { id: number; collect: () => Level[] }[] = [];
let rest: ReturnType<typeof setTimeout> | undefined;

self.addEventListener('message', ({ data }: MessageEvent<Order>) =>
{
    begin(data);

    if (waiting.length > MOST_WAITING)
    {
        answerFirst();
    }

    clearTimeout(rest);
    rest = setTimeout(answerAll);
});

function begin({ id, bitmap }: Order)
{
    waiting.push({ id, collect: packer.start(bitmap, bitmap.width, bitmap.height) });
    bitmap.close();
}

function answerAll()
{
    while (waiting.length)
    {
        answerFirst();
    }
}

function answerFirst()
{
    const { id, collect } = waiting.shift()!;
    const answer: Answer  = { id, levels: collect() };
    self.postMessage(answer, { transfer: answer.levels.map(({ data }) => data.buffer) });
}
