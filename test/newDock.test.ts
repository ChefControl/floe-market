import { Group } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function withAddress(address: string)
{
    vi.resetModules();
    history.replaceState(null, '', address);

    return { ...await import('../src/flags'), ...await import('../src/oldLooks') };
}

function lookIn(parent: Group)
{
    const old = new Group();
    parent.add(old);

    return { parent, old: [old] };
}

function clean()
{
    localStorage.clear();
    history.replaceState(null, '', '/');
}

describe('the new dock (oldLooks.ts)', () =>
{
    beforeEach(clean);
    afterEach(clean);

    it('is off until the address asks for it, and then stays as it was last set', async () =>
    {
        expect((await withAddress('/')).newDockOn()).toBe(false);
        expect((await withAddress('/?dock=new')).newDockOn()).toBe(true);
        expect((await withAddress('/')).newDockOn()).toBe(true);
        expect((await withAddress('/?dock=old')).newDockOn()).toBe(false);
        expect((await withAddress('/')).newDockOn()).toBe(false);
    });

    it('leaves the old looks alone while off', async () =>
    {
        const { oldLook, replaceLooks } = await withAddress('/');
        const parent                    = new Group();
        const taker                     = vi.fn();
        oldLook('bollard', lookIn(parent));
        replaceLooks('bollard', taker);
        expect(taker).not.toHaveBeenCalled();
        expect(parent.children).toHaveLength(1);
    });

    it('takes the place of what was drawn before it loaded, and of what is drawn after', async () =>
    {
        const { oldLook, replaceLooks } = await withAddress('/?dock=new');
        const [before, after]           = [new Group(), new Group()];
        const taker                     = vi.fn();
        oldLook('sled', lookIn(before));
        replaceLooks('sled', taker);
        oldLook('sled', lookIn(after));
        expect(taker).toHaveBeenCalledTimes(2);
        expect(before.children).toHaveLength(0);
        expect(after.children).toHaveLength(0);
    });

    it('keeps the old looks when the models are missing', async () =>
    {
        const { keepOldLooks, oldLook, replaceLooks } = await withAddress('/?dock=new');
        const [before, after]                         = [new Group(), new Group()];
        const taker                                   = vi.fn();
        oldLook('sled', lookIn(before));
        keepOldLooks();
        oldLook('sled', lookIn(after));
        replaceLooks('sled', taker);
        expect(taker).not.toHaveBeenCalled();
        expect(before.children).toHaveLength(1);
        expect(after.children).toHaveLength(1);
    });
});
