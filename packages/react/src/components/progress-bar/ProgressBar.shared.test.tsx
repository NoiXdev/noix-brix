import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { stateToneDotClasses } from '../badge';
import {
    METER_BAR_FILL,
    METER_BAR_FILL_DEFAULT,
    METER_BAR_HEAD,
    METER_BAR_LABEL,
    METER_BAR_READOUT,
    METER_BAR_SHARE,
    METER_BAR_TRACK,
    METER_BAR_TRACK_SM,
} from '../meter/meterBarClasses';
import { ProgressBar } from './ProgressBar';
import { PROGRESS_BAR_END_TRACK, PROGRESS_BAR_SWEEP } from './progressBarClasses';

// `parity:check` does not follow a constant into another family's directory, so the strings a
// progress bar takes from the meter and the badge are held here, literally, in both packages.
const tokens = (...strings: string[]) => new Set(strings.join(' ').split(/\s+/).filter(Boolean));
afterEach(cleanup);

const drawn = (element: Element) => new Set(element.classList);

describe('ProgressBar, the strings it shares', () => {
    it('takes the meter strings it shares as the page wrote them', () => {
        expect(METER_BAR_HEAD).toBe('mb-1.5 flex items-baseline justify-between gap-3 text-[13px]');
        expect(METER_BAR_LABEL).toBe('min-w-0 font-semibold');
        expect(METER_BAR_READOUT).toBe(
            'ms-auto shrink-0 font-semibold whitespace-nowrap tabular-nums',
        );
        expect(METER_BAR_SHARE).toBe('ms-1 font-normal text-muted-foreground');
        expect(METER_BAR_TRACK).toBe('relative block h-2 overflow-hidden rounded-full bg-muted');
        expect(METER_BAR_TRACK_SM).toBe('h-1');
        expect(METER_BAR_FILL).toBe('block h-full min-w-1 rounded-full');
        expect(METER_BAR_FILL_DEFAULT).toBe('bg-primary');
    });

    it("takes the badge's tone fills as the page wrote them", () => {
        expect(stateToneDotClasses).toEqual({
            neutral: 'bg-muted-foreground',
            info: 'bg-info',
            success: 'bg-success',
            warning: 'bg-warning',
            danger: 'bg-destructive',
        });
    });

    it('draws each shared string on its own part, and nothing else from the meter on it', () => {
        const wrapper = render(
            <ProgressBar value={31} label="Uploading photos" readout="9.6 MB" share="31%" />,
        ).container;
        const part = (name: string) => wrapper.querySelector(`[data-slot="${name}"]`)!;
        expect(drawn(part('progress-bar-head'))).toEqual(tokens(METER_BAR_HEAD));
        expect(drawn(part('progress-bar-label'))).toEqual(tokens(METER_BAR_LABEL));
        const readout = part('progress-bar-readout');
        expect(drawn(readout)).toEqual(tokens(METER_BAR_READOUT));
        expect(drawn(readout.querySelector('span')!)).toEqual(tokens(METER_BAR_SHARE));
        expect(drawn(part('progress-bar-track'))).toEqual(tokens(METER_BAR_TRACK));
        expect(drawn(part('progress-bar-fill'))).toEqual(
            tokens(METER_BAR_FILL, METER_BAR_FILL_DEFAULT),
        );

        cleanup();
        const small = render(
            <ProgressBar
                value={null}
                label="Importing"
                readout="Reading the file…"
                size="sm"
                readoutPosition="end"
            />,
        ).container;
        const smallTrack = small.querySelector('[data-slot="progress-bar-track"]')!;
        expect(drawn(smallTrack)).toEqual(
            tokens(METER_BAR_TRACK.replace('h-2', ''), METER_BAR_TRACK_SM, PROGRESS_BAR_END_TRACK),
        );
        expect(drawn(small.querySelector('[data-slot="progress-bar-fill"]')!)).toEqual(
            tokens(PROGRESS_BAR_SWEEP, METER_BAR_FILL_DEFAULT),
        );
    });
});
