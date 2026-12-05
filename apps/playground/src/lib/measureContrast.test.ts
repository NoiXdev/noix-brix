import { afterEach, describe, expect, test } from 'vitest';
import {
    backgroundUnder,
    readContrast,
    settleDelay,
    stillSettling,
    whyUnread,
} from './measureContrast';

/**
 * A page measures what is painted, so the suite drives the functions with a stand-in for
 * `getComputedStyle` rather than a browser: each element is answered from a table keyed by
 * its `data-name`. Anything the table leaves out gets the answer a plain element would.
 */
interface Answer {
    backgroundColor: string;
    backgroundImage: string;
    color: string;
    display: string;
    visibility: string;
    opacity: string;
    transitionDuration: string;
    transitionDelay: string;
    animationDuration: string;
    animationDelay: string;
}

const PLAIN: Answer = {
    backgroundColor: 'rgba(0, 0, 0, 0)',
    backgroundImage: 'none',
    color: '#000000',
    display: 'block',
    visibility: 'visible',
    opacity: '1',
    transitionDuration: '0s',
    transitionDelay: '0s',
    animationDuration: '0s',
    animationDelay: '0s',
};

function tree(...names: string[]): Record<string, HTMLElement> {
    const found: Record<string, HTMLElement> = {};
    let parent: HTMLElement | null = null;
    for (const name of names) {
        const element = document.createElement('div');
        element.dataset.name = name;
        parent?.appendChild(element);
        found[name] = element;
        parent = element;
    }
    return found;
}

function stub(answers: Record<string, Partial<Answer>>): (el: Element) => CSSStyleDeclaration {
    return (el) =>
        ({
            ...PLAIN,
            ...answers[(el as HTMLElement).dataset.name ?? ''],
        }) as unknown as CSSStyleDeclaration;
}

describe('backgroundUnder', () => {
    test('composites a semi-transparent background onto the opaque one above it', () => {
        const { child } = tree('parent', 'child');
        const read = stub({
            child: { backgroundColor: 'rgba(0, 0, 0, 0.1)' },
            parent: { backgroundColor: '#ffffff' },
        });
        expect(backgroundUnder(child!, read)).toBe('#e6e6e6');
    });

    test('composites several translucent layers in order, nearest to the opaque one first', () => {
        const { child } = tree('parent', 'middle', 'child');
        const read = stub({
            child: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
            middle: { backgroundColor: 'rgba(255, 255, 255, 0.5)' },
            parent: { backgroundColor: '#000000' },
        });
        // black, then white at half: #808080; then black at half over that: #404040
        expect(backgroundUnder(child!, read)).toBe('#404040');
    });

    test('stops at the first opaque background and ignores what is behind it', () => {
        const { child } = tree('grandparent', 'parent', 'child');
        const read = stub({
            parent: { backgroundColor: '#ffffff' },
            grandparent: { backgroundImage: 'linear-gradient(red, blue)' },
        });
        expect(backgroundUnder(child!, read)).toBe('#ffffff');
    });

    test('refuses an element painted with a gradient instead of guessing', () => {
        const { child } = tree('parent', 'child');
        const read = stub({
            child: { backgroundColor: 'rgba(0, 0, 0, 0)' },
            parent: { backgroundColor: '#ffffff', backgroundImage: 'linear-gradient(red, blue)' },
        });
        expect(backgroundUnder(child!, read)).toBeNull();
    });

    test('refuses a gradient on the element itself, even over an opaque colour', () => {
        const { child } = tree('parent', 'child');
        const read = stub({
            child: { backgroundImage: 'linear-gradient(red, blue)' },
            parent: { backgroundColor: '#ffffff' },
        });
        expect(backgroundUnder(child!, read)).toBeNull();
    });

    test('refuses when no opaque background is found on the way up', () => {
        const { child } = tree('parent', 'child');
        expect(backgroundUnder(child!, stub({}))).toBeNull();
    });

    test('does not swallow the parser refusing a colour it cannot measure', () => {
        const { child } = tree('parent', 'child');
        const read = stub({ parent: { backgroundColor: 'color(display-p3 1 0 0)' } });
        expect(() => backgroundUnder(child!, read)).toThrow(/cannot measure/);
    });
});

