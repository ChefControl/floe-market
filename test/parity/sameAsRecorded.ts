import { expect } from 'vitest';
import { readRecording, recordingNow, writeRecording, type Recorder } from './recording';

export function expectSameAsRecorded(name: string, recorder: Recorder)
{
    if (recordingNow)
    {
        writeRecording(name, recorder.recording());
    }

    const difference = recorder.differenceFrom(readRecording(name));
    const message    = `${name} plays differently by tick ${difference?.noLaterThanTick}. State at tick ${difference?.detailTick}`;

    expect(difference?.now, message).toEqual(difference?.recorded);
    expect(difference, message).toBeNull();
}
