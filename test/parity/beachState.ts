const shown = (id: string) =>
{
    const element = document.getElementById(id);

    return element && !element.hidden && element.textContent;
};

// The rally and what the regular says about it, the crying at her house, and the season they're in.
export async function beachReader()
{
    const { beach }                        = await import('../../src/layout');
    const { rally, beachCam, beachScene }  = await import('../../src/beach');
    const { rainSongK }                    = await import('../../src/rain');
    const { season }                       = await import('../../src/season');
    const { simulation: { home, player } } = await import('../../src/simulation');

    return {
        now: () =>
        {
            const sands = beachScene();

            return {
                rally:  [rally.state, rally.n, rally.T, rally.t, beach.best],
                court:  sands && [sands.fair.visible, sands.yours.visible, sands.says.text, sands.ball.position.toArray(), sands.him.arms[0].rotation.x],
                camera: beachCam.k,
                cards:  [shown('matkot'), shown('rain'), shown('season'), shown('toast')],
                house:  [home.isCrying, rainSongK()],
                season: [season.i, season.from, season.t, season.k],
                holds:  [[...player.holds], player.h],
            };
        },
    };
}
