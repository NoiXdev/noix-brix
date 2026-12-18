// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { lchOf, LIGHTNESS_STEP } from '../src/lightness';
import { toneFromColour } from '../src/tone';

/**
 * Every colour of a 4,096-colour grid of sRGB (every channel in steps of 17) reaches both floors
 * in both modes over the shipped grounds. The failure message names the colour and its readings.
 */
describe('toneFromColour over sRGB', () => {
    it('reaches both floors in both modes for every colour of a 4,096-colour sRGB grid', () => {
        const channel = (value: number): string => value.toString(16).padStart(2, '0');
        const failures: string[] = [];
        let count = 0;
        let most = 0;
        for (let r = 0; r <= 255; r += 17) {
            for (let g = 0; g <= 255; g += 17) {
                for (let b = 0; b <= 255; b += 17) {
                    const colour = `#${channel(r)}${channel(g)}${channel(b)}`;
                    count++;
                    const tone = toneFromColour(colour);
                    const given = lchOf(tone.wash).L;
                    for (const mode of ['light', 'dark'] as const) {
                        const moved = Math.abs(lchOf(tone[mode].ink).L - given);
                        most = Math.max(most, Math.round(moved / LIGHTNESS_STEP));
                    }
                    for (const each of tone.readings) {
                        if (each.ratio < each.min) {
                            failures.push(
                                `${colour} ${each.mode} ${each.part} against ${each.against}: ` +
                                    `${each.ratio.toFixed(2)} < ${each.min}`,
                            );
                        }
                    }
                }
            }
        }
        expect(count).toBe(4096);
        expect(
            failures,
            `${failures.slice(0, 20).join('\n')}\nmost lightness steps an ink took: ${most}`,
        ).toEqual([]);
    }, 120_000);
});
