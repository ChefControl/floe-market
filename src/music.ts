import { audioContext, duck, key, onAudio, onTick, prefs } from './audio';
import { korkiK } from './korki';
import { eighth as korkiEighth, KORKI_STEPS, KORKI_TUNE, korkiLevel, playKorki } from './korkiTune';
import { eighth as loungeEighth, LOUNGE, LOUNGE_STEPS, loungeLevel, loungeMix, playLounge } from './lounge';
import { club, eighth as noirEighth, NOIR, NOIR_STEPS, noirLevel, noirMix, playNoir } from './noir';
import { offerPlaying } from './offerState';
import { potFading, potPlaying } from './potMusic';
import { rainSongK } from './rain';
import { eighth as rainEighth, RAIN_STEPS, RAIN_TUNE, rainLevel, playRain } from './rainTune';
import { staging } from './stageView';
import { stageProgress } from './upgradeTiles';
import { MARKET, SCHEDULE_AWAY_THRESHOLD, UPD_KORKI_TUNE_FACTOR_THRESHOLD, UPD_LOUNGE_FACTOR_THRESHOLD, UPD_MUSIC_DEN_THRESHOLD, UPD_MUSIC_HARBOR_THRESHOLD, UPD_MUSIC_KORKI_THRESHOLD, UPD_MUSIC_RAIN_THRESHOLD, UPD_NOIR_FACTOR_THRESHOLD, UPD_RAIN_TUNE_FACTOR_THRESHOLD, cellar, market, musicThemesState, newVerse } from './musicThemes';

export { BANDS, classes, voicing, compose, MARKET_CHORDS, marketTune } from './musicThemes';
import { GLOOP, harborK, play, stepLen, verseLen, which } from './musicParts';

export { GLOOP_TUNE, harborK } from './musicParts';

let step         = 0;
let next         = 0;
let on           = false;
let playingStage = 0;
let hushed       = 0;
// The lounge band's place: the eighth it's on and when the next is due; it starts from the top each time it comes in.
let lounge = { on: false, step: 0, next: 0 };

function updLounge(factor: number, now: number)
{
    loungeLevel(Math.sin(factor * Math.PI / 2));

    if (factor < UPD_LOUNGE_FACTOR_THRESHOLD)
    {
        lounge.on = false;

        return;
    }

    if (!lounge.on || lounge.next < now - 5)
    {
        lounge = { on: true, step: 0, next: now + 0.1 };
    }

    const parts = Math.max(3, 1 + Math.floor(stageProgress() * 3));

    while (lounge.next < now + 0.2)
    {
        if (lounge.next >= now && hushed < 2)
        {
            playLounge(lounge.step, lounge.next - now, parts);
        }

        lounge.next += loungeEighth();
        lounge.step = (lounge.step + 1) % LOUNGE_STEPS;
    }
}

let statue = { on: false, step: 0, next: 0 };

function updKorkiTune(factor: number, now: number)
{
    korkiLevel(Math.sin(factor * Math.PI / 2));

    if (factor < UPD_KORKI_TUNE_FACTOR_THRESHOLD)
    {
        statue.on = false;

        return;
    }

    if (!statue.on || statue.next < now - 5)
    {
        statue = { on: true, step: 0, next: now + 0.1 };
    }

    while (statue.next < now + 0.2)
    {
        if (statue.next >= now && hushed < 2)
        {
            playKorki(statue.step, statue.next - now);
        }

        statue.next += korkiEighth();
        statue.step = (statue.step + 1) % KORKI_STEPS;
    }
}

let house = { on: false, step: 0, next: 0 };

function updRainTune(factor: number, now: number)
{
    rainLevel(Math.sin(factor * Math.PI / 2));

    if (factor < UPD_RAIN_TUNE_FACTOR_THRESHOLD)
    {
        house.on = false;

        return;
    }

    if (!house.on || house.next < now - 5)
    {
        house = { on: true, step: 0, next: now + 0.1 };
    }

    while (house.next < now + 0.2)
    {
        if (house.next >= now && hushed < 2)
        {
            playRain(house.step, house.next - now);
        }

        house.next += rainEighth();
        house.step = (house.step + 1) % RAIN_STEPS;
    }
}

let noir = { on: false, step: 0, next: 0 };

