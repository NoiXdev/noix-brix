import type { MouseEvent } from 'react';
import { describe, expect, it } from 'vitest';
import { followsInPlace, routesInApp } from './linkPress';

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

function anchorPress(
    init: Partial<MouseEvent<HTMLElement>>,
    attributes: Record<string, string> = {},
): MouseEvent<HTMLElement> {
    const el = document.createElement('a');
    for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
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

describe('routesInApp', () => {
    // Fails if: a plain press on an in-app path stops being handed to the application.
    it('holds for a plain press on an in-app path', () => {
        expect(routesInApp(anchorPress({}), '/jobs/1042')).toBe(true);
    });

    // Fails if: a modified or middle press is taken from the browser.
    it('leaves a modified or middle press to the browser', () => {
        expect(routesInApp(anchorPress({ metaKey: true }), '/jobs/1042')).toBe(false);
        expect(routesInApp(anchorPress({ button: 1 }), '/jobs/1042')).toBe(false);
    });

    // Fails if: an address a router cannot route is handed to it.
    it('leaves an absolute or protocol-relative address to the browser', () => {
        expect(routesInApp(anchorPress({}), 'https://parts.example/1')).toBe(false);
        expect(routesInApp(anchorPress({}), '//cdn.example/x')).toBe(false);
        expect(routesInApp(anchorPress({}), 'jobs/1042')).toBe(false);
    });

    // Fails if: a download or a new-tab link is routed in place.
    it('leaves a download and another browsing context to the browser', () => {
        expect(routesInApp(anchorPress({}, { download: '' }), '/x.pdf')).toBe(false);
        expect(routesInApp(anchorPress({}, { target: '_blank' }), '/jobs/1042')).toBe(false);
    });
});
