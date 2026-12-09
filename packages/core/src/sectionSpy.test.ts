import { describe, expect, it } from 'vitest';
import { currentSection } from './sectionSpy';

describe('currentSection', () => {
    it('marks the last section whose top has reached the line', () => {
        expect(
            currentSection(
                [
                    { id: 'a', top: -400 },
                    { id: 'b', top: 20 },
                    { id: 'c', top: 600 },
                ],
                72,
                false,
            ),
        ).toBe('b');
    });

    it('counts a top exactly on the line as past it', () => {
        expect(
            currentSection(
                [
                    { id: 'a', top: -10 },
                    { id: 'b', top: 72 },
                ],
                72,
                false,
            ),
        ).toBe('b');
    });

    it('marks the first section while none has reached the line', () => {
        expect(
            currentSection(
                [
                    { id: 'a', top: 300 },
                    { id: 'b', top: 900 },
                ],
                72,
                false,
            ),
        ).toBe('a');
    });

    it('marks the last section at the page end', () => {
        expect(
            currentSection(
                [
                    { id: 'a', top: -900 },
                    { id: 'b', top: 300 },
                ],
                72,
                true,
            ),
        ).toBe('b');
    });

    it('answers null for an empty list', () => {
        expect(currentSection([], 72, false)).toBeNull();
        expect(currentSection([], 72, true)).toBeNull();
    });
});
