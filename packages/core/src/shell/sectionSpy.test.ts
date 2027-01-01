import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    currentSection,
    customPropertyPixels,
    followSection,
    frameBarHeight,
    SECTION_LINE_SLACK,
    sectionInView,
    scrolledToEnd,
} from './sectionSpy';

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

// The DOM helpers. jsdom lays nothing out, so a page is faked: each section has a top in the
// document, the window's scroll position moves every one of them, and `scrollTo` moves the
// position (clamped to the document's height) the way a browser would.

let scrollY = 0;
let documentHeight = 0;
const VIEWPORT = 768;

function fakePage(tops: Record<string, number>, height: number): Record<string, HTMLElement> {
    documentHeight = height;
    const made: Record<string, HTMLElement> = {};
    for (const [id, top] of Object.entries(tops)) {
        const section = document.createElement('section');
        section.id = id;
        section.innerHTML = `<h2>${id}</h2>`;
        section.getBoundingClientRect = () => ({ top: top - scrollY }) as DOMRect;
        section.getClientRects = () => [{}] as unknown as DOMRectList;
        document.body.append(section);
        made[id] = section;
    }
    return made;
}

beforeEach(() => {
    scrollY = 0;
    documentHeight = VIEWPORT;
    vi.stubGlobal('IntersectionObserver', class {});
    vi.stubGlobal('innerHeight', VIEWPORT);
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
    Object.defineProperty(document.documentElement, 'scrollHeight', {
        configurable: true,
        get: () => documentHeight,
    });
    vi.stubGlobal(
        'scrollTo',
        vi.fn((options: ScrollToOptions) => {
            scrollY = Math.min(Math.max(0, options.top ?? 0), documentHeight - VIEWPORT);
        }),
    );
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const IDS = ['overview', 'brakes', 'drivetrain', 'wheels'];
const TOPS = { overview: 0, brakes: 1000, drivetrain: 2000, wheels: 3000 };

describe('sectionInView', () => {
    it('skips a section whose element draws no box', () => {
        const sections = fakePage({ a: -500, b: 300, c: 0 }, 4000);
        sections.c!.getClientRects = () => [] as unknown as DOMRectList;
        expect(sectionInView(['a', 'b', 'c'], 8)).toBe('a');
    });

    it('answers null when no listed id has an element', () => {
        expect(sectionInView(['nowhere'], 8)).toBeNull();
    });

    it(`counts a top up to ${SECTION_LINE_SLACK}px under the line as past it`, () => {
        fakePage({ a: -500, b: 8 + SECTION_LINE_SLACK }, 4000);
        expect(sectionInView(['a', 'b'], 8)).toBe('b');
        document.body.innerHTML = '';
        fakePage({ a: -500, b: 8 + SECTION_LINE_SLACK + 1 }, 4000);
        expect(sectionInView(['a', 'b'], 8)).toBe('a');
    });

    it('marks by the ordinary rule on a page that does not scroll', () => {
        fakePage({ a: 100, b: 300, c: 500 }, VIEWPORT);
        expect(sectionInView(['a', 'b', 'c'], 8)).toBe('a');
    });

    it('measures the tops from an inner scroller and reads its end', () => {
        fakePage({ a: 200, b: 260, c: 700 }, VIEWPORT);
        const scroller = document.createElement('div');
        scroller.getBoundingClientRect = () => ({ top: 250 }) as DOMRect;
        Object.defineProperties(scroller, {
            scrollHeight: { value: 2000, configurable: true },
            clientHeight: { value: 400, configurable: true },
            scrollTop: { value: 0, writable: true, configurable: true },
        });
        expect(sectionInView(['a', 'b', 'c'], 8, scroller)).toBe('b');
        scroller.scrollTop = 1600;
        expect(sectionInView(['a', 'b', 'c'], 8, scroller)).toBe('c');
    });
});

describe('scrolledToEnd', () => {
    it('is false for a document that does not scroll', () => {
        documentHeight = VIEWPORT;
        expect(scrolledToEnd()).toBe(false);
    });

    it('is true within two pixels of the end and false three short', () => {
        documentHeight = 3000;
        scrollY = 3000 - VIEWPORT - 2;
        expect(scrolledToEnd()).toBe(true);
        scrollY = 3000 - VIEWPORT - 3;
        expect(scrolledToEnd()).toBe(false);
    });
});

describe('followSection', () => {
    it('marks the section it followed, every one of them, the last included', () => {
        fakePage(TOPS, 3400);
        for (const id of IDS) {
            followSection(id, 56);
            expect(sectionInView(IDS, 56), id).toBe(id);
        }
    });

    it('lands the top on the line, whatever scroll margin the section has', () => {
        const sections = fakePage(TOPS, 4000);
        sections.brakes!.style.scrollMarginTop = '120px';
        followSection('brakes', 56);
        expect(sections.brakes!.getBoundingClientRect().top).toBe(56);
    });

    it('scrolls an inner scroller, not the window', () => {
        fakePage({ a: 300, b: 1300 }, VIEWPORT);
        const scroller = document.createElement('div');
        scroller.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
        scroller.scrollTop = 0;
        scroller.scrollTo = vi.fn() as never;
        followSection('b', 8, scroller);
        expect(scroller.scrollTo).toHaveBeenCalledWith({ top: 1192, behavior: 'smooth' });
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it("keeps the history entry's state", () => {
        fakePage(TOPS, 3400);
        history.replaceState({ router: 1 }, '');
        const replace = vi.spyOn(history, 'replaceState');
        followSection('brakes', 8);
        expect(replace).toHaveBeenCalledWith({ router: 1 }, '', '#brakes');
        expect(history.state).toEqual({ router: 1 });
    });

    it('does nothing for a section that draws no box, or that has left the page', () => {
        const sections = fakePage(TOPS, 3400);
        sections.brakes!.getClientRects = () => [] as unknown as DOMRectList;
        sections.drivetrain!.remove();
        scrollY = 500;
        const replace = vi.spyOn(history, 'replaceState');
        expect(followSection('brakes', 56)).toBeNull();
        expect(followSection('drivetrain', 56)).toBeNull();
        expect(window.scrollTo).not.toHaveBeenCalled();
        expect(replace).not.toHaveBeenCalled();
        expect(scrollY).toBe(500);
    });

    it("jumps at once under reduced motion, whatever the page's scroll-behavior", () => {
        fakePage(TOPS, 4000);
        document.documentElement.style.scrollBehavior = 'smooth';
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({ matches: media.includes('reduced-motion'), media })),
        );
        followSection('brakes', 56);
        expect(window.scrollTo).toHaveBeenCalledWith({ top: 1000 - 56, behavior: 'instant' });
        document.documentElement.style.scrollBehavior = '';
    });

    it('focuses the heading and does nothing for an id with no element', () => {
        const sections = fakePage(TOPS, 3400);
        expect(followSection('brakes', 8)).toBe(sections.brakes!.querySelector('h2'));
        expect(document.activeElement).toBe(sections.brakes!.querySelector('h2'));
        const replace = vi.spyOn(history, 'replaceState');
        expect(followSection('nowhere', 8)).toBeNull();
        expect(replace).not.toHaveBeenCalled();
    });
});

describe('the custom property readers', () => {
    it('read a pixel value, and 0 when unset', () => {
        const element = document.createElement('div');
        element.style.setProperty('--brix-frame-bar-height', '48px');
        element.style.setProperty('--app-bar', '60');
        document.body.append(element);
        expect(frameBarHeight(element)).toBe(48);
        expect(customPropertyPixels(element, '--app-bar')).toBe(60);
        expect(customPropertyPixels(element, '--unset')).toBe(0);
    });
});