describe('readContrast', () => {
    test('gives the ratio of the text colour over that background', () => {
        const { node } = tree('node');
        const read = stub({ node: { backgroundColor: '#ffffff', color: '#767676' } });
        const reading = readContrast(node!, read);
        expect(reading?.ratio).toBeCloseTo(4.54, 2);
        expect(reading?.text).toBe('#767676');
        expect(reading?.background).toBe('#ffffff');
    });

    test('composites a translucent text colour onto its background first', () => {
        const { node } = tree('node');
        const read = stub({
            node: { backgroundColor: '#ffffff', color: 'rgba(0, 0, 0, 0.5)' },
        });
        expect(readContrast(node!, read)?.text).toBe('#808080');
    });

    test('is silent for text over a gradient: the wave 1 harness reported 1.00 here', () => {
        const { node } = tree('page', 'node');
        const read = stub({
            page: { backgroundColor: '#ffffff' },
            node: { backgroundImage: 'linear-gradient(red, blue)', color: '#ffffff' },
        });
        expect(readContrast(node!, read)).toBeNull();
    });

    test.each([
        ['display: none', { display: 'none' }],
        ['visibility: hidden', { visibility: 'hidden' }],
        ['opacity: 0', { opacity: '0' }],
    ])('is silent for an element with %s', (_label, own) => {
        const { node } = tree('page', 'node');
        const read = stub({ page: { backgroundColor: '#ffffff' }, node: own });
        expect(readContrast(node!, read)).toBeNull();
    });

    test('is silent for an element inside a closed (display: none) ancestor', () => {
        const { node } = tree('page', 'panel', 'node');
        const read = stub({
            page: { backgroundColor: '#ffffff' },
            panel: { display: 'none' },
        });
        expect(readContrast(node!, read)).toBeNull();
    });

    test('is silent for an element inside a faded ancestor', () => {
        const { node } = tree('page', 'panel', 'node');
        const read = stub({
            page: { backgroundColor: '#ffffff' },
            panel: { opacity: '0.4' },
        });
        expect(readContrast(node!, read)).toBeNull();
    });

    test('is silent when the background cannot be determined', () => {
        const { node } = tree('node');
        expect(readContrast(node!, stub({}))).toBeNull();
    });
});

/**
 * The classifier behind the panel's exempt/unread split. It only ever answers about an
 * element `readContrast` has already refused, and the three answers carry different weight:
 * `faded` is WCAG 1.4.3's exemption for an inactive component, while the other two are ink on
 * screen that no figure covers.
 */
describe('whyUnread', () => {
    test('calls a faded element faded, which is what exempts it', () => {
        const { node } = tree('page', 'node');
        const read = stub({ page: { backgroundColor: '#ffffff' }, node: { opacity: '0.5' } });
        expect(readContrast(node!, read)).toBeNull();
        expect(whyUnread(node!, read)).toBe('faded');
    });

    test('calls an element under a faded ancestor faded too: that is the disabled form', () => {
        const { node } = tree('page', 'fieldset', 'node');
        const read = stub({ page: { backgroundColor: '#ffffff' }, fieldset: { opacity: '0.5' } });
        expect(whyUnread(node!, read)).toBe('faded');
    });

    test.each([
        ['display: none', { display: 'none' }],
        ['visibility: hidden', { visibility: 'hidden' }],
        ['visibility: collapse', { visibility: 'collapse' }],
    ])('calls an element with %s hidden, not exempt', (_label, own) => {
        const { node } = tree('page', 'node');
        const read = stub({ page: { backgroundColor: '#ffffff' }, node: own });
        expect(whyUnread(node!, read)).toBe('hidden');
    });

    /**
     * Hidden is answered before faded, in the same order `readContrast` asks, because the two
     * share one walk. An element that is both is reported as the stronger reason.
     */
    test('answers hidden for an element that is hidden and faded at once', () => {
        const { node } = tree('page', 'node');
        const read = stub({
            page: { backgroundColor: '#ffffff' },
            node: { display: 'none', opacity: '0.5' },
        });
        expect(whyUnread(node!, read)).toBe('hidden');
    });

    test('calls a gradient and a rootless walk a missing ground, not an exemption', () => {
        const { node } = tree('page', 'node');
        const gradient = stub({
            page: { backgroundColor: '#ffffff' },
            node: { backgroundImage: 'linear-gradient(red, blue)' },
        });
        expect(whyUnread(node!, gradient)).toBe('no-ground');
        const { node: bare } = tree('node');
        expect(whyUnread(bare!, stub({}))).toBe('no-ground');
    });
});

