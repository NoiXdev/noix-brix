import { describe, expect, it } from 'vitest';
import { stateToneDotClasses, type StateTone } from '../badge';
import {
    METER_BAR_FILL,
    METER_BAR_FILL_DEFAULT,
    METER_BAR_HEAD,
    METER_BAR_LABEL,
    METER_BAR_READOUT,
    METER_BAR_ROOT,
    METER_BAR_SHARE,
    METER_BAR_SHARE_ALONE,
    METER_BAR_TRACK,
    METER_BAR_TRACK_SM,
    meterBarFillClass,
    meterBarTrackClass,
} from './meterBarClasses';

// A progress bar takes these strings from this module, and `parity:check` does not follow a
// constant into another directory, so the strings are pinned here, literally, in both packages.
describe('meterBarClasses', () => {
    it('pins every string', () => {
        expect(METER_BAR_ROOT).toBe('grid min-w-0');
        expect(METER_BAR_HEAD).toBe('mb-1.5 flex items-baseline justify-between gap-3 text-[13px]');
        expect(METER_BAR_LABEL).toBe('min-w-0 font-semibold');
        expect(METER_BAR_READOUT).toBe(
            'ms-auto shrink-0 font-semibold whitespace-nowrap tabular-nums',
        );
        expect(METER_BAR_SHARE).toBe('ms-1 font-normal text-muted-foreground');
        expect(METER_BAR_SHARE_ALONE).toBe('font-normal text-muted-foreground');
        expect(METER_BAR_TRACK).toBe('relative block h-2 overflow-hidden rounded-full bg-muted');
        expect(METER_BAR_TRACK_SM).toBe('h-1');
        expect(METER_BAR_FILL).toBe('block h-full min-w-1 rounded-full');
        expect(METER_BAR_FILL_DEFAULT).toBe('bg-primary');
    });

    it('meterBarTrackClass draws 8px, or 4px at sm', () => {
        for (const track of [meterBarTrackClass('md'), meterBarTrackClass()]) {
            const tokens = track.split(' ');
            expect(tokens).toContain('h-2');
            expect(tokens).not.toContain('h-1');
        }
        const small = meterBarTrackClass('sm').split(' ');
        expect(small).toContain('h-1');
        expect(small).not.toContain('h-2');
        for (const token of METER_BAR_TRACK.split(' ').filter((name) => name !== 'h-2')) {
            expect(small).toContain(token);
        }
    });

    it("meterBarFillClass takes the badge's dot fill", () => {
        for (const tone of Object.keys(stateToneDotClasses) as StateTone[]) {
            expect(meterBarFillClass(tone)).toBe(stateToneDotClasses[tone]);
        }
        expect(meterBarFillClass(undefined)).toBe('bg-primary');
        expect(meterBarFillClass(null)).toBe('bg-primary');
        expect(meterBarFillClass('teal' as never)).toBe('bg-primary');
    });
});
