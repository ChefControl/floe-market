import { emojiRange } from './fonts.json';

const FACES = ['600 16px "Baloo 2"', '800 16px "Baloo 2"', '800 16px "Shippori Mincho B1"'];

export const WAIT = 4000;

export async function loadFonts()
{
    if (typeof FontFace === 'undefined' || !document.fonts)
    {
        return;
    }

    const emoji = new FontFace('Floe Emoji', `url("${new URL('fonts/emoji.woff2', document.baseURI)}") format("woff2")`,
        { unicodeRange: emojiRange });
    document.fonts.add(emoji);
    await Promise.race([
        Promise.allSettled([emoji.load(), ...FACES.map(label => document.fonts.load(label))]),
        new Promise(callback => setTimeout(callback, WAIT)),
    ]);

    // (one that didn't come in time is left out, so the emoji don't change halfway through: the browser's own stay)
    if (emoji.status !== 'loaded')
    {
        document.fonts.delete(emoji);
    }
}
