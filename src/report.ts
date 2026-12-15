import { cloud, cloudEnabled, onCloud, sendReport, type Report, type Sent } from './cloud';
import { recentErrors } from './errors';
import { deviceStore } from './save';
import { celebrate } from './sendFx';
import { toast } from './ui';
import { COUNT_KEY, GAP, KEEP_DAYS, QUOTA, TEXT_MAX, UI_WAIT, WINDOW, closeReport, device, draw, drawBtn, elementById, kinds, live, newId, openReport, readQueue, reportCaptureState, row, saveNow, setKind, shotImg, shotOn, showCount, showNotice, showRow, stateOn, text, type Count, warn, win, writeQueue } from './reportCapture';

export { TEXT_MAX, SHOT_MAX, SAVE_MAX, KEEP_DAYS, QUOTA, WINDOW, GAP, QUEUE_KEY, COUNT_KEY, UI_WAIT, NEWS_KEY, NEWS_AFTER, takeShot, takeUi, openReport, updReports } from './reportCapture';

function sentCount(now = Date.now()): Count
{
    try
    {
        const count2 = JSON.parse(deviceStore.read(COUNT_KEY) ?? '') as Count;

        if (now - count2.since <= WINDOW && count2.n > 0)
        {
            return { ...count2, last: Number(count2.last) || 0 };
        }
    }
    catch
    {
        // none kept yet
    }

    return { since: now, n: 0, last: 0 };
}

let sending: Promise<unknown> = Promise.resolve();

function sendSpaced(report: Report): Promise<Sent>
{
    const go = sending.then(async () =>
    {
        const wait = sentCount().last + GAP - Date.now();

        if (wait > 0)
        {
            await new Promise(res => setTimeout(res, wait));
        }

        const how = await sendReport(report);

        if (how === 'sent')
        {
            const count2 = sentCount();
            deviceStore.write(JSON.stringify({ since: count2.since, n: count2.n + 1, last: Date.now() }), COUNT_KEY);
        }

        return how;
    });
    sending = go.catch(() =>
    {});

    return go;
}

let flushing = false;

// Sends the reports waiting on the device, oldest first, while the cloud takes them.
export async function flush()
{
    if (flushing || !cloud.user)
    {
        return;
    }

    flushing = true;

    try
    {
        for (let index = readQueue(); index.length; index = readQueue())
        {
            const report = index[0];
            const how    = await sendSpaced(report);

            if (how === 'offline')
            {
                return;
            }

            // refused: most likely it got through last time and was waiting in Firebase, so it's there already
            writeQueue(readQueue().filter(report2 => report2.id !== report.id));
        }
    }
    finally
    {
        flushing = false;
    }
}

async function send()
{
    const note = text.value.trim();

    if (!note)
    {
        const applyWarn = () =>
        {
            warn.textContent = 'Write a few words first.';
            warn.hidden = false;
            text.focus();
        };

        applyWarn();

        return;
    }

    const count2 = sentCount();

    if (count2.n >= QUOTA)
    {
        const min = Math.max(1, Math.ceil((count2.since + WINDOW - Date.now()) / 60_000));
        toast(`That's ${QUOTA} reports this hour. You can send more in ${min} minute${min === 1 ? '' : 's'}`, 'report', 3200);

        return;
    }

    const pic                = shotOn.checked && !!reportCaptureState.shot;
    const { opened, report } = makeOpened();

    function makeOpened()
    {
        const opened = reportCaptureState.opens;
        const report = makeReport();

        function makeReport()
        {
            const report: Report = {
                id:     newId(), kind:   reportCaptureState.kind, text:   note.slice(0, TEXT_MAX), build:  __BUILD__, device: device(),
                errors: JSON.stringify(recentErrors), keep:   KEEP_DAYS,
                ...(stateOn.checked ? { live: live(), save: saveNow() } : {}),
                ...(pic ? { shot: reportCaptureState.shot } : {}),
            };
            applyText();

            function applyText()
            {
                text.value = '';
                closeReport();
                celebrate(reportCaptureState.kind);
            }

            return report;
        }

        return { opened, report };
    }

    // the picture as the player saw it may still be being made
    if (pic)
    {
        await Promise.race([reportCaptureState.making, new Promise(res => setTimeout(res, UI_WAIT))]);

        if (reportCaptureState.ui && opened === reportCaptureState.opens)
        {
            report.ui = reportCaptureState.ui;
        }
    }

    // sent, the moment above says so; it only needs words when it didn't go
    const how = await sendSpaced(report);

    applyReport();

    function applyReport()
    {
        if (how === 'refused')
        {
            toast("Couldn't send it just now. Try again later", 'report', 2600);
        }
        else if (how === 'offline')
        {
            writeQueue([...readQueue(), report]);
            toast("Thanks! It'll send when you're back online", 'report', 2600);
        }
    }
}

export function initReports()
{
    if (!cloudEnabled())
    {
        return;
    }

    row.hidden = false;
    elementById('errReport').hidden = false;
    row.addEventListener('click', () => openReport());
    // ✕, Cancel, a click on the dimmed game around it, or Escape (unless Draw-a-Bug is open over it, sketch.ts) closes it
    elementById('reportClose').addEventListener('click', closeReport);
    win.addEventListener('click', event =>
    {
        if (event.target === win)
        {
            closeReport();
        }
    });
    window.addEventListener('keydown', event =>
    {
        if (event.key === 'Escape')
        {
            closeReport();
        }
    });

    applyClick();

    function applyClick()
    {
        for (const second of kinds)
        {
            second.addEventListener('click', () => setKind(second.dataset.kind as Report['kind']));
        }

        text.maxLength = TEXT_MAX;
        text.addEventListener('input', () =>
        {
            showCount();

            if (text.value.trim())
            {
                showNotice();
            }
        });
        shotOn.addEventListener('change', showNotice);
        stateOn.addEventListener('change', showNotice);
        elementById('reportCancel').addEventListener('click', closeReport);
        drawBtn.addEventListener('click', () =>
        {
            void draw();
        });
        shotImg.addEventListener('click', () =>
        {
            void draw();
        });
        elementById('reportSend').addEventListener('click', () =>
        {
            void send();
        });
        elementById('errReport').addEventListener('click', () => openReport(recentErrors[recentErrors.length - 1] ?? elementById('errMsg').textContent ?? ''));
        // signing in, or coming back online, sends what was waiting
        onCloud(() =>
        {
            showRow();

            if (cloud.user && cloud.state === 'saved')
            {
                void flush();
            }
        });
        window.addEventListener('online', () =>
        {
            void flush();
        });
        setKind('bug');
        showRow();
    }
}
