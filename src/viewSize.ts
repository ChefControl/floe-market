export const viewSize = { w: window.innerWidth, h: window.innerHeight };

const measure = () =>
{
    viewSize.w = window.innerWidth;
    viewSize.h = window.innerHeight;
};

window.addEventListener('resize', measure);

window.visualViewport?.addEventListener('resize', measure);
