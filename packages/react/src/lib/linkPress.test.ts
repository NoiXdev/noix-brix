import type { MouseEvent } from 'react';
import { describe, expect, it } from 'vitest';
import { followsInPlace } from './linkPress';

function press(init: Partial<MouseEvent<HTMLElement>>, target?: string): MouseEvent<HTMLElement> {
    const el = document.createElement('a');
    if (target !== undefined) el.setAttribute('target', target);
    return {
        button: 0,
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        currentTarget: el,
        ...init,
    } as MouseEvent<HTMLElement>;
}

describe('followsInPlace', () => {
    // Fails if: a plain primary press stops being followed in place.
    it('holds for a primary press with no modifier and no target', () => {
        expect(followsInPlace(press({}))).toBe(true);
    });

    // Fails if: a press that asks for another tab or window is taken from the browser.
    it.each([
        { metaKey: true },
        { ctrlKey: true },
        { shiftKey: true },
        { altKey: true },
        { button: 1 },
    ])('does not hold for %j', (init) => {
        expect(followsInPlace(press(init))).toBe(false);
    });

    // Fails if: a target other than _self is followed in place, or _self and an empty target stop being.
    it('lets a target other than _self go to the browser', () => {
        expect(followsInPlace(press({}, '_blank'))).toBe(false);
        expect(followsInPlace(press({}, '_self'))).toBe(true);
        expect(followsInPlace(press({}, '_SELF'))).toBe(true);
        expect(followsInPlace(press({}, ''))).toBe(true);
    });
});
