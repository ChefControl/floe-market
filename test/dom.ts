import indexHtml from '../index.html?raw';

const body = indexHtml
    .slice(indexHtml.indexOf('<body>') + '<body>'.length, indexHtml.indexOf('</body>'))
    .replace(/<script[\s\S]*?<\/script>/g, '');

type Listening = [EventTarget, string, EventListenerOrEventListenerObject, boolean | EventListenerOptions | undefined];
const listening: Listening[] = [];

// (each wrapped as itself: vitest's window is Node's global, its addEventListener jsdom's window's, bound)
for (const target of [window, document] as EventTarget[])
{
    const listen = target.addEventListener.bind(target);

    target.addEventListener = (type: string, fn: EventListenerOrEventListenerObject | null, opts?: boolean | AddEventListenerOptions) =>
    {
        if (fn)
        {
            listening.push([target, type, fn, opts]);
        }

        listen(type, fn, opts);
    };
}

export function resetDom()
{
    for (const [target, type, fn, opts] of listening.splice(0))
    {
        target.removeEventListener(type, fn, opts);
    }

    document.body.innerHTML = body;
}
