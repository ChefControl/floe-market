export const FREE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), a[href], #korki .memo, #kitShow';

const SURFACES = '#game, #wayLook, #showPlay, #drawCanvas';

const CONTROLS = 'button, a, input, textarea, select, label';

const el = (eventTarget: EventTarget | null) =>
{
    const chooseEl = () =>
    {
        if (eventTarget instanceof Element)
        {
            return eventTarget;
        }

        if (eventTarget instanceof Node)
        {
            return eventTarget.parentElement;
        }

        return null;
    };

    return (chooseEl());
};

const free = (eventTarget: EventTarget | null) => !!el(eventTarget)?.closest(FREE);

document.addEventListener('contextmenu', event =>
{
    if (!free(event.target))
    {
        event.preventDefault();
    }
});
document.addEventListener('selectstart', event =>
{
    if (!free(event.target))
    {
        event.preventDefault();
    }
});

document.addEventListener('touchstart', event =>
{
    const element = el(event.target);

    if (element?.closest(SURFACES) && !element.closest(CONTROLS))
    {
        event.preventDefault();
    }
}, { passive: false });
// and should a selection start anyway, it's let go at once, so no menu has anything to show
document.addEventListener('selectionchange', () =>
{
    const selection = document.getSelection();

    if (!selection || selection.isCollapsed || free(selection.anchorNode) || free(document.activeElement))
    {
        return;
    }

    selection.removeAllRanges();
});