describe('settleDelay', () => {
    test('is nothing when nothing transitions', () => {
        const { node } = tree('page', 'node');
        expect(settleDelay([node!], stub({}))).toBe(0);
    });

    test('reads the element it is given, in both CSS time units', () => {
        const { node } = tree('node');
        expect(settleDelay([node!], stub({ node: { transitionDuration: '0.15s' } }))).toBe(150);
        expect(settleDelay([node!], stub({ node: { transitionDuration: '220ms' } }))).toBe(220);
    });

    test('adds the delay to the duration, since the transition ends after both', () => {
        const { node } = tree('node');
        const read = stub({ node: { transitionDuration: '150ms', transitionDelay: '50ms' } });
        expect(settleDelay([node!], read)).toBe(200);
    });

    test('ignores a negative delay, which can only end a transition earlier', () => {
        const { node } = tree('node');
        const read = stub({ node: { transitionDuration: '150ms', transitionDelay: '-50ms' } });
        expect(settleDelay([node!], read)).toBe(150);
    });

    test('takes the longest entry of a list', () => {
        const { node } = tree('node');
        const read = stub({ node: { transitionDuration: '0.15s, 2s, 300ms' } });
        expect(settleDelay([node!], read)).toBe(2000);
    });

    /** The background comes from the ancestors, so an ancestor's transition is in the way too. */
    test('covers the ancestors the background walk reads', () => {
        const { node } = tree('page', 'card', 'node');
        const read = stub({ page: { transitionDuration: '400ms' } });
        expect(settleDelay([node!], read)).toBe(400);
    });

    test('is the longest wait over all the elements given', () => {
        const { one, two } = tree2();
        const read = stub({
            one: { transitionDuration: '100ms' },
            two: { transitionDuration: '0.25s' },
        });
        expect(settleDelay([one!, two!], read)).toBe(250);
    });

    /**
     * An overlay enters on a keyframe animation rather than a transition — reka's
     * `SelectContent` carries `duration-100` on its enter, and the dialog and toast this
     * slice ports do the same — and a colour that is still animating reads as the colour of
     * the moment, exactly as a transitioning one does.
     */
    test('reads an enter animation as well as a transition', () => {
        const { node } = tree('node');
        expect(settleDelay([node!], stub({ node: { animationDuration: '100ms' } }))).toBe(100);
        const read = stub({ node: { animationDuration: '100ms', animationDelay: '40ms' } });
        expect(settleDelay([node!], read)).toBe(140);
    });

    test('waits for whichever of the two is later, not for their sum', () => {
        const { node } = tree('node');
        const read = stub({
            node: { transitionDuration: '150ms', animationDuration: '400ms' },
        });
        expect(settleDelay([node!], read)).toBe(400);
        const other = stub({
            node: { transitionDuration: '500ms', animationDuration: '100ms' },
        });
        expect(settleDelay([node!], other)).toBe(500);
    });
});

/**
 * `stillSettling` asks the browser, and jsdom has no `Element.getAnimations` — so every test
 * that mounts a page exercises the missing-API fallback and none of them exercises the answer.
 * These give an element one.
 */