function updNoir(factor: number, muffle: number, vol: number, now: number)
{
    noirLevel(Math.sin(factor * Math.PI / 2) * vol, muffle);

    if (!noir.on)
    {
        if (factor < UPD_NOIR_FACTOR_THRESHOLD)
        {
            return;
        }

        noir = { on: true, step: 0, next: now + 0.1 };
    }

    if (noir.next < now - 5)
    {
        const skip = Math.ceil((now - noir.next) / noirEighth());
        noir.next += skip * noirEighth();
        noir.step = (noir.step + skip) % NOIR_STEPS;
    }

    while (noir.next < now + 0.2)
    {
        if (noir.next >= now && hushed < 2 && factor >= UPD_NOIR_FACTOR_THRESHOLD)
        {
            playNoir(noir.step, noir.next - now);
        }

        noir.next += noirEighth();
        noir.step = (noir.step + 1) % NOIR_STEPS;
    }
}

export const noirHeard = () =>
{
    const context = audioContext();

    if (!context || !noir.on)
    {
        return null;
    }

    // (what's coming out of the speakers now went in a little before: the output's own delay)
    const out = context.currentTime - (context.outputLatency || 0) - (context.baseLatency || 0);

    return (((noir.step - (noir.next - out) / noirEighth()) % NOIR_STEPS) + NOIR_STEPS) % NOIR_STEPS;
};

export const musicMix = () => ({ stage: musicThemesState.stageMix?.gain.value ?? 1, lounge: loungeMix(), noir: noirMix() });

export function updMusic(dt: number)
{
    if (!audioContext())
    {
        return;
    }

    const hush = staging() || offerPlaying();
    duck(hush ? 0 : 1, hush ? 1.5 : 3);
    hushed = hush ? hushed + dt : 0;
    // the game's sounds in the key of whichever music is on top (schedule crossfades them)
    const harbor = harborK();
    const den    = club.k;
    const korki  = korkiK();
    const rain   = rainSongK();

    const chooseRoot = (): number =>
    {
        if (harbor > UPD_MUSIC_HARBOR_THRESHOLD)
        {
            return LOUNGE.sounds;
        }

        if (korki > UPD_MUSIC_KORKI_THRESHOLD)
        {
            return KORKI_TUNE.sounds;
        }

        if (rain > UPD_MUSIC_RAIN_THRESHOLD)
        {
            return RAIN_TUNE.sounds;
        }

        if (den > UPD_MUSIC_DEN_THRESHOLD)
        {
            return NOIR.sounds;
        }

        if (market())
        {
            return MARKET.sounds;
        }

        if (cellar())
        {
            return GLOOP.sounds;
        }

        return musicThemesState.band.key;
    };

    key.root = chooseRoot();
    schedule();
}

function schedule()
{
    const context = audioContext();

    if (!context)
    {
        return;
    }

    if (prefs.mute.music || context.state !== 'running')
    {
        on = false;
        lounge.on = false;
        noir.on = false;
        statue.on = false;
        house.on = false;

        return;
    }

    const now    = context.currentTime;
    const harbor = harborK();
    const den    = club.k;
    const korki  = korkiK();
    const rain   = rainSongK();
    const pot    = potPlaying();
    const away   = Math.max(harbor, den, korki, rain);

    applyClub();

    function applyClub()
    {
        musicThemesState.stageMix?.gain.setTargetAtTime(pot ? 0 : Math.cos(away * Math.PI / 2), now, potFading() ? 0.5 : 0.15);
        updLounge(harbor, now);
        updKorkiTune(korki, now);
        updRainTune(rain, now);
        updNoir(den, club.muffle, club.vol, now);

        // a fresh start: the first time, after the music was off or a long stall, and in a new stage (or down the ladder)
        if (!on || next < now - 5 || playingStage !== which())
        {
            on = true;
            playingStage = which();
            step = 0;
            next = now + 0.1;
            musicThemesState.verses = 0;
            newVerse();
        }

        while (next < now + 0.2)
        {

            if (next >= now && hushed < 2 && away < SCHEDULE_AWAY_THRESHOLD && !pot)
            {
                play(step, next - now);
            }

            next += stepLen();

            if (++step === verseLen())
            {
                step = 0;
                newVerse();
            }
        }
    }
}

onAudio(() => onTick(schedule));