describe('stillSettling', () => {
    /** One running animation that will finish, which is the only kind worth waiting for. */
    const RUNNING = {
        playState: 'running',
        effect: { getComputedTiming: () => ({ iterations: 1 }) },
    };

    /** What one call to a mocked `getAnimations` was handed. */
    interface Asked {
        receiver: unknown;
        options: unknown;
    }

    /**
     * A recording `function`, deliberately not an arrow. The one non-guessing call in
     * `stillSettling` is `read.call(el, { subtree: true })`, and a mock written
     * `(el) => animations` ignores both halves of it: drop `{ subtree: true }`, or write
     * `read(…)` instead of `read.call(el, …)`, and every case here still passed while the probe
     * went blind in a real browser — reinstating the 1.04 and 1.47 false all-clears it exists to
     * prevent. This captures its receiver and its argument so a case can read them.
     *
     * `where` says where the animations live. `'self'` is an animation on the element itself,
     * which a browser reports either way; `'subtree'` is one on a descendant, which a browser
     * reports **only** when asked for the subtree — the shape the probe's argument is for, and
     * the one no case modelled.
     */
    function reports(
        el: Element,
        animations: unknown[],
        where: 'self' | 'subtree' = 'self',
    ): Asked[] {
        const asked: Asked[] = [];
        (el as unknown as { getAnimations: (options?: unknown) => unknown[] }).getAnimations =
            function (this: unknown, options?: unknown): unknown[] {
                asked.push({ receiver: this, options });
                if (where === 'self') return animations;
                const subtree = (options as { subtree?: boolean } | undefined)?.subtree === true;
                return subtree ? animations : [];
            };
        return asked;
    }

    /** The page, inside a shell that wraps it, with one body-level sibling beside both. */
    function page(): { host: HTMLElement; shell: HTMLElement; beside: HTMLElement } {
        const shell = document.createElement('div');
        const host = document.createElement('div');
        shell.append(host);
        const beside = document.createElement('div');
        document.body.append(shell, beside);

        return { host, shell, beside };
    }

    afterEach(() => {
        document.body.replaceChildren();
    });

    test('is false where the browser cannot be asked at all', () => {
        const { host } = page();
        expect('getAnimations' in host).toBe(false);
        expect(stillSettling(host)).toBe(false);
    });

    test('is false when nothing the page can be asked about is running', () => {
        const { host, beside } = page();
        reports(host, []);
        reports(beside, []);
        expect(stillSettling(host)).toBe(false);
    });

    test('is true while the page itself is animating', () => {
        const { host } = page();
        reports(host, [RUNNING]);
        expect(stillSettling(host)).toBe(true);
    });

    test('ignores an animation that is not running', () => {
        const { host } = page();
        reports(host, [
            { ...RUNNING, playState: 'finished' },
            { ...RUNNING, playState: 'paused' },
        ]);
        expect(stillSettling(host)).toBe(false);
    });

    /** A spinner in the corner is a colour that never settles, and must not block a reading. */
    test('ignores an animation that never ends', () => {
        const { host } = page();
        reports(host, [
            {
                playState: 'running',
                effect: { getComputedTiming: () => ({ iterations: Infinity }) },
            },
        ]);
        expect(stillSettling(host)).toBe(false);
    });

    test('covers a portaled surface beside the page', () => {
        const { host, beside } = page();
        reports(host, []);
        reports(beside, [RUNNING]);
        expect(stillSettling(host)).toBe(true);
    });

    /**
     * A portaled panel's transition is on a row or a button inside it, not on the panel element,
     * which is why the probe asks for the subtree. Modelled here: the animation is reported only
     * to a caller that asked for it.
     */
    test('covers an animation inside a portaled surface, not only on it', () => {
        const { host, beside } = page();
        reports(host, []);
        reports(beside, [RUNNING], 'subtree');
        expect(stillSettling(host)).toBe(true);
    });

    /**
     * The call itself, which nothing read before: `read.call(el, { subtree: true })`, once per
     * element in scope. Written `read(…)` the receiver is `undefined` in a module, and the
     * browser throws an illegal invocation; written without the options the probe sees only the
     * element's own animations. Both pass every other case in this file.
     */
    test('asks each element in scope, as that element, for its whole subtree', () => {
        const { host, beside } = page();
        const askedHost = reports(host, []);
        const askedBeside = reports(beside, []);

        expect(stillSettling(host)).toBe(false);

        expect(askedHost).toHaveLength(1);
        expect(askedHost[0]?.receiver).toBe(host);
        expect(askedHost[0]?.options).toEqual({ subtree: true });
        expect(askedBeside).toHaveLength(1);
        expect(askedBeside[0]?.receiver).toBe(beside);
        expect(askedBeside[0]?.options).toEqual({ subtree: true });
    });

    /** The shell around the page is out of scope, the same way it is out of the walk. */
    test('leaves the application shell that wraps the page alone', () => {
        const { host, shell } = page();
        reports(host, []);
        reports(shell, [RUNNING]);
        expect(stillSettling(host)).toBe(false);
    });
});

/** Two siblings under one page element. */
function tree2(): Record<string, HTMLElement> {
    const { page } = tree('page');
    const found: Record<string, HTMLElement> = { page: page! };
    for (const name of ['one', 'two']) {
        const element = document.createElement('div');
        element.dataset.name = name;
        page!.appendChild(element);
        found[name] = element;
    }

    return found;
}
